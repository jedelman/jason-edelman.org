"""Virginia's street inventory for the frame: lanes and class (NUMOFLANES) and posted speeds (SpeedLimit_Sep26_gdb), from the
state's public map server. Resumable. Writes raw/bikeweek/vdot/."""
import os; os.makedirs(os.path.join(os.path.dirname(os.path.abspath(__file__)),"../raw/bikeweek"),exist_ok=True); os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)),"../raw/bikeweek"))
os.makedirs("vdot",exist_ok=True)
import urllib.request, urllib.parse, json, os, time
from concurrent.futures import ThreadPoolExecutor
R="https://services.arcgis.com/p5v98VHDX9Atv3l7/arcgis/rest/services/"
def get(u,q,tries=4):
    for a in range(tries):
        try: return json.loads(urllib.request.urlopen(urllib.request.Request(u+"?"+urllib.parse.urlencode(q),headers={"User-Agent":"research-fetch/0.1"}),timeout=60).read())
        except Exception as e: time.sleep(3*(a+1)); err=e
    raise err
J=[]
for s,n,f in (("NUMOFLANES",57969,"RTE_NM,FUNCTIONALCLASS,NUMBEROFLANE,SPEEDLIMIT,DIVIDED,FACILITY,PHYSICALJURISDICTION,YEAR_,DVMT,LENGTH"),("SpeedLimit_Sep26_gdb",18953,"RTE_NM,SPEED_LIMIT,SPEED_LIMIT_SOURCE")):
    J+=[(s,f,o) for o in range(0,n,1000)]
def one(j):
    s,f,o=j; p=f"vdot/{s}_{o}.json"
    if os.path.exists(p): return
    m=0
    d=get(f"{R}{s}/FeatureServer/0/query",dict(where="1=1",geometry="-76.51,36.70,-75.93,37.10",geometryType="esriGeometryEnvelope",inSR=4326,outFields=f,outSR=4326,returnGeometry="true",geometryPrecision=6,maxAllowableOffset=0.00003,orderByFields="OBJECTID",resultOffset=o,resultRecordCount=1000,f="json"))
    if "features" not in d: print(j,str(d)[:150],flush=True); return
    json.dump(d["features"],open(p+".p","w")); os.rename(p+".p",p); print(s,o,len(d["features"]),flush=True)
with ThreadPoolExecutor(3) as ex: list(ex.map(one,J))
print("done")
