#!/usr/bin/env python3
"""The songs of Demon Flight, and the sounds you make. python3 score.py OUT_FOLDER [SONG ...]     writes each one's events. band/make.sh does it all.
One tune runs under everything: the lullaby of the night games, in whatever light there is. hands.py says how a riff is written down.
Each song keeps the tempo and the length the game's chart was made for (PIECES in the web game's js/chart.js), and leaves a hole wherever you shout."""
import os, sys, hands
from hands import *


SAY = ('0:2:h.ah 2:2:er 4:3:t.oh 8:3:h.ee>eh 12:4:f.ah', '0:3:s.oh>ah 4:2:uh 6:2:t.er 8:7:h.ah>oh', '2:2:t.uh 4:2:m.ah 6:2:er 10:2:h.ee 12:4:t.oh>uh', '0:7:h.oh>er 8:3:f.ah 12:4:t.ah')  # no words, only the shapes of them


def bell():
    """The street before it starts. In B. Bars 8 to 16 go round and round, with the first eight's echoes already in them."""
    start(168, '-3 0 0 3 4 0 0'); e('O', at(8), at(16))
    W = ['0 - 7 - 12 - 15 - 13 - 12 - 7 - 12 -', '0 - 8 - 12 - 15 - 13 - 12 - 8 - 7 -', '1 - 6 - 13 - 18 - 15 - 13 - 6 - 13 -', '0 - 7 - 12 - 15 - 18 - 15 - 13 - 12 -']
    for b in range(16):
        i = b % 8
        for s, k in enumerate(W[b % 4].split()): k != '-' and e('c', at(b, s / 16), hands.Q * .9, B + 12 + int(k), .42 if s % 8 == 0 else .3, -.5)
        if b % 4 == 0: [e('c', at(b), hands.BAR * 3.6, m, v, .1) for m, v in ((B, .8), (B + 12, .7), (B + 19, .35), (B + 23.7, .45), (B + 27.2, .3))]; e('t', at(b), .5, 60); e('r', at(b), .7)
        if b % 2 == 0: drum(b, k='x..x............')
        if i == 0: e('p', at(b), hands.BAR * 8, B, .45); e('p', at(b), hands.BAR * 8, B + 7, .25)
        if i in (2, 3): sing(b, i - 2, IN_PHRYG, B + 24, .45, .5)
        if i >= 4: tremolo(b, [(8, 0), (8, [0, 1, 0, 6][i - 4])], steps=16, side=(i % 2,), root=B, vel=.3, bass=False)
        if i == 6: sing(b, 2, IN_PHRYG, B + 24, .45, .5); growl(b, '0:14:m.oo>oh', 31, .35)


