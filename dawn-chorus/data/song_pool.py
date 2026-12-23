# A rotation of songs per bird, not one best: Jason, 2026-12-20, "can we just rotate between them? There's no best - birds
# change their songs constantly". Scores every downloaded candidate as pick.py does, keeps the best window of each recording
# (up to K recordings, best first), and cuts and traces each. Nothing is dropped for sounding odd: a distant bird is still the
# bird. A person strikes what is wrong on the listening page.
#   python3 -I song_pool.py <birds.json: [{sci, name, id, lo, hi, len, voice}]> <raw dir> <out dir> [K]
# For each candidate: decode to 22,050 Hz mono, take a spectrogram, estimate the noise floor in each frequency band (the 20th
# percentile over time), and measure how far the bird's own band (lo/1.4 to hi*1.4, from the species' note list) stands above
# its floor, frame by frame. A window of the clip's length scores by its band excess, less what stands out of the band louder
# than in it (another bird, a car), less clipping. The best window of the best candidate is cut, band-limited, lightly gated
# against the floor, faded and normalised, and its contour taken for the sonogram ribbon.
import sys, os, json, glob, subprocess, wave
import numpy as np
SR, NFFT, HOP = 22050, 512, 128
out = None                                                   # set below when run as a script; song_more.py imports the functions
def decode(p):
    w = f"{out}/dec/{os.path.basename(os.path.dirname(p))}_{os.path.basename(p)}.wav"
    if not os.path.exists(w):
        r = subprocess.run(['ffmpeg', '-nostdin', '-loglevel', 'error', '-y', '-t', '120', '-i', p, '-ac', '1', '-ar', str(SR), '-f', 'wav', w], capture_output=True, timeout=120)
        if r.returncode: return None
    with wave.open(w) as f: x = np.frombuffer(f.readframes(f.getnframes()), dtype=np.int16).astype(np.float32) / 32768
    return x
def stft(x):
    n = 1 + (len(x) - NFFT) // HOP
    if n < 8: return None
    idx = np.arange(NFFT)[None, :] + HOP * np.arange(n)[:, None]
    return np.fft.rfft(x[idx] * np.hanning(NFFT), axis=1)
freqs = np.fft.rfftfreq(NFFT, 1 / SR)
def analyse(x, lo, hi, L):
    X = stft(x)
    if X is None: return None
    P = np.abs(X) ** 2 + 1e-12
    floor = np.percentile(P, 20, axis=0)
    band = (freqs >= lo / 1.4) & (freqs <= min(hi * 1.4, 10500))
    outb = (freqs >= 300) & ~band
    ex_in = 10 * np.log10(P[:, band].sum(1) / floor[band].sum())
    ex_out = 10 * np.log10(P[:, outb].sum(1) / floor[outb].sum())
    fr = np.maximum(0, ex_in - 3) - 0.8 * np.maximum(0, ex_out - ex_in - 2)
    # where the loudest bin of each frame falls: inside the species' measured range (lo/1.25 to hi*1.25), or not
    tight = (freqs >= lo / 1.25) & (freqs <= hi * 1.25)
    pk = np.argmax(P[:, (freqs >= 300) & (freqs <= 10500)], axis=1) + int(np.argmax(freqs >= 300))
    inr = tight[pk].astype(float)
    on = (ex_in > 8).astype(float)
    # how noise-like each frame is inside the band (spectral flatness: 1 for white noise, near 0 for a whistle)
    Pb = P[:, band]; flat = np.exp(np.log(Pb).mean(1)) / Pb.mean(1)
    # how much the band's spectrum changes from frame to frame: a held tone or a hum barely changes
    Lb = np.log(Pb); flux = np.r_[0, np.sqrt(((Lb[1:] - Lb[:-1]) ** 2).mean(1))]
    W = max(8, int(L * SR / HOP))
    if len(fr) <= W: W = len(fr) - 1
    win = lambda v: (np.concatenate([[0], np.cumsum(v)])[W:] - np.concatenate([[0], np.cumsum(v)])[:-W]) / W
    s, duty, hit = win(fr), win(on), win(inr * on) / np.maximum(win(on), 1e-6)
    # song comes and goes: a window that is sounding nearly all the time, or hardly at all, is more likely noise or a single call
    shape = np.clip(1 - np.abs(duty - 0.5) / 0.5, 0, 1) ** 0.5
    fl = win(flat * on) / np.maximum(win(on), 1e-6)
    fx = win(np.minimum(flux, 3) * on) / np.maximum(win(on), 1e-6)
    s = s * (0.25 + 0.75 * shape) * (0.2 + 0.8 * hit) * np.clip(1.3 - 2.2 * fl, 0.1, 1) * np.clip(fx / 1.2, 0.25, 1)
    i = int(np.argmax(s))
    seg = x[i * HOP: i * HOP + W * HOP + NFFT]
    clip = float((np.abs(seg) > 0.98).mean())
    events = int(np.sum(np.diff((ex_in[i:i + W] > 8).astype(int)) == 1))
    return {'score': float(s[i]) - 400 * clip, 'start': i * HOP / SR, 'len': W * HOP / SR, 'events': events, 'duty': round(float(duty[i]), 2), 'hit': round(float(hit[i]), 2), 'flat': round(float(fl[i]), 2), 'flux': round(float(fx[i]), 2),
            'floor_db': float(10 * np.log10(floor[band].mean())), 'clip': clip}
