"""How much of each destination type OpenStreetMap holds inside the city, against official counts.
Usage: python3 -I coverage.py COUNTY_SHP CBP_TXT DEST_JSON:FIPS:CONGREGATIONS [...]
Official: Census County Business Patterns 2022 establishments (445110 grocery except convenience, 446110 pharmacies,
624410 child day care, 813110 religious organizations; with payroll only) and the 2020 US Religion Census."""
import csv, json, sys, shapefile
from shapely.geometry import shape, Point
from shapely.prepared import prep
SHP, CBP = sys.argv[1:3]; jobs=[a.split(':') for a in sys.argv[3:]]
want={f for _,f,_ in jobs}; poly={}
r=shapefile.Reader(SHP)
for sr in r.iterShapeRecords():
    g=sr.record.as_dict()['GEOID']
    if g in want: poly[g]=prep(shape(sr.shape.__geo_interface__))
N={'445110':'grocery','446110':'pharmacy','624410':'childcare','813110':'worship'}
cbp={}
for row in csv.DictReader(open(CBP)):
    k=row['fipstate']+row['fipscty']
    if k in want and row['naics'] in N: cbp[(k,N[row['naics']])]=int(row['est'])
for path,f,cong in jobs:
    d=json.load(open(path)); P=poly[f]
    cnt={k:sum(P.contains(Point(p['lon'],p['lat'])) for p in d[k]) for k in N.values()}
    print(f+': '+'  '.join(f"{k} OSM {cnt[k]} / CBP {cbp.get((f,k),0)}" for k in N.values())+f"  | congregations (Religion Census) {cong}")
