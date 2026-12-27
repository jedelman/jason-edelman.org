# Poplar Hall's week: the numbers behind the front door

The front page follows one neighborhood, Poplar Hall in Norfolk, from the car to the commons. The story's
counts come from `scripts/poplar_hall.py` (output: `output/poplar_hall.json`), its home count and building dates from Study 1
(`study-1/leagues.json`), and the two maps from `scripts/poplar_hall_map.py`.

```
curl -A research-fetch/0.1 "https://data.norfolk.gov/resource/46ui-daq6.json?$limit=5000" -o raw/norfolk_parks_amenities.json
python3 scripts/poplar_hall.py       # from data/, a few seconds
python3 scripts/poplar_hall_map.py   # about 25 seconds; writes ../poplar-hall-{today,filled}-{light,dark}.webp
```

## The week

Eight places, each with its own limit, on foot or by the buses that run today (`output/reach_u/today.json`, 400 m squares):
groceries and a pharmacy in 20 minutes, a library and a place of worship in 30, a doctor in 45, a way out of town in 60,
a park within 10 on foot, and 25,000 jobs within 45.

| Of 100 people | Whole week today | Exactly one short | Three or more short | Short of a park |
|---|---|---|---|---|
| Poplar Hall | 8.9 | 53.7 (52.2 only the park) | 17.6 | 63.4 |
| Norfolk | 12.8 | 19.7 | 42.4 | 43.6 |
| Hampton Roads | 3.7 | 9.4 | 69.2 | 41.7 |

Count a street you can play in as a park, and 61.0 in Poplar Hall pass. That "if" is ours. Poplar Hall is unusually close:
most of the region is three or more short, and a play street wouldn't get it there.

"The house" is one 400 m square at the north end (313 people), and its minutes are measured from the square's center.
From a particular door they could be a minute or two either way.

## The map was missing parks

The reach count takes its parks from OpenStreetMap, which misses some. We added the city's own list (121 sites with a
usable location) and counted again. Poplar Hall didn't change. Norfolk did:

| | Whole week | Short of a park |
|---|---|---|
| Norfolk, OpenStreetMap's parks | 12.8 | 43.6 |
| Norfolk, with the city's list | 14.9 | 21.9 |
| Hampton Roads, OpenStreetMap's parks | 3.7 | 41.7 |
| Hampton Roads, with Norfolk's list | 4.5 | 37.1 |

So the published 4 in 100 is a little low, and the share short of a park in Norfolk is about half what the map said. The
other six cities' lists haven't been added, so the region's figure would rise again. The pages keep 4 (and 13 for
Norfolk) until all seven are in, and the reach page says so.

## The walk

People within a fifteen-minute walk of the typical home. The circle is drawn on the map (0.928 km), so it crosses roads and
water that a person on foot would have to go around.

| | People |
|---|---|
| Poplar Hall today | 3,530 |
| ...with homes on the shopping centers around the mall | 6,499 |
| ...and on the mall itself | 7,287 |
| The typical home in Hampton Roads | 4,742 |
| Ghent | 8,450 |
| What a supermarket needs (`output/density_viability.json`) | 5,630 |

The in-place plan's shopping-center level fills 4 of the mall's 30 squares, so the 6,499 is nearly all from the centers
around it. The third row puts four floors on the whole mall site.

## The rest

- About 50 children aged 5 to 14 within a five-minute walk along the streets, at the region's average share (12.37%).
- About 53% of households rent, from the two block groups that cover the neighborhood (ACS 2019–23). The margins are wide:
  430 ± 107 of 703, and 294 ± 134 of 799.
- 80% of the length of the neighborhood's streets is posted at 20 miles an hour (the city's street layer).
- The mall closed in January 2023, the city owns much of its footprint, and as of 1 September 2026 there was no adopted plan
  ([WHRO](https://www.whro.org/local-government/2026-09-01/260901-militarycircle-saunders)). The library and recreation
  center: [WHRO, 20 May 2026](https://www.whro.org/local-government/2026-05-20/052026-cipapproved-saunders). The street-play
  law: [Code of Virginia § 46.2-932](https://law.lis.virginia.gov/vacode/title46.2/chapter8/section46.2-932/).
