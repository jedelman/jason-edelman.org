"""Sample plans for car-free Ghent's three patterns, drawn to scale as SVG for patterns/.

Each is a sample, not a permit set: one lot, the pattern on it, dimensions in feet. Two drawings each: plan-*.svg, the lot
with the ground floor drawn in, and inside-*.svg, the floor plans and a section. The forms are the car-free Ghent model's
(upcycle-suburbs/README.md):
  house  a 37 x 119 ft lot, the median HC-G2 detached-house lot's frontage and depth (explorer/data/ghent.json, 136
         lots); a house of 1,076 sq ft on two floors (20 x 27 ft) and an accessory home of 538 sq ft on one floor
         (20 x 27 ft), Norfolk's limit of half the house; the porch is ours
  court  the cottage court of upcycle-suburbs/data/scripts/cottage_courts.py "with yards": 12 cottages of 1,076 sq ft
         on two floors (20 x 27 ft), 6 ft apart, 5 ft from the lot line, 10 ft yards, a 20 ft courtyard, on a
         104 x 160 ft lot (Oregon's model code for cottage clusters, used as a yardstick)
  five   five floors around a courtyard on a one-acre lot (209 x 209 ft), 33 ft (10 m) deep, half the ground built.
         Homes open off galleries round the courtyard that join two stairs, because Virginia's code allows a single
         stair only up to three storeys (Table 1006.3.4(1); RD845, 2024). The homes, shops and shared rooms are counted
         from the drawing's own layout (five_layout), measured inside their walls; the galleries aren't counted.
The front setback, the gaps, the rooms and the furniture are ours, not Norfolk's; the page says what needs checking.

Run from ghent-streets/: python3 data/scripts/pattern_plans.py   (writes patterns/{plan,inside}-{house,court,five}.svg
and patterns/plans.json, the figures the page quotes)
"""
import json, math, os

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "..", "..", "patterns")
INK, GOLD, NEW, YARD, LAWN, PAVE, PAPER = "#1a1714", "#8a5f1c", "#c97650", "#b7c49d", "#c9d3ac", "#e2d7bf", "#f3ede0"
FLOOR, WET, WOOD, GLASS, TREE = "#fbf8f1", "#dfe6e4", "#e9d9bd", "#7d97a0", "#8fa571"
MONO = "DM Mono, ui-monospace, SFMono-Regular, Menlo, monospace"
ACRE, SF = 43560, 1076


