#!/usr/bin/env python3
"""Turns museum scans and cut stone into dancers. Run: python3 forge.py [zeus venus nike spear]

Each dancer comes out as cast/<name>.bin.gz: one mesh, sixteen bones, soft weights, baked shade, and the pieces it breaks into.
Scans are fetched once into $FORGE (default ./.cache) from the Objaverse mirror; see ../README.md for who made them."""
import os,sys,json,gzip,urllib.request
import numpy as np, trimesh, fast_simplification as fs
from scipy.spatial import cKDTree
from scipy.sparse import coo_matrix,identity,diags
from scipy.sparse.linalg import splu
from scipy.sparse.csgraph import connected_components
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from stone import *

HERE=os.path.dirname(os.path.abspath(__file__)); CACHE=os.environ.get('FORGE',HERE+'/.cache')
SCANS=dict(zeus='d4876aa609304682945145debedfc77e',venus='53082b5d6cef4c34a9701a2a24f58075',nike='e638978bc8e2494a9b5aa513312f70f7',spear='2b213f98afa742a5880af130b4d4eddc',corinthian='1b61fd199e744afa9bdb8f46cf843e31',ionic='9a06016df9e74de8bbba5cd900510068')
BONES=['pelvis','waist','chest','head','uaL','faL','haL','uaR','faR','haR','thL','shL','ftL','thR','shR','ftR']; B={n:i for i,n in enumerate(BONES)}

def scan(n):
    p=f'{CACHE}/{n}.glb'
    if not os.path.exists(p):
        os.makedirs(CACHE,exist_ok=True); base='https://huggingface.co/datasets/allenai/objaverse/resolve/main/'
        q=CACHE+'/paths.json.gz'
        if not os.path.exists(q): urllib.request.urlretrieve(base+'object-paths.json.gz',q)
        urllib.request.urlretrieve(base+json.load(gzip.open(q))[SCANS[n]],p)
    m=trimesh.load(p,process=False); m=m.to_geometry(); m=trimesh.Trimesh(np.asarray(m.vertices,float),np.asarray(m.faces),process=False); m.merge_vertices(merge_tex=True,merge_norm=True); return m.vertices.copy(),m.faces.copy()

def clip(v,f,g):
    """Keep where g>0, splitting the triangles that straddle it."""
    s=g>0; k=s[f].sum(1); out=[f[k==3]]; V=[v]; n=len(v)
    for want in(1,2):
        t=f[k==want]
        if not len(t): continue
        lone=(s[t]==(want==1)).argmax(1); t=np.stack([t[np.arange(len(t)),(lone+i)%3] for i in range(3)],1); a,b,c=t.T
        cut=lambda p,q:v[p]+(v[q]-v[p])*(g[p]/(g[p]-g[q]))[:,None]
        ab,ac=cut(a,b),cut(a,c); i=n+np.arange(len(t)); j=i+len(t); V+=[ab,ac]; n+=2*len(t)
        out+=[np.stack([a,i,j],1)] if want==1 else [np.stack([i,b,c],1),np.stack([i,c,j],1)]
    v,f=np.concatenate(V),np.concatenate(out); return weld(v,f)
def weld(v,f,d=6):
    _,i,inv=np.unique(np.round(v,d),axis=0,return_index=True,return_inverse=True); f=inv.reshape(-1)[f]; f=f[(f[:,0]!=f[:,1])&(f[:,1]!=f[:,2])&(f[:,0]!=f[:,2])]; return tidy(v[i],f)
def tidy(v,f): u,inv=np.unique(f,return_inverse=True); return v[u],inv.reshape(-1,3)
def graph(f,n): e=np.concatenate([f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]]); return coo_matrix((np.ones(len(e)),(e[:,0],e[:,1])),(n,n))
def biggest(v,f,keep=1): c,l=connected_components(graph(f,len(v)),False); big=np.argsort(-np.bincount(l))[:keep]; return tidy(v,f[np.isin(l[f[:,0]],big)])
def noise(v,scale,seed): return rough(np.zeros_like(v)+v,1,scale,seed)[:,0]-v[:,0]

