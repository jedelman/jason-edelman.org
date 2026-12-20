# Ships the songs: each clip in song_pool.py's pool.json as a small MP3 in ../songs/, and js/songdata.js with what the game
# needs to play, draw and credit each one. Clips struck on the listening page (songs-struck.json) are left out.
#   python3 -I song_pack.py <pool dir: pool.json and clips/> <songs dir> <js/songdata.js> <songs-struck.json> [<more meta dir> <more bin dir> <song-buckets.json>]
# With the last three (song_more.py's output and song_buckets.py's groups), every other bird's takes go into the shared files
# <songs dir>/b/NNN.mp3, a few birds to a file, named in MORE, and credited.
# No place text is written: an iNaturalist place name can hold a street address.
import sys, os, json, re, subprocess, shutil, glob, struct
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import song_pool as P
def unmp3(z):
    r = subprocess.run(['ffmpeg', '-v', 'error', '-f', 'mp3', '-i', '-', '-f', 's16le', '-ac', '1', '-ar', str(P.SR), '-'], input=z, capture_output=True)
    return np.frombuffer(r.stdout[: len(r.stdout) // 2 * 2], dtype=np.int16).astype(np.float32) / 32768
pool_dir, songs_dir, js = sys.argv[1:4]
struck = json.load(open(sys.argv[4])) if len(sys.argv) > 4 and os.path.exists(sys.argv[4]) else {}
pool = json.load(open(f'{pool_dir}/pool.json'))
os.makedirs(songs_dir, exist_ok=True)
def who(credit):
    if credit.strip() == 'no rights reserved': return None                 # CC0: the recordist is named on the observation
    m = re.match(r'\(c\)\s*(.+?),\s*(some|no) rights reserved', credit)
    return m.group(1) if m else credit
out, credits, kept = {}, [], set()
for sci, b in sorted(pool.items(), key=lambda kv: kv[1]['name']):
    takes = []
    for c in b['clips']:
        if str(c['n']) in [str(x) for x in struck.get(b['id'], [])]: continue
        assert 'ND' not in c['licence'], c                                   # every clip is cut: no-derivatives licences stay out
        f = f"{b['id']}-{c['n']}"; kept.add(f + '.mp3')
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', f"{pool_dir}/clips/{f}.wav", '-ac', '1', '-ar', '22050', '-c:a', 'libmp3lame', '-b:a', '48k',
                        f'{songs_dir}/{f}.mp3'], check=True)
        takes.append({'f': f, 'v': c['voice'], 'lead': c['lead'], 'by': who(c['credit']), 'lic': c['licence'], 'obs': c['observation'], 'yr': c['year']})
        credits.append(f"| {b['name']} | {f}.mp3 | {who(c['credit']) or 'Public domain (CC0); recordist named on the observation'} | {c['licence']} | {c['year']} | [observation]({c['observation']}) |")
    if takes: out[sci] = takes
for f in os.listdir(songs_dir):
    if f.endswith('.mp3') and f not in kept: os.remove(f'{songs_dir}/{f}')
def id3(data):
    # an ID3v2.3 tag holding one PRIV frame ("dawn-chorus", then the JSON header), so the pack is itself a valid MP3 file. UTF-8
    # never holds the byte 0xFF, so the tag needs no unsynchronisation.
    frame = b'dawn-chorus\0' + data
    body = b'PRIV' + struct.pack('>I', len(frame)) + b'\0\0' + frame
    n = len(body); size = bytes([(n >> 21) & 127, (n >> 14) & 127, (n >> 7) & 127, n & 127])
    return b'ID3\3\0\0' + size + body
more, floored = [], 0
if len(sys.argv) > 7:
    mdir, bdir = sys.argv[5], sys.argv[6]; groups = json.load(open(sys.argv[7])); os.makedirs(f'{songs_dir}/b', exist_ok=True)
    metas = {m['sci']: m for m in (json.load(open(f)) for f in glob.glob(f'{mdir}/*.json'))}
    have = {sci for sci, m in metas.items() if m['takes'] and os.path.exists(f"{bdir}/{m['id']}.bin")}
    grouped = {sci for g in groups for sci in g}
    assert have <= grouped, sorted(have - grouped)[:5]                    # song_buckets.py was run on these same packs
    keep = set()
    for g in groups:
        heads, blobs_all = {}, []
        for sci in g:
            if sci not in have: continue
            m = metas[sci]
            assert all('ND' not in t['lic'] for t in m['takes']), m['id']
            raw_ = open(f"{bdir}/{m['id']}.bin", 'rb').read(); n = struct.unpack('<I', raw_[:4])[0]; head = json.loads(raw_[4:4 + n])
            blobs = [raw_[4 + n + t['o']: 4 + n + t['o'] + t['n']] for t in head['t']]
            # the floor, for files cut before song_more.py checked it: a take where nothing comes and goes is dropped
            ok_ = [k for k, z in enumerate(blobs) if P.comes_and_goes(unmp3(z)) >= P.FLOOR]; floored += len(blobs) - len(ok_)
            if not ok_: continue
            takes = []
            for k in ok_:
                t = dict(head['t'][k]); t['o'] = sum(len(z) for z in blobs_all); takes.append(t); blobs_all.append(blobs[k])
            heads[sci] = takes
        if not heads: continue
        f = f'{len(more):03d}.mp3'
        h2 = json.dumps({'b': heads}, ensure_ascii=False, separators=(',', ':')).encode()
        open(f'{songs_dir}/b/{f}', 'wb').write(id3(h2) + b''.join(blobs_all))
        keep.add(f); more.append('|'.join(sorted(heads)))
        for sci in sorted(heads, key=lambda x: metas[x]['name']):
            for k, t in enumerate(heads[sci], 1):
                credits.append(f"| {metas[sci]['name']} | b/{f}, take {k} | {t['by'] or 'Public domain (CC0); recordist named on the observation'} | {t['lic']} | {t['yr']} | [observation]({t['obs']}) |")
    for f in os.listdir(f'{songs_dir}/b'):
        if f not in keep: os.remove(f'{songs_dir}/b/{f}')
open(js, 'w').write('// Generated by data/song_pack.py. Do not edit by hand.\n// The songs heard: real recordings from iNaturalist, a few seconds each, cut and lightly cleaned. Each bird has several and\n'
                    '// sings them in turn. f: the file in songs/; v: its notes as traced, for the sonogram; by, lic, obs, yr: the credit.\n'
                    f'export const SONGS = {json.dumps(out, ensure_ascii=False, separators=(",", ":"))};\n'
                    '// Every other bird with recordings, a few to a file: the birds of songs/b/NNN.mp3 are the NNNth group, "|" between birds and\n'
                    '// ";" between files. Their takes and credits are in the file\'s ID3 tag; a file is fetched when one of its birds first sings.\n'
                    f'export const MORE = {json.dumps(";".join(more), ensure_ascii=False)};\n')
open(f'{songs_dir}/CREDITS.md', 'w').write('# The songs heard in Dawn Chorus\n\nEach clip is a few seconds cut from a recording on iNaturalist, band-limited, lightly '
    'noise-gated, faded and normalised. The recordists keep their copyright; each clip carries the recording\'s own licence. '
    'Written by `data/song_pack.py`.\n\n| Bird | Clip | Recordist | Licence | Year | Recording |\n|---|---|---|---|---|---|\n' + '\n'.join(credits) + '\n')
print(len(out), 'painted birds,', sum(len(v) for v in out.values()), 'clips;', sum(len(g.split('|')) for g in more), 'other birds in', len(more), 'files;', floored, 'takes under the floor')
