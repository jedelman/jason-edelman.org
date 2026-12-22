# A second outside check, for the country the Breeding Bird Survey does not reach: each bird's range centre.
#
#   python3 centroid_check.py raw out
#
# AVONET gives, for each species, the centre of its range as BirdLife maps it (Centroid.Latitude, Centroid.Longitude).
# Those maps are no part of how the lists are made. For every bird of the game whose range centre falls on a land
# square of the map, this asks whether the bird is on that square's list, or on the list of a square within one
# degree of it, and whether it nests there. A range centre can fall where the bird is not (a ring-shaped range, a
# range split by sea), so a miss is a place to look, not a proven gap. Writes out/centroid_check.json.
import csv, json, math, sys
raw, out = sys.argv[1], sys.argv[2]
birds = json.load(open(f'{out}/birds.json'))['birds']
cells = json.load(open(f'{out}/cells.json'))
eco = json.load(open(f'{out}/eco_names.json')) if False else None
cen = {}
for sheet, col in (('AVONET3_BirdTree', 'Species3'), ('AVONET1_BirdLife', 'Species1')):
    for r in csv.DictReader(open(f'{raw}/avonet/{sheet}.csv')):
        try: cen[r[col].strip().lower()] = (float(r['Centroid.Latitude']), float(r['Centroid.Longitude']))
        except (ValueError, KeyError): pass
bands = lambda la: 'north of 50' if la >= 50 else '30 to 50' if la >= 30 else '15 to 30' if la >= 15 else 'south of 15'
tally, misses, n = {}, [], 0
for i, b in enumerate(birds):
    if any(f in b['flags'] for f in 'AXNI'): continue        # strays, escapes, non-breeders and introduced birds have their range centre elsewhere
    c = cen.get(b['sci'].lower())
    if not c: continue
    la, lo = math.floor(c[0]), math.floor(c[1])
    if f'{la},{lo}' not in cells: continue                     # centre at sea, or off the map
    n += 1
    near = [cells.get(f'{la + j},{lo + k}', {'sp': []})['sp'] for j in (-1, 0, 1) for k in (-1, 0, 1)]
    here = [x for sp in near for x in sp if x[0] == i]
    t = tally.setdefault(bands(c[0]), [0, 0, 0]); t[0] += 1
    if here: t[1] += 1
    if any(x[3] == 0 for x in here): t[2] += 1
    if not here or not any(x[3] == 0 for x in here): misses.append([b['name'], b['sci'], round(c[0], 1), round(c[1], 1), 'on a list, not nesting' if here else 'on no list'])
res = {'about': 'Each bird of the game whose range centre (AVONET, from BirdLife range maps) falls on a land square of the map, and whether it is on a list of that square or one beside it. '
                'Strays, escapes, non-breeding visitors and introduced birds are left out. Each row of "byLatitude" is [band, birds, on a list there, nesting there]. Written by data/centroid_check.py.',
       'birds': n, 'byLatitude': [[k, *v] for k, v in tally.items()], 'onNoList': [m for m in misses if m[4] == 'on no list'], 'notNesting': [m for m in misses if m[4] != 'on no list']}
json.dump(res, open(f'{out}/centroid_check.json', 'w'), indent=1)
print(n, res['byLatitude'], '| on no list', len(res['onNoList']), '| not nesting', len(res['notNesting']))
print('on no list:', '; '.join(f'{m[0]} ({m[2]},{m[3]})' for m in res['onNoList'][:60]))
print('not nesting:', '; '.join(f'{m[0]} ({m[2]},{m[3]})' for m in res['notNesting'][:60]))
