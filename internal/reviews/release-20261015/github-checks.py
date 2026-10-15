"""Read CI and README only for the authorized release repository. Credentials stay in memory."""
import json, subprocess, urllib.request
from pathlib import Path
GIT=r'C:/Users/21224/.cache/codex-runtimes/codex-primary-runtime/dependencies/native/git/cmd/git.exe'
PUBLIC=Path(__file__).resolve().parents[4]/'autotune-public'
commit=subprocess.run([GIT,'-C',str(PUBLIC),'rev-parse','HEAD'],capture_output=True,text=True,check=True).stdout.strip()
result=subprocess.run([GIT,'credential','fill'],input='protocol=https\nhost=github.com\npath=DRAG0NM/AutoTune-Bot.git\n\n',text=True,capture_output=True,check=True)
credential=dict(line.split('=',1) for line in result.stdout.splitlines() if '=' in line)
class NoRedirect(urllib.request.HTTPRedirectHandler):
 def redirect_request(self,*args,**kwargs): return None
opener=urllib.request.build_opener(NoRedirect)
def get(path):
 req=urllib.request.Request('https://api.github.com/repos/DRAG0NM/AutoTune-Bot'+path,headers={'Authorization':'Bearer '+credential['password'],'Accept':'application/vnd.github+json','User-Agent':'AutoTune-release-audit'})
 with opener.open(req,timeout=30) as response: return json.load(response)
runs=get('/actions/runs?head_sha='+commit)['workflow_runs']
readme=get('/readme?ref='+commit)
import base64,re
text=base64.b64decode(readme['content']).decode('utf8')
summary={'sourceCommit':commit,'readmeImages':len(re.findall(r'!\[[^\]]*\]\(',text)),'readmeMatchesLocal':text==(PUBLIC/'README.md').read_text(encoding='utf8'),'runs':[{'id':r['id'],'url':r['html_url'],'status':r['status'],'conclusion':r['conclusion'],'jobs':[{k:j.get(k) for k in ['name','status','conclusion','html_url']} for j in get('/actions/runs/'+str(r['id'])+'/jobs')['jobs']]} for r in runs]}
Path(__file__).with_name('github-checks.json').write_text(json.dumps(summary,ensure_ascii=False,indent=2),encoding='utf8')
print(json.dumps(summary,ensure_ascii=False))
