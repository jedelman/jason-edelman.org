# Trip-time and map data for The Road Commons Ledger

- `raptor.py`: a small RAPTOR router over HRT's GTFS. `python3 -I raptor.py FEED_DIR places2.json times.json`
  (feed: https://gtfs.gohrt.com/gtfs/google_transit.zip, winter 2026–27, service date Wed 2026-12-09).
- `mapdata.py`: route shapes (one per route, Douglas–Peucker 0.0004°), `python3 -I mapdata.py FEED_DIR mapshapes.json`.
- `places2.json`: 14 places (OpenStreetMap/Nominatim; Naval Station moved to the Hampton Blvd & Taussig stop,
  the Shipyard to Washington & 41st).
- `tripdata.json`: median door-to-door minutes [total, walk, wait, ride, transfers, routes], 7–9 am and 7–9 pm,
  plus OSRM free-flow driving minutes.
- `route_table.json`: bus routes [route, 2023 weekday boardings, FY27 service hours, weekday 7a–7p headway].
- `map.json`: shapes, per-route frequency payoff, top missing links, place points.
The GTFS feed itself isn't committed (24 MB); download it again to reproduce.
- `raptor_od.py`: same router over an OD list (`commute_od.json`: 400 LODES 2024 home→work draws between
  six-city block groups, weighted by workers, ends at 2020 census block-group population centers; seed 20261202).
  `commute_full.json` adds transit components and OSRM driving; `mc_full.json` is the Military Circle sample
  (150 draws from the 4 block groups within 1.5 km). `freqpop.json`: population within 800 m of stops on routes
  112, 114, 20 and 800.
- `access.py`: one-to-all version of the same router, from every six-city block group (2020 population centers,
  `cenpop_bg51.txt`) to every other, departures 7:30–8:20 every 10 min (median), 60-min cutoff; jobs within 30/45/60
  min from LODES 2024 OD main+aux (S000 by workplace block group); each block group's own workers reaching their job.
  Output `access_bg.json`. Checked against `raptor_od.py` on 40 commute draws: identical under the cutoff.
- `access_stats.py`: population-weighted medians, Ghent (900 m of the Colley & Raleigh stop) and downtown (900 m of
  MacArthur Square station), buses/hour within 400 m (7–9 am), jobs within 3 km, car reach from straight-line km fitted
  to the OSRM drives (x1.19), and a log-linear fit of bus reach on frequency and nearby jobs. Output `access_stats.json`.
