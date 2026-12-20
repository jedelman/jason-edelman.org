# Dawn Chorus

A real-time bird habitat game. A year is twelve days of thirty seconds each, and there are four
of them. Each dawn a line of light crosses the land from the east and every nesting pair sings as
it is touched. What they sing is Song, the one currency. Flocks pass overhead in real time; call
one down and a pair settles if the land has what that species needs. The towns grow from the
west road and from a crossroads inland: a staked hex becomes lawn unless a native pair is nesting
on it when the count runs out. On the fifth spring the returning birds sing once more and the
score is shown.

The land is 44 by 30 hexes: hills and old woods in the north, a lake, a river, and a bay with its
marshes in the south. It is built to be watched filling up:

- From far off every bird is a point of its own colour; up close each is drawn as itself.
- Fledged young stay by the nest, so the land thickens through each summer.
- From midsummer the year's young gather over the widest marsh each evening, in a flock as large
  as the number fledged. In autumn the migrants and their young leave by the south edge.
- Flocks overhead travel up the land in spring and down it in autumn. Ducks and geese come for
  the winter where there is open water and meadow (they are scenery and earn nothing).
- At night every nest is a light. At the last dawn everything on the land lifts at once.
- The land keeps a record of every dawn, and plays the four years back in about half a minute.
- A flock held in the hand shows, on every hex it could take, the Song it would sing for there.

The land can be a real place. Type a town anywhere from Greenland and Alaska to Panama, the Caribbean
or Hawaii, or let the browser give a position, and the game makes that country: its ecological region
sets the ground (tundra, prairie, desert scrub, rain forest) and the birds are the ones recorded in
that one-degree square of the map, 2,195 species in all, in three lists: those that nest there,
those that winter there, and those that pass through. Thirty of them are painted by hand and the rest
are drawn and voiced from their measurements. See "Real places" below. The land described above, with
its thirty birds, is still there as "the classic land".

## Run it

Serve this folder with anything static and open `index.html`:

    python3 -m http.server 8765

## What is where

| File | What it does |
|---|---|
| `js/hex.js` | The hex grid: neighbours, rings, distance, picking, a seeded random number generator. |
| `js/data.js` | Terrain, foods, the 30 species (needs, diet, power, portrait numbers, song notes), land works, ranks. |
| `js/sim.js` | The whole game, with no drawing in it. Fixed 0.1 s step, seeded, runs in Node. |
| `js/birdart.js` | One painter that draws every portrait from a handful of numbers per species. |
| `js/render.js` | The map: painted land (repainted only where it changes), birds, the dawn line, night. |
| `js/audio.js` | WebAudio. Every song is synthesized from the species' note list. Starts only from a click. |
| `js/ui.js` | Top bar, the sonogram ribbon, the sky list, land works, inspector, guide, year and final cards. |
| `js/main.js` | The loop, pointer and keyboard. |
| `js/biomes.js` | The 15 Level I regions as land recipes: what each kind of ground is called there, how much of each, the winter, whether trees grow. |
| `js/atlas.js` | From a point on the map to a place: its region, its June list, and a playable bird made from each species' measurements. Also the place-name search. |
| `js/geo/` | Generated data: the region map, the bird table, the lists (one file per ten degrees of latitude, loaded when a place is chosen) and the place names. |
| `data/` | The scripts that build `js/geo/` from public datasets, and how to rerun them. Not needed to play. |

## Checks

    npm run check            # headless checks on the sim, on the classic land (50 of them)
    npm run check:places     # headless checks on the map, the lists and the generated birds (91 of them, about three minutes)
    node test/bot.mjs steward 1   # one headless game: idle, caller, steward, human or casual, then a seed
    node test/play.mjs <dir> 1440 900 full   # plays the real page in a browser and saves screenshots
    node test/life.mjs <dir> 1440 900        # the same, for the sights that need many birds on the land
    node test/sound.mjs      # measures what reaches the output during a dawn chorus
    node test/songs.mjs      # plays each synthesized song and compares its pitch with the recording it was measured from

`play.mjs`, `life.mjs`, `sound.mjs` and `songs.mjs` need the folder served on port 8765 and Playwright installed.

## What has been tested and what has not

