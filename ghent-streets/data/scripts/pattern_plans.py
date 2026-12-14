"""Sample plans for car-free Ghent's three patterns, drawn to scale as SVG for patterns/.

Each is a sample, not a permit set: one lot, the pattern on it, dimensions in feet. The forms are the car-free Ghent
model's (upcycle-suburbs/README.md):
  house  a 37 x 119 ft lot, the median HC-G2 detached-house lot's frontage and depth (explorer/data/ghent.json, 136
         lots); a house of 1,076 sq ft on two floors (20 x 27 ft) and an accessory home of 538 sq ft on one floor
         (20 x 27 ft), Norfolk's limit of half the house
  court  the cottage court of upcycle-suburbs/data/scripts/cottage_courts.py "with yards": 12 cottages of 1,076 sq ft
         on two floors (20 x 27 ft), 6 ft apart, 5 ft from the lot line, 10 ft yards, a 20 ft courtyard, on a
         104 x 160 ft lot (Oregon's model code for cottage clusters, used as a yardstick)
  five   five floors around a courtyard on a one-acre lot (209 x 209 ft), 33 ft (10 m) deep, half the ground built
The front setback and the gaps are ours, not Norfolk's; each sheet says what needs checking.

Run from ghent-streets/: python3 data/scripts/pattern_plans.py   (writes patterns/plan-{house,court,five}.svg)
"""
import json, os

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "..", "..", "patterns")
INK, GOLD, NEW, ROOF, YARD, PAVE, PAPER = "#1a1714", "#b07c2a", "#c97650", "#8a4e36", "#a9b98f", "#e2d7bf", "#f3ede0"
MONO = "DM Mono, ui-monospace, SFMono-Regular, Menlo, monospace"


class Sheet:
    def __init__(self, w_ft, d_ft, px, title):
        self.k, self.w, self.d = px, w_ft, d_ft
        self.mx, self.my = 70, 70                       # margins in px
        self.W, self.H = int(w_ft * px + 2 * self.mx), int(d_ft * px + 2 * self.my + 40)
        self.el = []
        self.title = title

    # lot coordinates: x across the frontage from the left lot line, y back from the street (street at the bottom)
    def X(self, x): return self.mx + x * self.k
    def Y(self, y): return self.my + (self.d - y) * self.k

    def rect(self, x, y, w, d, fill, stroke=INK, sw=1.2, dash=None, extra=""):
        da = f' stroke-dasharray="{dash}"' if dash else ""
        self.el.append(f'<rect x="{self.X(x):.1f}" y="{self.Y(y + d):.1f}" width="{w * self.k:.1f}" height="{d * self.k:.1f}" '
                       f'fill="{fill}" stroke="{stroke}" stroke-width="{sw}"{da} {extra}/>')

    def text(self, x, y, s, size=11, anchor="middle", color=INK, weight=400, rot=0):
        tx, ty = self.X(x), self.Y(y)
        r = f' transform="rotate({rot} {tx:.1f} {ty:.1f})"' if rot else ""
        lines = s.split("\n")
        for i, line in enumerate(lines):
            dy = (i - (len(lines) - 1) / 2) * size * 1.25
            self.el.append(f'<text x="{tx:.1f}" y="{ty + dy + size * 0.35:.1f}" font-family="{MONO}" font-size="{size}" '
                           f'text-anchor="{anchor}" fill="{color}" font-weight="{weight}"{r}>{line}</text>')

    def dim(self, x0, y0, x1, y1, label, off=0, size=10):
        """A dimension line between two lot points, offset in px perpendicular, with ticks."""
        X0, Y0, X1, Y1 = self.X(x0), self.Y(y0), self.X(x1), self.Y(y1)
        horiz = abs(Y1 - Y0) < 1e-6
        if horiz: Y0 = Y1 = Y0 + off
        else: X0 = X1 = X0 + off
        t = 5
        self.el.append(f'<line x1="{X0:.1f}" y1="{Y0:.1f}" x2="{X1:.1f}" y2="{Y1:.1f}" stroke="{GOLD}" stroke-width="1"/>')
        for X, Y in ((X0, Y0), (X1, Y1)):
            self.el.append(f'<line x1="{X - t:.1f}" y1="{Y + t:.1f}" x2="{X + t:.1f}" y2="{Y - t:.1f}" stroke="{GOLD}" stroke-width="1.2"/>')
        mx, my = (X0 + X1) / 2, (Y0 + Y1) / 2
        if horiz:
            self.el.append(f'<text x="{mx:.1f}" y="{my - 5:.1f}" font-family="{MONO}" font-size="{size}" text-anchor="middle" fill="{GOLD}">{label}</text>')
        else:
            self.el.append(f'<text x="{mx - 5:.1f}" y="{my:.1f}" font-family="{MONO}" font-size="{size}" text-anchor="middle" fill="{GOLD}" '
                           f'transform="rotate(-90 {mx - 5:.1f} {my:.1f})">{label}</text>')

    def street(self, label):
        y = self.Y(0)
        self.el.append(f'<rect x="{self.mx - 40}" y="{y + 14:.1f}" width="{self.w * self.k + 80:.1f}" height="26" fill="{PAVE}"/>')
        self.el.append(f'<text x="{self.X(self.w / 2):.1f}" y="{y + 31:.1f}" font-family="{MONO}" font-size="10" text-anchor="middle" '
                       f'fill="{INK}" letter-spacing="1.5">{label}</text>')

    def scale(self, ft=20):
        x0, y = self.mx, self.H - 18
        self.el.append(f'<line x1="{x0}" y1="{y}" x2="{x0 + ft * self.k:.1f}" y2="{y}" stroke="{INK}" stroke-width="2"/>')
        for x in (x0, x0 + ft * self.k):
            self.el.append(f'<line x1="{x:.1f}" y1="{y - 4}" x2="{x:.1f}" y2="{y + 4}" stroke="{INK}" stroke-width="1.5"/>')
        self.el.append(f'<text x="{x0 + ft * self.k + 8:.1f}" y="{y + 4}" font-family="{MONO}" font-size="10" fill="{INK}">{ft} ft</text>')

    def svg(self, desc):
        head = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {self.W} {self.H}" width="{self.W}" height="{self.H}" role="img" '
                f'aria-labelledby="t d"><title id="t">{self.title}</title><desc id="d">{desc}</desc>'
                f'<rect width="100%" height="100%" fill="{PAPER}"/>')
        return head + "".join(self.el) + "</svg>\n"


