# Which living checklist species does GBIF hold records of that it cannot file under a species?
# universe.py asks GBIF's name matcher about every checklist name its lists do not already hold, and keeps the answers in
# <raw>/gbif_match.json. Any name the matcher did not return as an exact species is a candidate. This asks GBIF, in one
# request, how many of eBird's records on the map are written under each candidate name. The names the matcher could not
# place at species rank (HIGHERRANK) that have records go into <raw>/verbatim/names.json for gbif_verbatim.py.
# Names found the other way round by gbif_names_audit.py (a name eBird writes that is newer than the checklist's) are
# given on the command line.
# usage: python3 -I verbatim_names.py <raw dir> [extra written name ...]
import sys, json, csv, re, os, time, urllib.request, urllib.parse
raw = sys.argv[1]; extra = [a.lower() for a in sys.argv[2:]]
V = f'{raw}/verbatim'; os.makedirs(V, exist_ok=True)
norm = lambda s: re.sub(r'\s+', ' ', (s or '').strip()).lower()
aos = {norm(r['species']): r for r in csv.DictReader(open(f'{raw}/aos.csv', encoding='utf-8-sig')) if r['rank'] == 'species'}
match = json.load(open(f'{raw}/gbif_match.json'))
cand = sorted(norm(s) for s, v in match.items() if v and v.get('type') != 'EXACT' and norm(s) in aos and not aos[norm(s)]['status_extinct'])
kind = {norm(s): v.get('type') for s, v in match.items() if v}
EBIRD = '4fa7b334-ce0d-4e88-aaae-2e0c138d049e'
cap = lambda n: n[:1].upper() + n[1:]
f = f'{V}/_checklist_names.json'
if not os.path.exists(f):
    q = [('taxonKey', '212'), ('limit', '0'), ('decimalLatitude', '5,84'), ('decimalLongitude', '-180,-10'), ('basisOfRecord', 'HUMAN_OBSERVATION'),
         ('occurrenceStatus', 'PRESENT'), ('year', '2005,2026'), ('license', 'CC_BY_4_0'), ('license', 'CC0_1_0'), ('datasetKey', EBIRD),
         ('facet', 'verbatimScientificName'), ('facetLimit', '300')] + [('verbatimScientificName', cap(n)) for n in cand + extra]
    req = urllib.request.Request('https://api.gbif.org/v1/occurrence/search?' + urllib.parse.urlencode(q), headers={'User-Agent': 'dawn-chorus-data-build/1.0 (bird game; one request)'})
    d = json.load(urllib.request.urlopen(req, timeout=300))
    json.dump({'asked': time.strftime('%Y-%m-%d'), 'box': 'lat 5 to 84, lon -180 to -10', 'records': d['count'], 'names': [[x['name'], x['count']] for x in d['facets'][0]['counts']]}, open(f, 'w'))
d = json.load(open(f)); got = {norm(n): c for n, c in d['names']}
unplaced = [n for n in cand if kind.get(n) == 'HIGHERRANK' and got.get(n)]
placed = [n for n in cand if kind.get(n) != 'HIGHERRANK' and got.get(n)]
print('candidates', len(cand), '| asked', d['asked'], 'in', d['box'])
print('not placed at species rank, with records:', len(unplaced), '| records', sum(got[n] for n in unplaced))
print('; '.join(f"{aos[n]['common_name']} ({n}) {got[n]}" for n in sorted(unplaced, key=lambda n: -got[n])))
print('placed after all (a near-miss in spelling), with records:', '; '.join(f'{n} {got[n]}' for n in placed) or 'none')
print('extra names from the audit:', '; '.join(f'{n} {got.get(n, 0)}' for n in extra) or 'none')
json.dump(sorted(set(unplaced) | set(extra)), open(f'{V}/names.json', 'w'))
