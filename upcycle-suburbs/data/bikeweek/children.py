"""Children 5 to 14 (ACS 2024, seven cities, 12.37% of people) within five minutes on foot over real streets: every street, and calm streets only. People and children spread as the model's squares have them."""
import os; os.makedirs(os.path.join(os.path.dirname(os.path.abspath(__file__)),"../raw/bikeweek"),exist_ok=True); os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)),"../raw/bikeweek"))
import sys,json,pickle,numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import dijkstra
from scipy.spatial import cKDTree
from multiprocessing import Pool
g,mode=sys.argv[1:3]; G=pickle.load(open(g,"rb")); xy=G["xy"]; F=set(G.get("fast",["S1200"])); E=[e for e in G["E"] if mode=="all" or e[3] not in F]
n=len(xy); I=np.array([e[0] for e in E]);J=np.array([e[1] for e in E]);L=np.array([e[2] for e in E])+.1
A=coo_matrix((np.r_[L,L],(np.r_[I,J],np.r_[J,I])),shape=(n,n)); o=np.lexsort((A.data,A.col,A.row)); r,c,d=A.row[o],A.col[o],A.data[o]; f=np.r_[True,(r[1:]!=r[:-1])|(c[1:]!=c[:-1])]; A=coo_matrix((d[f],(r[f],c[f])),shape=(n,n)).tocsr()
sys.path.insert(0,"../../scripts"); import upcycle_in_place as U
K=U.grid(); Y,X=K["Y"],K["X"]; pop=np.nan_to_num(K["pop"]); mil=U.masks(K)["mil"]; m=(pop>0)&~mil; lat=36.9+Y[m]*1000/110570; lon=-76.22+X[m]*1000/(111320*np.cos(np.radians(36.9))); p=pop[m]
used=np.zeros(n,bool);used[I]=used[J]=True;un=np.nonzero(used)[0];T=cKDTree(xy[un]);dd,ii=T.query(np.c_[lon*G["KX"],lat*G["KY"]]);nd=un[ii]
# people sit at their square's nearest corner; the square's own size stands in for the last bit
mass=np.bincount(nd,weights=p,minlength=n); at=np.nonzero(mass)[0]; LIM=5*60*1.34
def ch(ix):
    D=dijkstra(A,indices=at[ix],limit=LIM); return ix,(np.isfinite(D)@mass)
if __name__=="__main__":
    q=np.zeros(len(at))
    with Pool(2) as P:
        for ix,v in P.imap_unordered(ch,np.array_split(np.arange(len(at)),len(at)//100)): q[ix]=v
    w=mass[at]; o=np.argsort(q); c=np.cumsum(w[o]); med=lambda z:q[o][np.searchsorted(c,z*c[-1])]
    print(g,mode,"people within five minutes on foot: median resident %d, lower quarter %d | children 5-14: %d, %d"%(med(.5),med(.25),med(.5)*.1237,med(.25)*.1237))
