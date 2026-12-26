"""The whole week by bike over real streets. python3 route.py GRAPH.pkl MODE [KMH...]
GRAPH: tiger.pkl, s35.pkl, s40.pkl, osm1.pkl or osm2.pkl, in raw/bikeweek/.
MODE  all: every street a bike may use (no freeways, ramps, the Midtown Tunnel or the James River Bridge)
      calm: only streets below the fast class, but a fast road may be CROSSED: links of 40 m or less through it stay
Every need's time is by the shortest route on the network; the last bit to and from it is straight line x1.3."""
import os; os.makedirs(os.path.join(os.path.dirname(os.path.abspath(__file__)),"../raw/bikeweek"),exist_ok=True); os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)),"../raw/bikeweek"))
import sys, json, fcntl, math, pickle, time, numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import dijkstra, connected_components
from scipy.spatial import cKDTree
from multiprocessing import Pool
import cities
t0=time.time(); UD="../../"; G=pickle.load(open(sys.argv[1],"rb")); MODE=sys.argv[2]; KMH=[float(x) for x in sys.argv[3:]] or [15.]
xy,E,nm=G["xy"],G["E"],G["names"]; FAST=set(G.get("fast",["S1200"])); BAN=("Midtown Tunl","Midtown Tunnel Expy","James River Br"); XM=40
keep=[k for k,(e,n) in enumerate(zip(E,nm)) if not any(b in n for b in BAN) and (MODE=="all" or e[3] not in FAST or e[2]<=XM)]
I=np.array([E[k][0] for k in keep]); J=np.array([E[k][1] for k in keep]); L=np.array([E[k][2] for k in keep])+.1
n=len(xy); A=coo_matrix((np.r_[L,L],(np.r_[I,J],np.r_[J,I])),shape=(n,n)); 
o=np.lexsort((A.data,A.col,A.row)); r,c,d=A.row[o],A.col[o],A.data[o]; f=np.r_[True,(r[1:]!=r[:-1])|(c[1:]!=c[:-1])]; A=coo_matrix((d[f],(r[f],c[f])),shape=(n,n)).tocsr()
used=np.zeros(n,bool); used[I]=used[J]=True; un=np.nonzero(used)[0]; T=cKDTree(xy[un])
C=json.load(open(UD+"output/reach_u/inplace_today.cfg.json")); bg=json.load(open(UD+"output/reach_u/inplace_today.json"))["bg"]; tt=json.load(open("today_timetable.json"))["bg"]
P=lambda la,lo:np.c_[np.asarray(lo,float)*G["KX"],np.asarray(la,float)*G["KY"]]
O=P([b["lat"] for b in bg],[b["lon"] for b in bg]); pop=np.array([b["pop"] for b in bg],float); od,oi=T.query(O); on=un[oi]; oa=od*1.3
dest=json.load(open(UD+C["dest"])); AIR={'ORF','PHF','RIC','BWI','DCA','IAD','PHL'}
dest['travel']=[p for p in dest['travel'] if p['t'].get('aeroway')!='aerodrome' or p['t'].get('iata') in AIR]
RULE=dict(grocery=20,pharmacy=20,clinic=45,library=30,worship=30,travel=60,park=10); V=max(KMH)/3.6
def nearest(pts,mins):
    dd,ii=T.query(pts); src=un[ii]; S=n; k=len(pts)      # one extra node joined to every destination by its last bit
    B=coo_matrix((np.r_[A.data,dd*1.3+.1],(np.r_[A.tocoo().row,np.full(k,S)],np.r_[A.tocoo().col,src])),shape=(n+1,n+1)).tocsr()
    return dijkstra(B,indices=S,limit=mins*60*V)[on]+oa
m={}
for k,v in RULE.items():
    pts=P([p['lat'] for p in dest[k]],[p['lon'] for p in dest[k]]) if k!='park' else (lambda q:P([a[0] for a in q],[a[1] for a in q]))([q for p in dest['park'] for q in p['pts']])
    m[k]=nearest(pts,v)
Jb=np.array(json.load(open(UD+C["jobs"])),float); jd,ji=T.query(P(Jb[:,0],Jb[:,1])); jn=un[ji]; uj,inv=np.unique(jn,return_inverse=True)
LIM=[45*60*v/3.6 for v in KMH]
def chunk(ix):
    Dm=dijkstra(A,indices=uj[ix],limit=max(LIM))[:,on]; out=np.zeros((len(LIM),len(on)))
    for a,i in enumerate(ix):
        jj=np.nonzero(inv==i)[0]
        for j in jj:
            t=Dm[a]+oa+jd[j]*1.3
            for q,l in enumerate(LIM): out[q]+=(t<=l)*Jb[j,2]
    return out
if __name__=="__main__":
    ch=np.array_split(np.arange(len(uj)),max(1,len(uj)//60))
    with Pool(3) as p: W=sum(p.imap_unordered(chunk,ch))
    sh=lambda x:100*pop[x].sum()/pop.sum(); AND=np.logical_and.reduce
    ncomp,lab=connected_components(A,directed=False); big=np.bincount(lab[un]).argmax(); print("%s %s: nodes used %d, people on the main network %.1f%%, median snap %.0f m, %.0fs"%(sys.argv[1],MODE,len(un),sh(lab[on]==big),np.median(od),time.time()-t0))
    tr={k:np.array([b[k] for b in tt])<=RULE[k] for k in RULE}; tr["work"]=np.array([b["j45"] for b in tt])>=25000
    out={}; city=cities.of(O,G["KX"],G["KY"])
    for q,v in enumerate(KMH):
        b={k:m[k]/(v/3.6)/60<=RULE[k] for k in RULE}; b["work"]=W[q]>=25000; e={k:b[k]|tr[k] for k in b}; no=lambda d:AND([d[k] for k in d if k!="travel"])
        print("%4g km/h whole week: bike %.1f, bike or today's bus %.1f | but the trip out of town: %.1f, %.1f"%(v,sh(AND(list(b.values()))),sh(AND(list(e.values()))),sh(no(b)),sh(no(e))),{k:round(float(sh(b[k])),1) for k in b})
        out["%g km/h"%v]=dict(whole_week=sh(AND(list(b.values()))),with_todays_bus=sh(AND(list(e.values()))),but_out_of_town=sh(no(b)),but_out_of_town_with_bus=sh(no(e)),needs={k:sh(b[k]) for k in b},
            by_city={c:dict(whole_week=100*pop[AND(list(b.values()))&(city==c)].sum()/pop[city==c].sum(),but_out_of_town=100*pop[no(b)&(city==c)].sum()/pop[city==c].sum()) for c in sorted(set(city))})
    p=UD+"output/bikeweek.json"
    with open(p,"a+") as fh:                              # several runs may finish at once
        fcntl.flock(fh,fcntl.LOCK_EX); fh.seek(0); s=fh.read(); R=json.loads(s) if s else {}
        R[sys.argv[1].split(".")[0]+" "+MODE]=json.loads(json.dumps(dict(main_network=sh(lab[on]==big),**out)),parse_float=lambda x:round(float(x),1))
        fh.seek(0); fh.truncate(); json.dump(dict(sorted(R.items())),fh,indent=1)
    np.savez("res_%s_%s.npz"%(sys.argv[1].split(".")[0],MODE),W=W,**m)
