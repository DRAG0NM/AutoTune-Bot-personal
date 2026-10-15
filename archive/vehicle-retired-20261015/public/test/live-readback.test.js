import test from 'node:test';
import assert from 'node:assert/strict';
import {parseDeviceReadback} from '../bridge/lib/device-readback.js';
test('live readback separates queued acknowledgement from applied sequence and tick',()=>{
  assert.deepEqual(parseDeviceReadback('L,5000,100,10000,3,1,4900,1,0'),{key:'Live',value:{tick:5000,startTick:100,durationMs:10000,maxUpdates:3,sequence:1,appliedTick:4900,updates:1,pending:false}});
});
test('new lease and online guard faults are decoded without widening invalid status fields',()=>{
  assert.equal(parseDeviceReadback('S,12,0,2,7,0,0,1').value.fault,7);
  assert.equal(parseDeviceReadback('S,12,0,2,8,0,0,1').value.fault,8);
  assert.throws(()=>parseDeviceReadback('S,12,0,2,9,0,0,1'));
  assert.throws(()=>parseDeviceReadback('L,5000,100,10000,3,4,4900,4,0'));
});
test('known application rejection is distinct from an unknown applied result',()=>{
 assert.equal(parseDeviceReadback('L,5000,100,10000,3,0,0,0,0,1').value.changeRejected,true);
});
