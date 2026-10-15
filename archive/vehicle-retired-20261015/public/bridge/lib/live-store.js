import {readFileSync,writeFileSync,renameSync,mkdirSync,appendFileSync,existsSync,readdirSync} from 'node:fs';
import {dirname,resolve,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {randomUUID,createHash} from 'node:crypto';
import {parseDeviceReadback} from './device-readback.js';
export const PROJECT_ROOT=resolve(dirname(fileURLToPath(import.meta.url)),'../..');
export const GLOBAL_LIVE_LOCK=join(PROJECT_ROOT,'state','live-owner.lock');
export const json=f=>JSON.parse(readFileSync(f,'utf8'));
export function atomicJson(f,value){mkdirSync(dirname(f),{recursive:true});const tmp=f+'.tmp-'+randomUUID();writeFileSync(tmp,JSON.stringify(value,null,2),{flag:'wx'});renameSync(tmp,f);}
export function event(dir,type,value={}){appendFileSync(join(dir,'events.jsonl'),JSON.stringify({at:new Date().toISOString(),type,...value})+'\n');}
export function observations(dir,phase){
 const f=join(dir,'observations.jsonl');
 const all=existsSync(f)?readFileSync(f,'utf8').trim().split('\n').filter(Boolean).map(JSON.parse).filter(o=>o.phase===phase):[];
 if(!all.length)return null;
 const result={...(all.filter(o=>o.coverage==='final').at(-1)??all.at(-1))};
 for(const k of ['midwayTouch','obstacleContact','recontactBeforeStop','operatorAbort'])if(all.some(o=>o[k]===true))result[k]=true;
 return result;
}
export function rows(dir,phase){const f=join(dir,phase,'telemetry.jsonl');return existsSync(f)?readFileSync(f,'utf8').trim().split('\n').filter(Boolean).map(JSON.parse):[];}
/** Reconstruct transport receipts; run.json counters alone are not proof. */
export function gainReceipts(dir,run){
 const f=join(dir,'tune','raw.jsonl');if(!existsSync(f))return [];
 const receipts=[];let current=null,buffer='';
 for(const raw of readFileSync(f,'utf8').trim().split('\n').filter(Boolean).map(JSON.parse)){
  if(raw.direction==='TX'){
   const m=/^\[live,Gain,(\d+),(AngleKp|AngleKd),([^,\]]+)\]$/.exec(raw.data);
   if(m){current={sequence:Number(m[1]),name:m[2],requestedValue:Number(m[3]),txHostMs:raw.hostMs,ack:false,applied:null,readback:null};receipts.push(current);}
  }else if(raw.direction==='RX'){
   buffer+=raw.data;let nl;
   while((nl=buffer.indexOf('\n'))>=0){
    const line=buffer.slice(0,nl).trim();buffer=buffer.slice(nl+1);if(!current)continue;
    if(line==='OK,LiveGain')current.ack=true;
    let read;try{read=parseDeviceReadback(line);}catch{continue;}
    if(read?.key==='Live'&&read.value.sequence===current.sequence&&!read.value.pending)current.applied=read.value;
    if(read?.key===current.name&&current.applied)current.readback=read.value;
   }
  }
 }
 return receipts.map(r=>{
  const segment=run?.segments?.find(s=>s.sequence===r.sequence&&s.name===r.name);
  const duplicate=receipts.filter(x=>x.sequence===r.sequence).length!==1;
  return {...r,verified:!duplicate&&r.ack&&Number.isFinite(r.requestedValue)&&segment?.confirmed===true&&r.applied?.updates===r.sequence&&r.applied?.appliedTick===segment.appliedTick&&Number.isFinite(r.readback)&&Math.abs(r.readback-r.requestedValue)<=1e-6&&Math.abs(r.readback-segment.value)<=1e-6};
 });
}
export function sourceIdentity(){
 const h=createHash('sha256');
 for(const f of ['agent.md','tools/start-live-agnes.ps1','tools/launch-agnes-web.mjs','bridge/live-cli.js','bridge/live-worker.js','bridge/lib/live-policy.js','bridge/lib/live-metrics.js','bridge/lib/live-store.js','bridge/backends/serial.js','bridge/lib/device-readback.js','bridge/lib/protocol.js','.agh/skills/pid-live-tuning/SKILL.md','firmware/stm32-hc04/User/AutoTune.c','firmware/stm32-hc04/User/AutoTune.h','firmware/stm32-hc04/User/main.c','firmware/stm32-hc04/User/PID.c'])h.update(f).update(readFileSync(join(PROJECT_ROOT,f)));
 return h.digest('hex');
}
export async function requestWorker(dir,action,args={},timeoutMs=2200){
 if(!['analyze','adjust','stop'].includes(action))throw new Error('不支持的live IPC动作');
 if(!json(join(dir,'state.json')).active)throw new Error('没有活动worker');
 const id=randomUUID(),f=join(dir,'requests',id+'.json'),reply=join(dir,'replies',id+'.json');
 atomicJson(f,{id,action,args,createdAt:Date.now()});
 const end=Date.now()+timeoutMs;
 while(Date.now()<end){if(existsSync(reply)){const result=json(reply);if(result.ok!==true)throw new Error(result.error);return result;}await new Promise(r=>setTimeout(r,25));}
 throw new Error('live工具结果未知；不重试改参，请查看status/原始记录，必要时现场急停');
}
export function pendingRequests(dir){return readdirSync(join(dir,'requests')).filter(x=>/^[a-f\d-]{36}\.json$/.test(x)).sort();}
