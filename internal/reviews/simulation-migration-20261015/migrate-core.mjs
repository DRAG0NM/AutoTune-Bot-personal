import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {join,dirname} from 'node:path';
const root='D:/Stranger_things/hacksong/autotune-public';
const read=p=>readFileSync(join(root,p),'utf8').replaceAll('\r\n','\n');
const write=(p,s)=>{mkdirSync(dirname(join(root,p)),{recursive:true});writeFileSync(join(root,p),s);};
write('bridge/lib/protocol.js',`/** Simulation parameter contract. No device transport or command encoding. */
export const PARAM_LIMITS={AngleKp:[0,20],AngleKi:[0,5],AngleKd:[0,20]};
export const TUNABLE=Object.freeze(Object.keys(PARAM_LIMITS));
export const SIM_DEFAULTS=Object.freeze({AngleKp:5,AngleKi:.1,AngleKd:5});
export function clampParam(name,value){
 if(!Object.hasOwn(PARAM_LIMITS,name))throw Error('未知参数: '+name);
 const n=Number(value);if(!Number.isFinite(n))throw Error('参数必须为有限数字: '+name);
 const [lo,hi]=PARAM_LIMITS[name],v=Math.min(hi,Math.max(lo,n));return {value:v,clamped:v!==n};
}
export function parseGainList(text,base=SIM_DEFAULTS,allowed=TUNABLE){
 const gains={};for(const k of allowed)if(base[k]!==undefined)gains[k]=clampParam(k,base[k]).value;
 if(!text)return gains;const seen=new Set();
 for(const pair of String(text).split(',')){
  const parts=pair.split('=');if(parts.length!==2||!parts[0].trim()||!parts[1].trim())throw Error('非法参数组: '+pair);
  const key=({Kp:'AngleKp',Ki:'AngleKi',Kd:'AngleKd'})[parts[0].trim()]??parts[0].trim();
  if(!allowed.includes(key))throw Error('不允许参数: '+key+'；只支持Kp/Ki/Kd');
  if(seen.has(key))throw Error('重复参数: '+key);seen.add(key);
  const p=clampParam(key,parts[1]);if(p.clamped)throw Error('参数超出范围: '+key);gains[key]=p.value;
 }return gains;
}
`);
write('configs/bridge.example.json',JSON.stringify({trial:{durationMs:3000},metrics:{settleBand:.02,tolFloor:.1,ssWindow:.3,headWindow:.05,fallLimitDeg:50,minSamples:20,settleHoldMs:300},cost:{wOvershoot:.4,wSettling:.3,wSsErr:.2,wEnergy:.1},agents:{maxRounds:25,stopAfterNoImprovement:3,repeatPerParamSet:2}},null,2)+'\n');
write('bridge/lib/config.js',`import{readFileSync,existsSync}from'node:fs';import{resolve}from'node:path';import{paths}from'./store.js';
export const DEFAULT_CONFIG={trial:{durationMs:3000},metrics:{settleBand:.02,tolFloor:.1,ssWindow:.3,headWindow:.05,fallLimitDeg:50,minSamples:20,settleHoldMs:300},cost:{wOvershoot:.4,wSettling:.3,wSsErr:.2,wEnergy:.1},agents:{maxRounds:25,stopAfterNoImprovement:3,repeatPerParamSet:2}};
const merge=(a,b)=>{const o={...a};for(const[k,v]of Object.entries(b)){if(k.startsWith('_'))continue;if(!Object.hasOwn(a,k))throw Error('未知仿真配置: '+k);o[k]=v&&typeof v==='object'&&!Array.isArray(v)?merge(a[k],v):v;}return o;};
let cached;
export function loadConfig(){
 if(cached)return cached;let config=structuredClone(DEFAULT_CONFIG);const used=[];
 for(const name of ['bridge.example.json','bridge.local.json']){const path=resolve(paths.root,'configs',name);if(existsSync(path)){const patch=JSON.parse(readFileSync(path,'utf8'));if(!patch||typeof patch!=='object'||Array.isArray(patch))throw Error('配置必须是对象');config=merge(config,patch);used.push(name);}}
 for(const section of Object.values(config))for(const v of Object.values(section))if(!Number.isFinite(v)||v<0)throw Error('仿真配置必须是非负有限数');
 if(!Number.isInteger(config.trial.durationMs)||config.trial.durationMs<1000||config.trial.durationMs>60000||config.trial.durationMs%10)throw Error('durationMs必须为1000..60000ms及10ms整数倍');
 if(config.metrics.fallLimitDeg<=0||config.metrics.fallLimitDeg>50||!Number.isInteger(config.metrics.minSamples)||config.metrics.minSamples<2||config.metrics.ssWindow<=0||config.metrics.ssWindow>1||config.metrics.headWindow<=0||config.metrics.headWindow>1)throw Error('指标配置无效');
 if(Object.values(config.agents).some(v=>!Number.isInteger(v)||v<1)||Object.values(config.cost).reduce((a,b)=>a+b,0)<=0)throw Error('预算或权重无效');
 return cached={config,source:used.join(' + ')||'built-in'};
}
export const costWeights=(cfg=loadConfig().config)=>({overshoot:cfg.cost.wOvershoot,settling:cfg.cost.wSettling,ssErr:cfg.cost.wSsErr,energy:cfg.cost.wEnergy});
`);
write('bridge/lib/store.js',`/** Simulation datasets, append-only run index and generated artifacts. */
import{readFileSync,writeFileSync,appendFileSync,mkdirSync,existsSync}from'node:fs';import{resolve,dirname}from'node:path';import{fileURLToPath}from'node:url';import{randomUUID}from'node:crypto';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'../..');
export const paths={root,runs:process.env.AUTOTUNE_RUNS_DIR?resolve(process.env.AUTOTUNE_RUNS_DIR):resolve(root,'runs')};
export function writeRunCsv(tag,samples){
 if(tag&&!/^[a-zA-Z0-9_-]{1,80}$/.test(tag))throw Error('非法tag');mkdirSync(paths.runs,{recursive:true});
 const name='run_'+new Date().toISOString().replace(/[:.]/g,'-')+'_'+randomUUID().slice(0,8)+(tag?'_'+tag:'')+'.csv';
 const columns=['ms','angle','target','angularVelocity','out','appliedOut','errInt'];
 const body=samples.map(s=>columns.map(k=>Number.isFinite(s[k])?s[k]:'').join(',')).join('\\n');
 writeFileSync(resolve(paths.runs,name),columns.join(',')+'\\n'+body+'\\n');return name;
}
export function appendIndex(record){mkdirSync(paths.runs,{recursive:true});appendFileSync(resolve(paths.runs,'index.jsonl'),JSON.stringify(record)+'\\n');}
export function readIndex(){const p=resolve(paths.runs,'index.jsonl');return existsSync(p)?readFileSync(p,'utf8').split('\\n').filter(Boolean).map((line,i)=>{try{return JSON.parse(line);}catch{throw Error('索引损坏行'+(i+1));}}):[];}
`);
let s=read('bridge/cli.js');
s=s.replace(/\/\*\*[\s\S]*?\*\//,'/** Simulation-only inverted-pendulum experiments and automatic reports. */');
s=s.replace(/import \{[\s\S]*?\} from '\.\/lib\/protocol.js';/,"import {parseGainList,SIM_DEFAULTS,TUNABLE} from './lib/protocol.js';");
s=s.replace('readIndex, loadLastGood, loadLastGoodState, saveLastGood, paths','readIndex, paths');
s=s.replace("import { elapsedDeviceMs } from './backends/serial.js';","import {writeTrialArtifacts,writeCampaignReport} from './lib/reports.js';");
for(const c of ['ports','inspect','set','start','rollback','stop'])s=s.replace(new RegExp("    case '"+c+"': return cmd\\w+\\(\\);\\n"),'');
s=s.replace("case 'runs': return cmdRuns();","case 'runs': return cmdRuns();\n    case 'report': return cmdReport();");
s=s.replace('default: usage(1);',"default: throw Error('未知命令；本项目仅支持仿真、回放和报告');");
const a=s.indexOf('function usage('),b=s.indexOf('async function cmdTrial()');
if(a<0||b<a)throw Error('CLI布局变更');
s=s.slice(0,a)+`function usage(){console.log('PID AI 仿真助手\\n命令: params | selftest | trial --backend sim --gains "Kp=4,Ki=0,Kd=8" --json | report --campaign ID --json | runs\\ntrial自动生成CSV、JSON、响应/控制/相图SVG及HTML；不包含设备后端。');}
function cmdParams(){const {config,source}=loadConfig();emit({mode:'simulation-only',model:'nonlinear second-order single pendulum',defaults:SIM_DEFAULTS,tunable:TUNABLE,config,configSource:source});}
function cmdReport(){for(const k of Object.keys(flags))if(!['campaign','out','json'].includes(k))throw Error('未知report选项: '+k);emit(writeCampaignReport({campaign:flags.campaign,outDir:flags.out}));}
`+s.slice(b);
s=s.replace("const backend = flags.backend ?? 'sim';","const backend = flags.backend ?? 'sim';\n  if(!['sim','replay'].includes(backend))throw Error('仅支持sim/replay；设备后端已移除');");
s=s.replace('durationMs > 4000','durationMs > 60000').replace('1000–4000ms','1000–60000ms');
s=s.replace("'disturb','csv','port','baud',","'disturb','csv',").replace("'dry-run','fallLimit'","'fallLimit'").replace("'disturb','csv','port','baud','fallLimit'","'disturb','csv','fallLimit'");
s=s.replace('const good = loadLastGood();','const good = SIM_DEFAULTS;');
const c=s.indexOf("  if (backend === 'serial' && !flags['dry-run'])"),d=s.indexOf('  let experimentPlan=null;');s=s.slice(0,c)+s.slice(d);
const e=s.indexOf("  } else if (backend === 'serial')"),f=s.indexOf("    throw new Error(`未知后端:",e);s=s.slice(0,e)+"  } else {\n"+s.slice(f);
const g=s.indexOf('  //  安全语义'),h=s.indexOf('  const csvName',g);s=s.slice(0,g)+s.slice(h);
s=s.replace("record.decisionEligible = backend !== 'serial' ? metrics.ok && metrics.converged : hardwareVerified && metrics.ok && metrics.converged;","record.decisionEligible = backend === 'sim' && metrics.ok && metrics.converged;\n  record.artifacts=writeTrialArtifacts(record,samples);");
const j=s.indexOf('  const serialStateUnknown'),k=s.indexOf('\nasync function cmdSelftest()',j);s=s.slice(0,j)+`  emit({...record,verdict:metrics.fail?'failed':metrics.converged?'converged':'not_converged'});
}
`+s.slice(k);
const l=s.indexOf('  const protocolChecks = {}'),m=s.indexOf('  for (const [key, preset]',l);s=s.slice(0,l)+s.slice(m);
s=s.replace('protocolPass && rows.every','rows.every');
s=s.replace('protocol: protocolChecks, ','').replace('protocol: protocolChecks,','');
const q=s.indexOf('    `${table(rows)}\\n\\n协议自检:');
if(q>=0){const end=s.indexOf('\n  );',q);s=s.slice(0,q)+"    `${table(rows)}\\n总体: ${allPass ? 'PASS' : 'FAIL'}`"+s.slice(end);}
s=s.replace("'bridge/backends/serial.js',",'').replace("'bridge/lib/device-readback.js',",'');
s=s.replace("'bridge/lib/sim-controller.js'];","'bridge/lib/sim-controller.js','bridge/lib/reports.js'];");
write('bridge/cli.js',s);
// Retain dynamics and controller arithmetic, expose actual angular state and
// effective actuator input instead of synthetic left/right wheel proxies.
s=read('bridge/backends/sim.js').replace('durationMs > 4000','durationMs > 60000').replace('(0,4000]ms','(0,60000]ms');
s=s.replace('spdL:Number((u*.6).toFixed(1)),spdR:Number((u*.6).toFixed(1)),','angularVelocity:Number((om*DEG).toFixed(6)),appliedOut:Number(appliedOutput.toFixed(6)),');
s=s.replace('// 与固件摔倒判据一致','// simulation termination boundary').replace('控制周期（固件为 10ms）','控制周期（默认10ms）').replace('遥测周期（固件改造后为 50ms → 20Hz）','输出采样周期（默认50ms）').replace('// ---- 与固件同构的 PID 计算（每 10ms 一次）----','// ---- Legacy discrete PID convention, every 10ms ----');
s=s.replace(/    \/\/  关键符号约定：[\s\S]*?    u = clamp/,'    // Positive actuator input opposes positive tilt; retain historical sign.\n    u = clamp');
write('bridge/backends/sim.js',s);
// Replay is a read-only numeric dataset, retaining optional true state columns.
s=read('bridge/backends/replay.js').replace('（表头应含 ms,angle,target,out,spdL,spdR,errInt）','（表头必须含 ms,angle,target,out）');
s=s.replace("    spdL: NUM(r[header.indexOf('spdl')] ?? 0),\n    spdR: NUM(r[header.indexOf('spdr')] ?? 0),","    angularVelocity: header.includes('angularvelocity')&&r[header.indexOf('angularvelocity')].trim()?NUM(r[header.indexOf('angularvelocity')]):null,\n    appliedOut: header.includes('appliedout')&&r[header.indexOf('appliedout')].trim()?NUM(r[header.indexOf('appliedout')]):null,");
write('bridge/backends/replay.js',s);
write('bridge/lib/diagnostics.js',read('bridge/lib/diagnostics.js').replace('// 只读遥测诊断；不改变历史评价 J 或实车放行状态。','// 仿真时序诊断；不改变历史评价J。'));
write('bridge/lib/sim-controller.js',read('bridge/lib/sim-controller.js').replace(/\/\/ Simulation-only controller variants\.[\s\S]*?export const SIM_CONTROLLER_VERSION/,'// Discrete PID variants; historical 10ms sum/difference convention retained.\nexport const SIM_CONTROLLER_VERSION'));
write('bridge/lib/metrics.js',read('bridge/lib/metrics.js').replace('待现场数据复校','仿真绝对容差').replace('与固件 |Angle|>50° 摔倒判据一致','仿真角度终止阈值'));
console.log('Simulation-only core migrated');
