"""只对获准的脱敏离线数据进行复算，不发起网络请求。"""
import math,statistics,json,csv,pathlib,sys
from datetime import datetime
keys='brandId planId nodeId region carrier network device os clientVersion protocol toolVersion target window timezone'.split()
columns=['testId','observedAt','authorized','evidenceId']+keys+['outcome','latencyMs','bytes','seconds','limitations']
def recalc(rows):
 groups={};ids=set()
 for r in rows:
  if r['authorized']!='yes' or not all(r[k] for k in columns[:-5]) or r['testId'] in ids:raise ValueError('缺失授权、样本条件或编号重复')
  ids.add(r['testId'])
  if datetime.fromisoformat(r['observedAt']).tzinfo is None:raise ValueError('缺时区')
  if r['outcome'] not in ['skipped','failed','success']:raise ValueError('无效结果')
  groups.setdefault(tuple(r[k] for k in keys),[]).append(r)
 output=[]
 for k,group in groups.items():
  ok=[r for r in group if r['outcome']=='success'];n=sum(r['outcome']!='skipped' for r in group)
  times=sorted(float(r['latencyMs']) for r in ok)
  volume=[int(r['bytes']) for r in ok];duration=[float(r['seconds']) for r in ok]
  if any(x<0 or not math.isfinite(x) for x in times+volume+duration) or any(x==0 for x in duration):raise ValueError('样本值无效')
  output.append(dict(group=dict(zip(keys,k)),attempts=n,successes=len(ok),failed=n-len(ok),skipped=len(group)-n,successRate=len(ok)/n if n else None,medianMs=statistics.median(times) if times else None,p95Ms=times[math.ceil(.95*len(ok))-1] if ok else None,mbps=sum(volume)*8/sum(duration)/1e6 if ok else None,limitations=list(set(r['limitations'] for r in group))))
 return output
if __name__=='__main__':
 with open('reports/v3/measurement-template.csv','w') as f: csv.writer(f).writerow(columns)
 p=pathlib.Path('private/measurements.csv')
 data=recalc(csv.DictReader(p.open())) if p.exists() else []
 print(json.dumps(data,ensure_ascii=False) if data else 'NOT_RUN 缺少授权样本')
