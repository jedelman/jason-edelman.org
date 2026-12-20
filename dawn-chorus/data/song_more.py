# Songs for every bird that is not one of the 30 painted ones: for each bird, download its candidates (inat_candidates.py),
# score them as song_pool.py does, cut the best few seconds of the top K recordings, clean and trace them, and write one
# small file per bird, songs/b/<id>.bin, that the game fetches the first time that bird sings. The downloads are deleted
# as soon as the bird is done. No bird's clip is dropped for sounding odd (Jason, 12-20: "That flat hum is actually
# resonance at distance - the rest of the song is in there"); a person strikes what is wrong.
#   python3 -I song_more.py <birds.json> <raw dir> <songs/b dir> <meta dir> [K] [kbps] [worker] [workers]
# kbps is for birds whose band tops out below 7 kHz; higher singers get 8 more, so the encoder keeps their top notes.
# A bird's pitch band comes from its generated voice; where that pitch was not measured (most birds) the band is widened,
# since it is only an estimate from body mass.
# File format: 4 bytes little-endian header length, a UTF-8 JSON header {"t": [{o, n, v, lead, by, lic, obs, yr}]}, then
# the MP3s one after another; o and n are each MP3's offset and length after the header.
import sys, os, json, time, shutil, struct, subprocess, urllib.request, urllib.error
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import song_pool as P
src, raw, songs, meta = sys.argv[1:5]
K = int(sys.argv[5]) if len(sys.argv) > 5 else 3
KBPS = int(sys.argv[6]) if len(sys.argv) > 6 else 32
ME, OF = (int(sys.argv[7]), int(sys.argv[8])) if len(sys.argv) > 8 else (0, 1)
CAP = 3_000_000                                             # bytes read of each recording: enough for a minute of most files
UA = {'User-Agent': 'dawn-chorus-data-build/1.0 (bird game; one request per species)'}
os.makedirs(songs, exist_ok=True); os.makedirs(meta, exist_ok=True)

def fetch(url, path):
    for attempt in range(4):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60) as r, open(path, 'wb') as f:
                f.write(r.read(CAP))
            return True
        except urllib.error.HTTPError as e:
            if e.code in (403, 404, 410): return False
            time.sleep(30 if e.code == 429 else 5)
        except Exception: time.sleep(5)
    return False

def decode(path):
    r = subprocess.run(['ffmpeg', '-nostdin', '-loglevel', 'error', '-t', '60', '-i', path, '-ac', '1', '-ar', str(P.SR), '-f', 's16le', '-'],
                       capture_output=True, timeout=120)
    if not r.stdout: return None
    return np.frombuffer(r.stdout[: len(r.stdout) // 2 * 2], dtype=np.int16).astype(np.float32) / 32768

def mp3(y, kbps):
    r = subprocess.run(['ffmpeg', '-nostdin', '-loglevel', 'error', '-f', 's16le', '-ar', str(P.SR), '-ac', '1', '-i', '-', '-map_metadata', '-1',
                        '-write_xing', '0', '-id3v2_version', '0', '-c:a', 'libmp3lame', '-b:a', f'{kbps}k', '-f', 'mp3', '-'],
                       input=(y * 32767).astype(np.int16).tobytes(), capture_output=True, timeout=60, check=True)
    return r.stdout

def who(credit):
    credit = credit or ''
    if credit.strip() == 'no rights reserved': return None
    import re
    m = re.match(r'\(c\)\s*(.+?),\s*(some|no) rights reserved', credit)
    return m.group(1) if m else (credit or None)

birds = json.load(open(src))
for k, b in enumerate(birds):
    if k % OF != ME: continue
    done = f"{meta}/{b['id']}.json"
    cf = f"{raw}/cand/{b['id']}.json"
    if os.path.exists(done): continue
    while not os.path.exists(cf): time.sleep(20)              # the candidate fetch runs ahead of this
    cands = json.load(open(cf))['candidates']
    lo, hi = b['lo'], b['hi']
    if not b.get('measured'): lo, hi = max(250, lo / 1.6), min(10000, hi * 1.6)
    L = min(3.5, max(2.5, b.get('len', 1.5) * 2.2))
    d = f"{raw}/audio/{b['id']}"; os.makedirs(d, exist_ok=True)
    scored = []
    for c in cands:
        ext = c['url'].split('?')[0].rsplit('.', 1)[-1].lower()[:4]
        p = f"{d}/{c['sound']}.{ext}"
        time.sleep(0.5)
        if not fetch(c['url'], p): continue
        try: x = decode(p)
        except Exception: x = None
        if x is None or len(x) < P.SR: continue
        a = P.analyse(x, lo, hi, L)
        if a: scored.append((a['score'], c, a, x))
    scored.sort(key=lambda s: -s[0])
    takes, blobs = [], []
    for sc, c, a, x in scored:
        if len(takes) >= K: break
        seg = x[int(a['start'] * P.SR): int((a['start'] + a['len']) * P.SR)]
        y = P.clean(seg, lo, hi)
        if P.comes_and_goes(y) < P.FLOOR: continue           # steady noise, not a bird: the next recording instead
        v, lead = P.contour(y, lo, hi)
        if not v: continue
        blob = mp3(y, KBPS + 8 if hi > 7000 else KBPS)     # LAME cuts above about 8.3 kHz at 32k and 10 kHz at 40k
        takes.append({'o': sum(len(z) for z in blobs), 'n': len(blob), 'v': v, 'lead': lead, 'by': who(c['credit']), 'lic': c['licence'],
                      'obs': c['observation'], 'yr': (c.get('observed') or '')[:4]})
        blobs.append(blob)
    if takes:
        head = json.dumps({'t': takes}, ensure_ascii=False, separators=(',', ':')).encode()
        with open(f"{songs}/{b['id']}.bin", 'wb') as f: f.write(struct.pack('<I', len(head)) + head + b''.join(blobs))
    json.dump({'sci': b['sci'], 'name': b['name'], 'id': b['id'], 'candidates': len(cands), 'scored': len(scored),
               'takes': [{k2: t[k2] for k2 in ('by', 'lic', 'obs', 'yr')} for t in takes]}, open(done, 'w'), ensure_ascii=False)
    shutil.rmtree(d, ignore_errors=True)
    print(f"{b['name']:30s} {len(takes)} of {len(scored)}/{len(cands)}", flush=True)
