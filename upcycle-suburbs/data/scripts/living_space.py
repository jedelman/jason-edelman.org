"""Living space as lived: who in Norfolk has a home of their own, and who has a room in someone else's.

Jason, 12-12: "Smaller homes would work too but then what's our sqft per capita? We should consider people's existing
living situations; how many people are renting a room in a house or living with their parents and effectively only have
200sqft and not the 700 that shows up in the national average?"

Sources (in data/raw, which is not committed):
  pums/x/psam_p51.csv, psam_h51.csv   ACS 2020-2024 5-year PUMS, Virginia (Census Bureau). Norfolk is PUMAs 71001 and
                                      71002, all of Norfolk's tracts and nothing else (geo_names/tract_puma2020.txt, the
                                      Census 2020 tract-to-PUMA file). Codes from PUMS_Data_Dictionary_2020-2024.txt.
                                      Weights are the 5-year weights, so counts are averages over 2020-2024. Dollars are
                                      2024 dollars (ADJINC, ADJHSG).
  ahs/spec/spec2023.xlsx              AHS 2023 Table Specifications and PUF Estimates for User Verification (Census
                                      Bureau): its published square feet per person in occupied homes, made from the unit
                                      size the public file withholds. Counts there are homes (thousands), not people.

What it can and can't say. The ACS knows who lives with whom, how many bedrooms the home has, and what people earn; it
does not know square feet. The AHS knows square feet but not, in a public file we can read with confidence, the room a
person has. So the room itself (Jason's 200 square feet) is the one number no survey here measures. What the files do
measure: how many adults live in a home that is someone else's, how many people per bedroom, and whether a small place
of their own is within their income.
"""
import csv, json, os, sys
import numpy as np
import openpyxl

HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.normpath(os.path.join(HERE, ".."))
RAW = os.path.join(DATA, "raw")
OUT = os.path.join(DATA, "output")
NORFOLK = {"71001", "71002"}
SQFT_M2 = 10.7639
ACRE_FT2 = 43560.0
ROLE = {"20": "own_home", "21": "own_home", "22": "own_home", "23": "own_home", "24": "own_home",
        "25": "adult_child", "26": "adult_child", "27": "adult_child",
        "28": "other_relative", "29": "other_relative", "30": "other_relative", "31": "other_relative",
        "32": "other_relative", "33": "other_relative",
        "34": "roommate_or_housemate", "35": "other_nonrelative", "36": "other_nonrelative",
        "37": "group_quarters_institutional", "38": "group_quarters_other"}
LABEL = {"own_home": "householder, spouse or partner", "adult_child": "son or daughter of the householder (18+)",
         "other_relative": "other relative (sibling, parent, grandchild, in-law)", "roommate_or_housemate": "roommate or housemate",
         "other_nonrelative": "roomer, boarder or other nonrelative", "group_quarters_other": "dorms, barracks, shelters",
         "group_quarters_institutional": "nursing homes, prisons"}


def wmedian(x, w):
    x, w = np.asarray(x, float), np.asarray(w, float)
    if not len(x) or w.sum() <= 0:
        return None
    o = np.argsort(x)
    c = np.cumsum(w[o])
    return float(x[o][np.searchsorted(c, c[-1] / 2)])


def read(path, cols, keep):
    with open(path, newline="") as f:
        r = csv.reader(f)
        h = next(r)
        ix = [h.index(c) for c in cols]
        for row in r:
            if keep(row, h):
                yield {c: row[i] for c, i in zip(cols, ix)}


