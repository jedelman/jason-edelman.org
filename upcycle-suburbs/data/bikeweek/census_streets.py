"""The region's streets as a graph, from the Census Bureau's TIGER/Line 2025 edges. It joins only where the Census says
streets meet, so over- and underpasses don't join. Freeways and ramps are left out. Reads raw/bikeweek/tiger/, writes tiger.pkl."""
import os; os.makedirs(os.path.join(os.path.dirname(os.path.abspath(__file__)),"../raw/bikeweek"),exist_ok=True); os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)),"../raw/bikeweek"))
import shapefile, glob, numpy as np, pickle, math, collections, sys
LA0=36.9; KX=111195*math.cos(math.radians(LA0)); KY=111195
nid={}; xy=[]; E=[]; names=[]; seen=set(); cnt=collections.Counter()
KEEP={"S1200","S1400","S1710","S1730","S1740","S1780","S1820","S1640"}
for f in sorted(glob.glob("tiger/*/*.shp")):
    r=shapefile.Reader(f,encoding="latin1"); fl=[x[0] for x in r.fields[1:]]; ix={k:fl.index(k) for k in("TLID","MTFCC","ROADFLG","TNIDF","TNIDT","FULLNAME")}
    for i,rec in enumerate(r.iterRecords()):
        m=rec[ix["MTFCC"]]
        if rec[ix["ROADFLG"]]!="Y" and m not in("S1710","S1820"): continue
        cnt[m]+=1
        if m not in KEEP or rec[ix["TLID"]] in seen: continue
        seen.add(rec[ix["TLID"]]); p=np.array(r.shape(i).points); q=np.c_[p[:,0]*KX,p[:,1]*KY]
        L=np.hypot(*np.diff(q,axis=0).T).sum(); ab=[]
        for t,pt in((rec[ix["TNIDF"]],q[0]),(rec[ix["TNIDT"]],q[-1])):
            if t not in nid: nid[t]=len(xy); xy.append(pt)
            ab.append(nid[t])
        E.append((ab[0],ab[1],L,m)); names.append(rec[ix["FULLNAME"]] or "")
print(dict(cnt)); print("nodes",len(xy),"edges",len(E))
big=sorted(((e[2],n,e[3]) for e,n in zip(E,names) if e[2]>1500 or "Tunl" in n or "Tunnel" in n or "Brg" in n),reverse=True)[:40]
for b in big: print("  %.0f m %s %s"%b)
pickle.dump(dict(xy=np.array(xy),E=E,names=names,KX=KX,KY=KY),open("tiger.pkl","wb"))
