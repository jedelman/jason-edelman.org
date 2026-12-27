"""Tags each Census street with the state inventory's posted speed (September 2026) and lanes (2022): the nearest line within
20 m running the same way. A street is fast if it is posted 35 mph (or 40) or more; where no speed is given, if it is a
numbered highway or has four lanes or more. Reads tiger.pkl and vdot/, writes s35.pkl and s40.pkl."""
import os; os.makedirs(os.path.join(os.path.dirname(os.path.abspath(__file__)),"../raw/bikeweek"),exist_ok=True); os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)),"../raw/bikeweek"))
import json,glob,pickle,numpy as np,collections,shapefile,math,sys
G=pickle.load(open("tiger.pkl","rb")); KX,KY=G["KX"],G["KY"]; xy=G["xy"]; E=G["E"]
from scipy.spatial import cKDTree
def load(pat,fld):
    P=[];A=[];V=[]
    for f in glob.glob(pat):
        for x in json.load(open(f)):
            v=x["attributes"][fld]
            if v in(None,0) or "geometry" not in x: continue
            for path in x["geometry"].get("paths",[]):
                q=np.array(path)[:,:2]*[KX,KY]; d=np.diff(q,axis=0); L=np.hypot(*d.T)
                for a,dd,l in zip(q[:-1],d,L):
                    if l<1: continue
                    n=max(1,int(l//12)); t=(np.arange(n)+.5)/n; P.append(a+dd*t[:,None]); A.append(np.full(n,math.atan2(dd[1],dd[0])%math.pi)); V.append(np.full(n,float(v)))
    return cKDTree(np.vstack(P)),np.concatenate(A),np.concatenate(V)
# edge midpoints and headings, from the shapes again
mid=[];ang=[];seen=set();KEEP={"S1200","S1400","S1710","S1730","S1740","S1780","S1820","S1640"}
import warnings; warnings.filterwarnings("ignore")
for f in sorted(glob.glob("tiger/*/*.shp")):
    r=shapefile.Reader(f,encoding="latin1"); fl=[x[0] for x in r.fields[1:]]; ix={k:fl.index(k) for k in("TLID","MTFCC","ROADFLG")}
    for i,rec in enumerate(r.iterRecords()):
        m=rec[ix["MTFCC"]]
        if (rec[ix["ROADFLG"]]!="Y" and m not in("S1710","S1820")) or m not in KEEP or rec[ix["TLID"]] in seen: continue
        seen.add(rec[ix["TLID"]]); q=np.array(r.shape(i).points)*[KX,KY]; d=np.diff(q,axis=0); L=np.hypot(*d.T); k=min(np.searchsorted(np.cumsum(L),L.sum()/2),len(L)-1); mid.append((q[k]+q[k+1])/2); ang.append(math.atan2(d[k,1],d[k,0])%math.pi)
mid=np.array(mid);ang=np.array(ang); assert len(mid)==len(E)
def tag(pat,fld):
    T,A,V=load(pat,fld); d,i=T.query(mid,k=8,distance_upper_bound=20); out=np.full(len(mid),np.nan)
    for c in range(8):
        ok=np.isfinite(d[:,c])&np.isnan(out); j=i[ok,c]; da=np.abs(ang[ok]-A[j]); da=np.minimum(da,math.pi-da); w=np.nonzero(ok)[0]; g=da<.45; out[w[g]]=V[j[g]]
    return out
sp=tag("vdot/Speed*.json","SPEED_LIMIT"); ln=tag("vdot/NUM*.json","NUMBEROFLANE"); L=np.array([e[2] for e in E]); cl=np.array([e[3] for e in E])
for c in ("S1200","S1400"):
    m=cl==c; print(c,"km %.0f"%(L[m].sum()/1e3),"speed known %.0f%%"%(100*L[m&~np.isnan(sp)].sum()/L[m].sum()),"lanes known %.0f%%"%(100*L[m&~np.isnan(ln)].sum()/L[m].sum()), "speeds km",{int(s):round(L[m&(sp==s)].sum()/1e3) for s in np.unique(sp[m&~np.isnan(sp)])},"lanes km",{int(s):round(L[m&(ln==s)].sum()/1e3) for s in np.unique(ln[m&~np.isnan(ln)])})
unk=np.isnan(sp); fast35=np.where(unk,(cl=="S1200")|(ln>=4),sp>=35); hw=cl=="S1200"
def dump(name,f): 
    H=dict(G); H["E"]=[(a,b,l,"FAST" if x else "calm") for (a,b,l,_),x in zip(E,f)]; H["fast"]=["FAST"]; pickle.dump(H,open(name+".pkl","wb")); print(name,"fast km %.0f of %.0f (%.0f%%)"%(L[f].sum()/1e3,L.sum()/1e3,100*L[f].sum()/L.sum()))
dump("s35",fast35); dump("s40",np.where(unk,(cl=="S1200")|(ln>=4),sp>=40)); np.savez("tags.npz",sp=sp,ln=ln)
