"""Diagnostic: share of a city's people within 400 m of a stop with a bus or train every 15 minutes or better
(4+ departures, weekday 12:00-13:00, any route). Usage: python3 -I reach/frequent.py CITY_JSON [...]"""
import csv, json, sys, os, datetime, collections, math
def dist(a,b): return math.hypot((a[0]-b[0])*111195,(a[1]-b[1])*111195*math.cos(math.radians((a[0]+b[0])/2)))
def share(cf):
    C=json.load(open(cf)); D=datetime.date.fromisoformat(C['dates']['weekday']); ymd=D.strftime('%Y%m%d'); wd=D.strftime('%A').lower()
    pts=[]
    for name,d in C["feeds"].items():
        rd=lambda f:list(csv.DictReader(open(f"{d}/{f}",encoding='utf-8-sig'))) if os.path.exists(f"{d}/{f}") else []
        act=set(r['service_id'] for r in rd('calendar.txt') if r[wd]=='1' and r['start_date']<=ymd<=r['end_date'])
        for r in rd('calendar_dates.txt'):
            if r['date']==ymd: (act.add if r['exception_type']=='1' else act.discard)(r['service_id'])
        trips={r['trip_id'] for r in rd('trips.txt') if r['service_id'] in act}
        n=collections.Counter()
        for r in csv.DictReader(open(f"{d}/stop_times.txt",encoding='utf-8-sig')):
            t=r['departure_time']
            if r['trip_id'] in trips and t and '12:00:00'<=t.zfill(8)<'13:00:00': n[r['stop_id']]+=1
        pts+=[(float(r['stop_lat']),float(r['stop_lon'])) for r in rd('stops.txt') if n[r['stop_id']]>=4 and r.get('stop_lat')]
    grid=collections.defaultdict(list)
    for p in pts: grid[(int(p[0]*200),int(p[1]*200))].append(p)
    tot=ok=0
    for f in C['cenpop']:
        for r in csv.DictReader(open(f,encoding='utf-8-sig')):
            if r['STATEFP']+r['COUNTYFP'] in C['fips']:
                o=(float(r['LATITUDE']),float(r['LONGITUDE'])); w=int(r['POPULATION']); tot+=w
                gx,gy=int(o[0]*200),int(o[1]*200)
                if any(dist(o,p)<=400 for dx in (-1,0,1) for dy in (-2,-1,0,1,2) for p in grid[(gx+dx,gy+dy)]): ok+=w
    return C['name'],ok/tot,len(pts)
if __name__=='__main__':
    for cf in sys.argv[1:]:
        n,sh,k=share(cf); print(f"{n}: {100*sh:.0f}% of people within 400 m of a stop served every 15 min at midday ({k} such stops)")
