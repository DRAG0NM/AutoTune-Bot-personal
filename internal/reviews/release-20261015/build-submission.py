"""Build only the curated Git working tree plus explicit private submission overlay.
Uses Python stdlib; does not copy .git, credentials, node_modules or runtime state.
"""
import argparse, hashlib, io, json, os, re, shutil, subprocess, tarfile, tempfile, zipfile
from urllib.parse import urlsplit
from pathlib import Path, PurePosixPath
HERE=Path(__file__).resolve().parent
WORKSPACE=HERE.parents[3]
PUBLIC=WORKSPACE/'autotune-public'
PERSONAL=WORKSPACE/'autotune-personal'
MATERIALS=PERSONAL/'submission/20261015/materials'
GIT=Path(r'C:\Users\21224\.cache\codex-runtimes\codex-primary-runtime\dependencies\native\git\cmd\git.exe')
NODE=Path(r'C:\Users\21224\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe')
def digest(data): return hashlib.sha256(data).hexdigest()
def git_files(root):
 result=subprocess.run([str(GIT),'-C',str(root),'ls-files','-c','-o','--exclude-standard','-z'],capture_output=True,check=True)
 return sorted({name for name in result.stdout.decode('utf8').split('\0') if name and (root/name).is_file()})
def secret_hits(root,names):
 hits=[]
 strong=re.compile(r'(?:sk-[A-Za-z0-9_-]{20,}|gh[pousr]_[A-Za-z0-9]{25,}|github_pat_[A-Za-z0-9_]{30,}|AKIA[A-Z0-9]{16}|[?&]token=[A-Za-z0-9_-]{20,})')
 assignment=re.compile(r'(?i)["\'](?:api[_-]?key|access[_-]?token|authorization|password)["\']\s*[:=]\s*["\']([^"\'\r\n]{16,})["\']')
 for name in names:
  file=root/name
  if file.suffix.lower() in {'.png','.jpg','.jpeg','.zip','.hex','.axf','.pdf'}: continue
  data=file.read_bytes()
  if b'\0' in data: continue
  text=data.decode('utf8',errors='replace')
  if re.search(r'-----BEGIN [^-\r\n]*PRIVATE KEY-----',text): hits.append(name);continue
  matches=[m.group(0) for m in strong.finditer(text)]+[m.group(1) for m in assignment.finditer(text)]
  def actual(value):
   lowered=value.lower()
   return not any(p in lowered for p in ['redacted','placeholder','example','your_','your-','<','${','process.env','credential[','+credential','+ credential','[omitted']) and len(set(value.replace('sk-',''))) > 3
  if any(actual(v) for v in matches): hits.append(name)
 return hits
def selected_sources():
 names=git_files(PUBLIC)
 forbidden={'.git','node_modules','AGH_HOME','.local-review','__pycache__'}
 result=[]
 for name in names:
  parts=PurePosixPath(name).parts
  if (PUBLIC/name).is_symlink(): raise RuntimeError('Symlinks require explicit release review: '+name)
  if forbidden.intersection(parts) or name.startswith(('state/','runs/')) and name not in {'state/README.md','runs/README.md'}: continue
  if name.endswith(('.local.json','.key')) or PurePosixPath(name).name.startswith('.env'): continue
  result.append(name)
 hits=secret_hits(PUBLIC,result)
 if hits: raise RuntimeError('Potential credentials require review (values suppressed): '+', '.join(hits))
 for name in result:
  if Path(name).suffix.lower() not in {'.png','.jpg','.jpeg','.zip','.pdf'}:
   text=(PUBLIC/name).read_text(encoding='utf8',errors='replace')
   if any(value in text for value in ['张志成','我没赶上组','U281']): raise RuntimeError('Private registration data in public source: '+name)
 return result
def run_check(project,args,log):
 result=subprocess.run([str(NODE),*args],cwd=project,capture_output=True,text=True,encoding='utf8')
 log.write_text(result.stdout+'\n'+result.stderr,encoding='utf8')
 if result.returncode: raise RuntimeError('Extracted project check failed: '+' '.join(args)+'; '+str(log))