class Sheet:
    """Feet in, pixels out. x runs right and y up the page; place() moves and turns what's drawn after it."""

    def __init__(self, W, H, title):
        self.W, self.H, self.title, self.el = W, H, title, []
        self.frame(0, H, 1)

    def frame(self, x_px, y_px, k):
        """Put the origin at a pixel, with y going up, at k px a foot."""
        self.x0, self.y0, self.k = x_px, y_px, k
        self.place()

    def place(self, x=0, y=0, turn=0, flip=False):
        """Local feet to the frame: flip left-right about x = 0, turn by quarter turns anticlockwise, then move."""
        self.t = (x, y, turn % 4, flip)
        return self

    def P(self, x, y):
        ox, oy, q, f = self.t
        if f: x = -x
        for _ in range(q): x, y = -y, x
        return self.x0 + (x + ox) * self.k, self.y0 - (y + oy) * self.k

    def poly(self, pts, fill="none", stroke="none", sw=0, close=True, dash=None, extra=""):
        d = " ".join(f"{a:.1f},{b:.1f}" for a, b in (self.P(*p) for p in pts))
        da = f' stroke-dasharray="{dash}"' if dash else ""
        st = f' stroke="{stroke}" stroke-width="{sw}"' if sw else ""
        self.el.append(f'<{"polygon" if close else "polyline"} points="{d}" fill="{fill}"{st}{da}{extra}/>')

    def rect(self, x, y, w, d, fill="none", stroke="none", sw=0, dash=None):
        self.poly([(x, y), (x + w, y), (x + w, y + d), (x, y + d)], fill, stroke, sw, dash=dash)

    def line(self, x0, y0, x1, y1, sw=0.7, color=INK, dash=None):
        self.poly([(x0, y0), (x1, y1)], "none", color, sw, close=False, dash=dash)

    def circle(self, x, y, r, fill="none", stroke="none", sw=0, op=1):
        a, b = self.P(x, y)
        st = f' stroke="{stroke}" stroke-width="{sw}"' if sw else ""
        self.el.append(f'<circle cx="{a:.1f}" cy="{b:.1f}" r="{r * self.k:.1f}" fill="{fill}"{st}{f" opacity=%s" % chr(34) + str(op) + chr(34) if op != 1 else ""}/>')

    def text(self, x, y, s, size=10, anchor="middle", color=INK, weight=400, rot=0, halo=False):
        a, b = self.P(x, y)
        r = f' transform="rotate({rot} {a:.1f} {b:.1f})"' if rot else ""
        h = f' paint-order="stroke" stroke="{FLOOR}" stroke-width="3"' if halo else ""
        lines = s.split("\n")
        for i, ln in enumerate(lines):
            dy = (i - (len(lines) - 1) / 2) * size * 1.25
            self.el.append(f'<text x="{a:.1f}" y="{b + dy + size * 0.35:.1f}" font-family="{MONO}" font-size="{size}" text-anchor="{anchor}" '
                           f'fill="{color}" font-weight="{weight}"{h}{r}>{ln}</text>')

    def dim(self, x0, y0, x1, y1, label, off=0, size=10):
        """A dimension line between two points, offset in px at right angles, with ticks."""
        (a, b), (c, d) = self.P(x0, y0), self.P(x1, y1)
        flat = abs(d - b) < 1e-6
        if flat: b = d = b + off
        else: a = c = a + off
        self.el.append(f'<path d="M{a:.1f} {b:.1f}L{c:.1f} {d:.1f}' + "".join(f'M{p - 4:.1f} {q + 4:.1f}l8 -8' for p, q in ((a, b), (c, d))) + f'" stroke="{GOLD}" stroke-width="1.1" fill="none"/>')
        m, n = (a + c) / 2, (b + d) / 2
        r = "" if flat else f' transform="rotate(-90 {m - 6:.1f} {n:.1f})"'
        self.el.append(f'<text x="{m if flat else m - 6:.1f}" y="{n - 6 if flat else n:.1f}" font-family="{MONO}" font-size="{size}" text-anchor="middle" fill="{GOLD}"{r}>{label}</text>')

    # ── building parts, in local feet ──
    def walls(self, segs, t=0.5, butt=False):
        """Solid walls along the segments [(x0, y0, x1, y1), …], t thick, their ends squared off (or cut at the point)."""
        for x0, y0, x1, y1 in segs:
            e, f = (0 if butt and abs(y1 - y0) < 1e-6 else t / 2), (0 if butt and abs(x1 - x0) < 1e-6 else t / 2)
            a, b, c, d = min(x0, x1) - e, min(y0, y1) - f, max(x0, x1) + e, max(y0, y1) + f
            self.rect(a, b, c - a, d - b, INK)

    def gap(self, x0, y0, x1, y1, t, fill):
        a, b, c, d = min(x0, x1), min(y0, y1), max(x0, x1), max(y0, y1)
        if c - a < 1e-6: a, c = a - t / 2 - 0.03, c + t / 2 + 0.03
        else: b, d = b - t / 2 - 0.03, d + t / 2 + 0.03
        self.rect(a, b, c - a, d - b, fill)

    def window(self, x0, y0, x1, y1, t=0.7):
        self.gap(x0, y0, x1, y1, t, "#fff")
        for o in (-0.42, 0, 0.42):
            dx, dy = (o * t, 0) if abs(x1 - x0) < 1e-6 else (0, o * t)
            self.line(x0 + dx, y0 + dy, x1 + dx, y1 + dy, 0.6 if o else 0.9, INK if o else GLASS)

    def door(self, x0, y0, x1, y1, side=1, t=0.5, leaf=True):
        """An opening from (x0, y0), the hinge, to (x1, y1); the leaf stands open to one side."""
        self.gap(x0, y0, x1, y1, t, FLOOR)
        if not leaf: return
        dx, dy = x1 - x0, y1 - y0
        ex, ey = x0 - dy * side, y0 + dx * side
        (a, b), (c, d), r = self.P(ex, ey), self.P(x1, y1), math.hypot(dx, dy) * self.k
        h = self.P(x0, y0)
        sweep = 1 if (a - h[0]) * (d - h[1]) - (b - h[1]) * (c - h[0]) > 0 else 0
        self.el.append(f'<path d="M{h[0]:.1f} {h[1]:.1f}L{a:.1f} {b:.1f}" stroke="{INK}" stroke-width="1.1" fill="none"/>'
                       f'<path d="M{a:.1f} {b:.1f}A{r:.1f} {r:.1f} 0 0 {sweep} {c:.1f} {d:.1f}" stroke="{INK}" stroke-width="0.5" fill="none"/>')

    def stair(self, x, y, w, d, n, up="n", label=True):
        """n treads in a w by d run, climbing toward up ('n' or 's')."""
        self.rect(x, y, w, d, FLOOR, INK, 0.5)
        for i in range(1, n): self.line(x, y + d * i / n, x + w, y + d * i / n, 0.5)
        a, b = (y + 0.7, y + d - 0.7) if up == "n" else (y + d - 0.7, y + 0.7)
        s = 1 if up == "n" else -1
        self.line(x + w / 2, a, x + w / 2, b, 0.8)
        self.poly([(x + w / 2 - 0.5, b - s), (x + w / 2, b), (x + w / 2 + 0.5, b - s)], "none", INK, 0.8, close=False)

    def thin(self, x, y, w, d, fill="none"): self.rect(x, y, w, d, fill, "#6d6353", 0.6)

    def bed(self, x, y, w=5, d=6.6, head="n"):
        self.thin(x, y, w, d, "#fff")
        a, h = (y + d - 1.8, 1.3) if head == "n" else (y + 0.5, 1.3)
        if w > 4: self.thin(x + 0.4, a, w / 2 - 0.6, h); self.thin(x + w / 2 + 0.2, a, w / 2 - 0.6, h)
        else: self.thin(x + 0.5, a, w - 1, h)

    def table(self, x, y, w, d, seats=2):
        for i in range(seats):
            c = x + w * (i + 0.5) / seats
            self.thin(c - 0.7, y - 1.2, 1.4, 1.4); self.thin(c - 0.7, y + d - 0.2, 1.4, 1.4)
        self.thin(x, y, w, d, WOOD)

    def sofa(self, x, y, w, d, back="n"):
        self.thin(x, y, w, d, "#fff")
        if back == "n": self.thin(x, y + d - 0.8, w, 0.8)
        elif back == "s": self.thin(x, y, w, 0.8)
        elif back == "w": self.thin(x, y, 0.8, d)
        else: self.thin(x + w - 0.8, y, 0.8, d)

    def tree(self, x, y, r):
        self.circle(x, y, r, TREE, "#6f8653", 0.7, 0.85)
        self.circle(x, y, 0.45, "#5a4636")

    def bike(self, x, y, turn=False):
        for o in (0, 3.4): self.circle(x + (0 if turn else o), y + (o if turn else 0), 1.0, "none", INK, 0.6)
        if turn: self.line(x, y, x, y + 3.4, 0.7)
        else: self.line(x, y, x + 3.4, y, 0.7)

    def person(self, x, y, h=5.6):
        """Someone standing, for scale, in a section."""
        self.circle(x, y + h - 0.45, 0.45, INK)
        self.poly([(x - 0.75, y + h * 0.82), (x + 0.75, y + h * 0.82), (x + 0.5, y + h * 0.45), (x + 0.45, y), (x + 0.08, y), (x, y + h * 0.4), (x - 0.08, y), (x - 0.45, y), (x - 0.5, y + h * 0.45)], INK)

    def street(self, x0, x1, label):
        """The street below y = 0 in the frame."""
        self.place()
        (a, b), (c, _) = self.P(x0, 0), self.P(x1, 0)
        self.el.append(f'<rect x="{a - 30:.1f}" y="{b + 12:.1f}" width="{c - a + 60:.1f}" height="26" fill="{PAVE}"/>'
                       f'<text x="{(a + c) / 2:.1f}" y="{b + 29:.1f}" font-family="{MONO}" font-size="10" text-anchor="middle" fill="{INK}" letter-spacing="1.2">{label}</text>')

    def scale(self, x_px, y_px, ft):
        L = ft * self.k
        self.el.append(f'<path d="M{x_px} {y_px}h{L:.1f}M{x_px} {y_px - 4}v8M{x_px + L:.1f} {y_px - 4}v8" stroke="{INK}" stroke-width="1.5" fill="none"/>'
                       f'<text x="{x_px + L + 8:.1f}" y="{y_px + 4}" font-family="{MONO}" font-size="10" fill="{INK}">{ft} ft</text>')

    def caption(self, x_px, y_px, s, size=11):
        self.el.append(f'<text x="{x_px}" y="{y_px}" font-family="{MONO}" font-size="{size}" fill="{INK}" font-weight="500" letter-spacing="0.6">{s}</text>')

    def svg(self, desc):
        return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {self.W} {self.H}" width="{self.W}" height="{self.H}" role="img" '
                f'aria-labelledby="t d"><title id="t">{self.title}</title><desc id="d">{desc}</desc>'
                f'<rect width="100%" height="100%" fill="{PAPER}"/>' + "".join(self.el) + "</svg>\n")


