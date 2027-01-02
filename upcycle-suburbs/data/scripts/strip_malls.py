"""How few homes make strip malls into centres? A centre is any dry commercial square; it is filled from the commercial squares within 500 m, four floors at most,
just enough for its 15-minute walk to hold a supermarket, a pharmacy and a doctor. Most people served per new person goes first.
Jason, 12-26: "Let's make it infill". python3 scripts/strip_malls.py   # from data/; writes output/strip_malls.json
With GROUND=whole (twin.py) it is the whole region, up to Williamsburg, and writes output/strip_malls_whole.json"""
import os, sys, time, json, numpy as np
D=os.path.join(os.path.dirname(os.path.abspath(__file__)),".."); sys.path.insert(0,D+"/scripts")
import twin, upcycle_in_place as I, unsprawl as U
from scipy.spatial import cKDTree
t0=time.time(); g=I.grid(); M=I.masks(g); T=I.thresholds(); need=max(T.values())*1.01; pop=np.nan_to_num(g["pop"]).astype(float); live=~M["mil"]; tot=pop[live].sum()
base,W0=I.shop_share(pop,T,M); H,Wd=pop.shape
one=np.zeros_like(pop); one[H//2,Wd//2]=1; yy,xx=np.nonzero(I.walkshed(one)>1e-9); off=np.c_[yy-H//2,xx-Wd//2]
site=M["com"]&M["dry"]; S=np.argwhere(site); tr=cKDTree(S); near=tr.query_ball_point(S,5.01)
flat=lambda a:a[:,0]*Wd+a[:,1]
def disk(p):
    a=off+p; a=a[(a[:,0]>=0)&(a[:,0]<H)&(a[:,1]>=0)&(a[:,1]<Wd)]; return flat(a)
DK=[disk(p) for p in S]; lv=live.ravel(); Sf=flat(S)
def go(frm):
    P=pop.ravel().copy(); W=W0.ravel().copy(); added=0; n=0; out=[(0,base,0)]
    movable=(lv&(pop.ravel()>0)&(W0.ravel()<need)) if frm=="carbound" else lv&(pop.ravel()>0)
    alive=np.ones(len(S),bool); full=False
    while True:
        w=W[Sf]; room=np.array([np.maximum(U.FLOORS_K-P[Sf[k]],0).sum() for k in near]); add=np.maximum(need-w,0); c=np.nonzero(alive&(add>0)&(room>=add)&(room>0))[0]
        if not len(c): break
        gain=np.array([(P[DK[i]]*((W[DK[i]]<need)&(W[DK[i]]+add[i]>=need)&lv[DK[i]])).sum() for i in c])+add[c]
        b=c[np.argmax(gain/add[c])]; k=near[b]; rm=np.maximum(U.FLOORS_K-P[Sf[k]],0); put=rm/rm.sum()*add[b]
        for q,j in zip(put,k):
            P[Sf[j]]+=q; W[DK[j]]+=q
        if W[Sf[b]]<need: alive[b]=False      # its far squares fall outside its own walk: it takes the rest next time or drops out
        added+=add[b]; n+=1
        out.append((added,(P[(W>=need/1.01)&lv]).sum()/P[lv].sum(),n))
        if n>1500: break
    return P.reshape(H,Wd),out,movable
P,out,_=go("extra"); f,_=I.shop_share(P,T,M); print("today %.3f | ends at %d people, %d fills, %.3f (recount %.3f) %.0fs"%(base,out[-1][0],out[-1][2],out[-1][1],f,time.time()-t0))
HH=2.4; Y=5101 if twin.WHOLE else 4319      # homes permitted a year, 2019 to 2024, Census county files: in the eleven places, and in the seven cities
for x in (.4,.5,.6,.65,.7):
    h=next((o for o in out if o[1]>=x),None); print("share %.2f:"%x, h and "%d people, %d homes, %.1f years of today's building, %d fills"%(h[0],h[0]/HH,h[0]/HH/Y,h[2]))
for y in (5,10,15,20,27.5):
    a=[o for o in out if o[0]<=y*Y*HH][-1]; print("after %.1f years: %.3f, %d people"%(y,a[1],a[0]))
# no newcomers at all: the same number of people move from today's lived squares
new=P-pop; mv=new[live].sum(); 
for nm,m in (("evenly from every lived square",live&(pop>0)),("only from squares without the three",live&(pop>0)&(W0<need/1.01)&~site)):
    Q=pop.copy(); Q[m]*=1-mv/pop[m].sum(); s,_=I.shop_share(Q+new,T,M); print("no newcomers, %d movers %s: %.3f; those squares lose %.0f%%"%(mv,nm,s,100*mv/pop[m].sum()))
print("%.0fs"%(time.time()-t0))
json.dump(dict(rule=__doc__,share_today=round(float(base),3),steps=[(round(a),round(float(b),4),k) for a,b,k in out]),open(D+f"/output/strip_malls{twin.TAG}.json","w"))