def cap(v,f,where,seed=0,rings=5,amp=.006):
    """Close the open loops near `where` with a rough break."""
    e=np.concatenate([f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]]); key={(a,b) for a,b in e.tolist()}; nxt={}
    for a,b in key:
        if (b,a) not in key: nxt[b]=a
    g=np.random.default_rng(seed); V=[v];F=[f];n=len(v); seen=set()
    for s in list(nxt):
        if s in seen: continue
        loop=[s]; seen.add(s); c=nxt.get(s)
        while c is not None and c not in seen: loop.append(c); seen.add(c); c=nxt.get(c)
        p=v[loop]
        if len(loop)<4 or not where(p.mean(0)): continue
        m=p.mean(0); prev=np.array(loop); L=len(loop)
        for r in range(1,rings):
            q=p+(m-p)*r/rings; q=q+g.normal(size=q.shape)*amp*.4; q=rough(q,amp,38,seed); V.append(q); cur=n+np.arange(L); n+=L; a,b=prev,np.roll(prev,-1); c,d=cur,np.roll(cur,-1); F+=[np.stack([a,b,d],1),np.stack([a,d,c],1)]; prev=cur
        V.append(m[None]); F.append(np.stack([prev,np.roll(prev,-1),np.full(L,n)],1)); n+=1
    return np.concatenate(V),np.concatenate(F)

def thin(v,f,n): 
    if len(f)<=n: return v,f
    v,f=fs.simplify(v.astype(np.float32),f.astype(np.int32),target_count=n,agg=5); return weld(v.astype(float),f)
def normals(v,f):
    t=v[f]; n=np.cross(t[:,1]-t[:,0],t[:,2]-t[:,0]); o=np.zeros_like(v)
    for i in range(3): np.add.at(o,f[:,i],n)
    return o/np.maximum(np.linalg.norm(o,axis=1,keepdims=True),1e-12)
def laplace(v,f):
    n=len(v); I=[];J=[];K=[]
    for i in range(3):
        a,b,c=f[:,i],f[:,(i+1)%3],f[:,(i+2)%3]; u,w=v[b]-v[a],v[c]-v[a]; ct=np.clip((u*w).sum(1)/np.maximum(np.linalg.norm(np.cross(u,w),axis=1),1e-9),.02,12)*.5; I+=[b,c];J+=[c,b];K+=[ct,ct]
    W=coo_matrix((np.concatenate(K),(np.concatenate(I),np.concatenate(J))),(n,n)).tocsr(); L=diags(np.asarray(W.sum(1)).ravel())-W
    t=v[f]; A=np.linalg.norm(np.cross(t[:,1]-t[:,0],t[:,2]-t[:,0]),axis=1)/6; m=np.zeros(n); [np.add.at(m,f[:,i],A) for i in range(3)]; return L,np.maximum(m,1e-9)
def smooth_away(v,f,inside):
    """Draw a skin over a region: the points inside settle onto the surface their rim suggests."""
    L,m=laplace(v,f); i=np.flatnonzero(inside); o=np.flatnonzero(~inside); L=L.tocsc(); v=v.copy(); v[i]=splu(L[i][:,i].tocsc()).solve(-(L[i][:,o]@v[o])); return v