# ── the homes, front at y = 0 and the door on it ──
def shell(S, w, d, t=0.6):
    S.rect(0, 0, w, d, FLOOR)
    h = t / 2
    S.walls([(h, h, w - h, h), (h, d - h, w - h, d - h), (h, h, h, d - h), (w - h, h, w - h, d - h)], t)


def house_ground(S, names=False, furnish=True):
    """20 x 27 ft: a living room at the front, the kitchen and table at the back, the stair along one side."""
    shell(S, 20, 27)
    S.rect(14.6, 21.2, 4.8, 5.2, WET)
    S.walls([(14.4, 21, 19.4, 21), (14.4, 21, 14.4, 26.4)], 0.35)
    S.stair(16.2, 9.4, 3.2, 10.8, 13)
    S.walls([(16.05, 12.5, 16.05, 20.2)], 0.35)
    S.door(16.2, 0.3, 19.2, 0.3, 1, 0.6); S.door(14.4, 21.4, 14.4, 23.8, 1, 0.35); S.door(8.8, 26.7, 11.8, 26.7, -1, 0.6)
    S.window(3, 0.3, 11, 0.3, 0.6); S.window(2.4, 26.7, 7.4, 26.7, 0.6); S.window(0.3, 5, 0.3, 9, 0.6); S.window(0.3, 16, 0.3, 20, 0.6)
    if furnish:
        S.sofa(1, 3.6, 3, 7, "w"); S.thin(5.4, 5.6, 2, 3); S.thin(12.6, 4.4, 1.3, 5)
        S.table(5, 14.4, 6, 3, 3)
        S.thin(0.6, 21.6, 2, 4.8, "#fff"); S.thin(0.6, 24.4, 8, 2, "#fff"); S.circle(4.4, 25.4, 0.55, "none", "#6d6353", 0.6)
        S.thin(17.3, 24.6, 1.7, 1.8, "#fff"); S.thin(17.4, 21.4, 1.7, 1.3, "#fff")
    if names:
        S.text(9, 11.6, "LIVING", 9); S.text(8.2, 20.4, "KITCHEN", 9); S.text(17.8, 6.4, "HALL", 8)


def house_upper(S, names=False):
    """Two bedrooms and a bath; the stair lands at the back."""
    shell(S, 20, 27)
    S.rect(0.6, 11.4, 7.9, 5.3, WET)
    S.stair(16.2, 9.4, 3.2, 10.8, 13)
    S.walls([(0.6, 11.2, 16, 11.2), (16.05, 0.6, 16.05, 9.2), (16.05, 9.2, 19.4, 9.2), (0.6, 16.9, 12.7, 16.9), (8.7, 11.2, 8.7, 16.9), (12.7, 11.2, 12.7, 26.4), (12.7, 23.4, 19.4, 23.4)], 0.35)
    S.door(13, 11.2, 15.6, 11.2, -1, 0.35); S.door(12.7, 17.4, 12.7, 20, 1, 0.35); S.door(12.7, 12.4, 12.7, 14.8, 1, 0.35, False); S.door(8.7, 12.4, 8.7, 14.8, 1, 0.35)
    S.door(16.05, 5.2, 16.05, 8.6, 1, 0.35, False); S.door(14, 23.4, 16.6, 23.4, 1, 0.35)
    S.window(3, 0.3, 7, 0.3, 0.6); S.window(9.6, 0.3, 13.6, 0.3, 0.6); S.window(4, 26.7, 9, 26.7, 0.6); S.window(0.3, 13, 0.3, 15.4, 0.6); S.window(0.3, 3.8, 0.3, 7.4, 0.6); S.window(19.7, 21, 19.7, 23, 0.6)
    S.bed(5.6, 3.9, 5, 6.8); S.bed(2, 19.4, 5, 6.6)
    S.thin(0.8, 11.6, 2.5, 4.9, "#fff"); S.thin(4.3, 11.6, 1.6, 2, "#fff"); S.thin(6.6, 11.6, 1.8, 1.4, "#fff"); S.thin(17.2, 23.8, 2.2, 2.4, "#fff")
    if names:
        S.text(3, 8.8, "BED", 9); S.text(9.6, 19.2, "BED", 9); S.text(6.4, 15.4, "BATH", 8); S.text(14.4, 15.6, "HALL", 8, rot=-90); S.text(17.8, 4.4, "CLOSET", 7, rot=-90)


def accessory(S, names=False):
    """20 x 27 ft on one floor: one room to live and cook in at the front, a bedroom and bath behind."""
    shell(S, 20, 27)
    S.rect(12.4, 14.2, 7, 6.6, WET)
    S.walls([(0.6, 14, 19.4, 14), (12.2, 14, 12.2, 26.4), (12.2, 21, 19.4, 21)], 0.35)
    S.door(14.6, 0.3, 17.6, 0.3, 1, 0.6); S.door(8.8, 14, 11.6, 14, 1, 0.35); S.door(13, 14, 15.6, 14, 1, 0.35); S.door(12.2, 22, 12.2, 25.4, 1, 0.35, False)
    S.window(3.4, 0.3, 9.4, 0.3, 0.6); S.window(3, 26.7, 8.6, 26.7, 0.6); S.window(0.3, 4.6, 0.3, 8.6, 0.6); S.window(19.7, 16, 19.7, 18.4, 0.6); S.window(0.3, 18.4, 0.3, 22, 0.6)
    S.sofa(1, 3, 3, 6.4, "w"); S.table(6.4, 7, 4, 2.8, 2); S.thin(17.4, 5, 2, 8.4, "#fff"); S.circle(18.4, 7.4, 0.5, "none", "#6d6353", 0.6)
    S.bed(2.4, 19.4, 5, 6.6); S.thin(16.9, 14.6, 2.4, 5, "#fff"); S.thin(13, 18.7, 1.7, 1.9, "#fff")
    if names: S.text(9.4, 11.9, "LIVING", 9); S.text(6.4, 17.4, "BED", 9); S.text(15, 17.4, "BATH", 8); S.text(15.8, 23.7, "STORE", 8)


def stoop(S, x, w=8, d=5):
    S.rect(x - w / 2, -d, w, d, WOOD, INK, 0.7)
    S.rect(x - 2, -d - 1.8, 4, 1.8, PAVE, INK, 0.6)
    S.line(x - 2, -d - 0.9, x + 2, -d - 0.9, 0.5)
    for q in (x - w / 2 + 0.4, x + w / 2 - 0.4): S.rect(q - 0.3, -d + 0.1, 0.6, 0.6, INK)


