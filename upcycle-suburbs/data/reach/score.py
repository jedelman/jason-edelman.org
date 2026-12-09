"""Score reach outputs. A person passes a need if their block group reaches it within its limit; the weakest need decides.
Usage: python3 -I score.py OUT_JSON [OUT_JSON ...]   (env JOBS=25000 sets the work threshold for the one-away table)"""
import json, sys, os
RULE={'grocery':20,'pharmacy':20,'clinic':45,'library':30,'worship':30,'travel':60,'park':10}
EXTRA={'childcare':20}
J=int(os.environ.get('JOBS',25000))
def fails(b,j=J,skip=()):
    f=[k for k,v in RULE.items() if k not in skip and b[k]>v]
    if b['j45']<j: f.append('work')
    return f
def pct(bg,f): t=sum(b['pop'] for b in bg); return 100*sum(b['pop'] for b in bg if f(b))/t
def wmed(bg,k):
    xs=sorted((b[k],b['pop']) for b in bg); half=sum(p for _,p in xs)/2; c=0
    for x,p in xs:
        c+=p
        if c>=half: return x
for path in sys.argv[1:]:
    d=json.load(open(path)); bg=d['bg']; pop=sum(b['pop'] for b in bg)
    print(f"\n== {d['city']}: {len(bg)} block groups, {pop:,} people")
    print('  median minutes: '+'  '.join(f"{k} {wmed(bg,k):.0f}" for k in list(RULE)+list(EXTRA))+f"  | jobs in 45 min {wmed(bg,'j45'):,}")
    print('  pass each: '+'  '.join(f"{k}≤{v} {pct(bg,lambda b,k=k,v=v:b[k]<=v):.0f}%" for k,v in {**RULE,**EXTRA}.items()))
    print('  work: '+'  '.join(f"≥{j//1000}k {pct(bg,lambda b,j=j:b['j45']>=j):.0f}%" for j in (10000,25000,50000)))
    print('  ALL needs: '+'  '.join(f"work≥{j//1000}k {pct(bg,lambda b,j=j:not fails(b,j)):.1f}%" for j in (10000,25000,50000))
          +f"   | without pharmacy, work≥{J//1000}k {pct(bg,lambda b:not fails(b,J,('pharmacy',))):.1f}%")
    one={}
    for b in bg:
        f=fails(b)
        if len(f)==1: one[f[0]]=one.get(f[0],0)+b['pop']
    print(f'  one need away (work≥{J//1000}k): '+'  '.join(f"{k} {100*v/pop:.1f}%" for k,v in sorted(one.items(),key=lambda x:-x[1]))
          +f"   | failing 3+: {pct(bg,lambda b:len(fails(b))>=3):.0f}%")
