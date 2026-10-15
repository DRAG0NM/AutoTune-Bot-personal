import{readFileSync,existsSync,mkdirSync,writeFileSync}from'node:fs';
import{join}from'node:path';
const root='D:/Stranger_things/hacksong/autotune-public';
const read=p=>JSON.parse(readFileSync(p,'utf8'));
const lines=p=>existsSync(p)?readFileSync(p,'utf8').trim().split('\n').filter(Boolean).map(JSON.parse):[];
const audit=[];
for(const id of ['live-20261014-7','live-20261014-8','live-20261014-9','live-20261015-1','live-20261015-2']){
 const dir=join(root,'runs/live',id),run=read(join(dir,'baseline/run.json')),raw=lines(join(dir,'baseline/raw.jsonl')),telemetry=lines(join(dir,'baseline/telemetry.jsonl'));
 const start=raw.find(r=>r.direction==='TX'&&r.data==='[cmd,Start,1]');
 const stop=raw.find(r=>r.direction==='TX'&&r.data==='[cmd,Stop,1]'&&r.hostMs>start?.hostMs);
 let buffer='';const rx=[];
 for(const r of raw.filter(r=>r.direction==='RX')){buffer+=r.data;let nl;while((nl=buffer.indexOf('\n'))>=0){const line=buffer.slice(0,nl).trim();buffer=buffer.slice(nl+1);rx.push({hostMs:r.hostMs,line});}}
 const during=rx.filter(r=>r.hostMs>=start?.hostMs&&r.hostMs<=(stop?.hostMs??Infinity));
 const status=during.filter(r=>r.line.startsWith('S,')).map(r=>({hostMs:r.hostMs,tick:Number(r.line.split(',')[1]),running:Number(r.line.split(',')[2]),fault:Number(r.line.split(',')[4]),line:r.line}));
 const firstFault=status.find(s=>s.fault>0);
 const allT=rx.filter(r=>r.line.startsWith('T,')).map(r=>({hostMs:r.hostMs,line:r.line,tick:Number(r.line.split(',')[1])}));
 const beforeStop=allT.filter(r=>r.hostMs>=start?.hostMs&&r.hostMs<=stop?.hostMs);
 const afterStop=allT.filter(r=>r.hostMs>stop?.hostMs);
 const peaks=key=>telemetry.length?Math.max(...telemetry.map(t=>Math.abs(t[key]))):null;
 const angleMean=telemetry.length?telemetry.reduce((s,r)=>s+r.angle,0)/telemetry.length:null;
 const startIx=raw.indexOf(start);
 const rawEvidence=start?raw.slice(Math.max(0,startIx-2)).filter(r=>r.direction==='TX'||r.data.includes('S,')||r.data.includes('OK,Start')).map(r=>({direction:r.direction,afterStartMs:+(r.hostMs-start.hostMs).toFixed(3),data:r.data})):[];
 audit.push({id,startCommandAttempted:run.startCommandAttempted??false,startConfirmed:run.startConfirmed,normalStop:run.normalStop,error:run.error,stopReason:run.stopReason,terminal:run.terminal,updates:run.updates,registeredDurationMs:run.durationMs,startSendToStopIntentMs:run.stopRequestedHostMs-run.startSendHostMs,ackToStopIntentMs:run.stopRequestedHostMs-run.startAckHostMs,firstFault,firstFaultDeviceElapsedMs:firstFault&&Number.isFinite(run.startTick)?firstFault.tick-run.startTick:null,telemetryCount:telemetry.length,rawDuringT:beforeStop.length,rawAfterStopT:afterStop.length,lastFrames:telemetry.slice(-5),peaks:Object.fromEntries(['angle','out','spdL','spdR','target'].map(k=>[k,peaks(k)])),angleMean,observation:lines(join(dir,'observations.jsonl')),gainTx:raw.filter(r=>r.direction==='TX'&&r.data.startsWith('[live,Gain')).length,rawEvidence});
}
mkdirSync(new URL('.',import.meta.url),{recursive:true});writeFileSync(new URL('audit.json',import.meta.url),JSON.stringify(audit,null,2));
console.log(JSON.stringify(audit.map(({rawEvidence,...x})=>x),null,2));