# ── sheets ──
def plan_house():
    W, D, FRONT, REAR = 37, 119, 15, 5
    S = Sheet(452, 760, "Sample plan: a house and its accessory home on a Ghent house lot")
    S.frame(118, 676, 5.05)
    S.rect(0, 0, W, D, YARD, INK, 1.4, "7 4")
    hx, ay = (W - 20) / 2, D - REAR - 27
    S.rect(W - 6.6, 0, 3.6, ay - 6, PAVE); S.rect(hx + 13, ay - 6, W - 3 - hx - 13, 3.6, PAVE); S.rect(hx + 15.6, 0, 4.2, 8, PAVE)
    S.rect(hx, FRONT - 7, 20, 7, WOOD, INK, 0.9)                                      # the porch
    S.rect(hx + 15.4, FRONT - 9, 4.4, 2, PAVE, INK, 0.6); S.line(hx + 15.4, FRONT - 8, hx + 19.8, FRONT - 8, 0.5)
    for x in (0.4, 7.5, 14.6, 19.6): S.rect(hx + x - 0.35, FRONT - 6.9, 0.7, 0.7, INK)
    S.thin(hx + 2, FRONT - 4.6, 2, 2, "#fff"); S.thin(hx + 6, FRONT - 4.6, 2, 2, "#fff")
    S.place(hx, FRONT); house_ground(S)
    S.place(hx, ay); stoop(S, 16.1, 7, 4); accessory(S)
    S.place()
    S.tree(8.6, 62, 7.2); S.tree(3.6, 5, 3)
    for i in range(4): S.rect(12.5 + i * 4.4, 70, 3.2, 8, "#a08a63", "#6d5a3a", 0.5)            # beds
    S.thin(1.4, ay - 12, 5.4, 9, PAVE); S.bike(2.4, ay - 10.6, True); S.bike(4.9, ay - 10.6, True)
    S.text(4.1, ay - 14, "bikes", 8); S.text(20.4, 57, "GARDEN", 11); S.text(W - 4.8, 66, "PATH", 8, rot=-90); S.text(19, 66.4, "beds to plant", 8)
    for y, s in ((FRONT - 3.5, "PORCH\n20 × 7 ft"), (FRONT + 13.5, "HOUSE\n2 floors\n1,076 sq ft"), (ay + 13.5, "ACCESSORY\nHOME\n1 floor\n538 sq ft")):
        S.text(W + 3, y, s, 10, "start")
    S.dim(0, D, W, D, "37'", -20); S.dim(0, 0, 0, D, "119'", -48); S.dim(0, 0, 0, FRONT, "15'", -16, 9); S.dim(0, FRONT + 27, 0, ay, "45'", -16, 9)
    S.street(0, W, "STREET · NO CURB PARKING"); S.scale(118, 740, 20)
    return S.svg("A 37 by 119 foot lot, the ground floor drawn in. A two-floor house of 1,076 square feet, 20 by 27 feet, stands 15 feet "
                 "back from the street behind a 7 foot deep porch; its living room is at the front and its kitchen opens to a 45 foot garden. "
                 "A one-floor accessory home of 538 square feet, 20 by 27 feet, stands 5 feet from the back lot line, its door facing the garden, "
                 "with its own path to the street along one side and a bike shed. No parking.")


def section_ground(S, x0, x1): S.rect(x0, -1.6, x1 - x0, 1.6, "#8f8368"); S.line(x0, 0, x1, 0, 1.4)


def sec_tree(S, x, h, r):
    S.rect(x - 0.35, 0, 0.7, h - r, "#5a4636")
    for dx, dy, q in ((0, 0, 1), (-0.55, -0.25, 0.7), (0.55, -0.15, 0.72)): S.circle(x + dx * r, h - r + dy * r, r * q, TREE, op=0.9)


def cut(S, x, w, floors, rise, fh=10, base=1.6, ridge="along", attic=True):
    """A house cut open: x to x + w, its floors and its roof."""
    top = base + floors * fh
    roof = [(x - 1.2, top - 0.6), (x + w + 1.2, top - 0.6), (x + w / 2, top + rise)] if ridge == "across" else [(x - 1.2, top), (x + w + 1.2, top), (x + w + 1.2, top + rise), (x - 1.2, top + rise)]
    S.poly(roof, "#c9b9a0" if ridge == "along" else FLOOR, INK, 1.4)
    if ridge == "along":
        for i in range(1, 6): S.line(x - 1.2, top + rise * i / 6, x + w + 1.2, top + rise * i / 6, 0.35, "#8d7c62")
    S.rect(x, base, w, floors * fh, FLOOR, INK, 1.6)
    for f in range(1, floors): S.rect(x, base + f * fh - 0.5, w, 1, INK)
    S.rect(x, base - 0.7, w, 0.7, INK); S.rect(x + 0.6, 0, 0.8, base, INK); S.rect(x + w - 1.4, 0, 0.8, base, INK)


def inside_house():
    S = Sheet(760, 626, "Inside the sample house and accessory home, and a section through the lot")
    k = 9.2
    for i, (fn, name, sub) in enumerate(((house_ground, "HOUSE, GROUND FLOOR", "538 sq ft"), (house_upper, "HOUSE, UPPER FLOOR", "538 sq ft, two bedrooms"), (accessory, "ACCESSORY HOME", "538 sq ft, one bedroom"))):
        S.frame(34 + i * 246, 318, k)
        if i == 0:
            S.rect(0, -5, 20, 5, WOOD, INK, 0.8); S.text(8, -2.5, "PORCH", 8)
        if i == 2: stoop(S, 16.1, 7, 3.6)
        fn(S, True)
        S.caption(34 + i * 246, 34, name); S.caption(34 + i * 246, 50, sub, 9.5)
    k = 5.4
    S.frame(58, 572, k)
    S.caption(34, 396, "THE LOT, CUT OPEN FROM THE STREET TO THE BACK")
    section_ground(S, -6, 125)
    sec_tree(S, 66, 25, 7.5); sec_tree(S, -2, 20, 5)
    cut(S, 15, 27, 2, 6)
    S.poly([(6.8, 10.2), (15, 12.4), (15, 11.4), (6.8, 9.2)], "#8d7c62", INK, 0.8); S.rect(8, 1, 7, 0.7, INK); S.rect(8, 1.6, 0.6, 8.2, INK)
    cut(S, 87, 27, 1, 5.5)
    for i in range(13): S.line(24.4 + i * 0.83, 1.6 + i * 0.77, 24.4 + (i + 1) * 0.83, 1.6 + i * 0.77, 0.9); S.line(24.4 + (i + 1) * 0.83, 1.6 + i * 0.77, 24.4 + (i + 1) * 0.83, 1.6 + (i + 1) * 0.77, 0.9)
    for x, y in ((11, 1.7), (20, 1.6), (37, 12.1), (53, 0), (55.6, 0), (95, 1.6)): S.person(x, y)
    S.person(57.6, 0, 3.6)
    S.text(28.5, -4.2, "HOUSE", 9); S.text(66, -4.2, "GARDEN", 9); S.text(100.5, -4.2, "ACCESSORY HOME", 9); S.text(4, -4.2, "PORCH", 9)
    S.scale(34, 612, 20)
    return S.svg("Three floor plans. The house's ground floor: a porch, a living room, a kitchen and table at the back, a small bathroom, and a stair along one "
                 "side. Its upper floor: two bedrooms, a bathroom and a closet. The accessory home: one room to live and cook in, a bedroom, a bathroom and a store. "
                 "Below them, a section through the lot: porch, two-floor house, garden with a tree, one-floor accessory home.")


