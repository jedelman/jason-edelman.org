"""Fetch the seven cities' parcels from the region's own collaborative parcel layer into data/raw/parcels_region/.

Source: the Hampton Roads Planning District Commission's "Hampton Roads Regional Parcels" (HRGeo_Parcels_Public),
which it assembles from each locality's live map service. Its licence line: "For planning and research purposes
only." It carries assessed land, improvement and total values for Virginia Beach, Chesapeake, Norfolk, Newport News
and Portsmouth; for Hampton and Suffolk it carries the parcels without values (those two do not share them with it).

What is written, per parcel: where it is (a centroid), its area (area_m2, from the layer's own geometry; stated_area
is the locality's figure in the locality's unit, square feet in Virginia Beach and acres elsewhere), its assessed
values, year built, zoning, and two things reduced from personal fields as they are read. Not every locality shares
every field: Chesapeake gives no owner, zoning or year built; Norfolk no mailing address.
  owner_type   the owner's name reduced to a type (kind_of: public, institution, bank, nonprofit, sfr_operator,
               entity, trust, individual)
  mail         where the owner's mail goes: "here" (the parcel's own address), "city" (elsewhere in the same city),
               "region" (another of the seven cities), "virginia", "away" (another state or country), "" (not given)
Owner names and addresses are never written. concentration.json holds, per city, how much of the assessed value the
largest owners hold, computed here and written without names.

    python3 scripts/fetch_parcels_region.py            # all seven
    python3 scripts/fetch_parcels_region.py 740 700    # some, by FIPS
    python3 scripts/fetch_parcels_region.py units      # only Virginia Beach's condominium units (see vb_units)
    python3 scripts/fetch_parcels_region.py owners     # owner_keys.csv: who holds parcels together, without names (see owner_keys)
    python3 scripts/fetch_parcels_region.py holdings          # how each holding of five acres or more is held (no names)
"""
import collections
import csv
import hashlib
import json
import os
import re
import sys
import time
import urllib.parse
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from fetch_flows import owner_type                              # noqa: E402

RAW = os.path.join(HERE, "..", "raw", "parcels_region")
URL = "https://geo.hrsd.com/hrgeo/rest/services/regionalgis/HRGeo_Parcels_Public/MapServer/0"
UA = {"User-Agent": "research-fetch/0.1"}
CITY = {"810": "Virginia Beach", "550": "Chesapeake", "710": "Norfolk", "700": "Newport News", "740": "Portsmouth",
        "650": "Hampton", "800": "Suffolk"}
FIELDS = ("OBJECTID,FIPS,PARCELID,OWNERNME1,PSTLADDRESS,PSTLCITY,PSTLSTATE,MLADDRESS,MLCITY,MLSTATE,IMPVALUE,"
          "LNDVALUE,TOTVALUE,RESYRBLT,ZONING,STATEDAREA,SHAPE.AREA,LASTUPDATE")
COLS = ["fips", "parcelid", "lat", "lon", "area_m2", "stated_area", "land", "imp", "tot", "yr_built", "zoning",
        "owner_type", "mail", "last_update"]
PAGE = 2000
SQFT = (1200 / 3937) ** 2                                       # a US survey square foot in square metres


def get(q, tries=6, base=None):
    url = f"{base or URL}/query?" + urllib.parse.urlencode({**q, "f": "json"})
    for i in range(tries):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=300) as r:
                d = json.loads(r.read())
            if "error" in d:
                raise RuntimeError(str(d["error"])[:200])
            return d
        except Exception as e:  # noqa: BLE001 - retry any transport or server error
            if i == tries - 1:
                raise
            time.sleep(3 * 2 ** i)
            print(f"  retry {i + 1}: {e}", file=sys.stderr)


def centroid(rings):
    """Area-weighted centroid of the largest ring (lon, lat); the mean of its points if it has no area."""
    best, out = -1.0, None
    for r in rings or []:
        a = cx = cy = 0.0
        for (x0, y0), (x1, y1) in zip(r, r[1:]):
            w = x0 * y1 - x1 * y0
            a += w
            cx += (x0 + x1) * w
            cy += (y0 + y1) * w
        if abs(a) > best:
            best = abs(a)
            out = (cx / (3 * a), cy / (3 * a)) if abs(a) > 1e-14 else (sum(p[0] for p in r) / len(r), sum(p[1] for p in r) / len(r))
    return out


