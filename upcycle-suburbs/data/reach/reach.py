"""Weakest-need reach. For every block group in a city: door-to-door minutes, on foot and by transit, to each need
at the hour it's used, and jobs within 30/45/60 minutes at the morning peak.
Usage: python3 -I reach.py CONFIG_JSON OUT_JSON [NPROC]   (FREQ=900 in the environment: every route every 15 minutes;
FREQ_ROUTES=001,002 with it: only those route_ids get the frequency, the rest keep today's timetable)
A config may name its own "origins" ([{id, lat, lon, pop}]) and "jobs" ([[lat, lon, n]]) instead of the census's.
An origin may bring its own walks to stops, measured on real streets ("near": [["feed:stop_id", seconds], ...]); then the minutes
to each need are by bus alone, and whoever measured those walks compares them with the walk all the way (scripts/places_week.py).
Router rules as transit/access.py: walk 1.34 m/s, x1.3 detour, 800 m to a stop, 400 m transfers, 60 s change,
3 transfers. Each window has three departures 20 minutes apart; a trip's time is the median of the three."""
import csv, json, math, sys, bisect, datetime, gzip, collections, os
from multiprocessing import Pool
CFG=json.load(open(sys.argv[1])); OUT=sys.argv[2]; NP=int(sys.argv[3]) if len(sys.argv)>3 else 4
WALK=1.34; CIRC=1.3; ACCESS_M=800; XFER_M=400; MIN_CHANGE=60; ROUNDS=4; CUT=75*60
def hm(h,m): return h*3600+m*60
WIN={'am':('weekday',[hm(7,30),hm(7,50),hm(8,10)]),'mid':('weekday',[hm(12,0),hm(12,20),hm(12,40)]),
     'eve':('weekday',[hm(17,30),hm(17,50),hm(18,10)]),'sat':('saturday',[hm(11,0),hm(11,20),hm(11,40)]),
     'sun':('sunday',[hm(9,0),hm(9,20),hm(9,40)])}
NEED_WIN={'grocery':'eve','childcare':'am','pharmacy':'mid','clinic':'mid','travel':'mid','library':'sat','worship':'sun','school':'am'}
NEED_WIN.update(CFG.get('extra_needs',{}))            # e.g. {"beach":"sat","wild":"sat"} with "extra_dest" files
ONLY=set(CFG.get('only_windows') or WIN)              # run only these windows (a Saturday-only pass)
def dist(a,b): return math.hypot((a[0]-b[0])*111195,(a[1]-b[1])*111195*math.cos(math.radians((a[0]+b[0])/2)))
def hms(t): h,m,s=map(int,t.split(':')); return h*3600+m*60+s
# ---- network per day type
stops={}; NET={}
def rd(d,f):
    p=f"{d}/{f}"
    return list(csv.DictReader(open(p,encoding='utf-8-sig'))) if os.path.exists(p) else []
raw={}
for name,d in CFG['feeds'].items():
    for r in rd(d,'stops.txt'):
        if r.get('stop_lat'): stops[f"{name}:{r['stop_id']}"]=(float(r['stop_lat']),float(r['stop_lon']))
    raw[name]=(rd(d,'calendar.txt'),rd(d,'calendar_dates.txt'),rd(d,'trips.txt'),d)
st_cache={}
for name,(cal,cd,trips,d) in raw.items():
    rows=collections.defaultdict(list)
    for r in csv.DictReader(open(f"{d}/stop_times.txt",encoding='utf-8-sig')):
        if r['arrival_time'] and r['departure_time']:
            rows[r['trip_id']].append((int(r['stop_sequence']),f"{name}:{r['stop_id']}",hms(r['arrival_time']),hms(r['departure_time'])))
    st_cache[name]=rows