def main():
 parser=argparse.ArgumentParser();parser.add_argument('--out',default=str(WORKSPACE/'交付'));parser.add_argument('--scan-only',action='store_true');args=parser.parse_args()
 names=selected_sources()
 if args.scan_only:
  print(json.dumps({'publicFiles':len(names),'bytes':sum((PUBLIC/n).stat().st_size for n in names),'credentialHits':0,'privateRegistrationHits':0}));return
 overlay=sorted(p for p in MATERIALS.rglob('*') if p.is_file())
 if not overlay: raise RuntimeError('Missing private submission materials')
 if secret_hits(MATERIALS,[p.relative_to(MATERIALS).as_posix() for p in overlay]): raise RuntimeError('Potential credential in submission overlay; values suppressed')
 media=json.loads((MATERIALS/'视频与公开内容.json').read_text(encoding='utf8'))
 declaration=json.loads((MATERIALS/'成员信息.json').read_text(encoding='utf8'))
 pending=[]
 valid_url=lambda value: isinstance(value,str) and urlsplit(value).scheme in {'http','https'} and bool(urlsplit(value).hostname)
 if not valid_url(media['video'].get('mainUrl')) or not isinstance(media['video'].get('durationSeconds'),(int,float)) or not 180<=media['video']['durationSeconds']<=300: pending.append('3–5分钟主视频可访问链接及时长')
 public=media['publicContent']
 screenshot=MATERIALS/str(public.get('screenshot') or '__missing__')
 if not all(public.get(k) for k in ['platform','url','publishedAt','screenshot']) or not valid_url(public.get('url')) or not screenshot.resolve().is_relative_to(MATERIALS.resolve()) or not screenshot.is_file(): pending.append('公开项目内容的平台/链接/发布日期/截图')
 if not declaration.get('declarationConfirmed'): pending.append('负责人核实并确认成员声明')
 output=Path(args.out).resolve();output.mkdir(parents=True,exist_ok=True)
 archive=output/'本科生组-U281-我没赶上组-张志成.zip'
 commit=subprocess.run([str(GIT),'-C',str(PUBLIC),'rev-parse','HEAD'],capture_output=True,text=True,check=True).stdout.strip()
 dirty=bool(subprocess.run([str(GIT),'-C',str(PUBLIC),'status','--porcelain','--untracked-files=all'],capture_output=True,text=True,check=True).stdout.strip())
 if dirty: raise RuntimeError('Commit the curated public tree before building a versioned ZIP')
 archived=subprocess.run([str(GIT),'-C',str(PUBLIC),'archive','--format=tar','HEAD'],capture_output=True,check=True).stdout
 with tarfile.open(fileobj=io.BytesIO(archived),mode='r:') as source:
  entries={n:source.extractfile(n).read() for n in names}
 for file in overlay: entries['提交材料/'+file.relative_to(MATERIALS).as_posix()]=file.read_bytes()
 manifest={'schema':'autotune-submission-zip/1','sourceCommit':commit,'sourceWorkingTreeDirty':dirty,'status':'PENDING_HUMAN_MATERIALS' if pending else 'MATERIALS_COMPLETE_NOT_UPLOADED','pending':pending,'root':'AutoTune-Bot/','files':[{'path':n,'bytes':len(data),'sha256':digest(data)} for n,data in sorted(entries.items())]}
 entries['RELEASE-MANIFEST.json']=json.dumps(manifest,ensure_ascii=False,indent=2).encode('utf8')
 temporary=output/(archive.name+'.building')
 with zipfile.ZipFile(temporary,'w',zipfile.ZIP_DEFLATED,compresslevel=6) as package:
  for name,data in sorted(entries.items()): package.writestr('AutoTune-Bot/'+name,data)
 if temporary.stat().st_size>200_000_000: temporary.unlink();raise RuntimeError('ZIP exceeds conservative 200MB limit')
 with zipfile.ZipFile(temporary) as package:
  assert package.testzip() is None,'ZIP CRC failure'
  assert 'AutoTune-Bot/.agh/skills/pid-tuning/SKILL.md' in package.namelist(),'Hidden Skill folder missing'
  assert 'AutoTune-Bot/启动调参助手.ps1' in package.namelist(),'Root launcher missing'
  for name,data in entries.items(): assert package.read('AutoTune-Bot/'+name)==data,'ZIP bytes mismatch: '+name
  with tempfile.TemporaryDirectory(prefix='autotune-release-') as folder:
   assert Path(folder).resolve().parent==Path(tempfile.gettempdir()).resolve() and Path(folder).name.startswith('autotune-release-'),'Unexpected cleanup target'
   package.extractall(folder);project=Path(folder)/'AutoTune-Bot'
   for key,command in [('tests',['--test']),('selftest',['bridge/cli.js','selftest','--json']),('submission',['tools/verify-submission.js']),('history',['tools/verify-history.js'])]: run_check(project,command,HERE/('extracted-'+key+'.txt'))
   demo_env={**os.environ,'AUTOTUNE_RUNS_DIR':str(Path(folder)/'fresh-demo')}
   demo=subprocess.run([str(NODE),'tools/demo.js'],cwd=project,env=demo_env,capture_output=True,text=True,encoding='utf8')
   (HERE/'extracted-demo.json').write_text(demo.stdout,encoding='utf8')
   if demo.returncode: raise RuntimeError('Fresh extracted demo failed')
 if archive.exists():
  versions=output/'previous';versions.mkdir(exist_ok=True)
  backup=versions/(archive.stem+'-'+digest(archive.read_bytes())[:12]+'.zip')
  if not backup.exists(): shutil.copy2(archive,backup)
 temporary.replace(archive)
 result={'zip':str(archive),'bytes':archive.stat().st_size,'sha256':digest(archive.read_bytes()),'fileCount':len(entries),'sourceCommit':commit,'status':manifest['status'],'pending':pending,'extractedChecks':'tests/selftest/submission/history/demo passed; no node_modules or private repo required'}
 (HERE/'release-result.json').write_text(json.dumps(result,ensure_ascii=False,indent=2),encoding='utf8')
 (output/'ZIP-SHA256.txt').write_text(result['sha256']+'  '+archive.name+'\n',encoding='utf8')
 print(json.dumps(result,ensure_ascii=True))
if __name__=='__main__': main()
