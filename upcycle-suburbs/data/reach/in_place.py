"""The table on in-place/: who could do the whole week, by the homes there are and the buses there are, with a store wherever enough people live to keep it.

    python3 reach/in_place.py X Y  # from data/, after reach.py has timed joined_X_1, centres_joined_Y_1 and accessory_joined_Y_1; writes output/redraw_in_place.json

X and Y are the two maps' sizes in millions of dollars a year, as pick_size.py gives them: with today's homes, and with homes on the strip malls.
"""
import os; os.environ["GROUND"] = "whole"                                 # the whole region (scripts/twin.py)
import json, sys, redraw_score as S
X, Y = sys.argv[1:3]
I, RUNS = S.I, {"today": ("hrt", f"joined_{X}_1"), "centres": ("centres_hrt", f"centres_joined_{Y}_1"), "accessory": ("accessory_hrt", f"accessory_joined_{Y}_1")}
out = {}; here = {}; L = I.layouts(S.G)[0]
for level, (old, new) in RUNS.items():
    pop = S.now if level == "today" else L[level]; R = {k: json.load(open(f"raw/whole/{k}.json"))["bg"] for k in (old, new)}
    last = I.evaluate(S.G, S.M, S.T, pop, R[new], True); here[level] = round(100 * I.evaluate(S.G, S.M, S.T, pop, R[new], True, S.now)["every_need"], 1); out[level] = [round(100 * v, 1) for v in (I.evaluate(S.G, S.M, S.T, pop, R[old], False)["every_need"], I.evaluate(S.G, S.M, S.T, pop, R[new], False)["every_need"], last["every_need"])]
out = dict(what="In 100 people off the bases: today's buses, the redrawn buses, and the redrawn buses with a park and a library near everyone.", rows=out, last_column_for_the_people_here_now=here, norfolk=round(100 * last["by_city"]["Norfolk"]["every_need"], 1))
json.dump(out, open("output/redraw_in_place.json", "w"), indent=1); print(out)
