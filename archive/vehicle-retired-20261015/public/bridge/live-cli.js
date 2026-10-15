#!/usr/bin/env node
import {readFileSync,writeFileSync,mkdirSync,existsSync,openSync,closeSync,unlinkSync,readdirSync} from 'node:fs';
import {resolve,join,isAbsolute} from 'node:path';
import {spawn} from 'node:child_process';
import {randomUUID,createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {makePlan,makeApproval,checkStart,hashPlan} from './lib/live-policy.js';
import {analyzeWindow} from './lib/live-metrics.js';
import {json,atomicJson,event,observations,rows,gainReceipts,PROJECT_ROOT,GLOBAL_LIVE_LOCK,requestWorker,sourceIdentity} from './lib/live-store.js';
const allow={plan:['file','dir'],approve:['dir','phase','quote','message-ref'],start:['dir','phase'],status:['dir'],release:['dir','within-2s','quote','message-ref'],observe:['dir','file'],analyze:['dir','phase','wait-ms'],adjust:['dir','name','value','analysis','reason','wait-ms'],stop:['dir','reason'],export:['dir'],_worker:['dir','phase','token']};
const pause=ms=>new Promise(r=>setTimeout(r,ms));
export function failedStartOutcome(phase,attempt){
 const stopped=attempt?.terminal?.running===false&&attempt.terminal.leftPWM===0&&attempt.terminal.rightPWM===0;
 return {ok:false,phase,started:attempt?.startConfirmed===true?true:attempt?.startCommandAttempted===true?'unknown':false,startCommandAttempted:attempt?.startCommandAttempted===true,deviceState:stopped?'confirmed-stopped':'unknown',attempt,note:'若已发Start或收到ACK，不能由最终失败/PWM0推断此前从未启动。'};
}
export function parseLiveArgs(argv){
 const [cmd,...rest]=argv;if(!Object.hasOwn(allow,cmd))throw new Error('用法：node bridge/live-cli.js plan|approve|start|status|observe|analyze|adjust|stop|export --dir <绝对会话路径>');
 const f={};for(let i=0;i<rest.length;i++){
  const key=rest[i].replace(/^--/,'');if(rest[i]==='--json')continue;
  if(!rest[i].startsWith('--')||!allow[cmd].includes(key)||Object.hasOwn(f,key)||!rest[i+1]||rest[i+1].startsWith('--'))throw new Error('未知/重复/缺值选项:'+rest[i]);
  f[key]=rest[++i];
 }
 if(!f.dir||!isAbsolute(f.dir)||(process.platform==='win32'&&!/^[A-Za-z]:[\\/]/.test(f.dir)))throw new Error('--dir 必须是本机绝对路径；Windows须传D:/...，不接受/mnt或UNC');
 if(f.file&&(!isAbsolute(f.file)||(process.platform==='win32'&&!/^[A-Za-z]:[\\/]/.test(f.file))))throw new Error('--file 必须是本机绝对路径');
 return {cmd,f,dir:resolve(f.dir)};
}
export async function liveMain(argv){
 const {cmd,f,dir}=parseLiveArgs(argv),planFile=join(dir,'plan.json'),stateFile=join(dir,'state.json');
 if(['approve','start','analyze','_worker'].includes(cmd)&&!['baseline','tune'].includes(f.phase))throw new Error('未知启动/分析阶段');
 if(cmd==='plan'&&f.file){
  if(existsSync(dir))throw new Error('新会话目录必须不存在；不覆盖旧数据');
  const p=makePlan({...json(resolve(f.file)),codeHash:sourceIdentity()});
  mkdirSync(dir,{recursive:true});atomicJson(planFile,p);atomicJson(stateFile,{planHash:hashPlan(p),sourceHash:p.codeHash,attempts:[],active:null,aborted:false});
  event(dir,'planned',{planHash:hashPlan(p)});return {ok:true,plan:p,planHash:hashPlan(p),openedSerial:false};
 }
 const plan=json(planFile),state=json(stateFile);
 if(cmd==='plan')return {ok:true,plan,state,openedSerial:false};
 if(cmd==='status'){
  const queriedAt=Date.now(),run=state.active?.run,ageMs=run?queriedAt-run.savedAt:null,fresh=Number.isFinite(ageMs)&&ageMs>=0&&ageMs<=1000;
  const last=state.attempts.at(-1),stopped=last?.terminal?.running===false&&last.terminal.leftPWM===0&&last.terminal.rightPWM===0&&!last.lockRetained;
  const liveState=!state.active?(last?(stopped?'confirmed-stopped':'unknown-device-state'):'not-started-this-session'):!fresh?'unknown-stale-or-preparing':run.stopReason?'stopping-snapshot':run.startConfirmed&&run.running?'running-snapshot':'preparing-snapshot';
  return {ok:true,queriedAt,sampledAt:run?.savedAt??null,ageMs,liveState,remainingMs:liveState==='running-snapshot'?Math.max(0,run.remainingMs-ageMs):null,updates:run?.updates??state.attempts.at(-1)?.updates??0,planHash:state.planHash,state:{aborted:state.aborted,active:state.active?{phase:state.active.phase,startConfirmed:run?.startConfirmed??false}:null,attempts:state.attempts.map(r=>({phase:r.phase,startConfirmed:r.startConfirmed??false,normalStop:r.normalStop??false,updates:r.updates??0,stopReason:r.stopReason,error:r.error}))},note:'状态仅代表sampledAt；过期时不能声称现在仍运行。',openedSerial:false};
 }
 if(cmd==='approve'){
  if(typeof f['message-ref']!=='string'||f['message-ref'].trim().length<2)throw new Error('必须引用真实操作者确认消息；AGNES不得伪造');
  const a={...makeApproval(plan,f.phase,f.quote),messageRef:f['message-ref']};checkStart(plan,state,a,f.phase);
  mkdirSync(join(dir,'approvals'),{recursive:true});const path=join(dir,'approvals',f.phase+'.json');
  if(existsSync(path)&&json(path).used===true)throw new Error('该阶段批准已使用');
  atomicJson(path,a);event(dir,'approved',{phase:f.phase,nonce:a.nonce,messageRef:a.messageRef,quote:a.quote});return {ok:true,phase:f.phase,nonce:a.nonce,openedSerial:false};
 }
 if(cmd==='start'){
  if(plan.codeHash!==sourceIdentity()||state.sourceHash!==plan.codeHash)throw new Error('批准后源码变化；建立新会话');
  const aFile=join(dir,'approvals',f.phase+'.json');
  const a=existsSync(aFile)?json(aFile):null;checkStart(plan,state,a,f.phase);
  mkdirSync(join(PROJECT_ROOT,'state'),{recursive:true});const token=randomUUID();
  const lock=openSync(GLOBAL_LIVE_LOCK,'wx');writeFileSync(lock,JSON.stringify({token,dir,phase:f.phase,pid:process.pid,at:Date.now()}));closeSync(lock);
  let dispatched=false;
  try{
   const current=json(stateFile);checkStart(plan,current,json(aFile),f.phase);a.used=true;a.usedAt=Date.now();atomicJson(aFile,a);
   current.attempts.push({phase:f.phase,approvalNonce:a.nonce,approvalQuote:a.quote,approvalMessageRef:a.messageRef,registeredAt:new Date().toISOString()});current.active={phase:f.phase,lockToken:token};atomicJson(stateFile,current);
   event(dir,'start-intent',{phase:f.phase,nonce:a.nonce});
   const fd=openSync(join(dir,'worker-'+f.phase+'.log'),'a');
   const child=spawn(process.execPath,[fileURLToPath(import.meta.url),'_worker','--dir',dir,'--phase',f.phase,'--token',token],{cwd:PROJECT_ROOT,detached:true,windowsHide:true,stdio:['ignore',fd,fd]});closeSync(fd);
   child.once('error',error=>{const s=json(stateFile);s.active=null;s.aborted=true;s.attempts.at(-1).dispatchError=error.message;atomicJson(stateFile,s);if(existsSync(GLOBAL_LIVE_LOCK)&&json(GLOBAL_LIVE_LOCK).token===token)unlinkSync(GLOBAL_LIVE_LOCK);});
   child.unref();dispatched=true;
   const end=Date.now()+10000;
   while(Date.now()<end){const s=json(stateFile);if(s.active?.run?.startConfirmed)return {ok:true,phase:f.phase,started:true,run:s.active.run,workerPid:child.pid};if(!s.active)return failedStartOutcome(f.phase,s.attempts.at(-1));await pause(50);}
   return {ok:true,phase:f.phase,started:null,status:'dispatched-awaiting-readback',workerPid:child.pid,note:'查询status；不要重试Start'};
  }finally{if(!dispatched){const s=json(stateFile);if(s.active?.lockToken===token){s.active=null;s.aborted=true;atomicJson(stateFile,s);}if(existsSync(GLOBAL_LIVE_LOCK)&&json(GLOBAL_LIVE_LOCK).token===token)unlinkSync(GLOBAL_LIVE_LOCK);}}
 }
 if(cmd==='_worker'){const {runLiveWorker}=await import('./live-worker.js');return {ok:true,run:await runLiveWorker({dir,phase:f.phase,lockToken:f.token})};}
 if(cmd==='observe'||cmd==='release'){
  if(cmd==='release'&&(!['true','false'].includes(f['within-2s'])||state.active?.phase!=='tune'))throw new Error('release只用于本次tune运行，必须真实确认within-2s true/false');
  const o=cmd==='release'?{phase:'tune',coverage:'current',releasedWithin2s:f['within-2s']==='true',quote:f.quote,messageRef:f['message-ref']}:json(resolve(f.file));if(!['baseline','tune'].includes(o.phase)||!['current','final'].includes(o.coverage)||typeof o.quote!=='string'||o.quote.trim().length<2||typeof o.releasedWithin2s!=='boolean')throw new Error('需本次明确释放口述、phase及current/final覆盖范围');
  if(typeof o.messageRef!=='string'||o.messageRef.trim().length<2)throw new Error('观察须引用本阶段实际操作者消息');
  for(const k of ['midwayTouch','obstacleContact','recontactBeforeStop','operatorAbort'])if((o.coverage==='final'&&typeof o[k]!=='boolean')||(o.coverage==='current'&&o[k]!==undefined&&typeof o[k]!=='boolean'))throw new Error('观察字段必须是真实明确的true/false，或current阶段不提供:'+k);
  if(o.coverage==='current'&&(state.active?.phase!==o.phase||!state.active?.run?.startConfirmed))throw new Error('current观察只能在本阶段实际运行期间记录');
  if(o.coverage==='final'&&state.active)throw new Error('final观察只能在阶段结束后追加');
  if(!state.attempts.some(r=>r.phase===o.phase))throw new Error('该阶段尚未启动登记');
  const observation={...o,recordedAt:new Date().toISOString(),source:'operator-report',postHoc:o.coverage==='final'};
  // append-only observation facts; later clean reports cannot erase an earlier collision.
  const {appendFileSync}=await import('node:fs');appendFileSync(join(dir,'observations.jsonl'),JSON.stringify(observation)+'\n');event(dir,'observation',{phase:o.phase});return {ok:true,observation,openedSerial:false};
 }
 if(cmd==='analyze'){
  const phase=f.phase;if(!['baseline','tune'].includes(phase))throw new Error('未知分析阶段');
  const wait=Number(f['wait-ms']??0);if(!Number.isInteger(wait)||wait<0||wait>6000)throw new Error('等待窗口时间只能0..6000ms');
  const end=Date.now()+wait;
  let current=json(stateFile);
  while(current.active?.phase===phase&&Date.now()<end){
   const r=current.active.run;
   const preview=r?analyzeWindow(rows(dir,phase),{releaseUpperHostMs:r.releaseUpperHostMs,appliedTick:r.appliedTick,sequence:r.sequence,phase,observation:observations(dir,phase),latest:true}):null;
   if(preview?.decisionEligible)break;await pause(100);current=json(stateFile);
  }
  if(current.active){if(current.active.phase!==phase)throw new Error('请先完成当前阶段');return requestWorker(dir,'analyze');}
  const run=json(join(dir,phase,'run.json'));
  const a=analyzeWindow(rows(dir,phase),{releaseUpperHostMs:run.releaseUpperHostMs,appliedTick:run.appliedTick,sequence:run.sequence,phase,observation:observations(dir,phase)});
  if(run.normalStop!==true){a.eligible=false;a.decisionEligible=false;a.reasons.push('run-did-not-stop-normally');}
  a.gains=run.gains;a.planHash=state.planHash;
  // Final validation covers every fixed parameter segment, not just the last one.
  a.segments=(run.segments??[]).map((segment,i)=>{
   const endTick=run.segments[i+1]?.appliedTick;
   const data=rows(dir,phase).filter(r=>endTick===undefined||((r.ms-endTick+0x100000000)%0x100000000)>0x7fffffff);
   const report=analyzeWindow(data,{releaseUpperHostMs:run.releaseUpperHostMs,appliedTick:segment.appliedTick,sequence:segment.sequence,phase,observation:observations(dir,phase)});
   return {...report,gains:segment.gains,eligible:report.eligible&&run.normalStop===true};
  });
  atomicJson(join(dir,phase,'analysis-'+a.id+'.json'),a);current.attempts.find(r=>r.phase===phase).analysis=a;atomicJson(stateFile,current);event(dir,'analysis',{phase,id:a.id,eligible:a.eligible});return {ok:true,analysis:a,openedSerial:false};
 }
 if(cmd==='adjust'){
  if(typeof f.value!=='string'||!f.value.trim())throw new Error('缺少数值');
  const wait=Number(f['wait-ms']??6000);if(!Number.isInteger(wait)||wait<0||wait>6000)throw new Error('等待窗口时间只能0..6000ms');
  const result=await requestWorker(dir,'adjust',{name:f.name,value:Number(f.value),analysisId:f.analysis,reason:f.reason});
  if(result.rejected)return result;
  // No second Gain transmission: wait for telemetry of the confirmed sequence.
  try{
   const next=await liveMain(['analyze','--dir',dir,'--phase','tune','--wait-ms',String(wait)]);
   return {...result,nextAnalysis:next.analysis,verificationComplete:next.analysis?.sequence===result.sequence&&next.analysis?.decisionEligible===true,note:'生效成功与新窗口验证分开；未验证不能声称改善。'};
  }catch(e){return {...result,verificationComplete:false,verificationError:e.message,note:'Gain已确认生效；窗口验证未完成，核对status，不重发Gain。'};}
 }
 if(cmd==='stop')return requestWorker(dir,'stop',{reason:f.reason??'operator-abort'});
 if(cmd==='export'){
  if(state.active)throw new Error('先结束活动会话再导出');
  const files=[];const walk=(base,prefix='')=>{for(const d of readdirSync(base,{withFileTypes:true})){const rel=prefix+d.name;if(d.isDirectory())walk(join(base,d.name),rel+'/');else if(d.name!=='manifest.json'&&!/^worker-.*\.log$/.test(d.name))files.push({path:rel,sha256:createHash('sha256').update(readFileSync(join(base,d.name))).digest('hex')});}};walk(dir);
  const tune=state.attempts.find(r=>r.phase==='tune');
  const receipts=gainReceipts(dir,tune);
  const applied=tune?.segments?.filter(s=>s.sequence>0&&receipts.some(r=>r.sequence===s.sequence&&r.verified))??[];
  const verified=applied.filter(s=>tune.analysis?.segments?.some(a=>a.sequence===s.sequence&&a.eligible));
  const baselineValidated=state.attempts.some(r=>r.phase==='baseline'&&r.normalStop&&r.analysis?.eligible);
  const tuningEvidence={reportedUpdates:tune?.updates??0,gainTxCount:receipts.length,appliedUpdates:applied.length,finallyValidatedUpdates:verified.length,baselineValidated,toolLoopComplete:Boolean(baselineValidated&&tune?.normalStop===true&&tune.analysis?.segments?.every(s=>s.eligible)&&applied.length>0&&applied.length===tune.updates&&verified.length===applied.length),reason:!applied.length?'no-confirmed-parameter-adjustment':verified.length!==applied.length?'missing-final-candidate-validation':'applied-and-finally-validated',receipts,gainReadbacks:applied.map(s=>({sequence:s.sequence,appliedTick:s.appliedTick,name:s.name,value:s.value,readback:s.readback}))};
  const manifest={schema:'live-export/2',at:new Date().toISOString(),planHash:state.planHash,sourceHash:state.sourceHash,firmwareSha256:plan.firmwareSha256,tuningEvidence,attempts:state.attempts.map(r=>({phase:r.phase,started:r.startConfirmed===true,normalStop:r.normalStop===true,updates:r.updates??0,analysisId:r.analysis?.id??null,eligible:r.analysis?.eligible??false})),files,modelEvidence:'须另导出AGH并核对实际用户确认、analyze/adjust调用及模型；本manifest不证明模型参与',physicalValidation:'两次同次探索，不能替代独立重启重复'};
  atomicJson(join(dir,'manifest.json'),manifest);return {ok:true,manifest,openedSerial:false};
 }
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))liveMain(process.argv.slice(2)).then(r=>{console.log(JSON.stringify(r));if(r.ok===false)process.exitCode=1;}).catch(e=>{console.error(JSON.stringify({ok:false,error:e.message,deviceState:'unknown-unless-readback-recorded'}));process.exitCode=1;});
