"""The march under /costcocialism/short/, synthesized from scratch: no samples, nothing to license.
Usage: python3 scripts/costcocialism-score.py out.wav   (needs numpy)
Beats line up with CUTS and HITS in costcocialism/short/index.html: 14 frames a beat at 30 fps, 28 beats."""
import sys, wave
import numpy as np

SR, BEAT, BEATS = 48000, 14 / 30, 28
N = round(SR * BEAT * BEATS)
rng = np.random.default_rng(1917)
mix = np.zeros((N + SR * 3, 2))

def put(x, beat, gain=1.0, pan=0.0):
    i = round(beat * BEAT * SR)
    mix[i:i + len(x), 0] += x * gain * (1 - max(0, pan))
    mix[i:i + len(x), 1] += x * gain * (1 + min(0, pan))

def t(sec): return np.arange(round(SR * sec)) / SR
def hz(midi): return 440 * 2 ** ((midi - 69) / 12)

def low(x, cut):
    """Gentle low-pass, done in the frequency domain."""
    f = np.fft.rfftfreq(len(x), 1 / SR)
    return np.fft.irfft(np.fft.rfft(x) / np.sqrt(1 + (f / cut) ** 4), len(x))

def boot():
    x = t(0.3); body = np.sin(2 * np.pi * (48 * x + 9 * (1 - np.exp(-x * 26)))) * np.exp(-x * 13)
    return body + low(rng.standard_normal(len(x)), 900) * np.exp(-x * 45) * 0.9

def snare(length=0.16):
    x = t(length); n = rng.standard_normal(len(x))
    return (n - low(n, 1200)) * np.exp(-x * 26) * 0.5 + np.sin(2 * np.pi * 190 * x) * np.exp(-x * 34) * 0.5

def brass(midi, beats, bright=2600):
    x = t(beats * BEAT + 0.08); out = np.zeros(len(x))
    for det in (-0.07, 0.0, 0.08):
        p = hz(midi + det) * x + 0.0035 * np.sin(2 * np.pi * 5.2 * x) * hz(midi) / 100
        out += 2 * (p % 1) - 1
    env = np.minimum(1, x / 0.025) * np.minimum(1, np.maximum(0, (x[-1] - x) / 0.07)) * (0.72 + 0.28 * np.exp(-x * 9))
    return low(out / 3, bright) * env

def thunk(size=1.0):
    x = t(0.55); n = low(rng.standard_normal(len(x)), 500)
    return size * (np.sin(2 * np.pi * (40 * x + 7 * (1 - np.exp(-x * 30)))) * np.exp(-x * 8) * 1.2 + n * np.exp(-x * 24) * 2.2)

def register():
    x = t(0.9); out = np.zeros(len(x))
    for f, a in ((2093, 1), (2637, .8), (4186, .45), (5588, .25)): out += a * np.sin(2 * np.pi * f * x) * np.exp(-x * 6)
    return out * 0.35

def tick():
    x = t(0.09); return np.sign(np.sin(2 * np.pi * 1250 * x)) * np.exp(-x * 40) * 0.4

def buzzer():
    x = t(0.75); return low(np.sign(np.sin(2 * np.pi * 98 * x)) + np.sign(np.sin(2 * np.pi * 103 * x)), 1600) * np.minimum(1, (x[-1] - x) / 0.05) * 0.4

# The march: boots on the beat, snare between. It stops dead for the threat, and again for the zero.
REST = {11, 12, 13, 14, 19, 20, 21}
for b in range(BEATS):
    if b in REST: continue
    put(boot(), b, 0.75)
    put(snare(), b + 0.5, 0.42, 0.15)
    if b % 4 == 2: [put(snare(0.09), b + k, 0.26, 0.15) for k in (0.625, 0.75, 0.875)]

# Bass, root and fifth, then the tune (written for this): D minor until the last card, then D major.
ROOTS = {0: 38, 3: 34, 7: 31, 15: 38, 16: 33, 18: 34, 22: 38, 24: 43, 25: 38, 27: 45}
for b in range(BEATS):
    if b in REST: continue
    root = ROOTS[max(k for k in ROOTS if k <= b)]
    put(brass(root, 0.45, 700), b, 0.5); put(brass(root + 7, 0.4, 700), b + 0.5, 0.36)
TUNE = [(0, .5, 62), (.5, .5, 62), (1, 1, 69), (2, .5, 67), (2.5, .5, 65),
        (3, .5, 65), (3.5, .5, 67), (4, 2, 70), (6, 1, 69),
        (7, 1, 67), (8, 1, 65), (9, 2, 68),
        (16, .5, 69), (16.5, .5, 69), (17, 1, 69), (18, 1, 64),
        (22, .5, 62), (22.5, .5, 66), (23, 1, 69), (24, .5, 71), (24.5, .5, 73), (25, 2, 74), (27, .5, 69), (27.5, .5, 64)]
for b, d, m in TUNE:
    put(brass(m, d * 0.94), b, 0.42, -0.2); put(brass(m - 12, d * 0.94, 1700), b, 0.26, 0.25)
for b, d, chord in ((22, 1, (50, 57, 62, 66)), (23, 1, (50, 57, 62, 66)), (24, 1, (55, 59, 62, 67)), (25, 2, (50, 57, 62, 66, 69)), (27, 1, (45, 57, 61, 64))):
    for m in chord: put(brass(m, d * 0.96, 1500), b, 0.13)

# Landings
put(thunk(0.9), 4); put(register(), 7.35, 0.9); put(tick(), 9, 1); put(tick(), 9.15, 0.7)
put(thunk(2.1), 11); put(register(), 15, 0.5); put(register(), 16, 0.9)
put(buzzer(), 20, 1.0); put(thunk(1.4), 20)
put(thunk(0.8), 23); put(register(), 24.5, 0.55)

# Tails past the end wrap to the start, so the loop has no seam.
out = mix[:N].copy(); tail = mix[N:N * 2]; out[:len(tail)] += tail
out = np.tanh(out / np.max(np.abs(out)) * 2.0); out *= 0.89 / np.max(np.abs(out))
with wave.open(sys.argv[1], 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((out * 32767).astype('<i2').tobytes())
print(f'{sys.argv[1]}: {N / SR:.3f}s')
