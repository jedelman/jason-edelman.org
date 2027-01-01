# The whole week by bike, and the numbers behind Nobody Has to Move

Page: [`in-place/`](../../in-place/index.html). Written 26 December 2026. The levels (strip malls, second homes, cottage
courts, four floors) are the main README's "Upcycled in place" section and `../scripts/upcycle_in_place.py`.

## The question

[Transit to What?](https://jason-edelman.org/upcycle-suburbs/reach/) asks who can reach eight needs without a car, on foot
or by bus: work (25,000 jobs in 45 minutes), a supermarket and a pharmacy (20), a clinic (45), a library and a place of
worship (30), a way out of town (60), a park (10). This asks the same of a bike, over real streets.

## The result

Share of the frame's residents who can do the whole week, at 15 km/h (12 km/h in brackets), on two independent street maps:

| Streets a bike may use | Census streets, state speeds | OpenStreetMap |
|---|---|---|
| Every street but the freeways | 56.2% (35.1) | 54.3% (31.2) |
| Off every road posted 35 mph or more, though it may be crossed | 10.0% (7.3) | 8.5% (5.6) |
| Off every road posted 40 or more | 30.9% | |
| Off roads posted 35 or more, with every mapped sidewalk and path open to bikes | | 21.8% (14.2) |

On foot and by today's buses it's 3.7%, by this project's own router. Leaving out the trip out of town, which nobody makes
weekly, bikes on every street reach 82.8% (OSM 82.7%), and off the fast roads 10.0% (OSM 24.4%).

By city, off the fast roads: Norfolk 47.3% (OSM 40.4%), and 0% in each of the other six on both maps. Without the trip out of
town the two maps part: OSM gives Portsmouth 46%, Virginia Beach 26% and Chesapeake 6%, the Census map none. OSM draws paths
and cut-throughs the Census leaves out.

**The pieces** (`islands.py`, Census map): take the 35-and-over roads out and the streets fall into 759 pieces with residents
on them. Half the region's people live in the 12 largest. Norfolk's largest holds 77.6% of its residents; Virginia Beach's
holds 8.4% of its own, and it has 336. Roads posted 35 or more are 2,141 km of the 15,362 km of street (14%); in OSM 1,784 of
14,702 (12%). The Census draws a divided road as two lines, so these are lengths of line, not of road.

**Children:** the median resident has 465 people within a five-minute walk along the streets, and 412 without walking along a
fast road. At the seven cities' share of children 5 to 14 (12.37%, ACS 2024) that's 57 and 51. Children are spread evenly over
the people, which real blocks aren't.

**Strip malls** (`../scripts/strip_malls.py`, with `GROUND=whole`): this one covers the whole region, up to Williamsburg. Homes go on
the model's dry commercial squares, four floors at most, each time where they bring a supermarket, a pharmacy and a doctor within a walk
for the most people per new neighbor. The share of residents with all three goes from 21.9% to 30.9% after 25,000 homes, 40% after 70,000,
and stops at 50.9% when those squares are full, at 166,000 homes. Filling every strip mall, shopping center and office park (the "centres"
level) houses 1.1 million people, about 460,000 homes, and reaches 64%. If the homes at the full count drew only today's residents, the
share would end between 31% and 40%. The region's eleven cities and counties permitted 5,101 homes a year in 2019 to 2024. A new home holds
2.4 people: that's an assumption. (In the 44 by 36 km around Norfolk alone: 30.0% today, 40% after 21,807 homes, 56.9% when full, and 72%
with the centers filled; `output/strip_malls.json`.)

**Buses, per household** (the frame's 2.59 people a household, as on the Unsprawled page): today's service $220 a year; every route every 10 minutes
$1,080; the rapid lines and local grid drawn for Aim for 100, another $1,110.

## What it can't say

- It's for someone who can ride 9 mph, in ordinary weather. No allowance for hills, bags, children aboard, or wheelchairs.
- A street with no posted speed on record counts as calm unless it's a numbered highway or has four lanes or more. 71% of the
  numbered highways' length has a speed on record, and 10% of the local streets'.
- 25,000 jobs within reach isn't your job.
- Census streets join where the Census says they meet. The freeways, the Midtown Tunnel and the James River Bridge are out.
- The levels' full cost isn't worked out, and the climate fund hasn't been run for them.

## Run

From this folder, in order: `census_streets.py` (put TIGER/Line 2025 edge files for the frame's counties, unzipped, in
`../raw/bikeweek/tiger/`), `fetch_speeds.py`, `posted_speeds.py`, `fetch_osm.py`, `osm_streets.py`, then
`route.py GRAPH.pkl all|calm 15 12` for each graph (writes `../output/bikeweek.json`), `islands.py` (writes
`../output/bike_islands.json` and the page's picture), `children.py s35.pkl all|calm`, and from `data/`,
`GROUND=whole python3 scripts/strip_malls.py` (writes `output/strip_malls_whole.json`; without `GROUND`, the 44 by 36 km and `output/strip_malls.json`).

`route.py` also reads `../raw/bikeweek/today_timetable.json`, the every-need router's result for today's timetable, for the
rows that combine bike and bus.

## Sources

US Census Bureau, TIGER/Line 2025 edges; ACS 2024; 2020 block group centers; LODES 2024. Virginia Department of
Transportation, posted speed limits (September 2026) and lanes, from its public map service. © OpenStreetMap contributors
(ODbL). Hampton Roads Transit timetable, November 2026.
