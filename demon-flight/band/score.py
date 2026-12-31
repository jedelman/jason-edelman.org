#!/usr/bin/env python3
"""The score of Demon Flight. One tune runs under all of it: the lullaby of the night games.
   python3 score.py <band binary> <out dir> [piece ...]   writes wav files; see README for how they become mp3."""
import subprocess, sys, os

LULL = [[(2, 0), (1, 7), (1, 9), (2, 7), (2, 4)], [(2, 5), (1, 4), (1, 2), (4, 0)],            # (eighths, semitones above the root), a bar at a time
        [(2, 0), (1, 7), (1, 9), (2, 12), (2, 9)], [(2, 7), (1, 9), (1, 4), (4, 2)],
        [(2, 0), (1, 7), (1, 9), (2, 7), (2, 4)], [(2, 5), (1, 9), (1, 7), (4, 5)],
        [(2, 4), (1, 5), (1, 4), (2, 2), (2, 7)], [(8, 0)]]
DARK = {0: 0, 2: 1, 4: 3, 5: 5, 7: 7, 9: 8, 12: 12}                                             # the same tune with its light put out


class Piece:
    def __init__(self, name, bpm, bars, tail=3, mix='M 1 1 1 1 .5 1 1'):
        self.name, self.q, self.bar, self.sec, self.ev = name, 60 / bpm, 240 / bpm, 240 / bpm * bars + tail, [mix]

    def at(self, bar, six=0): return bar * self.bar + six * self.q / 4

    def e(self, k, *a): self.ev.append(k + ' ' + ' '.join(f'{x:.4f}' if isinstance(x, float) else str(x) for x in a))

    # guitars: a power chord (or one note) on both sides, with the bass an octave under it
    def gtr(self, bar, six, ln, m, mute=0, vel=.9, power=True, bass=True, side=(0, 1), third=None):
        t, d = self.at(bar, six), ln * self.q / 4 * (.8 if mute else .97)
        for s in side:
            for k, v in ([(0, 1), (7, .8), (12, .6)] if power else [(0, 1)]) + ([(third, .5)] if third else []): self.e('g', s, t, d, m + k, vel * v, mute, 0, 0, 0)
        if bass: self.e('b', t, d, m - 12 if m > 33 else m, .95)

    def riff(self, bar, text, notes):  # sixteen characters: a digit opens a chord on that note, a letter mutes it (a=0, b=1...), '-' holds, '.' rests, '*' picks the last note again
        i = 0; last = notes[0]
        while i < len(text):
            c = text[i]; j = i + 1
            while j < len(text) and text[j] == '-': j += 1
            if c.isdigit(): last = notes[int(c)]; self.gtr(bar, i, j - i, last)
            elif c == '*': self.gtr(bar, i, j - i, last, vel=.8)
            elif c.isalpha(): self.gtr(bar, i, j - i, notes[ord(c) - 97], mute=.8, vel=1)
            i = j

    def trem(self, bar, roots, step=1, vel=.8, third=None, side=(0, 1), power=True):  # tremolo picking; roots share the bar equally
        n = 16 // step
        for i in range(n): self.gtr(bar, i * step, step, roots[i * len(roots) // n], vel=vel * (1 if i % 4 == 0 else .82), third=third, side=side, power=power, bass=i % 2 == 0)

    def lead(self, bar, tune, root, dark=False, trem=True, harm=None, vel=.8, div=1, tr=2):
        six = 0
        for ln, k in tune:
            k = DARK[k] if dark else k; n = max(1, int(ln * 2 / div)); m = root + k
            for tk, off in [(tr, 0)] + ([(5 - tr, harm)] if harm is not None else []):
                mm = m + off if not isinstance(off, dict) else m + off.get(k % 12, 4)
                if trem:
                    for i in range(n): self.e('g', tk, self.at(bar, six + i), self.q / 4 * .97, mm, vel * (1 if i == 0 else .75), 0, 0, 0, 0)
                else: self.e('g', tk, self.at(bar, six), n * self.q / 4 * .97, mm, vel, 0, 0, 0, .22)
            six += n

    def clean(self, bar, tune, root, vel=.6, pan=0, div=1):
        six = 0
        for ln, k in tune: n = ln * 2 / div; self.e('c', self.at(bar, six), n * self.q / 4 + .7, root + k, vel, pan); six += n

    def arp(self, bar, notes, vel=.35, pan=-.4, step=2):
        for i in range(16 // step): self.e('c', self.at(bar, i * step), self.q * 1.6, notes[i % len(notes)], vel * (1.2 if i == 0 else 1), pan)

    def drums(self, bar, **p):  # k='x...x...' sixteen steps (or 32), x loud, o soft
        for k, text in p.items():
            for i, c in enumerate(text):
                if c in 'xo': self.e(k, self.at(bar, i * 16 / len(text)), 1.0 if c == 'x' else .5)

    def fill(self, bar, start=8):
        for i, f in enumerate([190, 190, 150, 150, 110, 110, 80, 80][(start - 8):]): self.e('t', self.at(bar, start + i), .95, f)

    def render(self, band, out): subprocess.run([band, os.path.join(out, self.name + '.wav'), f'{self.sec:.3f}'], input='\n'.join(self.ev), text=True, check=True)


D, Eb, F, G, Ab, A, Bb, C = 38, 39, 41, 43, 44, 45, 46, 36
SKANK = dict(k='x...x...x...x...', s='..x...x...x...x.', r='x.x.x.x.x.x.x.x.'); BLAST = dict(k='x.x.x.x.x.x.x.x.', s='.x.x.x.x.x.x.x.x', r='x.x.x.x.x.x.x.x.'); DOUBLE = dict(k='xxxxxxxxxxxxxxxx', s='....x.......x...', h='x.x.x.x.x.x.x.x.')


def bell():  # the street before it starts. Bars 8 to 16 loop, with the first eight's echoes already in them
    p = Piece('bell', 168, 16, 1, 'M .8 1 .9 1.5 .8 1 1')
    for b in range(16):
        if b % 4 == 0: [p.e('c', p.at(b), p.bar * 3.6, m, v, 0) for m, v in ((50, .8), (57, .4), (61.7, .5), (65.2, .35), (74.3, .25))]; p.e('t', p.at(b), .5, 60); p.e('r', p.at(b), .7)
        p.drums(b, k='x..x............' if b % 2 == 0 else '................')
        if b % 8 == 0: p.e('p', p.at(b), p.bar * 8, 38, .4); p.e('p', p.at(b), p.bar * 8, 45, .25)
        if b % 8 >= 4: p.trem(b, [38, 38] if b % 2 == 0 else [39, 38], vel=.28, side=(b % 2,), power=False)
        if b % 4 == 2: p.clean(b, LULL[(b // 4) % 2], 62, .28, .4) if b % 8 == 2 else p.clean(b, [(k, DARK[x]) for k, x in LULL[0]], 62, .28, -.4)
    return p


def run():  # the boy. 168 beats a minute, 96 bars, the tune with its light put out
    p = Piece('run', 168, 96, 4)
    for b in range(4): p.trem(b, [D, D, Eb, D] if b < 3 else [F, Eb], side=(0,) if b < 2 else (0, 1)); p.drums(b, k='x.......x.......' if b < 2 else 'x...x...x...x...')
    p.fill(3); V = [('0--aa-1-a-aa2-1-', [D, F, Eb]), ('0--aa-1-aa3-2-1-', [D, F, Ab, G]), ('0--aa-1-a-aa2-1-', [D, F, Eb]), ('0---1---2---3---', [Bb, A, F, Eb])]
    for b in range(4, 36):  # verse: the lesson. Something lands on every second bar
        i = (b - 4) % 4; p.riff(b, *V[i]); p.drums(b, **(SKANK if (b - 4) % 16 < 12 else DOUBLE)); (b % 2 == 0) and p.drums(b, x='x...............')
        if b % 16 in (10, 11, 14, 15): p.lead(b, LULL[(b % 16 - 10) % 4 % 2], 62, dark=True, vel=.45)
    p.fill(35)
    for b in range(36, 52):  # chorus: the tune, running
        i = b - 36; p.trem(b, [[D, D], [G, Eb], [Bb, A], [F, Eb]][i % 4], third=None); p.lead(b, LULL[i % 8], 62 if i < 8 else 74, dark=True, vel=.75); p.drums(b, **(BLAST if i % 8 >= 4 else DOUBLE)); p.drums(b, x='x.......' + ('x.......' if i % 4 == 3 else '........'))
    for b in range(52, 60):  # something very large steps onto the road
        i = b - 52; p.riff(b, ['0---------aa1-0-', 'a-a-2-------1---'][i % 2], [D, Eb, Ab] if i < 4 else [C, D, F]); p.drums(b, k='x.......x.xx....' if i % 2 == 0 else 'x.x.x...........', s='........x.......', n='x...x...x...x...', x='x...............' if i % 2 == 0 else '.' * 16); i == 7 and p.fill(b)
    W = [('aaa1-aaa2-aaa3--', [D, Eb, F, Ab]), ('aaa1-aaa2-aaa0--', [D, Eb, F, G]), ('ccc1-ccc2-ccc3--', [D, G, F, Bb]), ('0-*-1-*-2-*-3-*-', [Bb, A, Ab, Eb])]
    for b in range(60, 76): i = b - 60; p.riff(b, *W[i % 4]); p.drums(b, **DOUBLE); p.drums(b, x='x...............'); i in (7, 15) and p.fill(b)
    for b in range(76, 92):  # it is right behind you
        i = b - 76; r = [[D, D], [F, F], [Ab, Ab], [G, Eb], [D, D], [Bb, Bb], [A, A], [Eb, Eb]][i % 8]; p.trem(b, [x + (2 if i >= 8 else 0) for x in r]); p.drums(b, **BLAST); p.drums(b, x='x...............'); up = 74 + (2 if i >= 8 else 0)
        if i % 4 < 2: p.lead(b, LULL[(i // 4 * 2 + i % 4) % 8], up, dark=True, vel=.8)
        else:
            sc = [0, 1, 3, 5, 7, 8, 11, 12]
            for s in range(16): p.e('g', 2, p.at(b, s), p.q / 4 * .97, up + sc[(s * 3 + i) % 8 if s % 8 < 4 else 7 - (s + i) % 8], .78, 0, 0, 0, 0)
    for b in range(92, 95): p.gtr(b, 0, 12, [Bb, Ab, Eb][b - 92]); p.drums(b, k='x...............', s='x...............', x='x...............'); p.fill(b)
    p.gtr(95, 0, 3, D, vel=1); p.drums(95, k='x.', s='x.', x='x.'); return p


def towards():  # turned round. Half the speed, twice the weight; it lets go of its weapons as it goes
    p = Piece('towards', 84, 20, 6, 'M 1 1 1 1 .6 1 1')
    X = [('0-----aa1-0-..aa', [C, Eb]), ('0---aa..2---1---', [C, Eb, 42]), ('0-----aa1-0-..aa', [C, Eb]), ('0-..0-..3-2-1-0-', [C, D, F, Ab])]
    for b in range(12):
        i = b; p.riff(b, *X[i % 4]); p.drums(b, k=['x.....xxx.x...xx', 'x...xx..x.......', 'x.....xxx.x...xx', 'x...x...x.x.x.x.'][i % 4], s='........x.......', n='x...x...x...x...' if i < 8 else 'x.......x.......', x='x...............' if i % 2 == 0 else '.' * 16)
        if i >= 4: p.lead(b, LULL[(i - 4) % 8], 62, dark=i < 8, trem=i < 8, vel=.6)
    p.fill(7)
    for b in range(12, 16): i = b - 12; p.gtr(b, 0, 16, [38, 45 - 12 + 0, 35, 43 - 0][i] if i != 1 else 45, vel=.6 - i * .1); p.arp(b, [[62, 69, 74, 66], [57, 64, 69, 73], [59, 66, 71, 74], [55, 62, 67, 71]][i], .22 + i * .05); p.drums(b, k='x.......x.......' if i < 2 else 'x...............', r='o...o...o...o...' if i < 3 else '.' * 16)
    for b in range(16, 20): i = b - 16; p.clean(b, LULL[i], 62, .5 - i * .05); p.arp(b, [[50, 57, 62], [55, 59, 62], [50, 57, 66], [45, 52, 57]][i], .2 - i * .03, step=4); i == 0 and p.e('p', p.at(16), p.bar * 4, 50, .45); i == 0 and p.e('p', p.at(16), p.bar * 4, 57, .3)
    return p


def night():  # two children playing where nobody goes. Then torches
    p = Piece('night', 84, 26, 1, 'M 1 1 .8 1 .8 .7 1'); ch = [[50, 57, 62, 66], [55, 59, 62, 67], [47, 54, 62, 66], [45, 52, 57, 64]]
    for b in range(14):
        i = b; p.arp(b, ch[i % 4], .26, -.45); p.clean(b, LULL[i % 8], 74 if 4 <= i < 12 else 62, .5, .35)
        if i >= 8: p.clean(b, LULL[i % 8], 62, .3, -.1)
        if i in (2, 3, 6, 7, 10, 11): p.drums(b, r='o.......o.......')
        if i % 4 == 0: p.e('p', p.at(b), p.bar * 4, 50, .3); p.e('p', p.at(b), p.bar * 4, 62, .16)
    for b in range(14, 20):  # torches: the bottom drops out, and a heart
        i = b - 14; p.drums(b, k='x..x....x..x....'); i % 2 == 0 and p.gtr(b, 0, 30, [37, 38, 36][i // 2], vel=.55 + i * .06, power=i >= 2); p.e('c', p.at(b, 0), 2.5, [73, 74, 73, 72, 73, 68][i], .4, .3); p.e('c', p.at(b, 8), 2.0, [68, 65, 68, 63, 62, 61][i], .3, -.3)
        if i % 2 == 0: p.e('p', p.at(b), p.bar * 2, 38, .5); p.e('p', p.at(b), p.bar * 2, 44 + i // 2, .35)
    for b in range(20, 26):  # what you are, coming back a piece at a time
        i = b - 20; p.trem(b, [[38, 38], [38, 38], [43, 43], [45, 45], [47, 47], [45, 49]][i], vel=.35 + i * .12, third=4 if i > 1 else None); p.drums(b, k='x...x...x...x...' if i < 3 else 'x.x.x.x.x.x.x.x.' if i < 5 else 'x' * 16, s='................' if i < 4 else 'x.x.x.x.x.x.x.x.' if i == 4 else 'x' * 16); p.e('p', p.at(b), p.bar, 50 + [0, 0, 5, 7, 9, 11][i], .5)
        p.lead(b, LULL[i % 4], 62 if i < 3 else 74, vel=.35 + i * .1)
    return p


TH = {0: 4, 2: 3, 4: 3, 5: 4, 7: 4, 9: 3, 11: 3}  # a third above, inside the major scale


def flight():  # the whole sky gold. 150 beats a minute, 64 bars
    p = Piece('flight', 150, 64, 5, 'M .92 1.1 1 1 .6 1 1'); GAL = '0-aa0-aa1-aa1-aa'
    def base(b, pr, beat, crash=True):
        r = pr[b % len(pr)]; p.riff(b, '0-aa*-aa*-aa*-aa', [r]); p.drums(b, **beat); crash and b % 2 == 0 and p.drums(b, x='x...............')
    GB = dict(k='x.xxx.xxx.xxx.xx', s='....x.......x...', h='x.x.x.x.x.x.x.x.'); PR = [D, G, 47 - 12, A, D, G, A, D]
    for b in range(0, 12): i = b; (p.gtr(b, 0, 16, PR[i % 8], third=16) if i < 4 else base(b, PR, GB)); i < 4 and p.drums(b, k='x.......x.......', x='x...............', s='........x.......'); p.lead(b, LULL[i % 8], 74, trem=False, harm=TH if i >= 4 else None, vel=.9)
    p.fill(11)
    for b in range(12, 28):  # boulders
        i = b - 12; r = [D, D, 47 - 12, 47 - 12, G, G, A, A][i % 8]; p.riff(b, ['0---aaaa*-aa*-aa', 'aaaa*-aa*---*-*-'][i % 2], [r]); p.drums(b, k='x...xxxxx.xxx.xx' if i % 2 == 0 else 'xxxxx.xxx...x.x.', s='....x.......x...', h='x.x.x.x.x.x.x.x.', x='x...............'); i >= 8 and p.lead(b, LULL[i % 8], 62, harm=TH, vel=.6)
    p.fill(27)
    for b in range(28, 40):  # hail
        i = b - 28; r = [47 - 12, G, D, A][i % 4]; p.trem(b, [r, r], third=15 if i % 4 == 0 else 16); p.drums(b, **BLAST); p.drums(b, x='x.......x.......'); p.lead(b, LULL[i % 8], 74, harm=TH, vel=.75)
    for b in range(40, 44): i = b - 40; p.gtr(b, 0, 16, [D, G, 35, A][i], vel=.8, third=16 if i != 2 else 15); p.lead(b, LULL[i], 74, trem=False, harm=TH, vel=.95); p.drums(b, k='x...............', x='x...............', r='x...x...x...x...')  # nothing is coming
    p.fill(43)
    for b in range(44, 60):  # the wall
        i = b - 44; pr = [D, D, G, G, 35, 35, A, A] if i < 8 else [40, 40, 45, 45, 37, 37, 47 - 12, 47 - 12]; base(b, [pr[i % 8]], GB if i % 4 < 2 else dict(k='x' * 16, s='....x.......x...', h='x.x.x.x.x.x.x.x.')); p.lead(b, LULL[i % 8], 74 if i < 8 else 76, harm=TH, vel=.75, trem=i % 4 != 3)
        i == 15 and p.fill(b)
    for b in range(60, 63): i = b - 60; p.gtr(b, 0, 16, [40, 42, 44][i], vel=1, third=16); p.lead(b, [(8, 0)], [76, 78, 80][i], harm={0: 4}, vel=.95); p.drums(b, k='x.x.x.x.xxxxxxxx', s='....x.......x...', x='x.......x.......')
    p.gtr(63, 0, 16, 45, vel=1, third=16); p.lead(63, [(8, 0)], 81, harm={0: 4}, vel=1); p.drums(63, k='x' * 16, s='x.x.x.x.xxxxxxxx', x='x...............'); return p


def higher():  # 200 beats a minute, up a step every eight bars, until there isn't enough air to carry a drum
    p = Piece('higher', 200, 56, 9, 'M .92 1.05 1 1 .75 1 1')
    for b in range(56):
        st = b // 8; up = [0, 2, 4, 6, 8, 10, 12][st]; i = b % 8; r = [38, 43, 35, 45, 38, 43, 45, 38][i] + up; r = r - 12 if r > 50 else r
        if b < 40: p.trem(b, [r, r], third=15 if i == 2 else 16); p.drums(b, **(BLAST if b % 8 < 6 else DOUBLE)); p.drums(b, x='x...............' if b % 2 == 0 else '.' * 16); i == 7 and p.fill(b)
        elif b < 48: b % 2 == 0 and p.gtr(b, 0, 32, r, vel=.7 - (b - 40) * .06, third=16); p.drums(b, r='o.......o.......' if b < 46 else '.' * 16, k='x...............' if b < 44 else '.' * 16)
        if b < 48: p.lead(b, LULL[i], min(74 + up, 82), harm=TH if b < 40 else None, vel=.8 if b < 40 else .8 - (b - 40) * .06)
        if b >= 40 and b % 4 == 0: p.e('p', p.at(b), p.bar * 4, 48, .4 + (b - 40) * .01); p.e('p', p.at(b), p.bar * 4, 60, .3)
    for b, k in ((48, 72), (50, 79), (52, 81), (54, 79)): p.e('c', p.at(b), 3.5, k, .35, 0)
    return p


def sfx():  # one file of short sounds, each on its own whole second (see js/sound.js)
    p = Piece('sfx', 60, 6, 3, 'M 1 1.2 1 1.2 .7 1 1.2'); t = 0
    p.e('g', 2, 0.0, .55, 86, 1, 0, 1.5, .35, .7)                                  # 0  parry: a harmonic that screams
    p.e('t', 1.0, 1, 95); p.e('n', 1.0, .5); p.e('g', 0, 1.0, .1, 38, 1, .9, 0, 0, 0)  # 1  block
    [p.e('g', s, 2.0, .5, m, 1, 0, 0, 0, 0) for s in (0, 1) for m in (38, 45, 50)]; p.e('x', 2.0, .7)  # 2  strike
    p.e('k', 3.0, 1.2); p.e('t', 3.0, 1.2, 60); p.e('t', 3.05, .8, 48)                    # 3  hit
    [p.e('c', 4.0 + i * .05, 1.6, m, .55, (i - 1.5) * .3) for i, m in enumerate((74, 81, 83, 86))]   # 4  something remembered
    p.e('v', 6.0, 1.5, 33, 1, 1); p.e('v', 6.01, 1.45, 40, .8, .9); p.e('v', 6.0, 1.3, 28, .9, .7)  # 6  the shout
    p.e('v', 9.0, .7, 36, .8, .3); [p.e('c', 10.0 + i * .06, 2.2, m, .5, (i - 3) * .25) for i, m in enumerate((74, 78, 81, 86, 90, 93, 98))]  # 9 a growl, 10 sparkle
    p.sec = 13; return p


if __name__ == '__main__':
    band, out = sys.argv[1:3]; os.makedirs(out, exist_ok=True)
    for f in (bell, run, towards, night, flight, higher, sfx):
        if len(sys.argv) < 4 or f.__name__ in sys.argv[3:]: f().render(band, out)