COURT = dict(W=104, D=160, SET=5, YD=10, CD=27, CW=20, SEP=6, C=20)


def plan_court():
    W, D, SET, YD, CD, CW, SEP, C = COURT.values()
    S = Sheet(452, 660, "Sample plan: a cottage court of twelve homes")
    S.frame(72, 576, 3.1)
    S.rect(0, 0, W, D, YARD, INK, 1.4, "7 4")
    c0 = SET + YD + CD
    S.rect(c0, 0, C, D, LAWN); S.rect(c0 + C / 2 - 2.5, 0, 5, D - SET - 4, PAVE)
    for i in range(6):
        y = SET + i * (CW + SEP)
        # each front turned to the court: the left row looks right, the right row looks left
        S.place(c0, y + CW, 3, True); S.place(c0, y, 1); stoop(S, 16.4, 7, 4.4); house_ground(S, furnish=False)
        S.place(c0 + C, y + CW, 3); stoop(S, 16.4, 7, 4.4); house_ground(S, furnish=False)
        S.place()
        S.rect(c0 + 4.4, y + 15.4, C / 2 - 6.9, 2.4, PAVE); S.rect(c0 + C / 2 + 2.5, y + 2.4, C / 2 - 6.9, 2.4, PAVE)
        S.text(SET + YD + 11, y + 6.4, str(2 * i + 1), 10, weight=500, halo=True); S.text(c0 + C + 16, y + 13.6, str(2 * i + 2), 10, weight=500, halo=True)
        S.thin(SET + 1, y + 6, 3, 5, "#a08a63"); S.thin(W - SET - 4, y + 6, 3, 5, "#a08a63")
        if i < 5:
            S.tree(c0 + 3.8, y + CW + SEP / 2 + 1, 2.9); S.tree(c0 + C - 3.8, y + CW + SEP / 2 - 1, 2.9)
    S.circle(c0 + C / 2, D - 7, 3.4, WOOD, INK, 0.8)
    S.text(SET + YD / 2 - 5.2, D / 2, "YARDS", 8, rot=-90); S.text(W - SET - YD / 2 + 5.2, D / 2, "YARDS", 8, rot=90)
    S.dim(0, D, W, D, "104'", -20); S.dim(0, 0, 0, D, "160'", -22); S.dim(c0, D + 1.4, c0 + C, D + 1.4, "20'", 0, 9)
    S.dim(W, SET, W, SET + CW, "20'", 20, 9); S.dim(W, SET + CW, W, SET + CW + SEP, "6'", 20, 8)
    S.street(0, W, "STREET · NO CURB PARKING"); S.scale(72, 640, 20)
    return S.svg("A 104 by 160 foot lot, the ground floors drawn in: twelve two-floor cottages of 1,076 square feet, each 20 by 27 feet, in two rows of six. "
                 "Every front door and stoop faces a 20 foot courtyard with a walk down the middle, open to the street. The cottages stand 6 feet apart, with "
                 "10 foot yards behind and 5 feet from the lot line. No parking.")


def inside_court():
    S = Sheet(760, 638, "Inside a cottage, and a section across the courtyard")
    for i, (fn, name, sub) in enumerate(((house_ground, "GROUND FLOOR", "538 sq ft"), (house_upper, "UPPER FLOOR", "538 sq ft, two bedrooms"))):
        S.frame(60 + i * 260, 324, 9.2)
        if i == 0: stoop(S, 16.4, 7, 4)
        fn(S, True)
        S.caption(60 + i * 260, 34, name); S.caption(60 + i * 260, 50, sub, 9.5)
    S.frame(0, 0, 1)
    for j, s in enumerate(("The same plan as the house,", "with a stoop for a porch.", "", "Each cottage stands on its", "own, so each can have", "its own owner.", "", "The kitchen looks onto a", "yard, the living room", "onto the court.")):
        S.caption(556, 90 + j * 17, s, 10.5)
    S.frame(90, 582, 5.6)
    S.caption(34, 404, "THE COURT, CUT ACROSS")
    section_ground(S, -5, 109)
    cut(S, 15, 27, 2, 7); cut(S, 62, 27, 2, 7)
    for x, s in ((42, 1), (62, -1)):
        S.rect(x if s > 0 else x - 4.4, 1, 4.4, 0.7, INK); S.poly([(x, 11.6), (x + s * 5.2, 9.8), (x + s * 5.2, 9), (x, 10.8)], "#8d7c62", INK, 0.8); S.rect(x + s * 4.2 - 0.25, 1.6, 0.5, 7.8, INK)
    sec_tree(S, 49.4, 15, 3); sec_tree(S, 5, 13, 3.6); sec_tree(S, 99, 13, 3.6)
    for x, y in ((44, 1.7), (54, 0), (56.2, 0), (30, 1.6), (72, 12.1), (80, 1.6)): S.person(x, y)
    S.person(52.4, 0, 3.4)
    S.dim(42, 0, 62, 0, "20'", 22, 9)
    S.text(28.5, -4.2, "COTTAGE", 9); S.text(75.5, -4.2, "COTTAGE", 9); S.text(7, -4.2, "YARD", 9); S.text(97, -4.2, "YARD", 9)
    S.scale(34, 624, 20)
    return S.svg("Two floor plans of a 20 by 27 foot cottage: a living room, kitchen, small bathroom and stair on the ground floor, two bedrooms and a bathroom above. "
                 "Below them, a section across the court: a yard, a two-floor cottage with a stoop, a 20 foot courtyard with a tree and people, a cottage facing it, and a yard.")


