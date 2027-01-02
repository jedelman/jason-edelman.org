# The region's buses, drawn from nothing

Jason, 2027-01-01: "Make all the easy improvements! Don't assume the current system makes any sense." Every bus test
before this one took Hampton Roads Transit's map as given and ran it more often. This one puts the map away. It covers the whole region,
from the oceanfront to Williamsburg and out to Suffolk: 1.66 million people, and three bus systems (Hampton Roads Transit's, Williamsburg's and Suffolk's).

It's here and not in the [main README](../../README.md) because GitHub stops rendering that file partway down.

## What it does

`redraw.py` starts from an empty map with only the Tide and the ferry on it. It asks who lives where and what they
can't get to, then lays one line at a time, always the one that brings people closest to a whole week without a car for
its cost. `reach.py` then times the result with real departures, the same way it times today's buses.

The week is the one on [Transit to What?](https://jason-edelman.org/upcycle-suburbs/reach/): groceries and a pharmacy in 20 minutes door to door, worship in 30, a
clinic and 25,000 jobs in 45, a way out of town in 60. A park and a library close by are taken as given, as they are
on the front page once the new buses run.

## The rules we gave it

- **Lines follow real streets** (`streets.py`, from OpenStreetMap), stay off the bases, and stop about every 350 meters.
- **They go at the speed today's buses go** on each kind of road, measured from Hampton Roads Transit's timetable
  (`output/bus_speeds.json`). No lanes of their own.
- **Every line runs every ten minutes**, both ways, seven days a week, 6 am to 10 pm.
- **An hour of service costs $125.58**, Hampton Roads Transit's own figure (National Transit Database, 2024), with its own
  layovers. On that arithmetic today's service comes to $113 million a year: $98 million for Hampton Roads
  Transit, which is about what it costs, $11 million for Williamsburg's buses and $4 million for Suffolk's.
- **Today's own routes are candidates too**, all three systems'. They have to earn their place like any other line.
- **Nobody should lose a stop, or a trip they can make today.** See below.

## Who loses a bus

The designer adds lines until one more person's whole week would cost about $1,000 a year. That's our call, and a region could stop sooner or
later. Keeping someone's stop counts as half a week. Without that, a map that only chases whole weeks takes the bus from hundreds of thousands of
people who have one. The first 130 lines still leave 100,500 people with less than they have today: 78,300 more than a ten-minute
walk from any stop, and 41,500 who couldn't make one of the week's trips in time that they make now.

Jason, 2027-01-01: "if we get a better outcome at half the cost with an optimized network, why not use those cost savings to improve service
for that 47k?" So `bring_back.py` keeps going from line 130, and now each line is the one that gives the most of those people back what
they had for its money. We stopped where the next person would cost about what a car does, $6,600 a year (`pick_size.py`).

**Then we joined it up.** Nobody's weekly errands need the next city over, so the map came out in pieces: Williamsburg's lines stopped a mile and a
half short of Newport News's. `join_up.py` adds the cheapest line along real streets that joins each piece to the rest, and skips any that would cost
more than $1,000 a year for each person beside it. That's 19 lines for $20.5 million a year. Two single lines north of Williamsburg, with about 1,000
people beside them, still stand alone. A change of buses joins two lines here, and the harbor is crossed on today's four buses.

| of the people the first 130 lines leave worse off | could do the whole week, in 100 |
|---|---:|
| on today's buses | 6 |
| on the first 130 lines | 6 |
| on all 281 | 18 |

5,900 people are still worse off: 2,300 lose their stop, and 3,800 lose a trip. Before anyone drew this for real, they should
come first. Keeping today's routes running for them gets dear fast, so they may want a van they can call.

On the front page's map, 239,000 people gain a stop within a ten-minute walk.

No new line earned a crossing of the harbor. That would strand people who cross it now, so we kept the four of today's
buses that do, 961, 967, 966 and 972, on top of the new map, for $3.8 million a year. They're in the cost, and timed with everything else.

## What it found

People off the bases who could do the whole week, in 100. "Getting there" leaves every store where it stands. "Staying
open" also puts one wherever enough people live within a walk to keep it ([two questions](../../README.md)).

| | million a year | getting there | staying open |
|---|---:|---:|---:|
| Today's map, today's timetable | 113 | 8.3 | 11.5 |
| Today's map, every ten minutes | 548 | 33.7 | 36.4 |
| The first 130 lines | 398 | 48.8 | 50.1 |
| **The new map** (281 lines) | 569 | **51.9** | 53.4 |
| **With homes on the strip malls** (277 lines) | 588 | 67.0 | **71.3** |

The rows with homes on the strip malls count everyone, newcomers included, and newcomers would live right beside the new
stores. Of the people here now, the last row is 58.6 in 100, and that's the number the front page leads with. With other departure
times it's 60.3, and 71.2 for everyone.

On that map 16,000 people would lose a stop or a trip if they had to use the stores and clinics that stand today. About 7,000 of them live on one
stretch of the bay shore in Virginia Beach, where the ride to a clinic goes from 39 minutes to 46 or more, past the 45 we allow. Nearly all of them would have a clinic open within a
walk once the homes were built. Counting the new stores, 5,800 people lose something (7,300 with other departure times). So the buses there shouldn't change before the homes come.

Five things to read off it:

- **The map matters more than the money.** Running today's routes every ten minutes would cost $548 million a year and get 34 in 100 of
  us through the week. The new map costs $569 million and gets 52.
- **It isn't free.** It's $890 a household a year, against $175 now. Nobody has said who pays.
- **Neighbors pay for buses too.** Homes on the strip malls bring the region from 644,000 households to about 1,072,000.
  Drawn by the same rules, their map has 277 lines and costs $550 a household instead of $890.
  Density helps twice: it keeps the store open, and it shares the bus.
- **Buses can't fix distance.** By city, getting there: Norfolk 79, Newport News 70, Portsmouth 69, Hampton 58, Virginia Beach 54, Chesapeake 48, Williamsburg 46, Suffolk 10, York County 10, James City County 0, Poquoson 0. Where homes are far
  apart, a bus every ten minutes passes too few doors. Up the Peninsula the missing thing is mostly work: few homes in York and James City
  counties can get to 25,000 jobs in 45 minutes. Homes at the strip malls change that, along with the shop, school and clinic jobs we add for new residents: York goes from
  10 to 65, and James City from 0 to 56.
- **Williamsburg does better on its own routes.** Run those every ten minutes and 70 in 100 people in the city could do the whole week, against
  46 on our lines. It sits right at the edge of 25,000 jobs, so a little more or less bus flips it. Keeping all of them out to James City and York,
  16 hours a day like the rest of the map, would cost about $114 million a year, and our lines there cost $51 million.

## How sure we are

- The designer uses an average wait. `reach.py` uses real departures, and the two agree within two points. Moving every
  departure by a few minutes gives 51.8 instead of 51.9, and 5,000 people worse off instead of 5,900.
- Walks to stops are straight lines plus 30%. Where a creek is in the way, that flatters us. For one neighborhood,
  walk the streets instead (`scripts/places_week.py` does, for the six on the front page).
- It counts a way out of town that's gone. Newport News's old Amtrak station closed in August 2024, and OpenStreetMap still lists it. Without
  it the whole week comes to 51.8 in 100 instead of 51.9, or 70.6 instead of 71.3 with the homes, and today's 3.8 is 3.5
  (`scripts/closed_station.py`). `fetch_whole.py` leaves it out from now on, so the next redraw will too.
- The map stops at the county line. Smithfield, in Isle of Wight County, is outside it. One line to there was tried by hand
  (`smithfield-line.json`, results in `../output/places_smithfield_line.json`): about $8.5 million a year, a supermarket in about 20 minutes
  instead of 55, more than 30,000 jobs within an hour, and still nobody with a whole week.
- Nobody has checked a turn, a bridge, a stop, a driver's shift or a depot. Buying the buses isn't in the cost.
- It adds the best line it can see at each step. A better map almost surely exists.
- It counts who *could* do the week, not who would leave the car.
- Pharmacies here are the counters on Medicare's November 2026 networks checked against the national registry
  (`scripts/pharmacy_places.py`, places only). OpenStreetMap lists 115 in the region, and there are 203.
  The posters and older pages use OpenStreetMap's list, and stop at the 44 by 36 km around Norfolk.

## Run it

From `data/`, on four cores: the design takes about ten minutes, `bring_back.py` about five, `join_up.py` two, and each `reach.py` run one to three. `VA_ROWS.csv` is the
national pharmacy registry's rows for Virginia, and `output/pharmacy_places.json` already holds what comes out of it.

```
python3 scripts/pharmacy_places.py VA_ROWS.csv
python3 reach/streets.py
DESIGN=raw/whole/keep.pkl python3 reach/redraw.py design 430
DESIGN=raw/whole/keep.pkl python3 reach/bring_back.py 400 raw/whole/back.pkl
python3 reach/pick_size.py raw/whole/back.pkl
python3 reach/join_up.py raw/whole/back.pkl 548.9 raw/whole/joined.pkl
DESIGN=raw/whole/joined.pkl TAG=joined python3 reach/redraw.py feed 569.5
python3 -I reach/reach.py raw/whole/joined_569.5_1.cfg raw/whole/joined_569.5_1.json 4
```

With homes on the strip malls, set `LEVEL=centres` and another `DESIGN` and `TAG` on the same commands, with 690, 470 and 576.1 as the sizes. Then
`redraw_score.py` (its heading says how) writes `output/redraw.json`, `in_place.py` fills the table on
[Nobody has to move](https://jason-edelman.org/upcycle-suburbs/in-place/), `scripts/front_page.py` puts the lines on the front page's drawing, and `npm run check` compares the page's numbers with both.
