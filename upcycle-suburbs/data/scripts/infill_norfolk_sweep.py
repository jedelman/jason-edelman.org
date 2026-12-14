"""Norfolk alone: how frequent the buses must be to keep people where they live, and what that costs in carbon.

Jason, 12-12: "You said frequent buses preserve neighborhoods. How frequent? And what's the relative carbon impact
tradeoff between running more buses and moving people if we're going to stay car free? How many people have to move
for car free to also be carbon neutral?"

prep    the reach origins in Norfolk's blocks only (so each frequency runs in minutes), and their config
then    for each frequency, reach.py with FREQ (every pattern at least this often across its own span), on Norfolk's
        origins and on the new cells with room:
          FREQ=3600 python3 -I reach/reach.py output/reach_u/today_nf.cfg.json output/reach_u/todayf60.json 4
          FREQ=3600 python3 -I reach/reach.py output/reach_u/norfolk_infill.cfg.json output/reach_u/norfolk_infillf60.json 4
        and so on for f30 (1800), f20 (1200), f15 (900, a check against the full run's "15"), f10 (600)
score   SWEEP=f60,f30,... python3 scripts/infill_norfolk.py score   (writes output/infill_norfolk_sweep_runs.json)
"""
import json, os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import infill_norfolk as IN

RU = IN.RU


def prep():
    H, nf, *_ = IN.setup()
    nb = IN.blocks(nf.astype(float)) > 0
    o = json.load(open(os.path.join(RU, "orig_today.json")))
    keep = [q for q in o if nb[tuple(int(v) for v in q["id"].split("_"))]]
    json.dump(keep, open(os.path.join(RU, "orig_today_nf.json"), "w"))
    cfg = json.load(open(os.path.join(RU, "today.cfg.json")))
    cfg.update(name="Hampton Roads today, origins in Norfolk's blocks", origins="output/reach_u/orig_today_nf.json")
    json.dump(cfg, open(os.path.join(RU, "today_nf.cfg.json"), "w"))
    print(len(keep), "of", len(o), "origins in Norfolk's blocks")


if __name__ == "__main__":
    {"prep": prep}[sys.argv[1]]()
