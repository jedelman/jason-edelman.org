"""The mason: columns, bases, a doorway and the Parthenon, cut from their real proportions. Y is up, metres."""
import numpy as np

class Pile:
    """Triangles with one flat shading group per piece; `corners` splits normals at hard edges."""
    def __init__(s): s.v=[]; s.f=[]; s.n=0
    def add(s,v,f):
        v=np.asarray(v,float); s.v.append(v); s.f.append(np.asarray(f,int)+s.n); s.n+=len(v); return s
    def join(s,o,M=np.eye(4)):
        v,f=o.done() if isinstance(o,Pile) else o; return s.add(v@M[:3,:3].T+M[:3,3],f)
    def done(s): return np.concatenate(s.v),np.concatenate(s.f)

def place(x=0,y=0,z=0,ry=0,s=1,rx=0,rz=0):
    c,k=np.cos(ry),np.sin(ry); R=np.array([[c,0,k],[0,1,0],[-k,0,c]]); c,k=np.cos(rx),np.sin(rx); R=R@np.array([[1,0,0],[0,c,-k],[0,k,c]]); c,k=np.cos(rz),np.sin(rz); R=R@np.array([[c,-k,0],[k,c,0],[0,0,1]])
    M=np.eye(4); M[:3,:3]=R*s; M[:3,3]=[x,y,z]; return M

def box(w,h,d,b=.0,x=0,y=0,z=0):
    """A block standing on y, with its edges eased by b."""
    p=[]; f=[]
    X,Z=w/2,d/2
    def ring(xx,zz,yy,c): return [(xx-c,yy,zz),(-xx+c,yy,zz),(-xx,yy,zz-c),(-xx,yy,-zz+c),(-xx+c,yy,-zz),(xx-c,yy,-zz),(xx,yy,-zz+c),(xx,yy,zz-c)]
    b=max(b,1e-4); R=[ring(X-b,Z-b,0,b*.5),ring(X,Z,b,b),ring(X,Z,h-b,b),ring(X-b,Z-b,h,b*.5)]
    for r in R: p+=r
    for i in range(3):
        for k in range(8):
            a,c=i*8+k,i*8+(k+1)%8; f+=[(a,c+8,c),(a,a+8,c+8)] if 0 else [(a,c,c+8),(a,c+8,a+8)]
    f=[(q[0],q[2],q[1]) for q in f]
    for k in range(1,7): f+=[(0,k,k+1),(24,24+k+1,24+k)]
    v=np.array(p,float)+[x,y,z]; f=np.array(f)
    # outward winding, whichever way the loop above ran
    c=v.mean(0); t=v[f]; o=((np.cross(t[:,1]-t[:,0],t[:,2]-t[:,0]))*(t.mean(1)-c)).sum(1)<0; f[o]=f[o][:,::-1]; return v,f

def lathe(prof,n=48,caps=True):
    """Turn an (r,y) outline round the y axis, bottom to top."""
    prof=np.array(prof,float); a=np.arange(n)/n*2*np.pi; v=[];f=[]
    for r,y in prof: v+=[(r*np.sin(t),y,r*np.cos(t)) for t in a]
    m=len(prof)
    for i in range(m-1):
        for k in range(n):
            p,q=i*n+k,i*n+(k+1)%n; f+=[(p,q,q+n),(p,q+n,p+n)]
    if caps:
        v+=[(0,prof[0,1],0),(0,prof[-1,1],0)]; o,t=m*n,m*n+1
        for k in range(n): f+=[(o,(k+1)%n,k),(t,(m-1)*n+k,(m-1)*n+(k+1)%n)]
    return np.array(v),np.array(f)

def drum(r0,r1,h,flutes=20,depth=.11,gap=.012,arc=4,doric=True,rings=1,turn=0.):
    """One fluted drum: scooped flutes meeting at sharp arrises (Doric) or at a flat fillet (Ionic)."""
    a=[];s=[]
    for k in range(flutes):
        w=2*np.pi/flutes; e=0 if doric else .2
        if not doric: a+=[(k-.5+0)*w]; s+=[0]
        for j in range(arc+1 if not doric else arc):
            t=j/arc; a+=[(k-.5+e+(1-e)*t)*w]; s+=[np.sin(np.pi*t)]
    a=np.array(a)+turn; s=np.array(s); n=len(a); ys=[0,gap]+[gap+(h-2*gap)*i/rings for i in range(1,rings)]+[h-gap,h]; v=[];f=[]
    for i,y in enumerate(ys):
        r=r0+(r1-r0)*y/h; r=r*(1-(gap*1.2/r0 if i in(0,len(ys)-1) else 0)); q=r*(1-depth*2*np.pi/flutes*1.6*s) if doric else r*(1-depth*2*np.pi/flutes*2.6*s)
        v+=[(q[k]*np.sin(a[k]),y,q[k]*np.cos(a[k])) for k in range(n)]
    for i in range(len(ys)-1):
        for k in range(n): p,q=i*n+k,i*n+(k+1)%n; f+=[(p,q,q+n),(p,q+n,p+n)]
    v+=[(0,0,0),(0,h,0)]; o,t=len(v)-2,len(v)-1; m=(len(ys)-1)*n
    for k in range(n): f+=[(o,(k+1)%n,k),(t,m+k,m+(k+1)%n)]
    return np.array(v),np.array(f)