def segdist(p,a,b): d=b-a; t=np.clip(((p-a)@d)/max(d@d,1e-12),0,1); return np.linalg.norm(p-(a+t[:,None]*d),axis=1)
def weights(v,f,J,fix=None,soft=.03,wide=.085):
    """Name each point by the bone it hangs on, then let the names bleed into each other over the skin."""
    S=[[('hipR','hipL',.09),('root','lo',.10)],[('lo','hi',.10)],[('hi','neck',.10),('chR','chL',.075)],[('neck','head',.05)],
       [('shL','elL',.055)],[('elL','wrL',.045)],[('wrL','tipL',.04)],[('shR','elR',.055)],[('elR','wrR',.045)],[('wrR','tipR',.04)],
       [('hipL','knL',.085)],[('knL','anL',.055)],[('anL','toL',.045)],[('hipR','knR',.085)],[('knR','anR',.055)],[('anR','toR',.045)]]
    D=np.stack([np.min([segdist(v,J[a],J[b])-r for a,b,r in s],0) for s in S],1); lab=D.argmin(1)
    if fix is not None: lab=fix(v,lab)
    # islands join whatever surrounds them
    for _ in range(3):
        e=np.concatenate([f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]]); same=lab[e[:,0]]==lab[e[:,1]]; g=coo_matrix((np.ones(same.sum()),(e[same,0],e[same,1])),(len(v),)*2); c,l=connected_components(g,False); sz=np.bincount(l); best={}
        for k in range(16):
            u=np.unique(l[lab==k])
            if len(u): best[k]=u[sz[u].argmax()]
        bad=np.array([l[i]!=best[lab[i]] for i in range(len(v))])
        if not bad.any(): break
        x=e[~same]; ok=~bad[x[:,1]]&bad[x[:,0]]; new=lab.copy(); vote={}
        for a,b in x[ok]: vote.setdefault(l[a],[]).append(lab[b])
        for k,q in vote.items(): new[(l==k)&bad]=np.bincount(q).argmax()
        lab=new
    W0=np.eye(16)[lab]; L,m=laplace(v,f); far=np.minimum(segdist(v,J['root'],J['neck']),1); ell=np.where(np.isin(lab,[0,1,2]),wide,soft); ell=splu((diags(m)+.05**2*L).tocsc()).solve(m*ell)
    W=splu((diags(m/ell**2)+L).tocsc()).solve((m/ell**2)[:,None]*W0); return np.clip(W,0,None),lab

