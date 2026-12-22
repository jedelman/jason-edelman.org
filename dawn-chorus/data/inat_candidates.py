# Candidate recordings for every bird that is not one of the 30 painted ones: research-grade iNaturalist observations with a
# sound file licensed CC0, CC BY, CC BY-SA, CC BY-NC or CC BY-NC-SA, inside the game's map, breeding months (April to July)
# first, most-faved first. Only the API is asked here (one or two requests a bird, a second or more apart); song_more.py
# downloads and cuts. No place text is kept: an iNaturalist place name can hold a street address.
#   python3 -I inat_candidates.py <birds.json: [{sci, name, id, ...}]> <raw dir> [N per bird] [seconds between request starts]
# Writes <raw>/cand/<id>.json: {sci, name, candidates: [{sound, url, licence, credit, observation, observed, faves, breeding}]}.
import sys, os, json, time, urllib.request, urllib.parse, urllib.error
src, raw = sys.argv[1], sys.argv[2]
N = int(sys.argv[3]) if len(sys.argv) > 3 else 6
pace = float(sys.argv[4]) if len(sys.argv) > 4 else 1.1
UA = {'User-Agent': 'dawn-chorus-data-build/1.0 (bird game; one request per species)'}
# Jason, 2026-12-20: "Non-commercial is fine for songs too, let them in." No-derivatives licences stay out: every clip is cut.
OPEN = {'cc0': 'CC0 1.0', 'cc-by': 'CC BY 4.0', 'cc-by-sa': 'CC BY-SA 4.0', 'cc-by-nc': 'CC BY-NC 4.0', 'cc-by-nc-sa': 'CC BY-NC-SA 4.0'}
BOX = dict(swlat=5, swlng=-180, nelat=84, nelng=-10)          # the game's map, roughly: Panama to Greenland, Hawaii included
last = [0.0]
def get(url):
    for attempt in range(6):
        time.sleep(max(0, pace - (time.time() - last[0]))); last[0] = time.time()   # at most one request started every `pace` seconds
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=90) as r: return json.load(r)
        except urllib.error.HTTPError as e:
            if e.code in (404, 403, 422): return None
            time.sleep(60 if e.code == 429 else 5)
        except Exception: time.sleep(5)
    return None
os.makedirs(f'{raw}/cand', exist_ok=True)
for b in json.load(open(src)):
    f = f"{raw}/cand/{b['id']}.json"
    if os.path.exists(f): continue
    sci, cands = b['sci'], []
    for months in ('4,5,6,7', None):
        if len(cands) >= N: break
        q = dict(taxon_name=sci, sounds='true', sound_license=','.join(OPEN), quality_grade='research', per_page=30, order_by='votes', **BOX)
        if months: q['month'] = months
        d = get('https://api.inaturalist.org/v1/observations?' + urllib.parse.urlencode(q))
        if d is None: break
        for o in d.get('results', []):
            tn = ((o.get('taxon') or {}).get('name') or '')
            if tn != sci and not tn.startswith(sci + ' '): continue       # the species itself or one of its subspecies
            for s in o.get('sounds') or []:
                if s.get('license_code') not in OPEN or not s.get('file_url') or any(c['sound'] == s['id'] for c in cands): continue
                cands.append({'sound': s['id'], 'url': s['file_url'], 'licence': OPEN[s['license_code']], 'credit': s.get('attribution'),
                              'observation': f"https://www.inaturalist.org/observations/{o['id']}", 'observed': o.get('observed_on'),
                              'faves': o.get('faves_count', 0), 'breeding': bool(months)})
    json.dump({'sci': sci, 'name': b['name'], 'candidates': cands[:N]}, open(f, 'w'))
    print(b['name'], len(cands[:N]), flush=True)
