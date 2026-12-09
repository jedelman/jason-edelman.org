"""Destinations for the reach measure from OpenStreetMap (Overpass mirror), one JSON per city.
Usage: python3 -I fetch_dest.py CENPOP_FILE COUNTY_FIPS OUT_JSON"""
import csv, json, sys, time, urllib.request, urllib.parse
CEN, FIPS, OUT = sys.argv[1:4]
import os
URL = os.environ.get("OVERPASS","https://maps.mail.ru/osm/tools/overpass/api/interpreter")
la=[];lo=[]
for r in csv.DictReader(open(CEN, encoding="utf-8-sig")):
    if r["STATEFP"]+r["COUNTYFP"]==FIPS: la.append(float(r["LATITUDE"])); lo.append(float(r["LONGITUDE"]))
B=0.25; bb=f"{min(la)-B},{min(lo)-B},{max(la)+B},{max(lo)+B}"
Q={
 "grocery":'nwr["shop"="supermarket"]',
 "pharmacy":'nwr["amenity"="pharmacy"];nwr["healthcare"="pharmacy"]',
 "clinic":'nwr["amenity"~"^(hospital|clinic)$"];nwr["healthcare"~"^(hospital|clinic)$"]',
 "library":'nwr["amenity"="library"]',
 "worship":'nwr["amenity"="place_of_worship"]',
 "childcare":'nwr["amenity"~"^(childcare|kindergarten)$"]',
 "travel":'nwr["aeroway"="aerodrome"]["iata"];nwr["railway"="station"]["operator"~"Amtrak"];nwr["railway"="station"]["network"~"Amtrak"];nwr["amenity"="bus_station"]["operator"~"Greyhound|Megabus|FlixBus|Peter Pan|Trailways",i];nwr["amenity"="bus_station"]["name"~"Greyhound|Trailways|Megabus",i]',
}
def run(q):
    for a in range(4):
        try:
            data=urllib.parse.urlencode({"data":q}).encode()
            with urllib.request.urlopen(urllib.request.Request(URL,data=data),timeout=400) as r: return json.load(r)
        except Exception as e:
            print("retry",a,e,file=sys.stderr); time.sleep(20*(a+1))
    return None
import os
CACHE=OUT+".parts"; os.makedirs(CACHE,exist_ok=True)
def cached(k,q):
    f=f"{CACHE}/{k}.json"
    if os.path.exists(f): return json.load(open(f))
    j=run(q)
    if j is None: raise SystemExit(f"overpass failed on {k}; rerun to resume")
    json.dump(j,open(f+".tmp","w")); os.replace(f+".tmp",f); return j
out={"bbox":bb,"fips":FIPS}
for k,sel in Q.items():
    parts="".join(f"{s.replace('nwr','nwr',1)}({bb});" for s in sel.split(";"))
    j=cached(k,f"[out:json][timeout:300];({parts});out center tags;")
    pts=[]
    for e in j["elements"]:
        c=(e["lat"],e["lon"]) if e["type"]=="node" else ((e["center"]["lat"],e["center"]["lon"]) if "center" in e else None)
        if c: pts.append({"lat":round(c[0],6),"lon":round(c[1],6),"name":e.get("tags",{}).get("name",""),"t":{x:e["tags"][x] for x in ("shop","amenity","healthcare","aeroway","iata","railway","operator") if x in e.get("tags",{})}})
    out[k]=pts; print(k,len(pts),file=sys.stderr)
# parks: boundary vertices, densified to ~50 m
j=cached("park",f'[out:json][timeout:300];(way["leisure"="park"]({bb});relation["leisure"="park"]({bb}););out geom;')
import math
parks=[]
for e in j["elements"]:
    rings=[e["geometry"]] if e["type"]=="way" and "geometry" in e else [m["geometry"] for m in e.get("members",[]) if m.get("type")=="way" and "geometry" in m]
    pts=set()
    for g in rings:
        for a,b in zip(g,g[1:]):
            d=math.hypot((a["lat"]-b["lat"])*111195,(a["lon"]-b["lon"])*111195*math.cos(math.radians(a["lat"])))
            n=max(1,int(d//50))
            for i in range(n): pts.add((round(a["lat"]+(b["lat"]-a["lat"])*i/n,5),round(a["lon"]+(b["lon"]-a["lon"])*i/n,5)))
    if pts: parks.append({"name":e.get("tags",{}).get("name",""),"pts":sorted(pts)})
out["park"]=parks; print("park",len(parks),sum(len(p["pts"]) for p in parks),file=sys.stderr)
json.dump(out,open(OUT,"w"))
