import test from 'node:test';
import assert from 'node:assert/strict';
import {analyzeWindow} from '../bridge/lib/live-metrics.js';
const rows=()=>Array.from({length:61},(_,i)=>({ms:i*100,hostMs:1000+i*100,angle:1,target:0,out:8,spdL:.1,spdR:.1,errInt:0}));
const obs={coverage:'final',releasedWithin2s:true,quote:'蓝灯后两秒内车完全脱离，无碰撞接触',midwayTouch:false,obstacleContact:false,recontactBeforeStop:false,operatorAbort:false};
test('fixed complete device window begins after conservative release and settle, gives hand-calculated RMS',()=>{
 const a=analyzeWindow(rows(),{startHostMs:1000,releaseUpperHostMs:3000,appliedTick:0,sequence:0,phase:'baseline',observation:obs});
 assert.equal(a.eligible,true);assert.equal(a.metrics.rms,1);assert.equal(a.metrics.inBandRatio,1);assert.equal(a.samples,31);assert.equal(a.balancePoint.identified,false);
});
test('current release enables conditional online decisions without inventing future no-contact facts',()=>{
 const opt={releaseUpperHostMs:3000,appliedTick:0,sequence:0,phase:'tune',observation:{coverage:'current',releasedWithin2s:true,quote:'已在蓝灯后立刻脱离'},latest:true};
 const a=analyzeWindow(rows(),opt);assert.equal(a.decisionEligible,true);assert.equal(a.eligible,false);
 assert.equal(analyzeWindow(rows(),{...opt,latest:false}).eligible,false);
 assert.equal(analyzeWindow(rows(),{...opt,observation:{...opt.observation,obstacleContact:true}}).decisionEligible,false);
});
test('missing frames, null numeric values and absent or contradictory operator reports never rank',()=>{
 const opt={releaseUpperHostMs:3000,appliedTick:0,sequence:0,phase:'tune',observation:obs};
 for(const r of [rows().filter(x=>x.ms!==4000),rows().map(x=>x.ms===4000?{...x,angle:null}:x),rows().reverse()])assert.equal(analyzeWindow(r,opt).eligible,false);
 assert.equal(analyzeWindow(rows(),{...opt,observation:null}).eligible,false);
 assert.equal(analyzeWindow(rows(),{...opt,observation:{...obs,obstacleContact:true}}).eligible,false);
});
test('a new gain application requires a fresh complete window and never reuses older segment samples',()=>{
 assert.equal(analyzeWindow(rows(),{releaseUpperHostMs:3000,appliedTick:4000,sequence:1,phase:'tune',observation:obs}).eligible,false);
});
test('online decision window follows current data instead of refreshing an old first-window timestamp',()=>{
 const data=Array.from({length:121},(_,i)=>({ms:i*100,hostMs:1000+i*100,angle:i<90?1:.5,target:0,out:8,spdL:0,spdR:0,errInt:0}));
 const a=analyzeWindow(data,{releaseUpperHostMs:3000,appliedTick:0,sequence:0,phase:'tune',observation:obs,latest:true});
 assert.equal(a.tickFrom,9000);assert.equal(a.tickTo,12000);assert.equal(a.metrics.rms,.5);assert.equal(a.sampleHostEndMs,13000);
});
