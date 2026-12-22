"""Shrubs, hedges and the trees the City's inventory leaves out, from the laser grid. Writes plants.json (explorer metres)."""
from paths import GHENT, SURVEY
import base64, numpy as np, json, sys
from scipy import ndimage as nd
from scipy.spatial import cKDTree
from PIL import Image, ImageDraw
R=.5; X0,Y0=-700.,-1120.; A=np.load("mosaic.npz"); NY,NX=A["ng"].shape
E=json.load(open(GHENT)); S=json.load(open(SURVEY))
sh=np.array([(a-b)*.3048 for a,b in zip(S["meta"]["centre_ft"],E["meta"]["centre_ft"])])
b3=lambda a:nd.uniform_filter(a.astype(np.float32),3,mode="constant")*9
low,lown,lowm,ng=A["low"],A["lown"],A["lowm"],A["ng"]
# ── roadways, where whatever stands is a car
im=Image.new("1",(NX,NY)); d=ImageDraw.Draw(im); half=float(3.4)
for q in S["streets"]:
    w=q.get("width") or q.get("w") or 0; pts=[((x+sh[0]-X0)/R,(y+sh[1]-Y0)/R) for x,y in q["line"]]; d.line(pts,fill=1,width=int(2*max(half,(w or 0)/2)/R))
road=np.array(im)
# ── low growth: how tall what stands on the ground is, counting up from the ground until there's a gap
n3=np.stack([b3(low[k]) for k in range(8)]); h=np.zeros((NY,NX),np.float32); alive=np.ones((NY,NX),bool)
for k in range(8): alive&=n3[k]>=2; h=np.where(alive,.75+.5*k,h)
tall=alive&(b3(A["nh"])>=4)            # carries on up: a tree with branches to the ground
K=np.arange(8)[:,None,None]; inb=(K*.5+.25)<h[None]; nl=(low*inb).sum(0); np_=(lown*inb).sum(0); nm=(lowm*inb).sum(0)
N=b3(nl); cover=N/np.maximum(N+b3(ng),1); passed=b3(np_)/np.maximum(N,1); multi=b3(nm)/np.maximum(N,1); green=nd.maximum_filter(A["ndvi"],5)
raw=(nl>=1)&(h>=.75)&(cover>.3)&((passed>.22)|((multi>.55)&(green>.2)))&(green>.05)&~A["bld"]&~road&A["cov"]
low_=raw&(b3(raw)>=5); low_=nd.binary_closing(low_,iterations=1)&~A["bld"]&~road
lab,n=nd.label(low_,np.ones((3,3))); sz=nd.sum(low_,lab,np.arange(1,n+1)); low_&=np.isin(lab,1+np.where(sz>=5)[0]); lab,n=nd.label(low_,np.ones((3,3)))
top=np.where(low_,nd.median_filter(h,3),0)
print("low growth",round(low_.sum()*R*R),"m2 in",n,"patches")
# ── each patch: a clipped hedge where it's long, straight and even; else shrubs laid over it
hedges=[]; shrubs=[]; sl=nd.find_objects(lab)
for k,s in enumerate(sl,1):
    m=lab[s]==k; y,x=np.nonzero(m); P=np.column_stack([x+s[1].start+.5,y+s[0].start+.5])*R+[X0,Y0]; t=top[s][m]; c=P.mean(0); D=P-c
    if len(P)>=12:
        u=np.linalg.svd(D,full_matrices=False)[2][0]; v=np.array([-u[1],u[0]]); a,b=D@u,D@v; L=np.ptp(a)+R; W=np.ptp(b)+R
        if L>=4 and W<=2.6 and L/W>=2.6 and len(P)*R*R/(L*W)>.62 and np.std(t)<.5:
            am=(a.max()+a.min())/2; bm=(b.max()+b.min())/2; q=c+u*am+v*bm; p0,p1=q-u*L/2,q+u*L/2; hedges.append([*p0,*p1,max(.6,W*.85),float(np.median(t))]); continue
    dt=nd.distance_transform_edt(np.pad(m,1))[1:-1,1:-1][m]*R; order=np.argsort(-(dt+.05*t/4),kind="stable"); left=np.ones(len(P),bool); first=True
    for j in order:
        if not left[j]: continue
        r=float(np.clip(dt[j]*1.05,.5,1.5))
        if not first and dt[j]<.75: break
        first=False; shrubs.append([float(P[j,0]),float(P[j,1]),r,float(t[j])]); left&=((P-P[j])**2).sum(1)>(r*1.2)**2
