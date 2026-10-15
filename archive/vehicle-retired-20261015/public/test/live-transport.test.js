import test from 'node:test';
import assert from 'node:assert/strict';
import {EventEmitter} from 'node:events';
import {openLiveTransport} from '../bridge/backends/serial.js';
class Port extends EventEmitter{
 constructor(){super();this.isOpen=false;this.writes=[];}
 open(cb){this.isOpen=true;cb();}
 close(cb){this.isOpen=false;cb();}
 write(frame,cb){this.writes.push(frame); cb();queueMicrotask(()=>this.emit('data',Buffer.from(frame==='[read,Version]'?'V,AutoTune-HC04,1.1.0\n':frame==='[read,Live]'?'L,4000,100,10000,3,1,3900,1,0\n':'OK,LiveGain\n')));}
 drain(cb){cb();}
}
test('live transport reuses real parser and accepts new exact ACK and application readback',async()=>{
 const raw=[];const t=await openLiveTransport({port:'unused-test',SerialPortClass:Port,onRaw:x=>raw.push(x),ackTimeoutMs:100});
 assert.equal((await t.read('Version')).version,'1.1.0');
 await t.command('[live,Gain,1,AngleKp,5.1]','LiveGain');
 assert.equal((await t.read('Live')).appliedTick,3900);
 await t.close();assert(raw.some(x=>x.direction==='TX'));assert(raw.some(x=>x.direction==='RX'));
});

test('Bluetooth connection setup has its own deadline while live writes keep a short deadline',async()=>{
 class SlowConnectPort extends Port{
  open(cb){setTimeout(()=>{this.isOpen=true;cb();},60);}
  drain(cb){setTimeout(cb,60);}
 }
 const t=await openLiveTransport({port:'unused-test',SerialPortClass:SlowConnectPort,openTimeoutMs:200,operationTimeoutMs:25,ackTimeoutMs:100});
 try{
  await assert.rejects(t.command('[live,Gain,1,AngleKp,5.1]','LiveGain'),/写入\/排空超时/);
 }finally{await t.close();}
});
