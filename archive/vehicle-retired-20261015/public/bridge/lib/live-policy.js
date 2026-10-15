import {createHash,randomUUID} from 'node:crypto';
export const LIVE_BASELINE=Object.freeze({AngleKp:5,AngleKi:0,AngleKd:5,SpeedKp:0,SpeedKi:0,SpeedKd:0,TurnKp:4,TurnKi:3,TurnKd:0,Offset:3});
export const hashPlan=p=>createHash('sha256').update(JSON.stringify(p)).digest('hex');
const requireValue=(ok,message)=>{if(!ok)throw new Error(message);};
export function makePlan(c){
 requireValue(c&&c.mode==='real','mode 必须为 real；离线验证只能注入测试串口类');
 requireValue(typeof c.port==='string'&&/^COM[1-9]\d*$/i.test(c.port.trim()),'必须明确提供有效 COM 端口');
 requireValue(/^[a-f\d]{64}$/i.test(c.firmwareSha256??''),'必须提供本次 HEX SHA-256');
 const baselineDurationMs=c.baselineDurationMs??8000,tuneDurationMs=c.tuneDurationMs??120000,candidateLimit=c.candidateLimit??3;
 requireValue(Number.isInteger(baselineDurationMs)&&baselineDurationMs>=6000&&baselineDurationMs<=10000,'第一次时长必须为6000..10000ms');
 requireValue(Number.isInteger(tuneDurationMs)&&tuneDurationMs>=30000&&tuneDurationMs<=300000,'第二次时长必须为30000..300000ms');
 requireValue(Number.isInteger(candidateLimit)&&candidateLimit>=1&&candidateLimit<=6,'候选组数必须为1..6');
 requireValue(Number.isFinite(c.initialAngleDeg)&&Math.abs(c.initialAngleDeg)<=5,'初始角必须在±5°内');
 const o=c.operator;
 requireValue(o?.hardwareConfirmed===true&&o?.firmwareHashConfirmed===true&&typeof o.boundaryQuote==='string'&&o.boundaryQuote.trim().length>=8,'需操作者确认硬件/烧录身份及具体人工中止安排');
 for(const k of ['vehicleId','ground','releaseMethod'])requireValue(typeof o[k]==='string'&&o[k].trim().length>0,`缺少现场条件 ${k}`);
 return {schema:'live-tuning/2',mode:'real',port:c.port.trim().toUpperCase(),baud:9600,firmwareVersion:'1.1.1',firmwareSha256:c.firmwareSha256.toUpperCase(),codeHash:c.codeHash??'offline-test',baselineDurationMs,tuneDurationMs,candidateLimit,initialAngleDeg:c.initialAngleDeg,operator:{...o},baseline:{...LIVE_BASELINE},limits:{gainMin:4.8,gainMax:5.2,maxStep:.1,frameGapMs:300,windowMs:3000,settleMs:500,maxStarts:2}};
}
export function makeApproval(plan,phase,quote,now=Date.now()){
 requireValue(['baseline','tune'].includes(phase),'未知启动阶段');
 requireValue(typeof quote==='string'&&quote.trim().length>=2,'批准须录入本次操作者实际原话');
 return {actor:'operator',phase,quote,nonce:randomUUID(),planHash:hashPlan(plan),issuedAt:now,used:false};
}
export function checkStart(plan,state,a,phase,now=Date.now()){
 requireValue(hashPlan(makePlan(plan))===hashPlan(plan),'计划内容不符合冻结契约');
 requireValue(['baseline','tune'].includes(phase),'未知启动阶段');
 requireValue(a?.actor==='operator'&&a.used===false&&a.phase===phase&&a.planHash===hashPlan(plan)&&typeof a.nonce==='string'&&a.nonce.length>8&&typeof a.quote==='string'&&a.quote.trim().length>=2,'缺少匹配的未使用现场批准');
 requireValue(Number.isFinite(a.issuedAt)&&now>=a.issuedAt&&now-a.issuedAt<=600000,'现场批准已过期或时钟异常');
 requireValue(!state.aborted&&!state.active,'会话暂停/已有worker，拒绝启动');
 const attempts=state.attempts??[];
 requireValue(attempts.length<2&&!attempts.some(r=>r.phase===phase),'两次启动上限或阶段已消耗');
 if(phase==='baseline')requireValue(attempts.length===0,'第一次必须先执行baseline');
 else {
  const b=attempts.find(r=>r.phase==='baseline');
  requireValue(attempts.length===1&&b?.normalStop===true&&b.analysis?.eligible===true&&b.analysis?.sequence===0,'第一次基线未分析通过，不能进入在线微调');
 }
}
export function checkAdjustment(plan,s,r,a,now=Date.now()){
 requireValue(s?.running===true&&s.phase==='tune','当前不是在线调参运行阶段');
 requireValue(Number.isInteger(s.updates)&&s.updates<plan.candidateLimit,'微调预算已耗尽');
 requireValue(typeof r.reason==='string'&&r.reason.trim().length>0,'必须提供AGNES决策依据');
 requireValue(a?.id===r.analysisId&&a?.decisionEligible===true&&a.sequence===s.sequence&&a.phase==='tune','须引用当前参数段的可用在线分析');
 requireValue(Number.isFinite(a.createdAt)&&now>=a.createdAt&&now-a.createdAt<=30000,'分析已过期，先重新观察');
 requireValue(['AngleKp','AngleKd'].includes(r.name)&&Number.isFinite(r.value)&&r.value>=4.8&&r.value<=5.2,'只可微调Kp/Kd 4.8..5.2');
 const previous=s.gains?.[r.name];
 requireValue(Number.isFinite(previous)&&Math.abs(r.value-previous)>1e-6&&Math.abs(r.value-previous)<=.100001,'每次只改一个参数，步长≤0.1且不能重复');
}
// A slow model may spend up to 30s reasoning, but the worker must recheck a fresh
// window before TX. Changed conditions invalidate its hypothesis, not the guard.
export function checkPreflight(cited,fresh){
 requireValue(fresh.decisionEligible===true,'当前窗口不可用于改参');
 requireValue(cited.sequence===fresh.sequence,'参数段变化，重新分析');
 const a=cited.metrics,b=fresh.metrics;
 requireValue(a&&b&&Math.abs(b.rms-a.rms)<=Math.max(.1,a.rms*.25)&&Math.abs(b.peak-a.peak)<=.5&&Math.abs(b.meanWheelSpeed-a.meanWheelSpeed)<=.1,'当前姿态已偏离决策窗口，重新分析后选择候选');
}