class Dancer:
    def __init__(s,name,joints): s.name=name; s.J={k:np.array(x,float) for k,x in joints.items()}; s.parts=[]
    def flesh(s,v,f,W,hi): # normals come from the full scan, so thinning costs no modelling
        n=normals(v,f); t=cKDTree(hi[0]); d,i=t.query(v); h=normals(*hi)[i]; ok=(d<.012)&((h*n).sum(1)>.55); n[ok]=h[ok]; s.parts.append((v,f,n,W,np.zeros(len(v)))); return s
    def stone(s,v,f,M,w,crease=38): # hard edges stay hard
        v=v@M[:3,:3].T+M[:3,3]; t=v[f]; fn=np.cross(t[:,1]-t[:,0],t[:,2]-t[:,0]); a=np.linalg.norm(fn,axis=1); ok=a>1e-12; f=f[ok]; fn=fn[ok]; u=fn/a[ok][:,None]
        c=np.cos(np.radians(crease)); _,pid=np.unique(np.round(v,5),axis=0,return_inverse=True); pid=pid.reshape(-1); corner=pid[f].reshape(-1); order=np.argsort(corner,kind='stable'); face=np.repeat(np.arange(len(f)),3); N=np.zeros((len(f)*3,3)); st=np.flatnonzero(np.r_[True,np.diff(corner[order])!=0,True])
        for a0,b0 in zip(st[:-1],st[1:]): i=order[a0:b0]; q=face[i]; g=(u[q]@u[q].T)>c; N[i]=g@fn[q]
        N/=np.maximum(np.linalg.norm(N,axis=1,keepdims=True),1e-12); P=v[f].reshape(-1,3); key=np.c_[np.round(P,5),np.round(N,2)]; _,i,inv=np.unique(key,axis=0,return_index=True,return_inverse=True)
        W=np.zeros((len(i),16)); 
        for k,x in w.items(): W[:,B[k]]=x
        s.parts.append((P[i],inv.reshape(-1,3),N[i],W,np.ones(len(i)))); return s

    def finish(s,cells=90,seed=1):
        n=0;V=[];F=[];N=[];W=[];M=[]
        for v,f,nn,w,m in s.parts: V.append(v);F.append(f+n);N.append(nn);W.append(w);M.append(m);n+=len(v)
        v,f,nn,w,m=[np.concatenate(x) for x in(V,F,N,W,M)]
        # shade that belongs to the stone itself: how much sky each point sees
        g=np.random.default_rng(seed); R=trimesh.ray.ray_pyembree.RayMeshIntersector(trimesh.Trimesh(v,f,process=False)); K=72; ao=np.zeros(len(v))
        for k in range(K):
            z=1-2*(k+.5)/K; a=k*2.39996; d=np.array([np.sqrt(1-z*z)*np.cos(a),z,np.sqrt(1-z*z)*np.sin(a)]); c=nn@d; i=np.flatnonzero(c>.03); hit=R.intersects_first(v[i]+nn[i]*.0025,np.repeat(d[None],len(i),0)); 
            t=np.full(len(i),9.); h=hit>=0; t[h]=np.linalg.norm(v[f[hit[h],0]]-v[i][h],axis=1); ao[i]+=c[i]*np.clip(t/.55,0,1)**.6
        ao=ao/(K/4)
        # where it breaks: pieces grown round scattered points
        c=v[f].mean(1); area=np.linalg.norm(np.cross(v[f[:,1]]-v[f[:,0]],v[f[:,2]]-v[f[:,0]]),axis=1); seeds=[c[g.choice(len(c),p=area/area.sum())]]; dm=np.linalg.norm(c-seeds[0],axis=1)
        for _ in range(cells-1): p=dm**2*area; j=g.choice(len(c),p=p/p.sum()); seeds.append(c[j]); dm=np.minimum(dm,np.linalg.norm(c-c[j],axis=1))
        seeds=np.array(seeds); wob=c+np.stack([noise(c,16,q) for q in(1,2,3)],1)*.012; cell=cKDTree(seeds).query(wob)[1]; cen=np.array([c[cell==k].mean(0) if (cell==k).any() else seeds[k] for k in range(cells)])
        key=f.reshape(-1)*cells+np.repeat(cell,3); u,i,inv=np.unique(key,return_index=True,return_inverse=True); src=f.reshape(-1)[i]; vc=np.repeat(cell,3)[i]; f=inv.reshape(-1,3)
        v,nn,w,m,ao=v[src],nn[src],w[src],m[src],ao[src]
        # order triangles and points so neighbours sit together
        o=np.argsort(vc*4+m[...]*2,kind='stable'); r=np.empty(len(o),int); r[o]=np.arange(len(o)); f=r[f]; v,nn,w,m,ao,vc=[x[o] for x in(v,nn,w,m,ao,vc)]; f=f[np.argsort(f.min(1),kind='stable')]
        top=np.argsort(-w,1)[:,:4]; tw=np.take_along_axis(w,top,1); tw/=tw.sum(1,keepdims=True); q=np.round(tw*255).astype(int); q[:,0]+=255-q.sum(1)
        s.v,s.f,s.n,s.top,s.q,s.m,s.ao,s.vc,s.cen=v,f,nn,top,q,m,ao,vc,cen
        s.cage(w); return s
    def cage(s,w,off=.055):
        """The cage of wire that hangs in the air round the figure."""
        L=[];Q=[];n=0
        for mat,count in((0,260),(1,150)):
            i=s.m==mat
            if not i.any(): continue
            if mat==0: p=s.v[i]
            else: p=s.v[i]
            # shell of a coarse voxel blob, so gaps close and the wire stays simple
            h=.035; lo=p.min(0)-.15; k=np.floor((p-lo)/h).astype(int); G=np.zeros(k.max(0)+6,bool); G[tuple(k.T)]=1
            from scipy.ndimage import binary_dilation,gaussian_filter
            from skimage.measure import marching_cubes
            G=gaussian_filter(binary_dilation(G,iterations=1).astype(float),1.); a,b,_,_=marching_cubes(G,.32); a=a*h+lo+h*.5
            for x,y in split(a,b):
                if len(y)<60: continue
                x,y=thin(x,y[:,::-1],max(36,int(count*len(y)/len(b)))); e=np.unique(np.sort(np.concatenate([y[:,[0,1]],y[:,[1,2]],y[:,[2,0]]]),1),axis=0); L.append(e+n); Q.append(x); n+=len(x)
        p=np.concatenate(Q); e=np.concatenate(L); i=cKDTree(s.v).query(p)[1]; d=p-s.v[i]; s.cp=p; s.ce=e; s.ct=s.top[i]; s.cq=s.q[i]
    def write(s):
        v=s.v; lo,hi=np.minimum(v.min(0),s.cp.min(0)),np.maximum(v.max(0),s.cp.max(0)); sz=(hi-lo).max(); Q=lambda p:np.round((p-lo)/sz*65535).clip(0,65535).astype('<u2'); g=np.random.default_rng(9)
        pad=lambda a,x:np.c_[a,x]; n8=np.round(s.n*127).astype('i1'); ao=np.round(np.clip(s.ao,0,1)*255).astype('u1'); idx='<u2' if len(v)<65536 else '<u4'
        blocks=dict(pos=pad(Q(v),np.round(g.random(len(s.cen))*65535).astype('<u2')[s.vc]),cen=pad(Q(s.cen[s.vc]),(s.m*65535).astype('<u2')),nrm=np.c_[n8,(ao.astype(int)-128).astype('i1')],bone=s.top.astype('u1'),wgt=s.q.astype('u1'),tri=s.f.astype(idx),cpos=pad(Q(s.cp),np.zeros(len(s.cp),'<u2')),cbone=s.ct.astype('u1'),cwgt=s.cq.astype('u1'),cedge=s.ce.astype('<u2'))
        head=dict(name=s.name,verts=len(v),tris=len(s.f),cage=len(s.cp),edges=len(s.ce),lo=[round(float(x),5) for x in lo],size=round(float(sz),5),bones=BONES,joints={k:[round(float(y),4) for y in x] for k,x in s.J.items()},index32=idx=='<u4',blocks={}); body=b''
        for k,a in blocks.items(): b=np.ascontiguousarray(a).tobytes(); b+=b'\0'*(-len(b)%4); head['blocks'][k]=[len(body),len(b)]; body+=b
        h=json.dumps(head).encode(); h+=b' '*(-len(h)%4); raw=np.array([len(h)],'<u4').tobytes()+h+body; p=f'{HERE}/../cast/{s.name}.bin.gz'; open(p,'wb').write(gzip.compress(raw,9,mtime=0)); print(f'{s.name}: {len(v)} points, {len(s.f)} triangles, cage {len(s.cp)}, {os.path.getsize(p)//1000} KB',flush=True)
