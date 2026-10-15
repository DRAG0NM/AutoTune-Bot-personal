import test from 'node:test';
import assert from 'node:assert/strict';
import {makePlan,makeApproval,checkStart,checkAdjustment,checkPreflight,LIVE_BASELINE} from '../bridge/lib/live-policy.js';
const cfg={mode:'real',port:'COM4',firmwareSha256:'a'.repeat(64),initialAngleDeg:-2.3,operator:{boundaryQuote:'前跑靠近围挡即按K1，随后接车',firmwareHashConfirmed:true,hardwareConfirmed:true,vehicleId:'car-01',ground:'瓷砖',releaseMethod:'support-departure'}};
test('plan freezes the vehicle prior and rejects invalid ports, unknown modes and oversized budgets',()=>{
 const p=makePlan(cfg); assert.deepEqual(p.baseline,LIVE_BASELINE); assert.equal(p.tuneDurationMs,120000);
 for(const duration of [30000,120000,300000])assert.equal(makePlan({...cfg,tuneDurationMs:duration}).tuneDurationMs,duration);
 for(const patch of [{port:'COM4（待确认）'},{mode:'sim'},{candidateLimit:7},{tuneDurationMs:300001},{tuneDurationMs:29999},{initialAngleDeg:-6}])assert.throws(()=>makePlan({...cfg,...patch}));
});
test('each of two starts consumes its own fresh phase-bound approval; baseline failure blocks tune',()=>{
 const p=makePlan(cfg),now=1000000,a=makeApproval(p,'baseline','现在确认第一次启动',now);
 assert.doesNotThrow(()=>checkStart(p,{attempts:[]},a,'baseline',now));
 for(const ap of [{...a,used:true},{...a,planHash:'x'},{...a,phase:'tune'},{...a,issuedAt:now-600001}])assert.throws(()=>checkStart(p,{attempts:[]},ap,'baseline',now));
 assert.throws(()=>checkStart(p,{attempts:[{phase:'baseline'}]},a,'baseline',now));
 assert.throws(()=>checkStart(p,{attempts:[{phase:'baseline',normalStop:true,analysis:{eligible:false}}]},makeApproval(p,'tune','确认第二次',now),'tune',now));
});
test('online decisions require current eligible analysis and bounded single-variable step',()=>{
 const p=makePlan(cfg),s={phase:'tune',running:true,sequence:0,updates:0,gains:{AngleKp:5,AngleKd:5}},a={id:'a1',decisionEligible:true,sequence:0,phase:'tune',createdAt:1000};
 assert.doesNotThrow(()=>checkAdjustment(p,s,{name:'AngleKp',value:5.1,reason:'根据当前段振荡',analysisId:'a1'},a,1100));
 for(const r of [{name:'AngleKi',value:.1},{name:'AngleKp',value:5.3},{name:'AngleKd',value:5.2},{name:'AngleKp',value:5.1,analysisId:'wrong'}])assert.throws(()=>checkAdjustment(p,s,{reason:'x',analysisId:'a1',...r},a,1100));
 assert.throws(()=>checkAdjustment(p,s,{name:'AngleKp',value:5.1,reason:'x',analysisId:'a1'},{...a,decisionEligible:false},1100));
 assert.throws(()=>checkAdjustment(p,s,{name:'AngleKp',value:5.1,reason:'x',analysisId:'a1'},a,31001),/过期/);
});
test('contextual short approval remains phase bound, and fresh telemetry must support a slow decision',()=>{
 const p=makePlan(cfg),a=makeApproval(p,'baseline','启动',1000);
 assert.doesNotThrow(()=>checkStart(p,{attempts:[]},a,'baseline',1001));
 assert.throws(()=>checkStart(p,{attempts:[]},a,'tune',1001));
 const cited={sequence:0,metrics:{rms:.4,peak:1,meanWheelSpeed:0}};
 assert.doesNotThrow(()=>checkPreflight(cited,{...cited,decisionEligible:true}));
 assert.throws(()=>checkPreflight(cited,{...cited,decisionEligible:true,metrics:{rms:1,peak:1,meanWheelSpeed:0}}),/偏离/);
 assert.throws(()=>checkPreflight(cited,{...cited,decisionEligible:false}));
});
