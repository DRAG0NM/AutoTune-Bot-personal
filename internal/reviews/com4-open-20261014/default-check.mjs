import {openLiveTransport,loadSerialPort} from 'file:///D:/Stranger_things/hacksong/autotune-public/bridge/backends/serial.js';
import {performance} from 'node:perf_hooks';
import {writeFileSync} from 'node:fs';
const result={mode:'read-only-default-connection-check',port:'COM4',openDeadlineMs:4000,operationDeadlineMs:800,ackDeadlineMs:500,transmitted:[],startSent:false};
const loadBegan=performance.now(),SerialPortClass=await loadSerialPort();result.driverLoadMs=Math.round(performance.now()-loadBegan);
const began=performance.now();let t;
try{
 t=await openLiveTransport({port:'COM4',SerialPortClass,onRaw:r=>{if(r.direction==='TX')result.transmitted.push(r.data);}});
 result.openMs=Math.round(performance.now()-began);
 result.version=await t.read('Version');result.status=await t.read('Status');
}catch(e){result.error=e.message;result.elapsedMs=Math.round(performance.now()-began);process.exitCode=1;}
finally{if(t){try{await t.close();result.closed=true;}catch(e){result.closeError=e.message;process.exitCode=1;}}}
if(result.transmitted.some(x=>!/^\[read,(Version|Status)\]$/.test(x)))throw Error('unexpected diagnostic TX');
writeFileSync('D:/Stranger_things/hacksong/autotune-personal/internal/reviews/com4-open-20261014/default-check.json',JSON.stringify(result,null,2));
console.log(JSON.stringify(result));