def split(v,f): c,l=connected_components(graph(f,len(v)),False); return [tidy(v,f[l[f[:,0]]==k]) for k in range(c)]

def mids(v,f,pts):
    """The front view gives x and y; the middle of the limb gives z. A third number picks which limb when two overlap."""
    R=trimesh.ray.ray_pyembree.RayMeshIntersector(trimesh.Trimesh(v,f,process=False)); o={}
    for k,p in pts.items():
        if len(p)==4: o[k]=p[:3]; continue
        h=R.intersects_location([[p[0],p[1],3.]],[[0,0,-1.]],multiple_hits=True)[0]; z=np.sort(h[:,2])[::-1]
        if len(z)<2: raise SystemExit(f'{k}: nothing at {p}')
        q=[(z[i]+z[i+1])/2 for i in range(0,len(z)-1,2)]; o[k]=[p[0],p[1],q[0] if len(p)==2 else min(q,key=lambda t:abs(t-p[2]))]
    return o
def lerp(a,b,t): return np.array(a)+(np.array(b)-np.array(a))*t
def along(a,b): # frame whose y runs from a to b
    y=np.array(b,float)-a; L=np.linalg.norm(y); y/=L; x=np.cross(y,[0,0,1.]); x=x/np.linalg.norm(x) if np.linalg.norm(x)>.1 else np.array([1.,0,0]); z=np.cross(x,y); M=np.eye(4); M[:3,:3]=np.stack([x,y,z],1); M[:3,3]=a; return M,L
