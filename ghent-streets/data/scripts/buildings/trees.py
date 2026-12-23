"""Crowns the City's tree inventory leaves out, and whether a crown kept its leaves in February."""
from paths import SURVEY
import numpy as np, json, collections
from scipy import ndimage as nd
from scipy.spatial import cKDTree
R=.5; X0,Y0=-700.,-1120.; A=np.load("mosaic.npz"); nh,nhp,top,ng,cov=A["nh"],A["nhp"],A["top"],A["ng"],A["cov"]; NY,NX=nh.shape
box=lambda a,n:nd.uniform_filter(a.astype(np.float32),n)*n*n
sh=box(nhp,3)/np.maximum(box(nh,3),1); crown=(box(nh,3)>=6)&(sh>.3)&cov; crown&=~(A["bld0"]&(sh<.5)); crown=nd.binary_opening(crown,iterations=1); crown=nd.binary_closing(crown,iterations=1)
c=np.where(crown,nd.median_filter(np.where(crown,top,0),3),0); sm=nd.gaussian_filter(c,1.6)*crown
# a top is a local maximum over a window that grows with height
pk=np.zeros_like(crown); H=sm
for lo,hi,w in ((3,7,5),(7,11,9),(11,16,13),(16,60,17)): pk|=(H>=lo)&(H<hi)&(H==nd.maximum_filter(H,size=w))
lab,n=nd.label(pk); mk=lab.astype(np.int32)
from skimage.segmentation import watershed
W=watershed(-sm,mk,mask=crown); ids=np.arange(1,n+1); area=nd.sum(np.ones_like(W),W,ids)*R*R; hmax=nd.maximum(c,W,ids); cen=np.array(nd.center_of_mass(sm,W,ids)); pkp=np.array(nd.center_of_mass(pk,lab,ids))
hits=box(ng,1); g=nd.sum(ng,W,ids); hi=nd.sum(nh,W,ids); lowall=nd.sum(A["low"].sum(0),W,ids); nv=nd.mean(A["ndvi"],W,ids); inb=nd.mean(A["bld0"],W,ids)
xy=np.column_stack([X0+(pkp[:,1]+.5)*R,Y0+(pkp[:,0]+.5)*R]); rad=np.sqrt(area/np.pi)
np.savez("crowns.npz",xy=xy,h=hmax,r=rad,g=g,hi=hi,low=lowall,nd=nv,inb=inb,W=W); print(n,"crowns; median height",np.median(hmax).round(1),"radius",np.median(rad).round(1))
S=json.load(open(SURVEY))["trees"]; T=np.array([[t[0],t[1]] for t in S])+(np.array([12126680.5,3480995.8])-np.array([12127014.3,3481056.8]))*.3048; ii=((T[:,0]-X0)/R).astype(int); jj=((T[:,1]-Y0)/R).astype(int); own=W[np.clip(jj,0,NY-1),np.clip(ii,0,NX-1)]
print("inventory trees",len(S),"standing in a crown",(own>0).sum()); thr=(g+lowall)/np.maximum(g+lowall+hi,1); sp=collections.defaultdict(list)
for t,w in zip(S,own):
    if w and t[5]: sp[t[4]].append((thr[w-1],nv[w-1]))
for k,v in sorted(sp.items(),key=lambda kv:-len(kv[1]))[:26]: v=np.array(v); print(f"{k:28s}{len(v):5d} got-through {np.percentile(v[:,0],[25,50,75]).round(2)}  ndvi {np.median(v[:,1]).round(2)}")
