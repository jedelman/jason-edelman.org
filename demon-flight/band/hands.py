"""What the players' hands know: how to write down a riff, a drum pattern, a solo, a growl. score.py is the songs.

A riff is written on a grid. The bar is cut into as many steps as the line has marks:
   5      palm-muted chug on the fifth fret          5n  let it ring (one note)      5d  muted power chord
   5p     power chord       5t  two stacked tritones     5f  upside-down power chord (a fourth)
   5o     octaves           5m  minor third              5M  major third              5s  a half step
   5q     pinched, so it squeals                         /5p slide up into it from a half step below        >5p hit it hard
   -      hold the last     .   silence
"""
import re
A, B, C = 33, 35, 36                                                # low strings. A is 55 Hz
SHAPE = {'': (0,), 'n': (0,), 'd': (0, 7), 'p': (0, 7, 12), 't': (0, 6, 12), 'f': (0, 5), 'o': (0, 12), 'm': (0, 3), 'M': (0, 4), 's': (0, 1), 'q': (0,)}
NILE = [0, 1, 4, 5, 7, 8, 10]                                       # Phrygian dominant: a half step, then a leap
PHRYG = [0, 1, 3, 5, 7, 8, 10]                                      # the same without the leap. From C: Sleep's
MINOR = [0, 2, 3, 5, 7, 8, 11]                                      # harmonic minor
HALF = [0, 1, 3, 4, 6, 7, 9, 10]                                    # half step, whole step, all the way up
MAJOR = [0, 2, 4, 5, 7, 9, 11]

# The lullaby from the night games: (eighths, semitones above the root), a bar at a time. The same tune in other lights.
LULL = [[(2, 0), (1, 7), (1, 9), (2, 7), (2, 4)], [(2, 5), (1, 4), (1, 2), (4, 0)], [(2, 0), (1, 7), (1, 9), (2, 12), (2, 9)], [(2, 7), (1, 9), (1, 4), (4, 2)],
        [(2, 0), (1, 7), (1, 9), (2, 7), (2, 4)], [(2, 5), (1, 9), (1, 7), (4, 5)], [(2, 4), (1, 5), (1, 4), (2, 2), (2, 7)], [(8, 0)]]
IN_NILE = {0: 0, 2: 1, 4: 4, 5: 5, 7: 7, 9: 8, 12: 12}; IN_MINOR = {0: 0, 2: 2, 4: 3, 5: 5, 7: 7, 9: 8, 12: 12}; IN_PHRYG = {0: 0, 2: 1, 4: 3, 5: 5, 7: 7, 9: 8, 12: 12}; IN_MAJOR = {k: k for k in IN_NILE}

ev = []; BAR = 1.6; Q = .4
def start(bpm, mix='0 0 0 0 0 0 0', amps='.9 1', loud=0.):          # mix is in decibels: guitars leads drums cleans hall bass voice
    global BAR, Q; BAR, Q = 240 / bpm, 60 / bpm; ev[:] = [f'A {amps}', f'M {mix}', f'Q {Q:.5f}', f'L {loud}']
