#!/usr/bin/env python3
"""The desk: mixes the band's tracks and the drummer's. python3 desk.py TRACKS.f32 DRUMS.f32 EVENTS OUT.wav     Needs numpy and scipy.
Hits come first. Compressors open slowly enough to let the stick and the pick through, and then get out of the way before the next one. Under the drums, and under the whole band, a crushed copy of the same thing fills the gaps.
Two kinds of line in EVENTS are for the desk, both in decibels:
   M guitars leads drums cleans hall bass voice      added to the levels below
   V t dB                                            the fader on the whole band: a straight line from each of these to the next, last thing of all"""
import sys, wave, numpy as np
from scipy.signal import sosfilt, oaconvolve, resample_poly
SR = 44100; H = 16; rng = np.random.default_rng(13)
def dB(v): return 10 ** (v / 20)

def bq(kind, f, g=0., q=.7):                                                                 # one filter: hp lp peak low (shelf) high (shelf)
    w = 2 * np.pi * f / SR; c, s = np.cos(w), np.sin(w); al = s / 2 / q; A = 10 ** (g / 40); r = 2 * np.sqrt(A) * al
    b, a = {'hp': ([(1 + c) / 2, -1 - c, (1 + c) / 2], [1 + al, -2 * c, 1 - al]), 'lp': ([(1 - c) / 2, 1 - c, (1 - c) / 2], [1 + al, -2 * c, 1 - al]), 'peak': ([1 + al * A, -2 * c, 1 - al * A], [1 + al / A, -2 * c, 1 - al / A]),
            'low': ([A * (A + 1 - (A - 1) * c + r), 2 * A * (A - 1 - (A + 1) * c), A * (A + 1 - (A - 1) * c - r)], [A + 1 + (A - 1) * c + r, -2 * (A - 1 + (A + 1) * c), A + 1 + (A - 1) * c - r]),
            'high': ([A * (A + 1 + (A - 1) * c + r), -2 * A * (A - 1 + (A + 1) * c), A * (A + 1 + (A - 1) * c - r)], [A + 1 - (A - 1) * c + r, 2 * (A - 1 - (A + 1) * c), A + 1 - (A - 1) * c - r])}[kind]
    return np.array(b + a) / a[0]
def eq(x, *f): return sosfilt(np.array([bq(*k) for k in f]), x, axis=0)

def squash(x, over, ratio, up, down, gain=0., key=None, most=60.):
    """A compressor. over dB, up and down in ms. `key` is another track to listen to instead: that's how the kick makes room for itself."""
    k = np.abs(x if key is None else key); k = k.max(1) if k.ndim > 1 else k; n = len(k) // H; k = 20 * np.log10(k[:n * H].reshape(n, H).max(1) + 1e-6); want = np.minimum(np.maximum(k - over, 0) * (1 - 1 / ratio), most).tolist()
    a, b = 1 - np.exp(-H / SR * 1000 / up), 1 - np.exp(-H / SR * 1000 / down); y = 0.; out = [0.] * n
    for i, v in enumerate(want): y += (v - y) * (a if v > y else b); out[i] = y
    g = dB(gain - np.interp(np.arange(len(x)), np.arange(n) * H + H / 2, out)); return x * (g[:, None] if x.ndim > 1 else g)
def clip(x, top):                                                                            # rounds off only what sticks out
    m = np.abs(x).max(1); near = np.convolve(m > .55 * top, np.ones(65), 'same') > 0; edge = np.flatnonzero(np.diff(np.concatenate([[0], near.astype(np.int8), [0]]))); x = x.copy()
    for a, b in zip(edge[::2], edge[1::2]):
        a0, b0 = max(0, a - 32), min(len(x), b + 32); y = resample_poly(x[a0:b0], 4, 1, axis=0) / top; y = np.where(np.abs(y) < .6, y, np.sign(y) * (.6 + .4 * np.tanh((np.abs(y) - .6) / .4))); x[a:b] = (resample_poly(y, 1, 4, axis=0)[:b0 - a0] * top)[a - a0:b - a0]
    return x
def room(x, long, bright=6000., wait=.0, early=True):                                          # a room made of noise that dies away, the top first. Left and right are different walls
    n = int(long * SR * 1.3); t = np.arange(n) / SR; r = np.zeros((n, 2))
    for lo, hi, k in ((120, 500, 1.1), (500, 2000, 1.), (2000, bright, .7), (bright, 15000, .4)): r += eq(rng.normal(size=(n, 2)), ('hp', lo), ('lp', hi)) * np.exp(-6.9 * t / (long * k))[:, None]
    r[:40] *= np.linspace(0, 1, 40)[:, None]; r /= np.sqrt((r ** 2).sum(0))
    if early: r[[int(SR * q) for q in (.0071, .0113, .0171, .0237)], [0, 1, 1, 0]] += .35
    y = oaconvolve(two(x), r, axes=0)[:len(x)]; w = int(wait * SR); return np.concatenate([np.zeros((w, 2)), y[:len(x) - w]]) if w else y
