"""Import human-authorized, anonymised search records. Never copy private rows into dist."""
import csv,datetime,json,math,pathlib,re,urllib.parse
from pathlib import Path
fields='source start end query url impressions clicks position conversions'.split()
with open('reports/v3/search-import-template.csv','w') as f:csv.writer(f).writerow(fields)
rows=[];seen=set()
for file in Path('private').glob('search-*.csv'):
 for r in csv.DictReader(file.open(encoding='utf-8-sig')):
  if set(r)!=set(fields) or r['source'] not in ('GSC','Bing','site','feedback','analytics','suggest','SERP'):raise ValueError('Unknown schema/source')
  if datetime.date.fromisoformat(r['end'])<datetime.date.fromisoformat(r['start']):raise ValueError('Invalid range')
  q=r['query'].strip()
  if not q or re.search(r'://|@|\d{10}|[A-Za-z0-9_-]{25,}|\?|\n|token=|code=',q) or len(q)>150:raise ValueError('Redact query first')
  u=urllib.parse.urlparse(r['url'])
  if (u.netloc and u.netloc!='vpnmm.blog') or not u.path.startswith('/') or '..' in u.path:raise ValueError('Non-project URL')
  r['url']=u.path
  for k in fields[5:]:
   if r[k]=='':r[k]=None;continue
   x=float(r[k])
   if not math.isfinite(x) or x<0:raise ValueError('Invalid metric')
   r[k]=x
  key=tuple(r[k] for k in fields)
  if key not in seen:rows.append(r);seen.add(key)
Path('reports/v3/imported.json').write_text(json.dumps(rows,ensure_ascii=False))
print(len(rows),'authorized query rows')