Tested: the sim across seeds with bots. Land left alone ends "A quiet field" (about 100 to 150).
A steward or a hand limited to one action every 5 seconds ends near 2400 to 2650, "A refuge" or
"A great flyway", with about 150 to 180 native pairs and 1150 to 1350 young fledged. A hand limited
to one action every 10 seconds ends near 2000 to 2200 with Song left unspent, so on this larger land the clock
costs a slow hand something. The page played start to finish by a script in headless Chromium at
1440x900 with no page errors, and every new sight looked at in screenshots: the far view, the
young, the dusk gathering, the leaving, winter guests, night lights, the last lifting, the Song
forecast on lit hexes and the time-lapse. The first year was played the same way at 390x844.
About 58 frames a second in headless Chromium with 130 pairs and a gathering of 536 birds.
Every species makes sound.

Not tested: a person playing it. The pacing, the difficulty for a first-time player and the rank
thresholds are set from bots. Nobody has listened to the songs: their pitch and timing are
measured from recordings, and whether they sound like the birds to an ear is unknown. It has not been run on a
real phone or in Safari or Firefox. The map can only be worked with a pointer; the keyboard
reaches every button but cannot choose a hex. The larger land has been through a whole game at
phone size only in its first year. The rank thresholds were reset for the larger land from the
same bots. Cats and invading birds still take little in bot play; the stakes are the pressure.

## Real places

**What is real.** The region a point falls in comes from two maps, sampled every quarter of a degree.
Canada, the United States and Mexico are the Ecological Regions of North America (Commission for
Environmental Cooperation): 15 Level I regions and 181 Level III regions. Greenland, Central America,
the Caribbean, Bermuda, Hawaii and the Pacific islands off Mexico and Costa Rica are RESOLVE Ecoregions
2017, 51 regions, each given one of the same fifteen kinds of ground by its biome. The birds come
from GBIF, by one-degree square, in three lists:

- **Nests here:** on the square's June list, 2005 to 2026, above a small share of the records; or found
  year after year on a Breeding Bird Survey route there; or a sedentary bird on the square's January list.
- **Winters here:** on its January list and not its June one.
- **Passes through or strays in:** recorded there in any month and on neither list.

Each species' size, bill, legs, wings and tail, its diet, habitat, nest site, clutch and broods come from
published trait tables, and its song's pitch from a table of measured songs where there is one.
`SOURCES.md` names every dataset and its licence; `data/README.md` says how the files are built.

**All birds, counted.** The measure is the AOS Checklist of North and Middle American Birds, which lists
2,190 living species for this same piece of the world. `data/aos-coverage.json` gives every one of
them by name and says where it stands:

- **2,153** are in the game under their own name.
- **37** share an entry with another species because the records cannot tell them apart (16 entries
  written with a slash, such as "Eastern Marsh-Wren / Western Marsh-Wren", and four where GBIF files
  the American bird inside an Old World one).
- **None** is absent.

Not all of the 2,153 are there on the same footing, and the game says which is which on the card:

- **50** are on the map only because of a rescue pass that looked for any record at all, and 47 of
  those are known there only from before 2005 or from museum skins. Two of them, the Eurasian Woodcock
  and the Eurasian Blackcap, were first reported absent: the search box took in two islands of the
  Azores, whose records filled the request before any from Greenland could.
- **7** have no record GBIF can put on the map, and stand on the one square the AOS Check-list names
  for the record it lists them on: Sick's Swift, Wandering Albatross, Buff-necked Ibis, Yellow
  Bittern, Eastern Cattle-Egret, Eurasian Goshawk and Little Bittern. The card quotes the place and
  date. The checklist's sentences are in `SOURCES.md`.
- **4** are Hawaiian birds the checklist keeps as living and the trait table, which holds only birds
  thought to survive, leaves out: Kamao, Kakawahie, Kauai Akialoa and Oahu Akepa, last recorded in
  1987, 1907, 1895 and 1893. Each is drawn from the measurements of a living relative, named on the
  card, and is on the map from its old records.

So the claim is not "every bird": it is every checklist species that has a usable record on the map, with
the rest named and the reason given.

That file is not enough by itself, and the first version of it proved so. It marks a species "in" when
the species is on any square's list. Cooper's Hawk was "in" while missing from nearly every square,
because GBIF could not place the name eBird now writes it under (`data/README.md` tells it in full;
29 species were short this way and are now counted by the name as written). So `check:places`
also asks the question from the other end: 52 birds that should be at 25 named places,
written down from general knowledge before the lists were rebuilt, are looked for on those places' lists. 26 more birds are in the game that the checklist does not
count (established escapes, mostly parrots and waterfowl), because they are on a June or January list.

