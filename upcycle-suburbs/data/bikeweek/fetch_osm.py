"""Streets, paths and their speeds, lanes and bike tags from OpenStreetMap, in 30 tiles; resumable, one request at a time.
A mirror that is busy answers 504: run it again. Writes raw/bikeweek/osm/."""
import os; os.makedirs(os.path.join(os.path.dirname(os.path.abspath(__file__)),"../raw/bikeweek"),exist_ok=True); os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)),"../raw/bikeweek"))
import urllib.parse, urllib.request, json, os, time, sys
O="https://maps.mail.ru/osm/tools/overpass/api/interpreter"; D="osm"; os.makedirs(D,exist_ok=True)
S,N,W,E=36.70,37.10,-76.51,-75.93; nx,ny=6,5
for r in range(6):
    left=0
    for i in range(ny):
        for j in range(nx):
            f=f"{D}/t_{i}_{j}.json"
            if os.path.exists(f): continue
            b=(S+(N-S)*i/ny, W+(E-W)*j/nx, S+(N-S)*(i+1)/ny, W+(E-W)*(j+1)/nx)
            q=f'[out:json][timeout:90];way({b[0]:.5f},{b[1]:.5f},{b[2]:.5f},{b[3]:.5f})[highway];out body geom qt;'
            try:
                d=urllib.request.urlopen(urllib.request.Request(O+"?"+urllib.parse.urlencode({"data":q}),headers={"User-Agent":"research-fetch/0.1"}),timeout=100).read(); x=json.loads(d); assert "remark" not in x, x["remark"][:60]
                open(f+".p","wb").write(d); os.rename(f+".p",f); print(i,j,len(d),flush=True)
            except Exception as e: left+=1; print(i,j,"no",str(e)[:80],flush=True); time.sleep(8)
            time.sleep(1.5)
    if not left: print("all"); break