# ── trees: every crown the laser saw, with the City inventory's species where the two match
C=np.load("crowns.npz"); W=C["W"].copy(); H,Rr,XY,inb=C["h"],C["r"],C["xy"],C["inb"]; pj,pi=np.clip(((XY[:,1]-Y0)/R).astype(int),0,NY-1),np.clip(((XY[:,0]-X0)/R).astype(int),0,NX-1)
wide=(nd.uniform_filter((A["nh"]>0).astype(np.float32),5)*25)[pj,pi]          # a wire fills a line of cells, a crown fills most of them
# what isn't green in the summer photo isn't a tree, however tall: a wall, a crane, a mast, a light. Of the crowns over a trunk the City
# lists, 5% fall under .1 and 1.5% under 0; of the thin ones over 9 m tall, three quarters fall under 0.
leafy=(C["nd"]>=.1)&(Rr>=.12*H)      # nor is a sliver many times taller than it is wide: the edge of a neighbour's crown, or a pole under one
bad=(Rr<1.0)|(H<3)|(inb>.6)|(A["bld0"][pj,pi]&(Rr<3))|(wide<15)|(C["nd"]<0); print("crowns",len(H),"left out: small",(Rr<1).sum(),"on roofs",((inb>.6)|(A["bld0"][pj,pi]&(Rr<3))).sum(),"wires and poles",(wide<15).sum(),"never green",(C["nd"]<0).sum())
# a crown's top can lean over a roof or the road; its trunk stands at the nearest open ground under the same crown
hard=A["bld"]|road; XY=XY.copy(); so=nd.find_objects(W); moved=0
for k in np.where(hard[pj,pi]&~bad)[0]:
    s_=so[k]; y_,x_=np.nonzero((W[s_]==k+1)&~hard[s_]); 
    if not len(y_): continue
    q=np.column_stack([x_+s_[1].start+.5,y_+s_[0].start+.5])*R+[X0,Y0]; m=np.argmin(((q-XY[k])**2).sum(1)); XY[k]=q[m]; moved+=1
print("trunks stood off a roof or the road",moved)
W[np.isin(W,1+np.where(bad)[0])]=0; roof=A["bld0"]; ntop=A["top"]
def cell(p): return np.clip(((p[:,1]-Y0)/R).astype(int),0,NY-1),np.clip(((p[:,0]-X0)/R).astype(int),0,NX-1)
def match(T):
    """T: [x,y,trunk inches]. Returns, per inventory tree, (crown, x, y, r, h) or None to leave it out, or False to keep it as the City has it."""
    n=len(T); P=T[:,:2]; kd=cKDTree(P); stack=np.array([len(x)>=5 for x in kd.query_ball_point(P,2.5)]); own=W[cell(P)]; on=roof[cell(P)]&(own==0); out=[False]*n; cl={}
    ins=np.where((P[:,0]>X0+5)&(P[:,0]<X0+NX*R-5)&(P[:,1]>Y0+5)&(P[:,1]<Y0+NY*R-5)&A["cov"][cell(P)])[0]; order=sorted(ins,key=lambda i:(stack[i],-T[i,2],np.hypot(*(P[i]-XY[own[i]-1])) if own[i] else 0)); st=dict(matched=0,shared=0,moved=0,on_a_roof=0,no_crown=0,stacked=0,young=0)
    for i in order:
        c=own[i]
        if not c: continue
        if c not in cl: cl[c]=i; out[i]=(c,*XY[c-1],Rr[c-1],H[c-1]); st["matched"]+=1
        elif stack[i]: out[i]=None; st["stacked"]+=1
        else: out[i]=(0,*P[i],0,float(ntop[cell(P[i:i+1])][0])); st["shared"]+=1
    lost=[i for i in ins if not own[i] and not stack[i] and (on[i] or T[i,2]>=6)]; L=P[lost] if lost else np.zeros((0,2)); lk=cKDTree(L) if lost else None
    g=np.array([(dx,dy) for dx in range(-24,25,2) for dy in range(-24,25,2) if dx*dx+dy*dy<=576],float); done=set()
    for a,i in enumerate(lost):
        nb=lk.query_ball_point(L[a],60)
        if len(nb)<8: continue
        Q=L[nb]; best=None; every=[]
        for s_ in g:
            c=W[cell(Q+s_)]; free=np.array([x>0 and x not in cl for x in c]); v=len(set(c[free]))/len(nb); every.append(v); v-=.004*np.hypot(*s_)
            if best is None or v>best[0]: best=(v,s_)
        share=best[0]+.004*np.hypot(*best[1])
        if share<.6 or share<np.mean(every)+3*np.std(every): continue       # a real shift stands well clear of the lucky ones
        c=int(W[cell(L[a:a+1]+best[1])][0])
        if c and c not in cl and c not in done: done.add(c); out[i]=(c,*XY[c-1],Rr[c-1],H[c-1])
    for i in lost:
        if out[i]: cl[out[i][0]]=i; st["moved"]+=1
        elif on[i]: out[i]=None; st["on_a_roof"]+=1
        else: out[i]=None; st["no_crown"]+=1
    for i in ins:
        if out[i] is False:
            if stack[i]: out[i]=None; st["stacked"]+=1
            elif on[i]: out[i]=None; st["on_a_roof"]+=1
            else: st["young"]+=1
    st["outside_the_survey"]=n-len(ins); return out,cl,st
