import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {gainReceipts} from '../bridge/lib/live-store.js';
import {parseDeviceReadback} from '../bridge/lib/device-readback.js';
test('minute lease readback accepts 5 minutes and rejects excess without truncation',()=>{
 assert.equal(parseDeviceReadback('L,100,100,300000,3,1,4000,1,0,0').value.durationMs,300000);
 assert.throws(()=>parseDeviceReadback('L,100,100,300001,3,1,4000,1,0,0'));
});
test('raw proof requires one Gain TX, ACK, applied sequence/tick and matching parameter RX',()=>{
 const dir=mkdtempSync(join(tmpdir(),'gain-proof-'));mkdirSync(join(dir,'tune'));
 const run={segments:[{sequence:1,name:'AngleKp',value:5.1,appliedTick:4000,confirmed:true}]};
 const tx={direction:'TX',data:'[live,Gain,1,AngleKp,5.1]',hostMs:100};
 const rx=data=>({direction:'RX',data,hostMs:200});
 const write=data=>writeFileSync(join(dir,'tune','raw.jsonl'),data.map(x=>JSON.stringify(x)).join('\n')+'\n');
 try{
  write([tx,rx('OK,Live'),rx('Gain\nL,4100,100,120000,3,1,4000,1,0,0\nP,AngleKp,5.100000\n')]);
  assert.equal(gainReceipts(dir,run)[0].verified,true);
  for(const bad of [
   [tx,rx('L,4100,100,120000,3,1,4000,1,0,0\nP,AngleKp,5.100000\n')],
   [tx,rx('OK,LiveGain\nL,4100,100,120000,3,1,4000,1,1,0\nP,AngleKp,5.100000\n')],
   [tx,rx('OK,LiveGain\nL,4100,100,120000,3,1,4000,1,0,0\nP,AngleKp,5.000000\n')],
   [tx,tx,rx('OK,LiveGain\nL,4100,100,120000,3,1,4000,1,0,0\nP,AngleKp,5.100000\n')]
  ]){write(bad);assert(gainReceipts(dir,run).every(r=>r.verified===false));}
  write([]);assert.equal(gainReceipts(dir,run).length,0);
 }finally{rmSync(dir,{recursive:true,force:true});}
});
