# Six neighborhoods, one week

The front page lets a reader pick one of six neighborhoods and follow it through. All six get the same circle, the same test and the same
clock, so what differs is the place. They were picked by Jason (1–2 January 2027): Charlestowne (Virginia Beach), Hodges Manor
(Portsmouth), East Beach, Ghent and Downtown (Norfolk), and Smithfield (Isle of Wight County).

Each cell with two numbers is the middle home's minutes, and then how many people in 100 are inside the limit.

<!--measured-->
|  | Charlestowne | Hodges Manor | East Beach | Ghent | Downtown | Smithfield |
|---|---|---|---|---|---|---|
| People in the circle | 5,107 | 3,977 | 2,964 | 8,222 | 4,716 | 821 |
| Homes | 1,914 | 1,782 | 1,513 | 4,825 | 3,533 | 438 |
| Cars a household | 2.1 | 1.9 | 2.0 | 1.4 | 1.2 | 1.6 |
| Households that rent, in 100 | 17 | 34 | 51 | 67 | 73 | 43 |
| New neighbors, with homes on the shopping centers | 5,054 | 3,309 | 0 | 4,000 | 5,900 | 853 |
| Groceries, today (limit 20) | 13 min · 80 | 25 min · 13 | 23 min · 21 | 10 min · 100 | 23 min · 13 | 55 min · 0 |
| The pharmacy, today (limit 20) | 13 min · 78 | 24 min · 25 | 21 min · 40 | 7 min · 100 | 18 min · 60 | 54 min · 0 |
| The doctor, today (limit 45) | 15 min · 100 | 17 min · 100 | 9 min · 100 | 6 min · 100 | 3 min · 100 | 30 min · 100 |
| Church, mosque or temple, today (limit 30) | 14 min · 100 | 5 min · 100 | 14 min · 100 | 4 min · 100 | 4 min · 100 | 4 min · 100 |
| The library, today (limit 30) | 43 min · 0 | 13 min · 100 | 29 min · 53 | 9 min · 100 | 10 min · 100 | 12 min · 100 |
| A park or a beach, today (limit 10) | 9 min · 61 | 11 min · 45 | 6 min · 78 | 2 min · 100 | 4 min · 100 | 3 min · 100 |
| A plane or train out of town, today (limit 60) | 172 min · 0 | 147 min · 0 | 60 min · 48 | 20 min · 100 | 10 min · 100 | 305 min · 0 |
| Work, today: jobs in 45 minutes (bar 25,000) | 8,800 · 0 | 11,000 · 0 | 4,600 · 0 | 69,500 · 100 | 89,700 · 100 | 3,400 · 0 |
| Minutes to the nearest stop, today | 8.9 | 6.8 | 7.8 | 2.3 | 2.9 | 11.1 |
| **Whole week, today**, in 100 | **0** | **0** | **0** | **100** | **13** | **0** |
| ...with a park and a library close by, today | 0 | 0 | 0 | 100 | 13 | 0 |
| Groceries, new buses (limit 20) | 12 min · 90 | 18 min · 70 | 15 min · 79 | 10 min · 100 | 17 min · 91 | 55 min · 0 |
| The pharmacy, new buses (limit 20) | 12 min · 98 | 17 min · 81 | 15 min · 80 | 7 min · 100 | 15 min · 88 | 54 min · 0 |
| The doctor, new buses (limit 45) | 13 min · 100 | 13 min · 100 | 9 min · 100 | 6 min · 100 | 3 min · 100 | 30 min · 100 |
| Church, mosque or temple, new buses (limit 30) | 12 min · 100 | 5 min · 100 | 12 min · 100 | 4 min · 100 | 4 min · 100 | 4 min · 100 |
| The library, new buses (limit 30) | 26 min · 71 | 13 min · 100 | 22 min · 84 | 9 min · 100 | 9 min · 100 | 12 min · 100 |
| A park or a beach, new buses (limit 10) | 9 min · 61 | 11 min · 45 | 6 min · 78 | 2 min · 100 | 4 min · 100 | 3 min · 100 |
| A plane or train out of town, new buses (limit 60) | 53 min · 100 | 38 min · 97 | 48 min · 93 | 19 min · 100 | 10 min · 100 | 305 min · 0 |
| Work, new buses: jobs in 45 minutes (bar 25,000) | 61,000 · 99 | 48,400 · 95 | 47,500 · 73 | 116,500 · 100 | 178,900 · 100 | 3,400 · 0 |
| Minutes to the nearest stop, new buses | 4.5 | 6.7 | 7.5 | 3.6 | 2.5 | 11.1 |
| **Whole week, new buses**, in 100 | **35** | **25** | **56** | **100** | **84** | **0** |
| ...with a park and a library close by, new buses | 89 | 66 | 73 | 100 | 84 | 0 |

<!--/measured-->

"New buses" is the region's redrawn map (`reach/REDRAW.md`), averaged over four sets of departure times. It stops at the county line, so
Smithfield's second half is today's bus again. `output/places_smithfield_line.json` has the line we tried for it.

## How it's made

Run from `data/`, in this order.

| Step | Script | What it does |
|---|---|---|
| 1 | `scripts/places_osm.py`, `reach/fetch_whole.py` | the maps, timetables and lists the rest reads (`raw/`, not committed) |
| 2 | `scripts/doctor_places.py` | general practices and clinics, from the federal registry |
| 3 | `reach/from_lines.py feed today` | turns the saved bus map back into a timetable; `SEED=2` and up for other departure times |
| 4 | `scripts/places_week.py people`, `ride`, `write` | who lives in which home; the week from each one, today and on the new map → `output/places.json` |
| 5 | `scripts/places_heights.py`, `scripts/places_canopy.py` | heights and trees for the drawing |
| 6 | `scripts/front_places.py` | the drawing's files, `front/places/*.json`, and `output/front_places.json` |
| 7 | `scripts/front_six.py` | writes the lists, the table and the bars into `index.html`, and the table above |

`scripts/front_numbers.mjs` then checks the words around them, and `npm run check` runs it.

## What it leaves out

- The circle is drawn straight, so it can cross a road that's hard to cross on foot. People on the far side of water are left out by hand:
  Hodges Manor 9, and smaller numbers elsewhere (`left_out` in `output/places.json`).
- The census gives people by the block. Which home on the block they're in is our guess.
- Newport News's old train station, which closed in August 2024, is taken out here. OpenStreetMap still has it.
- A ride is timed at three departures twenty minutes apart. When a bus comes every ten minutes those three are the same wait, which is why
  the new map is averaged over four sets of departure times.
- Cars, rents, ages of houses and children's share come from the American Community Survey for block groups, with wide margins.
