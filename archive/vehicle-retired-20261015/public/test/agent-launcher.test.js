import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,copyFileSync,writeFileSync,rmSync,readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve,dirname} from 'node:path';
import {pathToFileURL} from 'node:url';
import {spawnSync} from 'node:child_process';

test('PowerShell launcher uses WSL web helper, opens returned session and refuses missing files', {skip:process.platform!=='win32'},()=>{
 const dir=mkdtempSync(join(tmpdir(),'agnes-instructions-'));
 try{
  mkdirSync(join(dir,'tools'));
  const launcher=join(dir,'tools','start-live-agnes.ps1');
  copyFileSync(resolve('tools/start-live-agnes.ps1'),launcher);
  const command=`$ErrorActionPreference='Stop'; function global:wsl.exe { [Console]::Error.WriteLine('CAPTURE:'+ (ConvertTo-Json -InputObject @($args) -Compress)); $global:LASTEXITCODE=0; '{"v":"autotune-web-launch/1","url":"http://127.0.0.1:4177/?session=agnes%3Alocal%3Alocal-dev%3Aweb%3Adm%3Atest","sessionId":"agnes:local:local-dev:web:dm:test"}' }; function global:Start-Process { param($FilePath) [Console]::WriteLine('OPEN:'+ $FilePath) }; & '${launcher.replaceAll("'","''")}' -AghCli '/home/drag0nm/agh/packages/cli/dist/local/agnes.mjs'`;
  const run=()=>spawnSync('pwsh',['-NoProfile','-NonInteractive','-Command',command],{encoding:'utf8'});
  const missing=run();
  assert.notEqual(missing.status,0,'missing instructions must block AGH launch');
  assert.doesNotMatch(missing.stderr,/CAPTURE:/);
  const instruction='# 身份约束\n我是 AGNES 项目助手。\n引号 " 和单引号 \' 与 --cwd 保持为正文。';
  writeFileSync(join(dir,'agent.md'),instruction);
  mkdirSync(join(dir,'.agh/skills/pid-live-tuning'),{recursive:true});mkdirSync(join(dir,'docs'));
  writeFileSync(join(dir,'.agh/skills/pid-live-tuning/SKILL.md'),'技能全文');writeFileSync(join(dir,'docs/live-manual.md'),'手册全文');writeFileSync(join(dir,'tools/launch-agnes-web.mjs'),'// helper verified separately');
  const loaded=run();
  assert.equal(loaded.status,0,loaded.stderr);
  const args=JSON.parse(loaded.stderr.split(/\r?\n/).find(s=>s.startsWith('CAPTURE:')).slice(8));
  assert.deepEqual(args.slice(0,4),['-d','Ubuntu-24.04','--exec','node']);
  assert.match(args[4],/\/tools\/launch-agnes-web\.mjs$/);
  assert.equal(args[args.indexOf('--cli')+1],'/home/drag0nm/agh/packages/cli/dist/local/agnes.mjs');
  assert.equal(args[args.indexOf('--project')+1].startsWith('/mnt/'),true);
  assert.match(loaded.stdout,/OPEN:http:\/\/127.0.0.1:4177\/\?session=agnes%3Alocal/);
  assert.match(loaded.stdout,/agent\.md.*SHA256/i);
 }finally{rmSync(dir,{recursive:true,force:true});}
});

test('project instruction changes invalidate the live source identity',()=>{
 const dir=mkdtempSync(join(tmpdir(),'agnes-instruction-hash-'));
 try{
  writeFileSync(join(dir,'package.json'),'{"type":"module"}');
  const files=['agent.md','tools/start-live-agnes.ps1','tools/launch-agnes-web.mjs','bridge/live-cli.js','bridge/live-worker.js','bridge/lib/live-policy.js','bridge/lib/live-metrics.js','bridge/lib/live-store.js','bridge/backends/serial.js','bridge/lib/device-readback.js','bridge/lib/protocol.js','.agh/skills/pid-live-tuning/SKILL.md','firmware/stm32-hc04/User/AutoTune.c','firmware/stm32-hc04/User/AutoTune.h','firmware/stm32-hc04/User/main.c','firmware/stm32-hc04/User/PID.c'];
  for(const f of files){const dest=join(dir,f);mkdirSync(dirname(dest),{recursive:true});copyFileSync(resolve(f),dest);}
  const code=`import {sourceIdentity} from ${JSON.stringify(pathToFileURL(join(dir,'bridge/lib/live-store.js')).href)}; console.log(sourceIdentity());`;
  const digest=()=>{const r=spawnSync(process.execPath,['--input-type=module','-e',code],{encoding:'utf8'});assert.equal(r.status,0,r.stderr);return r.stdout.trim();};
  const original=digest();
  writeFileSync(join(dir,'agent.md'),readFileSync(join(dir,'agent.md'),'utf8')+'\n新的现场约束\n');
  assert.notEqual(digest(),original,'old live approval must not survive changed instructions');
 }finally{rmSync(dir,{recursive:true,force:true});}
});