def main():
    P = os.path.join(RAW, "pums", "x")
    ip = None

    def norfolk(row, h):
        nonlocal ip
        if ip is None:
            ip = h.index("PUMA")
        return row[ip] in NORFOLK

    H = {}
    for d in read(os.path.join(P, "psam_h51.csv"), ["SERIALNO", "PUMA", "WGTP", "NP", "TYPEHUGQ", "TEN", "BDSP", "RMSP", "MV",
                                                    "GRNTP", "ADJHSG", "ADJINC", "HINCP"], norfolk):
        H[d["SERIALNO"]] = d
    ip = None
    people = list(read(os.path.join(P, "psam_p51.csv"), ["SERIALNO", "PUMA", "PWGTP", "AGEP", "RELSHIPP", "PINCP", "ADJINC", "SCH", "ESR"],
                       norfolk))

    num = lambda s: float(s) if s.strip() else None
    # a small place of one's own: studios and one-bedrooms rented in the last 12 months, gross rent in 2024 dollars
    rents, rw = [], []
    for h in H.values():
        if h["TYPEHUGQ"] == "1" and h["TEN"] == "3" and h["MV"] == "1" and h["BDSP"].strip() and int(h["BDSP"]) <= 1 and h["GRNTP"].strip():
            rents.append(float(h["GRNTP"]) * float(h["ADJHSG"]) / 1e6)
            rw.append(float(h["WGTP"]))
    small_rent = wmedian(rents, rw)
    afford_income = small_rent * 12 / 0.30            # HUD's line: rent no more than 30% of income

    groups = {}
    young = {}
    for p in people:
        w, age, role = float(p["PWGTP"]), int(p["AGEP"]), ROLE[p["RELSHIPP"]]
        h = H.get(p["SERIALNO"])
        if age >= 18:
            g = groups.setdefault(role, {"w": [], "age": [], "inc": [], "np": [], "bd": [], "student": [], "working": []})
            g["w"].append(w); g["age"].append(age)
            g["inc"].append((num(p["PINCP"]) or 0.0) * float(p["ADJINC"]) / 1e6)
            g["np"].append(float(h["NP"]) if h and h["NP"].strip() else np.nan)
            g["bd"].append(float(h["BDSP"]) if h and h["BDSP"].strip() else np.nan)
            g["student"].append(p["SCH"] in ("2", "3"))
            g["working"].append(p["ESR"] in ("1", "2", "4", "5"))
        if 18 <= age <= 34:
            young[role] = young.get(role, 0.0) + w

    out_g = {}
    for role, g in groups.items():
        w = np.array(g["w"]); age = np.array(g["age"]); inc = np.array(g["inc"])
        np_, bd = np.array(g["np"]), np.array(g["bd"])
        hu = ~np.isnan(np_)
        per_bed = np.where(hu & (bd > 0), np_ / np.where(bd > 0, bd, 1), np.nan)
        out_g[role] = {
            "who": LABEL[role], "adults": round(float(w.sum())),
            "aged_18_24": round(float(w[(age <= 24)].sum())), "aged_25_34": round(float(w[(age >= 25) & (age <= 34)].sum())),
            "aged_35_64": round(float(w[(age >= 35) & (age <= 64)].sum())), "aged_65_up": round(float(w[age >= 65].sum())),
            "students": round(float(w[np.array(g["student"])].sum())), "working": round(float(w[np.array(g["working"])].sum())),
            "median_personal_income": round(wmedian(inc, w) or 0),
            "share_who_could_rent_a_small_place_alone": round(float(w[inc >= afford_income].sum() / w.sum()), 3),
            "median_people_in_the_home": wmedian(np_[hu], w[hu]) if hu.any() else None,
            "median_people_a_bedroom": wmedian(per_bed[~np.isnan(per_bed)], w[~np.isnan(per_bed)]) if (~np.isnan(per_bed)).any() else None,
            "share_in_homes_with_more_people_than_bedrooms": round(float(w[hu & (np_ > bd)].sum() / w[hu].sum()), 3) if hu.any() else None}

    in_hh = [r for r in out_g if not r.startswith("group_quarters")]
    adults_hh = sum(out_g[r]["adults"] for r in in_hh)
    not_own = sum(out_g[r]["adults"] for r in in_hh if r != "own_home")
    yt = sum(young.values())

    # recent movers who rent: the households the new homes would most likely take in
    mv = [(float(h["NP"]), float(h["WGTP"])) for h in H.values() if h["TYPEHUGQ"] == "1" and h["TEN"] == "3" and h["MV"] == "1"]
    mv_np, mv_w = np.array([a for a, _ in mv]), np.array([b for _, b in mv])
    all_hh = [(float(h["NP"]), float(h["WGTP"])) for h in H.values() if h["TYPEHUGQ"] == "1" and h["NP"].strip() and float(h["NP"]) > 0]
    a_np, a_w = np.array([a for a, _ in all_hh]), np.array([b for _, b in all_hh])

    # the Census's own square feet per person (AHS 2023), read from its specification workbook
    wb = openpyxl.load_workbook(os.path.join(RAW, "ahs", "spec", "spec2023.xlsx"), read_only=True, data_only=True)
    ws = wb["Rooms, Size, Amenities"]
    bins, med, mean = {}, None, None
    for row in ws.iter_rows(values_only=True):
        cells = [c for c in row if c is not None]
        t = " | ".join(str(c) for c in cells)
        if "UNITSIZE_IUF/NUMPEOPLE" not in t:
            continue
        label = str(cells[0]).replace("\u00a0", " ").strip()
        nums = [c for c in cells[3:] if isinstance(c, (int, float))]
        if label.startswith("Median"):
            med = nums[0]
        elif label.startswith("Mean"):
            mean = nums[0]
        elif label != "Not reported" and nums:
            bins[label] = nums[0]
    tot = sum(bins.values())
    order = list(bins)
    cum, below = 0.0, {}
    for k in order:
        cum += bins[k]
        below[k] = round(cum / tot, 3)

    # the model's home, and what household size does to Jacobs' count
    m2_person, usable, cover = 40.0, 0.85, 0.5
    I = json.load(open(os.path.join(OUT, "infill_norfolk.json")))["rules"]
    floors = I["floors"]
    people_acre = floors * cover * usable / m2_person * 4046.8564224
    model = {"floors": floors, "usable_sq_ft_a_person": round(m2_person * SQFT_M2), "people_a_net_acre": round(people_acre),
             "homes_a_net_acre_by_people_a_home": {str(k): round(people_acre / k, 1) for k in (2.5, 2.2, 2.0, 1.6, 1.3)},
             "home_sq_ft_by_people_a_home": {str(k): round(m2_person * SQFT_M2 * k) for k in (1, 1.3, 1.6, 2, 2.5)},
             "people_a_home_for_100_homes_an_acre": round(people_acre / 100, 2)}

    out = {"what": "Living space as lived in Norfolk: who has a home of their own, who has a room in someone else's, and what a small "
                   "place costs. ACS 2020-2024 PUMS (Norfolk = PUMAs 71001, 71002) and the Census's AHS 2023 estimates.",
           "norfolk_adults_in_households": round(adults_hh),
           "adults_in_a_home_that_is_someone_elses": round(not_own), "share": round(not_own / adults_hh, 3),
           "by_role": out_g,
           "aged_18_to_34": {"people": round(yt), "share_by_role": {r: round(v / yt, 3) for r, v in sorted(young.items(), key=lambda kv: -kv[1])}},
           "a_small_place_of_ones_own": {"median_gross_rent_studio_or_one_bedroom_let_in_the_last_year": round(small_rent),
                                         "income_to_pay_it_at_30_per_cent": round(afford_income),
                                         "units_in_the_sample": len(rents)},
           "households": {"median_people_all": wmedian(a_np, a_w), "mean_people_all": round(float((a_np * a_w).sum() / a_w.sum()), 2),
                          "renters_moved_in_last_year": {"mean_people": round(float((mv_np * mv_w).sum() / mv_w.sum()), 2),
                                                         "share_alone": round(float(mv_w[mv_np == 1].sum() / mv_w.sum()), 3),
                                                         "share_one_or_two": round(float(mv_w[mv_np <= 2].sum() / mv_w.sum()), 3)}},
           "census_ahs_2023_square_feet_a_person": {"median": med, "mean": mean, "homes_thousands_by_band": bins,
                                                   "share_of_homes_at_or_below_band": below,
                                                   "source": "AHS 2023 Table Specifications and PUF Estimates for User Verification, sheet "
                                                             "'Rooms, Size, Amenities' (occupied homes; continuous unit size withheld from the PUF)"},
           "the_models_home": model,
           "limits": ["Counts are 2020-2024 averages with sampling error; small groups (roomers, boarders) rest on few records.",
                      "No survey here measures the room a person has. 'A home that is someone else's' is the ACS relationship to the "
                      "householder, not a measure of space or of whether the person wants to move.",
                      "Income is the person's own; many share costs with the household, and some would move out with a partner.",
                      "The AHS figures are national and count homes, not people."]}
    json.dump(out, open(os.path.join(OUT, "living_space.json"), "w"), indent=1)
    print(json.dumps({k: v for k, v in out.items() if k not in ("by_role",)}, indent=1))
    for r, g in sorted(out_g.items(), key=lambda kv: -kv[1]["adults"]):
        print(r, g)


if __name__ == "__main__":
    main()
