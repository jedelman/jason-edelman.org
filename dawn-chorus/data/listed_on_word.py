# The birds a small country's own bird list names that no open record puts on any of its squares, frozen into
# listed-on-word.json so that universe.py can put them on that country's squares as visitors, labelled as there on the
# list's word. "Small" was three squares or fewer at first (the islands of the Lesser Antilles), then eight or fewer
# (Jason, 12-20, of the leftovers: "no one has identified a regular territory for these rarities"): in a country that
# size a wandering rarity may turn up on any square. In a larger country the list says nothing about where, so those
# pairs stay off the map's squares. A pair already in the file is kept; a run adds only pairs not yet in it.
# The file is frozen rather than read live because country_check.py, run after universe.py, would stop counting a pair
# as unplaced once it is placed, and the next build would drop it again.
# A pair with a located record since 1950 under any licence is placed by that record in universe.py, not on the list's word.
# The residue this reads is written after that, so it no longer holds such pairs. On a file frozen before a record placed
# one, drop those pairs without rebuilding the rest (a record far out to sea places nothing, so check the residue first):
#   python3 listed_on_word.py <raw dir> <out dir> <listed-on-word.json>
#   python3 listed_on_word.py --drop-recorded <raw dir> <listed-on-word.json>
import sys, json, glob, os

def recorded(raw, cc, name):          # a located record of the pair since 1950, any licence (gbif_country_second.py)
    for f in glob.glob(f'{raw}/country_second/{cc}_*.json'):
        x = json.load(open(f))
        if x['name'] == name and isinstance(x.get('records'), list):
            return any(r[0] is not None and r[1] is not None and r[2] and r[2] >= 1950 and r[3] != 'FOSSIL_SPECIMEN' for r in x['records'])
    return False

if sys.argv[1] == '--drop-recorded':
    raw, dest = sys.argv[2], sys.argv[3]; d = json.load(open(dest))
    gone = [r for r in d['rows'] if recorded(raw, r[0], r[2])]
    d['rows'] = [r for r in d['rows'] if not recorded(raw, r[0], r[2])]
    d['placedByRecord'] = sorted(set(d.get('placedByRecord', []) + [f'{r[0]} {r[2]}' for r in gone]))
    json.dump(d, open(dest, 'w'), indent=0, ensure_ascii=False); print('dropped', len(gone), [f'{r[0]} {r[2]}' for r in gone], '| left', len(d['rows'])); sys.exit()
raw, out, dest = sys.argv[1], sys.argv[2], sys.argv[3]
# Then every country (Jason, 12-20: "We should scale probabilities of appearance by population over area; rarities can have
# a broad area of appearance but a low chance to appear"): the game divides the bird's chance on a square by the number of
# squares it is spread over (js/atlas.js listedShare, js/sim.js), so the whole country holds one rarity's worth of chance.
MAX_SQUARES = 10000
# A page that lists both halves of a split names a bird that is not there: the Olive-grey Saltator is the South American
# half, and the Central American birds the pages mean are the Cinnamon-bellied Saltator, already on their squares.
NOT_THE_BIRD = {'Olive-grey Saltator'}
res = json.load(open(f'{out}/country_residue.json')); sq = json.load(open(f'{out}/country_squares.json'))
country = {}
for ln in open(f'{raw}/resolve/countryInfo.txt', encoding='utf-8'):
    if ln.startswith('#'): continue
    p = ln.rstrip('\n').split('\t'); country[p[0]] = p[4]
second = {}
for f in glob.glob(f'{raw}/country_second/*.json'):
    x = json.load(open(f)); second[(x['cc'], x['name'])] = x
import os
old = json.load(open(dest)) if os.path.exists(dest) else {'rows': []}
have = {(r[0], r[2]) for r in old['rows']}
rows, left = list(old['rows']), {}
for cc, name, why, n, newest in res['pairs']:
    if (cc, name) in have or name in NOT_THE_BIRD: continue
    squares = sq.get(cc, [])
    if not squares or len(squares) > MAX_SQUARES: left[cc] = left.get(cc, 0) + 1; continue
    x = second.get((cc, name))
    if not x: print('no lookup for', cc, name); continue
    rows.append([cc, country.get(cc, cc), name, x['sci'], int(x['key']), why, sorted(squares)])
rows.sort()
json.dump({'about': 'Birds a country\'s own bird list names (English Wikipedia, "List of birds of ...", species tagged accidental, vagrant, rare, '
           'hypothetical or extinct left out) that no open record puts on any square of that country, in countries of at most '
           f'{MAX_SQUARES} squares (three at first). universe.py puts each on every square of its country as a visitor, and the field guide says it is there on '
           'the list\'s word. Rows are [country code, country, bird, scientific name, GBIF key, why no record placed it, squares]. '
           '"leftOff" counts the pairs in larger countries, which stay off. Written by data/listed_on_word.py.',
           'maxSquares': MAX_SQUARES, 'notTheBird': sorted(NOT_THE_BIRD), 'rows': rows, 'leftOff': dict(sorted(left.items())),
           **({'placedByRecord': old['placedByRecord']} if old.get('placedByRecord') else {})}, open(dest, 'w'), indent=0, ensure_ascii=False)
print(len(rows), 'pairs placed on the list\'s word;', sum(left.values()), 'left off in', len(left), 'larger countries')
