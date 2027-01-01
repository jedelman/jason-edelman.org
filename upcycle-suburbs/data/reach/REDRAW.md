# The region's buses, drawn from nothing

Jason, 2027-01-01: "Make all the easy improvements! Don't assume the current system makes any sense." Every bus test
before this one took Hampton Roads Transit's map as given and ran it more often. This one puts the map away.

It's here and not in the [main README](../../README.md) because GitHub stops rendering that file partway down.

## What it does

`redraw.py` starts from an empty map with only the Tide and the ferry on it. It asks who lives where and what they
can't get to, then lays one line at a time, always the one that brings people closest to a whole week without a car for
its cost. `reach.py` then times the result with real departures, the same way it times today's buses.

The week is the one on [Transit to What?](https://jason-edelman.org/upcycle-suburbs/reach/): groceries and a pharmacy in 20 minutes door to door, worship in 30, a
clinic and 25,000 jobs in 45, a way out of town in 60. A park and a library close by are taken as given, as they are
in every step of the front page after Poplar Hall's.

## The rules we gave it

- **Lines follow real streets** (`streets.py`, from OpenStreetMap), stay off the bases, and stop about every 350 meters.
- **They go at the speed today's buses go** on each kind of road, measured from Hampton Roads Transit's timetable
  (`output/bus_speeds.json`). No lanes of their own.
- **Every line runs every ten minutes**, both ways, seven days a week, 6 am to 10 pm.
- **An hour of service costs $125.58**, Hampton Roads Transit's own figure (National Transit Database, 2024), with its own
  layovers. On that arithmetic today's service comes to $98 million a year, which is about what it costs.
- **Hampton Roads Transit's own routes are candidates too.** They have to earn their place like any other line.
- **Nobody should lose a stop, or a trip they can make today.** See below.

## Who loses a bus

The first map had no rule about today's riders. At today's budget it scored higher than today's buses do, and it took the
bus from 427,000 people. So the designer now counts keeping someone's stop as worth half a week. We tried a whole week
too: at about $240 million it kept a stop for 27,000 more people and cost six in 100 of us the whole week.

That still left 56,500 people with less than they have today: 46,100 more than a ten-minute walk from any stop, and 16,600
who couldn't make one of the week's trips in time that they make now. Counting lost stops alone had missed most of the second group.

Jason, the same day: "if we get a better outcome at half the cost with an optimized network, why not use those cost
savings to improve service for that 47k?" (The 47,000 was the lost stops.) So `bring_back.py` keeps going from line 94, and now each line is
the one that gives the most of those people back what they had for its money. The first ones cost about $500 a year for each person
made whole. We stopped where the next person would cost about what a car does, $6,600 a year.

| of the people the first 94 lines leave worse off | could do the whole week, in 100 |
|---|---:|
| on today's buses | 12 |
| on the first 94 lines | 23 |
| on all 159 | 36 |

7,100 people are still worse off: 3,400 lose their stop, most of them by a minute or two, and 3,900 lose a trip. Before anyone drew this
for real, they should come first. Keeping today's routes running for them gets dear fast, so they may want a van they can call.

**And the map stops at the edge of the study.** Today's buses don't. Past the edge, about 97,000 people live within a ten-minute
walk of a stop now and would have none: 83,000 in upper Newport News, 9,000 in Chesapeake and 5,000 in Hampton. We drew them
nothing. Of their 40,000 households, 3,100 have no car. Keeping every trip that crosses the edge, as it runs today, would cost
about $24 million a year (`past_the_edge.py`, counted by census block group, bases not taken out). That isn't in the map's cost. The better answer is to extend the study up the Peninsula and draw lines there too.

What we tried instead: today's own routes, kept on today's timetable for the people who'd lose a stop ($30 million, and 4,300 still without one);
the promise built in from the first line, which finds more whole weeks for the money and still leaves 27,000 worse off at $355 million;
and joining the short new lines end to end, which changed nothing.

Keeping the promise isn't free. Spent on whole weeks alone, the same money would reach about 63 in 100, by the designer's estimate, instead of 60.

On the front page's map, 150,000 people gain a stop within a ten-minute walk.

No new line earned a crossing of the harbor. That would strand people who cross it now, so we kept the four of today's
buses that do, 961, 967, 966 and 972, on top of the new map, for $3.8 million a year. They're in the cost, and timed with everything else.

## What it found

People off the bases who could do the whole week, in 100. "Getting there" leaves every store where it stands. "Staying
open" also puts one wherever enough people live within a walk to keep it ([two questions](../../README.md)).

| | million a year | getting there | staying open |
|---|---:|---:|---:|
| Today's map, today's timetable | 98 | 9.5 | 13.8 |
| Today's map, every ten minutes | 475 | 40.6 | 44.2 |
| The new map, smaller | 195 | 42.7 | 45.5 |
| The first 94 lines | 299 | 57.4 | 59.6 |
| **The new map** (159 lines) | 364 | **59.7** | 61.9 |
| **With homes on the strip malls** (190 lines) | 529 | 80.1 | **85.0** |

The rows with homes on the strip malls count everyone, newcomers included, and newcomers would live right beside the new
stores. Of the people here now, the last row is 79.2 in 100, and that's the number the front page leads with.

Four things to read off it:

- **The map matters as much as the money.** The new map gets as many people the whole week for $195 million as today's
  routes do for $475 million.
- **It isn't free.** At the size on the front page it's $830 a household a year, against $220 now. Nobody has said who pays.
- **Neighbors pay for buses too.** Homes on the strip malls bring the region from 444,000 households to about 732,000.
  Drawn by the same two rules, their map has 190 lines, costs $730 a household instead of $830, and leaves 5,200 people
  worse off instead of 7,100. Density helps twice: it keeps the store open, and it shares the bus.
- **It levels off.** With the homes there, 215 lines for $601 million a year got the same 79 in 100 of the people here now.

By city, on the front page's map, getting there: Norfolk 78, Portsmouth 74, Newport News 73, Hampton 59, Chesapeake 51, Virginia Beach 51, Suffolk 22. Suffolk's homes are far apart, and most of them stay out of reach of a bus every ten minutes.

## How sure we are

- The designer uses an average wait. `reach.py` uses real departures, and the two agree within a point and a half. Moving every
  departure by a few minutes gives 59.9 instead of 59.7, and 8,100 people worse off instead of 7,100.
- Walks to stops are straight lines plus 30%. Where a creek is in the way, that flatters us. For one neighborhood,
  walk the streets instead (`scripts/poplar_hall_bus.py` does).
- Nobody has checked a turn, a bridge, a stop, a driver's shift or a depot. Buying the buses isn't in the cost.
- It adds the best line it can see at each step. A better map almost surely exists.
- It counts who *could* do the week, not who would leave the car.
- Pharmacies here are the counters on Medicare's November 2026 networks checked against the national registry
  (`scripts/pharmacy_places.py`, places only). OpenStreetMap lists 79 in the region, and there are 146.
  The posters and older pages use OpenStreetMap's list, which is why they say 4 in 100 today and the front page says 5.

## Run it

From `data/`, on four cores: the design takes about five minutes, `bring_back.py` about two, and each `reach.py` run one to three. `VA_ROWS.csv` is the
national pharmacy registry's rows for Virginia, and `output/pharmacy_places.json` already holds what comes out of it.

```
python3 scripts/pharmacy_places.py VA_ROWS.csv
python3 reach/streets.py
DESIGN=raw/redraw/keep.pkl python3 reach/redraw.py design 410
DESIGN=raw/redraw/keep.pkl python3 reach/bring_back.py 300 raw/redraw/back.pkl
DESIGN=raw/redraw/back.pkl TAG=back python3 reach/redraw.py feed 365.5
python3 -I reach/reach.py raw/redraw/back_365.5_1.cfg raw/redraw/back_365.5_1.json 4
```

With homes on the strip malls, set `LEVEL=centres` and another `DESIGN` and `TAG` on the same commands. Then
`redraw_score.py` (its heading says how) writes `output/redraw.json`, `scripts/front_page.py` puts the lines on the
front page's drawing, `reach/past_the_edge.py` counts who's past the edge, and `npm run check` compares the page's numbers with both.
