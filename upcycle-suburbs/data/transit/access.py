"""One-to-all RAPTOR from every six-city block group: jobs reachable by bus within 30/45/60 min, AM peak.
Usage: python3 -I access.py FEED_DIR CENPOP_BG51 LODES_MAIN LODES_AUX OUT_JSON [NPROC]
Same router rules as raptor.py (walk 1.34 m/s, 1.3 detour, 800 m to a stop, 400 m transfers, 60 s change, 3 transfers).
Departures 7:30-8:20 every 10 min; travel time = median of the six. Jobs = LODES 2024 S000 at work block group.
With MATRIX=path set, also writes the full origin-by-destination matrix of median minutes (analyze_public_work.py)."""
import csv, json, math, sys, bisect, datetime, gzip, collections, statistics
from multiprocessing import Pool
FEED, CENPOP, LMAIN, LAUX, OUT = sys.argv[1:6]; NP=int(sys.argv[6]) if len(sys.argv)>6 else 4
DATE=datetime.date(2026,12,9); WALK=1.34; CIRC=1.3; ACCESS_M=800; XFER_M=400; MIN_CHANGE=60; ROUNDS=4
CUT=60*60; T0S=[7*3600+m*60 for m in (30,40,50)]+[8*3600+m*60 for m in (0,10,20)]
CITIES={'51550','51650','51700','51710','51740','51810'}
def rd(f): return list(csv.DictReader(open(f"{FEED}/{f}",encoding='utf-8-sig')))
def hms(t): h,m,s=map(int,t.split(':')); return h*3600+m*60+s
def dist(a,b): return math.hypot((a[0]-b[0])*111195,(a[1]-b[1])*111195*math.cos(math.radians((a[0]+b[0])/2)))
ymd=DATE.strftime('%Y%m%d'); wd=DATE.strftime('%A').lower()
active=set(r['service_id'] for r in rd('calendar.txt') if r[wd]=='1' and r['start_date']<=ymd<=r['end_date'])
for r in rd('calendar_dates.txt'):
    if r['date']==ymd: (active.add if r['exception_type']=='1' else active.discard)(r['service_id'])
trips={r['trip_id'] for r in rd('trips.txt') if r['service_id'] in active}
stops={r['stop_id']:(float(r['stop_lat']),float(r['stop_lon'])) for r in rd('stops.txt')}
st={}
for r in rd('stop_times.txt'):
    if r['trip_id'] in trips and r['arrival_time']:
        st.setdefault(r['trip_id'],[]).append((int(r['stop_sequence']),r['stop_id'],hms(r['arrival_time']),hms(r['departure_time'])))
pat={}
for tid,rows in st.items():
    rows.sort(); key=tuple(x[1] for x in rows)
    pat.setdefault(key,[]).append(([x[2] for x in rows],[x[3] for x in rows]))
P=[]
for key,ts in pat.items():
    ts.sort(key=lambda t:t[1][0]); P.append((key,ts,[[t[1][i] for t in ts] for i in range(len(key))]))
stop_pats={}
for pi,p in enumerate(P):
    for i,s in enumerate(p[0]): stop_pats.setdefault(s,[]).append((pi,i))
used=list(stop_pats); grid={}
for s in used:
    la,lo=stops[s]; grid.setdefault((int(la*200),int(lo*200)),[]).append(s)
def near(pt,maxm):
    out=[]; gx,gy=int(pt[0]*200),int(pt[1]*200)
    for dx in (-2,-1,0,1,2):
        for dy in (-3,-2,-1,0,1,2,3):
            for s in grid.get((gx+dx,gy+dy),[]):
                d=dist(pt,stops[s])
                if d<=maxm: out.append((s,d*CIRC/WALK))
    return out
foot={s:[(n,t) for n,t in near(stops[s],XFER_M) if n!=s] for s in used}
# block groups
BG=[]
for r in csv.DictReader(open(CENPOP,encoding='utf-8-sig')):
    c=r['STATEFP']+r['COUNTYFP']
    if c in CITIES: BG.append(dict(id=c+r['TRACTCE']+r['BLKGRPCE'],pop=int(r['POPULATION']),lat=float(r['LATITUDE']),lon=float(r['LONGITUDE'])))
