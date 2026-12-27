"""The picture for in-place/: the region's streets once every road posted 35 mph or more is taken out. Pieces that no longer
join get their own colour; the colours only tell neighbouring pieces apart. A fast road may still be crossed, as in route.py.
python3 bikeweek/islands.py   # reads raw/bikeweek/s35.pkl; writes in-place/streets-{light,dark}.webp and prints the counts"""
import os, json, pickle, collections, numpy as np
HERE=os.path.dirname(os.path.abspath(__file__)); D=os.path.join(HERE,"..")
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from scipy.spatial import cKDTree
from PIL import Image, ImageDraw
G=pickle.load(open(D+"/raw/bikeweek/s35.pkl","rb")); xy,E,nm=G["xy"],G["E"],G["names"]; FAST=set(G["fast"]); XM=40
BAN=("Midtown Tunl","Midtown Tunnel Expy","James River Br")
ok=[k for k,n in enumerate(nm) if not any(b in n for b in BAN)]
calm=[k for k in ok if E[k][3] not in FAST or E[k][2]<=XM]; fast=[k for k in ok if E[k][3] in FAST and E[k][2]>XM]
I=np.array([E[k][0] for k in calm]); J=np.array([E[k][1] for k in calm]); n=len(xy)
nc,lab=connected_components(coo_matrix((np.ones(len(I)),(I,J)),shape=(n,n)),directed=False)
bg=json.load(open(D+"/output/reach_u/inplace_today.json"))["bg"]; P=np.c_[[b["lon"]*G["KX"] for b in bg],[b["lat"]*G["KY"] for b in bg]]; pop=np.array([b["pop"] for b in bg],float)
used=np.unique(np.r_[I,J]); on=used[cKDTree(xy[used]).query(P)[1]]; people=np.bincount(lab[on],weights=pop,minlength=nc)
o=np.argsort(-people); print("pieces with residents: %d; hold half of us: %d; the largest: %.1f%% of residents; the median resident's piece: %d people"%((people>0).sum(),np.searchsorted(np.cumsum(people[o]),pop.sum()/2)+1,100*people[o[0]]/pop.sum(),
  sorted(zip(people[lab[on]],pop))[np.searchsorted(np.cumsum([p for _,p in sorted(zip(people[lab[on]],pop))]),pop.sum()/2)][0]))
km=lambda ks:sum(E[k][2] for k in ks)/1000; print("calm %.0f km, fast %.0f km"%(km(calm),km(fast)))
# colour the pieces so that near ones differ: greedy, biggest first, on the pieces found within 600 m of each other
tr=cKDTree(xy[used]); lu=lab[used]; near=collections.defaultdict(set)
for a,b in tr.query_pairs(350,output_type="ndarray") if len(used)<2e5 else []:
    if lu[a]!=lu[b]: near[lu[a]].add(lu[b]); near[lu[b]].add(lu[a])
size=np.bincount(lab[I],weights=[E[k][2] for k in calm],minlength=nc); col={}; use=[0]*6
for c in np.argsort(-size):
    if not size[c]: break
    t={col[d] for d in near[c] if d in col}; free=[k for k in range(6) if k not in t] or [int(np.argmin(use))]
    col[c]=min(free,key=lambda k:use[k]); use[col[c]]+=size[c]
import cities; city=cities.of(P,G["KX"],G["KY"]); by={}
for c in sorted(set(city)):
    m=city==c; w=np.bincount(lab[on[m]],weights=pop[m],minlength=nc); r=np.sort(w)[::-1]; half=int(np.searchsorted(np.cumsum(r),r.sum()/2)+1)
    by[c]=dict(residents=round(r.sum()),pieces=int((w>0).sum()),in_the_largest=round(float(100*r[0]/r.sum()),1),largest=round(r[0]),pieces_holding_half=half); print(c,by[c])
json.dump(dict(rule=__doc__,pieces=int((people>0).sum()),pieces_holding_half=int(np.searchsorted(np.cumsum(people[o]),pop.sum()/2)+1),largest_share=round(float(100*people[o[0]]/pop.sum()),1),calm_km=round(km(calm)),fast_km=round(km(fast)),by_city=by),open(D+"/output/bike_islands.json","w"),indent=1)
THEME=dict(light=dict(bg="#ffffff",fast="#d9561a",c=["#1757ac","#00846a","#8a5fc7","#b0417f","#3f8f2f","#2a8fb8"]),
           dark=dict(bg="#121417",fast="#ff7d3f",c=["#5596e6","#1fb89a","#b08be6","#e07fb4","#6aa34a","#5bb8dc"]))
if __name__=="__main__":
    lo,hi=P.min(0)-600,P.max(0)+600; W=3600; k=W/(hi[0]-lo[0]); H=int((hi[1]-lo[1])*k)
    q=lambda i:(float((xy[i][0]-lo[0])*k),float((hi[1]-xy[i][1])*k))
    for th,t in THEME.items():
        im=Image.new("RGB",(W,H),t["bg"]); d=ImageDraw.Draw(im)
        for e in fast: d.line([q(E[e][0]),q(E[e][1])],fill=t["fast"],width=6)
        for e in calm: d.line([q(E[e][0]),q(E[e][1])],fill=t["c"][col[lab[E[e][0]]]],width=4)
        im=im.resize((W//2,H//2),Image.LANCZOS); os.makedirs(D+"/../in-place",exist_ok=True); im.save(D+"/../in-place/streets-%s.webp"%th,quality=68,method=6); print(th,im.size,os.path.getsize(D+"/../in-place/streets-%s.webp"%th)//1024,"KB")