def echo(x, t, back, turns=4): y = np.zeros((len(x), 2)); [y.__setitem__((slice(int(t * SR * i), None), i % 2), y[int(t * SR * i):, i % 2] + x[:len(x) - int(t * SR * i)] * back ** i) for i in range(1, turns + 1)]; return y   # left, right, left
def two(x): return x if x.ndim > 1 else np.stack([x, x], 1)
def pan(x, p): return np.stack([x * np.cos((p + 1) * np.pi / 4), x * np.sin((p + 1) * np.pi / 4)], 1) * 1.414

def mix(T, D, M, beat=.4):
    gL, gR, l1, l2, bass, cL, cR, vL, vR, throat, pad = (T[:, i].astype(float) for i in range(11)); kick, snare, toms, metal = (D[:, i:i + 2].astype(float) for i in (0, 2, 4, 6)); Gg, Lg, Dg, Cg, hall, Bg, Vg = (dB(v) for v in M)
    # ── drums ──
    kick = eq(kick, ('hp', 48, 0, .9), ('peak', 82, 1.5, 1.1), ('peak', 330, -11, .8), ('peak', 900, -4, .8), ('peak', 4200, 9, 1.), ('high', 8500, 6)); kick = clip(squash(kick, -16, 5, 14, 45, 4), .95) * 1.05
    snare = eq(snare, ('hp', 95), ('peak', 190, 4, 1.), ('peak', 480, -4, 1.), ('peak', 3600, 4, .8), ('high', 8000, 6)); snare = clip(squash(snare, -18, 5, 9, 70, 5), .95)
    toms = eq(toms, ('hp', 55), ('peak', 95, 4, 1.), ('peak', 420, -8, .8), ('peak', 4300, 6, .8), ('high', 9000, 3)); toms = clip(squash(toms, -16, 4, 12, 90, 4), .95) * 1.1
    metal = eq(metal, ('hp', 420), ('peak', 950, -4, .8), ('peak', 3200, -2, .8), ('high', 9500, 10)) * .74
    shells = kick * .5 + snare + toms; close = kick + snare * 1.06 + toms * 1.1 + metal
    crushed = eq(squash(close, -34, 20, .6, 55, 17), ('low', 110, 4), ('peak', 420, -5, .7), ('high', 7000, 4)) * .34                                            # the same kit, flattened, underneath
    air = squash(eq(room(snare * .9 + toms + kick * .12 + metal * .12, .75, 7000), ('hp', 160), ('peak', 500, -3, .8)), -30, 6, 4, 130, 8) * .17                   # and the room it's in, breathing
    drums = (close + crushed + air) * .74 * Dg
    # ── strings: everything low steps aside for the foot, and everything else for the snare ──
    hitK, hitS = kick.max(1), snare.max(1)
    b = eq(bass, ('hp', 42, 0, .8), ('peak', 95, 4, .8), ('peak', 180, 3, 1.), ('peak', 420, -5, .8), ('peak', 1100, 3, .8)); b = squash(b * .9, -22, 6, 8, 90, 7); grit = eq(np.tanh(eq(bass, ('hp', 500)) * 5), ('hp', 600), ('lp', 4200)) * .07; b = squash(b + grit, -18, 3.2, 1.5, 55, 0, hitK, 6) * 1.15 * Bg
    G = np.stack([gL + gR * .08, gR + gL * .08], 1); G = eq(G, ('hp', 72), ('peak', 110, 2, 1.), ('peak', 190, 1.5, 1.), ('peak', 600, 3, .7), ('peak', 2300, 2.5, .8), ('peak', 5200, 6, .9), ('high', 7500, 6)); G = squash(G, -12, 2, 22, 120, 1.5)
    G = G + eq(squash(G, -32, 8, 3, 80, 12), ('hp', 180)) * .16; G = squash(squash(G, -16, 2.4, 1, 45, 0, hitS, 4), -14, 1.8, 1, 35, 0, hitK, 2.5) * .74 * Gg
    def solo(x, p): y = eq(x, ('hp', 240), ('peak', 700, -6, .7), ('peak', 1700, 2, .8), ('peak', 3300, 6, .8), ('high', 6000, 6)); y = squash(y, -20, 3, 12, 120, 5); return pan(y, p) + echo(y, beat * .75, .42) * .5
    lead = (solo(l1, -.22) + solo(l2, .34)) * .62 * Lg
    G = squash(G, -20, 1.8, 15, 160, 0, lead, 2.5)                                                                                                            # the riff leans back while somebody's soloing
    clean = eq(np.stack([cL, cR], 1), ('hp', 120), ('high', 6000, 3)) * .5 * Cg; pads = two(pad) * .25
    v = np.stack([(vL + vR) * .3 + (vL - vR) * .13, (vL + vR) * .3 - (vL - vR) * .13], 1); v = eq(v, ('hp', 90), ('peak', 260, -2, .8), ('peak', 1700, 3, .8), ('peak', 4200, 3, .8), ('high', 8000, 4)); v = squash(v, -24, 5, 5, 90, 7); v = (v + squash(v, -34, 15, 1, 60, 12) * .25) * 2.2 * Vg
    shout = two(throat) * .4 * Vg
    wet = room(lead * .5 + clean * .55 + v * .24 + shout * .4 + pads * .6, 2.1, 5000, .03) * .5 * hall + room(G * .5 + v * .3, .35, 6000) * .12
    band = drums + b[:, None] + G + lead + clean + pads + v + shout + wet
    # ── the whole band: a little glue that lets hits by, a crushed copy underneath, and the peaks shaved ──
    band = eq(band, ('hp', 40, 0, .8)); glued = squash(band, -11, 2, 28, 110, 0); under = eq(squash(band, -36, 10, 2, 90, 15), ('low', 100, 3), ('peak', 500, -4, .7), ('high', 6000, 3)) * .11
    return dict(out=eq(glued + under, ('low', 50, -4), ('peak', 300, -1, .7), ('peak', 1500, -2, .9), ('high', 9000, 3)), drums=drums, guitars=G, bass=two(b), leads=lead, voice=v)

