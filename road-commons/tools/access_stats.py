"""Population-weighted summary of access.py output + Ghent/downtown + the factors that compound.
Usage: python3 -I access_stats.py FEED_DIR ACCESS_JSON COMMUTE_FULL OUT_JSON"""
import csv, json, math, sys, statistics, collections
import numpy as np
FEED, ACC, CF, OUT = sys.argv[1:5]
def dist(a,b): return math.hypot((a[0]-b[0])*111195,(a[1]-b[1])*111195*math.cos(math.radians((a[0]+b[0])/2)))
D=json.load(open(ACC)); BG=D['bg']; J=D['total_jobs']
# driving: fit OSRM free-flow minutes on straight-line km from the 398 commute draws, then x1.19 (TTI, as in the model)
cf=json.load(open(CF)); X=np.array([dist((r['hlat'],r['hlon']),(r['wlat'],r['wlon']))/1000 for r in cf]); Y=np.array([r['drive'] for r in cf])
b,a=np.polyfit(X,Y,1); r2=1-((Y-(a+b*X))**2).sum()/((Y-Y.mean())**2).sum()
pts=np.array([[g['lat'],g['lon']] for g in BG]); jobs=np.array([g['jobs'] for g in BG]); pop=np.array([g['pop'] for g in BG])
def dmat(i):
    return np.hypot((pts[:,0]-pts[i,0])*111195,(pts[:,1]-pts[i,1])*111195*math.cos(math.radians(pts[i,0])))/1000
# buses per hour within 400 m, 7-9 am (unique trips), from the same feed
import datetime
DATE=datetime.date(2026,12,9); ymd=DATE.strftime('%Y%m%d'); wd=DATE.strftime('%A').lower()
rd=lambda f: csv.DictReader(open(f"{FEED}/{f}",encoding='utf-8-sig'))
active=set(r['service_id'] for r in rd('calendar.txt') if r[wd]=='1' and r['start_date']<=ymd<=r['end_date'])
for r in rd('calendar_dates.txt'):
    if r['date']==ymd: (active.add if r['exception_type']=='1' else active.discard)(r['service_id'])
trips={r['trip_id'] for r in rd('trips.txt') if r['service_id'] in active}
stops={r['stop_id']:(float(r['stop_lat']),float(r['stop_lon'])) for r in rd('stops.txt')}
at=collections.defaultdict(set)
for r in rd('stop_times.txt'):
    if r['trip_id'] in trips and r['departure_time']:
        h,m,s=map(int,r['departure_time'].split(':')); t=h*3600+m*60+s
        if 7*3600<=t<9*3600: at[r['stop_id']].add(r['trip_id'])
sp=[(s,stops[s]) for s in at]
for i,g in enumerate(BG):
    near=[s for s,p in sp if abs(p[0]-g['lat'])<0.005 and dist((g['lat'],g['lon']),p)<=400]
    g['bph']=round(len(set().union(*[at[s] for s in near]))/2/2,1) if near else 0   # per hour, one direction (÷2 for both ways)
    dm=dmat(i); g['near3']=int(jobs[dm<=3].sum())
    car=(a+b*dm)*1.19; car[i]=0
    g['c45']=int(jobs[car<=45].sum()); g['c30']=int(jobs[car<=30].sum())
GH=(36.863123,-76.300238); DT=(36.847214,-76.290218)   # COLLEY & RALEIGH stop; MACARTHUR SQUARE STATION
for g in BG:
    p=(g['lat'],g['lon']); g['area']='ghent' if dist(p,GH)<=900 else 'downtown' if dist(p,DT)<=900 else ''
def wq(vals,w,q):
    o=np.argsort(vals); v=np.array(vals)[o]; c=np.cumsum(np.array(w)[o]); return float(v[np.searchsorted(c,q*c[-1])])
def summ(sel):
    P=[g['pop'] for g in sel]; tot=sum(P)
    wk=sum(g['wk'] for g in sel)
    return dict(pop=tot,bgs=len(sel),
      j45_med=wq([g['j45'] for g in sel],P,.5), j30_med=wq([g['j30'] for g in sel],P,.5), c45_med=wq([g['c45'] for g in sel],P,.5),
      j45_mean=sum(g['j45']*g['pop'] for g in sel)/tot, c45_mean=sum(g['c45']*g['pop'] for g in sel)/tot,
      w45=sum(g['w45'] for g in sel)/wk if wk else 0, w60=sum(g['w60'] for g in sel)/wk if wk else 0,
      bph_med=wq([g['bph'] for g in sel],P,.5), stop_med=wq([g['stop_m'] for g in sel],P,.5), near3_med=wq([g['near3'] for g in sel],P,.5))
R=dict(total_jobs=J,total_pop=int(pop.sum()),drive_fit=dict(a=round(a,2),b=round(b,3),r2=round(r2,3)),
       region=summ(BG),ghent=summ([g for g in BG if g['area']=='ghent']),downtown=summ([g for g in BG if g['area']=='downtown']),
       both=summ([g for g in BG if g['area']]))
# population by share of the region's jobs reachable in 45 min by bus
bands=[0,.01,.05,.10,.20,1.01]; R['bands']=[]
for lo,hi in zip(bands,bands[1:]):
    sel=[g for g in BG if lo<=g['j45']/J<hi]; R['bands'].append([lo,hi,sum(g['pop'] for g in sel),len(sel),sum(g['pop'] for g in sel if g['area'])])
# as good as Ghent+downtown's median or better
gm=R['both']['j45_med']; R['as_good']=sum(g['pop'] for g in BG if g['j45']>=gm)
# compounding: log-linear fit, population-weighted, over block groups with a stop within 800 m
sel=[g for g in BG if g['stop_m']<=800 and g['j45']>0]
y=np.log([g['j45'] for g in sel]); Xm=np.column_stack([np.ones(len(sel)),np.log([g['bph']+0.5 for g in sel]),np.log([g['near3']+100 for g in sel])])
w=np.sqrt([g['pop'] for g in sel]); beta,*_=np.linalg.lstsq(Xm*w[:,None],y*w,rcond=None)
pred=Xm@beta; r2f=1-(((y-pred)**2)*w**2).sum()/(((y-np.average(y,weights=w**2))**2)*w**2).sum()
R['fit']=dict(n=len(sel),b_freq=round(beta[1],3),b_near=round(beta[2],3),r2=round(r2f,3))
R['region_served']=summ([g for g in BG if g['stop_m']<=800])
R['dots']=[[round(g['lat'],4),round(g['lon'],4),g['pop'],round(100*g['j45']/J,1),g['area'][:1]] for g in BG]
json.dump(R,open(OUT,'w'))
print(json.dumps({k:v for k,v in R.items() if k!='dots'},indent=1))
