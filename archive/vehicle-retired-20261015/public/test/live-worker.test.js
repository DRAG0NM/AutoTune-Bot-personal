import test from 'node:test';
import assert from 'node:assert/strict';
import {EventEmitter} from 'node:events';
import {mkdtempSync,rmSync,mkdirSync,existsSync,readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {randomUUID} from 'node:crypto';
import {runLiveWorker} from '../bridge/live-worker.js';
import {liveMain} from '../bridge/live-cli.js';
import {makePlan,makeApproval,hashPlan,LIVE_BASELINE} from '../bridge/lib/live-policy.js';
import {atomicJson,json,sourceIdentity,requestWorker} from '../bridge/lib/live-store.js';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
class DevicePort extends EventEmitter{
 static latest;
 constructor(){super();DevicePort.latest=this;this.isOpen=false;this.running=false;this.params={...LIVE_BASELINE};this.tick=10000;this.sequence=0;this.startTick=0;this.duration=0;this.max=0;this.appliedTick=0;this.writes=[];this.quiet=false;this.startCount=0;}
 emitLine(line){this.emit('data',Buffer.from(line+'\n'));}
 open(cb){this.isOpen=true;this.timer=setInterval(()=>{this.tick+=100;if(!this.quiet)this.emitLine(`T,${this.tick},${this.running?.5:-2.3},0,5,0.1,0.1,0`);},100);cb();}
 close(cb){clearInterval(this.timer);clearTimeout(this.lease);this.isOpen=false;cb();}
 drain(cb){cb();}
 write(frame,cb){this.writes.push(frame);cb();queueMicrotask(()=>{
  const p=frame.slice(1,-1).split(',');
  if(p[0]==='hb')return;
  if(p[0]==='read'){
   if(p[1]==='Version')this.emitLine('V,AutoTune-HC04,1.1.1');
   else if(p[1]==='Status')this.emitLine(`S,${this.tick},${+this.running},2,0,0,0,1`);
   else if(p[1]==='Live')this.emitLine(`L,${this.tick},${this.startTick},${this.duration},${this.max},${this.sequence},${this.appliedTick},${this.sequence},0,${+Boolean(this.rejected)}`);
   else this.emitLine(`P,${p[1]},${this.params[p[1]].toFixed(6)}`);
  }else if(p[0]==='slider'){assert.equal(this.running,false);this.params[p[1]]=Number(p[2]);this.emitLine('OK,'+p[1]);if(DevicePort.interruptTarget){const target=DevicePort.interruptTarget;DevicePort.interruptTarget=null;target.emit('SIGINT');}}
  else if(p[0]==='cmd'){if(p[1]==='Start'){this.running=true;this.startCount++;this.startTick=this.tick;this.lease=setTimeout(()=>{if(this.running){this.running=false;this.emitLine(`S,${this.startTick+this.duration},0,2,7,0,0,1`);}},this.duration);}else {this.running=false;clearTimeout(this.lease);}this.emitLine('OK,'+p[1]);}
  else if(p[0]==='live'&&p[1]==='Arm'){this.duration=Number(p[2]);this.max=Number(p[3]);this.sequence=0;this.emitLine('OK,LiveArm');}
  else if(p[0]==='live'&&p[1]==='Gain'){if(!this.dropGainAck)this.emitLine('OK,LiveGain');setTimeout(()=>{if(this.rejectNext)this.rejected=true;else{this.sequence=Number(p[2]);this.params[p[3]]=Number(p[4]);this.appliedTick=this.tick;}},10);}
 });}
}
function fixture(){
 const base=mkdtempSync(join(tmpdir(),'autotune-live-')),dir=join(base,'session'),lock=join(base,'owner.json');mkdirSync(dir);
 const plan=makePlan({mode:'real',port:'COM9999',firmwareSha256:'a'.repeat(64),codeHash:sourceIdentity(),baselineDurationMs:6000,tuneDurationMs:120000,candidateLimit:1,initialAngleDeg:-2.3,operator:{boundaryQuote:'目视前跑或接近围挡时按K1并接车',hardwareConfirmed:true,firmwareHashConfirmed:true,vehicleId:'fixture',ground:'fake',releaseMethod:'fake'}});
 atomicJson(join(dir,'plan.json'),plan);atomicJson(join(dir,'state.json'),{planHash:hashPlan(plan),sourceHash:plan.codeHash,attempts:[],active:null});
 return {base,dir,lock,plan};
}
function arm(f,phase){
 const token=randomUUID(),state=json(join(f.dir,'state.json')),a=makeApproval(f.plan,phase,'本次测试夹具确认启动');
 atomicJson(join(f.dir,'approvals',phase+'.json'),{...a,used:true});
 state.attempts.push({phase,approvalNonce:a.nonce});state.active={phase,lockToken:token};atomicJson(join(f.dir,'state.json'),state);atomicJson(f.lock,{token});return token;
}
async function started(f){for(let i=0;i<160;i++){if(json(join(f.dir,'state.json')).active?.run?.startConfirmed)return;await sleep(25);}throw new Error('fake worker未启动');}
async function observe(f,phase){const p=join(f.base,'obs.json'),coverage=json(join(f.dir,'state.json')).active?'current':'final';atomicJson(p,{phase,coverage,messageRef:'offline-fixture-message',releasedWithin2s:true,midwayTouch:false,obstacleContact:false,recontactBeforeStop:false,operatorAbort:false,quote:'此为离线夹具，释放及无接触由测试明确给定'});await liveMain(['observe','--dir',f.dir,'--file',p]);}
test('two phase worker/IPC chain exports both starts and refuses an update without time for its window', {timeout:45000},async()=>{
 const f=fixture();try{
  f.plan.tuneDurationMs=30000;atomicJson(join(f.dir,'plan.json'),f.plan);const initial=json(join(f.dir,'state.json'));initial.planHash=hashPlan(f.plan);atomicJson(join(f.dir,'state.json'),initial);
  let work=runLiveWorker({dir:f.dir,phase:'baseline',lockToken:arm(f,'baseline'),SerialPortClass:DevicePort,signalTarget:new EventEmitter(),globalLock:f.lock});
  await started(f);await observe(f,'baseline');const baseline=await work;assert.equal(baseline.normalStop,true);assert.equal(DevicePort.latest.startCount,1);
  await observe(f,'baseline');const a=await liveMain(['analyze','--dir',f.dir,'--phase','baseline']);assert.equal(a.analysis.eligible,true);
  work=runLiveWorker({dir:f.dir,phase:'tune',lockToken:arm(f,'tune'),SerialPortClass:DevicePort,signalTarget:new EventEmitter(),globalLock:f.lock});
  await started(f);await observe(f,'tune');await sleep(25400);
  const analysis=await requestWorker(f.dir,'analyze');assert.equal(analysis.analysis.decisionEligible,true);
  // Remaining <5s is insufficient for a full new window: request must reject before TX.
  await assert.rejects(requestWorker(f.dir,'adjust',{name:'AngleKp',value:5.1,analysisId:analysis.analysis.id,reason:'检查不足窗口时不强行改参'}),/剩余时限/);
  const run=await work;assert.equal(run.normalStop,true);assert.equal(DevicePort.latest.writes.some(x=>x.startsWith('[live,Gain')),false);
  assert.equal((await liveMain(['analyze','--dir',f.dir,'--phase','tune'])).analysis.eligible,false);
  await observe(f,'tune');assert.equal((await liveMain(['analyze','--dir',f.dir,'--phase','tune'])).analysis.eligible,true);
  const exported=await liveMain(['export','--dir',f.dir]);assert.equal(exported.manifest.attempts.length,2);assert.equal(exported.manifest.attempts.filter(x=>x.started).length,2);
  assert.equal(exported.manifest.tuningEvidence.toolLoopComplete,false);assert.equal(exported.manifest.tuningEvidence.gainTxCount,0);
 }finally{rmSync(f.base,{recursive:true,force:true});}
});
test('live adjustment confirms actual application tick and fresh next-segment analysis',{timeout:20000},async()=>{
 const f=fixture();try{
  const s=json(join(f.dir,'state.json'));s.planHash=hashPlan(f.plan);s.attempts=[{phase:'baseline',normalStop:true,analysis:{eligible:true,sequence:0}}];atomicJson(join(f.dir,'state.json'),s);
  const work=runLiveWorker({dir:f.dir,phase:'tune',lockToken:arm(f,'tune'),SerialPortClass:DevicePort,signalTarget:new EventEmitter(),globalLock:f.lock});
  await started(f);await observe(f,'tune');await sleep(5300);
  const a=await requestWorker(f.dir,'analyze');assert.equal(a.analysis.decisionEligible,true);assert.equal(a.analysis.eligible,false);
  const result=await liveMain(['adjust','--dir',f.dir,'--name','AngleKp','--value','5.1','--analysis',a.analysis.id,'--reason','模型选择的一步微调由测试调用模拟，不是模型证据']);
  assert.equal(result.sequence,1);assert.equal(result.value,5.1);assert.equal(result.appliedTick,DevicePort.latest.appliedTick);
  assert.equal(result.confirmed,true);assert.equal(result.verificationComplete,true);assert.equal(result.nextAnalysis.sequence,1);
  await assert.rejects(requestWorker(f.dir,'adjust',{name:'AngleKp',value:5,analysisId:a.analysis.id,reason:'旧分析不能重用'}),/预算|分析/);
  const next=await requestWorker(f.dir,'analyze');assert.equal(next.analysis.sequence,1);assert.equal(next.analysis.decisionEligible,true);
  await requestWorker(f.dir,'stop',{reason:'freeze-complete'});const r=await work;assert.equal(r.normalStop,true);assert.equal(r.updates,1);assert.equal(r.segments.length,2);
  const provisional=await liveMain(['export','--dir',f.dir]);assert.equal(provisional.manifest.tuningEvidence.toolLoopComplete,false);assert.equal(provisional.manifest.tuningEvidence.finallyValidatedUpdates,0);
  await observe(f,'tune');const final=await liveMain(['analyze','--dir',f.dir,'--phase','tune']);assert.equal(final.analysis.segments.length,2);assert(final.analysis.segments.every(s=>s.eligible));
  const exported=await liveMain(['export','--dir',f.dir]);assert.equal(exported.manifest.tuningEvidence.appliedUpdates,1);assert.equal(exported.manifest.tuningEvidence.finallyValidatedUpdates,1);assert.equal(exported.manifest.tuningEvidence.receipts[0].verified,true);assert.equal(exported.manifest.tuningEvidence.toolLoopComplete,true);
  assert.equal(DevicePort.latest.writes.filter(x=>x.startsWith('[live,Gain')).length,1);
  const raw=readFileSync(join(f.dir,'tune','raw.jsonl'),'utf8');assert.match(raw,/\[live,Gain,1,AngleKp,5.1\]/);
 }finally{rmSync(f.base,{recursive:true,force:true});}
});
test('independent no-frame monitor stops a silent device and blocks balance eligibility',{timeout:7000},async()=>{
 const f=fixture();try{const work=runLiveWorker({dir:f.dir,phase:'baseline',lockToken:arm(f,'baseline'),SerialPortClass:DevicePort,signalTarget:new EventEmitter(),globalLock:f.lock});await started(f);DevicePort.latest.quiet=true;const r=await work;assert.equal(r.normalStop,false);assert(r.safetyReasons.includes('no-frame-over-300ms'));assert.equal(r.terminal.running,false);assert.equal(json(join(f.dir,'state.json')).aborted,true);}finally{rmSync(f.base,{recursive:true,force:true});}
});
test('confirmed rejected candidate keeps prior controller running; unknown ACK stops despite actual device update',{timeout:20000},async()=>{
 for(const kind of ['rejectNext','dropGainAck']){
  const f=fixture();try{
   const s=json(join(f.dir,'state.json'));s.attempts=[{phase:'baseline',normalStop:true,analysis:{eligible:true,sequence:0}}];atomicJson(join(f.dir,'state.json'),s);
   const work=runLiveWorker({dir:f.dir,phase:'tune',lockToken:arm(f,'tune'),SerialPortClass:DevicePort,signalTarget:new EventEmitter(),globalLock:f.lock});
   await started(f);await observe(f,'tune');await sleep(5300);const a=await requestWorker(f.dir,'analyze');DevicePort.latest[kind]=true;
   const args={name:'AngleKp',value:5.1,analysisId:a.analysis.id,reason:'离线边界测试，不是实际AGNES'};
   if(kind==='rejectNext'){
    const r=await requestWorker(f.dir,'adjust',args);assert.equal(r.rejected,true);assert.equal(DevicePort.latest.running,true);assert.equal(DevicePort.latest.params.AngleKp,5);
    await assert.rejects(requestWorker(f.dir,'adjust',args),/不再改参/);await requestWorker(f.dir,'stop',{reason:'freeze-complete'});assert.equal((await work).normalStop,true);
   }else{
    await assert.rejects(requestWorker(f.dir,'adjust',args),/确认|未知|超时/);const r=await work;assert.equal(r.normalStop,false);assert(r.safetyReasons.some(x=>x.startsWith('gain-result-unknown')));assert.equal(r.terminal.running,false);
   }
  }finally{rmSync(f.base,{recursive:true,force:true});}
 }
});
test('operator interrupt during stopped parameter preparation prevents any later Start',{timeout:8000},async()=>{
 const f=fixture(),signals=new EventEmitter();try{DevicePort.interruptTarget=signals;const r=await runLiveWorker({dir:f.dir,phase:'baseline',lockToken:arm(f,'baseline'),SerialPortClass:DevicePort,signalTarget:signals,globalLock:f.lock});assert.equal(DevicePort.latest.writes.includes('[cmd,Start,1]'),false);assert.equal(r.startConfirmed,false);assert.equal(r.normalStop,false);assert.equal(r.terminal.running,false);}finally{DevicePort.interruptTarget=null;rmSync(f.base,{recursive:true,force:true});}
});
