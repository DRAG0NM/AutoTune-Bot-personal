import { PARAM_LIMITS } from './protocol.js';

const uint32 = (n) => Number.isInteger(n) && n >= 0 && n <= 0xffffffff;

/** Parse the version, status and parameter responses defined by AutoTune-HC04. */
export function parseDeviceReadback(line) {
  const p = line.split(',');
  if (!['V', 'S', 'P', 'L'].includes(p[0])) return null;
  const invalid = () => { throw new Error(`固件读回格式无效: ${line}；状态未知`); };
  if (p[0] === 'L') {
    if (![9,10].includes(p.length) || p.slice(1).some(v => !/^\d+$/.test(v))) return invalid();
    const [tick,startTick,durationMs,maxUpdates,sequence,appliedTick,updates,pending] = p.slice(1).map(Number);
    if (![tick,startTick,appliedTick].every(uint32) || durationMs > 300000 || maxUpdates > 6 ||
        sequence !== updates || updates > maxUpdates || ![0,1].includes(pending)|| (p.length===10&&![0,1].includes(Number(p[9])))) return invalid();
    return {key:'Live',value:{tick,startTick,durationMs,maxUpdates,sequence,appliedTick,updates,pending:Boolean(pending),...(p.length===10?{changeRejected:Boolean(Number(p[9]))}:{})}};
  }
  if (p[0] === 'V') {
    if (p.length !== 3 || p[1] !== 'AutoTune-HC04' || !/^\d+\.\d+\.\d+$/.test(p[2])) return invalid();
    return { key: 'Version', value: { name: p[1], version: p[2] } };
  }
  if (p[0] === 'P') {
    const limits = Object.hasOwn(PARAM_LIMITS, p[1]) ? PARAM_LIMITS[p[1]] : null;
    if (p.length !== 3 || !limits || !/^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/.test(p[2])) return invalid();
    const value = Number(p[2]);
    if (!Number.isFinite(value) || value < limits[0] || value > limits[1]) return invalid();
    return { key: p[1], value };
  }
  if (p.length !== 8 || p.slice(1).some(v => !/^-?\d+$/.test(v))) return invalid();
  const [tick, running, owner, fault, leftPWM, rightPWM, ready] = p.slice(1).map(Number);
  if (!uint32(tick) || ![0, 1].includes(running) || ![0, 1, 2].includes(owner) ||
      fault < 0 || fault > 8 || Math.abs(leftPWM) > 100 || Math.abs(rightPWM) > 100 || ![0, 1].includes(ready)) return invalid();
  return { key: 'Status', value: { tick, running: Boolean(running), owner, fault, leftPWM, rightPWM, ready: Boolean(ready) } };
}
