#!/usr/bin/env python3
"""The drummer: plays the drum events on a real kit, and hands the desk four stereo tracks: feet, snare, toms, metal. python3 drums.py EVENTS KIT_FOLDER OUT.f32 SECONDS
KIT_FOLDER is the CrocellKit, the kit of the Danish death metal band Crocell, recorded by DrumGizmo.org (CC BY 4.0), in Henry Järvinen's stereo mix. README.md says where to get it.
No two hits in a row use the same recording. Feet are steadier than hands. Needs numpy and scipy."""
import sys, os, glob, math, pickle, wave, numpy as np
from scipy.signal import resample_poly
events, kit, out, sec = sys.argv[1], sys.argv[2], sys.argv[3], float(sys.argv[4]); SR = 44100; N = int(sec * SR); rng = np.random.default_rng(666)

def read(p):
    w = wave.open(p); b = np.frombuffer(w.readframes(w.getnframes()), np.uint8).reshape(-1, 3).astype(np.int32) @ np.array([1, 256, 65536]); assert w.getframerate() == 48000
    return resample_poly((np.where(b >= 1 << 23, b - (1 << 24), b) / (1 << 23)).reshape(-1, 2)[:48000 * 5], 147, 160, axis=0)
class Drum:                                                                                  # every recording of one drum, quietest first, cut so the stick lands at nought
    def __init__(s, name, keep=.5, most=14, long=4.):
        a = []
        for p in glob.glob(f'{kit}/{name}/samples/*.wav'):
            x = read(p); m = np.abs(x).max(1); pk = m.max()
            if pk < 1e-3: continue
            i = max(0, int(np.argmax(m > pk * .25)) - 30); x = x[i:i + int(long * SR)].copy(); x[:12] *= np.linspace(0, 1, 12)[:, None]; k = min(len(x), 4000); x[-k:] *= np.linspace(1, 0, k)[:, None]; a.append((np.sqrt((x[:3000] ** 2).mean()), x))
        a.sort(key=lambda t: t[0]); a = a[int(len(a) * keep):][-most:]; s.x = [x / r for r, x in a]; s.last = -1; s.long = long   # level is set by the player, colour by how hard it was hit
    def hit(s, vel):
        n = len(s.x); lo = 0 if vel < .7 else n // 2; hi = max(lo + 2, n // 2 if vel < .7 else n); k = int(rng.integers(lo, min(hi, n)))
        if k == s.last: k = lo + (k - lo + 1) % (min(hi, n) - lo)
        s.last = k; return s.x[k]
KEEP = os.environ.get('KEEP')                                                                # a file to remember the kit in, so a second try is quick
if KEEP and os.path.exists(KEEP): D = pickle.load(open(KEEP, 'rb'))
else: D = dict(kl=Drum('KDrumL', .5, 12, .6), kr=Drum('KDrumR', .5, 12, .6), sn=Drum('Snare', .55, 24, .9), rim=Drum('SnareRimShot', .4, 8, .9), t1=Drum('Tom1', .5, 10, 1.6), t2=Drum('Tom2', .5, 10, 1.6), f1=Drum('FTom1', .5, 10, 1.8), f2=Drum('FTom2', .5, 10, 1.8),
         hc=Drum('HihatClosed', .5, 14, .5), hs=Drum('HihatSemiOpen', .5, 12, 1.2), cl=Drum('CrashL', .5, 9, 4.), cr=Drum('CrashR', .5, 9, 4.), nl=Drum('ChinaL', .5, 8, 2.6), nr=Drum('ChinaR', .5, 8, 2.6), rd=Drum('RideR', .5, 14, 2.2), rb=Drum('RideRBell', .4, 8, 2.2))
if KEEP and not os.path.exists(KEEP): pickle.dump(D, open(KEEP, 'wb'))
B = {k: np.zeros((N, 2)) for k in ('kick', 'snare', 'toms', 'metal')}; foot = side = 0; stop = {}
def put(bus, x, t, g, choke=None):
    i = max(0, int(t * SR)); x = x[:N - i] * g
    if choke and choke in stop and stop[choke][0] > i: j, tail = stop[choke]; k = min(500, j - i); B[bus][i:i + k] -= tail[-(j - i):][:k] * np.linspace(0, 1, k)[:, None]; B[bus][i + k:j] -= tail[-(j - i):][k:]
    B[bus][i:i + len(x)] += x; choke and stop.__setitem__(choke, (i + len(x), x))
ev = sorted((float(l.split()[1]), l.split()) for l in open(events) if l[0] in 'kshxnrt' and l[1] == ' ')
for t, l in ev:
    k, v, p = l[0], float(l[2]), float(l[3]) if len(l) > 3 else 0.; lean = .5 * math.sin(t * 2.1) + .5 * math.sin(t * .83 + 1); hand = t + rng.normal() * .0034 + .002 * lean; w = v * (1 + .09 * rng.normal())
    if k == 'k':                                                                              # left, right, left, right; the faster, the drier
        foot ^= 1; x = D['kr' if foot else 'kl'].hit(v); n = int(SR * (.34 - .24 * min(1, p))); x = x[:n].copy(); m = len(x) // 2; x[-m:] *= np.linspace(1, 0, m)[:, None] ** 1.5; put('kick', x, t + rng.normal() * .0019 + .0012 * foot, .30 * v * (1 - .12 * p) * (.93 if foot else 1.) * (1 + .07 * rng.normal()), 'foot')
    elif k == 's': put('snare', D['rim' if v > .9 and p < .3 else 'sn'].hit(v), hand, .235 * w * (1 - .22 * p) * (1 if v > .9 else .62), 'snare')
    elif k == 't': f = p; n = 't1' if f > 150 else 't2' if f > 110 else 'f1' if f > 80 else 'f2'; put('toms', D[n].hit(v), hand, .27 * w, n)
    elif k == 'h': put('metal', D['hs' if v > .9 else 'hc'].hit(v), hand, .055 * w, 'hat')
    elif k == 'r': put('metal', D['rb' if v > .9 else 'rd'].hit(v), hand, (.05 if v > .9 else .052) * w)
    elif k == 'x': side ^= 1; put('metal', D['cl' if side else 'cr'].hit(v), hand, .105 * w)
    elif k == 'n': put('metal', D['nl' if side else 'nr'].hit(v), hand, .085 * w, 'china')
np.concatenate([B[k] for k in ('kick', 'snare', 'toms', 'metal')], 1).astype('<f4').tofile(out)