def e(k, *a): ev.append(k + ' ' + ' '.join(f'{x:.4f}' if isinstance(x, float) else str(x) for x in a))
def at(bar, frac=0.): return (bar + frac) * BAR
def up(scale, note, steps):                                         # so many steps along a scale from a note of it
    o, k = divmod(note, 12); i = min(range(len(scale)), key=lambda j: abs(scale[j] - k)) + steps; return 12 * (o + i // len(scale)) + scale[i % len(scale)]


def riff(bar, text, root=A, harm=None, bass=True, vel=.92, side=(0, 1)):
    """harm: the right-hand guitar plays the ringing notes this many steps up a scale instead, as (scale, steps)."""
    marks = text.split(); n = len(marks); i = 0
    while i < n:
        j = i + 1
        while j < n and marks[j] == '-': j += 1
        m = re.fullmatch(r'([/>]*)(\d+)([a-zA-Z]?)', marks[i])
        if m:
            pre, k, s = m[1], int(m[2]), m[3]; t, d = at(bar, i / n), (j - i) / n * BAR; mute = .78 if s in ('', 'd') else 0; slide = '/' in pre; v = vel * (1.08 if '>' in pre else 1)
            for g in side:
                kk = up(*((harm[0], k, harm[1]))) if harm and g == 1 and s not in ('', 'd') else k
                for x, w in zip(SHAPE[s], (1, .85, .6)): e('g', g, t, d * (.7 if mute else .97), root + kk + x - (1 if slide else 0), v * w, mute, 1 if slide else 0, .045 if slide else 0, 0)
                if s == 'q': e('g', g, t + .004, d * .97, root + kk + 31, .8 * v, 0, .6, .09, .7)
            if bass: e('b', t, d * (.9 if mute else 1), root + k - 12, .95)
        i = j


def tremolo(bar, notes, steps=24, shape='n', root=A, side=(0, 1), harm=None, vel=.86, bass=True):
    """one note picked as fast as the drums go; the notes share the bar as (steps, fret)"""
    i = 0
    for ln, k in notes:
        for s in range(ln):
            t = at(bar, (i + s) / steps)
            for g in side:
                kk = up(harm[0], k, harm[1]) if harm and g == 1 else k
                for x, w in zip(SHAPE[shape], (1, .8, .55)): e('g', g, t, BAR / steps * .97, root + kk + x, vel * w * (1 if s == 0 else .84 if s % 3 else .93), 0, 0, 0, 0)
            if bass and s % 2 == 0: e('b', t, BAR / steps * 2, root + k - 12, .95)
        i += ln


def lead(bar, notes, steps, root=A + 24, harm=None, vel=.8, vib=0., tr=2, legato=.97):
    i = 0
    for n, (ln, k) in enumerate(notes):
        if k is not None:
            sung = ln / steps > .1; lean = (.5, 0, 1, 0, 0)[(n + bar) % 5] if sung else 0                    # lean into some notes from below, the way a hand does
            for t2, kk, w in [(tr, k, 1)] + ([(5 - tr, up(harm[0], k, harm[1]), .92)] if harm else []):
                e('g', t2, at(bar, i / steps), ln / steps * BAR * legato, root + kk - lean, vel * w, 0, lean, .07 if lean else 0, vib if sung else 0)
        i += ln


def lull(bar, i, light, root=A + 24, harm=None, picked=True, vel=.75, octave=0, steps=24):  # the tune, sung or picked in threes
    for_, x = 0, light
    for ln, k in LULL[i % 8]:
        n = ln * steps // 8; k = x[k] + 12 * octave
        if picked: lead(bar, [(for_, None)] + [(1, k)] * n, steps, root, harm, vel, legato=1.)
        else: lead(bar, [(for_, None), (n, k)], steps, root, harm, vel, .38)
        for_ += n


def drum(bar, short=0, **parts):  # x hard, o soft, any number of steps
    for k, text in parts.items():
        text = text.replace(' ', '')
        for i, c in enumerate(text):
            if c in 'xo': e(k, at(bar, i / len(text)), {'x': 1., 'o': .55}[c], *([float(short)] if k in 'ks' else []))


def sing(bar, i, light, root, vel=.5, pan=0., ring=1.5, up_=None):   # the tune on a clean guitar. up_ is a second one, so many steps higher in a scale
    t = 0
    for ln, k in LULL[i % 8]: k = light[k]; e('c', at(bar, t / 8), ln * Q / 2 * ring, root + (up(up_[0], k, up_[1]) if up_ else k), vel, pan); t += ln


# ── soloing ──
def scream(bar, frac, length, note, bend=2., tr=2, vel=.95, vib=.8): e('g', tr, at(bar, frac), length * BAR, note, vel, 0, bend, min(.35, length * BAR * .5), vib)   # one note, pulled up until it cries
def dive(bar, frac, length, note, down=14, tr=2, vel=.95): e('g', tr, at(bar, frac), length * BAR, note, vel, 0, -down, length * BAR, 0)                            # the bar pushed down until the strings go slack
ARP = {'dim': (0, 3, 6, 9, 12, 15, 18, 21), 'min': (0, 3, 7, 12, 15, 19, 24, 27), 'maj': (0, 4, 7, 12, 16, 19, 24, 28), 'flat': (0, 4, 7, 12, 16, 19, 24, 25)}
def sweep(bar, chords, steps=24, root=A + 24, tr=2, vel=.74, harm=0, frac=0.):
    """arpeggios raked across every string, up and back down. chords: (steps, fret, kind) ... ; harm puts the other guitar that many frets above"""
    l = []
    for ln, k, kind in chords: a = ARP[kind][:7]; loop = a + a[-2:0:-1]; l += [(1, k + loop[s % 12]) for s in range(ln)]
    l = [(int(frac * steps), None)] + l if frac else l; lead(bar, l, steps, root, vel=vel, tr=tr, legato=.9); harm and lead(bar, [(n, k if k is None else k + harm) for n, k in l], steps, root, vel=vel * .9, tr=5 - tr, legato=.9)
CLIMB = {'threes': lambda s: s // 3 + s % 3, 'fours': lambda s: s // 4 + s % 4, 'skips': lambda s: s // 2 + (s % 2) * 4, 'sixes': lambda s: s // 6 * 2 + (0, 1, 2, 3, 2, 1)[s % 6], 'straight': lambda s: s, 'tap': lambda s: s // 12 + (0, 2, 4, 7, 4, 2)[s % 6]}
def shred(bar, scale, a, how='threes', steps=24, root=A + 24, tr=2, harm=None, vel=.74, turn=None, down=False, frac=0., n=None):
    """a run along a scale from step a of it: climbs, or falls, and turns back after `turn` notes"""
    n = n or steps - int(frac * steps); turn = turn or n; l = [(int(frac * steps), None)] if frac else []
    for s in range(n): q = s if s < turn else 2 * turn - s - 2; p = CLIMB[how](max(0, q)); l.append((1, up(scale, 0, a + (-p if down else p))))
    lead(bar, l, steps, root, vel=vel, tr=tr, legato=.92, harm=harm)


# ── what the drummer knows. n is how many strokes fill a bar ──
def blast(bar, ride='r', n=24, **more):         # hands and feet take turns
    drum(bar, .85, k='x.' * (n // 2), s='.x' * (n // 2)); drum(bar, **{ride: ('x.o.o.' if n == 24 else 'x.o.') * (n // (6 if n == 24 else 4))}); more and drum(bar, **more)
def bomb(bar, ride='n', n=24, **more):          # the snare on top of feet that never stop
    drum(bar, 1, k='x' * n, s='x.' * (n // 2)); drum(bar, **{ride: 'x.....' * 4 if n == 24 else 'x...' * 4}); more and drum(bar, **more)
def gravity(bar, **more):                       # everything at once
    drum(bar, 1, k='x' * 24, s='x.x.x.x.x.x.x.x.x.xxxxxx'); drum(bar, n='x.....' * 4); more and drum(bar, **more)
def feet(bar, snare='....x.......x...', ride='h', n=16, **more):
    drum(bar, .8 if n > 16 else .4, k='x' * n); drum(bar, 0, s=snare); drum(bar, **{ride: 'x.x.x.x.x.x.x.x.'}); more and drum(bar, **more)
def gallop(bar, **more): drum(bar, .5, k='x.xxx.xxx.xxx.xx', s='....x.......x...', r='x...x...x...x...'); more and drum(bar, **more)
def thrash(bar, ride='r', **more): drum(bar, .3, k='x...x.x.x...x.x.', s='..x...x...x...x.'); drum(bar, **{ride: 'x.o.x.o.x.o.x.o.'}); more and drum(bar, **more)   # the old one, from Florida
def slam(bar, k='x.....x...x.xx..', ride='n', **more): drum(bar, .2, k=k, s='........x.......'); drum(bar, **{ride: 'x...x...x...x...'}); more and drum(bar, **more)          # half the speed, twice the weight
def fill(bar, start=.5, steps=24, down=(190, 160, 125, 92, 72)):
    k0 = int(start * steps); n = steps - k0
    for i in range(n): e('t', at(bar, (k0 + i) / steps), .95 if i % 3 == 0 else .7, down[i * len(down) // n])


VOWEL = dict(ah=0, oh=1, oo=2, eh=3, ee=4, uh=5, er=6); CON = {'': 0, 'h': 1, 's': 2, 't': 3, 'm': 4, 'f': 5}
def growl(bar, text, pitch=38, vel=1.):
    """step:length:sound ... on sixteenths. A sound is a consonant and a vowel, or two vowels it moves between: 4:2:h.oh>oo"""
    for w in text.split():
        s, d, x = w.split(':'); c, _, v = x.rpartition('.'); v0, _, v1 = v.partition('>'); e('w', at(bar, float(s) / 16), float(d) / 16 * BAR, pitch, vel, VOWEL[v0], VOWEL[v1 or v0], CON[c])


def fader(points, holes=(), deep=-9):
    """the whole band, in decibels: (bar, dB) ... ; holes are (from, to) in bars, for when you're the loud one"""
    pts = [(b, d, 0) for b, d in points]; level = lambda b: next((p[1] + (q[1] - p[1]) * (b - p[0]) / max(1e-9, q[0] - p[0]) for p, q in zip(points, points[1:]) if p[0] <= b <= q[0]), points[-1][1] if points and b > points[-1][0] else 0)
    for a, z in holes: l = level(a); pts += [(a, l, 1), (a + .064 / BAR, l + deep, 2), (z - .024 / BAR, l + deep, 3), (z, l, 4)]
    for b, d, _ in sorted(pts): e('V', at(b), d)
