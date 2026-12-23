# Which bird names in GBIF's records could its taxonomy not place at species rank? Such records carry only a genus key,
# so a list built from species keys never sees them. Three requests, a few seconds apart; the answers are saved as given.
# usage: python3 -I gbif_unmatched.py <raw dir>
import sys, os, json, time, urllib.request, urllib.parse, urllib.error
raw = sys.argv[1]; dest = f'{raw}/verbatim'; os.makedirs(dest, exist_ok=True)
UA = {'User-Agent': 'dawn-chorus-data-build/1.0 (bird game; one request per cell)'}
BASE = [('taxonKey', '212'), ('limit', '0'), ('decimalLatitude', '5,84'), ('decimalLongitude', '-180,-10'), ('year', '2005,2026'), ('basisOfRecord', 'HUMAN_OBSERVATION'),
        ('occurrenceStatus', 'PRESENT'), ('hasGeospatialIssue', 'false'), ('license', 'CC_BY_4_0'), ('license', 'CC0_1_0'), ('facet', 'verbatimScientificName'), ('facetLimit', '600')]
def get(q):
    for attempt in range(10):
        try: return json.load(urllib.request.urlopen(urllib.request.Request('https://api.gbif.org/v1/occurrence/search?' + urllib.parse.urlencode(q), headers=UA), timeout=300))
        except urllib.error.HTTPError as e: time.sleep(60 if e.code == 429 else 10)
        except Exception: time.sleep(10)
    return None
for tag, extra in (('higherrank', [('issue', 'TAXON_MATCH_HIGHERRANK')]), ('genus', [('taxonRank', 'GENUS')]), ('none', [('issue', 'TAXON_MATCH_NONE')])):
    f = f'{dest}/_{tag}.json'
    if os.path.exists(f): continue
    time.sleep(5)
    d = get(BASE + extra)
    if d is None: print('FAILED', tag, flush=True); continue
    json.dump(d, open(f, 'w'))
    print(tag, d.get('count'), len((d.get('facets') or [{}])[0].get('counts', [])), flush=True)
