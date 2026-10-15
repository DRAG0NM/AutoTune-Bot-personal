import {performance} from 'node:perf_hooks';
import {appendFileSync,mkdirSync,existsSync,unlinkSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {openLiveTransport,elapsedDeviceMs} from './backends/serial.js';
import {encodeSlider} from './lib/protocol.js';
import {checkAdjustment,checkStart,checkPreflight} from './lib/live-policy.js';
import {analyzeWindow} from './lib/live-metrics.js';
import {json,atomicJson,event,observations,rows,pendingRequests,GLOBAL_LIVE_LOCK,sourceIdentity} from './lib/live-store.js';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));

/** One process owns the COM for one approved phase. No model or search algorithm lives here. */
export async function runLiveWorker({dir,phase,lockToken,SerialPortClass=null,signalTarget=process,globalLock=GLOBAL_LIVE_LOCK}){
 const plan=json(join(dir,'plan.json')),state=json(join(dir,'state.json'));
 if(!['baseline','tune'].includes(phase)||state.active?.phase!==phase||state.active?.lockToken!==lockToken||json(globalLock).token!==lockToken)throw new Error('worker 无有效的已消耗启动授权/控制锁');
 const approval=json(join(dir,'approvals',phase+'.json')),attempt=state.attempts.find(r=>r.phase===phase);
 if(approval.used!==true||attempt?.approvalNonce!==approval.nonce||state.sourceHash!==sourceIdentity()||plan.codeHash!==state.sourceHash)throw new Error('worker 批准/源码身份无效');
 checkStart(plan,{...state,active:null,attempts:state.attempts.filter(r=>r!==attempt)},{...approval,used:false},phase);
 const runDir=join(dir,phase);mkdirSync(runDir,{recursive:true});mkdirSync(join(dir,'replies'),{recursive:true});mkdirSync(join(dir,'requests'),{recursive:true});
 const run={phase,sourceHash:state.sourceHash,planHash:state.planHash,firmwareSha256:plan.firmwareSha256,startConfirmed:false,running:false,sequence:0,updates:0,gains:{AngleKp:5,AngleKd:5},segments:[],safetyReasons:[],normalStop:false,operatorEvidence:'explicit-report-required'};
 let transport,owned=false,stopping=false,reason=null,timer,lastFrame=null,lastStatus=0,lastSave=0,hbPending=false,pollPending=false,stopPromise=null,clock=()=>performance.now();
 let startHostMs,deadline,lastTick=null,setupFrame=null,lastHeartbeat=0,usedRequests=new Set();
 const save=()=>{run.remainingMs=Number.isFinite(deadline)?Math.max(0,Math.round(deadline-clock())):null;run.savedAt=Date.now();atomicJson(join(runDir,'run.json'),run);const latest=json(join(dir,'state.json'));latest.active={phase,lockToken,run};atomicJson(join(dir,'state.json'),latest);};
 const stop=(why,safety=false)=>{
  if(!stopping){stopping=true;reason=why;run.stopReason=why;run.stopRequestedHostMs=clock();}
  if(safety&&!run.safetyReasons.includes(why))run.safetyReasons.push(why);
  if(owned&&transport&&!stopPromise)stopPromise=transport.command('[cmd,Stop,1]','Stop').then(x=>{run.stopAck=x;}).catch(e=>{run.stopError=e.message;});
 };
 const ensureContinuing=()=>{if(stopping)throw new Error('已收到中止要求，禁止继续准备、Start或改参');};
 const onSignal=()=>stop('operator-or-process-interrupt',true);signalTarget.once('SIGINT',onSignal);signalTarget.once('SIGTERM',onSignal);
 const analyze=()=>{
  const a=analyzeWindow(rows(dir,phase),{releaseUpperHostMs:run.releaseUpperHostMs,appliedTick:run.appliedTick,sequence:run.sequence,phase,observation:observations(dir,phase),latest:true});
  if(run.safetyReasons.length){a.eligible=false;a.decisionEligible=false;a.reasons.push(...run.safetyReasons);}
  if(!run.running||stopping||clock()-a.sampleHostEndMs>300){a.decisionEligible=false;a.reasons.push('not-running-or-stale-telemetry');}
  a.gains={...run.gains};a.planHash=run.planHash;
  a.remainingMs=Math.max(0,Math.round(deadline-clock()));a.updates=run.updates;a.candidateLimit=plan.candidateLimit;
  a.nextAction=!a.decisionEligible?'resolve-data-or-release-gate':run.adjustmentsDisabled||run.updates>=plan.candidateLimit||a.remainingMs<5000?'freeze-no-more-updates':'select-one-bounded-candidate-or-state-evidence-based-stop-reason';
  atomicJson(join(runDir,'analysis-'+a.id+'.json'),a);run.analysis=a;save();event(dir,'analysis',{phase,id:a.id,sequence:a.sequence,eligible:a.eligible});return a;
 };
 try{
  transport=await openLiveTransport({port:plan.port,baud:9600,SerialPortClass,onRaw:x=>appendFileSync(join(runDir,'raw.jsonl'),JSON.stringify({...x,hostMs:clock()})+'\n'),
   onError:e=>stop('serial-error:'+e.message,true),
   onTelemetry:t=>{
    setupFrame={...t,at:clock()};
    if(!run.startConfirmed||!run.running||stopping)return;
    const now=clock();
    if(lastTick!==null&&(elapsedDeviceMs(t.ms,lastTick)===0||elapsedDeviceMs(t.ms,lastTick)>150))stop('telemetry-tick-gap-or-restart',true);
    lastTick=t.ms;lastFrame=now;
    appendFileSync(join(runDir,'telemetry.jsonl'),JSON.stringify({...t,hostMs:now})+'\n');
    if(Math.abs(t.angle)>=15||Math.abs(t.target)>4||Math.abs(t.out)>=80||Math.abs(t.spdL)>=1||Math.abs(t.spdR)>=1)stop('host-live-guard',true);
   },onReadback:r=>{
    if(run.startConfirmed&&!stopping&&r.key==='Status'&&(!r.value.running||r.value.fault!==0)){
     const duration=phase==='baseline'?plan.baselineDurationMs:plan.tuneDurationMs;
     if(r.value.fault===7&&!r.value.running&&elapsedDeviceMs(r.value.tick,run.startTick)>=duration&&elapsedDeviceMs(r.value.tick,run.startTick)<0x7fffffff)stop('deadline');
     else stop('device-self-stop:fault='+r.value.fault,true);
    }
   }});
  run.version=await transport.read('Version');
  if(run.version.version!==plan.firmwareVersion)throw new Error('需要在线固件'+plan.firmwareVersion+'，拒绝旧固件');
  const initial=await transport.read('Status');if(initial.running)throw new Error('设备已运行；不接管其他运行');
  ensureContinuing();
  await transport.command('[cmd,Stop,1]','Stop');owned=true;
  const stopped=await transport.read('Status');
  if(stopped.running||stopped.fault||stopped.leftPWM||stopped.rightPWM||![1,2].includes(stopped.owner))throw new Error('启动前停止读回不合格');
  run.owner=stopped.owner;run.parametersBefore={};run.parametersApplied={};
  for(const [name,value] of Object.entries(plan.baseline)){
   ensureContinuing();
   run.parametersBefore[name]=await transport.read(name);
   ensureContinuing();
   await transport.command(encodeSlider(name,value).frame,name);
   const got=await transport.read(name);run.parametersApplied[name]=got;if(Math.abs(got-value)>1e-6)throw new Error('十参读回不匹配:'+name);
  }
  const duration=phase==='baseline'?plan.baselineDurationMs:plan.tuneDurationMs;
  run.durationMs=duration;
  if(!setupFrame||clock()-setupFrame.at>300||Math.abs(setupFrame.angle-plan.initialAngleDeg)>0.5)throw new Error('启动前实测初始角/新鲜遥测未命中固定条件');
  run.initialAngleDeg=setupFrame.angle;
  ensureContinuing();
  await transport.command(`[live,Arm,${duration},${phase==='baseline'?0:plan.candidateLimit}]`,'LiveArm');
  const armed=await transport.read('Live');
  if(armed.durationMs!==duration||armed.maxUpdates!==(phase==='baseline'?0:plan.candidateLimit)||armed.pending||armed.sequence||armed.changeRejected!==false)throw new Error('MCU lease/次数/拒绝状态读回不匹配');
  startHostMs=clock();run.startSendHostMs=startHostMs;deadline=startHostMs+duration;save();
  ensureContinuing();
  // Guard runs independently of awaited I/O and AGNES inference. MCU lease is independent too.
  timer=setInterval(()=>{
   if(stopping)return;
   const now=clock();
   if(now>=deadline){stop('deadline');return;}
   if(now-(lastFrame??startHostMs)>300){stop('no-frame-over-300ms',true);return;}
   if(run.startConfirmed&&!hbPending&&now-lastHeartbeat>=100){lastHeartbeat=now;hbPending=true;transport.heartbeat().catch(e=>stop('heartbeat-error:'+e.message,true)).finally(()=>{hbPending=false;});}
  },20);
  ensureContinuing();run.startCommandAttempted=true;
  await transport.command('[cmd,Start,1]','Start');run.startAckHostMs=clock();run.releaseUpperHostMs=run.startAckHostMs+2000;run.startConfirmed=true;run.running=true;
  ensureContinuing();
  const live=await transport.read('Live');run.appliedTick=live.startTick;run.startTick=live.startTick;
  const started=await transport.read('Status');
  if(!started.running||started.fault||started.owner!==run.owner)throw new Error('Start后运行状态不匹配');
  run.segments.push({sequence:0,appliedTick:run.appliedTick,gains:{...run.gains}});save();event(dir,'started',{phase,startTick:run.startTick});
  while(!stopping){
   const observation=observations(dir,phase);
   if(observation&&['midwayTouch','obstacleContact','recontactBeforeStop','operatorAbort'].some(k=>observation[k]===true)){stop('operator-reported-anomaly',true);break;}
   for(const file of pendingRequests(dir)){
    if(usedRequests.has(file))continue;usedRequests.add(file);
    let req;try{req=json(join(dir,'requests',file));}catch(e){stop('invalid-ipc-json',true);break;}
    const reply=join(dir,'replies',file);
    try{
     if(req.id+'.json'!==file||Date.now()-req.createdAt>3000||Date.now()<req.createdAt)throw new Error('IPC序号或时限无效');
     let result;
     if(req.action==='stop'){
      stop(req.args?.reason==='freeze-complete'?'freeze-complete':'operator-abort',req.args?.reason!=='freeze-complete');result={stopping:true};
     }else if(req.action==='analyze')result={analysis:analyze()};
     else if(req.action==='adjust'){
      if(run.adjustmentsDisabled)throw new Error('此次会话已确认拒绝候选，保持现有参数，不再改参');
      checkAdjustment(plan,run,req.args,run.analysis);
      const cited=run.analysis,fresh=analyze();checkPreflight(cited,fresh);
      if(deadline-clock()<5000)throw new Error('剩余时限不足完整观察窗口，保持现有参数');
      const sequence=run.sequence+1,name=req.args.name,value=req.args.value;
      event(dir,'gain-intent',{phase,sequence,...req.args});
      const keepConfirmedPrevious=async applied=>{
       const status=await transport.read('Status'),previous=await transport.read(name);
       if(stopping||!status.running||status.fault||status.owner!==run.owner||applied.pending||applied.sequence!==run.sequence||Math.abs(previous-run.gains[name])>1e-6)throw new Error('拒绝后原参数/运行状态未确认');
       run.adjustmentsDisabled=true;run.rejectedUpdate={requestedSequence:sequence,name,value,analysisId:req.args.analysisId,reason:req.args.reason};
       result={rejected:true,keptPreviousGains:{...run.gains},note:'拒绝已确认；保持原参数直到正常结束，不自动重试'};
       event(dir,'gain-rejected-confirmed',{phase,...run.rejectedUpdate});save();
      };
      try{
       await transport.command(`[live,Gain,${sequence},${name},${value}]`,'LiveGain');
       let applied;const end=clock()+500;
       do{applied=await transport.read('Live');if(applied.changeRejected||(applied.sequence===sequence&&!applied.pending))break;await sleep(20);}while(clock()<end&&!stopping);
       if(applied.changeRejected){await keepConfirmedPrevious(applied);}
       else {
       if(stopping||applied.sequence!==sequence||applied.pending||applied.updates!==sequence)throw new Error('入队后实际生效未确认');
       const got=await transport.read(name);if(Math.abs(got-value)>1e-6)throw new Error('生效参数读回不匹配');
       run.sequence=sequence;run.updates=applied.updates;run.appliedTick=applied.appliedTick;run.gains[name]=got;
       result={sequence,appliedTick:applied.appliedTick,name,value:got,confirmed:true,readback:{sequence:applied.sequence,updates:applied.updates,pending:applied.pending,value:got},preflightAnalysisId:fresh.id};run.segments.push({...result,gains:{...run.gains},reason:req.args.reason,analysisId:req.args.analysisId});run.analysis=null;
       save();event(dir,'gain-applied',{phase,...result});
       }
      }catch(e){
       if(e.deviceRejection?.endsWith(',LiveGain')&&!stopping){try{await keepConfirmedPrevious(await transport.read('Live'));}catch(verifyError){stop('gain-result-unknown:'+verifyError.message,true);throw verifyError;}}
       else{stop('gain-result-unknown:'+e.message,true);throw e;}
      }
     }else throw new Error('不支持IPC动作');
     atomicJson(reply,{ok:true,...result});
    }catch(e){atomicJson(reply,{ok:false,error:e.message});}
   }
   if(clock()-lastStatus>=1000&&!pollPending){lastStatus=clock();pollPending=true;try{const s=await transport.read('Status');run.latestStatus=s;if(s.owner!==run.owner)stop('owner-changed',true);}finally{pollPending=false;}}
   if(clock()-lastSave>=200){lastSave=clock();save();}
   await sleep(25);
  }
 }catch(e){run.error=e.message;stop('worker-error:'+e.message,true);}
 finally{
  if(timer)clearInterval(timer);signalTarget.removeListener('SIGINT',onSignal);signalTarget.removeListener('SIGTERM',onSignal);
  if(owned&&transport){if(!stopping)stop('worker-finally',true);else if(!stopPromise)stop(run.stopReason,false);await stopPromise;try{run.terminal=await transport.read('Status');}catch(e){run.terminalError=e.message;}}
  run.running=false;run.endedAt=new Date().toISOString();
  run.normalStop=run.startConfirmed&&!run.error&&['deadline','freeze-complete'].includes(reason)&&!run.safetyReasons.length&&!!run.stopAck&&!run.stopError&&run.terminal?.running===false&&run.terminal?.leftPWM===0&&run.terminal?.rightPWM===0&&run.terminal?.fault===0;
  try{if(transport)await transport.close();}catch(e){run.closeError=e.message;run.normalStop=false;}
  run.remainingMs=0;atomicJson(join(runDir,'run.json'),run);const latest=json(join(dir,'state.json'));
  const index=latest.attempts.findIndex(r=>r.phase===phase);latest.attempts[index]={...latest.attempts[index],...run};latest.active=null;
  if(!run.normalStop)latest.aborted=true;atomicJson(join(dir,'state.json'),latest);event(dir,'stopped',{phase,normalStop:run.normalStop,reason:run.stopReason,safetyReasons:run.safetyReasons});
  // Unknown shutdown/close retains the lock until an operator verifies the stopped device.
  run.lockRetained=Boolean(owned&&(!run.stopAck||run.stopError||run.closeError||!run.terminal||run.terminal.running||run.terminal.leftPWM||run.terminal.rightPWM));
  atomicJson(join(runDir,'run.json'),run);
  latest.attempts[index].lockRetained=run.lockRetained;atomicJson(join(dir,'state.json'),latest);
  if(!run.lockRetained&&existsSync(globalLock)&&json(globalLock).token===lockToken)unlinkSync(globalLock);
 }
 return run;
}
