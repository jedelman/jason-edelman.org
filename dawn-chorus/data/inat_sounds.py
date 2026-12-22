# Candidate recordings for each bird from iNaturalist: research-grade observations with a sound file licensed CC0, CC BY,
# CC BY-SA, CC BY-NC or CC BY-NC-SA (the licence of the sound file itself, not of the observation), recorded inside the
# game's map, in the breeding months (April to July) first, most-faved first. The first round (the 2,195 birds' coverage
# and the first listening page) took CC0 and CC BY alone; the classic thirty were fetched again with the rest let in. Downloads up to N sound files per bird.
#   python3 -I inat_sounds.py <birds.json: [{sci, name}, ...]> <raw dir> [N per bird] [seconds between API requests]
# Writes <raw>/inat/<Sci_name>.json (the candidates and their credits) and <raw>/audio/<Sci_name>/<sound id>.<ext>.
import sys, os, json, time, urllib.request, urllib.parse, urllib.error
src, raw = sys.argv[1], sys.argv[2]
N = int(sys.argv[3]) if len(sys.argv) > 3 else 8
pace = float(sys.argv[4]) if len(sys.argv) > 4 else 1.2
UA = {'User-Agent': 'dawn-chorus-data-build/1.0 (bird game; one request per species)'}
# Jason, 2026-12-20: "Non-commercial is fine for songs too, let them in." No-derivatives licences stay out: the game plays a cut,
# cleaned clip, which is a derivative.
OPEN = {'cc0': 'CC0 1.0', 'cc-by': 'CC BY 4.0', 'cc-by-sa': 'CC BY-SA 4.0', 'cc-by-nc': 'CC BY-NC 4.0', 'cc-by-nc-sa': 'CC BY-NC-SA 4.0'}
BOX = dict(swlat=5, swlng=-180, nelat=84, nelng=-10)          # the game's map, roughly: Panama to Greenland, Hawaii included
def get(url, binary=False):
    for attempt in range(6):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=90) as r:
                return r.read() if binary else json.load(r)
        except urllib.error.HTTPError as e:
            if e.code in (404, 403): return None
            time.sleep(30 if e.code == 429 else 5)
        except Exception: time.sleep(5)
    return None
os.makedirs(f'{raw}/inat', exist_ok=True)
for b in json.load(open(src)):
    sci = b['sci']; tag = sci.replace(' ', '_'); f = f'{raw}/inat/{tag}.json'
    if os.path.exists(f): continue
    time.sleep(pace)
    t = get('https://api.inaturalist.org/v1/taxa?' + urllib.parse.urlencode({'q': sci, 'rank': 'species', 'per_page': 5}))
    tx = next((x for x in (t or {}).get('results', []) if x['name'].lower() == sci.lower()), None)
    if not tx: json.dump({'sci': sci, 'name': b.get('name'), 'taxon': None, 'candidates': []}, open(f, 'w')); print('no taxon', sci, flush=True); continue
    cands = []
    for months in ('4,5,6,7', None):          # breeding months first; any month if those give too few
        if len(cands) >= N: break
        q = dict(taxon_id=tx['id'], sounds='true', sound_license=','.join(OPEN), quality_grade='research', per_page=40, order_by='votes', **BOX)
        if months: q['month'] = months
        time.sleep(pace)
        d = get('https://api.inaturalist.org/v1/observations?' + urllib.parse.urlencode(q)) or {'results': []}
        for o in d['results']:
            for s in o.get('sounds') or []:
                if s.get('license_code') not in OPEN or not s.get('file_url') or any(c['sound'] == s['id'] for c in cands): continue
                cands.append({'sound': s['id'], 'url': s['file_url'], 'licence': OPEN[s['license_code']], 'credit': s.get('attribution'),
                              'observation': f"https://www.inaturalist.org/observations/{o['id']}", 'observed': o.get('observed_on'),
                              'place': o.get('place_guess'), 'lat': (o.get('geojson') or {}).get('coordinates', [None, None])[1],
                              'faves': o.get('faves_count', 0), 'breeding': bool(months)})
    json.dump({'sci': sci, 'name': b.get('name'), 'taxon': tx['id'], 'candidates': cands}, open(f, 'w'), indent=0)
    d = f'{raw}/audio/{tag}'; os.makedirs(d, exist_ok=True); got = 0
    for c in cands[:N]:
        ext = c['url'].split('?')[0].rsplit('.', 1)[-1].lower()[:4]
        p = f"{d}/{c['sound']}.{ext}"
        if os.path.exists(p): got += 1; continue
        time.sleep(0.4)
        data = get(c['url'], binary=True)
        if data and len(data) < 40_000_000: open(p, 'wb').write(data); got += 1
    print(sci, len(cands), 'candidates,', got, 'downloaded', flush=True)
