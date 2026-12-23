# The Breeding Bird Survey as a second witness for the nesting lists.
#
#   python3 bbs_nesters.py raw/bbs out
#
# raw/bbs holds Routes.csv, SpeciesList.csv and States/*.csv from the survey's 2026 release (USGS and the Canadian
# Wildlife Service, CC0, doi 10.5066/P144YU3S). For each route run in five or more years since 2005, a bird found in
# at least three of those years and a third of them is taken to nest in the one-degree square the route starts in.
# One route in five (route number divisible by five) is held out and never read here, so that bbs_check.mjs can
# still measure the lists against routes that did not go into them. Writes out/bbs_nesters.json:
# {"lat,lon": {"scientific name|English name": share of the years it was found}}.
import csv, glob, json, math, os, re, sys
raw, out = sys.argv[1], sys.argv[2]
FROM, MIN_RUNS, MIN_YEARS, MIN_SHARE = 2005, 5, 3, 1 / 3
rows = lambda f: csv.reader(open(f, encoding='latin1'))
aou = {}
for r in list(rows(f'{raw}/SpeciesList.csv'))[1:]:
    r = [x.strip() for x in r]
    code, english, genus, species = r[1], r[2], r[6], r[7]
    if re.match(r'\(?unid|hybrid', english, re.I) or re.search(r' x |/| sp\.?$', f'{genus} {species}'): continue
    name = re.sub(r'\s*\(a\.k\.a\..*$', '', re.sub(r'^\([^)]*\)\s*', '', english))
    aou[code] = f'{genus} {species.split(" ")[0]}'.lower() + '|' + name
routes = {}
for r in list(rows(f'{raw}/Routes.csv'))[1:]:
    r = [x.strip() for x in r]
    routes[(r[0], r[1], r[2])] = {'lat': float(r[5]), 'lon': float(r[6]), 'years': set(), 'birds': {}}
for f in sorted(glob.glob(f'{raw}/States/*.csv')):
    for r in list(rows(f))[1:]:
        r = [x.strip() for x in r]
        if r[4] != '101' or int(r[5]) < FROM: continue
        rt = routes.get((r[1], r[2], r[3]))
        if rt is None: continue
        rt['years'].add(r[5]); rt['birds'].setdefault(r[6], set()).add(r[5])
squares, used, held = {}, 0, 0
for (country, state, route), rt in routes.items():
    if len(rt['years']) < MIN_RUNS: continue
    if int(route) % 5 == 0: held += 1; continue
    used += 1
    sq = squares.setdefault(f"{math.floor(rt['lat'])},{math.floor(rt['lon'])}", {})
    for code, yrs in rt['birds'].items():
        if code not in aou or len(yrs) < MIN_YEARS or len(yrs) / len(rt['years']) < MIN_SHARE: continue
        sq[aou[code]] = max(sq.get(aou[code], 0), round(len(yrs) / len(rt['years']), 3))
json.dump(squares, open(f'{out}/bbs_nesters.json', 'w'))
print('routes read', used, '| held out', held, '| squares', len(squares), '| square-birds', sum(len(v) for v in squares.values()))