def last(x, V, loud):                                                                        # the limiter, and then the fader
    x = clip(x * dB(loud), 1.05); m = np.abs(x).max(1); n = len(m) // H; p = m[:n * H].reshape(n, H).max(1); p = np.max([np.roll(p, -i) for i in range(6)], 0); g = []; y = 1.; k = 1 - np.exp(-H / SR / .06)
    for v in p.tolist(): w = .93 / v if v > .93 else 1.; y = min(w, y + (1 - y) * k); g.append(y)
    g = np.convolve(g, np.ones(5) / 5, 'same'); x = np.clip(x * np.interp(np.arange(len(x)), np.arange(n) * H + H / 2, g)[:, None], -.95, .95)
    return x * dB(np.interp(np.arange(len(x)) / SR, [t for t, _ in V], [d for _, d in V]))[:, None] if V else x

def loop(x, a, z, n=int(.04 * SR)):                                                         # the sound round z becomes the sound round a, so going back from one to the other is no step at all
    a, z = round(a * SR), round(z * SR); f = np.linspace(0, 1, n)[:, None]; x[z - n:z] = x[z - n:z] * np.cos(f * np.pi / 2) + x[a - n:a] * np.sin(f * np.pi / 2); x[z:z + n] = x[a:a + n]; x[z + n:z + 2 * n] = x[a + n:a + 2 * n] * (1 - f) + x[z + n:z + 2 * n] * f; return x

def save(p, x): w = wave.open(p, 'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(x, -1, 1) * 32767 + rng.uniform(-.5, .5, x.shape)).round().astype('<i2').tobytes()); w.close()

if __name__ == '__main__':
    tracks, kit, events, out = sys.argv[1:5]; T = np.fromfile(tracks, '<f4').reshape(-1, 11); D = np.fromfile(kit, '<f4').reshape(-1, 8); n = min(len(T), len(D)); M = [0.] * 7; V = []; beat = .4; loud = 0.; again = None
    for l in open(events):
        k, *a = l.split(); a = [float(v) for v in a] if k in 'MVQLO' else a
        if k == 'M': M = a
        elif k == 'V': V.append(a)
        elif k == 'Q': beat = a[0]
        elif k == 'L': loud = a[0]
        elif k == 'O': again = a
    t = mix(T[:n], D[:n], M, beat); rms = lambda x: 20 * np.log10(np.sqrt((x ** 2).mean()) + 1e-9); x = last(t['out'], V, loud); x = loop(x, *again) if again else x; save(out, x); print(out.split('/')[-1], ' '.join(f'{k} {rms(v):.1f}' for k, v in t.items()), f'| finished {rms(x):.1f}, peak {np.abs(x).max():.2f}')
