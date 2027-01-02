"""Write the measured parts of the front page that come in sixes: each neighborhood's list of the week, the table of all six, the two sets
of bars, one line of the sources, and the table in data/six-places.md. Everything around them is written by hand, and front_numbers.mjs
checks it against the same files.   cd upcycle-suburbs/data && python3 scripts/front_six.py"""
import json, re

NAMES = {"charlestowne": "Charlestowne", "hodges-manor": "Hodges Manor", "east-beach": "East Beach", "ghent": "Ghent", "downtown": "Downtown", "smithfield": "Smithfield"}
ROWS = [("grocery", "Groceries"), ("pharmacy", "The pharmacy"), ("clinic", "The doctor"), ("worship", "Church, mosque or temple"), ("library", "The library"), ("park", "A park or a beach"), ("travel", "A plane or train out of town"), ("jobs", "Work")]
F = json.load(open("output/places.json")); D, LIMIT, JOBS = F["places"], F["limits"], F["jobs"]; MORE = json.load(open("output/front_places.json"))
GIVEN = "whole_week_with_a_park_and_a_library_close_by"
n = lambda v, to=1: f"{int(v / to + .5) * to:,}"
ICON = {1: "M4 12.5l5.5 5.5L20 7", 0: "M5 5l14 14M19 5L5 19"}


def hours(m): h, r = divmod(m, 60); return f"nearly {h + 1:.0f} hours" if r >= 45 else f"over {h:.0f} hours"


def one_list(s):
    """What the middle home can reach today, in the order of the week, and then what it can't."""
    d = D[s]["today"]; ok = {k: d["jobs"] >= JOBS if k == "jobs" else d["minutes"][k] <= LIMIT[k] for k, _ in ROWS}; rows = []
    for k, name in sorted(ROWS, key=lambda r: not ok[r[0]]):
        if k == "jobs": says = f"{n(d['jobs'], 1000)} jobs within 45 minutes" if ok[k] else f"{n(d['jobs'], 1000 if d['jobs'] > 9999 else 100)} jobs in reach, of {JOBS:,}"
        else:
            m, top = d["minutes"][k], LIMIT[k]
            says = f"{n(m)} of {top}" + ("" if rows else " minutes") if ok[k] else f"{hours(m)}, and the limit is 1" if m > 120 else f"{max(int(m + .5), top + 1)} minutes, and the limit is {top}"
        rows.append(f'<li{"" if ok[k] else " class=miss"}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="{ICON[ok[k]]}"/></svg>{name}<span>{says}</span></li>')
    return f'<ul class="week" aria-label="One week in {NAMES[s]}, on foot or by bus">\n' + "\n".join(rows) + "\n</ul>"


def table():
    row = lambda name, f, c="": f'<tr{c}><th scope="row">{name}</th>' + "".join(f'<td data-in="{s}" style="--v:{f(s)}">{f(s)}</td>' for s in NAMES) + "</tr>"
    head = "".join(f'<th scope="col" data-in="{s}"><button type="button" data-pick="{s}"><span>{v}</span></button></th>' for s, v in NAMES.items())
    return '<table class="six">\n<caption>Of every 100 people who live there, how many can get there in time without a car, today</caption>\n<thead><tr><td></td>' + head + "</tr></thead>\n<tbody>\n" + "\n".join(row(name, lambda s, k=k: n(D[s]["today"]["inside"][k])) for k, name in ROWS) + "\n" + row("All eight", lambda s: n(D[s]["today"]["whole_week"]), " class=all") + "\n</tbody></table>"


def bars(title, value, kind, order, need=""):
    """One bar a place; the page marks the one that's picked."""
    return f'<figure class="bars {kind}">\n<h3>{title}</h3>\n<dl>{need}' + "\n".join(f'<dt data-in="{s}">{NAMES[s]}</dt><dd data-in="{s}" style="--n:{value(s)}"><i></i><b>{n(value(s), 100 if kind == "walk" else 1)}</b></dd>' for s in sorted(NAMES, key=order)) + "</dl>\n</figure>"


def measured():
    """The table in six-places.md."""
    rows = [("People in the circle", lambda s: f"{D[s]['people']:,}"), ("Homes", lambda s: f"{D[s]['homes']:,}"), ("Cars a household", lambda s: f"{MORE[s]['cars_a_household']:.1f}"), ("Households that rent, in 100", lambda s: n(100 * MORE[s]["rent"])), ("New neighbors, with homes on the shopping centers", lambda s: f"{MORE[s]['new_neighbors']:,}")]
    for run, head in (("today", "today"), ("new", "new buses")):
        r = lambda s, run=run: D[s][run]
        rows += [(f"{name}, {head} (limit {LIMIT[k]})", lambda s, k=k, r=r: f"{n(r(s)['minutes'][k])} min · {n(r(s)['inside'][k])}") for k, name in ROWS[:-1]]
        rows += [(f"Work, {head}: jobs in 45 minutes (bar 25,000)", lambda s, r=r: f"{n(r(s)['jobs'], 100)} · {n(r(s)['inside']['jobs'])}"), (f"Minutes to the nearest stop, {head}", lambda s, r=r: f"{r(s)['stop']:.1f}"), (f"**Whole week, {head}**, in 100", lambda s, r=r: f"**{n(r(s)['whole_week'])}**"), (f"...with a park and a library close by, {head}", lambda s, r=r: n(r(s)[GIVEN]))]
    line = lambda c: "| " + " | ".join(c) + " |"
    return "\n".join([line([""] + list(NAMES.values())), "|---" * 7 + "|"] + [line([a] + [f(s) for s in NAMES]) for a, f in rows])


def fill(text, name, new):
    text, k = re.subn(rf"(<!--{name}-->).*?(<!--/{name}-->)", lambda m: m[1] + new + m[2], text, flags=re.S); assert k == 1, (name, k); return text


if __name__ == "__main__":
    p = "../index.html"; h = open(p).read()
    for s in NAMES: h = fill(h, f"list:{s}", f"\n{one_list(s)}\n")
    h = fill(h, "table", f"\n{table()}\n")
    h = fill(h, "weeks", "\n" + bars("People in 100 who could do the whole week, with the new buses, and a park and a library close by", lambda s: int(D[s]["new"][GIVEN] + .5), "hundred", lambda s: -D[s]["new"][GIVEN]) + "\n")
    h = fill(h, "neighbors", "\n" + bars("People living within a fifteen-minute walk of the middle", lambda s: D[s]["people"], "walk", lambda s: -D[s]["people"], '<div class="need" aria-hidden="true"><span>a supermarket needs 5,600</span></div>') + "\n")
    b = [n(D[s]["new"]["whole_week"]) for s in NAMES]; h = fill(h, "bare", f"{', '.join(b[:-1])} and {b[-1]}"); open(p, "w").write(h)
    q = "six-places.md"; m = open(q).read(); open(q, "w").write(fill(m, "measured", f"\n{measured()}\n\n")); print("index.html and six-places.md have the measured numbers")
