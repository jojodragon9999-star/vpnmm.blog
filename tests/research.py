import sys
sys.path.insert(0,'scripts')
from measure import recalc,keys
def sample(n,**args):
 d={k:'fixture' for k in keys}
 d.update(testId=str(n),authorized='yes',observedAt='2024-01-01T12:00:00+08:00',evidenceId='fixture',outcome='success',latencyMs='10',seconds='1',bytes='1000000',limitations='unit test only')
 return {**d,**args}
r=recalc([sample(1),sample(2,latencyMs=30),sample(3,outcome='failed'),sample(4,outcome='skipped'),sample(5,window='B',outcome='failed')])
assert len(r)==2 and r[0]['attempts']==3 and r[0]['successRate']==2/3 and r[0]['medianMs']==20 and r[0]['p95Ms']==30 and r[0]['mbps']==8
assert r[1]['medianMs'] is None and r[1]['successRate']==0
assert recalc([sample(0,outcome='skipped')])[0]['successRate'] is None
for bad in [dict(authorized='no'),dict(seconds=0),dict(bytes=-1),dict(observedAt='2020-01-01'),dict(latencyMs='NaN')]:
 try:recalc([sample(0,**bad)])
 except ValueError:continue
 raise AssertionError(bad)
print('PASS arithmetic fixtures only, no live network samples')
