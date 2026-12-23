# Which birds hunt other birds, how much of their food birds are, and how big a bird they take.
# usage: python3 -I predation.py <raw dir> <out dir with birds.json> <data dir>
#
# Source: raw/aviandiet/AvianDietDatabase.txt, the Avian Diet Database (github.com/hurlbertlab/dietdatabase, CC0 1.0).
# Hurlbert, A. H., Olsen, A. M., Sawyer, M. M. and Winner, P. M. 2021. The Avian Diet Database as a source of quantitative
# information on bird diets. Scientific Data 8: 260 (doi:10.1038/s41597-021-01049-9). One row per prey taxon in one diet analysis of one study.
#
# Share: for each analysis measured by items or by weight or volume, the fraction of the diet that is birds (class
# Aves), over the whole diet the analysis records; a species' share is the middle of its analyses, counted by items
# where it has any. Prey size: every bird prey named to species, weighed by its AVONET mass and by its fraction of the
# diet; the 10th, 50th and 90th percentiles, as fractions of the hunter's own mass.
#
# A hunter is a bird whose share is at least 5% and that has at least three bird prey named to species. A vertebrate
# eater (AVONET trophic niche) with no study of its own takes its genus's middle figures where two or more of the genus
# are hunters and their shares lie within 0.3 of each other (so no falcon is guessed: the genus runs from the kestrel's
# 11% to the peregrine's 100%). A bird with a share of its own but fewer than three named prey takes its genus's prey
# sizes. The source letter says which: s species, p its own share and its genus's prey sizes, g genus. Carrion eaters are left out: a
# vulture finds birds dead.
import sys, os, csv, json, statistics, collections
raw, out, dest = sys.argv[1], sys.argv[2], sys.argv[3]
bj = json.load(open(f'{out}/birds.json')); birds = bj['birds']
VERT, CARRION = bj['NICHE'].index('Vertivore'), bj['NICHE'].index('Scavenger')
mass = {b['sci'].lower(): b['mass'] for b in birds if b.get('mass')}
fam = {b['sci'].lower(): b['family'] for b in birds}
game = {b['sci'].lower(): b for b in birds}
# The database names birds as the eBird/Clements list of its year. Where a genus has moved, the same epithet in the
# same family is the same bird; these North American splits and moves need naming by hand.
BY_HAND = {'accipiter gentilis': 'astur atricapillus', 'pica pica': 'pica hudsonia', 'tyto alba': 'tyto furcata',
           'anthus spinoletta': 'anthus rubescens', 'gallinula chloropus': 'gallinula galeata'}
by_ep = collections.defaultdict(list)
for b in birds: by_ep[(b['family'], b['sci'].split()[-1].lower())].append(b['sci'].lower())
def canon(s, family=''):
    s = ' '.join(s.strip().lower().split()[:2])
    if s in game: return s
    if s in BY_HAND and BY_HAND[s] in game: return BY_HAND[s]
    c = by_ep.get((family, s.split()[-1])) if ' ' in s else None
    return c[0] if c and len(c) == 1 else s

rows = list(csv.DictReader(open(f'{raw}/aviandiet/AvianDietDatabase.txt', encoding='utf-8', errors='replace'), delimiter='\t'))
ana = collections.defaultdict(lambda: [0.0, 0.0])
prey = collections.defaultdict(list)
for r in rows:
    hunter = canon(r['Scientific_Name'], r['Family'])
    try: f = float(r['Fraction_Diet'])
    except ValueError: f = None
    if r['Diet_Type'] in ('Items', 'Wt_or_Vol') and f is not None:
        k = (hunter, r['Source'], r['Analysis_Number'], r['Diet_Type'])
        ana[k][1] += f
        if r['Prey_Class'] == 'Aves': ana[k][0] += f
    if r['Prey_Class'] == 'Aves' and r['Diet_Type'] in ('Items', 'Wt_or_Vol', 'Occurrence'):
        p = canon(r['Prey_Scientific_Name'], r['Prey_Family'])
        if ' ' in p and p in mass: prey[hunter].append((mass[p], max(f or 0, 0.001)))
per = collections.defaultdict(list)
for (h, _, _, dt), (a, t) in ana.items():
    if t > 0.5: per[h].append((a / t, dt))

def quant(v, qs):
    v = sorted(v); W = sum(w for _, w in v); acc = 0; q = {}
    for m, w in v:
        acc += w
        for t in qs:
            if t not in q and acc >= t * W: q[t] = m
    return [q[t] for t in qs]

own = {}
for h, v in per.items():
    if h not in game or h not in mass or game[h]['niche'] == CARRION: continue
    fr = [x for x, d in v if d == 'Items'] or [x for x, d in v]
    share = statistics.median(fr)
    if share < 0.05 or len(prey.get(h, [])) < 3: continue
    lo, med, hi = (m / mass[h] for m in quant(prey[h], (0.1, 0.5, 0.9)))
    own[h] = [round(share, 2), round(lo, 3), round(med, 3), round(hi, 3), len(v), 's']
gen = collections.defaultdict(list)
for h, v in own.items(): gen[h.split()[0]].append(v)
# a bird with its own share but fewer than three bird prey named to species takes its genus's prey sizes (source 'p')
for h, v in per.items():
    if h in own or h not in game or game[h]['niche'] == CARRION or not gen.get(h.split()[0]): continue
    fr = [x for x, d in v if d == 'Items'] or [x for x, d in v]
    share = statistics.median(fr)
    if share < 0.05: continue
    g = gen[h.split()[0]]
    own[h] = [round(share, 2)] + [round(statistics.median(x[i] for x in g), 3) for i in (1, 2, 3)] + [len(v), 'p']
avi = {}
for b in birds:
    s = b['sci'].lower()
    if s in own: avi[b['sci']] = own[s]; continue
    g = [v for k, v in own.items() if k.split()[0] == s.split()[0] and v[5] == 's']
    if b['niche'] == VERT and g and len(g) >= 2 and max(x[0] for x in g) - min(x[0] for x in g) <= 0.3:
        avi[b['sci']] = [round(statistics.median(x[i] for x in g), 3 if i else 2) for i in range(4)] + [0, 'g']
srcs = collections.Counter(v[5] for v in avi.values())
print('hunters', len(avi), dict(srcs))
for k, v in sorted(avi.items(), key=lambda kv: -kv[1][0])[:60]: print(' ', k, v)
json.dump({'about': 'Birds that hunt birds: [share of the diet that is birds, prey mass at the 10th, 50th and 90th percentile as a '
           'fraction of the hunter\'s mass, number of diet analyses, source s species or g genus]. Built by data/predation.py from the '
           'Avian Diet Database (Hurlbert et al. 2021, Scientific Data 8:260, CC0).', 'avi': avi},
          open(os.path.join(dest, 'predation.json'), 'w'), indent=0)
