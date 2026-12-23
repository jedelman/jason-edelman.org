# A second look at the bird-and-country pairs gbif_country_rescue.py left: the same question asked more widely, to learn
# why each is still off its country's squares. For each pair in out/country_absent.json (country_check.py):
#   - any GBIF record of the bird in the country, under any licence, with or without coordinates (up to 300);
#   - the same under each other name the records may be filed by: the country page's own scientific name, and every
#     name universe.py reads as this bird (GBIF_AS and the tables beside it).
# One request at a time. Writes raw/country_second/{cc}_{name}.json; universe.py uses only what is openly licensed.
# usage: python3 -I gbif_country_second.py <raw dir> <out dir> <universe.py> [seconds between requests]
import sys, os, re, json, time, urllib.request, urllib.parse, urllib.error
raw, out, uni = sys.argv[1], sys.argv[2], sys.argv[3]
pace = float(sys.argv[4]) if len(sys.argv) > 4 else 2.5
dest = f'{raw}/country_second'; os.makedirs(dest, exist_ok=True)
birds = {b['name']: b for b in json.load(open(f'{out}/birds.json'))['birds']}
alias = {}
for a, b in re.findall(r"'([a-z]+ [a-z-]+)': '([a-z]+ [a-z-]+)'", open(uni).read()): alias.setdefault(b, set()).add(a)
# The Cuba page gives the Black-headed Grosbeak the Rose-breasted's scientific name: a slip of the page, not another name for the bird.
PAGE_SLIPS = {'pheucticus ludovicianus'}
UA = {'User-Agent': 'dawn-chorus-data-build/1.0 (bird game; one request per species)'}
def get(url):
    for attempt in range(8):
        try: return json.load(urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=120))
        except urllib.error.HTTPError as e: time.sleep(30 if e.code == 429 else 5)
        except Exception: time.sleep(5)
    return None
asked = 0
for cc, name, page_en, page_sci in json.load(open(f'{out}/country_absent.json')):
    b = birds[name]; f = f'{dest}/{cc}_{b["sci"].replace(" ", "_")}.json'
    if os.path.exists(f): continue
    g = b['sci'].lower()
    asks = [('taxonKey', str(b['key']), b['sci'])] + [('scientificName', n.capitalize(), n.capitalize()) for n in sorted((alias.get(g, set()) | {page_sci.lower()}) - {g} - PAGE_SLIPS)]
    recs, counts, ok = [], {}, True
    for param, val, label in asks:
        time.sleep(pace); asked += 1
        q = [(param, val), ('limit', '300'), ('occurrenceStatus', 'PRESENT')] + ([('country', 'US'), ('stateProvince', 'Hawaii')] if cc == 'HI' else [('country', cc)])
        d = get('https://api.gbif.org/v1/occurrence/search?' + urllib.parse.urlencode(q))
        if d is None: ok = False; print('FAILED', name, cc, label, flush=True); break
        counts[label] = d.get('count')
        for r in d.get('results', []):
            recs.append([r.get('decimalLatitude'), r.get('decimalLongitude'), r.get('year'), r.get('basisOfRecord'), (r.get('license') or '').rsplit('/licenses/', 1)[-1].rsplit('publicdomain/', 1)[-1],
                         r.get('stateProvince'), bool(r.get('issues') and 'COUNTRY_COORDINATE_MISMATCH' in r['issues']), r.get('species'), r.get('datasetKey'), label])
    if ok: json.dump({'name': name, 'sci': b['sci'], 'key': b['key'], 'cc': cc, 'pageSci': page_sci, 'counts': counts, 'records': recs}, open(f, 'w'))
    if asked % 20 < len(asks): print(asked, 'requests', time.strftime('%H:%M:%S'), flush=True)
print('done', asked, 'requests', flush=True)
