# Groups the other birds' song files into shared files, because one artifact may hold no more than 512 files and there are
# 1,483 birds. Birds that share squares share a file, so a place fetches few files it has no use for: greedy merging of
# the two groups whose square sets overlap most (Jaccard), neighbours along a Hilbert curve of their centres, with a cap on
# a file's size. 280 files cost a place about 1.8 times the bytes of one file a bird (8.3 MB in place of 5.5, on average).
#   python3 -I song_buckets.py <rosters.json from song_rosters.mjs> <more meta dir> <more bin dir> <N> <out: song-buckets.json>
import sys, os, json, glob, heapq, collections
import numpy as np
rosters = json.load(open(sys.argv[1])); mdir, bdir, N, out = sys.argv[2], sys.argv[3], int(sys.argv[4]), sys.argv[5]
size = {}
for f in glob.glob(f'{mdir}/*.json'):
    m = json.load(open(f)); p = f"{bdir}/{m['id']}.bin"
    if m['takes'] and os.path.exists(p): size[m['sci']] = os.path.getsize(p)
sq = collections.defaultdict(set)
for i, (y, x, ss) in enumerate(rosters):
    for s in ss:
        if s in size: sq[s].add(i)
birds = sorted(size)
for s in birds:
    if not sq[s]: sq[s] = {-1}                                  # on no square's list: grouped with whatever is near the end
cen = {s: (np.mean([rosters[i][0] for i in sq[s] if i >= 0] or [0]), np.mean([rosters[i][1] for i in sq[s] if i >= 0] or [0])) for s in birds}
def hilbert(x, y, n=1024):
    d, s = 0, n // 2
    while s > 0:
        rx, ry = int(x & s > 0), int(y & s > 0); d += s * s * ((3 * rx) ^ ry)
        if ry == 0:
            if rx == 1: x, y = s - 1 - x, s - 1 - y
            x, y = y, x
        s //= 2
    return d
h = {s: hilbert(int((cen[s][1] + 180) / 360 * 1023), int((cen[s][0] + 10) / 100 * 1023)) for s in birds}
cap = 1.25 * sum(size.values()) / N
cl = {k: [s] for k, s in enumerate(sorted(birds, key=lambda s: (h[s], s)))}
cs = {k: set(sq[v[0]]) for k, v in cl.items()}; cb = {k: size[v[0]] for k, v in cl.items()}
jac = lambda a, b: len(cs[a] & cs[b]) / len(cs[a] | cs[b])
H = [(-jac(i, j), i, j) for i in cl for j in range(i + 1, min(i + 60, len(cl)))]
heapq.heapify(H)
while len(cl) > N and H:
    v, i, j = heapq.heappop(H)
    if i not in cl or j not in cl: continue
    if -v != jac(i, j): heapq.heappush(H, (-jac(i, j), i, j)); continue
    if cb[i] + cb[j] > cap: continue
    cl[i] += cl.pop(j); cs[i] |= cs.pop(j); cb[i] += cb.pop(j)
    for k in cl:
        if k != i and abs(k - i) < 120: heapq.heappush(H, (-jac(i, k), min(i, k), max(i, k)))
json.dump([sorted(cl[k]) for k in sorted(cl)], open(out, 'w'), indent=0)
print(len(cl), 'files for', len(birds), 'birds; largest', round(max(cb.values()) / 1e3), 'KB')
