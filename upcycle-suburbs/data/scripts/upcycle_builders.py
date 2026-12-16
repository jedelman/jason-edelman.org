"""Upcycled in place: who builds it, how fast, and what the newcomers work at once it's built.

Jason, 12-16: "if we bring in 6-14 million new people in we're remaking the region from a constitutional
perspective... there aren't enough workers here. So part of the new population is people that are moving here to
build the new city and then stay. But there need to be jobs for them."

The levels are upcycle_in_place.py's (output/upcycle_in_place.json). Every figure below was read in its source
(SRC); arithmetic on them is ours.

  homes      added people / members a household by form (RECS 2020, South, as upcycle_utilities.py): apartments
             for centres and four floors, single-family attached for the rest.
  labour     construction worker-years a home (NAHB 2020, national, Table 1, construction row): 0.75 a rental
             apartment, 1.71 a single-family home. Apartments take 0.75; attached homes and cottages take a range,
             0.75 to 1.71, because a cottage is far smaller than NAHB's average single-family home. NAHB leaves
             self-employed subcontractors out, so these are floors.
  workforce  the region's construction workers today: BLS CES, mining, logging and construction, Virginia Beach
             MSA, 2025 annual average (BLS publishes no construction-only series for this MSA). Homes a year: the
             Census Bureau's permits for the metro (CBSA 47260), 2025, against 2005 and the 1986 peak.
  pace       the homes and builders a year needed to finish each level in 20, 30 or 50 years, counting homes only
             (not plants, pipes, wind, parks or streets).
  stay       builders who stay: one household a builder, against the homes built over the build-out.
  jobs       jobs the newcomers need at today's ratio of jobs to residents (LODES, as upcycle_in_place.py), less
             the local-serving jobs the model already adds (shops, schools, clinics within a walk). The rest has to
             come from work that sells outside the region, today's "export base": bases, shipyards, the port,
             offices. Today's export base is the frame's jobs less its local-serving ones.

From data/:  python3 -I scripts/upcycle_builders.py   -> output/upcycle_builders.json
"""
import json
import os

HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.dirname(HERE)

SRC = {
    "nahb_2020": "https://www.nahb.org/-/media/NAHB/news-and-economics/docs/housing-economics-plus/special-studies/2020/"
                 "special-study-national-impact-of-homebuilding-and-remodeling-april-2020.pdf",
    "ces_msa": "https://data.bls.gov/timeseries/SMU51472601500000001",
    "oews_2025": "https://www.bls.gov/regions/mid-atlantic/news-release/occupationalemploymentandwages_virginiabeach.htm",
    "bps_2025": "https://www2.census.gov/econ/bps/CBSA%20(beginning%20Jan%202024)/cbsa2025a.txt",
    "bps_2005": "https://www2.census.gov/econ/bps/Metro%20(ending%202023)/ma2005a.txt",
    "bps_1986": "https://www2.census.gov/econ/bps/Metro%20(ending%202023)/ma1986a.txt",
    "recs_2020": "https://www.eia.gov/consumption/residential/data/2020/",
    "eoh_2026": "https://eyeonhousing.org/2026/04/which-states-and-construction-trades-depend-the-most-on-immigrant-workers/",
    "odu_sor_2026": "https://ceapodu.com/wp-content/uploads/2026/10/166257_ODU_SoR_WEB.pdf",
    "hrpdc_defense_2024": "https://www.hrpdcva.gov/DocumentCenter/View/13812/03-Defense-BM-2024-PDF",
}

# RECS 2020, South (CE1.4): members a household = site energy a household / a member, as upcycle_utilities.py
MEMBERS = {"attached": 54.1 / 23.2, "apartments": 32.5 / 17.2}
FORM = {"centres": "apartments", "accessory": "attached", "enough": "attached", "cottages": "attached", "four": "apartments"}
# NAHB 2020, Table 1, construction row: full-time worker-years to build one home
WORKER_YEARS = {"apartments": (0.75, 0.75), "attached": (0.75, 1.71)}
WORKFORCE_2025 = 42_600          # CES, mining, logging and construction, MSA, 2025 annual average
OEWS_2025 = 41_190               # OEWS May 2025: jobs in construction and extraction occupations, MSA
PERMITS = {"2025": 3_953, "2024": 4_406, "2005": 11_360, "1986 (peak)": 23_006}   # units, all building sizes
FOREIGN_BORN_SHARE_US = 0.263    # NAHB Eye on Housing, 2024 ACS: share of the construction labour force
YEARS = (20, 30, 50)
# named parts of today's export base, for scale (each read at source)
EXPORT_PARTS = {"shipbuilding and repair (2023)": 30_200, "federal civilian jobs (April 2026)": 54_373}


