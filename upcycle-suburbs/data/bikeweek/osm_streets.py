"""The same graph from OpenStreetMap, as an independent check. osm1.pkl: streets, paths, cycleways, and footways only where
bikes are allowed by tag. osm2.pkl: every mapped footway too. Fast: posted 35 mph or more, or trunk, primary or secondary
where no speed is given."""
import os; os.makedirs(os.path.join(os.path.dirname(os.path.abspath(__file__)),"../raw/bikeweek"),exist_ok=True); os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)),"../raw/bikeweek"))
import json,glob,pickle,math,collections,re,numpy as np,sys
KX=111195*math.cos(math.radians(36.9)); KY=111195
W={}
for f in glob.glob("osm/*.json"):
    for w in json.load(open(f))["elements"]: W[w["id"]]=w
ROAD={"residential","unclassified","tertiary","secondary","primary","trunk","living_street","service","tertiary_link","secondary_link","primary_link","trunk_link","cycleway","path","track","pedestrian","road"}
BIGC={"trunk","primary","secondary","trunk_link","primary_link","secondary_link"}
def mph(t):
    m=re.match(r"(\d+)\s*mph",t.get("maxspeed","")); return int(m.group(1)) if m else None
def build(foot,name):
    use=collections.Counter(); K=[]
    for w in W.values():
        t=w["tags"]; h=t["highway"]
        if not(h in ROAD or (h=="footway" and (foot or t.get("bicycle") in("yes","designated")))): continue
        if t.get("bicycle")=="no" or t.get("access") in("private","no") or ("tunnel" in t and h in BIGC and t.get("name","").lower().find("tunnel")>=0) or "James River Bridge" in t.get("name","")+t.get("bridge:name",""): continue
        K.append(w); ns=w["nodes"]
        for x in ns: use[x]+=1
        use[ns[0]]+=1; use[ns[-1]]+=1
    nid={}; xy=[]; E=[]; fk=tk=0
    for w in K:
        t=w["tags"]; s=mph(t); h=t["highway"]; fast=(s>=35) if s else h in BIGC; g=w["geometry"]; ns=w["nodes"]; a=0; L=0
        def N(i):
            k=ns[i]
            if k not in nid: nid[k]=len(xy); xy.append((g[i]["lon"]*KX,g[i]["lat"]*KY))
            return nid[k]
        for i in range(1,len(ns)):
            L+=math.hypot((g[i]["lon"]-g[i-1]["lon"])*KX,(g[i]["lat"]-g[i-1]["lat"])*KY)
            if use[ns[i]]>1 or i==len(ns)-1:
                E.append((N(a),N(i),L,"FAST" if fast else "calm")); tk+=L; fk+=L*fast; a=i; L=0
    pickle.dump(dict(xy=np.array(xy),E=E,names=[""]*len(E),KX=KX,KY=KY,fast=["FAST"]),open(name+".pkl","wb")); print(name,"ways",len(K),"nodes",len(xy),"edges",len(E),"fast km %.0f of %.0f"%(fk/1e3,tk/1e3))
build(False,"osm1"); build(True,"osm2")
