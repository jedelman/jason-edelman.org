# Upcycle the Suburbs

Jason, 2026-12-02: "getting econometrics on turning subdevelopments into high density walkable neighborhoods. Ghent
streets was a warmup." It grew out of the Hampton Roads transit model's finding, in his words: "Shorter trips not
faster transit."

Served at `/upcycle-suburbs/` as one sub-site (Jason, 2026-12-07: "All these artifacts, all these studies - one
project. "Upcycle the suburbs". Unsprawl is the capstone. Let's get em all on jason-edelman-org as a sub site.").
`index.html` is the front door; each study is a folder beside it. `scripts/build.mjs` copies this folder but not
`data/`, `research/` or this README, so the pipeline and the notes stay in the repo and off the site.
`walkgraph.py` builds the walk graph all the studies share; `city/` puts them together.

**What's served now (2026-12-26, Jason: "Site could use some trimming!").** The site went from about 40,000 words to
about 12,000. `what-we-measured/` gives nine studies a paragraph and a picture each: `study-1` to `study-4`, `city`,
`car-free-hr`, `climate`, `cars` and `public-work`. Their folders stay here, and `scripts/build.mjs` (`FOLDED`)
redirects each old address to its heading. `study-4/rooms-3d.html` is still served. `permission/` and `unsprawl-hr/`
were cut to their findings; the full versions are in git before that date, and their methods are in the sections below.
Where a section below says "Page:", it means the file in the repo.

**How the pages are ordered (2026-12-27, Jason: "build salience chains - logical introduction of concepts and interleaving
explanation with narration to prevent the reader from getting fatigued. Humans don't have the same working memory you
do!").** The front page starts from the picture everything else is for, children playing in the street, and asks what
has to be true first: the week, the neighbors, the ground. It takes them one at a time through a neighborhood the reader picks,
and comes back to the street. "'Play in the street' doesn't check the box - it's a goal that requires all the other boxes to be
checked. It's a recognizable positive organizing image that connects everything else together, so we're not trapped in an anti
position" (Jason, 2026-12-27). So never count the street as one of the boxes, and lead with what we're for. Steps that tell
what happens in the neighborhood alternate with steps that give the idea it shows. Each brings one new idea, uses the same word for it every time, and
hands on to the next. The depth pages run in the same order, each opening on what the page before it left unanswered:
`reach/` (the whole week), `density/` (enough neighbors), `permission/`, `in-place/`, `unsprawl-hr/`, `precedents/`,
`small-trust/`. Tables, limits and sources sit behind folds. `what-we-measured/` is the notebook, and
`in-five-pictures/` stays short because the printed posters' QR codes point to it. The story's numbers:
[`data/six-places.md`](data/six-places.md).

**Getting there and staying open are two questions (2027-01-01, Jason: "this is a two sided equation - on the one side people need to
get somewhere; on the other side, there need to be enough people to get there to keep it open. Not the same thing. Density benefits
both").** The week (`reach/`) is the first side: parks, buses and paths answer it. The neighbors (`density/`) are the second. Don't use one
to answer the other. An earlier front page said a bus couldn't fix Poplar Hall's groceries, when only today's routes had been tried; one
new line does it (`data/scripts/poplar_hall_bus.py`). Across the region it takes a
new bus map, drawn from front doors outward and priced with Hampton Roads Transit's own hours: [`data/reach/REDRAW.md`](data/reach/REDRAW.md)
has the method, the numbers, who would lose a stop, and what nobody has checked. It replaced a network of every route every ten minutes plus
rapid lines (`upcycle_in_place.py`'s `network`, 54.8% and 73.1%), which cost about three times as much.

**The front page is one drawing that moves with the words (2027-01-01, Jason, after the street-smarts front page: "The treatment we
just gave Street Smarts - can we do that with the landing page in Upcycle the Suburbs?").** `front/drawing.js` draws it and
`front/front.css` lays it out; neither uses a library. It opens on all of us, a dot for every hundred, drops to one street in the
neighborhood you've picked, with children playing in it, and comes back to that street at the end with all the children who live nearby. Between them each step is
a view in `V` at the top of `drawing.js`, and a `<section data-v="...">` in `index.html` holds its words. To change what a step shows,
change its view; to add one, add both. `data/scripts/front_page.py` (the region and Ghent's ground) and `front_places.py`
(the six neighborhoods and the mall) write everything it draws into `front/` from the measured layers,
and their headings say which parts are measured, which are modeled and which are ours. `npm run check` compares the numbers on the page
and on the drawing with the files they came from (`data/scripts/front_numbers.mjs`). Without JavaScript the page shows
`front/street.jpg` and the first neighborhood's words, lists and table, and the buttons still switch the words. On a real street, don't name it, and don't mark anyone's house: the children, the neighbors and
the parked cars are ours, and the captions say so.

**Six neighborhoods, one method (2027-01-01, Jason: "Could we build for Charlestowne, Hodges Manor, East Beach, Downtown NFK, and Smithfield?
Those could be case study options for the reader to choose - identical methodology, different results. Then the reader could switch between
them to compare and see the different types and sizes of gaps"; and the next morning, "let's bring in Ghent").** The reader picks one and
every later step follows them there. The picker on the drawing switches at any point, and `?in=smithfield` opens the page in one. The lists,
the table and the bars are filled in by `data/scripts/front_six.py`. The few sentences about each place are written by hand, in the
`class="by" data-in="..."` blocks, and `front_numbers.mjs` checks the numbers in those. To add a place: a row in `data/scripts/places.py`, the steps in
[`data/six-places.md`](data/six-places.md), and its sentences. Poplar Hall told the story before. Its closer look, with the one bus line and the
two parks that would finish its week, is still in [`data/poplar-hall.md`](data/poplar-hall.md).

`in-place/` is the plan where nobody moves. Its bike and strip-mall work is written up in
[`data/bikeweek/README.md`](data/bikeweek/README.md), not here, because GitHub stops rendering this file partway down.

## The direction (Jason, 2026-12-03)

"It's _mostly_ about shops and jobs. When I say "dense" I'm referring to Jane Jacobs' "dense mixture of uses" not
just to housing density. We should ask about what proportion of the tax bill streets cost compared to other items -
schools, police, fire, libraries. And Marohn - the guy who advanced the linear street feet argument - makes the
argument from utilities upkeep per linear street foot, not just road surface. Tax base and housing matter because
they affect equity, but keep in mind this is a qualitative as well as a quantitative argument."

Jason, 2026-12-03, later: "I think this has to do with geometry - with the connectome of each neighborhood. Compare
downtown and Ghent with the area around Military Circle, particularly looking at transects where you're walking along
high speed roads. What's your frontage frequency, what's the walking speed rate of change on your viewsheds, and
what's your shop variety and job choice like? There are a lot of concrete deserts in Norfolk - people generally don't
walk or even bike by choice unless they're downtown or in East Beach. That's not even getting into the Chesapeake
Boulevard corridor. We need to consider compounding measures at human scale and connect them to the infrastructure
choices we're making . We should also be looking at historical capex at the city - I know that's in the budget data
but not always tagged by neighborhood"

Jason, 2026-12-03, third: "For the qualitative, we can use behavioral indicators as a proxy. If there are any mobility
datasets that show walk preference that would be a strong correlator. For study, let's keep pushing the connectome;
I'd like to show the contrast or symmetry between physical and behavioral topologies"

## Study 1: what's a walk away (Norfolk, draft)

Every home in Norfolk, the walk along its streets to the nearest cluster of shops, the jobs within a half-mile walk,
Jacobs's four conditions, the tax bill by function, the sewer mains per home, and value per acre, by civic league,
grouped by the median year built of each league's single-family houses. Page: `study-1/index.html` (reads
`leagues.json`, `mixture.json` and four map rasters).

| Era | Homes | Median walk to shops | Within ¼-mile walk | Jobs within ½-mile walk | Sewer main per home | Value per acre |
|---|---|---|---|---|---|---|
| before 1930 | 12,943 | 983 ft | 67% | 1,426 | 29 ft | $2.44M |
| 1946–70 | 51,891 | 1,877 ft | 33% | 164 | 41 ft | $1.26M |

- **Shops.** Postwar homes walk about twice as far to shops, and the gap holds within rings of distance from downtown
  (0–2 mi: 932 vs 2,321 ft; 2–3 mi: 1,228 vs 1,941 ft). It holds with 1, 5 or 20 shop jobs as the cluster threshold.
- **Jobs.** At 2–3 miles out, jobs within a half-mile walk are about equal (543 vs 597): the jobs gap is mostly
  location; the shops gap is form.
- **Jacobs's conditions.** Postwar leagues are last or next to last on all four (jobs per 100 residents 23 vs 75;
  intersections per sq mi 148 vs 237; middle half of building years 12 vs 42 years; residents and jobs per acre 10.7
  vs 21.4). The walk bends about the same (1.69 vs 1.64 times the straight line); 68% of postwar parcel land is
  zoned single-family against 45%.
- **Tax bill.** Of each dollar Norfolk raises itself ($726.9M, FY2026), schools take ~26¢, police 11¢, fire 9¢,
  streets ~1.9¢, libraries 1.6¢. Virginia pays street upkeep per lane-mile ($34.6M, 97% of street operating). The
  city keeps 2,186 lane-miles, says asphalt lasts 8–12 years and costs $120,000 a lane-mile to resurface, and aims
  for 50 lane-miles a year (35 in FY2024): a 44-year cycle; the asphalt's life would take $22–33M a year against $6M.
- **Pipes.** 41 vs 29 ft of city sewer main per home; at HRSD's 2013 unit costs, $10,974 vs $8,373 per home. Rates,
  not taxes, pay for it. Marohn's ratio (taxable value per dollar of public works, here only sewer mains plus one
  resurfacing, so a floor): $27 vs $19, against his "Somewhere between 20:1 and 40:1".
- **Equity.** About 9% of households in both have no car; 63% of postwar ones live beyond a quarter-mile walk of
  shops, against 29%, and there are four times as many.
- It's a cross-section: era stands in for form and also carries location, house size and Norfolk's history of who
  could buy where. It counts what's near, not who walks it: the qualitative side isn't here yet.

## Study 2: the walk itself (Norfolk, draft)

Eight walks, measured every five feet at 1.4 m/s: Granby Street (downtown), Colley Avenue and 21st Street (Ghent),
Pleasant Avenue (East Beach), Brambleton Avenue, and North Military Highway, Virginia Beach Boulevard and Chesapeake
Boulevard. What fronts each side (curb, sidewalk, parcels, parking, curb cuts, building faces), what the eye gets
(sight lines against building footprints), what's within a ten-minute walk, pedestrian crashes, the network's reach
and loops by neighborhood, and the city's street capital FY2010–FY2027. Page: `study-2/index.html` (reads
`transects.json` and `study2.json`).

| Per minute on foot | Granby | Colley | Pleasant | N Military Hwy | VB Blvd |
|---|---|---|---|---|---|
| Posted speed, curb to curb | 17 mph, 34 ft | 25, 68 | 24, 35 | 45, 149 | 39, 111 |
| Buildings at the sidewalk | 2.4 | 1.7 | 2.4 | 0.2 | 0.5 |
| Seconds beside parking | 5 | 13 | 7 | 46 | 44 |
| Seconds without a sidewalk | 1 | 3 | 8 | 16 | 25 |
| Seconds between new buildings in view | 7.6 | 4.0 | 2.8 | 14.6 | 10.4 |

- **Military Circle isn't empty.** Within ten minutes of a point on North Military Highway: 931 retail and food jobs
  and 63 storefronts opened since 2019, more than on Colley (692, 40), fewer than 21st Street or Granby. The
  difference is the walk.
- **Deaths.** Seven pedestrians killed within 100 ft of that mile, 2016–2025; five on the 500 block, mid-block, four
  of them between 9 p.m. and 1:30 a.m. No other walk had more than one. Crashes per mile aren't risk per walker.
- **Connectome.** Reach (parcels reachable in ten minutes on streets ÷ within the same circle) is 63% for leagues built
  before 1930, 52% for 1946–70; Military Circle 46%. Meshedness 0.22 vs 0.15.
- **Capital.** $293.8M of general capital on streets FY2010–FY2027; walking and biking $37.3M (13%). 77% is in
  citywide programs the plans don't place. The strip roads appear only for a bridge repair (Military over VB Blvd)
  and drainage (Chesapeake, excluded as not streets).
- Data flaws found: the crash file's yes/no flags read "Yes" for nearly every crash from mid-2024 (injury and death
  counts used instead); the city's sidewalk line layer is missing most of downtown Granby (the polygon layer is
  used); driveway polygons are house driveways only (OpenStreetMap service roads added for commercial entrances).

## Study 3: two maps of Norfolk (draft)

The network read twice, tract by tract. As built: reach, the streets most walks would use (walk-scale betweenness,
paths up to 840 m, the top tenth by length) and whether they're posted 35 mph or more, and how much of straight-line
nearness to jobs the streets keep. As used: walking to work by choice (ACS B08141: walkers from households with a
car), LODES home-to-work flows walked block to block, pedestrian crashes, and 3.4 million Lime scooter and e-bike trips
of a mile or less, by start tract, per resident. Page: `study-3/index.html` (reads `topology.json` and
`walkflows.json`).

| Era | The streets keep | Busiest walking streets fast | Jobs within a 20-min walk | Walk to work by choice | Short scooter trips a year per 100 residents |
|---|---|---|---|---|---|
| before 1930 | 65% | 4% | 6.4% (6.2%) | 6.6% (4.7%) | 426 (298) |
| 1946–70 | 50% | 25% | 1.7% (1.7%) | 1.7% (1.4%) | 92 (42) |

In brackets: without the five tracts beside Old Dominion and Norfolk State.

- **Symmetry.** Spearman across 77 tracts: reach against walking to work by choice 0.22, against short scooter trips
  per resident 0.51; jobs within a walk against them 0.29 and 0.60; fast share of the busiest walking streets
  against choice walking −0.31. All walking to work and scooter trips agree at 0.50. The streets line up best with
  the behavior counted most fully; scooter placement and riders-aren't-walkers keep that a suggestion.
- **Funnel.** Fast streets are 11% of the walk network and 15% of its busiest tenth, and carry 34% of pedestrian
  crashes (0.26 a mile a year against 0.06) and 31 of 59 deaths. The tract holding the Military Circle, Janaf and Lake
  Taylor civic leagues: 62% of its busiest walking streets are fast.
- **Nearness kept.** 5.0% of residents' jobs are within 20 minutes as the crow flies, 2.9% on streets (59% kept).
  Hubs: Ghent with the medical center keeps 74%, downtown 64%, the Military Circle tract 22% (28 of 130).
- **Exceptions.** Downtown: 16% of residents' jobs a walk away, 4.6% walk (±3.9 points). Highland Park: 289 choice
  walkers (±166) against 82 residents with a recorded job within a walk (students working for their university are
  generally outside unemployment insurance, so outside LODES; Virginia's rule not checked). Berkley: the third-most
  short scooter trips per resident, 97% within the tract, and no choice walkers. East Beach is invisible to both the
  commute census and the scooters.
- **Where the walkers go** (CTPP 2017–2021, B303202, workers in households). Of 2,814 who walk to work from Norfolk
  households, 42% work in their own tract, 33% in a tract next door, 20% farther in Norfolk, 5% in another city. The
  barrier test: of commuters to the tract next door, the share who walk, by what runs along at least half the border
  (within 100 ft): slower street 19.7% (90% interval 10.2–28.9%), no street 7.2%, fast street 9.9% (3.0–14.7%),
  interstate 4.4%. Inconclusive: a few routes carry most walkers and the intervals overlap. At 0.75–1.5 mi it's 24.3%
  against 3.5%; without the five university tracts, 10.5% against 3.5%, overlapping again. What it shows: walks cross
  barriers when the job is close (Ghent to downtown, 140 of 250 ±101, no street along the border; West Ghent to
  Ghent, 60 of 165 ±47, across the Midtown Tunnel's approach). Telling road from place needs counts at crossings.
- **The Navy.** B302103 counts 11,473 walkers from Norfolk tracts, all workers; 7,405 of them live and work in the
  naval station's tract (barracks). The household tables leave them out, so every Study 3 walking figure does too.
- Behavioral data inventory (checked 2026-12-03, on the page): HRT stop boardings and VDOT counter files need a
  request; Strava Metro is licensed to agencies only.

## Study 4: the connectedness of human spaces (draft)

The ground between the buildings, measured the way it's felt (Jason: "the connectedness of human spaces I think is
the question"), then what each home is turned toward, priced (his "exposure in the winemaking sense"). Page:
`study-4/index.html` (reads `spaces.json`, `exposure.json`, `rooms-*.png`).

- **Puddles or a sea.** Parking lots, gaps of 10 ft or less closed, in the 101 civic leagues of 50+ acres. Ghent
  Neighborhood League has 10.5% of its ground in parking, Military Circle 50.6%; buildings cover 24.9% and 20.3%. The
  lot a parked car sits in (area-weighted mean lot): 1.3 acres against 19.9. Military Circle's largest lot (34.8
  acres) is about every lot in Ghent put together (35.5). Share and lot size rank together (Spearman 0.58), and not in
  step.
- **Rooms** (isovists: rays every degree to 300 ft from open ground on a 10-ft grid, footprints as walls, water
  excluded; enclosed when half the view meets a building within 100 ft; rooms join at 8 neighbours). Ghent: 44% of open
  ground enclosed, largest room 57.5 acres, 705 parcels facing into it. Military Circle: 6%, 0.9 acre, 3 parcels. From
  a parking space to the nearest building, median 36 ft against 103. The contrast holds at 75/100/150 ft and
  40/50/60%; Ghent's largest room swings widely (it sits near where its rooms join up).
- **Variety** (effective number of faces within 100 ft at enclosed spots, Hill order 1). By parcel: Ghent 3.2,
  Wards Corner 3.1, Military Circle 1.0. By decade, Wards Corner drops to Military Circle's 1.0. Jason's eye puts Wards
  Corner's neighbourhoods with Ghent, so age isn't the felt measure. Gating rooms on variety fragments them: weight,
  don't gate.
- **Wards Corner has both** (4,000-ft windows on three corners; streets take their nearest frontage's zoning). Around
  all three corners the houses are rooms (residential ground 72% enclosed near Ghent's, 45% near Wards Corner's, 54%
  near Military Circle's, which is Poplar Hall). The shops part: commercial ground 33% enclosed near Ghent's corner, 8%
  near both Wards Corner's and Military Circle's. By civic league, Wards Corner's residential ground is 49% enclosed
  with 3.1 parcels' faces; Ghent's 58% and 3.6.
- **Terrain and exposure** (single-family sales since 2020, n = 15,175, of which 15,128 have a front to face; within
  civic leagues; 90% intervals from resampling leagues). Per doubling of distance, citywide: water about −5%, fast
  road about +3%. Facing (front = toward the addressed street): fronting a fast road −8.6% [−11.6, −5.8]; backing onto
  water within 400 ft +6.7% [+3.5, +9.6], facing it +1.4% [−0.6, +3.5]. The signed exposure sum (six sources, in front
  and behind) gets the directions right but predicts no better than two distances: out of sample, within leagues,
  74.0% → 74.3–74.4%; across leagues, distance 61.3%, exposure 60.5%, house alone 59.0%. The neighbourhood itself is
  the big step.
- **Three corners.** Ghent's corner is a peak (shops $2.5M/acre near it), Military Circle's a pit ($1.0M at the
  corner, $1.5M 2,000–3,000 ft out), Wards Corner between. Within 2,000 ft of Granby and Little Creek no home is
  assessed at $600k+; 4,000–8,000 ft out, 6–8% are.
- **In three dimensions** (`study-4/rooms-3d.html`, reads `rooms3d-*.json` and `rooms3d-*-5ft.png`/`-10ft.png`; Jason:
  "Similar to Descent 2's 3d wireframe maps ... wireframe+color to get a sense of how the topology is human or not").
  The footprints raised to their LiDAR roofs (USGS 3DEP, VA_HamptonRoads_B23, flown 19 and 25 February 2024, the trees bare; 18 tiles), as a wireframe coloured
  by the room each wall makes, with a stand-in-it view and the isovist drawn around you. The survey classifies only
  ground, water and noise, so the footprints split roofs from trees: a roof is the median of each cell's highest
  return, less the ground, with cells under a crown left out (half or more of their high returns are ones a pulse went
  on past; a bare roof's median is 0%, a crown's 93%). A footprint wholly under a crown takes the median of standing
  buildings measured within 300 ft (106, 108 and 26 of them), drawn violet. A crown is a cell outside the footprints
  with 8+ returns 8 ft or more over the ground.
  Buildings walling rooms: median 25 ft around Ghent's corner, 18 around Wards Corner's, 17 around Military Circle's.
  From open ground at eye height (5.5 ft, 120 rays to 300 ft): in a room, wall tops rise 17°, 13°, 12°; out of a
  room 5°, 0°, 0° (more than half the view meets no wall within 300 ft). Sky view factor past the walls in a room
  81%, 85%, 85%; with every crown counted solid, as in leaf, 46%, 35%, 66%. Wards Corner's rooms have walls nearer Military
  Circle's and the most canopy of the three. (Before cells under a crown were left out, oaks over its houses read as
  roofs and put its walls with Ghent's.) The windows' largest rooms are the window's, not the league's: at Military
  Circle that's 11.3 acres of Poplar Hall's houses.
- **What the laser saw** (`study-4/surfaces.html`, reads `surfaces.json` and `surfaces-*-intensity.png`/`-classes.png`;
  Jason: "I'm wondering if we can infer surface from it - asphalt vs grass vs pavement vs roof"). The LiDAR's
  intensity (single returns, the sensor's recorded value, not a calibrated reflectance) against the city's own layers
  (Road, Sidewalk, Driveway, Parking, Buildings, the rest of each parcel as yard), in 2½-ft cells over all 20 tiles.
  Asphalt against the rest is clear: a sidewalk cell reads brighter than a road cell 95% of the time, a yard cell
  96%; roads against parking lots 53%. Concrete against grass is rough: 83%. Two cuts (43,800 and
  49,600) sort road cells 88% asphalt, sidewalks 80% concrete, yards 72% grass. A map from the LiDAR alone (crowns
  and roofs by height and returns, ground by intensity) calls footprints roofs 91–96% of the time. Paved share of the
  ground the laser reached: Military Circle 87%, Ghent 78%, Wards Corner 64%. Main roads (class 2) read darker
  than residential streets (class 3) at all three corners, a reading on paving age the city's open data can't check.
  Flight lines agree (r 0.79–0.98) and scan angle barely matters, so no correction is applied. Winter flight; the
  labels are uses, not materials.
- **A second witness: the summer photograph** (same page, `surfaces-*-photo.jpg`/`-both.png`; Jason: "I'll get USDA's
  NAIP for you", with its image service). USDA NAIP, flown 20 June 2025 at 30 cm, red, green, blue and near-infrared,
  averaged to the same 2½-ft cells; it sat 2½ ft south and 2½ ft east of the city's map in all three windows and is
  shifted back. Open ground only (10 ft from any crown: the summer photo sees leaves). Out of sample (fitted on two
  windows, scored on the third), concrete against grass goes from 72–80% by intensity to 83–91% with the photo; NDVI
  also tells asphalt from concrete (inside parking lots, away from grass, 88–93% agreement with the laser's split),
  the photo's plain brightness doesn't (65–67%). The two agree on grass or not for 91–92% of open ground; where they
  agree the city's map matches 91–99%, where they disagree it's a coin toss (edges; the tennis courts' green paint).
  Open yards on house lots are grass to both (82–93%); the yards that aren't are on vacant, commercial and industrial
  land (Ghent window: 62% of open yard on vacant parcels, 47% on commercial and industrial), which a sample of the
  photo shows as gravel and dirt storage yards, car lots and unmapped parking. 38% of Wards Corner's sidewalk cells
  read as grass to both: drawn over the planting strip, a sample shows. The laser's bright/darker roof split holds
  up in the photo (91–95%). Gravel and bare dirt fall in with concrete on both maps.
- Fixed 2026-12-04, against the exploratory runs: water inside civic-league lines had been counted as open ground.
  Colonial Place's enclosure goes from 39% to 57%; Ghent's largest room holds.

## The rest of the city: what the four add up to (draft)

Jason, 2026-12-06: "can we put all this research together? What conclusions can we draw for the rest of the city?"
Page: `city/index.html` (reads `city.json`). The claim: a walk needs streets that connect, shops at the end of them,
and rooms rather than seas between; the studies each found one missing somewhere, and across the city they come
apart.

- **Two scores per civic league** (91 with 200+ homes and a street network): connected streets (intersections per sq
  mi, reach, meshedness, minus dead-end share) and shops within a walk (walk to shops, share within a quarter-mile,
  jobs within a half-mile), each the mean of rank scores, so zero is the middle league, not a grade. Within each
  score the measures agree (Spearman 0.40, 0.66); the two scores, 0.25. Parking rides with shops (0.64), not streets
  (0.04). Value per acre with streets 0.44, shops 0.40 (tax-exempt public housing out).

| Kind | Leagues | Homes | Walk to shops | Within ¼ mile | Reach | Intersections/sq mi | Zoned single-family | Value/acre |
|---|---|---|---|---|---|---|---|---|
| both | 28 | 31,057 | 1,202 ft | 60% | 62% | 225 | 46% | $1.42M |
| streets, no shops | 19 | 22,361 | 2,458 ft | 19% | 57% | 227 | 77% | $1.01M |
| shops, few streets | 19 | 19,306 | 1,230 ft | 59% | 44% | 129 | 54% | $0.92M |
| neither | 25 | 15,241 | 2,909 ft | 13% | 39% | 120 | 78% | $0.82M |

- **Era doesn't sort them.** Of 53 leagues built 1946–70: 9 both, 10 streets only, 14 shops only, 20 neither; 3 of
  10 pre-1930 leagues lack at least one half. Wards Corner's league is "both" by a hair (shops score 0.01).
- **Repairs, as readings:** streets without shops point to permission (corner shops by right; the shape of the Ghent
  Streets argument, Jason's call whether it carries); shops without streets to connections; neither to both.
- **Behaviour** (Study 3's 77 tracts, rank partial correlations): jobs within a walk with reach held fixed 0.22
  (walking to work by choice, at the edge of chance) and 0.48 (scooter trips of a mile or less); reach with jobs held
  fixed 0.10 and 0.33. Shops are the stronger lever; streets add most to the shortest trips.
- **48 commercial nodes**: blocks with 5+ retail and food jobs linked within 660 ft (centre to centre), groups of 100+
  shop jobs; ground = the census blocks (TIGERweb outlines) plus 330 ft, less water. They hold 16,271 of the city's
  22,015 retail and food jobs. 31 of 48 enclose under 15% of their commercial ground (Ghent's corner 31%, downtown 29%,
  Wards Corner's node 7%, Military Circle's 4%), hold 55% of the nodes' shop jobs, and are the nearest shops within a
  ten-minute walk for 18,647 homes. Fast-street share against commercial enclosure: −0.70; median fast share 40% in
  those 31 against 14%. Ten pedestrians killed 2016–2025 on the overlapping ground of three North Military Highway
  nodes by Military Circle (counted once); no other node more than two. 44% of homes are within a ten-minute walk of a
  node starting from any corner on the blocks' edges, 33% starting from block centres.
- First pass used 660-ft circles round block centres for a node's ground: superblocks (Janaf, the malls) lost their
  arterial edges and read 0% fast. Replaced with block outlines (`fetch_blocks.py`).
- Limits: cross-section; relative scores; LODES places jobs at the reporting establishment; the planimetric parking
  layer misses gravel and unmapped lots; crash counts aren't risk.

## What permission would buy (draft)

Jason, 2026-12-06: "Can we quantify the effect of restrictive zoning? How many more shops would open if they were
allowed to? What would the impact in rent and spending look like?" Page: `permission/index.html` (reads
`permission.json`). Every number is marked measured, modelled or borrowed. The claim: shops on the corners of the 19
streets-no-shops leagues (22,361 homes) would put most of them within a five-minute walk of one; the effect on rents
and values is small, and Norfolk's own sales can't tell it from zero.

- **Measured, who lives there:** median household income $72,500 in the 19 leagues against $68,654 in the 28 "both"
  leagues (ACS 2019–2023 block groups); 4.3 homes per land acre against 5.9; 258 homes within a five-minute walk of
  the median home against 406; one small shop (assessor classes 418, 420, 428–431, 439, 440) per 324 homes against
  one per 104. Money isn't what's missing; neighbours close by and shops are.
- **Measured, the shops that are left:** 673 small shops citywide, 477 of them 150 ft or more from a fast road; 15 on
  SF-/MF- lots (6 SF-T, 9 MF-NS), 12 built before 1960, 5 in Fairmount Park, 4 in the 19 leagues; median 2,324 sq ft.
- **Measured, the price of a short walk** (Study 4's 15,175 sales, within league, fast-road distance held fixed, 90%
  league-bootstrap intervals), walk to the nearest small shop off a fast road against 2,640 ft or more: under 300 ft
  −4.5% [−9.2, +1.7]; 300–660 ft +1.0% [−2.6, +4.5]; 660–1,320 ft +2.0% [−0.3, +4.8]; 1,320–2,640 ft +0.2%. A hump,
  the shape Matthews (2007) found in Seattle's gridded neighbourhoods, and none of it clear of zero. Against Study 1's
  clusters (mostly on fast roads) every band reads lower; 300–660 ft −3.0% [−5.2, −0.3].
- **Modelled, siting:** greedy over 1,297 qualifying corners (3+ ways, in the 19 leagues, 150 ft+ from a fast road),
  each the one bringing the most homes newly within 1,320 ft of any shop: 10 shops 3,909 homes, 25 8,046, 75 15,202
  (14,162 in the leagues, of 15,356 there now beyond five minutes); saturates at 120 shops; 253 homes in the leagues
  have no qualifying corner within reach. Best case.
- **Modelled, values, rents, tax** (every residential parcel's band moved, all 200 draws): 25 shops, 7,148 parcels
  ($2.73B) move band, value +$21.8M [−18.0, +69.0] (+0.8%), tax +$268k a year [−221k, +849k]; 5,396 renter households,
  +$14 a month [−3, +35] if rents follow values. 75 shops: +$41.9M [−22.8, +124.6], +$1.52M a year in rent across
  8,570 renter households, +$15 a month each. At 3% (about the middle of the before-and-after studies), 25 shops would
  be ~$82M in value and ~$38 a month per renter household.
- **Modelled, the ceiling:** at the "both" leagues' rate per home the 19 would have 216 small shops (69 now); scaled
  for thinner walksheds, 137. Off fast roads only, 75–135 more. Roughly 70–150 more in the long run. Gibbs's rule
  (800–1,000 households per corner store, no data given) says 22–27.
- **Borrowed, uptake:** DC's 2016 corner-store rules: ~6,237 eligible addresses, 7 applied in ten years, 5 of the 6
  approved already had a grocery, "essentially zero" new stores (Blais 2026). Spokane's 2012 pilot: none reviewed by
  2017. NYC dropped its 2024 proposal; Seattle (Dec 2025) and Toronto are too new. Nobody publishes uptake per lot.
- **Modelled from borrowed, spending:** 21,899 households × BLS CE 2025 South means = ~$160M a year on what a corner
  shop sells, ~$79M eating out. The metro's mean convenience store sold $1.40M (2022 Economic Census): 25 would need
  22% of that pool, 75 would need 65%. Entry studies (supercenters, dollar stores) find diversion within 1–2 miles and
  no rise in total household spending: mostly a move, not new money. Norfolk's asking retail rent ($14.75/sq ft NNN,
  Q3 2026) puts the median surviving shop at ~$34,000 a year.
- Sources and grades: `research/permission-sources.md` (compiled by a research agent; the uptake, price, diversion
  and benchmark figures used on the page were re-checked against their pages or files).
- Limits: cross-section; SF sales applied to all residential parcels; rents following values is an assumption;
  siting is a best case; buildings, not storefronts; regional spending means; borrowed price studies are of big
  stores elsewhere.

## Drive less, walk more (draft)

Jason, 2026-12-06: "Norfolk doesn't have the data but we can do city level comps! Can we link this to the IPCC's
climate goals? Maybe households spend the same but they drive less and walk more". Page: `climate/index.html` (reads
`climate.json`). Every number is marked measured, modelled or borrowed. The claim: where more people live near a
shop, households shop as often and walk more of it; for the homes Norfolk's corner shops would reach, that's more
walking and a little less driving, well under 1% of the 2030 cut on the IPCC's 1.5 °C pathways. Since 12-07 it
leads with the car: a car fewer is about 6,100 miles, and the shops don't shed it (`cars/`, below).

- **Measured, distance decides** (2017 NHTS, 55,169 visits to buy goods in the 52 metros of 1M+): walked under 1/4 mi
  66%, 1/4–1/2 35%, 1/2–1 15%, 1–2 2.5%, past 2 almost none. Meals 80%, 53%, 24%, 4%. Only 7% of goods visits are
  under 1/4 mi; 55% are over 2 mi.
- **Measured, near a shop per metro** (LODES 2017): share of resident workers within 1,100 ft straight line of a block
  with 5+ retail or food jobs. That pair reproduces Norfolk city's walk-graph share (50.4% of homes within 1,320 ft
  of a shop, now written by `analyze_permission.py` as `homes_within_5min_now`). Range 25% (Birmingham) to 70% (New
  York); Virginia Beach–Norfolk 43%.
- **Modelled, across 52 metros** (OLS, 1,000 metro resamples, 90%), per ten points of residents near a shop with the
  block-group density control: walked shop visits per household +11 [2, 20], driven −20 [−39, +4], all visits −6
  [−24, +15], walk share +2.9 points. Without the control +15 and −14. Same visits, more walked, fewer driven: the
  guess holds in direction. Near-shop share and density correlate 0.87. All miles driven: −865 [−1,840, +146] per ten
  points, mostly commuting and density, not shopping.
- **Measured, Norfolk's metro against the line:** 190 households sampled; 4.0 walked shop visits per household a year
  against 32.9 predicted (ratio 0.12 [0.003, 0.28]); walks 1.0% of shop visits [0, 2.5%], third-lowest of 52; drives
  25,262 miles a household [21,746, 28,929], third-highest.
- **Why so little? The suspects** (`analyze_norfolk_walk.py`; Jason, 12-06: "why does Norfolk walk so little? There's a
  hidden variable here (I think it's petromasculinity, look it up, great paper)"):
  - The sample: the 1.0% is 12 walked shop trips by 4 of 190 households (8 by one couple, every walker 57–68).
    Unweighted, 6.1%, rank 35 of 52.
  - Pooled logit over 53,315 shop trips. Norfolk's odds of walking are 0.09 alone, 0.14 at the same trip length and
    0.27 with density at both ends. With the household held (income, cars per driver, carless, renting, age, sex,
    summer) they are 0.43 [90% 0.13, 1.39]: not separable.
  - Distance: 5.0% of its shop trips are within half a mile, rank 4 (median 13.5%). Fit on the other 51 metros, the
    line predicts it at 8.2%; with that share added, 3.1% (but the share is partly a choice too).
  - Adults' past-week walks: 5.8, rank 39 (median 5.1); any walk not for exercise: 35%, rank 5 (median 43%).
  - Petro-masculinity (Daggett 2018, a theory of politics and identity with no travel claim), by proxy:
    - pickups are 13.9% of household vehicles, rank 35 (median 11.9%; top San Antonio 20.7%);
    - a pickup household has odds 0.68 [0.48, 0.97] everywhere, which leaves Norfolk's at 0.41;
    - pickup × male 1.07 (p 0.82);
    - Norfolk's men walk no less than its women (6 and 6 walked trips; Norfolk × male goes the other way, on four
      households).
  - Summer: 1.07 (p 0.61). The hotter Gulf metros walk more.
  - Barriers cited (asked of some): no sidewalks 57%, rank 16; traffic or crossings 61%, rank 14.
  - The military, untestable: 5.9% of adults 16+ in the armed forces (ACS 2019–23, B23025), the most of 51; San Diego
    is next at 3.3% and walks 11%; the survey doesn't ask.
  - Of the 190 households, 56 are in Currituck and Gates, NC (50 from NC's add-on sample).
- **Concentration** (Jason, 12-07: "I think it's a question of concentration"). Three readings, each added to the line
  (near a shop + homes' mean log density, 51 metros, HC1):
  - **Shops.** Overall, not concentrated: 63% of its shop jobs are in blocks of 100+, against a median of 66%, and that
    barely predicts walking (p 0.19). Near home, they are concentrated. 43% of residents live within five minutes of a
    5+ shop-job block but only 23% of a small one (5–19 jobs); the 20% with only bigger blocks in reach is rank 50 of
    52. Small-near predicts walking (p 0.001, R² 0.47 → 0.59), and with it the any-shop share turns negative. Norfolk
    predicted 8.2% → 4.9%.
  - **Homes** (ACS 2019–23 B25001 over the 2023 tract gazetteer's land area; Hartford missing, CT planning regions):
    6.0% of homes are in tracts of 4,000+/sq mi (median 9.3%, rank 20 of 51). It has the median share at 2,000+
    (34.8%), but only 17% of that reaches 4,000 (median 27%, rank 13). Predicts walking (p 0.005, R² 0.58; the
    near-shop share drops out). Norfolk predicted 5.8%.
  - **Walking.** The top tenth of adults make 76% of walks that aren't exercise, the most of 52 (median 61%), but the
    90% range is 60–82% and unweighted it's 66%, rank 41.
- **The military as a place** (Jason, 12-07: "one armed forces member can change the mood of the whole bar. Two can take
  over", then "That's the concentration angle. Think like alcohol"). A mood works on a room, so this is tested by
  tract, not by person.
  - Sample: 29,533 tracts in the 52 metros with 100+ commuters and another tract within 1 mi (ACS 2019–23); tracts
    over 20% armed forces dropped as bases.
  - Outcome: walked to work, of commuters (B08301). Exposure: the armed share of adults in the other tracts within the
    circle.
  - Controls: own armed share, log homes/sq mi, log income (B19013), metro fixed effects; standard errors clustered by
    metro.
  - **Dose curve, 3 mi**, against 4.15% under 0.1%:
    - 0.1–1%: nothing;
    - 1–2%: −0.90 [−1.36, −0.43];
    - 2–3.5%: −1.32 [−1.95, −0.68];
    - 3.5–5%, 5–10% and 10%+: nothing.
    - The shape holds for civilian-only tracts (own ≤2% armed) and without Norfolk and San Diego. A dip, not a
      saturation.
  - **Dilution**, the 1–5% band against under 1%: −0.33 at 1 mi, −0.61 at 2, −0.92 at 3, −0.79 at 5, −1.02 at 8,
    −0.80 at 12, −1.11 at 20. It doesn't dilute, so it isn't room-sized: it's a district or region, or the land.
  - **Norfolk:** median tract 5.3% within 3 mi, none under 0.5%. It lives above the dip. San Diego's 5%+ tracts walk
    5.8%, its most.
  - **Fixed (12-07):** the first version scored tracts with no neighbour inside the circle as zero armed forces. That
    made a false early step at 0.5–2% (−0.73), and it went to the page and to Jason before the dose curve exposed it.
  - Caveats: work trips, not shop trips; bases sit on cheap land by wide roads.
- **A test on the street: Ghent Grab and Go** (`analyze_grab_and_go.py`; Jason, 12-06: "I see the same people walking
  and it's not many, so I do think a few of us are carrying the walks. The corner shop to test is Ghent Grab n Go").
  Predictions written down before any count:
  - The shop: licensed 2025-05-14 at 230 W Olney Rd; the assessor's parcel is 226 Olney Rd (class 428, convenience
    market, built 1979, zoned D-AD, where shops are already allowed). Apartments across the street at 225 W Olney Rd
    (class 406, built 2023), 875 ft's walk. A 7-Eleven is 715 ft's walk away.
  - Within a 5-minute walk: 113 homes in 2020, plus the apartments. Within 10: 2,087, of them 732 in the Ghent
    Neighborhood League and Ghent Square, all but 6 beyond five minutes.
  - Ghent's homes: 81% within five minutes of a small shop (assessor classes), but only 22% within five of a
    convenience store or supermarket on OpenStreetMap; 54% are five to ten minutes away, 24% farther.
  - Survey: adults who walk other than for exercise make 10.3 such walks a week (median 7.2, rank 50 of 52), and the top
    tenth of adults make 76% of them. Shop trips walked by length, 52 metros: 66% at ¼ mile or less, 35% at ¼–½, 15% at ½–1, 2.5% at 1–2.
    Norfolk's metro can't be read at those lengths: 23 trips under ½ mile from 11 households; one household made 6 of
    the 10 walked trips under ¼ mile, and one carries 65% of the weight at ¼–½.
  - Predictions: (1) few walkers, mostly seen before; (2) rivals for Ghent's side, 5–10 minutes away: distance says
    some walk, as a third do across the 52 metros; culture says the walkers come from the apartments and downtown and
    hardly any from Ghent; (3) more arrivals by car than on foot.
  - Limits: one shop, a few hours; the 7-Eleven splits the trade; no count from before it opened; drivers include
    people passing by.
- **Modelled with borrowed factors, the scenario** (permission study's homes newly within five minutes, × 0.979
  households per home): central = slope × 1/1.64 for self-selection (Cao 2008), × 72% replacing a drive (Handy,
  Clifton & Fisher 1998, Austin), × two legs of 1.0 mi: per household reached +69 walked visits [13, 120], −99 miles
  (0.4% of its driving), 0.04 t CO₂, 18 min walking a week. Generous (slope as is, all replace a drive, 1.98 mi): +113,
  −444 mi (1.8%), 0.18 t, 30 min. As Norfolk's metro walks now (× 0.123): +14, −20 mi, 4 min. 25 shops, 7,880
  households: central 313 t CO₂ a year [60, 547], generous 1,401, Norfolk-walks 63; 75 shops: 591, 2,647, 119. Handy &
  Clifton's own optimistic figure, 4.8 mi saved per resident per month, is 115–175 mi a household a year: near central.
- **Borrowed, the yardstick:** EPA 400 g CO₂/mi; a metro household's driving ≈ 10.1 t a year. IPCC AR6 SYR Table
  SPM.1, CO₂ from 2019: 1.5 °C −48% by 2030, −65% 2035, −99% 2050; 2 °C −22%, −37%, −73%. A corner shop is 0.8% of the
  1.5 °C 2030 cut for a household reached (3.7% generous); 1.8% (8%) for 2 °C. WGIII SPM C.6.2 lists "targeted
  infilling" and walking for established cities; C.8.2 says urban form "could reduce transport-related greenhouse gas
  emissions in developed countries"; Ch 8 §8.4.2.1: low-carbon urban areas are "highly accessible to shopping". No
  figure for a corner shop. WHO: 150 min a week of moderate activity.
- Sources and grades: `research/climate-sources.md` (compiled by a research agent; the figures used on the page were
  re-checked against their pages or downloaded files).
- Limits: across metros, not households, and confounded with transit, density and age; the access measure counts
  shop blocks bigger than a corner shop; Norfolk's metro sampled thinly (its walking is four households); one travel day annualised; the central case's
  two factors come from single studies, neither of a corner shop opening; only shopping miles move.

## A car fewer (draft)

Jason, 2026-12-07, after the climate page found the corner shop worth about 99 miles a year: "Let's go full anti car
then. That was my original goal anyway". Page: `cars/index.html` (reads `cars.json`). The climate page now leads with
the car and links here. The claim: in Norfolk, a shop within a walk doesn't go with fewer cars; more homes to the acre
and more jobs within reach do; a car a household can drop is worth about 6,100 miles, 2.5 t CO₂ and $6,500 a year.

- **Measured, Norfolk's block groups** (ACS 2019–23 B25044; 175 of 200 with 100+ households, ≤ 4 people a home and
  transit figures; 88,203 households, 1.61 cars each, 10.9% none). WLS by households, clustered by tract (75), on log
  income, renting, log homes per acre, people per home. Across each measure's interquartile range:
  - income ($47k to $86k) +0.22 cars, −10.7 points carless; renting (28% to 71%) −0.23 cars.
  - homes per acre (3.1 to 6.1) −0.084 cars [−0.14, −0.03]; per log unit −0.122; doubling −0.085.
  - jobs within 45 min by transit (6,276 to 41,684) −0.048 cars [−0.09, −0.004], +3.6 points carless [2.1, 5.2].
    Jobs within a 10-min walk +3.2 points carless; with both, transit keeps 0.014 a log unit (p 0.03), the walk's
    halves (p 0.22). Transit reach and density correlate −0.05: separate levers.
  - shops within a walk: none of six measures (small shop 5 min, one off a fast road, convenience store or
    supermarket 5 or 10 min, shop jobs 10 min) moves cars or carless distinguishably from zero. Convenience stores
    and supermarkets within 5 min go with more 2+ car households (+14.5 points for all homes against none, [7, 22]);
    31 of OSM's 62 convenience stores are 7-Elevens and Wawas.
- **Measured, 52 metros** (2017 NHTS households): Virginia Beach–Norfolk 2.18 vehicles a household (49th of 52 from
  lowest; middle 1.86), 3.4% none (5th-lowest; 7.3%). Drivers a household 1.97, the most of the 52 (1.70); vehicles
  a driver 1.12, 39th (1.09). So the excess is drivers. The line on near-a-shop and density (fit without Norfolk)
  predicts 1.81. Households (54,047): own block-group density −0.126 a log unit [−0.153, −0.099], agreeing with
  Norfolk's −0.122; the metro's near-a-shop share −0.03 per ten points [−0.07, +0.01].
- **Measured, the least-driven car** (vehicle file, BESTMILE, households with 2+): Norfolk's metro 6,136 mi a year
  (median 5,684; 131 households; 62% of households have 2+); 52 metros 6,330. An average vehicle: 11,694.
- **Borrowed, its worth:** 2.45 t CO₂ at 400 g/mi (EPA), 24% of the household's driving, 51% of the IPCC 1.5 °C 2030
  cut for it, 62× the corner shop's central 99 mi. CEX 2025 Table 2500: $12,292 a household on vehicles (purchases
  $5,023, fuel $2,503, other $4,765) over 1.9 vehicles = $6,470 per vehicle (by tenure, Table 1710: renters $7,446 a vehicle, owners $6,143; see *The car's
  cost, by household*, 12-18). AAA 2026: $12,863 a year for a new car
  at 15,000 mi, $10,992 at 10,000, of which ownership $8,506. Per 1,000 households: density doubled 85 cars, up to
  209 t, $550k; transit IQR 48 cars, 118 t, $311k; corner shop central 40 t.
- Transit reach: `data/transit/access_bg.json` and `access.py`, a RAPTOR router over HRT's GTFS (winter 2026–27),
  departures 7:30–8:20, jobs from LODES 2024 OD; see `data/transit/README.md`.
- Limits: cross-sections, so self-selection (one controlled study in Cao, Mokhtarian & Handy 2008 still finds density
  and transit job access associated with car ownership); density bundles parking and building type; ACS margins not
  carried; transit is today's schedule against 2019–23 cars; the least-driven car's miles are an upper bound; doubling
  a subdivision's homes doubles its households, so the saving is regional; parking freed not measured.

## Segregation (draft, no page)

Jason, 2026-12-07: "do you know about Segregation by Design and Arbitrary Lines? I'm wondering how much segregation has
an impact, and how it compares to other metros". `data/scripts/analyze_segregation.py` → `data/output/segregation.json`.

- **The books, from their publishers' pages.** Trounstine, *Segregation by Design* (Cambridge, 2018): local
  governments "generate race and class segregation", using "their power of land use control", "to enhance the wealth
  and resources of white property owners at the expense of people of color and the poor"; chapter 8 is "Locking in
  Segregation through Suburban Control". Gray, *Arbitrary Lines* (Island Press, 2022): zoning forced cities "into a
  pattern of growth that is segregated and sprawling", and its abolition is "a necessary—if not sufficient—condition".
- **Measured, 51 metros** (ACS 2019–23 tracts in the 2013 metro counties; Hartford out, because Connecticut's tracts
  now carry planning-region codes). Virginia Beach–Norfolk: Black–white dissimilarity 0.488, 4th-lowest (median
  0.590); five-group Theil H 0.165, 13th (0.211); poor–rich dissimilarity 0.404, the median. Its Black share, 29%,
  is 48th, so Black isolation is high anyway: 0.470, 37th (0.354). 29% of its H lies between its cities and counties,
  42nd (0.217); in Virginia counties are mostly cities, so this compares fairly only with Richmond (26%) and parts of
  Washington (43%).
- **Measured, Hampton Roads city by city.** Black–white dissimilarity inside Norfolk is 0.525, more than the metro's
  0.488 and the most of the seven cities with 15+ tracts (Portsmouth 0.500, Virginia Beach 0.411, Hampton 0.380). If every tract
  matched its own city, the metro's would still be 0.302. Households at $100k+: Virginia Beach 45%, Chesapeake 48%;
  Norfolk 30%, Portsmouth 27%. Under $35k: 15% and 16% against 26% and 30%.
- **Measured, across metros.** More segregated metros have fewer vehicles a household (−0.057 per SD of Black–white
  dissimilarity, p 0.03, with shop access, density, income and Black share) and more carless households (+2.0
  points, p < 0.001). Add whether the metro is in the Census Northeast or Midwest and both go: +0.002 (p 0.97) and
  +1.2 points (p 0.18). Walking: +0.9 points of shop visits walked (p 0.13), then −0.4 (p 0.65). So the link is
  region: the old industrial metros are the most segregated and the least car-owning. Norfolk's predicted vehicles
  move from 1.81 to 1.90 with segregation added (actual 2.18).
- **Borrowed, history (Wikipedia, paragraphs without inline citations):** Chesapeake (Norfolk County with South
  Norfolk) and Virginia Beach (with Princess Anne County) were both formed in 1963; the Princess Anne merger "became
  seen as a way to prevent the independent City of Norfolk from annexing more"; "In Virginia, cities are immune from
  annexation by each other." Checked later (12-16): cities may not file annexation against counties from 1987 until
  July 1, 2032 (Code §15.2-3201); see "Upcycled in place: who builds it, what the newcomers work at, who governs it".
- Limits: indices depend on tract size and where a metro's edge falls; 2019–23 segregation against 2017 travel;
  a cross-section of 51; Trounstine's own measures (city-level, over a century) are hers and aren't reproduced here.

## Redlined, and the work that's public (draft)

Jason, 2026-12-07: "There's definitely a HOLC map for Norfolk, I've seen it - find it. I think it'll be illuminating.
The transit question - separating work and errands - let's do that as well. And in Hampton Roads, work is a public
good. The shipyards, bases, universities, and ports produce most of the economic activity here, and none of those run
without public funding. Let's hit it with that lens, and see where it moves." Page: `public-work/`.

- **From the forms, the map.** Mapping Inequality (University of Richmond) holds the HOLC's "Norfolk" survey, October
  1939 to January 1940: 100 areas, 96 graded, from Newport News and Hampton to Portsmouth and South Norfolk, with
  their field reports. A and B areas: none with Black residents recorded. C: none majority Black (2 with some). D: 19
  of 30 majority Black. The reports name the Navy, a yard or government work among white areas' occupations 27 times
  in 73, Black areas' 4 in 19.
- **Measured, the same ground today** (2023 block groups, half or more of their land in one grade; ACS 2019–23).
  Households with no car: A 6%, B 6%, C 11%, D 23%, built after 1940 6%. Black D areas 29% (1.20 cars, $45k, 84%
  Black, 32,300 jobs within 45 min by bus); white D areas 10% (1.76 cars, $65k, 52% Black, 10,100 jobs). 87% of the
  six cities' households live on ground built after the map or outside it.
- **Measured, work against errands; nearer against faster** (920 block groups, six HRT cities; WLS by households,
  clustered by tract; income, renting and homes per acre held; per interquartile range). Work, jobs within 45 min by
  bus: +0.9 points carless (p 0.05). Errands by bus: −0.6 (p 0.06); shops within 800 m on foot: −0.2 (p 0.63).
  Shorter trips: jobs within 8 km +0.4 (p 0.29); median distance to work, shorter, +0.6 (p 0.11). Faster bus, the
  share of jobs within 8 km reached in 45 min: +1.2 (p 0.01), −0.041 cars (p 0.001), and it holds with nearness held
  (+1.2, p 0.01). So a faster bus, not a shorter trip, against the study's working guess; service may follow carless
  riders. Public work within 45 min: +1.5 (p 0.006), and it takes all-jobs reach's place when both are in.
- **Borrowed, how public the work is** (BEA). Government is 20.2% of 2022 jobs, the most of the 45 metros with
  900,000+ jobs (median 9.3%); military and federal civilian 11.2% (median 1.6%). Government is 25.5% of 2024 GDP;
  manufacturing at least 7.8% (suppressed in Portsmouth, James City + Williamsburg and Gates). "Most of the economic
  activity" isn't settled by these tables: about a third is direct government and manufacturing.
- **Modelled, who can reach it by bus** (the router, 7:30–8:20, median of six departures). Within 45 minutes:
  Naval Station Norfolk 5.9% of the six cities' households, Newport News Shipbuilding 4.8%, Norfolk Naval Shipyard
  2.5%, ODU 1.7%, at most 7% (Tidewater CC, Norfolk). From ground built after 1940: Naval Station Norfolk 3.8%, ODU
  none.
- **Measured, who works there** (LODES 2024 OD). 35% of shipyard workers live in majority-Black block groups, against
  24% of all workers; bases 25%, ports 27%. The block groups within 2 km of Newport News Shipbuilding are 64% Black.
- Limits: a grade isn't an experiment; cross-sections; LODES sees 8,134 federal jobs against BEA's 59,722 federal
  civilians, and no uniformed military, so bases are places here, not payrolls; Mapping Inequality's spatial data is
  CC BY-NC, the scans and descriptions public domain.

## Side by side: Hampton Roads and Barcelona (draft)

Jason, 2026-12-07: "What I'm trying to figure out is what it's going to take for this region to be car free. It's a
similar geography to Barcelona but with more coast and water, which should point to MORE density, not less!!" Then:
"It would be amazing to see a side by side dot map with people AND transit, with the ground color being classed into
industrial, retail/commercial, residential, and mixed. Car free means no household needing one." Page:
`car-free-hr/`, served at `/upcycle-suburbs/car-free-hr/` (Jason, 12-07: "This deserves its own page").

- **The frames.** 44 × 36 km each, on one 100 m grid at the same scale: Hampton Roads centred on Norfolk, Barcelona
  from Castelldefels to Badalona and inland to Terrassa and Sabadell.
- **Modelled, the people** (GHS-POP 2020, rescaled to the ACS 2019–23 by block group and the INE's 2020 counts by
  municipality). 1,138,816 against 4,304,923. On 940 km² of land against 1,176: Hampton Roads has less land in its
  frame, because more of it is water. Residents per km² of lived-in ground (residential and mixed): 1,995 against
  9,534. Around the average resident: 2,057 against 17,721 per km².
- **Modelled, the ground** (GHS-BUILT-S and -NRES 2020, OSM shops, industrial and military land). Building footprint
  150 km² against 149, under homes 120 against 100, so 105 m² of ground under homes per resident against 23. Mixed
  ground (homes with two or more shops or places to eat in the same 100 m square): 4 km² holding 7,108 people, against
  42 km² holding 1,127,331. Hampton Roads leaves 25% of its land open; Barcelona 55%.
- **Measured, the car-free test** (straight lines, 500 m; GTFS 7:00–9:00, a stop is frequent if one route leaves it
  8+ times each way; OSM food shops). Within 500 m of any stop: 57.5% against 76.8%. A frequent stop: 8.5% against
  69.8%. Frequent rail, metro or tram: 1.1% against 54.4%. A food shop: 37.5% against 83.9%. Both a frequent stop and
  a food shop: 5.9% (67,153 people) against 65.6% (2,825,096). If every HRT route ran every 15 minutes on the stops it
  has, the frequent-stop share would be 57.5% and both 31.2%: frequency first, then shops, then the people a shop
  needs.
- **Checked.** GHS-POP's block-group pattern in Hampton Roads correlates with the ACS at only 0.51 (one Norfolk block
  group 15,029 against 199), hence the rescale; 133,270 people moved. In Catalonia it runs 8–12% high in the middle
  half of municipalities. OSM in Hampton Roads: 70% of retail jobs and 69% of food and lodging jobs (LODES 2024) are
  within 150 m of a mapped shop or place to eat; Barcelona's map isn't checked.
- Limits: straight lines; the test is a floor (work, school and doctors aren't in it); the ground is read from
  buildings and mapped shops, not zoning; Barcelona's buses are undercounted (Sabadell's and Terrassa's town buses
  and the Generalitat's interurban buses are left out); one weekday's timetables (Rodalies and the trams from June,
  their feeds ending before November); the frames are mine.

## Unsprawled, redrawn: four floors, in fingers of city and country (2026-12-08)

Jason, 2026-12-08: "If we increase FAR we can get density without too much height. I'm aiming for 4 stories max."
Then, of the layout: "does the layout fit pattern 3, city country fingers? That would change a lot of people's lives".
It didn't, and drawn strictly the fingers emptied downtown Norfolk. Jason: "We can break the rules a little. Alexander
emphasized that the reality in the ground always supersedes any kind of rigid metric", and then "Loose 4 stories is the move". This is now the page. Script: `data/scripts/unsprawl.py`, whose docstring
holds the seven rules; the first version is its `barcelona=True` variant, and reproduces the numbers below exactly.

- **The rules that changed.** Four floors: every lived square holds 285 people (the downtown massing, street-smarts
  `/downtown/`: 446 a hectare of city lots at 40 m² of floor, blocks 0.64 of the land), on 3,900 squares, 39 km².
  Ten minutes from the country: every lived square within 805 m of country at least 700 m across (a 7-square disc
  fits); country is land that isn't city, bases, yards, ports or industry, plus water bodies of 1 km² or more, with
  smaller water closed into the country around it (disc of radius 200 m). Failing squares go back lowest first (5% a
  round, at least 10); 49 rounds. Built ground off the city, shops and offices included, is given back (dry: orchard,
  448.5 km²; below 2.10 m: marsh, 67.5 km²), and its food shops (470 of today's 594) and jobs (184,196) move to the
  nearest square of the new city.
- **Modelled, the shape.** Lived-in ground 528.7 → 39.0 km²; 516.0 km² given back. 10.7% of residents already live on
  the squares the new city keeps. Within half a mile of country 700 m across: 19.3% today, 100%; of country a mile
  across (a 15-square disc): 7.6% today, 23.3%. The layout keeps 79.9% of the four-floor squares placed with no
  fingers.
- **Modelled, the test in steps** (today's map → unsprawled). Today's service 5.9% → 18.6%; every route frequent
  31.2% → 65.9%; shops following people (61 new) 8.3% → 21.1%; both 56.2% → 79.0%. Barcelona: 65.6%.
- **Modelled, life.** Neighbours within 400 m 1,161 → 8,443. Food shop, median, 623 → 297 m with today's shops moved
  in, 300 → 224 m with shops following people. Jobs within 3 km 15,739 → 31,652 with the moved jobs (28,158 with every
  job left in place). HRT route-km within 500 m of residents 837 → 327.
- **Sensitivity** (both, today's service, jobs within 3 km): Intermediate curve 79.5%, 19.1%, 33,517; High curve
  77.9%, 17.5%, 30,239; sigma 0.4 km 81.2%, 19.3%, 28,394; sigma 1.5 km 69.8%, 12.8%, 45,125; residents alone 70.0%,
  7.3%, 28,452; Alexander's mile 72.5%, 10.6%, 17,732 (keeps 12% of the four-floor city); four floors with no fingers
  81.5%, 20.8%, 37,558 (79.5% within half a mile of country); the first version 82.0%, 20.2%, 33,724.
- **Modelled, every need** (2026-12-09; Jason: "Unsprawl should incorporate needs - we should have a proportional
  visualization (maybe a waffle chart) showing how the number of people whose needs are met by the layout changes").
  The reach measure (`data/reach/reach.py`: the weakest of eight needs, each at its hour, door to door on foot and by
  HRT) on both layouts inside the frame, people in 400 m cells, needs on ground given back moved to the nearest square
  of the new city as the model moves its food shops and jobs; play is a park or the country (open land half a mile
  across, less the water) within ten minutes' walk of the 100 m square. Every need: today 3.7%, every route every 15
  minutes 12.3%, unsprawled with today's buses 26.6%, both 49.7% (without the country counting as play: 3.7, 12.3,
  15.2, 31.5). Short only of the trip out of town, unsprawled with both: 23.4%. 25,000 jobs within 45 minutes 28% →
  95%; median 13,692 → 68,398. Script `data/reach/unsprawled.py`; data `unsprawl-hr/needs.json`; the waffles are the
  page's section "Transit to what".
- **Modelled, who moves where and what the ground becomes** (2026-12-09; Jason: "Can we get a Sankey on exactly how
  many people need to move where to make this happen, and a chord diagram on land use changes?", then "We should also
  do a waffle chart for land use before and after - the map is so radically different it's hard for people to see
  what changed"). `data/scripts/unsprawl_moves.py` (needs `pip install pot`): nobody on military land moves; anyone on
  a square the new city keeps stays, up to what it holds after; everyone else goes where the total distance moved is
  least (optimal transport on 400 m cells by city, POT's network simplex; Peninsula to Southside by the shorter of the
  HRBT and the Monitor-Merrimac, located from HRT's routes over the water). Movers 995,189 of 1,111,195 off the bases
  (median 4.8 km, 90th percentile 13.3 km; 12% under 1 km, 21% over 10 km); two in three stay in their city; 73,391
  cross the harbour; Virginia Beach +159,162, none of its own leave; the frame's slice of Suffolk is given back. Ties
  in distance are broken by the solver, so the Peninsula's split between Norfolk and Virginia Beach isn't fixed.
  Land (km², water left out, 952 of land): homes, shops and offices 555 → homes and shops 39; orchard 448.5, marsh
  67.4; open land, industry and the bases unchanged (no open land is built on). Norfolk's parking (the City's base
  map): 15.7 km² of lots, 5.1 given back, 1.3 under the new city, 8.5 on industrial ground and the bases; 3.75 km² of
  driveways, 3.1 given back. Curb parking isn't counted. Data `unsprawl-hr/moves.json`; the page's waffles and chord
  are under the maps, the Sankey is the section "Who moves where". Orchard and marsh were re-stepped (green and teal)
  because the first sage and tan sat 6 apart in ΔE.
- **Modelled, ten floors** (2026-12-09; Jason: "Let's throw in a tokyo density simulation - up to 10 stories, same
  parameters otherwise"). The whole layout again at FLOORS_K10 = 769 a square, every other rule unchanged: the first
  downtown massing's rules (street-smarts 6cc8b09) hold 973,323 at ten floors against 360,805 at four on the same lots,
  and 285 x 2.698 = 769. Four floors against ten: lived ground 39.0 → 14.5 km²; given back 516.0 → 540.6 km² (of 549.9
  built); neighbours within 400 m 8,443 → 20,662; jobs within 3 km 31,652 → 48,809; every need, today's buses 26.6% →
  53.6%, every route every 15 minutes 49.7% → 62.4% (all but the trip out of town 73.1% → 81.0%); car-free test with
  today's buses 18.6% → 28.5%, both steps 79.0% → 85.5%; a park or the country within ten minutes' walk 91.8% → 88.0%;
  HRT route-km within reach 327 → 221; movers 995,189 → 1,072,003 (already on the new city's squares 10.7% → 3.6%),
  median 4.8 → 4.6 km, 90th percentile 13.3 → 10.5 km, across the harbour 73,391 → 54,305. 81% of the ten-floor
  city's squares are in the four-floor city. Tokyo, 1 January 2025 (TMG resident register and ward areas, as tabled by
  Toshima City, `city.toshima.lg.jp/documents/51117/1-4-r6.pdf`): 23 wards 9,730,015 on 627.51 km² (15,506 a km²),
  Toshima 294,644 on 13.01 km² (22,648). Lived ground here: 28,495 a km² at four floors, 76,643 at ten. Ward areas
  include stations, offices, rivers and parks, so the comparison understates Tokyo's residential density by an
  unmeasured amount. `unsprawl.py` writes the `ten` grids and `stats.ten_floors`; `reach/unsprawled.py` scores the
  states `ten` and `ten15`; `unsprawl_moves.py` writes `ten` into moves.json.
- **Modelled, Norfolk surface by surface: the ledger** (2026-12-09; Jason: "I'd love to show the change in a single
  diagram - X square miles of pavement become park, X office buildings become residences, X parking lots become new
  businesses"). `data/scripts/unsprawl_ledger.py` draws the City's layers (building footprints, curb-to-curb road
  pavement, parking lots, driveways, sidewalk areas) onto a 5 m raster aligned with the model's squares, roofs by the
  assessor's use for the parcel under their centre, and crosses them with each square's after class (four floors).
  Norfolk's squares, water left out: 55.2 sq mi; 14.5 paved, 7.3 roofs. 7.6 sq mi of pavement go back to orchard and
  marsh (road 3.5, parking 1.9, driveway 1.2, sidewalk 0.9); 0.6 sq mi of road stays street in the new city. Counts
  (assessor, parcel centre): 45,696 houses (single-family, attached, 2-4 units) on ground given back, 6,078 on the new
  city's; 541 shops and restaurants, 143 offices and 213 places of worship on ground given back; 1,284 of the City's
  mapped parking lots (0.47 sq mi) on the new city's squares; 37,478 LODES jobs on ground given back. The model doesn't
  turn offices into homes: offices on the new city's squares keep their jobs, and those on ground given back move.
  Data `unsprawl-hr/ledger.json`; the page draws it as an alluvial in square miles.
- **Norfolk's ground, kind by kind** (2026-12-09). Jason first asked for "two waffle charts connected by a Sankey diagram
  ... each waffle chart would be a typical block ... It's an isometric view"; then "these guys should be arranged
  vertically"; then "show expansion and contraction per category - so not Sankey but something else. Connect the four
  corners of the same category to show the change in area with a volume." So: the ledger's square miles on two plates,
  today above and Unsprawled below. Each kind of ground is a square on each plate, its area in proportion to its square
  miles, both centred in the kind's own slot, and a glass frustum joins the four corners of one to the four corners of
  the other, flaring where that ground grows and narrowing where it shrinks. Ten kinds: public green (the marsh is part of it, broken out only on the Unsprawled plate: Jason, "roll Marsh into
  green space but break it out only on the bottom, rather than having a zero column on the first"), private green
  (Jason: "combine orchards with yards into a single 'green space' header. The only split that's relevant for this is
  public vs private"), five kinds of building ground (Jason: "do the same with New City, Houses, and Other
  Roofs - split by use. Single Family, Mixed Use, Commerical, and Other Residential"; the fifth, civic and industry,
  holds the bases, port, schools and churches, which fit none of his four), roads and streets (new city streets join
  roads), parking, sidewalks and driveways. In square miles, today to Unsprawled: public green 18.2 to 41.6 (5.8 of it marsh), private green 15.3 to 2.2;
  single family 3.2 to 0.1, other residential 0.9 to 3.1, mixed use under 0.1 to 0.4, commercial 1.0 to 0.4, civic and
  industry 2.2 to 1.4; 5.7 to 2.2, 5.8 to 3.4, 2.9 to 0.4. Building ground by use is the ledger's `roofs_by_use_km2`
  (each building takes the assessor's use of its parcel) plus, Unsprawled, `blocks_by_class_km2`: the new city's blocks
  split by the model's class for the square, homes or homes with shops. Those are whole blocks, courtyards included,
  because the model draws no buildings, so they overstate the new city's roofs. The model marks a square mixed only
  where shops land on it, so 88% of the new city's blocks are homes alone. Labels and the table add acres per 1,000
  residents (Jason asked for "square miles and acres per capita"; per 1,000 is the park-standards unit and reads as 49
  rather than 0.049), over the ledger's `people`: the model's residents on Norfolk's squares, 240,357 today and 312,644
  Unsprawled. Labels sit in one row along each plate's edge, in the kinds' order, spread by measured text width just
  enough not to overlap, so no leader crosses another. Who owns the green is the ledger's
  `unpaved_public_km2` (the assessor's property class; see `unsprawl_ledger.py`); 4.4 sq mi of today's public green is
  federal, mostly the bases, closed to the public. The orchard is counted as public: the model gives that ground back
  without saying to whom, so that is an assumption, not a finding. The new city's blocks and streets (4.0) take less ground than
  house roofs do today (4.1). Drawn axonometric (turned 16 degrees, looking down at 36) from `ledger.json` alone. A
  typical block couldn't show this: in this model most blocks don't grow denser, they become orchard and the city
  gathers on a few.
- **Live, work and play by floor area** (2026-12-09, `data/scripts/unsprawl_mix.py` → `data/output/norfolk_mix.json`;
  not on the page yet). Jason: "debug the model and figure out why we have so much less commercial - what distribution
  do we have vs what distribution are we aiming for? ... I'm still using Cushman and Wakefield's Disrupting the Urban
  Doom Loop as a model." The report's WalkUP optimum is 31.8% live, 42.0% work (90% band 23.8-61.7), 26.2% play, by
  inventory square feet; downtowns 15.9 / 69.7 / 14.5; bedroom communities 80-90% residential. By the assessor's floor
  area (civic left out; work/play mapping ours): Norfolk today 70 / 21 / 9; the ground the model gives back 88 / 7 / 5,
  bedroom-community range; the ground it keeps (industry, port, bases) 21 / 67 / 12. The new city, if every resident
  and job kept today's space, is 88% living (12% work and play): the model moves 72,000 more people into Norfolk but
  only the work that stood on the ground it gives back, 0.22 jobs a resident against 0.29 on that ground today. Even
  every LODES job in the region moved into the new city gives 77% living. Commercial ground falls in the figure for a
  further reason: `unsprawl.py` marks a new-city square mixed only by its shops and never by the jobs rule 7 moves into
  it, so moved work has no ground of its own. At the report's mix, a square at the model's density holds about 91
  residents and 300 jobs; the new city's jobs would fill about 214 of Norfolk's 1,036 new-city squares that way.

- **The fly-over** (`unsprawl-hr/from-the-air/`): a three.js relief model of the four layouts (first version, four
  floors, strict fingers, loose fingers) with both country tests. Its data is packed from the runs in
  `claude-memory/research/integral-orchard/` (`pattern3_spines.py`, `pattern3_loose.py`, `flymap_data.py`); its
  loose layout is this page's, and its job counts leave every job in place.
- Limits, beyond the first version's: the fingers are measured, not designed (a disc fits, the rivers count however
  they're used); every lived square holds the same 285; jobs move only to the nearest city square.

## Unsprawled, first version: the same people at Barcelona's density (2026-12-07)

Jason, 2026-12-07, after part one: "I want to one-two this with a followup that transforms Hampton Roads into
Barcelona - what would life be like if we unsprawled". Page: `unsprawl-hr/`, served at
`/upcycle-suburbs/unsprawl-hr/`. Script: `data/scripts/unsprawl.py`, whose docstring holds the six rules.

- **The rules.** Everyone in the frame moves (1,111,317) except the 27,500 on military land; spread with the
  distribution of residents per square of Barcelona's lived-in ground; only on squares built on today (homes, mixed,
  shops and offices; 550 km²); only where the mean bare-earth elevation (USGS 3DEP 1") is at least 2.10 m NAVD88,
  high tide in 2100 at Sewells Point on NOAA's 2022 Intermediate-High curve (486 km² of the built ground);
  densest where today's residents and LODES 2024 jobs are, smoothed at 600 m; the rest of today's lived ground is
  given back.
- **Modelled, the shape.** Lived-in ground 528.7 km² → 116.6; 425.3 km² given back, about three times Norfolk's land
  (138 km²). 30.5% of residents already live on the squares the new city keeps. 99,220 people (8.7%) live below the
  dry line today; unsprawled, 1,004, all of them on military land, which stays as it is.
- **Modelled, the test in steps** (today's map → unsprawled). Today's service 5.9% → 20.1%; every route frequent
  31.2% → 58.9%; shops following people (today's 594 stay, new ones up to Barcelona's 1.25 per thousand: 833 on
  today's map, which hits the cap, and 247 unsprawled, which covers every lived square) 8.3% → 26.9%; both 56.2% →
  82.0%. Barcelona with its own service: 65.6%.
- **Modelled, life.** Neighbours within 400 m 1,161 → 8,554 (Barcelona 9,185). Median straight-line distance to a
  food shop 623 m → 391 m with today's shops, 300 → 249 m with shops following people (Barcelona 146). Jobs within
  3 km 15,739 → 33,724, every job where it is today. HRT route-km within 500 m of residents 837 → 474.
- **Sensitivity** (both, and today's service): the Intermediate curve 82.5% and 21.4%; the High curve 81.0% and
  19.4%; sigma 0.4 km 83.1% and 18.9%; sigma 1.5 km 75.5% and 18.0%; ranked by residents alone 75.6% and 5.7%. Where
  the city gathers moves the today's-service answer more than any other rule: ranked by residents alone, 8.1% of the
  new city is within 500 m of a frequent stop (8.5% today); ranked by residents and jobs, 27.1%.
- Limits: it flatters (homes on the busiest dry ground, shops where they reach the most people; no real city is laid
  out by a ranking); jobs and HRT's routes stay put; straight lines; high tide, not storms (Virginia's CRMP puts the
  1-in-100-year flood near Norfolk at 7.8 ft NAVD88 in 2020); Barcelona's spread of density is GHS-POP's inside the
  city; LODES has no uniformed military.

## Reach: transit to what? (2026-12-09, page: `reach/`)

Jason, 2026-12-09: "transit _to what_? Food groceries school work play travel church.... Can we score these? Seems
like we've gone beyond walk score". Then: "What if we built the measure and compared Norfolk to other cities?"

Walk Score adds amenities up; this takes the minimum. A person (a block group's people) passes only if every need is
in reach, on foot or by transit, at the hour it's used, so the weakest need decides. Script: `data/reach/reach.py`
(router rules as `transit/access.py`: walk 1.34 m/s, x1.3 detour, 800 m to a stop, 400 m transfers, 60 s change,
3 transfers; each window has three departures 20 minutes apart and a trip's time is their median). Scorer:
`data/reach/score.py`; map coverage: `data/reach/coverage.py`; frequency: `data/reach/frequent.py`. The page's data is packed by
`data/reach/page.py` into `reach/reach.json`. Jason, 2026-12-09: "Reach gets its own page. This is less of a series and
more of a web of insights?"

| Need | Counts as | Within | When |
|---|---|---|---|
| Work | jobs (LODES 2024, all jobs at the work block group) | 25,000 within 45 min (10,000 and 50,000 shown) | weekday 7:30 |
| Groceries | a supermarket (OSM `shop=supermarket`) | 20 min | weekday 17:30 |
| Pharmacy | OSM `amenity` or `healthcare=pharmacy` | 20 min | weekday 12:00 |
| Clinic | OSM hospital or clinic | 45 min | weekday 12:00 |
| Library | OSM `amenity=library` | 30 min | Saturday 11:00 |
| Worship | OSM `amenity=place_of_worship` | 30 min | Sunday 9:00 |
| Travel | an airport with airline service, Amtrak, or an intercity bus station | 60 min | weekday 12:00 |
| Park | the edge of an OSM `leisure=park` | 10 min on foot | any |

Child care is measured (20 min, weekday 7:30) but left out of the minimum: OSM holds 6 of Norfolk's 58 child-care
establishments with payroll, 5 of Richmond's 27, 34 of Baltimore's 131, 107 of Philadelphia's 770. School is left out because the yellow bus
already carries it, everywhere compared.

- **Modelled, share of people passing every need** (work at 25,000; at 10,000 / 50,000 in brackets): Norfolk 12.8%
  (16.0 / 7.9); Richmond 35.1% (37.6 / 32.3); Baltimore 73.2% (73.2 / 71.6); Philadelphia 81.5% (81.5 / 80.6);
  Hampton Roads' six cities 3.4%.
  Norfolk with every route every 15 minutes (`FREQ=900`): 21.4%.
- **Modelled, medians** (minutes; jobs within 45 min): Norfolk grocery 19, pharmacy 22, library 22, worship 6,
  travel 47, park 9; 23,580 jobs. Richmond 14, 17, 17, 6, 37, 8; 95,630 jobs. Baltimore 12, 12, 13, 4, 37, 4;
  233,569 jobs. Philadelphia 10, 10, 11, 4, 33, 4; 473,753 jobs. Norfolk every 15 minutes: 59,107 jobs.
- **What fails.** In Norfolk, 42% of people fail three needs or more (Richmond 30%, Baltimore 1%, Philadelphia 2%).
  Worship fails one block group each in Richmond and Philadelphia, none in Norfolk or Baltimore. With every route frequent, work passes for 76% of Norfolk instead of 48%, and of the people
  then one need short, 86% are short of a park or a pharmacy, which a bus can't bring closer.
- **Measured, frequency.** People within 400 m of a stop served every 15 minutes at midday: Norfolk 10%, Richmond 43%,
  Baltimore 76%, Philadelphia 83%.
- **Checked, the churches.** 2020 US Religion Census (ARDA county reports): Norfolk 271 congregations, Richmond 300,
  Baltimore 725, Philadelphia 1,312. County Business Patterns 2022, establishments with payroll, congregations to child care: Norfolk 168
  to 58, Richmond 194 to 27, Baltimore 406 to 131, Philadelphia 661 to 770.
- **Map coverage** (OSM inside the city / CBP establishments): pharmacies Norfolk 16/27, Richmond 16/24, Baltimore
  64/106, Philadelphia 111/372, and none of the pharmacy counters inside supermarkets, which CBP counts as grocery; supermarkets 24/36,
  37/55, 67/237, 148/670 (CBP's grocery code includes small grocers); worship against the Religion Census 190/271, 196/300,
  793/725, 1,167/1,312. Coverage is similar enough across Norfolk, Richmond and Baltimore to compare them, not to read
  any one share as exact; Philadelphia's pharmacies are mapped at half their rate, so its pharmacy share is if anything
  low.
- Limits: block-group centroids, not homes; straight-line walks with a 1.3 detour; one weekday in December 2026; fares
  ignored (GRTC is fare-free); Arlington left out because WMATA's current feed needs a key and the open copy is from
  2024, before its bus redesign; destinations are fetched within 0.25 degrees of the city, so the six-city row
  undercounts what the far edges of Chesapeake and Virginia Beach reach.
- Inputs, in `data/raw/reach/` (not committed): GTFS from GRTC (ridegrtc.com), MTA Maryland (bus, light rail, metro,
  MARC), SEPTA and PATCO, each current for 9-13 December 2026; HRT's is `raw/gtfs/feed`. Census 2020 block-group
  population centroids; LODES 2024 workplace files for VA, MD, PA and NJ; OSM through an Overpass mirror
  (`fetch_dest.py`, resumable); CBP 2022 county file; 2022 county boundaries. To rerun from `data/`:
  `python3 -I reach/reach.py reach/cities/<city>.json output/reach_<city>.json`, then
  `python3 -I reach/score.py output/reach_*.json`; for the page, `python3 -I reach/page.py` (writes `../reach/reach.json`).

## Who the rearrangement pays: households, firms, government, the world (2026-12-09, no page yet)

Jason asked for a circular flow with "households as one node, firms as another, and government as the third", with
households split into "renters, landlords, and homeowners", and tested against his hypothesis: "an urban land trust -
housing as a limited equity cooperative public utility that you can buy shares in - would be a better and more secure
payoff for MOST people, including landlords, than the current housing market. The biggest loser, I think, is private
equity." The rest of the world is the fourth node, because the car dollar's problem is that it leaves.

- **Scripts:** `data/scripts/fetch_flows.py` (sources into `data/raw/flows/`, not committed) and
  `data/scripts/unsprawl_flows.py` (writes `data/output/flows.json`). Every assumption is in its `ASSUME` table.
- **Owner names are never written.** The assessor's owner field is reduced to a type at fetch time (individual, trust,
  business entity, nonprofit, public, bank, named single-family rental operator), and ownership concentration is
  computed there, without names.
- **The loop today, seven cities, 2022 (measured unless marked):** personal income $82.8B. Federal money in: pay $14.8B,
  transfers $18.3B, contracts $14.0B, aid to the cities $0.9B, $48.1B in all, against $13.8B out in income tax and
  social insurance. Read plainly, the federal government puts in about 41% of personal income more than it takes out
  here, though contracts are revenue, not pay, and part of it leaves for suppliers elsewhere. Private pay to residents
  $35.7B; $6.4B of the region's pay goes to people living outside it. Household spending is estimated at $66.0B (the
  nation's 2022 ratio of consumption to personal income, 0.80); rent $4.0B and owners' costs $7.3B are part of it.
  Cars: 1.06 million household vehicles, about $6.8B a year at what households spend per car (CEX).
- **The household dollar** (CBP 2022 over BEA consumption 2022, the nation): eating out supports 11.6 local jobs and 27.5
  cents of pay per dollar; cars 2.6 jobs and 13.1 cents.
- **The car saving:** the car study's two slopes at Unsprawled's density and jobs reach give 0.343 fewer cars a
  household (90% interval 0.12 to 0.56), $2,222 a year. Unsprawled's density is far outside the sample the slopes come
  from, so this is an extrapolation. Over the frame's 442,000 households, $0.98B a year: about 2,500 car jobs lost, and
  about 11,400 jobs if it were spent the way people eat out.
- **The ground given back (Norfolk, measured):** 79% of Norfolk's homes and 82% of their assessed value ($19.0B of
  $23.1B) stand on ground the model gives back. Of that, $13.8B is buildings, 60% of all housing value. Half those homes
  were built by 1957 (a quarter by 1944, three quarters by 1984). Business entities hold 37% of home value on the new city's ground
  and 18% on ground given back. 81% of small landlords' two-to-four-unit homes and 65% of entities' apartments are on
  ground given back. Apartment ownership: the largest 20 owner names hold 26% of units. The assessor can't say which
  entities are private equity. A single-asset LLC hides its owner.
- **Buildings are left behind in every path.** If everyone moved at once, $13.8B of Norfolk's housing would be
  abandoned, $201,600 per household, and no way of holding land changes that total; it only decides who bears it. If
  the move follows the buildings' own lives, most of it is wear that happens anyway. So the paths below are after the
  move, buildings left aside.
- **Three ways to hold the land (Norfolk, wealth per household or rental unit; a yearly sum counts at the net rental
  yield, 6.7%):**

  | | market | buyout | trust (cap at the public's cost of capital) | trust (cap at the market's yield) |
  |---|---|---|---|---|
  | renter | $0 | -$54,000 | +$107,000 | +$33,000 |
  | owner, home on ground given back | -$70,000 | -$54,000 | +$33,000 | +$33,000 |
  | owner, home on the new city's ground | +$312,000 | +$257,000 | +$33,000 | +$33,000 |
  | landlord, per unit on ground given back | -$70,000 | $0 | -$74,000 | $0 |
  | landlord, per unit on the new city's ground | +$312,000 | +$312,000 | -$74,000 | $0 |

  Market: what households save on cars is bid into the new city's rents and land (spatial equilibrium, all of it by
  default), and the location rent of the ground given back moves there too. Homes hold half of the new city's land in
  Norfolk; shops, offices, vacant lots and other uses hold the rest. Buyout: the public buys the ground given back at its
  land value ($5.1B in Norfolk, 30-year bonds at the 30-year Treasury rate, $3,700 per household a year), paid by the
  same households. Trust: every owner swaps property for shares at assessed value; homes are charged at cost; the car
  saving stays with whoever lives there. The cap on the shares' return is a dial: at the public's cost of capital (the
  real 30-year Treasury yield, 3.2%) renters gain what landlords give up; at the market's net yield nobody gives
  anything up.
- **House prices and their risk:** the FHFA index for the Virginia Beach-Norfolk metro rose 1.1% a year after inflation
  from 1976 to 2026. Its worst fall was 29% after inflation, from 2006 to 2013, and in 2026 it is still 4% below the
  2006 peak after inflation. In dollars it fell 19% and took until 2021 to come back. With 20% down, that fall took 97%
  of an owner's equity; 73% of the seven cities' owners have a mortgage.
- **Government:** the seven cities spent $244M maintaining streets in 2022, and the state's categorical aid for public
  works was $198M of their funding (as I read it, mostly VDOT's street maintenance payments). In Norfolk 62% of road pavement goes (86%
  outside industry, the port and the bases), which frees $151M to $210M a year. At local landscaping pay ($44,100) plus
  30% for benefits and tools, that is 2,600 to 3,700 stewards for the 127,500 acres given back, 35 to 48 acres each.
  The seven cities spent $153M on parks and recreation. Most of the street money is the state's, so it pays for
  stewards only if the state moves its money with the lanes. The car tax falls by up to $78M a year.

### Landlords as trustees: one 27.5-year term (2026-12-09)

Jason: "What we want to do is turn landlords into trustees. They can own the property, just not in perpetuity.
Property depreciates, and we should move capital at the rate of depreciation. Choosing to relocate is something we want
to reward, but we don't want to sign up to rescue a whole class of landlords from depreciation. It should be a voluntary
exit, not a backstop for a capital class that doesn't survive climate change. We also want to insulate the community
both from speculation and climate risk. That's why we should prioritize putting the best land in trust well in advance
of a climate emergency." And: "Buildings are on a 27.5 year depreciation schedule so that should be our transition
period."

The rules as the model reads them (`trustee` in `flows.json`; the term and its start year are in `ASSUME`):
- **Land and buildings split where the tax code splits them.** Buildings wear out and are recovered over 27.5 years
  (IRS Publication 527); land isn't depreciated "because land generally doesn't wear out, become obsolete, or get used
  up." Buildings stay with their owners, as trustees; land goes into trust.
- **One term for everyone, 2027 to mid-2054.** Today the clock restarts with each sale, because each buyer depreciates
  their own cost. Trustees are paid like a regulated utility: depreciation plus a capped return on the balance not yet
  recovered. At the end the balance is zero and the building passes to the trust, owing nothing.
- **The best land first:** the trust buys the new city's land now, before the plan is priced in.
- **Leaving is rewarded; the water isn't insured.** An owner on ground given back can leave in any year for trust shares
  worth what hasn't worn out: the building's balance, falling to zero over the term, plus the land at farmland value.
  The swap variant adds the land's location value on the same falling schedule, because that value reappears on the
  new city's ground, which the trust holds.

Norfolk, measured:
- The new city's land costs $1.30B today (every use; some of it is already public). If it stays private, the move
  makes it worth $10.56B. On 30-year bonds it costs $88M a year, $708 per household after the move.
- Depreciation on the buildings of the ground given back is $502M a year over the term: 2,645 homes a year, $190,000
  per home moved. Whether that pays for a new home depends on construction cost, which isn't measured here.
- The years after the term are worth 17% of a property's value at the market's net yield (6.7%) and 42% at the
  public's real cost of capital (3.2%), if values hold in real terms. A landlord sells them cheap; the public values
  them dear.
- Trustees capped at the market's net yield keep exactly today's value. Capped at the public's cost of capital they
  keep 71% of their buildings' value.
- An owner on ground given back, if rents hold: staying the whole term is worth 83% of today's value. Leaving in the
  first year with the building's balance and farmland is worth 73%, so staying wins; with the swap it is worth 100%,
  so leaving wins. Rents on flood ground won't all hold, which makes staying worth less than 83% there.
- If owners leave evenly over the term, the offers cost the trust (at the public's real rate) $5.3B with the building's
  balance, or $7.3B with the swap: $1.9B more, against the $5.1B of location value that reappears on the trust's
  ground. Ground below the 2100 line: 12,095 homes, $3.6B; the swap there costs $0.4B more than the balance.
- Paying a building off in 27.5 years costs more a year than a market return forever. Straight-line, the first year's
  capital charge is 9.4% of a home's value, against 6.7% at market; levelized, 7.7%. The car saving is 1.6% of value,
  so with levelized charges a renter in the new city comes out ahead from the first year, and from mid-2054 pays no
  charge for the building at all. Straight-line, the first tenants pay more than they save.

### The climate fund: equity swaps, bond-capitalized (2026-12-09)

Jason: "Yes, exactly. Equity swaps are the move. I would consider this a climate fund, and it can be bond capitalized -
a generational fund to transition to a sustainable city. The window can close by fund allocation - it's not going to
last forever. Trustee charges should be amortized but only if it's an equity swap."

How the model reads it (`climate_fund` in `flows.json`):
- **Uses:** the new city's land first, then equity swaps on all ground given back, below the 2100 line too: the
  building's balance and the land's location value, both falling to zero over the term, plus the land at farmland
  value. A swap happens when a household moves, and moves are paced by new homes (2,645 a year in Norfolk), so the
  order is a queue, not a race.
- **Amortized trustee charges for swappers only.** An owner who swaps is paid back the building's balance like a
  mortgage, 8.1% of its value a year over the term at the market's return. An owner who doesn't swap stays under
  ordinary rules and carries their own depreciation and risk.
- **Source:** a ground charge on the trust's ground, paid by every household there as they arrive. The car saving is
  never charged. Bonds are issued as swaps come in, through mid-2054, each for 30 years, so the charge runs until about
  2084 and then ends.

Norfolk, present values at the public's real rate:
- The fund needs $8.6B: $1.3B for the new city's land, $5.9B for swaps on the orchard ground and $1.4B below the 2100
  line. Taking the ground below the 2100 line first (done by mid-2031) costs $0.24B more than first come.
- Repaying it takes a level charge of $4,160 a year per household on the trust's ground. That is 11% more than the land
  rent the market would charge there ($7.8B over the same years), but residents keep the car saving, which the market
  would also take. Against the market's whole take ($12.4B), the fund charges 70%, and the charge ends when the last
  bond is repaid.
- If the fund were smaller than the need, the window would close early, because the land comes first and early swaps
  cost the most: at half the need it closes in 2032, at three quarters in 2037, at 90% in 2043.
- If everyone swapped at once at today's value, it would cost $20.3B. That is why a swap comes with a move.

The queue is first come (Jason: "Let's go first come first served - we know that's how it will work out anyway").
Swaps come with moves, paced by new homes, from both grounds alike.

### The loop, drawn (2026-12-09)

`data/scripts/loop_figure.py` draws Norfolk's money loop from `loop_norfolk` in `flows.json` into
`data/figures/loop.html`, a standalone page that stays off the site. Four states: today; after the move under the
market; after the move under the climate fund, while the bonds are repaid; and after they are. Blue comes into Norfolk
from outside, orange leaves it, grey goes round inside, green is the fund; paler lines are estimates. It is Norfolk
alone, so "outside" includes the rest of the region.

What it shows, a year, 2022 dollars:
- Norfolk's residents earn 51% of the pay earned in Norfolk; the rest goes to people who live outside the city.
- Today $849M a year leaves with car spending (vehicles, fuel and insurance made elsewhere) and $413M goes to whoever
  holds the land under Norfolk's homes (estimates).
- After the move, $241M a year stops leaving with cars, under either holding.
- Under the market, landholders get $682M a year, $269M more than today: the car saving bid into the new city's land.
  Household spending in Norfolk moves by $8M.
- Under the climate fund, households pay $499M a year in ground charges, which repay the bonds; landholders get $17M,
  on the ground that keeps its owners; household spending in Norfolk is $173M a year more than today.
- After the last bond is repaid (about 2084), household spending is $673M a year more than today, if the charge ends.
- Pay is held at today's in every state; the stewards' pay from street money freed is $27M a year.

Why the shift is small next to the federal money (2026-12-10, after Jason: "Flabbergasted. How?"). BEA CAINC4 and
CAINC5N, 2022, pay by place of work:

| | Federal share of pay earned there | Government share | Transfers, share of personal income |
|---|---|---|---|
| Norfolk | 34.4% | 43.3% | 26.6% |
| Portsmouth | 52.4% | 59.5% | 32.6% |
| Hampton | 39.3% | 49.0% | 28.9% |
| Arlington | 22.2% | 26.4% | 5.9% |
| Richmond | 5.6% | 23.2% | 18.0% |
| Chesapeake | 3.1% | 16.0% | 19.8% |
| Virginia | 11.1% | 21.3% | 16.8% |

- $15.23B of pay is earned in Norfolk, more than its residents' whole personal income ($11.13B). $5.23B of it is
  federal civilian and military pay; $3.26B more comes as federal contracts performed in the city (USAspending).
- The move touches two lines of the household budget: car spending, about $977M a year (8.8% of personal income),
  and the land rent under homes, about $413M (3.7%). Both are estimates. Pay, jobs and federal money are held fixed,
  so by construction the shift can't be large against the whole.
- Personal income is a broad measure: it counts Medicare and Medicaid paid to providers, employers' insurance and
  pension contributions, and the rent owners would pay themselves. Shares of it run small.
- Per household the shift isn't small: about $2,200 a year from cars, and about $4,400 of land rent a year (estimated)
  that nobody collects once the bonds are repaid. Together that's about a third of a restaurant job's $20,800.
- **A flaw in the loop.** The after states count the car saving for Norfolk's households after the move (124,760, up
  32% from 94,457), but hold personal income at today's. The people moving in bring their pay with them: at the city's
  average that's a few billion dollars more on Norfolk's books, larger than the car and land effects, and lost from
  Chesapeake, Suffolk and Newport News. Regionally it nets out. Against today's income the shifts are 2.5% (cars),
  1.6% (the fund's spending gain) and 6.0% (after the bonds); against income scaled to the new population, about 1.9%,
  1.2% and 4.6%. The fix is to draw the loop for the whole region, where the same people stay.
- The climate fund's whole need for Norfolk ($8.59B, present value) is about one year of federal pay earned in Norfolk
  plus federal contracts there ($8.49B).

### The loop for the region (2026-12-10)

Jason: "Yes" to drawing the loop region-wide. `loop_region` and `climate_fund_region` in `flows.json`;
`python3 data/scripts/loop_figure.py` now draws the region into `data/figures/loop.html`, and
`loop_figure.py norfolk` draws Norfolk alone into `loop-norfolk.html`, with its flaw stated on the page.

- **Why the region:** the move happens inside the seven cities, so the same people stay and pay held at today's is
  honest. The move reaches the model's frame, 442,000 of the seven cities' 577,000 households.
- **Today is measured** as in the seven-city loop: BEA, IRS, USAspending, the Auditor of Public Accounts. The region's
  residents earn 90% of the $62.9B of pay earned in the seven cities. Federal civilian and military pay is 24% of it
  ($14.8B), and federal contracts add $14.0B.
- **Land under homes is estimated** outside Norfolk: each city's homes valued at Norfolk's assessed value per household
  scaled by its ACS owner values, and its land share at Norfolk's assessed share (26.6%) scaled by FHFA's county land
  shares for 2022 (working paper 19-01, version 4.0: Norfolk 0.321, Virginia Beach 0.431, Chesapeake 0.385). Each city's
  ground given back is the share of its frame residents who move; for Norfolk that's 85.0% of residents against 85.3%
  of land measured. The new city's ground carries non-home land at Norfolk's ratio (2.0 times the homes' land). Region:
  $44.8B of land under homes, $36.7B of it in the frame.
- **A year, 2022 dollars, against today:** car spending leaving falls from $5.94B to $5.09B ($983M less spent on cars).
  Under the market, landholders get $3.94B, $931M more, and household spending moves by +$52M. Under the climate fund,
  households pay $2.82B in ground charges ($6,439 a household), landholders get $561M on ground the move doesn't reach,
  and household spending is $612M higher. After the bonds, +$3.43B: about $7,840 a household on the trust's ground.
  Against the region's $82.8B of personal income, those are 0.06%, 0.7% and 4.1%.
- **The region's climate fund:** $48.0B present value: $8.1B for the new city's land and $39.9B of swaps. The fund is
  74% of what the market would take. By city (frame households, ground given back, land under frame homes, new city's
  land, swaps):

| City | Households in frame | Given back | Land, frame | New city's land | Swaps |
|---|---|---|---|---|---|
| Virginia Beach | 174k | 85% | $20.1B | $6.07B | $18.4B |
| Norfolk | 94k | 85% | $6.1B | $1.30B | $7.3B |
| Chesapeake | 60k | 98% | $5.3B | $0.26B | $6.3B |
| Hampton | 48k | 93% | $2.1B | $0.28B | $3.1B |
| Portsmouth | 40k | 96% | $1.8B | $0.14B | $2.7B |
| Newport News | 18k | 99% | $0.8B | $0.02B | $1.3B |
| Suffolk | 8k | 100% | $0.5B | $0.00B | $0.8B |

- The fund's need is about 1.7 years of federal pay earned in the seven cities plus federal contracts there ($28.8B a
  year).
- Still assumed: Norfolk's assessed values are 2025's and the flows 2022's; renter homes are valued as Norfolk's are;
  the car saving is stretched past its data; pay is held at today's.

### Against the resilience money already in play (2026-12-10)

Jason: "let's compare this to existing Federal resilience budgets i.e. the sea wall." Sources below; the starred ones
I re-read at the source on 2026-12-10, the rest come from a research pass with the URLs given.

**Norfolk's Coastal Storm Risk Management project (the floodwall), with the Army Corps:**
- Cost: $1.36B in the 2019 Chief's Report (October 2018 prices)*; $2.6B when Norfolk signed in 2023*; **$6.134B now,
  "including a 43.5% contingency"** (Corps spokesman, Virginia Mercury, March 2026)*. The cost now exceeds what Congress
  authorized (council minutes, 14 April 2026)*.
- Shares: 65% federal, 35% Norfolk*, so Norfolk's share is "more than $2 billion"*. Norfolk is asking Congress to cut its
  share of the increase to 10% (city presentation, April 2026); "so far without success" (Mercury, August 2026)*.
- Federal money appropriated so far: $399,331,000 from the Bipartisan Infrastructure Law (city's project page)*.
- What it protects: the waterfront "from the Campostella Bridge area to Lambert's Point, including Ghent, Freemason and
  downtown" (WHRO, 2023)*, then barriers at Pretty Lake, the Lafayette River and Broad Creek (city page)*. It "leaves out
  five historically Black neighborhoods across the river" (WHRO, 2025)*: Berkley, Campostella, Campostella Heights,
  Diggs Town and Oakwood, which got a $1.5M study in November 2026 (WHRO)*. It doesn't cover Naval Station Norfolk.
- Built for "approximately 1.4 feet of sea level rise during the 50 year analysis period of 2026 - 2075" (Chief's
  Report)*, with "a limited effect on tidal flooding" (Mercury)*. Completion: 2037 (Corps, 2025)*, 2040 in the
  city's April 2026 presentation.
- Buyouts: the 2019 plan had 76 acquisitions among about 1,020 nonstructural properties (Chief's Report)*. "Congress
  authorized the project to include voluntary home buyouts, but the city says there are no plans to do so" (WHRO, 2025)*.

**Other money:** Ohio Creek Watershed, $112M from HUD's National Disaster Resilience Competition, finished 2023 (city
page)*. Hampton and Poquoson's draft Corps plan, $4.2B, mostly raising nearly 4,000 structures (Mercury, August 2026)*.
Virginia Beach's flood bonds, $567.5M, approved 2021 (Ballotpedia; WTKR). Virginia's Community Flood Preparedness Fund
to Norfolk: $63.1M summed from the six rounds of DCR's award pages, against $50M to $86.5M in the news, not reconciled.

**Beside the model (Norfolk's federal flows are BEA and USAspending, 2022; the funds are present values):**

| | Norfolk | Seven cities |
|---|---|---|
| Federal pay earned there plus federal contracts, a year | $8.49B | $28.8B |
| The climate fund's need | $8.59B | $48.0B |
| Resilience plans priced so far | $6.13B (the floodwall) | $10.9B (Norfolk's wall, Hampton's plan, Virginia Beach's bonds) |
| Federal resilience money appropriated | $0.40B (the floodwall) plus $0.11B (Ohio Creek) | |

- One year of federal pay and contracts in Norfolk is more than the whole floodwall at its latest estimate.
- Federal money appropriated for the wall so far is 6.5% of its cost, and under 5% of one year's federal pay and
  contracts in the city.
- Norfolk's share of the wall, more than $2B, is about six years of all its property tax, homes, businesses and cars
  ($339M in fiscal 2022, Auditor of Public Accounts).
- The two aren't the same kind of money. The wall is a cost, 65% federal, that defends ground. The fund pays itself back
  from the land rent the market would otherwise take, and moves people off ground.
- Reading: they fit together. The wall's first phase wraps downtown and Ghent, the core the model keeps as the city;
  the fund pays for leaving the rest. The fund's swaps are, in effect, the voluntary buyouts the wall's authorization
  allows and the city doesn't plan to use, at the scale of a region.
- **The wall and the model plan for different seas.** The wall is built for about 1.4 feet of rise by 2075. The
  model's marsh line is the high tide of 2100 under NOAA's Intermediate-High scenario, 1.69 m (5.5 feet) of rise.
- **Checked against the map** (`data/scripts/leagues_after.py`, civic league boundaries and the model's 100 m squares;
  residents as the model counts them):
  - The five Southside neighborhoods the wall leaves out are all given back in the model: Berkley (3,107 residents),
    Campostella (1,464), Campostella Heights (783), Diggs Town (1,192) and Oakwood (913), 7,459 people, 82-100% of them
    on ground that becomes orchard, the rest marsh. The wall offers them a study; the fund would offer them swaps.
  - Phase 1 wraps ground where the model gathers people, but the model concedes its lowest parts to the 2100 tide: in
    Freemason 62% of residents live on ground the model makes marsh, in Ghent 25%, downtown 18%. Behind a wall built
    for that tide, those squares could stay city.
  - Phase 2, Pretty Lake: the model gives the ground back (East Ocean View 50% orchard and 49% marsh, Bayview 89%
    orchard). Willoughby and Ingleside, which the wall gives only raised houses, are given back too.
  - Phase 3, the Lafayette River: mixed. The model gathers people in Larchmont and Edgewater (6,981 to 16,833),
    Highland Park and Colonial Place, and gives back Lafayette and Winona, Lochhaven, Talbot Park and Wards Corner.
  - Phase 4, Broad Creek: mixed. The Broad Creek neighborhood grows (2,546 to 10,260); Waverly on Broad Creek is given
    back.
- **The risk in that first finding, plainly:** a plan that walls in downtown and Ghent and pays the Southside's
  historically Black neighborhoods to leave repeats the shape of Norfolk's urban renewal, whatever the money says.
  Swaps that are voluntary and paid at full value on day one are different from clearance, but only if the people who
  live there decide whether, when and where they go, including whether their neighborhood moves together.

Sources: [Chief's Report, 2019](https://planning.erdc.dren.mil/toolbox/library/ChiefReports/NorfolkCoastal-2019.pdf) ·
[Mercury via WHRO, March 2026](https://www.whro.org/environment/2026-03-23/cost-of-norfolk-floodwall-project-balloons-to-6-billion-completion-slated-for-2037) ·
[Norfolk council minutes, 14 April 2026](https://www.norfolk.gov/AgendaCenter/ViewFile/Minutes/_04142026-1295) ·
[City CSRM page](https://norfolk.gov/5282/Norfolk-Coastal-Storm-Risk-Management-CS) ·
[City CSRM update, April 2026](https://www.norfolk.gov/DocumentCenter/View/110629/CSRM-Update) ·
[WHRO, April 2023](https://whro.org/news/37846-norfolk-oks-2-6-billion-federal-floodwall-agreement-with-new-funding-and-equity-stipulations) ·
[WHRO, May 2025](https://www.whro.org/environment/2025-05-22/norfolk-floodwall-project-will-take-more-time-and-money-than-originally-planned-officials-say) ·
[WHRO, November 2026](https://www.whro.org/local-government/2026-11-12/norfolk-council-approves-1-5-million-to-study-southside-flood-protections-major-flood-fixes-remain-years-away) ·
[Mercury via WHRO, August 2026](https://www.whro.org/environment/2026-08-17/hampton-leaders-cool-to-limited-army-corps-flood-solutions) ·
[Ohio Creek](https://www.norfolk.gov/3867/Ohio-Creek-Watershed-Project) ·
[WTKR on Virginia Beach's bonds](https://www.wtkr.com/news/majority-of-virginia-beach-voters-ok-tax-hike-to-pay-for-flooding-protection-program) ·
DCR award pages, rounds 1-6 (https://www.dcr.virginia.gov/dam-safety-and-floodplains/dsfpm-cfpf-awards-round1 and on).

## Unsprawled in five pictures, and a poster (2026-12-10, page: `in-five-pictures/`)

Jason, sharing the work: "I shared this with my transit friend and I think her brain melted." The Unsprawled page had
grown by accretion to about 4,650 words, 333 numbers and a dozen figures. Jason: "See how tight you can get it. I wonder
if we could wheatpaste this all over town."

- **The page** is five pictures in about 290 words and 23 numbers, every one already on the Unsprawled or reach pages:
  4 in 100 people in the frame pass every need today; 12 in 100 with every route every 15 minutes; the two maps; 50 in
  100 unsprawled with the same buses; and who keeps the $6,500 a car costs. It is linked first from the front door.
- **The poster** (`in-five-pictures/poster-11x17.pdf`) is 11 by 17 inches, black only, for any copier, with a QR code to
  the page. Homes and shops are solid black, ground given back is hatched, and only the main shoreline is drawn.
- **Not settled:** where a poster may legally go in Norfolk (not checked), and whether a street poster should carry
  Jason's name in its URL.

- **Reworked for 100, and a poster series (2026-12-10).** Jason, after the coverage comparison: "We should be distilling
  these insights down to poster form so I can link them to local activists without melting their brains." The page is
  still five pictures (about 340 words): (1) 4 in 100 today, 12 with buses every 15 minutes, in one waffle; (2) the two
  maps; (3) 98 in 100 with buses built for the new city, against Barcelona's promise; (4) a quarter of what a car costs,
  $1,660 a household a year against $6,500 for one car; (5) who keeps the money. Each picture has an anchor (`#1` to
  `#5`). Every picture also has its own 11 by 17 black-only poster (`poster-1.pdf` to `poster-5.pdf`) whose QR code opens
  the page at that picture, plus PNGs of all six sheets for sharing online. The combined sheet (`poster-11x17`) keeps
  all five. The copy says "a quarter of a car", not "never have to drive": "never" would be 98.5%.

- **Told as a talk (2026-12-10).** Jason: "Next up is a Gemini pass (Carbon?) for flow. I want this to feel like a TED
  talk", then "You have my words! Let's tell the story of why we were looking for this model in the first place. And I'll
  trust you to choose the best of each generation for each paragraph." Gemini Carbon (twice) and Argon (once) drafted
  the words around the five fixed pictures from a fact sheet of published lines; every draft was checked for numbers,
  names and places outside the sheet, first person outside Jason's quotes, and invented causal joins. The page now opens
  with the origin in Jason's words (an earlier model of the region's transit; "Shorter trips
  not faster transit."; eleven studies; the ninth pointing to a faster bus; his test, "Car free means no household
  needing one."), takes each picture as a reveal, and calls back at picture 3: "Shorter trips and faster transit. It
  took both." (that line is mine, not his). Paragraph by paragraph it takes Argon's flow, Carbon's "What if our homes
  did?", the live page's Barcelona line, and corrections where the drafts claimed what "most of us think" or turned the
  median resident into "you". Briefs, runs and checks: claude-memory `experiments/ted-pass/`. None had been printed,
  so the posters follow the talk too: the combined sheet opens on "It began with five words" and carries the callback;
  sheet 2 asks "What if our homes did?", sheet 3 ends on "Shorter trips and faster transit. It took both.", sheet 4
  sets up the cost and carries Barcelona's promise, sheet 5 closes on who decides.

Rerun: `python3 data/scripts/five_pictures.py` (maps, ink maps and the QR, from `unsprawl-hr/unsprawl.json`; needs
`segno`). The single sheets' QR codes are `data/poster/qr-1.svg` to `qr-5.svg` (segno, error M, border 0, a viewBox
added). Then `NODE_PATH=$(npm root -g) node data/scripts/poster_pdf.mjs` renders every sheet to PDF and PNG, from
`data/poster/five-pictures.html` (combined) and `data/poster/single.html#1` to `#5` (one picture each), and warns if a
sheet overflows. The waffle numbers come from `unsprawl-hr/needs.json` and are typed into the pages and posters, so a
model rerun means checking them by hand.

## Aim for 100: buses and places built for the new city (2026-12-10, `data/reach/hundred.py`)

Jason, on seeing 50 in 100 on the five-picture page: "Wait, this whole thing only gets us to 50%? I thought we were
aiming at 100", then "Let's do 100. We can run an airport BRT or LR easily with the new layout".

The 50% (`unsprawled15` in `needs.json`) changes only where people live: today's HRT routes every 15 minutes, needs on
ground given back moved to the nearest square of the new city. `hundred.py` keeps that layout and today's routes, and
adds four things, each a stated rule (its docstring has them in full): a local bus grid through every piece of the new
city, every 7.5 minutes, 5:30 to 23:30, every day; rapid lines every 5 minutes on a minimum spanning tree of
people-weighted nodes, with detour shortcuts and an airport line from Norfolk International to Norfolk's Amtrak station
(8.9 km, about 17 minutes); neighbourhood places put one at a time where each reaches the most people still short; and
one-hectare pocket parks where homes are more than a ten-minute walk (618 m) from a park or the country.

**Result (`hundred15` in `needs.json`): 98.5% of the frame's 1.14 million residents pass every need.** Groceries, a
pharmacy, a clinic, a library, a congregation and a park reach 100% (to four places). Median jobs within 45 minutes:
124,637, against 68,398 with today's routes alone on the same map.

- **Added:** 188 local lines (about 308 km of street), 17 rapid lines (about 136 km, counted once where lines share
  a corridor), 21 feeders; 43 groceries and 52 pharmacies (first run), then 20 libraries, 5 clinics and 9 congregations
  where the first run left people short; 72 pocket parks of a hectare, on squares where 7,306 people live (93,148
  people were short of a park before them).
- **Who's left:** 17,081 people. 16,226 of them live on military land (Naval Station Norfolk, Fort Story, Dam Neck):
  the model doesn't move bases, and LODES leaves out military jobs, so base residents look short of work they can walk
  to. 27,500 people live on base in the frame. **Off the bases, 99.92% pass.** The other 855 are two 400 m cells in
  western Portsmouth (block groups in county 740 tract 213101), 61 to 80 minutes from the airport and within 45 minutes
  of 18,000 to 19,600 jobs.
- **Today's routes still matter:** the new network alone (`hundred_newonly.cfg.json`) passes 90.7%, short mostly of work
  and the trip out of town, which today's routes reach where they stay put (bases, shipyards, port, the Peninsula's
  airport and stations).
- **What it costs** (Jason, 12-10: "Today's bus network is an underfunded joke, let's not even compare. Just assume the
  new bus service - how does that cost per person compare to other major metros? And expandion will lower unit costs
  significantly since the existing network is basically a specialized service for people that can't drive"). Weekday
  timetable hours: HRT's routes at every 15 minutes 5,820, the new network 7,066. A year (255 weekdays, 52 Saturdays, 58
  Sundays and holidays): 4.53 million timetable hours. Timetables leave out layovers, so they're scaled by 1.288, HRT's
  2024 NTD bus revenue hours (769,031) over its own timetable year (597,099): **5.83 million revenue hours, $732 million
  a year at HRT's NTD 2024 bus cost of $125.58 an hour, $643 a resident, $1,657 a household.** The new network alone
  (90.7%): 3.32 million hours, $417 million, $366 a resident. Rapid lines run as light rail at the Tide's $492.71 an hour
  would add about $347 million. At New York City Transit's bus cost per hour ($293) it would be about $1,500 a resident.
  An earlier draft of this section used unscaled timetable hours and HRT's FY23 scorecard rate ($126.98): $575 million.
  That understated it.
- **Against other metros** (NTD report year 2024, dataset `ekg5-frzt` on data.transportation.gov, summed by each
  agency's primary urbanized area; fixed routes: every mode but demand response, demand taxi, vanpool and publicos):

  | Urbanized area | Fixed-route $ a resident | Revenue hours a resident | Trips a resident |
  |---|---|---|---|
  | New York–Jersey City–Newark | 1,013 | 2.85 | 184 |
  | San Francisco–Oakland | 889 | 2.45 | 80 |
  | Washington | 652 | 2.20 | 59 |
  | **Aim for 100 (this run)** | **643** | **5.12** | not modelled |
  | Seattle–Tacoma | 604 | 1.63 | 47 |
  | Boston | 474 | 1.33 | 59 |
  | Baltimore | 409 | 1.27 | 29 |
  | Chicago | 372 | 1.49 | 42 |
  | **New network alone** | **366** | **2.92** | not modelled |
  | Portland | 357 | 1.36 | 35 |
  | Denver | 303 | 1.09 | 24 |
  | Los Angeles | 296 | 1.14 | 34 |
  | Philadelphia | 292 | 1.20 | 38 |
  | Virginia Beach–Norfolk, today | 79 | 0.57 | 5.7 |

  The run's residents are the frame's 1.14 million; the urbanized areas use their 2020 populations.
- **Unit costs and scale.** Across the 589 bus systems (mode MB) running over 20,000 revenue hours in 2024, cost per
  hour rises with size: an elasticity of +0.15, medians of $114 (20,000–100,000 hours), $141, $163, $178 and $255 (the
  eight over 3 million). Riders per hour rise faster: medians of 9.5, 13.8, 16.1, 19.7 and 33.2. HRT: $125.58 an hour,
  9.3 riders an hour, $13.58 a trip; Chicago Transit Authority's buses: $198, 33.2, $5.96; New York City Transit's: $293,
  54.8, $5.36. Bigger systems sit in costlier cities, so this shows size doesn't bring the hour's cost down, not what
  scaling HRT would do. Jason's point holds for cost per trip, not per hour: at 21 riders an hour this run would match
  CTA's $5.96 a trip, about 123 million trips a year, 108 a resident.
- **Coverage on other cities' own yardsticks** (`data/scripts/coverage_compare.py`, 2026-12-10). Jason: "What coverage
  do other metros aim for on their transit systems? How does they compare to London, Paris, and Barcelona?" US agencies
  mostly promise any stop within a quarter mile, whatever the frequency: LA Metro "virtually all residents" within a
  quarter mile; Fayetteville, NC 60% within half a mile, 6 a.m. to 7 p.m. on weekdays; Kansas City reports 25% within a
  quarter mile of service every hour or better at the weekday peak. London counts any stop too (TfL: 97% within 400 m in
  2021, hail-and-ride included), but its buses are frequent. Barcelona promises frequency: the Nova Xarxa de Bus puts
  "95% of the population" within 300 m of a high-frequency bus. Paris promises rail: once the Grand Paris Express
  opens, 90% of the region within 2 km of a station. Each yardstick, measured the same way on every side (straight
  lines from each 100 m cell's centre; a stop's frequency is its best single route-direction over 7–9 a.m. on a
  weekday, from `twin_transit.py`; Aim for 100's own timetable, with HRT's routes at every 15 minutes):

  | Yardstick (whose) | Their figure | Barcelona city | Barcelona, twin frame | Hampton Roads today | Aim for 100 |
  |---|---|---|---|---|---|
  | Any stop within 400 m (London) | 97% | 98% | 74% | 49% | 100% |
  | A stop every 10 min or better within 300 m (Barcelona) | 95% | 88% | 53% | 0% | 95% |
  | A stop every 15 min or better within 400 m (US frequent networks) | | 95% | 67% | 7% | 100% |
  | A rail or rapid station within 2 km (Paris, target) | 90% | 100% | 93% | 7% | 90% |

  The check on the method: on Barcelona city alone (OSM boundary 347950, 101 km², 1.83 million people on GHSL) it gives
  88% where the city claims 95% (buses only: 86%; at every 8 minutes, 82%), so read it as a few points strict. Aim for
  100 meets Barcelona's and Paris's own targets on it. The twin frame's Barcelona (4.73 million, Castelldefels to
  Sabadell and Terrassa) is far lower than the city, as Hampton Roads today is far lower than Aim for 100.
- **What they spend a resident** (operating; not measured identically, so rough; at 2025's average exchange rates,
  FRED DEXUSUK 1.3192 and DEXUSEU 1.1306): London about $1,200 (TfL operating costs £8.3 bn in the 2025/26 budget, over
  9.1 million; TfL also runs main roads); Paris about $1,070 (Île-de-France Mobilités' operator contracts €11.8 bn in
  2025, over INSEE's 12.45 million); Barcelona about $410 (the integrated system's €2,068 m in 2025, €1,407 m from
  governments and €661 m in fares, ATM via the Observatori de la Mobilitat de Catalunya, over the fare area's 5.7
  million in TMB's 2024 presentation). Aim for 100's $643 sits between Barcelona and London. Barcelona reaches its
  coverage with four times as many people in the same frame, so each hour of bus is shared by more of them.
- **The pitch.** Jason: '"Spend 75% less and never have to drive" is a fantastic pitch.' What holds: $1,657 a household
  is 74% less than one car ($6,470), and 84% less than Norfolk's 1.61 cars a household ($10,410; 12-18, by tenure:
  $10,697, still 84%). What doesn't, quite:
  it's public spending, paid through taxes and fares, not a bill each household gets; it's operating cost, without the
  buses' or rapid lines' capital; "never" is 98.5% of people; and it needs the layout as well as the buses.
- **How it got there (versions, every need):** a grid and 2,000-person rapid squares every 10 minutes 88.2%; plus feeders
  and rapid every 5 minutes 91.5%; corridors as a shortest-path tree 97.5%; a minimum spanning tree with the three hubs
  merged 90.3% (nothing joined downtown to the airport, so 7.4% missed the trip out of town); plus detour shortcuts
  96.9%; plus the airport line, first run 97.0%; second run (more places) 98.45%; local every 7.5 minutes 98.5%, which
  also reaches south Virginia Beach's airport trip under an hour.

Pages: the Unsprawled page's needs section has a fifth waffle, "Built for it", and a new section, "Aim for 100", with the
network map (`unsprawl-hr/hundred-{light,dark}.webp`, `data/scripts/hundred_map.py`). The five-picture page's step 4 and
the poster now read 98 in 100, the 50 on today's routes and the 48 more with buses built for it shown apart. Also
changed: "a ten-minute walk" from the country is "half a mile" on the five-picture page, the poster, the Unsprawled
headline and the front door, because the model's test is 804.7 m as the crow flies, about 13 minutes at the needs
measure's pace.

Rerun:
```
cd upcycle-suburbs/data
python3 -I reach/hundred.py prep 1
FREQ=900 python3 -I reach/reach.py output/reach_u/hundred.cfg.json output/reach_u/hundred15_p1.json 4
python3 -I reach/hundred.py prep 2
FREQ=900 python3 -I reach/reach.py output/reach_u/hundred.cfg.json output/reach_u/hundred15.json 4
python3 -I reach/hundred.py score
python3 -I reach/unsprawled.py score        # -> ../unsprawl-hr/needs.json, state hundred15
cd .. && python3 data/scripts/hundred_map.py
```
The new-network-only run is the same config with `feeds` cut to `new`, saved as `hundred_newonly.cfg.json`, run to `hundred15_newonly.json` and scored with `hundred.py score output/reach_u/hundred15_newonly.json`. Each reach run takes about 30 seconds on 4 cores; the synthetic feed (`gtfs_hundred/`, 14 MB) is rebuilt by `prep` and not committed. The five-picture page's and poster's waffle numbers are typed by hand.

## The front door, in the posters' words (2026-12-10, `index.html`, `data/scripts/acs_turnover.py`)

Jason, once the poster phrasing was set: "why don't we redesign the landing page like this? I feel like we should be
activating and addressing the sense that this area is blighted and people don't choose to stay. This redesign is
possible in part because 80% of Norfolk's population only stays for 3 years."

- **The 80% figure doesn't hold as stated**, so the page uses what the Census measures (ACS 2024 1-year, tables
  B07003, B25038, B23025; `acs_turnover.py` writes `output/turnover.json`). In Norfolk:
  - 13.3% of residents (±2.1, about 30,000 people) arrived in the city in the past year, from elsewhere in Virginia,
    another state or abroad. Counties nationwide: 5.8%. The highest of the six cities measured (Hampton 11.3%,
    Newport News 9.6%, Virginia Beach 8.6%, Chesapeake 8.0%, Portsmouth 7.0%).
  - 53.2% of households (±4.4) moved into their home in 2020 or later; renters 68.6%, owners 33.7%. US: 38.6%.
  - 12.3% of households (±1.6) have been in their home since 1999 or earlier, so 88 in 100 moved in during 2000 or
    later. US: 17.0%.
  - 11.0% of residents over 16 are in the armed forces. US: 0.5%.
  - Born in Virginia: 45.0%, close to Virginia's own 48.4%, so "not from here" isn't the story. Arrival is.
- **The front door opens on arrival:** "13 in 100 of us arrived in Norfolk in the past year", then "We already move.
  The question is where to." (mine), then the question the studies put to the place, in Jason's words. The 88 in 100
  sits beside the model's "Nine in ten of us would move": over a generation, Norfolk already re-sorts nearly that many
  households. Those are a cross-section, not a cohort: they say how long today's households have stayed, not how long
  any one household will.
- **No "blight" on the page.** Blight was urban renewal's legal word for land to be cleared, and Norfolk did a great
  deal of urban renewal. The page answers the feeling with the question "What would make this a place people choose
  to stay?" instead.
- **The question opens it, and the headlines carry it** (Jason, 12-10: ""What would make this a place people choose to
  stay?" Should be our opener." / "It also directly addresses city planners via the general public." / "Let's make
  the headlines speak for themselves - people often just read the headlines"). The h1 is the question; every h2 and h3
  is a sentence that stands alone, so the headlines read top to bottom are the whole argument. He sent
  [WHRO, 18 July 2024](https://www.whro.org/business-growth/2024-07-18/regional-groups-studying-whos-leaving-hampton-roads-and-why-as-region-fights-to-hold-on-to-young-workers)
  as the kind of story the region runs all the time.
- **Who leaves, checked at source** (`data/scripts/young_adult_migration.py`, `output/young_adults.json`). WHRO
  reported that "about a third of residents living here at age 16 don't live in the region by 26." The Census
  Bureau's Migration Patterns data (people born 1984 to 1992) agrees: of 201,359 who lived in Hampton Roads' two
  commuting zones at 16, 66.2% lived in either at 26, so 34 in 100 lived elsewhere. Nationwide, 68.7% live in their
  own commuting zone at 26. By zone: the Southside (Virginia Beach CZ) keeps 64.9%, the Peninsula (Newport News CZ)
  57.9%. Where they went: Washington, Richmond, New York, Raleigh, Atlanta, Charlotte. So the region loses its young
  a little faster than the US, not at a rate unlike anywhere else. (Corrected 12-17, next item: 66.2% counts moves
  between the two zones as staying and 68.7% is one zone, and neither figure allows for the military.)
- **The military confound** (`data/scripts/young_adult_military.py`, `output/young_adults_military.json`; a transit
  advocate asked whether military families explain the figure; Jason, 12-17: "Let's do the military confound for
  movement"). The Migration Patterns sample is every US-born child of 1984–92, military families included; nothing
  adjusted for them. The test: 635 commuting zones with 2,000+ children at 16 (Hampton Roads' two left out of the
  fit; Bridgeport CT and Valdez AK dropped for county changes), stay rate against the armed share of adults 16+ (ACS
  2019–23 B23025, summed over each zone's counties with the Bureau's crosswalk), log zone size held, weighted by
  children, HC1.
  - A line: −0.50 points of stay per point of armed share [−0.85, −0.15]. Twelve variants (unweighted, Census
    divisions, all 739 zones) run −0.45 to −0.61, none crossing zero.
  - Really a threshold: under 2% armed, 69.0% stay; 2–4%, 65.6% (−0.7 [−2.5, +1.0]); 4%+, 58.4% (−5.0 [−7.8,
    −2.2]).
  - Southside (Virginia Beach zone, 6.3% armed, 12th of 637): 64.9% against 63.6–65.6% predicted; without the
    military, 68.6–68.7%, the national rate. Unweighted fits, where small rural zones dominate, leave it 2–4 points
    short.
  - Peninsula (Newport News zone, 4.4%): 57.9% against 60.4–63.4%; without the military 65.5%. 2.5–5.5 points
    unexplained (63.3% if moves to the Southside count as staying).
  - Among military regions the Southside keeps its young well: Fayetteville 60.9%, Jacksonville NC 59.3%,
    Colorado Springs 52.9%, Killeen 52.1%; only Honolulu (67.4%) keeps more.
  - Limits: armed share is 2019–23 and the cohort was 16 in 2000–08 (BRAC 2005 moved troops between); the armed
    share of adults stands in for military children; military children leaving with their parents and local young
    people enlisting are folded together; zones, not people.
  - The page's lede now says the region loses more than the country and less than most military regions, and its
    source note gives the zone-by-zone figures and the test.
- **The study's reasons** (Hampton Roads Executive Roundtable, as reported by WHRO): affordability, availability of
  housing and healthcare, a lack of job opportunities and perceptions of safety. The page sets the car's $6,500 a
  year beside "affordability" as a fact, and leaves the link to the reader.
- **The talk page and posters follow** (Jason: "Talk page and posters should get an update. Then merge!"). The talk's
  five h2s are now the front door's sentences. Each poster's headline gains a subhead that finishes the thought on
  its own: "Move closer together. / Nearly four Norfolks of land go back to nature."; "98 in 100 / could, closer
  together with buses built for it."; "A quarter of a car. / That's what a bus every 7½ minutes on every street would
  cost a household."; "Who keeps the $6,500? / A car costs a household that much a year. Landowners, or the people
  who live here?" All six sheets still fit 11×17, and the QR codes are unchanged.
- **The royal we** (Jason, 12-10: "You can drop my name, and just say, "We asked:" royal We"). Across the
  sub-site's pages, every attribution of a quote to Jason is now "we": "We asked: …", "our test", "as we put it", "We
  set out to study …". His words inside the quotes are unchanged. The bylines ("Jason Edelman with Claude") and the
  site's address stay.
- **A web, not a series** (Jason, 12-09): the five pictures, each with the studies behind it; then the walk up close
  (studies 1 to 4, the city, permission, the climate); then every study in the order it came, as a short list. The
  ranked findings and the long list of questions came off the front door; each still lives on its study's page.
- **One way in** (Jason, 12-10: "link it from the front door and connect jason-edelman.org to the front door"): the
  homepage card's button went to the fly-over, so people arriving from the homepage skipped the question. The button now
  reads "Start here" and opens the front door (the card's picture and title already did). The front door links the
  fly-over under the five-pictures link and in picture 2's "Behind it", and the fly-over's breadcrumb leads back to the
  front door. Its last "ten minutes" labels became "half a mile", the model's test, as on the other pages since #138.
- **Left out:** the earlier transit model is just "an earlier model of the region's transit". Jason, 12-10: "I did
  this on my own initiative. They didn't ask for this ... We can leave them out of it!"

## The 15-minute city (2026-12-10)

Jason, 12-10: "let's connect this to the 15-minute cities literature - I believe we've designed one, or several". On
the Unsprawled page, after the yardsticks in "Aim for 100" (`#fifteen`). Script `data/reach/fifteen.py`, output
`data/output/fifteen.json`.

- **The literature, read at source.**
  - Moreno, Allam, Chabaud, Gall and Pratlong, "Introducing the '15-Minute City'", *Smart Cities* 4(1):93-111 (2021):
    "six essential urban social functions ... (a) living, (b) working, (c) commerce, (d) healthcare, (e) education and
    (f) entertainment", and "basic essential services within a 15-min walking or cycling distance". Four dimensions:
    density, proximity, diversity, digitalization. No radius, no density threshold, no test for work; transit isn't in
    the definition.
  - Bruno, Monteiro Melo, Campanelli and Loreto, "A universal framework for inclusive 15-minute cities", *Nature
    Cities* 1:633-641 (2024; read in the arXiv preprint 2408.03794). OpenStreetMap places in nine categories, 200 m
    hexagons, walking and cycling by OSRM; the target is 90% of a city's people within 15 minutes. They move services,
    not people. "As for more sprawl cities, for instance, US cities, the low densities doom them far from the idea of a
    proximity-based city. Since a substantial increase in the population density in already inhabited areas is not an
    option in many concrete cases ..." Their appendix: "most cities would be close to the 15-minute city if they were
    free from car traffic and therefore more suitable for bikes".
  - Abbiasov, Heine, Glaeser, Ratti, Sabouri, Salazar Miranda and Santi, "The 15-minute city quantified using human
    mobility data", *Nature Human Behaviour* 8:445-455 (2024; read in the arXiv preprint 2211.14872, the published
    version's figures may differ slightly): the median US neighbourhood makes 12.1% of trips to basic amenities within a
    15-minute walk, about 32% in the Northeast and 16% or fewer in the South; access explains 74% of the variation within
    urban areas; and local living goes with more "experienced segregation for poorer, but not richer, urbanites".
  - Melbourne's 20-minute neighbourhood (800 m, a 20-minute return walk) wasn't read at source: the Victorian
    Government's pages refused automated access (403), so it isn't cited on the page.
- **The test** (ours; Moreno gives no thresholds): a grocery; a pharmacy or clinic; a school (every OpenStreetMap
  school, private included); a park, or orchard and marsh given back. A function passes when its nearest place is within
  15 minutes, walking 1.34 m/s or cycling 15 km/h, streets 1.3 times the straight line (928 m and 2,885 m). Living
  always passes; working is reported, not tested.
- **Results, walking** (share of people reaching all four; all but a school in brackets): today 13.2% (17.4%);
  unsprawled 59.0% (66.8%); aim for 100 77.7% (88.1%); ten floors 82.0% (84.9%). The other cities, from block group
  centres and without schools (their destination files hold none): Richmond 30.0%, Baltimore 49.8%, Philadelphia 63.3%;
  Hampton Roads' six cities by the same method 17.0%, matching the 100 m grid's 17.4%. Median minutes to the farthest of
  the four: 24.8, 13.4, 11.4, 8.3. Jobs within a 15-minute walk, median resident: 797, 5,743, 5,743, 14,036.
- **"Or several."** The new city's lived-in squares form separate places (touching squares, 8 ways). Aim for 100 has
  51 places of 1,000 people or more, holding 98% of residents; 25 of them pass for 9 in 10 of their people (30% of
  residents live in them), 34 without the school test. Unsprawled: 15 of 51. Ten floors: 19 of 40, holding 62% of
  residents. The biggest places fail mostly on schools: in aim for 100, 10.4% of residents miss only a school. Aim for
  100 never added schools, because the needs test counts school as met by the yellow bus. A school within a 15-minute
  walk of every home is the next move.
- **By bike** the test barely discriminates: today 91.6% pass, aim for 100 99.7%. On paper Hampton Roads is already a
  15-minute city by bike; whether anyone would ride its streets is outside the test (Bruno's appendix makes the same
  point about car traffic).
- **The connection, my reading.** Bruno rules out the move this study makes: raising density on ground already lived
  on. Unsprawled does it by moving people onto ground already built and letting services follow, where Bruno moves
  services to people. Abbiasov's warning is the risk: local living can deepen segregation for poorer residents, so who
  lives in which of the 25 places, and whether the rapid lines join them, decides which kind of 15-minute city this is.
  Also renamed on the way: the Unsprawled page's map caption and method note now say "half-mile test", matching the
  fly-over (#141).

## What moves, and what changes with density (2026-12-10)

We asked: "what would the practical consequences of this transition be? What would move? Schools obviously, but
what else? Let's look at different spectra of distributions that are population density driven and see what else
changes." Script: `data/scripts/unsprawl_spectra.py` (writes `data/output/spectra.json`), with public services and
car services from `data/scripts/fetch_services.py` (OpenStreetMap, both twin frames). Everything here is the
frame's 1.14 million people on the model's 100 m grid; a 15-minute walk is the 928 m disc of the 15-minute section.

**The density spectrum.** People within a 15-minute walk of each resident, people-weighted:

| | 25th percentile | median | 75th | lived-in ground |
|---|---|---|---|---|
| Today | 3,400 | 4,700 | 6,300 | 609 km² |
| Unsprawled | 23,100 | 29,900 | 37,300 | 49 km² |
| Ten floors | 51,500 | 66,900 | 86,800 | 24.5 km² |
| Barcelona (same-size frame) | 19,900 | 44,400 | 79,900 | 616 km² |

Unsprawled puts the median resident between Barcelona's quarter and its median; ten floors between its median and
its three quarters. Barcelona's spread is wider: it has towns and a dense core, where the model has 25 places of
much the same density.

**What stands on ground given back.** 83% of today's people live on squares the model turns to orchard or marsh,
on 480 of 609 km² of lived-in ground. Most kinds of place sit there in about the same share (70–86%): supermarkets
82%, pharmacies 83%, filling stations 81%, self storage 86%, places of worship 73%, fire stations 61% (51 of 84).
The kinds that already sit in the cores mostly stay: hospitals 27% (4 of 15), police 45%, parking lots 46%, schools
50% (182 of 365), bakeries and clothes shops 53%.

Work is the other way round: 184,000 of 508,000 jobs (36%; LODES 2024, which leaves out uniformed military) stand
on ground given back. The jobs that follow people move: food and lodging 60%, retail 53%, other services 53%, real
estate 51%. The jobs tied to a place stay: manufacturing 11%, wholesale 19%, education 24%, public administration
29%. Our reading: the work that moves is the work that serves households, and it moves with them.

**The threshold spectrum.** A shop or school needs some number of people to keep its doors open (central place
theory calls it the threshold). Divide each kind's count by the people it serves and set that against the people
within a walk. Per 100,000 people, Hampton Roads against Barcelona:

| Band | Kinds (Hampton Roads / Barcelona, per 100,000) |
|---|---|
| About the same | schools 32 / 30, banks 16 / 16, doctors and clinics 13 / 13, libraries 4.0 / 4.1, child care 5.6 / 7.1, dentists 5.6 / 6.8, hospitals 1.3 / 1.7 |
| More here: the car and the lot | parking lots 480 / 95, filling stations 31 / 10, car parts and tyres 8.3 / 1.1, car repair 15 / 8.7, car dealers 10 / 4.7, self storage 13 / 1.1, fast food 61 / 24, convenience stores 33 / 18, places of worship 78 / 12, fire stations 7.4 / 0.8 |
| More there: the walk | bakeries 2.6 / 23, bars 7 / 53, cafés 10 / 48, supermarkets 13 / 42, pharmacies 10.5 / 41.5, community centres 4.2 / 13, clothes shops 14 / 32 |

The first band is institutions sized to people, and they would move with them: the same number of schools,
libraries and doctors, in fewer and denser places. The second band shrinks with the car. The third grows with the
walk. OpenStreetMap undercounts small shops here more than in Barcelona (Norfolk's map held 16 of the Census's 27
drugstores), so the third band's gaps are partly the map's; the first band's match suggests the map is fair for
institutions.

What the median resident has within a 15-minute walk, today (counted) against Unsprawled (if places follow people,
at this region's own rates and at Barcelona's):

| | Today | Unsprawled, our rates | Unsprawled, Barcelona's rates |
|---|---|---|---|
| Supermarkets | 0 | 3.9 | 12.5 |
| Pharmacies | 0 | 3.2 | 12.4 |
| Cafés | 0 | 3.0 | 14.3 |
| Schools | 1 | 9.6 | 8.9 |
| Restaurants | 2 | 27 | 36 |
| Filling stations | 1 | 9.3 | 3.0 |
| Parking lots | 7 | 144 | 29 |

So density decides how much is within a walk, and the mix decides what. Unsprawled at this region's rates would
put nine filling stations and 144 parking lots within a walk of the median resident, which is the car economy kept
at walking density. The rates fall as cars do; this table holds them fixed.

**Fewer per person, closer to everyone.** Barcelona has a third as many filling stations per person as Hampton
Roads, and 86% of its people live within a 15-minute walk of one, against 62% here. The same holds for car repair
(75% against 28%), police (66% against 11%) and post offices (67% against 18%). Density does what count can't.

**Area against people.** Some services scale with people (schools, doctors); others with the ground they cover.
Fire is the clearest. ISO grades a fire department on having an engine company within 1.5 road miles of each
property; at the model's 1.3 detour that's 1.86 km in a straight line. Today 84 stations put 72% of residents
within that reach, and a greedy placement on a 300 m lattice needs about 117 to reach 99%. Unsprawled needs about
32, and ten floors about 16. 51 of the 84 stand on ground given back, and the 33 that stay cover 49% of Unsprawled's
residents, because they stand where the city was, not where it lands. Barcelona's same-size frame has 36 stations
for 4.7 million (OpenStreetMap). Everything else that passes every door (mail, trash, school buses, street
sweeping, patrol, water and sewer mains) scales with lived-in ground, which falls from 609 km² to 49.

**What this adds to the list of things that move**, beyond schools: about 650 congregations' buildings, four in five
filling stations, car washes, repair shops, dealers and storage yards, 51 fire stations (replaced by about 32), and
the jobs that serve households. What stays: hospitals, the bases, the port, factories, universities and government.

**Limits.** OpenStreetMap's completeness differs by kind and by place. Places-follow-people is an assumption: it
ignores rents, ownership and how long it takes a shop to find its customers. The fire count is a greedy estimate,
not an optimised plan, and ISO's grade has other parts (water, staffing, dispatch).

## Density selects: a viability model (2026-12-10)

We asked: "Look at success rate and margins for all businesses and public service utilization as a function of
density, and then let's construct a viability model that selects as density increases." Scripts:
`data/scripts/density_measure.py` (measures, writes `data/output/density_measure.json`) and
`data/scripts/density_viability.py` (the model, writes `data/output/density_viability.json`). Inputs are Census and
IRS bulk files in `data/raw/density/` (gitignored; the Census API now wants a key, the bulk files don't).

Density here is population-weighted density (PWD): the density of the tract the average resident lives in. Hampton
Roads' metro is 1,406 people per km²; the 393 US metros' quartiles are 513 / 765 / 1,127.

**1. What survives, per person, at each density** (County Business Patterns 2022 by county, which counts every
establishment, banded by county PWD; per 100,000 residents):

| Kind | under 250 | 1,000–2,000 (Hampton Roads) | 8,000–16,000 (Philadelphia, San Francisco, Boston) | 16,000+ (Brooklyn, Queens, Manhattan, Bronx) |
|---|---|---|---|---|
| Supermarkets | 16 | 17 | 37 | 65 |
| Pharmacies | 12 | 11 | 20 | 32 |
| Laundromats | 0.6 | 2.7 | 6.7 | 19 |
| Theater companies | 0.2 | 0.7 | 2.3 | 7.7 |
| Child care | 19 | 24 | 44 | 35 |
| Gas stations | 54 | 27 | 14 | 7.9 |
| Auto parts stores | 15 | 11 | 4.3 | 3.0 |
| New car dealers | 5.6 | 6.4 | 2.0 | 1.4 |
| Congregations | 94 | 45 | 36 | 34 |

The curves bend. Gas stations fall steadily, sevenfold from the countryside to New York. Supermarkets stay flat until about
2,000 people per km² and pharmacies until about 4,000, then both climb steeply. Laundromats rise thirtyfold. The ZIP-level file
looked like it showed the same and more, but it drops small cells, and drops more of them where places are thin
(it holds 43% of rural counties' supermarkets and 100% of the densest), so it exaggerates the gradient; the county
file is used instead.

**2. Across metros, holding size fixed** (Poisson fits across 393 metros: establishments = a · people^b · PWD^g).
Per-person counts rise with density for theater companies (g = 0.70), laundromats (0.67), supermarkets (0.43),
bakeries (0.42), barbers (0.33), cafés (0.30) and bars (0.29). They fall for dollar stores (−0.46), used car dealers
(−0.38), gas stations (−0.37), congregations (−0.31), auto parts (−0.28), department stores (−0.27), tire dealers
(−0.25), self storage (−0.24), home centers and warehouse clubs (−0.20). Restaurants barely move (0.12), fast food
and doctors' offices not at all. The median kind scales one-for-one with metro size (b = 1.0); artists, musicians and parking grow faster than
size, bars and museums slower. For the mix, density matters more than size.

**3. Revenue per shop** (2022 Economic Census by metro; elasticities with density, size held fixed). Density splits
into how many shops there are and how much each takes in, and their sum is how much residents spend there:

| Kind | shops per person | receipts per shop | spending per resident |
|---|---|---|---|
| Supermarkets | +0.43 | −0.42 | +0.03 |
| Barbers | +0.33 | −0.35 | +0.12 |
| Laundromats | +0.67 | −0.25 | +0.49 |
| Bakeries | +0.42 | +0.18 | +0.67 |
| Bookstores | +0.14 | +0.40 | +0.68 |
| Cafés | +0.30 | +0.10 | +0.43 |
| Bars | +0.29 | +0.03 | +0.33 |
| Gas stations | −0.37 | +0.07 | −0.30 |
| Used car dealers | −0.38 | −0.22 | −0.54 |
| Dollar stores | −0.46 | +0.02 | −0.24 |

Two kinds of selection show. Format: the same grocery money goes to more, smaller, closer supermarkets (and the same
haircut money to more, smaller barbers). Market: money moves from the car (gas, used cars, parts, tyres, warehouse
clubs, dollar stores) to the walk (bakeries, books, cafés, bars, florists, laundromats). True profit margins aren't
published by place; payroll's share of receipts is (supermarkets 10%, cafés 27%, barbers 48%, nationally), and for most
kinds it barely moves with density.

**4. Success rate** (Business Dynamics Statistics 2023, county by sector, 2016–2019 and 2022–2023). Denser counties
open and close more businesses. Retail's yearly exit rate is 7.6% where Hampton Roads sits (county PWD 1,000–2,000)
and 10.7% in counties over 8,000; food and lodging 8.4% and 10.3%. Entry rises with it. 44.8% of establishments are
over ten years old in Hampton Roads' band, 39.4% in the densest. So density lowers each shop's odds and raises the
number and variety of shops: it selects harder and offers more to select from. IRS returns by ZIP agree from another
side: 16–17% of returns carry a sole proprietor's business in thin places, 22–23% in dense ones, and their net income
tracks local incomes (between 14% and 18% of the average return's income across the range).

**5. Public services.** City spending per resident (2022 Census of Governments, 3,087 cities of 10,000+, state fixed
effects; elasticity with city density): networks get cheaper per person, sewerage −0.31, highways and streets −0.15,
water −0.10; services sized to people don't move, police +0.03, fire +0.02, solid waste +0.02, parks −0.02,
libraries +0.04 (none distinguishable from zero); parking rises, +0.29. So fire stations follow ground (as in "What
moves") but fire budgets follow people: staffing is most of the cost. Transit (National Transit Database 2024, 457
urban areas by urban-area density): trips per resident run 6.8 a year below 800 people per km², 21–27 between 1,000
and 2,000, and 102 in the nine urban areas above 2,000; riders per vehicle hour 10.8, about 20, and 47.8; cost per
trip $12.80, about $10–11, and $6.50. The jump is at the top: transit, like the supermarket, pays off past a
threshold.

**6. The model.** Each layout's residents are put on the county curves: a resident whose 15-minute walk holds W
people sits at walk density W / 2.705 km², which matches the tract PWD scale almost exactly (on Hampton Roads today,
1,817 against 1,838 people per km²). The expected number of a kind within the walk is the curve's rate at that
density times W. A kind's threshold is the walk density at which that reaches one. Ordered by threshold, kinds come
within the median resident's walk like this:

- **Already there today** (median walk density 1,767): fast food, restaurants, congregations, doctors, dentists,
  hair salons, gas stations, cafés, auto repair, child care, banks.
- **Picked up by Unsprawled** (11,189): supermarkets, therapists, gyms, artists and performers, pharmacies, liquor
  and convenience stores, bars, massage and personal care, clothing, private schools, jewelers, dry cleaners,
  furniture, arts schools, gift shops, bakeries, laundromats, vets, electronics, florists, food trucks, barbers.
- **Picked up by ten floors** (24,999; Barcelona's frame sits at 16,614): car washes, hardware, theater companies,
  self storage, musicians, sporting goods, bookstores, pet stores, museums, tyre dealers. (A car business can come
  within a walk at high density even as the region keeps fewer of them: few per person, many people per walk.)
- **Out of walking reach in every layout:** hospitals, department stores and bowling alleys never reach one per walk on
  US rates; warehouse clubs, home centers and movie theaters would need walk densities of 47,000–59,000, beyond any US
  county. They serve a region, so they need the rapid lines of Aim for 100, not a walk.

The median resident has 11 of 55 kinds within a walk today, 37 Unsprawled and 48 at ten floors (47 at Barcelona's
density on US curves). Region-wide, the same 1.14 million people sustain about:

| | Today | Unsprawled | Ten floors |
|---|---|---|---|
| Supermarkets | 197 | 443 | 659 |
| Pharmacies | 131 | 233 | 327 |
| Cafés | 288 | 424 | 450 |
| Child care centres | 280 | 438 | 412 |
| Bars | 130 | 232 | 220 |
| Laundromats | 34 | 92 | 181 |
| Theater companies | 9 | 33 | 71 |
| Gas stations | 307 | 158 | 110 |
| Car dealers, new and used | 155 | 68 | 49 |
| Auto parts stores | 117 | 55 | 40 |
| Self storage | 68 | 37 | 33 |
| Congregations | 515 | 413 | 394 |

The model's totals today are near what OpenStreetMap shows (307 gas stations against 352 filling stations mapped in the frame).

**Limits.** The curves are cross-sections: they show what US places of each density sustain, not what Hampton Roads
would become, and the densest bands are New York, Philadelphia, San Francisco and Boston, richer and more visited
than this region. The "chance of one within a walk" assumes places spread like people; they gather on main streets,
so for kinds OpenStreetMap maps well the model runs high today (supermarkets 55% against 38% mapped, gas stations
69% against 62%). Physicians' offices dip in the 8,000–16,000 band because doctors there work in large practices and
hospitals, not because there are fewer doctors. Revenue elasticities are measured across metros whose densities span
a factor of two and are not extrapolated in the model. Transit's elasticity across urban areas is too noisy to state;
the bands are reported instead. Schools and libraries' use isn't measured here.

**Where four cities' shops land** (`data/scripts/density_cities.py`, writes `data/output/density_cities.json`).
Each city's own count per 100,000 residents for a kind is placed where it meets that kind's county curve: the density
at which US counties keep that many per person. So a city is placed by its shops, not by where its people live. A
city's overall place is the median of its marks that land on a steep enough part of the curve. Hampton Roads (the
seven cities) has shops like a place of about 1,000 people per km² while its people live at about 1,600; 18 of its 28
well-placed marks sit below its own density (private schools, cafés, dentists and bakeries lowest). San Diego (the
county) has shops like about 2,700 against 2,900. New York's five boroughs are most of the densest band, so they land
there by construction. County Business Patterns leaves out government establishments, so military commissaries and
federal hospitals are missing from Hampton Roads' counts.

**Barcelona by its own census** (11 December). The Ajuntament's *Cens de locals en planta baixa* for 2024
(`data/raw/density/bcn/2024_CensComercial_BCN.csv`, downloaded by hand from Open Data BCN because the portal refuses
automated downloads) lists 68,024 ground-floor premises in the municipality, 61,875 of them active. Against the INE
padrón's 1,702,547 residents (1 January 2024). Its activity codes match 19 of the 55 kinds cleanly; the rest are left
out rather than forced (bars and cafés are one code; clothing isn't split the US way; barbers sit with salons; banks,
health, car dealers and repair, pets, toys, parking and department stores don't line up). The city's walk density is
GHSL inside the OSM boundary (100.7 km², 1.83 million people on GHSL, 7% over the padrón): 28,300 per km², a little
denser than New York's 24,300.

Barcelona runs past the end of the US curves: in 15 of the 19 kinds it keeps more per person than the densest US
counties (the Bronx, Brooklyn, Manhattan, Queens). The census counts every active premises, one-person shops included,
and County Business Patterns counts only employers, so the census is bracketed with Census Nonemployer Statistics 2022
(`data/raw/density/nes/nonemp22co.txt`, county file, NAICS 2022): adding every sole proprietor in those four counties,
Barcelona still keeps clearly more (1.7× or more) in 7 kinds, and about the same (1.1–1.2×) in 4 more.

| Kind (per 100,000) | Barcelona | Densest counties, employers | + every sole proprietor |
|---|---|---|---|
| Bakery | 106 | 8 (12.9×) | 39 (2.7×) |
| Bookstore | 23 | 2 (10.9×) | 6 (3.6×) |
| Electronics | 45 | 7 (6.6×) | 25 (1.8×) |
| Furniture | 31 | 7 (4.2×) | 13 (2.4×) |
| Hardware | 16 | 5 (3.4×) | 7 (2.4×) |
| Full-service restaurant | 260 | 110 (2.4×) | 149 (1.7×) |
| Pharmacy | 63 | 32 (2.0×) | 38 (1.7×) |
| Supermarket | 152 | 65 (2.3×) | 135 (1.1×) |
| Beauty salon | 165 | 41 (4.0×) | 277 (0.6×) |
| Fast food | 46 | 100 (0.5×) | 124 (0.4×) |
| Gas station | 4 | 8 (0.5×) | 10 (0.4×) |

The other eight kinds are in `density_cities.json` and on the page. Barcelona keeps fewer fast-food places, gas
stations, congregations and liquor stores per person than the densest US counties. Because its counts run off the
curves, Barcelona has no overall place on the ladder; on the page its marks sit in the right margin with the factor.
Without the census file the script falls back to the OpenStreetMap counts for the twin frame (11 kinds).

**Barcelona's shops, one by one, 2016 to 2024** (`data/scripts/bcn_panel.py`, writes `data/output/bcn_panel.json`;
11 December). The 2016 and 2022 censuses (downloaded by hand into `data/raw/density/bcn/`; 2019 was too large to
pass along) link to 2024 by the city's own premise IDs. A business survives if its premise is active at both ends under
the same name; a new name or an empty premise counts as a closure. The censuses are rolling, so each premise's yearly
rate is fitted to its own interval between revisions (median 2.1 years for 2022–2024).

| Walk density at the shop | Businesses closing a year (2022–2024) | Of which the premise goes empty | Empty premises filling a year |
|---|---|---|---|
| under 15,000 | 6.9% | 2.1% | 24% |
| 15,000–20,000 | 7.2% | 1.7% | 30% |
| 20,000–25,000 | 8.7% | 2.0% | 35% |
| 25,000–30,000 | 8.4% | 2.3% | 30% |
| 30,000–35,000 | 8.9% | 2.5% | 32% |
| 35,000–40,000 | 9.7% | 2.9% | 36% |
| over 40,000 | 10.0% | 2.6% | 39% |
| all | 9.0% | 2.5% | 34% |

Density raises the odds a shop closes and shortens the time its premise stands empty: half of empty premises are taken
within about 2.5 years in the thinnest band and 1.4 years in the densest. The flows square with the stock: about 2.5%
of shops emptying a year against a third of empty premises filling gives a steady vacancy of about 7%, near the 9%
counted. The yearly closing rate is close to US retail's (7.6% where Hampton Roads sits, 10.7% in counties over
8,000; County Business Patterns' employer establishments, so not the same count) and rises with density the same way.
Over the longer run 2016–2024, 8.1% close a year, and of 60,253 premises active in 2016, 9,737 (16%) have left the
census, merged, rebuilt or turned to other uses. The steadiest kinds are congregations (2.5% a year), gas stations,
dry cleaners, schools and pharmacies (5–6%); the most changeable are electronics (12%), fast food (11%), clothing and
leisure shops (11%) and restaurants (10%). What it counts is what the street sees: a new sign over the door is a
change, and a new owner under the old sign is not. We noticed: "These caveats actually strengthen the data because
they depict more of the street level change than worrying about legal details." Counting the premises that left the
census as change too, about a tenth of the ground floor changes each year (10.2% for 2022–2024, 10.4% for 2016–2024,
taking the median interval for premises with no second date). The 13,023 premises whose status the 2016 census
couldn't record are left out; that one is a gap, not a view of the street.

**The page** (`density/`, "What a Walk Keeps Open", 10 December). One ladder carries the model and the four cities:
rows are the 55 kinds in threshold order on a log axis of walk density; each row's thickness is its county rate
per person against the 1,000–2,000 band (Hampton Roads'), linear and cut at 5×, pale before its threshold and dark
after; each city's emoji at the top marks where its people live, and on every row the same emoji marks where its
own count lands (faded where the curve is too flat or the count runs off it). We asked for "the average density of
the city on the axis, then mark where each city falls on each series", with "a memorable emoji for each city":
Hampton Roads 🧜‍♀️ (Norfolk's mermaid, standing for all seven cities), New York 🗽, San Diego 🦭 (La Jolla's sea
lions), Barcelona 🦎 (Gaudí's lizard). Where a city's count runs past the end of a curve that is still rising, its
emoji sits in the right margin with the factor over the densest band. Rerun: `python3 upcycle-suburbs/data/scripts/density_page.py` writes
`density/density.json` from the two outputs above.

**Against the literature** (each read at source; see the links):

- *Scaling.* [Bettencourt and colleagues (2007)](https://pmc.ncbi.nlm.nih.gov/articles/PMC1852329/) found that
  "Quantities reflecting wealth creation and innovation have beta approximately 1.2 >1 (increasing returns), whereas
  those accounting for infrastructure display beta approximately 0.8 <1 (economies of scale)"; their table puts
  gasoline stations at 0.77 with city population (read from the PMC page, not the PDF). With density held apart, we
  find gas stations scale one-for-one with metro size (b = 1.02) and fall with density (g = −0.37). Our reading: in
  their fit, size stands in for density. [Youn and colleagues (2016)](https://pmc.ncbi.nlm.nih.gov/articles/PMC4759798/)
  find establishments overall scale with "α = 0.98 ± 0.02"; ours is 1.02.
- *Thresholds.* The ladder is central-place theory's threshold population (Berry and Garrison, 1958) measured
  per walk instead of per town. We couldn't read their paper, so none of its numbers are used.
- *Variety.* [Schiff (2015)](https://doi.org/10.1093/jeg/lbu040), 127,000 restaurants in 726 US cities: "The
  elasticity with respect to population density, independent of population size, is between 0.16 and 0.21", with
  "the rarest cuisines found only in the biggest, densest cities."
- *Survival.* [Renski (2011)](https://doi.org/10.1111/j.1435-5957.2010.00325.x): "Industrial localization has a
  positive influence on new businesses survival in five of the eight industries examined", while "The benefits of
  city size are limited to two study industries, with diseconomies of size found for an additional three." A working
  paper on New York restaurants ([Schiff, Cosman and Dai, 2022](https://www.nathanschiff.com/webdocs/my_papers/SchiffCosmanDai_final.pdf))
  finds "restaurants in locations with an entrant count in the top decile ... are 22% more likely to exit after a year".
  Both fit what the county data show: dense places churn harder.
- *Public cost.* [Carruthers and Ulfarsson (2003)](https://doi.org/10.1068/b12847), 283 metropolitan counties: per
  person costs fall with density for total spending, capital, roads, police and education, and "density is
  insignificant and/or negative except in two logical instances: other transportation and sewerage." Our city-level
  fit agrees on roads and disagrees on sewerage (−0.31 here). [Ladd (1992)](https://doi.org/10.1080/00420989220080321),
  247 large counties in 1985, found "a U-shaped relationship between spending and density; except in sparsely
  populated areas, higher density typically increases public sector spending." We see no upturn, for any function
  except parking, in cities of 10,000 or more. [Hortas-Rico and Solé-Ollé](https://ieb.ub.edu/wp-content/uploads/2018/04/2008-IEB-WorkingPaper-06.pdf)
  (Spain, working-paper version): "a 1% increase in urbanized land increases local public spending by around 0.11%"
  (the cost effect).
- *Transit.* [Ewing and Cervero (2010)](https://doi.org/10.1080/01944361003766766) put transit use's elasticity with
  respect to population density at 0.07 and write that "mass transit needs 'mass'" "is not supported by the low
  elasticity of population density"; "the elasticity of transit riding with respect to retail density is three times
  greater than that of population density." That fits the bands here: little change across most US urban areas, a
  jump only in the few densest, where the shops are dense too.

## Safer in a crowd: robberies per shop (2026-12-11, no page yet, `data/scripts/robbery_per_shop.py`)

We asked: "our measure should be robberies per shop - so shopkeepers can rest assured they're safer in a crowd." And
the slogan: "The slogan is, as usual, "we keep us safe." the novel finding is that that applies to shopkeepers as well
as people on the street."

**What robbery is.** It's a violent crime, not a property crime: taking something by force or the threat of force,
from a person. Burglary and larceny are the property crimes. Norfolk's police split robbery four ways. From January
2022 to December 2026 (4.9 years) there were 1,035: 684 of individuals (muggings), 245 of businesses, 77 carjackings
and 29 home invasions. The business robberies are the ones to count per shop.

**Method.** Each incident is placed at its hundred block: the mean of the assessor's parcels on that block face.
858 of 1,035 place (217 of the 245 business robberies). The rest have no street, or a block number that's used on
both sides of a split street with no direction given (Little Creek, Ocean View, Military). Each business robbery
goes to the nearest storefront within 250 m. A storefront's crowd is the number of storefronts within 400 m. Two
storefront counts that fail in different ways:
- **The assessor's storefront parcels** (1,250: retail, restaurants, banks, pharmacies, gas, convenience). A shopping
  centre is one parcel, so the crowd undercounts strip malls.
- **OpenStreetMap's shops** (953 in Norfolk). Better mapped where people walk, so the crowd may be overcounted there.

**Business robberies per 100 storefronts a year:**

| Storefronts within 400 m | Assessor | OpenStreetMap | Leaving out convenience and gas (assessor / OSM) |
|---|---|---|---|
| 1–4, a shop on its own | 4.8 | 9.7 | 5.3 / 9.0 |
| 5–14 | 3.2 | 4.4 | 2.8 / 3.4 |
| 15–39 | 3.6 | 3.8 | 2.8 / 3.8 |
| 40 or more | 2.8 | 1.5 | 2.4 / 1.4 |

- **A shop on its own is robbed most, and a shop in a crowd least,** by both counts: 1.7 times as often by the
  assessor's count, 6.7 times by OpenStreetMap's. It holds with convenience stores and gas stations left out. The
  middle is flat; the difference is at the ends.
- **The size of the gap isn't settled.** The lone-shop band is small (about 100 storefronts, 24 to 57 robberies),
  and the two counts disagree by a factor of four on how big the gap is. Both agree on its direction.
- **Convenience stores and gas stations** are 8% of storefront parcels and take 23% of the business robberies placed
  (49 of 215): 9.5 per 100 a year against 2.9 for every other storefront (OpenStreetMap: 10.3 against 3.7).
- **A few addresses carry it.** The 217 business robberies fall on 102 block faces; the 10 most robbed hold 30%.
  60% are on a block face with a convenience store or gas station, and those are 20% of storefront block faces.
  Criminologists call these risky facilities (Eck and Clarke; not yet read at source).
- **Ghent:** 12 business robberies since 2022. Five are on the block faces of its two 7-Elevens (1100 Colonial Av,
  1200 Redgate Av), four more on 1700 Colley Av, whose block has a convenience market by the assessor's class. Nine of
  twelve, on blocks with a convenience store.

**Muggings per resident** (robberies of individuals within 800 m, per 10,000 residents a year, by residents per km²
within 800 m, bases left out): 4.8 below 1,500; 4.6 at 1,500–2,500; 5.7 at 2,500–3,500; 4.8 at 3,500–5,000; 0.2
above 5,000. No rise with density. The densest band is Ghent and West Ghent, which are also among Norfolk's richest
neighbourhoods, so the 0.2 says nothing about density on its own. Residents are a stand-in: the right denominator for
muggings is people on the street, and nobody counts them.

**On roads built for cars.** We asked: "I'm curious how many robberies are car-dependent?" The records don't say where
a robbery happened (a lot, a pump, a sidewalk), so the proxy is the posted speed limit of the street each one is placed
on (the city's street layer; 847 of 858 matched). Roads posted 35 mph or more are 19% of Norfolk's street length and
carry 28% of its robberies; with carjackings added, 33%, a third. Business robberies: 47% on roads posted 35 or more;
the 35 and 40 mph arterials alone are 7% of street length and carry 35% of them. Muggings: 23% on roads posted 35+.
Carjackings are 7% of all robberies and need a car by definition. The rest is a proxy: a robbery on a 35 mph road
isn't necessarily caused by the car, and a car-free city wouldn't simply delete it. Nationally, the FBI's 2020 NIBRS
counts put about 10% of robberies at convenience stores and 5% at gas stations (as reported by CSP Daily News; not
read at the FBI's tables).

**Limits.** Placement is to the block, up to about 100 m off. Robberies reported to the police only. Five years in
one city. Lone shops sit mostly on highways and stay open late; that's part of what car-built sprawl builds, but it
means this doesn't separate the crowd from the kind of shop or its hours. Browning and others (2010) found violence
falls past a density threshold while robbery keeps rising; we have read only the press release.

## Hours a week for the car (2026-12-11, no page yet)

We asked: "Could this arrangement mean that people need to work less? How many hours a week do we spend just paying for
our cars?"

- **What a household spends.** Households in the Virginia Beach–Chesapeake–Norfolk metro have 1.86 vehicles each
  (ACS 2024 1-year: 1,335,197 vehicles, B25046, over 717,911 households, B11001). At what American households spend per
  vehicle ($6,470 in 2025, the Consumer Expenditure Surveys; national, see the cars study) that's about $12,000 a year,
  15% of the metro's median household income ($82,402, B19013).
- **In hours.** Median earnings for a full-time, year-round worker here are $65,068 for men and $53,422 for women
  (B20017), $31.28 and $25.68 an hour over 2,080 hours, before tax. Paying for the household's cars takes 7.4 to 9.0
  hours of that work a week, about one working day. One car takes 4 to 5 hours a week. Cars are paid for after tax, so
  these are low.
- **Against the car-free city.** Aim for 100's buses cost $1,657 a household a year (operating, through taxes and fares).
  The difference, about $10,400, is 6.4 to 7.8 hours a week at those wages.
- **Who keeps it.** The money loop already showed that when households stop paying for cars, the money goes to whoever
  owns the land unless the land is held in common (the climate fund). A shorter week is on offer only if the land is.
- **Prior work.** Ivan Illich's *Energy and Equity* (1974): "The model American puts in 1,600 hours to get 7,500 miles:
  less than five miles per hour", counting the hours driving and the hours working to pay for the car. Read in
  secondary sources only; check the book before quoting it.

## The argument in one sentence, checked (2026-12-11, no page yet)

We asked: "Using land held in common to gather together gives us more time, money, power, nature, culture.... here's
how? Am I missing anything?" Added since: safety, freedom, opportunity, the future. Each claim below is marked for what
holds.

- **Time, spent twice.** "You work to earn the money to pay for your commute and the car you commute in, so you're
  spending the time twice." Nearly literally: a car commuter here spends 25.5 minutes each way (ACS 2024, B08136 over
  B08301: 19.2 million minutes a day over 752,036 car commuters; 94% of those who travel to work), 4.3 hours a week,
  and 4.0 to 4.8 hours a week earning for the one car (above). A household: 12 to 13 hours a week at the wheel (2017
  NHTS: 12.6 in the 52 metros, 12.2 nationally; Hampton Roads' 190 sampled households 14.5) plus 7.4 to 9.0 earning for
  its cars, about 20 to 22 hours a week. Illich's count, redone: 17,000 miles a year over those hours is about 16 miles
  an hour, a bicycle's pace (26 mph counting the driving alone). Mixed years (2017 travel, 2024 pay, 2025 costs). The
  model hasn't measured travel time in the car-free city, so only the earning half is a measured saving.
- **Culture, as dice rolls.** "we're just giving the city more dice rolls on independent artists (doesn't NYC have
  something like 47x the artists per capita?)" Not 47: independent artists, writers and performers with no employees
  (Census Nonemployer Statistics 2022, NAICS 7115) are 24.6 per 10,000 people in the seven cities, 31.9 in the US, 83.2
  in New York City (3.4 times Hampton Roads), 100.6 in Brooklyn, 172.8 in Manhattan (7 times). In count, New York has
  19 times as many (69,529 against 3,588). Counted where they file taxes; side work counts.
- **What it costs.** "LESS THAN ONE NEW LANE ON I-64." Holds for a year of the buses: the HRBT expansion is $3.9
  billion for about 10 miles of I-64, taking the harbor crossing from four lanes to eight (VDOT; WHRO, 10 April 2026),
  about $975 million a new lane (our division), and Aim for 100's whole network is $732 million a year. Doesn't hold
  for the whole move: the climate fund is $8.6 billion for Norfolk alone (lent and repaid from ground charges, where the
  HRBT is spent), and building the new city isn't costed here at all.
- **A quarter acre each.** "We should be measuring acres of park per family regionally - that's what the transit
  network is for." The ground the model gives back, 127,506 acres, is in the model's frame, where 1.14 million people
  live in about 455,000 households (the frame's people at the seven cities' 2.5 a household, ACS 2024 B11001 over the
  Census 2024 estimates): **0.28 acres a household, 0.95 for each of the about 134,000 with someone under 18** (B11005
  share). An earlier version of this line divided by all seven cities' 583,382 households and got 0.22: wrong
  denominator, since the frame leaves out most of Suffolk and the south of Chesapeake and Virginia Beach. The quarter
  acre doesn't go away: it's joined up. It counts as park only under a rule the model doesn't have yet, ours to set:
  working orchards "required to have public right of way for recreation". Today's park acres and the acres within
  reach are in "Saturday, out of town" below.
- **Power, in Ostrom's shape.** "Power is Ostrom's argument and should take her shape". Her eight design principles
  (as Power Explained gives them) against the plan, our reading: boundaries (1) partly, the standing line says who
  decides but not who holds a share; rules that fit the place (2) and collective choice (3) in intent, through block
  assemblies, with no mechanism designed; monitoring (4) partly, every number comes with its code but nobody audits
  the fund yet; graduated sanctions (5) and fast, local conflict resolution (6) not designed, and the Southside needs
  (6) most; recognition by outside authority (7) is the state's to give; nested enterprises (8) is "the cities can
  remain independent", and the polycentric metropolis is Vincent Ostrom, Tiebout and Warren (1961).
- **Ours to say, not to measure.** "Who decides: WE DO - if we have the courage!" "Schools! Will they be better?
  Maybe! The bar is very very low!"

## Saturday, out of town: the beach, the woods and acres within reach (2026-12-11, no page yet)

"Let's get to Saturday." And: "We should be measuring acres of park per family regionally - that's what the transit
network is for." Three scripts: `data/reach/fetch_nature.py` (the places), `data/reach/nature_lines.py` (four Saturday
lines), `data/reach/saturday.py` (the scores, `data/output/saturday.json`). The router is `data/reach/reach.py` with three
new config keys (`extra_dest`, `extra_needs`, `only_windows`), and it now records the minutes to each place.

**The places** (OpenStreetMap, 2026-12-11). Beaches: `natural=beach` of half a hectare or more, or named: 60. Wild
places: named parks, reserves and protected areas of 1 km2 (247 acres) or more, not tagged private: 46, 203,417 acres
in the download box, the Great Dismal Swamp refuge alone 112,315. Ground on a military installation (Census TIGER
2023) is left out, since OpenStreetMap rarely tags a base's beach as closed. Outlines that overlap are merged, so no
acre counts twice.

**The trip.** Door to door on Saturday 2026-12-12, leaving at 11:00, 11:20 and 11:40 (the median of the three), on
foot and by transit, to the nearest edge of a beach and of a wild place. Share of the frame's 1.14 million residents:

| Layout | Beach in 30 min | 45 | 60 | Wild place in 30 | 45 | 60 | Wild acres within the hour, median resident | mean |
|---|---|---|---|---|---|---|---|---|
| Today, today's Saturday buses | 12.5% | 26.8% | 45.9% | 8.8% | 17.2% | 27.4% | 0 | 1,965 |
| Today, every route every 15 minutes | 18.1% | 41.8% | 66.8% | 12.1% | 25.5% | 43.7% | 0 | 2,260 |
| Unsprawled, today's Saturday buses | 7.0% | 16.8% | 42.0% | 2.7% | 4.9% | 18.1% | 0 | 202 |
| Unsprawled, every route every 15 minutes | 10.9% | 36.4% | 79.3% | 7.5% | 16.3% | 47.2% | 0 | 741 |
| Aim for 100 | 15.2% | 52.4% | 98.1% | 8.0% | 35.7% | 75.6% | 1,413 | 1,223 |
| Aim for 100 plus four Saturday lines | 15.2% | 53.1% | 98.1% | 14.2% | 48.5% | 81.8% | 4,328 | 13,792 |

- **A beach within the hour: 46 in 100 today, 98 in 100 on the Aim for 100 network.** Within 45 minutes, 27 and 52.
- **The move takes people off the shore, by design.** The model gives back the low ground, and the shore is the lowest.
  Within a 10-minute walk of a beach: 4.6% today, 1.7% unsprawled (within 20 minutes: 7.9% and 4.6%). Closer together
  with today's buses is worse than today on every Saturday column. The layout needs its network.
- **Today a quarter of us have no bus stop within 800 m** (25.0%). Unsprawled 4.7%, Aim for 100 none.
- **The network built for daily needs doesn't reach the big wild places.** On Aim for 100, 76 in 100 reach a wild
  place within the hour, but for 62 in 100 that place is Stumpy Lake (1,413 acres). The swamp, Back Bay and False Cape:
  nobody. First Landing: 9 in 100. Today's mean of 1,965 acres is the 1.4% who live along the swamp's edge.
- **Four Saturday lines fix most of that for 0.2% of the network's cost** (`nature_lines.py`). One rule, nothing
  picked by hand: every wild place of 2,500 acres or more whose nearest edge is within 12 km of a rapid stop gets an
  express line from that stop, every 15 minutes, 8:00 to 19:00. That makes one line to the Great Dismal Swamp (13.2 km,
  20 minutes), two to Back Bay (12.8 and 8.4 km) and one to First Landing (5.1 km, 8 minutes). Cost as the network's:
  13,045 revenue hours on 110 weekend days and holidays, **$1.6 million a year** against $732 million. Within the hour:
  Back Bay 0 to 29 in 100, First Landing 9 to 29, the swamp 0 to 8. The median resident's wild acres within the hour
  go from 1,413 to 4,328, the mean from 1,223 to 13,792. "We can run an airport BRT or LR easily with the new layout"
  holds for the woods too.

**Acres of park a household, today and unsprawled** (`green` in `hr.json`: every open park and reserve of any size,
merged).
- **The seven cities already hold a quarter acre of public nature a household, and two thirds of it is the swamp.**
  129,977 acres in the seven cities, 0.22 a household (583,382) and 0.76 for each with someone under 18 (172,102). The
  Great Dismal Swamp refuge's share inside the seven cities is 84,930 acres. No layout's daily network reaches it.
- **Where the model's 1.14 million people live, it's a twentieth of that.** In the frame: 13,591 acres of park, 0.03
  acres a household (1,300 square feet), 0.10 for a household with children. Unsprawled gives back 127,506 acres:
  0.28 a household, 0.95 for each with children, and with today's parks 0.31, ten times today's. It counts as park
  only under the public-right-of-way rule above.

Limits. The Saturday is in December, so the summer oceanfront trolleys aren't running. A trip ends at the edge of a
place, not at a gate or a trailhead, so times read low, most of all at the swamp. "Open" is OpenStreetMap's tagging:
we haven't checked each place's rules (wildlife management areas ask for a permit; some refuges are closed in part).
OpenStreetMap misses many small parks, so park acres are a floor; an outline's inner waters count as its area. The
Saturday lines run the straight line times 1.3, not a real road. The frame's households are an estimate. The model
has no rapid stop on the Peninsula, so the rule gives Newport News Park no line.

## Weaving green into the city (2026-12-11, no page yet, `data/scripts/weave.py`)

We asked: "How much can we weave parks into the city (greenbelts, green streets, etc) without losing critical density?"
And: "Barcelona and Paris would be the prototypes here".

- **The total doesn't change. Only where it is.** The same people on the same floors need the same ground under
  buildings. Every acre of park inside the city is an acre the city spreads over at its edge, which would have been
  orchard. Weaving trades green at the door against shops at the door. Only height buys both.
- **What a resident stands on.** The model's city square holds 285 people (rule 2), so 35 m2 of city ground each: 12.6
  of street (0.36 of the ground: a 20 m street every 100 m, downtown Norfolk's grid), 10.7 open inside the blocks and
  11.8 under buildings (floor space 2.1 times the block's ground, so four floors cover 52% of a block). Two thirds of
  the new city's ground is open before any park is added. The split inside the block follows from the rules; the model
  doesn't draw it.
- **Green in the street costs no homes.** How much of a 20 m street has to stay hard for buses, bikes, deliveries and
  fire engines is a design choice not made yet. A third to a half planted (our guess, to be set against Barcelona's
  green axes) is 4 to 6 m2 a resident, 12 to 18% of the city's ground.
- **Park on ground buildings would take costs about one kind of place for each tenth of the city.** With a share g of
  the city's ground as park, everyone's walk holds (1-g) as many people. Kinds of place a 15-minute walk keeps
  (`density_viability.py`'s 55), four floors:

  | Park woven in | People within the median walk | Kinds, edge resident (10th pct) | 25th pct | Median | Floors that hold the walk as it is | New network a resident |
  |---|---|---|---|---|---|---|
  | none | 29,925 | 27 | 35 | 37 | 4 | $366 |
  | a tenth | 26,932 | 26 | 34 | 36 | 4.4 | $407 |
  | a fifth | 23,940 | 23 | 32 | 35 | 5 | $458 |
  | 30% | 20,948 | 21 | 29 | 34 | 5.7 | $523 |
  | 40% | 17,955 | 18 | 27 | 31 | 6.7 | $610 |
  | half | 14,962 | 14 | 23 | 27 | 8 | $732 |

- **There's no cliff. Critical density is a ladder.** From the median resident's walk, the first to go are the barber
  (at the threshold now), the food truck (16% woven in), the florist (23%), the electronics store and the vet (a
  third), the laundromat (40%), the bakery (43%). The daily needs hold far longer. The edge resident keeps a
  supermarket until 63% is park, child care and a cafe until 73%, a pharmacy until 46%, a bar until 40%. The edge
  resident has no bakery within a walk as it is.
- **A fifth floor buys a fifth of the city as park** (4 / 0.8 = 5), with nothing lost. Spent on shops instead, it brings
  the hardware store and the theater company (4.5 floors' worth); the bookstore needs 5.8. At ten floors with a fifth
  woven in, the median walk keeps 47 kinds.
- **What the ladder doesn't show.** Lines and streets grow by the same 1/(1-g), so the new network's $366 a resident
  becomes about $458 with a fifth woven in.
- **Between the pieces, the model is at its limit.** Country half a mile wide within half a mile of every home is rule
  6 already, and it's in every number above. Alexander's full mile leaves room for 12% of the four-floor city.
- **Barcelona, by the same measure.** Its median resident has 44,432 people within a walk and keeps 47 kinds; its edge
  resident 7,353 and 14. Unsprawled's median walk is a third less dense. In walk terms, four floors here is Barcelona
  with a third of its ground turned to park.

**Five floors, a fifth of it park** (Jason, 12-11: "Holy crap we get 20% parkland if we bump up to 5 floors. SOLD."
And the pitch: "suburbanites still get "trees 0ft from your front door" AND "no car needed""). Five floors on four
fifths of the ground and park on the rest is the same 285 people a square as four floors on all of it, so nothing
else in the model moves: the same squares, the same 98 in 100, the same network at the same cost, the same 37 kinds.
- **What a resident stands on then** (`five_floors_a_fifth_park` in `weave.json`): 7.0 m2 of park, 10.1 of street,
  8.6 open inside the block, 9.4 under buildings. `weave.json` plants a third to a half of the street (3.4 to 5.1 m2),
  our first guess. Set against Barcelona's built green axes it's 12% to a third (1.2 to 3.4 m2; next sections), so 17
  to 19 m2 of green at the door, and 453 m2 of orchard and marsh a resident within half a mile (127,506 acres over
  the frame's people). A quarter-acre lot is 1,012 m2, about 400 a person.
- **How near the park is depends on how the parks are grouped.** Worked in the next section.
- **What "trees 0 ft from your front door" needs to be true:** a rule that every street is planted. It's rule 10 of
  the model now (next section). And it's a tree held in common, on the street and in the block's court, not a private
  yard (Jason, 12-11: "Of course it's not private - we're commoning the city.").
- **Not done:** the pages and posters still say four floors; street-smarts' downtown massing is at four (five on a
  few blocks); a fifth floor's building cost isn't worked (nor is any building cost).

Limits. First order: every walk is scaled alike and the city keeps its shape. The thresholds are what US counties
sustain per person at each density, not a forecast for one street. Barcelona's and Paris's own numbers are two
sections down.

## Five floors, a fifth of it park: the model (2026-12-11, no page yet)

Jason, 12-11: "Let's add it. Of course it's not private - we're commoning the city. Parks should be clustered,
honestly, so should buildings." And: "we still need to do a prose pass! But after we have a rock solid model". So the
five-floor layout is a third layout of the model now, with three rules added to `data/scripts/unsprawl.py` (rules 8 to
10 in its docstring), and the measures are rerun on it. The pages, the posters and every file they load are unchanged:
the new layout is written to `data/output/` only.

**The rules.**
- **8. Five floors, a fifth of the city park.** The four-floor city's 3,900 squares stay the city's ground. 780 become
  park (7.8 km2, 1,927 acres) and their people move onto the other 3,120, at 356 a built square: the same building
  footprints, one floor taller.
- **9. Parks are clustered, and so are buildings.** Each kilometre square of the city gives up the fifth of its squares
  that lie lowest against the ground around them (elevation less its mean within about 500 m), so every neighbourhood
  has a park, the parks follow the old creek beds and swales, and the built squares stay together between them. Chosen
  from six groupings (below) because of two earlier lines of Jason's: "the reality in the ground always supersedes any
  kind of rigid metric" (12-08) and "hydrology should include surface water, since we're uncovering old streambeds"
  (12-09). It's a switch (`PARK_TILE_KM`, `park_squares`), his to change. Our reading of "so should buildings", not
  confirmed: at the model's grain it means built squares contiguous between the parks. It may also mean shops and work
  grouped into centres, which the model still doesn't do.
- **10. Every street is planted.** A street is 20 m wide every 100 m. Between 12% and a third of it is trees and
  planting, in common, and the rest stays hard for buses, bikes, deliveries and fire engines. 12% is the built example:
  Barcelona's four green axes, on streets of the same 20 m, plant 12% on average with a tree for every 3.2 m of street
  (next section, re-read at source). A third is ours, with no built example behind it. **Our first guess, a third to a
  half, was three to four times what Barcelona built.** At Barcelona's rate the city's 562 km of street carries about
  177,000 street trees, one for every 6.3 residents.

**How the parks were grouped** (`data/scripts/park_clusters.py`, `data/output/park_clusters.json`): the same 780
squares of park, six ways, on the model's grid. Kinds of place a 15-minute walk keeps, for the edge resident (10th
percentile), the lower quarter and the median:

| Grouping | Kinds: edge / quarter / median | Homes within 250 m of a park | Median home to a park | The park nearest the median home |
|---|---|---|---|---|
| Four floors, no park | 27 / 35 / 37 | | | |
| A hectare beside every home (every fifth square) | 27 / 35 / 37 | 98% | 50 m | 2 acres |
| A round park every 500 m | 27 / 35 / 37 | 95% | 91 m | 10 acres |
| A round park every kilometre | 27 / 34 / 36 | 65% | 174 m | 25 acres |
| Each neighbourhood's lowest ground (rule 9) | 27 / 34 / 36 | 75% | 174 m | 20 acres |
| The lowest ground anywhere | 25 / 34 / 38 | 44% | 311 m | 22 acres |
| A few large parks, two kilometres apart | 23 / 34 / 38 | 29% | 450 m | 54 acres |

Clustering is nearly free up to parks of about 25 acres. Past that the edge resident pays for it (27 kinds to 23)
while the median gains one, and most homes are no longer near a park.

**The layout** (`data/output/unsprawl_five.json`, `stats`). 164 parks, half the park ground in parks of 25 acres or
more, the largest 62 acres (25 hectares). A quarter of homes are within 50 m of a park's edge, half within 150 m,
three quarters within 250 m, 95% within 400 m. 25,055 people live today on squares that become park. 10,357 jobs and
19 more food shops move off park squares to the nearest built square. A resident's 35.1 m2 of city: 7.0 park, 10.1
street (1.2 to 3.4 planted), 8.6 open inside the block, 9.4 under buildings (52% of the block, as at four floors). So
17 to 19 m2 of green at the door, in common, before the orchards.

**The measures rerun, four floors against five with parks.** This table is five floors on every built square, as first run. Since
rule 11 the model's five-floor layout carries a height gradient; the three-column table in the next section sets the
gradient beside it.

| Measure | Four floors | Five floors, a fifth park |
|---|---|---|
| Kinds of place within a walk: edge / quarter / median (`density_viability.py`) | 27 / 35 / 37 | 27 / 34 / 36 |
| A park or the country within a ten-minute walk | 91.8% | 98.9% |
| Every need, today's buses (`reach/unsprawled.py`, `data/output/needs_five.json`) | 26.6 in 100 | 29.6 |
| Every need, every route every 15 minutes | 49.7 in 100 | 54.9 |
| Every need, Aim for 100 (`LAYOUT=five reach/hundred.py`) | 98.50 in 100 | 98.51 |
| Short of a need off the bases, Aim for 100 | 855 people | 712 |
| Pocket parks Aim for 100 has to add | 72 | 48 |
| Jobs within 45 minutes, median resident, Aim for 100 | 124,637 | 117,930 |
| The new network: local km / rapid km / stops | 352 / 164 / 633 | 340 / 174 / 604 |
| The new network a year (`reach/network_cost.py`) | $417 million, $366 a resident | $411 million, $361 |
| With today's routes every 15 minutes | $732 million, $643 a resident | $727 million, $638 |
| Saturday, a beach within the hour, Aim for 100 (`reach/saturday.py`) | 98.1% | 97.6% |
| Saturday, a wild place within the hour, with the four Saturday lines | 81.8% | 82.1% |
| Wild acres within the hour with the lines, median / mean resident | 4,328 / 13,792 | 1,413 / 12,872 |
| People who move (`unsprawl_moves.py five`, `data/output/moves_five.json`) | 995,189 | 1,018,687 |
| Median move | 4.8 km | 4.6 km |
| Frequent stop and food shop within 500 m, every route frequent (the first, simple test) | 65.9% | 67.1% |

What moved and why:
- **The park need is nearly closed by the layout itself:** 92 in 100 had a park or the country within ten minutes'
  walk, now 99. That lifts "every need" on today's routes run every 15 minutes from 50 in 100 to 55 before any new
  network, and Aim for 100 adds 48 pocket parks, not 72.
- **Kinds within a walk:** the median resident loses one kind, the barber, which sat on the threshold (51% of
  residents had one within a walk, now 50%). The edge resident loses none.
- **The network costs the same** (1% less), because the city's ground is the same. `weave.py`'s rise of 1/(1-g) is for
  park woven in at fixed floors, where the city spreads.
- **The median resident's wild acres on a Saturday fall from 4,328 to 1,413** though the mean barely moves. The rapid
  lines are drawn from the people's own centres, they came out a little differently, and fewer people are within the
  hour of Back Bay (24% and 20% of residents for its two pieces, against 29% and 24%). That median sits on a knife
  edge: it's the acreage of whichever big place half the people can just reach. Quote the shares, not the median.
- **23,500 more people move,** the ones living on squares that become park. Moves are no longer.

**Checked that four floors didn't move:** `data/output/unsprawl.json` came out byte-identical; the served
`unsprawl-hr/unsprawl.json` decodes to the same grids and stats (its gzip timestamps differ, so the committed file was
kept); `unsprawl-hr/needs.json`, `density/density.json` and the four-floor router inputs came out identical.

**Norfolk's ground on five floors** (`python3 data/scripts/unsprawl_ledger.py five`, `data/output/ledger_five.json`;
the page's `ledger.json` came out identical). The new city in Norfolk is the same 10.4 km2 (4.0 square miles). It was
1.49 km2 of street and 8.87 of blocks. It is now 1.20 of street, 7.12 of blocks and **2.04 km2 of park (0.79 square
miles, 504 acres)**. Orchard, marsh and unchanged ground are the same to the hectare.

| What Norfolk's park squares are today | km2 |
|---|---|
| Unpaved (yards, lawns, lots) | 0.93 |
| Paved: road 0.29, parking 0.28, sidewalks and driveways 0.17 | 0.74 |
| Roofs (homes 0.23) | 0.37 |

So more than half of Norfolk's new parkland is made by taking up pavement and roofs: these are parks that have to be
built, not kept. On those squares today: 1,137 houses, 41 shops and restaurants, 28 offices, 17 places of worship, 259
parking lots and 2,736 jobs. The model moves the jobs to the nearest built square; the ledger only counts the rest.

**The climate fund on five floors** (`LAYOUT=five python3 data/scripts/unsprawl_flows.py`,
`data/output/flows_five.json`; `flows.json`, which the loop figure reads, came out identical). One rule added, ours,
Jason's to confirm: **a home on a square that becomes park gets the same swap as a home on ground given back, for its
building's balance on the same falling schedule.** Its land is already bought in the fund's first step (the new
city's land, parks included, is the same ground as at four floors), and nothing is left as farmland under a park.

| Norfolk, present values | Four floors | Five floors, a fifth park |
|---|---|---|
| The new city's land, bought first | $1.30 billion | $1.30 billion |
| Swaps on ground going to orchard | $5.92 billion | $5.92 billion |
| Swaps on ground below the 2100 line | $1.37 billion | $1.37 billion |
| Swaps for homes on park squares | | $0.155 billion |
| The fund | $8.59 billion | $8.75 billion |
| The charge a household a year | $4,164 | $4,223 |
| The fund's share of what the market would take | 70% | 71% |
| Homes that move a year over the term | 2,645 | 2,732 |

2,381 homes in Norfolk stand on squares that become park (1,258 accounts, assessed at $525 million: $405 million of
buildings, $119 million of land already counted in the new city's land). The parks cost the fund 1.8% more, $59 a
household a year. The window closes in the same years. The regional fund is not measured for this: outside Norfolk
there is no assessor record square by square, so the seven-city figure carries no park swaps. By Norfolk's ratio it
would be about 2% more.

**Still not rerun on five floors:**
- **The ledger's figure** on the Unsprawled page (it has no park kind; the page stays at four floors until the prose
  pass). `unsprawl_spectra.py` and `unsprawl_mix.py` are at four floors too.
- **Ten floors** has no park rule; **the downtown massing** (street-smarts) is at four floors.
- **Building cost.** A fifth floor usually means an elevator, which is why Jason held four ("that's why I was trying to
  hold 4 floors. But building costs are a different game."). No building cost is worked anywhere in the model, and
  neither is the cost of making the parks (taking up 0.74 km2 of pavement and 0.37 km2 of roofs in Norfolk alone).
- **Centres.** Shops and work still land square by square, not in centres.

## Four floors is an average: the density gradient (2026-12-11, no page yet, `data/scripts/height_gradient.py`)

Jason, 12-11, asked whether "so should buildings" meant centres: "So should buildings - 4 floors is an average. We
should be running a gradient of density and height should follow density." Until now every built square carried the
same height. Now height is a gradient, and five floors is its average over the built squares, which is four over the
city's ground with its parks counted.

**The test.** The five-floor layout stays exactly as it is: the same city squares, the same fifth of them park, the
same people, 71.2 people a floor on a built square. Only the height moves. Two questions: what
height follows, and whether a piece of city may gain people at another piece's cost. The city is 80 separate
pieces; the largest is 802 squares, and 13 are 100 squares or more.
First order: jobs, shops, parks and the bus network are left where five floors everywhere put them.

| What height follows | Kinds within a walk: edge / quarter / median | Kinds, average | A hardware store within a walk | A bookstore | Living in squares of four floors or fewer | Of eight or more | Jobs within a walk, median resident | Within 400 m of a rapid stop |
|---|---|---|---|---|---|---|---|---|
| Five floors on every built square | 27 / 34 / 36 | 37.5 | 37% | 16% | 0% | 0% | 5,814 | 33% |
| **Each piece its own centre, 2 to 10 floors (rule 11)** | 27 / 35 / 39 | 39.0 | 49% | 31% | 19% | 12% | 5,688 | 39% |
| The same, 3 to 8 floors | 27 / 35 / 38 | 38.4 | 44% | 26% | 13% | 0% | 5,746 | 37% |
| The same, 2 to 12 floors | 26 / 35 / 39 | 39.2 | 50% | 33% | 22% | 20% | 5,652 | 40% |
| Each piece, height following today's centres | 27 / 35 / 38 | 38.5 | 44% | 26% | 19% | 12% | 6,132 | 36% |
| Each piece, following the work | 26 / 34 / 38 | 38.0 | 41% | 24% | 19% | 12% | 6,012 | 34% |
| Each piece, following the rapid line | 27 / 35 / 39 | 38.5 | 46% | 24% | 19% | 12% | 5,925 | 44% |
| Each piece, following the park front | 27 / 34 / 36 | 37.3 | 34% | 16% | 19% | 12% | 5,824 | 32% |
| One middle for the whole region, 2 to 10 | 26 / 35 / 47 | 41.0 | 64% | 55% | 24% | 28% | 4,344 | 36% |
| One middle for the whole region, 2 to 16 | 21 / 34 / 47 | 41.6 | 70% | 65% | 29% | 48% | 3,468 | 39% |
| The whole region, settled (people follow height, height follows people) | 23 / 34 / 47 | 40.6 | 63% | 55% | 24% | 28% | 4,091 | 34% |
| Each piece of 100 squares or more, four floors and eight | 27 / 34 / 38 | 38.4 | 44% | 25% | 47% | 31% | 5,743 | 38% |
| The whole region, four floors and eight (three squares in four at four floors) | 26 / 33 / 41 | 39.0 | 51% | 44% | 60% | 40% | 4,773 | 36% |

What it shows:
- **A gradient buys variety without one more person.** With every piece keeping its own people, the median resident
  goes from 36 kinds of place to 39, a bookstore within a walk from 16 in 100 to 31, a hardware store from 37 to 49,
  and nobody loses: the edge resident keeps 27 kinds and the lower quarter gains one.
- **Inside a piece, what height follows hardly matters.** The middle, today's centres, the work and the rapid line
  all land within one kind of each other on average. The middle keeps the most kinds; the rapid line puts the most
  people by a rapid stop (44 in 100 against 39); today's centres and the work put more jobs within a walk. The park
  front puts 62 in 100 within 150 m of a park (49 otherwise) and buys no kinds at all.
- **The big lever is whether people may concentrate across pieces.** One middle for the whole region takes the median
  resident to 47 kinds and puts a bookstore within a walk of 55 in 100. It does it by thinning the small pieces into
  the big one: the edge resident loses a kind, and the median resident's jobs within a walk fall by a quarter (5,814
  to 4,344). Our reading of that fall: the work is at the edges, on the bases and the waterfront. Left to feed
  itself (people follow height, height follows people) the edge resident falls to 23 kinds. Steeper does the same:
  at 2 to 16 floors the edge resident is down to 21.
- **Four floors for most is possible and costs variety.** Three squares in four at four floors and the top quarter
  at eight puts 60 in 100 residents at four floors or fewer, with the region's middle taking the height. Kept inside
  each piece it is 47 in 100, and the median resident keeps 38 kinds. Whether four floors can go without an elevator
  is a question for the building code, read below.

**The rule in the model (unsprawl.py rule 11, `height_floors`, `GRADIENT = (2, 10)`).** Each piece of city has its own
centre and keeps its own people. Inside a piece a square's height rises with how much built city lies within a
15-minute walk of it: two floors at the edge, by the orchard, ten in the middle, averaging five. A piece smaller than
one walk's circle has no middle to speak of, so its range is narrowed in proportion. Chosen because nobody loses by
it, because it moves nobody from one piece of city to another, and because it is rule 9's logic again (each
neighbourhood its own park, each piece its own centre). It's a switch, his to change, and the fork it sits on is a
real one: **many centres, or one.** One middle for the region is the bigger city and the harder move.

**The heights in the model** (`data/output/unsprawl_five.json`, `stats.heights`; the `floors` grid is in tenths of a
floor). By square: a tenth of built squares are under 2.8 floors, a quarter under 3.8, the median 4.9, a quarter over
6.0, a tenth over 7.4. By resident the median is 5.3 floors. 6 in 100 residents live in squares of three floors or
fewer, 19 in 100 in four or fewer, 37 in 100 in six or more, 12 in 100 in eight or more. A built square holds 142
people at two floors and 712 at ten. The median resident has 10,528 neighbours within 400 m, against 8,863 with five
floors everywhere. The parks don't move: 24%, 49%, 76% and 95% of homes within 50, 150, 250 and 400 m of one.
`unsprawl.py` keeps five floors everywhere beside it (`stats.five_floors_everywhere`, and `gradient=None` in
`transform`), so the two can always be set side by side.

**The measures rerun on the gradient** (the whole chain, 12-11; "five floors everywhere" is the layout the section
above reports, as committed at a87192b). The bus network, the shops and the pocket parks are redrawn for each layout,
so the two five-floor columns differ by the redraw as well as by the heights, and we haven't separated the two.

| Measure | Four floors | Five floors everywhere, a fifth park | The gradient (rule 11) |
|---|---|---|---|
| Kinds of place within a walk: edge / quarter / median | 27 / 35 / 37 | 27 / 34 / 36 | 27 / 35 / 39 |
| A park or the country within a ten-minute walk | 91.8% | 98.9% | 98.9% |
| Every need, today's buses | 26.6 in 100 | 29.6 | 31.1 |
| Every need, every route every 15 minutes | 49.7 in 100 | 54.9 | 56.7 |
| Every need, Aim for 100 | 98.50 in 100 | 98.51 | 98.40 |
| Short of a need off the bases, Aim for 100 | 855 people | 712 | 982 |
| Pocket parks Aim for 100 has to add | 72 | 48 | 48 |
| Jobs within 45 minutes, median resident: today's buses / every 15 minutes / Aim for 100 | 35,994 / 68,398 / 124,637 | 35,062 / 68,777 / 117,930 | 35,724 / 71,411 / 129,058 |
| The new network: local km / rapid km / stops | 352 / 164 / 633 | 340 / 174 / 604 | 340 / 187 / 610 |
| The new network a year | $417 million, $366 a resident | $411 million, $361 | $421 million, $370 |
| With today's routes every 15 minutes | $732 million, $643 a resident | $727 million, $638 | $737 million, $647 |
| Saturday, a beach within the hour, Aim for 100 | 98.1% | 97.6% | 98.9% |
| Saturday, a wild place within the hour, with the four Saturday lines | 81.8% | 82.1% | 82.1% |
| Wild acres within the hour with the lines, median / mean resident | 4,328 / 13,792 | 1,413 / 12,872 | 4,328 / 13,688 |
| People who move | 995,189 | 1,018,687 | 1,019,398 |
| Median move | 4.8 km | 4.6 km | 4.6 km |
| Frequent stop and food shop within 500 m, every route frequent (the first, simple test) | 65.9% | 67.1% | 67.7% |
| Norfolk's people after (`ledger_five.json`) | 312,644 | 313,784 | 306,964 |
| The climate fund, Norfolk | $8.591 billion | $8.745 billion | $8.745 billion |
| The fund's charge, a household a year | $4,164 | $4,223 | $4,319 |

What moved and why:
- **The gradient takes back the kind the parks cost, and adds two.** Five floors everywhere with a fifth park left the
  median resident at 36 kinds against four floors' 37. The gradient is at 39, and the lower quarter is back to 35.
- **More people live where the service is.** Every need on today's routes run every 15 minutes goes from 54.9 in 100
  to 56.7, and the median resident's jobs within 45 minutes on the new network from 117,930 to 129,058, past four
  floors' 124,637. The network that does it is two rapid lines longer (20 against 18, 187 km against 174) and costs
  $9 a resident a year more than five floors everywhere, $4 more than four floors.
- **Aim for 100 is where it was:** 98.40 in 100 against 98.51, with 982 people short of a need off the bases against
  712. Those are differences of a few hundred people on a redrawn network. Who is still short is the same as before:
  of the 18,200 people short of a need, 17,200 live on the bases.
- **The pieces of city don't stop at city lines.** Nobody moves between pieces, but a piece that crosses a city line
  shifts its people toward its own middle. In the model Norfolk ends with 306,964 people, 6,820 fewer than with five
  floors everywhere, and Virginia Beach with about as many more. That is why the Norfolk fund's charge rises to
  $4,319 a household a year: the same $8.745 billion (the trust's ground is the same) over 117,500 households, not
  120,400. A regional fund would see no change. Our reading: one more reason the fund is the region's, not a city's.
- **Not rerun on the gradient:** the test table above (it holds jobs, shops, parks and buses where five floors
  everywhere put them), `park_clusters.py` (parks don't depend on height), `weave.py`, the regional money loop
  (it carries no heights), ten floors, and the downtown massing.

## What a floor costs: the building code's steps (2026-12-11, no page yet, `data/scripts/height_gradient.py`)

Jason, 12-11, on holding four floors: "You're right on the elevator - that's why I was trying to hold 4 floors. But
building costs are a different game." A reader went to the code and the cost tables (report in claude-memory,
`experiments/play-in-the-street/nature-literature/building-height-cost.md`). **Its quotes are its own checks, graded
there; we have not re-read them. Re-read anything here before it goes on a page.**

**What the reader found.**
- **No law puts an elevator in an apartment building at any height.** The Fair Housing Act (42 U.S.C. 3604(f)(7)),
  Virginia's fair housing law (Va. Code 36-96.3) and the code Virginia builds to (the 2021 Virginia Construction
  Code, which is the 2021 IBC with amendments, in force since January 18, 2024; section 1108.7.1) work the other way
  round: if a building of four or more homes has an elevator, every home must be adaptable; if it has none, only the
  ground-floor homes must be. So a new three- or four-storey walk-up is legal in Virginia. That is the reader's
  reading of the code text (from UpCodes' copy; the ICC's own site refused), not an official interpretation, and
  funding rules and zoning were not checked.
- **What steps with height is the construction type.** Three storeys: the last with one stair (four homes a floor)
  and the last in light wood frame (Type V-B). Four: the last in rated wood frame (V-A) and on the lighter
  sprinkler standard; an elevator, if there is one, must fit a stretcher. Five: the last in ordinary wood (Type III).
  Six and seven: five wood floors on a concrete podium, the whole within 85 feet. Eight: the top of the lowest
  mass-timber type (IV-C), also 85 feet; above 75 feet the stair rules tighten. Mass timber runs on to 12 and 18
  storeys; concrete and steel have no limit. Virginia's code board approved a four-storey single-stair proposal in
  May 2026 for the next code, which is not in force; six storeys was sent to a 2027 workgroup.
- **The price of each type** (ICC Building Valuation Data, apartments, dollars a square foot, as carried in two 2026
  city fee schedules): V-B 158.18, V-A 165.63, III-A 188.69, IV 208.85, I-B 229.09, I-A 239.24. The ICC calls it a
  national average, "not intended to be used as an estimating guide". A check on the level: HUD's 2024 cost limits
  for Norfolk put a two-bedroom of 900 square feet at $164,165 in a walk-up and $189,770 in an elevator building,
  $182 and $211 a square foot (our division).
- **Inside a type, height is nearly free.** RSMeans prices three and six storeys of the same frame within 1%.
  Eriksen and Orlando (2022) find the cost curve bends "at the fourth and eighth stories" (abstract only).
- **An elevator** costs about $158,000 installed for four stops in New York and $170,000 for six in North America,
  three to four times Western Europe's (through outlets quoting the Center for Building in North America; the
  report itself was blocked), and $12,000 a year to maintain on New York's 2026 affordable-housing standard. No
  Virginia figure was found.

**How we priced a shape** (ours; `storey_cost` and `build_cost` in the script). Each building gets the cheapest type
the code allows at its height: three storeys or fewer V-B, four V-A, five III-A, six and seven as five III-A floors
on one or two of I-A, eight and up priced twice, in mass timber (the table's one Type IV column) and in concrete
(I-B). A square averaging 5.3 floors is buildings of five and six. Floor area is the model's: 40 m2 of rooms a
person, 47 m2 gross, 507 square feet; a household of two and a half people is 1,267. Read the shapes against each
other, not the dollars. Kinds are for everyone, as in the gradient table above; each stepped shape is "each piece
its own" (pieces under 100 squares stay at five floors).

| Shape (average five floors unless said) | Kinds within a walk: edge / quarter / median | Dollars a square foot | Against four floors | A home for 2.5 people | Floor area in buildings of 3 or fewer / 4 / 5 / 6-7 / 8 or more storeys |
|---|---|---|---|---|---|
| Four floors everywhere, no park (the four-floor model) | 27 / 35 / 37 | $166 |  | $210,000 | 0% / 100% / 0% / 0% / 0% |
| Five floors everywhere, a fifth park | 27 / 34 / 36 | $189 | +14% | $239,000 | 0% / 0% / 100% / 0% / 0% |
| **The gradient, 2 to 10 (rule 11)** | 27 / 35 / 39 | $188 to $192 | +14% to +16% | $238,000 to $243,000 | 10% / 17% / 27% / 29% / 17% |
| The gradient, 3 to 8 | 27 / 35 / 38 | $187 to $188 | +13% | $237,000 to $238,000 | 5% / 20% / 38% / 33% / 4% |
| Four floors, and seven in each centre | 27 / 34 / 38 | $184 | +11% | $234,000 | 0% / 41% / 22% / 36% / 0% |
| Four floors, and eight in each centre | 27 / 34 / 38 | $184 to $190 | +11% to +15% | $233,000 to $241,000 | 0% / 46% / 23% / 0% / 31% |
| Four floors, and six in each centre | 27 / 34 / 38 | $186 | +12% | $235,000 | 0% / 31% / 22% / 46% / 0% |
| Four, five and eight | 27 / 34 / 38 | $186 to $190 | +12% to +15% | $236,000 to $240,000 | 0% / 28% / 54% / 0% / 19% |
| Three floors (one stair), and seven in each centre | 26 / 35 / 39 | $189 to $190 | +14% | $240,000 | 23% / 0% / 22% / 54% / 0% |
| One middle for the whole region, 2 to 10 | 26 / 35 / 47 | $191 to $198 | +15% to +19% | $241,000 to $251,000 | 18% / 11% / 11% / 25% / 35% |

What it shows:
- **The fifth floor is the cost, not the gradient.** Four floors everywhere is all rated wood frame, $166 a square
  foot on the national table. Every shape that averages five floors lands between $184 and $192 where each piece
  keeps its people: 11 to 16% more, about $9,400 to $13,200 a resident. That is the construction price of a fifth
  of the city as park. The other way to buy the park, four floors on a city a quarter wider, was priced in the
  weaving section: two kinds of place at the median, four at the edge, and about $92 a resident a year more for
  the bus network.
- **The shape is nearly a wash.** Against five floors everywhere the shapes run from 2.4% cheaper to 1.6% dearer.
  The cheapest keep most floor area at four floors and put the centres at seven (wood on a podium) or eight in mass
  timber. The dearest put the tall end in concrete. So the shape can be chosen for the city it makes.
- **The code's one hard line is 85 feet.** At seven or eight storeys and under, everything is wood, wood on a
  podium or the lightest mass timber, and no high-rise stair rules apply. Rule 11 as it stands runs to ten floors
  and puts 17% of its floor area in buildings of eight or more. The 3-to-8 gradient keeps 96% at seven or fewer and
  costs the median resident one kind (38 against 39). **Our suggestion, his call: cap the gradient at eight.**
- **Four floors with a taller centre is the walk-up city.** Four floors and seven in each centre puts 41% of the
  floor area in four-storey wood buildings, which need no elevator in law, and keeps 38 kinds at the median.
- **The elevator is the plan's choice, and the law prices it.** In a walk-up only the ground-floor homes have to be
  adaptable, and the floors above are closed to anyone who can't climb stairs. A plan that promises freedom to
  people who can't drive has to decide this for itself. The reader's arithmetic: one elevator is about 6% of the
  cost of a four-storey, 16,000-square-foot wood building and under 2% of a five-storey, 50,000-square-foot one;
  maintenance at New York's figure is $750 a home a year across 16 homes and $240 across 50.
- **Scale, first order.** Homes for the 1,019,398 people who move are 516 million gross square feet: $86 billion
  at four floors' price, $95 to $99 billion for the shapes above, construction only. Over the 27.5-year transition
  that is $3.1 to $3.6 billion a year; the frame's households pay $8.7 billion a year in rent and owner costs today
  (`flows.json`, ACS). Not in it: land (held in trust), site work, fees and finance (HUD's rule multiplies
  construction by 1.6 to 1.75 for total development cost), anything for shops and workplaces, and whatever is saved
  by keeping buildings that stand. No parking is built.

Not found by the reader: any Virginia or Hampton Roads elevator price; a public location factor for Norfolk or
Virginia Beach; a US study of cost by storey from real projects; the final conditions of Virginia's four-storey
single-stair proposal; whether the ICC's Type IV column covers the newer mass-timber types.

## Commons first, then greens: precedents, leases, the cost of the parks, allotments (2026-12-11, no page yet)

Jason, 12-11: "It makes sense for the trust to use the ground lease as a way to create multiple uses. We're doing it
the other way , against gentrification - commons first THEN greens, and the green comes from depaving. Some of these
could also contain allotments!" A reader went to the sources (report in claude-memory,
`experiments/play-in-the-street/nature-literature/commons-first-depaving-allotments.md`). **Its quotes are its own
checks, graded there; we have not re-read them. Re-read anything here before it goes on a page.** The arithmetic on
the model's own quantities is ours.

**Commons first: what holds.**
- **Do it early.** The 2019 national survey of park projects (Rigolon and Christensen, UCLA, 27 projects in 19
  cities): "starting early, before developers and investors recognize the potential of park projects to increase
  surrounding property values, is considered best for success." The late starts are the cautionary cases: Atlanta's
  land trust had three homes a decade into the BeltLine, and Chicago's was founded four years after the 606 opened.
- **Homes held in trust stay held.** Trust homeowners' foreclosure rate was a tenth of the market's at the end of
  2010 (0.46% against 4.63%, Thaden 2011, an unmatched survey); Champlain Housing Trust lost 7 of 683 homeowners to
  foreclosure in 26 years and its homes stayed affordable across resales (Urban Institute 2010); one national study
  finds neighbourhoods with a trust had 70% lower odds of gentrifying (Choi and others 2018, 272 neighbourhoods).
- **The legal form is ordinary.** The US model ground lease runs 99 years, renews for 99 more, sets use, occupancy
  and resale terms, and makes the leaseholder a voting member of the trust.

**Where it is thin, or cuts the other way.**
- **Nobody has tested the claim.** No study measures whether residents stayed because land went into trust before a
  park was built. The flagship, Washington's 11th Street Bridge Park and the Douglass Community Land Trust, is
  unfinished on both sides: the park is unbuilt, and the trust held 219 homes at the end of 2020, 65 of them newly
  preserved, spread over the city. Its evaluators call displacement "the question moving forward". The 2024 review
  for the Trust for Public Land: "No systematic evidence."
- **The evidence is at another scale.** Every trust studied holds a small share of a neighbourhood's homes. The
  model puts all the new city's ground in trust, which nothing tests. The nearest real case is Letchworth, where
  (from search results only) residents can buy their freeholds under English law. Our reading: a whole-city trust
  needs a tenure the leaseholder cannot convert, and that has to be checked in Virginia law before it is promised.
- **Who is protected depends on the lease.** The same review: trusts "more often serve moderate-income than
  low-income people". Holding the land caps the land's price; renters are protected only if the lease says so about
  rents, and none of the model leases the reader saw does.
- **Small parks are not shown to be safe.** "Just green enough" meant keeping industry and jobs by a cleaned-up
  creek, not small parks. The 2024 review says studies of park size "do not lend support" to the small-park reading,
  and lists community gardens as a modest risk factor themselves. So the parks' design won't save the plan if the
  commons-first step leaks. The order is the defence, as he says, and it is an argument, not a measured result.

**Leases that carry more than one use.**
- **An orchard with a footpath is not a standard lease.** The model farm ground lease (Equity Trust) requires
  farming, residence and stewardship and says nothing of the public. Where a working farm carries a public path it
  is by statute (England: a cross-field path kept at least a metre wide and restored within 14 days of ploughing)
  or because the owner kept the right. The trust would have to write it: reserve the path in the lease, or let the
  orchard and keep the path. Either way nothing is taken from an owner, because the trust is the owner.
- **A public owner can make opening a term.** New York's community garden licence requires 20 open hours a week
  from April to October. It is a licence the city can end on 60 days' notice, not a lease.
- **A park that contains allotments is Germany's norm.** 90% of German allotment associations say their sites are
  open to the public, 95% in big cities, sometimes the main paths only (federal study, BBSR 2019).

**What making the parks costs** (the reader's unit prices on Norfolk's park squares, `data/output/ledger_five.json`).
Norfolk's 504 acres of park hold today 183 acres of pavement (road 0.29 km2, parking 0.28, sidewalks and driveways
0.17), 91 acres of roofs and 1,137 houses.

| Step | Unit price (source) | Norfolk's 504 acres |
|---|---|---|
| Pull up the pavement | $0.75 to $1.48 a square foot for asphalt, $1.13 to $2.96 for walks and drives (Nebraska 2025 and Tennessee 2024 state highway bid averages) | $7 to $15 million |
| Take down the houses | $15,000 to $17,600 a house (federally funded programmes in Michigan, Ohio and Detroit, 2016) | $17 to $20 million |
| Build the park | $565,000 an acre (Phoenix 2024 fee study, a neighbourhood park with courts, a playground, a restroom, irrigation and parking; land excluded). San Diego's 2020 samples run $555,000 to $2.0 million. | $285 million at Phoenix's price |

- **Removal is the cheap part.** Pulling up pavement and taking down houses is under a tenth of building the park,
  and about $0.3 billion all told is 3% on top of Norfolk's $8.7 billion fund. Across the region's 1,927 acres of
  park the Phoenix price is $1.1 billion, about $960 a resident, against roughly $93,000 a resident to build the
  homes. Norfolk's mix scaled to the region puts removal at $25 to $56 million and houses at $65 to $77 million.
- **What the prices leave out.** Highway removal prices cover no breaking up of compacted ground, no soil and no
  testing for contamination. The park prices are greenfield parks with courts and parking; a depaved meadow or
  grove would cost less and no source says how much less. Depave, in Portland, has depaved 8.4 acres in fifteen
  years and publishes no unit cost, so volunteer depaving is no evidence about a fifth of a city. The 41 shops, 28
  offices and 17 places of worship on the park squares are not priced.
- **A cost the fund doesn't carry.** The same price on the 45,696 houses on Norfolk's ground given back is $0.7 to
  $0.8 billion. Neither the fund nor this table has it.

**Allotments.** The word has to be defined before it is counted.

| Kind of plot | Size | To the acre | Source |
|---|---|---|---|
| UK standard allotment | 250 m2 ("10 poles") | 12 to 15, paths included | National Allotment Society |
| German Kleingarten | 458 m2 gross on average | 8.8 | BBSR 2019 (44,000 hectares, 960,000 gardens) |
| US community garden plot | 100 to 500 square feet (10 by 20 feet typical) | 140 | NC State Extension |

- **In the parks:** a tenth of the region's park ground is 193 acres. That is 2,300 to 2,900 UK plots, about 0.6 to
  every 100 households, or 27,000 US-size plots, 6 to every 100 households.
- **At the rates other countries reach, the parks are too small.** The UK society's recommended 20 plots to 1,000
  households (search result only) would be 8,800 plots here and take 31 to 38% of the park ground. Germany's one
  garden to 100 residents would be 11,400 gardens and, at German size, two thirds of it. Eastern German cities,
  the only places where supply isn't the limit, have 4.6 to 7.5 gardens to 100 residents, built up under conditions
  (flats without gardens, shortages) that coastal Virginia doesn't share, with some now standing empty.
- **The orchard has the room.** One garden to 100 residents at German size is 5.2 km2, 1.2% of the orchard, and
  every home is within half a mile of the country (rule 6). The eastern German rates would take 5 to 9% of it. Our
  reading, his to confirm: small plots in the parks by the door, full-size gardens on the orchard's edge, both let
  by the trust.
- **What a plot grows.** Leicester's measured plots average 264 m2, half of it cropped, at 2.3 kg a square metre:
  300 to 450 kg of produce a plot a year (our arithmetic from Edmondson and others 2020).
- **Demand is real and its ceiling here is unmeasured.** UK councils report 78,827 people waiting against 152,432
  plots; 69% say the wait is over 18 months. No source measures what a US city would take up.

Not found by the reader: any outcome evaluation of commons-first greening; a land-trust farm lease with a public
path; a published cost for depaving and restoring soil at scale; Virginia law on whether a ground leaseholder can
force a sale of the freehold; a measured ceiling on allotment demand in a US city.

## Nature and wellbeing, and green woven into a dense city: what the sources support (2026-12-11, no page yet)

Jason, 12-11: "We should bring in the nature-and-wellbeing literature as well, with Japanese, Swiss, and Scandinavian
models, focusing on any studies that have demonstrated transfer to Americans", and for weaving green into the city,
"Barcelona and Paris would be the prototypes here". Four readers went to the sources. **Their quotes are their own
checks, not ours,** except the Barcelona figures marked "re-read", which we read again in the city's own documents.
Nothing here is on a page. Anything that goes on one gets re-read first.

**Japan, forest bathing, and Americans: the transfer is thin.**
- The one blinded US trial found nothing on its main measure: Levy et al. 2025, Tacoma and Seattle, 31 people breathing
  forest terpenes or not, in a double-blind crossover ([PMC12103269](https://pmc.ncbi.nlm.nih.gov/articles/PMC12103269/)).
  A randomized trial of one guided forest-bathing walk in Albuquerque found no effect on burnout (Kavanaugh et al.
  2022, [PMC9658142](https://pmc.ncbi.nlm.nih.gov/articles/PMC9658142/)). A Portland crossover found no significant
  cortisol difference between natural and built settings (Beil and Hanes 2013,
  [PMC3709315](https://pmc.ncbi.nlm.nih.gov/articles/PMC3709315/)).
- The US positives are small or uncontrolled: 36 self-selected Michigan adults whose cortisol fell 21.3% an hour on
  nature visits, with no comparison group (Hunter et al. 2019,
  [PMC6458297](https://pmc.ncbi.nlm.nih.gov/articles/PMC6458297/)); mood and self-reported distress better after
  20 to 90 minute walks in samples of 12 to 38.
- The Japanese base is small too: the immune-cell findings rest on groups of 12 or 13 adults on three-day trips (Li
  et al. 2007 and 2008, [abstract](https://pubmed.ncbi.nlm.nih.gov/17903349/)). A 2024 scoping review by US authors
  found no US forest-bathing research in 2017 to 2022 (Vermeesch et al.,
  [PMC10901062](https://pmc.ncbi.nlm.nih.gov/articles/PMC10901062/)).
- So: don't claim the physiology. What does hold in small US samples is that people feel better after a walk among
  trees.

**The Nordic and Swiss right of access: solid law, and it stops at the orchard.**
- Sweden's allemansrätt, Norway's Friluftsloven, and the Swiss and Finnish rights open private uncultivated land to
  anyone on foot. None of them reaches a working orchard in the growing season, and none gives a right to pick
  cultivated fruit. The models that cross farmland are paths: England's public footpaths, Norway's § 3a (since 2012, a
  road or path through cultivated land), and Scotland's access code, which keeps orchards inside access land.
- Use is high where access is general: in Switzerland's 2020 forest survey 4.9% never visit the forest and most reach
  it on foot in under ten minutes (WaMos 3, BAFU/WSL 2022). Sweden's planning guidance is a green area within 300 m.
- The largest study: Danish children with the least green round the home had up to 55% higher risk of later
  psychiatric disorder, after adjustment (Engemann et al. 2019, PNAS, 943,027 people). The authors call it
  correlational. Trials are small and modest.
- **Transfer to the US is a legal question first.** In Cedar Point Nursery v. Hassid (2021) the Supreme Court held
  that a rule giving outsiders a right to enter private farmland is a taking that must be paid for. So Jason's "working
  orchards ... required to have public right of way for recreation" works in the US as an easement that is bought, or
  as a condition of a benefit (Wisconsin's forest tax law opens enrolled land to the public; railbanking keeps rail
  corridors as trails). Our reading, his to confirm: if the climate fund holds the given-back ground in trust, the
  public is the owner and there is nothing to take. The right of way then goes into the lease the orchard is worked
  under.

**The US causal evidence: real, narrow, and not about suburbs.**
- Nearly all of it is from poor inner-city settings. The strongest is Philadelphia's randomized trial of 541 vacant
  lots: near greened lots, residents' safety concerns about going outside fell 57.8% and use of outside space rose
  75.7%; gun assaults fell 2.7% citywide (Branas et al. 2018,
  [PMC5866574](https://pmc.ncbi.nlm.nih.gov/articles/PMC5866574/)). Feeling depressed fell 41.5% (South et al. 2018,
  [PMC6324526](https://pmc.ncbi.nlm.nih.gov/articles/PMC6324526/)). The often-quoted "29% drop in gun violence" is a
  subgroup, adjusted estimate; don't use it.
- For shootings, mowing and trash cleanup did as well as greening (Moyer et al. 2019,
  [abstract](https://pubmed.ncbi.nlm.nih.gov/30496003/)). The safety effect may come from visible care. That fits "we
  keep us safe" better than "trees make us safe".
- 108,630 US nurses: those in the greenest surroundings had a 12% lower death rate, adjusted (James et al. 2016,
  [PMC5010419](https://pmc.ncbi.nlm.nih.gov/articles/PMC5010419/)). The paper flags strong confounding by income.
- Children: weak. Seventeen children here, girls only there, and reviews in which about half the findings are null.
  "120 minutes a week" is a cross-section of English adults.
- **Not found:** any US causal study of low-density suburbs, or of families who move for nature. The claim Jason's
  29-to-38-year-old friends act on has not been tested either way.
- **Green gentrification is the risk to plan for.** New greenways near downtown raise prices: homes within a fifth of
  a mile of Chicago's 606 sold for 22.3% more on its lower-cost west side; values near Atlanta's BeltLine rose 17.9 to
  26.6% more than elsewhere; near New York's High Line, 35.3%. Across ten US cities a new greenway park within half a
  mile raised the odds of gentrification by about 220%, and park size didn't matter (Rigolon and Németh 2020,
  [full text](https://jeremynemeth.com/wp-content/uploads/2020/01/urbanstudies2020.pdf)). Nobody has counted the
  displaced. This is the question the land trust answers, and the reason the park rule and the land rule belong
  together.

**Barcelona and Paris: what a dense city actually plants.**
- Both stay near 20,000 residents per km2 (Barcelona 16,944 with Collserola's hills in the area; Paris 19,960) with
  little public green per resident: Barcelona 6.6 m2 of urban parks and gardens (**re-read**: "Barcelona 6,6 m2/h.
  Eixample 1,85 m2/h"), Paris 2.6 m2 without its two woods. Their larger figures (17.6 and 8.6) count Collserola and
  the woods.
- **Barcelona's green axes are the built example for rule 10** (**re-read**, Ajuntament de Barcelona, Superilla
  Barcelona, [5 July 2021](https://ajuntament.barcelona.cat/superilles/sites/default/files/20210706_Presentacio_EixVerd_GrupImpulsor.pdf)
  and [14 September 2022](https://ajuntament.barcelona.cat/superilles/sites/default/files/20220914_sessio_inici_obres_DretaEixample.pdf)).
  The plan: streets that give 1% of their space to green go to "el 10% com a mínim" (Sant Antoni reached 7%). The
  four axes built in 2022-23, on the Eixample's 20 m streets: 4.8 km, "una mitja del 12%" planted, trees from 1,074 to
  1,512. That is a tree for every 3.2 m of street. Cars and motorbikes make about 25% of trips there and take "el
  50-75% del carrer".
- **Our guess of a third to a half planted was three to four times what the best built example does.** The model's
  rule 10 now runs from 12% (Barcelona, built) to a third (ours, no built example).
- The scale point: the four axes add 1.2 hectares of green, about 0.007 m2 a resident; the full 21-axis plan, 6.6
  hectares. Street planting puts a tree at the door. It doesn't make parkland. The parkland in this model comes from
  rule 8, a fifth of the city's ground, which is 7.0 m2 a resident inside the city: more than Barcelona's 6.6 and
  nearly three times Paris's 2.6, before the orchards.
- Measured effects are local and small: NO2 down 25% at one junction in the Sant Antoni superblock, nothing
  significant in Horta (Barcelona's public health agency, 2021); traffic down about 15% on calmed streets with almost
  no spill onto neighbours (Nello-Deakin 2022). Paris: car traffic down 60% since 2002 on its counted streets.
- Shops: thin evidence, mostly the city's own. Rents: one research team finds 12 to 15% more near the Consell de Cent
  axis than elsewhere in the city. Courts annulled most of that axis's approvals on procedure (upheld March 2025), and
  Barcelona's government has stopped extending the model, citing "costs and dynamics of coexistence".
- Paris, March 2025: 66% voted to plant and pedestrianize 500 more streets, on a 4% turnout.

**What this changes in the argument.** Lead with what is measured here and what people can see: a park within a
ten-minute walk for 99 in 100, a tree every ten feet of street, 0.31 acres of orchard and park a household. Use the
wellbeing literature for safety as a feeling (Philadelphia) and for children with care. Don't use forest-bathing
physiology. Say plainly that green raises land prices, and that this plan holds the land in common for that reason.

## Whose city grows: the plan against the seven cities' lines (2026-12-11, no page yet, `data/scripts/unsprawl_power.py`)

Jason, 12-11, on three open forks: "Many centers! And the fund should be regional. No need to cap the gradient - we can
reuse existing skyscrapers if it makes sense. Just as long as we don't build any new ones." And: "we should factor
power mapping and analysis into our modeling". This section is the part of that the model itself can answer.

**The three calls.**
- **Many centres.** Rule 11 stands as written: every separate piece of city has its own middle. The five-floor layout
  came in 80 pieces, 13 of them a hundred squares or more, the largest 802 squares (8 km²). With rule 12 (below, and
  the next section) it is 95 pieces, 14 of a hundred or more, the largest 536.
- **No cap on the gradient, and no new towers.** The gradient stays 2 to 10 floors. Ten is the most the model builds.
  A taller building that already stands on the new city's ground is kept and reused. This is a rule in words only: the
  region model has no building heights in it. A first count, from the European Commission's GHSL layer of average
  building height on 100 m squares (GHS-BUILT-H, 2018): 80 squares in the frame average 24 m or more, about eight
  storeys. 32 are industry (the shipyards' halls), 27 are on the new city's ground and 21 are on ground the model gives
  back (18 orchard, 3 marsh). The layer is a satellite estimate of a square's average: it reads Norfolk's Main Street
  tower squares at 35 m where the towers pass 100 m, and it reads low buildings high. It says where the tall squares
  are, not how tall or how many buildings. The downtown massing, on LiDAR heights, is where reuse is actually modelled.
- **The fund is the region's.** The regional fund in "The loop for the region" above is the plan's fund: $48.0B in
  present value ($8.1B for the new city's land, $39.9B of swaps), $6,439 a household a year on the trust's ground,
  $2.82B a year in all, 74% of what the market would take. (With rule 12: $48.7B, $6,537 a household, $2.86B a year,
  still 74%. The next section has it by city. On the cities' own parcels, 12-11: $48.8B, $6,557 a household, $2.87B a
  year, 78%; see "The fund on the cities' own parcels".) Norfolk's own fund ($8.7B, $4,319 a household) stays as the
  measured case and reads low: it spreads Norfolk's cost over the households who move in from other cities, and their
  old homes are swapped by nobody. Not yet in the regional figure: swaps for homes on park squares (Norfolk: 2,381
  homes, $155M), making the parks (about $1.1 billion for the region at Phoenix's price, "Commons first" above) and taking houses down. Outside
  Norfolk the land values are estimates (FHFA's county land shares on Norfolk's assessor).

**What the model does to each city.** The seven cities are independent: each has its own council, tax roll and zoning.
The model ignores their lines and puts people on the busiest dry built ground in the frame. Residents off the bases,
in the model's frame, five-floor layout with rule 11:

| City | Residents today | After | Change | Share of the frame's residents | Ground kept as city, of built today |
|---|---|---|---|---|---|
| Virginia Beach | 440,796 | 605,172 | +164,377 (+37%) | 39.7% → 54.5% | 21.1 of 218.6 km² |
| Norfolk | 223,560 | 289,580 | +66,020 (+30%) | 20.1% → 26.1% | 10.4 of 87.8 km² |
| Chesapeake | 166,591 | 89,048 | -77,543 (-47%) | 15.0% → 8.0% | 3.1 of 95.3 km² |
| Hampton | 117,812 | 80,855 | -36,956 (-31%) | 10.6% → 7.3% | 2.8 of 63.8 km² |
| Portsmouth | 97,590 | 37,044 | -60,546 (-62%) | 8.8% → 3.3% | 1.3 of 52.8 km² |
| Newport News (23.5% of it is in the frame) | 45,622 | 9,617 | -36,004 (-79%) | 4.1% → 0.9% | 0.3 of 19.3 km² |
| Suffolk (22% of it is in the frame) | 19,347 | 0 | -19,347 (-100%) | 1.7% → 0% | 0 of 12.4 km² |

Two cities grow and five shrink. At the least, 230,400 people have to leave their own city (the sum of the five
cities' net losses); the least-distance assignment in `moves_five.json` sends 326,600 across a city line. In every
city, 85% to 100% of today's housing value stands on ground given back (the by-city table in "The loop for the
region"), so every council's residential tax roll is rebuilt. Under this layout, five of the seven would see it
rebuilt in someone else's city. Anything that follows residents (state aid by head, any vote weighted by population)
moves the same way.

**It doesn't have to.** Nothing in rules 1 to 11 asks for people to cross a city line. That came from ranking the
busiest ground across the whole frame. `unsprawl.transform` has a switch (`home`) where each
city houses its own people on its own busiest dry built ground. It was written off by default; since Jason's call
(the next section) it is rule 12 and on, and `home=None` gives the first column back. Every city has the ground: Portsmouth needs 3.4 km²
of city and has 48.1 km² of dry built ground, Norfolk 7.9 of 74.0, Hampton 4.1 of 53.4, Chesapeake 5.9 of 86.4. Same
people, same rules:

| | The model as it stands | Each city keeps its own people |
|---|---|---|
| People who must leave their own city, at least | 230,400 | 9,200 |
| How far a mover goes, median / nine in ten within | 4.6 km / 13.2 km | 2.8 km / 7.9 km |
| People who move more than 10 km | 211,100 | 24,400 |
| People who cross the harbour | 73,000 | 1,100 |
| Kilometres moved in all | 6.61 million | 3.63 million |
| Kinds of place a 15-minute walk keeps, edge / quarter / median resident | 27 / 35 / 39 | 25 / 32 / 37 |
| Frequent stop and food shop within 500 m, every route frequent (the first, simple test) | 67.7% | 69.2% |
| The same, on today's buses | 18.3% | 16.7% |
| Jobs within 3 km, average resident | 31,900 | 31,400 |
| Wide country within half a mile | 100% | 100% |
| Pieces of city (of 100 squares or more; the largest) | 80 (13; 802 squares) | 95 (14; 536 squares) |
| Ground given back | 516 km² | 516 km² |
| Jobs that move with the ground | 194,600 | 205,700 |

The first column reproduces the gradient section's numbers (27 / 35 / 39 and 67.7%) and `moves_five.json` (4.6 km,
73,000 across the harbour). In the second, each city ends within 4% of its residents today, except the frame's edge
of Suffolk (-8%); the 9,200 are parks and rule 11's pieces that straddle a line. The moves are the least total
distance and take no notice of city lines, so even in the second layout 156,700 people end up over a line (326,600
in the first): someone near a line moves across it while someone else comes the other way. Nobody has to.

Crossing the lines buys two kinds of place at the edge and the median, three at the quarter. It costs nearly twice
the distance moved: the people who would move more than 10 km fall from 211,100 to 24,400 when each city keeps its
own. Our reading: that is what regional consolidation of people is worth in this model, and it is small. The regional
parts of the plan are the money, the buses and the land held in trust, not where each city's people sleep.

When this table was made the second layout's routed needs, Aim for 100, Saturday trip and fund weren't measured.
They are now: Jason chose the second layout, and the next section reruns the whole chain on it.

**Who gains and who loses among households and owners** is the three-ways-to-hold-the-land table above (Norfolk,
measured; that table is the four-floor layout's). On the five-floor layout the figures move a little: against the
market, the trust's largest loser is whoever holds the new city's ground (+$309,000 a home or unit under the market;
under the trust at the public's cost of capital, +$33,000 for an owner who lives there and -$74,000 a unit for a
landlord), and business entities hold 38% of home value on that ground against 18% on ground given back. A renter
gains $107,000 under the trust and nothing under the market. With rule 12 Norfolk's new city sits on Norfolk's own
busiest ground, which is less of it and more of it business-held: +$289,000 a home or unit under the market, 12,900
homes on that ground, and entities hold 45% of home value there against 18% on ground given back. The trust's
figures don't move (+$33,000, -$74,000, +$107,000). `power_five.json` copies the rule-12 figures beside the city
tables.

```
python3 data/scripts/unsprawl_power.py     # after unsprawl.py and LAYOUT=five unsprawl_flows.py: output/power_five.json
```

## Each city keeps its own: rule 12, and the rapid lines it needs (2026-12-11, no page yet, `data/reach/rail_cost.py`)

Jason, 12-11, on the two layouts in the section above: "Letting people stay in their city is worth the added cost.
We're well below target at this point. And it gives us a light rail network!"

**Rule 12 (`unsprawl.py`, `home`, on with the five-floor layout).** Each city houses its own people on its own
busiest dry built ground. A city's share of the new city's squares is its share of the frame's movers today (the
largest-remainder rule, so the squares still sum to 3,900); inside a city the ground is ranked as before. No city
runs out. `home=None` ranks the whole frame, the model as it stood this morning. The four-floor layout on the pages
doesn't have rule 12, and nothing on the site has changed.

**Rule 2b: the rapid lines, for many centres (`reach/hundred.py`, `MANY`, on with the five-floor layout).** The first
rerun with rule 12 put Aim for 100 at 97.1 in 100, down from 98.4, with 19,100 people off the bases short of a need,
nearly all of them short of work. The cause was our own rule, not the layout. Aim for 100's rapid lines were drawn
for a layout that emptied the Peninsula: every line ran to one of the Southside's three hubs, and no line could cross
more than 600 m of water. With each city keeping its own, Hampton and Newport News hold 162,000 people at seven
rapid stops and got no line at all, and Churchland and the Suffolk side (56,000 people, two stops) were cut off the
same way. Rule 2b:
- **Hubs are every airline airport, Amtrak station and intercity bus station in the frame,** the same list the travel
  need already uses, not only the Southside's three. That adds two on the Peninsula: Hampton's intercity bus station
  and a station in Newport News. The Newport News one is in OpenStreetMap as a railway station with no operator given,
  and we haven't checked that trains still call there.
- **A line may cross water where a bus or the Tide crosses it today.** The crossings are read from HRT's own route
  shapes: 13 of them, from 150 m creek bridges to the two bridge-tunnels (7.9 km shore to shore on Interstate 64,
  7.2 km on Interstate 664, each chained across its islands). A link between two rapid stops may use one crossing,
  with a stop at each shore, as long as its legs over land come to 10 km or less.
- **The hubs are joined to each other** along the network's shortest corridors (the minimum spanning tree over the
  hubs). The airport line of rule 2 was this rule for two hubs.

The four-floor network on the pages is drawn by rule 2 as it was (`MANY=0`), and its outputs are unchanged.

**The whole chain, rerun** (12-11). "The gradient" is the column the density-gradient section reports; the last
column adds rule 12 and rule 2b.

| Measure | Four floors | The gradient (rule 11) | The gradient, each city its own (rules 11, 12, 2b) |
|---|---|---|---|
| People who must leave their own city, at least | not measured | 230,400 | 9,200 |
| People who move | 995,189 | 1,019,398 | 1,020,188 |
| Median move / nine in ten within | 4.8 km / 13.3 km | 4.6 km / 13.2 km | 2.8 km / 7.9 km |
| People who cross the harbour | 73,391 | 72,963 | 1,114 |
| Kinds of place within a walk: edge / quarter / median | 27 / 35 / 37 | 27 / 35 / 39 | 25 / 32 / 37 |
| A park or the country within a ten-minute walk | 91.8% | 98.9% | 99.0% |
| Homes within 150 m of a park | no parks of its own | 49% | 51% |
| Every need, today's buses | 26.6 in 100 | 31.1 | 27.8 |
| Every need, every route every 15 minutes | 49.7 in 100 | 56.7 | 48.8 |
| Every need, Aim for 100 | 98.50 in 100 | 98.40 | 98.75 |
| Short of a need off the bases, Aim for 100 | 855 people | 982 | 1,391 |
| Jobs within 45 minutes, median resident: today's buses / every 15 minutes / Aim for 100 | 35,994 / 68,398 / 124,637 | 35,724 / 71,411 / 129,058 | 34,599 / 68,367 / 124,279 |
| The new network: local km / rapid km / stops | 352 / 164 / 633 | 340 / 187 / 610 | 352 / 243 / 644 |
| The new network a year | $417 million, $366 a resident | $421 million, $370 | $472 million, $415 |
| With today's routes every 15 minutes | $732 million, $643 a resident | $737 million, $647 | $788 million, $692 |
| Saturday, a beach within the hour, Aim for 100 | 98.1% | 98.9% | 99.7% |
| Saturday, a wild place within the hour, with the Saturday lines | 81.8% (four lines) | 82.1% (four) | 88.3% (six) |
| Wild acres within the hour with the lines, median / mean resident | 4,328 / 13,792 | 4,328 / 13,688 | 7,062 / 30,948 |
| The Saturday lines a year | $1.6 million | $1.6 million | $2.5 million |
| Frequent stop and food shop within 500 m, every route frequent (the first, simple test) | 65.9% | 67.7% | 69.2% |
| Norfolk's people after (`ledger_five.json`) | 312,644 | 306,964 | 235,600 |
| The regional climate fund | not run at four floors | $48.0 billion, $6,439 a household a year | $48.7 billion, $6,537 |
| Norfolk's own fund | $8.591 billion, $4,164 a household | $8.745 billion, $4,319 | $8.702 billion, $5,706 |

What moved and why:
- **The move itself is much smaller.** The median mover goes 2.8 km, not 4.6. People moving more than 10 km fall from
  211,100 to 24,400, and people crossing the harbour from 73,000 to 1,100. Every city ends within 4% of its residents
  today except the frame's edge of Suffolk (-8%): Virginia Beach 445,400 off the bases (440,800 today), Norfolk
  218,200 (223,600), Chesapeake 164,200 (166,600), Hampton 118,300 (117,800), Portsmouth 101,100 (97,600), Newport
  News 46,300 in the frame (45,600), Suffolk 17,800 in the frame (19,300).
- **The cost in variety is two kinds of place.** More, smaller pieces of city: 95 against 80, the largest 536 squares
  against 802. The median resident keeps 37 kinds of place within a walk, not 39, the edge resident 25, not 27, and
  the lower quarter 32, not 35. That is where four floors without parks stood at the median (37), and below it at the
  edge.
- **On today's bus routes it costs eight in a hundred.** Every need on today's routes run every 15 minutes falls from
  56.7 in 100 to 48.8. Most of that is the pharmacy (91 in 100 within a 20-minute walk, down to 84): this test only
  moves today's pharmacies to the nearest square of the new city, and smaller pieces leave more people without one.
  Aim for 100 places a pharmacy and a grocery in every piece, so it doesn't carry over.
- **Aim for 100 is the best it has been: 98.75 in 100.** 1,391 people off the bases are short of a need, against 982
  before, and 12,800 on the bases. The rapid lines that do it are 243 km, not 187, and the new network costs $472
  million a year, $51 million more: $415 a resident, $692 with today's routes every 15 minutes. That $45 a resident a
  year is the price of running rapid lines to seven cities' centres and across the harbour.
- **Saturday got better.** With people left in Suffolk, Chesapeake and on the Peninsula, the Saturday-lines rule
  draws six lines, not four (it adds Plum Tree Island and Newport News Park), 88 in 100 are within the hour of a wild
  place, and the median resident has 7,062 wild acres within the hour, not 4,328. The Great Dismal Swamp is within
  the hour for 23 in 100, up from 8. The nearer rings got worse: 43 in 100 are within 45 minutes of a wild place,
  down from 54, and the median trip is 48 minutes, not 43. Fewer people live beside Stumpy Lake and First Landing.
- **The fund costs 1.5% more.** $48.7 billion in present value against $48.0 billion ($8.6 billion for the new city's
  land, up from $8.1 billion; $40.1 billion of swaps), $6,537 a household a year against $6,439, and still 74% of what
  the market would take. Outside Norfolk the new city's land is an estimate scaled from Norfolk's assessor, so the
  split by city moves with Norfolk's own layout: Virginia Beach $6.76 billion of new-city land, Norfolk $1.07
  billion, Hampton $0.31 billion, Chesapeake $0.29 billion, Portsmouth $0.16 billion, Newport News $0.02 billion.
  Norfolk's own fund now reads $5,706 a household a year, because Norfolk no longer takes in 66,000 people from other
  cities to share it. That is one more reason the fund is the region's. (These by-city figures were estimates. Four
  of the cities' own parcels have since been measured and the split is different: Virginia Beach's new-city land is
  $1.82 billion, not $6.76 billion. See "The fund on the cities' own parcels".)
- **Still short on the new network:** about 2,900 people at Virginia Beach's Oceanfront and Cape Henry, whose pieces
  of city the network's rules don't join to the rest. They were cut off before rule 12 as well. It is a gap in rule 2's
  feeders, not in the layout, and it isn't fixed here.
- **Not rerun with rule 12:** the gradient's test table (`height_gradient.py`; its rapid-stop column reads lines
  drawn for the earlier layout), `weave.py`, ten floors, and the downtown massing. (12-13: the gradient's test and
  `weave.py` are now rerun, with rule 12 and every pharmacy counter. See "The model rerun on every pharmacy counter".)

### The rapid lines, read as light rail (`data/reach/rail_cost.py`, `output/rail_five.json`)

Rule 2 always called the rapid lines "light rail or bus rapid transit" and priced them as buses. Our reading of
Jason's "it gives us a light rail network": with every city keeping its own centres, the lines that join them are a
regional network, and he wants it as rail.

**What rule 2b draws.** 24 rapid lines, 69 stops, 243 km of line. Counting each stretch of corridor once, however
many lines share it: 185 km, of which 176 km (109 miles) is on land and 9 km is on today's water crossings. Eleven of
the 24 lines begin and end in one city. By city, the land corridor, each stretch split where it crosses a city
line: Virginia Beach 65 km, Norfolk 41, Chesapeake 25, Hampton 18, Portsmouth 13, Newport News 11, Suffolk 4. The longest
line runs from Norfolk's Amtrak station through Portsmouth and Churchland, over Interstate 664's bridge-tunnel, to
Newport News: 37 km, 15 stops. By the rule the rapid network crosses the harbour there and not at Interstate 64's
bridge-tunnel: no centre of 3,000 people or more lies within the rule's reach of its Norfolk shore, so that crossing
stays with today's buses, run every 15 minutes. That is the rule's doing and a call Jason can change.

**What it costs to run.** The rapid lines are 1.39 million revenue hours a year. As buses (HRT's $125.58 an hour)
that is $175 million, already inside the $472 million above. At the Tide's $492.71 an hour it is $687 million. Rail
on land with buses kept on the crossings adds $491 million a year, $431 a resident, which would take the new network
from $472 million to $964 million. The Tide's figure isn't a small system's oddity: across the 23 light rail systems
in the 2024 National Transit Database the median is $464.84 a vehicle hour (the middle half run from $372 to $560),
which would add $454 million. The lowest is San Diego's, $212.29, which would add $116 million. The median of 20 bus
rapid transit systems is $173.65. A light rail vehicle hour is one car for an hour, and we count a train as one car.

**What it costs to build.** Two local prices, neither adjusted for inflation:
- The Tide as built: $338.3 million for a 7.4-mile route with 11 stations (state transportation board presentation,
  13 July 2011), $45.7 million a mile. 109 miles at that price is **$5.0 billion**.
- The Virginia Beach extension as estimated at 15% design: $310 million for 3.4 miles and three stations, with $155
  million from the state and no federal money (state transportation board presentation, 16 March 2016), $91.2 million
  a mile. 109 miles at that price is **$10.0 billion**.

Both are low for building today. Set beside the plan's other numbers: the harbour's new highway lanes are $3.9
billion for about 10 miles, the floodwall is $6.1 billion, and the regional fund is $48.7 billion. The crossings
aren't priced as rail: a line across the harbour runs as a bus in today's tunnels, and a rail tube is a different
project.

**Where it has been tried.** Virginia Beach's voters turned the 3.4-mile extension down in November 2016, 57 to 42
in a vote the council had promised to follow, and the state stopped the project (WTKR, 9 November 2016; we read the
result in search results, not on the state's election page). The state had offered $155 million of the $310 million.
The model puts more of the rail corridor in Virginia Beach than in any other city: 65 km of 176.

**Who pays for it** (Jason, 12-11: "If Virginia Beach wants light rail they can very well pay for it. Everyone else
can dip into the regional fund"). As a rule in `rail_cost.py`: a stretch of corridor is the fund's if any line that
stays out of Virginia Beach runs on it. A stretch that only Virginia Beach's lines use is Virginia Beach's, wherever
it lies, and stays a rapid bus unless Virginia Beach builds it.

| | The regional fund's rail | Virginia Beach's own |
|---|---|---|
| Lines | 19 | 5 |
| Corridor on land | 100 km (62 miles) | 76 km (47 miles) |
| Where it lies | Norfolk 34 km, Chesapeake 21, Hampton 18, Portsmouth 13, Newport News 11, Suffolk 4 | Virginia Beach 65 km, Norfolk 7, Chesapeake 4 |
| To build, at the Tide's price / the 2016 extension's | $2.8 billion / $5.7 billion | $2.2 billion / $4.3 billion |
| A household a year, on the fund's terms | $628 / $1,253 | $737 / $1,470 |
| To run as rail, more than as buses, a year: San Diego's cost / the US median / the Tide's | $72 million / $283 million / $306 million | $44 million / $171 million / $185 million |

- **The fund can carry it.** Six cities' rail adds 6% to 12% to the regional fund: $51.5 billion or $54.3 billion in
  present value against $48.7 billion. The fund would then take 78% or 83% of what the market would take from the
  same households, against 74%. (Rerun 12-11 on the cities' own parcels and rule 2c's 70.3 miles: $52.0 billion or
  $55.2 billion against $48.8 billion, 83% or 88% against 78%. Virginia Beach is then 46% of the fund's uses, not
  52%.)
- **Keep it a separate account.** Virginia Beach is 39% of the frame's households and 52% of the fund's uses (its
  land and its swaps), so its households pay into the fund like everyone's. If the rail were spread over the whole
  fund, Virginia Beach would pay two fifths of a network it has no track on. The table's charge is spread over the
  265,000 households outside Virginia Beach on the trust's ground only. That separation is our choice, to make the
  rule mean what it says.
- **Virginia Beach's own bill** is 47 miles, fourteen times the extension it turned down, and its five lines are how
  it reaches Norfolk's airport and station: all five end at one or the other. 11 km of what it would have to build
  lies in Norfolk and Chesapeake.
- **What it does to the cost of the network.** With the six cities' lines as rail and Virginia Beach's as buses, the
  new network is $545 million, $755 million or $779 million a year (San Diego's cost, the US median, the Tide's),
  against $472 million as buses. With today's routes every 15 minutes: $755, $940 or $961 a resident a year against
  $692; a household's share goes from 27% of a car to 30%, 37% or 38%.
- **Not in any of this:** the running cost comes out of fares and taxes, not the fund, and we haven't said whose. A
  train every five minutes carries more than a bus every five minutes, and we haven't thinned the timetable for it.

Limits. "On the fund's terms" uses the regional fund's own ratio of present value to a year's charge (17.0), as if
the track were paid for as the land is. The lines are straight between stops, lengthened by 15%: no street, right of way or grade is in them.
Stops are where the rule's arithmetic puts them (one per 50,000 people in a piece, and every 1.2 km along a corridor
inside the city). Federal Transit Administration documents on the Tide's final cost refused our request, so the
Tide's cost is the state board's figure, not the federal one.

```
python3 data/scripts/unsprawl.py                # rule 12 is on with the five-floor layout (home="rule")
LAYOUT=five python3 -I data/reach/hundred.py prep 1    # rule 2b is on with LAYOUT=five (MANY=0 turns it off)
python3 data/reach/rail_cost.py                 # from data/: output/rail_five.json
```

## No one city: what each of the seven holds (2026-12-11, no page yet, `data/scripts/veto.py`)

Jason, 12-11: "no one city should be able to keep us all car dependent".

We read that as a rule the plan has to pass: for each of the seven cities in turn, if that city says no, the plan
still has to work for the other six. `scripts/veto.py` tests it on the five-floor layout with rule 12.

**The layout passes by design.** Rule 12 gives each city its own people on its own ground. One city's no leaves the
other six layouts exactly as they are. This is rule 12 coming back out, not a finding.

That leaves three things one city could still hold over the others: money, the rapid network, and work.

**Money: the regional fund, city by city.** The fund pools one charge across the region ($6,537 a household a year
on trust ground). Split by city, each city's share of what the fund buys (new-city land and swaps) against the
charge its own households would carry alone:

| City | Households on trust ground | Share of the fund's uses | Charge if it carried its own | Pooled, pays in less takes out (a household a year) | The other six's charge if it is out |
|---|---|---|---|---|---|
| Virginia Beach | 172,145 (39.4%) | $25.15B (51.7%) | $8,579 | −$2,042 | $5,212 |
| Norfolk | 93,425 (21.4%) | $8.56B (17.6%) | $5,381 | +$1,157 | $6,851 |
| Chesapeake | 59,562 (13.6%) | $6.55B (13.5%) | $6,458 | +$80 | $6,550 |
| Hampton | 47,229 (10.8%) | $3.43B (7.0%) | $4,263 | +$2,274 | $6,813 |
| Portsmouth | 39,245 (9.0%) | $2.85B (5.9%) | $4,260 | +$2,277 | $6,762 |
| Newport News | 17,618 (4.0%) | $1.32B (2.7%) | $4,412 | +$2,125 | $6,626 |
| Suffolk | 8,080 (1.8%) | $0.82B (1.7%) | $5,989 | +$549 | $6,548 |

- Pooled, six cities pay in more than they take out and one takes out more than it pays in: Virginia Beach, by
  about $351 million a year. Its land is the dearest and it has the most ground to swap.
- So no city's no raises the others' charge by more than 5% (Norfolk's, $6,537 to $6,851), and Virginia Beach's
  lowers it by 20% (to $5,212).
- A fund kept as seven accounts, each city's charge covering its own ground, would not move at all when a city
  stays out. The pooled fund is a transfer between cities; the test says which way it runs.
- Land values outside Norfolk are estimates (see the regional fund above), so the split is as rough as they are.

**The same table on the cities' own parcels (rerun 12-11; `output/veto_five.json` holds these).** Virginia Beach,
Chesapeake, Newport News and Portsmouth are measured from their parcels; Hampton and Suffolk are still guesses
("The fund on the cities' own parcels" below says how). The pooled charge is $6,557.

| City | Households on trust ground | Share of the fund's uses | Charge if it carried its own | Pooled, pays in less takes out (a household a year) | The other six's charge if it is out |
|---|---|---|---|---|---|
| Virginia Beach | 172,145 (39.4%) | $22.42B (45.9%) | $7,647 | −$1,091 | $5,849 |
| Norfolk | 93,425 (21.4%) | $8.56B (17.5%) | $5,381 | +$1,176 | $6,877 |
| Chesapeake | 59,562 (13.6%) | $7.27B (14.9%) | $7,164 | −$607 | $6,461 |
| Hampton | 47,229 (10.8%) | $4.13B (8.5%) | $5,134 | +$1,423 | $6,729 |
| Portsmouth | 39,245 (9.0%) | $3.70B (7.6%) | $5,529 | +$1,028 | $6,658 |
| Newport News | 17,618 (4.0%) | $1.71B (3.5%) | $5,697 | +$860 | $6,593 |
| Suffolk | 8,080 (1.8%) | $1.05B (2.1%) | $7,637 | −$1,080 | $6,537 |

- Virginia Beach still takes out more than it pays in, by $188 million a year, not $351 million. Chesapeake now
  takes out $36 million a year more than it pays in, and Suffolk $9 million; on the estimates both paid in. Suffolk's
  sign rests on a guess. Chesapeake's rests on its own parcels.
- Norfolk pays in the most, $110 million a year more than it takes out, then Hampton ($67 million), Portsmouth
  ($40 million) and Newport News ($15 million).
- No city's no raises the others' charge by more than 5% (Norfolk's, $6,557 to $6,877). Virginia Beach's lowers
  it by 11% (to $5,849), where the estimate said 20%.
- That is the flat charge. Under the rate the fund now carries, in proportion to ground rent, it runs the other
  way: Virginia Beach's no raises the six's charge by 19% ("The fund's rate", below).

**The rapid network.** One city's ground is barred: no rapid stop, no hub, no shore of a crossing, and no stretch of
line whose land leg passes over it. The question is whether the other six are still joined to each other, to the
airport and to a train. It is asked two ways: of the lines as drawn (what is left of them), and of the rules (could
lines be drawn?). And it is run on rule 2b alone, which is the network this section started from, and on rule 2c,
which the test led to.

People at the other six's rapid stops cut from the airport and the train:

| City that says no | Hubs on its ground | Rule 2b alone | With rule 2c (two ways across) |
|---|---|---|---|
| Virginia Beach | none | none | none |
| Norfolk | the airport, the Amtrak station, the bus station | all 846,128 | all 846,128 |
| Chesapeake | none | none by the rules; 6,037 as drawn | none by the rules; 6,037 as drawn |
| Portsmouth | none | 179,520 (Hampton, Newport News, Suffolk) | none |
| Suffolk | none | 162,067 (Hampton, Newport News) | none |
| Newport News | the old station (not checked as served) | 118,255 (Hampton) | none |
| Hampton | the Greyhound station | none | none |

- **Virginia Beach holds nothing the other six need.** No hub is on its ground and no line of theirs has to cross
  it. With it out, every stop in the six keeps its way to the airport and the train, as drawn and by the rules.
- **Norfolk holds the airport and the train.** With it out the rules can still join the six to each other, but none
  reaches Norfolk International or the Amtrak station, and the nearest hub goes from 11 km to 49 km for Virginia
  Beach's stops and from 8 to 37 for Chesapeake's. As drawn, the lines fall into six pieces and a third of the
  six's people are left on one with a hub. No network rule fixes this: the hubs are where they are.
- **Three cities each held the Peninsula's one way across, and that was our rule's doing.** Rule 2b used one
  harbour crossing, Interstate 664's, which lands in Newport News and Suffolk and runs on through Portsmouth. Any
  of the three could cut Hampton (and more) from the airport. Interstate 64's bridge-tunnel missed rule 2b's limit
  (10 km of land legs in all) by 1.5 km.
- Chesapeake, as drawn: one Virginia Beach stop (6,037 people) reaches the airport on a line through a Chesapeake
  stop. By the rules it can be drawn another way.
- The frame matters here. Newport News/Williamsburg Airport and Newport News's Amtrak station (the Transportation
  Center) are in the model's own list of destinations, 7 km north of the frame's edge. The Peninsula has its own
  airport and train; the model doesn't see them.
- A correction. The first run of this test said Chesapeake too could cut the Peninsula off. That was the straight
  line: a link between two Portsmouth stops clipped a corner of Chesapeake. A clip of under half a kilometre of a
  city the link neither starts nor ends in is now taken as the line's to bend (`CLIP_KM`).

### Rule 2c: two ways across

Jason, 12-11, asked whether to add Interstate 64's bridge-tunnel and rerun: "Yes".

Rule 2c in `reach/hundred.py` (`TWO_WAYS`, on with rule 2b): every bridge-tunnel among today's crossings (5 km of
water or more, which is Interstate 664's and Interstate 64's and nothing else) is linked between the nearest stop
or hub on each shore, whatever its land legs come to; the link is kept in the network; and if no line runs on it, a
line is drawn over it from the nearest hub on one side to the nearest on the other. It draws one new line: Norfolk
International to Hampton's Greyhound station through Interstate 64's tunnel, 22.9 km, six stops, none between the
airport and the tunnel's Norfolk shore. The Interstate 664 line stays as it was.

| | Rule 2b | With rule 2c |
|---|---|---|
| Rapid lines; km of rapid line | 24; 243 | 25; 266 |
| Trips a day; timetable hours a day | 68,706; 8,002 | 69,140; 8,268 |
| New network, a year; a resident | $472.4M; $415 | $488.1M; $429 |
| Whole network, a year; a resident | $787.9M; $692 | $803.7M; $706 |
| A household's share, against a $6,500 car | 27% | 28% |
| Aim for 100, every need | 98.75% | 98.75% |
| Short of a need, off the bases; on them | 1,391; 12,807 | 1,391; 12,801 |
| Saturday, a wild place within the hour (network alone; with the Saturday lines) | 78.8%; 88.3% | 83.0%; 89.1% |
| Saturday, a beach within 45 minutes | 64.3% | 66.0% |

- The line costs about $15.7 million a year as a bus and moves no score. Hampton already passed the travel need
  on its own bus station. What the line buys is the second way, and Fort Monroe: 24.0% of residents now reach it
  within the hour on a Saturday, against 3.8%.
- As rail (`reach/rail_cost.py`, rerun): 25 lines and 117.5 miles of corridor on land (was 109.3), $5.37 billion
  to build at the Tide's price and $10.72 billion at the Virginia Beach extension's (was $5.00 and $9.97). The
  fund's rail becomes 20 lines and 70.3 miles (was 19 and 62.0), $3.21 to $6.41 billion, $711 to $1,418 a
  household a year outside Virginia Beach (was $628 to $1,253). Virginia Beach's own is unchanged. The new line
  would more sensibly stay a bus end to end: it has no stop between the airport and the tunnel, and the reading
  keeps crossings as buses, so rail on its land legs would be 8 miles of track to a tunnel mouth. Left a bus, the
  fund's rail stays at 62.0 miles.
- The numbers in "Each city keeps its own" above are rule 2b's and are left as measured then. The outputs in
  `data/output/` are rule 2c's.

**Work.** After the move the frame's 508,433 jobs sit 33.1% in Virginia Beach, 25.9% in Norfolk, 17.8% in
Chesapeake, 7.8% in Hampton, 6.8% in Newport News, 6.6% in Portsmouth and 2.0% in Suffolk. With any one city out,
the other six hold at least 340,000. The need is 25,000 jobs within 45 minutes, and this test does not route a
trip, so it cannot say who still passes.

**The rule exists already, in one place.** The Hampton Roads Transportation Accountability Commission holds the
regional transit fund. Its decisions need two thirds of its members, and two thirds of its local officials whose
cities and counties hold two thirds of the population; "however, no motion to fund a specific facility or service
shall fail because of this population criterion if such facility or service is not located or to be located or
provided or to be provided within the county or city whose chief elected officer's or elected official's, or its
respective designee's, sole negative vote caused the facility or service to fail to meet the population criterion."
([Code of Virginia § 33.2-2604](https://law.lis.virginia.gov/vacode/title33.2/chapter26/section33.2-2604/), read
12-11.) One city's lone no does not stop what is built on another's ground.

**What it asks of the model.**
1. Layout: rule 12, done.
2. Money: keep the fund's accounts by city, or pool it knowing which way the pooling runs. The rail account
   already works this way (who pays, above).
3. Network: use both bridge-tunnels. Done: rule 2c, above.
4. Hubs: nothing to do inside the frame. Norfolk's are Norfolk's.

**Limits.** A strict test and a rough one. A city that says no is a hole in the map, where in fact its streets,
today's buses and the state's highways are still there. Links are straight lines; a clip of under half a kilometre
is forgiven, and anything longer counts as crossing the city. It routes no trips. The fuller test keeps the city as
it is today, reroutes the six, and scores them; it is not run.

```
python3 scripts/veto.py        # output/veto_five.json
```

## The seven cities' parcels on the model's ground (2026-12-11, no page yet, `data/scripts/fetch_parcels_region.py`, `data/scripts/parcels_region.py`)

Jason, 12-11: "we should also pull real estate data from the other cities. It might reveal some things." Until now only
Norfolk's assessor was in the model; the regional fund's land and home values for the other six cities were Norfolk's,
scaled by ACS owner values and FHFA county land shares.

**Source.** The Hampton Roads Planning District Commission's "Hampton Roads Regional Parcels"
(`geo.hrsd.com/hrgeo/rest/services/regionalgis/HRGeo_Parcels_Public/MapServer/0`), which it assembles from each
locality's own map service. Its catalogue entry, read 12-11: "For planning and research purposes only", and "not all
localities share all fields publicly and so more detailed assessment data must still be obtained from the locality";
last update February 2026. It carries assessed land, improvement and total values for Virginia Beach, Chesapeake,
Norfolk, Newport News and Portsmouth, and parcels without values for Hampton and Suffolk. Virginia Beach's
28,226 condominium units come with a land value and no building value, so their values are taken from the
city's catalogued Property Sales table (data.virginiabeach.gov), which repeats the current assessment on every sale row
(28,206 units found; $12.02B). That table's terms ask for this notice: "The data made available
here has been modified for use from its original source, which is the City of Virginia Beach. Neither the City of
Virginia Beach nor the Office of the Chief Data Officer (CDO) makes any claims as to the completeness, timeliness,
accuracy or content of any data contained in this application; makes any representation of any kind, including, but
not limited to, warranty of the accuracy or fitness for a particular use; nor are any such warranties to be implied or
inferred with respect to the information or data furnished herein. The data is subject to change as modifications and
updates are complete. It is understood that the information contained in the web feed is being used at one's own risk."

**What is kept.** Per parcel: a centroid, its area, its assessed values, year built, zoning, and two things reduced
from personal fields as they are read: the owner's name to a type (public, institution, bank, nonprofit, company,
trust, individual) and the owner's mailing address to where it is (the parcel itself, the same city, another of the
seven, elsewhere in Virginia, another state). Owner names and addresses are never written. The raw files stay out of
the repository (`data/raw/` is ignored).

**Method.** Each parcel is placed whole, by its centroid, on the five-floor layout (rule 12): the new city (with its
parks), ground given back (orchard and marsh), ground the model leaves alone, or outside the frame; and by what its
square is today (homes ground = residential or mixed squares, shops ground = commercial squares).

| | Parcels | In the frame | Assessed land | Assessed total | Land's share |
|---|---|---|---|---|---|
| Virginia Beach | 156,742 | 142,171 | $37.51B | $98.18B | 38% |
| Chesapeake | 92,498 | 58,461 | $16.73B | $47.74B | 35% |
| Norfolk | 67,349 | 67,348 | $11.23B | $35.39B | 32% |
| Newport News | 54,440 | 15,146 | $6.71B | $39.73B | 17% |
| Portsmouth | 36,616 | 36,615 | $4.09B | $15.61B | 26% |
| Hampton | 51,802 | 44,053 | not shared | not shared | |
| Suffolk | 45,301 | 7,876 | not shared | not shared | |

**The check.** Norfolk is in both sources. The new city's land, every use: $0.98B here against $1.07B from Norfolk's own roll.
Homes given back: $21.68B on homes ground here against $19.53B for homes by use. Homes ground also holds the churches,
schools and corner shops on those squares, so homes by use are 0.901 of it; that ratio is applied to the other cities below.

### What it shows

**1. The fund's total held; its parts did not.** The measured values put through the fund's own formula:

| | New city's land, measured | Estimate | Swaps for homes given back, measured | Estimate | Uses, measured | Estimate |
|---|---|---|---|---|---|---|
| Virginia Beach | $1.82B | $6.76B | $20.60B | $18.39B | $22.42B | $25.15B |
| Chesapeake | $0.60B | $0.29B | $6.66B | $6.26B | $7.27B | $6.55B |
| Norfolk (by use) | $1.07B | $1.07B | $7.49B | $7.49B | $8.56B | $8.56B |
| Newport News | $0.07B | $0.02B | $1.64B | $1.30B | $1.71B | $1.32B |
| Portsmouth | $0.25B | $0.16B | $3.45B | $2.69B | $3.70B | $2.85B |
| Hampton (no values; a guess, below) | $0.42B | $0.31B | $3.71B | $3.12B | $4.13B | $3.43B |
| Suffolk (no values; a guess, below) | $0.07B | $0.00B | $0.98B | $0.82B | $1.05B | $0.82B |
| All seven | $4.30B | $8.62B | $44.54B | $40.07B | $48.84B | $48.69B |

The charge a household a year is $6,557 against $6,537. Two errors in the estimate nearly
cancel. It put Virginia Beach's new-city land at $6.76B; it is $1.82B. The formula assumed land stays in
proportion to the people who stay, and the people who stay are on the ground that holds the least land value a
person (in Norfolk, where both are measured, the same formula would have doubled the figure). And it put homes'
values too low in every city measured: Portsmouth's swaps are $3.45B against $2.69B.
These are wired into the money model now (`LAYOUT=five python3 scripts/unsprawl_flows.py` reads
`output/parcels_region.json`); "The fund on the cities' own parcels" below has what that changes, city by city and
household by household.

**2. The fund swaps homes only, and there are shops on the ground given back.**

| Ground given back, assessed total | On homes ground | On shops ground |
|---|---|---|
| Virginia Beach | $59.72B | $3.61B |
| Chesapeake | $19.30B | $1.01B |
| Norfolk | $21.68B | $1.31B |
| Newport News | $4.75B | $0.44B |
| Portsmouth | $9.97B | $0.36B |

$6.72B of shopping centres, offices and the like sits on squares the model gives back, in the five
cities that share values. Nothing in the fund buys or swaps it. Whether it should is Jason's call.

**3. The ground below the 2100 line is not priced as if the sea were coming.** Assessed land a square metre:

| | Below the 2100 line | The rest of the ground given back | The new city's ground | Assessed total below the line |
|---|---|---|---|---|
| Virginia Beach | $195 | $181 | $169 | $6.68B |
| Chesapeake | $75 | $106 | $127 | $1.29B |
| Norfolk | $135 | $116 | $180 | $4.02B |
| Newport News | $45 | $62 | $62 | $0.07B |
| Portsmouth | $71 | $75 | $109 | $0.80B |

$12.86B of assessed property stands on squares the model turns to marsh. In Virginia Beach and Norfolk that
ground is assessed above the rest of the ground given back, by the median parcel as well as by the totals (medians:
$207 against $194 a square metre in Virginia Beach, $155 against $122 in Norfolk): the water is still a premium, not a
risk. In Chesapeake, Newport News and Portsmouth it is assessed below. How the new city's ground compares depends on
the measure: by totals (all the land value over all the area, which large lots dominate) it is the dearest of the
three in Norfolk and the cheapest in Virginia Beach; by the median parcel it is the dearest in Virginia Beach ($262)
and second in Norfolk ($147).

**4. Households hold the ground given back; companies and public bodies hold the new city's.** Share of assessed
value by owner type (Suffolk by area; Chesapeake and Hampton share no owner field):

| | Given back: individuals and trusts | Companies | Public | New city: individuals and trusts | Companies | Public |
|---|---|---|---|---|---|---|
| Virginia Beach | 78% | 19% | 2% | 45% | 49% | 5% |
| Norfolk | 67% | 24% | 7% | 29% | 44% | 21% |
| Newport News | 42% | 47% | 10% | 68% | 19% | 10% |
| Portsmouth | 66% | 16% | 16% | 39% | 49% | 8% |
| Suffolk | 62% | 34% | 2% | 54% | 46% | 0% |

So the swaps go mostly to households and the land purchase mostly to companies. Newport News runs the other way;
the frame holds only its southern end. The rest of each row is nonprofits and institutions.

**5. The public's head start on the new city's ground is small.** Public bodies already hold this share of the new
city's parcel ground: Virginia Beach 5%, Norfolk 16%, Newport News 10%, Portsmouth 8%.

**6. Most house lots' owners get their mail at the house.** Parcels on homes ground, by where the owner's mail goes:

| | The parcel itself | Elsewhere in the same city | Another of the seven | Elsewhere in Virginia | Another state |
|---|---|---|---|---|---|
| Virginia Beach | 81% | 12% | 2% | 2% | 4% |
| Chesapeake | 73% | 14% | 7% | 1% | 4% |
| Newport News | 58% | 20% | 11% | 6% | 4% |
| Portsmouth | 72% | 15% | 13% | 0% | 0% |
| Suffolk | 57% | 28% | 9% | 2% | 4% |

Portsmouth leaves the mailing state blank on most parcels, so its last two columns read low. A post-office box in
the same city counts as "elsewhere in the same city". Norfolk and Hampton share no mailing field.

**7. How concentrated.** Share of privately held assessed value held by the largest owners (counted by name as
read, never written):

| | Owners | Largest owner | Largest 10 | Largest 100 | Largest 1,000 |
|---|---|---|---|---|---|
| Virginia Beach | 118,365 | 0.3% | 1.9% | 8.5% | 21.5% |
| Norfolk | 54,112 | 0.9% | 5.0% | 16.6% | 33.2% |
| Newport News | 46,921 | 21.2% | 31.1% | 42.2% | 56.4% |
| Portsmouth | 31,291 | 4.6% | 9.3% | 18.4% | 31.7% |

Virginia Beach's property is the most widely held of the four and Newport News's the least: one owner holds a fifth
of it.

**8. House lots.** Built-on parcels of house-lot size (150 square metres to 2 acres) on homes ground:

| | Lots | Median, acres | Mean | A quarter acre or more | Under an eighth |
|---|---|---|---|---|---|
| Virginia Beach | 110,975 | 0.19 | 0.25 | 32% | 25% |
| Chesapeake | 43,281 | 0.23 | 0.27 | 45% | 20% |
| Norfolk | 54,199 | 0.17 | 0.20 | 18% | 29% |
| Newport News | 11,909 | 0.16 | 0.19 | 20% | 40% |
| Portsmouth | 29,592 | 0.19 | 0.23 | 31% | 22% |
| Hampton (every parcel; no values to tell built from vacant) | 37,187 | 0.20 | 0.24 | 30% | 15% |
| Suffolk (every parcel; no values to tell built from vacant) | 4,871 | 0.24 | 0.29 | 45% | 20% |
| Virginia Beach, R zones only | 90,086 | 0.23 | 0.30 | 42% | 10% |

The fight poster's quarter acre is the lot in Chesapeake, Suffolk and Virginia Beach's single-family zones, and a
sixth of an acre in Norfolk and Newport News. It is the lot, not the lawn: the house and drive come out of it.

**Owner types, corrected.** `fetch_flows.owner_type` was built on Norfolk's roll and types an owner written "US
...", a housing authority's initials or a hospital as an individual. `fetch_parcels_region.kind_of` looks for public
bodies and institutions first; it was checked on each city's largest holdings by type, by generic probe and by the
shape of the name with its letters masked, never by reading a name. On Norfolk's own roll the correction moves 1,294
of 72,471 accounts and $9.51B of $43.13B, nearly all of it public property; among homes it moves 43 accounts and
$0.17B of $23.19B, and 1,004 of 28,436 apartment units (individuals 5.4% to 2.7%). So the money model's Norfolk
figures, which use homes only, move by under 1%; it still uses the old typing.

**Limits.**
- A parcel counts whole on the square its centroid falls in.
- The regional layer is a February to March 2026 snapshot; Virginia Beach's condominium values are the city's current
  ones, which are later.
- No use code: homes are told by the ground they stand on, calibrated on Norfolk.
- Assessed values are the assessors', not sale prices.
- Hampton and Suffolk share no values with the regional layer. Each has a city service that does, with terms that
  are not clear, so neither has been fetched. These two are a research agent's reading, not re-read here: Hampton's
  viewer calls its data proprietary (seen only in a search result), and Suffolk's is an undocumented feed for its
  assessor's site, whose vendor forbids automated collection on the site itself. Chesapeake publishes land-book
  spreadsheets (contents not yet read); its server was down for an upgrade on 12-11.
- The regional transport body's 2023 land-use layer could give every parcel a use; not yet used.

    python3 scripts/fetch_parcels_region.py && python3 scripts/parcels_region.py


## The fund on the cities' own parcels, and a household's ledger (2026-12-11, no page yet, `data/scripts/unsprawl_flows.py`)

Jason, 12-11, on the parcels: "Let's wire them in." And on the two cities that share no values: "No need to push on
Hampton and Suffolk!" So the money model's regional fund (five-floor layout only; the four-floor `flows.json` the
page reads is untouched) now takes its land and homes from the cities' own parcels where they are shared.

**What the fund reads now.**
- **Norfolk:** as before, homes by use from Norfolk's own roll.
- **Virginia Beach, Chesapeake, Newport News, Portsmouth:** the new city's land is what their parcels on that ground
  are assessed at, every use. Homes given back are their parcels on homes ground given back, times 0.901 for value
  and 0.831 for land: Norfolk's ratio of homes by use to homes ground, since homes ground also holds the churches,
  schools and corner shops on those squares.
- **Hampton and Suffolk: guesses.** They share no values and we have not fetched their own services. The old estimate
  missed homes' value low by 6% to 29% in the four cities where it can now be checked, so their homes are raised by
  the middle of that, 19% (land by 14%). Their new-city land is their parcels' area on that ground (3.28 and 0.54
  km²) at $127 a square metre, the middle price of the five measured cities.

**The fund.** $48.84 billion in present value, where the estimates said $48.69 billion: $4.30 billion for the new
city's land (not $8.62 billion) and $44.54 billion of swaps (not $40.07 billion). $6,557 a household a year on the
trust's ground (was $6,537), $2.87 billion a year in all. It is now 78% of what the market would take from the same
households (was 74%), because the land the market would charge rent on is worth less than the estimate had it.
$5.05 billion of the swaps are for homes below the 2100 line.

**With the shops swapped too (not the plan; shown for the choice).** Shops ground given back is assessed at $6.72
billion in the five measured cities, and about $7.5 billion with Hampton and Suffolk guessed at the same share of
homes ground. Swapped on the homes' falling schedule that is $2.86 billion more: a fund of $51.70 billion, $6,941 a
household a year, $384 more. The fund in every figure here swaps homes only.

Jason, 12-11, on that choice: "Shops too, but we should let the market handle that - it falls under Commerical
property." So the fund stays as it is: it swaps homes, and commercial property on ground given back moves by the
market, without a swap.

**Commercial ground as its own class (our reading of that; carried into the charge in "The fund's rate", below).**
The fund buys the new city's land under every use, so the ground under its shops is the trust's too. Let at the
market's rent,
what would it bring? In the five cities with values, $0.72 billion of land is already on the new city's commercial
ground and $2.32 billion stands on shops ground given back and would follow the shops in, as homes' land does. At
the model's land yield (6.7%) that is $204 million a year after the move, $3.75 billion in present value, 7.7% of
the fund's uses. Counted against the fund, a household's charge would be $6,053 a year, not $6,557.

**A household's ledger, city by city.** What a household on the trust's ground pays for that ground a year:
- **The market:** the land rent there plus the car saving ($2,216 a household, Norfolk's figure used everywhere),
  which the market bids into rent. It is shown twice, because it depends on how much of a home's value an assessor
  puts in the land, and assessors differ: Newport News's puts 16% of a home there, Virginia Beach's 42%. The second
  column applies FHFA's county land shares to the same homes.
- **Its own city's fund:** that city's land and swaps, paid by that city's households.
- **The pooled fund, flat:** one charge across the seven cities. This is the fund as modelled.
- **The pooled fund, in proportion:** every household pays the same share of what the market would take from it
  (78% on assessors' land).

| City | Market, assessors' land | Market, FHFA land shares | Own city's fund | Pooled, flat | Pooled, in proportion |
|---|---|---|---|---|---|
| Virginia Beach | $10,720 | $11,651 | $7,647 | $6,557 | $8,319 |
| Chesapeake | $9,005 | $10,190 | $7,164 | $6,557 | $6,988 |
| Suffolk (guess) | $7,151 | $8,266 | $7,637 | $6,557 | $5,549 |
| Norfolk | $6,938 | $7,514 | $5,381 | $6,557 | $5,384 |
| Portsmouth | $6,133 | $6,942 | $5,529 | $6,557 | $4,760 |
| Hampton (guess) | $5,984 | $6,777 | $5,134 | $6,557 | $4,644 |
| Newport News | $4,769 | $6,567 | $5,697 | $6,557 | $3,701 |

1. **The flat pooled charge does not beat the market everywhere.** A Virginia Beach household pays 61% of what the
   market would take (56% on FHFA's shares). A Newport News household pays 137% (100%), Hampton's 110% (97%) and
   Portsmouth's 107% (94%). One charge for every household prices cheap ground like dear ground.
2. **A fund of its own beats the market in every city on FHFA's land shares** (66% of the market's take in Virginia
   Beach to 92% in Suffolk). On assessors' land it does not in Newport News (119%) or Suffolk (107%): Newport News
   because its assessor puts little of a home's value in land, Suffolk on a guess.
3. **A charge in proportion beats the market by the same margin for every household,** by construction: 22% under
   it on assessors' land, 30% on FHFA's.
4. **Between cities a pool only moves money; which way depends on the rule.** A year, pays in less takes out:

| City | Pooled, flat | Pooled, in proportion |
|---|---|---|
| Virginia Beach | −$188M | +$116M |
| Chesapeake | −$36M | −$11M |
| Suffolk (guess) | −$9M | −$17M |
| Newport News | +$15M | −$35M |
| Portsmouth | +$40M | −$30M |
| Hampton (guess) | +$67M | −$23M |
| Norfolk | +$110M | $0M |

   Each column adds to nothing. Flat, four cities pay for Virginia Beach, Chesapeake and Suffolk. In proportion,
   Virginia Beach pays for the other six. What is not zero-sum is the fund against the market: every rule here
   leaves the seven cities' households paying 70% to 78% of what the market would take, and which households get
   that margin is what the rule decides.

5. **One city out, under each rule.** Out of the flat pool, Virginia Beach's no lowers the other six's charge by 11%
   (the table in "No one city"). Out of a pool in proportion, it raises what the six pay from 78% of the market's
   take to 84% (70% to 74% on FHFA's shares), still under the market; no other city's no moves it by more than a
   point. With seven accounts, each city's fund on its own ground, one city's no moves nobody else's charge.
   (The pool "in proportion" here is to all the market would take. On ground rent alone, the rate Jason chose,
   Virginia Beach's no raises the six's charge by 19%: "The fund's rate", below.)

**Limits.**
- The car saving is Norfolk's, used in every city.
- Households on the trust's ground are split among cities by their households in the frame.
- The market side is each assessor's land, or FHFA's county share; neither is a rent anyone has been charged.
- Hampton's and Suffolk's rows are guesses, and Suffolk's side of the flat pool turns on one.
- Pooling only the swaps below the 2100 line and leaving the rest city by city changes little: they are $5.05
  billion of $48.84 billion.

    python3 scripts/parcels_region.py && LAYOUT=five python3 scripts/unsprawl_flows.py && python3 scripts/unsprawl_power.py && python3 reach/rail_cost.py && python3 scripts/veto.py


## Smaller shops, and landlords into bondholders (2026-12-11, no page yet, `data/scripts/density_shop_size.py`)

We asked Jason whether market rent on the trust's commercial ground is what he meant by letting the market handle
shops. Jason, 12-11: "Yes, and deciding where to locate them. The opportunity for shopkeepers is smaller shops in
denser neighborhoods, and the opportunity for investors is to move from landlords to bondholders".

So the trust lets its commercial ground at the market's rent, and the market places the shops, not the plan. The
rent ($204 million a year after the move, in "The fund on the cities' own parcels" above) is the fund's income; it
is carried into the household charge in "The fund's rate", below; the tables in this section and the one above
still read $6,557.

**Smaller shops: true for the staples.** Paid employees per establishment, County Business Patterns 2022 by county,
by the county's population-weighted density. The seven cities today sit in the 1,000 to 2,000 band (median resident
1,767 people per km²). The five-floor city's median resident lives at 11,400, in the 8,000 to 16,000 band
(Philadelphia, San Francisco and Boston's counties); a quarter live below 7,200 and a quarter above 16,500.

| Employees per establishment | 1,000–2,000 (today) | 4,000–8,000 | 8,000–16,000 | 16,000 and over |
|---|---|---|---|---|
| All retail | 17.0 | 14.3 | 14.7 | 9.2 |
| Supermarkets | 53.8 | 34.3 | 21.4 | 11.6 |
| Pharmacies | 17.8 | 15.4 | 14.0 | 10.0 |
| Hardware stores | 11.4 | 9.5 | 7.2 | 4.3 |
| Limited-service restaurants | 18.3 | 14.8 | 10.7 | 9.0 |
| Full-service restaurants | 22.3 | 19.2 | 17.8 | 15.6 |
| Cafés and snack bars | 12.3 | 11.4 | 10.1 | 8.8 |
| Book stores | 9.9 | 9.8 | 7.8 | 6.4 |
| Florists | 5.9 | 4.3 | 4.1 | 3.4 |
| Bakeries | 8.2 | 7.6 | 8.5 | 7.1 |
| Bars | 11.4 | 13.1 | 11.7 | 11.3 |
| Barbers and salons | 4.8 | 4.1 | 4.5 | 3.8 |
| Clothing stores | 15.1 | 15.6 | 15.0 | 14.2 |
| Home centers | 161.7 | 153.7 | 147.4 | 114.3 |
| Warehouse clubs and supercenters | 241.2 | 243.6 | 207.5 | 221.2 |

- A supermarket at the new city's density has 21 workers, not 54; a hardware store 7, not 11; a pharmacy 14, not 18;
  a quick-service restaurant 11, not 18. This is the format selection the density study found in receipts (a
  supermarket's takings fall as their number rises, elasticities −0.42 and +0.43), seen in staff.
- Bars, bakeries, barbers and clothing stores don't get smaller. There are more of them at the same size.
- 65% of retail establishments have fewer than ten employees at today's density, 76% at the new city's, 83% in the
  densest band.
- Limits: employees, not floor area. The two densest bands are four counties each (the densest is New York's
  boroughs), and they differ from Hampton Roads in more than density. Owner-operators with no employees are not
  counted here.

**Landlords into bondholders: what the model holds.**
- **Who the fund pays.** In the four cities whose parcels name an owner type (Virginia Beach, Norfolk, Newport News,
  Portsmouth), companies (entities, single-family rental operators, banks) hold 16% to 47% of the value on ground
  given back and 26% to 45% of the land on the new city's ground. That is $8.4 billion of the fund's $36.4 billion
  there, 23%. It reads a little high for homes, because the ground given back includes shops: on Norfolk's own roll
  companies hold 17.5% of homes given back.
- **Owners who live elsewhere.** The owner's mail goes somewhere other than the parcel for 19% of parcels on homes
  ground in Virginia Beach, 27% in Chesapeake, 28% in Portsmouth, 42% in Newport News and 43% in Suffolk. That counts
  small landlords and second homes, and also owner-occupiers who use another address.
- **What a landlord holds now.** Norfolk's rental housing takes in 11.2% of its assessed value a year in rent and
  nets about 6.7% after running costs (the 40% is an assumption). The building wears out over 27.5 years. House
  prices here have grown 1.1% a year above inflation since 1976, fell 29% in real terms from 2006 to 2013, and are
  still 4% under that peak.
- **What a bond pays.** The fund borrows at the public's real rate, 3.2% (30-year inflation-protected Treasuries,
  recent average). So a bondholder earns about half what a landlord nets, with no building, vacancy or water to
  carry.
- **The swap.** An owner on ground given back who swaps in the first year gets 100% of today's value; staying on as
  a trustee is worth 83% ("Landlords as trustees").
- **Not modelled:** whether a company's swap is paid in the fund's bonds, not cash (the fund would then sell that
  much less on the market), what such bonds would yield, and how they would be taxed.

    python3 scripts/density_shop_size.py


## Land as a utility: has it been done? (2026-12-11, no page yet; a reading, no script)

Jason, 12-11: "This should really be a regional... Utility? Land as a utility ? Has that been done?"

Not whole. Each part of it has been done, some for a century, and each somewhere different. We found nobody who has
put the parts together: a body that holds a city's ground for good and sets the charge for it from what the ground
cost, by a rule, the way a sewer rate is set.

Two readers went through the cases. A quote marked † we re-read ourselves at the source linked beside it. Anything
unmarked is a reader's reading that we have not re-read.

**The parts, and where each has been done**

| The part | Where | What it shows |
|---|---|---|
| A public body holds most of a city's ground and charges for it | Helsinki, Stockholm, Amsterdam, Singapore, Hong Kong, Canberra | It lasts, a century or more in most. Every charge is a share of land value, set by the landlord itself, one percentage across the city. None is set from cost and none has a regulator. |
| A public authority that never sells, leases the ground, borrows on the rents and hands on its surplus | Battery Park City Authority, New York | The closest in form: 92 acres, about $1.04 billion of revenue bonds, about $240 million passed to the city in its 2025 financial year. Its charges are a tax equivalent and negotiated rent, not cost. |
| Rent set from cost, with depreciation and a capped return | Austria's limited-profit housing associations | The closest in arithmetic, for buildings. No commission: the law and a yearly audit do the work. Each building is its own account. |
| A ground charge set from what has to be paid | Arden, Delaware | Elected assessors set land rent to cover taxes, the village budget and a reserve, on a founding farm of 162 acres†. |
| One rate across a region | Hampton Roads' own sanitation district | One treatment rate, $9.84 per 100 cubic feet†, for "All customers except those in the Small Communities"†. |

**Public ground, charged for**

- **Helsinki.** "The City owns 65 percent of the land within its area"†
  ([housing and land use programme, 2024](https://www.hel.fi/static/kanslia/Julkaisut/2024/implementation-programme-on-housing-and-land-use-2024.pdf)).
  Yearly rent is "lease principle x building floor area x 0.04"†, tied to the cost-of-living index†, with the unit
  price at about 60% of the district's value† and set by the City Council†
  ([the city's lease page](https://www.hel.fi/en/urban-environment-and-traffic/plots-and-building-permits/manage-plot-matters/renewal-of-lease-agreements-for-residential-plots)).
  Land rents from outside the city's own bodies were €231 million in 2019 and €316 million in 2024†
  ([2024 accounts](https://www.hel.fi/static/helsinki/tilinpaatos/helsinki-tilinpaatos-2024.pdf)).
- **Stockholm.** About 10,000 site leaseholds† bringing in about SEK 3 billion a year†, about 0.5% of assessed
  value† ([city executive board, 2024](https://meetingspublic.stockholm.se/welcome-sv/namnder-styrelser/kommunstyrelsen/mote-2024-06-19/agenda/r1-utl-motion-om-frikop-av-tomtratterpdf?downloadMode=open)).
- **Amsterdam.** "Ruim 80%"† (a good 80%) of the ground inside the city limits is the city's. The yearly charge is
  2.39% of land value†, indexed to consumer prices†
  ([municipal bulletin, 2022](https://zoek.officielebekendmakingen.nl/gmb-2022-32578.pdf)).
- **Singapore.** Public land went from 44% to "over 85%"†
  ([Singapore government study of land acquisition](https://isomer-user-content.by.gov.sg/50/aac3af3c-1e66-411c-93eb-41c12cd6730f/uss-land-acquisition-and-resettlement.pdf)).
  Homes are sold on 99-year leases for a price paid up front.
- **Hong Kong.** Yearly government rent is "assessed at 3% of the rateable value"†
  ([gov.hk](https://www.gov.hk/en/residents/housing/private/rate/governmentrent.htm)), on top of a premium paid up
  front.
- **Canberra.** Leases were let at "5 per cent of the sum bid"† and revalued every twenty years†, until "In 1970
  land rent was effectively abolished when it was reduced to five cents payable on demand"†
  ([House of Representatives committee report, 1988](https://aphref.aph.gov.au/house/committee/reports/1988/1988_pp409.pdf)).

**What undid them was the rent, not the title**

- **A charge that follows land value and is reset rarely.** The reset comes as a shock, lessees organise, and the
  rent is paid off in a lump or the ground is sold. Canberra in 1970 is the plain case. Amsterdam moved to
  perpetual leases from 2016 and offered a switch at a discount in 2017, which about 166,000 lessees applied for.
- **A charge the lessees themselves set.** It falls toward a pass-through of taxes, and the gap becomes the price
  of the lease. In Fairhope, Alabama, "as early as 1905 the colony was not collecting anywhere near the full rental
  value of its lands"†, and the corporation "is now an unpaid tax collection agency"†
  ([Harris, Lincoln Institute working paper, 2004](https://www.lincolninst.edu/app/uploads/2024/04/998_harris_complete_web.pdf)).
  It still holds "about 4,500 acres"†, "about 25% of Fairhope"†
  ([the corporation's own questions page](https://www.fairhopesingletax.com/f-a-q-s)). In Arden the deed was
  changed in 1908, "allowing the leaseholder to elect assessors"†, and the rent now "is just enough to cover state
  and county property taxes and to cover a few modest services"† (Harris).
- **A protection that lives only in a company's own rules.** Letchworth's company carried "a limitation of dividend
  of 5 per cent."† "In 1956, there was a takeover bid. This was repelled by the (as we now see) rather
  short-sighted device of altering the memorandum of association of the company to do away with the 5 per cent.
  limit upon the dividend."† By the end of 1960 a buyer held "50.3 per cent. of the voting power"†, freeholds were
  sold, and "one occupier who had been paying a ground rent of £70 a year was asked to pay £5,000 a year"†
  ([Lords, 28 June 1962](https://api.parliament.uk/historic-hansard/lords/1962/jun/28/letchworth-garden-city-corporation-bill);
  [Commons, 20 March 1962](https://api.parliament.uk/historic-hansard/commons/1962/mar/20/letchworth-garden-city-corporation-bill)).
  Parliament put the estate into a public corporation to run it "as an undivided whole"†. A 1967 law then gave
  leaseholders of houses the right to buy their freeholds. Its successor today has an income of £15.2 million a
  year†, £11.6 million of it from property†, on a portfolio of £216.8 million†
  ([2025 report and accounts](https://www.letchworth.com/documents/344/2025_Annual_Report_Final.pdf)).
- **The title itself held** wherever it sat in a statute or a trust deed: Fairhope's and Arden's survived every
  suit against them.

**The parts that look most like a utility**

- **Austria, for buildings.** The law lets an association charge a rent "nicht höher, aber auch nicht niedriger"†
  (not higher, but also not lower) than its costs, counting depreciation† and a return on its own money that as a
  rule may not go over 3.5% ("3,5 vH nicht übersteigen"†)
  ([the limited-profit housing law, §§ 13 and 14](https://www.ris.bka.gv.at/GeltendeFassung.wxe?Abfrage=Bundesnormen&Gesetzesnummer=10011509)).
  The associations house "almost a quarter of all households"†; their shares "may only be sold off at the nominal
  value of the initial investment"†; and "cross-subsidisation between them is not possible"† from one building to
  the next ([Koessl, CIRIEC working paper, 2022](https://www.ciriec.uliege.be/repec/WP22-04.pdf); the author works
  for the associations' federation).
- **Howard's design, 1898.** One charge, the "rate-rent"†, to cover interest, a sinking fund and the town's rates.
  It was a market rent all the same: "raised by competition among the tenants"†
  ([Garden Cities of To-morrow](https://www.gutenberg.org/cache/epub/46134/pg46134.txt)).
- **The Common Ground Trust, proposed in Britain in 2019 and not enacted.** A "publicly-backed but independent
  non-profit"† buys the land under a house and charges a land rent "at, say, 4.5%"† of its value, paid for by
  "government-backed borrowing"† and bonds and held under "a statutory asset lock"†
  ([Land for the Many, chapter 4](https://landforthemany.uk/4-stabilising-the-system-the-common-ground-trust/)).
- **Bonds.** Battery Park City and the Common Ground Trust both raise their money by bonds and repay them from
  what the ground brings in, which is the form "landlords into bondholders" above assumes.

**What it means for the model** (our reading)

1. **The model's charge is the part with no precedent at this scale.** Every public landlord above charges a share
   of land value. The fund charges what it spent: enough to repay its bonds for the land and the swaps, and no
   more. That steps round the commonest undoing, because there is no revaluation to come as a shock.
2. **It does not step round the other one.** The charge is 78% of what the market would take (70% on federal
   land shares). Fairhope and Arden show where such a gap goes when a lease can be sold freely: into the price of
   the lease. So the limit on what a share can be sold for (Jason, 12-09: "housing as a limited equity cooperative
   public utility that you can buy shares in") is what keeps the charge low for the next household, not an extra.
   Austria writes that limit into its law.
3. **Where the title sits matters.** A statute or a trust deed held. A company's articles did not.
4. **Utility practice has a test for the flat rate.** A group of customers should not be charged more than it
   would cost them to supply themselves: the stand-alone cost, "the highest price that a profit-constrained,
   multiproduct monopolist may charge a particular group of customers without giving that group the incentive to
   break away"† ([Pittman, US Department of Justice, 2010](https://www.justice.gov/atr/public/eag/257888.pdf)). In
   the model a city's stand-alone cost is its own fund ("The fund on the cities' own parcels", above):

   | | Its own fund, a household a year | One flat rate ($6,557) | In proportion to all the market would take |
   |---|---|---|---|
   | Virginia Beach | $7,647 | 14% under | 9% over |
   | Suffolk (a guess) | $7,637 | 14% under | 27% under |
   | Chesapeake | $7,164 | 8% under | 2% under |
   | Newport News | $5,697 | 15% over | 35% under |
   | Portsmouth | $5,529 | 19% over | 14% under |
   | Norfolk | $5,381 | 22% over | the same |
   | Hampton (a guess) | $5,134 | 28% over | 10% under |

   - The flat rate asks four cities to pay 15% to 28% more than they would alone. The charge in proportion asks
     one, Virginia Beach, to pay 9% more. Seven accounts ask none, by construction. (Corrected 12-11: this column
     is in proportion to all the market would take, the car saving included. In proportion to ground rent alone,
     the rate Jason chose, Virginia Beach pays 20% more: "The fund's rate", below.)
   - California's water regulator's staff would merge districts under one rate only with "no more than 25% rate
     differences"†, and never "for the express purpose of having one district subsidize another"†. The same
     decision found one rate across districts "generally accepted in eight states"† and allowed one, on "the
     compelling need for rate relief in some of the smaller districts"† and "the demonstrated minimal impact"† on
     the others
     ([California Public Utilities Commission, D.00-06-075, 2000](https://files.cpuc.ca.gov/LegacyCPUCDecisionsAndResolutions/Decisions/Decisions_D9901001_to_D0006092/D0006075_20000622_A9809040.pdf)).
     The cities' own funds are 42% apart among the five with measured values and 49% apart with the two guesses.
   - In a utility's words, then: seven accounts are stand-alone rates, the charge in proportion prices by the
     value of the service, and the flat charge is "postage stamp pricing (one rate regardless of distance)"†
     ([Lazar, Electricity Regulation in the US, 2016](https://sites.duke.edu/nclf/files/2018/07/rap-lazar-electricity-regulation-US-june-20162.pdf)).
   - The sanitation district's one rate
     ([FY2027 rate schedule](https://www.hrsd.com/sites/default/files/assets/HRSDBondsPDFs/RateSchedule/FY27RateSchedule.pdf))
     shows the region already prices one utility flat. Whether that carries over is not shown: we have not
     compared what treating sewage costs from city to city, and ground differs from city to city by the table
     above.

**Not read, or refused**

- Battery Park City's figures are a reader's reading of the authority's finance presentation of April 2026. The
  authority's site refused the reader's next request, so we sent it nothing.
- Arden's assessors' page refused our request. The method in the table is the reader's reading; Arden's history is
  from Harris.
- Not re-read by us: Stockholm's share of its own land and its tariff, Amsterdam's switch of 2016 and 2017, Hong
  Kong's income from premiums, Singapore's housing counts, the Letchworth acts of 1967 and 1995, the laws that cap
  private ground rent (Hawaii, Delaware, Maryland, England), and the law-review literature.
- Not examined: Israel, mainland China, and what has threatened the Austrian system.
- Neither reader found a proposal for a commission to regulate ground rent as it would a utility's rates. Not
  found is not the same as not there.


## The fund's rate: ground rent, and bonds priced against the market (2026-12-11, no page yet, `data/scripts/unsprawl_flows.py`)

We asked Jason which rate the fund should carry. Jason, 12-11: "Ground rent. Bonds should be priced against market
returns so liquidation is less attractive".

Five-floor run only; every page and served file is unchanged. The figures are under `rate` in
`data/output/flows_five.json`. The flat charge of $6,557 stays at the top level of that file for comparison.

**The rate the fund now carries**

- **Shops and offices** pay the market's rent on the trust's commercial ground. That is worth $3.75 billion today,
  7.7% of the fund ("Smaller shops, and landlords into bondholders", above).
- **Households** repay the rest, $45.09 billion, each in proportion to the market's ground rent on the trust's
  residential ground in its city.
- **It comes to 99.85% of that ground rent** (87% on federal land shares). In round terms every household pays the
  market's ground rent for its city's ground and keeps the car saving: about $2,220 a year less than the market
  would take, in every city. That the figure lands so near 100% is a coincidence of this run's numbers.
- **On average** $6,053 a household a year, 73% of what the market would take (66% on federal land shares). The
  flat charge with households carrying the whole fund was $6,557 and 78%.

| | Charge a year | The market's take | Its own fund | Against its own fund | Pays in, less takes out, a year |
|---|---|---|---|---|---|
| Virginia Beach | $8,288 | $10,517 | $6,922 | 20% over | +$235M |
| Chesapeake | $6,481 | $8,707 | $6,542 | 1% under | −$4M |
| Suffolk (a guess) | $4,928 | $7,151 | $7,637 | 35% under | −$22M |
| Norfolk | $4,507 | $6,730 | $4,920 | 8% under | −$38M |
| Portsmouth | $3,844 | $6,065 | $5,236 | 27% under | −$55M |
| Hampton (a guess) | $3,763 | $5,984 | $5,134 | 27% under | −$65M |
| Newport News | $2,546 | $4,766 | $5,481 | 54% under | −$52M |

"Its own fund" is what a household would pay if its city carried its own land, swaps and commercial rent alone.

- **A correction to "Land as a utility", above.** The column there headed "In proportion to ground rent" was in
  proportion to everything the market would take, the car saving included, and left the commercial rent out. On
  ground rent alone, with the commercial rent carried, Virginia Beach pays 20% more than its own fund would cost,
  not 9%, and pays in $235 million a year more than it takes out, not $116 million. The heading there is now fixed.
- **The other reading, for comparison.** The same share of all the market would take, commercial rent carried:
  Virginia Beach $7,690 (11% over its own fund, +$132 million a year), Norfolk $4,921 (the same as its own fund),
  Newport News $3,485.
- **One city out, under this rate.** Without Virginia Beach the other six would pay 119% of their ground rent, not
  99.85%: 19% more each (a Norfolk household $5,376, not $4,507), and still less than the market would take. Without
  any other city the six that remain pay a little less, 97% to 100%. Under the flat charge it ran the other way:
  Virginia Beach's no lowered the six's charge by 11% ("No one city", above).
- **With the fund's rail in** (the rail account of households outside Virginia Beach, "Each city keeps its own",
  above), the fund and its rail together come to 78% of the market's take at the Tide's price and 84% at the
  Virginia Beach extension's, against 73% without rail.

**Bonds priced against the market**

Until now every figure assumed the fund borrows at the public's own real rate, 3.18% (30-year inflation-protected
Treasuries, the last 60 trading days). That is the Treasury's rate. The same fund, with every present value taken
at what the bonds would have to pay:

| Bonds priced against | Real rate | Households pay, of the market's ground rent | Average charge a year | Of the market's take | A household keeps a year | A bond paying only 3.18% would sell for |
|---|---|---|---|---|---|---|
| The public's rate | 3.18% | 100% | $6,053 | 73% | $2,225 | 100 cents on the dollar |
| Aaa corporate bonds | 3.86% | 115% | $6,978 | 84% | $1,292 | 88 cents |
| Baa corporate bonds | 4.32% | 126% | $7,641 | 92% | $622 | 81 cents |
| A 30-year mortgage | 4.95% | 142% | $8,601 | 104% | −$347 | 73 cents |
| What a Norfolk landlord nets | 6.71% | 191% | $11,492 | 140% | −$3,265 | 55 cents |

- **What pricing at the market does.** A bond that pays less than buyers ask sells for less than its face: 88
  cents on the dollar if they ask the Aaa rate, 81 if they ask the Baa rate. A swap paid in such bonds is worth
  that much, not 100%, to an owner who sells. A bond that pays what buyers ask sells at its face, so the swap is
  worth what it says and selling it gains nothing.
- **What it costs.** Each point of real yield adds about $1,390 a year to a household's charge.
- **The ceiling.** At 4.73% real, households pay all that the market would take. Above it the fund costs them more
  than the market does.
- **The fund cannot match what a landlord nets.** At 6.7%, households would pay 40% more than the market takes. A
  landlord's 6.7% comes with vacancies, repairs, a building that wears out and the water. A bond carries none.
- **Our reading of "market returns"**, for Jason to confirm: what the market asks for this bond's own risk, not
  what the property earned. If the bonds rate with the best corporate bonds, that is 3.86%: $6,978 a household a
  year, 84% of the market's take. What they would rate is not established.
- **Rates:** each yield is averaged over the same 60 trading days, less the inflation the market expects (2.23%,
  30-year Treasuries less the inflation-protected ones). Series from the Federal Reserve Bank of St. Louis:
  [DFII30](https://fred.stlouisfed.org/series/DFII30), [DGS30](https://fred.stlouisfed.org/series/DGS30),
  [DAAA](https://fred.stlouisfed.org/series/DAAA), [DBAA](https://fred.stlouisfed.org/series/DBAA),
  [MORTGAGE30US](https://fred.stlouisfed.org/series/MORTGAGE30US).

**A second way to make selling unattractive, which costs households nothing: tax**

Quotes marked † we re-read at the source. Federal law taxes a sale as the payments come in when "at least 1 payment
is to be received after the close of the taxable year"†. But "Receipt of a bond or other evidence of indebtedness which— (A) is payable on demand, or (B) is
readily tradable, shall be treated as receipt of payment"†
([26 U.S.C. § 453](https://www.law.cornell.edu/uscode/text/26/453)). And if such an obligation is "sold, or
otherwise disposed of, gain or loss shall result"†
([§ 453B](https://www.law.cornell.edu/uscode/text/26/453B)). So an owner paid in a bond that does not trade on a
market is taxed on the gain as the bond pays down, and selling it brings the tax due. An owner paid in a traded
bond is taxed at once, as if paid in cash. We have not read how this applies to companies or to very large sales,
and none of it is in the model.

**Limits**

- The rate is by city. A real one would follow each plot's ground rent, which the model does not resolve.
- How much of a home's value is land depends on the assessor (Newport News 16%, Virginia Beach 42%), so the charges
  are also in the file on federal land shares: Virginia Beach $8,024, Newport News $3,778.
- Hampton and Suffolk are guesses, and no commercial rent is counted for them.
- The commercial rent assumes a shop's land value follows it onto the trust's ground. Shops in denser places are
  smaller ("Smaller shops", above), so that may read high.
- Not modelled: tax-exempt bonds, which usually pay less than taxable ones; a state or federal guarantee, which
  would bring the rate toward the public's; a fund where only the swapped owners' bonds are priced at the market;
  and whether a company's swap is paid in bonds at all.
- What happens on ground rent alone, with the date left free and the rent going on after the debt is cleared, is in
  "The fund as a permanent fund", below.

    python3 scripts/fetch_flows.py fred_bonds
    LAYOUT=five python3 scripts/unsprawl_flows.py
    python3 scripts/unsprawl_power.py && python3 reach/rail_cost.py && python3 scripts/veto.py


## The fund as a permanent fund: ground rent after the bonds (2026-12-12, no page yet, `data/scripts/unsprawl_flows.py`)

Jason, 12-12, on pricing the bonds against the market: "Yep, I wanted to price against the bond markets. HOWEVER.
Ground rent would allow the fund to self-capitalize over time. If this is something like a SWF we could grow it with
strategic management, similar to how union pension funds used to carry local weight before the S&L crash".

The section above fixed the date (the last bond repaid about 2084) and let the charge move: at the Aaa price households
paid 115% of the market's ground rent. This one fixes the charge and lets the date move. Households pay the market's
ground rent on the trust's residential ground and no more, commercial ground pays the market's rent, the bonds cost what
the bond market asks, and the rent goes on after the debt is cleared. The debt is followed year by year from mid-2026:
interest at the bond's real rate, plus the swaps as they are paid, less the rent as it comes in. Five-floor layout,
real 2022 dollars, `rate.permanent_fund` in `data/output/flows_five.json`. The run first reproduces the known fund
(the same $48.84 billion of uses and the same rent to 2084 at the Treasury's rate) before anything is read off.

**What goes out and what comes in.**

- The fund spends $62.8 billion over 27.5 years: $4.3 billion for the new city's land at the start and $58.5 billion in
  swaps for homes on ground given back (their sum before discounting; $48.84 billion in present value).
- Ground rent is $289 million a year at the start and $2.88 billion a year once the move is done in 2054: $2.68 billion
  from households ($6,128 a household on trust ground) and $204 million from commercial ground.
- $2.60 billion of that $2.88 billion is ground rent that moves in with the people. This is the model's premise, not a
  finding: households pay for ground in the new city what the market takes for the ground they leave, at the landlord's
  net yield of 6.71% of land value.

**What the venture returns.** On ground rent alone, held level for ever, the rent just repays the land and the swaps at
a real rate of **4.04%** a year (about 6.3% before inflation, at the 2.23% the market expects). Bonds cheaper than that,
the debt is cleared in the end. Dearer, the interest outruns the rent and the debt grows without end.

| Bonds priced against | Real rate | Debt at its peak | Rent over interest then | Owed in 2084 | Cleared |
|---|---|---|---|---|---|
| The Treasury's rate | 3.18% | $57.8 billion in 2050 | 1.36 | nothing | 2084 |
| Aaa corporate bonds | 3.86% | $68.0 billion in 2053 | 1.07 | $52.8 billion | 2116 |
| Baa corporate bonds | 4.32% | none: it keeps growing | under 1 | $105.7 billion | never |
| A 30-year mortgage | 4.95% | none | under 1 | $209.7 billion | never |
| What a landlord nets | 6.71% | none | under 1 | $834 billion | never |

- **So ground rent does capitalize the fund, late and on a thin margin.** At the Aaa price the venture's 4.04% sits 0.18
  of a point above the bonds' 3.86%. The debt peaks above what the fund spent, the rent covers the interest 1.07 times
  at the peak, and the bonds issued to 2054 fall due by 2084 with $52.8 billion still owed, so the fund would have to
  borrow again to repay them. It is clear in 2116, ninety years on. At the Baa price it is never clear.
- **Before the debt is cleared there is nothing to manage but the debt.** Every dollar of rent that does not go to
  interest retires bonds, which earns the fund the bond's own rate with no risk. A portfolio held beside the debt would
  be a bet with borrowed money. (Our reading.)
- **The land covers the debt long before the rent clears it.** The trust's ground after the move is worth $43.0 billion
  at today's values. That exceeds the debt from 2064 at the Treasury's rate and from 2094 at the Aaa price.

**Three dials, at the Aaa price.**

| Households pay, of the market's ground rent | Cleared | Rent over interest at the peak |
|---|---|---|
| 100% | 2116 | 1.07 |
| 105% | 2100 | 1.12 |
| 110% | 2091 | 1.18 |
| 115% (the rate carried above) | 2084 | 1.25 |

- **The charge.** Each 5% of ground rent is about $300 a household a year out of the $2,216 car saving. The first 5%
  brings the date in by 16 years, the second by 9, the third by 7. If households paid all the market would take, the
  venture would return 5.25%.
- **The rent's own growth.** The model holds ground rent level. If it rose half a point a year faster than prices the
  venture would return 4.66%; at a point, 5.29%. This is the assumption the result leans on most, and we have no
  measured figure for it here.
- **The bonds' price.** Each tenth of a point matters at this margin. Whether the fund's bonds could be tax-exempt, as
  the sanitation district's are, and who stands behind them, is not settled, and we have no current series for long
  tax-exempt yields, so that case is not in the table. A rent that covers interest 1.07 times is thin for a bond
  secured on rent alone (our reading; we have not read a rating agency's criteria).
- **Coverage before the peak** is lower than at it: on ground rent the rent falls below the interest from 2028 to
  2051. The year-by-year figures, and what the region's utilities promise their own bondholders, are in "Actors and the
  path", below.

**After the debt is cleared.** The rent is $2.88 billion a year, for as long as the trust holds the ground. For scale:
it is more than the seven cities collect in real estate tax ($1.81 billion in the model's year) and six times what the
new bus network costs to run ($472 million). What becomes of it is a choice the model does not make:

- **Stop charging.** Every household on trust ground keeps $6,128 a year. Canberra did this in 1970 ("Land as a
  utility", above). Our reading: a rent no longer charged becomes part of what a lease sells for, so the gain goes to
  whoever holds a lease that day and the next household pays it in the price.
- **Spend it each year**, on what the region decides.
- **Keep it.** Kept at the Treasury's real rate it is $110 billion 25 years after the debt is cleared: $61 billion by
  2100 if the bonds priced at the Treasury's rate, and $35 billion by 2126 at the Aaa price. The land is besides.

**A household's numbers** (Jason, 12-12: "Show me the numbers comparison for a household!"; `rate.permanent_fund.a_household`).
A household on the trust's ground, a year, once the move is done in 2054. Bonds at the Aaa price.

| | Pays for its ground | Keeps of the $2,216 car saving | Until |
|---|---|---|---|
| Today (the model's premise) | $6,128 to a landowner, and $2,216 on the car | nothing: it is spent on the car | |
| The market, after the move | $8,344 to a landowner | nothing: it is bid into the rent | for ever |
| The trust, at ground rent | $6,128 | $2,216 | 2116 |
| The trust, at 115% of ground rent | $7,063 | $1,280 | 2084 |

- **The faster road costs a household $935 a year more and ends 32 years sooner.** Over a 30-year stay: $250,308 to
  the market, $183,837 to the trust at ground rent, $211,895 at 115%.
- **The difference is interest.** Until the debt is cleared the fund takes in $221.9 billion at ground rent, of which
  $159.1 billion is interest. At 115% it takes in $148.5 billion, of which $85.7 billion is interest. The slower road
  pays bondholders $73 billion more.
- **For the same ground from 2054 to 2116:** $378,827 at ground rent all the way. At 115% and then nothing, $211,930.
  At 115% and then ground rent to the region, $406,889, of which $194,959 goes to the region and not to bondholders.
- **Once the debt is cleared:** stop charging, and the household keeps $8,344 a year against the market ($6,128 of it
  ground rent). Spend it, and the region has $6,594 a year for each household on trust ground (the shops' rent is in
  it). Keep it, and after 25 years the fund holds $251,818 for each.

By city, a year, once the move is done:

| | The market takes | The trust, at ground rent | The trust, at 115% | Kept at ground rent / at 115% |
|---|---|---|---|---|
| Virginia Beach | $10,720 | $8,505 | $9,803 | $2,216 / $918 |
| Chesapeake | $8,842 | $6,627 | $7,638 | $2,216 / $1,204 |
| Suffolk (a guess) | $7,121 | $4,905 | $5,654 | $2,216 / $1,467 |
| Norfolk | $6,629 | $4,413 | $5,087 | $2,216 / $1,542 |
| Portsmouth | $6,085 | $3,869 | $4,460 | $2,216 / $1,625 |
| Hampton (a guess) | $5,858 | $3,643 | $4,199 | $2,216 / $1,660 |
| Newport News | $4,780 | $2,564 | $2,956 | $2,216 / $1,824 |

These are the year's figures once the move is done, so they sit within 3.3% of the carried table's above, which
averages over the years of the move (Virginia Beach $8,505 here, $8,301 there before its 0.9985). The car saving is one
figure for the region; a household that drops no car keeps none of it and pays the same ground rent. "Today" is the
premise, not a measurement: the ground rent a household pays moves with it.

**Land-fed permanent funds, read at source.** A † marks a quote re-read by us at the linked source.

- **Virginia has one in its constitution.** "The General Assembly shall set apart as a permanent and perpetual school
  fund the present Literary Fund; the proceeds of all public lands donated by Congress for free public school purposes,
  of all escheated property, of all waste and unappropriated lands"† and more
  ([Article VIII, Section 8](https://law.lis.virginia.gov/constitution/article8/section8/)). The same section shows how
  such a fund stops growing: "so long as the principal of the Fund totals as much as eighty million dollars, the General
  Assembly may set aside all or any part of additional moneys received into its principal for public school purposes,
  including the teachers retirement fund."† And how it may borrow: "against assets of the Literary Fund as collateral,
  such borrowing not to involve the full faith and credit of the Commonwealth."†
- **New Mexico's is the large one**: the Land Grant Permanent Fund stood at $38.0 billion at the end of 2025† ([Legislative
  Finance Committee, quarterly investment report](https://www.nmlegis.gov/Entity/LFC/Documents/Agency_Report_Cards/LFC%20Quarterly%20Investment%20Report%20-%20pd%20end%20December%2031,%202025.pdf)).
  Its rule is to save what runs out and spend what renews: "Revenues from nonrenewable use of the trust lands, such as
  the royalties from oil and natural gas extraction and income from other activities that deplete the resource, are
  deposited into the land grant permanent fund"†, while "Revenue from renewable resource uses, such as grazing,
  commercial leases, and bonuses paid to acquire oil and gas leases, are distributed"† to the beneficiaries ([Finance
  Facts: State Trust Land](https://www.nmlegis.gov/Entity/LFC/Documents/Finance_Facts/finance%20facts%20state%20trust%20land.pdf)).
- **What that means here (our reading).** Ground rent renews. By New Mexico's rule it would be spent each year, and the
  land itself is the endowment. The reasons to keep some anyway are the ones Jason gives, and one more: part of this
  ground can be lost to the sea, which makes it a resource that runs out.

**Jason's comparison, checked at source.**

- **Union pension money did build at home.** "In 1964, then AFL-CIO President George Meany started a pension investment
  program that put money into the construction of affordable housing in America's inner cities"† ([Christian Science
  Monitor, 9 April 1993](https://www.csmonitor.com/1993/0409/09083.html), which gives the federation's own count of
  20,000 jobs and 30,000 housing units over 30 years). Its successor still makes the local benefit a condition of the
  loan, not a discount on it: "union labor is required for all on-site construction work"† ([AFL-CIO Housing Investment
  Trust](https://www.aflcio-hit.com/?p=13)).
- **Public funds did too, on a small share of their money.** By 1992, 50 of 119 large public plans answering a survey
  "had invested a total of $19.8 billion (or 2.4 percent of all respondents' assets)"† in such investments
  ([GAO/PEMD-95-13, 1995](https://www.govinfo.gov/content/pkg/GAOREPORTS-PEMD-95-13/html/GAOREPORTS-PEMD-95-13.htm)).
- **The savings-and-loan crash did burn a fund that lent at home.** Kansas's public employees' fund had, by 1991,
  "losses of about $122 million" on private placements, "including a fiscal year 1991 loss of about $65 million invested
  in a savings and loan"† (GAO, the same report; the state's auditors name it as Home Savings Association†,
  [Legislative Post Audit, December 1991](https://www.kslpa.gov/wp-content/uploads/2019/08/r-92-40.pdf)). The thrifts were
  themselves the local lenders: "Over the 1986–1995 period, 1,043 thrifts with total assets of over $500 billion
  failed"† ([Curry and Shibut, FDIC Banking Review, 2000](https://www.fdic.gov/analysis/archived-research/banking-review/br2000v13n2.pdf)).
- **What we could not confirm** is that the crash is what ended union funds' local investing. The one union fund we read
  about lost control of its investments earlier and for another reason: the Labor Department's investigation of the
  Teamsters' Central States fund "narrowly focused on the Fund's real estate and collateral loans"†, and "Even after
  appointing independent investment managers, the Fund's trustees tried to reassert control"† ([GAO HRD-82-13, 1982, as
  summarized here](https://gao.justia.com/department-of-justice/1982/4/investigation-to-reform-teamsters-central-states-pension-fund-found-inadequate-hrd-82-13)).
  We did not read the 1974 pension law's prudence rule for this, or a history that weighs the causes.
- **What the cases have in common (our reading).** The losses came from one fund putting a great deal into one borrower
  at home, or lending to its own trustees' circle. The fund that lasted bought insured, market-rate paper and attached
  its condition to the work. For the trust that points to local weight through what it buys, whom it hires and whose
  bonds it retires, and to rules on concentration and self-dealing written before there is a balance to invest.

**Where the local weight is already (our reading).** The fund pays $58.5 billion to the region's owners over 27.5 years,
about $2.1 billion a year, before it has a dollar to invest. And if a swap is paid in the fund's own bonds ("Smaller
shops, and landlords into bondholders", above), the interest, $2.6 billion a year at the peak at the Aaa price, is paid
to people here. Who holds the bonds decides whether the interest leaves the region.

**Limits.**

- Ground rent is the model's 6.71% of today's land values, held level, and collected in full every year for ever. No
  vacancy, no arrears, no running cost for the trust, no land lost to the sea after the move.
- The Aaa case is a price, not a rating. Nothing here says the fund's bonds would earn it.
- Hampton's and Suffolk's values are estimates, and no commercial rent is counted for them.
- "Holds" is rent kept at the Treasury's real rate (3.18%). A fund that took more risk could earn more or lose.
- No building cost is in the fund. The trust buys ground and swaps homes; it does not build.
- Not read: Alaska's permanent fund (its state site did not answer), Texas's school fund, and Singapore's and Hong
  Kong's treatment of land proceeds as reserves.

Run: `LAYOUT=five python3 scripts/unsprawl_flows.py` (from `data/`). It adds `climate_fund_region.rate.permanent_fund`
to `data/output/flows_five.json` and changes no other value. The four-floor `flows.json` and every served file are
unchanged.

## Actors and the path: whose yes each step needs (2026-12-12, no page yet, `data/scripts/actors.py`)

Jason: "All of these options that we've framed as policy are actually going to be complex negotiations. Let's set up an
actor model for the current economy and consider what it would take to get here, step by step; the process will inform
the destination".

A first version. It makes no new layout and moves no number above. It reads the five-floor money model, the cities'
parcels by owner type, how long households have stayed, and six years of building permits. Of each step it asks who can
say no, what they hold today, and what they could hold out for. Owner shares cover the four cities whose rolls we could
type by owner (Virginia Beach, Norfolk, Newport News, Portsmouth). A quote marked † was re-read by us at the linked
source.

**The cast.**

| Actor | How many, and what they hold |
|---|---|
| Households in the model's frame | 442,134 |
| Owners | 264,013 households, in homes worth $100.4 billion; 194,185 of them carry a mortgage |
| Renters | 178,121 households, paying $3.10 billion a year |
| Homes on ground given back | 389,749, worth $116.2 billion today, $37.1 billion of it land |
| The new city's ground | 46,726 households on it today, 437,304 after; 390,578 move onto it |
| The seven cities | $1.81 billion a year in real estate tax |
| Builders | 4,319 homes permitted a year, 2019 to 2024; 1,725 of them in buildings of five homes or more |
| Bond buyers | $62.8 billion to lend over the move ("The fund as a permanent fund", above) |

**Step 1. The new city's ground.** The fund's sums assume it buys this ground at today's value.

- **What it is worth.** $4.30 billion today. Once the people have moved it earns $2.88 billion a year, which makes it
  worth $43.0 billion at the landlord's yield, ten times today's, and $57.4 billion if the car saving is bid into rent as
  well. That gain is the model's premise (ground rent moves in with the people), not a finding. The finding is who is
  placed to keep it.
- **Who holds it.** Of $3.11 billion of it in the four cities: individuals and family trusts 50%, companies 39%, public
  bodies 8%, nonprofits and institutions 3%.
- **The most the fund can pay** and still clear its debt on ground rent: $6.68 billion at the Aaa price, 1.55 times
  today's, which is 6% of the gain. At the Treasury's rate, $18.9 billion, 4.4 times today's, 38% of the gain. If it pays
  twice today's price the venture returns 3.73% in place of 4.04%; at three times, 3.47%; at five, 3.07%; at ten, 2.42%.
- **What it is worth to an owner who believes the plan.** If the people come and the owner keeps the rent, $22.0
  billion at the owner's own yield, 5.1 times today's. An owner who puts odds *b* on the plan asks today's price plus
  *b* of the difference. The fund can pay that while *b* is under 13% at the Aaa price, or under 83% at the
  Treasury's rate.
- **Whether it can be taken.** Virginia's constitution: "a taking or damaging of private property is not for public use
  if the primary use is for private gain, private benefit, private enterprise, increasing jobs, increasing tax revenue,
  or economic development, except for the elimination of a public nuisance existing on the property. The condemnor
  bears the burden of proving that the use is public, without a presumption that it is."† And: "Just compensation shall
  be no less than the value of the property taken, lost profits and lost access, and damages to the residue caused by
  the taking."† ([Article I, Section 11](https://law.lis.virginia.gov/constitution/article1/section11/)). Whether a
  trust that leases ground to households and shops is a public use under this section is a lawyer's question, and we
  have not asked one.

**Step 2. The builders.** The move needs 14,203 homes a year for 27.5 years. That is 3.3 times what the seven cities
permitted a year from 2019 to 2024, and 8.2 times what they permitted in buildings of five homes or more.

| If the region builds at | Homes a year | The move is done in | The venture returns | Cleared at the Aaa price | At the Treasury's rate |
|---|---|---|---|---|---|
| today's pace | 4,319 | 2117 | 3.58% | never | 2122 |
| twice today's | 8,638 | 2072 | 3.84% | never | 2096 |
| 3.3 times (the model) | 14,203 | 2054 | 4.04% | 2116 | 2084 |
| five times | 21,594 | 2045 | 4.18% | 2098 | 2077 |

The fund holds no building cost. Who builds and finances the new city's buildings is not in the model.

For scale: at the five-floor price in "What a floor costs", above ($238,000 to $243,000 a home, on a national-average
basis), the move is about $3.4 billion of building a year. The region's largest bank by deposits ("TowneBank had a
31.73% share of deposits in Hampton Roads and was the only community bank with a share greater than 5%"†,
[annual report for 2025](https://s201.q4cdn.com/520199522/files/doc_financials/2025/q4/TOWN-2025-12-31-10K-FINAL.pdf)) held $1.41 billion of construction and land development loans and $0.87 billion of
multi-family loans at 30 September 2026, across Virginia and North Carolina ([quarterly report](https://s201.q4cdn.com/520199522/files/content_files/TOWN-09-30-2026-10Q.pdf)). A year of the
move's building is 2.4 times that bank's whole construction book.

**Step 3. A rented home on ground given back.** Per dollar of its value today, at the landlord's own yield:

| | Worth to its owner |
|---|---|
| No plan | 1.00 |
| The plan is believed, and there is no swap (the tenant leaves and nobody follows) | 0.54 |
| Under the model's swap (today's value, falling over the term, paid when the tenant leaves) | 0.84 |

- **What the swap is.** It is worth 0.29 of the home's value to its owner. On our estimate of $24.5 billion of rented
  homes on ground given back, that is about $7.2 billion. It costs the fund 0.38 in present value at the Treasury's
  rate, 0.36 at the Aaa price.
- **There is room for an earlier deal.** If the fund bought the home at the start and collected the rent until the
  tenant left, the rent would be worth 0.70 to it at the Treasury's rate (0.67 at the Aaa price), because its money is
  cheaper than the landlord's. Bought at today's full value, the home would cost the fund 0.30 net (0.33), less than the
  rule costs it, and the owner would get 1.00 in place of 0.84. Any price between 0.84 and about 1.03 leaves both better
  off than the rule. The fund would hold and let those homes until the move reaches them.
- **Who holds the ground given back.** Of $101.8 billion of value in the four cities: individuals and family trusts
  72%, companies 22%, public bodies 5%, nonprofits and institutions 1%.

**Step 4. Owners who live in their homes, and their lenders.** The swap happens when a household moves, and moves are
paced by new homes ("the order is a queue, not a race", above). Between 79% and 88% of households in the six cities
with a count moved into their present home in the last 25 years; 23% to 34% of owners moved in since 2020
(`data/scripts/acs_turnover.py`). What the trust is worth to an owner, a landlord and a renter in Norfolk is in "Whose
city grows", above (+$33,000, -$74,000 a unit and +$107,000). Of the frame's owners, 194,185 carry a mortgage. We have no balances, so what lenders hold on ground given back is not
measured. The region's largest bank sells most of the mortgages it makes: "Mortgage loans are originated and sold
principally in the secondary market through purchase commitments from investors."† ([annual report for 2025](https://s201.q4cdn.com/520199522/files/doc_financials/2025/q4/TOWN-2025-12-31-10K-FINAL.pdf))
It held $2.29 billion of one-to-four-family loans and $0.70 billion of home equity lines at 30 September 2026, in two
states, against $100.4 billion of owner-occupied homes in the model's frame. Our reading: most of the lenders on
ground given back are investors outside the region.

**Step 5. The cities.**

- **Acting together.** "Any power, privilege or authority exercised or capable of exercise by any political
  subdivision of this Commonwealth may be exercised and enjoyed jointly with any other political subdivision"†, and
  "Localities shall approve such agreements by ordinance."†
  ([Code of Virginia § 15.2-1300](https://law.lis.virginia.gov/vacode/title15.2/chapter13/section15.2-1300/))
- **The tax base.** The cities collect $1.81 billion a year in real estate tax. Ground the trust holds would be exempt
  to the trust, and the code taxes the leaseholder: "All leasehold interests in real property that is exempt from
  assessment for taxation from the owner shall be assessed for local taxation to the lessee. If the remaining term of
  the lease is 50 years or more, or the lease permits the lessee to acquire the real property for a nominal sum at the
  completion of the term, such leasehold interest shall be assessed as if the lessee were the owner."†
  ([§ 58.1-3203](https://law.lis.virginia.gov/vacode/title58.1/chapter32/section58.1-3203/)) Our reading: with leases of
  fifty years or more, the cities' base need not leave with the title.
- **What each city could hold out for** is the stand-alone test in "The fund's rate", above.

**Step 6. The bond buyers.** This corrects how the section above reads. Its "rent over interest" (1.07 on ground rent,
1.25 at 115%) is at the debt's peak. The lowest comes two decades earlier, while the fund is still borrowing to pay
swaps and the rent has not yet moved in.

| Households pay, of ground rent | Rent over interest at the start | Lowest | Rent is below the interest | Interest borrowed meanwhile | Above 1.2 for good from | Cleared |
|---|---|---|---|---|---|---|
| 100% | 1.73 | 0.79 in 2036 | 2028 to 2051 | $5.5 billion | 2069 | 2116 |
| 105% | 1.80 | 0.84 in 2036 | 2029 to 2048 | $3.5 billion | 2054 | 2100 |
| 110% | 1.88 | 0.88 in 2035 | 2029 to 2045 | $1.9 billion | 2052 | 2091 |
| 115% | 1.95 | 0.93 in 2035 | 2030 to 2042 | $0.8 billion | 2049 | 2084 |
| 125% | 2.09 | 1.02 in 2035 | never | none | 2045 | 2076 |
| 136% (all the market would take) | 2.25 | 1.12 in 2034 | never | none | 2040 | 2070 |
| 100%, at the Treasury's rate | 2.10 | 1.00 in 2035 | never | none | 2046 | 2084 |

- **What the region's utilities promise their bondholders.** The sanitation district: "HRSD’s Trust Agreement requires
  Debt Service Coverage, which is determined by dividing the Income Available for Debt Service by the Maximum Annual
  Debt Service, to not be less than 1.2 times."† Its own policy asks 1.4 times.
  ([FY2026 budget](https://prd-hrsd.virginiainteractive.org/sites/default/files/assets/Documents/pdfs/finance/Budget/FY2026AnnualBudget.pdf))
  Virginia Beach's water and sewer bonds: "The rate covenant requires 1.15x coverage, which the system has
  historically well exceeded."†
  ([Moody's, 18 May 2026](https://s3.us-east-1.amazonaws.com/virginia-beach-departments-docs/finance/DebtMgmt/Moodys/Moodys-Credit-Opinion-VB-2026-WS-May-18-2026.pdf))
  Those are income over debt service, principal included. Ours is rent over interest alone, so the same number here is
  the easier test.
- **In cash it is harder still.** The model's rates are real, so its bonds behave like inflation-indexed ones:
  interest at the real rate on a balance that keeps pace with prices. An ordinary fixed-rate bond at the Aaa price pays
  6.09% in cash, and cash coverage is ours times 0.63. On ground rent that is 0.50 at the lowest and 0.68 at the peak.
  For cash to cover the interest every year, households would pay 182% of ground rent. The market itself would take
  136%.
- **The money is not in the region's banks.** The largest held $22.2 billion of assets at 30 September 2026, $0.59
  billion of it in municipal securities ([quarterly report](https://s201.q4cdn.com/520199522/files/content_files/TOWN-09-30-2026-10Q.pdf)). The fund's debt at its peak is $68.0 billion, three
  times that bank's whole balance sheet.
- **So these are not ordinary revenue bonds** (our reading). During the move the fund needs debt that accrues, or is
  indexed, and a holder willing to wait about twenty years for rent to catch up with interest. The owners taking swaps
  are owed $58.5 billion over the same years.

**What others have done at these steps.** A reader's report, with the quotes marked † re-read by us at the linked
source. Where we could not reach the source we say so.

- **Owners paid in land, not money (Japan's land readjustment).** Owners pool their lots and each gets back a smaller,
  serviced one; the land given up makes the streets and is sold to pay for the works. An owners' association can bind
  the rest: "agreement of two-thirds of the land owners and two-thirds of the land lease holders is required"†, though
  "local governments as approvers generally suggest to collect the agreement of 80–90 percent"†, and "Public
  implementers are not required to collect agreement from land right holders."† It has made "approximately 3,700 km2,
  occupying 30 percent of the total urban area in the whole country"†. In subsidised projects "more than 50 percent of
  the total of land value increase must be recouped into the project revenue through the sales of reserve lands."†
  ([World Bank case study](https://documents1.worldbank.org/curated/en/481571569562840686/pdf/Land-Readjustment-in-Japan-Case-Study.pdf),
  which describes the law; the statute's own site refused the reader, so we have not read it.)
- **The same, ordered by the town (Germany).** The reader read the building code's sections 46, 55 and 58: the
  municipality orders a readjustment on its own responsibility with no owners' vote, land for streets and green comes
  off the top, the land contribution is capped at 30% on ground serviced for the first time and 10% elsewhere, and gain
  beyond that is settled in money. The statute's site did not answer us, so this is the reader's reading.
- **The price fixed at a date before the plan (France).** A zone d'aménagement différé gives a public body first
  refusal on every sale inside it, so as "d'éviter que l'annonce de ce projet ne provoque une envolée des prix"† (to
  keep the project's announcement from sending prices up;
  [Cerema](https://outil2amenagement.cerema.fr/outils/la-zone-damenagement-differe-zad-et-droit-preemption-associe)).
  It lasts "six ans renouvelables"†, and land in it is valued as at the zone's publication or, "dans tous les cas"† (in
  every case), the date of its last renewal, whether it comes by "l'exercice du
  droit de préemption, de délaissement ou une expropriation"† (first refusal, the owner's own demand to be bought, or
  expropriation). So the price is held for six years at a time, not for good.
  ([Ministerial answer, 15 May 2012](https://questions.assemblee-nationale.fr/dyn/13/questions/QANR5L13QE123350.pdf).
  The code's own site refused the reader, and we have not checked for changes since 2020.) First refusal is used on
  few sales: "de l'ordre de 1 % des déclarations d'intention d'aliéner"† (about 1% of notified sales;
  [Conseil d'État, 2008](https://conseil-etat.fr/content/download/161688/file/droit_preemption_%202008.pdf)).
- **Virginia has that rule already, for takings.** Whoever sets compensation "may not consider any increase or decrease
  in the fair market value of the property caused by the public use for which the property is being acquired, or by
  the likelihood that the property would be acquired for such public use"†
  ([Code of Virginia § 25.1-230](https://law.lis.virginia.gov/vacode/title25.1/chapter2/section25.1-230/)). It applies
  only where the ground can be taken at all, which is Step 1's open question, and we read no court's ruling on how far
  "the public use" reaches for a plan of many parcels over decades.
- **Voluntary buyouts are slow with federal money and fast with local.** A federally funded purchase "typically takes
  at least 2 to 3 years, and can take longer"†; Charlotte-Mecklenburg's own programme "can fund and conduct
  acquisitions in 2 to 4 months"†. Owners drop out: "the average project acquired 21 percent fewer properties than were
  initially proposed"†, and that is of owners who had volunteered.
  ([GAO-22-106037](https://www.gao.gov/assets/d22106037.pdf)) A study of 43,633 federal buyouts puts the median at 5.3
  years from the disaster to the project's close (Mach and others, *Science Advances*, 2019; the reader's reading, since
  the journal's host put a challenge page in front of us).
- **Where neighbours asked together, nearly all came.** After the 2012 storm, on Staten Island, "one organizer asked if
  residents would support a buyout program"†, and "In Oakwood Beach, 99 percent of residents have submitted
  applications for the buyout program"†. The same report calls it "a rather unique case"†.
  ([Lincoln Institute, 2016](https://www.lincolninst.edu/sites/default/files/pubfiles/buy-in-for-buyouts-full.pdf))
- **Not found:** any study of what houses sell for between an area's being named for buyout and its being bought, and
  any count of how often Washington's or Montgomery County's first-refusal rights on rental buildings are used. Both
  places match the outside buyer's price, by the reader's reading of their rules.

**Step 1, played four ways** (`step_1_played` in the output). Jason, asked who was missing from the cast:
"Developers!" A developer is the landowner's other buyer, so step 1 is an auction and the fund is one bidder in it.
Four ways to hold the new city's ground, each put to the same two tests: does rent still clear the fund's debt, and is
the owner no worse off than today?

*What a rival buyer is bidding for.* Someone who buys this ground at today's price, keeps the rent and pays no swaps
earns 18.5% a year above inflation if the move happens. At 1.5 times today's price it is 14.4%, at twice 12.1%, at
three times 9.4%. Only at 5.1 times does it fall to a landlord's ordinary 6.7%.

*The fund's room is thinner than the ceiling showed.* Today's rent on this ground, $289M a year, is worth $7.48B to a
fund borrowing at the Aaa price, against the $4.30B the ground costs. That $3.18B is more than the fund's whole room
($2.38B). So at the Aaa price the rent that moves in with the people does not by itself pay for the swaps. It falls
$0.80B short, and the fund clears only because it also borrows at 3.9% to buy rent that yields 6.7%. At the
Treasury's rate the gain alone leaves $9.87B.

| Households pay (bonds at the Aaa price) | Buy: the most the fund can pay | Odds a seller or rival can put on the plan | Ground the fund must hold, at today's price | Shares: rent the fund can give up | Share that keeps an owner whole | A charge: part of the gain it must take |
|---|---|---|---|---|---|---|
| Ground rent | 1.55 times today's | 13.5% | 95% | 13.7% | 19.6% | 102% |
| 115% of it | 3.16 times | 45% | 82% | 24.3% | 17.2% | 89% |
| 125% of it | 4.18 times | 60% | 76% | 29.9% | 15.9% | 83% |
| All the market would take (136%) | 5.35 times | 75% | 69% | 35.3% | 14.7% | 76% |
| Ground rent, at the Treasury's rate | 4.41 times | 83% | 75% | 29.8% | 19.6% | 82% |

- **Buy.** On ground rent at the Aaa price the fund has to hold 95% of the ground, bought at today's price, for rent
  to clear the debt. Individuals and family trusts hold 50% of it and companies 39%, so neither can be left out. At
  125% the fund still needs three quarters.
- **Land for a bond that pays today's rent.** Jason, earlier: "the opportunity for investors is to move from landlords
  to bondholders". A bond with a face of 1.74 times today's price, indexed and at the Aaa rate, pays an owner exactly
  what the land nets today. The fund can afford that for all of the ground if households pay 101.8% of ground rent.
  At its ceiling on ground rent alone (1.55 times) the bond pays 89% of today's net rent. The owner's income stays and
  the rise goes to the trust.
- **Shares.** Owners put their land in and keep a share of the rent. The same rent is worth 2.2 times as much to the
  fund as to a landlord ($48.9B at the Aaa price, $22.0B at 6.7%), so a share that leaves owners no worse off costs
  the fund 2.23 times today's price. On ground rent at the Aaa price there is no deal: the fund can give up 13.7% of
  the rent and owners need 19.6%. At 115% there is one. What shares buy is a price that does not rise with belief: if
  land put in comes back when the plan does not go ahead, the least share is the same at any odds. Shares cost the
  fund less than cash once owners put the plan's odds above about 30% (23% at 125%). They are harder on the bond
  buyers. With owners keeping 19.6% and households paying 125%, rent is below interest from 2032 to 2045 (lowest 0.92)
  and the debt clears in 2091. Bought at today's price at the same rate, rent never falls below interest and the debt
  clears in 2076.
- **A charge on the gain.** Owners keep the ground and a charge takes part of the rent above today's. To pay for the
  swaps it would have to take 102% of that gain on ground rent at the Aaa price, so it cannot; 82% at the Treasury's
  rate; 76% with the market's full take as the base. Virginia has a body of this kind. "The owner or owners of at
  least 51 percent of the land area or assessed value of land in any tract" may petition for a community development
  authority († [§ 15.2-5153](https://law.lis.virginia.gov/vacode/title15.2/chapter51/section15.2-5153/)). Its special
  tax is capped: "Unless requested by every property owner within the proposed district, the rate of the special tax
  shall not be more than $.25 per $100 of the assessed fair market value" (†
  [§ 15.2-5158](https://law.lis.virginia.gov/vacode/title15.2/chapter51/section15.2-5158/)). On land that is 3.7% of
  ground rent: $107M a year on the new city's ground after the move, $370M with the buildings, against $2.60B a year
  of rent that moves in.
- **The zoning.** The $38.7B gain exists only where a city allows the new city's height. Under Virginia's conditional
  zoning an owner may proffer conditions, but "the conditions shall not include a cash contribution to the locality"
  and "no condition shall be proffered that is not related to the physical development or physical operation of the
  property" († [§ 15.2-2297](https://law.lis.virginia.gov/vacode/title15.2/chapter22/section15.2-2297/)). For new
  housing a proffer "shall be deemed unreasonable unless" it "addresses an impact that is specifically attributable
  to a proposed new residential development" (†
  [§ 15.2-2303.4](https://law.lis.virginia.gov/vacode/title15.2/chapter22/section15.2-2303.4/)), with an exception
  for small-area plans around mass transit that allow a floor area ratio of 3.0. Our reading, not a lawyer's: a city
  cannot make the height depend on the ground going into the trust. § 15.2-2298 allows more in fast-growing
  localities, and we have not checked which section each of the seven cities uses.
- **Lease to builders.** Under a home in the new city the land is worth $98,300 after the move, against about
  $240,000 of building: 29% of the two. On leased ground the builders finance $3.41B of building a year and not the
  $1.40B of land under it.
- **The public's head start** is 8.0% of the ground by value in the four cities with owner types (20% in Norfolk),
  $0.34B at that share of all of it.

Our reading. Every play opens as households pay more than ground rent, up to the 136% the market would take. So the
room for owners and rival buyers comes out of the household's discount, and the bond buyers' rate sets how much there
is to divide. A rival who wins the ground takes the rent the swaps were to be paid from, and the model has no other
payer for them. The bond that pays today's rent is the one offer that fits on about ground rent.

**Landholders by position** (`data/scripts/owner_positions.py`, `data/output/owner_positions.json`). Jason, on
matching a short list of named companies against the owner records: "Use these as examples to build the model not as
ground truth". That matching was done privately and none of it is in this repo. What the examples showed is that
companies differ by where they sit. One that reuses old buildings holds the new city's ground. A suburban apartment
owner holds ground the plan gives back. A tract builder holds almost nothing. So position is measured here for every
owner in the four cities that share both owners and values (Virginia Beach, Norfolk, Newport News, Portsmouth),
without names: `fetch_parcels_region.py owners` writes a one-way key for each parcel's owner name and, for companies,
for where the owner's mail goes, salted with random bytes that are thrown away when the run ends. Parcels with the
same name or the same company mailing address count as one owner (16,914 company names become 13,895 owners).

| | Owners | Land on the new city's ground | Value on ground given back |
|---|---|---|---|
| Companies on the new city's ground only | 1,199 | $0.64B | |
| Companies on both | 816 | $0.58B | $5.08B |
| Companies on ground given back only | 8,008 | | $16.86B |
| Companies on neither | 3,872 | | |
| People and family trusts, new city only | 14,385 | $1.41B | |
| People and family trusts, both | 1,267 | $0.16B | $0.85B |
| People and family trusts, given back only | 179,572 | | $72.62B |

- **Companies are mostly on the swap's side.** They hold $21.9B on ground given back and $1.22B of land on the new
  city's ground. If the plan is believed and there is no swap, at the factors above (5.1 times for new-city land, 0.54
  for value on ground given back), 1,676 company owners gain $3.69B and 8,347 lose $8.70B.
- **The largest most of all.** Of the 45 company owners with $100M or more here, 35 hold ground given back (17 of
  them nothing else on the plan's ground) and 2 hold only the new city's.
- **816 companies stand on both sides.** They hold 48% of the companies' land on the new city's ground and 23% of
  their value on ground given back, and what they hold on ground given back is 8.8 times their new-city land. For 477
  of them the rise covers the fall with no swap; for 686 it does under the model's swap.
- **Builders who hold lots and not buildings** (five or more parcels, four fifths of them bare) are 101 owners with
  1,162 parcels worth $0.42B, $0.01B of it on the new city's ground. Their stake in the plan is their trade, not land.
- **Owners from away.** Where a city shares mailing addresses, 35% of the companies' land on the new city's ground
  belongs to owners whose mail goes out of state, against 24% of their value on ground given back.
- **How concentrated.** The ten largest company owners hold 16% of the companies' land on the new city's ground and
  the hundred largest 54%.
- **The yeses step 1 takes.** 17,854 owners hold the new city's ground in these four cities. Half its value is held
  by 930 of them and three quarters by 6,375. The 95% the fund must hold on ground rent at the Aaa price takes
  13,923.
- **And the swaps.** 190,451 owners hold ground given back; half its value is held by 29,504 of them.
- **Mostly one parcel each.** 251,164 private owners hold a single parcel, and between them 77% of the value on ground
  given back and 60% of the land on the new city's ground. 551 hold ten or more. Those hold 7% of the value on ground
  given back and 14% of the new city's land, their parcels sit in a median of 8 separate one-kilometre squares (21 for
  the twenty with a hundred or more), and 200 of them hold in more than one city. Most owners hold one lot and a few
  hundred hold many places at once. The 7% is a floor, not a finding: this count cannot see through an LLC for each
  building, and it looks at buildings when the long-held asset here is land (both in "The other holding", below).
- **Who can go first.** Where a city shares mailing addresses, 28% of the value on homes ground given back ($18.5B of
  $67.0B) belongs to owners whose mail goes somewhere else. They can swap without moving house. On the model's
  schedule a swap at the start pays the whole of today's value, and a landlord who waits for the tenant to leave gets
  0.84 of it. So first come, first served gives the first places in the queue to owners who do not live there.
- **Asked place by place, the people who live there are the majority.** The same ground cut into one-kilometre
  squares (448 of them with ten or more owners, $66.5B). In 427 the owners who live there are at least half the
  owners, and in 380 they hold at least half the value. In the median square they are 84% of the owners with 81% of
  the value, and the largest single owner holds 4%. Owners of ten or more parcels hold more than a quarter of the
  value in 20 squares and more than half in 7. Cut into quarter-kilometre squares (3,725 with ten or more owners,
  $56.5B) it reads the same: at least half the value in 3,444, and no owner of ten or more parcels at all in 2,486.

  | Owners who live there hold at least | One-km squares | Their share of the value | Quarter-km squares | Their share of the value |
  |---|---|---|---|---|
  | half the value | 380 of 448 | 82% | 3,444 of 3,725 | 89% |
  | two thirds | 326 | 73% | 3,153 | 81% |
  | three quarters | 275 | 63% | 2,848 | 74% |
  | nine tenths | 114 | 25% | 1,442 | 38% |

  What it leaves out: squares with fewer than ten owners. At a kilometre they are $0.5B. At a quarter kilometre they
  are $10.5B, 16% of the value, and the owners who live there hold 40% of it. Those are mostly rented buildings with
  one owner, and their tenants are not owners, so this count does not see them. Norfolk is left out because its roll
  has no mailing address.

Limits of this count: people who share a name count as one owner, and a company's separate LLCs count apart where no
mailing address is shared (all of Norfolk). Condominium and homeowners' associations count as companies. The two
factors are the rented home's and the new city's, applied to all of a company's value.

**The other holding: open ground at the edge** (`data/scripts/held_ground.py`, `data/output/held_ground.json`).
Jason's correction to the count above: it looks at buildings, an LLC for each building hides most of what there is to
see of those, and the asset held longest here is land.

- **On buildings, our count is a floor.** CityWork's Landlord Atlas (Alex Fella, January 2025) traced the owners
  behind the LLCs through "housing data and SEC records, sales archives, LEIs and LLCs" † and reports: "we can finally
  say: at least 45%" † of Hampton Roads' apartments are owned by real estate investors, 62,350 of 138,509 multifamily
  units. Grouping by name and mailing address cannot do that work.
  [CityWork](https://www.citywork.io/housing/liquid-cities-landlord-atlas)

Open private ground here is a parcel of five acres or more, not public, where the land is assessed above whatever is
built on it. Five acres is the least Virginia's use-value taxation takes for farm land. Three cities hold nearly all
of it.

| | Virginia Beach | Chesapeake | Suffolk |
|---|---|---|---|
| Open private ground, acres | 17,017 | 82,106 | 159,372 |
| Share of the city's parcel acres | 15% | 39% | 62% |
| Parcels | 586 | 1,776 | 3,601 |
| Assessed land value an acre | $28,792 | $18,171 | not shared |
| Land under a house lot, an acre | $780,884 | $483,490 | not shared |
| A lot's acre as a multiple of open ground's | 27 | 27 | |
| Owners | 519 | not shared | 2,736 |
| Owners who hold half the acres | 55 | | 161 |
| Owners with 100 acres or more | 36, with 6,823 acres | | 360, with 105,666 acres |

- **It is 27 times the new city's ground, and the model does not see it.** The three cities hold 258,495 acres of it.
  The whole new city stands on 9,637. Of the open ground, 93% lies outside the frame the model draws, 202 acres are on
  the new city's ground and 1,705 on ground given back. The plan sends no one there and pays nothing for it. No rule
  in it stops a subdivision there. What it changes is who is left to buy the lots.
- **Held by few, unlike the houses.** In Suffolk 2,736 owners hold it, 161 of them hold half, and 17 owners with a
  thousand acres or more hold 32,985 acres, a fifth. In Virginia Beach 519 hold it and 55 hold half. The built city's
  ground given back has 251,164 owners of one parcel each. People hold 51 to 53% of the acres, companies 34 to 35%
  and family trusts 12 to 13%.
- **Mostly owned from elsewhere in the same city.** The owner's mail goes to the parcel for 22% of the acres in
  Virginia Beach, 14% in Suffolk and 5% in Chesapeake. It goes elsewhere in the same city for 60%, 42% and 46%, and
  outside Virginia for 9%, 18% and 11%.
- **A lot's acre is assessed at 27 times an acre of open ground,** in both cities that share values. The lot's
  figure includes the streets and pipes that serve it, and the open ground's may be a use value (below), so the gain
  from turning one into the other is smaller than 27 times and we cannot say by how much.
- **Virginia Beach's run is mostly over.** Its house lots by the decade they were built on: 3,137 acres in the 1950s,
  6,117 in the 1960s, 6,094 in the 1970s, 7,160 in the 1980s, 3,734 in the 1990s, 2,352 in the 2000s and 810 in the
  2010s. Lots built on since 2000 cover 3,408 acres, and the land under them is assessed today at $2.82B, $828,790 an
  acre. Chesapeake and Suffolk share no year built, so theirs cannot be dated.
- **The assessor already prices the wait.** In Virginia Beach, open ground with ten or more house lots built since
  2000 within half a kilometre (1,040 acres) is assessed at $105,003 an acre. The rest is assessed at $23,830.
- **What it costs to hold.** Where a city adopts the ordinance, Virginia has such land taxed on its use: the assessor
  "shall consider only those indicia of value which such real estate has for agricultural, horticultural, forest or
  open space use" †. Farm land qualifies from "a minimum of five acres" † and forest from twenty. When the use changes
  the owner owes back "the deferred tax for each of the five most recent complete tax years" †, however long the land
  was held. Virginia Tech publishes use-value estimates for "all counties and three cities (Chesapeake, Suffolk, and
  Virginia Beach)" †. We did not read each city's ordinance, and the parcel layer does not say which parcels are in a
  programme.
  [§ 58.1-3236](https://law.lis.virginia.gov/vacode/title58.1/chapter32/section58.1-3236/) ·
  [§ 58.1-3233](https://law.lis.virginia.gov/vacode/title58.1/chapter32/section58.1-3233/) ·
  [§ 58.1-3237](https://law.lis.virginia.gov/vacode/title58.1/chapter32/section58.1-3237/) ·
  [Virginia Tech](https://spes.vt.edu/content/dam/pubs_ext_vt_edu/446/446-011/Appendix%20B.%20What%20Is%20Reported.pdf)
- **A city here already buys the right to develop, and pays in 25-year paper.** Virginia Beach's Agricultural Reserve
  Program dates from 1995: "992 development rights have been purchased by the City to protect 11,358 acres in southern
  Virginia Beach" †. The owner keeps the land. In fiscal year 2025 its six closings carried "an easement value of
  $4,643,899" † on 467.32 acres, $9,937 an acre. "The City uses a 25-year Installment Purchase Agreement (IPA) to
  compensate landowners for their easement value" †, with interest twice a year that the report calls tax-free, and
  funds the principal with Treasury STRIPS bought at about 30 cents on the dollar. At that price an acre, the rights
  on all 258,495 acres would come to $2.57B, about a twentieth of the fund. That is a yardstick and not an estimate:
  the programme buys in the rural south, where little may be built anyway, and ground nearer the edge would ask more.
  [flyer](https://s3.us-east-1.amazonaws.com/virginia-beach-departments-docs/agriculture/ARP/Agricultural-Reserve-Program-Flyer.pdf) ·
  [FY25 annual report](https://s3.us-east-1.amazonaws.com/virginia-beach-departments-docs/agriculture/ARP/Agricultural-Reserve-Program-FY25-Annual-Report.pdf)

**Who holds it, and what a death does to the holding.** Jason: "These are also unincorporated family enterprises, to
make it even more complex - estate law and inheritance play a large role". The fetch types how each holding of five
acres or more is held, from the owner field, and writes the type and no name.

| Share of the open private acres | Virginia Beach | Suffolk |
|---|---|---|
| One person's name | 24% | 24% |
| A couple | 24% | 21% |
| A name "and others" | 4% | 8% |
| An estate, heirs or a life estate | none typed | 1% |
| A trust | 13% | 9% |
| A family or farm company | 10% | 8% |
| Another company | 24% | 28% |

- **Two thirds of it is held without a company,** by people and their trusts.
- **The family is the unit, and it holds under several names.** Grouping by surname (the first word of the owner
  name on these rolls, hashed), Suffolk's 2,736 owners become 1,698 groups. Half the acres sit with 81 of them, where
  by name it took 161. Groups that hold under more than one name, 371 of them with a median of three names, hold 46%
  of the acres. In Virginia Beach 44 such groups hold 28%. Unrelated people who share a surname are joined in this
  count, so the truth lies between the two: half of Suffolk's open ground is held by somewhere between 81 and 161
  families.
- **Waiting is the best trade the law offers.** Land that passes at a death takes a new basis, "the fair market
  value of the property at the date of the decedent's death" †, so the gain of a lifetime's waiting is never taxed
  if the land is held to the end. A sale in life is taxed on all of it.
  [26 U.S.C. § 1014](https://www.govinfo.gov/link/uscode/26/1014?type=usc&year=mostrecent&link-type=html)
- **The estate tax hardly touches it.** The Internal Revenue Service gives the 2026 exclusion as "$15,000,000" † a
  person. At assessed values a couple can pass 1,042 acres of Virginia Beach's open ground or 1,651 of Chesapeake's
  untaxed. A farm can also be valued for the estate at "its value for the use under which it qualifies" †, on the
  condition that the heirs keep it in that use for ten years.
  [IRS](https://www.irs.gov/businesses/small-businesses-self-employed/whats-new-estate-and-gift-tax) ·
  [26 U.S.C. § 2032A](https://www.govinfo.gov/link/uscode/26/2032A?type=usc&year=mostrecent&link-type=html)
- **What a death does is divide.** Each death adds owners, and in Virginia co-owners "shall be compellable to make
  partition and may compel partition" †. One heir can take the holding to court, which must first consider allotting
  it "to any one or more of the parties who will accept it" † at an appraised price before it orders a sale. Land does
  not divide well. Paper does.
  [§ 8.01-81](https://law.lis.virginia.gov/vacode/title8.01/chapter3/section8.01-81/) ·
  [§ 8.01-83](https://law.lis.virginia.gov/vacode/title8.01/chapter3/section8.01-83/)
- **Two ways of being paid without a taxed sale already exist.** An exchange of land for other real property held for
  investment is not taxed: "No gain or loss shall be recognized on the exchange of real property" † of like kind. And
  Virginia gives a credit of "40 percent of the fair market value of the land or interest in land so conveyed" † for a
  donated conservation interest, which the holder "may transfer" † to another taxpayer, up to $75 million of credits a
  year across the state.
  [26 U.S.C. § 1031](https://www.govinfo.gov/link/uscode/26/1031?type=usc&year=mostrecent&link-type=html) ·
  [§ 58.1-512](https://law.lis.virginia.gov/vacode/title58.1/chapter3/section58.1-512/) ·
  [§ 58.1-513](https://law.lis.virginia.gov/vacode/title58.1/chapter3/section58.1-513/)
- **For most of this ground the payday is centuries off.** At the pace the three cities permitted one-unit houses in
  2019 to 2024 (374, 833 and 656 a year), with every house on open ground at the city's mean lot and no streets, using
  it up would take 169 years in Virginia Beach, 311 in Chesapeake and 767 in Suffolk. A generation of thirty years
  reaches 18%, 10% and 4% of it: 17,157 acres of the 258,495, about 7%. So what the plan ends is worth a great deal on
  a small part of this ground and little on the rest.
- **Farming explains a seventh of its price, or less.** Virginia Tech's use-value estimates put an acre's worth as a
  farm at $2,030 in Virginia Beach and $2,520 in Chesapeake (income approach, average of land classes I to VII, in the
  brochures that "apply to 2027" †). The rolls assess the open private ground at $28,792 and $18,171 an acre. Farming
  explains 7% and 14% of that. The other $1.74B of assessed land value in the two cities rests on something else,
  mostly the chance of building.
  [Virginia Beach](https://luva.aaec.vt.edu/wp-content/uploads/2026/09/Brochure_Virginia_Beach_C.pdf) ·
  [Chesapeake](https://luva.aaec.vt.edu/wp-content/uploads/2026/09/Brochure_Chesapeake_C.pdf) ·
  [Suffolk](https://luva.aaec.vt.edu/wp-content/uploads/2026/09/Brochure_Suffolk_C.pdf)
- **What turning it into lots pays.** Acres of house lots a year times the gap between a lot's acre and open
  ground's: $198M a year in the two cities, before streets, pipes and the builder's share. The plan's building is
  $3.41B a year.

Our reading: holding until the next death costs little and taxes nothing, so no price short of the full payday
moves this ground, and a full payday is what the plan exists to end. Virginia Beach's programme shows these holders
will take long paper for the right to build. We are not lawyers or tax advisers, and none of this has been read by
one.

**The right to develop is not bought.** Jason: "we don't want to incentivize or reward sprawl. The whole game is
moving investment dollars from land speculation to urban capital." So the fund pays nothing for the chance of a
subdivision, and the model carries no such line. What buying it would cost stays here only as a measure of what the
plan ends: $2.57B at Virginia Beach's price for every acre, or $3.79B with the acres a generation would reach priced
at what Virginia Beach's assessor adds at the edge ($81,173 an acre). Both stretch Virginia Beach's prices over three
cities, so read them for the order of size.

- **A chance is not a vested right.** Virginia protects a landowner's rights in a use when the owner "obtains or is
  the beneficiary of a significant affirmative governmental act that remains in effect allowing development of a
  specific project" †, relies on it in good faith and has spent substantially in pursuit of it. Open ground with no
  approved project meets none of the three, on our reading.
  [§ 15.2-2307](https://law.lis.virginia.gov/vacode/title15.2/chapter22/section15.2-2307/)
- **The farm tax rate is the city's to give.** A city "may provide in the ordinance that property located in
  specified zoning districts shall not be eligible" † for use-value taxation. The law's open-space class already
  ties the lower tax to a promise: a "recorded perpetual easement" † or a recorded commitment "not to change the use
  to a nonqualifying use" †. So a city could keep the farm rate for ground that has given up building and tax the
  rest on what the roll says it is worth. Waiting would then cost something every year.
  [§ 58.1-3231](https://law.lis.virginia.gov/vacode/title58.1/chapter32/section58.1-3231/) ·
  [§ 58.1-3233](https://law.lis.virginia.gov/vacode/title58.1/chapter32/section58.1-3233/)
- **Where the money can go.** The plan's outlets for capital are building, $3.41B a year on leased ground with no
  land to finance, and the fund's bonds, whose debt peaks at $68.0B on ground rent at the Aaa price. The building
  alone is seventeen times what turning open ground into lots pays out in a year in the two cities. The one untaxed
  road from land into either is an exchange for other real property, and whether a building on leased ground counts
  as that is unread.

Our reading: the model had no column for this ground, and it still pays nothing there. What the plan puts in front
of the holders is a larger place for the same money: building and lending in the city, where the return comes from
what is built and not from waiting. They belong in the cast, ahead of step 1, as the holders the plan asks most of
and pays least.

Limits: values are assessed, and may be use values. Chesapeake shares no owner, so its public land is set apart only
by protected-area outlines from OpenStreetMap, which miss some. Suffolk shares no values, so "open" there means
agricultural, rural or conservation zoning. How a holding is held is read from the words in the owner field, and
Virginia Beach's roll types no estates, which more likely means it writes them another way than that it has none.
Chesapeake shares no owner, so none of the holding types or surname groups cover it. Nothing here dates a purchase, so we cannot say how long anyone has held. Timber
land counts the same as a farm. Hampton, Newport News, Norfolk and Portsmouth hold little such ground and are left
out.

**Competition, not prohibition: the builder's and the lender's ledger** (`data/scripts/builders_ledger.py`,
`data/output/builders_ledger.json`). Jason: "We don't have the power to run an anti sprawl measure yet. We can
measure its impact but keeping in mind it's purely an illustrative exercise." And the goal: "urban building has to
beat rural land speculation for the people actually doing the building and the people financing it." So the two
readings of Virginia law above show what a city could do and are no part of the plan. Nothing in the plan stops a
subdivision. The edge closes only if building in the city is the better business, and this section asks whether it
is.

| The work, a year | Homes | Declared building value |
|---|---|---|
| Permitted in the seven cities, 2019 to 2024 | 4,319 | $801M |
| of them houses | 2,581 | $612M |
| of them houses in Virginia Beach, Chesapeake and Suffolk | 1,863 | $514M |
| The plan | 14,203 | $3,409M |

- **The plan is 3.3 times the home building the region does now**, and 4.3 times its declared value (permit values
  leave out land and read low, so the second multiple reads high). Every house permitted in the three cities with
  open ground is 13% of the homes the plan builds a year.
  [Building Permits Survey](https://www.census.gov/construction/bps/)
- **Who builds now.** The seven cities have 810 residential building firms, 635 of them with fewer than five
  workers, and 2,008 trade firms. Construction of every kind employs 31,179 people on a payroll of $2.0B (County
  Business Patterns 2022).
- **What a house pays its builder.** Of a $665,298 house in the home builders' 2024 survey, the finished lot is
  $91,057 (13.7%), construction $428,215 (64.4%) and financing $10,220, "leaving 11.0% for profit (prior to taxes)" †,
  which is 17% of the construction cost. "Since 1998, the long-run average in the pre-tax profit share stands at
  9.8%" †. The lot is what each house pays the land game. These are national averages. A Virginia Beach lot built
  on since 2000 is assessed at $273,290 today, three times the survey's lot.
  [NAHB, Cost of Constructing a Home 2024](https://www.nahb.org/-/media/AB4EFC742624475A97A0A62189986FF8.ashx)
- **The city's handicap is time.** The Census counts the months from start to completion by size of building.

| Building (South, 2025) | Months, start to completion | Times the house's | Margin on building cost that pays capital as well as the house does, on leased ground | The same if the builder bought the land |
|---|---|---|---|---|
| A house built for sale | 5.5 | | 19.4% (what the house pays: profit and financing over construction) | |
| 2 to 4 homes | 7.8 | 1.4 | 17.8% | 36.1% |
| 5 to 9 homes | 13.2 | 2.4 | 30.1% | 61.7% |
| 10 to 19 homes | 15.3 | 2.8 | 34.9% | 67.8% |
| 20 homes or more | 18.4 | 3.3 | 42.0% | 82.7% |

  The last two columns are ours, by one rough rule on both sides: capital at work is the lot from permit to
  completion plus half the building cost from start to completion, and what it is paid is the builder's profit plus
  financing. Read the columns against each other, not as forecasts.
  [Survey of Construction, length of time](https://www.census.gov/construction/nrc/data/time.html)
- **On leased ground a small building pays capital as well as a house. A large one does not.** A building of two
  to four homes turns its money in 7.8 months and carries no lot, so it matches the house at a slightly lower margin.
  A building of twenty or more ties money up 3.3 times as long and would need more than twice the house's margin.
- **The lease is worth half the margin.** If the builder had to buy the land under a home ($98,300 against $240,000
  of building), every size would need about twice the margin. Leasing takes 18 points off the smallest building's
  requirement and 41 off the largest's.
- **What Virginia lets tax-credit housing pay its builders.** A contractor's overhead, profit and general
  requirements together "must not exceed 14% of total structures" † and land. A developer's fee is capped on a
  sliding scale: 13% of cost for a building of 12 homes at the plan's price, under 10% for one of 100.
  [Virginia Housing, Federal Housing Credit Manual 2025](https://s-www.virginiahousing.com/-/media/docs/partners/rental-housing/rental-financing-tax-credits/how-does-it-work/2025-federal-housing-credit-manual.pdf)
- **The lender gets a larger book with no land in it.** The plan's building would keep $1.1B out on loan at a time
  if it came as small buildings and $2.6B as large ones, if every dollar were borrowed. That is 1.5 to 3.4 times the
  whole construction and land book the region's largest community bank holds in Virginia and north-east North
  Carolina ($760M), and at most 4% of the fund's peak debt. Today's house building keeps about $140M out at declared
  values. Of that bank's construction and land book here, 45% ($339M) is lent on raw land, land being developed and
  finished lots, which a lease ends. It reserves 1.33% against construction and land loans and 0.72% against loans
  on standing apartment buildings. (TowneBank's quarterly report for 30 September 2026.)
- **The illustration.** If no house at all were built in the three cities with open ground, builders would lose
  1,863 houses a year and $514M of declared work, 15% of the plan's building.

Our reading: by the size of the work the city beats the edge outright, for builders and lenders both. By the speed
of money it beats the edge only as small buildings on leased ground, which is also the work the 635 small builders
already here can take on. The model's floors say how high the city is, not how large each building is, and that
choice now matters more than any other for who builds it.

Limits: the house ledger is a national average, and the survey says its sample "is not large enough for a
geographic breakdown" †. The months are regional averages with wide errors for buildings of five to nineteen homes
(21 to 23%), and "20 homes or more" includes far larger buildings than five floors need. The capital rule leaves out
the months between finishing and being paid, land held before the permit, tax and risk, on both sides. What a builder
or lender would in fact be paid in the new city is not set. The bank's reserves are its own estimate for its own
book. No builder or lender has been asked.

**Step zero: courtyard buildings on parking lots** (`data/scripts/courtyard_lots.py`,
`data/output/courtyard_lots.json`). Jason, 12-12, on what size of building the model's floors should come in: a
courtyard block. "This would be the model to pursue, and we could start by infilling parking lots". That start needs no
fund, no trust and no move.

- **The model, at source.** Alicia Pederson, "Courtyard Block Essentials" (28 July 2025): "A courtyard block is framed
  with multiple, small-lot buildings; a courtyard block is not a mega-development." † She sets an apartment complex in
  Plano, Texas ("There are 264 units in this particular mega-development." † "The entire building is surrounded by
  parking lots." †) against blocks in Prague and Oslo of about the same floor area, where "the floor area is chunked
  into 10-20 smaller buildings" †. Her Prague buildings hold "8-10 units above commercial spaces" † and a stair serves
  "typically just 5 to 10" † households.
- **It is the small building the ledger asked for.** "Instead of one national mega-developer building a $60-$70M
  project, you might have 15 local developers or community groups building 15 $5M projects." † Her price: "A 20,000
  sqft, 4 story building might cost between $4-6M" †, which is $200 to $300 a square foot. Such a building holds
  about 16 of the model's homes at $253,400 to $380,100 each. The model builds a home for $240,000
  ($189 a square foot), just under her range. In the ledger above, a building of five to nineteen homes
  takes 13.2 to 15.3 months and needs a margin of 30% to 35% of building cost on leased ground to pay capital as a
  house does (62% to 68% if the builder buys the land), against 42% for a building of twenty or more.
- **The law.** Code of Virginia § 15.2-2288.9, "(Effective January 1, 2027, until January 1, 2031)" †. A locality
  "shall allow by right, and not require a rezoning or other legislative approval" † housing built by "a property
  tax-exempt religious organization or a 501(c)(3) property tax-exempt nonprofit organization" † on land it has owned
  for five years. "At least 60 percent" † of the homes must be affordable for 30 years, to households at 80% of the
  area's median income if rented and 120% if sold. The density allowed is "a density of 20 units per acre, or the most
  intensive existing residential unit density within 500 feet" †, whichever is greater. Height is 45 feet or the
  tallest building within 500 feet, except that in a historic district "the maximum permitted building height shall be
  controlled by the regulations governing the historic district" †. Parking can be required at "no more than one
  space per residential unit" †, or at the locality's own by-right standard if that is lower. Land zoned for industry
  or beside it is left out, and so are parcels in the compatible-use zones around a military airfield.
- **Norfolk's religious land.** The assessor's roll classes 675 parcels as religious (cemeteries left out):
  412 acres, 106 of them paved for parking, with land assessed at $180M. 301 are churches (299 acres,
  78 paved) and 314 are classed vacant land (50 acres, 19 paved). By the roll's transfer dates 568 have been held
  since before 2022 (66 carry no date and are counted as not held). 21 are zoned for industry or touch it, and
  20 are in a historic district. 553 parcels (278 acres) pass the tests we can check.
- **Homes on the paving.** 164 of those parcels have a tenth of an acre or more paved, 63 acres in all. By
  right that paving holds 1,253 homes at the law's floor of 20 an acre, and 1,854 once the densest housing within
  500 feet is counted (it sets the density above 20 for 69% of parcels; the median is 32 an acre). As courtyard buildings of four
  floors on half the ground (68.8 homes an acre) it would hold 4,309, more than the law gives by right on most of
  it. The unpaved part of the vacant religious land (27 acres on 288 parcels) holds another 907 by right.
- **A lot in Ghent's historic districts** (a plain lot of 12,000 square feet, 100 feet by 120; no real parcel).

  | | Homes |
  |---|---|
  | Today's zoning (HC-G2): 1,650 square feet of lot a home | 7.3 (26.4 an acre) |
  | The law, on a religious lot with Ghent's median neighbours (71 homes an acre within 500 feet), at least | 19.6 |
  | What fits in the district's 3 floors on 55% of the lot | 15.6 |

  The law leaves a historic district its own height, so it is 25 to 35 feet here and not 45. We have assumed the
  district's 55% lot coverage stays too.
- **The parking space decides whether there is a courtyard.** In Ghent's historic districts "1 parking space per
  dwelling unit shall be required" †, where the city's table asks "0.5 per DU" † of an apartment building elsewhere. At
  300 square feet a space with its aisle (ours), one space a home takes 39% of the lot. The building takes 55%, so
  6% is left open. At half a space parking takes 20%; with none, 45% of the lot is open. The ordinance has a way
  through: with the zoning administrator's approval a property in a historic district may put "100 percent of the
  required minimum number of spaces" † on another lot within 500 feet. Jason, 12-12: "Eliminating parking minimums
  in Ghent is something I can do."
- **Ghent as a whole** (its civic leagues): 37 religious parcels, 14.8 acres, 4.2 paved. 11 lots of a tenth of an acre
  or more hold 175 homes by right (3 of the lots are in a historic district and keep its height).
- **For scale.** The city maps 3,898 acres of parking in 9,918 pieces. Religious parcels hold 106 acres of
  it and commercial parking lots 34. As courtyard buildings all of it would hold 268,004 homes, 2.8 times
  the 94,457 households Norfolk has. At the city's half space a home, parking would take 24% of a courtyard lot.

Our reading: this is a first step that needs no rezoning and no vote. From 1 January 2027, for four years, a
congregation with a paved lot it has held five years can put homes on it by right, and the building that fits is the
one a local builder can take on. The land can stay the congregation's, which is the trust's ground lease in miniature. In Ghent
the density is not what binds. The district's height and its parking space do, and the parking space is the
difference between a courtyard and a car park. The price of building by right is that 60% of the homes are
affordable for 30 years, and we have not costed that.

Limits: the model's layout does not yet build in courtyard blocks; this section measures lots, not the region.
"Religious" is the roll's class. The roll here carries no owner names, so who owns each parcel and whether it is
tax-exempt is not known, and the five-year test rests on transfer dates, some of them placeholders. Homes near a
parcel are a floor read from roll classes, so the by-right density is a floor too. The airfield zones are not
tested. Setbacks, lot shape, trees and access are not modelled, and a "lot" is any parcel with a tenth of an acre
paved. Her costs are her own and not Norfolk's. Whether the law's "by-right residential parking standard" means the
city's half space or the district's one space is a lawyer's question, and so is whether the off-lot path covers the
district's own one-space rule. None of the law here has been read by a lawyer. The district's review of new
buildings is not read.

Sources: Pederson, https://urbancourtyard.substack.com/p/courtyard-block-essentials. Code of Virginia,
https://law.lis.virginia.gov/vacode/title15.2/chapter22/section15.2-2288.9/. Norfolk Zoning Ordinance,
https://www.norfolkva.gov/norfolkzoningordinance/ (as built 19 October 2026): § 3.6.6 for HC-G2, Table 5.1.7(D) and
§ 5.1.7.C for parking. Run: `python3 scripts/courtyard_lots.py` from `data/`, after `builders_ledger.py`.

**Norfolk alone: how far small-lot infill goes** (`data/scripts/infill_norfolk.py`, `data/output/infill_norfolk.json`).
Jason, 12-12: "Let's take a look at just Norfolk - for the car free plan what's our existing inventory and how close can
we get to 100 just with small lot infill?" So: no fund, no trust, no ground given back and nobody made to move. Only
courtyard buildings (four floors on half the lot, the model's home) on ground that is paved for parking or vacant
today, and the people of Norfolk who choose to move into them. The test is the reach test, door to door on foot and by
bus, run with today's buses and with every route every 15 minutes.

- **Where Norfolk stands.** 240,952 people in the model, 17,392 of them on military land and 28,026
  below the 2100 line. Today 14 in 100 pass; with every route every 15 minutes, 22. One need at a time, with today's buses:
  a pharmacy 43%, groceries 52%, work 53%, a park 55%, travel 79%, a library 82%, a clinic 94%, worship 100%. A lot can
  bring a shop or a park. It cannot bring 25,000 jobs within 45 minutes or an airport or station within the hour:
  those two both pass for 52% of residents today and 79% with frequent buses.
- **The inventory.** The city maps 3,898 acres of parking. As in the model, bases, yards, ports and
  industry keep their land (rule 3), so we leave out federal land and the port (1,119 acres of parking), land zoned military, industrial, airport or open space and
  industrial classes (639), parks, utilities and cemeteries, and parcels not on the roll. That leaves 1,848
  paved acres, and 1,524 unpaved acres on parcels the roll classes as vacant land. Less the pieces under a tenth
  of an acre (345 acres) and the ground below the 2100 line (rule 4: 640 acres, most of it vacant), there are
  **3,940 lots on 2,387 dry acres**: 1,616 paved and 771 vacant. The median lot is 0.23 acre; 2,127 are under
  a quarter acre, and 48 of five acres or more hold 578 acres. As courtyard buildings (172 people an acre of
  lot) they have room for 410,509 people, 1.7 times everyone in Norfolk.

  | Who holds the lot | Lots | Paved acres | Vacant acres | Room for people | In play, today's buses | In play, every 15 minutes |
  |---|---|---|---|---|---|---|
  | Shops and offices | 1,438 | 957 | 103 | 182,367 | 118,733 | 147,372 |
  | The city, its schools and housing authority | 557 | 198 | 347 | 93,754 | 49,208 | 57,833 |
  | The state, universities, hospitals and nonprofits | 301 | 119 | 149 | 46,135 | 31,089 | 37,127 |
  | Apartment buildings | 358 | 182 | 0 | 31,302 | 15,368 | 21,151 |
  | Houses and small buildings | 856 | 22 | 147 | 29,014 | 11,729 | 13,796 |
  | Religious | 312 | 94 | 25 | 20,475 | 11,270 | 14,532 |
  | Parking lots and garages | 118 | 43 | 0 | 7,461 | 5,187 | 5,983 |

  "In play" is the room on ground where work and travel already pass (the last step below).
- **How close to 100.** People in 100 who pass:

  | | Today's buses | Every 15 minutes |
  |---|---|---|
  | Norfolk today | 14 | 22 |
  | Shops and parks only. Nobody moves; the shops today's density would keep open, and pocket parks, come to people | 40 | 58 |
  | Homes only, on the lots where the test already passes; no new shop or park | 34 | 58 |
  | Homes and shops: homes on lots wherever work and travel pass, if a park is in reach, and the shops the new density keeps open | 87 | 93 |
  | Homes, shops and pocket parks, on every lot where work and travel pass | 93 | 93 |
  | Homes built in that last step | 47,795 | 32,859 |

- **The ceiling is the base.** The 17,392 people on military land do not move (the model's rule 1) and do not pass, so
  93 in 100 is everyone else: off the base, 99.9% pass with today's buses.
- **Why the base fails.** Of the 17,390 people on military land, with today's buses 0.8% reach 25,000 jobs in 45 minutes
  (their median is 6,347), 1.2% reach an airport or station within the hour, 0.8% a pharmacy, 17% a library, 38% a
  park and 51% groceries. With frequent buses work is 23% and travel 49%. As in Aim for 100, part of this is the data: LODES
  leaves out military jobs, so people who live where they work look short of work, and we have not checked whether the
  map holds the base's own commissary, pharmacy and parks.
- **By Aim for 100's own bar.** Aim for 100 left 17,081 people short, 16,226 of them on bases, and passed 99.92% of
  everyone else. Its park rule puts a pocket park wherever anyone is still short. Ours above stops where a park would
  serve fewer people than its ground would house. With Aim for 100's rule, 62 quarter-acre parks (15.5 acres) pass
  99.97% of Norfolk off the base with today's buses, and 76 parks (19 acres) pass 99.999% with frequent ones.
  72 people stay short with today's buses, where no quarter acre of lot ground is in reach.
- **What that takes.** With today's buses, 119,487 people (53% of those off the base) move into 47,795 new homes,
  about 5,311 buildings of nine, on 695 acres: 29% of the lots. 16 groceries and 13 pharmacies open on ground
  floors, and 47 pocket parks take 12 acres. Norfolk permitted 1,094 homes a year from 2019 to 2024; at that pace
  it is 44 years of building. With every route every 15 minutes more of the city is already in play, so fewer
  move: 82,148 people, 32,859 homes, 478 acres, 30 years.
- **Shops and parks alone, with nobody moving.** With zoning out of the way, today's density would keep 11 more groceries and
  4 more pharmacies open where work and travel already pass, and 37 pocket parks (9 acres) put a park within ten
  minutes. That takes Norfolk from 14 to 40 in 100 with today's buses, and from 22 to 58 with frequent ones (13 groceries,
  5 pharmacies, 54 parks).
- **Public and congregational lots go a long way.** The lots in play held by the city, its schools and housing
  authority, the state, universities, hospitals and nonprofits, and religious organisations have room for 91,566 people
  with today's buses, against 119,487 who would move, and for 109,492 with frequent buses, against 82,148.
- **Where the homes go** (today's buses, by civic league): Fox Hall 8,187, Military Circle 6,872, Downtown Norfolk Civic League 6,642, Lamberts Point 5,690, Greenwood and Elmhurst and Norview Heights 5,524, Ghent Neighborhood League 4,150; and
  48,106 on lots outside any civic league.
- **The parks are small and they matter.** A pocket park here is a quarter acre of a lot. If only an acre counted, fewer
  lots could take one and the last step would reach 89 and 86, not 93.

Our reading: room is not what Norfolk is short of. Its dry parking and vacant lots hold the whole city 1.7 times
over, and the last step uses under a third of them. What decides how many would move is where the buses reach work:
just over half the city off the base with today's buses (53%), over a third with frequent ones (37%). Permission for
shops and a few acres of pocket parks take Norfolk from 14 to 40 in 100 with nobody moving, and from 22 to 58 with
frequent buses. And infill makes the room without settling the rest: every
home built here is a home left somewhere else in Norfolk, and nothing in this section pays for the move or says what
becomes of the house left behind. That is what the fund is for.

Limits: this is room, not a forecast. Whether zoning allows four floors on half the lot is not checked lot by lot; in
Ghent's HC-G2 it does not (25 to 35 feet). Every
lot is taken as available whoever holds it, a parking lot that is built on is taken to be no longer needed, and the
roll's "vacant land" may include ground people use. The shop thresholds are what US counties sustain at each density;
a shop the rule says today's density would keep open and that is not there may be zoning or may be the rule. Jobs do
not move, the buses are not checked for room, and shops in the places people leave are not closed. Trips are timed
from 400 m cells. Cells are dropped one way only, so the order matters a little: with frequent buses the last step comes out
0.15 in 100 below the step before it. The country a
vacant lot may count as today is not taken away when it is built on.

Run: `python3 scripts/infill_norfolk.py prep`, then `reach/reach.py` on `output/reach_u/norfolk_infill.cfg.json` (twice,
the second with `FREQ=900`), then `python3 scripts/infill_norfolk.py score`, from `data/`; after `density_viability.py`,
`reach/unsprawled.py` (for today's timed cells) and `builders_ledger.py` (for Norfolk's permits).

**Norfolk alone: the money** (`data/scripts/infill_norfolk_money.py`, `data/output/infill_norfolk_money.json`). Jason,
12-12, on why he asked for Norfolk alone: "Because if we can pull this off with Norfolk only we're in the money". The
section above shows the room. This one adds up what the same path costs and brings, from numbers the project already
holds. `infill_norfolk.py` now carries the roll's land value under each lot, by share of the parcel's ground.

| | Today's buses | Every route every 15 minutes |
|---|---|---|
| Homes built | 47,795 | 32,859 |
| The building, at the model's $240,000 a home | $11.5 billion | $7.9 billion |
| The ground the homes stand on, as assessed today | $386 million on 695 acres | $308 million on 478 acres |
| That ground, a home | $8,067 | $9,386 |
| Of it, held by the city, its schools or its housing authority | 144 acres | 87 acres |
| Of it, held by the state, universities, hospitals, nonprofits or religious organisations | 150 acres | 121 acres |
| Pocket parks, to build | $6.6 million (47 parks) | $8.1 million (57 parks) |
| Buses added in Norfolk, a year | none | $64.5 million |
| Homes a year to finish in 27.5 years | 1,738 | 1,195 |
| That pace, against the 1,094 homes a year Norfolk permits | 1.59 times | 1.09 times |

- **The ground is a small part of the cost at this density.** All 3,940 lots are assessed at $1.0 billion of land:
  $433,093 an acre, $6,295 for each home of room. The busiest ground fills first, so the ground the homes stand on is
  dearer, $555,005 an acre, and still 3.3% of a home's cost. In the regional plan the land under a home after the move is
  $98,300, 29%. With today's buses, 294 of the 695 acres are public, institutional or religious.
- **The public money is small.** The pocket parks cost $6.6 million to build at the Phoenix price used above (land excluded)
  and $0.4 to $0.8 million to pull up the asphalt. The 37 parks of the step where nobody moves cost $5.2 million.
- **Frequent buses cost a tenth of a car.** Today's HRT timetable is 597,067 hours a year, 34% of it in Norfolk
  ($33.0 million a year at HRT's cost an hour). Every route every 15 minutes is $97.5 million in Norfolk: $64.5 million more,
  $683 a Norfolk household, 11% of what one car costs a year (12-18: 6.4% of a household's car spending; see *The car's cost,
  by household*). It is what 9,975 cars cost; Norfolk's households
  own 151,007.
- **What those buses buy.** 37,339 fewer people would move, 14,936 fewer homes are needed ($3.6 billion of building),
  and the pace to finish in 27.5 years falls from 1.59 times what Norfolk permits to 1.09 times.
- **The building is the money, and it is private.** $11.5 billion at the model's home, $12.1 to $18.2 billion at Pederson's
  range for a small building. Norfolk permits 1,094 homes a year, $263 million a year at the model's price (the permits
  themselves report $143 million, $130,222 a home). The lots hold 164,204 homes: 38 years of everything the
  seven cities permit (4,319 homes a year).
- **The city's tax, by the acre.** An acre of lot is assessed at $433,093 of land and pays $5,327 a year at $1.23
  per $100, if it is taxable. As courtyard buildings it holds 69 homes and $16.5 million of building, which would pay
  $203,087 a year: $2,952 a home. On all the homes that is $141 million a year (today's buses) or $97 million, against
  the $726.9 million Norfolk raises itself. That is gross: with the same people, each home filled is a home emptied
  elsewhere in the city, so it is a gain only where the home left behind keeps its value.
- **The household is where it is tight.** A new home (building and ground, $248,067) would have to rent for $27,735 a
  year to earn what Norfolk's rentals earn today (11.2% of assessed value in rent, before running costs). The average
  renter pays $15,710: $12,024 less. A car costs $6,470 a year, so it takes 1.86 cars to close the gap (12-18: a renting household's car is $7,446,
  and it takes 1.60; see *The car's cost, by household*), and
  Norfolk's renting households own 1.24. A renting household pays $23,718 a year today for rent and its cars. In the new
  home with no car it would pay $4,016 more.
- **An owning household** pays $20,610 a year in owner costs (mortgage, tax, insurance, utilities; ACS) and owns 2.03
  cars: $33,729 a year. The new home at that rent with no car is $5,995 less. Owner costs include paying a mortgage
  down, and the owner keeps the house, so the two are not like for like.
- **The same home held in common.** Paid off over 30 years in level payments at the money model's real rates,
  the building and ground cost $12,952 a year at the Treasury's rate (3.18%) and $14,102 at the Aaa price (3.86%).
  Running costs are the money model's assumption, 40% of gross rent, and it decides the answer. Taken as that share
  of the new home's rent ($11,094 a year), a renting household with no car pays $327 more to $1,478 more
  than today while the bonds run. Taken as what an existing rental's running costs come to ($6,284), it pays
  $3,332 less to $4,482 less. Once the bonds are repaid it pays $12,625 to $17,434 less a year.
- **The car money as a pool.** Norfolk's households spend $977 million a year on cars. 74,725 households would
  newly pass the test (today's buses; 66,723 with frequent ones). If each gave up one car that is $483 million a year
  ($432 million). That is an if, not an estimate of what households would do.

Our reading: the public side is cheap. Four tenths of the ground is already public, institutional or religious, the
parks are a few million dollars once, and frequent buses cost a Norfolk household a tenth of a car a year. The building
is the money, and its pace is close to Norfolk's own: with frequent buses, finishing in 27.5 years takes 9% more homes a
year than Norfolk permits now. Where it is tight is the renting household: at the return Norfolk's landlords earn, a new
home with no car costs it about $4,000 a year more than its rent and cars cost today. Held in common and paid off,
the same home is somewhere between $1,500 more and $4,500 less for thirty years, and $12,600 or more less after that.
So what decides whether Norfolk alone pays for the people who live in it is who finances the building, what a new
building costs to run, and what it costs to build. The first is a price nobody has offered, the second is an
assumption, and the third is the model's $240,000.

**Against the goal** (Jason, 12-12: "That's the goal - financially beneficial, no more cars, hitting our Aim for 100
goals. If we can do this just for Norfolk we'll have revolutionized the whole region"):

| Test | Norfolk alone, by small-lot infill |
|---|---|
| Aim for 100 | Off the base 99.97% with today's buses and 99.999% with frequent ones, by Aim for 100's own park rule; Aim for 100 itself reached 99.92% off the bases. The 17,390 people on the base don't pass, as in Aim for 100. |
| No household needing a car | The same test. It is met off the base if 119,487 people (82,148 with frequent buses) move into homes that are not built yet. |
| Financially beneficial: the city | Shown gross only: $5,327 an acre a year today against $203,087; parks $6.6 million once; buses $64.5 million a year more. |
| Financially beneficial: an owning household | $5,995 a year less in cash with no car, not like for like. |
| Financially beneficial: a renting household | Not shown. $4,016 a year more at a landlord's return; between $1,478 more and $4,482 less held in common. |

Limits: gross and partial. Assessed land is the roll's value for the parcel, by share of its ground. It is not
what the ground would sell for once four floors are allowed on it. The average rent is for Norfolk's existing homes;
for what new homes here rent for, see the city's books below; no rent, price or vacancy is modelled. The bond rates
are prices, not rates anyone has offered. Bus fares, and the taxes that would pay for the buses, are not in a
household's column.
The homes left behind are not priced here; the city's books, below, count them. A trip's bus hours count as Norfolk's by where its stops are, every mode in
HRT's feed is priced as a bus, and the 15-minute rule is reach.py's (a run every 15 minutes across each pattern's own
span). The check on the bus arithmetic: it gives the 5,820 weekday hours used above, and 597,067 hours a year against
the 597,099 used above, which rounded each day's hours first.

Run: `python3 scripts/infill_norfolk_money.py`, from `data/`, after `infill_norfolk.py score` and `LAYOUT=five python3
scripts/unsprawl_flows.py`.

**Norfolk alone: the city's books, and a renter's first year** (`data/scripts/infill_norfolk_city.py`,
`data/scripts/infill_norfolk_books.py`; `data/output/infill_norfolk_city.json`, `data/output/infill_norfolk_books.json`).
Jason, 12-12, on the renter who came out behind: "Renters live year to year so it has to be a clear win for them,
otherwise this is just gentrification." So the renter's test is year one, not the building's life. And: "Let's look
at second order effects and how it changes the city's budget and capital allocation - we might be able to capitalize
or subsidize there. For example, do we need fewer fire stations and police precincts, if so, can we use the old ones
for something; can we reduce local road expenditures and use that for building; can we reduce stormwater costs and if
so use that for parks". And: "We can ignore the bases", so the bases are out of every figure here; and "If this is
just resilient social housing that's great too." Where two figures are given, they are today's buses | every route
every 15 minutes.

*What the path leaves.* The infill model moves residents. It moves no workplace, shop or school, and it draws no
demolition. A block is the model's 400 m cell; a block is "left" when it had residents and is not in play at the last
step, and every resident on it moves. Counted on the City's own layers (streets, pavement, sewers, parcels):

| | All of Norfolk | On blocks left, today's buses | On blocks left, every 15 minutes |
|---|---|---|---|
| Residents off the base | 223,560 | 119,487 | 82,148 |
| Lived-in 100 m squares | 11,666 today | 5,745 after | 7,173 after |
| Jobs (they stay) | 132,482 | 24,349 (18%) | 14,227 (11%) |
| Local streets, lane-miles (two a street) | 1,132 | 624 (55%) | 436 (39%) |
| ...of them on blocks with fewer than ten jobs | | 345 | 251 |
| Arterials and collectors, miles | 257 | 116 | 75 |
| The City's gravity sewers, miles | 764 | 405 (53%) | 282 (37%) |
| Residential parcels | 55,352 | 33,106 | 22,832 |
| Their assessed value (of it land) | | $13.58B ($4.10B) | $9.89B ($2.92B) |
| Their taxable value (share of the whole roll) | $23.15B of $28.91B | $13.49B (47%) | $9.78B (34%) |
| Roofs of homes, acres | 2,689 | 1,647 | 1,187 |
| Driveways, acres | 914 | 589 | 423 |
| Local street pavement, acres | 2,118 | 1,054 | 769 |
| People living below the 2100 line | 28,026 | 17,139 leave it | 14,404 leave it |

*The city's year, line by line*, at the end state:

- **The tax moves. It does not grow.** The earlier section gave the tax on the new buildings gross,
  $141.1M | $97.0M a year. The homes on blocks left pay $165.9M | $120.3M
  today: they are 47% | 34% of everything the city taxes. Net, the city is
  between -$24.8M | -$23.3M a year (the homes left worth nothing) and
  +$25.3M | +$12.3M (their land keeps its assessed value), against $345.1M of real
  property tax (FY2026). Owners carry the other side of it: the buildings on the homes left are assessed at
  $9.48B | $6.96B, and nothing in an infill-only path pays for them. In the regional plan the
  fund's swap does.
- **Streets: the state's money, not the city's.** Blocks left hold 624 | 436 lane-miles of local
  street. The state pays the city $16,907 a lane-mile for them, $10.6M | $7.4M a year, and state
  aid is 97% of what the city spends running its streets; the city's own money in it is $1.1M.
  Close a street and the payment goes with it, so there is nothing to move to building. What closing ends is a need
  the city does not meet: resurfacing those lane-miles at the asphalt's life would take
  $6.2M to $9.4M | $4.4M to $6.5M a year,
  and the city spends about $6M a year resurfacing all 2,186 of its lane-miles. And the jobs stay: only
  345 | 251 of those lane-miles are on blocks with fewer than ten jobs.
- **Fire: about half the sites, in different places.** The City lists 14 fire stations; Fire-Rescue is
  $68.6M (FY2026), $4.9M a station. By the rule used above (1.5 road miles), the stations on
  the map reach 88% of residents. That reach takes 13 well-placed sites for today's
  city and 7 | 8 after, because the lived-in ground roughly halves. But
  8 | 7 of the stations on the map stand on blocks left, and without them reach falls to
  83% | 82%. So the denser city wants fewer stations in different places, and a new
  one is not cheap: replacing Fire Station 9 is $11.0M in the capital plan. On spending, the
  density study above found fire budgets follow people, not ground. The saving is somewhere between nothing and
  $31.6M | $26.4M a year; the top of that range assumes spending follows sites, which the evidence
  we have says it does not. We have not looked at what the stations left could be used for.
- **Police: nothing to close.** The City's facility listing shows two precincts, an operations center and a training
  center. The $96.4M (FY2026) follows people and calls, not ground.
- **Storm water: no money for parks, a lot of ground for water.** The fund is $25.9M (FY2027), all of it fees:
  $15.12 a month a home, and the same for each 2,000 square feet at a business. 36% of it is debt service;
  operations and maintenance are $6.7M and street sweeping $4.3M. Sweeping is the part that
  follows streets: $0.7M to $1.2M | $0.5M to $0.9M of it is on the local streets left. The
  pipes and the debt stay. The homes left pay $8.7M | $6.0M of the fees; if the new buildings were billed
  by their roofs (317 square feet a home) they would pay $1.4M | $0.9M. We have not read how
  the city bills apartment buildings. The gain is on the ground: the roofs and driveways of the homes left are
  2,236 | 1,610 acres, 16% | 11% of Norfolk's mapped hard ground, against
  15.5 | 19.0 acres of pocket parks. Taking them up is not priced, and nothing in the path makes it happen.
- **The sea.** 17,139 | 14,404 of the 28,026 people living below the 2100 line move to dry
  ground, as a side effect of moving to where the test passes. For scale, the city has appropriated $184.2M to
  the floodwall from FY2023 to FY2027, $74.6M of it the state's, and says: "Our ability to pay the required
  non-federal match is dependent on the state’s support."†
- **Buses.** Norfolk pays HRT $10.0M for regular bus service (FY2027), 30% of what the bus
  hours in Norfolk cost to run. Every route every 15 minutes adds $64.5M; at today's share the city's part is
  $19.6M.
- **Cars.** If each household that newly passes gave up one car, 49% | 44% of Norfolk's cars go, and the
  car tax ($63.1M in FY2022, a figure that includes business property) falls by at most
  $31.2M | $27.9M. The parking fund ($25.1M; 14 garages, 10 lots, over 18,000 spaces) carries
  $9.5M a year of debt service, which does not fall with the cars.
- **School buses.** Pupil transportation was $13.2M (FY2022). Residents within a mile's walk of a school on
  the map go from 91% to 96% | 96%. We don't know who is bused today, so no
  saving is claimed.

Added up at its worst (the homes left worth nothing, the car tax at its most, the city paying for all the added
buses, no saving on fire) the general fund is -$56.0M | -$115.7M a year. At its best (the land
keeps its value, fire spending follows sites, today's share of the buses, no car tax lost) it is
+$56.9M | +$19.0M. There is no dependable surplus to spend.

*Capital.* The building is $11.47B | $7.89B, or $417.1M | $286.8M a year at the pace that
finishes in 27.5 years. The city's five-year general capital plan is $439.1M, $87.8M a year, and
every fund in it together is $1.17B. Its bonded debt, revenue bonds included, is $1.45B, and
the budget says the plan "maintains a tight alignment with these ratios throughout the entire five-year period".† So
the building is 26 | 18 times the five-year general plan. A tenth of that plan, put into homes, is
$5,053 | $7,350 a home built, worth $264 to $287 | $384 to $418 a year to the household in
it. The capital plan can seed. It cannot carry.

*A renter's first year.* A renting household pays $23,718 a year today: $15,710 of rent and
$8,008 for its 1.24 cars. 25,957 | 17,845 renting households move. In a new home with no car
(the first two columns are today's buses; with frequent buses each differs by under $150):

| The new home | A year | Against today | Across every renting household that moves |
|---|---|---|---|
| At a landlord's return | $27,735 | $4,016 more | $104.2M more | $74.3M more |
| Held in common, the public's rate, the state housing agency's floor for running it | $19,754 | $3,964 less | $102.9M less | $69.5M less |
| ...with that agency's vacancy and coverage cushions | $23,175 | $543 less | $14.1M less | $8.2M less |
| Held in common, Aaa bonds, the same floor | $20,904 | $2,814 less | $73.0M less | $48.9M less |
| ...with the cushions | $24,598 | $880 more | $22.8M more | $17.4M more |
| Held in common, the public's rate, running costs at 40% of a new home's market rent | $24,046 | $327 more | $8.5M more | $8.1M more |

The floor is Virginia Housing's, for a tax-credit building: operating expenses of "at least $4,500 per unit excluding
replacement reserves and assuming the tenant is paying own utilities",† reserves of $250, vacancy of 7% and debt
coverage of 1.15. We add $2,052 a year for utilities, the gap between Norfolk's median gross and contract
rent. A second check, from the Census: the median gross rent in Norfolk homes built in 2020 or later is $1,959 a month
against $1,417 for all homes. That is $23,508 a year, from only 1,076 renting households, so the margin
is wide. Median to median, a renter who moves to one and gives up 1.24 cars is $1,504 a year ahead. That is
not like for like: we don't know how big those homes are.

What each thing the city holds is worth to that household, a year: no tax on the building, $2,952; the
public's rate in place of Aaa's, $1,150; each $10,000 of capital put in, $522 to $568; the ground for
nothing, $421 to $459 | $490 to $534 (the city, its schools and its housing authority hold 144 | 87 acres of
the ground used). Taking no tax on the new buildings would cost the city $141.1M | $97.0M a year, on top of the
tax it loses on the homes left.

Our reading. The city's budget does not shrink with its footprint in any way it can spend: the state pays for the
streets, fire and police follow people, storm water is fees and pipes, and the tax base moves from one set of
buildings to another. What decides a renter's first year is how the home is held. At a landlord's return the renter
is $4,016 a year behind, and no line in the budget covers $104.2M | $74.3M a year. Held in common
at the public's rate, on the state housing agency's own floor, the renter is $543 to
$3,964 a year ahead in year one. So the numbers describe what Jason named: resilient social housing, on
dry ground, with no car. What the city can add cheaply is its lots, its credit and its zoning. Whether
$543 a year counts as a clear win is his call, not the model's. (Those rows pay the debt level in real terms;
at fixed rates, and with payments that rise with the rent, see the land-trust section below.)

Limits. The model moves residents only: what becomes of the homes, streets and pipes on blocks left is not modelled,
and a street or a main is only spare if every home on it is left. The street classes are our reading of the City's
layer, which has no key; local streets come to 1,132 lane-miles at two a street, against the 2,186 the city
keeps in all. Fire stations and schools are OpenStreetMap's, which shows 23 fire stations in Norfolk, the bases'
included, against the City's 14; the reach rule is a straight-line stand-in for a response time. Budget figures mix
years (FY2022 from the state auditor, FY2026 and FY2027 from the city's adopted budgets). The state agency's floor
is a floor for a tax-credit building, not a measured cost for these, and we do not know whether it counts real
estate tax; the tax on a new home at the full rate would be $3,051 a year. Fares are not in the renter's
column, and neither are the taxes that would pay for the buses. No rent, price or vacancy is modelled.

Sources: City of Norfolk, [FY2027 Adopted Budget](https://www.norfolk.gov/DocumentCenter/View/113163/FY-2027-Adopted-Budget-Document---Digital)
(fee schedule, p. 66; debt measures and outstanding debt, pp. 76-78; Hampton Roads Transit, pp. 388-389; Parking
Facilities Fund, pp. 441-442; Storm Water Management, pp. 446-447; capital plan fund summary, p. 481; floodwall, p. 488;
Fire Station 9 in the capital plan), read in the document's own text, and the FY2026 Adopted Budget figures already
in `data/scripts/tax_bill.py`; the City's facility listing on norfolk.gov for the stations and precincts; Virginia
Housing, [Federal Housing Credit Manual, 1/1/2025](https://s-www.virginiahousing.com/-/media/docs/partners/rental-housing/rental-financing-tax-credits/how-does-it-work/2025-federal-housing-credit-manual.pdf),
section 6.3; Auditor of Public Accounts, Comparative Report of Local Government Revenues and Expenditures, FY2022
(`data/raw/flows/apa22.xlsx`); Census Bureau, American Community Survey 2024 1-year, tables B25111, B25036, B25058
and B25064, Norfolk city. † re-read by us in the source's own text.

Run, from `data/`: `python3 scripts/infill_norfolk.py score`, then `python3 scripts/infill_norfolk_city.py` (about a
minute), `python3 scripts/infill_norfolk_money.py` and `python3 scripts/infill_norfolk_books.py`.

**Norfolk alone: renting or buying through a land trust, with public money a layer at a time**
(`data/scripts/infill_norfolk_clt.py`, `data/output/infill_norfolk_clt.json`). Jason, 12-12: "I wonder if we could
tilt the rent vs buy equation for a car free Norfolk if we use a blended public cap stack and infill CLT". The
household is the books' renting household, $23,718 a year today for rent and cars, moving into one of the
new homes ($248,067, of which the ground is $8,067) with no car. Figures are year one, with today's
buses; with every route every 15 minutes each differs by under $150, and totals are given for both.

*A correction to the books first.* Their "held in common" rows paid the debt in a level payment in real terms, which
rises with prices every year. A lender wants year one covered, and a fixed-rate bond asks the same dollars every
year, so year one costs more. With the agency's cushions on: the books had $23,175, $543 less than today. At fixed
payments at the city's own borrowing cost it is $24,458, $740 more; at the Treasury's 30-year rate,
$27,963, $4,245 more. With the debt's payments rising 2% a year, as fast as the agency lets rents rise,
it is $20,671, $3,048 less. So the renter's year-one win holds only if the debt is shaped like the rent.

*Rent against buy.* "Buy through the trust": the trust keeps the ground and leases it for the ground's cost at the
city's rate ($455 a year); the household buys the building on Virginia Housing's terms, 3% down (1% its own,
$2,400, and 2% a grant, $4,800) and a 30-year fixed loan for the rest. The market's rate is
7.21% (2026-12-03), Aaa bonds 6.02% (2026-12-10) and the city's own borrowing cost 3.794%. Running costs are the same building's
whichever way it is held, at two levels: the state housing agency's floor, and what Norfolk's owners without a
mortgage pay today.

| The same new home, no car | Year one, the agency's floor | Year one, owners' running costs | Principal paid: year one, by year ten |
|---|---|---|---|
| Rent, at a landlord's return | $27,735, $4,016 more | $27,735, $4,016 more | none |
| Rent, held in common, the city's cost, fixed payments | $24,458, $740 more | $26,996, $3,277 more | none |
| ...the debt's payments rising 2% a year | $20,671, $3,048 less | $23,209, $510 less | none |
| ...at Aaa bonds' rate, rising 2% a year | $25,125, $1,406 more | $27,662, $3,944 more | none |
| Buy the whole home, no trust, the market's rate | $26,422, $2,703 more | $28,782, $5,063 more | $2,347, $33,130 |
| Buy through the trust, the market's rate | $26,238, $2,520 more | $28,599, $4,880 more | $2,271, $32,053 |
| ...at Aaa bonds' rate | $24,042, $324 more | $26,402, $2,684 more | $2,848, $37,876 |
| ...at the city's own borrowing cost | $20,264, $3,454 less | $22,625, $1,094 less | $4,248, $50,678 |

What tilts it:
- **The rate.** Bought through the trust, the move from the market's rate to the city's cost is worth
  $5,974 a year. Buying comes out level with today at a first-mortgage rate of 5.84% (the floor) or
  4.47% (owners' costs), and $2,500 ahead at 4.38% or 2.88%.
- **At the same public money, buying beats renting.** At the city's cost, buying is $406 | $584 a year cheaper than
  renting the same home, before the $4,248 of principal the owner has paid down by the end of year one. An owner
  carries no vacancy allowance and no lender's coverage cushion; a rented building has to.
- **Soft money goes further bought than rented.** A no-interest loan repaid at resale, which the trust keeps in the
  home, takes $72,535 a home bought against $96,019 rented to bring the year to 30% of the median renting
  household's income ($15,441) on the floor; $108,027 against $142,613 on owners' costs. For every renting household
  that moves, on the floor: $1.88B bought against $2.49B rented | $1.31B against $1.74B. Each soft dollar in an owned
  home also lowers the trust's formula price, and Virginia's law tells the assessor to weigh that price (below). On
  owners' costs, $2,500 ahead takes $21,147 a home bought against $36,542 rented.
- **The ground does little here.** It is 3% of the home's cost on these lots, so the trust's usual move, taking
  the land out of the price, is worth $183 a year. What the trust adds is the resale formula, which keeps the
  soft money in the home for the next buyer, and the tax rule.

The law. Virginia defines a community land trust as a community housing development organization that "Acquires
parcels of land, held in perpetuity, primarily for conveyance under long-term ground leases", "Transfers ownership
of any structural improvements located on such leased parcels to the tenant" and "Retains a preemptive option to
purchase any such structural improvement at a price determined by formula that is designed to ensure that the
improvement remains affordable to low-income and moderate-income families in perpetuity" (Code of Virginia
§ 55.1-1200).† In valuing a home on a trust's ground under a lease of at least 90 years, "the duly authorized real
estate assessor shall consider: 1. Restrictions on the price at which the improvements may be sold" and "2. The
amount of debt incurred by the owner of the improvements" that "earns no interest and requires no repayment prior
to" a later loan's payoff or a sale (§ 58.1-3295.2), which is the soft loan above; for the trust's own ground the
assessor "shall utilize the income approach".† The formula must keep the homes affordable to families "earning less
than 120 percent of the area median income".† We have taxed a trust home at its formula price; the law says the
assessor must weigh it, not that the two are equal.

*Who it reaches.* Of Norfolk's 53,013 renting households, the share whose income covers a year at 30%: today,
50.5% for the average rent alone and 27.7% for rent and cars. Bought through the trust at the city's cost,
36.4% | 29.4% (floor | owners' costs); rented at the city's cost with rising payments, 35.2% | 28.5%;
bought at the market's rate, 23.9%. Virginia Housing lends up to a "Maximum 50% debt-to-income ratio";†
at half of income, 62.4% could carry the trust home at the city's cost. A clear win against today reaches more
renters than the 30% line does: today's rent and cars already take 46% of the median renter's income.

*Where the money would come from.* If every renting household that moves bought, the first mortgages would come to
$6.04B | $4.15B. Virginia's constitution caps a city's bonds at "ten per centum of the assessed valuation of the real
estate in the city or town subject to taxation",† about $2.89B on the roll we read, against $1.45B the city owes now. Two
classes sit outside the cap: bonds approved by the voters "for a supply of water or other specific undertaking from
which the city or town may derive a revenue", for as long as the undertaking pays its way, and bonds "payable
exclusively from the revenues and receipts of a water system or other specific undertaking".† Whether lending to
buyers is such an undertaking is a question for a lawyer. (Lending the city's credit to buyers at all runs into Article X, Section 10; see the next section.) Virginia Housing already lends to first-time buyers on its
own bonds; we did not find its rates at source. The city's 3.794% is its sale of October 15, 2025: "$256,110,000 in
General Obligation Capital Improvement and Refunding Bonds at a true interest cost of 3.794 percent".† The soft money
to reach 30% for everyone, $1.88B bought, is 4.3 times the five-year general capital plan.

Our reading. The tilt is real, and it comes from the rate and from who carries the risk, not from the land. At the
city's own borrowing cost, a renting household that buys a trust home and gives up its cars is $3,454 a year
ahead in year one, on the agency's floor, with no soft money, and has paid down $4,248; renting the same home
held in common costs about the same in cash and builds nothing. At the market's rate the same purchase is $2,520
behind. The trust's buy-back at the formula price is what lets a renter who lives year to year buy: the way out is
promised, and only 1% of the price is their own money. Reaching the 30% line, rather than beating today, takes soft
money in the billions, and bought is cheaper than rented.

Limits. Running costs are the same for renting and buying, and neither level is measured for these buildings. Owners'
costs are the Census median for owners without a mortgage ($775 a month on homes worth a median $279,600; tax, insurance,
utilities and fees), with the tax put back at this home's value, the renters' utility figure taken out and the agency's
$250 of reserves added; it counts repairs only through fees. Mortgage insurance and closing costs are left out, so
the market's rows read low. The trust's lease fee is set at the ground's cost; real trusts set their own. Equity here
is principal paid; a resale formula's share of any rise in value is not modelled. The 30% shares assume every renting
household pays the averages. The city's rate is a two-series sale of mixed maturities, used as a 30-year rate, and
payments that rise 2% a year cost more interest over the life of the debt. Virginia Housing's income and price limits
were not read.

Sources: Virginia Housing, [Home Loan Options](https://s-www.virginiahousing.com/-/media/docs/homebuyers/home-loans/home-loan-options.pdf)
("3% down payment or as low as 1% down with our Down Payment Assistance Grant (bond only)", "Maximum 97% loan-to-value",
"Maximum 50% debt-to-income ratio"; the grant is "2% – 2.5% of the purchase price, depending on which type of Virginia Housing mortgage loan you
receive")†;
Code of Virginia [§ 58.1-3295.2](https://law.lis.virginia.gov/vacode/title58.1/chapter32/section58.1-3295.2/) and
[§ 55.1-1200](https://law.lis.virginia.gov/vacode/title55.1/chapter12/section55.1-1200/); Constitution of Virginia,
[Article VII, Section 10](https://law.lis.virginia.gov/constitution/article7/section10/); City of Norfolk,
[2025 Annual Comprehensive Financial Report](https://www.norfolk.gov/DocumentCenter/View/108552/2025-Annual-Comprehensive-Financial-Report-PDF);
Freddie Mac's weekly 30-year fixed rate, Moody's Aaa corporate yield and the Treasury's 30-year yield, from FRED
(`data/raw/flows/fred/`: MORTGAGE30US, DAAA, DGS30); Census Bureau, American Community Survey 2024 1-year, tables
B25088, B25097, B25118 and B25119, Norfolk city. † re-read by us in the source's own text.

Run, from `data/`, after the books: `python3 scripts/infill_norfolk_clt.py`.

**Norfolk alone: the layout if the money works, and streets with no parked cars**
(`data/scripts/infill_norfolk_layout.py`, `data/output/infill_norfolk_layout.json`, `data/output/infill_norfolk_layout.png`).
Jason, 12-12: "I don't think it's legal for cities to subsidize mortgages in VA? I could be wrong but I'm just trying to
figure out housing affordability. I wonder if a clause forbidding renting these units would keep them from being
scalped, but I'm not sure how many Norfolk renters can afford a down payment. What would the new city layout be if we
can figure out financing? How many people, where, and what are their lives like? No street parking anymore - how does
that alter the grid?" Figures are for today's buses | every route every 15 minutes, as in the sections above.

*Who can lend.* Jason is right about the city's own credit. The Constitution of Virginia, Article X, Section 10:
"Neither the credit of the Commonwealth nor of any county, city, town, or regional government shall be directly or
indirectly, under any device or pretense whatsoever, granted to or in aid of any person, association, or
corporation".† So the land-trust section's best row, a first mortgage at the city's own borrowing cost, is probably
not something the city can lend on its general credit; that is a lawyer's call, and we read it as a no. Two public
bodies can lend. A housing authority "shall constitute a political subdivision of the Commonwealth", and may "make
grants, loans or refinance loans made by others for assistance in planning, development, acquisition, construction,
repair, rehabilitation, equipping or maintenance of commercial, residential or other buildings", with the local
governing body's approval outside its designated areas (Code of Virginia § 36-19, item 9).† Virginia Housing may
"invest in, purchase or to make commitments to purchase, and take assignments from mortgage lenders, of notes and
mortgages evidencing loans for the construction, rehabilitation, purchase, leasing or refinancing of residential housing
for persons and families of low and moderate income" (§ 36-55.32).† Whether the credit clause reaches an authority's
own loans is also a lawyer's call; we did not read the cases. And Norfolk already helps buyers through its housing
authority: "The Homeward Norfolk Program provides up to $40,000 in down payment and closing cost assistance to
first-time homebuyers with household incomes between 80 and 120 percent area median income who are purchasing a home in
Ingleside, Monticello Village or Oakdale Farms. Homebuyers with household incomes under 80 percent of area median income
may be eligible for up to $60,000 in down payment and closing cost assistance."† We did not read its terms; search
results describe such help as a deferred loan repaid at sale, which is how we model it.

So we priced the trust's purchase at the market's rate (Freddie Mac's 7.21%) with a deferred second of Homeward's two sizes,
against today's $23,718 for rent and cars:

| Buying a trust home, the market's rate | Year one, agency's floor | Year one, owners' costs today | Fits 30% of income (floor) |
|---|---|---|---|
| no second | $26,238 (+2,520) | $28,599 (+4,880) | 23.9% of renters |
| a $40,000 second | $22,583 (-1,135) | $24,943 (+1,225) | 29.4% |
| a $60,000 second | $20,755 (-2,963) | $23,115 (-603) | 34.9% |
| (the city's own rate, for comparison) | $20,264 (-3,454) | $22,625 (-1,094) | 36.4% |

A $60,000 second does almost what the city's rate would. For every renting household that moves it comes to
$1.56B | $1.07B, 3.5 | 2.4 times the city's five-year general capital plan,
repaid at each resale rather than spent. *Renting it out.* The trust's ground lease can require the buyer to live in the
home, and the trust's option to buy back at the formula price (§ 55.1-1200) already takes the gain out of a quick
resale; we have not read a Virginia trust's lease to see how they word it. *The down payment.* With Virginia Housing's
grant the buyer's own money is 1% of the building, $2,400; the binding tests are a credit score
(640 for Virginia Housing's loans) and Homeward's income floor, "at least $25,000", which 76% of Norfolk's renting
households clear. We did not measure renters' savings or credit.

*How many, where.* The same residents, 223,560 off the bases today, live on 17.1 | 22.3
square miles instead of 37.3: 5,991 to 13,030 | 10,020 a square mile where
people live. (The totals after differ from today's by under 0.6%; we did not trace why.) 119,487 | 82,148
people, 53% | 37%, move into 5,311 | 3,651 courtyard buildings of nine homes
on 695 | 478 acres of lots, 44 | 30 years at Norfolk's permit pace. The largest
arrivals are on lots in no civic league (the commercial corridors and their parking: 60,253 | 37,501),
then Downtown (5,736), Lamberts Point (5,306 | 7,695), Fox Hall,
Greenwood-Elmhurst-Norview Heights, Military Circle and Ghent. The largest departures (today's buses | frequent):
Bayview 9,675 (all) | 7,968; East Ocean View 8,122 (all) | 8,122; Northside 7,163 (all) | 3,521; Ocean View 3,854 (all) | 2,264; Willoughby 3,011 (all) | 3,011;
Wards Corner 3,432 (all) | 3,432. 30 | 18 civic leagues are emptied by the rule, most of them on the north shore
and the low ground; 17,139 | 14,404 of the 28,026 people living below the 2100 line move to dry ground (the section on
the ground the path empties). This is what the model's rule does, moving people off blocks that fail the car-free
test; it is not a plan to empty them, and frequent buses keep more of them lived in.

*Their lives.* The median resident's fifteen-minute walk (a 928 m circle) holds 5,820 people today and
15,820 | 11,990 after; the resident in the thinnest tenth goes from 3,090 to 4,990 | 3,820.
By the density ladder, that walk keeps 12 of 52 kinds of place open for the median
resident today and 27 | 23 after (5 to 11 | 7 for the thinnest tenth).
What the median resident gains, today's buses: physical, occupational or speech therapist; gym; independent artists, writers and performers; pharmacy; liquor store; convenience store; bar; other personal care (incl. massage); clothing store; parking lot or garage; private school; auto parts store; jewelry store; dollar store; dry cleaner. (The ladder counts places as American counties have them,
parking lots included.) Still out of a walk's reach: a bakery, a barber, a laundromat, a vet, a florist, a hardware
store, a theater company. The infill rules open 16 | 13 groceries and 13 | 10 pharmacies and add 62 | 76
pocket parks (15.5 | 19.0 acres). Residents within a mile's walk of a school: 91.3% to
95.9% | 95.9%. Within 1.5 road miles of a fire station: 87.6% to
87.8% | 89.6%; that reach takes 13 well-placed sites for today's city and 7 | 8
after (the section on the ground the path empties).

*Streets with no parked cars.* We measured curb-to-curb width every 50 m along Norfolk's street
centrelines against the city's pavement polygons (20,280 cuts). Local streets (456 of 566 miles
measured): median 25.8 ft (a tenth under 19.1, a tenth over 31.7); 33% are at least 28 ft and
13% under 20. Arterials and collectors (201 miles): median 34.0 ft. The International
Fire Code's rule is that "Fire apparatus access roads shall have an unobstructed width of not less than 20 feet (6096
mm)" (section 503.2.1, read in two published copies of the code, not Virginia's adoption).† With no parked cars, a
local street keeps its 20-ft clear lane and has the rest to give: 366 acres citywide, 166 | 220 of them on the
ground people live on after. Driveways there are 305 acres more. In the ground people live on
after (today's buses), arterials and collectors run 132.7 miles over 20.6 square miles, which in a square grid is a
through street about every 500 m, with local streets about every 270 m between them (our arithmetic).
So the grid sorts itself: the through streets carry the buses, deliveries and fire engines, and the local streets
inside each roughly 500-m square carry no through traffic and no parked cars. A 26-ft local street becomes a 20-ft
lane people share with the odd truck, and 6 ft of planting, benches or play.

Limits. The layout is the infill path's; homes are placed on lots by the model's rules, not designed. Kinds of place
are what US counties sustain at a density, not a forecast for a street. Widths are pavement polygons against
centrelines, so medians, turn lanes and pavement at junctions count; we dropped cuts that met no pavement. Taller
buildings can trigger wider fire lanes under the code's appendix where a city adopts it; we did not read Virginia's
or Norfolk's adoption. Homeward's terms beyond its web page, Virginia Housing's income and price limits, and renters'
savings and credit were not read.

Sources: Constitution of Virginia, [Article X, Section 10](https://law.lis.virginia.gov/constitution/article10/section10/)†;
Code of Virginia [§ 36-19](https://law.lis.virginia.gov/vacode/title36/chapter1/section36-19/)† and
[§ 36-55.32](https://law.lis.virginia.gov/vacode/title36/chapter1.2/section36-55.32/)†; City of Norfolk,
[Strengthening Neighborhoods](https://www.norfolk.gov/5222/Strengthening-Neighborhoods)†; International Fire Code
section 503.2.1 as published by the [North Carolina Department of Insurance](https://ncdoi.com/OSFM/RPD/PT/Documents/QuickDrills/CodeReview/Code%20Quick%20Review-Fire%20Apparatus%20Specifications%20Part%20I%202pg.pdf)
and the [City of Pasadena, Texas](https://pasadenatx.gov/DocumentCenter/View/1440/International-Fire-Code---Fire-Department-Access-PDF)†;
City of Norfolk street centrelines and pavement polygons (`data/raw/streets.geojson`, `data/raw/pavement.geojson`);
civic leagues from the assessor's parcel records. † re-read by us in the source's own text.

Run, from `data/`, after the land-trust script: `python3 scripts/infill_norfolk_layout.py`.

**Norfolk alone: how frequent the buses must be to keep people where they live, and the carbon of buses against
moving** (`data/scripts/infill_norfolk_sweep.py`, `data/scripts/infill_norfolk_carbon.py`,
`data/output/infill_norfolk_sweep_runs.json`, `data/output/infill_norfolk_carbon.json`). Jason, 12-12: "You said
frequent buses preserve neighborhoods. How frequent? And what's the relative carbon impact tradeoff between running more
buses and moving people if we're going to stay car free? How many people have to move for car free to also be carbon
neutral?" Then: "We should assume battery buses!" So the buses below are battery buses on today's Virginia grid, with
diesel, what HRT runs now, in brackets for comparison.

We ran the infill path again with every route at least every 60, 30, 20, 10 and 7.5 minutes (reach.py's FREQ rule,
timed for origins in Norfolk's blocks only; the 15-minute run on those origins gives exactly the full run's 82,148
movers). Bus hours are Norfolk's part of HRT's timetable at each frequency, as the money section counts them. Carbon, in
tonnes of CO2 (sources below):

| Buses | People who move | Bus revenue hours a year in Norfolk | Cost a year | Buses, t a year, battery (diesel) | Building, t once | Homes, t saved a year | Movers whose home savings equal the buses, battery (diesel) |
|---|---|---|---|---|---|---|---|
| today's buses | 119,487 | 262,855 | $33M | 2,152 (7,858) | 1.86M | 104,650 | 2,457 (8,972) |
| every 60 minutes | 118,685 | 305,494 | $38M | 2,501 (9,133) | 1.84M | 103,948 | 2,856 (10,428) |
| every 30 minutes | 107,372 | 418,533 | $53M | 3,427 (12,512) | 1.67M | 94,039 | 3,912 (14,286) |
| every 20 minutes | 93,973 | 618,570 | $78M | 5,064 (18,493) | 1.46M | 82,304 | 5,782 (21,115) |
| every 15 minutes | 82,148 | 776,755 | $98M | 6,359 (23,222) | 1.28M | 71,948 | 7,261 (26,514) |
| every 10 minutes | 58,527 | 1,167,818 | $147M | 9,561 (34,913) | 0.91M | 51,260 | 10,916 (39,863) |
| every 7.5 minutes | 59,039 | 1,539,602 | $193M | 12,605 (46,028) | 0.92M | 51,709 | 14,392 (52,553) |

*How frequent.* Each step up keeps more people home: every 30 minutes spares 12,115 moves, every 15
spares 37,339, every 10 spares 60,960, half of them. Past every 10 minutes it stops: every 7.5 minutes keeps no more. Of
the 58,527 who still move at every 10 minutes, 37,847 already reach work and the airport or station by bus;
they move because no pharmacy (44,900 short) or grocery (24,449 short) is within 20 minutes, and their own
blocks are too thin to keep one open. Past that point the limit on keeping a neighbourhood is its shops, not its buses.

*The carbon trade.* A battery bus's revenue hour emits 8.2 kg of CO2 on today's Virginia grid (29.9 kg at HRT's
2024 diesel rate). Each mover's new floor carries 15.5 t once (14.1 to 19.3). A person who
leaves a detached house for an apartment in a building of five or more saves 0.88 t a year at home on today's
grid (2.16 t against 1.28 t), so a mover's building is repaid in 18 years. Against today's buses, every 15
minutes avoids 0.58M t of building but adds 4,207 t a year of battery buses (15,364 t if diesel) and gives up
32,703 t a year of home savings; moving more comes out lower in carbon after 16 years with battery buses on today's
grid (12 with diesel), and 34 on a clean grid with homes still burning gas. Every 10 minutes: 16 (12) and 34. If the grid is clean
and homes are electric too, the yearly terms go to zero, only the building counts, and frequent buses win outright.

*Carbon neutral.* No number of movers makes a gas furnace neutral. On today's grid the home savings of the last
column's movers cancel the battery buses' yearly CO2: 2,457 to 14,392 movers (8,972 to 52,553 if the buses burned
diesel). Every frequency moves far more people than that, so each year the car-free city's buses are more than paid for
by its homes; its building, 0.9M to 1.9M t, is the carbon debt. Truly neutral takes clean power for the buses and
electric homes, and then the fewer people move, the less carbon. For scale, Norfolk's 94,457 households' driving emits 0.64M to 0.95M t a year at the project's
two yardsticks (17,000 miles a household at 400 g a mile; the climate study's 10.1 t a metro household). Giving up the
car saves more in a year than the busiest bus schedule here emits in a decade, and repays the most building in two to
three years.

Our reading. The choice between buses and moving is small beside the choice to give up the car; on carbon it comes
down to the grid. While Virginia's grid and homes burn gas, moving into apartments is the lower-carbon path after about
16 years. Once they don't, frequent buses that keep people home are. Either way the pharmacy, not the bus, sets the
floor on who has to move.

Limits. The home figures are the South's averages by housing type from one survey year: apartments' lower use partly
reflects smaller and different households, new buildings built to today's code would use less than the average
apartment, and old houses can be retrofitted; we take the movers as all leaving detached houses, which overstates the
saving where they don't. The building figure is nine California buildings over a 60-year life, so it counts
replacements; nothing is counted for the houses left behind. Bus carbon is the grid's CO2 for battery buses (and tailpipe CO2 for
diesel), not fuel's upstream. The battery figure is the national median and diesel per hour HRT's 2024 average; buying
battery buses and chargers is not costed here, so the cost column is still HRT's hourly cost today; frequency
adds runs to today's patterns, not a redesigned network. The cars are context at two yardsticks, not measured.

Sources: EPA, [GHG Emission Factors Hub 2025](https://www.epa.gov/system/files/documents/2025-01/ghg-emission-factors-hub-2025.pdf)
(diesel fuel 10.21 kg CO2 a gallon; natural gas 53.06, propane 62.87 and distillate fuel oil no. 2 73.96 kg CO2 a
million Btu; eGRID subregion SRVC, SERC Virginia/Carolina, 590.2 lb CO2 a MWh)†; National Transit Database,
[2022–2025 Fuel and Energy](https://data.transportation.gov/d/8ehq-7his) and 2024 metrics (`data/raw/ntd/`; HRT bus,
directly operated, 2024: 2,251,807 gallons of diesel over 8,841,349 miles; 769,031 revenue hours); EIA, Residential
Energy Consumption Survey 2020, [table CE1.4](https://www.eia.gov/consumption/residential/data/2020/c&e/pdf/ce1.4.pdf)
and [table CE2.4](https://www.eia.gov/consumption/residential/data/2020/c&e/pdf/ce2.4.pdf)†; Carbon Leadership
Forum, [The California Carbon Report](https://digital.lib.washington.edu/researchworks/bitstreams/5db4c2ff-0689-409c-8b0b-2768a521a0c6/download)
(May 2024), Table B1: residential multi-family embodied carbon, median 330 kg CO2e a m2, quartiles 300 and 410, n=9†.
† read by us in the source's own text or file.

Run, from `data/`: `python3 scripts/infill_norfolk_sweep.py prep`, the reach.py runs in that script's docstring, then
`SWEEP=f60,f30,f20,f15,f10,f7 python3 scripts/infill_norfolk.py score` and `python3 scripts/infill_norfolk_carbon.py`.

**Are the density curves measuring cars? Shops per person at the same density, with fewer cars**
(`data/scripts/density_cars.py`, `data/output/density_cars.json`, `data/output/infill_norfolk_cars_*.json`). Jason,
12-12: "I'm wondering if some of these shop density figures are confounded by driving cost and behavior".

The viability model reads, for each kind of place, how many US counties keep per 100,000 residents at each density.
Dense counties are also the ones with few cars: the counties in the curve's two densest bands (Philadelphia, San
Francisco and Boston; then New York's boroughs) average 1.03 and 0.58 vehicles a household, against 1.6 to 2.0
everywhere else (Hampton Roads 1.89, Norfolk 1.60). So the curve could be measuring cars as much as density.

The test, for each kind: a Poisson fit of its establishments (County Business Patterns 2022) on people, a quartic in
log density, vehicles per household, log median household income and people per household (ACS 2019-2023), in five
ways: all 3,220 counties; counties with a fixed effect for each state, which takes out what differs by state,
including the price of gasoline and insurance; 393 metro areas, so shoppers who drive across a county line stay inside;
the 1,013 counties of 50,000 people or more; and 13,376 ZIP codes compared only with others in their own metro. The
figure is how many times as many of the kind a place keeps per person with half a vehicle fewer per household, at
the same density and income:

| Kind | Counties | Within a state | Metros | Counties 50k+ | ZIPs within a metro | Size (staff a place) |
|---|---|---|---|---|---|---|
| Supermarket | 1.52 | 1.45 | 1.50 | 1.71 | 1.37 | 0.87 |
| Pharmacy | 1.50 | 0.96 | 1.56 | 1.53 | 1.00 | 1.04 |
| Child care | 1.34 | 1.48 | 1.25 | 1.41 | 1.01 | 1.32 |
| Physician's office | 1.03 | 0.87 | 1.05 | 1.00 | 0.89 | 1.42 |
| Convenience store | 2.32 | 1.02 | 3.30 | 2.59 | 1.47 | 0.65 |
| Cafe or snack bar | 0.77 | 0.99 | 0.64 | 0.76 | 0.97 | 0.83 |
| Dentist | 0.72 | 0.81 | 0.67 | 0.70 | 0.63 | 1.03 |
| Car wash | 0.80 | 0.67 | 0.77 | 0.83 | 0.71 | 0.91 |
| General auto repair | 0.87 | 0.74 | 0.87 | 0.95 | 0.89 | 0.93 |
| Self storage | 0.70 | 0.84 | 0.65 | 0.68 | 0.82 | 0.91 |
| Gas station | 1.10 | 0.97 | 1.26 | 1.24 | 0.98 | 0.86 |

(Above 1, more where there are fewer cars. Every kind and its confidence intervals are in the output.)

*The test can see cars.* Car washes, auto repair and self storage are fewer per person where cars are fewer, in every
fit. Gas stations are not, which says the car measure carries more than cars.

*Supermarkets are confounded, in the plan's favour.* At the same density and income, a place with half a car fewer
per household keeps 1.37 to 1.71 times as many supermarkets per person, in all five fits, and they are smaller (0.87
times the staff). So the curve, drawn mostly from car-owning counties, understates what a car-light place keeps. The
same holds for convenience stores in four fits of five, at two thirds the size.

*Pharmacies are the open question.* Car-light counties and metros keep half again as many pharmacies per person
(1.50 to 1.56), but within a state (0.96) and within a metro (1.00) they don't: the difference lies between places,
not between neighbourhoods. It is not the New York area alone; without New York, New Jersey, Connecticut, Massachusetts
and Rhode Island the counties still show 1.39. A state's fixed effect takes out the price of driving and its pharmacy
law and market together, so this test cannot say which one it is. Child care is the same pattern, weaker (1.25 to
1.48, then 1.01 within a metro). Doctors' offices show nothing.

*What it does to Norfolk.* We shifted each kind's curve from the cars its counties have to fewer, using the fit
nearest no effect when all five agree on the direction and no shift when they don't, then ran the infill path again
with the new thresholds (`VIAB=` in `infill_norfolk.py`):

| Thresholds (people within a 15-minute walk) | Supermarket | Pharmacy | Movers, every 15 minutes | Movers, every 10 minutes |
|---|---|---|---|---|
| as now (all US counties) | 5,630 | 8,320 | 82,148 | 58,527 |
| cars as in Philadelphia, San Francisco and Boston (1.03 a household) | 3,720 | 8,320 | 81,051 | 58,289 |
| cars as in New York's boroughs (0.58) | 2,867 | 8,320 | 80,828 | 58,137 |
| the same two, with the all-counties fit, so pharmacies shift too | 3,228 / 2,290 | 4,658 / 3,190 | 51,001 / 43,409 | 26,876 / 23,688 |

Supermarkets alone change little, because the pharmacy is what sets the floor. If the between-places pharmacy figure
is cars and not state law, the people who have to move at every 10 minutes fall by more than half, from 58,527 to
about 24,000 to 27,000.

*Does it compound with density?* Jason, on the result: "Removing cars has a nonlinear compounding effect with
density". We fitted the car effect again with a term that lets it change with density (`by_density` in the output).
Per person, it does not grow with density; it is largest where places are thin:

| Half a car fewer a household, at | 500 a km2 | 2,000 | 8,000 | 25,000 |
|---|---|---|---|---|
| Supermarkets, counties | 1.51 | 1.47 | 1.44 | 1.41 |
| Supermarkets, ZIPs within a metro | 1.56 | 1.38 | 1.23 | - |
| Pharmacies, counties | 1.54 | 1.37 | 1.22 | 1.11 |
| Pharmacies, ZIPs within a metro | 1.19 | 0.99 | 0.83 | - |

The compounding is in the count, not the rate. What a walk holds is the people in it times what each of them keeps
local; density raises the first, fewer cars raise the second, and they multiply. Because a place opens only once its
walk reaches a threshold, a steady multiplier moves every kind's threshold down at once, so the number of kinds a
walk keeps jumps rather than slides. And the multiplier is largest at the thin end, where a neighbourhood is short of
its daily needs: in a dense place the shop is there either way, in a thin one the car is what takes its customers to
the big store on the highway. On today's Norfolk, with nothing built, the median resident's walk holds 5,820 people
(a quarter of residents under 4,477, a tenth under 3,094). The grocery threshold is 5,630 on the national curve and
2,867 with New York's cars, so the share of residents with enough people for a supermarket goes from about half to
more than nine in ten. The pharmacy threshold is 8,320 now (about a tenth clear it) and 3,190 if its between-places
figure is cars (more than three quarters would). In a car-free Norfolk, much of what holds the neighbourhood shop
back is the car, not a shortage of people. The fits compare places as they are; they don't show a place giving up
its cars and its shops coming back, which is the loop the plan relies on.

Our reading. Jason's suspicion holds for groceries: the curves are confounded by cars, and the bias runs against the
plan, so the model's grocery thresholds are cautious. For pharmacies it is the swing question in the whole Norfolk
path, about 30,000 movers, and the next test is the one this can't do: put the price of driving by state (insurance
and fuel) in place of the state's fixed effect, and see whether the pharmacy figure survives. Cafes go the other way,
probably because drive-through coffee is counted with them.

Limits. A car-free Norfolk has no cars at all, which no county has; the shifts above stop at what New York's boroughs
have. Counts are establishments with employees, so one-person shops are missed. The fits compare places as they are,
with all the ways car-light places differ beyond cars, and ZIP-level counts include the whole metro's trips to a
downtown, which is why museums, theaters and hospitals come out high there and are not read. Income and household size
are the only other controls; age is not one.

Run: `python3 -I scripts/density_cars.py` (writes the alternative threshold files), then
`VIAB=density_viability_cars_<name>.json SWEEP=f15,f10 SWEEP_OUT=infill_norfolk_cars_<name>.json python3
scripts/infill_norfolk.py score` from `data/`. Sources: ACS 2019-2023 5-year tables B25044, B19013 and B01003, and
County Business Patterns and ZIP Business Patterns 2022, from the Census Bureau's bulk files.

**Pharmacies: every counter, who runs it, and how many people keep one open**

Jason, on the pharmacy question above: "There's a weird disproportionate effect because a lot of poverty businesses
and convenience stores have a pharmacy arm - think Walmart/Walgreens and rite aid - which makes it difficult for
independent pharmacies to survive. In Barcelona there were boutique pharmacies every 300m or so on a 60sqm footprint".

County Business Patterns counts a pharmacy only when pharmacy is its main business (NAICS 446110). A counter inside a
Walmart, a Kroger or a Costco is counted as the store. So we counted every counter instead, from Medicare's monthly
drug-plan network files. Every pharmacy that some Part D plan lists appears there by its NPI and ZIP; a closed one
drops off. We used June 2022 (County Business Patterns' year) and November 2026, and took names and codes from the
federal provider registry (NPPES). We kept only pharmacies a person can walk into, sorted by name (rules ours, in the
script):
- **counter in a store:** inside a supermarket, warehouse club or general-merchandise chain;
- **drugstore chain:** Walgreens, CVS, Rite Aid and the chains they bought, and any name with four or more counters;
- **health system:** a hospital's, clinic's or health plan's pharmacy;
- **independent:** a name with one to three counters.

The check: chain drugstores plus independents come to 42,346 in June 2022, against County Business Patterns' 42,707
pharmacies. On the density curve they land on the same walk threshold, 8,320.

Counters per 100,000 residents in June 2022, by county density:

| Counties at (people per km2) | Vehicles a household | Census pharmacies | In a store | Drugstore chain | Independent | Health system | Every counter | Share in a store |
|---|---|---|---|---|---|---|---|---|
| under 250 | 2.02 | 12.1 | 4.2 | 5.6 | 8.5 | 1.5 | 20.5 | 21% |
| 250-500 | 1.95 | 11.9 | 5.0 | 6.8 | 5.2 | 1.0 | 18.8 | 27% |
| 500-1,000 | 1.89 | 11.2 | 5.1 | 7.2 | 4.3 | 1.0 | 18.5 | 28% |
| 1,000-2,000 | 1.84 | 11.3 | 4.5 | 7.4 | 3.5 | 1.0 | 17.3 | 26% |
| 2,000-4,000 | 1.79 | 11.6 | 3.3 | 6.8 | 4.8 | 1.0 | 16.9 | 19% |
| 4,000-8,000 | 1.60 | 14.3 | 2.2 | 6.6 | 6.6 | 1.1 | 17.7 | 12% |
| 8,000-16,000 | 1.03 | 19.6 | 1.3 | 8.8 | 10.4 | 1.5 | 23.2 | 5% |
| 16,000 and up | 0.58 | 31.9 | 0.2 | 6.2 | 23.5 | 0.5 | 31.7 | 1% |

"Every counter" includes numbers retired by 2026, which keep no name (0.6 to 1.3 per 100,000).

- **Counted whole, pharmacies barely follow density.** Every county band up to 8,000 a km2 keeps 17 to 21 counters
  per 100,000. The census curve rises with density partly because of format: in the car belt a quarter of counters
  sit inside big stores, and the census counts those as the store.
- **The independent makes a U.** Independents are 41% of counters in the most rural counties, 20% at 1,000-2,000 a
  km2, and 74% at 16,000 and up. Counters inside big stores peak in the same middle band where independents are
  fewest. That is Jason's crowding effect, seen across places. It doesn't show that the big store causes it.
- **Fewer cars change who runs the pharmacy more than how many there are.** Half a car fewer a household, at the same
  density, income and household size (density_cars.py's fits):

| Rate ratio, half a car fewer | Counties | Counties within a state | ZIPs within a metro |
|---|---|---|---|
| Counters in a store | 0.99 [0.89, 1.10] | 1.14 [0.92, 1.42] | 0.58 [0.54, 0.62] |
| Drugstore chains | 1.37 [1.24, 1.50] | 1.00 [0.85, 1.18] | 0.72 [0.68, 0.76] |
| Independents | 1.13 [0.94, 1.36] | 0.85 [0.65, 1.12] | 1.08 [1.01, 1.14] |
| Health systems | 0.78 [0.60, 1.01] | 1.56 [1.20, 2.02] | 1.81 [1.56, 2.11] |
| Every counter | 1.23 [1.13, 1.34] | 1.08 [0.95, 1.23] | 0.93 [0.87, 0.99] |
| Census pharmacies (446110) | 1.50 [1.31, 1.72] | 0.96 [0.80, 1.15] | - |

  Within a metro, car-light neighbourhoods have far fewer counters inside stores and fewer chain drugstores, and more
  independents and clinic pharmacies. The three fits on every counter disagree in sign, so by density_cars.py's
  cautious rule cars don't move the total. The 1.5 that County Business Patterns showed between places partly
  reflects where the counter sits.
- **Which counters closed, June 2022 to November 2026** (off every Medicare plan's list):
  - **in a store:** 2.5% closed, 534 opened (13,833 to 14,024);
  - **drugstore chain:** 17.2% closed, 728 opened (23,290 to 20,073);
  - **independent:** 20.1% closed, 4,009 opened (19,056 to 19,166);
  - **health system:** 7.3% closed, 1,221 opened (3,761 to 4,708).

  Another 3,595 numbers were retired with no name left, so their kind is unknown. Many are probably chain stores,
  which would put the chains' true closure rate higher. In the densest counties chains lost a third. Our reading: the
  counter inside a store is the one that lasts. Independents churn, a fifth closing and as many opening, while the
  chains shrink. "Difficult to survive" holds as churn, not as a national decline.
- **Hampton Roads keeps few independents, and is losing counters.** Every counter went from 16.1 to 12.2 per 100,000
  between 2022 and 2026: chain drugstores from 8.6 to 5.6, independents from 1.8 to 1.5, counters in stores from 4.0
  to 4.3. Nationally independents are 5.5 per 100,000, so Hampton Roads keeps about a third of the national rate. In
  Norfolk, 6 independents were on the 2022 lists and 1 in 2026. One of the 5 that dropped off sat at the children's
  hospital, where a pharmacy under the hospital's own company now appears. Our reading is that it changed hands, so
  not every drop is a closing.
- **North Dakota, where pharmacists must own pharmacies.** A permit needs the pharmacy to be owned by a pharmacist,
  or majority-owned by pharmacists if it is a company (N.D.C.C. § 43-15-35(1)(e)). Permits held on 1 July 1963 and
  hospital pharmacies are excepted. In its rural counties (under 250 a km2), North Dakota has no counters inside
  stores, against 4.2 per 100,000 in the US, and 32.3 counters in all, against 20.5. Of those, 20.8 are independents,
  against 8.5. Its neighbours' rural counties have 19 to 26 counters in all. This is one rural state, and it can't
  separate the law from everything else that differs about North Dakota.
- **Barcelona.** The city's 2024 ground-floor census lists 957 active pharmacies (activity 2002000, named as a
  pharmacy, not a parapharmacy). That is 52 per 100,000 on GHSL's 1.83 million people, or one per 1,900 residents.
  Half are within 151 m of the next pharmacy (a quarter within 118 m, nine in ten within 213 m), and 96% are within
  250 m of another. Only 4 are in a market, gallery or mall. The census holds no floor area, so the 60 m2 is
  unchecked; the spacing is closer than "every 300m". Spanish law, read at source:
  - Only pharmacists may own and run a pharmacy open to the public (Ley 14/1986, art. 103.4).
  - A pharmacy can be sold only to another pharmacist (Ley 16/1997, art. 4.1).
  - A new pharmacy needs a population module: 2,800 people in general, up to 4,000 by region, and one more for each
    further 2,000 (art. 2.3). In Catalonia's urban areas the module is 4,000 (Ley 31/1991, art. 6(c)).
  - New pharmacies must generally be 250 m apart (Ley 16/1997, art. 2.4).

  Our reading: Barcelona has about twice the pharmacies the module would license, and nearly all sit closer than
  250 m to another, so most predate these rules, which now mostly stop new ones. What keeps them small and many is
  ownership: one pharmacist, one shop, no chains, no counters inside supermarkets.

What it does to the model. On every counter, the pharmacy threshold is 5,903 people within a walk in June 2022 and
6,489 in November 2026, against 8,320 on the census. People who have to move in the Norfolk infill path:

| Pharmacy threshold | Every route every 15 min | Every 10 min |
|---|---|---|
| Census pharmacies, as the model had it until 12-13 (8,320) | 82,148 | 58,527 |
| Every counter, June 2022 (5,903) | 65,127 | 36,405 |
| Every counter, November 2026 (6,489) | 73,131 | 42,924 |
| Every counter, June 2022, with the cautious car-light supermarket thresholds | 63,862 | 36,167 |

Our reading: the model should count every counter, because a pharmacy inside a grocery is a pharmacy within a walk.
That takes about 22,000 people off the movers with buses every 10 minutes. The 2026 threshold is higher because
chains closed, not because people need less. In a car-free Norfolk the pharmacies would be run by different people:
fewer counters in big stores, which need parking, and more independents and clinic pharmacies. Pharmacist ownership,
as in North Dakota and Spain, is the rule that matches Jason's Barcelona. Whether Virginia could adopt it we haven't
read.

Limits.
- A pharmacy that takes no Medicare drug plan is missed.
- Dropping off every plan's list usually means closing, but it can mean leaving Medicare or changing hands.
- Sorting by name is imperfect. A company with a separate legal name for each store would count as independents (CVS
  and Rite Aid are caught by name). A rural hospital's pharmacy under a shop's name counts as an independent, which is
  probably why the most rural counties show more standalone pharmacies than the census (14.1 against 12.1 per
  100,000).
- ZIPs are placed in counties by the nearest tract.
- 4,143 of the 73,214 numbers on the 2022 lists have no usable record in the 2026 registry (4,105 of them retired).
  They count as walk-in at the known share (87%) and as closures of unknown kind.

Run, from `data/`:
- `python3 -I scripts/fetch_pharmacies.py network <month's zip URL> raw/density/nppes/network_<yyyy-mm>.csv` for each
  month (it reads CMS's zip with range requests and saves nothing else);
- `python3 -I scripts/fetch_pharmacies.py registry <NPPES zip> raw/density/nppes/registry_network.csv` with both
  network files;
- `python3 -I scripts/density_pharmacies.py`;
- `VIAB=density_viability_pharmacies_<2022-06|2026-11|2022-06_cars>.json SWEEP=f15,f10
  SWEEP_OUT=infill_norfolk_pharmacies_<same>.json python3 -I scripts/infill_norfolk.py score`.

Sources: [Monthly Prescription Drug Plan Formulary and Pharmacy Network Information, CMS](https://data.cms.gov/provider-summary-by-type-of-service/medicare-part-d-prescribers/monthly-prescription-drug-plan-formulary-and-pharmacy-network-information);
[NPPES downloadable file, CMS](https://download.cms.gov/nppes/NPI_Files.html); County Business Patterns 2022; ACS
2019-2023; [N.D.C.C. chapter 43-15](https://www.ndlegis.gov/cencode/t43c15.pdf);
[Ley 14/1986, General de Sanidad](https://www.boe.es/buscar/act.php?id=BOE-A-1986-10499);
[Ley 16/1997, de Regulación de Servicios de las Oficinas de Farmacia](https://www.boe.es/buscar/act.php?id=BOE-A-1997-9022);
[Ley 31/1991, de Ordenación Farmacéutica de Cataluña](https://www.boe.es/buscar/act.php?id=BOE-A-1992-2621);
Barcelona's 2024 ground-floor census (Ajuntament de Barcelona open data).

**The model rerun on every pharmacy counter** (12-13; `density_viability.py` and everything after it)

Jason, on the pharmacy and grocery thresholds: "Yes, let's rerun the model. This could be MUCH BETTER than we thought
:)"

What changed. `density_viability.py` now takes its pharmacy curve from `density_pharmacies.py`: every pharmacy counter
on Medicare's June 2022 network lists, including those inside supermarkets and big stores. The pharmacy threshold
falls from 8,320 people within a walk to 5,903. No other kind's threshold moved, and nothing before the thresholds
changed (where people live, the bus network, the routing), so the rerun starts at the viability model.

A correction to the car-light thresholds above. The pharmacy threshold of 3,190 came from the county fit on the
census's pharmacies. On every counter the three fits disagree in sign (counties 1.23, within a state 1.08, ZIPs
within a metro 0.93), so the cautious rule gives pharmacies no car shift. Every counter, not cars, is what lowers the
pharmacy threshold. The car-light thresholds for supermarkets (2,867 with New York's cars) and pharmacies stay
sensitivities, not the model.

| | Census pharmacies (8,320) | Every counter (5,903) |
|---|---|---|
| Hampton Roads residents with enough people within a walk for a pharmacy: today / five floors | 7.4% / 95.0% | 29.9% / 96.5% |
| Norfolk residents with enough, today | 12% | 48% |
| Norfolk residents who pass every need with nobody moving: today's buses / every 15 minutes | 39.9% / 58.0% | 45.9% / 70.8% |
| People who have to move: today's buses | 119,487 | 117,471 |
| every 15 minutes | 82,148 | 65,127 |
| every 10 minutes | 58,527 | 36,405 |
| every 7.5 minutes | 59,039 | 28,933 |
| Movers still short of a pharmacy, every 10 minutes | 44,900 | 22,924 |
| Homes to build, every 15 minutes / every 10 minutes | 32,859 / 23,411 | 26,051 / 14,562 |
| People that every-15-minute buses spare a move, against today's buses | 37,339 | 52,345 |
| Building carbon, once, every 10 minutes (median) | 0.91 million t | 0.57 million t |
| Years until moving more people is lower-carbon than buses every 10 minutes (today's grid) | 15.6 | 16.1 |

What it does to the earlier readings.
- **More buses keep helping past every 10 minutes.** On census pharmacies, every 7.5 minutes moved slightly more
  people than every 10, so 10 minutes looked like the point where frequency stopped paying. On every counter, every
  7.5 minutes moves 28,933, a fifth fewer than every 10. It costs $193 million a year in Norfolk against $147 million.
- **The pharmacy is no longer the one need that keeps people moving.** With buses every 10 minutes, the movers short
  of a pharmacy (22,924) are now about as many as those short of a grocery (19,172) or of work (19,832).
- **Fewer movers means a thinner city where people stay.** With buses every 15 minutes, people live on 6,484 grid
  squares at 8,911 a square mile (was 5,767 at 10,020), and the median resident's walk keeps 16 kinds of place (was
  23). Everyone still passes the needs test; the walk holds fewer of the kinds beyond the needs. That is the trade the
  buses buy: fewer homes to build, fewer kinds of place on the corner.
- **The money tables move with the movers.** The renter's ledger and the city's books scale with how many move, so
  their totals fall with the movers; per home they barely change (the ground under a home with today's buses is
  $8,117, was $8,067).
- **The region barely moves.** On the five-floor layout every need was already met for most residents; every counter
  adds a pharmacy within a walk for 1.5 in 100 more. Median kinds a walk keeps are unchanged (today 11, five floors
  38, ten floors 48, Barcelona 47, of 55).
- **The gradient test and `weave.py` are rerun at last.** Their committed outputs predated rule 12. Rerun on the
  census threshold first to separate the two, rule 12 alone lowers the gradient test's kinds by about one at the
  median and two at the edge (five floors everywhere: edge / quarter / median 29 / 35 / 37 becomes 27 / 34 / 36).
  Every counter changes only the pharmacy column there. In `weave.py`, the edge resident keeps a pharmacy until 61%
  of the city is park (was 46%), the median resident until 80% (was 72%).
- **Not rerun:** `density_cars.py`'s alternative threshold files still carry census pharmacies, and the served density
  page still shows the census curve until the prose pass.

Run, from `data/`: on a fresh copy, `density_viability.py` first (without `density_pharmacies.json` it falls back to
the census), then `density_pharmacies.py` (which reads its calibration), then `density_viability.py` again, then the
chain after it as below.

**Nobody moves: buses every 10 minutes and what follows** (12-12, `data/scripts/infill_norfolk_stay.py`,
`data/output/infill_norfolk_stay.json`)

Jason: "So, nobody moves? No change in density? But we're still car independent? What do our second order effects look
like in this case? Better shops? More green and public spaces? And what does 147M look like against the rest of the
city budget?"

The case. Every route at least every 10 minutes; the groceries, pharmacies and clinics today's density would keep open
(15 groceries and 16 pharmacies, on every pharmacy counter); library branches where short; 74 pocket parks (18.5
acres); nobody moves. 79% of Norfolk's residents pass the needs test (85% off the bases), against 32% with the buses
alone and 14% today. Still failing: 16,885 on military land and 33,361 off the bases where work or travel doesn't pass.

What the buses do to job reach. For the median resident, jobs within 45 minutes (weekday 7:30) go from 28,436 to
77,856, and the share with 25,000 or more from 53% to 87%.

What that does to cars, on Norfolk's own slopes (the car study above: across its range of transit job reach, 0.048
fewer cars a household and 3.6 points more carless). The 10-minute buses cover about half that range on average, so:
about 2,200 fewer cars (190 to 4,200 on the slope's interval), 1.5% of Norfolk's 151,007, and about 1,700 more carless
households. Shops within a walk moved neither in that study, so the shops that open add nothing to it. At $6,470 a car
that frees about $14 million a year (12-18: $15.0 million at Norfolk's mix, $6,691 a car) ($1 to $27 million), and about 130 net local jobs if it were spent the way people
eat out.

Against the other bound: if every household that newly passes gave up one car (about 61,700 households), it would free
about $399 million a year (our arithmetic: 157,400 people newly passing at the model's 2.55 a household).

| Buses every 10 minutes, Norfolk | A year |
|---|---|
| Norfolk's share of bus service, today | $33.0 million |
| Every route at least every 10 minutes (battery buses) | $146.7 million |
| Added | $113.6 million; $1,203 a household, 19% of a car |
| What Norfolk pays HRT today (FY2027 adopted: regular bus $10.0M, light rail $8.3M, paratransit $3.5M, the rest $1.3M) | $23.1 million |
| The added cost against: the general fund ($1.24 billion) | 9.1% |
| Police ($100.3 million) / Fire-Rescue ($72.1 million) | 1.13× / 1.58× |
| Debt service ($114.2 million) | 1.0× |
| Public Works ($25.6 million) / Transportation ($13.7 million) | 4.4× / 8.3× |
| Norfolk households' car spending ($977 million) | 12% |

Our reading. With nobody moving, the buses make a car-free life possible for most of Norfolk, but by Norfolk's own
measurements they don't make many households give up a car: the measured saving ($14 million) is an eighth of the
buses' added cost. The second-order effects Jason asks about (more shops as cars go, parking and curb turned to green)
all wait on cars actually leaving, and the measured lever for that is density (doubling homes to the acre: 0.085 fewer
cars a household), which this case leaves where it is. Between the measured bound and the one-car bound is what people
choose; the slopes come from places as they are, where nobody has yet been offered this.

What makes it worth the money (Jason: "In short, what makes this worth 147M?"; our arithmetic on the outputs above):
- **It replaces building.** To bring 93% of Norfolk through the test by infill, today's buses need 46,989 new homes and
  117,471 people moving; buses every 10 minutes need 14,562 homes and 36,405 people. The 32,426 homes not built are
  $7.8 billion at the model's $240,000 a home: 68 years of the buses' added cost, before discounting.
- **It costs a fifth of a car.** $1,203 a household a year against $6,470 a car (12-18: 11% of a household's car spending,
  16,985 cars; see *The car's cost, by household*). It pays for itself in car money if
  17,600 cars go (12% of Norfolk's). Norfolk's slopes predict 2,200 with nobody moving, an eighth of that.
- **It serves those with no car now.** About one household in nine (10.9% in the car study's block groups).

If cars did go: at New York's level of car ownership the supermarket threshold falls from 5,630 to 2,867 (the cautious
car-light fit above), and Norfolk maps 3,898 acres of parking (2,779 off federal land and the port) plus 366 acres of
local-street width beyond a 20-ft lane. None of that is freed by the buses alone.

Limits. The car slopes are cross-sections of Norfolk's block groups with today's buses; a city-wide change may move
behaviour more or less than places that differ today. The job-reach measure is reach.py's, not the car study's own
router, though both depart at 7:30. Who would pay the added cost (the city, the state's transit formula, the regional
transit fund, fares) is read in the next section; today the city pays $10.0 million of the $33.0 million its bus service costs in
our estimate. Budget figures are from the City of Norfolk's FY2027 Adopted Budget, read in its text.

Run, from `data/`: `python3 scripts/infill_norfolk_stay.py`, after the sweep and `infill_norfolk_carbon.py`.

**Norfolk alone: the scenario, sketched** (12-13, `data/scripts/norfolk_ten.py`, `data/output/norfolk_ten.json`).
Jason, 12-12: "Let's sketch that scenario. Just Norfolk. Cost, routes, who pays, outcomes , timeline." The scenario is
the infill path above with every route at least every 10 minutes: courtyard buildings on parking and vacant lots
where the test passes, the shops the density keeps open, and pocket parks until no one is short. The buses are battery
buses. Figures are the model's; where we add a reading, we say so.

*Cost.*

| | A year | Once |
|---|---|---|
| Buses, Norfolk's share of the hours on the 29 routes that touch it | $146.7M, $113.6M more than today's $33.0M; $122.1M more with the Tide and the ferry at HRT's own hourly cost for them | |
| Buses in service at the weekday peak on those routes | | 98 today, 401 at every 10 minutes. About 300 more battery buses: $0.43B to $0.49B, before spares and chargers |
| 14,562 homes in courtyard buildings, at the model's $240,000 a home | | $3.49B |
| The ground under them: 212 acres of lots, assessed land | | $186.7M, $12,820 a home |
| 97 pocket parks, 24 acres | | not priced |

The service goes from 262,855 to 1,167,818 revenue hours a year inside Norfolk, 4.4 times today's. Norfolk carries
59% of those 29 routes' hours; the rest run in the cities around it. As a check on our hours, HRT budgets 272,519
service hours for Norfolk's bus, light rail and ferry in FY2027 (its 757 Express hours are budgeted as regional).
The model prices every hour at the bus's $125.58; the Tide costs HRT $542.49 an hour and the ferry $411.51, which
adds $8.5M a year to the added cost. The bus price is SFMTA's December 2025 contract, $7,178,705 for "Five 40-ft
Battery-Electric Buses" ($1.44M each, chargers not included), and HRT's own plan, "33 battery-electric buses (BEBs)
... for a planned total investment of $53 million" ($1.61M each).

Of the ground under the lots, 67 acres ($58.6M) is already the city's, its schools' and its housing authority's, and 45
acres more the state's, universities', hospitals' and nonprofits'. Only $89.7M of the land is on taxable parcels.

*Routes.* Ten routes carry 70% of the added cost (weekday trips, and the median gap between buses from 10 to 3 today):

| Route | Weekday trips, today → every 10 minutes | Midday gap today | Added a year, in Norfolk |
|---|---|---|---|
| 23 Princess Anne Rd | 39 → 333 | 58 min | $15.2M |
| 15 Military Hwy | 67 → 324 | 30 min | $9.5M |
| 1 Granby St | 66 → 236 | 30 min | $8.4M |
| 2 Hampton Blvd | 40 → 225 | 60 min | $7.8M |
| 3 Chesapeake Blvd | 65 → 221 | 30 min | $7.3M |
| 21 Little Creek Rd | 67 → 223 | 30 min | $7.1M |
| 961 757 Express (Newport News, Hampton, Norfolk) | 55 → 287 | 46 min | $6.4M |
| 20 757 Express Virginia Beach Blvd | 92 → 240 | 30 min | $6.0M |
| 9 Sewells Point Rd | 38 → 213 | 60 min | $6.0M |
| 8 Tidewater Dr | 64 → 225 | 30 min | $5.8M |

The rule raises each stop pattern on its own, so a route with branches gets every branch every 10 minutes and its
shared trunk more often than that. Route 23 runs three patterns each way on a weekday. A real timetable would weigh
that overlap against the reach at the branch ends, so $146.7M is the cost of the rule as written and a ceiling, not
a schedule.

*Who pays.*

Today, by HRT's FY2027 budget for Norfolk's bus: 241,800 service hours cost $30.2M, of which fares pay $2.3M (8%),
federal and state aid $15.9M (53%) and the city $12.0M (40%). Norfolk's whole contribution to HRT is $24.9M. The added
$122.1M does not split the same way, because none of the aid grows with service on its own:

- **Fares.** At today's 8%, about $9.4M. Riders may grow faster or slower than service.
- **The state.** Virginia's formula shares out a fixed pot: "Twenty-four and one-half percent of the funds shall be
  allocated to support operating costs of transit providers" (Code of Virginia § 33.2-1526.1). The current formula
  sizes each agency's share "50% Operating Cost • 30% Ridership • 10% Vehicle Revenue Hours • 10% Vehicle Revenue
  Miles", and "New transit service will be based on budgeted operating costs", with a cap "at 30% of an Agency's latest
  year of operating costs". So more service raises HRT's share of the pot, taken from the other agencies, unless the
  General Assembly grows the pot. If it paid its cap, 30%, on the added cost, that would be $36.6M.
- **The regional fund.** Its money "shall be used solely for ... a core and connected regional network of transit routes
  ... to include the operation of a regional system of interjurisdictional, high-frequency bus service", with priority
  for investments that "reduce or eliminate reliance upon diesel fuels" (§ 33.2-2600.1). Battery buses on routes that
  cross city lines are what it exists for. 17 of the 29 routes run partly outside Norfolk, and their added hours in
  Norfolk cost $44.2M a year. The fund's own plan expects $36.6M in FY2027 for the whole region, $25.6M of it already
  set for operating its regional transit system. The same section bars a city from cutting its own transit funding below its July 2019 appropriation.
- **Federal money.** In an urbanized area of 200,000 or more, Section 5307 pays operating costs only for systems that
  run 100 or fewer buses at the peak ("75 or fewer", or "a minimum of 76 buses and a maximum of 100 buses", 49 U.S.C.
  § 5307(a)(2)); 401 at the peak on the routes that touch Norfolk is far past that. It pays for capital at "80 percent of the net project cost"
  (§ 5307(d)(1)), so $0.35B to $0.39B of the buses; our reading is that this comes out of HRT's formula share, not on top of it.
- **The city.** The rest. If nothing else grows, Norfolk pays about $113M a year more than today. If the state's pot
  grows enough to pay its cap and the regional fund grows enough to carry the cross-city routes, about $49M (our
  arithmetic: $122.1M less fares, the state's 30% and the fund's share of the cross-city routes after both).

For scale, from the sections above: the new buildings pay $43.0M a year in tax at the full rate (gross; the homes left
lose value), and households keep $27.6M a year on the cars that go.

*Outcomes.*
- **Who passes.** 93.3% of Norfolk's residents pass every need of the car-free test, 99.9% off the bases.
- **Who moves.** 36,405 people, a sixth of Norfolk off the bases, into 14,562 homes. Where they move, density goes
  from 2.9 to 14.4 homes an acre (gross, by 400 m square).
- **What opens.** 16 groceries and 15 pharmacies where the new density keeps them open, and 97 pocket parks.
- **Within a walk.** Jason, 12-12: "I'm trying to get people to move to car free areas so I and my friends can walk
  to each other's places. Remember - walk to your friend's house. Play in the street. Car free Norfolk." The people
  within a 15-minute walk of home (the 928 m disc) are the count a friend's house is drawn from. The movers come from
  Norfolk's thinnest places, a median 4,172 people within a walk, and move to its fullest, 15,885: 3.8 times as many.
  For the whole city the median goes from 5,820 to 6,744 and the top quarter's floor from 7,478 to 12,508. The loop
  runs both ways: those who stay near the new buildings gain (the top tenth of those who stay, 8,633 to 13,960), and
  those who stay on blocks others leave lose (the bottom tenth, 3,725 to 3,002).
- **Cars.** About 4,300 fewer: 2,236 (186 to 4,193) from reaching more jobs by bus, and 2,037 (768 to 3,307) from
  the density movers live at, with the slope capped at the densest tenth of Norfolk's block groups. That is 2.8% of
  Norfolk's 151,007 cars, and $27.6M a year households keep at $6,470 a car (12-18: $28.3M at Norfolk's mix, $6,691 a car).
- **Carbon, a year.** The added buses emit 7,409 t on today's grid. The cars that go save 18,177 to 26,999 t, on
  Norfolk's two estimates of a car's emissions, and moving into apartments saves 31,885 t. Net, 42,700 to 51,500 t a
  year saved. The building emits 514,000 to 702,000 t once, repaid in 10 to 16 years.
- **For a renter.** The land-trust section above: bought through the trust with a $60,000 deferred second at the
  market's rate, year one is $2,963 less than today's rent and cars on the state agency's floor; rented, held in
  common at the city's cost with payments rising 2% a year, $3,048 less. Both are with today's buses; with
  every route every 15 minutes each moved by under $150, and we did not rerun them at every 10.

*Timeline.* Only the totals are modelled; the order is our reading.
- **The buses first.** They cut the people who have to move from 117,471 to 36,405, and running them needs a budget,
  not a new law. What gates them is people: Norfolk's added hours, 904,963 a year, are 1.13 times every bus hour HRT
  budgets for FY2027 (679,187 local and 121,426 regional). At today's ratio that is about 530 more operators. HRT "is
  short roughly 40 operators out of the 471 needed to be fully staffed" (WHRO, June 17, 2026), and its own redesign,
  from May 2027, runs "buses on the most used routes every 15 minutes during peak hours" (the same article).
- **The building next.** 14,562 homes at Norfolk's own pace (1,094.5 a year permitted) is 13.3 years. The seven
  cities together permit 4,319 a year.
- **The cars last.** The slopes say how many fewer cars a place keeps, not how fast; car ownership follows the move,
  not the timetable.
- **The gap.** The slopes measure what people do today: about 4,300 fewer cars, against the 17,600 that would pay
  for the added buses in car money (18,900 with the Tide and the ferry at their own rates). The difference is about
  one Norfolk household in seven giving up a car beyond what today's behaviour predicts. Jason, 12-12: "A big part
  of the reason I'm undertaking this project is to try to alter that conversion rate. I always say imagination is
  the most powerful thing we have".

Limits. HRT's figures are its final FY2027 budget as presented on 05/26/2026, for a Commission vote on 05/28/2026
we have not confirmed; Norfolk's split was read off a slide image. HRT counts "service hours", which may differ from the
revenue hours we use. A proposed new state formula for FY2028 (DRPT, August 2026) changes the weights; we have not
read whether it was adopted. The car slopes are cross-sections of Norfolk's block groups; the transit and density effects are added as if
they were independent. The fleet is runs under way at the peak times our layover factor, with no spares. The building
cost is the model's flat $240,000 a home. The tax on the new buildings, $43.0M a year at the full rate, is gross: the
homes left behind lose value, and the books section's range runs from a deficit to a surplus. Pocket parks and charging
are not priced.

Sources: Hampton Roads Transit, [Audit & Budget Review Committee package, 05/26/2026](https://gohrt.com/wp-content/uploads/2026/04/ABRC-Meeting-Package-05.26.26.pdf)
("FY2027 Final Operating Budget & TSPs": the three-year summary, slide 5; service hours and cost per hour, slide 12;
the local summary, slide 15; Norfolk, slide 20)†; Code of Virginia [§ 33.2-2600.1](https://law.lis.virginia.gov/vacode/title33.2/chapter26/section33.2-2600.1/)†
and [§ 33.2-1526.1](https://law.lis.virginia.gov/vacode/title33.2/chapter15/section33.2-1526.1/)†; DRPT,
[MERIT Operating Assistance, FY27 Technical Guidance](https://drpt.virginia.gov/wp-content/uploads/2024/03/FY27-DRPT-Operating-Assistance-Technical-Guidance_FINAL_120525.pdf)†,
and its [CTB policy recommendation summary, August 2026](https://drpt.virginia.gov/wp-content/uploads/2026/08/CTB-Policy-Recommendation-Summary-MERIT-Capital_-MERIT-Operating-and-TRIP.pdf);
HRTAC, [HRRTF FY2026–FY2031 plan, approved June 12, 2025](https://www.hrpdcva.gov/DocumentCenter/View/14822/Hampton-Roads-Regional-Transit-Fund-HRRTF-FY26-FY31-Six-Year-Improvement-Plan---Approved-June-12-2025)†;
[49 U.S.C. § 5307](https://www.law.cornell.edu/uscode/text/49/5307)†; SFMTA Board, [Gillig contract, December 16, 2025](https://www.sfmta.com/media/44081/download)†;
HRT, [Capital Improvement Program FY2026–2035](https://gohrt.com/wp-content/uploads/2024/12/HRT-CIP-FY2026-2035.pdf)†;
WHRO, [June 17, 2026](https://www.whro.org/business-growth/2026-06-17/hrt-is-switching-up-its-bus-routes-next-year-to-make-service-more-efficient-consistent)†.
† re-read by us in the source's own text.

Run, from `data/`: `SWEEP=f10 SWEEP_OUT=infill_norfolk_ten.json SWEEP_STATE=infill_norfolk_state_f10.npz python3
scripts/infill_norfolk.py score`, then `python3 scripts/norfolk_ten.py`, after `infill_norfolk_stay.py`.

**What moves a household to give up a car, and the move the plan makes** (12-13, `the_move` in
`data/output/norfolk_ten.json`). Jason, 12-12, on the gap above: "Yep. That's the more powerful lever." We read the
evidence on when households give up cars, then set it against the scenario's 14,562 households moving into buildings
with no parking.

*Households give up cars at life events, and a move is one.*
- **United States, a national panel** (Klein and Smart 2019, the PSID, 2003–2013): "The baseline likelihood of
  decreasing the number of cars is 20 percent", per two-year wave, for families with a car. For a move to the 99th
  percentile of transit access, "the likelihood of shedding cars increases from a baseline rate of 20 percent (for
  families that move but stay in the same type of neighborhood) to 32 percent." And "66 percent of the changes in
  car ownership coincided with a life event".†
- **United Kingdom** (Clark, Chatterjee and Melia 2016, 19,334 households): moves "increase the odds of relinquishing
  a car by a factor of 2.18", and "the probability of any car ownership level change occurring in the absence of a
  life event is quite low".†
- **Vauban, Freiburg** (Germany; ITDP 2011, from the city's figures and a 2002 survey): 160 cars per 1,000 residents
  against 299 in a comparable district; in the parking-free blocks "approximately 40% of households do not own a car",
  and of the people in car-free households "81% ... previously owned a car: 57% gave up their car just before moving
  to Vauban".†

*Buildings without parking hold fewer cars.*
- **San Francisco** (Millard-Ball, West, Rezaei and Desai 2022, *Urban Studies*): affordable-housing lotteries assign
  households to buildings close to at random. "In buildings with no on-site parking, only 38 percent of households own
  a car. In buildings with at least one parking space per unit, more than 81 percent of households own automobiles."
  Read by our reader; the host refused us.
- **The United States** (Manville 2017, the American Housing Survey): "the odds of households with bundled parking
  being vehicle-free are 50–75 percent lower than the odds of households without bundled parking".†
- **Portland** (city memo, 2012, eight new apartment buildings on commercial corridors, some without parking, 116
  replies): "About 72 % of surveyed households have cars and two thirds of them park on the street", against 88%
  citywide.† So where the street will hold the car, leaving out the garage does much less.

*A nudge works only at the move, and fades.*
- **Copenhagen**, a randomised free travel card for a month (Thøgersen 2012): the card's effect was "limited to an
  identifiable sub-set of car-drivers: people who had recently (i.e., within the last three months) changed either
  residence or workplace" (1.34 of 10 commutes against 0.27, not significant, for those who stayed put).†
- **Norway**, a randomised feedback app three months after a move (Scheffler, Klöckner and Heinen 2026): "20% fewer
  car trips per week" at three months; "this effect did not persist at nine months".†
- So a pass or a nudge opens the window; what holds it open is the building, the street and the buses.

*Norfolk's movers, by each line of evidence.* 89.1% of Norfolk's households own a car (the car study), so 12,975 of the
14,562 households moving do.

| Evidence | Households that give up a car |
|---|---|
| Today's behaviour, the density slope | 2,037 fewer cars |
| A move to top-tier transit (Klein and Smart, US) | 1,557 more than would anyway, within two years |
| No on-site parking, the street holds the car (Portland) | 2,490 |
| No on-site parking, as in San Francisco's lotteries | 7,441 |

Against the gap above, 13,291 cars at the model's bus rate, the movers close between a sixth and a half. The rest is
the 200,000 people who stay.

Our reading. The plan makes the life event that the evidence says changes car ownership: it moves 14,562 households,
into buildings with no parking, at the frequency of top-tier transit. Three design choices decide which end of the
range it lands at: whether the street outside the new buildings will hold the car (Portland against San Francisco);
whether a pass, car-share and the move arrive together, within the first three months; and whether friends move
together, so that the first months make the new habit social (Jason's loop, above).

Limits. Klein and Smart's top tier is the 99th percentile of US transit access; these movers' 10-minute buses may sit
below it. San Francisco's buildings are affordable housing with San Francisco's transit; Portland's sample is small and
mixed. Vauban's residents chose a car-free district. The rows are not additive: the density slope already carries part
of the parking effect, since dense blocks have less of it. The interventions measured trips, not cars.

Sources: Klein and Smart, ["Life events, poverty, and car ownership in the United States"](https://jtlu.org/index.php/jtlu/article/view/1482/1262),
*Journal of Transport and Land Use* 12(1), 2019†; Clark, Chatterjee and Melia, ["Changes in level of household car
ownership"](https://link.springer.com/article/10.1007/s11116-015-9589-y), *Transportation* 43, 2016†; Foletta and Field,
[*Europe's Vibrant New Low Car(bon) Communities*](https://itdp.org/wp-content/uploads/2025/04/2011_ITDP_Europes-New-Low-Carbon-Communities_EnglishSmall.pdf),
ITDP, 2011†; Millard-Ball, West, Rezaei and Desai, [the San Francisco housing-lottery study](https://escholarship.org/uc/item/8rg465zd),
*Urban Studies* 59(2), 2022 (read by our reader); Manville, ["Bundled parking and
vehicle ownership"](https://jtlu.org/index.php/jtlu/article/view/730), *Journal of Transport and Land Use* 10(1), 2017†;
City of Portland, [Parking and Travel Behavior Study memo, 2012](https://efiles.portlandoregon.gov/Record/5249689/File/Document)†;
Thøgersen, [the free travel card experiment](https://helda.helsinki.fi/server/api/core/bitstreams/469c2fa1-bb71-4a97-ac08-f9b5a3d14fe8/content), 2012†;
Scheffler, Klöckner and Heinen, [the movers' feedback trial](https://link.springer.com/article/10.1007/s11116-026-10802-1),
*Transportation*, 2026†. † re-read by us in the source's own text.

**Friends within a walk: the evidence for the loop** (12-13). Jason, 12-12: "There's a feedback loop here - I'm
trying to get people to move to car free areas so I and my friends can walk to each other's places." We read what is
measured about each link of that loop.

- **Friends live near.** Across US counties, "62.8 percent of all friendship links are to individuals living within
  100 miles" (Bailey et al. 2018, every US Facebook link in April 2016).† At walking scale the only US figure we found
  is New York's: "For the residents of the median zip code in NYC, 6.2% of U.S. friends live within one mile, 29.0%
  of U.S. friends live within five miles" (Bailey, Farrell, Kuchler and Stroebel 2020).†
- **Friends hold people and pull them.** In Switzerland, from a year of phone records for 2.1 million people, "an
  increase of one standard deviation (i.e. 0.289) in the share of the individual's contacts that are located within
  10 minutes reduces the probability of moving from the average 4.8% to 3.9%", and "having 10% more local contacts
  within this distance increases the base probability of choosing that location relative to all others by almost one
  percentage point", among more than 3,000 postcodes (Büchel, Ehrlich, Puga and Viladecans-Marsal, working paper
  2019).† The ten minutes are by car.
- **The cascade.** In the same data, contacts "who used to live close to the individual and moved recently to a new
  location increase the probability of choosing that new location by twice as much" as long-term residents there.†
  Across US counties, migration follows friendship links with an elasticity "slightly larger than 1" (Bailey et al.
  2018, a correlation).† US home buyers name "convenience to friends and family" more often than the job: 46% against
  31% (National Association of Realtors, 2026 profile).†
- **Traffic thins the street's friends.** In Bristol, residents of a street with 140 vehicles a day had 5.35 friends
  on the street each; with 8,420 vehicles, 2.45; with 21,130, 1.15 (Hart 2008, 20 households a street, no tests of
  significance), repeating Appleyard's San Francisco study of 1971.†
- **Car-free housing, built by people who knew each other.** In nine car-free developments in Germany and Switzerland,
  "26 % of the households gave up a car when moving in (between 15 % and 42 % per development)". Community living
  "was the most frequently mentioned aspect" of why people chose them: "the wish to live less anonymously and to share
  certain activities with neighbours, especially in the cases where future residents already knew each other and
  planned the project together" (Baehler and Rérat 2020).†
- **The cascade runs toward cars too.** In Finland, each car bought by one of a household's ten nearest neighbours in
  the last ten days raised its own chance of buying one by "a factor of about 12%" (Grinblatt, Keloharju and Ikäheimo
  2008).†
- **Against it.** "Roughly a third of Americans in each urban form report meeting close friends in their
  neighborhood" (AEI Survey Center, 2021): urban, suburban and rural alike.†

Our reading. Every link of the loop has evidence, but nobody has measured the whole loop, and no US study we found shows
car-free households clustering through friends. The strongest link is the cascade: people follow friends who moved
recently, twice as hard as they follow friends who were always there. So the first households to move set the
direction, and the Finnish result says the same pull works for cars. That makes the first movers the plan's real
lever, and it says to move friends together: the car-free developments that worked best were planned by people who
already knew each other. The street sets the ceiling: on the scenario's new blocks, a movers' median of 15,885 people
within a walk (3.8 times their old homes) only becomes friends if the street between them carries 140 cars a day and
not 20,000.

Limits. The Swiss study is a working paper, measured by phone contacts and driving time. Facebook links are not
friendships of the same weight. The street studies are small and old. The AEI survey finds no urban-suburban gap in
neighbourhood friends, so density alone is not the mechanism; the street and the walk are our claim, not a finding.

Sources: Bailey, Cao, Kuchler, Stroebel and Wong, ["Social Connectedness: Measurement, Determinants, and
Effects"](https://pages.stern.nyu.edu/~tkuchler/PDF/JEP_SCI.pdf), *Journal of Economic Perspectives* 32(3), 2018†;
Bailey, Farrell, Kuchler and Stroebel, ["Social Connectedness in Urban
Areas"](https://pages.stern.nyu.edu/~jstroebe/PDF/BFKS_SocialConnectednessUrbanAreas_JUE.pdf), *Journal of Urban
Economics* 118, 2020†; Büchel, Ehrlich, Puga and Viladecans-Marsal, [CEMFI working paper
1909](https://www.cemfi.es/ftp/wp/1909.pdf), 2019†; Hart, [*Driven to
Excess*](https://www.streetparty.org.uk/wp-content/uploads/downloads/DrivenToExcess-Report.pdf), UWE Bristol, 2008†;
Baehler and Rérat, [car-free housing developments](https://gh.copernicus.org/articles/75/169/2020/gh-75-169-2020.pdf),
*Geographica Helvetica* 75, 2020†; Grinblatt, Keloharju and Ikäheimo, [neighbors' automobile
purchases](https://www.aalto.fi/sites/g/files/flghsv161/files/2018-12/neighborautomobiles.pdf), *Review of Economics
and Statistics*, 2008†; AEI Survey Center, ["Suburbs are not less social than
cities"](https://www.americansurveycenter.org/commentary/suburbs-are-not-less-social-than-cities/), 2021†; National
Association of Realtors, [2026 Profile of Home Buyers and
Sellers](https://www.nar.realtor/news/economists-outlook/top-10-takeaways-from-nars-2026-profile-of-home-buyers-and-sellers)†.
† re-read by us in the source's own text.

**What a builder can underwrite without parking** (12-13). Jason, 12-12: "If we can get the developers fired up about
this we're golden". What is measured about building without parking, from the builder's and the lender's side.

- **What a space costs.** "As of May 2024 … the median construction cost for a new parking structure is $29,900 per
  space"; Richmond's is $26,491; "Soft costs typically add about 15% to 25%" (WGI 2024).† A surface lot is cheap to
  build, "$3,000 to $6,000 per space", but takes land worth "$8,000 per space in suburban areas" and more in cities
  (Litman, VTPI).† Seattle's middle-housing study prices surface parking at $7,695 a space and assumes driveways take
  "25 percent of the site for all other sites", those without an alley (ECONorthwest 2025).†
- **What it costs in homes.** On Portland's model lot, "A building with surface parking is able to utilize 50 % of
  development capacity" (city planning memo, 2012).† In Los Angeles's downtown conversions, requiring parking on site
  would "lose an average of 48 housing units per building" (Manville).† So on a small lot the saving is mostly land and
  homes, not construction.
- **What builders do when the rule goes.** In Buffalo's first two years without minimums, "47% of major developments
  included fewer parking spaces than previously permissible", and "mixed-use developments introduced 53% fewer". But
  residential-only projects built 17% more than the old minimum, 760 spaces for 566 homes, and the overall drop was not
  significant (Hess and Rehler 2021).† In Portland, "approximately 55 buildings and 1,270 dwelling units were built
  without on site parking" from 2006 to mid-2012 (2012 memo).†
- **What lenders do.** In Los Angeles "the large institutional lenders necessary to finance luxury housing were
  skeptical of projects that lacked on-site parking"; one conversion leased a garage whose "primary purpose … was to
  secure a construction loan"; and condos without parking asked "between 7 and 10 percent less" (Manville).† Portland
  saw "a shift in the market and the attitude of lenders toward apartment buildings without parking", alongside one of
  the lowest vacancy rates in the country (2012 memo).† For small buildings, "lenders often require completion
  guarantees and recourse to the developer's personal assets" (Terner Center 2024).†
- **What walkable places rent for here.** In the Virginia Beach metro, apartments in walkable urban places asked 34%
  more a square foot than in drivable places in 2021, 36% in 2019; the 35-metro average was 40.8% (Smart Growth
  America, *Foot Traffic Ahead* 2023, from Yardi Matrix).†

Our reading. Cost is not what stops a builder here; the lender and the lease-up are. The evidence says the first
buildings without parking get built where the use is mixed and the street is good (Buffalo's 53%), and where a lender
already believes in them (Portland, at low vacancy). So the first ones need a patient lender (a CDFI, Virginia Housing,
or the fund), mixed use on the ground floor, a site on a 10-minute line, and a street that will not hold the tenants'
cars (the Portland and San Francisco rows above). The 34% is a metro average for walkable places, not a rent to assume
for one building.

Limits. No published cost, lease-up or vacancy for a small US building without parking was found. Grand Rapids, a
lower-density city, and Buffalo's residential-only projects built parking anyway, which is the warning for Norfolk.

Sources: [WGI, Parking Structure Cost Outlook 2024](https://publications.wginc.com/hubfs/WGIs%20Parking%20Structure%20Cost%20Outlook%20for%202024.pdf)†;
Litman, [Parking Requirement Impacts on Housing Affordability](https://www.vtpi.org/park-hou.pdf), VTPI†;
ECONorthwest, [Seattle middle housing analysis](https://www.seattle.gov/documents/Departments/OPCD/SeattlePlan/OneSeattlePlanMiddleHousingReportECONorthwest.pdf), 2025†;
City of Portland, [Parking and Travel Behavior Study memo](https://efiles.portlandoregon.gov/Record/5249689/File/Document), 2012†;
Manville, [parking requirements as a barrier to housing development](https://libraryarchives.metro.net/DPGTL/ucla/2003-parking-requirements-as-a-barrier-to-housing-development-regulation-and-reform.pdf), UCLA†;
Hess and Rehler, [minus minimums in Buffalo](https://permitbulletin.mercerisland.gov/public/2024%20Comp%20Plan%20Periodic%20Review%20Admin%20Record/Exhibits%20301-350/ex%20316%20minus%20minimums%20development%20response%20to%20the%20removal%20of%20minimum%20parking%20requirements%20in%20buffalo.pdf),
*Journal of the American Planning Association* 87(3), 2021, in a public-record copy†;
Terner Center, [Missing Middle development math](https://ternercenter.berkeley.edu/wp-content/uploads/2024/06/Missing-Middle-Development-Math-Final-June-2024.pdf), 2024†;
Smart Growth America, [*Foot Traffic Ahead* 2023](https://wordpress.smartgrowthamerica.org/wp-content/uploads/2024/06/Foot-Traffic-Ahead-2023.pdf)†.
† re-read by us in the source's own text.

**Streets taken back from cars: what was measured** (12-13). Before and after, from the cities' own evaluations.

- **Ghent, Belgium** (circulation plan, 2017; city evaluation, 2019). "Gemiddeld rijdt er 17% minder verkeer de Gentse
  binnenstad in en uit op de spitsuren" (17% less traffic into and out of the centre at peak hours), but the ring road
  carried "gemiddeld 14% meer verkeer op de spitsuren" (14% more). Cyclists rose "in de binnenstad met 50% en van en
  naar de binnenstad met 60%". Shops and cafés kept growing: "Het Circulatieplan remt dus de groei van ondernemingen
  niet af". Yet 30% of residents said they shop in the centre less often (5% more often), and car access was rated
  "sterk negatief … anders dan de waarnemingen aantonen" (strongly negative, unlike what the measurements show).†
- **Oslo** (car-free city life). "Totalt for området er det registrert 14 % flere mennesker i gatene i 2019 enn i 2017"
  (14% more people on the streets).† Shop turnover went from +3% in 2017 to −2% in 2018, which the evaluators read as
  part of a hard year for store retail, "ikke som et resultat av tiltakene" (not as a result of the measures).†
- **Barcelona, Sant Antoni superblock.** NO2 fell 25% and PM10 17%; daytime noise fell 3.5 decibels. In Horta, "no
  significant changes in pollutant levels" (Barcelona public health agency, 2021).†
- **Paris, the Seine's right bank.** Air improved "jusqu'à -25 %" along the quays and worsened "jusqu'à +15 %" where
  traffic left the pedestrian zone, with "aucun impact significatif sur l'exposition des populations" overall
  (Airparif 2017).†
- **Vauban, Freiburg.** "172 Pkw pro 1.000 Einwohnern" (172 cars per 1,000 residents), and 430 households signed up to
  car-free living (city information panels).†
- **Pontevedra** (the city's own figures, not independently counted): "69 people were hit by cars in 1999, there were
  only 4 accidents with pedestrians involved in 2013".†
- **Shopkeepers guess wrong.** In Toronto's Bloor West Village only 21% of 510 visitors usually drove, while 69% of
  merchants (60 of 87) believed 20% or more of their customers did (Clean Air Partnership 2010).† On two Berlin
  shopping streets "only 6.6% of shoppers travelled to the streets by car", while "traders estimated 21.6%" (von
  Schneidemesser and Betzien 2021).†

Our reading. Three things transfer to Norfolk. The traffic goes to the edge (Ghent's ring road, Paris's east end), so
the edge of any car-free area has to be designed, not left. Business did not collapse anywhere measured, but people
who drive feel the loss and say so, louder than the counts. And shopkeepers overestimate their drivers, so a survey
of merchants and their customers on a Norfolk shopping street, before the debate, is the cheapest evidence the plan
could buy. What does not transfer: these cities had transit and short trips first.

Sources: Stad Gent, [*Evaluatie Circulatieplan Gent*](https://stad.gent/sites/default/files/onepager/cta/Evaluatierapport%20Circulatieplan%20Gent%202019%20finaal.pdf), 2019†;
Oslo kommune, [city-life evaluation](https://www.oslo.kommune.no/get-file/1124381/1a74b8b6c37423683fed7c9a1a604ff80930005f4e16a82a1eb43dfe8ee55818), Sweco 2019†,
and [*Byregnskap for Oslo 2018*](https://www.oslo.kommune.no/get-file/1124383/6707de40a8e2d9b08071f33413226352b527a367630a1c3f491f38277e5aed11), Multiconsult 2019†;
Agència de Salut Pública de Barcelona, [*Salut als Carrers* results report](https://www.aspb.cat/wp-content/uploads/2021/10/English-ASPB_salut-carrers-resultsreport-Superblocks.pdf), 2021†;
Airparif, [voies sur berges final report](https://airparif.fr/sites/default/files/document_publication/Rapport_voiessurberges_rapportfinal_101117.pdf), 2017†;
Stadt Freiburg, [Vauban information panels](https://freiburg.de/pb/site/Freiburg/get/params_E975311539/647912/Infotafeln_Vauban_de.pdf)†;
Concello de Pontevedra, [road safety](https://ok.pontevedra.gal/en/road-safety-zero-deaths/)†;
Clean Air Partnership, [Bloor West Village study](https://www.tcat.ca/wp-content/uploads/2016/08/BikeLanes_Parking_Business_BloorWestVillageNewCover.pdf), 2010†;
von Schneidemesser and Betzien, [*Findings*](https://findingspress.org/article/24497), 2021†. † re-read by us in the source's own text.

**The plan in the language of the four books** (12-13, `data/scripts/four_books.py`, `data/output/four_books.json`).
Jason, 12-13: "Jacobs, Alexander, Speck, and Gehl are common parlance here". So we held Norfolk today, and the scenario
above (buses every 10 minutes plus infill), to each author's own numbers, quoted from the books.

*The tests, in their words.*
- **Jacobs**, *The Death and Life of Great American Cities* (1961), "The generators of diversity": "To generate
  exuberant diversity in a city's streets and districts, four conditions are indispensable": more than one primary
  use; "Most blocks must be short"; buildings that "vary in age and condition"; and "a sufficiently dense concentration
  of people". In "The need for concentration": "six dwellings or fewer to the net acre, can make out well in suburbs";
  "Between ten and twenty dwellings to the acre yields a kind of semisuburb"; the escape from in-between densities
  "probably lies somewhere around the figure of 100 dwellings to an acre", and "As a general rule, I think 100
  dwellings per acre will be found to be too low"; the "danger mark" is "about 200". Greenwich Village housed "125 to
  above 200 dwelling units per acre", and ground coverage "can become intolerable, particularly as they approach 70
  percent ... if the land is not interlaced with frequent streets". Her short blocks are Manhattan's east of Fifth,
  400 to 420 feet; her long ones "are 800 feet long".†
- **Alexander and others**, *A Pattern Language* (1977): 21 Four-Story Limit, "In any urban area, no matter how
  dense, keep the majority of buildings four stories high or less"; 22 Nine Per Cent Parking, "Do not allow more than
  9 per cent of the land in any given area to be used for parking", in "parking zones" no larger than 10 acres; 60
  Accessible Green, "Build one open public green within three minutes' walk—about 750 feet—of every house and
  workplace", "at least 150 feet across, and at least 60,000 square feet"; 96 Number of Stories, "In no case build on
  more than 50 per cent of the land".†
- **Speck**: a walk must be useful, safe, comfortable and interesting ("there needs to be a proper reason to walk, the
  walk has to be safe and feel safe, the walk has to be comfortable and the walk has to be interesting", his 2013 talk),
  in ten steps that begin "Put cars in their place", "Mix the uses", "Get the parking right", "Let transit work"
  (*Walkable City*, 2012, contents). In *Walkable City Rules* (2018): Portland's "tiny 200-foot blocks" against Salt
  Lake City's "huge 600-foot blocks"; "no reason for any urban street in America to have four lanes"; "any urban lane
  more than 10 feet wide encourages speeds that increase risk to people walking".†
- **Gehl**, *Life Between Buildings*: outdoor activities are "necessary activities, optional activities, and social
  activities"; "When outdoor areas are of poor quality, only strictly necessary activities occur"; the "social field of
  vision" runs to 100 metres; and "the usual radius of action for most people on foot is limited to 400 to 500 meters
  (1,300 to 1,600 ft.) per excursion".†

*Norfolk against them.*

| Test | The author's number | Norfolk today | 10-minute buses and infill |
|---|---|---|---|
| Concentration (Jacobs) | about 100 homes a net acre, up to about 200 | median home on a block at 9.5; 52% at 10 or fewer; 2.9% at 100 or more | the new buildings: 68.8 |
| Short blocks (Jacobs, Speck) | 400–420 ft short, 800 long; 200 against 600 | median home's block 906 ft on its long side; 7% of homes at 420 or less, 25% at 600 or less | unchanged: infill keeps the street grid |
| Nine per cent parking (Alexander 22) | at most 9% of any 10 acres | 11.0% of the city's land is mapped parking (3,837 acres); 35% of 10-acre squares are over 9%, holding 29% of residents | the infill builds on parking lots; the paving left is not yet measured |
| Accessible green (Alexander 60) | a green of 60,000 sq ft within 750 ft of every home | 17.9% of residents | 17.9%: the pocket parks are 10,890 sq ft, a sixth of his minimum |
| Four stories (Alexander 21) | most buildings four stories or less | (houses: yes) | the infill building: four floors, yes. The regional five-floor layout: 26% of its squares at four or fewer, no |
| Walking radius (Gehl) | 400–500 m | median resident has 1,781 people within 450 m | 2,130 |

Our reading.
- **Today Norfolk fails every test a map can measure except height.** It is Jacobs' semisuburb, on blocks twice the
  length of her short ones, with more of its land in parking than Alexander allows, and a green of his size out of
  reach for four residents in five.
- **The books disagree with each other, and the plan has to choose.** Alexander's four floors on no more than half
  the lot give 68.8 homes an acre at the model's home (100 m² usable), short of Jacobs' 100. Four floors on half the
  lot reach 100 an acre if the average home is about 740 square feet usable; or the cover rises toward Greenwich
  Village's 60–80% with frequent streets, as Jacobs allows; or a fifth floor, as Jason chose for the region.
- **The biggest gap is Alexander's green.** The scenario's quarter-acre parks are too small by his measure. Greens on
  his 1,500-foot spacing across Norfolk's 34,770 acres of land would be about 673 of them, 927 acres at his minimum
  size: about a quarter of the land the city now paves for parking (our arithmetic).
- **The project's walk is long by Gehl's measure.** "Within a walk" here means 928 m, twice his radius, so a
  neighbour count at his 450 m is the stricter test; the scenario raises it by a fifth at the median.
- Speck's first four steps are the plan's four moves (cars, uses, parking, transit). Gehl's point, that good places
  add optional and social activity to the necessary kind, is what "Play in the street" asks for.

Limits. Census blocks are not always city blocks, so block length is an upper bound in the suburbs. Homes per net acre
use census homes over the block's residential parcels; 8,946 homes in blocks with no residential parcel are left out.
Greens are the city's park parcels (assessor class 615), joined where they touch, without Lake Wright's golf course and
the botanical garden; school grounds, beaches outside that class, and private greens are not counted. Parking is the
city's mapped areas; three squares exceed 100% where polygons overlap. Heights come from the models' rules, not a
survey. The books' quotes were read in scanned copies of the 1977 and 1961 printings and the 2011 edition of Gehl;
check a printed page before quoting them to their readers.

Sources: Jacobs, *The Death and Life of Great American Cities*, Random House, 1961, chapters "The generators of
diversity", "The need for small blocks" and "The need for concentration"†; Alexander, Ishikawa, Silverstein et al.,
*A Pattern Language*, Oxford University Press, 1977, patterns 21, 22, 60 and 96†; Speck, [TED talk transcript,
2013](https://www.ted.com/talks/jeff_speck_4_ways_to_make_a_city_more_walkable/transcript)†, *Walkable City*, North
Point, 2012, [contents](https://archive.org/details/walkablecityhowd0000spec)†, and *Walkable City Rules*, Island
Press, 2018, rules [37](https://link.springer.com/chapter/10.5822/978-1-61091-899-2_37),
[46](https://link.springer.com/chapter/10.5822/978-1-61091-899-2_46) and
[48](https://link.springer.com/chapter/10.5822/978-1-61091-899-2_48)†; Gehl, *Life Between Buildings*, Island Press,
2011†. † re-read by us in the source's own text.

**The fifth floor** (12-13, `data/scripts/infill_norfolk.py` and every script downstream of it, rerun). Jason, 12-12,
answering the four books' call: "Fifth floor, absolutely." The infill building is now five floors on half the lot
(`FLOORS=4` reruns the old one; a four-floor rerun reproduced the saved results exactly). The people who must move, and
the homes they need, are set by who fails the test, not by the room, so they don't change. The ground does.

| | Four floors | Five floors |
|---|---|---|
| Homes a net acre of lot (2.5 people a home) | 68.8 | 86 |
| Room on Norfolk's parking and vacant lots | 410,500 people | 513,100 people (205,300 homes) |
| Scenario (buses every 10 minutes and infill): movers, homes | 36,405, 14,562 | the same |
| Scenario: lot ground the homes stand on | 212 acres | 169 acres |
| Today's buses: assessed ground under a new home | $8,117 | $6,887 |
| The renter's first year, held in common at the public's rate, the agency's floor for running costs | $3,962 ahead | $4,026 ahead |
| The same, with the agency's vacancy and coverage cushions | $540 ahead | $619 ahead |
| The same at a landlord's return | $4,022 behind | $3,884 behind |
| Today's buses, after infill: people within the median resident's 15-minute walk | 15,670 | 17,320 |
| Today's buses, after infill: kinds of place that walk keeps open (median) | 27 | 31 |

Jacobs' 100 homes an acre: five floors on half the lot hold 215 people a net acre, which is 86 homes at 2.5 people a
home, 100 at 2.15, and 107.5 at 2.0. Norfolk's renting households who moved in the last year average 1.98 people (next
section). So five floors pass Jacobs once the homes are sized to the households that move, with no cut in space per
person. Sections above this one keep their four-floor numbers.

**Living space as lived** (12-13, `data/scripts/living_space.py`, `data/output/living_space.json`). Jason, 12-12:
"Smaller homes would work too but then what's our sqft per capita? We should consider people's existing living
situations; how many people are renting a room in a house or living with their parents and effectively only have
200sqft and not the 700 that shows up in the national average?"

*The national figure.* The Census Bureau's own estimate from the 2023 American Housing Survey: the median occupied
home in the US gives each person 725 square feet; the mean is 943. 17.5% of homes give each person less than 400,
and 27.9% less than 500 (homes, not people; made from a unit size the public file withholds).† Jason's 700 is the
Census's 725.

*Who in Norfolk has a home of their own.* ACS 2020–2024 PUMS, Norfolk's two PUMAs (71001, 71002), adults 18 and over,
averaged over the five years, incomes in 2024 dollars. "Could rent a small place alone" means a personal income of at
least $53,294: the median gross rent of a studio or one-bedroom let in the last 12 months in Norfolk ($1,332 a month,
156 sampled homes) at 30% of income, HUD's line.

| Living as | Adults | Of them aged 18–34 | Median personal income | Could rent a small place alone |
|---|---|---|---|---|
| Householder, spouse or partner | 133,436 | 41,460 | $43,195 | 40% |
| Son or daughter of the householder | 15,110 | 10,457 | $16,244 | 12% |
| Other relative (sibling, parent, grandchild, in-law) | 10,498 | 4,047 | $21,199 | 18% |
| Roommate or housemate | 5,746 | 3,952 | $24,138 | 16% |
| Roomer, boarder or other nonrelative | 1,849 | 1,015 | $25,695 | 15% |
| Dorms, barracks and other group quarters | 18,533 | 17,730 | $24,581 | 4% |

- **One adult in five living in a Norfolk household lives in a home that is someone else's**: 33,203 of 166,639.
- **Of Norfolk's 79,159 people aged 18 to 34, 52% have a home of their own.** 13% live with a parent, 11% with other relatives or as roommates and roomers, and 22% in dorms and barracks (the bases' share of which the model leaves out).
- **Households that move are small.** Renting households that moved in during the last year average 1.98 people; 44%
  are one person, and 75% are one or two.

*The model's home.* 40 m² usable a person: 431 square feet, so 431 for one person, 861 for two, 1,076 for 2.5.

Our reading (Jason's to confirm).
- **No survey we have measures the room.** The ACS knows who lives with whom; the AHS knows square feet; neither
  measures the room a person in someone else's home calls theirs. Jason's 200 square feet stays his estimate.
- **For the 33,000, a small home is a gain, not a cut.** The model's 431 square feet a person is less than the
  national median and more than a fifth of America's homes give each person. For someone with a room in a parent's
  home or a shared house, the plan's smallest home is a home of their own.
- **Few of them can rent one at today's prices.** 12% of adult children and 16% of roommates could rent a studio or
  one-bedroom alone. A small home at the trust's cost matters most to the people least able to pay the market's.
- **Leaving a parent's home or a shared house is a move,** and the life-event research above found moves are when car
  habits change. There are about 33,000 such moves waiting in Norfolk, most of them young.

Limits. Five-year averages with sampling error; roomers and boarders rest on few records. "Someone else's home" is the
relationship to the householder, not a measure of space or of whether the person wants to leave. Income is the
person's own; many share costs, and some would leave with a partner. The AHS figures are national. Norfolk's group
quarters include the Navy's.

Sources: Census Bureau, [ACS 2020–2024 5-year PUMS, Virginia](https://www2.census.gov/programs-surveys/acs/data/pums/2024/5-Year/),
with its [data dictionary](https://www2.census.gov/programs-surveys/acs/tech_docs/pums/data_dict/PUMS_Data_Dictionary_2020-2024.txt)
and the [2020 tract-to-PUMA file](https://www2.census.gov/geo/docs/maps-data/data/rel2020/2020_Census_Tract_to_2020_PUMA.txt);
Census Bureau, [AHS 2023 Table Specifications and PUF Estimates for User Verification](https://www2.census.gov/programs-surveys/ahs/2023/AHS%202023%20Table%20Specifications%20and%20PUF%20Estimates%20for%20User%20Verification.xlsx),
sheet "Rooms, Size, Amenities"†. † read by us in the source's own text.

**Neighbourhood pilots** (12-13, `data/scripts/pilots_norfolk.py`, `data/output/pilots_norfolk.json`). Jason, 12-12:
"I'm thinking that we can pilot this at the neighborhood scale - car free Ghent, West Ghent, Downtown, etc." The
car-free test by civic league, at three steps: today's buses; every route every 10 minutes; and that, plus the shops
the league's density keeps open, a library branch and pocket parks, with nobody moving. Residents are the model's,
weighted by the 100 m square they live on. Cars are ACS 2019–2023 households by vehicles available, shared from block
groups by area.

| Pilot | Residents | Pass today | Buses every 10 min | Plus shops and parks | Households with no car | Cars a household | Lot ground (room at five floors) |
|---|---|---|---|---|---|---|---|
| Ghent (Ghent Neighborhood League, Ghent Square) | 7,384 | 100% | 100% | 100% | 15% | 1.32 | 31.6 acres (6,800 people) |
| West Ghent | 3,782 | 100% | 100% | 100% | almost none | 1.77 | 4.9 acres (1,060) |
| Downtown (Downtown Norfolk Civic League, Freemason Street) | 5,355 | 29% | 41% | 100% | 12% | 1.19 | 40.8 acres (8,774) |
| Norfolk, residents inside a league | 203,391 | 15% | 37% | 85% | 11.5% (whole city) | 1.60 (whole city) | |

With buses every 10 minutes, Downtown's people are short almost only of a grocery (3,124 of them; 64 lack a park). Seventy leagues, with
129,581 residents, pass at 95% or more once the buses run every 10 minutes and their own density's shops and parks come.

The leagues where the most households already live without a car:

| League | Residents | Households with no car | Pass today | Buses every 10 min | Plus shops and parks | Short with the buses |
|---|---|---|---|---|---|---|
| Diggs Town | 1,150 | 74% | 0% | 0% | 100% | grocery, pharmacy, park |
| Calvert Square | 682 | 63% | 0% | 1% | 100% | park |
| Tidewater Gardens | 871 | 62% | 0% | 3% | 100% | grocery, park |
| Attucks and Barberton and Church | 1,763 | 58% | 0% | 33% | 100% | park (a pharmacy for 25) |
| Young Terrace | 1,585 | 48% | 0% | 21% | 99% | park |

Our reading (Jason's to confirm).
- **Ghent and West Ghent need no new service to pass.** A car-free Ghent pilot is a test of the street and of the cars:
  85% of Ghent's households and nearly all of West Ghent's have at least one. It tests the conversion rate, not the
  network.
- **Downtown needs frequent buses and a grocery.** Its density already supports one, by the model's thresholds.
- **The test passes where people have cars and fails where they don't.** The households already living without a
  car live in leagues that fail today, and pass once the buses run every 10 minutes and a park and a grocery come
  within reach. A pilot there is a clear win for people already car-free and asks no one to move.

Limits. The whole city's frequency is scored, so a pilot running frequent buses on its own routes would do no better
and may do worse. People pass or fail with their 400 m square. The model's residents come from its population grid
and lag recent demolition and rebuilding (Tidewater Gardens' block groups hold 81 households in the ACS against the
model's 871 residents). Block groups are shared by area; ACS margins are wide at this scale, and West Ghent's "almost
none" rests on them. Civic leagues are the city's map of volunteer associations, not planning districts; 20,169 of
the model's residents live outside any league's polygon.

**Car-free Ghent: the bus schedule** (12-13, `data/scripts/ghent_buses.py`, `data/output/ghent_buses.json`). Jason, 12-13:
"Let's look at a car free Ghent , what do we need to change in the bus schedule?" Ghent is the pilot's two civic
leagues; its people are the 2020 census blocks inside them (6,523 people, 3,972 homes). The routes are HRT's current
timetable (fall 2026, a Wednesday, Saturday and Sunday in December). Times are `reach/reach.py`'s, door to door. Its
new `FREQ_ROUTES` setting raises the frequency on named routes only; without it the router is unchanged.

The buses through Ghent's middle, and the edge (minutes between runs at the Ghent stop each direction passes most):

| Route | Ghent's people within 400 m / 800 m of a stop | Weekday, 7–9 am | Weekday span | Sunday span |
|---|---|---|---|---|
| 2 Hampton Blvd | 77% / 100% | 60 | about 5 am to after midnight | about 5:30 am to 11:30 pm |
| 11 Colonial Ave | 70% / 100% | 60 | 6:11 am to 6:12 pm | 9:12 am to 5:47 pm |
| 23 Princess Anne Rd | 70% / 99% | 60 | 5:05 am to after midnight | 5:53 am to 8:18 pm |
| 44 Midtown | 30% / 71% | 60 | 5:28 am to 9:28 pm | 7:01 am to 7:26 pm |
| 4 Church St | 9% / 53% | 60 | 6:15 am to 10:45 pm | 8:12 am to 10:48 pm |
| 1 Granby St and 3 Chesapeake Blvd (on Monticello) | 4% / 34% each | 30 | about 5–6 am to about midnight | about 6–8 am to about midnight |
| The Tide | 14% / 50% | 15 | 5:27 am to 11:30 pm | 10:40 am to 9:08 pm |

Every bus through Ghent's middle comes once an hour, all day, every day. Colonial Ave's last run leaves at 6:12 pm,
and on Sunday it runs 9:12 am to 5:47 pm.

Ghent's daily needs are already within reach (door-to-door medians: a grocery 8 minutes, a pharmacy 12, a clinic 8,
a library 7, a school 5), mostly on foot, which is why it passes the car-free test today. The work trip is the part
the schedule touches. LODES 2024 counts 2,602 jobs held by Ghent's residents (all jobs; no uniformed military):

| Straight-line distance from Ghent | 0–2 km | 2–5 km | 5–10 km | 10–20 km | 20–40 km | over 40 km |
|---|---|---|---|---|---|---|
| Ghent's workers' jobs | 21% | 16% | 12% | 23% | 16% | 12% |

43% are in Norfolk, 20% in Virginia Beach and 11% in Chesapeake. The three tracts that hold the most, by where they
lie, are downtown (11%, 1.8 km), the medical centre at Fort Norfolk (7%, 0.5 km) and around Old Dominion (3%, 2.7 km).

Those jobs within reach, from Ghent's people (the morning peak, 7:30 to 8:10, median of three departures):

| | Within 30 minutes | 45 | 60 |
|---|---|---|---|
| Today's buses | 24% | 32% | 39% |
| Ghent's five buses (2, 4, 11, 23, 44) every 15 minutes | 30% | 37% | 43% |
| Ghent's five buses every 10 minutes | 30% | 39% | 44% |
| Those, plus Granby, Chesapeake Blvd and the Tide every 10 minutes | 31% | 39% | 44% |
| Every route in Hampton Roads every 10 minutes | 31% | 41% | 50% |
| Aim for 100's network (its rapid lines, every route every 15 minutes) | 34% | 41% | 54% |
| For comparison: a bike, 15 km/h on roads 1.3 times the straight line | 39% | 45% | |
| An e-bike, 20 km/h | 42% | 55% | |

What the change costs a year, whole routes, at HRT's $125.58 an hour for a bus and the Tide's $492.71 (NTD 2024), x 1.288
for layovers, over 255 weekdays, 52 Saturdays and 58 Sundays and holidays. The range is two ways of counting the added
runs: by route direction, and by every stop pattern as `reach.py` fills them (variants included), which is higher.

| Change | A year |
|---|---|
| Ghent's five buses every 15 minutes | $19.6M to $22.3M |
| Ghent's five buses every 10 minutes | $32.8M to $36.5M |
| The same, the extra runs turned back within 3 km of Ghent (downtown, Fort Norfolk, Old Dominion) | about $17.8M |
| Ghent's five buses running 6 am to midnight every day, every 10 minutes in the new hours | $5.6M |
| The Tide, 6 am to midnight every day | $2.2M |
| Granby St, Chesapeake Blvd and the Tide every 10 minutes | $8.4M, $7.3M and $7.8M to $8.1M |

The five routes are not Ghent's alone: 81,849 Norfolk residents (2020) live within 800 m of one of their stops, so
$32.8M is about $400 a year for each of them.

Our reading (Jason's to confirm).
- **In Ghent the schedule fixes the wait, not the reach.** Hourly to every 10 minutes, and evenings and Sundays back,
  is what a car-free household there would feel. Five buses every 10 minutes from 6 am to midnight comes to about
  $38M to $42M a year, or about $23M short-turned.
- **It moves the commute a little.** Ghent's workers' jobs within 45 minutes go from 32% to 39%. A bike reaches 39%
  in half an hour, so the cheapest lever for the commute is a safe way to ride to the 5 km ring, which holds 37% of
  the jobs.
- **Half the jobs are more than 10 km away**, in Virginia Beach, Chesapeake and across the water. No schedule in
  Ghent reaches them; even Aim for 100's network brings 54% of them within an hour. Car-free Ghent is car-free
  for most trips; a household whose work is far keeps a car, or shares one, until the regional lines run.

Limits. LODES counts jobs, not trips or people, and leaves out uniformed military, so any of Ghent's people serving in uniform, and their trips to
the bases, are missing. A route's added runs stay inside its own span except
in the span line. Every job counts from every Ghent block, not only its holder's. The bike's reach is straight-line
distance times 1.3, and nothing for bridges, tunnels or traffic. Thirty-minute shares move a
point either way between 15 and 10 minutes because each trip is the median of three departures.

**Ghent: the jobs close in, the curbs, and the walk** (12-13, `data/scripts/ghent_jobs.py`, `data/scripts/ghent_curbs.py`,
`data/output/ghent_jobs.json`, `data/output/ghent_curbs.json`). Jason, 12-13: "Hmm. I'm wondering what it would take to
bring the jobs close in... And eliminate street parking. Ghent-streets has info on the geometry - walkability here is
technically achieved but the quality is quite low". Ghent is the pilot's two civic leagues, as above.

*The jobs are already close in.* LODES 2024, within a straight line of Ghent's centre (its residents' mean position):

| | Jobs | Workers who live there | Jobs a resident worker |
|---|---|---|---|
| Within 2 km | 35,753 | 10,861 | 3.3 |
| of them, health care and social assistance | 13,421 | 2,014 | 6.7 |
| of them, accommodation and food | 3,946 | 1,249 | 3.2 |
| Within 5 km | 85,811 | 44,481 | 1.9 |

Where the people who hold the jobs within 2 km live (30,988 of those jobs are in the OD file, which counts only
holders who live in Virginia):

| Holder lives | 0–5 km | 5–10 km | 10–20 km | 20–40 km | over 40 km |
|---|---|---|---|---|---|
| Share of the jobs | 15% | 19% | 37% | 21% | 8% |
| Of them, paid more than $3,333 a month | 46% | 53% | 66% | 66% | 65% |

So about 20,400 of the jobs within 2 km of Ghent are held by people who live more than 10 km away, while half of
Ghent's own working residents in the OD file (2,602) work more than 10 km away; 64% of those far jobs pay more than
$3,333 a month, and 61% of their jobs within 5 km do. The commutes cross.

What two moves would add:
- *Homes for the people who already work nearby.* The infill model's lots in the pilot hold 6,800 people at five floors
  (31.6 acres; the pilots section above).
- *Ground floors.* street-smarts' Ghent proposal (`tools/ghent/propose.py`, the Ghent Neighborhood League only)
  converts 296 ground floors: 140 food, 93 retail, 63 services. At the size of Norfolk's establishments under 20
  employees (County Business Patterns 2022, class midpoints 2.5, 7 and 14.5: ours) that is about 2,065 jobs; at 2.5
  each, 740. Against the 35,753 within 2 km that is 2% to 6% more, but all of it within a short walk.

*The curbs.* The City's data doesn't map curb parking, so the spaces are what the widths allow by our rule: a
residential street parks both sides at 26 ft curb to curb or more and one side from 20 ft; a two-way collector or
arterial both sides from 36 ft and one side from 29 ft; a divided road none; 20 ft a space, 20 ft kept clear at each
end of a street, and driveways take their own width. Widths are cut across every street every 10 m on the City's
pavement layer.

| | |
|---|---|
| Streets | 31.5 km (17.4 km residential) on 1.7 km² |
| Curb-to-curb, median | 28.6 ft residential; 33.2 ft collectors and arterials |
| Curb spaces by the rule | about 3,650 (2,766 on residential streets, 885 on collectors and arterials), lining 56% of the curb |
| The curb lane they take | 11.7 acres, at 7 ft wide |
| Households and cars (ACS 2019–2023) | 2,994 households, about 3,950 cars |
| Off-street on home parcels | 6.6 acres of lots (about 890 spaces at 30 m² a space, stall and aisle: ours) and 782 driveways (one or two cars each: ours): 1,670 to 2,450 |
| Cars with no off-street space at home | 1,500 to 2,280 |
| Parking lots on other parcels (churches, shops, offices) | 33.6 acres, about 4,530 spaces |

*The walk*, measured on the same cuts, with trees and streetlights read where street-smarts' survey reaches (27.3 km
of the 31.5):

| | |
|---|---|
| Street sides with a sidewalk in the City's layer | 85% (89% on residential streets); a divided road's carriageway counts its outer side |
| Sidewalk width | median 5.6 ft; 26% under 5 ft, 4% under 4 ft |
| Driveways crossing | 2.6 per 100 m of residential street, one every 39 m; 1.8 per 100 m over all streets |
| Parked cars on the curb | 56% of its length, by the rule above |
| City trees within 12 m of the street | 7.7 per 100 m; none on 22% of the street length |
| Streetlights within 15 m | 6.2 per 100 m |
| Speed limits | 20 mph on 61% of the street length, 25 on 21%, 30 on 17% |
| The streets with the shops, to cross | Colley Ave up to 51 ft curb to curb, W Brambleton 48, Hampton Blvd 45, Colonial and Redgate 39–40, at 25–30 mph |

Our reading (Jason's to confirm).
- **Bringing the jobs close in, in Ghent, means bringing their holders close in.** There are three jobs for every worker
  who lives within 2 km, nearly seven in health care. The homes are what's missing, not the work: the 20,400 long
  commutes into the 2 km ring are the market for homes on Ghent's lots. Ghent's own far commuters would need a job
  change to come in, which is the life-event lever (the section on what moves people to give up cars).
- **Street parking can go before a single car does.** 1,500 to 2,280 cars depend on the curb, and the lots on Ghent's
  churches, shops and offices hold about 4,530 spaces. Shared at night, they take the curb's cars while the cars are
  still here. Then, as cars leave, the lots become the infill ground. The cars move twice and then go.
- **The walk passes on distance and fails on the edge.** A 5.6-ft sidewalk, a driveway every 39 m, parked cars along
  half the curb, a fifth of the street without a city tree, and 40 to 50 ft of pavement to cross on the streets with
  the shops. Taking the curb lane back keeps the 20-ft fire lane on the median residential street (28.6 ft) and frees
  8.6 ft, 4.3 ft a side: the sidewalk nearly doubles, or a planting strip goes in. street-smarts' plan for
  the Ghent Neighborhood League (`tools/ghent/streets.py`, Jason's "maximal", 11-28) already draws this street by
  street.

Limits. The curb spaces are physical room by our rule, not what signs and meters allow; arterials may carry more travel
lanes than the rule assumes. Sidewalk widths are where a cut perpendicular to the street crosses the City's sidewalk
polygons; a cut at a driveway apron or a corner reads wide. Trees are the City's inventory, not private yard trees.
Garages aren't mapped. The lots' daytime use isn't measured, so "shared at night" is a proposal. LODES counts jobs, not
people, and leaves out uniformed military; distances are straight lines.

Sources: U.S. Census Bureau, [LEHD Origin-Destination Employment Statistics (LODES 8), 2024](https://lehd.ces.census.gov/data/)
(WAC, RAC and OD main, Virginia) and the LODES Technical Document's sector codes; County Business Patterns 2022
(county file, `data/raw/reach/cbp/cbp22co.txt`); City of Norfolk street centrelines, pavement, driveways, sidewalks,
sidewalk areas and parking lots (`data/raw/`); street-smarts' Ghent survey (the City's tree data, data.norfolk.gov
cmvv-agyb, and its streetlight data, 5qpt-tdve) and proposal; ACS 2019–2023 B25044 by block group (pilots_norfolk.py).

Run, from `data/`: `python3 scripts/ghent_jobs.py` and `python3 scripts/ghent_curbs.py` (both read street-smarts' Ghent
data from `/home/user/street-smarts/data/ghent`).

**Ghent from above: today and car-free** (12-13, `data/scripts/ghent_aerial.py`, `data/output/ghent_aerial.png`,
`data/output/ghent_aerial.json`). Jason, 12-13: "We're trying to go car free - lets focus on the goal. Let's do a aerial
color coded view of current vs car free Ghent - pedestrian spaces, shops, housing, bus stops, vs cars, streets, and
parking, with dot unit density visualization". Every half metre of the pilot's two leagues (1.72 km², 425 acres) gets
one use, one dot is a resident and one dot is a car. The rules are in the script's docstring; the car-free side is a
sketch from the model's rules and Jason's calls, not a design.

| Share of the ground | Today | Car-free | Acres gained or lost |
|---|---|---|---|
| Streets for cars | 13.5% | 0 | −57.4 |
| Parking: lots, curb lanes, driveways | 15.0% | 0 | −63.8 |
| Sidewalks, walking streets and plazas | 6.4% | 15.4% | +38.4 |
| Public green: parks, verges, planted streets, courtyards | 13.2% | 21.5% | +35.2 |
| Yards and gardens | 23.0% | 28.7% | +24.2 |
| Bus way | 0 | 2.3% | +9.6 |
| Homes (ground floor) | 15.3% | 10.9% | −18.8 (to shops; the homes above stay) |
| New homes on former lots | 0 | 3.3% | +14.0 |
| Shops, cafes, workplaces (ground floor) | 1.3% | 5.7% | +18.8 |
| Churches, schools, clinics, the City's buildings | 7.9% | 7.9% | |
| Water | 4.4% | 4.4% | |

| | Today | Car-free |
|---|---|---|
| Residents (one dot each) | 6,523 (2020 census) | 12,533: the same people and 6,010 in courtyard buildings on the lots |
| Cars (one dot each) | 3,952 (ACS 2019–2023): 2,445 in driveways and on home lots, 1,507 on the curb | none |
| Bus departures an hour at midday, Ghent's 31 stops | 51 | 260, with routes 2, 4, 11, 23 and 44 every 10 minutes |

- Today 29% of Ghent's ground is for cars, nearly twice its homes' footprint (15%) and four fifths as much as all its green (36%).
- Car-free, that ground becomes walking (38 acres), public green (35), yards (24) and a bus way (10). Green goes from
  36% to 50% of Ghent while its people nearly double.
- The lots the infill model counts in Ghent come to 28.0 acres here (the model's 100 m squares gave 31.6 and room for
  6,800; this counts each lot's own polygon and tests the 2100 line at its centre). Half of each is building and half
  a courtyard held in common.
- The shops are the street-smarts proposal's converted ground floors, in the Ghent Neighborhood League only; the homes
  above them stay, and so do their residents.

*Every floor, not only the ground.* Jason, 12-13: "For the total stacked bars are we taking into account floor area and
not just parcel count? And is infill included in this account? If not it should be". The first bars are ground area
(each half metre once), so a five-floor building counted only its footprint and the new homes showed as 3%. The second
account adds every floor: open ground by use, plus each building's floor area. Today's floor area is the assessor's
recorded area for each parcel (residential finished living plus commercial building area, over all its accounts);
parcels with a building and no area on the roll (2% of today's floor area) get their footprint times
their use's ratio of floor area to footprint (homes 2.10, others 3.28, shops 1.59: ours). The new homes are the lots'
area times five floors times half the lot built times 85% usable, the infill model's own numbers, so they compare with
the roll's finished area. The ground floors the proposal turns to shops (its `unit_sqft`, 60,000 m²) move from homes to
shops.

| Floor area, m² | Today | Car-free |
|---|---|---|
| Homes | 555,000 | 495,000 |
| New homes on former lots | 0 | 240,400 |
| Shops, cafes and workplaces | 36,100 | 96,100 |
| Churches, schools, clinics, the City's buildings | 446,900 | 446,900 |
| All the space: open ground plus every floor | 2.34 km² | 2.52 km² (+8%) |
| For cars, as a share of all the space | 21% | 0 |
| Floor area of homes a resident | 85 m² | 59 m² (40 m² in the new homes) |

- The infill is 10% of all the space car-free, and a third of the homes' floor area: 6,010 people at the infill model's
  40 m² each.
- Today a resident of Ghent has 85 m² of home (about 915 sq ft) on average; the new homes give 40 m² (430 sq ft), the
  infill model's figure, and the average across Ghent car-free is 59 m² (635 sq ft).

*More of everything, with fewer cars?* Jason, 12-13: "Keep in mind, people think Ghent is crowded. We have to convince
them we could have more of everything if we have less cars". In total it holds: everything people share grows. A
resident's share of some of it doesn't, because the people nearly double (`more_of_everything` in the output).

| | Today | Car-free | Times | A resident, today → car-free |
|---|---|---|---|---|
| Public green, m² | 227,000 | 369,400 | 1.63 | 34.8 → 29.5 (−15%) |
| Yards and gardens, m² | 396,100 | 494,100 | 1.25 | 60.7 → 39.4 (−35%) |
| Sidewalks, walking streets and plazas, m² | 109,900 | 265,200 | 2.41 | 16.8 → 21.2 (+26%) |
| Public open space (public green and walking), m² | 336,900 | 634,600 | 1.88 | 51.6 → 50.6 (−2%) |
| Floor area of shops, cafes and workplaces, m² | 36,100 | 96,100 | 2.66 | 5.5 → 7.7 (+38%) |
| Floor area of homes, m² | 555,000 | 735,400 | 1.33 | 85.1 → 58.7 (−31%) |
| Bus departures an hour at midday | 51 | 260 | 5.1 | |
| Street and parking, m² | 490,400 | 0 | | 75.2 → 0 |

- **The crowding is cars.** Today the street and parking take 124 m² for each of Ghent's 3,952 cars, while a resident
  has 16.8 m² of sidewalk and other walking space. Car-free there are 473 residents a hectare of walking space, against
  594 today: the sidewalks are a fifth less crowded with nearly twice the people.
- **What falls a resident is what the newcomers bring:** smaller homes (40 m² each, the infill model's figure) and their
  share of the green. The homes already there lose only the ground floors the proposal turns to shops (60,000 m²).
- **Homes or parks on the lots (ours).** The 28 acres of lots can carry courtyard homes or parks. With homes on three
  quarters and parks on the rest, 4,508 people come instead of 6,010; public green a resident stays at today's 34.8 m²,
  public open space rises 14% and walking space 43%. Yards and home floor a resident still fall.

| Homes on | Newcomers | Public green a resident, m² | Public open space a resident | All green a resident | Walking a resident |
|---|---|---|---|---|---|
| Today | | 34.8 | 51.6 | 95.5 | 16.8 |
| All the lots | 6,010 | 29.5 | 50.6 | 68.9 | 21.2 |
| Three quarters | 4,508 | 34.8 | 58.8 | 79.6 | 24.0 |
| Half | 3,005 | 41.7 | 69.6 | 93.6 | 27.8 |

A lot left as park adds the half its building would have covered; the courtyard half is public green either way.

Limits. A building's use is its parcel's class on the assessor's roll; condominiums and mixed buildings take one use.
The roll's area is finished space: unfinished floors and garages aren't in it, and structured parking isn't separated
from the hospital's and other buildings' area, so floor space for cars is undercounted today.
Residents are placed at random on the homes' footprints in their census block, not by floors or units. Car places
follow our order (driveways, home lots, then the curb), so the curb count is one reading of 1,500 to 2,280. The bus way
goes on streets a bus runs along today (GTFS shapes within 6 m over 60% of the street); everywhere else a 20-ft fire
lane stays paved for walking, fire trucks and deliveries. Garages aren't mapped.

Sources: City of Norfolk building footprints, parcels, pavement, sidewalk areas, driveways, parking lots and street
centrelines (`data/raw/`); the assessor's roll (`raw/assessments.csv`); 2020 census blocks; ACS 2019–2023 B25044;
HRT's fall 2026 GTFS (`raw/gtfs/feed`); street-smarts' Ghent proposal. Run from `data/`: `python3 scripts/ghent_aerial.py`.

*The Ghent Neighborhood League alone* (2026-12-15). Jason chose the League as the pilot: "Start with the GNL". With
`GHENT_AREA=gnl`, `ghent_curbs.py`, `ghent_aerial.py` and `ghent_rent.py` cut Ghent to the League and write `_gnl`
files beside the two-league ones (households, cars and tenure from `pilots_norfolk.json`'s League row). The League:
136 hectares, 5,140 residents (2020), about 3,070 households, 3,860 cars. Cars take 28% of its ground (streets 12%,
parking 16%); car-free, green goes from 35% to 49%, walking space from 6.5% to 15%, shop floor from about 30,500 to
90,500 m², and the lots hold 5,118 newcomers by the model's rule (the walk draws 3,765). 74% of households rent; one
renting household in five has no car; median gross rent about $1,408. Studies sized on it: −$32 to −$88 a month from
the new homes, +$101 to +$213 from green streets. It feeds Ghent Streets' Policy Brief No. 3.

Households, settled (12-15): `pilots_norfolk.py` shares each block group's households by area, which undercounts where
homes stand close together, and gave about 2,400 households and 2,995 cars; `ghent_rent.py` divides housing units by
households and gave about 3,150. `ghent_income.py` takes each block group by its share of the 2020 census's housing
units inside the League (blocks' HU100): **3,069 households (2,270 renting, 799 owning) and 3,859 cars** (the ACS's
aggregate vehicles by tenure, B25046). `ghent_curbs.py` now reads those counts from `ghent_income{tag}.json` where it
exists (the League only), so the League's cars without an off-street space at home are 2,059 to 2,515 (were 1,195 to
1,651) against about 3,185 curb spaces, and its ground for cars is 100 m² a car (was 128). The two-league figures still
use the area shares; they likely undercount too.

*Where the League's money goes* (2026-12-15). Jason: "A lot of these numbers aren't feasible for regular folks in
Hampton Roads ($100k in equity is a real stretch unless you're moving in from the suburbs); we should re-examine the
rent burden to see where our political-economic levers are based on the actual flow of income through Ghent"
(`data/scripts/ghent_income.py`, `GHENT_AREA=gnl`, `data/output/ghent_income_gnl.json`; `ghent_trust.py` now also runs
for the League alone, `ghent_trust_gnl.json`).

| A year, the League | Renters (2,270) | Owners (799) |
|---|---|---|
| Income (B19025, split by B25120's tract shares) | $152.3M, $67,079 a household | $175.2M, $219,282 |
| Gross rent (B25065 ×12) / owners' costs (B25089 ×12) | $42.3M, 28% | $19.6M, 11% |
| Cars (B25046 × $6,470; 12-18: renters × $7,446, owners × $6,143) | 2,472 cars, $16.0M, 11% (12-18: $18.4M, 12%) | 1,387 cars, $9.0M, 5% (12-18: $8.5M, 5%) |
| Housing and cars | 38% (12-18: 40%) | 16% |

- **Burden** (B25074, of the 2,074 renting households it is computed for): 38% pay 30% or more of income in rent, 24%
  half or more. By income band, 30% or more: under $10k 100%, $10-20k 87%, $20-35k 100%, $35-50k 60%, $50-75k 31%,
  $75-100k 12%, $100k+ 2%. Households under $35k are 52% of the burdened (413 of 798). 197 have no computed burden
  (no cash income or no cash rent). 17% of households are below poverty (B17017).
- **Rent and cars** (PUMS 2020-2024, PUMA 71002, which holds the League's tracts 3700, 4002 and 4900; 1,156 renting
  households, reweighted to the League's renters' seven B25074 income bands): 82% have a car; 40% pay 30% or more in
  rent; 40% pay 45% or more in rent and cars together (the Center for Neighborhood Technology's H+T benchmark, "no more
  than 45% of household income",† https://htaindex.cnt.org/faq/); median rent share 27%, rent and cars 39%. 31% of
  renting households are burdened by rent and own a car, 9% burdened with none: 77% of the burdened own a car. One car
  fewer would bring 12.5% (283 households) from 45% or more to under it. Transport here is only the cars owned.
- **Reach** (income a rent needs at 30%; renters with it, linear within B25074's bands, the top band half above):
  median rent $1,408 needs $56,331, 54%; the trust's apartments at the public's rate while the bonds run $1,302,
  $52,090, 57%; its buildings of 2-4 $1,470, 52%; a new family home on a lot at cost (state floor) $1,696, 44%; a new
  one-person home at cost $1,018 (state floor) to $1,155 (with the cushions), 62% to 67%; the trust once repaid $563,
  $22,532, 78%. Buying today's buildings at today's prices carries today's rents as debt: the trust is a lever that
  pays once its bonds are repaid.
- **Jobs** (LODES 2024): 13,589 located in the League's blocks, against 2,253 working residents (RAC). 10,523 in health
  care; 9,880 in one block beside parcels the roll classes "695 Secular Health Care" and "660 EVMA Vacant Land". Their
  holders (OD main and aux): in the League 175, elsewhere in Norfolk 2,521, elsewhere in Hampton Roads 9,530, farther
  1,363; by distance 0-5 km 1,517, 5-10 km 2,026, 10-20 km 4,817, 20+ km 3,725. By pay: $1,250 a month or less 1,155,
  $1,251-3,333 2,964, more 9,470. At 30%, one earner in the middle band carries $1,000 of rent at most; the League's
  median needs $4,694 a month. LODES places jobs at the worksite the employer reports; that the block's jobs are worked
  there is not checked.
- **Owners** (the roll, owner type only): buildings of 5+, 1,902 homes: companies 87%, people 12%, family trusts 1%.
  Buildings of 2-4, 389 homes: people 50%, companies 39%, family trusts 11%. Owners' mailing addresses aren't in the
  City's open data (data.norfolk.gov m5ya-5grb has no mailing fields), so how much rent leaves Norfolk is unknown.
- **The City** (residential accounts, the trust model's four kinds): assessed $732.4M, tax $9.0M a year at $1.23 per
  $100; a service district at 10 cents per $100 raises $732k a year, enough for the streets' upkeep ($232k-$267k) and
  42 to 82 years of the build ($30.5M-$59.9M). Shops, offices and institutions are left out, so this is a floor.
- **Equity**: the Federal Reserve's 2022 Survey of Consumer Finances: "the median and mean net worth of renters or other
  non-homeowners grew 43 percent to $10,400 and 40 percent to $154,900, respectively";† all families' median $192,900,
  families whose head is under 35 $39,000 (Table 2, https://www.federalreserve.gov/publications/files/scf23.pdf).
  A home in the League's rented buildings is $176,361 at today's prices (the trust model), so the median renter's net
  worth is 5.9% of one. Rent at cost at the public's rate over 30 years: no member stake $1,331; with $10,400 $1,285;
  with $100,000 $896; each $10,000 of stake $44 a month. One car is $6,470 a year (12-18: a renter's car $7,446, 1.4 years): 1.6 years of it is the median
  renter's net worth. The trust's capital has to be public; members' shares can be small.

Our reading: the flow renters can move themselves is the car, and the streets are what let them; the trust is a
thirty-year lever; small homes at cost on the lots reach furthest soonest; the League's jobs are held from outside it,
so homes for the people who work there bring the wages in. About a fifth of renting households earn less than even the
repaid trust's rent asks at 30%; for them rent support or a home already paid for is needed.

*Would rent come down?* Jason, 12-13: "Hm. Would rent come down?" (`data/scripts/ghent_rent.py`,
`data/output/ghent_rent.json`). Three answers the model can give, and one it can't.

**Ghent today** (the American Community Survey, 2019–2023, Ghent's share of eight block groups): 2,733 of its 3,839
households rent (71%). Their median gross rent is about $1,455 a month, 14% above Norfolk's $1,276 measured the same
way; they own 1.13 cars a household, so rent and cars come to $24,767 a year.

1. **A renter who stays and gives up the car pays $7,306 a year less**, $609 a month: 29% of what the household pays
   for its home and its cars. Rent doesn't come down; what a home costs to live in does.
2. **The new homes don't rent below Ghent's old ones, unless they are smaller.** A new home on Ghent's lots is the
   model's $240,000 building on $20,367 of ground (the roll's land value under the lots, three times the $6,887 of the
   infill model's average lot; the ground is 8% of the cost). Sized for 2.5 people (100 m², 1,076 sq ft):

| A new home in Ghent | A month | Against Ghent's median rent | Against a Ghent renter's rent and cars, with no car, a year |
|---|---|---|---|
| At the yield Norfolk's rentals earn | $2,426 | +$971 | $4,342 more |
| Held in common, the public's rate, the state housing agency's floor | $1,700 | +$245 | $4,371 less |
| ...with its vacancy and coverage cushions | $1,997 | +$542 | $798 less |
| ...and the ground the trust's for nothing | $1,888 | +$433 | $2,113 less |
| Held in common, Aaa bonds, with the cushions | $2,122 | +$667 | $695 more |

   For one person (40 m², 431 sq ft, the model's space a person), held in common: $1,020 to $1,207 a month, $248 to
   $435 under Ghent's median rent and $125 to $312 under Norfolk's median studio or one-bedroom let in the last year
   ($1,332). A yield on value leaves out a unit's fixed running costs, so it isn't priced for a home this small.
3. **The ground is not what makes a new home dear here; the building and its money are.** Taking the ground for
   nothing saves $109 a month. The rate the building is paid off at moves the rent by about $125 a month, and the
   state agency's cushions by $300.

**What happens to the rents of Ghent's existing homes is not modelled.** The studies measure two forces, each as
homes near a change against homes farther away, in other cities (sized on Ghent's median rent in the output):

- **New homes pull nearby rents down.** In eleven US cities, large new buildings in low-income tracts lowered rents
  within 250 m "by about 6 percent relative to units slightly farther away or near sites developed later"; across all
  neighbourhoods the estimates were "statistically indistinguishable from zero"† (Asquith, Mast and Reed 2023). In New
  York, "within 500 ft, for every 10% increase in the housing stock, rents decrease by 1%", and the effect is smaller
  in "established high-income areas"† (Li 2022). In San Francisco, rents within 500 m of a new project fell "by
  $22.77–$43.18 (roughly 1.2–2.3%) relative to trend", while parcels within 100 m were "2.5 percentage points (29.5%)
  more likely to gentrify"† (Pennington). Stretched to Ghent's 61% more homes, far past anything these studies saw,
  New York's rate would be about 6% lower rents, $88 a month (ours).
- **Green, car-free streets push them up.** Barcelona's green axes raised asking rents "15.14% ... within 50m of the
  GA, 8.45% for those within 100m, and 3.98% for those within 500m"†; the Poblenou superblock about 7.2%, with "no
  robust evidence of an impact on rental prices" in Sant Antoni† (two master's theses, on asking rents). The
  greenways above raised nearby sale prices by 18% to 35%, and in Norfolk homes one to five minutes' walk from a shop
  sold for 1–2% more (the permission page).
- **Homes without parking don't charge for it.** Across US metros a bundled garage space costs renters "approximately
  $1,700 per year" and adds "about 17 percent to a unit's rent"; for renters with no car, "$621 a year — a 13 percent
  premium"† (Gabbe and Pierce 2017, a cross-section). The model's homes are built with none.

Sized on Ghent's median rent, the supply studies come to $33 to $88 a month down and the amenity studies to $104 to
$220 up. Which wins when every street in a neighbourhood changes at once, nobody has measured.

**Who that leaves exposed** (ours). A renting household that gives up its car saves $609 a month, more than any rise
above. But 501 of Ghent's renting households (18%) have no car already: they get the parks and the shops, none of
the savings, and pay any rise in full.

Our reading. Car-free Ghent lowers what a household pays to live there by taking the car out of its budget, not by
lowering rent. New homes held in common can rent below Ghent's going rate only if they are small; a family-sized new
home costs more than an old one rents for, and is a win only with the car gone. The existing homes are where the
risk is: a greener, car-free Ghent with more shops is worth more, and in a market the landlord collects that. So
the trust has to hold existing rentals as well as build new ones, or the people already living without a car pay for
the improvement and get none of the savings.

Limits. Block group medians are averaged, weighted by renting households, not pooled, and the margins are wide where
the samples are small (±$452 and ±$531 in two). Today's rents are for homes of unknown size. The building is the
model's $240,000 a home, not a builder's price for Ghent. The one-person home's running costs are the state agency's
per-unit floor, which a small unit may not need in full.

Sources (each quote re-read by us at its source, †): Asquith, Mast and Reed, "Local Effects of Large New Apartment
Buildings in Low-Income Areas", *Review of Economics and Statistics* 105(2), 2023 ([accepted manuscript](https://gwern.net/doc/economics/2021-asquith.pdf));
Li, "Do new housing units in your backyard raise your rents?", *Journal of Economic Geography* 22(6), 2022
([PDF](https://gwern.net/doc/economics/georgism/2021-li-3.pdf)); Pennington, "Rents, Movers, and Stayers" (working
paper, November 2025; first circulated 2021 as "Does Building New Housing Cause Displacement?"),
[PDF](https://www.katepennington.org/s/SF_Housing_Spillovers.pdf); de Solà-Morales Casals, "Impact of the Green Axes
Initiative on Rental Prices in Barcelona", master's thesis, Erasmus School of Economics, 2024
([PDF](https://thesis.eur.nl/pub/75589/683975_PS_Master_Thesis_Final.pdf)); Herrera, "Assessing the Impact of
Barcelona's Superblocks on Housing Rental and Sale Prices", master's thesis, Universitat Pompeu Fabra, 2025
([PDF](https://repositori.upf.edu/server/api/core/bitstreams/e9664067-337f-4d05-8cbd-beee6badd79a/content)); Gabbe and
Pierce, "Hidden Costs and Deadweight Losses: Bundled Parking and Residential Rents in the Metropolitan United States",
*Housing Policy Debate* 27(2), 2017, as summarized by the authors in *Access* 51 ([copy](https://carrefour.vivreenville.org/storage/app/media/publications/Articles-de-fond-Encyclopedique/problematique-du-stationnement/hidden-cost-bundled-parking.pdf));
the American Community Survey 2019–2023, block groups, B25064, B25003, B25044; Norfolk's assessor's roll.
Run from `data/`: `python3 scripts/ghent_aerial.py` then `python3 scripts/ghent_rent.py`.

*A housing trust for Ghent.* Jason, 12-14: "Holy crap we might have backed into my oldest plan for ghent; a housing
trust. ... Let's run the numbers" (`data/scripts/ghent_trust.py`, `data/output/ghent_trust.json`). Every account on
the assessor's roll whose parcel lies in Ghent's two civic leagues, priced at what each kind has sold for since 2024:

| | Accounts | Homes | Assessed | Sales since 2024 | Sale price ÷ assessed (median) | At market | Owned by companies | By individuals |
|---|---|---|---|---|---|---|---|---|
| Apartment buildings (5 or more homes) | 112 | 1,958 | $202.8M | 6 | 1.69 | $341.8M | 87% | 11% |
| Buildings of 2 to 4 homes | 154 | 399 | $79.7M | 13 | 1.04 | $83.0M | 38% | 51% |
| Condo and co-op units | 577 | 577 | $168.2M | 110 | 1.02 | $171.2M | 6% | 86% |
| Houses and townhomes | 921 | 921 | $553.9M | 125 | 1.02 | $565.4M | 2% | 87% |

Shares are of homes; the rest are trusts, nonprofits and banks. Apartment homes are counted from the building's area
at 1,000 sq ft a home or the class's least, as the money model counts them. Of Ghent's 2,733 renting households,
2,357 live in buildings of two or more homes, all taken as rented; the other 376 rent a condo, townhome or house.

**The trust buys the buildings of two or more homes at today's market price** (2,357 homes, $424.8M, $180,200 a
home), on 30-year bonds paid level in real terms, and charges rent at cost: the bonds plus running costs (the money
model's 40% of today's rent, $582 a month, the city's tax included).

| A rented home in these buildings | A month | Against today's $1,455 |
|---|---|---|
| Held in trust, the public's rate, while the bonds run | $1,366 | −$89 (−6%) |
| ...on Aaa bonds | $1,436 | −$19 (−1%) |
| Jason's trustee terms, the owner's return capped at the public's rate (the owner keeps 75% of the building's value) | $1,399 | −4% |
| ...capped at the market's net yield (the owner keeps all of it) | $1,610 | +11% |
| Held in trust, once the bonds are repaid | $582 | −60% |

- **The bonds** come to $22.2M a year at the public's rate. The price is about Norfolk's five-year general capital
  plan ($439.1M).
- **If Ghent goes car-free and market rents rise** as they did near Barcelona's superblock and green axes (7% to 15%),
  the trust's renters pay $193 to $309 a month less than the market's. Over the bonds' thirty years that is $164M to
  $262M kept by its renters ($75M with no rise at all). The rise adds $30M to $64M to the buildings' value, which the
  trust holds and their owners don't.
- **Once the bonds are repaid** the trust can lower rents to its running costs, or keep today's rent and buy about
  137 more homes a year with the $24.7M difference (ours).
- **The scattered homes don't pencil.** A rented condo, townhome or house costs a median $472,600, so its rent at
  cost would be $2,638 a month. The trust shouldn't buy those at market.
- **The city's tax** is $123 a home a month of the running costs. Whether a trust's homes would pay it isn't settled
  here.
- **The apartments' price rests on six sales.** At their lower and upper quartiles (1.53 and 1.73 times assessed),
  rent at cost while the bonds run is $1,309 to $1,383.
- If Ghent's 501 renting households with no car are spread evenly, 432 of them live in these buildings.

Our reading. The trust's whole edge is the price of money. On these assumptions landlords earn 5.8% net on what
Ghent's buildings sell for, and the public borrows at 3.2% over inflation. That spread pays a 6% rent cut on day one
at the full market price, holds rents where they are while a car-free Ghent gets dearer, and ends in rents of $582
after thirty years, or in a trust that keeps buying. For the buildings, buying at the market price on public bonds
beats Jason's trustee terms for both sides: owners are paid in full and renters pay less. The trustee terms do as well
for renters only if the owner's return is capped at the public's rate, and then the owner keeps three quarters of
the building's value. Paying an owner in the trust's own bonds instead of cash costs the trust the same. Companies
hold 87% of the apartment homes, in 112 accounts.

Limits. Every rented home is taken at Ghent's median rent, whatever its size or building, and the apartments' homes
are counted from floor area. Running costs are the money model's share, with no vacancy, management or purchase costs
beyond it. The apartments' price rests on few sales. Real terms throughout. Whether a public body may issue these
bonds, hold these homes, or be taxed on them is a legal question this doesn't answer.

Sources: Norfolk's assessor's roll (`raw/assessments.csv`: class, values, last transfer and its consideration) and
owner types (`raw/flows/owners.csv`, no names); the city's parcel map; ghent_rent.py for Ghent's renters and rent;
the money model's rates (infill_norfolk_money.py) and Norfolk's capital plan (infill_norfolk_books.py). Run from
`data/`: `python3 scripts/ghent_rent.py` then `python3 scripts/ghent_trust.py`.

*The small-trust calculator* (`small-trust/index.html`, served at /upcycle-suburbs/small-trust/). Jason, 12-14: "let's
build the small trust calculator - that should go on jason-edelman.org". A few people pool cash, borrow the rest and
rent one building at cost; a member who leaves is paid back at a formula price (cash in, raised with inflation once
vested) by the member who replaces them, so no share is diluted and the building is never sold to pay anyone out. The
page shows rent at cost in year one, year ten and after the loan, each member's return and exit, rent at cost against
the members' share of the price, and the same building bought by one person with a VA loan or as a conventional
investor. Its defaults are this section's measured numbers: a Ghent fourplex at $208,000 a home, rent $1,455, running
costs 40%, an investor loan at 7.92%, inflation 2.23% and a members' return of 3.2% over inflation. On those, four
members putting in $100,000 each rent at $1,642 in year one (13% over market) and $849 once the loan is paid; all cash
rents at $1,137 (22% under); a public lender's rate (5.48%) gives $1,467, under market by year ten. The VA buyer of
the same fourplex pays $1,962 a home a month. Everything runs in the page; nothing is sent anywhere.

*VA money in the market.* Jason, 12-14: "VA money at 0% down, prime rate, sometimes subprime. There's so much
military debt swimming around in here it really messes with the market". The loans are public record: every home loan
is reported under the Home Mortgage Disclosure Act, by type, purpose, occupancy, homes in the building and census tract.

| Loans made | VA's share |
|---|---|
| Norfolk, home purchases, 2023 / 2024 | 50% / 48% (of 2,857 / 2,918) |
| Ghent's tracts, home purchases | 33% / 34% (of 170 / 191) |
| Norfolk, every loan | 39% / 40% |
| Hampton Roads metro, every loan | 29% / 32% |
| Virginia | 14% / 16% |
| The nation | 6.6% / 7.9% |

Thirty-year fixed loans on one home the buyer lives in, Norfolk, 2023 / 2024:

| | VA | Conventional | FHA |
|---|---|---|---|
| Median rate | 6.25% / 6.25% | 6.75% / 6.63% | 6.63% / 6.50% |
| Against the average prime offer rate (median) | −0.13 / −0.15 | +0.36 / +0.26 | +0.77 / +0.64 |
| Higher-priced loans | 0.1% / 0.2% | 4.5% / 3.3% | 9.3% / 9.3% |
| Median loan to value | 100% | 90% | 96% |
| Debt payments 50% of income or more | 33% / 30% | 1% / 1% | 23% / 22% |
| Median income | $85k / $90k | $108k / $97k | $82k / $86k |
| Median home value, Ghent's tracts | $295k / $295k | $345k / $365k | (few) |

- **Jason's phrase is exact.** VA borrowers pay below the prime rate (a negative median spread; almost none are
  higher-priced loans) while a third carry debts of half their income or more, which a conventional loan almost never
  allows. VA's own pages: "No down payment as long as the sales price isn't higher than the home's appraised value",
  "No need for private mortgage insurance", and, with full entitlement, "You don't have a loan limit".† The cost is a
  funding fee of 2.15% of the loan on first use with under 5% down, 3.3% after, which may be financed.†
- **It is five times the nation's share.** VA is 40% of Norfolk's loans against 7.9% nationally.
- **It must be a home.** VA's rule is "You will live in the home you're buying with the loan", for "a single-family
  home, up to 4 units".† So VA money competes for houses, condos and buildings of 2 to 4 homes, not apartment
  buildings, and not as an investor: 289 of 292 investor purchases in 2024 were conventional. In Norfolk VA buyers
  took 45 of the 141 buildings of 2 to 4 homes bought with a loan in 2024. In Ghent's tracts only 5 such buildings
  were bought with a loan in 2024, and 1 in 2023.
- **In Ghent, VA buyers buy the cheaper homes:** a median of $295,000 against $345,000–$365,000 for conventional
  buyers.
- **The price effect is measured elsewhere, not here.** A Minneapolis Fed summary of Herbst, Kuhn and Saidi: "if the
  share of generous VA loans within an average county is doubled from 12.5 to 25 homes per 100,000 people, county home
  prices would increase by an estimated 2.6 percent", and "Price changes were mitigated in counties that could readily
  expand housing supply".† That range is far from Norfolk's, so the 2.6% doesn't scale here. GAO found "counties with
  higher military populations were associated with having higher median rents",† a correlation, not a cause.

**A VA buyer of a two-home Ghent building, against the trust.** At the market price a home for Ghent's buildings of 2
to 4 homes ($207,912: what they would sell for, divided by their homes), the building costs $415,824. A VA loan today is about 6.67% (the Freddie Mac survey over
the money model's window, less VA's measured gap below it of about half a point), 4.34% over expected inflation.
Running costs are the trust model's 40% of Ghent's median rent on both homes. A home, a month:

| | Cash down | Year one | Year ten, today's dollars | Level in real terms |
|---|---|---|---|---|
| VA buyer, first use (fee financed) | $0 | $1,961 | $1,713 | $1,649 |
| VA buyer, after first use | $0 | $1,977 | $1,726 | $1,661 |
| Conventional investor, 25% down, 7.92% | $103,956 | $1,727 + $252 for the down payment's return | | |
| The trust, the public's rate | | $1,487 | $1,487 | $1,487 |
| The trust, Aaa price | | $1,567 | $1,567 | $1,567 |
| Ghent's median rent | | $1,455 | | |

Our reading. Zero down is not cheap money; it's all money borrowed at the full price. A VA buyer of a small Ghent
building pays $506 a month above Ghent's median rent on each home in year one, so every month of below-market rent to
a tenant comes out of their own pay, and inflation only closes the gap slowly. The trust pays $474 a month less in year
one and $162 less in real terms, because the public's rate is a point below VA's in real terms and has no fee. VA money
and the trust compete for houses, condos and small buildings; the trust's core, Ghent's 1,958 apartment homes, is
outside VA's reach. VA's own restoration rule makes the trust a clean exit for an owner who is moved on: entitlement
comes back once "You've sold the home you bought with the prior loan and have paid that loan in full".† Whether owners
who leave Norfolk keep their homes as rentals, and how many, isn't in the loan records; we haven't measured it.

Limits. The loan records cover loans, not cash purchases, and report rates, values and incomes in rounded or banded
form. Ghent's tracts 36 and 49 reach beyond Ghent. Today's VA rate is a measured 2023–24 gap applied to today's survey
rate. The owner who lives in one home pays the same running costs as a landlord here. The housing allowance's effect on
rents isn't measured: CBO's comparison of the allowance with civilian rents refused our reader.

Sources: [CFPB HMDA data browser](https://ffiec.cfpb.gov/data-browser/) (Norfolk loan records for 2023 and 2024,
`raw/hmda/norfolk_*.csv`; counts for the metro, Virginia and the nation, `raw/hmda/agg_*.json`);
[VA purchase loan](https://www.va.gov/housing-assistance/home-loans/loan-types/purchase-loan/),
[funding fee](https://www.va.gov/housing-assistance/home-loans/funding-fee-and-closing-costs/),
[limits](https://www.va.gov/housing-assistance/home-loans/loan-limits/) and
[eligibility](https://www.va.gov/housing-assistance/home-loans/eligibility/) pages;
[Minneapolis Fed, "Credit supply, housing demand, and rising home prices" (2025)](https://www.minneapolisfed.org/article/2025/credit-supply-housing-demand-and-rising-home-prices);
[GAO-25-106208](https://files.gao.gov/reports/GAO-25-106208/index.html); Freddie Mac's survey rate, the 30-year
Treasury and TIPS from FRED (`raw/flows/fred/`). Run from `data/`: `python3 scripts/ghent_va.py` (after ghent_trust.py).

*VA loans on trust ground, and cottage courts.* Jason, 12-14: "For VA loans - could they be used to buy into a CLT as
long as they're owner occupied? Then we could use the VA for our initial capitalization", and then: "Could we hack
this with cottage courts? Or does the geometry not pencil below 5 floors?" We read the rules at source; a † marks a
quote read there.

What VA's rules allow:
- **A home on leased ground can carry a VA loan.** 38 CFR 36.4354(a)(2) accepts "A leasehold estate running or
  renewable at the option of the lessee for a period of not less than 14 years from the maturity of the loan, … which
  is assignable or transferable, if the same be subjected to the lien"†: 44 years or more for a 30-year loan. A lease
  that isn't freely assignable needs VA to find "That such type of leasehold is customary in the area where the
  property is located"†, that veterans would be prejudiced otherwise, and that its terms protect the veteran and the
  government.
- **A limit on resale disqualifies a home, with one exception.** 36.4354(b)(5)(iii) rules out property under a
  restriction on conveying it recorded after 1 December 1976, unless "The veteran obtained the property under a State
  or local political subdivision program designed to assist low-or moderate-income purchasers"†. Such a program may
  hold a right of first offer for 90 days and set "a maximum price which the veteran may receive for the property upon
  resale"†, above a floor the rule sets, and "The veteran must be fully informed and consent in writing to the housing
  restrictions."† Any other limit needs the Secretary's approval "in the particular case"† ((b)(7)), and limits that
  cut value are priced into VA's appraisal.
- **It has been done.** Shelterforce (2015), on a land trust in Yellow Springs, Ohio: "A handful of CLTs around the
  country already work with the VA-backed mortgage"†. That trust's ground lease needed VA's national and regional
  approval, which took about three months, and being a program for low- and moderate-income buyers was a factor in it.
- **Co-op shares, no.** 38 U.S.C. 3710(a)(12), added in 2006 (Pub. L. 109–461), covers loans guaranteed in the five
  years after its enactment; the 2023 code still carries that window.

What it does to a small Ghent building (our arithmetic; `ghent_va.json`'s building of two homes, $415,824, of which
the land is 24.4%, the trust's land share). VA pays for the building, $314,440 plus the 2.15% fee, at 6.67%; the
trust keeps the land at the public's rate. A home costs **$1,750 a month in year one** ($1,778 at the Aaa rate), about
$140 of it the owner's principal, against $1,961 with VA on the whole building, $1,487 with the trust holding it all,
and $1,455 for Ghent's median rent.

**Cottage courts.** A cottage is a detached home of its own, so each one takes one owner's VA loan. The question is
ground. We laid courts out to the minimums of Oregon's model code for cottage clusters, as a yardstick (Norfolk has
none): at most 12 cottages a cluster, an average footprint of "900 sf or less"† for cottages over 15 feet, 25 feet
high, 5-foot setbacks, a courtyard of "150 sf per cottage"† at least 15 feet wide, no parking required, and a minimum
density of "1 unit per 3,630 sf of net site area"†; the 2021 code asks six feet between cottages. The home is the
model's (1,076 sq ft, 2.5 people) on two floors, a 20 by 27 foot footprint, in two rows of six facing the courtyard.
Each density runs through the Norfolk infill model with every route every 10 minutes, to its last step (the shops
the density keeps open, a library branch, pocket parks until no one is short):

| On the lots | Homes an acre | Lots used | Share of the lots | People who move | Pass, off the base |
|---|---|---|---|---|---|
| Five floors (the model) | 86 | 169 acres | 7% | 36,405 | 99.94% |
| A tight court (15 ft courtyard, no yards) | 41 | 352 acres | 15% | 36,405 | 99.94% |
| A court with yards (20 ft courtyard, 10 ft yards) | 31 | 461 acres | 19% | 36,201 | 99.94% |
| Oregon's minimum density | 12 | 1,182 acres | 50% | 35,471 | 99.94% |

Everyone passes as before: 93.3% of all Norfolk (92.9% at Oregon's minimum), the rest on military land. At the step
before (the shops the density keeps open, nothing else), density does matter: off the base, 100% at five floors, 96%
in tight courts, 87% with yards and 64% at Oregon's minimum.

Our reading. With buses every 10 minutes the geometry pencils below five floors, because height isn't what keeps the
shops open: the 190,000 people already living where work and travel pass do, and the lots only have to hold some
36,000 newcomers. What height buys is ground. Five floors use 7% of the lots and leave the rest for parks, shops and
later homes; courts use two to seven times as much. The land itself is cheap at these densities: at the roll's
$433,093 an acre of lot, $5,042 a home at five floors and $10,473 in a tight court, or $13 and $28 a month at the
public's rate. VA's pace is the limit: 14,562 homes is about ten years of every VA purchase loan in Norfolk (about
1,400 in 2024), and Ghent's tracts saw about 65.

Norfolk has a smaller form already. Its October 2025 notice on accessory homes: "ADUs are now by-right in all
residential zoning districts except MF-AC"†, one to a lot, up to 800 square feet or half the house, with no added
parking if the house keeps its required spaces, and "The property owner shall reside on-site, either in the principal
dwelling or in the accessory dwelling unit, during times that the unit is available for rent."† That is VA's own
occupancy rule, with a renter beside each owner, which owner-occupied cottages alone don't give.

Limits. Oregon's code is a yardstick, not Norfolk's law, and we found no cottage-court provision in Norfolk's. Whether
VA treats a court on trust ground as a condominium or planned development needing its approval we haven't read: its
handbook chapter on shared ground wasn't at its old address. Whether a long lease of part of a lot is a subdivision
in Virginia, and whether a leaseholder counts as the owner under Norfolk's ADU rule, need a lawyer. Cottages are not
priced to build. The courts' lot shapes aren't checked against the parcels; every lot in the inventory is a tenth of
an acre or more, about what a court of four needs.

Sources: [38 CFR 36.4354](https://www.ecfr.gov/current/title-38/section-36.4354)
and [36.4346](https://www.ecfr.gov/current/title-38/section-36.4346) (eCFR);
[38 U.S.C. 3710](https://www.govinfo.gov/content/pkg/USCODE-2023-title38/html/USCODE-2023-title38-partIII-chap37-subchapII-sec3710.htm) (govinfo, 2023);
[Shelterforce (2015)](https://shelterforce.org/2015/02/04/vets_get_access_to_land_trust_homeownership/);
[Oregon Housing Model Code, Large Cities (2025)](https://www.oregon.gov/lcd/Housing/Documents/2025_LargeCities_HousingModelCode.pdf)
and [its 2021 model code](https://www.oregon.gov/lcd/Housing/Documents/OAR_660-046_Large_Cities_Middle_Housing_Model_Code.docx);
[Norfolk, Development Notice: ADU updates (October 2025)](https://www.norfolk.gov/DocumentCenter/View/106263/Development-Notice---ADU-Updates).
Run from `data/`: `python3 scripts/cottage_courts.py` (after the every-10-minutes sweep), which writes
`output/cottage_courts.json`.

*A house and its accessory home on trust ground.* Jason, 12-14, to pricing a house-plus-ADU on trust land, with a VA
loan and a renter in the ADU, against Ghent's median rent: "Wow yes. Then we should work this as an alternate
geometry for ghent-streets assuming it pencils".

The pair is the model's home, 1,076 sq ft on two floors, and an accessory home of 538 sq ft, Norfolk's limit of half
the house. Building it costs $275,671 at $170.80 a sq ft (the ICC's Building Valuation Data, August 2025, one- and
two-family homes in light wood frame; hard cost, as the model's five-floor home is), against about $223 a finished sq
ft for the five-floor home ($240,000 for 1,076 sq ft). The trust keeps the ground: the land under one of Ghent's
houses at market, $163,819 (the roll's land on its 921 houses and townhomes, at the sales ratio). Running costs are
Virginia Housing's floor and utilities, $567 a home a month, so the costs compare with gross rent. Costs are shared by
floor area, two thirds to the house and one third to the accessory home.

| Money for the building; ground rent | The pair, a month | The house | The accessory home | Against Ghent's median rent ($1,455) |
|---|---|---|---|---|
| A VA loan (no money down, 2.15% fee, 6.67%); the public's real rate on the land | $3,379 | $2,253 | $1,126 | −$329 |
| A VA loan; the land repaid over 30 years at the city's rate | $3,708 | $2,472 | $1,236 | −$219 |
| The trust builds at the city's rate (3.794%); the public's real rate | $2,851 | $1,901 | $950 | −$505 |
| The trust builds at the city's rate; the land repaid at it | $3,180 | $2,120 | $1,060 | −$395 |

Against Norfolk's median rent for a studio or one-bedroom let in the last year ($1,332), the accessory home is $96 to
$382 less a month. With a VA loan, about $246 of the year-one payment is the owner's principal. Buying Ghent's median
house ($566,453) with the same VA loan costs $4,623 a month with tax, upkeep and utilities.

Our reading. It pencils for the renter: the accessory home costs less than Ghent's median rent under every way of
paying for it, before the car goes, and a Ghent renter's cars cost $609 a month on top. For the owner, a new house
in Ghent costs $2,047 to $2,376 a month if the accessory home lets at Norfolk's studio rent, half what Ghent's median
house costs with the same loan; a Ghent renter's rent and cars come to $2,064. VA money is the dearest money here:
the trust building at its own rate saves the pair $528 a month.

Limits. Hard cost only: no site work, fees, design or financing during construction, for this pair or for the
five-floor home. The ground is the average house lot's at market; a lot taken from parking may cost less. Running
costs are the agency's floor for a rented home, likely high for an owner's house. Whether VA lends on a new house on
leased ground in Ghent, and whether a leaseholder counts as the owner under Norfolk's ADU rule, need VA and a lawyer.

Run from `data/`: `python3 scripts/ghent_house_adu.py` (after ghent_trust.py, ghent_rent.py and ghent_va.py), which writes
`output/ghent_house_adu.json`. Source: [ICC Building Valuation Data, August 2025](https://www.kirklandwa.gov/files/sharedassets/public/v/2/development-services/pdfs/building-pdfs/icc-august-2025.pdf)
(the ICC's table as a city re-hosts it).

*Ghent's other geometry: houses and accessory homes.* The same 28 acres of lots the infill model counts in Ghent (68
parcels: the parking of shops, offices, churches and the medical campus), cut into house lots the median size of
Ghent's detached houses' parcels (433 m², from the roll's 533 parcels in classes 512-514). Each holds the pair above. A
lattice turned to each lot's long side fits 142 house lots, 284 homes; the lots' area would hold 261 if every square
metre could be used. With them, 72 of Ghent's 533 detached houses have room in the yard for the accessory home's 50 m²
footprint (square, or 5 by 10 m), keeping 1.5 m from every building and 1 m from the lot line. Those clearances are
ours, not Norfolk's setbacks, which we haven't read. In all, 356 new homes and 622 newcomers, against about 2,400 homes
and 6,010 newcomers with five floors on the same lots. The streets, parking and buses are the same in both.

| A resident's share | Today | Five floors | Houses and accessory homes |
|---|---|---|---|
| Residents | 6,523 | 12,533 | 7,145 |
| Public green | 34.8 m² | 29.5 m² (−15%) | 43.8 m² (+26%) |
| Yards and gardens | 60.7 m² | 39.4 m² (−35%) | 82.5 m² (+36%) |
| Sidewalks, walking streets and plazas | 16.8 m² | 21.2 m² (+26%) | 37.1 m² (+120%) |
| Public open space (public green and walking) | 51.6 m² | 50.6 m² (−2%) | 80.9 m² (+57%) |
| Floor of shops, cafes and workplaces | 5.5 m² | 7.7 m² (+38%) | 13.5 m² (+143%) |
| Floor of homes | 85.1 m² | 58.7 m² | 72.8 m² |
| Residents a hectare of walking space | 594 | 473 | 270 |

On the lots' own land the pair costs more than on a house lot: their assessed land a square metre under one house lot,
at the same sales ratio, is $191,260, against $163,819. The accessory home then costs $975 to $1,278 a month over the
four ways of paying for it, $177 to $480 under Ghent's median rent and $54 to $357 under Norfolk's studio rent. The
owner pays $1,592 to $2,503 a month if it lets at the studio rent.

Our reading. Both pass Ghent's car-free test with buses every 10 minutes; the pilots pass it with nobody moving. The
houses give today's residents more of everything a head, because they add a tenth as many people. What they give up is
neighbours: 5,388 fewer on the same lots, and the number of people within a walk is what keeps a shop open. The
accessory home is the form Norfolk allows by right in its residential districts today, and the VA loan fits it, one
owner who lives in each house. The lots themselves are on shops', offices' and institutions' parcels, and we haven't
checked what their zoning allows for either form. So the houses could come first and the five floors later, or the
houses where neighbours want them; that's a choice the model can't make.

Limits. The lattice is ours, not a subdivision: lots in the middle of a parking lot need a path to a street, which
we haven't drawn. 129 of the detached houses have an outbuilding of 18 m² or more (median 36 m², a one-car garage),
which a car-free Ghent might replace with the accessory home. We left them standing, because some may already be homes.

Run from `data/`: `GEOM=house_adu python3 scripts/ghent_aerial.py`, then `python3 scripts/ghent_house_adu.py` for the
price on the lots ("on_the_lots"). They write `output/ghent_aerial_house_adu.json` and `.png`.

**What the path does to the destination (our reading).**

- **One by one will not do it.** The new city's ground takes thousands of yeses, so the first bargain is over the rule
  that lets some owners' yes bind the rest, or over a charge high enough that the fund can leave a quarter of them out.
- **The ground comes first, or its owners come in.** The sums hold only if the new city's ground is bought near
  today's price, and a plan argued in public raises the odds its owners put on it. The ground would have to be secured
  before the plan is believed, or its owners would have to come in as holders of the trust's shares in place of
  sellers, or the gain would have to be charged in place of bought.
- **Buying rented homes early is the cheaper swap for both sides,** and it is paid most naturally in the fund's own
  bonds.
- **The builders set the term.** Below about twice today's pace, ground rent never clears the debt at the Aaa price.
  A building programme is part of the plan.
- **The lender has to be patient.** The first twenty-five years are not coverable from rent in cash.

**Limits.** A first version: it sets out each bargain's range and plays only step 1, and that one without a rule for
how beliefs form. In the plays the fund's share of the ground brings the same share of the rent, a share of rent is
for ever, the bond is indexed and never repaid, and the charge's base is the rent above today's. Owner types cover four cities.
The rented-home value on ground given back is an estimate (the frame's rent over the gross yield, times the share of
households that move). The believed value assumes owners keep all the rent and discount at the landlord's net yield,
and the odds are a plain expected value with no risk premium. A slower build stretches the swaps and the rent ramp
alike; nothing else about the plan changes with pace. Lenders, building cost, the cities' tax on leaseholds in dollars,
and what a belief in the plan does to prices on ground given back before any swap are not measured. The legal
provisions are quoted, not interpreted by a lawyer.

**Run:** `python3 scripts/actors.py` from `data/`, after `LAYOUT=five python3 scripts/unsprawl_flows.py`; then
`python3 scripts/builders_ledger.py` (after `held_ground.py`). Permits:
the Census Bureau's Building Permits Survey county files (`https://www2.census.gov/econ/bps/County/co<year>a.txt`,
2019 to 2024) in `data/raw/bps/`. Writes `data/output/actors_five.json`. Then `python3 scripts/fetch_parcels_region.py owners`
(the keys, no names, into `data/raw/parcels_region/owner_keys.csv`), `python3 scripts/owner_positions.py`,
`python3 scripts/fetch_parcels_region.py holdings` (how each holding of five acres or more is held, and a hashed
surname, no names, into `data/raw/parcels_region/holdings.csv`) and `python3 scripts/held_ground.py`.

## Upcycled in place: what the region could hold (2026-12-16, no page yet, `data/scripts/upcycle_in_place.py`)

Jason, 12-16: "I wanted to run the analysis in the other direction - if a given car-dependent subdivision densified,
permitted businesses, and became walkable by plugging into a regional transit network, how does that increase the
carrying capacity of the region? How many people could live here if that was the direction of development?"

Unsprawled moves the region's people onto a small city. This runs the other way: nobody moves, and today's built ground
takes more homes, by the model's own rules. Only squares that are homes, mixed or shops today grow (rule 3: no field,
wood or marsh is built over; bases, yards, ports and industry stay as they are); nothing new goes below the 2100 line
(rule 4; the 98,216 people living there today stay in the count); and no square goes past four floors over its whole
ground (285 people a square, which is five floors with a fifth of it park: rules 2 and 8). Businesses are permitted on
every square, so a shop opens wherever enough people live within a 15-minute walk of it (the viability model's
thresholds: a supermarket 5,630 people, a pharmacy 5,903 on every counter, a doctor's office 1,807). Jobs follow people
only as far as the businesses that serve them: each added resident brings 0.23 jobs, the frame's own count of retail,
education, health care, arts, food and lodging, and other services (LODES 2024, 255,149 jobs) over its 1.11 million
residents off the bases. Every other job stays where it is.

A car-dependent square is a lived square whose 15-minute walk holds fewer people than a supermarket needs: 63% of the
region's residents live on one today. The levels, each keeping a square's people where it already has more:

| Level | What changes | People off the bases | Times today | On a car-dependent square | Supermarket, pharmacy and doctor within a walk |
|---|---|---|---|---|---|
| Today | | 1,111,317 | 1.0 | 63% | 30% |
| Centres | Strip malls, shopping centres and office parks (the model's commercial squares, 26 km²) at four floors | 1,830,227 | 1.65 | 24% | 72% |
| Accessory homes | The centres, and an accessory home on every house lot: a square of 50 people or fewer holds half as many again (the project's 538 sq ft home beside a 1,076 sq ft house) | 2,163,955 | 1.95 | 17% | 80% |
| Enough | The centres, and every lived square at least 43 people (4,300 a km²): the least that puts all three within a walk of nine residents in ten | 2,986,915 | 2.69 | 8% | 90% |
| Cottage courts | The centres, and cottage courts across the subdivisions (31.4 homes an acre of lot, 1,076 sq ft each, at 40 m² a person: 124 people a square) | 6,605,128 | 5.94 | 1% | 99% |
| Four floors | Every dry built square at four floors: the ceiling the model's rules allow | 13,991,177 | 12.59 | 0.3% | 99.7% |

A lived square today holds a median of 13.6 people (52,476 squares of homes, 525 km²).

**The test** is reach.py's every-need test, door to door on foot and by bus, scored as `reach/unsprawled.py` scores it,
with one change: a supermarket, a pharmacy or a doctor counts as in reach of a square whose walk holds that kind's
threshold, whether one stands there today or not. Three networks and places:

- **buses**: today's routes, every one every 10 minutes (reach.py's FREQ=600), and today's parks and libraries;
- **and public places**: the same, with a park within ten minutes' walk and a library branch within 30 minutes wherever
  people live (placed by public choice, as `infill_norfolk.py`'s step 3 and Aim for 100's pocket parks place them);
- **and the network**: those, with Aim for 100's five-floor network added (its rapid lines and local grid, drawn for
  the Unsprawled city: `hundred_five.cfg.json`'s feeds).

| Level | Every need, buses | And public places | And the network | People who pass, best | Buses a resident a year | With the network |
|---|---|---|---|---|---|---|
| Today | 25% | 42% | 55% | 0.61M | $428 | $867 |
| Centres | 29% | 54% | 73% | 1.34M | $260 | $526 |
| Accessory homes | 30% | 56% | 74% | 1.60M | $220 | $445 |
| Enough | 29% | 55% | 72% | 2.15M | $159 | $322 |
| Cottage courts | 29% | 55% | 71% | 4.66M | $72 | $146 |
| Four floors | 28% | 54% | 69% | 9.70M | $34 | $69 |

Every route every 10 minutes is 2.94 million timetable hours a year, $475 million at HRT's cost an hour with layovers
(`infill_norfolk_money.py`'s method over the whole feed; HRT today: $97 million). The Aim for 100 network adds $488
million (`network_cost.json`). Before shops follow density, today's routes every 10 minutes pass 20.5% of the region
(this script's scorer reproduces reach's own figure for `today10.json`).

By city, with the network and public places (share passing every need):

| City | Today: people | Pass | Cottage courts: people | Pass |
|---|---|---|---|---|
| Norfolk | 223,560 | 77% | 1,034,845 | 97% |
| Newport News (in the frame) | 45,622 | 59% | 246,633 | 98% |
| Hampton | 117,812 | 56% | 708,104 | 97% |
| Portsmouth | 97,590 | 46% | 637,726 | 76% |
| Virginia Beach | 440,796 | 52% | 2,643,338 | 58% |
| Chesapeake | 166,591 | 40% | 1,172,605 | 56% |
| Suffolk (in the frame) | 19,347 | 19% | 161,877 | 25% |

### What it shows

**1. The ground isn't the limit.** Today's built ground, without a field built over or a tower built, holds 14.0 million
people at four floors, 12.6 times today; cottage courts alone hold 6.6 million. Strip malls and office parks at four
floors house 719,000 more people, two thirds of the region again, on 26 km².
Fourteen million is more people than live in 46 of the 50 states, and more than one and a half Virginias (8,880,107);
cottage courts' 6.6 million, two floors high, is more than live in 33 states (Census Bureau, Vintage 2025 state
estimates, `NST-EST2025-ALLDATA.csv`, read 12-16). Jason, 12-16: "14M!? The headline could be "Room for Everyone"
(literally we could fit the population of most US states in here)".

**2. Density brings what the market brings.** The three shops within a walk go from three residents in ten to seven at the
centres, nine at "enough" and all but a few at cottage courts. Work follows: 25,000 jobs within 45 minutes goes from 70%
to 94% at cottage courts and 99% at four floors, with only the businesses that serve the new people added.

**3. Density doesn't bring the public places, or the trip out of town.** With buses alone the every-need share stays
between 25% and 30% at every level: the people added need parks and libraries that nobody places for them, and an
airport, station or intercity bus within an hour. Parks and libraries that follow people lift it to about 55%. The
network lifts it to 69% to 74%.

**4. The edge sets the ceiling.** The share passing peaks at accessory homes (74%) and falls as the levels add people
further out: those short of only the trip out of town go from 4.5% at accessory homes to 23% at cottage courts and 29% at
four floors. In people, the number who pass still climbs, from 0.61 million to 9.7 million. Virginia Beach, Chesapeake
and Suffolk stay near or below six in ten at every level; Norfolk, Newport News and Hampton reach 97% to 98%.

**5. People pay for the network.** Its cost is set by the ground it covers, not by the people on it, so a resident's share
falls as the same footprint fills: buses every 10 minutes cost $428 a resident today and $72 at cottage courts.

**6. Against Unsprawled.** Unsprawled with its network passes 98.5% of today's people on 39 km², at $706 a resident for the
whole network (five floors). Upcycled in place passes 74% at best, with twice the people, on 525 km². The two answer
different questions: in place says the region could hold many times its people without new ground; Unsprawled says the
people it has can live without cars, now, if they gather. The network here was drawn for the Unsprawled city; one
drawn for this footprint would reach further and cost more. It isn't run.

### What isn't measured

- **Pipes and school seats.** HRSD reports eight major and six smaller treatment plants with a combined capacity of 225
  million gallons a day, serving 20 localities and a population of more than 1.9 million (hrsd.com, "About Us", read
  12-16). Cottage courts across the frame would be more than three times HRSD's whole service population today. The
  plants, the water supply and the power are read in the next section; the pipes under the streets and school seats
  are not, and either may bind before the ground does.
- **Whether anyone comes.** The levels are capacity, not a forecast; the region's growth isn't modelled.
- **Shops are expected, not sited:** a kind is in reach where the walk holds its threshold (the viability model's mean),
  not where a shop has been placed. The thresholds are the national curve's, at today's car ownership; with fewer cars
  they fall (see "Are the density curves measuring cars?" above).
- **Jobs** that aren't local (bases, shipyards, the port, offices) stay where they are; a square's people are counted
  on the square, as the model counts them.

**Run** (from `data/`): `python3 -I scripts/upcycle_in_place.py prep`, then for each level `k` in today, centres,
accessory, enough, cottages, four: `FREQ=600 python3 -I reach/reach.py output/reach_u/inplace_$k.cfg.json
output/reach_u/inplace_$k.json 4` and the same with `inplace_${k}_net`, then `python3 -I scripts/upcycle_in_place.py
score`. Writes `data/output/upcycle_in_place.json`; the grid and levels are cached in `data/raw/inplace/`.

## Upcycled in place: water, sewer and power (2026-12-16, no page yet, `data/scripts/upcycle_utilities.py`)

Jason, 12-16: "Let's consider utility load - water/sewer and power (wind and solar!?) particularly. If we can do
microgrids so much the better. Let's look at cost and provisioning rate."

The levels are the ones above, on the same squares. For each one this sets the people it adds against what the
region's utilities have spare today, prices the rest at the region's own recent projects (in today's dollars, by the
consumer price index), and counts what the roofs could give back. The answer in one line: the first two levels fit in
what is already built (the second only at HRSD's billed rate). Past them, water and sewer cost little per home but take decades at the pace the region has
built them. Power is the one utility the region is already building faster than any level needs, for data centres.

**What is spare today.**

- **Sewer.** The six HRSD plants that serve the frame (Army Base, Atlantic, Virginia Initiative, Nansemond, Boat Harbor,
  James River) treated 117.1 MGD on average in fiscal 2026. Their rated capacity is 182 MGD once Nansemond reaches 50
  MGD and Boat Harbor closes, as HRSD has them doing ("currently undergoing upgrade from 30 MGD to 50 MG rated design
  flow ... to allow closure of the Boat Harbor Treatment Plant in 2026"). That leaves 64.9 MGD spare. HRSD bills 111 MGD
  and treats 137.2 MGD for about 1.9 million people: 58 gallons a person a day billed, 72 treated. The gap is, in our
  reading, mostly rain and groundwater getting into the pipes. At the billed rate the spare fits 1.1 million more
  people.
- **Water.** The regional plan's 2018 update: "All sub- regions and the entire Hampton Roads region have supplies that
  exceed demand for the planning horizon." For 2020 it has the Southside supplying 194.6 MGD against 91.9 of demand,
  and the Peninsula 74.8 against 46.4. That leaves 102.7 and 28.4 MGD spare, room for about 1.3 million and 0.35 million
  people at 80 gallons a day. Per-capita use runs from 70 gallons a day (Virginia Beach, Chesapeake) to 118
  (Portsmouth). It includes businesses and losses, not only homes.

**What each level needs.** Added water is shown at each city's per-capita use, then at 58.6 gallons a person a day
(indoor use in a home alone: WRF's 2016 study of single-family homes). Added sewer is shown at HRSD's billed rate, then
its treated rate. Added electricity is for homes only: RECS 2020 for the South, 4,270 kWh a person in buildings of five
or more for centres and four floors, and 4,422 in single-family attached homes for the rest.

| level | people added | water added (MGD) | water short | sewer added (MGD) | sewer short | home power added (GWh a year) |
|---|---|---|---|---|---|---|
| centres | 0.72 million | 57 (42 indoor) | 0 | 42 (52) | 0 | 3,070 |
| accessory | 1.05 million | 84 (62) | 0 | 61 (76) | 0 (11) | 4,655 |
| enough | 1.88 million | 151 (110) | 25, Southside (0) | 110 (135) | 45 (70) | 8,294 |
| cottages | 5.49 million | 445 (322) | 314 (191) | 321 (397) | 256 (332) | 24,294 |
| four floors | 12.88 million | 1,045 (755) | 914 (624) | 753 (930) | 688 (865) | 54,995 |

**What it costs.** New water supply is priced at the region's own new plants, from the 2011 water plan's table
"Historical Alternative Plant Capacity and Cost": Newport News's Lee Hall brackish-water plant (1990, 5.7 MGD), the
Northwest River plant (Chesapeake, 1994, 14.0 MGD), the Suffolk expansion (2008, 6.25 MGD), and the King William
Reservoir (20 MGD, $170 million, "discontinued in 2009"). In today's dollars that is $7.1 to $12.6 million a MGD. Sewer
is priced at the Nansemond upgrade: $321,143,132 for 20 MGD, or $16.1 million a MGD. That figure includes nutrient
work, so it is a ceiling. Power is priced at Coastal Virginia Offshore Wind (CVOW): an $11.65 billion budget for 2.6
GW and "up to 9.5 million megawatt-hours per year", or $4.48 a watt. Storage is four hours of the added homes' average
load at NREL's 2024 cost for a four-hour battery, $334 a kWh.

| level | water | sewer | wind, as CVOWs | storage | all four, an added person | a home of 2.5 |
|---|---|---|---|---|---|---|
| centres | 0 | 0 | $3.8 billion (0.3) | $0.5 billion | $5,900 | $14,700 |
| accessory | 0 | 0 | $5.7 billion (0.5) | $0.7 billion | $6,100 | $15,200 |
| enough | $0.2–0.3 billion | $0.7 billion | $10.2 billion (0.9) | $1.3 billion | $6,600 | $16,400–16,600 |
| cottages | $2.2–3.9 billion | $4.1 billion | $29.8 billion (2.6) | $3.7 billion | $7,200–7,600 | $18,100–18,900 |
| four floors | $6.5–11.5 billion | $11.0 billion | $67.4 billion (5.8) | $8.4 billion | $7,200–7,600 | $18,100–19,100 |

These are plants only. The pipes under the streets are on top; the project's earlier figure, at HRSD's 2013 unit
costs, was $8,373 of city sewer main a home in Norfolk's prewar neighbourhoods and $10,974 in its postwar ones. Most of each row is the wind, and the roofs cut into
that (below).

**How fast the region builds them.** Money isn't what binds; time is.

- **Water.** Lake Gaston: "The project can transfer 60 million gallons of water per day." It was authorized in 1982 and
  delivered its first water in November 1997, 15 years later (WHRO, 2021). Cottages are short 5.2 Lake Gastons at
  today's per-capita use, which takes 78 years at that pace. Four floors are short 15 Lake Gastons. At indoor use the
  shortfall is a third to two-fifths less.
- **Sewer.** Nansemond's 20 MGD ran from pre-planning in April 2020 to closeout in February 2027: 6.8 years. Cottages
  need 12.8 Nansemonds, or $4.1 billion. HRSD's whole ten-year capital program for FY2027 to FY2036 is "approximately
  $3.37 billion", so cottages ask for 1.2 of those programs. Four floors ask for 3.3. SWIFT shows HRSD can run a large
  program on a deadline. The amended consent decree "gives HRSD until 2032 to invest $1.1 billion in the SWIFT
  program", for "up to 100 million gallons of SWIFT Water™ per day" by 2032; the research centre opened in 2018.
- **Power.** Virginia added 648 to 999 MW of solar plants a year from 2020 to 2024 (EIA). CVOW's first monopile went in
  in May 2024, its first power came in March 2026, and Dominion expects "installation of the final wind turbine
  anticipated by the end of 2027". Dominion's own 2026 plan grows its commercial sales, where the data centres sit,
  from 45,684 GWh in 2024 to 150,930 in 2046: 105,000 GWh more. Its data-centre demand grows from 5,075 MW in 2027 to
  18,890 MW in 2046. Cottages' added homes would use a quarter of that planned growth, and four floors about half. The
  grid is already being built at the scale the largest level needs. The open question is whom it is built for.

**Cars and the grid.** A household that charges an electric car used 2,363 kWh a year for it in 2020 (DOE, from RECS).
That is 29% of an apartment household's 8,068 kWh. If the added households are car-free instead of driving electric,
cottages avoid 5.6 TWh a year and four floors 16.1 TWh, which is 1.7 times CVOW's whole output. Dominion's own plan
has its customers' electric cars using 8,358 GWh a year by 2046.

**Roofs and microgrids.** NREL's 2016 estimate of Norfolk's rooftop solar (Gagnon et al.: 0.8 GW, 1,047 GWh a year,
35% of the city's estimated consumption), set against Norfolk's measured roofs (19.1 km² across 108,956 footprints),
comes to 42 W of rooftop solar for every m² of roof, at 1,309 kWh a kW. That carries NREL's own suitability rules
("only 26% of the total rooftop area on small buildings ... is suitable") and its 160 W/m² modules. PVWatts gives
1,317 to 1,466 kWh a kW for a south-facing roof in Norfolk, flat to 30°. LBNL finds that "Median module efficiencies
... have risen by 0.4 percentage points per year"; a decade on, the same roof gives roughly a quarter more (our
arithmetic).

| a square of | people | roof | home load a year | its own roof gives | four hours of storage |
|---|---|---|---|---|---|
| houses (Norfolk's median lived square) | 18 | 1,504 m² | 107 MWh | 83 MWh, 77% | 49 kWh, $16,000 |
| cottage courts | 124 | 2,488 m² | 548 MWh | 137 MWh, 25% | 250 kWh, $84,000 |
| four floors | 285 | 3,353 m² | 1,217 MWh | 184 MWh, 15% | 556 kWh, $186,000 |

Across the frame the roofs give about 4,100 GWh a year today. That is 61% of today's homes' load, counting every home
at the detached-house rate (a ceiling). At cottages they give 7,200 GWh (23% of the homes' load), and at four floors
9,400 GWh (15%). Roof per resident falls from 65 m² today to 20 at cottages and 12 at four floors. Density and rooftop
solar pull against each other: a suburb of houses can nearly power its own homes from its roofs, and a dense block
can't. Storage is the cheap part, about $650 a resident for four hours. The power a dense microgrid lacks has to come
from somewhere big, and offshore wind is the source that suits density. Dominion's 2026 plan says that for its second lease,
176,505 acres off Virginia Beach secured in 2024, the Bureau of Ocean Energy Management "indicates the lease area could
support between 2.1 GW and 4.0 GW". The VCEA allows Dominion "up to 5,200
megawatts" of offshore wind, about twice CVOW (Va. Code § 56-585.5).

**What Virginia law allows a neighbourhood grid.** We found no statute or SCC program that authorizes a community
microgrid. That rests on a search of Title 56, chapter 23 and of the 2024 to 2026 bills, not on a ruling. What exists:

- shared solar facilities of up to 5,000 kW AC, in a program capped at 200 MW and then 525 MW more (§ 56-594.3);
- net metering up to 25 kW for a home and 3 MW for a business, until it reaches 6% of the utility's peak-load forecast
  (§ 56-594);
- a virtual power plant pilot of up to 450 MW for Dominion (§ 56-585.1:16);
- a Distributed Energy Resources Task Force (2026 Acts ch. 997) charged to "Make recommendations ... to advance or help
  implement solar and storage microgrids, community resiliency hubs, and virtual power plants". It expires July 1, 2027,
  so the door is open now.

The one microgrid in the region with a published size and cost is the Navy's at Norfolk Naval Shipyard: a "$173
million energy savings performance contract" with a "19-megawatt (MW) combined heat and power" plant on gas and a
"3MW battery energy storage system" (Ameresco, 2021).

**Limits.**

- Plants and supply only. The pipes, pump stations and force mains, the substations and lines, and wet-weather peaks
  at the plants are not read.
- The water figures are the 2018 update's projections for 2020, not this year's use.
- New-supply costs are old projects carried forward by CPI, not today's bids. No desalination plant is priced.
- Electricity is the South's average by housing type, for homes only. The businesses the levels add are not counted,
  and new all-electric homes built to today's code may use less.
- Solar uses NREL's 2016 suitability and modules. Outside Norfolk, today's roofs are Norfolk's curve, not measured.
- Wind is priced at CVOW's capital budget. Dominion puts CVOW's levelized cost at $83 a MWh.
- Four hours of average load is a sizing, not a resilience standard; peaks run higher.

Sources: HRSD, [FY2026 annual financial report](https://www.hrsd.com/sites/default/files/assets/HRSDBondsPDFs/ACFR/FY2026_ACFR.pdf)
(plant capacities and flows, billed consumption, SWIFT)†; HRSD,
[FY2027 operating budget](https://www.hrsd.com/sites/default/files/assets/Documents/pdfs/finance/Budget/FY27OperatingBudgetFinal.pdf)
(ten-year CIP) and [FY2026 budget](https://prd-hrsd.virginiainteractive.org/sites/default/files/assets/Documents/pdfs/finance/Budget/FY2026AnnualBudget.pdf)
(population served)†; HRSD, [FY2027 CIP, Nansemond](https://www.hrsd.com/sites/default/files/assets/Documents/pdfs/cip/FY2027/12_Nansemond.pdf)
(NP013820)†; HRSD, [news release, July 21, 2022](https://www.hrsd.com/index.php/news-release-july-21-2022)†; HRPDC,
[Updates to Water Supply Plan](https://www.hrpdcva.gov/DocumentCenter/View/6594) (March 2021)† and
[2011 plan, section 7](https://www.hrpdcva.gov/DocumentCenter/View/6738) (Table 7-1)†; Virginia Beach Public Utilities,
[Lake Gaston Water Supply Pipeline](https://pu.virginiabeach.gov/lake-gaston-water-supply-pipeline)†; WHRO,
[Tapping Gaston](https://www.whro.org/local-news/2021-06-16/tapping-gaston-a-water-pipeline-breathes-new-life-into-virginia-beach)
(2021)†; Water Research Foundation, [Residential End Uses of Water, Version 2](https://www.waterboards.ca.gov/waterrights/water_issues/programs/bay_delta/california_waterfix/exhibits/docs/NRDC_TBI_DOW/NRDC-10.pdf)
(2016, as filed with the California State Water Board)†; EIA, RECS 2020
[CE1.4](https://www.eia.gov/consumption/residential/data/2020/c&e/pdf/ce1.4.pdf) and
[CE2.4](https://www.eia.gov/consumption/residential/data/2020/c&e/pdf/ce2.4.pdf)†; DOE,
[Fact of the Week #1307](https://www.energy.gov/node/4832913)†; Dominion Energy,
[2026 Integrated Resource Plan Update](https://cdn-dominionenergy-prd-001.azureedge.net/-/media/content/about/our-company/irp/pdfs/2026-integrated-resource-plan-update.pdf)†,
[load forecast to PJM, Sept. 2026](https://www.pjm.com/-/media/DotCom/committees-groups/subcommittees/las/2026/20260929/20260929-item-5ai---dominion_energy.pdf)†,
[Q2 2026 earnings slides](https://s2.q4cdn.com/510812146/files/doc_financials/2026/q2/2026-07-31-DE-IR-2Q-2026-earnings-call-slides-vTCII.pdf)†,
[CVOW](https://www.dominionenergy.com/about/delivering-energy/wind-power-projects/coastal-virginia-offshore-wind)† and
[first monopile, May 22, 2024](https://investors.dominionenergy.com/news/press-release-details/2024/Dominion-Energy-Achieves-Another-Major-Milestone-for-Coastal-Virginia-Offshore-Wind-with-Installation-of-the-First-Monopile-Foundation/default.aspx)†;
NREL, PVWatts v8 (run for Norfolk, 36.8508, −76.2859)†; Gagnon et al., [Rooftop Solar Photovoltaic Technical
Potential in the United States](https://docs.nlr.gov/docs/fy16osti/65298.pdf) (NREL, 2016)†; LBNL,
[U.S. Distributed Solar and Storage, 2026 Data Update](https://eta-publications.lbl.gov/sites/default/files/2026-08/distributed_solar_storage-2026_data_update_final.pdf)†;
EIA, [Virginia state electricity profile](https://www.eia.gov/electricity/state/xls/SEP%20Tables%20for%20VA.xlsx)
(2024)†; Cole et al., [Cost Projections for Utility-Scale Battery Storage](https://docs.nlr.gov/docs/fy25osti/93281.pdf)
(NREL, 2025)†; Code of Virginia [§ 56-585.5](https://law.lis.virginia.gov/vacode/title56/chapter23/section56-585.5/),
[§ 56-594.3](https://law.lis.virginia.gov/vacode/title56/chapter23/section56-594.3/),
[§ 56-594](https://law.lis.virginia.gov/vacode/title56/chapter23/section56-594/),
[§ 56-585.1:16](https://law.lis.virginia.gov/vacode/title56/chapter23/section56-585.1:16/) and
[2026 Acts ch. 997](https://law.lis.virginia.gov/uncodifiedacts/2026/session1/chapter997/)†; Ameresco,
[Norfolk Naval Shipyard](https://www.ameresco.com/u-s-navy-partners-with-ameresco-for-173-million-cleantech-energy-project-at-norfolk-naval-shipyard)
(2021)†; Norfolk's building footprints (`data/raw/buildings.geojson`). † read by us in the source's own text or file.

**Run** (from `data/`, after `upcycle_in_place.py prep`): `python3 -I scripts/upcycle_utilities.py`. Writes
`data/output/upcycle_utilities.json`; Norfolk's roofs on the squares are cached in `data/raw/inplace/roof_norfolk.npy`.

## Upcycled in place: who builds it, what the newcomers work at, who governs it (2026-12-16, no page yet, `data/scripts/upcycle_builders.py`)

Jason: "if we bring in 6-14 million new people in we're remaking the region from a constitutional perspective. I'm
okay with that but who governs that growth... there aren't enough workers here. So part of the new population is
people that are moving here to build the new city and then stay. But there need to be jobs for them. I feel like the
urbanization of East Asia in the late 20th century is most comparable but there might be a better model, and we'd have
to account for the end of the Cold War and Bretton Woods".

The levels are the ones above. A quote marked † was read by us in the source's own text or file; arithmetic on the
figures is ours.

**Who builds it.** Homes are people divided by household size, using the same forms as the utilities section above.
Labour per home is NAHB's: 0.75 construction worker-years for a rental apartment and 1.71 for a single-family home.
Cottages and attached homes get the range between the two, because a cottage is far smaller than NAHB's average house.
NAHB leaves out self-employed subcontractors, so these are floors. The region's construction workforce is BLS's
mining, logging and construction series for the metro: 42,600 in 2025. BLS publishes no construction-only series here,
and OEWS counts 41,190 in construction and extraction jobs. In 2025 the metro permitted 3,953 homes. Its busiest year
in the Census Bureau's files was 1986, with 23,006 (on the old metro boundary); 2005 had 11,360.

| Level | People added | Homes | Construction worker-years | Years of today's whole workforce | Over 30 years: homes a year | Builders a year |
|---|---|---|---|---|---|---|
| Centres | 0.72M | 0.38M | 0.29M | 7 | 12,700 (0.6× the 1986 peak) | 9,500 |
| Accessory homes | 1.05M | 0.45M | 0.34–0.77M | 8–18 | 15,000 (0.7×) | 11,300–25,700 |
| Enough | 1.88M | 0.80M | 0.60–1.38M | 14–32 | 26,800 (1.2×) | 20,100–45,800 |
| Cottage courts | 5.49M | 2.36M | 1.77–4.03M | 41–95 | 78,500 (3.4×) | 58,900–134,300 |
| Four floors | 12.88M | 6.82M | 5.11M | 120 | 227,200 (9.9×) | 170,400 |

The levels through Enough can be built by the region at a pace it has already reached once, with its builders roughly
doubled. Cottage courts need one and a half to three times today's whole construction workforce on homes alone, for
thirty years. That count leaves out plants, pipes, wind farms, parks and streets. So Jason's builders who stay are a
requirement, not a choice. If every builder stays, their own households fill 2.5–5.7% of the homes built over the
thirty years. Nationally, 26.3% of the construction labour force is foreign-born, and Virginia is one of the states
where more than a quarter of construction workers are (NAHB, 2024 ACS)†.

**What the newcomers work at.** Today the frame has 0.458 jobs per resident (LODES): 255,149 serve the people nearby
(shops, schools, clinics) and 253,284 sell outside the region. The bases, the shipyards, the port and most offices
are in that second group, the export base. The model already adds local-serving jobs at 0.23 per new resident. The
rest has to come from new export work.

| Level | Export jobs short at today's ratio | Times today's export base | Builders over 30 years cover |
|---|---|---|---|
| Centres | 0.16M | 0.6× | 6% |
| Accessory homes | 0.24M | 0.9× | 5–11% |
| Enough | 0.43M | 1.7× | 5–11% |
| Cottage courts | 1.25M | 4.9× | 5–11% |
| Four floors | 2.94M | 11.6× | 6% |

For scale, today's export base includes shipbuilding and repair (30,200 in 2023, the most since 2000; HRPDC)† and
54,373 federal civilian jobs (April 2026, down 11.2% from January 2025; ODU)†. The Defense Department accounts for
about 4 of every 10 dollars of the region's economic activity (ODU 2024)†; defense spending was $28.9 billion in 2025
(ODU 2026)†. None of these grows with the number of residents. Our reading: beyond Enough, jobs bind before water,
power or builders do. A region of 6.6 million needs an export base five times today's, and nothing it now sells
outside comes close. One caveat: in a much larger city, more work serves the city itself, so 0.23 local jobs per
resident, calibrated on today's region, is likely low. We have not measured how much.

**Where else growth on this scale was done.**

| Where | How big, how fast | Land and money | Who built it, and did they vote |
|---|---|---|---|
| Seoul region, 1988–1991 | The drive built "2.14 million units ... including the 5 new cities – such as Bundang and Ilsan" (Seoul Metropolitan Government)†, about as many homes as the cottage level needs. Two-thirds were built by the private sector (Feather 2019)†. Bundang: 97,500 homes for 390,500 people, 1989–1996, US$3.17 billion (World Bank and LH 2024)† | Public bodies bought farmland at appraised value and sold serviced land to developers above the purchase price; the new towns "were mostly self-financed by issuing bonds and in most cases made a profit which was invested into loss-making projects like public housing" (World Bank and LH)† | Citizens moving within the country. The first new towns left "questions ... concerning the availability of job opportunities within these cities" (World Bank and LH)† |
| West Germany, 1950s | Twelve million expellees and refugees; about 5.5 million dwellings short. Under the 1950 housing act the federal government financed 3.3 million dwellings in a decade, and private investors built 2.7 million more (bpb)† | The Lastenausgleich: a levy of 50% of taxable assets as of 21 June 1948, paid quarterly until 1979 (Federal Constitutional Court, 1968)†; more than DM 130 billion paid out by 1986 (Federal Government Bulletin, 1987)† | Expellees were citizens under the Basic Law (Art. 116)†. The guest workers recruited from 1955 were not: about 14 million came by 1973 and a little more than 11 million went home; they were housed "often in cramped collective quarters", and the country began to call itself a country of immigration only in 2001 (bpb)† |
| Singapore, 1960–1985 | HDB's share of residents rose from 9% (1960) to 67% (1980), and has stayed above 80% since 1985 (National Library Board)† | Public land rose from 44% to over 85% of the island, 1960–2007, with compensation below market (Centre for Liveable Cities)†; CPF savings could buy homes from 1 September 1968 (CPF Board)† | In 1972 more than half of the jobs inside HDB estates were industrial (National Library Board)†. We found nothing on who the builders were |
| Hong Kong | | Land is state property, leased (Basic Law Art. 7)†; land premium was 20.6% of government revenue (LegCo Research Office, 2022)† and goes to the Capital Works Reserve Fund (Liu 2014)† | |
| Shenzhen, 1979–2020 | 17.56 million residents in 2020, 12.44 million of them "floating" (Shenzhen census bulletins, read through a summarizing fetch tool) | Its first land auction sold the 50-year use of a residential lot for 5.25 million yuan; a 1988 constitutional amendment let land-use rights be transferred (Shenzhen government, read through the same tool) | Without a local hukou, migrants "are unable to access even the most basic public services where they work. They have effectively been disenfranchised"; about half the people of the four largest cities were migrants in 2020 (KNOMAD/World Bank, 2021)† |
| Israel, 1989–1995 | 610,100 immigrants from the former Soviet Union, 13.6% added to the population (Friedberg)†. Housing starts went from 19,850 (1989) to 42,890 (1990); building time fell from over 24 months to about 12 (GAO 1992)† | The government committed to buy up to 100% of unsold homes in the periphery and discounted land by up to 100% (GAO)† | Citizens on arrival (Nationality Law)†. Unemployment among recent arrivals was "between 40 and 70 percent" (GAO)†, and arrivals "often experience occupational downgrading" (Friedberg)† |
| Hampton Roads, 1940–1944 | Civilian population 310,324 (April 1940) to 489,795 (November 1943); 158,984 people had moved in since 1940. Civilian non-farm jobs went from 91,500 to 195,000 (BLS Bulletin 826)† | Federal money: the federal and Norfolk housing authorities "supplied 3,462 dwellings for families and single workers", and "Many of the housing solutions... were designed for removal after the war period" (Library of Virginia blog) | War workers; we found nothing on whether they voted here |

**Bretton Woods and the Cold War.** Until 1971 currencies were pegged to the dollar and the dollar to gold at $35 an
ounce (Federal Reserve History)†; in early 1973 the pegs were dropped and currencies floated (IMF)†. Studwell names the
East Asian recipe in his own words: "one: household farming (backed by credit, marketing and agronomic extension
support); two: export-oriented manufacturing (in which infant industry subsidy is conditioned on export performance);
and three: closely controlled finance"†. It rested on land reform
("dispossession of landlords") and "capital controls that gave governments discretion over both domestic capital and
footloose international capital" (Studwell, UNCTAD 2013)†. In Korea, banks were mostly government-owned, policy loans
went out below market rates, and "Real interest rates were negative in the early 1960s and throughout the mid to
late-1970s" (World Bank 1993)†. US procurement for the Vietnam War peaked at "nearly 3% of South Korean GDP"
(Barteska et al., CEP 2026)†.

Hampton Roads had its own Cold War demand, and lost a share of it. Between 1989 and 1998 the region lost more than 24%
of its full-time military personnel and 21% of the civilians working for Defense (ODU 2005)†. Defense's share of the
economy fell from 42% in 1990 to about 29% in 2000 (ODU 2000)†. ODU ties a fall in income per person, from 105.5% of
the national figure in 1985 to 98.4% in 1999, to "the end of the Cold War" (ODU 2001)†.

Our reading: East Asia matches the scale, but its jobs engine doesn't carry over. That engine was export
manufacturing behind capital controls, credit at negative real rates, land reform, and an American war buyer, all
settings of a pegged-currency world that ended in 1973. Hampton Roads' version of that buyer is the defense budget,
which doesn't grow with residents and lost a quarter of its uniformed people in the 1990s. What does carry over is the land-and-money
toolkit. Korea's public developer, Singapore's public land and Hong Kong's land premium all paid for the works out of
the rise in land value. None of them needed capital controls to do it, and the regional land utility above is the same
toolkit. The closest whole match is West Germany in the 1950s. Newcomers on the scale of the cottage level arrived as
citizens with the vote, and a federal housing law and a levy on existing wealth housed them. In the same years the
guest workers built beside them with no vote, and most were sent home: the model to avoid. Israel in the 1990s is the
same story after Bretton Woods and after the Cold War, in a democracy with open capital. It is also the warning on
jobs: skilled newcomers out of work, or working below their trade, for years first.

**Who governs it.** What Virginia law allows today:

- **A regional government.** It is created by the General Assembly, "within defined boundaries, as determined by the
  General Assembly" (Constitution of Virginia, Art. VII §1)†. Every such law must "require the approval of the
  organization of the regional government by a majority vote of the qualified voters voting thereon in each county
  and city which is to participate" (§2)†. The Assembly may transfer to it "any services, functions, and related
  facilities" of the localities inside it (§3)†. Its debt needs the Assembly's authority by general law and, in
  general, its own voters' approval (§10(b))†. Our reading: the vote is taken in each place that is to join, so a
  city can keep itself out but cannot keep the others out.
- **Consolidation.** Adjoining cities may merge with "a majority of the voters of each locality proposing to
  consolidate" (Code §§15.2-3501, -3507)†. "the last successful consolidation occurred in 1974 when the City of Suffolk
  consolidated with Nansemond County", and "Nine subsequent consolidation efforts have failed at the voter referendum stage" (Commission on Local Government
  2018)†.
- **Annexation.** Cities may not file annexation against counties until July 1, 2032 (Code §15.2-3201)†. The region's
  cities were drawn this way on purpose: the Commission names "the concentration of adjacent cities in the Hampton
  Roads region that were created to prevent Norfolk and Portsmouth from future annexation"†. Chesapeake's own history
  says Norfolk County and South Norfolk "fell victim to annexation suits" in the 1950s, losing "nearly 50,000
  residents and 30 square miles" before they merged in 1962–63†. Not verified at a primary source: that one Virginia
  city cannot annex another. The Code frames annexation as taking county territory, and only a secondary source states
  the bar outright.
- **Taxes.** "The General Assembly may by special act delegate the power of taxation to any county, city, town, or
  regional government", but not to a regional authority that is none of these: "NVTA is not a county, city, town, or
  regional government, and thus it is not a political subdivision to which the General Assembly may constitutionally
  delegate its legislative taxing authority" (Marshall v. Northern Virginia Transportation Authority, Supreme Court of
  Virginia, 2008)†. The regional taxes HRTAC spends are levied by the Assembly itself ("there is hereby levied and
  imposed", Code §58.1-603.1)†. Our reading: an appointed regional fund can charge for what it provides, as HRSD and
  the Port Authority do, but only an elected regional government could be handed a tax.
- **Sharing growth.** Localities may agree "to enter into binding fiscal arrangements for fixed time periods, to exceed
  one year, to share in the benefits of the economic growth of their localities" (Code §15.2-1301 A)†. The public
  hearing waits on a Commission on Local Government review (§15.2-1301 B)†. Our reading: this is Virginia's voluntary
  version of Minnesota's base-sharing below. Minnesota's is set by state law for the whole region.

Bodies that already govern a piece of the region:

| Body | Who sits | Money | How it decides |
|---|---|---|---|
| HRTAC (roads; the Regional Transit Fund) | 23 members: the chief elected officer of each of the 10 cities, an official from each of 4 counties, 5 legislators, 4 non-voting (Code §33.2-2602)† | A regional 0.7% sales tax and a fuel tax (§§58.1-603.1, 58.1-2295)†; $343.2 million collected in FY2025, $1.5 billion in cash, an $11.94 billion long-range plan (HRTAC FY2025 report)†; may issue bonds (§33.2-2606)† | Two-thirds of members voting, and two-thirds of the localities' officials voting, whose localities hold at least two-thirds of the population (§33.2-2604)† |
| HRSD (sewer) | Eight commissioners appointed by the Governor; "no taxing authority" (HRSD FY2027 CIP)† | Rates and bonds; $1.95 billion of debt at June 2025 (ACFR)† | Created by referendum in 1940, after a 1938 vote fell short (HRSD)† |
| HRT (buses, the Tide) | One elected official and one citizen from each city it serves, plus state members (HRT)† | | |
| HRPDC (planning) | One vote per member; a majority of member localities decides (bylaws, 2022)† | | A voluntary association (HRPDC)†; its plan binds the commission, and we found no clause binding its members (Code §15.2-4210)† |

Two clauses bear directly on this plan:

- **HRTAC's population test.** On Census Bureau estimates for 2025 (the statute uses the census and the University of
  Virginia's estimates), Virginia Beach holds 26.5% of HRTAC's population. That is not enough to block on its own,
  since blocking needs more than a third. Virginia Beach with any one of Chesapeake (together 41.4%), Norfolk (40.0%),
  Newport News (37.2%) or Hampton (34.5%) is enough. A project outside a locality can't fail only because that
  locality's single no tipped the population test (§33.2-2604)†. The population is reset at each census and five
  years after. Our reading: as newcomers arrive, the weight of the cities they settle in rises with them, with no new
  law needed.
- **Light rail.** "Funds from the Regional Transit Fund shall not be used to support the expansion of light rail
  beyond the boundaries of a locality where light rail is operated on January 1, 2020" (Code §33.2-2600.1)†. That
  locality is Norfolk. Paying for the rapid lines' rail outside Norfolk from that fund would need the General Assembly
  to change the clause. In 2016 Virginia Beach voted 110,657 to 83,185 against spending local money to extend the line
  (Virginia Department of Elections)†.

Elsewhere:

- **Portland Metro** was created by voters in 1978. It is elected (a president at large and six councilors by
  district), holds "jurisdiction over matters of metropolitan concern", and manages the region's growth boundary,
  which state law requires to hold "a 20-year supply of land" (Metro Charter; Metro)†.
- **The Twin Cities' Metropolitan Council** (1967) is appointed by the governor. It "may require a local governmental
  unit to modify any comprehensive plan" that departs from the regional system plans (Minn. Stat. §473.175)†. Under
  Minnesota's Fiscal Disparities program, in place since 1971, each place puts 40% of the growth in its commercial and
  industrial tax base into a shared pool. In 2025, 36.1% of all local commercial-industrial property taxes were paid
  through it (Minnesota House Research)†.
- **The Tennessee Valley Authority** (1933) is a federal corporation with its own bonds, "not ... guaranteed by the
  United States" (16 U.S.C. §831n-4)†. It built Norris, Tennessee, for its dam workers, "the first town in this
  country to use the greenbelt concept completely", and sold the town at auction in 1948 for $2,107,500 (National
  Register nomination)†.
- **The Port Authority of New York and New Jersey** (1921 compact) "has no power to levy taxes or assessments". It
  borrows on its own credit and charges for its facilities (Official Statement, 2026)†.

Our reading on governing growth this large: every model above settled one question first, whether newcomers vote
where they build. West Germany's expellees and Israel's arrivals did; guest workers and Shenzhen's floating
population did not, and both still show it. In Virginia, a new regional body could be created only by a vote of the
people already there, in each place that joins. After that, a population-weighted rule like HRTAC's hands power to
the newcomers as they come. The fund this project describes already works like HRSD and the Port Authority, with
charges, its own credit and no taxes. Minnesota's base-sharing is the tested way to keep a city that gains the
growth from keeping all of its tax base.

**Limits.** Homes only: the builders the plants, pipes, wind farms and streets need are not counted. NAHB's labour
figures are national, from 2019 prices, and leave out the self-employed. The export gap holds today's ratio of jobs to
residents fixed. Across US metros the local share barely moves with size, so that part holds (see the next
section); how a much larger region would change the rest of the ratio is not measured here. We found no
vote counts for the 1952, 1962–63 and 1973 consolidations except Newport News and Warwick's (4,398–873 and
3,938–3,253; City of Newport News)†.

Sources: NAHB, [National Impact of Home Building, April 2020](https://www.nahb.org/-/media/NAHB/news-and-economics/docs/housing-economics-plus/special-studies/2020/special-study-national-impact-of-homebuilding-and-remodeling-april-2020.pdf)†
and [Eye on Housing, April 6, 2026](https://eyeonhousing.org/2026/04/which-states-and-construction-trades-depend-the-most-on-immigrant-workers/)†;
BLS, [CES SMU51472601500000001](https://data.bls.gov/timeseries/SMU51472601500000001)† and
[OEWS, Virginia Beach, May 2025](https://www.bls.gov/regions/mid-atlantic/news-release/occupationalemploymentandwages_virginiabeach.htm)†;
Census Bureau Building Permits Survey, [CBSA 2025](https://www2.census.gov/econ/bps/CBSA%20(beginning%20Jan%202024)/cbsa2025a.txt)†,
[2005](https://www2.census.gov/econ/bps/Metro%20(ending%202023)/ma2005a.txt)† and [1986](https://www2.census.gov/econ/bps/Metro%20(ending%202023)/ma1986a.txt)†;
HRPDC, [Defense Benchmarks 2024](https://www.hrpdcva.gov/DocumentCenter/View/13812/03-Defense-BM-2024-PDF)†;
ODU, State of the Region [2000](https://ceapodu.com/wp-content/uploads/2026/06/SOR_00.pdf)†,
[2001](https://ceapodu.com/wp-content/uploads/2026/06/SOR01.pdf)†, [2005](https://ceapodu.com/wp-content/uploads/2026/06/SOR2005.pdf)†,
[2024](https://ceapodu.com/wp-content/uploads/2026/06/152902_ODU-SoR-WEB.pdf)† and [2026](https://ceapodu.com/wp-content/uploads/2026/10/166257_ODU_SoR_WEB.pdf)†;
Seoul Metropolitan Government, [Seoul Housing Policy](https://seoulsolution.kr/fr/node/6045)†;
Feather, [IJHMA 2019](https://ideas.repec.org/a/eme/ijhmap/ijhma-01-2019-0004.html)†;
World Bank and LH, [A Story of Urban Development in Korea, 2024](https://documents1.worldbank.org/curated/en/099061824045029920/text/P176974-1e0a8f5e-221f-46b9-a72e-773502f30b22.txt)†;
bpb, [Wohnungspolitik seit 1945](https://www.bpb.de/shop/zeitschriften/apuz/183442/wohnungspolitik-seit-1945/)† and
[Erstes Anwerbeabkommen vor 65 Jahren](https://www.bpb.de/kurz-knapp/hintergrund-aktuell/324552/erstes-anwerbeabkommen-vor-65-jahren/)†;
Federal Constitutional Court, [1 BvR 610/60](https://www.haufe.de/id/entscheidung/bverfg-beschluss-vom-21051968-1-bvr-61060-HI1074977.html)†;
Federal Government, [Bulletin, 1 September 1987](https://www.bundesregierung.de/breg-de/service/bulletin/35-jahre-lastenausgleichsgesetz-806834)†;
[Basic Law Art. 116](https://www.gesetze-im-internet.de/gg/art_116.html)†;
National Library Board, [Our Home Sweet Home](https://biblioasia.nlb.gov.sg/vol-14/issue-2/jul-sep-2018/our-home-sweet-home/)†;
Centre for Liveable Cities, [Land Acquisition and Resettlement](https://smartnet.niua.org/sites/default/files/resources/USS_Land_Acquisition_and_Resettlement.pdf)†;
CPF Board, [CPF70, Chapter 3](https://www.cpf.gov.sg/content/dam/web/member/infohub/cpf70/Chapter%203-%20A%20Stake%20in%20Singapore.pdf)†;
[Hong Kong Basic Law](https://www.basiclaw.gov.hk/en/basiclaw/chapter1.html)†; LegCo Research Office,
[ISSF03/2022](https://legco.gov.hk/research-publications/english/2022issf03-major-sources-of-government-revenue-20220526-e.pdf)†;
Liu, [IGEF Working Paper 19](https://www.igef.cuhk.edu.hk/igef_media/working-paper/IGEF/igef%20working%20paper%20no.%2019%20english%20version.pdf)†;
Shenzhen Statistics Bureau, census bulletins [No. 3](https://www.sz.gov.cn/cn/xxgk/zfxxgj/tjsj/tjgb/content/post_8772097.html)
and [No. 6](https://www.sz.gov.cn/cn/xxgk/zfxxgj/tjsj/tjgb/content/post_8772100.html);
Chan, [KNOMAD Policy Brief 16](https://documents1.worldbank.org/curated/en/099602108162412425/pdf/IDU-d5869799-d4e1-4013-b821-7feee15cb1e7.pdf)†;
Friedberg, [Brown WP 96-28](https://economics.brown.edu/sites/g/files/dprerj726/files/papers/96-28.pdf)†;
GAO, [NSIAD-92-119](https://www.gao.gov/assets/nsiad-92-119.pdf)†;
BLS, [Bulletin 826](https://fraser.stlouisfed.org/files/docs/publications/bls/bls_0826_1945.pdf)†;
Library of Virginia, [Uncommonwealth, 6 November 2024](https://uncommonwealth.lva.virginia.gov/?p=42631);
Federal Reserve History, [Nixon Ends Convertibility](https://www.federalreservehistory.org/essays/gold-convertibility-ends)†;
IMF, [Money Matters](https://www.imf.org/external/np/exr/center/mm/eng/mm_rs_01.htm)†;
Studwell, [UNCTAD, Astana 2013](https://unctad.org/system/files/non-official-document/osg_2013_Astana_Studwell_en.pdf)†;
Kim and Leipziger, [World Bank 1993](https://documents1.worldbank.org/curated/en/441571468753249695/pdf/multi0page.pdf)†;
Barteska, Kim, Lane and Lee, [CEP DP2210](https://cep.lse.ac.uk/_new/publications/abstract.asp?index=12524)†;
[Constitution of Virginia, Art. VII](https://law.lis.virginia.gov/constitution/article7/)†;
Code of Virginia [§15.2-3201](https://law.lis.virginia.gov/vacode/title15.2/chapter32/section15.2-3201/)†,
[§15.2-3501](https://law.lis.virginia.gov/vacode/title15.2/chapter35/section15.2-3501/)†,
[§15.2-3507](https://law.lis.virginia.gov/vacode/title15.2/chapter35/section15.2-3507/)†,
[Title 33.2, Chapter 26](https://law.lis.virginia.gov/vacodefull/title33.2/chapter26/)† and
[§15.2-4210](https://law.lis.virginia.gov/vacode/title15.2/chapter42/section15.2-4210/)†;
Commission on Local Government, [Report on Annexation Alternatives, 2018](https://rga.lis.virginia.gov/Published/2018/HD11/PDF)†;
Supreme Court of Virginia, [Marshall v. NVTA, Record No. 071959, February 29, 2008](https://www.vacourts.gov/opinions/opnscvwp/1071959.pdf)†;
Code of Virginia [§15.2-1301](https://law.lis.virginia.gov/vacode/title15.2/chapter13/section15.2-1301/)† and
[§58.1-603.1](https://law.lis.virginia.gov/vacode/title58.1/chapter6/section58.1-603.1/)†;
City of Chesapeake, [History](https://www.cityofchesapeake.net/1685/History-of-Chesapeake)†;
City of Newport News, [History of Consolidation](https://www.nnva.gov/282/History-of-Consolidation)†;
HRTAC, [FY2025 report](https://rga.lis.virginia.gov/Published/2025/RD554/PDF)†;
HRSD, [history](https://www.hrsd.com/history)†, [FY2027 CIP](https://www.hrsd.com/sites/default/files/assets/Documents/pdfs/cip/FY2027/01_Introduction.pdf)†
and [FY2025 ACFR](https://www.hrsd.com/sites/default/files/assets/Documents/pdfs/finance/ACFR/FY2025_ACFR.pdf)†;
HRT, [Governing board](https://gohrt.com/agency/governing-board)†; HRPDC, [What is the HRPDC](https://hrpdcva.gov/1279/What-is-the-HRPDC)†
and [bylaws](https://www.hrpdcva.gov/DocumentCenter/View/500/HRPDC-Bylaws-PDF)†;
Virginia Department of Elections, [2016 Virginia Beach light rail question](https://historical.elections.virginia.gov/contest/161214)†;
Census Bureau, [county population estimates, Vintage 2025](https://www2.census.gov/programs-surveys/popest/datasets/2020-2025/counties/totals/co-est2025-alldata.csv)†;
Metro, [Urban growth boundary](https://www.oregonmetro.gov/what-metro-does/land-use-and-development/2040-growth-concept/urban-growth-boundary)†
and [1992 Charter](https://rim.oregonmetro.gov/WebDrawer/Record/158042/File/document)†;
Minn. Stat. [§473.175](https://www.revisor.mn.gov/statutes/cite/473.175)†; Minnesota House Research,
[The Fiscal Disparities Program](https://www.house.mn.gov/hrd/pubs/ss/ssfisdis.pdf)†;
[16 U.S.C. §831n-4](https://www.law.cornell.edu/uscode/text/16/831n-4)†;
National Register nomination, [Norris](https://npgallery.nps.gov/GetAsset/d5c187f2-b957-4cd2-9d54-1ae744142720)†;
Port Authority, [Official Statement, Series 251](https://www.panynj.gov/content/dam/corporate/consolidated-bonds-&-notes-pdfs/port-authority-OS-series-251.pdf)†.
† read by us in the source's own text or file.

**Run** (from `data/`, after `upcycle_in_place.py`): `python3 -I scripts/upcycle_builders.py`. Writes
`data/output/upcycle_builders.json`.

## Upcycled in place: what the region buys from elsewhere, and what it could make (2026-12-16, no page yet, `data/scripts/upcycle_imports.py`)

Jason, 12-16: "We import jobs by exporting goods and services in logistics. But what about the jobs we export by
importing goods? I'm thinking, what is this region importing, and what imports can we feasibly replace? We're
surrounded by agricultural powerhouses that are going to waste... but what about manufacturing or even design?"

Two measures. Goods: the federal freight model (FAF 5.7.1, 2024) counts what arrives in the region, what moves within
it and what leaves. Jobs: County Business Patterns (2022) counts private jobs by industry, so we can set the region
beside the 20 other US metros of 1.2 to 2.5 million people and ask, industry by industry, what a metro this size
usually keeps at home that this one buys from elsewhere.

**Goods.** In 2024, $57.3 billion of goods arrived in the region's Virginia part ($7.8 billion of it from abroad),
$26.4 billion moved within it, and $28.5 billion left. Arrivals less departures came to $28.8 billion, about $16,600 a
resident.

| Goods | In | Out | In less out | A resident |
|---|---:|---:|---:|---:|
| Electronics, pharmaceuticals, textiles, machinery, instruments | $19.8B | $5.4B | $14.4B | $8,300 |
| Mixed freight (store and parcel stock) | $10.2B | $3.7B | $6.5B | $3,730 |
| Cars and fuel | $4.4B | $1.1B | $3.2B | $1,870 |
| Building materials | $4.8B | $2.7B | $2.1B | $1,220 |
| Food and drink | $7.6B | $8.3B | −$0.6B | −$370 |

FAF counts goods that pass through a warehouse or terminal here as arriving and then leaving, so "in" overstates what
the region uses. In less out is the closer measure. It also shows gasoline and fuel oil as mostly moving within the
region, because their last leg runs from terminals here. That says where the trucks start, not where the fuel is made.

Food is the surprise. By value the region ships out more food than it takes in: packed meat and seafood, other
foodstuffs and drink leave; live animals ($1.1 billion, in less out), grain, feed and produce arrive. The food the
region already makes goes out, and what reaches its tables comes in. The freight model can't say how much of what
residents eat is grown nearby.

**Jobs.** The region has 142,856 fewer private jobs than the median metro its size: 0.355 a resident against 0.435.
Its adults don't work less. Counting uniformed service, 63.0% of adults here work, against 63.3% in the median peer;
5.4% of adults here serve in uniform (78,914), against 0.1% there (ACS 2024). Federal civilians add 54,373 (April
2026, above). In this region, the federal government holds the jobs private employers hold elsewhere.

What a metro this size usually keeps at home and this one doesn't, by sector (private jobs short of the median peer,
summed over the industries that are short):

| Sector | Short | Largest gaps |
|---|---:|---|
| Making things (not ships) | 20,120 | chemicals 4,219; metal products 3,699; plastics 2,491; food 2,093 |
| Wholesale | 18,431 | durable goods 11,640; groceries and other nondurables 6,468 |
| Health and care | 16,112 | hospitals 11,279 (military hospitals do part of this here); social care 4,833 |
| Finance and insurance | 15,661 | insurance 7,459; lending 5,353; investment 2,845 |
| Moving goods | 12,816 | trucking 6,273; couriers 3,761; warehousing 1,922 |
| Headquarters | 12,671 | company and regional offices |
| Building trades | 9,721 | specialty trades 8,067; building 1,654 |

Above the median peer: ships (28,114 more), professional services (4,962, almost all engineering), groceries, port
services, real estate and hotels.

**Does a bigger region keep more of its jobs at home?** Not for the jobs that serve residents directly. The in-place
model adds jobs in retail, schools, health care, the arts, food and lodging and other services at the region's rate
today. Across US metros, private jobs in those industries a resident barely move with size: 0.188 in metros of
0.5–1.2 million, 0.196 at 1.2–2.5 million, 0.193 at 2.5–4.5 million, 0.194 at 4.5–10 million and 0.205 in New York
and Los Angeles. All private jobs a resident don't rise either, about 0.43 from 1.2 million up. So the in-place
model's ratio holds. In the median peer, the jobs that don't serve residents directly come to 0.24 a resident: making
things, wholesale, freight, finance, offices, headquarters. Some of each sells outside the metro and some replaces what
it would otherwise import. A larger region needs that 0.24 for every newcomer, and import replacement is the part of
it the region can make for itself.

**Farms around the region.** In 2022, the 28 counties around the region sold $3.0 billion of farm goods from 2.1
million acres (Census of Agriculture). The 28 are the region's ten farming localities, the Eastern Shore and 16
counties of northeastern North Carolina. That's about twice what the region's people pay farms anywhere for
everything they eat. Virginians spend $6,727 a person a year on food (ERS, 2025). Of each dollar, 18.9 cents spent
at home and 7.5 cents spent eating out reach a farm, about $855 a person, $1.5 billion for the region. In dollars,
the ring could feed the region twice over. It doesn't, because of what it grows:

| The ring sells | At least | Share |
|---|---:|---:|
| Grains and oilseeds (corn, soy, wheat) | $776M | 26% |
| Poultry and eggs | $632M | 21% |
| Cotton | $328M | 11% |
| Hogs | $256M | 9% |
| Other field crops and hay (peanuts: 90,000 acres) | $105M | 3.5% |
| Vegetables | $88M | 2.9% |
| Fruit and nuts | $4M | 0.1% |

It sold $11.7 million straight to people and $37 million to local shops, institutions and food hubs (both at least).
Feed, fibre and contract meat fill the ring; the food people nearby eat as it's grown is 3% of its sales. The census
withholds a county's figure where it would show one farm's, so each line is a floor; the total is complete.

Sarah Taber ran for North Carolina's Commissioner of Agriculture in 2024 on what would change that, and lost, 45.0%
to 52.6% (NC State Board of Elections). Her case was infrastructure, not farmers markets: "If we actually want to have
a local and regional food system that replaces the big scale commodities, you have to think a little bigger... So
regional food systems don't just mean farmers markets, they mean infrastructures" (Sarah Melotte, The Daily
Yonder, March 2024, read in Cardinal Pine's reprint). The Assembly summed up the platform as "processing and freezing facilities for vegetable production
and a saucing plant to process tomatoes grown Down East"; her opponent answered that the state already invests in
vegetable processing and that her idea is "eight years behind."

The jobs are in that processing, and the region is short of it. Against its peers it has about 1,040 fewer bakery
jobs, 349 fewer in fruit and vegetable preserving, 280 fewer in dairy and 1,656 fewer in grocery wholesale. It
already has more than its share of meat (1,229 more) and seafood processing (364 more). The studies say the gains are
real and modest. USDA's report to Congress: "the most direct way local food systems can affect local economies is
through import substitution", but "without accounting for opportunity cost, economic impacts are likely to be
overstated" (ERS AP-068, 2015). A review of 24 studies: local food "may be more appropriately considered as a means
of increasing social cohesion than a motor of rural development" (Benedek, Fertő and Szente, 2020). The case for
growing the region's food nearby is what it puts on tables, not the jobs it makes. A University of Chicago survey for
Virginia's food banks found 43% of households in southeastern Virginia and the Eastern Shore food insecure, against
the 15–20% USDA's national surveys had shown for Hampton Roads (WHRO, September 2026), and Norfolk's own food plan lists
"Rapidly losing local farmers" and the lack of any regional food assessment (EPA Local Foods, Local Places, 2022).

**Building parts.** The build-out is the one market here big enough to found an industry, and the region is short
of it today. Across the factories that make building parts (trusses and panels, other wood products, concrete,
structural and ornamental metal, fasteners, valves, heating and cooling equipment, cabinets, lighting and wiring
devices), it has about 4,600 fewer jobs than its peers, and its building trades are another 9,700 short. Finishing
Enough in 30 years means about 26,800 homes a year (above). That's close to all the homes Sweden started in 2023 (29,350), and
Sweden builds most of its houses in factories: "monteringsfärdiga småhus av trä" (ready-to-assemble timber houses)
hold "en marknadsandel på 85–90 procent" of its small-house market (TMF, Trähusbarometern, March 2024). Its whole
factory-housing trade, houses, cabins and building elements, employs "nästan 5 785" people (SCB, as TMF reports it).
Japan built 93,082 factory homes in 2024, 11.7% of its starts (MLIT). The US builds 1% of its new single-family
houses as modules and 2% from panels or precut kits; 97% of each kind of home is still built on site (Census, Survey
of Construction, 2025). So a regional plant is plausible, but it would add thousands of jobs, not hundreds of
thousands.

The region's biggest manufacturer already builds this way. Newport News Shipbuilding builds carriers from
prefabricated blocks: "smaller sections of the ship are welded together to form large structural units, equipment is
installed, and the large units are lifted into the dry dock" (HII, 2017). HII now sends more of that block work out:
"In 2026, HII plans to outsource more than 2.5 million hours of shipbuilding work, a 30% increase from 2025", with
carrier units built "across Michigan, Virginia and Louisiana" (HII, April 2026). The skills are here: welders at 1.83
times the national share of jobs, mechanical engineers at 1.52, electrical at 1.45 (OEWS, May 2025).

Two warnings. Katerra, the best-funded attempt to make US building a factory trade, "raised close to $3 billion in
equity investments but was unable to generate a profit" and filed for bankruptcy in 2021 (ENR). Structurlam built a
cross-laminated timber plant in Arkansas for Walmart's new headquarters; when that contract ended, it suspended
operations, and "the move impacts 144 jobs" (Talk Business & Politics, January 2023). A plant needs a steady pipeline
from many buyers. A regional build-out paced over decades is that pipeline; a single anchor project isn't.

**Who makes building parts here now.** Inside the metro there are three truss plants (138 jobs), eight precast
plants (286), 19 structural steel fabricators (506) and 38 cabinet shops (305), and no plant that builds whole homes or
prefabricated buildings (County Business Patterns, 2022). Two of the plants are new. Annandale Millwork and Frogale
Lumber Supply opened an $11.5 million plant in Newport News in April 2026 to make "roof and floor trusses,
prefabricated structural wall panels, and custom and stock millwork" (Progressive Railroading), with 154 jobs (WAVY).
Newport News Shipbuilding opened a Norfolk site in 2023 "constructing steel panels that will eventually make up units
of" the carrier Enterprise (HII). Kempsville Components in Chesapeake makes trusses and wall panels (Carter Lumber),
and Atlantic Metrocast in Portsmouth lists structural wall panels among its precast (PCI Mid-Atlantic).

Whole homes come from outside, and not many. Virginia sold 1,393 residential registration seals in 2022, one per
module, against 3,985 commercial (DHCD). The nearest plants licensed to build homes are in Southside Virginia and
central North Carolina (North Carolina's modular registry). The nearer ones have closed one by one: Clayton in
Henderson, North Carolina, with 113 workers (2011); Champion in Salisbury, with 93 (2014); Commodore in Danville, which
moved the work to its North Carolina factory, "newer and more up to date than the Danville one" (2014); and Excel
Homes in Rocky Mount, Virginia, when its parent company was liquidated in 2016, though its manager said the plant "has
been profitable for the last five quarters". Cardinal Homes in Wylliesburg, which employed 266 before 2008 and 60 in
2020, went through Chapter 11 and was sold for $5.8 million. indieDwell announced a steel modular plant in Newport News
in May 2021 with over 200 jobs (WTKR); it was "under construction" in June 2022 (Area Development), and we found no
record of it opening.

**Design.** The region's design trade is engineering, and it works for the Navy and the yards: 12,458 jobs in
engineering services, 6,735 more than the median peer (County Business Patterns, 2022), and 20,930 architecture and
engineering jobs in all, 1.63 times the national share (OEWS, May 2025). Design that serves the region itself is small
and a little short of its peers: architecture firms 864 jobs (211 short), landscape architecture 38 (102 short),
interior, industrial and graphic design together 356 (237 short), advertising 1,531 short. Architects hold 0.80 of
the national share of jobs here, interior designers 0.67. The build-out would need far more of both, and the engineers
who now design ships are the nearest source of people to design building parts.

**Does import replacement work?** Jane Jacobs built her theory of cities on it: "this process of replacing present
imports, and buying others instead, is probably the chief means by which economic life expands, and by which national
economies increase their total volumes of goods and services" (The Economy of Cities, 1969, p. 148, as quoted by Ikeda
2024). It doesn't shrink trade: "An import-replacing city does not, upon replacing former imports, import less than it
otherwise would, but shifts to other purchases in lieu of what it no longer needs from outside" (Cities and the Wealth
of Nations, 1984, as quoted in Reason). And she wrote this region's warning: "once a city, or any other settlement,
comes to depend upon prolonged military work as an appreciable, normal part of its economic base, the military
production must be maintained indefinitely or the economy shrinks" (as quoted by Peter Bauer, New York Review of
Books, 1985).

The measured evidence is thinner than the theory. We found no direct test of import replacement at metro scale. The
nearest measures: each new manufacturing job in a city brings 1.59 local service jobs, but growth in one part of the
traded sector has "no discernible effect on other parts of the tradable sector", so local supply chains pull little
(Moretti 2010). Later estimates put local multipliers "closer to 1.5 than to 2.0" (Bartik and Sotherland 2019).
Buy-local campaigns, counted net, do "not make a major contribution to the state economy" (Hughes and
Isengildina-Massa 2015), and subsidised places can pull jobs from their neighbours (Einiö and Overman 2020). Bases
feed their towns weakly too: base-closure job losses come with multipliers "mostly less than one" (Hooker and Knetter
2001), and closed bases had replaced 72% of their lost civilian jobs by 2005 (GAO-05-138).

**Our reading.** Three imports are worth replacing, in this order:

1. **Building parts,** because the build-out makes the market, the shipyards hold the skills, and the region is
   already about 4,600 jobs short of its peers in them. A plant owned by the fund or a builders' co-op would also set
   the pace of the build-out, so whoever owns the plants matters as much as whether there are any.
2. **Food processing:** vegetables, bakeries, dairy. Modest in jobs, large on the region's tables, and the ring's
   land already exists.
3. **Cars and fuel,** by not buying them. Cars and fuel take $3.2 billion a year more into the region than leaves
   it, about $1,870 a resident. Going car-free is import replacement by avoidance, and by Jacobs's own account the
   money doesn't vanish: it shifts to other purchases, more of them local.

The biggest gaps, wholesale (18,400), finance and insurance (15,700) and headquarters (12,700), are the kinds of work
that come to a metro as it grows larger and more varied, not the kinds a plan can plant. Electronics and medicines
($10.3 billion a year, in less out) are made in a few places worldwide and are not candidates.

**Limits.** FAF is a model, built from the Commodity Flow Survey and trade data, not a count; its smaller flows are
estimates, and its warehouse and terminal legs blur what the region uses with what passes through. County Business
Patterns leaves out government, the military, farms and the self-employed, and its small cells are noise-infused. The
peer test says what metros this size usually keep at home, not what this one could. Some of each peer's jobs sell
outside its own metro. The farm census withholds small cells. The farm share of the food dollar is national and is
for US-grown food. Jacobs's words are quoted second-hand: we could not open the books. The Swedish employment figure
counts cabins and building elements as well as homes.

Sources: FHWA and ORNL, [Freight Analysis Framework 5.7.1, 2018–2024](https://faf.ornl.gov/faf5/Data/Download_Files/FAF5.7.1_2018-2024.zip)†
and [its data dictionary](https://faf.ornl.gov/faf5/data/FAF5_metadata.xlsx)†;
Census Bureau, County Business Patterns 2022, [metros](https://www2.census.gov/programs-surveys/cbp/datasets/2022/cbp22msa.zip)†
and [US](https://www2.census.gov/programs-surveys/cbp/datasets/2022/cbp22us.zip)†;
Census Bureau, [metro population estimates, Vintage 2023](https://www2.census.gov/programs-surveys/popest/datasets/2020-2023/metro/totals/cbsa-est2023-alldata.csv)†
and [state and US totals, Vintage 2024](https://www2.census.gov/programs-surveys/popest/datasets/2020-2024/state/totals/NST-EST2024-ALLDATA.csv)†;
Census Bureau, [ACS 2024 1-year, table B23025](https://www2.census.gov/programs-surveys/acs/summary_file/2024/table-based-SF/data/1YRData/acsdt1y2024-b23025.dat)†;
USDA NASS, [2022 Census of Agriculture, full dataset](https://www.nass.usda.gov/sites/default/files/datasets/qs.census2022.txt.gz)†;
USDA ERS, [state food sales per person](https://www.ers.usda.gov/media/5208/state-food-sales-per-capita-with-taxes-and-tips-for-all-purchasers.csv)†,
[Food Dollar summary findings](https://www.ers.usda.gov/data-products/food-dollar/summary-findings)† and
[Trends in U.S. Local and Regional Food Systems, AP-068](https://ers.usda.gov/media/8721/ap-068.pdf)†;
Benedek, Fertő and Szente, [Sustainability 12(9), 3524, 2020](https://www.mdpi.com/2071-1050/12/9/3524/pdf)†;
NC State Board of Elections, [5 November 2024 results](https://er.ncsbe.gov/enr/20241105/data/results_0.txt)†;
The Daily Yonder in [Cardinal Pine, 27 March 2024](https://cardinalpine.com/2024/03/27/meet-the-woman-running-for-nc-ag-commissioner-to-empower-rural-residents)†;
[The Assembly](https://www.theassemblync.com/politics/sarah-taber-democrat-ag-commissioner-republican-troxler/)†;
[WHRO, 30 September 2026](https://www.whro.org/business-growth/2026-09-30/half-of-hampton-roads-households-may-not-know-where-their-next-meal-is-coming-from-study-shows)†;
City of Norfolk, [Local Foods, Local Places action plan](https://www.norfolk.gov/DocumentCenter/View/88193)†;
TMF, Trähusbarometern ([March 2024](https://via.tt.se/files/3236590/3429665/54935/sv)† and
[later edition](https://via.tt.se/files/3236590/4357795/325348/sv)†);
MLIT, [housing starts 2024](https://www.mlit.go.jp/report/press/content/kencha24.pdf)†;
Census Bureau, [Survey of Construction, construction method](https://www.census.gov/construction/chars/xls/conmethod_cust.xls)†;
HII, [Kennedy's 704-metric-ton lift, 23 January 2017](https://hii.com/news/releases-jfk-704-metric-ton-lift)† and
[Sea-Air-Space 2026](https://finviz.com/news/345867/at-sea-air-space-2026-hii-celebrates-manufacturing-job-creation-expansion-of-us-shipbuilding-industrial-base)†;
[ENR on Katerra](https://www.enr.com/articles/51869-katerra-files-for-bankruptcy-seeks-to-reorganize-us-operations)†;
[Talk Business & Politics on Structurlam](https://talkbusiness.net/2023/01/structurlam-suspends-operations-cuts-jobs-in-conway/)†;
BLS, [OEWS May 2025, metro areas](https://www.bls.gov/oes/special-requests/oesm25ma.zip)†;
Ikeda, [chapter 6 in Jane Jacobs's economics, Springer 2024](https://link.springer.com/content/pdf/10.1007/978-981-99-5362-2_6.pdf)†;
[Reason, December 1984](https://reason.com/1984/12/01/jacobs-ladder-to-prosperity/)†;
[New York Review of Books, 7 November 1985](https://www.nybooks.com/articles/1985/11/07/city-lights/)†;
Moretti, [Local Multipliers, 2010](https://eml.berkeley.edu/~moretti/multipliers.pdf)†;
Bartik and Sotherland, [Upjohn WP 19-301](https://econpapers.repec.org/paper/upjweupjo/19-301.htm)†;
Hughes and Isengildina-Massa, [Food Policy 54, 2015](https://ideas.repec.org/a/eee/jfpoli/v54y2015icp78-84.html)†;
Einiö and Overman, [CEP](https://cep.lse.ac.uk/_NEW/PUBLICATIONS/abstract.asp?index=7354)†;
Hooker and Knetter, [Economic Inquiry 39(4), 2001](https://ideas.repec.org/a/oup/ecinqu/v39y2001i4p583-98.html)†;
GAO, [GAO-05-138](https://www.gao.gov/assets/a245059.html)†;
[Progressive Railroading on Annandale Millwork](https://www.progressiverailroading.com/shippers/news.aspx?id=76790)†;
[WAVY, 15 January 2026](https://www.wavy.com/news/local-news/annadale-millwork-to-build-new-facility-in-newport-news-adding-154-jobs/amp/)†;
HII, [Newport News Shipbuilding opens Norfolk site, 2023](https://www.hii.com/news/hii-newport-news-shipbuilding-opens-additional-site-norfolk-2023)†;
Carter Lumber, [manufacturing facilities](https://www.carterlumber.com/manufacturing/manufacturing-facilities)†;
PCI Mid-Atlantic, [producer members](https://www.pci.org/PCIMidAtlantic/Members/Producers.aspx)†;
DHCD, [2022 Virginia Off-Site Construction](https://www.dhcd.virginia.gov/sites/default/files/DocX/bfr-annual-reports/2022-bfr-off-site-construction-annual-report.pdf)†;
North Carolina Department of Insurance, [modular manufacturer directory](https://apps.ncdoi.net/f?p=119:57)† (searched for active and
inactive plants in Virginia and North Carolina, 16 December 2026);
Business North Carolina, [February 2011, via vLex](https://law-journals-books.vlex.com/vid/henderson-252801090)†;
[Manufactured Home Pro News, 16 January 2014](https://www.manufacturedhomepronews.com/modular-home-manufacturing-plant-to-close/)† and
[12 May 2016](https://www.manufacturedhomepronews.com/innovative-building-systems-closing-champion-may-pick-up-the-pieces/)†;
[WSET, 27 February 2014](https://wset.com/archive/commodore-homes-moving-danville-operation-to-north-carolina-plant)†;
The Charlotte Gazette, [12 February 2020](https://thecharlottegazette.com/2020/02/12/cardinal-homes-to-be-sold/)† and
[4 March 2020](https://thecharlottegazette.com/2020/03/04/cardinal-sold-for-5-8-million/)†;
[WTKR, 19 May 2021](https://www.wtkr.com/news/over-200-jobs-to-come-to-newport-news-with-new-modular-housing-manufacturer-facility)† and
[Area Development, 20 June 2022](https://www.areadevelopment.com/newsItems/6-20-2022/indiedwell-brawley-california.shtml)†.
† read by us in the source's own text or file.

**Run** (from `data/`): `python3 -I scripts/upcycle_imports.py --fetch` once, then `python3 -I scripts/upcycle_imports.py`.
Writes `data/output/upcycle_imports.json`.

## The car's cost, by household (2026-12-18, no page yet, `data/scripts/car_cost.py`)

A reader said the model's car cost looked low: over $1,000 a month, and nearer $10,000 a car than $6,000. Jason: "it's not
a sourced number." So we went back to the source. The model had priced every car at what American households spend per
vehicle on average, $6,470. The Bureau of Labor Statistics splits that by whether a household rents or owns
(Consumer Expenditure Surveys 2025, Table 1710,
https://www.bls.gov/cex/tables/calendar-year/mean-item-share-average-standard-error/cu-housing-tenure-2025.xlsx):

| 2025, a year | Vehicles | Purchases + fuel + other | A household | A month | A vehicle |
|---|---|---|---|---|---|
| All households | 1.9 | $5,023 + $2,503 + $4,765 | $12,291 | $1,024 | $6,469 |
| Owners | 2.3 | $5,676 + $2,847 + $5,607 | $14,130 | $1,178 | $6,143 |
| Renters | 1.2 | $3,831 + $1,876 + $3,228 | $8,935 | $745 | $7,446 |
| AAA 2026, a new car at 10,000 miles (15,000) | 1 | | | | $10,992 ($12,863) |

- **What the reader's figures match.** Over $1,000 a month is what an owning household spends on its cars ($1,178), not
  what one car costs. $10,000 a car is AAA's new car, not the average car on the road. Both are right for what they
  measure; neither is the average car.
- **The one correction at source.** Renting households own fewer cars and spend more on each: $7,446, 15% more than the
  average the model used. Most of the model's money tests are about renters, so their cars now cost that.
- **The rule.** Jason, 12-18: "We should be clear when we're doing these calculations about our units - by default let's
  try to calculate per-household unless otherwise specified." From here every money figure is per household unless its
  label says otherwise. A household's car spending is its cars times its tenure's rate a car. The high case prices every
  car as AAA's new one. `car_cost.py` holds the rates; every money script reads them from it.
- **Norfolk, per household.** A renting household owns 1.24 cars and spends $9,216 a year on them; an owning household
  2.03 and $12,457; all households $10,697 (1.60 cars). Norfolk's households spend $1,010 million a year on cars
  ($1,660 million at a new car's cost). Across Norfolk's mix a car is $6,691.

What moved (the scripts rerun, from `data/`: `infill_norfolk_money`, `_books`, `_clt`, `_stay`, `norfolk_ten`,
`ghent_rent`, `ghent_trust`, `ghent_income`, `ghent_house_adu`, each with `GHENT_AREA=gnl` where it applies). Against today
means a renting household's rent and cars today against the new home with no car; minus is the household ahead.

| | Before ($6,470 a car) | Now (by tenure) | Every car new (AAA) |
|---|---|---|---|
| Norfolk: a renting household's rent and cars, a year | $23,718 | $24,926 | $29,315 |
| Norfolk: a new home at a landlord's return, against today | +$3,884 | +$2,677 | −$1,713 |
| Norfolk: cars a household gives up to break even there | 1.84 | 1.60 | 1.08 |
| Norfolk: held in common, the public's rate, running costs 40% of rent | +$213 | **−$995** | −$5,384 |
| Norfolk: held in common, Aaa bonds, the same | +$1,358 | +$150 | −$4,239 |
| Norfolk: held in common, Aaa, the state agency's floor with its cushions | +$797 | **−$411** | |
| Norfolk: the median newest rental, median to median, cars gone | −$1,504 | −$2,712 | |
| Ghent: a renting household's rent and cars | $24,767 | $25,869 | $29,874 |
| Ghent: a renter who gives up its cars, a month | $609 | $701 | $1,034 |
| Ghent: a new home at a landlord's return, against today | +$4,342 | +$3,240 | −$764 |
| Ghent: held in common, the public's rate, with the cushions | −$798 | −$1,900 | −$5,904 |
| Ghent: held in common, Aaa, with the cushions | +$695 | **−$407** | −$4,411 |
| The League: renters' cars, share of their income | 10.5% | 12.1% | 17.8% |
| The League: renters' housing and cars, share of income | 38% | 40% | 46% |
| The League: renters at 45% or more in rent and cars (PUMS) | 40% | 42% | |
| Nobody moves, 10-minute buses: car money freed, central | $14.5M | $15.0M | $24.6M |
| The scenario sketched: car money households keep, a year | $27.4M | $28.3M | $46.5M |
| The scenario sketched: cars still short of paying for the buses | 13,332 | 12,751 | 6,106 |

- **Two results flip.** In Norfolk the home held in common at the public's rate now beats a renting household's rent and
  cars in its first year, by $995, where it was $213 behind. With Aaa bonds and the state agency's cushions it is ahead
  in Norfolk ($411) and in Ghent ($407), where both were behind.
- **The bus lines, per household.** "Frequent buses cost a tenth of a car" (Norfolk alone, above) compared a household's
  share of the buses, $683, with one car. Per household it is 6.4% of what a Norfolk household spends on its cars. The
  10-minute buses' $1,203 a household ("a fifth of a car", Nobody moves) is 11.2% of it; they pay for themselves in car
  money if 16,985 cars go (17,600 before; 10,339 if every car is new).
- **The pitch holds.** Aim for 100's $1,657 a household is 84% less than a Norfolk household's cars ($10,697), as it was
  against $10,410.
- **The five pictures, per household** (Jason, 12-18: "Yep, update five pictures"). The page and its posters are about
  the Hampton Roads frame, not Norfolk, so `python3 scripts/car_cost.py frame` (`output/car_cost_frame.json`) prices the
  frame's own cars: 309 census tracts, 444,187 households, 1.78 cars each (ACS 2019-2023 B25044, five or more counted as
  five), $11,675 a household a year and $6,555 a car ($19,577 a household if every car is new). The buses' $1,660 is 14%
  of it, a seventh, where the page said "a quarter of what a car does". Picture 4 now compares a household's cars
  ($11,700) with the buses; picture 5 keeps "one car less" and says $6,600. Posters re-rendered.
- **Not rerun.** The regional loop (`unsprawl_flows.py`, the Unsprawled page) still prices a car at $6,470. For Norfolk's
  mix of renters and owners that is about 3% low. The cars study keeps its per-vehicle and per-household figures, which
  already name their units. The earlier sections of these notes keep the figures they were written with; this section
  supersedes their car lines.

Run, from `data/`: `python3 scripts/car_cost.py` prints the rates; then the chain above, money first.

## A reactor industry: could it carry the levels? (2026-12-18, no page yet, `data/scripts/smr_hub.py`)

Jason, 12-18: "Might be time to re-examine that economic analysis we did with Hampton Roads as a global hub for Small
Modular Reactor manufacturing. It's connected to Upcycle the Suburbs - could that power a density shift in these
cities? Could a clean-nuclear economy connected to a deepwater port support 7M people?" Then: "Yep, write it up".

The earlier analysis isn't in this repo or in claude-memory, so this starts again from the in-place levels. Seven
million is the cottage level (6.6 million off the bases). In "Who builds it" above, jobs bind before water, power or
builders do once a level passes Enough: the cottage level is 1.25 million export jobs short at today's ratio. So the
question is whether reactors can fill that gap, and separately whether they can carry the power.

**Jobs.** The region already makes reactors. Newport News Shipbuilding builds the Navy's nuclear-powered carriers and
submarines with "26,000+ Employees" (HII). Against it, and against DOE's estimate of the whole national workforce needed
to manufacture, build and run 200 GW of new reactors by 2050, 375,000 people (Pathways to Commercial Liftoff: Advanced
Nuclear, 2023, as INL and ANS report it):

| Level | Export jobs short | Newport News Shipbuildings | DOE's national 200 GW workforce |
|---|---:|---:|---:|
| Centres | 163,849 | 6.3 | 0.44 |
| Accessory homes | 239,910 | 9.2 | 0.64 |
| Enough | 427,473 | 16.4 | 1.1 |
| Cottage courts | 1,252,113 | 48.2 | 3.3 |
| Four floors | 2,935,491 | 112.9 | 7.8 |

The plants that make reactor parts are a few thousand jobs each. BWXT's Lynchburg site, which makes the Navy's reactor
components, has about 2,150 people (BWXT). Holtec's Camden campus, where it designs and builds its SMR-300, opened in
2016 with 400 jobs and aimed for a thousand (WHYY). The market these factories sell to is bounded. The IEA puts SMRs at
40 GW worldwide in 2050 under today's policies, and at 120 GW, "more than 1 000 SMRs", with stronger support (The Path
to a New Era for Nuclear Energy, 2025, as ANS and WNN report it). And the factory seat is being taken now. Doosan
Enerbility, in Changwon, signed to make NuScale's upper reactor vessel module (October 2026). In December 2026 it signed
a binding reservation for the steel components of X-energy's first 16 Xe-100s, and it committed 806.8 billion won (about
$542 million) to a dedicated SMR plant in Changwon (POWER; WNN). HII's own pitch is for the steel around a reactor:
"structural steel fabrication; engineering support for manufacturability and modularity; supply chain integration and
management" (HII).

**Power.** The added homes' electricity, from the utilities section above, in 300 MWe reactors at a 0.92 capacity
factor (our assumption, near the US fleet's). Each gives 2.42 TWh a year. The reactors are priced at Ontario's
Darlington project: four GE Hitachi BWRX-300s for C$20.9 billion, "That's USD15.1 billion", a budget that "includes all
costs, including interest charges and escalation costs". The first unit is C$6.1 billion plus C$1.6 billion of shared
infrastructure; the fourth is "CAD4.1 billion (USD2.9 billion)" (WNN, 23 May 2025)†.

| Level | Home power added | 300 MW reactors | At Darlington's price | Wind and storage (above) | Reactors' output a car-free level avoids |
|---|---:|---:|---:|---:|---:|
| Centres | 3.1 TWh | 1.3 | $4.8B | $4.2B | 0.4 |
| Accessory homes | 4.7 TWh | 1.9 | $7.3B | $6.4B | 0.4 |
| Enough | 8.3 TWh | 3.4 | $13.0B | $11.4B | 0.8 |
| Cottage courts | 24.3 TWh | 10.0 | $37.9B | $33.5B | 2.3 |
| Four floors | 55.0 TWh | 22.7 | $85.9B | $75.8B | 6.7 |

For each watt delivered on average, Darlington's four units cost $13.7, its fourth unit $10.5, and CVOW $10.7 (at its
capacity factor of 0.42). By the fourth unit, reactors and offshore wind cost about the same. Reactors don't need the
storage that wind does to run steadily, though peaks still need something. Power was never what binds. A dense block
can't power itself from its roofs (15% at four floors, above), so its power has to come from something large, and a
reactor is that, like offshore wind.

The region has one reactor on the table. At a Hampton Roads Chamber event on 9 December 2026, Acting Navy Secretary
Hung Cao described a 300 MW small modular reactor at Naval Weapons Station Yorktown. The Navy would build it and sell
the surplus to the surrounding area; how far the plans have got is unclear (WHRO). Under the June 2025 agreement
between the base and Dominion, Dominion would own and operate such a plant on Navy land (WHRO). Who owns the region's
first reactor is undecided, and a reactor the public owns and sells from is closer to TVA than to Dominion.

**Pace.** From 1.11 million off the bases to the cottage level's 6.6 million is 6.1% a year for 30 years, or 3.6% for
50. The region has grown faster once: civilians rose 13.6% a year from April 1940 to November 1943 (BLS Bulletin 826,
above), into housing "designed for removal after the war period". Houston added more people than any other US metro in
2025, and grew 1.6% (Census Bureau, Vintage 2025, via citypopulation.de). At that rate the cottage level is 112 years
away.

**The engine doesn't choose the form.** The region's last nuclear and defence boom built its car-dependent
neighbourhoods. In Study 1, Norfolk has 51,891 homes in leagues built in 1946–70 against 12,943 from before 1930, with
a median walk to shops of 1,877 feet against 983. A reactor boom under today's rules would build the same thing
further out. Growth is the fuel. Permission, the fund and a regional body are the steering (above).

**One pool of workers, three claims on it.** The Navy builds Virginia-class submarines at about 1.1 to 1.3 a year
against a goal of two (USNI, May 2026; CRS as reported, January 2026), and HII has been raising wages to ease a labour
shortage at Newport News (WHRO, July 2025). HII is sending 2.5 million hours of shipbuilding out of the yard this year (above). The cottage level needs
58,900 to 134,300 builders a year for 30 years, against 42,600 in the metro's construction series today (above). A reactor factory here
would hire from the same welders and fitters.

**Our reading.** A reactor industry is one export among several, worth a few thousand jobs a plant. Even Centres, the
first level, needs about six shipyards' worth of new export work; the cottage level needs 48. Nothing nuclear fills that,
and the one place in the world now winning reactor-vessel work is Changwon. Reactors do answer the power question at
about wind's cost, and they suit density, because a dense block can't power itself. The live question they raise is
ownership: whether the Yorktown reactor is the Navy's, Dominion's or the region's. What carries seven million is what
"What the region buys from elsewhere" found: the wholesale, finance and headquarters work that comes to a metro as it
grows larger and more varied. That can't be planted, and a reactor industry is no shortcut to it.

**Limits.**

- The earlier analysis was not found; if it turns up, its assumptions should be checked against this one.
- The export gap holds today's ratio of jobs to residents. Income that arrives without an export job here (remote
  work, military and civil pensions) would shrink it. Not measured.
- The capacity factor is ours. Darlington is a first fleet, in Canada, with an unpublished contingency, and OPG has
  since said its first unit will miss October 2030 and exceed C$7.7 billion (Canary Media). CVOW's $11.65 billion is
  Dominion's budget; we did not check that it counts interest the same way.
- Read only through search summaries, not in the source's own text: HII's headcount and pitch, DOE's 375,000, the IEA's
  40 and 120 GW, Doosan's contracts, BWXT's and Holtec's headcounts, the Yorktown remarks, and the submarine build rate.
  The DOE, IEA and Liftoff pages refused our fetch.
- Home power only, as in the utilities section; the businesses a level adds are not counted.

Sources: World Nuclear News, [What is the budget for Canada's first SMR project?](https://world-nuclear-news.org/articles/what-is-the-budget-for-canadas-first-smr-project)
(23 May 2025)†; HII, [Newport News Shipbuilding](https://hii.com/what-we-do/divisions/newport-news-shipbuilding/) and
[small modular reactors](https://my.hii.com/news/the-magic-is-in-the-words-small-modular-reactors-missiontech/); INL,
[Factors Affecting Hiring and Retaining the Nuclear Workforce](https://lwrs.inl.gov/content/uploads/11/2024/03/FactorsAffectingHiringRetainingNuclearWorkforce.pdf)
(quoting DOE's Liftoff report); IEA, [The Path to a New Era for Nuclear Energy](https://www.iea.org/reports/the-path-to-a-new-era-for-nuclear-energy)
(2025), and ANS, [IEA report focuses on SMRs and investment](https://www.ans.org/news/2025-02-18/article-6768/iea-report-focuses-on-smrs-and-investment);
POWER, [X-energy and Doosan](https://www.powermag.com/x-energy-doosan-lock-in-16-unit-xe-100-component-reservation-as-doosan-commits-to-new-smr-factory/);
WNN, [Doosan to manufacture upper reactor vessel for NuScale SMR](https://world-nuclear-news.org/articles/doosan-to-manufacture-upper-reactor-vessel-for-nuscale-smr);
BWXT, [NOG Lynchburg](https://www.bwxt.com/about/operations--locations/bwxt-nog-lynchburg); WHYY,
[Holtec opens new facility on Camden waterfront](https://whyy.org/articles/holtec-opens-new-facility-on-camden-waterfront/);
WHRO, [9 December 2026](https://www.whro.org/military-veterans/2026-12-09/acting-navy-secretary-announces-plans-for-a-small-modular-nuclear-reactor-at-naval-weapons-station-yorktown)
and [6 June 2025](https://www.whro.org/military-veterans/2025-06-06/naval-weapons-station-yorktown-and-dominion-look-at-nuclear-plant-on-base);
USNI News, [12 May 2026](https://news.usni.org/2026/05/12/virginia-subs-will-hit-2-a-year-build-rate-in-2030s-cno-caudle-says);
WHRO, [31 July 2025](https://www.whro.org/military-veterans/2025-07-31/hii-ceo-says-wage-increases-are-beginning-to-ease-the-labor-shortage-at-newport-news);
Canary Media, [Canada's small modular reactor is running late](https://www.canarymedia.com/articles/nuclear/small-modular-nuclear-reactor-late-canada);
citypopulation.de, [Houston-Pasadena-The Woodlands](https://citypopulation.de/en/usa/metro/26420__houston_pasadena_the_)
(Census Bureau, Vintage 2025). † read by us in the source's own text or file.

**Run** (from `data/`, after `upcycle_builders.py` and `upcycle_utilities.py`): `python3 -I scripts/smr_hub.py`. Writes
`data/output/smr_hub.json`.

## Has anyone unsprawled? Precedents since 1990 (2026-12-18, page: `precedents/`; a reading, no script)

Jason, 12-18: "I'm curious - has any city globally pulled off a density shift this dramatic post-Cold War? My dream
is for this area to become a model for unsprawling with all its benefits". Then, on the answer: "Sprawl seems to be a
force we're all fighting but no one has it whipped yet." Three research agents read the sources first; two more,
told not to trust them, read the page's figures again at source. Every figure the page uses agreed twice except
Melbourne's 1991 count, which is cut (below). The first readers' full reports, with their quotes, are in
claude-memory, `research/unsprawl-precedents/2026-12-18-agent-reports.md`.

**The base rate: cities thin out.** Angel's Atlas of Urban Expansion, 200 cities sampled to stand for the world's:
densities fell 2.1% a year in less developed countries and 1.5% in more developed ones, 1990–2015 (vol. 1, p. 3)†.
Density rose in 43 of the 200 between 1990 and 2014, and "only one-quarter of the total population added to the 200
cities … were accommodated within their 1990 urban footprints" (Angel et al. 2021, abstract and p. 17)†. Berlin, urban
extent density 72 → 47 → 35 persons per ha (August 1990, 2000, December 2013), urban extent 44,886 → 109,026 ha (Table
1, pp. 440–441)†; built-up-area density, a different measure, went 131 → 56. One reader's unweighted count of Table 1:
150 of 200 fell, 43 rose, 7 unchanged; that is its tally, not Angel's. For 1990–2000 (Angel et al. 2010, p. 59)†:
built-up densities "declined in all 32 developed-country cities", and "Only a few cities, most notable among them
Johannesburg and Pretoria, registered a significant increase in density. The increase in density in these two cities
can be attributed to changes in urban spatial structure associated with the end of apartheid in South Africa." Page
15: "Johannesburg became more 'compact' as apartheid ended and blacks could occupy the inner low-density neighborhoods
of the city that were forbidden to them before."†

**Leipzig: shrinking didn't give ground back.**

- Population 530,010 (1989) → low of 437,101 (1998, a chart label in the 2024 yearbook, not Table 2-01) → 619,879
  (2023)†. 1989 and 1998 are on the old boundary; annexations in 1999–2000 took the city from 157.8 to 297.5 km².
- Grünau, the largest prefab estate: up to 85,000 residents (1987) → 47,820 in its prefab stock (end 2024)† (UFZ
  report 3/2025). About 6,800 to "fast 7.000" flats demolished there.
- Leipzig demolished "ca. 13.740" units in 2001–2012 (city planning office, via Rink 2021, p. 8)†: "Die Abrisse haben
  insofern kaum zur absoluten Reduktion der Leerstände beigetragen, sie verhinderten aber deren weiteres Ansteigen"
  (they did little to cut vacancy, but stopped it rising)†. The inner city refilled on demand: centre and inner ring
  gained more people in 2000–2014 than the whole city did (city quarterly report III/2015).
- Built-up area and related open space 7,165 ha (1996) → 8,393 ha (2008), +17%; "the city sprawled despite its
  considerable population loss" (UFZ Shrink Smart WP2, 2010, table 3.6.1 and p. 48)†. The report gives no boundary.
  Its total-area column (29,173 → 29,736 ha) puts both years on roughly today's city, but 1996's total is about 563
  ha smaller, so at most that much of the 1,228 ha rise could be boundary; the rest, at least 9%, isn't.
- Eastern Germany, Stadtumbau Ost: about 300,000 flats demolished by end 2011 (Bundestag 17/10942)†, 340,000 by end
  2014 (BBSR evaluation 2016)†, 360,900 by end 2017 (Statusbericht 2018)†; about €2.7 billion from federal, state and
  local governments by 2012, plus €1.1 billion in old-debt relief for demolition (Bundestag)†.

**Toyama: moving people toward transit isn't density.** Share living in areas convenient for public transport (the
centre plus 500 m of rail and tram stations and 300 m of bus stops): about 28% (2005) → 40.2% (end of June
2024), target about 42% for 2025 (committee paper, 13 Dec 2024)†. About +45,000 people, one reader's estimate. Part of
the rise is new corridors counted in, and both zones had more deaths than births in 2024; the share rises because the
rest of the city shrinks faster. Densely inhabited district 55.56 → 61.96 km², 40.18 → 39.84 persons per ha
(2010–2020; master-plan data, p. 23)†. Subsidies (MLIT, to March 2011)†: in the centre from July 2005, ¥500,000 a
home to buyers' loans, ¥10,000 a month rent for three years, ¥1,000,000 a home to builders, 774 homes; in the corridors
from October 2007, ¥300,000 and ¥700,000, 491 homes. In 2022, 81–88% of residents didn't know the schemes existed.
The Portram, a JR line rebuilt as a tram in 2006: weekday riders 2,266 → 4,988.

**Where cities filled in: people arriving and an edge.**

- Greater London 6,679,699 (1991) → 8,799,727 (2021), same boundary (GLA, from the censuses)†: +2.12 million, +31.7%,
  or about 29% on the revised 1991 estimate of about 6.83 million (snippet only). 5,598 residents per km² in 2021
  (ONS)†, so 1,572 km². "In 2018-19, London had the highest proportion with 88% of new residential addresses created
  on previously developed land" (MHCLG)†. Green Belt 22.1% of London's land. No direct measure of built-up area since
  1990 was found.
- Melbourne's CBD (SA2s East, North and West, 2021 boundaries): 7,644 (2001) → 60,725 (June 2025) on about 2.4 km² (ABS
  Regional population 2024–25 and its 2001–2025 series)†. **Cut:** a 1991 figure of 1,610 (citypopulation.de, citing
  only "ABS"). Each of its 1991 figures is exactly 21.06% of the same area's 2001 figure, so it looks apportioned, not
  counted; no ABS or City of Melbourne 1991 count was found. Postcode 3000 (1992) is secondary only.
- Metro Vancouver: "Between 2016 and 2021, 98% of the region's dwelling unit growth occurred within this boundary" (the
  Urban Containment Boundary)†. Downtown Vancouver, "18,837 inhabitants per square kilometre", the densest downtown in
  Canada (Statistics Canada, 2022)†. City planner Larry Beasley, 2000: "over 60,000 people living in the core - this
  having grown by 20,000 people since the late 1980's"†. No official 1991 downtown count was found.
- Arlington, before the window: population within a quarter-mile of the Rosslyn–Ballston stations rose nearly 107% in
  1990–2000, 28% of the county's growth (county page)†.

**The Cold War's bases.**

- Vauban, Freiburg (French barracks, left 1991 or 1992; the city's documents disagree): 41 ha, about 5,500 residents,
  134.9 per ha of settled land (info sheet, from the 2013 yearbook)†. Cars: 184 per 1,000 against Freiburg's 392, at 1
  January 2014, counting firms' cars too (final report)†; the info sheet says 172. A garage space costs about €18,000;
  car-free households pay about €3,600 toward land held for a future garage†.
- Französisches Viertel, Tübingen (garrison ended 25 June 1991): 10 ha, about 2,400 residents, about 240 per ha; first
  building groups came in up to 20% under similar developer projects (Architektenkammer and BaugemeinschaftsArchitekten
  Südwest, with the city, 2011)†. City statistics, end 2024: 2,272 residents and 259 cars per 1,000, against 349 for
  Tübingen.
- Lowry Air Force Base, Denver (closed 1994): "on the 1,800 acres of the former base has provided 3,000 homes for 6,500
  new residents while creating about 6,000 jobs" (American Forces Press Service, 21 June 2005, quoting the Lowry
  Redevelopment Authority)†. About 9 per gross ha; the Air Force later said more than 4,500 homes and 9,500 residents
  (snippet only).

**Tysons.** Plan adopted June 2010 for "a potential population of 100,000 residents and 200,000 employees by the year
2050" (Tysons Tracker 2022)†. About 17,000 residents in 2010 and about 32,000 in 2025, both Tysons Community Alliance
estimates (FFXnow, 29 July and 23 September 2026)†; Census counts on a different boundary: 19,627 (2010) and 26,374
(2020, snippet only). At 1,000 a year, 100,000 comes around 2093 (ours). Jobs about 92,000 against 200,000.

**Our reading.** Most pieces of Unsprawled have been done somewhere: filling in inside an edge (London, Vancouver), homes
in a business district (Melbourne), a base made into a car-light quarter (Vauban, Tübingen), moving people toward
transit (Toyama). None has been done together, and we found no city whose built footprint shrank: Leipzig, which tore
homes down, still grew its built-up land. What filled in had demand and a line it didn't build past; what emptied
didn't give ground back. The same windfall of Cold War land made Vauban at 135 people a hectare and Lowry at about 9.
The one sharp rise in density the record shows in the 1990s, Johannesburg and Pretoria, came when a rule that kept
people apart came down. Hampton Roads would not be copying a model. It would be the first whole one, with no proof yet
that it can be done.

**Limits.** "None we found" is about our search: China, Korea, Japan's shrinking towns and Detroit weren't read. The
OECD's *Compact City Policies* refused our fetch. Toyama's 2025 share, Leipzig's land use after 2008 and an official
2005 count for Toyama weren't found.

Sources: Angel et al., [Atlas of Urban Expansion 2016, vol. 1](https://www.lincolninst.edu/sites/default/files/pubfiles/atlas-of-urban-expansion-2016-volume-1-full.pdf)†;
[Densify and Expand](https://mdpi-res.com/d_attachment/sustainability/sustainability-13-03835/article_deploy/sustainability-13-03835-v3.pdf)
(2021)†; [The Persistent Decline in Urban Densities](https://www.lincolninst.edu/app/uploads/2024/04/1834_1085_angel_final_1.pdf)
(2010)†. Leipzig: [Statistical Yearbook 2024, ch. 2](https://statistik.leipzig.de/statpubl/content/12_statistik-und-wahlen/jahrbuecher/Kapitel02.pdf)†;
[UFZ report 3/2025, Grünau](https://www.ufz.de/export/data/2/304508_Gr%C3%BCnau_Bericht_Homepage%20Projekt-1.12.25.pdf)†;
[Rink, UFZ DP 6/2021](https://www.ufz.de/export/data/global/258316_DP_2021_6_Rink.pdf)†;
[UFZ Shrink Smart WP2](https://www.ufz.de/export/data/400/39014_WP2_report_Leipzig_Halle_kompr.pdf)†;
[Bundestag 17/10942](https://dserver.bundestag.de/btd/17/109/1710942.pdf)†;
[BBSR evaluation 2016](https://epflicht.ulb.uni-bonn.de/download/pdf/333023)†;
[Statusbericht 2018](https://nachhaltige-erneuerung.berlin.de/fileadmin/user_upload/Publikationen/Bund/Statusbericht_Stadtumbau_2018.pdf)†;
[Leipzig quarterly report III/2015](https://static.leipzig.de/fileadmin/mediendatenbank/leipzig-de/Stadt/02.1_Dez1_Allgemeine_Verwaltung/12_Statistik_und_Wahlen/Statistik/Statistischer_Quartalsbericht_Leipzig_2015_3.pdf)†.
Toyama: [committee paper, 13 Dec 2024](https://www.city.toyama.lg.jp/_res/projects/default_project/_page_/001/015/487/iinkai061213katsuryokutoshisouzoubu.pdf)†;
[master-plan data](https://www.city.toyama.lg.jp/_res/projects/default_project/_page_/001/018/739/datasyu.pdf)†;
[MLIT, subsidies](https://www.mlit.go.jp/common/000172449.pdf)†; [MLIT, Portram](https://www.mlit.go.jp/sogoseisaku/transport/pdf/036_toyama.pdf);
[housing plan, March 2022](https://www.city.toyama.lg.jp/_res/projects/default_project/_page_/001/006/676/jyuseikatu_kihon_keikaku.pdf).
London: [GLA historical census population](https://data.london.gov.uk/dataset/historical-census-population-expjm)†;
[ONS Census 2021 first results](https://www.gov.uk/government/publications/census-2021-first-results-england-and-wales/population-and-household-estimates-england-and-wales-census-2021)†;
[MHCLG land use change 2018–19](https://www.gov.uk/government/statistics/land-use-change-statistics-2018-to-2019/land-use-change-statistics-residential-addresses-2018-to-2019)†.
Melbourne: [ABS Regional population 2024–25](https://www.abs.gov.au/statistics/people/population/regional-population/2024-25)†.
Vancouver: [Metro Vancouver, urban containment](https://metrovancouver.org/services/regional-planning/metro-2050-performance-monitoring/goal-1/urban-containment/urban-development)†;
[Statistics Canada, 9 Feb 2022](https://www150.statcan.gc.ca/n1/daily-quotidien/220209/dq220209b-eng.htm)†;
[Beasley, 2000](https://www.cnu.org/sites/default/files/Beasley.pdf)†. Vauban:
[info sheet](https://freiburg.de/pb/site/Freiburg/get/params_E975311539/647912/Infotafeln_Vauban_de.pdf)† and
[final report](https://freiburg.de/pb/site/Freiburg/get/params_E-472828301/1032280/Abschlussbericht%20Vauban_17)†.
Tübingen: [planen, bauen, leben](https://www.tuebingen.de/Dateien/planen_bauen_leben.pdf)†;
[cars per resident, 2024](https://www.tuebingen.de/Dateien/pkw-ew.pdf)†. Lowry:
[American Forces Press Service, 2005](https://www.dvidshub.net/news/printable/538130)†. Tysons:
[Tysons Tracker 2022](https://www.fairfaxcounty.gov/tysons/sites/tysons/files/Assets/Documents/PDF/Annual_Reports/2022-Tysons-Tracker.pdf)†;
[FFXnow, 29 July 2026](https://www.ffxnow.com/2026/07/29/community-leaders-past-and-present-reflect-on-150-years-of-tysons-in-new-short-film/)†.
† read in the source's own text or file.

## Data

```
pip install shapely pandas numpy pyproj pillow scipy python-igraph
python3 data/scripts/fetch_norfolk.py     # raw layers into data/raw/ (gitignored); no owner names kept
python3 data/scripts/analyze_norfolk.py   # data/output/norfolk_leagues.csv, norfolk_city_checks.json
python3 data/scripts/build_study1.py      # study-1/leagues.json, map-light.png, map-dark.png
python3 data/scripts/tax_bill.py          # data/output/norfolk_tax_bill.json (figures typed from the FY2026 budget)
python3 data/scripts/analyze_mixture.py   # walk graph, LODES jobs, ACS cars: norfolk_mixture.csv, *_eras.json
python3 data/scripts/analyze_pipes.py     # sewer mains per home, priced: norfolk_pipes.csv, *_eras.json
python3 data/scripts/build_walk.py        # study-1/walk-light.png, walk-dark.png, mixture.json
python3 data/scripts/fetch_street_life.py # Study 2 layers: buildings, parking, driveways, sidewalks, pavement,
                                          #   signals, crashes, speed studies, licenses (no owner fields), OSM
python3 data/scripts/analyze_transects.py # the eight walks (~2 min): data/output/norfolk_transects.json, study-2/transects.json
python3 data/scripts/analyze_network.py   # reach and meshedness by league: norfolk_network.csv, *_eras.json
python3 data/capex/scripts/fetch.py       # the adopted CIPs into data/capex/raw/ (then parse_old, parse_new, build;
                                          #   needs pdftotext; see data/capex/README.md)
python3 data/scripts/analyze_capex.py     # street capital by kind and place: norfolk_capex.csv, norfolk_capex.json
python3 data/scripts/build_study2.py      # study-2/study2.json
python3 data/scripts/fetch_behavior.py    # ACS B08141/B08301, LODES OD 2023, tract outlines; `... lime` for scooter trips
python3 data/scripts/analyze_topology.py  # norfolk_topology_tracts.csv, norfolk_topology.json, study-3/topology.json
python3 data/scripts/fetch_behavior.py ctpp  # CTPP 2017-2021 tract flows, B302103 and B303202 (free key: CTPP_API_KEY)
python3 data/scripts/analyze_walkflows.py # borders by kind, walk shares: norfolk_walkflows.json, *_pairs.csv, study-3/walkflows.json
python3 data/scripts/fetch_street_life.py water  # Census TIGER area hydrography around the city: raw/hydro_area.geojson
python3 data/scripts/analyze_spaces.py    # parking seas, rooms, faces (~7 min): norfolk_spaces.json, *_parking_leagues.csv, study-4/
python3 data/scripts/analyze_exposure.py  # distance, facing, exposure, terrain (~2 min): norfolk_exposure.json, study-4/exposure.json
pip install laspy[lazrs]
python3 data/scripts/fetch_lidar.py       # USGS LiDAR (Feb 2024) under the three windows, 18 tiles, and HC-G2, 2 more (~9 min each; rockyweb
                                          #   rate-limits, so one at a time), reduced to 5-ft rasters in raw/lidar/
python3 data/scripts/analyze_rooms3d.py   # roofs, crowns, wall angle, open sky (~3 min): norfolk_rooms3d.json, study-4/rooms3d-*
# the intensity pass needs the point clouds: run the fetch above with --keep (LAZ kept in raw/lidar/laz/, ~1.6 GB;
#   a tile already reduced is skipped, so delete its .npz to fetch it again)
python3 data/scripts/analyze_intensity.py reduce   # per 2½-ft cell: single-return and single-ground-return intensity
python3 data/scripts/analyze_intensity.py lines    # flight-line overlaps
python3 data/scripts/analyze_intensity.py labels   # the city's layers on the same grid
python3 data/scripts/analyze_intensity.py report   # (~30 s) norfolk_surfaces.json, study-4/surfaces.json, surfaces-*.png
python3 data/scripts/fetch_naip.py                 # USDA NAIP (20 June 2025) over the three windows, ~1 min: raw/naip/
python3 data/scripts/analyze_intensity.py naip     # (~3 min) adds "naip" to the surfaces outputs; surfaces-*-photo.jpg, -both.png
python3 data/scripts/fetch_blocks.py      # 2020 census block outlines (TIGERweb): raw/census_blocks_2020.geojson
python3 data/scripts/analyze_city.py      # league scores and the 48 shop nodes (~15 min): norfolk_city.json, norfolk_city_nodes.csv
python3 data/scripts/build_city.py        # city/city.json (league outlines from study-1/leagues.json, nodes in the same frame)
python3 data/scripts/fetch_behavior.py money  # ACS B19013, B25064, B25003 by block group (income, rent, tenure)
python3 data/scripts/analyze_permission.py # shops, sales bands, siting, values, rents, spending (~1 min): norfolk_permission.json
python3 data/scripts/build_permission.py  # permission/permission.json (sites and home blocks in Study 1's frame)
python3 data/scripts/fetch_metros.py      # 2017 NHTS, 2013 CBSA delineation, LODES 2017 WAC/RAC/crosswalk for 38 states, ACS B23025, B25001, B08301, B19013, tract gazetteer (~1.7 GB)
python3 data/scripts/analyze_metros.py    # metro comparison and Norfolk's scenario (~40 s; needs xlrd): metros.json
python3 data/scripts/build_climate.py     # climate/climate.json
python3 data/scripts/analyze_norfolk_walk.py  # why Norfolk's metro walks so little: the suspects (~40 s; needs
                                              #   statsmodels): norfolk_walk.json
python3 data/scripts/analyze_grab_and_go.py   # the street test's predictions (~10 s): norfolk_grab_and_go.json
python3 data/scripts/analyze_cars.py      # what goes with fewer cars, the metros, a car fewer (~10 s): norfolk_cars.json
python3 data/scripts/build_cars.py        # cars/cars.json
python3 data/scripts/analyze_segregation.py # 51 metros' segregation, against walking and cars; Hampton
                                          #   Roads city by city (~10 s): segregation.json
python3 data/scripts/fetch_public_work.py # HOLC map and area descriptions, block groups, military areas, ACS B25044,
                                          #   LODES 2024, HRT GTFS, BEA, OSM footprints; prints the router's command
python3 data/scripts/analyze_redlining.py # the 1940 map over today's block groups (~10 s): redlining.json
python3 data/scripts/analyze_public_work.py # BEA, work vs errands, anchors' reach, who works there (~20 s): public_work.json
python3 data/scripts/build_public_work_page.py # public-work/public-work.json
pip install rasterio
python3 data/scripts/fetch_twin.py        # GHSL people, built surface, land; Barcelona's six GTFS feeds; OSM shops,
                                          #   industrial and military land, place names (tiled; ~1 h on a busy
                                          #   mirror); Barcelona's municipal boundaries and the INE's 2020 counts
python3 data/scripts/twin_grid.py         # both frames onto one 100 m grid: raw/twin/grid_*.npz
python3 data/scripts/twin_transit.py      # morning-peak frequency by route and stop (~15 s): raw/twin/transit_*.json
python3 data/scripts/analyze_twin.py      # rescale, classify, the car-free test (~2 min): twin.json, car-free-hr/twin.json
curl -O https://prd-tnm.s3.amazonaws.com/StagedProducts/Elevation/1/TIFF/current/n37w076/USGS_1_n37w076.tif  # and
                                          #   n37w077, n38w076, n38w077, into raw/twin/dem/ (USGS 3DEP 1")
python3 data/scripts/unsprawl.py          # the same people at four floors, in fingers, the test in steps (~1 min):
                                          #   unsprawl.json, unsprawl-hr/unsprawl.json
cd data && python3 -I reach/unsprawled.py prep   # every need on both layouts: four configs in output/reach_u/
for k in today unsprawled; do python3 -I reach/reach.py output/reach_u/$k.cfg.json output/reach_u/$k.json 4; \
  FREQ=900 python3 -I reach/reach.py output/reach_u/$k.cfg.json output/reach_u/${k}15.json 4; done   # ~15 min
python3 -I reach/unsprawled.py score      # -> unsprawl-hr/needs.json
pip install pot; python3 scripts/unsprawl_moves.py   # who moves where, what the ground becomes -> unsprawl-hr/moves.json
curl -G https://data.norfolk.gov/resource/r7bn-2egr.json --data-urlencode "\$where=starts_with(offense, 'ROBBERY')" \
     --data-urlencode '$limit=50000' -o data/raw/norfolk_police/robberies.json   # Norfolk police robbery reports
(cd data/scripts && python3 robbery_per_shop.py)  # robberies per storefront by crowd: data/output/robbery_per_shop.json

# Saturday, out of town (run from data/; needs shapely and pyshp; the Overpass mirror can be set with OVERPASS=...)
python3 -I reach/fetch_nature.py raw/reach/nature/hr.json    # beaches, wild places, park totals (caches each query)
python3 -I reach/saturday.py prep                            # sat_{today,unsprawled,hundred}.cfg.json
python3 -I reach/reach.py output/reach_u/sat_today.cfg.json output/reach_u/sat_today.json 4
FREQ=900 python3 -I reach/reach.py output/reach_u/sat_today.cfg.json output/reach_u/sat_today15.json 4
python3 -I reach/reach.py output/reach_u/sat_unsprawled.cfg.json output/reach_u/sat_unsprawled.json 4
FREQ=900 python3 -I reach/reach.py output/reach_u/sat_unsprawled.cfg.json output/reach_u/sat_unsprawled15.json 4
FREQ=900 python3 -I reach/reach.py output/reach_u/sat_hundred.cfg.json output/reach_u/sat_hundred15.json 4
python3 -I reach/nature_lines.py                             # four Saturday lines: gtfs_nature/, sat_nature.cfg.json
FREQ=900 python3 -I reach/reach.py output/reach_u/sat_nature.cfg.json output/reach_u/sat_nature15.json 4
python3 -I reach/saturday.py                                 # data/output/saturday.json

python3 -I data/scripts/weave.py   # park woven into the city against kinds a walk keeps: data/output/weave.json
# five floors, a fifth of it park (unsprawl.py rules 8-10). unsprawl.py writes data/output/unsprawl_five.json; then, from data/:
python3 scripts/park_clusters.py                             # six ways to group the parks: output/park_clusters.json
python3 -I scripts/density_viability.py                      # kinds a walk keeps, now with the "five" layout; since 12-13
                                                             #   its pharmacy curve is every counter (density_pharmacies.py)
python3 -I reach/unsprawled.py prep                          # also writes five.cfg.json and its inputs
python3 -I reach/reach.py output/reach_u/five.cfg.json output/reach_u/five.json 4      # and FREQ=900 ... five15.json
LAYOUT=five python3 -I reach/hundred.py prep 1               # Aim for 100 on it; then the router, prep 2, the router, as above,
                                                             #   with hundred_five.cfg.json -> hundred15_p1_five.json, hundred15_five.json
python3 -I reach/unsprawled.py score                         # also writes output/needs_five.json
python3 -I reach/network_cost.py                             # the network's yearly cost, both layouts: output/network_cost.json
LAYOUT=five python3 -I reach/nature_lines.py                 # Saturday lines on it; saturday.py prep and the sat_*_five router runs
python3 scripts/unsprawl_moves.py five                       # who moves where: output/moves_five.json
python3 scripts/unsprawl_ledger.py five                      # Norfolk's ground with a park kind: output/ledger_five.json
LAYOUT=five python3 scripts/unsprawl_flows.py                # the money loop and the climate fund: output/flows_five.json
# the height gradient (unsprawl.py rule 11): the five-floor layout above carries it since 12-11, so the commands above
# rerun it. The test of what height should follow, and how steep, on five floors everywhere:
git show a87192b:upcycle-suburbs/data/output/reach_u/hundred_lines_five.json > output/reach_u/hundred_lines_five_flat.json
python3 scripts/height_gradient.py                           # output/height_gradient.json (--grids also writes the maps' grids)
python3 scripts/unsprawl_power.py                            # by city, and each city keeping its own people: output/power_five.json
python3 reach/rail_cost.py                                   # the rapid lines read as light rail: output/rail_five.json
python3 scripts/veto.py                                      # no one city: what each holds, one city out at a time: output/veto_five.json
python3 scripts/density_shop_size.py                         # employees per shop by county density: output/density_shop_size.json
python3 scripts/fetch_parcels_region.py                     # the seven cities' parcels (raw/parcels_region/, not committed)
python3 scripts/parcels_region.py                           # ...placed on the model's ground: output/parcels_region.json
# the fund reads the parcels, so after parcels_region.py rerun, in this order:
#   LAYOUT=five python3 scripts/unsprawl_flows.py; python3 scripts/unsprawl_power.py; python3 reach/rail_cost.py; python3 scripts/veto.py
```

Checks: the assessor repeats an account's value on every building card, so values are taken once per account
(1,036 multi-card accounts). Taxable total $28.99B, 98.7% of the assessor's certified 2025 land book of
$29,366,711,600. Tax at $1.23 per $100 (FY2026 ordinance). Street upkeep at $16,907 per lane-mile, collectors and
local streets, proposed FY2027 (CTB, May 2026), two moving lanes per local street: that is the state's payment to
the city, not the full cost. Walk graph: 5 unsplit T-junctions joined; homes snapped to the main network (median snap
224 ft). Fixed 2026-12-03: where two segments join the same two nodes (97 pairs), the graph now keeps the shorter;
it had summed them. Studies 1 and 2 moved by a few feet and a few percent (postwar walk to shops 1,881 to 1,877 ft). LODES 2023 total 130,869 jobs, 22,015 in retail or accommodation and food service.

## Research notes

- `research/literature.md`: the causal literature (upzoning, walkability premiums, fiscal productivity, density and
  driving), with what's been re-checked at source.
- `research/virginia-law.md`: state law 2023–2026, HOAs, local single-family zoning, street connectivity.
- `research/marohn-and-costs.md`: Marohn's per-foot argument in his own words, and Hampton Roads unit costs.
- `research/permission-sources.md`: uptake after legalising corner shops, shop openings and home prices, spending
  diversion, spending and sales benchmarks, catchment rules of thumb; each with URL, quote and grade.
- `research/climate-sources.md`: the IPCC's milestones and what AR6 says on urban form and shopping, whether nearby
  retail cuts driving or only adds walking (meta-analyses, Austin, self-selection), NHTS benchmarks, EPA rates, WHO
  HEAT, Norfolk/Hampton Roads/Virginia targets, cross-city studies; each with URL, quote and grade.

## Possible next studies (Jason's call)

1. The zoning: what each district allows by right; where a corner shop, accessory unit or lot split is legal.
2. Prices: hedonic model on Norfolk's 19,620 recorded sales since 2020, pricing a shorter walk to shops. (A first
   cut, within leagues, is on the permission page.)
3. The whole pipe: water mains and storm drains (not on the public map server), and current unit costs.
4. The conversion: a per-lot pro forma for corner shops, ADUs and lot splits (§ 15.2-2286.2).
5. Virginia Beach and Chesapeake, where the subdivision is the city.
6. The qualitative side: Study 3 began it with behavioral proxies and CTPP walk flows (the barrier test came out
   inconclusive). Next: counts of people at crossings, HRT stop boardings (by request), and asking the city whether it
   still has Strava Metro.
7. After Study 4: ground elevation from the LiDAR (the heights are in, for the three windows), and the flood it
   faces; faces per 100 ft along Study 2's walks; hours of business (a Times Square is defined by time); variety as
   a weight on rooms.
8. After the synthesis: walkers counted at the crossings into the seas nearest the most homes (Wards Corner, Sewells
   Point, Meadowbrook, Lamberts Point, Chesapeake Manor), and a before and after wherever a by-right change or a new
   crossing goes in.