SERV={}
for day,ds in CFG['dates'].items():
    D=datetime.date.fromisoformat(ds); ymd=D.strftime('%Y%m%d'); wd=D.strftime('%A').lower()
    pat={}; ntrips=collections.Counter(); rid={}
    for name,(cal,cd,trips,d) in raw.items():
        act=set(r['service_id'] for r in cal if r[wd]=='1' and r['start_date']<=ymd<=r['end_date'])
        for r in cd:
            if r['date']==ymd: (act.add if r['exception_type']=='1' else act.discard)(r['service_id'])
        for t in trips:
            if t['service_id'] in act and t['trip_id'] in st_cache[name]:
                rows=sorted(st_cache[name][t['trip_id']]); key=tuple(x[1] for x in rows); ntrips[name]+=1
                pat.setdefault(key,[]).append(([x[2] for x in rows],[x[3] for x in rows])); rid.setdefault(key,set()).add(t.get('route_id'))
    P=[]
    FREQ=int(os.environ.get('FREQ') or 0)   # scenario: every pattern runs at least this often (seconds) across its own span
    FR=set(x for x in (os.environ.get('FREQ_ROUTES') or '').split(',') if x)   # ...on these routes only (empty: all)
    for key,ts in pat.items():
        ts.sort(key=lambda t:t[1][0])
        if FREQ and len(key)>1 and (not FR or rid[key]&FR):
            mid=sorted(ts,key=lambda t:t[0][-1]-t[1][0])[len(ts)//2]; d0=mid[1][0]
            ar=[x-d0 for x in mid[0]]; dr=[x-d0 for x in mid[1]]
            first,last=ts[0][1][0],ts[-1][1][0]; have=[t[1][0] for t in ts]
            for t0 in range(first,last+1,FREQ):
                j=bisect.bisect_left(have,t0-FREQ//2)
                if j<len(have) and abs(have[j]-t0)<FREQ//2: continue
                ts.append(([t0+x for x in ar],[t0+x for x in dr]))
            ts.sort(key=lambda t:t[1][0])
        P.append((key,ts,[[t[1][i] for t in ts] for i in range(len(key))]))
    sp={}
    for pi,p in enumerate(P):
        for i,s in enumerate(p[0]): sp.setdefault(s,[]).append((pi,i))
    NET[day]=(P,sp); SERV[day]=dict(ntrips)
del st_cache
used=sorted(set(s for P,sp in NET.values() for s in sp)); grid={}
for s in used:
    la,lo=stops[s]; grid.setdefault((int(la*200),int(lo*200)),[]).append(s)
def near(pt,maxm):
    out=[]; gx,gy=int(pt[0]*200),int(pt[1]*200)
    for dx in (-2,-1,0,1,2):
        for dy in (-3,-2,-1,0,1,2,3):
            for s in grid.get((gx+dx,gy+dy),[]):
                dd=dist(pt,stops[s])
                if dd<=maxm: out.append((s,dd*CIRC/WALK))
    return out
foot={s:[(n,t) for n,t in near(stops[s],XFER_M) if n!=s] for s in used}
# ---- origins and job block groups
BGALL={}
for f in CFG['cenpop']:
    for r in csv.DictReader(open(f,encoding='utf-8-sig')):
        BGALL[r['STATEFP']+r['COUNTYFP']+r['TRACTCE']+r['BLKGRPCE']]=(float(r['LATITUDE']),float(r['LONGITUDE']),int(r['POPULATION']))
ORIG=[dict(id=k,lat=v[0],lon=v[1],pop=v[2]) for k,v in BGALL.items() if k[:5] in CFG['fips'] and v[2]>0]
if 'origins' in CFG: ORIG=json.load(open(CFG['origins']))      # a layout's own origins (reach/unsprawled.py)
cen=(sum(o['lat'] for o in ORIG)/len(ORIG),sum(o['lon'] for o in ORIG)/len(ORIG))
jobs=collections.Counter()
for f in CFG['lodes']:
    with gzip.open(f,'rt') as fh:
        for r in csv.DictReader(fh): jobs[r['w_geocode'][:12]]+=int(r['C000'])
JB=[(BGALL[k][0],BGALL[k][1],n) for k,n in jobs.items() if k in BGALL and dist(cen,BGALL[k][:2])<60000]
if 'jobs' in CFG: JB=[tuple(x) for x in json.load(open(CFG['jobs']))]   # [lat, lon, jobs]: a layout's own
# ---- destinations
DEST=json.load(open(CFG['dest']))
PLACE={}
for k,f in CFG.get('extra_dest',{}).items():          # places given as boundary points: a trip ends at the nearest edge
    pls=json.load(open(f))[k]
    DEST[k]=[{'lat':a,'lon':b} for pl in pls for a,b in pl['pts']]
    PLACE[k]=[i for i,pl in enumerate(pls) for _ in pl['pts']]   # which place each point belongs to
# travel: airports with airline service only (OSM tags military fields with IATA codes too), Amtrak, intercity bus
AIRLINE={'ORF','PHF','RIC','BWI','DCA','IAD','PHL'}
DEST['travel']=[p for p in DEST['travel'] if p['t'].get('aeroway')!='aerodrome' or p['t'].get('iata') in AIRLINE]
DP={k:[(p['lat'],p['lon']) for p in DEST[k]] for k in NEED_WIN if k in DEST}
DP['jobs']=[(a,b) for a,b,n in JB]; JN=[n for a,b,n in JB]
PARK=[pt for p in DEST['park'] for pt in p['pts']]
EGR={k:[near(p,ACCESS_M) for p in pts] for k,pts in DP.items()}
def one(day,t0,orig,own=None):
    P,sp=NET[day]; best={}; tau=[{} for _ in range(ROUNDS+1)]; rode=[set() for _ in range(ROUNDS+1)]; marked=set(); lim=t0+CUT
    for s,t in (near(orig,ACCESS_M) if own is None else own):
        a=t0+t
        if a<best.get(s,10**9): best[s]=a; tau[0][s]=a; marked.add(s)
    for k in range(1,ROUNDS+1):
        q={}
        for s in marked:
            for pi,i in sp.get(s,()):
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
def times(kind,orig,best,t0,walk=True):
    out=[]
    for p,eg in zip(DP[kind],EGR[kind]):
        m=dist(orig,p)*CIRC/WALK if walk else 1e9
        for s,w in eg:
            a=best.get(s)
            if a is not None and a-t0+w<m: m=a-t0+w
        out.append(m)
    return out
def med(xs): xs=sorted(xs); return xs[len(xs)//2]
def run(oi):
    o=ORIG[oi]; orig=(o['lat'],o['lon']); res={}; own=[(s,t) for s,t in o['near'] if s in stops] if 'near' in o else None
    for w,(day,t0s) in WIN.items():
        if w not in ONLY: continue
        kinds=[k for k,v in NEED_WIN.items() if v==w and k in DP]+(['jobs'] if w=='am' else [])
        per={k:[] for k in kinds}
        for t0 in t0s:
            best=one(day,t0,orig,own)
            for k in kinds: per[k].append(times(k,orig,best,t0,own is None or k=='jobs'))
        for k in kinds:
            if k=='jobs':
                m=[med(c)/60 for c in zip(*per[k])]
                for c in (30,45,60): res[f'j{c}']=sum(n for n,x in zip(JN,m) if x<=c)
            else:
                res[k]=round(med([min(r) if r else 1e9 for r in per[k]])/60,1)
                if k in PLACE:                        # minutes to each place within the hour: {place index: minutes}
                    pl={}
                    for r in per[k]:
                        m={}
                        for i,x in zip(PLACE[k],r):
                            if x<m.get(i,1e9): m[i]=x
                        for i,x in m.items(): pl.setdefault(i,[]).append(x)
                    res[k+'_pl']={i:round(med(v)/60,1) for i,v in pl.items() if med(v)<=3600}
    res['park']=round(min((dist(orig,p) for p in PARK),default=1e9)*CIRC/WALK/60,1)
    res['stop_m']=round(min((dist(orig,stops[s]) for s,_ in near(orig,3000)),default=9999))
    return oi,res
if __name__=='__main__':
    import time; t=time.time()
    with Pool(NP) as pool: R=dict(pool.imap_unordered(run,range(len(ORIG)),chunksize=2))
    for oi,o in enumerate(ORIG): o.update(R[oi])
    json.dump(dict(city=CFG['name'],service=SERV,dest_counts={k:len(v) for k,v in DP.items()},parks=len(DEST['park']),
                   jobs_in_reach_area=sum(JN),bg=ORIG),open(OUT,'w'))
    print(CFG['name'],'bgs',len(ORIG),'secs',round(time.time()-t),'service',SERV,'dest',{k:len(v) for k,v in DP.items()})
