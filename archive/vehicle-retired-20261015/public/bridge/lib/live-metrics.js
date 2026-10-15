import {randomUUID} from 'node:crypto';
const elapsed=(a,b)=>(a-b+0x100000000)%0x100000000;
const fields=['ms','hostMs','angle','target','out','spdL','spdR','errInt'];
export function analyzeWindow(rows,{releaseUpperHostMs,appliedTick,sequence,phase,observation,createdAt=Date.now(),latest=false}={}){
 const reasons=[];
 if(!latest&&observation?.coverage==='current')reasons.push('final-run-observation-required');
 if(!observation||observation.releasedWithin2s!==true||typeof observation.quote!=='string'||observation.quote.trim().length<2)reasons.push('missing-explicit-release-observation');
 const online=latest&&observation?.coverage==='current';
 for(const k of ['midwayTouch','obstacleContact','recontactBeforeStop','operatorAbort']){
  if(observation?.[k]===true)reasons.push('operator-anomaly:'+k);
  else if(!online&&observation?.[k]!==false)reasons.push('final-observation-required:'+k);
 }
 if(!Number.isFinite(releaseUpperHostMs)||!Number.isInteger(appliedTick))reasons.push('missing-release-or-applied-bound');
 let tickBad=false;
 for(let i=0;i<rows.length;i++){
  if(!fields.every(k=>typeof rows[i]?.[k]==='number'&&Number.isFinite(rows[i][k])))tickBad=true;
  if(i&&(elapsed(rows[i].ms,rows[i-1].ms)>0x7fffffff||elapsed(rows[i].ms,rows[i-1].ms)===0||rows[i].hostMs<rows[i-1].hostMs))tickBad=true;
 }
 if(tickBad)reasons.push('invalid-values-or-time-order');
 const available=rows.filter(r=>r.hostMs>=releaseUpperHostMs&&elapsed(r.ms,appliedTick)>=500&&elapsed(r.ms,appliedTick)<0x7fffffff);
 const first=latest&&available.length?available.find(r=>elapsed(available.at(-1).ms,r.ms)<=3000):available[0];
 const window=first?available.filter(r=>elapsed(r.ms,first.ms)<=3000):[];
 if(window.length!==31||!first||elapsed(window.at(-1)?.ms,first.ms)!==3000)reasons.push('incomplete-fixed-3000ms-window');
 for(let i=1;i<window.length;i++)if(elapsed(window[i].ms,window[i-1].ms)!==100||window[i].hostMs-window[i-1].hostMs>300)reasons.push('missing-frame-or-host-gap');
 const unique=[...new Set(reasons)],valid=unique.length===0;
 const mean=key=>window.reduce((s,r)=>s+r[key],0)/window.length;
 const rms=fn=>Math.sqrt(window.reduce((s,r)=>s+fn(r)**2,0)/window.length);
 const metrics=valid?{rms:rms(r=>r.angle),peak:Math.max(...window.map(r=>Math.abs(r.angle))),meanAngle:mean('angle'),inBandRatio:window.filter(r=>Math.abs(r.angle)<=2).length/window.length,trackingRms:rms(r=>r.angle-r.target),speedRms:rms(r=>(r.spdL+r.spdR)/2),differenceRms:rms(r=>r.spdL-r.spdR),meanWheelSpeed:(mean('spdL')+mean('spdR'))/2,outPeak:Math.max(...window.map(r=>Math.abs(r.out)))}:null;
 if(metrics&&metrics.inBandRatio<.9)unique.push('insufficient-angle-band-occupancy');
 if(window.some(r=>r.target!==0))unique.push('unexpected-nonzero-target');
 const eligible=unique.length===0;
 return {id:randomUUID(),createdAt,phase,sequence,eligible:eligible&&!online,decisionEligible:eligible,reasons:unique,samples:window.length,tickFrom:first?.ms??null,tickTo:window.at(-1)?.ms??null,sampleHostEndMs:window.at(-1)?.hostMs??null,windowSelection:latest?'latest-complete-3000ms':'first-fixed-3000ms',observationCoverage:online?'current-as-of-observation':'final-run',metrics,balancePoint:{identified:false,angleMeanProxy:valid?mean('angle'):null,reason:'姿态均值与轮速仅为线索；缺少独立物理平衡点测量，不自动修改AngleCalibration'},evidence:'operator-reported-release-with-conservative-bound',comparison:'同次连续参数段，仅探索；不等同独立重启验证'};
}