def lot(S):
    S.rect(0, 0, S.w, S.d, YARD, stroke=INK, sw=1.6, dash="7 4")


def house():
    W, D, FRONT, REAR = 37, 119, 15, 5
    S = Sheet(W, D, 3.4, "Sample plan: a house and its accessory home on a Ghent house lot")
    lot(S)
    hx = (W - 20) / 2
    S.rect(W - 7.5, 0, 4, D - REAR - 27 + 4, PAVE, stroke="none")                      # side path to the back
    S.rect(hx, FRONT, 20, 27, NEW)
    S.text(hx + 10, FRONT + 13.5, "HOUSE\n2 floors\n1,076 sq ft", 9, color=PAPER, weight=500)
    S.rect(hx, D - REAR - 27, 20, 27, NEW)
    S.text(hx + 10, D - REAR - 13.5, "ACCESSORY\nHOME\n1 floor\n538 sq ft", 9, color=PAPER, weight=500)
    S.text(W / 2 - 4, (FRONT + 27 + D - REAR - 27) / 2, "GARDEN", 11)
    S.text(W - 5.5, 72, "PATH", 9, rot=-90)
    S.rect(1.5, D - REAR - 27 + 6, 6, 8, PAVE, sw=0.8)
    S.text(4.5, D - REAR - 27 + 10, "BIKES", 7, rot=-90)
    S.dim(0, D, W, D, "37'", off=-22)
    S.dim(0, 0, 0, D, "119'", off=-26)
    S.dim(hx + 20, 0, hx + 20, FRONT, "15'", off=14, size=9)
    S.dim(hx, FRONT + 27, hx, D - REAR - 27, "45'", off=-12, size=9)
    S.street("STREET · NO CURB PARKING")
    S.scale(20)
    return S.svg("A 37 by 119 foot lot. A two-floor house of 1,076 square feet, 20 by 27 feet, stands 15 feet back from the street; "
                 "a one-floor accessory home of 538 square feet, 20 by 27 feet, stands 5 feet from the back lot line, with a 45 foot "
                 "garden between them, a path along one side and a bike shed. No parking.")