**Counted by region.** "In the game" is a count over the whole map, and a bird can be in the game and
missing from the country it lives in. So `data/biome-coverage.json` takes the same count region by
region: for each of the 232 regions, the birds the records hold there in a June or a January since 2005,
and how many of those are on the list of a square of that region. The two numbers are equal in all 232.
`check:places` reads the file and then counts again from the shipped lists and the shipped map, without
the build, and gets the same totals. By the fifteen kinds of country:

| Kind of country | Regions | Birds recorded there in June or January | Of them on a list there | On a list there in all |
|---|---|---|---|---|
| Arctic Cordillera | 3 | 101 | 101 | 180 |
| Tundra | 22 | 393 | 393 | 522 |
| Taiga | 13 | 339 | 339 | 473 |
| Hudson Plain | 2 | 277 | 277 | 316 |
| Northern Forests | 14 | 557 | 557 | 701 |
| Northwestern Forested Mountains | 21 | 614 | 614 | 797 |
| Marine West Coast Forest | 9 | 592 | 592 | 741 |
| Eastern Temperate Forests | 35 | 705 | 705 | 850 |
| Great Plains | 16 | 773 | 773 | 876 |
| North American Deserts | 15 | 1,197 | 1,197 | 1,347 |
| Mediterranean California | 3 | 633 | 633 | 773 |
| Southern Semiarid Highlands | 3 | 643 | 643 | 766 |
| Temperate Sierras | 14 | 1,262 | 1,262 | 1,348 |
| Tropical Dry Forests | 27 | 1,678 | 1,678 | 1,840 |
| Tropical Wet Forests | 35 | 1,766 | 1,766 | 1,889 |

A square that touches several regions counts for each of them, and the last column adds the visitors and
the old records. What this shows is that the build loses no bird between the records and the lists of
any region. It does not show that the records hold every bird of a region: a bird nobody reported there
is on no list there, and regions with few observers have shorter lists than their birds deserve.

