import csv, json, math, collections, sys
F, OUT = sys.argv[1], sys.argv[2]
def rd(f): return list(csv.DictReader(open(f"{F}/{f}",encoding='utf-8-sig')))
ymd='20261209'
active=set(r['service_id'] for r in rd('calendar.txt') if r['wednesday']=='1' and r['start_date']<=ymd<=r['end_date'])
for r in rd('calendar_dates.txt'):
    if r['date']==ymd: (active.add if r['exception_type']=='1' else active.discard)(r['service_id'])
routes={r['route_id']:(r['route_short_name'].lstrip('0') or '0', r.get('route_type','3')) for r in rd('routes.txt')}
cnt=collections.Counter()
for t in rd('trips.txt'):
    if t['service_id'] in active and t.get('shape_id'): cnt[(routes[t['route_id']][0], t['shape_id'])]+=1
best={}
for (rt,sh),n in cnt.items():
    if rt not in best or n>best[rt][1]: best[rt]=(sh,n)
need=set(v[0] for v in best.values())
pts=collections.defaultdict(list)
for r in rd('shapes.txt'):
    if r['shape_id'] in need: pts[r['shape_id']].append((int(r['shape_pt_sequence']),float(r['shape_pt_lat']),float(r['shape_pt_lon'])))
def dp(P,eps):
    if len(P)<3: return P
    a,b=P[0],P[-1]; dmax=0; idx=0
    for i in range(1,len(P)-1):
        p=P[i]; dx,dy=b[0]-a[0],b[1]-a[1]
        d=abs(dy*(p[0]-a[0])-dx*(p[1]-a[1]))/math.hypot(dx,dy) if (dx or dy) else math.hypot(p[0]-a[0],p[1]-a[1])
        if d>dmax: dmax=d; idx=i
    if dmax>eps: return dp(P[:idx+1],eps)[:-1]+dp(P[idx:],eps)
    return [a,b]
shapes={}
for rt,(sh,n) in best.items():
    P=[(lo*math.cos(math.radians(36.9)),la) for _,la,lo in sorted(pts[sh])]
    S=dp(P,0.0004)
    shapes[rt]=[[round(x,4),round(y,4)] for x,y in S]
types={v[0]:v[1] for v in routes.values()}
json.dump({'shapes':shapes,'types':types},open(OUT,'w'),separators=(',',':'))
print(len(shapes),'routes', sum(len(v) for v in shapes.values()),'points', len(json.dumps(shapes,separators=(',',':'))),'bytes')
