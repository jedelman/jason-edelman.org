"""Which city each census point is in: the nearest block group centre's (as unsprawl.py assigns the model's squares)."""
import csv, os, sys, numpy as np
from scipy.spatial import cKDTree
D=os.path.join(os.path.dirname(os.path.abspath(__file__)),".."); sys.path.insert(0,D+"/scripts")
from unsprawl import CITIES
def of(P,KX,KY):
    ref=[(float(r["LONGITUDE"])*KX,float(r["LATITUDE"])*KY,r["STATEFP"]+r["COUNTYFP"]) for r in csv.DictReader(open(D+"/raw/cenpop/CenPop2020_Mean_BG51.txt",encoding="utf-8-sig"))]
    _,i=cKDTree(np.array([r[:2] for r in ref])).query(P); return np.array([CITIES.get(ref[j][2],"Elsewhere") for j in i])