def court():
    W, D, SET, YD, CD, CW, SEP, COURT = 104, 160, 5, 10, 27, 20, 6, 20
    S = Sheet(W, D, 3.0, "Sample plan: a cottage court of twelve homes")
    lot(S)
    cx0 = SET + YD + CD                                                              # the courtyard's left edge
    S.rect(cx0, 0, COURT, D, "#c4cf9f", stroke="none")
    S.rect(cx0 + COURT / 2 - 2.5, 0, 5, D - SET, PAVE, stroke="none")                 # the walk up the middle
    for i in range(6):
        y = SET + i * (CW + SEP)
        for x in (SET + YD, cx0 + COURT):
            S.rect(x, y, CD, CW, NEW)
        S.text(SET + YD + CD / 2, y + CW / 2, f"{2 * i + 1}", 10, color=PAPER, weight=500)
        S.text(cx0 + COURT + CD / 2, y + CW / 2, f"{2 * i + 2}", 10, color=PAPER, weight=500)
    S.text(cx0 + COURT / 2, D / 2 + 30, "COURTYARD", 10, rot=-90)
    S.text(SET + YD / 2, D / 2, "YARDS", 8, rot=-90)
    S.text(W - SET - YD / 2, D / 2, "YARDS", 8, rot=90)
    S.dim(0, D, W, D, "104'", off=-22)
    S.dim(0, 0, 0, D, "160'", off=-26)
    S.dim(cx0, D - 2.5, cx0 + COURT, D - 2.5, "20'", off=0, size=9)
    S.dim(W, SET, W, SET + CW, "20'", off=14, size=9)
    S.text(cx0 + COURT + CD / 2, SET + CW + SEP / 2, "6' apart", 7)
    S.street("STREET · NO CURB PARKING")
    S.scale(20)
    return S.svg("A 104 by 160 foot lot with twelve two-floor cottages of 1,076 square feet, each 20 by 27 feet, in two rows of six "
                 "facing a 20 foot courtyard that opens to the street, 6 feet apart, with 10 foot yards behind and 5 feet from the "
                 "lot line. No parking.")


def five():
    L, DEP, GATE = 209, 33, 14
    S = Sheet(L, L, 1.9, "Sample plan: five floors around a courtyard on a one-acre lot")
    S.rect(0, 0, L, L, NEW, sw=1.6)
    S.rect(DEP, DEP, L - 2 * DEP, L - 2 * DEP, YARD, sw=1.2)
    S.rect(L / 2 - GATE / 2, 0, GATE, DEP, PAVE, sw=1.0)                              # the way in from the street
    S.text(L / 2, L / 2 + 12, "COURTYARD", 12)
    S.text(L / 2, L / 2 - 6, "garden · play · trees", 10)
    S.text(L / 2, L - DEP / 2, "5 FLOORS OF HOMES", 10, color=PAPER, weight=500)
    S.text(L / 4, DEP / 2, "GROUND FLOOR: SHOPS OR HOMES", 9, color=PAPER, weight=500)
    S.text(3 * L / 4, DEP / 2, "GROUND FLOOR: SHOPS OR HOMES", 9, color=PAPER, weight=500)
    S.text(L / 2, DEP / 2, "GATE", 8)
    S.dim(0, L, L, L, "209' (one acre)", off=-22)
    S.dim(0, 0, 0, L, "209'", off=-26)
    S.text(L - DEP / 2, L / 2, "33' DEEP", 9, color=PAPER, weight=500, rot=90)
    S.street("STREET · BUS STOP · NO CURB PARKING")
    S.scale(50)
    return S.svg("A one-acre lot, 209 feet square, with a five-floor building 33 feet deep along every lot line around a courtyard "
                 "143 feet square, a gate from the street, and shops or homes on the ground floor along the street. No parking.")


def main():
    os.makedirs(OUT, exist_ok=True)
    for name, fn in (("house", house), ("court", court), ("five", five)):
        open(os.path.join(OUT, f"plan-{name}.svg"), "w").write(fn())
    # the figures each sheet's table quotes, so the page and the drawings agree
    SF = 1076
    acre = 43560
    five_foot = 209 ** 2 - 143 ** 2
    five_homes = int(five_foot * 5 * 0.85 / SF)
    facts = {
        "house": {"lot_sq_ft": 37 * 119, "homes": 2, "people": 3.75, "floor_sq_ft": 1076 + 538, "covered": round((2 * 540) / (37 * 119), 2),
                  "homes_an_acre": round(2 * acre / (37 * 119), 1), "build_hard": round((1076 + 538) * 170.80)},
        "court": {"lot_sq_ft": 104 * 160, "homes": 12, "people": 30, "floor_sq_ft": 12 * 1080, "covered": round(12 * 540 / (104 * 160), 2),
                  "homes_an_acre": round(12 * acre / (104 * 160), 1), "build_hard": round(12 * 1076 * 170.80)},
        "five": {"lot_sq_ft": 209 * 209, "homes": five_homes, "people": five_homes * 2.5, "floor_sq_ft": five_foot * 5,
                 "covered": round(five_foot / 209 ** 2, 2), "homes_an_acre": round(five_homes * acre / 209 ** 2, 1),
                 "build_hard": five_homes * 240000},
    }
    json.dump(facts, open(os.path.join(OUT, "plans.json"), "w"), indent=1)
    print(json.dumps(facts, indent=1))


if __name__ == "__main__":
    main()
