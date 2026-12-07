# Jobs within reach by transit

`access_bg.json`: for every block group in Chesapeake, Hampton, Newport News, Norfolk, Portsmouth and Virginia Beach,
the jobs reachable on HRT's scheduled service (its GTFS feed) within 30, 45 and 60 minutes in the morning peak, and the distance
to the nearest stop. Made by `access.py`, a small RAPTOR router over HRT's GTFS feed, run from each block group's 2020
census population centre to every other.

- Feed: https://gtfs.gohrt.com/gtfs/google_transit.zip (winter 2026–27), service date Wednesday 9 December 2026.
- Departures 7:30 to 8:20 every 10 minutes; a block group's travel time to another is the median of the six.
- Walking 1.34 m/s with a 1.3 detour factor, up to 800 m to a stop, 400 m transfers, 60 s to change, up to three
  transfers, 60-minute cutoff.
- Jobs: LODES 2024 origin-destination, main and auxiliary files, all jobs (S000), summed by workplace block group.
- Population centres: Census Bureau, 2020 centres of population by block group (`CenPop2020_Mean_BG51.txt`).

Fields per block group: `id` (12-digit GEOID), `pop` (2020), `lat`, `lon`, `jobs` (jobs located there), `stop_m`
(metres to the nearest stop), `j30`, `j45`, `j60` (jobs reachable within 30, 45, 60 min), `wk` (resident workers),
`w45`, `w60` (of those, how many can reach their own job within 45 and 60 min).

The feed (24 MB) and the LODES files aren't committed. To reproduce:

    python3 -I access.py FEED_DIR CenPop2020_Mean_BG51.txt va_od_main_JT00_2024.csv.gz va_od_aux_JT00_2024.csv.gz access_bg.json

`analyze_cars.py` reads `access_bg.json` for Norfolk's block groups.

**The full matrix (2026-12-07).** With `MATRIX=path` set, `access.py` also writes every origin's median minutes to every
block group (99 = not within 60 minutes), which `analyze_public_work.py` and `analyze_redlining.py` read from
`data/raw/transit_run/` (see `fetch_public_work.py`). That rerun used the feed as downloaded on 7 December (same
validity, 25 October 2026 to 22 May 2027). It reproduces `access_bg.json` for 936 of 990 block groups; 54 differ,
22 of them at 45 minutes (by up to 18.5%), so the feed changed slightly since the first run. The car page keeps the
committed file; the new studies use the rerun throughout.

Two things the matrix shows that matter for reading it. Walking the whole way counts only up to 1.6 km (twice the 800 m
to a stop), so a place 3 km off is out of reach if the bus doesn't get there in time, though it's about a 45-minute
walk. And a trip's minutes are the median of six departures ten minutes apart, so an hourly route leaves the median
rider waiting most of the hour: Route 2 from Olney & Mowbray to Hampton & Bolling (Ghent to ODU) leaves at 7:19 and
8:19 and takes 23 minutes, and the median trip from 7:30 to 8:20 is over an hour.
