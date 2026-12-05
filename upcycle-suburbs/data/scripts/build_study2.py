"""Data for Study 2's page beyond the transects (analyze_transects.py writes study-2/transects.json itself): the
neighborhood network by era and for the leagues the transects pass through, and the street capital by year, kind
and place. Reads data/output/, writes study-2/study2.json.

    python3 data/scripts/build_study2.py
"""
import json
import os

import pandas as pd

HERE = os.path.dirname(__file__)
OUT = os.path.join(HERE, "../output")
STUDY = os.path.join(HERE, "../../study-2")
LEAGUES = ["Downtown Norfolk Civic League", "Ghent Neighborhood League", "West Ghent", "East Ocean View",
           "Military Circle", "Janaf", "Norview", "Greenwood and Elmhurst and Norview Heights"]


def main():
    net = json.load(open(os.path.join(OUT, "norfolk_network_eras.json")))
    N = pd.read_csv(os.path.join(OUT, "norfolk_network.csv"))
    leagues = [{"league": r.league, "era": None if pd.isna(r.era) else r.era,
                "reach": None if pd.isna(r.reach_median) else float(r.reach_median),
                "mesh": None if pd.isna(r.meshedness) or r.meshedness < 0 else float(r.meshedness),
                "junctions": None if pd.isna(r.intersections_per_sq_mi) else float(r.intersections_per_sq_mi),
                "dead": None if pd.isna(r.dead_end_share) else float(r.dead_end_share)}
               for r in N[N.league.isin(LEAGUES)].itertuples()]
    leagues.sort(key=lambda d: LEAGUES.index(d["league"]))
    capex = json.load(open(os.path.join(OUT, "norfolk_capex.json")))
    with open(os.path.join(STUDY, "study2.json"), "w") as f:
        json.dump({"network": net, "leagues": leagues, "capex": capex}, f, separators=(",", ":"),
                  ensure_ascii=False)
    print(len(leagues), "leagues;", len(capex["years"]), "capital years")


if __name__ == "__main__":
    main()