def clean(seg, lo, hi):
    X = stft(np.concatenate([np.zeros(NFFT), seg, np.zeros(NFFT)]))
    P = np.abs(X) ** 2
    floor = np.percentile(P, 30, axis=0)
    g = np.clip(1 - 1.6 * floor / (P + 1e-12), 0.12, 1)                     # light spectral gate
    k = np.ones(5) / 5; g = np.apply_along_axis(lambda v: np.convolve(v, k, 'same'), 0, g)
    edge = np.clip((freqs - lo / 1.8) / (lo / 1.8 * 0.5), 0, 1) * np.clip((min(hi * 2.2, 10800) - freqs) / 600, 0, 1)
    Y = X * g * edge[None, :]
    y = np.zeros(HOP * (len(Y) - 1) + NFFT); wsum = np.zeros_like(y); win = np.hanning(NFFT)
    for j, fr in enumerate(np.fft.irfft(Y, n=NFFT, axis=1)): y[j * HOP: j * HOP + NFFT] += fr * win; wsum[j * HOP: j * HOP + NFFT] += win ** 2
    y = (y / np.maximum(wsum, 1e-6))[NFFT: NFFT + len(seg)]
    f = int(0.04 * SR); ramp = np.linspace(0, 1, f); y[:f] *= ramp; y[-f:] *= ramp[::-1]
    return y / (np.abs(y).max() + 1e-9) * 0.89
def contour(y, lo, hi):
    X = stft(y); P = np.abs(X) ** 2
    band = (freqs >= lo / 1.4) & (freqs <= min(hi * 1.4, 10500)); fb = freqs[band]; Pb = P[:, band]
    # trace what changes, not what is loudest: each frequency against its own median over the clip, so a tone that holds
    # from end to end (a distant song's resonance, a hum) cancels itself and the phrases stand out (Jason, 12-20: "That flat
    # hum is actually resonance at distance - the rest of the song is in there")
    Pb = Pb / (np.median(Pb, axis=0, keepdims=True) + 1e-12)
    e = 10 * np.log10(Pb.sum(1) + 1e-12); on = e > e.max() - 18
    pk = fb[np.argmax(Pb, axis=1)]
    notes, t, dt = [], 0, HOP / SR
    j = 0
    while j < len(on):
        if not on[j]: j += 1; continue
        k = j
        while k + 1 < len(on) and on[k + 1] and abs(np.log2(pk[k + 1] / pk[k])) < 0.35: k += 1
        if k - j >= 2: notes.append([round((j * dt), 3), round(((k - j + 1) * dt), 3), int(np.median(pk[j:j + 3])), int(np.median(pk[max(j, k - 2):k + 1]))])
        j = k + 1
    v, last = [], 0                                         # as the game's note lists: [kind, startHz, endHz, seconds, gapAfter]
    for i, (st, du, f0, f1) in enumerate(notes):
        gap = (notes[i + 1][0] - st - du) if i + 1 < len(notes) else 0
        v.append(['w', f0, f1, round(du, 3), round(max(0, gap), 3)])
    lead = notes[0][0] if notes else 0
    return v, round(lead, 3)