# ── five floors: the layout everything is counted from ──
L, DEP, GATE, GAL, FLOORS = 209, 33, 14, 5.25, 5
INNER = L - 2 * DEP                                                                # the courtyard, wall to wall
BAY = INNER / 4                                                                    # a home that runs from street to court
OUTER, PARTY = 0.8, 0.7                                                            # an outside wall; a wall between homes
RECESS = 5.5 * 6                                                                   # the way from the gallery into a corner


def five_layout():
    """[(kind, floor, net sq ft)]: every home, shop and shared room, measured inside its walls."""
    run = (BAY - PARTY) * (DEP - 2 * OUTER)
    corner = (DEP - OUTER - PARTY / 2) ** 2
    core = 9.5 * 18.8 + 7 * 7.4 + 19 * 6.5 + 40                                      # stair, lift, lobby and their walls
    rooms = []
    for f in range(1, FLOORS):                                                      # floors 2 to 5
        rooms += [("home", f, run - RECESS)] * 8 + [("home", f, run)] * 8            # four a side; the two by the corners give up a recess
        rooms += [("home", f, corner)] * 2 + [("home", f, corner - core)] * 2        # two corner homes, and one beside each stair
    shop = ((INNER - GATE) / 6 - PARTY) * (DEP - 2 * OUTER)
    rooms += [("shop", 0, shop)] * 6 + [("shop", 0, corner)]                          # the street side: three shops each side of the gate, one on the corner
    rooms += [("home", 0, run - RECESS)] * 5 + [("home", 0, run)] * 6                 # the other three sides, less the bike room
    rooms += [("shared", 0, run - RECESS), ("shared", 0, corner)] + [("shared", 0, corner - core)] * 2   # bikes; a common room; a lobby by each stair
    return rooms


def plan_five():
    S = Sheet(452, 548, "Sample plan: five floors around a courtyard on a one-acre lot")
    S.frame(56, 412, 1.68)
    S.rect(0, 0, L, L, FLOOR)
    S.rect(DEP, DEP, INNER, INNER, PAVE); g = DEP + GAL + 6
    S.rect(g, g, L - 2 * g, L - 2 * g, LAWN)
    S.rect(L / 2 - GATE / 2, 0, GATE, g, PAVE); S.rect(L / 2 - 4, g, 8, L - 2 * g, PAVE); S.rect(g, L / 2 - 4, L - 2 * g, 8, PAVE); S.circle(L / 2, L / 2, 14, PAVE)
    mix = (("home", "#f0d9c8"), ("shop", "#e6a988"), ("shared", "#ddd3c1"))
    col = dict(mix)
    # the four sides, each seen from outside with its own left corner at the origin
    shut = [(side, q, q + 6) for side in range(4) for q in (5, 19, L - 26, L - 12)]
    for side in range(4):
        S.place(*[(0, 0), (L, 0), (L, L), (0, L)][side], side)
        S.rect(0, 0, DEP, DEP, col[("shared", "shop", "shared", "shared")[side]])
        if side == 0:
            w = (INNER - GATE) / 6
            for i in range(6):
                x = DEP + i * w + (GATE if i > 2 else 0)
                S.rect(x, 0, w, DEP, col["shop"], INK, 0.8); shut += [(side, x + 2, x + w - 7), (side, x + w - 5.6, x + w - 1.8)]
        else:
            for i in range(4):
                x = DEP + i * BAY
                S.rect(x, 0, BAY, DEP, col["shared" if side == 3 and i == 3 else "home"], INK, 0.8)
                shut += [(side, x + q, x + q + 6) for q in (4, 15, 26)]
                S.door(x + 16, DEP, x + 19.4, DEP, -1, 1.4)
    S.place()
    for side in range(4):
        S.place(*[(0, 0), (L, 0), (L, L), (0, L)][side], side)
        S.rect(0, 0, DEP, DEP, "none", INK, 0.8)
        if side in (0, 2): S.stair(23.6, 7.4, 9, 18.6, 11); S.rect(16, 18.6, 7, 7.4, "#fff", INK, 0.8); S.line(16, 18.6, 23, 26, 0.6); S.line(23, 18.6, 16, 26, 0.6)
    S.place()
    S.rect(0, 0, L, L, "none", INK, 2.6); S.rect(DEP, DEP, INNER, INNER, "none", INK, 1.8)
    for side, a, b in shut:                                                          # windows, and the shops' doors
        S.place(*[(0, 0), (L, 0), (L, L), (0, L)][side], side); S.line(a, 0, b, 0, 1.5, "#fff")
    S.place()
    S.gap(L / 2 - GATE / 2, 0, L / 2 + GATE / 2, 0, 2.6, PAVE); S.gap(L / 2 - GATE / 2, DEP, L / 2 + GATE / 2, DEP, 2.6, PAVE)
    S.rect(DEP + GAL, DEP + GAL, INNER - 2 * GAL, INNER - 2 * GAL, "none", INK, 0.9, "4 3")       # the galleries above
    for x in range(5):
        for y in (0, 1):
            q = DEP + GAL + (INNER - 2 * GAL) * x / 4
            for a, b in ((q, (DEP + GAL, L - DEP - GAL)[y]), ((DEP + GAL, L - DEP - GAL)[y], q)): S.rect(a - 0.7, b - 0.7, 1.4, 1.4, INK)
    for x, y, r in ((62, 64, 9), (146, 62, 8), (60, 146, 8), (150, 148, 10), (84, 78, 6), (128, 134, 6)): S.tree(x, y, r)
    S.text(L / 2, L / 2, "COURTYARD", 10); S.text(L / 2, 52, "garden", 9); S.text(L / 2, 158, "play", 9)
    S.text(L / 2, 16, "GATE", 8, rot=-90)
    for x in (DEP + 32, L - DEP - 32): S.text(x, 17, "SHOPS", 9, weight=500, halo=True)
    S.text(L - DEP / 2, 16, "CORNER\nSHOP", 7.5, weight=500); S.text(L / 2, L - 16, "HOMES", 9, weight=500, halo=True)
    S.text(16, L / 2 + 10, "HOMES", 9, weight=500, rot=-90, halo=True); S.text(L - 16, L / 2, "HOMES", 9, weight=500, rot=90, halo=True)
    S.text(16, DEP + BAY / 2, "BIKES", 8, rot=-90); S.text(16, L - 16, "COMMON\nROOM", 7.5); S.text(10.5, 8, "LOBBY", 6.8); S.text(L - 10.5, L - 8, "LOBBY", 6.8)
    S.dim(0, L, L, L, "209' (one acre)", -18); S.dim(0, 0, 0, L, "209'", -18); S.dim(L, L - DEP, L, L, "33'", 20, 9)
    S.street(0, L, "STREET · BUS STOP · NO CURB PARKING"); S.scale(56, 478, 50)
    for i, (n, c) in enumerate(mix):
        S.el.append(f'<rect x="{56 + i * 92}" y="500" width="13" height="13" fill="{c}" stroke="{INK}" stroke-width="0.7"/>'); S.caption(76 + i * 92, 510, n + ("s" if n != "shared" else " rooms"), 10)
    S.caption(56, 536, "dashed: the galleries on the floors above", 10)
    return S.svg("The ground floor of a one-acre lot, 209 feet square, with a five-floor building 33 feet deep along every side of a courtyard 143 feet square. "
                 "Along the street: three shops on each side of a gate, a seventh on the corner, and a lobby with a stair and lift. On the other three sides: eleven "
                 "homes, a bike room, a common room and a second lobby with its stair and lift in the opposite corner. Galleries on the floors above run round the "
                 "whole courtyard. No parking.")