def limb(d,pts,names,radii,n,flutes=20,doric=False,start=0,end=1,loose=.55):
    """A limb of stacked drums. Drums near a joint share both bones, so the stack curls like a spine."""
    pts=[np.array(p,float) for p in pts]; l=[np.linalg.norm(b-a) for a,b in zip(pts[:-1],pts[1:])]; T=sum(l); cum=np.r_[0,np.cumsum(l)]; at=lambda s:next(((pts[i]+(pts[i+1]-pts[i])*(s-cum[i])/l[i],i) for i in range(len(l)) if s<=cum[i+1]+1e-9),(pts[-1],len(l)-1))
    e=np.linspace(start,end,n+1)*T; rad=lambda s:np.interp(s/T,np.linspace(0,1,len(radii)),radii)
    for i in range(n):
        a,b=e[i],e[i+1]; pa,_=at(a); pb,_=at(b); m=(a+b)/2; _,k=at(m); w={names[k]:1.}
        for j in range(1,len(l)):
            t=(m-cum[j])/(T/n*loose*2.2)
            if abs(t)<1: x=.5+t*.5; w={names[j-1]:1-x,names[j]:x}
        M,L=along(pa,pb); v,f=drum(rad(a),rad(b),L*.985,flutes,.11,min(.0035,L*.08),4,doric,1,i*.0); d.stone(v,f,M,w)

# ---------------------------------------------------------------- the cast
def zeus():
    v,f=scan('zeus'); f0=v,f
    P=dict(root=(.02,1.03),lo=(.01,1.13),hi=(0,1.33),neck=(.01,1.70,.03,1),head=(.02,1.86,.09,1),chR=(-.17,1.60),chL=(.15,1.60),shR=(-.265,1.635),shL=(.245,1.635),elR=(-.60,1.65),elL=(.62,1.60),wrR=(-.86,1.86),wrL=(.93,1.605),tipR=(-.955,1.92),tipL=(1.09,1.62),hipR=(-.10,1.0),hipL=(.13,1.0),knR=(-.235,.56),knL=(.27,.56),anR=(-.365,.13),anL=(.225,.11),toR=(-.52,.03),toL=(.44,.03))
    J=mids(v,f,P); J={k:np.array(x,float) for k,x in J.items()}
    g=np.where(abs(v[:,0]-.01)<.19,1.755-v[:,1]-np.clip(v[:,2]-.03,0,1)*.52+noise(v,14,2)*.006,1); # the throat only: the raised hand is higher than the neck
    v,f=biggest(*clip(v,f,g))
    q=(abs(v[:,0]-.015)<.062)&(v[:,1]>.885)&(v[:,1]<1.035)&(v[:,2]>.118); v=smooth_away(v,f,q) # as on most that survive
    hi=v,f; v,f=thin(v,f,46000); v,f=cap(v,f,lambda c:c[1]>1.6,amp=.0008); W,_=weights(v,f,J); d=Dancer('zeus',J).flesh(v,f,W,hi)
    a,b=parthenon(); d.stone(a,b,place(.005,1.748,.03,s=.0198,rx=.05),{'head':1}); return d.finish(110)
