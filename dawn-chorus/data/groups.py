# The size of the group each bird is seen in, by season, from the eBird counts ebird_counts.py fetched.
#   python3 -I groups.py raw/counts out/birds.json groups.json
# Each row: scientific name -> [June median, September median, January median, the larger of September's and January's
# 90th percentile, how many counts in all, source]. Source m: measured, from at least MIN counts in each month used;
# g: too few counts, so the median of its genus's measured birds; f: of its family's. A month with too few counts takes
# the bird's own other months before its relatives'.
import sys, json, glob, statistics
cdir, birds_json, dst = sys.argv[1:4]
MIN = 15
birds = json.load(open(birds_json))['birds']
def q(v, p): v = sorted(v); return v[min(len(v) - 1, int(len(v) * p))]
own = {}
for f in glob.glob(cdir + '/*.json'):
    x = json.load(open(f)); m = {}
    for k in ('6', '9', '1'):
        d = x.get(k)
        if d and len(d['counts']) >= MIN: m[k] = d['counts']
    if m: own[x['sci']] = m
def row(m):
    med = {k: round(statistics.median(v) * 2) / 2 for k, v in m.items()}
    have = list(med.values()); fill = statistics.median(have)
    j, s, w = (med.get(k, fill) for k in ('6', '9', '1'))
    if '6' not in med: j = min(have)                       # no June counts: nesting is the smallest group it has
    big = max([q(m[k], 0.9) for k in ('9', '1') if k in m] or [q(v, 0.9) for v in m.values()])
    return [j, s, w, big, sum(len(v) for v in m.values())]
out, by_g, by_f = {}, {}, {}
for b in birds:
    if b['sci'] in own:
        r = row(own[b['sci']]); out[b['sci']] = r + ['m']
        by_g.setdefault(b['sci'].split(' ')[0], []).append(r); by_f.setdefault(b['family'], []).append(r)
def kin(rs): return [round(statistics.median(r[i] for r in rs) * 2) / 2 for i in range(4)] + [0]
miss = {'g': 0, 'f': 0, 'none': 0}
for b in birds:
    if b['sci'] in out: continue
    g, f = by_g.get(b['sci'].split(' ')[0]), by_f.get(b['family'])
    if g: out[b['sci']] = kin(g) + ['g']; miss['g'] += 1
    elif f: out[b['sci']] = kin(f) + ['f']; miss['f'] += 1
    else: miss['none'] += 1
json.dump({'about': 'Group size by season, from eBird checklist counts (eBird Observation Dataset, Cornell Lab of Ornithology, via GBIF, CC BY 4.0). '
           'Each row: [June median, September median, January median, larger 90th percentile of September and January, counts used, source: '
           'm measured, g its genus, f its family]. Written by data/groups.py.', 'birds': out}, open(dst, 'w'), separators=(',', ':'))
print('measured', sum(1 for r in out.values() if r[5] == 'm'), miss)