def through_home(S, recess=False, names=True, flip=False):
    """33 ft deep and a bay wide, from the street (y = 0) to the gallery (y = 33): the living room runs front to back."""
    b, d = BAY, DEP
    S.rect(0, 0, b, d, FLOOR); S.rect(20, 21.4, 6.6, 10.8, WET)
    S.walls([(0, 0.4, b, 0.4), (0, d - 0.4, b, d - 0.4)], OUTER, True); S.walls([(0, 0, 0, d), (b, 0, b, d)], PARTY, True)
    S.walls([(15, 0.8, 15, 17.2), (15, 17.2, b, 17.2), (25.2, 0.8, 25.2, 17.2), (15, 14.4, b, 14.4), (19.8, 21.2, b, 21.2), (19.8, 21.2, 19.8, d - 0.8), (26.8, 21.2, 26.8, d - 0.8)], 0.35)
    S.door(15.8, d - 0.4, 19, d - 0.4, -1, OUTER)
    S.door(16, 14.4, 18.8, 14.4, -1, 0.35, False); S.door(16, 17.2, 18.8, 17.2, -1, 0.35); S.door(26.4, 14.4, 29.2, 14.4, -1, 0.35, False); S.door(26.4, 17.2, 29.2, 17.2, -1, 0.35)
    S.door(21.4, 21.2, 24, 21.2, 1, 0.35); S.door(28, 21.2, 30.8, 21.2, 1, 0.35)
    for x, w in ((4, 7), (17.6, 5), (28, 5)): S.window(x, 0.4, x + w, 0.4, OUTER)
    S.window(4 if not recess else 7, d - 0.4, 10.4, d - 0.4, OUTER); S.window(29, d - 0.4, 33, d - 0.4, OUTER)
    S.sofa(1.2, 3.4, 3, 7.4, "w"); S.thin(6, 5.6, 2.2, 3.2); S.table(5, 16.6, 7, 3.2, 3)
    S.thin(0.6, 25, 2.1, 7 if not recess else 1.2, "#fff"); S.thin(6 if recess else 0.6, d - 2.9 if not recess else d - 2.9, 9, 2.1, "#fff")
    S.bed(17.6, 6, 5, 6.8); S.bed(28, 6, 5, 6.8); S.bed(31.2, 23, 3.4, 6.6)
    S.thin(20.4, 27.4, 2.6, 4.7, "#fff"); S.thin(24.6, 30.2, 1.7, 1.9, "#fff"); S.thin(24.4, 26.4, 2, 1.6, "#fff")
    if names:
        S.text(8, 13.4, "LIVING", 9); S.text(8, 24, "KITCHEN", 9); S.text(20.2, 4, "BED", 8); S.text(30.4, 4, "BED", 8); S.text(29, 29.4, "BED", 8); S.text(17.4, 25.6, "HALL", 7.5, rot=-90); S.text(23.2, 25, "BATH", 7)