Making that count turned up a second set of misnamed birds. GBIF's backbone keeps 34 names as species
that the checklist holds inside another species or under another name (Hoary Redpoll, Northwestern Crow,
Cabot's Tern, three fox sparrows, three pygmy-owls and others), and their records were being dropped as
"not a checklist bird". They are now added to the checklist species they belong to. Nine more are left
out because their records could belong to more than one checklist species; `SOURCES.md` lists both sets.

**Three outside witnesses.** The count by region uses the same records as the lists, so it cannot say what
those records miss. Three sources that are no part of them can.

*The North American Breeding Bird Survey* (USGS and the Canadian Wildlife Service, public domain):
roadside counts by skilled observers each June on fixed routes in the United States and Canada. For each
of 4,295 routes run in five or more years since 2005, the birds found there in at least three of those
years and a third of them were looked for on the list the game gives for the route's starting point
(`data/bbs_check.mjs`, results in `data/bbs-check.json`). Before any of the survey was read into the
lists: of 252,101 route-birds, 250,040 (99.2 in 100) were among the nesting birds the game gives there,
and 252,070 were on one of its three lists. Every one of the survey's 689 species is in the game.

| Kind of country | Routes | Route-birds | Nesting there in the game, per 100 | On a list there, per 100 |
|---|---|---|---|---|
| Eastern Temperate Forests | 1,659 | 108,034 | 99.6 | 100 |
| Great Plains | 808 | 44,469 | 99.3 | 100 |
| Hudson Plain | 2 | 103 | 97.1 | 100 |
| Marine West Coast Forest | 121 | 6,414 | 99.1 | 100 |
| Mediterranean California | 66 | 3,839 | 98.3 | 100 |
| North American Deserts | 421 | 18,556 | 98.9 | 100 |
| Northern Forests | 622 | 39,336 | 98.8 | 100 |
| Northwestern Forested Mountains | 476 | 26,137 | 99 | 100 |
| Southern Semiarid Highlands | 14 | 769 | 98.8 | 100 |
| Taiga | 49 | 1,849 | 88 | 99.5 |
| Temperate Sierras | 26 | 1,416 | 99.4 | 100 |
| Tropical Wet Forests | 13 | 519 | 98.3 | 100 |
| Tundra | 18 | 660 | 94.4 | 98.9 |

The weakest are the Taiga and the Tundra, where squares borrow their nesting list. The birds most often
missing from the nesters were open-country ones the June records placed as visitors (Horned Lark on 69
routes, Vesper Sparrow on 44, Ring-necked Pheasant on 35).

Then the survey was used. Four routes in five (`data/bbs_nesters.py`) now add to the lists: 23 birds
new to their square, 242 moved from the winter birds and 1,288 from the visitors to the nesters, across
1,242 squares. The fifth route is never read, and on those 820 held-out routes 47,785 of 48,101 route-birds
(99.3 in 100) nest where the game says, and all but 6 are on a list. A held-out route can share a square with
a route that was read, so the held-out figure flatters the lists a little; the figure from before the
survey was used owes it nothing. The survey reaches 13 of the 15
kinds of country and two countries; it says nothing about Mexico, Central America, the Caribbean, Hawaii
or Greenland, and a roadside count in June misses owls, rails and seabirds.

*Range centres.* AVONET gives the centre of each species' range as BirdLife maps it. For the 1,044 birds of
the game whose range centre falls on land on the map (strays, escapes and introduced birds left out),
1,029 are on a list of that square or one beside it, and 949 nest there (`data/centroid_check.py`,
`data/centroid-check.json`). By latitude, nesting at the centre: 77 of 97 north of 50, 233 of 246 30 to 50, 464 of 499 15 to 30, 175 of 202 south of 15.
Some of the 15 on no list are the method's fault, a coastal bird whose range centre falls far inland
(Glaucous-winged Gull in Manitoba). Others are real thin spots: birds of Nicaragua's and Cuba's interior
that the records there hold only as visitors, because few people report from them in June. The same check
led to one rule: a sedentary bird on a square's own January list now counts as nesting there (8,666 entries).

*Country lists*, for the country the survey does not reach. English Wikipedia has a "List of birds of ..."
page for each country, which follows the AOS Check-list, takes its species from Bird Checklists of the
World (Avibase) and tags the accidentals. (Avibase itself refuses automated requests, so its lists were
read at second hand.) For 32 countries and territories from Greenland to Panama, with the Caribbean,
Bermuda and Hawaii, every species a page does not tag as accidental, vagrant, rare, extirpated or extinct
was looked for on the lists of the game's squares in that country (`data/country_check.py`,
`data/country-check.json`). A square belongs to a country when a town of 1,000 people is in it; Socorro,
Clarion, Guadalupe, the Tres Marias, Cocos Island and the whole Hawaiian chain, which have birds and no
such town, were added by hand. Counted that way, 8,580 of 8,752 entries were on a list in their country.

Of the 172 that were not, 15 are names that could not be matched (nearly all extinct birds the pages do
not tag). The rest were taken to GBIF one at a time: any record of that bird in that country under an open
licence (`data/gbif_country_rescue.py`). The records put 32 birds on a square as a visitor and showed
nine more to be there already, on a square with no town that the record places in the country. A bird
whose newest record in a country is from before 1950, or undated, was left off (a Jamaican Uniform Crake
of 1866, a Guadeloupe Burrowing Owl of 1910). The count is now 8,621 of 8,752 on a list in their country
and 6,313 nesting there: Mexico 1,026 of 1,028, Guatemala 657 of 659, Honduras 728 of 732, Nicaragua 642
of 643, Costa Rica 844 of 848, Panama 832 of 835, Cuba 249 of 251, Hawaii 172 of 172, Greenland 69 of 72. (One of the 8,621 was placed
by hand from the wider look below: a Red Siskin in Puerto Rico, four skins of 1977 whose label names the town
of Salinas and gives no coordinates.)

**The 116 still unplaced, one by one.** Each was asked of GBIF again, as widely as it can be asked: any
licence, with or without a position, under every name the records might be filed by
(`data/gbif_country_second.py`, 129 requests for 117 pairs, before the siskin was placed;
`data/country-residue.json` has each pair and its reason).

| GBIF holds, of that bird in that country | Pairs |
|---|---|
| No record at all | 93 |
| Open records, the newest before 1950 or undated | 10 |
| Open records since 1950, none with a usable position | 5 |
| Records since 1950 only under a non-commercial licence, which the lists do not use | 5 |
| Non-commercial records only, the newest before 1950 or undated | 2 |
| One open record since 1950, a jaeger about 350 km out to sea | 1 |

