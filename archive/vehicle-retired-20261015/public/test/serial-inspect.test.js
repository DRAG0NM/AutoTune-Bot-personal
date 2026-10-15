import test from 'node:test';
import assert from 'node:assert/strict';
import { inspectDevice } from '../bridge/backends/serial.js';
import { parseDeviceReadback } from '../bridge/lib/device-readback.js';
import { EventEmitter } from 'node:events';
class ReadOnlyPort extends EventEmitter {
    static instance;
    constructor() { super(); this.frames=[]; this.isOpen=false; this.constructor.instance=this; }
    open(cb) { this.isOpen=true; cb(); }
    write(frame,cb) {
      this.frames.push(frame);
      const name=/^\[read,(\w+)\]$/.exec(frame)?.[1];
      const line=name==='Version'?'V,AutoTune-HC04,1.0.0':name==='Status'?'S,100,0,0,0,0,0,1':`P,${name},0`;
      queueMicrotask(()=>this.emit('data',Buffer.from(line+'\n')));cb();
    }
    drain(cb) { cb(); }
    close(cb) { this.isOpen=false; cb(); }
}

test('inspect reads identity, status and all parameters without any motion command', async () => {
  const Port = ReadOnlyPort;
  const result=await inspectDevice({port:'FAKE',SerialPortClass:Port,ackTimeoutMs:10});
  assert.equal(result.status.running,false);
  assert.equal(result.parameters.AngleKi,0);
  assert.equal(Object.keys(result.parameters).length,10);
  assert.ok(Port.instance.frames.every(f=>f.startsWith('[read,')));
  assert.equal(Port.instance.isOpen,false);
});

test('inspect does not report success when the driver emits an error during close', async () => {
  class Port extends ReadOnlyPort {
    close(cb) { this.emit('error', new Error('inspect close error')); super.close(cb); }
  }
  await assert.rejects(inspectDevice({ port: 'FAKE', SerialPortClass: Port }), /inspect close error/);
  assert.equal(Port.instance.isOpen, false);
  assert.equal(Port.instance.listenerCount('data'), 0);
  assert.equal(Port.instance.listenerCount('error'), 0);
});

test('readback rejects parameter names inherited from Object.prototype', () => {
  for (const name of ['constructor', '__proto__', 'toString'])
    assert.throws(() => parseDeviceReadback(`P,${name},4`), /格式无效/);
});