def doric_column(H,r0,r1,drums=8,flutes=20,arc=4,turns=32):
    """Shaft with a slight swelling, then echinus and abacus."""
    P=Pile(); cap=r0*1.75*.5; hs=H-cap; ent=lambda t:r0+(r1-r0)*t+ .018*r0*4*t*(1-t)
    for i in range(drums): a,b=i/drums,(i+1)/drums; P.join(drum(ent(a),ent(b),hs/drums,flutes,arc=arc,gap=min(.012,hs/drums*.03)),place(y=hs*a))
    e=cap*.5; P.join(lathe([(r1*.98,0),(r1*1.06,e*.08),(r1*1.03,e*.14),(r1*1.12,e*.2),(r1*1.38,e*.62),(r1*1.5,e*.85),(r1*1.48,e)],turns),place(y=hs))
    P.join(box(r1*3.15,cap*.5,r1*3.15,r1*.04),place(y=hs+e)); return P

def attic_base(r):
    c=lambda cx,cy,R,a0,a1,n:[(cx+R*np.cos(t),cy+R*np.sin(t)) for t in np.linspace(a0,a1,n)]
    p=[(r*1.38,0)]+c(r*1.28,r*.17,r*.15,-1.35,1.45,7)+[(r*1.24,r*.34)]+c(r*1.30,r*.45,r*.11,-1.9+0,-4.3,6)+[(r*1.16,r*.57)]+c(r*1.09,r*.67,r*.09,-1.3,1.45,6)+[(r*1.02,r*.79),(r,r*.84)]
    P=Pile(); P.join(box(r*2.9,r*.28,r*2.9,r*.03)); P.join(lathe(p,40),place(y=r*.28)); return P

def rough(v,amp,scale,seed=0):
    """Weathering: a few octaves of smooth noise pushed along each point's own direction."""
    g=np.random.default_rng(seed); o=np.zeros_like(v)
    for k in range(5):
        w=g.normal(size=(3,3)); w*=(scale*2**k)/np.linalg.norm(w,axis=1,keepdims=True); o+=np.sin(v@w.T+g.uniform(0,6.28,3))*.55**k
    return v+o*amp

def subdivide(v,f,L):
    """Split long edges so weathering has something to push."""
    v=[tuple(x) for x in v]; v=np.array(v); f=np.array(f)
    for _ in range(9):
        e=np.sort(np.concatenate([f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]]),1); u,inv=np.unique(e,axis=0,return_inverse=True); l=np.linalg.norm(v[u[:,0]]-v[u[:,1]],axis=1); cut=l>L
        if not cut.any(): break
        mid=np.full(len(u),-1); mid[cut]=len(v)+np.arange(cut.sum()); v=np.concatenate([v,(v[u[cut,0]]+v[u[cut,1]])/2]); m=mid[inv.reshape(3,-1)].T; out=[]
        for t,(a,b,c) in zip(f,m):
            p,q,r=t; k=(a>=0)+(b>=0)*2+(c>=0)*4
            if k==0: out+=[(p,q,r)]
            elif k==1: out+=[(p,a,r),(a,q,r)]
            elif k==2: out+=[(p,q,b),(p,b,r)]
            elif k==4: out+=[(p,q,c),(c,q,r)]
            elif k==3: out+=[(p,a,b),(a,q,b),(p,b,r)]
            elif k==6: out+=[(p,q,b),(p,b,c),(c,b,r)]
            elif k==5: out+=[(p,a,c),(a,q,r),(a,r,c)]
            else: out+=[(p,a,c),(a,q,b),(c,b,r),(a,b,c)]
        f=np.array(out)
    return v,f

def doorway():
    """After the Portara of Naxos: threshold, two jambs, a lintel, all of it one unfinished temple's front door."""
    P=Pile(); w,h,t=3.7,5.95,1.05
    for x in(-1,1):
        for a,b,c in((t,h,1.2),(t*.72,h-.0,1.42)): P.join(box(a,b,c,.05),place(x=x*(w/2+t/2)-x*(t-a)/2*0,y=.62))
    P.join(box(w+2*t+.5,.62,1.7,.06)); P.join(box(w+2*t+.32,1.05,1.3,.06),place(y=.62+h)); P.join(box(w+2*t+.0,.86,1.52,.05),place(y=.62+h+.1))
    v,f=P.done(); v,f=subdivide(v,f,.36); return rough(v,.017,3.1,3),f