So for 93 of the 116 the country page names a bird that the largest open store of bird records has never
recorded in that country; 21 of them are Anguilla's (58 of 79 found), and three are a page listing both
halves of a split saltator. The game places a bird where a record shows it and nowhere else, so these
stay off. Up to nine pairs have located records since 1950 under a non-commercial licence (a Great Green
Macaw in Honduras, a Cuban Crow in the Bahamas, a Pearly-eyed Thrasher on Grenada, a Rock Pigeon in
Greenland among them); letting those in was a licence decision, and Jason took it on 12-20: "Non-commercial is fine, let
them in! That's been my field experience - no one has identified a regular territory for these rarities."

**The non-commercial records, let in.** Each pair's located records since 1950 under any licence now put the
bird on that record's square as a visitor (`universe.py`, after the country rescue). Six pairs gained an entry
from nine CC BY-NC 4.0 records: a Ring-necked Pheasant in Santo Domingo, a Pearly-eyed Thrasher on Grenada, a Rock
Pigeon in Greenland, the Yellow-lored Amazon and the Great Green Macaw in Honduras (iNaturalist and xeno-canto
observations), and a Hispaniolan Amazon on St. Croix (a 1962 skin at the Academy of Natural Sciences of
Philadelphia). Fossils are left out, since a fossil's year is when it was dug up: the Cuban Crow bones from New
Providence, catalogued 1958-60, place nothing. The Bahamas' Cuban Crow is counted as placed all the same, by a
2016 xeno-canto recording that GBIF files under the Bahamas at a point in the Caicos Islands, where the crow is
already on the list.

**The same pairs, asked by region and by biome.** The country is the pages' unit, not the game's. For
each of the 116, `data/residue_by_biome.mjs` asks two wider questions of the shipped lists
(`data/residue-by-biome.json`).

| Is the bird on a list of any square in... | Yes | No |
|---|---|---|
| a region (one of the 232) that the country's squares fall in | 87 (45 nest, 12 winter, 30 visit) | 29 |
| a biome (one of the fifteen kinds of country) those regions belong to | 115 (98 nest, 8 winter, 9 visit) | 1 |

A Roseate Spoonbill is on no list on Anguilla, and is on one elsewhere in the Lesser Antillean dry
forests. The 29 that no touching region has are mostly Jamaica's (nine; its two regions are the island's
own) and Puerto Rico's (four). The one bird no touching biome has is the Barolo Shearwater on Antigua's
list, a seabird of which GBIF has no record there. These are weaker questions than the country one: a
region or a biome shared with a neighbour counts. They are also the questions the lists are built to answer.

