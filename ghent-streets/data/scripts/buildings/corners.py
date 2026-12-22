import pickle, sys, numpy as np
from scipy.spatial import cKDTree
def bad(r, T=.8):
    p=r["p"]; t=cKDTree(p[:,:2]); n=0
    for g,pl in r["faces"]:
        for x,y in list(g.exterior.coords)[:-1]:
            k=t.query_ball_point([x,y],1.3); k=k if len(k)>=3 else t.query([x,y],k=min(4,len(p)))[1]; z=x*pl[0]+y*pl[1]+pl[2]; n+= z>p[k,2].max()+T or z<p[k,2].min()-T
    return n
if __name__=="__main__":
    for f in sys.argv[1:]:
        A=pickle.load(open(f,"rb")); q=[(bad(r),r["fit"],len(r["faces"])) for r in A.values() if r.get("faces") and "p" in r]; b=np.array(q); print(f,len(b),"buildings; with a corner off the laser by .8 m",(b[:,0]>0).sum(),"corners",int(b[:,0].sum()),"median fit",round(np.median(b[:,1]),3),"5th",round(np.percentile(b[:,1],5),3),"faces",round(b[:,2].mean(),1))
