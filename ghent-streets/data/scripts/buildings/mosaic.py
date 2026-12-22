import numpy as np, glob, json
from PIL import Image, ImageDraw
from shapely.geometry import Polygon
R=.5; X0,Y0,X1,Y1=-700.,-1120.,790.,1130.; NX,NY=int((X1-X0)/R),int((Y1-Y0)/R)
A={k:np.zeros((NY,NX),np.float32) for k in ("ground","ng","nh","nhp","top","lt","li","h2")}; A["low"]=np.zeros((8,NY,NX),np.float32); A["lowm"]=np.zeros((8,NY,NX),np.float32); A["lown"]=np.zeros((8,NY,NX),np.float32); cov=np.zeros((NY,NX),bool)
for f in sorted(glob.glob("g/*.npz")):
    z=np.load(f); i,j=int(round((z["x0"]-X0)/R)),int(round((z["y0"]-Y0)/R)); h,w=z["ground"].shape; s=np.s_[j:j+h,i:i+w]; new=~cov[s]|(z["ng"]+z["nh"]>0)
    for k in ("ground","top","lt"): A[k][s]=np.where(new,np.maximum(A[k][s],z[k]) if k!="ground" else z[k],A[k][s])
    for k in ("ng","nh","nhp","li","h2"): A[k][s]+=z[k]
    for k in ("low","lowm","lown"): A[k][(slice(None),)+s]+=z[k]
    cov[s]=True
U=json.load(open("union.json"))
def mask(polys,buf):
    im=Image.new("1",(NX,NY)); d=ImageDraw.Draw(im)
    for p in polys:
        P=Polygon(p).buffer(0).buffer(buf)
        for g in getattr(P,"geoms",[P]):
            if not g.is_empty: d.polygon([((x-X0)/R,(y-Y0)/R) for x,y in g.exterior.coords],fill=1)
    return np.array(im)
A["bld"]=mask([u["poly"] for u in U],0.6); A["bld0"]=mask([u["poly"] for u in U],0)
z=np.load("naip/ghent_all.npz"); px=z["px"].astype(np.float32); c=float(z["cell"]); m=.0
nd=(px[...,3]-px[...,0])/(px[...,3]+px[...,0]+1); jj=np.clip(((np.arange(NY)+.5)*R/c).astype(int),0,nd.shape[0]-1); ii=np.clip(((np.arange(NX)+.5)*R/c).astype(int),0,nd.shape[1]-1)
A["ndvi"]=nd[np.ix_(jj,ii)]; A["rgb"]=px[np.ix_(jj,ii)][...,:3].astype(np.uint8)
np.savez("mosaic.npz",cov=cov,**A)
tot=A["low"].sum(0)+A["ng"]+A["nh"]; print("covered",cov.mean().round(3),"returns per m2",(tot[cov].mean()/R/R).round(1),"ground per m2",(A["ng"][cov].mean()/R/R).round(1))
lo=A["low"][1:].sum(0); lm=A["lowm"][1:].sum(0); ok=cov&~A["bld"]; print("cells off roofs",ok.sum(),"with >=3 returns .75-4.25m",((lo>=3)&ok).sum(),"mostly multi",((lo>=3)&(lm>=.5*lo)&ok).sum())
for q in (0,.05,.1,.15,.2,.3): print("ndvi>",q,((lo>=3)&ok&(A["ndvi"]>q)).sum(),end="; ")