**On the list's word, spread thin.** A rarity keeps no regular territory, so a country's list that names it
without a place is telling the truth about it (Jason, 12-20: "no one has identified a regular territory for
these rarities"; and "We should scale probabilities of appearance by population over area; rarities can have a
broad area of appearance but a low chance to appear"). So each of the 106 pairs no record places now goes onto
every square of its country as a visitor (`data/listed_on_word.py`, frozen in `data/listed-on-word.json`), and
its chance there is the rarest class's chance divided by the number of squares: on Anguilla's two squares a
half, on Mexico's 222 a 222nd. The whole country holds one rarity's worth of chance. It came in three steps the
same day: countries of three squares or fewer (58 pairs, the Lesser Antilles and the Turks and Caicos), then
eight or fewer (30 more, Haiti to El Salvador), then all of them, with the chance spread. These are the only
entries in the game that rest on no record since 1950, so the field guide names the country's own list as the
reason: "its own bird list names it, but no open record since 1950 puts it on this square or anywhere else in"
the country, and says how many squares its chance is spread over.

The count is now 8,734 of 8,752 on a list in their country (6,320 nesting). The other 18: 15 names the pages
use that match no bird in the game (nearly all extinct birds the pages do not tag), and three entries left out on
purpose. A page that lists both halves of a split names the Olive-grey Saltator, the South American half, in
Belize, Costa Rica and Mexico, where the Central American half (Cinnamon-bellied Saltator) is the bird and is
already on its squares. To drop the list's-word entries, delete the file and build again.

Three cautions. The pages only said where to look; every entry added rests on a GBIF record, and the
count from before those were added is kept in the file as "before". A count against the same pages that
pointed to the gaps is no longer a fully independent one for those 41 pairs. And some misses were the
reading of the pages: a tag written "(Ex?)" or "(A?)", and a subspecies line read as its species, each
corrected in `data/country_check.py` (which is why the total fell from 8,770 entries to 8,752).

**What a player sees of them.** The nesting birds are the ones that can be called down. Each winter some
of the place's own winter birds come to ground that suits them, drawn as themselves, and at spring and
autumn dawns a few of its birds of passage go over. They earn nothing, the guide keeps the ones seen, and
the Land tab lists all three lists by name. A stray that has been recorded once in the block is far less
likely to turn up than a regular migrant.

**Who keeps company.** Jason, 2026-12-20: "Next pass - bird behavior! Wrens don't travel in flocks." How many of a
kind are seen together comes from eBird: the number written on up to 120 checklist records per bird in each of
June, September and January, 2015 to 2024 (the eBird Observation Dataset on GBIF, CC BY 4.0; 300 records for the
painted thirty). The middle count by season decides the company a bird arrives in, winters in and leaves in. A
Carolina Wren is counted alone in June and January and in twos in September, so it always arrives as the pair
that will nest; a Red-winged Blackbird is counted in fours to sevens, and comes as a loose flock; a European
Starling winters in groups of nine and one count in ten is 80 or more. A bird that winters alone is scattered
one to a place. Only the birds whose middle count after nesting is three or more, or whose counts reach twenty
one time in ten, join the dusk gathering: swallows, blackbirds, waxwings, bluebirds, goldfinches, jays, bobolinks,
meadowlarks and quail coveys. Wrens, thrushes, owls, mockingbirds, woodpeckers and hummingbirds stay home. Big birds
fly in a V; small ones in a cloud. A bird with too few counts of its own takes the middle of its genus's, then its
family's; one with neither is a pair, now and then a few. The field guide's "Company" line says which.

Two things the counts cannot say. A checklist covers a walk of up to a few kilometres, so a count can add up
birds that were never together: the counts run high for birds that keep apart. And GBIF returns the first records
it holds, not a random draw, so a bird's sample may lean towards some places and years. The counts say how many,
not how they move: a flock's shape in the sky is the game's own.

**What is a sketch.** A bird that is not one of the painted thirty gets its shape from its measurements
and its colours from its family or genus, so the picture is a sketch and not a field mark. Its song has
a measured or scaled pitch, but the pattern of notes is the game's own. Most generated birds have no
power. Every place gets the same four seasons, a town, lawns and cats, which is wrong for the tropics
(where the game at least drops the snow and the autumn colour) and for the high Arctic. The lists are
what people reported, so they lean toward places people go and birds that are easy to see.

**What it covers.** Greenland and Alaska to Panama, the Caribbean, Bermuda, Hawaii with its north-western
atolls, the Aleutians past the date line, and Socorro, Clarion, Clipperton and Cocos Island: the area of
the AOS checklist. South America, Trinidad and Tobago, the islands off Venezuela and Iceland are beside
the map and not on it. Of 4,613 one-degree squares with land, 2,524 have a nesting list of their
own. 2,088 have too few June records and borrow the nearest square's nesting birds, preferring one
with the same kind of ground, and the game says so; 350 of them borrow from more than six degrees
away, nearly all in the high Arctic. A lone island is never lent a list: one of them keep a short
one of their own. Place names are 32,537 towns of 1,000 people or more in 39 countries and
territories, by their English name in GeoNames; a latitude and longitude always works.

**Location.** The position stays on the device. The map, the lists and the place names all ship with
the page and the lookup is done in the browser. The only requests the place code makes are for its own
files, and they are the same files wherever the player is (`check:places` checks both). That second
part was not true until 2026-12-20: the lists come in ten-degree bands of latitude, and the page
fetched only the player's band, which told the server holding the page which band that was. It now
fetches every band the first time one is needed, about 580 KB compressed. The page also loads its two
typefaces from Google Fonts when it opens, before any place is chosen. A chosen place is remembered in the browser's local storage, to two
decimal places. A browser gives a page its position only on a secure origin and outside a frame that
forbids it. The Claude artifact viewer is such a frame, so there the "Use my location" button is not
shown and a typed place does the same job. The pull request's branch preview is a normal HTTPS origin,
and that is where the button can be used on a phone.

**Tested.** `check:places`, 91 checks, all passing on the build of 2026-12-20: a known town in each
of the 15 CEC regions and twenty places beyond the CEC map (Guatemala City to Honolulu, Nuuk, Socorro,
Clipperton and Cocos Island) fall in the right region, make a land with the right kinds of ground and
play through a whole bot game; a point in each of the 232 regions gives a playable list; every one of
the 4,613 squares has lists that unpack to known birds; every one of the 2,195 birds is on some
square's list and can be drawn, voiced and given a nest; all 2,190 living species on the checklist
are in the game; the Breeding Bird Survey and the range centres agree with the lists to the figures
above; in each of the 232 regions every bird recorded there in June or January is on a list
there, by the build's count and by a second count from the shipped files; and 52 birds known to be at
25 places are on those places' lists. In headless
Chromium, Norfolk, Honolulu, Havana, Nuuk, Cocos Island and the classic land ran their first days at
1440x900, and Seattle and Panama City at 390x844, with no page errors, and the screenshots were looked
at. The location button was run on the pull request's branch preview, over HTTPS, in headless Chromium
wearing five phone and tablet profiles (iPhone 15, iPhone 14, Pixel 7, Galaxy S9+, iPad Mini), each
handed a different position, and through a refusal, a device that cannot say where it is, a timeout, a
position off the map and one in open ocean. After the tap the page asked for the same files at three
places, from Panama to northern Alaska, and no request named the position.

**Not tested.** No person has played a real place. **The location button has not been tried on a
real phone**: a headless browser was handed a position, which is not a device asking its owner. No
generated song has been listened to. Ranks are not retuned for the new places, and bot scores differ
several-fold between the high Arctic and the northern forests. The generated birds' nest sites come
from a rule over the trait tables and were spot-checked by eye for a few dozen species, not all
2,195. The 52-bird spot check is from general knowledge, written before the lists were rebuilt; it
is not a comparison with a breeding bird atlas. The Breeding Bird Survey comparison above covers the
United States and Canada only. For Mexico, Central America, the Caribbean, Hawaii and Greenland the
outside checks are each country's bird list, which says a bird is in the country and not where, and
where each bird's range centre falls.

## Natural history

Each bird in the field guide has an account of the bird itself (looks, voice, where it lives, nest,
food, its year, and how it stands with people), in `js/life.js`. Every sentence there, and every
one-line fact in `js/data.js`, was written from a species account read on 2026-12-19: the Audubon
Field Guide and the University of Michigan's Animal Diversity Web, linked from each entry.
`SOURCES.md` lists the sources, the 21 earlier claims that did not survive the check, and the places
where the game departs from the bird on purpose. The winter ducks are not a named species, and the
evening gathering of every small bird's young over one marsh is the game's own picture.

## How real it is

A second pass the same day checked the game itself, not only its words. `SOURCES.md` has the full
tables; in short:

- **The songs** are still synthesized, but 28 of the 30 note lists were rebuilt from measurements of
  the recording Cornell's Birds of the World features for that species (Macaulay Library). No audio is
  shipped. `test/song-measurements.json` holds the numbers and credits, and `test/songs.mjs` checks
  each synthesized song's pitch against them.
- **Nest loss** is now the main way a nest fails, as it is in life. Open nests are raided about three
  times as often as holes and boxes, more beside lawn or town, less beside a red-winged blackbird.
- **Cowbirds, starlings and cats** follow what the studies found: cowbirds come from built ground as
  well as lawn, starlings take big boxes but cannot enter small ones, cats hunt close to home.
- **Clutches and broods** follow Birds of the World and Audubon.
- **The field guide** has a "From study" line for 29 birds, with the papers linked, and notes on nest
  loss, the dawn line and how the songs were made.

What stays stylized on purpose: the thirty-second day, the hexes, the dawn line singing every bird
in the order the light arrives, the painted birds, and each bird's power.

## Putting it on the site

It is in the site build as a project (`PROJECTS` in `scripts/build.mjs`), so a branch preview serves
it at `/dawn-chorus/` over HTTPS, which is the only place the "Use my location" button can be tried
on a phone. `data/`, `test/`, this README and the test screenshots are left out of what is served. It
is not linked from the homepage and is kept out of the sitemap. **Merging the pull request would put
it on the public site at `/dawn-chorus/`, unlinked.** Whether to merge, and whether to link it, is
Jason's call. The open question on AVONET's licence (see `SOURCES.md`, "Not checked") is a reason to
look before it is public.