# ── how low each crown's branches hang, and its clumps of branches: clumps.py
Z=np.load("clumps.npz"); base=np.where(bad,np.nan,Z["base"])
def clumps(k,feet):
    """Crown k's clumps, shared out among the trunks under it (each to the nearest), as decimetres from that trunk."""
    c=Z["c"][Z["at"][k]:Z["at"][k+1]].astype(float); f=np.array(feet)*10; f[:,0]-=X0*10; f[:,1]-=Y0*10
    if not len(c): return [[] for _ in feet]
    near=np.argmin(((c[:,None,:2]-f[None])**2).sum(2),1); return [[(x-f[i][0],y-f[i][1],z,w,v) for x,y,z,w,v in c[near==i]] for i in range(len(feet))]
def packed(L):
    """One byte string: for each tree a count, then five bytes a clump: east and north of the trunk, up, half-width, half-height."""
    b=bytearray()
    for c in L:
        b.append(len(c))
        for x,y,z,w,v in c: b+=bytes([int(np.clip(round(x/2),-127,127))&255,int(np.clip(round(y/2),-127,127))&255,int(np.clip(round(z/2),0,255)),int(np.clip(round(w*2),1,255)),int(np.clip(round(v*2),1,255))])
    return base64.b64encode(bytes(b)).decode()
r1=lambda t:[round(float(v),1) for v in t]
def write(name,T,off,box):
    out,cl,st=match(T); inn=lambda p:box[0]<=p[0]<=box[2] and box[1]<=p[1]<=box[3]; q=lambda x,y:(x-off[0],y-off[1])
    low=lambda k:r1([base[k]]) if not np.isnan(base[k]) else []
    trees=[[i,*r1((*q(o[1],o[2]),o[3],o[4])),*(low(o[0]-1) if o[0] else [])] for i,o in enumerate(out) if o]; drop=[i for i,o in enumerate(out) if o is None]
    ks=[k for k in range(len(H)) if not bad[k] and leafy[k] and k+1 not in cl and inn(XY[k])]; more=[[*r1((*q(*XY[k]),Rr[k],H[k])),*low(k)] for k in ks]
    under={}; own={}                                                        # the trunks standing under each crown: the one that has it, and those that share it
    for i,o in enumerate(out):
        if o: c=o[0] or int(W[cell(T[i:i+1,:2])][0]); under.setdefault(c,[]).append((i,o[1],o[2])) if c else None
    for c,f in under.items(): own.update(zip([i for i,_,_ in f],clumps(c-1,[(x,y) for _,x,y in f])))
    shape=[own.get(i,[]) for i,o in enumerate(out) if o]+[clumps(k,[XY[k]])[0] for k in ks]; print("trees with a shape of their own",sum(len(c)>1 for c in shape),"of",len(shape),"clumps",sum(map(len,shape)))
    d={"about":"Plants the February 2024 USGS laser survey saw, in metres. trees: [row in the City inventory, x, y, crown radius, height, height its branches start at where the returns show it]; radius 0: shares a crown, height measured. gone: inventory rows left out, because no crown stands there or a roof does. more: crowns the inventory doesn't have, [x, y, radius, height, height its branches start at]. clumps: each tree's clumps of branches, base64: for each of trees and then each of more, a count, then for each clump five bytes: east and north of the trunk (signed) and up, in 0.2 m; half-width and half-height, in 0.05 m. shrubs: [x, y, radius, height]. hedges: [x0, y0, x1, y1, width, height]. How: data/scripts/buildings/README.md","trees":trees,"gone":drop,"more":more,"clumps":packed(shape),"shrubs":[r1((*q(a,b),c,e)) for a,b,c,e in shrubs if inn((a,b))],"hedges":[r1((*q(a,b),*q(c,e),f,g_)) for a,b,c,e,f,g_ in hedges if inn((a,b))]}
    t=json.dumps(d,separators=(",",":")); open(name,"w").write(t); import gzip; print(name,"inventory",len(T),st,"| more",len(more),"shrubs",len(d["shrubs"]),"hedges",len(d["hedges"]),"|",len(t)//1024,"KB",len(gzip.compress(t.encode()))//1024,"gz")
TE=np.array([[t[0],t[1],t[3] or 7] for t in E["trees"]]); TS=np.array([[t[0]+sh[0],t[1]+sh[1],t[3] or 7] for t in S["trees"]])
Q=np.array([p for b_ in E["buildings"] for p in b_["poly"]]+[p for b_ in E["parcels"] for p in b_["poly"]]); 
write("plants_explorer.json",TE,(0,0),(*(Q.min(0)-25),*(Q.max(0)+25))); write("plants_survey.json",TS,sh,(X0,Y0,X0+NX*R,Y0+NY*R))
np.savez_compressed("low.npz",low=low_,top=top,road=road)