def norm(s):
    return re.sub(r"[^A-Z0-9]", "", str(s or "").upper())


# The regional layer writes public owners many ways ("U S GOVERNMENT", "US NAVY", "NORFOLK CITY", a housing authority's
# initials), and fetch_flows.owner_type, built on Norfolk's own roll, types those as individuals. So public bodies are
# looked for first here, with a company's suffix or a church's name ruling them out; universities, hospitals and
# museums get a type of their own ("institution": neither households nor companies, and they do not move); and a
# holding assessed at BIG or more whose owner's name carries no other mark is typed a company, since no household
# here holds one. The patterns were checked on each city's largest holdings by type, by generic probe and by the
# shape of the name (letters masked), never by reading a name.
BIG = 10e6
CORP = re.compile(r"\b(L ?L ?C|INC|CORP|CORPORATION|L ?P|LTD|CO|COMPANY|ASSOCIATES|PARTNERSHIP)\b", re.I)
CHURCH = re.compile(r"\b(CHURCH|MINISTR\w*|DIOCESE|CONGREGATION|TEMPLE|MOSQUE|SYNAGOGUE)\b", re.I)
BANKS = re.compile(r"\b(BANK|CREDIT UNION|MORTGAGE|FEDERAL NATIONAL|FANNIE|FREDDIE|SECRETARY OF HOUSING|HUD)\b", re.I)
US = re.compile(r"^\s*U ?S\b", re.I)                            # "US GOV", "U S NAVY", "US COAST GUARD"
GOV = re.compile(
    r"\b(UNITED STATES|U ?S ?A|GOVERNMENT|GOVT|NAVY DEP\w*|DEP\w* OF (THE )?NAVY|COAST GUARD|NASA|POSTAL SERVICE|"
    r"VETERANS (AFFAIRS|ADMIN\w*)|GENERAL SERVICES ADMIN\w*|COMMONWEALTH|COMM OF VA|STATE OF VIRGINIA|VDOT|"
    r"VIRGINIA DEP\w*|VA DEP\w*|DEP\w* OF (TRANSPORTATION|HIGHWAYS|CONSERVATION|MILITARY AFFAIRS)|CITY OF|CITY|"
    r"COUNTY OF|SCHOOL BOARD|PUBLIC SCHOOLS|AUTHORITY|AUTH|NRHA|PRHA|NNRHA|HRHA|SRHA|COMMISSION|SANITATION DIST\w*|"
    r"TRANSPORTATION DIST\w*|PLANNING DIST\w*|STATE UNIVERSITY|COMMUNITY COLLEGES?|RECTOR (AND|&) VISITORS|"
    r"VISITORS OF|OLD DOMINION UNIV\w*|CHRISTOPHER NEWPORT \w*)\b", re.I)
INSTITUTION = re.compile(r"\b(UNIVERSITY|UNIV|COLLEGE|SEMINARY|HOSPITALS?|MEDICAL (CENTER|SCHOOL|COLLEGE)|"
                         r"HEALTH SYSTEMS?|HEALTHCARE|MUSEUM)\b", re.I)
COMPANY = re.compile(r"\b(INCORPORATED|RAILWAY|RAILROAD|NORFOLK SOUTHERN|CSX|SHIPBUILDING|SHIPYARDS?|TERMINALS?|"
                     r"ASSOC\w*|ASSN|CONDO\w*|HOMEOWNERS|OWNERS)\b", re.I)


def kind_of(name, tot=0.0):
    n = str(name or "")
    if not n.strip():
        return ""
    if BANKS.search(n):
        return "bank"
    if (GOV.search(n) or US.search(n)) and not CORP.search(n) and not CHURCH.search(n):
        return "public"
    if INSTITUTION.search(n) and not CHURCH.search(n):
        return "institution"
    k = owner_type(n)
    if k in ("individual", "trust") and COMPANY.search(n):
        return "entity"
    if k == "individual" and (tot or 0) >= BIG:
        return "entity"
    return k