idx={b['id']:i for i,b in enumerate(BG)}
jobs=[0]*len(BG); od=collections.defaultdict(collections.Counter)
for path in (LMAIN,LAUX):
    with gzip.open(path,'rt') as f:
        for row in csv.DictReader(f):
            w=row['w_geocode'][:12]; h=row['h_geocode'][:12]; n=int(row['S000'])
            if w in idx:
                jobs[idx[w]]+=n
                if h in idx: od[idx[h]][idx[w]]+=n
EGR=[near((b['lat'],b['lon']),ACCESS_M) for b in BG]
def one(t0,orig):
    best={}; tau=[{} for _ in range(ROUNDS+1)]; rode=[set() for _ in range(ROUNDS+1)]; marked=set(); lim=t0+CUT
    for s,t in near(orig,ACCESS_M):
        a=t0+t
        if a<best.get(s,10**9): best[s]=a; tau[0][s]=a; marked.add(s)
    for k in range(1,ROUNDS+1):
        q={}
        for s in marked:
            for pi,i in stop_pats.get(s,()):
                if pi not in q or i<q[pi]: q[pi]=i
        newm=set()
        for pi,i0 in q.items():
            key,ts,deps=P[pi]; trip=None
            for i in range(i0,len(key)):
                s=key[i]
                if trip is not None:
                    a=ts[trip][0][i]
                    if a>lim: break
                    if a<best.get(s,10**9): best[s]=a; tau[k][s]=a; rode[k].add(s); newm.add(s)
                prev=tau[k-1].get(s)
                if prev is not None:
                    ready=prev+(MIN_CHANGE if s in rode[k-1] else 0)
                    j=bisect.bisect_left(deps[i],ready)
                    if j<len(ts) and (trip is None or j<trip): trip=j
        walked=set()
        for s in list(newm):
            for n,t in foot.get(s,()):
                a=tau[k][s]+t
                if a<best.get(n,10**9) and a<=lim: best[n]=a; tau[k][n]=a; walked.add(n)
        marked=newm|walked
        if not marked: break
    return best
def run(oi):
    b=BG[oi]; orig=(b['lat'],b['lon']); res=[]
    for t0 in T0S:
        best=one(t0,orig); tt=[]
        for di,d in enumerate(BG):
            dd=dist(orig,(d['lat'],d['lon']))
            m=dd*CIRC/WALK if dd<=2*ACCESS_M else 10**9
            for s,w in EGR[di]:
                a=best.get(s)
                if a is not None and a-t0+w<m: m=a-t0+w
            tt.append(m)
        res.append(tt)
    med=[sorted(col)[len(col)//2]/60 for col in zip(*res)]
    out=dict(j30=sum(jobs[i] for i,m in enumerate(med) if m<=30),j45=sum(jobs[i] for i,m in enumerate(med) if m<=45),j60=sum(jobs[i] for i,m in enumerate(med) if m<=60))
    # commute-weighted: this block group's own workers, by where they actually work in the six cities
    c=od.get(oi,{}); tot=sum(c.values())
    out['wk']=tot; out['w45']=sum(n for di,n in c.items() if med[di]<=45); out['w60']=sum(n for di,n in c.items() if med[di]<=60)
    out['tt']=[round(min(m,99),1) for m in med] if (oi in KEEP or MATRIX) else None
    return oi,out
import os
KEEP=set(int(x) for x in os.environ.get("KEEP","").split(",") if x)
MATRIX=os.environ.get("MATRIX")   # path: also write every origin's travel times to every block group (minutes, 99 = none)
if __name__=='__main__':
    import time; t=time.time()
    n=int(sys.argv[7]) if len(sys.argv)>7 else len(BG)
    order=sorted(range(len(BG)),key=lambda i:-BG[i]['pop'])[:n]
    with Pool(NP) as pool: R=dict(pool.imap_unordered(run,order,chunksize=4))
    for oi,b in enumerate(BG):
        b['jobs']=jobs[oi]; b['stop_m']=round(min((dist((b['lat'],b['lon']),stops[s]) for s,_ in near((b['lat'],b['lon']),3000)),default=9999))
        if oi in R: b.update(R[oi])
    if MATRIX:
        json.dump(dict(ids=[b['id'] for b in BG],tt={BG[oi]['id']:R[oi]['tt'] for oi in R}),open(MATRIX,'w'),separators=(',',':'))
        for b in BG: b.pop('tt',None)
    json.dump(dict(bg=BG,total_jobs=sum(jobs)),open(OUT,'w'))
    print('bgs',len(BG),'ran',len(R),'secs',round(time.time()-t),'jobs',sum(jobs),'pop',sum(b['pop'] for b in BG))