def main():
    P = json.load(open(os.path.join(DATA, "output", "upcycle_in_place.json")))
    lv, lodes = P["meta"]["levels"], P["meta"]["lodes"]
    ratio = lodes["all_jobs"] / lodes["residents"]                  # jobs a resident today, LODES
    export_today = lodes["all_jobs"] - lodes["local_jobs"]
    out = {"what": __doc__.split("\n")[0], "sources": SRC,
           "today": {"residents": lodes["residents"], "jobs": lodes["all_jobs"], "local_serving_jobs": lodes["local_jobs"],
                     "export_base_jobs": export_today, "jobs_a_resident": ratio, "construction_workforce": WORKFORCE_2025,
                     "construction_occupations_oews": OEWS_2025, "homes_permitted_a_year": PERMITS,
                     "foreign_born_share_of_us_construction": FOREIGN_BORN_SHARE_US, "export_parts": EXPORT_PARTS},
           "levels": {}}
    print(f"jobs a resident today {ratio:.3f}; export base {export_today:,}")
    for k in ("centres", "accessory", "enough", "cottages", "four"):
        added, jobs_local = lv[k]["added"], lv[k]["jobs_added"]
        form = FORM[k]
        homes = added / MEMBERS[form]
        lo, hi = (homes * w for w in WORKER_YEARS[form])
        pace = {}
        for y in YEARS:
            h = homes / y
            pace[y] = {"homes_a_year": h, "times_2025_permits": h / PERMITS["2025"], "times_1986_peak": h / PERMITS["1986 (peak)"],
                       "builders_low": lo / y, "builders_high": hi / y,
                       "times_todays_construction_workforce": [lo / y / WORKFORCE_2025, hi / y / WORKFORCE_2025],
                       # one household a builder, over the homes built in the build-out
                       "share_of_homes_for_builders_who_stay": [lo / y / homes, hi / y / homes]}
        need = added * ratio
        gap = need - jobs_local
        out["levels"][k] = {"added_people": added, "form": form, "homes": homes, "worker_years": [lo, hi],
                            "years_at_todays_workforce": [lo / WORKFORCE_2025, hi / WORKFORCE_2025],
                            "years_at_2025_permits": homes / PERMITS["2025"], "pace": pace,
                            "jobs_needed_at_todays_ratio": need, "local_serving_jobs_added": jobs_local,
                            "export_jobs_short": gap, "export_short_times_todays_export_base": gap / export_today,
                            "builders_at_30_years_share_of_export_short": [lo / 30 / gap, hi / 30 / gap]}
        p30 = pace[30]
        print(f"{k:10s} +{added/1e6:5.2f}M people {homes/1e6:5.2f}M homes | worker-years {lo/1e6:4.2f}-{hi/1e6:4.2f}M"
              f" = {lo/WORKFORCE_2025:4.0f}-{hi/WORKFORCE_2025:4.0f} yrs of today's workforce | 2025 permits: {homes/PERMITS['2025']:5.0f} yrs"
              f" | 30-yr: {p30['homes_a_year']:7,.0f} homes/yr ({p30['times_2025_permits']:4.1f}x 2025, {p30['times_1986_peak']:3.1f}x 1986),"
              f" {p30['builders_low']:7,.0f}-{p30['builders_high']:7,.0f} builders"
              f" | export jobs short {gap/1e6:4.2f}M ({gap/export_today:4.1f}x today's base); builders cover"
              f" {lo/30/gap:4.1%}-{hi/30/gap:4.1%}")
    json.dump(out, open(os.path.join(DATA, "output", "upcycle_builders.json"), "w"), indent=1)


if __name__ == "__main__":
    main()
