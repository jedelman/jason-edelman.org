# The names a country's own bird list gives (country-check.json, "nameNotMatched") that match no bird of the game: birds the
# AOS Checklist and the June and January lists never brought in. Each name is matched to a GBIF species; one that is a bird of
# the game under another name (a synonym or a split the checklist has not made) is skipped. For the rest, the same wider look
# as gbif_country_second.py: any GBIF record in the country, any licence, located or not (up to 300). universe.py then reads
# these files with the others in raw/country_second: a located record since 1950 that is not a fossil puts the bird on that
# square as a visitor, and brings the bird into the game; an extinct bird has no such record and stays out.
# One request at a time. Writes raw/country_second/{cc}_{sci}.json.
# usage: python3 -I country_newcomers.py <raw dir> <out dir> <country-check.json> [seconds between requests]
import sys, os, re, json, time, urllib.request, urllib.parse, urllib.error
raw, out, cc_json = sys.argv[1], sys.argv[2], sys.argv[3]
pace = float(sys.argv[4]) if len(sys.argv) > 4 else 2.5
dest = f'{raw}/country_second'; os.makedirs(dest, exist_ok=True)
game_keys = {int(b['key']) for b in json.load(open(f'{out}/birds.json'))['birds']}
# A split the AOS Checklist has not made: GBIF keeps the South American Leaftosser apart, but the checklist, which the game
# follows, holds it inside the Tawny-throated Leaftosser, already on Panama's squares. Asking would put the same birds in twice.
CHECKLIST_LUMPS = {'Sclerurus obscurior': 'Sclerurus mexicanus'}
UA = {'User-Agent': 'dawn-chorus-data-build/1.0 (bird game; one request per species)'}
def get(url):
    for attempt in range(8):
        try: return json.load(urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=120))
        except urllib.error.HTTPError as e: time.sleep(30 if e.code == 429 else 5)
        except Exception: time.sleep(5)
    return None
done = []
for entry, ccs in json.load(open(cc_json))['nameNotMatched']:
    m = re.match(r'^(.*) \(([A-Z][a-z]+ [a-z-]+)\)$', entry)
    if not m: print('cannot read', entry); continue
    english, page_sci = m[1], m[2]
    if page_sci in CHECKLIST_LUMPS: print(entry, 'is inside', CHECKLIST_LUMPS[page_sci], 'on the checklist'); continue
    time.sleep(pace)
    d = get('https://api.gbif.org/v1/species/match?' + urllib.parse.urlencode({'name': page_sci, 'class': 'Aves', 'rank': 'SPECIES'}))
    if not d or d.get('matchType') in (None, 'NONE') or not d.get('speciesKey'): print('no GBIF species for', entry); continue
    key = int(d['speciesKey']); sci = d.get('species') or page_sci
    if key in game_keys: print('already in the game as', sci, '(', entry, ')'); continue
    for cc in ccs:
        f = f'{dest}/{cc}_{sci.replace(" ", "_")}.json'
        if os.path.exists(f): continue
        time.sleep(pace)
        q = [('taxonKey', str(key)), ('limit', '300'), ('occurrenceStatus', 'PRESENT'), ('country', cc)]
        r = get('https://api.gbif.org/v1/occurrence/search?' + urllib.parse.urlencode(q))
        if r is None: print('FAILED', cc, entry); continue
        recs = [[x.get('decimalLatitude'), x.get('decimalLongitude'), x.get('year'), x.get('basisOfRecord'), (x.get('license') or '').rsplit('/licenses/', 1)[-1].rsplit('publicdomain/', 1)[-1],
                 x.get('stateProvince'), bool(x.get('issues') and 'COUNTRY_COORDINATE_MISMATCH' in x['issues']), x.get('species'), x.get('datasetKey'), sci] for x in r.get('results', [])]
        json.dump({'name': english[:1].upper() + english[1:], 'sci': sci, 'key': key, 'cc': cc, 'pageSci': page_sci, 'counts': {sci: r.get('count')},
                   'records': recs, 'newcomer': True}, open(f, 'w'))
        placed = [x for x in recs if x[0] is not None and x[1] is not None and x[2] and x[2] >= 1950 and x[3] != 'FOSSIL_SPECIMEN']
        done.append((cc, sci, len(recs), len(placed), max([x[2] for x in placed] or [0])))
        print(cc, sci, 'records', len(recs), '| located since 1950', len(placed), '| newest', max([x[2] for x in placed] or [0]), flush=True)
print('done', len(done))
