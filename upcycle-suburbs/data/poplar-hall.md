# Poplar Hall's week: the numbers behind the front door

The front page follows one neighborhood, Poplar Hall in Norfolk, from the car to the commons. The story's
counts come from `scripts/poplar_hall.py` (output: `output/poplar_hall.json`), its home count and building dates from Study 1
(`study-1/leagues.json`), and the drawing beside the words from `scripts/front_page.py`. The three flat maps from
`scripts/poplar_hall_map.py` stand in for it when a browser runs no JavaScript.

```
curl -A research-fetch/0.1 "https://data.norfolk.gov/resource/46ui-daq6.json?$limit=5000" -o raw/norfolk_parks_amenities.json
python3 scripts/poplar_hall.py       # from data/, a few seconds
python3 scripts/poplar_hall_parks.py # 15 seconds; writes output/poplar_hall_parks.json (where two new parks would go)
python3 scripts/front_page.py        # half a minute; writes ../front/ (the drawing's data); --check says whether it's current
node scripts/front_numbers.mjs       # a moment; the numbers on the page and the drawing against the measured files
python3 scripts/poplar_hall_map.py   # about 20 seconds; writes ../poplar-hall-{park,filled,today}-light.webp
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

## The boxes

What it would take for the people who live there now, one step at a time (the two tables count the same way):

| | Whole week | Who's left out, and what they're short of |
|---|---|---|
| Today | 8.9 | park 63.4, groceries 39.0, library 37.5 |
| A park within ten minutes of every home | 61.0 | groceries 39.0, library 37.5 |
| ...and a bus every ten minutes on today's routes | 81.7 | groceries 18.3 (everyone left), library 7.1 |

The last row isn't what a bus can do. It's what *today's routes* can do, and none of them enters the neighborhood. An earlier front page
said "A bus can't fix that one." Jason, 2027-01-01: "a bus wouldn't fix groceries? Really?" It does (`scripts/poplar_hall_bus.py`,
`output/poplar_hall_bus.json`):

| A park near every home, and one new line every ten minutes: Red Mill Road, the supermarket, Poplar Hall Drive | |
|---|---|
| Whole week, today's other buses unchanged | 100 |
| The same at the worst-timed of five offsets, others every ten minutes | 97.5 |
| Homes that reach the supermarket in 20 minutes, along the streets from their own doors, average wait | 823 of 840 |
| The same if you've just missed a bus | 448 of 840 |
| Cost, before fares: five buses, 24,900 hours a year | $3.13M, or $3,070 a household |

The line runs at 9.7 mph, the slowest local bus on those roads. Whether the streets suit a full-size bus is unchecked.

Two new parks could do nearly all of the first step (`scripts/poplar_hall_parks.py`, `output/poplar_hall_parks.json`). This
one is walked along the City's streets, because the week's rule (a straight line plus 30%) crosses the creek that runs through
the neighborhood. Homes are the building outlines on lots the city assessor calls homes, so sheds and stores are left out.

| Poplar Hall's 840 home buildings, ten minutes' walk by street | Homes |
|---|---|
| Near a park today | 203 |
| Short of one | 637 |
| ...reached by the best single new park | 441 |
| ...reached by the best two | 619 |

Of the 18 left over, 14 stand within 170 meters of the park that's there now, with no street that reaches it. A footpath would do.

More than 8,000 other pairs of spots do nearly as well (within 3%), so which lots is a question for the people who live there.
The spots are street corners on dry ground, not lots anyone has picked or offered. Footpaths the street layer doesn't have
would only shorten the walks. The week's own table above still uses the straight-line rule, like the rest of the region.

Homes on the shopping centers put enough neighbors for a supermarket within a walk of 68% of Poplar Hall (today, none of it).
We don't count that as fixing the last 18, because they live on the west side, where the count still falls short.

**Playing in the street isn't one of the boxes.** An earlier draft counted a play street as a park, which got to 61 without
building one. Jason, 2026-12-27: "'Play in the street' doesn't check the box - it's a goal that requires all the other boxes to
be checked. It's a recognizable positive organizing image that connects everything else together, so we're not trapped in an
anti position."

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

## The street

Vauban, in Freiburg, is the place we found that did the rest and then got the street. The city's [panels](https://freiburg.de/pb/site/Freiburg/get/params_E975311539/647912/Infotafeln_Vauban_de.pdf) (figures from about 2013) give 172 cars per
1,000 residents, everyday shops, a tram, co-op homes among others, and cars kept in shared garages, and say the residential
streets are "Räume der Begegnung und des weitgehend gefahrlosen Kinderspiels" (places for meeting, and for children to play
mostly out of danger). Hampton Roads has 791,114 household cars (ACS 2019–23, B25044) among 1,138,775 people: 695 per 1,000.
The two counts differ a little: ours leaves out company cars.

## The rest

- About 50 children aged 5 to 14 within a five-minute walk along the streets, at the region's average share (12.37%).
- About 53% of households rent, from the two block groups that cover the neighborhood (ACS 2019–23). The margins are wide:
  430 ± 107 of 703, and 294 ± 134 of 799.
- 80% of the length of the neighborhood's streets is posted at 20 miles an hour (the city's street layer).
- The mall closed in January 2023, the city owns much of its footprint, and as of 1 September 2026 there was no adopted plan
  ([WHRO](https://www.whro.org/local-government/2026-09-01/260901-militarycircle-saunders)). The library and recreation
  center: [WHRO, 20 May 2026](https://www.whro.org/local-government/2026-05-20/052026-cipapproved-saunders). The street-play
  law: [Code of Virginia § 46.2-932](https://law.lis.virginia.gov/vacode/title46.2/chapter8/section46.2-932/).
