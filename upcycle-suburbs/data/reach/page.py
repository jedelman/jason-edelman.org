"""Pack the reach page's data: the four cities' scores and Norfolk's block groups, today and with every route every
15 minutes. Run from data/: python3 -I reach/page.py  ->  ../reach/reach.json"""
import json, sys, os
sys.path.insert(0, os.path.dirname(__file__))
from frequent import share
from shapely.geometry import shape, mapping
RULE={'grocery':20,'pharmacy':20,'clinic':45,'library':30,'worship':30,'travel':60,'park':10}
JOBS=25000
def fails(b,j=JOBS):
    f=[k for k,v in RULE.items() if b[k]>v]
    if b['j45']<j: f.append('work')
    return f
def pct(bg,f): t=sum(b['pop'] for b in bg); return round(sum(b['pop'] for b in bg if f(b))/t,4)
def wmed(bg,k):
    xs=sorted((b[k],b['pop']) for b in bg); half=sum(p for _,p in xs)/2; c=0
    for x,p in xs:
        c+=p
        if c>=half: return x
def city(key,label=None):
    d=json.load(open(f'output/reach_{key}.json')); bg=d['bg']
    out=dict(name=label or d['city'],people=sum(b['pop'] for b in bg),bgs=len(bg),
        all={str(j):pct(bg,lambda b,j=j:not fails(b,j)) for j in (10000,25000,50000)},
        need={k:pct(bg,lambda b,k=k,v=v:b[k]<=v) for k,v in RULE.items()},
        childcare=pct(bg,lambda b:b['childcare']<=20),
        work={str(j):pct(bg,lambda b,j=j:b['j45']>=j) for j in (10000,25000,50000)},
        med={k:wmed(bg,k) for k in list(RULE)+['childcare','j45']},
        three=pct(bg,lambda b:len(fails(b))>=3))
    one={}
    for b in bg:
        f=fails(b)
        if len(f)==1: one[f[0]]=one.get(f[0],0)+b['pop']
    out['one']={k:round(v/out['people'],4) for k,v in sorted(one.items(),key=lambda x:-x[1])}
    return out
C={k:city(k) for k in ('norfolk','richmond','baltimore','philadelphia')}
C['norfolk15']=city('norfolk_every15','Norfolk, every route every 15 minutes')
for k in ('norfolk','richmond','baltimore','philadelphia'):
    C[k]['frequent']=round(share(f'reach/cities/{k}.json')[1],4)
# Norfolk map
G={f['properties']['GEOID']:shape(f['geometry']) for f in json.load(open('raw/census_block_groups.geojson'))['features']}
T={b['id']:b for b in json.load(open('output/reach_norfolk.json'))['bg']}
F={b['id']:b for b in json.load(open('output/reach_norfolk_every15.json'))['bg']}
KEYS=list(RULE)+['childcare','j45']
def rnd(geom):
    def r(c): return [[round(x,5),round(y,5)] for x,y in c]
    m=mapping(geom)
    if m['type']=='Polygon': return [[r(ring) for ring in m['coordinates']]]
    return [[r(ring) for ring in poly] for poly in m['coordinates']]
bgs=[]
for gid,g in sorted(G.items()):
    row=dict(id=gid,g=rnd(g.simplify(0.00008,preserve_topology=True)))
    if gid in T:
        row['pop']=T[gid]['pop']; row['t']=[T[gid][k] for k in KEYS]; row['f']=[F[gid][k] for k in KEYS]
    bgs.append(row)
json.dump(dict(rule=RULE,jobs=JOBS,keys=KEYS,cities=C,norfolk=bgs),open('../reach/reach.json','w'),separators=(',',':'))
print('wrote', os.path.getsize('../reach/reach.json'),'bytes;', {k:(v['all']['25000'],v.get('frequent')) for k,v in C.items()})