def parthenon(nx=8,nz=11,seed=4):
    """Eight across, as built; eleven deep instead of seventeen, so it can be worn as a head. Then two thousand years."""
    g=np.random.default_rng(seed); P=Pile(); sp=4.3; r0,r1,H=.95,.74,10.43; X=(nx-1)*sp/2; Z=(nz-1)*sp/2
    for i,(e,h) in enumerate([(2.6,.55),(1.95,.55),(1.3,.55)]): P.join(box(2*(X+e),h,2*(Z+e),.05),place(y=i*.55))
    y0=1.65; col=doric_column(H,r0,r1,4,14,2,turns=14).done()   # columns 4 to 6 on the long sides fell when the powder store went up in 1687
    stand=[]
    for j in range(nz):
        for i in range(nx):
            if 0<i<nx-1 and 0<j<nz-1: continue
            side=1 if i==nx-1 else -1; z=(j-(nz-1)/2)*sp; x=(i-(nx-1)/2)*sp
            if 0<j<nz-1 and ((side>0 and j in(4,5,6)) or (side<0 and j in(5,))):
                k=int(g.integers(1,6)); S=Pile(); hs=H/9
                for q in range(k): S.join(drum(r0-.02*q,r0-.02*(q+1),hs,14,arc=2),place(y=hs*q,x=g.normal()*.03,z=g.normal()*.03))
                P.join(S,place(x,y0,z)); continue
            P.join(col,place(x,y0,z)); stand.append((x,z))
    # entablature: architrave, frieze of triglyphs and metopes, cornice; whole on the fronts, broken on the flanks
    ya=y0+H; ah,fh,ch=1.35,1.35,.6; S=set((round(a,2),round(b,2)) for a,b in stand)
    def run(ax,az,bx,bz,out):
        L=np.hypot(bx-ax,bz-az); mx,mz=(ax+bx)/2,(az+bz)/2; along=abs(bx-ax)>abs(bz-az); w,d=(L,1.5) if along else (1.5,L)
        P.join(box(w+(.0 if along else 0),ah,d,.03),place(mx,ya,mz)); P.join(box(w,fh,d*.9 if along else d,.02),place(mx,ya+ah,mz))
        P.join(box(w+(0 if along else .16),.12,d+(.16 if along else 0),.02),place(mx,ya+ah-.12,mz))
        for t in np.arange(.0,1,.5):
            for o in(-.24,0,.24):
                q=(t+.25)*L-L/2+o; P.join(box(.17 if along else .16,fh*.97,.16 if along else .17,.03),place(mx+(q if along else out[0]*.72),ya+ah,mz+(out[1]*.72 if along else q)))
        P.join(box(w+(0 if along else 1.3),ch*.55,d+(1.3 if along else 0),.05),place(mx,ya+ah+fh,mz)); P.join(box(w+(0 if along else 1.5),ch*.45,d+(1.5 if along else 0),.04),place(mx,ya+ah+fh+ch*.55,mz))
    for z,o in((Z,1),(-Z,-1)):
        for i in range(nx-1): a=(i-(nx-1)/2)*sp; run(a,z,a+sp,z,(0,o))
    for x,o in((X,1),(-X,-1)):
        for j in range(nz-1):
            a=(j-(nz-1)/2)*sp
            if (round(x,2),round(a,2)) in S and (round(x,2),round(a+sp,2)) in S: run(x,a,x,a+sp,(o,0))
    # pediments: the front's left slope survives past the peak, the right one is a stump, as on the west front today
    yp=ya+ah+fh+ch; W=X+1.6; sl=.235
    def slope(z,x0,x1):
        n=max(1,int(abs(x1-x0)/1.6)); xs=np.linspace(x0,x1,n+1)
        for a,b in zip(xs[:-1],xs[1:]):
            m=(a+b)/2; h=(W-abs(m))*sl; w=abs(b-a)*.985
            v,f=box(w,.62,1.9,.05); v[:,1]+=-np.sign(m)*v[:,0]*sl; P.join((v,f),place(m,yp+h-.1+g.normal()*.03,z,rz=g.normal()*.006))
            if h>.5: P.join(box(w,h,.62,.03),place(m,yp-.02,z-np.sign(z)*.25))
    slope(Z,-W,3.4); slope(Z,W,W-6.4); slope(-Z,-W,-W+5.5); slope(-Z,W,W-7)
    # what stands of the inner house
    for x in(-1,1):
        for j in range(9):
            h=max(1.2,(5.5+3.8*np.sin(j*.9+x)+g.normal()*1.1)*(1 if j<6 else .55)); P.join(box(1.1,h,2.6,.05),place(x*X*.56,y0,-Z*.62+j*2.62))
    v,f=P.done(); return rough(v,.022,.9,7)-[0,0,0],f
