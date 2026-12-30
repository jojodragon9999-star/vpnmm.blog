import argparse,subprocess,hashlib,pathlib,json,os,datetime,sys,shlex
from pathlib import Path
os.environ['ASTRO_TELEMETRY_DISABLED']='1'
os.environ['PYTHONDONTWRITEBYTECODE']='1'
root=Path('reports/v3')
root.mkdir(parents=True,exist_ok=True)
def now():return datetime.datetime.now(datetime.timezone.utc).isoformat()
def digest():
 h=hashlib.sha256()
 for folder in ['scripts','content','src','tests','public','private']:
  for f in sorted(Path(folder).rglob('*')):
   if f.is_file() and not (str(f).startswith('public/art/') or str(f) in ('content/revisions.json','public/og.jpg')):h.update(str(f).encode());h.update(f.read_bytes())
 for f in sorted([*Path('.').glob('*.mjs'),*Path('.').glob('package*.json')]):h.update(f.read_bytes())
 return h.hexdigest()
def group(name,cmds):return [(name+'-'+key,cmd) for key,cmd in cmds.items()]
gates=group('base',{'deps':'npm ls --depth=0','check':'npm run check','data':'node scripts/research.mjs','measure':'python3 scripts/measure.py','import':'python3 scripts/import.py'})
build=group('build',{'astro':'npm run build','offline':'node offline.mjs'})
checks=group('audit',{'matrix':'node scripts/growth.mjs','privacy':'node scripts/safety.mjs','neutral':'node tests/independence.mjs','fixtures':'python3 tests/research.py','release':'node scripts/release.mjs'})
tests=group('test',{'apache':'node tests/apache.mjs','browser':'npm test','v3':'node tests/upgrade.mjs','offline':'node test-offline.mjs','glass':'node tests/glass.mjs','cards':'node tests/brand-actions.mjs','scope':'node tests/card-scope.mjs','lines':'node tests/line-nav.mjs','timing':'node tests/interaction.mjs','reset':'node tests/reset.mjs','answers':'node tests/answers.mjs'})
jobs={'weekly':gates+build+checks+tests,'audit':gates[2:]+checks,'e2e':tests,'preview':build+gates[2:]+checks}
arg=argparse.ArgumentParser();arg.add_argument('job',choices=jobs);arg.add_argument('--resume',action='store_true');args=arg.parse_args()
if args.job in ('preview','weekly'):
 os.environ['VPNMM_INDEX_MODE']='preview'
key=digest()
progress=root/('checkpoint-'+args.job+'.json')
state=json.loads(progress.read_text()) if args.resume and progress.exists() else {}
if state.get('digest')!=key or not Path('dist/index.html').exists():state={'digest':key,'passed':[]}
for name,cmd in jobs[args.job]:
 if name in state['passed']:continue
 start=now();log=root/(name+'.log')
 print(start,name,cmd,flush=True)
 with log.open('w') as f:r=subprocess.run(shlex.split(cmd),stdout=f,stderr=subprocess.STDOUT)
 run={'name':name,'command':cmd,'start':start,'end':now(),'exitCode':r.returncode,'log':str(log),'status':'PASS' if not r.returncode else 'FAIL','digest':key}
 with (root/'commands.jsonl').open('a') as f:f.write(json.dumps(run)+'\n')
 if r.returncode:
  print(log.read_text()[-1100:]);sys.exit(r.returncode)
 state['passed'].append(name);progress.write_text(json.dumps(state,indent=2))
print('Completed',args.job)