def run():
    """The boy, running. 168 beats a minute, 96 bars, tuned to B. Florida first, then Gothenburg, then something very large steps onto the road."""
    start(168, '.5 .5 0 0 0 0 -1', loud=1.5)
    V = ['>0p - 0 0 1p - 0 0 >3p - 1p - 0 0 >6t -', '>0p - 0 0 1p - 0 0 >4M - 3M - 1M - 0 0', '0 0 >1p - 0 0 >3p - 0 0 >6t - 5t - 4t -', '>5p - 3p - 1p - 0 0 >6p - 5p - 4p 3p 2p 1p']
    tremolo(0, [(8, 0), (4, 1), (4, 0)], steps=16, side=(0,), root=B, bass=False); tremolo(1, [(8, 6), (4, 5), (4, 1)], steps=16, side=(0,), root=B, bass=False)           # one guitar, then the other, then the floor
    tremolo(2, [(8, 0), (4, 1), (4, 0)], steps=16, root=B, shape='o', harm=(HALF, 2)); tremolo(3, [(4, 6), (4, 7), (4, 9), (4, 10)], steps=16, root=B, shape='o')
    drum(1, k='........x...x...', h='x...x...x...x...'); drum(2, k='x...x...x...x...', h='x...x...x...x...', x='x...............'); drum(3, .5, k='x' * 16); fill(3, .25, 16)
    for b in range(4, 20):                                          # the lesson. Something lands on every second bar
        i = b - 4; v = V[(0, 1, 0, 2, 0, 1, 0, 3)[i % 8]]
        if i in (8, 9, 12, 13): tremolo(b, [[(8, 0), (4, 3), (4, 1)], [(8, 6), (4, 5), (4, 3)], [(8, 0), (4, 8), (4, 7)], [(4, 6), (4, 5), (4, 3), (4, 1)]][i % 2 + (2 if i > 11 else 0)], steps=16, root=B, shape='p'); lull(b, i % 4 + (2 if i > 11 else 0), IN_PHRYG, root=B + 24, vel=.6, steps=16)
        else: riff(b, v, root=B)
        (feet if i % 8 in (3, 7) else bomb if i in (8, 9) else blast if i in (12, 13) else thrash)(b, **(dict(n=16) if i in (8, 9, 12, 13) else {}), x='x...............' if i % 2 == 0 else '................')
    shred(10, HALF, 0, 'threes', 16, B + 24); shred(15, HALF, 6, 'fours', 16, B + 24, tr=3, down=True); [growl(b, SAY[k], 36) for b, k in ((4, 1), (6, 2), (8, 0), (9, 3), (11, 1), (12, 0), (14, 3), (16, 2), (17, 1))]; growl(18, '0:14:m.oo>er', 33, 1.1); fill(19, .5, 16)
    [growl(b, SAY[k], 36) for b, k in ((21, 3), (23, 1), (32, 0), (34, 2), (35, 1))]
    R = ['>0p - 0 0 0 - 0 0 1p - 0 0 0 - 8p 7p', '>0p - 0 0 0 - 0 0 >6t - - 0 >5t - 4t -', '>0p - 0 0 0 - 0 0 1p - 0 0 3p - 4p 6p', '>7p - 6p - 4p - 3p - >1p 1 1 1 >0p 0 0 0']
    M = [[(8, 0), (4, 1), (4, 3)], [(8, 6), (4, 4), (4, 3)], [(8, 1), (4, 3), (4, 4)], [(4, 10), (4, 9), (4, 7), (4, 6)]]
    for b in range(20, 36):                                         # running, and the dark has voices in it
        i = b - 20
        if i < 4: riff(b, R[i], root=B); gallop(b, x='x...............' if i % 2 == 0 else '................')
        elif i < 8: tremolo(b, M[i - 4], steps=16, root=B, shape='p'); blast(b, n=16, x='x.......x.......')
        elif i < 12: riff(b, ('>0t - - 0 0 - 1p - - 0 0 - >3p - 1p -', '>0t - - 0 0 - 1p - - 0 0 - >6q - - -', '>0t - - 0 0 - 1p - - 0 0 - >3p - 1p -', '>0p - - - - - - - >0p - - - 0 0 0 0')[i - 8], root=B); slam(b, 'x..xx.x..xx.x.x.', x='x...............')
        elif i < 15: riff(b, R[(i - 12) * 2 % 4], root=B); feet(b, ride='n', x='x...............')
        else: riff(b, '>7p - - . >6p - - . 0 0 0 0 1 1 3 3', root=B); drum(b, .5, k='x...x...xxxxxxxx', x='x...x...........', s='x...x...........'); fill(b, .5, 16)
    growl(20, '0:2:h.ah 4:2:oh 8:7:er>ah', 37); growl(22, '0:3:t.ee 6:3:oh 10:5:h.ah>uh', 37); growl(24, '0:3:h.ah 4:3:er 8:7:oh>ah', 36); growl(26, '0:14:h.ah>er', 36); growl(28, '0:5:uh>oo 6:5:h.oh 12:4:er', 33); growl(30, '0:5:uh>oo 6:5:t.ah 12:4:h.oh', 33); growl(33, '0:3:h.er 4:3:ah 8:7:oh>ah', 37)
    shred(25, HALF, 3, 'sixes', 16, B + 24, tr=3); shred(27, HALF, 7, 'straight', 16, B + 24, n=12, down=True); scream(27, .75, .24, B + 43, 2); scream(29, .7, .3, B + 39, 1.5, tr=3); shred(34, MINOR, 0, 'threes', 16, B + 24, harm=(MINOR, 2))
    X = [[(8, 0), (8, 8)], [(8, 5), (4, 7), (4, 3)], [(8, 0), (4, 10), (4, 8)], [(4, 7), (4, 8), (8, 7)]]
    P = ['0 0 7n 0 0 8n 0 0 7n 0 0 5n 3n - 2n -', '8 8 15n 8 8 12n 8 8 11n 8 8 10n 8n - 7n -', '5 5 12n 5 5 8n 5 5 12n 5 5 11n 8n - 7n -', '7 7 11n 7 7 14n 7 7 13n 7 7 11n 8n - 7n -']
    for b in range(36, 52):                                         # Gothenburg: the tune, twice over, and the two guitars that carry it
        i = b - 36
        if i < 8: tremolo(b, X[i % 4], steps=16, root=B, shape='p'); lull(b, i, IN_MINOR, root=B + 24, picked=i % 4 == 3, harm=(MINOR, 2), vel=.8, steps=16); (feet if i % 4 < 2 else gallop)(b, x='x...............')
        elif i < 12: riff(b, P[i % 4], root=B); gallop(b, x='x...............' if i % 2 == 0 else '................')
        else: tremolo(b, X[i % 4], steps=16, root=B, shape='t' if i % 2 else 'p'); (bomb if i % 4 == 3 else blast)(b, n=16, x='x.......x.......')
    [growl(b, SAY[k], 36) for b, k in ((36, 0), (37, 1), (38, 2), (40, 3), (41, 0), (42, 1), (45, 2), (47, 3), (48, 1), (50, 0))]
    lead(44, [(3, 7), (1, 8), (4, 7), (2, 3), (2, 2), (4, 0)], 16, B + 24, vel=.85, vib=.45); shred(45, MINOR, 2, 'threes', 16, B + 24); lead(46, [(2, 12), (2, 11), (4, 8), (2, 7), (2, 5), (4, 3)], 16, B + 24, vel=.85, vib=.45, tr=3); shred(47, MINOR, 9, 'sixes', 16, B + 24, tr=3, down=True)
    sweep(48, [(12, 0, 'min'), (4, 7, 'maj')], 16, B + 24); sweep(49, [(12, 8, 'maj'), (4, 7, 'maj')], 16, B + 24, tr=3); sweep(50, [(8, 5, 'min'), (8, 7, 'flat')], 16, B + 24, harm=3); shred(51, MINOR, 4, 'straight', 16, B + 24, n=12, harm=(MINOR, 2)); scream(51, .75, .25, B + 46, 2); fill(51, .5, 16)
    G = ['>5t - - - - - - - - - 5 5 >6t - 5 -', '>5t - - 5 5 - >8t - - - 7t - - - 5q -', '>0t - - - - - - - - - 0 0 >1t - 0 -', '>0t - - 0 0 - >3t - - - 1t - - - 0q -']
    for b in range(52, 60):                                         # it's in the road
        i = b - 52; riff(b, G[i % 2 + (2 if i > 3 else 0)] if i not in (4, 7) else ('>0t - - - - - - - - - - - - - - -', '>0t - 0 0 1t - 0 0 >6t - 5t - >7t - - -')[i == 7], vel=1.); slam(b, ('x.......x.xx....', 'x..xx...x.x.....')[i % 2], x='x...............'); growl(b, ('0:9:h.uh>oo 10:5:oh', '0:3:er 3:3:uh 8:7:h.oh>uh')[i % 2], 30 + (i < 4) * 2, 1.15)
    fill(59, .75, 16); N = ['0 0 1n 3n 0 0 4n 6n 0 0 7n 6n 4n 3n 1n 0n', '>0p - 0 0 >6p - 0 0 >5p - 4p 3p 1p - 0 0', '3 3 4n 6n 3 3 7n 9n 3 3 10n 9n 7n 6n 4n 3n', '>0t - . . >1t - . . >3t 3 4t 4 6t 6 7t 7']
    for b in range(60, 76):                                         # every finger there is
        i = b - 60; riff(b, N[i % 4] if i < 12 or i % 4 == 3 else ('0 1n 0 3n 0 4n 0 6n 0 7n 0 9n 0 7n 6n 4n', '>6p - 6 6 >5p - 5 5 >4p - 4 4 >3p 3 1p 1', '0 0 9n 0 0 7n 0 0 6n 0 0 4n 3n 4n 3n 1n')[i % 4], root=B, harm=(HALF, 2) if i % 4 in (0, 2) and i > 7 else None)
        if i % 4 == 3: drum(b, .4, k='x...x...x.x.x.x.', s='x...x...x.x.x.x.', x='x...x...x.......'); i > 8 and fill(b, .5, 16)
        else: feet(b, ride='r' if i % 8 < 4 else 'n', x='x...............', snare='....x.......x...' if i % 4 != 2 else '....x..x..x.x...')
    for b, f in ((62, lambda b: shred(b, HALF, 2, 'sixes', 16, B + 24)), (64, lambda b: sweep(b, [(12, 0, 'dim'), (4, 1, 'dim')], 16, B + 24)), (65, lambda b: shred(b, HALF, 8, 'threes', 16, B + 24, tr=3, down=True)), (66, lambda b: sweep(b, [(12, 3, 'dim'), (4, 4, 'dim')], 16, B + 24, tr=3)), (68, lambda b: shred(b, HALF, 0, 'fours', 16, B + 24)),
                 (69, lambda b: shred(b, HALF, 4, 'fours', 16, B + 24, tr=3)), (70, lambda b: sweep(b, [(8, 0, 'dim'), (8, 6, 'dim')], 16, B + 24, harm=3)), (72, lambda b: shred(b, HALF, 1, 'skips', 16, B + 24)), (73, lambda b: shred(b, HALF, 9, 'skips', 16, B + 24, tr=3, down=True)), (74, lambda b: shred(b, HALF, 2, 'tap', 16, B + 24, harm=(HALF, 2)))): f(b)
    [growl(b, SAY[k], 36) for b, k in ((61, 0), (64, 2), (65, 1), (66, 3), (70, 0), (72, 2), (73, 3), (74, 1), (77, 0), (78, 2), (80, 1), (82, 3), (85, 0), (88, 2), (90, 1))]
    scream(67, .5, .45, B + 42, 2); scream(75, 0, .4, B + 44, 2, tr=3); growl(60, '0:3:h.ee 4:3:ah 8:7:er>ah', 37); growl(63, '0:2:t.ah 4:2:t.ah 8:7:h.er>ah', 37); growl(68, '0:3:h.oh 4:3:er 8:7:ah>ee', 37); growl(71, '0:2:t.oh 4:2:t.oh 8:7:h.oh>ah', 36)
    Y = [[(8, 0), (8, 1)], [(8, 3), (4, 4), (4, 3)], [(8, 6), (8, 7)], [(4, 9), (4, 7), (4, 6), (4, 1)], [(8, 0), (8, 1)], [(8, 8), (8, 7)], [(8, 10), (8, 9)], [(4, 1), (4, 3), (4, 6), (4, 7)]]
    for b in range(76, 92):                                         # it's right behind you
        i = b - 76; lift = 2 if i >= 8 else 0; tremolo(b, [(n, k + lift) for n, k in Y[i % 8]], steps=16, root=B, shape='p')
        (gravity if i in (7, 15) else bomb if i % 4 == 3 else lambda b, **m: blast(b, n=16, **m))(b, x='x...............' if i % 2 == 0 else 'x.......x.......'); top = B + 24 + lift
        if i % 4 < 2: lull(b, i // 4 * 2 + i % 4, IN_PHRYG, root=top, harm=(PHRYG, 2), vel=.82, steps=16)
        elif i % 8 == 2: shred(b, HALF, 2, 'threes', 16, top, harm=(HALF, 2))
        elif i % 8 == 3: sweep(b, [(8, 6, 'dim'), (8, 7, 'dim')], 16, top, harm=3)
        elif i % 8 == 6: shred(b, HALF, 4, 'sixes', 16, top, tr=3)
        else: shred(b, HALF, 3, 'straight', 16, top, n=11, harm=(HALF, 2)); scream(b, .7, .3, top + 20, 2)
    growl(76, '0:7:h.ah>oh 8:7:er>ah', 36, 1.1); growl(79, '0:3:t.ah 4:3:h.ee 8:7:oh>ah', 36, 1.1); growl(84, '0:7:h.ah>er 8:7:oh>ah', 37, 1.1); growl(87, '0:3:t.ee 4:3:h.ah 8:7:er>ah', 37, 1.1); growl(91, '0:15:h.ah>ee', 38, 1.2)
    for b, k in ((92, 8), (93, 6), (94, 1)): riff(b, f'>{k}t - - - - - - - . . 0 0 0 0 0 0', root=B, vel=1.); drum(b, .6, k='x.........xxxxxx', s='x...............', x='x...............', n='x...............'); fill(b, .625, 16)
    scream(92, 0, .5, B + 43, 1); scream(93, 0, .5, B + 41, 1, tr=3); shred(94, HALF, 9, 'straight', 16, B + 24, down=True, harm=(HALF, 2)); riff(95, '>0p - - .', root=B, vel=1.); drum(95, k='x...', s='x...', x='x...')
    fader([(0, -3), (1.9, -3), (2, 0), (51.9, 0), (52, 0)])


def towards():
    """Turned round. 84 beats a minute, 20 bars. C Phrygian, as slow and as large as it goes. Then the weapons go down and only the bass moves, from C to A flat: the same seven notes, and they're home."""
    start(84, '1 1 0 2 3 0 0', '1 1.2', 1.); Ab = 44
    L = ['>0p - - - - - 1p - >0p - - - - . 0 0', '>3p - - - 1p - - - >0p - - - - - 1p 3p', '>0p - - - - - 1p - >0p - - - 5p - 3p -', '>6t - - - 5p - - - /3p - - - /1p - - -']
    for b in range(12):
        i = b % 4; riff(b, L[i] if b != 11 else '>6t - - - 5p - - - 3p - - - - - - -', root=C, vel=1.); wash = ('x...x...x...x...' if b < 8 else 'x.......x.......')
        drum(b, k=('x.....x.x.x...x.', 'x...x.....x.x...', 'x.....x.x.x.x...', 'x...x...x...x.xx')[i], s='....x.......x...' if b > 3 else '........x.......', n=wash if b % 8 < 4 else '................', x=wash if b % 8 >= 4 else 'x...............')
        if i == 3 and b < 11: fill(b, .75, 24, (160, 125, 92, 72))
    lead(2, [(2, None), (6, 7), (2, 8), (6, 7)], 16, C + 24, vel=.8, vib=.5); lead(3, [(4, 6), (4, 5), (4, 3), (4, 1)], 16, C + 24, vel=.8, vib=.5)
    for b in (4, 5, 6, 7): lull(b, b - 4, IN_PHRYG, root=C + 24, picked=False, harm=(PHRYG, 2), vel=.85, steps=16)
    shred(7, PHRYG, 2, 'sixes', 24, C + 24, frac=.5); lead(8, [(6, 12), (2, 13), (4, 12), (2, 10), (2, 8)], 16, C + 24, vel=.85, vib=.55); shred(9, PHRYG, 4, 'threes', 24, C + 24, turn=14, harm=(PHRYG, 2)); lead(10, [(3, 15), (1, 13), (4, 12), (2, 10), (2, 8), (4, 7)], 16, C + 24, vel=.8, vib=.55); lead(11, [(8, 5), (8, 3)], 16, C + 24, vel=.7, vib=.6)
    growl(0, '2:12:m.oo>oh', 31, .9); growl(4, '0:7:oh>oo 8:7:h.oh>uh', 31, .9)
    CH = [(44, (56, 63, 68, 72)), (37, (56, 61, 65, 68)), (41, (56, 60, 65, 68)), (39, (55, 58, 63, 67))]
    for b in range(12, 16):                                         # the same notes, and somewhere else
        i = b - 12; n, ch = CH[i]; riff(b, '0p' + ' -' * 15, root=n, vel=.62 - i * .1); drum(b, k='x.......x.......' if i < 2 else 'x...............', r='o...o...o...o...' if i < 3 else '................')
        for s in range(8): e('c', at(b, s / 8), hands.Q * 1.6, ch[(0, 1, 2, 3, 2, 1, 2, 3)[s]] + 0, .34 + i * .04, -.4)
    for b in range(16, 20):
        i = b - 16; sing(b, i, IN_MAJOR, Ab + 24, .5 - i * .05); [e('c', at(b, s / 4), hands.Q * 2.2, CH[(0, 1, 0, 3)[i]][1][s % 3], .2 - i * .03, -.4) for s in range(4)]
    e('p', at(16), hands.BAR * 4, Ab + 12, .45); e('p', at(16), hands.BAR * 4, Ab + 19, .3)
    fader([(0, 0), (11, 0), (12, -2), (15, -3)])


def night():
    """Two children playing where nobody goes, in A flat. One guitar, and then the other one answers it. Then torches."""
    start(84, '1 1 0 2 4 0 0', '1 1.1'); Ab = 44; CH = [(Ab, 51, 60, 63), (49, 56, 61, 65), (41, 53, 60, 68), (39, 51, 58, 67)]
    for b in range(14):
        c = CH[b % 4]; pat = (0, 1, 2, 3, 2, 1, 2, 3) if b % 4 != 3 else (0, 1, 2, 3, 2, 3, 2, 1)
        for s in range(8): e('c', at(b, s / 8), hands.Q * 1.5, c[pat[s]], .34 if s == 0 else .27, -.45)
        sing(b, b, IN_MAJOR, Ab + 24, .52, .3)
        if b >= 4: sing(b, b, IN_MAJOR, Ab + 24, .36, -.15, up_=(MAJOR, 2)) if b >= 8 else sing(b, b, IN_MAJOR, Ab + 12, .3, -.15)            # the other one has been here the whole time
        if b in (7, 11, 13): [e('c', at(b, .5 + s / 32), hands.Q * .5, Ab + 24 + up(MAJOR, 0, (0, 1, 2, 4, 2, 4, 5, 7, 5, 7, 8, 9, 11, 9, 8, 7)[s]), .3, .5 - s / 16) for s in range(16)]   # laughing
        if b in (2, 3, 6, 7, 10, 11): drum(b, r='o.......o.......')
        if b % 4 == 0: e('p', at(b), hands.BAR * 4, Ab + 12, .3); e('p', at(b), hands.BAR * 4, Ab + 24, .15)
    for b in range(14, 20):                                         # torches: the bottom drops out, and a heart
        i = b - 14; drum(b, k='x..x....x..x....'); i % 2 == 0 and riff(b, '0' + 'nnp'[i // 2] + ' -' * 15, root=Ab - (5, 4, 5)[i // 2] - 2, vel=.55 + i * .07)
        e('c', at(b), 2.5, (79, 80, 79, 78, 79, 74)[i], .42, .3); e('c', at(b, .5), 2., (74, 71, 74, 69, 68, 67)[i], .32, -.3)
        if i % 2 == 0: e('p', at(b), hands.BAR * 2, Ab - 1, .5); e('p', at(b), hands.BAR * 2, Ab + 5 + i // 2, .35)
        if i >= 2: tremolo(b, [(16, (0, 1, 0, 6)[i - 2])], steps=16, side=(i % 2,), root=Ab - 1, vel=.25 + i * .04, bass=False)
    growl(18, '0:14:m.oo>oh', 31, .6); growl(19, '0:15:oh>ah', 33, .8)
    up6 = [[(12, 0), (12, 0)], [(12, 0), (12, 1)], [(12, -3), (12, -2)], [(12, 0), (12, 1)], [(6, 3), (6, 4), (6, 5), (6, 6)], [(6, 7), (6, 8), (6, 10), (6, 12)]]
    for b in range(20, 26):                                         # what you are, coming back a piece at a time
        i = b - 20; n = 24 if i > 1 else 12; tremolo(b, [(l * n // 24, k) for l, k in up6[i]], steps=n, root=Ab - 3 + 1, shape='o' if i < 2 else 'p', vel=.4 + i * .1)
        if i < 2: drum(b, .3, k='x...x...x...x...')
        elif i < 4: drum(b, .6, k='x.' * 8 if i == 2 else 'x' * 16, n='x...x...x...x...', s='................' if i == 2 else '........x.......')
        else: (blast if i == 4 else gravity)(b, x='x.....x.....x.....x.....')
        lull(b, i % 4, IN_MINOR if i < 3 else IN_NILE, root=Ab + 22, vel=.5 + i * .07, harm=(NILE, 2) if i > 2 else None, picked=i < 5)
    shred(25, NILE, 0, 'straight', 24, Ab + 22, harm=(NILE, 2)); growl(22, '0:14:uh>oh', 32, .8); growl(24, '0:7:h.oh>ah 8:7:er>ah', 35, 1.); growl(25, '0:15:h.ah>ee', 37, 1.2)
    fader([(0, 0), (14, 0), (19.9, -2), (20, -4), (23, 0)])


def flight():
    """The golden sky. 150 beats a minute, 64 bars, in A, tuned down to A. The moves land on the beats; the blasts run in threes against them, 24 strokes a bar, which is a blast beat at 225."""
    start(150, '.5 1 0 0 0 0 0', loud=1.5)
    # ── 0: the horns. Slow, and very large ──
    riff(0, '>0p - - - - - - - - - - - 1p - - -'); riff(1, '>0p - - - - - - - 6p - - - 5p - 4p -'); riff(2, '>0p - - - - - - - - - 0 0 1p - - -')
    for b in (0, 1, 2): drum(b, k='x.....x...x.xx..' if b else 'x...............', x='x...............', n='....x...x...x...' if b else '................', s='........x.......' if b else '................')
    for b in range(3): lull(b, b, IN_NILE, picked=b > 0, vel=.45 + b * .1)
    tremolo(3, [(6, 0), (6, 1), (6, 4), (6, 5)], shape='o'); drum(3, .9, k='x' * 24); drum(3, s='x...x...x.x.xxxx'); drum(3, x='x...............'); lull(3, 3, IN_NILE, vel=.75)
    growl(3, '6:10:h.uh>ah', 36, 1.15)

    # ── 4: up. Nile's scale, and the blast ──
    T = [[(6, 0), (3, 1), (3, 0), (6, 4), (3, 5), (3, 4)], [(6, 1), (3, 0), (3, 1), (3, 5), (3, 4), (3, 1), (3, 0)],
         [(6, 0), (3, 1), (3, 0), (6, 7), (3, 8), (3, 7)], [(3, 10), (3, 8), (3, 7), (3, 5), (3, 4), (3, 5), (3, 1), (3, 4)]]
    for b in range(4, 12):
        i = b - 4; tremolo(b, T[i % 4], shape='o' if i % 4 == 3 else 'p' if i < 4 else 'n', harm=(NILE, 2) if i >= 4 and i % 4 != 3 else None)
        (bomb if i % 4 == 3 else blast)(b, x='x...............' if i % 2 == 0 else 'x.......x.......')
        if i in (4, 5): lull(b, i, IN_NILE, vel=.72)
    shred(10, NILE, 7, 'sixes', turn=16, harm=(NILE, 2)); shred(11, NILE, 9, 'straight', n=14, down=True); scream(11, .6, .16, A + 48, 3); dive(11, .78, .2, A + 46)
    growl(4, '0:3:ah 4:3:s.ee 8:3:oh>oo 12:4:f.ah'); growl(6, '0:3:h.ah 3:3:oh>oo 6:2:h.ah 8:2:ah 10:2:f.er 12:4:t.eh>uh', 37); growl(8, '0:4:ah>ee 6:2:h.ah 8:4:t.oh 12:4:f.oh>ah'); growl(10, '0:3:h.oh>er 3:3:t.ee 6:9:er>ah', 36)
    fill(11, .5)

    # ── 12: boulders. Death: the riff limps on purpose, and every strike is a place to put your whole back ──
    B1 = '>0p - 0 0 1M - 0 0 0 4M - 3M - 0 0 0'; B2 = '>0p - 0 6t - 0 0 5t - 0 0 4p - 3p 1p -'; B3 = '0 0 0 1p - 0 0 0 4p - 0 0 3M - 2M -'; B4 = '>0p - - - 0 0 6p - 5p - 0 0 1p - 0 -'
    for b, r in zip(range(12, 20), (B1, B2, B3, B1, B4, B2, B4, B3)): riff(b, r)
    K = {B1: 'x.xxx.xxxx.x.xxx', B2: 'x.xx.xxx.xxx.xx.', B3: 'xxxx.xxxx.xxx.x.', B4: 'x...xxx.x.xxx.x.'}
    for b, r in zip(range(12, 20), (B1, B2, B3, B1, B4, B2, B4, B3)): drum(b, .35, k=K[r] if b % 4 < 3 else 'x' * 16); drum(b, s='....x.......x...' if b != 19 else '....x...x.x.xxxx', n='x...x...x...x...', x='x...............')
    # two guitars take it in turns, one on each side
    lead(16, [(2, None), (6, 7), (2, 8), (2, 7), (4, 6), (8, 3)], 24, A + 24, vel=.85, vib=.45); shred(17, HALF, 4, 'threes', tr=3, turn=14); lead(18, [(3, 15), (3, 13), (6, 12), (2, 10), (2, 9), (2, 7), (6, 6)], 24, A + 24, vel=.85, vib=.45, harm=(HALF, 2)); shred(19, HALF, 12, 'fours', down=True, n=18); scream(19, .76, .22, A + 43, 2)
    growl(12, '4:2:h.ah>oo 6:2:h.ah 8:2:ah>ee 10:2:f.er 12:4:t.uh'); growl(14, '0:2:oo 2:2:er 4:2:t.oo 6:2:h.oh>ah 8:2:t.uh 10:2:s.eh>ee 12:4:m.oh>uh', 37); growl(17, '4:3:h.ee 8:3:h.oo 12:4:h.er'); growl(19, '4:4:h.oh>er 8:7:t.ah>ah', 36)
    # In Flames and Carcass: a pedal note, and two guitars that don't agree on how sad to be
    P1 = '0 0 7n 0 0 8n 0 0 7n 0 0 3n 0 0 2n 3n'; P2 = '0 0 8n 0 0 11n 0 0 8n 0 0 7n 0 0 5n 3n'
    for b in range(20, 28):
        i = b - 20
        if i in (0, 1, 4, 5): riff(b, (P1, P2)[i % 2], harm=(MINOR, 2)); gallop(b, x='x...............' if i in (0, 4) else '................')
        elif i in (2, 6): riff(b, '>3p - 3 3 >1p - 1 1 0 0 0 6t - 5t 4t -'); drum(b, .4, k='x.xxx.xxxxxx.xx.', s='....x.......x...', n='x...x...x...x...', x='x...x...........')
        else: riff(b, '>8d 8d 7p - 6d 6d >5p - 4d 4d 3p - 2d 1d >0p -'); feet(b, ride='n', n=24, x='x...x...x.......')
        if i in (0, 1, 4, 5): lull(b, i % 4 + (4 if i > 3 else 0), IN_MINOR, picked=False, harm=(MINOR, 2), vel=.72)
    shred(22, MINOR, 7, 'sixes', tr=2); sweep(23, [(12, 0, 'min'), (12, 7, 'maj')], tr=3); shred(26, MINOR, 0, 'threes', tr=3, turn=16); sweep(27, [(12, 8, 'maj'), (12, 7, 'flat')], tr=2, harm=5)
    growl(22, '0:4:h.er 6:9:oh>ah', 36); growl(25, '0:3:ee 4:4:er>ah 12:4:t.ah'); fill(27, .625)

    # ── 28: hail. Necrophagist: arpeggios that never touch the ground ──
    N = ['0 0 1n 0 0 3n 0 0 4n 0 0 6n 7t - - 6t - - 3t - - 1t - -', '0 0 0 1p - - 0 0 0 4p - - 0 0 0 3p - - 7p - 6p - 1p -', '3 3 4n 3 3 6n 3 3 7n 3 3 9n 10t - - 9t - - 6t - - 4t - -', '>0p - - 0 0 0 >1p - - 1 1 1 >6t - - 5t - - 4t - - 3t - -']
    for b in range(28, 34):
        i = b - 28; riff(b, N[i % 4]); (blast if i % 2 == 0 else bomb)(b, x='x...........x...........' if i % 2 == 0 else 'x.......................')
    sweep(28, [(12, 0, 'dim'), (12, 1, 'dim')]); shred(29, MINOR, 0, 'threes', harm=(MINOR, 2)); sweep(30, [(12, 3, 'dim'), (12, 4, 'dim')], harm=3); shred(31, MINOR, 5, 'skips', tr=3, turn=18); sweep(32, [(12, 0, 'min'), (6, 1, 'maj'), (6, 6, 'dim')], harm=3); shred(33, HALF, 2, 'sixes', harm=(HALF, 2))
    growl(28, '0:2:h.oh 2:6:er>ah', 37); growl(30, '0:3:ah 4:4:f.oh>ah'); growl(32, '0:2:t.ah 2:2:f.uh 4:2:t.ah 8:2:t.ah 10:2:f.uh 12:4:t.ah', 36)
    # the net: everything crouches, then lets go
    riff(34, '>0t - - - - - . . >0p - 0 - 1p - - -'); drum(34, k='x.......x.x.x...', s='........x.......', n='x...x...x...x...', x='x...............'); growl(34, '0:6:oo>uh 8:7:uh>oh', 33, 1.2)
    riff(35, '>5t - - - 6t - - - >7t - - 0 0 0 0 0'); drum(35, .5, k='x...x...x..xxxxx', s='....x.......xxxx', x='x...x...x.......'); growl(35, '0:9:h.ah>ee', 41, 1.1)
    for b in range(36, 40):
        i = b - 36; riff(b, N[(i + 2) % 4] if i < 3 else '>0t - - - - - >1t - - - - - >3t - - - - - >6t - - 5t 4t 3t'); gravity(b, x='x.....x.....x.....x.....' if i % 2 else 'x...........x...........')
    shred(36, HALF, 0, 'threes', harm=(HALF, 2)); sweep(37, [(12, 6, 'dim'), (12, 7, 'dim')], harm=3); shred(38, HALF, 4, 'tap', tr=3); shred(39, HALF, 3, 'straight', n=17, harm=(HALF, 2)); scream(39, .74, .24, A + 51, 2)
    growl(36, '0:2:h.eh 2:2:ee 4:2:h.eh 6:2:ee 8:7:ah'); growl(38, '0:15:h.ah>oh', 35, 1.1); fill(39, .75)

    # ── 40: nothing is coming. C Phrygian at a crawl (Sleep): the sky opens, and something very old turns round to look ──
    LOW = ['>0p - - - - - - - - - - - - - - - - - - - 1p - - -', '>0p - - - - - - - - - - - 3p - - - - - 1p - - - - -', '>0p - - - - - - - - - - - 5p - - - 3p - 1p - - - 0p -', '>1p - - - - - - - - - - - . . . . . . 0 0 0 1 1 1']
    e('p', at(40), hands.BAR * 4, C + 12, .5); e('p', at(40), hands.BAR * 4, C + 19, .3)
    for b in range(40, 44):
        i = b - 40; riff(b, LOW[i], root=C, vel=1.); sing(b, i, IN_PHRYG, C + 24, .6, (-.35, .35)[i % 2])             # the lullaby, far off, with its light bent
        drum(b, k=['x.........x.....', 'x.....x...x.....', 'x.........x...x.', 'x...............'][i], s='........x.......' if i < 3 else '................', x='x...............', r='x...x...x...x...' if i < 3 else '................')
    growl(40, '2:13:m.oo>oh', 31, .9); growl(42, '2:12:oh>oo', 31, .9); drum(43, .7, k='.' * 15 + 'xxxxxxxxx'); fill(43, .5)

    # ── 44: the wall. Behemoth: it's a church, and it's on fire. The band gets out of the way for your shout ──
    W = [[(12, 0), (6, 1), (6, 3)], [(12, 6), (6, 5), (6, 3)], [(12, 0), (6, 8), (6, 7)], [(6, 6), (6, 5), (6, 4), (6, 1)]]
    def wall(b, i, r=0, high=True):
        tremolo(b, [(n, k + r) for n, k in W[i % 4]], shape='p', side=(0, 1)); high and tremolo(b, [(n, k + r + 12 + 3) for n, k in W[i % 4]], shape='n', side=(2,), root=A + 12, bass=False, vel=.6)
    def hush(b, r=0):  # two beats of climbing, then a hole for a voice, then the fists come down
        riff(b, f'{r}p {r} {r} {r+1}p {r} {r} {r+3}p {r+4}p .  .  .  .  >{r+6}t - {r+1}t -'); drum(b, .5, k='x.xx.xxx....x.x.', s='....x.xx....x.x.', x='x...........x...', n='............x.x.'); e('t', at(b, .5), 1., 55); e('x', at(b, .5), 1.)
    for b in range(44, 48): i = b - 44; wall(b, i); (blast if i < 2 else bomb)(b, 'r' if i < 2 else 'n', x='x.......x.......')
    growl(44, '0:4:h.ah>ee 4:2:er 6:2:ah 8:2:h.ah>ee 10:6:er>ah', 36); growl(46, '0:3:ah 4:3:h.ah 8:3:t.ee 12:4:h.oh>oh', 36)
    shred(45, NILE, 0, 'fours', tr=3, turn=20); sweep(46, [(12, 1, 'maj'), (12, 0, 'min')], tr=2); shred(47, NILE, 4, 'sixes', harm=(NILE, 2))
    hush(48); scream(49, 0, .45, A + 43, 2); shred(49, HALF, 9, 'threes', down=True, frac=.5); sweep(50, [(12, 1, 'maj'), (12, 6, 'dim')], tr=3); shred(51, HALF, 2, 'tap', harm=(HALF, 2))
    for b in range(49, 52): i = b - 48; wall(b, i, 1 if i > 1 else 0); (bomb if i % 2 else blast)(b, x='x.......x.......')
    growl(49, '0:3:oh 4:3:ah 8:7:h.er>ah', 36); growl(51, '0:3:ee 3:3:eh 6:9:h.oh>oo', 37)
    hush(52, 1); riff(53, '>0p - 0 0 0 >1p - 0 0 0 >4p - 3p - 1p -'); feet(53, n=24, x='x....x....x.....')
    riff(54, '>0t - - - - - . . >0p - 0 - 1p - - -', vel=1.); drum(54, k='x.......x.x.x...', s='........x.......', n='x...x...x...x...', x='x...............'); growl(54, '0:6:uh>oo 8:7:oh>uh', 33, 1.2)
    riff(55, '>5t - - - 6t - - - >7t - - 0 0 0 0 0'); drum(55, .5, k='x...x...x..xxxxx', s='....x.......xxxx', x='x...x...x.......'); growl(55, '0:9:h.eh>ah', 41, 1.1)
    scream(53, 0, .3, A + 46, 2, tr=3); shred(53, NILE, 11, 'straight', down=True, frac=.33, tr=3); hush(56, 3); shred(57, NILE, 0, 'straight', n=16, turn=16, harm=(NILE, 2)); scream(57, .68, .3, A + 51, 1.5); wall(57, 2, 0, False); gravity(57, x='x.......x.......'); growl(57, '0:3:f.ah 4:3:ee 8:7:er>ah', 36)
    for b, r in ((58, 0), (59, 1), (60, 3)): riff(b, f'>{r}p - {r} {r} >{r+6}t - {r} {r} >{r+1}M - {r} {r} >{r}M - {r+4}p -'); drum(b, .5, k='x.xxx.xxx.xxx.xx', s='....x.......x...', n='x...x...x...x...', x='x...x...x.......'); lull(b, b - 58, IN_NILE, root=A + 12, harm=(NILE, 2), vel=.8)
    growl(58, '4:3:oo 8:3:er 12:4:t.ah'); growl(59, '4:3:s.ah>oo 8:7:h.ah>oo', 37); growl(60, '4:3:s.oh 8:7:ah>oo', 36)
    wall(61, 3, 0, False); sweep(61, [(12, 0, 'dim'), (6, 3, 'dim'), (6, 6, 'dim')], harm=3); gravity(61, x='x...x...x...x...'); growl(61, '0:14:ah>ee', 36, 1.15)

    # ── 62: the last shout, and the whole band landing on one half step ──
    riff(62, '.  .  .  .  .  .  .  .  >0p 0 0 1p 0 0 3p 4p'); e('t', at(62), 1.1, 55); e('x', at(62), 1.); e('k', at(62), 1.); drum(62, .5, k='........x.xx.xxx', s='............x.x.', n='..............x.')
    riff(63, '>1t - - >1t - - >1t - 1t - 1t - >1p - >0p -'); drum(63, .5, k='x..x..x.x.x.xxx.', s='x..x..x.x.x.x.x.', x='x..x..x.....x.x.', n='x..x..x.x.x.....')
    riff(64, '>0p' + ' -' * 47, vel=1.); drum(64, k='x...............', x='x...............', n='x...............'); growl(63, '12:14:h.ah>uh', 33, 1.1)

    # ── the fader: back a little for the slow parts so the fast ones arrive, and nearly out of the way while you shout ──
    fader([(0, -2), (3.9, -2), (4, 0), (40.1, 0), (41, -3.5), (43.5, -3.5), (44, 0)], [(48.5, 48.75), (52.5, 52.75), (56.5, 56.75), (62, 62.5)])



def higher():
    """Two hundred beats a minute, 56 bars. It starts in A and goes up a step every eight bars, toward the light, until there isn't enough air to carry a drum."""
    start(200, '.5 1 0 0 2 0 0', loud=1.5)
    Z = [[(8, 0), (4, 1), (4, 4)], [(8, 5), (4, 4), (4, 1)], [(8, 0), (4, 8), (4, 7)], [(4, 10), (4, 8), (4, 7), (4, 5)]]
    TECH = ['0 0 1n 4n 0 0 5n 4n 0 0 8n 7n 5n 4n 1n 0n', '>0p - 0 0 >7p - 0 0 >5p - 4p - 1p - 0 0', '0 0 7n 8n 0 0 10n 8n 0 0 7n 5n 4n 5n 4n 1n', '>6t - 6 6 >5t - 5 5 >4t - 4 4 >1p 1 1 1']
    SC = [NILE, HALF, NILE, PHRYG, MINOR]; LT = [IN_NILE, IN_PHRYG, IN_NILE, IN_PHRYG, IN_MINOR]; holes = [(15.5, 16), (23, 23.5), (30.5, 31), (38, 38.5)]
    for b in range(40):
        st, i = divmod(b, 8); r = A + st * 2; top = r + 24; sc, lt = SC[st], LT[st]; ride = 11 <= b < 15 or 26 <= b < 30
        fit = (lambda k: k) if sc is NILE else (lambda k: {1: 2, 4: 3}.get(k, k)) if sc is MINOR else lambda k: {4: 3}.get(k, k)
        if i in (2, 3) and st % 2 == 0 or ride and i % 2: riff(b, TECH[i % 4], root=r, harm=(sc, 2) if i % 2 == 0 else None); feet(b, ride='n' if ride else 'r', x='x...............')
        else: tremolo(b, [(n, fit(k)) for n, k in Z[b % 4]], steps=16, root=r, shape='p' if i < 6 else 'o'); (bomb if i in (3, 7) else blast)(b, n=16, x='x...............' if b % 2 == 0 else '........x.......')
        if b % 8 == 7 and b != 23 and b != 15: fill(b, .5, 16)
        if ride: [lambda: shred(b, sc, 0, 'straight', 16, top, turn=12), lambda: sweep(b, [(8, 0, 'min'), (8, 7, 'maj')], 16, top, tr=3), lambda: shred(b, sc, 4, 'tap', 16, top, harm=(sc, 2)), lambda: (shred(b, sc, 2, 'threes', 16, top, n=10, harm=(sc, 2)), scream(b, .64, .35, top + 19, 2))][(b - 11) % 15 % 4]()   # standing on it
        elif i in (4, 5) and not any(a - .2 < b + 1 and b < z for a, z in holes): shred(b, sc, i - 4, ('sixes', 'threes')[i % 2], 16, top, tr=2 + i % 2)
        elif b not in (15, 23, 30, 38): lull(b, i, lt, root=top, harm=(sc, 2), vel=.8, steps=16, picked=i % 4 != 3)
    for a, z in holes: e('t', at(a), 1.1, 55); e('x', at(a), 1.); scream(int(z) if z % 1 == 0 else int(z) + 1, 0, .4, A + int(a // 8) * 2 + 43, 2, tr=3)
    [growl(b, SAY[k], 36 + b // 16) for b, k in ((1, 1), (2, 2), (5, 0), (6, 3), (8, 1), (11, 0), (12, 2), (14, 3), (16, 0), (18, 1), (21, 3), (24, 1), (27, 2), (28, 0), (32, 3), (34, 2), (35, 1))]
    growl(0, '0:7:h.ah>er 8:7:oh>ah', 36); growl(3, '0:3:t.ah 4:3:h.ee 8:7:er>ah', 36); growl(9, '0:4:h.oh 4:4:er 8:7:ah>oh', 37); growl(17, '0:7:h.er>ah 8:7:oh', 37); growl(20, '0:3:t.ee 4:3:ah 8:7:h.oh>ah', 37); growl(25, '0:14:h.uh>ah', 38); growl(33, '0:7:h.ah>ee 8:7:er>ah', 38); growl(36, '0:3:t.ah 4:3:ah 8:7:h.er>oh', 38)
    for b in range(40, 48):                                         # thinner
        i = b - 40; r = A + 10; v = .74 - i * .06; i % 2 == 0 and riff(b, '0p' + ' -' * 15, root=r + (0, 5, 9, 7)[i // 2] - (12 if i // 2 == 2 else 0), vel=v, bass=i < 4)
        lull(b, i, IN_MAJOR, root=r + 24, harm=(MAJOR, 2) if i < 4 else None, vel=.85 - i * .05, steps=16, picked=False); drum(b, r='o.......o.......' if i < 6 else '................', k='x...............' if i < 4 else '................', x='o...............' if i == 0 else '................')
        if i % 4 == 0: e('p', at(b), hands.BAR * 4, r + 12, .4 + i * .01); e('p', at(b), hands.BAR * 4, r + 24, .3)
    for b, k, h in ((48, 24, 31), (50, 31, 36), (52, 33, 40), (54, 31, 36)):                   # nothing left but bells, and a long way down
        for d, m, v in ((0, k, .75), (.02, k + 12, .5), (.05, h + 12, .4), (1., h, .3)): e('c', at(b, d), 4.5, A + 10 + m, v, (d * 7) % .8 - .3)
        e('p', at(b), hands.BAR * 2, A + 10 + k, .35)
    fader([(0, 0), (39.5, 0), (41, -1)], holes)


def sfx():
    """What you do, in the songs' key. One file, each sound on its own second; art/sound.py and the web game's js/song.js cut it up."""
    start(60, '1 3 0 1 0 0 0', '1 2')
    e('g', 2, 0., .55, A + 48, 1, 0, 1.5, .35, .7)                                                   # 0  parry: a harmonic that screams
    e('t', 1., 1, 95); e('n', 1., .5); e('g', 0, 1., .1, A, 1, .9, 0, 0, 0)                          # 1  block
    [e('g', s, 2., .5, m, 1, 0, 0, 0, 0) for s in (0, 1) for m in (A, A + 7, A + 12)]; e('x', 2., .7)  # 2  strike
    e('k', 3., 1.2); e('t', 3., 1.2, 60); e('t', 3.05, .8, 48)                                       # 3  being hit
    [e('c', 4. + i * .05, 1.6, A + m, .24, (i - 1.5) * .3) for i, m in enumerate((36, 43, 48, 52))]  # 4  something remembered
    e('v', 6., 1.5, 33, 1, 1); e('v', 6.01, 1.45, 40, .8, .9); e('v', 6., 1.3, 28, .9, .7)           # 6  the shout
    e('v', 9., .7, 36, .8, .3)                                                                       # 9  a growl
    [e('c', 10. + i * .06, 2.2, A + m, .36, (i - 3) * .25) for i, m in enumerate((36, 40, 43, 48, 52, 55, 60))]  # 10


SONGS = {f.__name__: (f, sec) for f, sec in ((bell, 16 * 240 / 168 + 1), (run, 96 * 240 / 168 + 4), (towards, 20 * 240 / 84 + 6), (night, 26 * 240 / 84 + 1), (flight, 64 * 1.6 + 5), (higher, 56 * 1.2 + 9), (sfx, 13))}
if __name__ == '__main__':
    out = sys.argv[1]; os.makedirs(out, exist_ok=True)
    for name in sys.argv[2:] or SONGS: f, sec = SONGS[name]; f(); open(f'{out}/{name}.events', 'w').write('\n'.join(hands.ev)); print(name, f'{sec:.3f}', len(hands.ev))
