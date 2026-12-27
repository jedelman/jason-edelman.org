"""python3 count.py : the numbers in "Salience, Radiance", from markup.json.
How many words a thing takes to introduce, how many to bring back, and whether that changes with distance."""
import json, os, statistics as st
D = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "markup.json")))
n = lambda s: len(s.split())
for who, mark in zip("AB", D["markups"]):
    for page in ("new", "old"):
        at = [0]
        for s in D["pages"][page]: at.append(at[-1] + n(s))
        intro, back, by = [], [], {"under 25": [], "25 to 99": [], "100 to 399": [], "400 or more": []}
        for t in mark[page]:
            uses = sorted((u for u in t["uses"] if u["s"] > t["first"]), key=lambda u: u["s"])
            named = [u for u in uses if u["words"]]
            if len(named) > 1 and t["intro_words"]: intro.append(t["intro_words"]); back.append(n(named[0]["words"]))
            last = t["first"]
            for u in uses:
                gap = at[u["s"] - 1] - at[last]; last = u["s"]
                if u["words"]: by["under 25" if gap < 25 else "25 to 99" if gap < 100 else "100 to 399" if gap < 400 else "400 or more"].append(n(u["words"]))
        print(f"agent {who}, {page} page: {len(mark[page])} things; {st.median(intro):g} words to introduce, {st.median(back):g} to bring back (medians)")
        for k, w in by.items():
            if w: print(f"    last seen {k:>11} words ago: {st.median(w):g} words (mean {st.mean(w):.1f}, {len(w)} times)")