def venus():
    v,f=scan('venus')
    P=dict(root=(-.05,1.07),lo=(-.05,1.17),hi=(-.03,1.42),neck=(-.075,1.845,.02,1),head=(-.12,1.98,.17,1),chR=(-.17,1.70),chL=(.07,1.72),shR=(-.245,1.74),shL=(.115,1.785,-.02,1),hipR=(-.17,1.0),hipL=(.08,1.0),knR=(-.13,.56),knL=(.165,.77),anR=(-.11,.14),anL=(.16,.17),toR=(-.10,.10,.13,1),toL=(.24,.10,.05,1))
    J=mids(v,f,P); J={k:np.array(x,float) for k,x in J.items()}
    J['elR']=J['shR']+np.array([-.055,-.345,.055]); J['wrR']=J['elR']+np.array([-.05,-.32,.02]); J['tipR']=J['wrR']+[-.02,-.17,.01]
    J['elL']=J['shL']+np.array([.33,-.10,0]); J['wrL']=J['elL']+np.array([.31,-.09,0]); J['tipL']=J['wrL']+[.17,-.05,0]
    v,f=biggest(*clip(v,f,v[:,1]-.095+noise(v,9,5)*.01)); hi=v,f; v,f=thin(v,f,46000)
    def fix(v,l): l=l.copy(); l[np.isin(l,[5,6,8,9])]=2; q=(l==4); l[q&(v[:,1]<1.66)]=2; q=(l==7)&(v[:,0]>-.19); l[q]=2; return l
    W,_=weights(v,f,J,fix,soft=.045); d=Dancer('venus',J).flesh(v,f,W,hi)
    a,b=scan('ionic'); a=a-(a.min(0)+a.max(0))/2; a/=np.ptp(a[:,0]); a[:,1]-=a[:,1].min(); a,b=clip(a,b,a[:,1]-.10); a[:,1]-=.10; a,b=thin(*biggest(a,b),9000)
    for s,s0 in(('L',.02),('R',.36)):
        sh,el,wr,tip=[J[k+s] for k in('sh','el','wr','tip')]; limb(d,[sh,el,wr],['ua'+s,'fa'+s],[.060,.054,.046],9,20,start=s0,end=1.); M,_=along(wr,tip); S=np.eye(4); S[:3,:3]*=.245; d.stone(a,b,M@S,{'ha'+s:1},30)
    # a ball of stone in the broken socket
    v,f=lathe([(.001,-.066),(.03,-.058),(.052,-.04),(.065,-.012),(.066,.012),(.054,.038),(.03,.058),(.001,.066)],24); d.stone(v,f,along(J['shL'],J['elL'])[0],{'uaL':.6,'chest':.4}); return d.finish(110)
def nike():
    v,f=scan('nike')
    P=dict(root=(-.02,1.05),lo=(-.03,1.12),hi=(-.03,1.33),neck=(-.045,1.60,.07,1),head=(-.045,1.76,.08,1),chR=(-.13,1.5,.05,1),chL=(.06,1.5,.05,1),hipR=(-.12,1.02),hipL=(.08,1.02),knR=(-.12,.62),knL=(.07,.60),anR=(-.12,.24),anL=(.08,.24),toR=(-.12,.18,.2,1),toL=(.12,.18,.1,1))
    J=mids(v,f,P); J={k:np.array(x,float) for k,x in J.items()}
    w=v[(v[:,2]<-.12)&(v[:,1]>1.27)]
    for s,q in(('L',w[w[:,0]>.03]),('R',w[w[:,0]<-.1])):
        o=np.array([.11 if s=='L' else -.17,1.56,-.10]); J['sh'+s]=o; m=lambda a,b:q[(q[:,2]<-a)&(q[:,2]>-b)]; J['el'+s]=np.r_[m(.42,.5)[:,0].mean(),1.70,-.46]; J['wr'+s]=np.r_[m(.72,.8)[:,0].mean(),1.72,-.76]; J['tip'+s]=np.r_[m(.95,1.2)[:,0].mean() if len(m(.95,1.2)) else J['wr'+s][0],1.70,-1.0]
    v,f=biggest(*clip(v,f,v[:,1]-.165)); hi=v,f; v,f=thin(v,f,46000)
    def fix(v,l):
        l=l.copy(); wing=(v[:,2]<-.09-.0*v[:,1])&(v[:,1]>1.26)&((abs(v[:,0]+.03)>.10)|(v[:,2]<-.2)); left=v[:,0]>-.03; l[np.isin(l,[4,5,6,7,8,9])]=2; z=-v[:,2]
        for s,k in((left,4),(~left,7)): l[wing&s]=np.where(z>.76,k+2,np.where(z>.46,k+1,k))[wing&s]
        return l
    W,_=weights(v,f,J,fix,soft=.06); d=Dancer('nike',J).flesh(v,f,W,hi); a,b=doorway(); d.stone(a,b,place(-.045,1.645,.06,s=.093,rx=.03),{'head':1}); return d.finish(110)
