"""Small RAPTOR router over HRT GTFS. Door-to-door transit times between places.
Usage: python3 -I raptor.py FEED_DIR PLACES_JSON OUT_JSON"""
import csv, json, math, sys, bisect, statistics, datetime
FEED, PLACES, OUT = sys.argv[1], sys.argv[2], sys.argv[3]
DATE = datetime.date(2026,12,9)           # a normal Wednesday
WALK = 1.34                               # m/s (3 mph)
CIRC = 1.3                                # street detour factor on straight-line distance
ACCESS_M = 800                            # max straight-line walk to/from a stop
XFER_M = 400                              # max straight-line walk between stops
MIN_CHANGE = 60                           # seconds to change vehicles
ROUNDS = 4                                # up to 3 transfers
def rd(f): return list(csv.DictReader(open(f"{FEED}/{f}",encoding='utf-8-sig')))
def hms(t): h,m,s=map(int,t.split(':')); return h*3600+m*60+s
def dist(a,b): return math.hypot((a[0]-b[0])*111195,(a[1]-b[1])*111195*math.cos(math.radians((a[0]+b[0])/2)))
# active services
ymd=DATE.strftime('%Y%m%d'); wd=DATE.strftime('%A').lower()
active=set(r['service_id'] for r in rd('calendar.txt') if r[wd]=='1' and r['start_date']<=ymd<=r['end_date'])
for r in rd('calendar_dates.txt'):
    if r['date']==ymd: (active.add if r['exception_type']=='1' else active.discard)(r['service_id'])
routes={r['route_id']:r.get('route_short_name') or r.get('route_long_name') for r in rd('routes.txt')}
trips={r['trip_id']:routes[r['route_id']] for r in rd('trips.txt') if r['service_id'] in active}
stops={r['stop_id']:(float(r['stop_lat']),float(r['stop_lon'])) for r in rd('stops.txt')}
st={}
for r in rd('stop_times.txt'):
    if r['trip_id'] in trips and r['arrival_time']:
        st.setdefault(r['trip_id'],[]).append((int(r['stop_sequence']),r['stop_id'],hms(r['arrival_time']),hms(r['departure_time'])))
pat={}
for tid,rows in st.items():
    rows.sort(); key=tuple(x[1] for x in rows)
    pat.setdefault(key,[]).append(([x[2] for x in rows],[x[3] for x in rows],tid))
P=[]
for key,ts in pat.items():
    ts.sort(key=lambda t:t[1][0])
    P.append(dict(stops=key,trips=ts,deps=[[t[1][i] for t in ts] for i in range(len(key))]))
stop_pats={}
for pi,p in enumerate(P):
    for i,s in enumerate(p['stops']):
        stop_pats.setdefault(s,[]).append((pi,i))
used=list(stop_pats)
grid={}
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
INF=10**9
def raptor(orig,dest,t0):
    acc=near(orig,ACCESS_M); egr=dict(near(dest,ACCESS_M))
    direct=dist(orig,dest)*CIRC/WALK if dist(orig,dest)<=2*ACCESS_M else INF
    best={}; tau=[{} for _ in range(ROUNDS+1)]; par=[{} for _ in range(ROUNDS+1)]
    marked=set()
    for s,t in acc:
        a=t0+t
        if a<best.get(s,INF): best[s]=a; tau[0][s]=a; par[0][s]=('access',t); marked.add(s)
    bestdest=(t0+direct,None,None)
    for k in range(1,ROUNDS+1):
        q={}
        for s in marked:
            for pi,i in stop_pats.get(s,()):
                if pi not in q or i<q[pi]: q[pi]=i
        newm=set()
        for pi,i0 in q.items():
            p=P[pi]; trip=None; bi=None
            for i in range(i0,len(p['stops'])):
                s=p['stops'][i]
                if trip is not None:
                    a=p['trips'][trip][0][i]
                    if a<best.get(s,INF) and a<bestdest[0]:
                        best[s]=a; tau[k][s]=a; par[k][s]=('ride',pi,trip,bi,i); newm.add(s)
                prev=tau[k-1].get(s)
                if prev is not None:
                    ready=prev+(MIN_CHANGE if par[k-1][s][0]=='ride' else 0)
                    j=bisect.bisect_left(p['deps'][i],ready)
                    if j<len(p['trips']) and (trip is None or j<trip):
                        trip=j; bi=i
        walked=set()
        for s in list(newm):
            for n,t in foot.get(s,()):
                a=tau[k][s]+t
                if a<best.get(n,INF) and a<bestdest[0]:
                    best[n]=a; tau[k][n]=a; par[k][n]=('walk',s,t); walked.add(n)
        marked=newm|walked
        for s,t in egr.items():
            if s in tau[k] and tau[k][s]+t<bestdest[0]: bestdest=(tau[k][s]+t,k,s)
        if not marked: break
    arr,k,s=bestdest
    if arr>=INF: return None
    if k is None: return dict(total=arr-t0,walk=arr-t0,wait=0,ride=0,transfers=0,routes=[])
    walk=egr[s]; wait=0; ride=0; legs=[]
    cur=s
    while k>0:
        pr=par[k][cur]
        while pr[0]=='walk': walk+=pr[2]; cur=pr[1]; pr=par[k][cur]
        _,pi,tr,bi,ai=pr; p=P[pi]; t=p['trips'][tr]
        ride+=t[0][ai]-t[1][bi]; legs.append(trips[t[2]])
        bs=p['stops'][bi]; boardready=tau[k-1][bs]
        wait+=t[1][bi]-boardready
        cur=bs; k-=1
    walk+=par[0][cur][1]
    return dict(total=arr-t0,walk=walk,wait=wait,ride=ride,transfers=len(legs)-1,routes=legs[::-1])
places=json.load(open(PLACES))
res={'date':str(DATE),'periods':{}}
for pname,(h0,h1) in {'am':(7,9),'eve':(19,21)}.items():
    M={}
    for a in places:
        for b in places:
            if a is b: continue
            rs=[raptor((a['lat'],a['lon']),(b['lat'],b['lon']),h*3600+m*60) for h in range(h0,h1) for m in range(0,60,5)]
            ok=[r for r in rs if r]
            if len(ok)<len(rs)/2: M[f"{a['name']}|{b['name']}"]=None; continue
            ok.sort(key=lambda r:r['total']); med=ok[len(ok)//2]
            M[f"{a['name']}|{b['name']}"]=dict(total=med['total']/60,walk=statistics.mean(r['walk'] for r in ok)/60,wait=statistics.mean(r['wait'] for r in ok)/60,ride=statistics.mean(r['ride'] for r in ok)/60,transfers=statistics.mean(r['transfers'] for r in ok),routes=med['routes'],n=len(ok))
    res['periods'][pname]=M
    print(pname,'pairs',len(M),'unreachable',sum(1 for v in M.values() if v is None))
res['meta']=dict(active_services=len(active),trips=len(trips),patterns=len(P),stops_used=len(used))
json.dump(res,open(OUT,'w'),indent=1); print(res['meta'])