def inside_five():
    S = Sheet(760, 668, "Inside the five floors: an upper floor at one corner, and a section through the courtyard")
    S.caption(34, 34, "FLOORS 2 TO 5, AT THE CORNER BY THE STAIR"); S.caption(34, 50, "Every home reaches the gallery, and the gallery reaches two stairs", 9.5)
    S.frame(40, 336, 6.45)
    w = DEP + 2 * BAY
    S.rect(DEP, DEP, w - DEP + 1.4, GAL, WOOD, INK, 0.8); S.line(DEP, DEP, DEP, DEP + GAL, 0.8, WOOD)
    for i in range(7): S.rect(DEP + GAL + i * (w - DEP - GAL) / 6 - 0.4, DEP + GAL - 0.8, 0.8, 0.8, INK)
    S.text(DEP + 1.52 * BAY, DEP + GAL / 2, "GALLERY, OPEN TO THE COURTYARD", 8.5)
    # the corner: a stair, a lift, a lobby, and a home with windows on two streets
    S.rect(0, 0, DEP, DEP, FLOOR); S.rect(14, 26.4, 19, 6.2, WOOD); S.rect(15.4, 13.6, 7.8, 4.8, WET)
    S.walls([(0, 0.4, DEP, 0.4), (0.4, 0, 0.4, DEP)], OUTER, True); S.walls([(0, DEP - 0.35, DEP, DEP - 0.35), (DEP, 0, DEP, DEP)], PARTY, True)
    S.walls([(13.8, 18.6, 13.8, DEP), (13.8, 26.2, DEP, 26.2), (13.8, 18.6, 23.5, 18.6), (23.5, 7, 23.5, 26.2), (23.5, 7, DEP, 7)], 0.5)
    S.stair(24, 8, 4.1, 14, 10); S.stair(28.4, 8, 4.1, 14, 10, "s"); S.door(29, 26.2, 32.4, 26.2, 1, 0.5)
    S.rect(16.2, 19.2, 6.8, 6.6, "#fff", INK, 0.9); S.line(16.2, 19.2, 23, 25.8, 0.6); S.line(23, 19.2, 16.2, 25.8, 0.6); S.gap(17.6, 26.2, 21.6, 26.2, 0.5, "#fff")
    S.door(13.8, 28, 13.8, 31, 1, 0.5)
    S.walls([(0.8, 20.4, 9.8, 20.4), (15.2, 13.4, 23.5, 13.4), (15.2, 13.4, 15.2, 18.6)], 0.35)
    S.door(10, 20.4, 13.4, 20.4, 1, 0.35, False); S.door(15.2, 14.6, 15.2, 17.2, 1, 0.35)
    for y in (4, 12.4, 24.4): S.window(0.4, y, 0.4, y + 5, OUTER)
    for x in (4, 14.6, 26): S.window(x, 0.4, x + 5, 0.4, OUTER)
    S.bed(3.4, 25.2, 5, 6.8); S.sofa(1.6, 8, 3, 7, "w"); S.table(8.4, 6.4, 5, 3, 2);
    S.thin(24, 4.6, 8.4, 2, "#fff"); S.thin(20.8, 13.8, 2.4, 4.6, "#fff"); S.thin(18.2, 16.6, 1.7, 1.8, "#fff")
    S.text(9, 13.4, "LIVING", 9); S.text(4, 22.6, "BED", 8); S.text(28.6, 2.6, "KITCHEN", 7.5); S.text(20.6, 29.6, "LOBBY", 8); S.text(17.6, 15, "BATH", 6.5); S.text(28.35, 23.4, "STAIR", 7, halo=True); S.text(19.6, 22.5, "LIFT", 7, halo=True)
    S.place(DEP, 0); through_home(S, True)
    S.place(DEP + BAY, 0); through_home(S)
    # the recess that lets the gallery into the corner
    S.place(); S.rect(DEP, DEP - 6, 5.5, 6, WOOD); S.walls([(DEP + 5.5, DEP - 6, DEP + 5.5, DEP), (DEP, DEP - 6, DEP + 5.5, DEP - 6)], 0.5); S.gap(DEP, DEP - 5.2, DEP, DEP - 0.9, 0.8, WOOD)
    S.text(w / 2 + 16, -2.6, "STREET", 8.5); S.dim(DEP + BAY, 0, DEP + 2 * BAY, 0, f"{BAY:.0f}'", 34, 9); S.dim(DEP, 0, 0, 0, "33'", 34, 9)
    # the section
    S.caption(34, 424, "THE BLOCK, CUT FROM THE STREET THROUGH THE COURTYARD")
    S.frame(74, 620, 2.75)
    H, fh = 53, 10.5
    section_ground(S, -22, 231)
    for x0, s in ((0, 1), (L - DEP, -1)):
        S.rect(x0, 0, DEP, FLOORS * fh + 1.6, FLOOR, INK, 1.6)
        for f in range(1, FLOORS + 1): S.rect(x0, f * fh - 0.5, DEP, 1, INK)
        gx = x0 + DEP if s > 0 else x0 - GAL
        for f in range(1, FLOORS):
            S.rect(gx, f * fh - 0.4, GAL, 0.8, INK); e = gx + GAL if s > 0 else gx
            S.line(e, f * fh, e, f * fh + 3.5, 0.8)
        S.rect(gx - 0.3, FLOORS * fh - 0.3, GAL + 0.6, 0.8, INK); e = (gx + GAL - 0.5) if s > 0 else gx; S.rect(e, 0, 0.6, FLOORS * fh, INK)
        S.person(gx + GAL / 2, 2 * fh + 0.4)
    S.poly([(0, 9.4), (-5, 7.6), (0, 8.8)], NEW, INK, 0.7)
    sec_tree(S, -14, 24, 6.5); sec_tree(S, 72, 30, 9); sec_tree(S, 128, 34, 11); sec_tree(S, 224, 24, 7)
    for x, y in ((-6, 0), (12, 0.5), (20, 0.5), (16, fh + 0.5), (92, 0), (95, 0), (108, 0), (152, 0), (187, 0.5), (196, 3 * fh + 0.5), (22, 3 * fh + 0.5)): S.person(x, y)
    for x in (98, 111, 149): S.person(x, 0, 3.6)
    S.dim(DEP, 0, L - DEP, 0, "143'", -FLOORS * fh * 2.75 - 12, 9)
    S.text(16, -7, "SHOP", 9); S.text(L / 2, -7, "COURTYARD", 9); S.text(L - 16, -7, "HOME", 9); S.text(-15, -7, "STREET", 9)
    S.scale(34, 656, 30)
    return S.svg("Above: part of an upper floor. In the corner, a stair, a lift and a lobby, beside a one-bedroom home with windows on two streets. Next to it, two "
                 "three-bedroom homes 36 feet wide that run from the street to the courtyard, their living rooms lit from both ends, their front doors on an open "
                 "gallery. Below: a section through the block. Five floors with a shop at the street, galleries on the courtyard side, a courtyard 143 feet across "
                 "with trees and people, and five floors of homes on the far side.")


def main():
    os.makedirs(OUT, exist_ok=True)
    for name, fn in (("plan-house", plan_house), ("inside-house", inside_house), ("plan-court", plan_court), ("inside-court", inside_court), ("plan-five", plan_five), ("inside-five", inside_five)):
        open(os.path.join(OUT, name + ".svg"), "w").write(fn())
    # the figures the page quotes, so the page and the drawings agree
    rooms, foot = five_layout(), L ** 2 - INNER ** 2
    homes = [a for k, _, a in rooms if k == "home"]
    shops, shared = (sum(a for k, _, a in rooms if k == q) for q in ("shop", "shared"))
    n = len(homes)
    facts = {
        "house": {"lot_sq_ft": 37 * 119, "homes": 2, "people": 3.75, "floor_sq_ft": 1076 + 538, "covered": round((2 * 540) / (37 * 119), 2),
                  "covered_with_porch": round((2 * 540 + 140) / (37 * 119), 2), "homes_an_acre": round(2 * ACRE / (37 * 119), 1), "build_hard": round((1076 + 538) * 170.80)},
        "court": {"lot_sq_ft": 104 * 160, "homes": 12, "people": 30, "floor_sq_ft": 12 * 1080, "covered": round(12 * 540 / (104 * 160), 2),
                  "homes_an_acre": round(12 * ACRE / (104 * 160), 1), "build_hard": round(12 * 1076 * 170.80)},
        "five": {"lot_sq_ft": L * L, "homes": n, "homes_mean_sq_ft": round(sum(homes) / n), "homes_least_sq_ft": round(min(homes)), "homes_most_sq_ft": round(max(homes)),
                 "shops": sum(k == "shop" for k, _, _ in rooms), "shops_sq_ft": round(shops), "shared_sq_ft": round(shared), "people": n * 2.5, "floor_sq_ft": foot * FLOORS,
                 "inside_the_walls": round((sum(homes) + shops + shared) / (foot * FLOORS), 3), "covered": round(foot / L ** 2, 2),
                 "homes_an_acre": round(n * ACRE / L ** 2, 1), "build_hard": n * 240000},
    }
    json.dump(facts, open(os.path.join(OUT, "plans.json"), "w"), indent=1)
    print(json.dumps(facts["five"], indent=1), facts["house"])


if __name__ == "__main__":
    main()
