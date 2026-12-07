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