def mail_class(a, city):
    ml, st, mc = norm(a.get("MLADDRESS")), norm(a.get("MLSTATE")), norm(a.get("MLCITY"))
    if not (ml or st or mc):
        return ""
    if ml and ml == norm(a.get("PSTLADDRESS")):
        return "here"
    if st and st not in ("VA", "VIRGINIA"):
        return "away"
    if mc == norm(city):
        return "city"
    if mc in {norm(c) for c in CITY.values()}:
        return "region"
    return "virginia" if st else ""


def num(v):
    try:
        return float(str(v).strip())
    except (TypeError, ValueError):
        return ""


def one(fips):
    city = CITY[fips]
    where = f"FIPS='{fips}'"
    n = get({"where": where, "returnCountOnly": "true"})["count"]
    held = collections.Counter()                                # by owner name, in memory only
    kinds = collections.Counter()
    rows, off = 0, 0
    path = os.path.join(RAW, f"{fips}.csv")
    with open(path + ".part", "w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=COLS)
        w.writeheader()
        while off < n:
            d = get({"where": where, "outFields": FIELDS, "returnGeometry": "true", "outSR": 4326,
                     "maxAllowableOffset": 0.0002, "geometryPrecision": 6, "orderByFields": "OBJECTID",
                     "resultOffset": off, "resultRecordCount": PAGE})
            feats = d.get("features", [])
            if not feats:
                break
            for ft in feats:
                a = ft["attributes"]
                c = centroid((ft.get("geometry") or {}).get("rings"))
                tot = num(a.get("TOTVALUE"))
                kind = kind_of(a.get("OWNERNME1"), tot or 0.0)
                if a.get("OWNERNME1") and tot != "" and kind not in ("public", ""):
                    held[norm(a["OWNERNME1"])] += tot
                kinds[kind] += 1
                w.writerow(dict(fips=fips, parcelid=a.get("PARCELID") or "", lat=round(c[1], 6) if c else "",
                                lon=round(c[0], 6) if c else "", area_m2=round((a.get("SHAPE.AREA") or 0) * SQFT, 1),
                                stated_area=num(a.get("STATEDAREA")), land=num(a.get("LNDVALUE")), imp=num(a.get("IMPVALUE")),
                                tot=tot, yr_built=(a.get("RESYRBLT") or "").strip(), zoning=(a.get("ZONING") or "").strip(),
                                owner_type=kind, mail=mail_class(a, city),
                                last_update=time.strftime("%Y-%m-%d", time.gmtime((a.get("LASTUPDATE") or 0) / 1000))))
                rows += 1
            off += len(feats)
            time.sleep(0.3)
    if rows != n:
        raise SystemExit(f"{city}: got {rows} of {n}")
    os.replace(path + ".part", path)
    top = sorted(held.values(), reverse=True)
    tot = sum(top)
    conc = dict(owners=len(top), value=round(tot),
                top_share={k: round(sum(top[:k]) / tot, 4) for k in (1, 10, 100, 1000)} if tot else {},
                owner_types=dict(kinds))
    print(f"{city}: {rows:,} parcels; owner types {dict(kinds)}")
    return conc


# Virginia Beach's condominium units come into the regional layer with a land value and no building or total value
# (28,226 units, each a one-square-metre record stacked on its complex). The city's own catalogued open data has them:
# its Property Sales table carries the current assessed land, improvement and total value on every sale row, by GPIN,
# and no owner fields. One row per unit is asked for (the largest value across its sale rows, which are equal). A unit
# that has never changed hands is not in that table and stays without a building value.
VB_SALES = "https://services2.arcgis.com/CyVvlIiUfRBmMQuu/arcgis/rest/services/Property_Sales_/FeatureServer/0"


def vb_units():
    stats = json.dumps([{"statisticType": "max", "onStatisticField": f, "outStatisticFieldName": k}
                        for k, f in (("land", "Land_Value"), ("imp", "Improvement_Value"), ("tot", "Total_Value"))])
    path, off, rows = os.path.join(RAW, "810_units.csv"), 0, 0
    with open(path + ".part", "w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=["parcelid", "land", "imp", "tot"])
        w.writeheader()
        while True:
            d = get({"where": "GPIN NOT LIKE '%0000'", "groupByFieldsForStatistics": "GPIN", "outStatistics": stats,
                     "orderByFields": "GPIN", "resultOffset": off, "resultRecordCount": PAGE}, base=VB_SALES)
            feats = d.get("features", [])
            for ft in feats:
                a = ft["attributes"]
                w.writerow(dict(parcelid=a["GPIN"], land=a["land"] or 0, imp=a["imp"] or 0, tot=a["tot"] or 0))
            rows += len(feats)
            off += len(feats)
            if len(feats) < PAGE and not d.get("exceededTransferLimit"):
                break
            time.sleep(0.3)
    os.replace(path + ".part", path)
    print(f"Virginia Beach condominium units with values, from the city's sales table: {rows:,}")


# Which parcels are held together, without saying by whom. For each parcel in the cities that share an owner field, a
# one-way key of the owner's name and, for company-type owners, a second of where the owner's mail goes (a company
# often holds each building through its own LLC, and the LLCs share an office). Both are salted with random bytes made
# for the run and thrown away when it ends, so a key matches across cities within one run and cannot be turned back
# into a name or looked up from one. Norfolk and Chesapeake share no mailing address; Chesapeake and Hampton no owner.
OWNER_CITIES = ("810", "710", "700", "740", "800")
COMPANY_TYPES = ("entity", "sfr_operator", "bank")


def owner_keys():
    salt = os.urandom(16)
    key = lambda text: hashlib.sha256(salt + text.encode()).hexdigest()[:14] if text else ""
    path = os.path.join(RAW, "owner_keys.csv")
    with open(path + ".part", "w", newline="") as f:
        w = csv.writer(f)
        w.writerow(["fips", "parcelid", "owner_key", "mail_key"])
        for fips in OWNER_CITIES:
            where = f"FIPS='{fips}'"
            n = get({"where": where, "returnCountOnly": "true"})["count"]
            off = 0
            while off < n:
                d = get({"where": where, "outFields": "PARCELID,OWNERNME1,MLADDRESS,MLCITY,MLSTATE,TOTVALUE",
                         "returnGeometry": "false", "orderByFields": "OBJECTID", "resultOffset": off,
                         "resultRecordCount": PAGE})
                feats = d.get("features", [])
                if not feats:
                    break
                for ft in feats:
                    a = ft["attributes"]
                    name = norm(a.get("OWNERNME1"))
                    kind = kind_of(a.get("OWNERNME1"), num(a.get("TOTVALUE")) or 0.0)
                    mail = norm(a.get("MLADDRESS")) + "|" + norm(a.get("MLCITY")) + "|" + norm(a.get("MLSTATE"))
                    w.writerow([fips, a.get("PARCELID") or "", key(name),
                                key(mail) if kind in COMPANY_TYPES and norm(a.get("MLADDRESS")) else ""])
                off += len(feats)
                time.sleep(0.3)
            if off != n:
                raise SystemExit(f"{CITY[fips]}: got {off} of {n}")
            print(f"{CITY[fips]}: {off:,} parcels keyed", flush=True)
    os.replace(path + ".part", path)


# How a holding of five acres or more is held, and a salted key for the first word of its owner's name, which these
# rolls give as the surname. Names are read in memory and never written; the salt is thrown away when the run ends.
HOLD_CITIES = ("810", "800")                                    # the cities that share an owner and hold open ground
HOLD_ACRES = 5.0
ESTATE = re.compile(r"\b(ESTATE|EST OF|EST|HEIRS?|HRS|DEVISEES?)\b")
LIFE = re.compile(r"\b(LIFE ESTATE|LIFE EST|LIFE TENANT|LF EST|L E)\b")
ETAL = re.compile(r"\b(ET ?ALS?|ETALS?)\b")
COUPLE = re.compile(r"\b(ET ?UX|ETUX|ET ?VIR|ETVIR|AND)\b|&")
TRUSTS = re.compile(r"\b(TRUST|TRUSTEES?|TRS?|TTEE)\b")
FAMILY_CO = re.compile(r"\b(FAMILY|FARMS?|FARMING)\b")
FIRST_NAMES = {"JOHN", "JAMES", "WILLIAM", "ROBERT", "CHARLES", "GEORGE", "THOMAS", "MARY", "JOSEPH", "RICHARD", "DAVID",
               "MICHAEL", "EDWARD", "ELIZABETH", "MARGARET", "HENRY", "FRANK", "PAUL", "DONALD", "LINDA", "PATRICIA"}


def how_held(name, kind):
    n = re.sub(r"[^A-Z0-9& ]", " ", str(name or "").upper())
    if kind in COMPANY_TYPES:
        return "family or farm company" if FAMILY_CO.search(n) else "other company"
    if kind not in ("individual", "trust"):
        return kind or ""
    if ESTATE.search(n) and "REAL EST" not in n:
        return "estate or heirs"
    if LIFE.search(n):
        return "life estate"
    if ETAL.search(n):
        return "and others"
    if kind == "trust" or TRUSTS.search(n):
        return "trust"
    if COUPLE.search(n):
        return "couple"
    return "one name"


def holdings():
    salt = os.urandom(16)
    key = lambda text: hashlib.sha256(salt + text.encode()).hexdigest()[:14] if text else ""
    path = os.path.join(RAW, "holdings.csv")
    acre = 4046.8564224
    with open(path + ".part", "w", newline="") as f:
        w = csv.writer(f)
        w.writerow(["fips", "parcelid", "held", "family_key"])
        for fips in HOLD_CITIES:
            with open(os.path.join(RAW, f"{fips}.csv")) as g:
                ids = sorted({r["parcelid"] for r in csv.DictReader(g) if r["parcelid"] and float(r["area_m2"] or 0) >= HOLD_ACRES * acre})
            got, first, second, words = 0, 0, 0, 0
            for i in range(0, len(ids), 80):
                part = ",".join("'" + x.replace("'", "''") + "'" for x in ids[i:i + 80])
                d = get({"where": f"FIPS='{fips}' AND PARCELID IN ({part})", "outFields": "PARCELID,OWNERNME1,TOTVALUE",
                         "returnGeometry": "false"})
                for ft in d.get("features", []):
                    a = ft["attributes"]
                    kind = kind_of(a.get("OWNERNME1"), num(a.get("TOTVALUE")) or 0.0)
                    held = how_held(a.get("OWNERNME1"), kind)
                    toks = re.sub(r"[^A-Z ]", " ", str(a.get("OWNERNME1") or "").upper()).split()
                    fam = toks[0] if toks and (kind in ("individual", "trust") or held == "family or farm company") and len(toks[0]) > 1 else ""
                    if kind in ("individual", "trust") and len(toks) >= 2:
                        words += 1
                        first += toks[0] in FIRST_NAMES
                        second += toks[1] in FIRST_NAMES
                    w.writerow([fips, a.get("PARCELID") or "", held, key(fips + fam) if fam else ""])
                    got += 1
                time.sleep(0.3)
            print(f"{CITY[fips]}: {got:,} of {len(ids):,} holdings of {HOLD_ACRES:g} acres or more typed | people's names of two words"
                  f" or more: {words:,}; first word a common given name: {first:,}; second word: {second:,}", flush=True)
    os.replace(path + ".part", path)


def main():
    os.makedirs(RAW, exist_ok=True)
    if sys.argv[1:] == ["holdings"]:
        return holdings()
    if sys.argv[1:] == ["units"]:
        return vb_units()
    if sys.argv[1:] == ["owners"]:
        return owner_keys()
    want = sys.argv[1:] or list(CITY)
    cpath = os.path.join(RAW, "concentration.json")
    conc = json.load(open(cpath)) if os.path.exists(cpath) else {}
    for fips in want:
        conc[CITY[fips]] = one(fips)
        json.dump(conc, open(cpath, "w"), indent=1)
    if "810" in want:
        vb_units()


if __name__ == "__main__":
    main()
