# For checklist species that are on no square's list, look for any record at all on the map: any year, any kind of record
# (a museum skin counts), still only records licensed CC BY 4.0 or CC0. One request per species, up to 300 records each.
# usage: python3 -I gbif_rescue.py <raw dir> <out dir with aos_coverage.json> [seconds between requests]
import sys, os, json, re, time, urllib.request, urllib.parse, urllib.error
raw, out = sys.argv[1], sys.argv[2]
pace = float(sys.argv[3]) if len(sys.argv) > 3 else 3.0
dest = f'{raw}/rescue'; os.makedirs(dest, exist_ok=True)
norm = lambda s: re.sub(r'\s+', ' ', (s or '').strip()).lower()
names = json.load(open(f'{raw}/gbif_names.json')); match = json.load(open(f'{raw}/gbif_match.json'))
key_of = {}
for k, n in names.items():
    if n and n.get('sci') and n.get('rank') == 'SPECIES': key_of.setdefault(norm(n['sci']), int(k))
for sci, v in match.items():          # only where GBIF matched the name to a species; a HIGHERRANK match is a genus
    if v and v.get('key') and v.get('type') in ('EXACT', 'FUZZY'): key_of.setdefault(norm(sci), int(v['key']))
cov = json.load(open(f'{out}/aos_coverage.json'))
older = json.load(open(f'{out}/older_names.json')) if os.path.exists(f'{out}/older_names.json') else {}
todo = [(name, sci) for name, sci, flags, why in cov['species'] if not why.startswith('in')]
print('absent species', len(todo), flush=True)
UA = {'User-Agent': 'dawn-chorus-data-build/1.0 (bird game; one request per species)'}
def get(url):
    for attempt in range(8):
        try: return json.load(urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=120))
        except urllib.error.HTTPError as e: time.sleep(15 if e.code == 429 else 5)
        except Exception: time.sleep(5)
    return None
done = found = 0
for name, sci in todo:
    f = f'{dest}/{sci.replace(" ", "_")}.json'
    if os.path.exists(f): continue
    k = key_of.get(norm(sci)) or key_of.get(older.get(norm(sci), ''))
    for ask in ([sci, older[norm(sci)]] if norm(sci) in older else [sci]):      # ask GBIF for the name, then for its older name
        if k: break
        time.sleep(pace)
        d = get('https://api.gbif.org/v1/species/match?' + urllib.parse.urlencode({'name': ask, 'class': 'Aves', 'rank': 'SPECIES'}))
        k = d and d.get('rank') == 'SPECIES' and d.get('matchType') in ('EXACT', 'FUZZY') and (d.get('speciesKey') or d.get('usageKey'))
    recs = []
    if k:
        # the map's box, in pieces that leave out what is beside the map: north of South America and west of 30 degrees
        # west; Central America; Grenada; Greenland's east coast north of Iceland; the far Aleutians. (One box from 5 north
        # to 10 west took in Colombia, Venezuela, Iceland, Ireland, the Canaries and West Africa, and for a bird common
        # there those filled the 300 records before any on the map could. The first box stops at 32 west for the same reason:
        # at 30 west it took in Flores and Corvo in the Azores, whose records hid the Greenland ones of two Old World birds.)
        for lat, lon in (('12.5,84', '-180,-32'), ('5,12.5', '-180,-77.5'), ('11.9,12.5', '-62,-61'), ('67.5,84', '-32,-10'), ('5,84', '170,180')):
            time.sleep(pace)
            q = [('taxonKey', str(k)), ('limit', '300'), ('decimalLatitude', lat), ('decimalLongitude', lon), ('occurrenceStatus', 'PRESENT'), ('hasCoordinate', 'true'),
                 ('hasGeospatialIssue', 'false'), ('license', 'CC_BY_4_0'), ('license', 'CC0_1_0')]
            d = get('https://api.gbif.org/v1/occurrence/search?' + urllib.parse.urlencode(q))
            if d is None: recs = None; break
            recs += [[r.get('decimalLatitude'), r.get('decimalLongitude'), r.get('year'), r.get('basisOfRecord'), r.get('establishmentMeans'), r.get('datasetKey')] for r in d.get('results', [])]
    if recs is None: print('FAILED', name, flush=True); continue
    json.dump({'name': name, 'sci': sci, 'key': k, 'records': recs}, open(f, 'w'))
    done += 1; found += bool(recs)
    if done % 20 == 0: print(done, 'asked,', found, 'with a record', time.strftime('%H:%M:%S'), flush=True)
print('asked', done, '| with a record on the map box', found, flush=True)
