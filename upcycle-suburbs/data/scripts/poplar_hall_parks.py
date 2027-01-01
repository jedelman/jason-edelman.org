"""Where would new parks put every Poplar Hall home within ten minutes' walk of one? Measured along the streets.

The week's test (reach/) takes the straight line and adds 30% for corners. That's fair across a region and wrong beside a creek:
by that rule one new park does it, and its best spot is in the water. So this walks the City's streets from each home's door,
at 1.34 m a second, and takes only spots that stand on dry ground inside the neighborhood, on a street people can reach.
Homes are the City's building outlines on lots its assessor calls homes. A park counts from any street that touches it.
Left out: footpaths and cut-throughs the street layer doesn't have, and whether any lot is empty, for sale or wanted.

    python3 scripts/poplar_hall_parks.py   # from data/, about 15 seconds; writes output/poplar_hall_parks.json
"""
import json, math
import numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components, dijkstra
from scipy.spatial import cKDTree
from shapely.geometry import Point

WALK = 600 * 1.34  # meters in ten minutes


class Streets:
    """The street layer as somewhere to walk: a point every 20 meters or so, joined along the centerlines."""
    def __init__(self, lines):
        ids, pts, I, J, W = {}, [], [], [], []
        def at(p):
            k = (round(p[0] * 2), round(p[1] * 2))
            if k not in ids: ids[k] = len(pts); pts.append(p)
            return ids[k]
        for l in lines:
            c = list(l.coords)
            for a, b in zip(c, c[1:]):
                n = max(1, int(math.dist(a, b) // 20)); q = [(a[0] + (b[0] - a[0]) * t / n, a[1] + (b[1] - a[1]) * t / n) for t in range(n + 1)]
                for u, v in zip(q, q[1:]): I.append(at(u)); J.append(at(v)); W.append(math.dist(u, v))
        self.net = coo_matrix((W, (I, J)), (len(pts), len(pts))).tocsr(); lab = connected_components(self.net, directed=False)[1]
        self.on = np.flatnonzero(lab == np.argmax(np.bincount(lab))); self.pts = np.array(pts); self.tree = cKDTree(self.pts[self.on])

    def doors(self, homes):
        d, i = self.tree.query(homes); return d, self.on[i]

    def walk(self, starts, homes, nearest=False):
        """Meters along the streets from each start (a street point) to each home."""
        d, i = self.doors(homes); D = dijkstra(self.net, directed=False, indices=starts, limit=WALK * 2, min_only=nearest); return (D[i] if nearest else D[:, i]) + d

    def touching(self, park, far=45):
        return [int(i) for i in self.on if park.distance(Point(self.pts[i])) < far]


def today(S, parks, homes):
    """Meters from each home to the nearest park there is."""
    g = np.full(len(homes), np.inf)
    for p in parks:
        ways = S.touching(p)
        if ways: g = np.minimum(g, S.walk(ways, homes, True) + 15)
    return g


def choose(S, homes, short, league, water):
    """The one spot, and the two, that bring the most of the homes now short of a park within ten minutes."""
    wet = water.buffer(25); c = np.array([i for i in S.on if league.contains(Point(S.pts[i])) and not wet.contains(Point(S.pts[i]))])
    D = S.walk(c, homes)[:, short]; R = (D <= WALK).astype(np.int32); n = R.sum(1); both = n[:, None] + n[None] - R @ R.T
    near = np.argwhere(both == both.max()); a, b = min(near, key=lambda q: np.minimum(D[q[0]], D[q[1]]).mean())  # the most homes, then the shortest walk
    one = int(np.argmax(n)); return dict(one=(S.pts[c[one]], int(n[one])), two=(S.pts[c[a]], S.pts[c[b]], int(both[a, b])), as_good=int((both >= both.max() * .97).sum() // 2))


if __name__ == "__main__":
    import front_page as F
    league, parks, water, homes, lines = F.neighborhood(); xy = np.array([(p.representative_point().x, p.representative_point().y) for p in homes]); S = Streets(lines); g = today(S, parks, xy); short = g > WALK
    q = choose(S, xy, short, league, water); ll = lambda p: dict(lat=round(F.LAT + p[1] / F.K, 5), lon=round(F.LON + p[0] / (F.K * F.KX), 5))
    out = dict(what="Poplar Hall's home buildings within ten minutes' walk of a park, along the streets. See poplar_hall_parks.py.", homes=len(homes), near_a_park_today=int((~short).sum()), short_of_one=int(short.sum()),
               one_new_park=dict(**ll(q["one"][0]), reaches=q["one"][1]), two_new_parks=dict(spots=[ll(q["two"][0]), ll(q["two"][1])], reach=q["two"][2], pairs_nearly_as_good=q["as_good"]))
    left = short.copy(); left[short] = S.walk([int(S.on[S.tree.query(p)[1]]) for p in q["two"][:2]], xy[short], True) > WALK  # some of these back onto the park there is, with no street between
    out["left_over"] = dict(homes=int(left.sum()), within_170_m_of_todays_park=int(sum(min(p.distance(Point(h)) for p in parks) <= 170 for h in xy[left])))
    json.dump(out, open("output/poplar_hall_parks.json", "w"), indent=1); print(json.dumps(out, indent=1))
