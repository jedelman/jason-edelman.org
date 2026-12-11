"""Fetch the city-level comparison: how households in America's large metros travel, and how many of them live near a shop.

  - The 2017 National Household Travel Survey, public use files (FHWA, via nhts.ornl.gov): every trip of 129,696
    households on their travel day, with its purpose, mode and distance, and the home metro (CBSA) of each household in
    a metro of a million people or more. The CBSAs are the 2013 delineations.
  - The 2013 CBSA delineation (Census list 1), to place every county in the same metros the survey used.
  - LEHD LODES 8, 2017 (the survey's year), all jobs (JT00): workplace area characteristics (WAC, jobs by industry per
    block) and residence area characteristics (RAC, workers by home block), with the block crosswalk's coordinates,
    for every state that touches one of the survey's metros.
  - ACS 2019-2023 5-year, tables B23025 (employment status, population 16 and over), B25001 (housing units), B08301
    (means of transportation to work), B19013 (median household income), B03002 (Hispanic or Latino origin by race)
    and B19001 (household income in 16 brackets), all geographies, with the 2023 tract gazetteer's land areas and
    centroids: the armed forces near each tract, how concentrated each metro's homes are, and who walks to work, for
    the suspects test in analyze_norfolk_walk.py; race and income by tract for analyze_segregation.py.

Writes data/raw/nhts17/, data/raw/lodes17/ and data/raw/acs/ (gitignored); about 1.7 GB.

    python3 data/scripts/fetch_metros.py
"""
import io
import os
import zipfile
from concurrent.futures import ThreadPoolExecutor

from fetch_norfolk import RAW, get

NHTS = "https://nhts.ornl.gov/assets/2016/download/csv.zip"
DELIN = "https://www2.census.gov/programs-surveys/metro-micro/geographies/reference-files/2013/delineation-files/list1.xls"
LODES = "https://lehd.ces.census.gov/data/lodes/LODES8/{st}/{kind}/{st}_{kind}_S000_JT00_2017.csv.gz"
XWALK = "https://lehd.ces.census.gov/data/lodes/LODES8/{st}/{st}_xwalk.csv.gz"
YEAR = 2017
ACS_SF = "https://www2.census.gov/programs-surveys/acs/summary_file/2023/table-based-SF/data/5YRData/acsdt5y2023-{}.dat"
GAZ = "https://www2.census.gov/geo/docs/maps-data/data/gazetteer/2023_Gazetteer/2023_Gaz_tracts_national.zip"

# States of the survey's 52 metros (from the CBSA names in the 2017 NHTS household codebook).
STATES = sorted(set("""
ga tx md al ma nh ny nc sc il in wi oh ky co mi ct fl mo ks nv ca tn ms ar la mn nj pa de ok az or wa ri va ut dc
""".split()))


def fetch(path, url):
    if os.path.exists(path) and os.path.getsize(path) > 0:
        return path
    data = get(url)
    with open(path, "wb") as f:
        f.write(data)
    return path


def main():
    nd = os.path.join(RAW, "nhts17")
    ld = os.path.join(RAW, "lodes17")
    os.makedirs(nd, exist_ok=True)
    os.makedirs(ld, exist_ok=True)
    if not os.path.exists(os.path.join(nd, "trippub.csv")):
        with zipfile.ZipFile(io.BytesIO(get(NHTS))) as z:
            for n in ("hhpub.csv", "trippub.csv", "vehpub.csv", "perpub.csv"):
                with open(os.path.join(nd, n), "wb") as f:
                    f.write(z.read(n))
    fetch(os.path.join(nd, "cbsa_2013_list1.xls"), DELIN)
    os.makedirs(os.path.join(RAW, "acs"), exist_ok=True)
    for t in ("b23025", "b25001", "b08301", "b19013", "b03002", "b19001"):
        fetch(os.path.join(RAW, "acs", f"acsdt5y2023-{t}.dat"), ACS_SF.format(t))
    gaz = os.path.join(RAW, "acs", "2023_Gaz_tracts_national.txt")
    if not os.path.exists(gaz):
        with zipfile.ZipFile(io.BytesIO(get(GAZ))) as z:
            with open(gaz, "wb") as f:
                f.write(z.read("2023_Gaz_tracts_national.txt"))
    jobs = []
    for st in STATES:
        for kind in ("wac", "rac"):
            jobs.append((os.path.join(ld, f"{st}_{kind}_{YEAR}.csv.gz"), LODES.format(st=st, kind=kind)))
        jobs.append((os.path.join(ld, f"{st}_xwalk.csv.gz"), XWALK.format(st=st)))
    with ThreadPoolExecutor(6) as ex:
        for p in ex.map(lambda j: fetch(*j), jobs):
            print(f"  {os.path.basename(p)}: {os.path.getsize(p) / 1e6:.1f} MB")


if __name__ == "__main__":
    main()