def comes_and_goes(y):
    """How much a clip stands out from itself, in dB: each frequency against its own median over the clip (as the contour
    does), then the frame energy's 95th percentile less its median. Steady noise (wind, a road) scores near 0; a song, even a
    distant one over a resonance, comes and goes (the classic Carolina wren clips score 10 to 17)."""
    X = stft(y)
    if X is None: return 0.0
    band = (freqs > 300) & (freqs < 10500); P = np.abs(X[:, band]) ** 2
    P = P / (np.median(P, axis=0, keepdims=True) + 1e-12); e = 10 * np.log10(P.mean(1) + 1e-12)
    return float(np.percentile(e, 95) - np.median(e))
FLOOR = 3.0                                                  # below this nothing in the clip comes and goes: no bird to hear
if __name__ == '__main__':
    src, raw, out = sys.argv[1], sys.argv[2], sys.argv[3]
    os.makedirs(f'{out}/clips', exist_ok=True); os.makedirs(f'{out}/dec', exist_ok=True)
    K = int(sys.argv[4]) if len(sys.argv) > 4 else 5
    def spread(v):
        fs = [f for n in v for f in (n[1], n[2]) if f > 0]
        return max(fs) / min(fs) if fs else 1
    res = {}
    for b in json.load(open(src)):
        tag = b['sci'].replace(' ', '_'); meta = json.load(open(f'{raw}/inat/{tag}.json'))
        by = {str(c['sound']): c for c in meta['candidates']}
        L = min(6.0, max(2.5, b.get('len', 2) * 2.2))
        scored = []
        for p in sorted(glob.glob(f'{raw}/audio/{tag}/*')):
            x = decode(p)
            if x is None or len(x) < SR: continue
            a = analyse(x, b['lo'], b['hi'], L)
            if a: scored.append((a['score'], p, a, x))
        scored.sort(key=lambda s: -s[0])
        own = spread(b['voice']) if b.get('voice') else 2
        clips, dropped = [], []
        for sc, p, a, x in scored:
            if len(clips) >= K: break
            c = by[os.path.basename(p).split('.')[0]]
            seg = x[int(a['start'] * SR): int((a['start'] + a['len']) * SR)]; y = clean(seg, b['lo'], b['hi'])
            v, lead = contour(y, b['lo'], b['hi'])
            if not v: dropped.append([c['sound'], 'no notes']); continue
            n = len(clips) + 1
            with wave.open(f"{out}/clips/{b['id']}-{n}.wav", 'wb') as f: f.setnchannels(1); f.setsampwidth(2); f.setframerate(SR); f.writeframes((y * 32767).astype(np.int16).tobytes())
            clips.append({'n': n, 'sound': c['sound'], 'credit': c['credit'], 'licence': c['licence'], 'observation': c['observation'], 'year': (c.get('observed') or '')[:4],
                          'score': round(sc, 2), 'start': round(a['start'], 2), 'len': round(a['len'], 2), 'voice': v, 'lead': lead})
        res[b['sci']] = {'name': b['name'], 'id': b['id'], 'clips': clips, 'dropped': dropped, 'candidates': len(scored)}
        print(f"{b['name']:26s} {len(clips)} clips of {len(scored)} | scores {' '.join(str(c['score']) for c in clips)} | dropped {len(dropped)} {dropped[:1]}", flush=True)
    json.dump(res, open(f'{out}/pool.json', 'w'), indent=1, ensure_ascii=False)