def spear():
    v,f=scan('spear')
    P=dict(root=(.01,1.13),lo=(.02,1.22),hi=(.03,1.45),neck=(.035,1.79,.09,1),head=(.035,1.95,.14,1),chR=(-.09,1.69),chL=(.17,1.69),shR=(-.185,1.70),shL=(.275,1.70),elR=(-.245,1.39),elL=(.345,1.385),wrR=(-.285,1.11),wrL=(.335,1.45,.26),tipR=(-.285,.98,.33,1),tipL=(.335,1.45,.38,1),hipR=(-.10,1.10),hipL=(.10,1.10))
    J=mids(v,f,P); J={k:np.array(x,float) for k,x in J.items()}
    g=np.minimum(1.875-v[:,1]+(v[:,2]-.1)*.2+noise(v,14,2)*.006,np.where(abs(v[:,0]+.29)<.085,1,v[:,1]-.945+noise(v,16,3)*.012)); g=np.where((v[:,0]<-.215)&(v[:,1]>.9),1,g); v,f=clip(v,f,g); v,f=biggest(v,f)
    q=(abs(v[:,0]+.005)<.062)&(v[:,1]>1.02)&(v[:,1]<1.185)&(v[:,2]>.262); v=smooth_away(v,f,q); hi=v,f
    cut=v[v[:,1]<.965]
    for s in 'LR':
        c=cut[(cut[:,0]>0) if s=='L' else (cut[:,0]<=0)&(cut[:,0]>-.2)]; c=(c.min(0)+c.max(0))/2; J['kn'+s]=np.array([c[0]+(.02 if s=='L' else -.02),.60,c[2]]); J['an'+s]=np.array([J['kn'+s][0],.17,c[2]]); J['to'+s]=J['an'+s]+[0,-.05,.14]; J['cut'+s]=np.array([c[0],.955,c[2]])
    v,f=thin(v,f,46000); v,f=cap(v,f,lambda c:c[1]>1.6 or c[1]<1.0,amp=.008); W,_=weights(v,f,J); d=Dancer('spear',J).flesh(v,f,W,hi)
    for s in 'LR': limb(d,[J['cut'+s],J['kn'+s],J['an'+s]],['th'+s,'sh'+s],[.078,.074,.082],8,20,doric=False); r=.082; b=attic_base(r).done(); d.stone(b[0],b[1],place(J['an'+s][0],J['an'+s][1]-r*1.12-.0,J['an'+s][2]),{'ft'+s:1},34)
    a,b=scan('corinthian'); a=a-(a.min(0)+a.max(0))/2; a[:,1]-=a[:,1].min(); a/=np.ptp(a[:,0]); a,b=thin(a,b,16000); d.stone(a,b,place(.035,1.825,.10,s=.50,rx=.04),{'head':1},50); return d.finish(110)
if __name__=='__main__':
    for n in sys.argv[1:] or['zeus','venus','nike','spear']: globals()[n]().write()
