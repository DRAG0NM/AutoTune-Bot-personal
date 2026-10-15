"""Use the existing Git credential helper only for the user-requested repositories.
Never print or persist the returned credential. Never change repository visibility.
"""
import json, subprocess, sys, urllib.request, urllib.error
from pathlib import Path
GIT=r'C:\Users\21224\.cache\codex-runtimes\codex-primary-runtime\dependencies\native\git\cmd\git.exe'
request='protocol=https\nhost=github.com\npath=DRAG0NM/AutoTune-Bot-personal.git\n\n'
result=subprocess.run([GIT,'credential','fill'],input=request,text=True,capture_output=True,check=True)
credential=dict(line.split('=',1) for line in result.stdout.splitlines() if '=' in line)
class NoRedirect(urllib.request.HTTPRedirectHandler):
 def redirect_request(self,*args,**kwargs): return None
opener=urllib.request.build_opener(NoRedirect)
summary=[]
for name in ['AutoTune-Bot','AutoTune-Bot-personal']:
 url='https://api.github.com/repos/DRAG0NM/'+name
 if '--configure' in sys.argv:
  description='AGNES/AGH PID tuning assistant for second-order inverted-pendulum simulation, with reproducible CSV, SVG, HTML and model-tool evidence.' if name=='AutoTune-Bot' else 'Private development records, retired vehicle archives and submission materials for AutoTune-Bot.'
  update=urllib.request.Request(url,data=json.dumps({'description':description}).encode(),method='PATCH',headers={'Authorization':'Bearer '+credential['password'],'Accept':'application/vnd.github+json','User-Agent':'AutoTune-release-audit','Content-Type':'application/json'})
  with opener.open(update,timeout=30) as response: json.load(response)
  if name=='AutoTune-Bot':
   topics=urllib.request.Request(url+'/topics',data=json.dumps({'names':['agnes-harness','pid-control','inverted-pendulum','simulation','ai-agent']}).encode(),method='PUT',headers={'Authorization':'Bearer '+credential['password'],'Accept':'application/vnd.github+json','User-Agent':'AutoTune-release-audit','Content-Type':'application/json'})
   with opener.open(topics,timeout=30) as response: json.load(response)
 req=urllib.request.Request(url,headers={'Authorization':'Bearer '+credential['password'],'Accept':'application/vnd.github+json','User-Agent':'AutoTune-release-audit'})
 with opener.open(req,timeout=30) as response: data=json.load(response)
 summary.append({k:data.get(k) for k in ['full_name','private','visibility','default_branch','description','html_url','pushed_at','size']})
Path(__file__).with_name('github-repositories.json').write_text(json.dumps(summary,ensure_ascii=False,indent=2),encoding='utf8')
print(json.dumps(summary,ensure_ascii=False))
