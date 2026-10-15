import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,existsSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {liveMain,parseLiveArgs,failedStartOutcome} from '../bridge/live-cli.js';
import {atomicJson,json,observations} from '../bridge/lib/live-store.js';
test('strict CLI rejects ambiguous flags, relative campaign and phase traversal before any transport',()=>{
 for(const a of [['start','--dir','relative'],['status','--dir','D:/x','--unknown','x'],['start','--dir','D:/x','--dir','D:/y']])assert.throws(()=>parseLiveArgs(a));
 if(process.platform==='win32')for(const d of ['/mnt/d/x','\\\\server\\share\\x'])assert.throws(()=>parseLiveArgs(['status','--dir',d]));
});
test('a start that fails after ACK is still reported started; absent ACK after TX is unknown',()=>{
 const terminal={running:false,leftPWM:0,rightPWM:0};
 assert.equal(failedStartOutcome('baseline',{startCommandAttempted:true,startConfirmed:true,terminal}).started,true);
 assert.equal(failedStartOutcome('baseline',{startCommandAttempted:true,startConfirmed:false,terminal}).started,'unknown');
 assert.equal(failedStartOutcome('baseline',{startCommandAttempted:false}).started,false);
 assert.equal(failedStartOutcome('baseline',{}).deviceState,'unknown');
});
test('current observations cannot cross phases or certify the future; final anomalies cannot be erased',async()=>{
 const base=mkdtempSync(join(tmpdir(),'live-observation-')),dir=join(base,'session'),file=join(base,'observation.json');
 try{
  atomicJson(join(dir,'plan.json'),{});atomicJson(join(dir,'state.json'),{attempts:[{phase:'baseline'},{phase:'tune'}],active:{phase:'tune',run:{startConfirmed:true}}});
  const current={phase:'tune',coverage:'current',releasedWithin2s:true,quote:'本轮已经脱离支架',messageRef:'current-tune-user'};
  atomicJson(file,{...current,phase:'baseline'});await assert.rejects(liveMain(['observe','--dir',dir,'--file',file]),/本阶段/);
  atomicJson(file,current);assert.equal((await liveMain(['observe','--dir',dir,'--file',file])).observation.postHoc,false);
  const released=await liveMain(['release','--dir',dir,'--within-2s','true','--quote','本轮立即脱离支架','--message-ref','current-tune-user']);assert.equal(released.observation.coverage,'current');assert.equal(released.observation.midwayTouch,undefined);
  atomicJson(file,{...current,coverage:'final'});await assert.rejects(liveMain(['observe','--dir',dir,'--file',file]),/明确|结束/);
  const state=json(join(dir,'state.json'));state.active=null;atomicJson(join(dir,'state.json'),state);
  const final={...current,coverage:'final',midwayTouch:false,obstacleContact:true,recontactBeforeStop:false,operatorAbort:false};
  atomicJson(file,final);await liveMain(['observe','--dir',dir,'--file',file]);
  atomicJson(file,{...final,obstacleContact:false});await liveMain(['observe','--dir',dir,'--file',file]);assert.equal(observations(dir,'tune').obstacleContact,true);
 }finally{rmSync(base,{recursive:true,force:true});}
});
test('status marks old running snapshots unknown instead of claiming current remaining time',async()=>{
 const base=mkdtempSync(join(tmpdir(),'live-status-')),dir=join(base,'session');
 try{
  atomicJson(join(dir,'plan.json'),{});atomicJson(join(dir,'state.json'),{attempts:[],active:{phase:'tune',run:{running:true,savedAt:Date.now()-3000,remainingMs:20000}}});
  const stale=await liveMain(['status','--dir',dir]);assert.equal(stale.liveState,'unknown-stale-or-preparing');assert.equal(stale.remainingMs,null);
  atomicJson(join(dir,'state.json'),{attempts:[],active:{phase:'tune',run:{startConfirmed:true,running:true,savedAt:Date.now(),remainingMs:20000}}});
  const fresh=await liveMain(['status','--dir',dir]);assert.equal(fresh.liveState,'running-snapshot');assert(fresh.remainingMs<=20000);assert(fresh.sampledAt<=fresh.queriedAt);
 }finally{rmSync(base,{recursive:true,force:true});}
});
test('plan/status and a missing-approval start never load or open a serial driver',async()=>{
 const base=mkdtempSync(join(tmpdir(),'live-cli-')),dir=join(base,'new'),file=join(base,'config.json');
 try{atomicJson(file,{mode:'real',port:'COM9999',firmwareSha256:'a'.repeat(64),initialAngleDeg:-2.3,operator:{boundaryQuote:'目视前跑接近围挡按K1并接车',hardwareConfirmed:true,firmwareHashConfirmed:true,vehicleId:'fake',ground:'fake',releaseMethod:'fake'}});
  assert.equal((await liveMain(['plan','--dir',dir,'--file',file])).openedSerial,false);
  await assert.rejects(liveMain(['start','--dir',dir,'--phase','baseline']),/批准/);
  await assert.rejects(liveMain(['start','--dir',dir,'--phase','../../escape']),/阶段/);
  assert.equal((await liveMain(['status','--dir',dir])).state.attempts.length,0);assert.equal(existsSync(join(dir,'worker-baseline.log')),false);
 }finally{rmSync(base,{recursive:true,force:true});}
});
