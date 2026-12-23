# Dawn Chorus: how the map and the bird lists are built

The files in `js/geo/` are generated. These scripts make them from public datasets. Nothing here runs
when the game is played: the game only reads `js/geo/`, and it sends nothing anywhere.

Built 2026-12-19. `SOURCES.md` says what each dataset is, its licence, and what the game does and does
not take from it.

## What to download (into one `raw/` folder)

| Into | From |
|---|---|
| `raw/eco3/` | CEC Level III ecoregions shapefile: `https://dmap-prod-oms-edc.s3.us-east-1.amazonaws.com/ORD/Ecoregions/cec_na/NA_CEC_Eco_Level3.zip` (EPA's copy; unzip) |
| `raw/resolve/` | RESOLVE Ecoregions 2017 shapefile: `https://storage.googleapis.com/teow2016/Ecoregions2017.zip` (unzip), and GeoNames `countryInfo.txt` |
| `raw/aos.csv` | AOS checklist: `https://checklist.americanornithology.org/taxa.csv?type=charset%3Dutf-8%3Bsubspecies%3Dno%3B` |
| `raw/avonet/*.csv` | AVONET workbook: `https://ndownloader.figshare.com/files/34480856`, then `python3 avonet_sheets.py <workbook> raw/avonet` |
| `raw/nest.csv` | Nest traits: `https://zenodo.org/api/records/10128906/files/NestTrait_v2.csv/content` |
| `raw/amniote/` | Amniote life-history database: `https://ndownloader.figshare.com/files/8067269` (unzip) |
| `raw/song/friis2022.csv` | Passerine song frequencies: `https://zenodo.org/api/records/6478283/files/Dryad_Dataset.csv/content` |
| `raw/cities1000/`, `raw/admin1/` | GeoNames: `https://download.geonames.org/export/dump/cities1000.zip` (unzip) and `admin1CodesASCII.txt` |

The checklist file itself is not in this repository, because its page states no licence. What is here
is `aos-coverage.json`, which `pack.py` writes: each living species on the checklist by name, and
whether the game has it. `pack.py` also writes `biome-coverage.json`: for each of the 232 regions and
each of the 15 kinds of country, the number of birds with a June or January record in a square of the
region, how many of those are on a list there, and the names of any that are not (none). `universe.py`
counts it from the raw June and January keys of each square, after the name tables, so a bird lost
between the records and the lists would show there. It also writes two working lists that are not
shipped, `out/off_checklist.json` and `out/off_checklist_visitors.json`: every species-rank name with
records that came out as no bird of the game.

`raw/bbs/` holds `Routes.csv`, `SpeciesList.csv` and the unzipped `States/` folder of the Breeding Bird
Survey's 2026 release (ScienceBase item `6a0b0b0ab66b0188da36aedd`, CC0). `bbs_nesters.py` reads four
routes in five and `universe.py` adds their regular birds to the square's nesters; the routes whose
number divides by five are held out for `bbs_check.mjs`. After the survey, `universe.py` also moves a
sedentary bird (AVONET's Migration 1) on a square's own January list to its nesters. The count of
nesters before that step (`nb`) decides whether a square borrows, so a thin square with a few residents
still borrows its summer birds.

## Steps

    python3 eco_raster.py raw/eco3/NA_CEC_Eco_Level3 raw/resolve/Ecoregions2017 out/eco.json   # needs pyshp, Pillow, numpy
    python3 gbif_cells.py out/eco.json raw/cells 1 6                  # June lists, one request per square
    python3 gbif_cells.py out/eco.json raw/cells01 1 1 raw/cells      # January lists, for squares with 30+ June records
    BLOCK=2 ORDER=raw/cells python3 gbif_cells.py out/eco.json raw/cellsall2 1 all   # whole-year lists, by block of two degrees
    python3 verbatim_names.py raw                                     # which checklist names GBIF's taxonomy cannot place
    python3 gbif_names_audit.py raw 2024                              # and which names eBird writes that it cannot place
    # write raw/verbatim/names.json from those two (see below), then:
    python3 gbif_verbatim.py raw                                      # those birds, counted by the name as written
    python3 universe.py raw out/eco.json out                          # names, traits, classes, and the checklist check
    python3 gbif_rescue.py raw out                                    # any record at all of the checklist species still absent
    python3 bbs_nesters.py raw/bbs out                                # Breeding Bird Survey birds by square, four routes in five
    python3 universe.py raw out/eco.json out                          # again, with what the rescue and the survey found
    python3 pack.py raw out ../js/geo                                 # the shipped modules, aos-coverage.json and biome-coverage.json
    node bbs_check.mjs raw/bbs ../data/bbs-check.json <an earlier run> # the survey against the lists the game gives; "before" is kept from the first run
    python3 wiki_lists.py raw/wiki && python3 country_check.py raw out   # 32 country lists against the squares of each country
    python3 gbif_country_rescue.py raw out 2.5                        # any GBIF record of each bird a country lists that is on no square there (165 requests)
    python3 universe.py raw out/eco.json out && python3 pack.py raw out ../js/geo   # again, with those records as visitors
    python3 country_check.py raw out <the first out/country_check.json>  # again; the first run is kept as "before" (copy out/country_check.json to country-check.json)
    python3 gbif_country_second.py raw out universe.py 2.5            # the pairs still unplaced, asked again: any licence, located or not, every name (129 requests)
    python3 country_residue.py raw out                                # why each is unplaced (copy out/country_residue.json to country-residue.json)
    node residue_by_biome.mjs                                         # the same pairs asked by region (writes residue-by-biome.json)
    python3 listed_on_word.py raw out listed-on-word.json            # the pairs no record places, frozen (adds to the file)
    python3 universe.py raw out/eco.json out && python3 pack.py raw out ../js/geo   # again: those go on their country's squares as visitors
    python3 country_check.py raw out country-check.json && python3 country_residue.py raw out   # the counts again (copy both to data/)
    python3 -I country_newcomers.py raw out country-check.json 1.2     # names a country's list gives that match no bird of the game: GBIF records of each there
    python3 universe.py raw out/eco.json out && python3 pack.py raw out ../js/geo   # again: one with a located record since 1950 comes in, on that record's square
    python3 country_check.py raw out country-check.json && python3 country_residue.py raw out   # the counts again (copy both to data/)
    python3 centroid_check.py raw out                                 # each bird's range centre against the lists (copy out/centroid_check.json to centroid-check.json)
    python3 ebird_counts.py out/birds.json raw/counts 1.0              # how many are seen together: eBird counts, three months per bird (6,600 requests)
    python3 groups.py raw/counts out/birds.json groups.json && python3 pack.py raw out ../js/geo   # the group sizes, shipped as GROUPS
    python3 -I lengths.py raw out .                                   # published total lengths of the game's birds, for the drawn-to-scale check (lengths.json)
    python3 -I lifehistory.py raw out . && python3 pack.py raw out ../js/geo   # incubation and fledging days, and which parent sits and feeds (lifehistory.json, shipped as LIFE)
    python3 -I predation.py raw out . && python3 pack.py raw out ../js/geo     # which birds hunt birds, what share and what sizes (predation.json, shipped as AVI)
    MIN_PX=3 python3 -I nestpredators.py raw . [--fetch]                      # who robs nests and where each lives (nestpredators.json, shipped as js/geo/nestpred.js)

The songs heard, for the 30 painted birds (a birds.json of `{sci, name, id, lo, hi, len, voice}`, written from `js/data.js`):

    python3 -I inat_sounds.py birds.json raw 18 1.2                   # up to 18 candidate recordings a bird from iNaturalist, with credits
                                                                      # (the 12-20 build pooled two rounds: 8 CC0 or CC BY, then 10 with every licence above)
    python3 -I song_pool.py birds.json raw pool 5                     # the best window of the top five, cut, cleaned and traced
    python3 -I song_pack.py pool ../songs ../js/songdata.js songs-struck.json   # MP3s, songdata.js and songs/CREDITS.md, less any struck clip

The songs heard, for every other bird (birds.json as above, from `js/geo/birds.js` through `atlas.makeDef`, with a `measured` flag):

    python3 -I inat_candidates.py birds.json raw 6 1.1                # up to 6 candidates a bird from the iNaturalist API, one request a second or more apart
    python3 -I song_more.py birds.json raw more/b more/meta 3 32 0 2  # download, score, cut three, write songs/b files; deletes each bird's downloads
    python3 -I song_more.py birds.json raw more/b more/meta 3 32 1 2  #   (a second worker, on the other half of the birds)
    node song_rosters.mjs rosters.json                                # (from dawn-chorus/) every square's birds, as the game builds a place there
    python3 -I song_buckets.py rosters.json more/meta more/b 280 song-buckets.json   # the shared files: birds that share squares share a file
    python3 -I song_pack.py pool ../songs ../js/songdata.js songs-struck.json more/meta more/b song-buckets.json   # as above, and the others into songs/b, MORE and the credits

Every fetching script can be stopped and run again: it skips what it already has. **Ask GBIF slowly.**
The first build sent four to eighteen requests at once and GBIF answered "too many requests" (HTTP 429)
and asked for bulk work to go through its download service. The scripts now send one request at a
time, a second or more apart, wait when they are told to, and are never run two at once. At that pace
the fetches (about 14,000 requests) take about ten hours. `universe.py` looks up each species key
once and caches the names in `raw/gbif_names.json`, and each checklist name GBIF does not hold under
that spelling in `raw/gbif_match.json`.

## What each step does

**`eco_raster.py`** makes one quarter-degree grid from 190 to 10 degrees west and 5 to 84 degrees
north (720 by 316 cells; longitudes west of 180 are east longitudes less 360, so the Aleutians stay
in one piece). It samples the 181 CEC Level III regions at each cell's centre, and then gives any
island too small to cover a centre (the Pribilofs, Sable Island) the cell it lies in. Where the CEC
map has no land it draws RESOLVE's regions for Greenland, Central America, the Caribbean, Bermuda,
Hawaii, and the Revillagigedo islands, Clipperton and Cocos Island, and gives each one of the game's
fifteen land recipes by its RESOLVE biome. It leaves out what is beside the checklist's area: South
America with Trinidad, Tobago and the islands off Venezuela (east of 77.4 degrees west below 11.8
north; between 73 and 66 west below 13 north; Colombia's Pacific coast below 7.2 north; La Blanquilla)
and Iceland. Two things are changed from the files as given. The Aleutians beyond the date line,
which the CEC file stops short of, are drawn from RESOLVE and given the CEC's Aleutian region. The
Pribilof Islands, which the CEC file attaches to the Ahklun and Kilbuck Mountains under Marine West
Coast Forest, are given the Aleutian region too: they are treeless, and RESOLVE maps them as Aleutian
Islands tundra. 61,717 cells are land.

**`gbif_cells.py`** asks GBIF, for each one-degree square holding any land, how many records each
bird species has there in one month, or (with `BLOCK=2` and `all`) for each block of two degrees in
the whole year. The filters: class Aves (`taxonKey=212`), human observations, present, 2005 to 2026,
and only records licensed CC BY 4.0 or CC0. It keeps counts per species, not records. With `ORDER` it
takes the busiest blocks first and skips blocks with no June record at all. The three squares cut by
the map's edge at the Panama-Colombia border are asked for Panama's records only (`country=PA`), so
that birds seen only on the Colombian side do not come in.

**The names GBIF cannot place: `verbatim_names.py`, `gbif_names_audit.py`, `gbif_verbatim.py`.** GBIF
files each record under a species of its own taxonomy. Where that taxonomy does not know a name, the
record gets a genus and no species, and a list built from species keys never sees it. eBird's copy at
GBIF writes its records under eBird's current names, and GBIF's taxonomy is behind them. The first
build of the real places (commit `d8756f8`) was made from species keys alone and so was missing every
eBird record of 29 birds, 4.78 million records in all. Cooper's Hawk, now *Astur cooperii*,
is 3.74 million of them: it was on some squares from other datasets and absent from the rest,
Norfolk's included. Least Bittern, Snowy, Wilson's and Mountain Plover, Red-throated Ant-Tanager and
the wrens of St. Lucia, St. Vincent and Grenada were short the same way.

The names were found two ways, because either alone misses some. `verbatim_names.py` takes every
checklist name that GBIF's name matcher does not return as an exact species and asks, in one request,
how many records are written under each. `gbif_names_audit.py` goes the other way: it lists every
name eBird wrote in June and January of one year west of 30 degrees west (690 names the species cache
did not already hold), asks the matcher about each, and reports the ones it cannot place at species
rank. That found two more that are checklist species under a newer name than the checklist's
(Yellow-headed Caracara as *Daptrius*, Spot-tailed Nightjar as *Antiurus*). `gbif_unmatched.py`, an
earlier try through GBIF's own issue flags, found none of them and is kept only as a record of that.

`raw/verbatim/names.json` holds the 29 names. `gbif_verbatim.py` counts eBird's records under
them by the name as written: by band of two degrees of latitude and of longitude to find where they
are, then by two-degree block for the whole year, then the blocks that had any again for June and for
January. A block's June or January count is shared among its squares in proportion to their own
records that month, so for these birds the game knows the block and estimates the square.
`universe.py` adds the counts to the same bird's key where GBIF has the bird under an older name
(Cooper's Hawk under *Accipiter*), and gives the bird a key of its own where it does not.

**`universe.py`** sorts each square's birds into three parts.

- *Nests here*: on the June list. A square has a June list when it has at least 30 June records, and a
  species is on it with at least 2 records and at least 0.03% of the square's records.
- *Winters here*: the same test on the January list, for a species not on the June list.
- *Visits*: any record in the square's two-degree block in any month, for a species on neither list.
  A species that is only ever a visitor was kept at first only if the AOS checklist has it, which dropped
  escaped cage birds and the like; since 12-20 they are kept too, except hybrids, extinct birds and the
  names in `LUMPED_HERE` (see the README, "Beyond the checklist"). A visitor's class of commonness uses steps a tenth as high as a nester's,
  because its share is of a whole year's records and it is there for a few weeks; the lowest class is
  the strays.

*Lone islands.* A square that, with the eight around it, holds no more than six quarter-degree cells
of land is a lone island (Cocos, Clipperton, Socorro, the Swan Islands, Midway). Few people reach one
in June and its birds are not the nearest mainland's, so it is not lent a list. When its June list is
short, every June record counts, and so does any bird recorded there in any month that AVONET calls
sedentary and the checklist does not call accidental or non-breeding. With four nesting birds or more
it is played with what it has; with fewer it borrows like any other square and the game says so.

It joins each species to the AOS checklist (English name, and the flags for introduced, non-breeding,
accidental and Hawaiian), to AVONET (body mass, bill, leg, wing and tail lengths, habitat, diet,
lifestyle), to the nest-trait table (site and structure), to the Amniote database (clutch size and
broods per year; where a species has none, the median of its family, flagged) and to the song table
(peak frequency and duration, passerines only). It fits song pitch to body mass over the passerines
that have both, for the birds with no measured song.

GBIF's list of species is not the checklist's, and neither is AVONET's. Small tables in the script
bridge them. **They were written from memory of the checklist's recent changes.** Each was checked
only against the files: that the checklist has the one name, and that AVONET or GBIF has the other.
None was checked against the checklist's supplements.

- Where GBIF files a checklist species inside another (its records of Northern Harrier are under Hen
  Harrier, of Common Gallinule under Common Moorhen), the script asks GBIF which of its species each
  checklist name belongs to, and names the entry for the checklist species that is not an accidental
  here. Where two or more regular species share one GBIF species the records cannot tell them apart,
  so the entry carries all the names with a slash, as a birder writes "Sedge Wren / Grass Wren".
- `SAME`: a checklist name and the older name of the same species, where only the genus moved
  (*Astur cooperii* and *Accipiter cooperii*). Records and measurements under either name are one bird.
- `TAKEN`: a checklist species split out of a wider one the checklist no longer has. On this map the
  wider species' records are the checklist species (GBIF's *Xenops minutus* in Panama is the
  checklist's *Xenops mexicanus*), and it takes the wider species' measurements, flagged in the game.
- `PAIRED`: a checklist species split out of one the checklist still has, where records written
  before the split cannot be told apart (the two marsh-wrens, the two willets, the two
  tufted-flycatchers). The two share one entry with a slash.
- `EBIRD_AS`: a name eBird writes that is newer than the checklist's own.
- `ISLAND`: a checklist species that shares one GBIF species with another and lives only on islands
  the other does not reach (Kalinago Wren on Dominica, Socorro Parakeet, Tres Marias Hummingbird,
  Grand Cayman Bullfinch, the orioles of Cuba and Hispaniola, the mangos and euphonias of Hispaniola,
  Puerto Rico and the Lesser Antilles). In the island's squares the shared records are the island
  bird's; elsewhere the entry does not carry its name. The squares were written from memory of where
  each island lies. Before this table the entry was named for both everywhere, so Norfolk had a
  "Northern House Wren / Kalinago Wren".
- `GBIF_AS`: a species GBIF keeps apart and the checklist does not, read as the checklist's. GBIF's
  *Accipiter gentilis* on this map is read as the American Goshawk.
  34 more were added on 2026-12-20, found by the count by region below (the table is in
  `SOURCES.md`, "The names GBIF keeps apart", with the nine left out as ambiguous).
- `AVO_ALIAS`: species split since AVONET was made take the measurements of the species they came
  out of, flagged in the game.

Known to be wrong at the edges: records filed before a split stay with the older species where both
are on the map. A house wren on St. Lucia recorded outside eBird is still called a Northern or
Southern House Wren beside the St. Lucia Wren, and a booby off Pacific Mexico recorded outside eBird
is a Brown Booby beside the Cocos Booby.

A species counts as staying the winter in a square when its share of that square's January records
is at least a quarter of its share of the June records (with at least 2 January records, in a square
with at least 30). AVONET's own migration column was tried first and put the Purple Martin and the
Rufous Hummingbird down as sedentary, so it is used only where a square has no January list.

Last it writes `aos_coverage.json`: every living species on the checklist, marked in the game, in the
game inside a lumped entry, or absent with the reason.

**`gbif_country_rescue.py`** reads `out/country_check.json` and, for each bird a country's list names that is
on no list of a square in that country, asks GBIF once for any record of it there (any year, any kind of
record, CC0 or CC BY, with coordinates). `universe.py` puts each record on its square as a visitor, unless
the newest record in the country is before 1950 or undated. These birds are already in the game from
elsewhere, so no bird is flagged; the entry is a visitor and may rest on an old record or a skin. Of 165
pairs asked, 45 had a record and 7 of those were left out; 32 birds gained a visitor entry and 41 pairs in all are now on a list in their country.

**`gbif_country_second.py`** asks about the pairs that are left (`out/country_absent.json`, written by
`country_check.py`) without the licence and position filters, and under each other name the records might
carry: the page's own scientific name and every name `universe.py` reads as that bird. Nothing it finds
goes into the lists, with one exception made by hand (`HAND_PLACED` in `universe.py`): a Red Siskin in
Puerto Rico, four open skins of 1977 labelled with the town of Salinas and no coordinates, put on that
town's square. **`country_residue.py`** sorts the pairs by what was found: 93 of 116 have no GBIF record in
the country at all. **`residue_by_biome.mjs`** asks the same pairs by region and by kind of country.
**`ebird_counts.py`** asks GBIF, for each bird, for up to 120 eBird checklist records (dataset 4fa7b334, CC BY 4.0) in each of
January, June and September 2015 to 2024, and keeps the number of birds written on each. **`groups.py`** takes the middle count
of each month with fifteen counts or more, and the larger 90th percentile of September and January, into `groups.json`; a
bird with too few counts takes the middle of its genus's measured birds, then its family's. `pack.py` ships them as `GROUPS`
in `birds.js`, one per row of `BIRDS`, and the painted thirty carry theirs in `js/data.js` (a check holds the two the same).

**`listed_on_word.py`** takes the pairs no record places (106; first only countries of three squares or
fewer, then eight, then all, as the game learned to spread a rarity's chance over its country) and freezes them in `listed-on-word.json`. `universe.py` puts each on every square of its
country as a visitor, and `pack.py` ships the list as `LISTED` in `birds.js`, so the field guide can say the
bird is there on the country's list's word. Frozen, because `country_check.py` would stop counting a pair once
it is placed, and the next build would drop it.

**`gbif_rescue.py`** takes the absent species and asks GBIF for any record of each on the map: any
year, any kind of record (a museum skin counts), still only CC BY 4.0 and CC0, up to 300 a request. It
asks by the species' key, or by its older name where GBIF does not know the checklist's. The map is
asked in five boxes that leave out South America, Iceland and the Old World, because one wide box let
those fill the 300 records first. The first box stops at 32 degrees west, not 30: at 30 it took in
Flores and Corvo in the Azores, and for the Eurasian Woodcock and Eurasian Blackcap those two islands
filled all 300 records and hid the Greenland ones (found 2026-12-20; only those two were asked again,
since no other species' request had come back full). A record puts the species on its square as a visitor; one just
offshore goes to the nearest square with land, and one on land beside the map is dropped. A species
found only before 2005, or only as specimens, is flagged, and the game says so on its card. Two
mistakes were made and fixed here. The script at first took a genus for a species where GBIF had
matched a checklist name only to its genus (the results were thrown away further on, so no wrong
bird came in, but five species were not properly looked for). And records in Colombia were at first
moved onto the nearest square of Panama as if they were offshore.

**`lifehistory.py`** writes `lifehistory.json`: for every bird, its incubation days and days to fledging, from the
Amniote Life History Database's `incubation_d` and `fledging_age_d` (Myhrvold et al. 2015), and which parent
incubates and which feeds the young, from the Source Data of Wang et al. 2023 (Nature Communications 14:6980, CC
BY 4.0; `raw/wang/src.xlsx`, sheet "Fig 1 & Fig 2", columns `incubator2` and `provisoner2`, where helpers count
as the pair). A bird missing from a table takes its relatives' figures and is marked with where they came from:
days from the middle of its genus, family or order; care from its genus where three quarters of its measured
species agree, else from at least half of its family's (three or more) or its order's (two or more), else both
parents. Orders are the game's own (AVONET's): the care table's Caprimulgiformes include the hummingbirds, and
a nightjar must not inherit their female-only care. `pack.py` ships it as `LIFE` in `birds.js` and, for the
thirty painted birds, in `measures.js`. Coverage: incubation 1,111 species' own, fledging 948, care 617.

**`predation.py`** writes `predation.json`: the birds that hunt birds, from the Avian Diet Database (Hurlbert et al.
2021, Scientific Data 8:260, CC0; `raw/aviandiet/AvianDietDatabase.txt` from github.com/hurlbertlab/dietdatabase,
the development copy of 75,320 rows of prey, fetched 2026-12-21). For each diet analysis measured by items or by weight, the fraction that
is birds (class Aves); a species' share is the middle of its analyses, by items where it has any. Prey size is every
bird prey named to species, weighed by its AVONET mass and its fraction of the diet: the 10th, 50th and 90th
percentile, as fractions of the hunter's own mass. A hunter needs a share of at least 5% and three named bird prey.
The database uses the eBird/Clements names of its year: a moved genus is matched by the same epithet in the same
family, and five North American splits are named by hand (the goshawk, magpie, barn owl, pipit and gallinule).
A bird with its own share but too few named prey takes its genus's prey sizes (`p`); a vertebrate eater with no
study takes its genus's figures only where two or more of the genus are hunters within 0.3 of each other in share
(`g`), so no falcon is guessed; carrion eaters are left out. 33 birds: 26 their own, 3 with their genus's prey
sizes, 4 from their genus. `pack.py` ships it as `AVI` in `birds.js` and `measures.js`.

**`nestpredators.py`** writes `nestpredators.json`: who robs nests, from Appendix B of DeGregorio et al. 2016 (the
supplement Jason sent; `raw/degregorio/appendix-b.docx`, not committed), and where each named ground robber lives, from
GBIF occurrence-density map tiles (one tile per species, zoom 1, `raw/gbif-maps/`, fetched with `--fetch`, one request
at a time). A two-degree cell counts only where at least three of its map pixels hold records (`MIN_PX`), so single
strays drop out: without it a garter snake turned up in Hawaii and a bear at Utqiagvik. The grid is not widened, or
Florida's snakes reach Havana. Two names in the appendix are corrected (Sciurus vulgaris, a Eurasian squirrel, as the
American red squirrel; Ursus americana as Ursus americanus). The birds that robbed nests are kept by count; the game
places them by where they nest, not from the maps. `js/nestpred.js` reads it.

**`lengths.py`** writes `lengths.json`: the total length, bill to tail, of the 514 of the game's birds that the
Amniote Life History Database lists (Myhrvold et al. 2015, Ecology 96:3109; its metadata states no copyright
restrictions and asks that the paper be cited). Its column is named `adult_svl_cm`, snout to vent, but for birds
the values are total lengths: the robin's is 26.5 cm, the mallard's 57.5, the bald eagle's 80. The game does not
load it. `test/places.mjs` lays each portrait flat and checks the median against it, and the body plans in
`js/birdart.js` were fitted to it: the body's length per cube root of a gram, and the neck of each long-necked
plan. The 514 skew toward birds of North America; no ratite, flamingo or hornbill is among them.

**`pack.py`** writes `world.js` (the raster, run-length coded), `birds.js` (one row per species),
`cells<band>.js` (the lists, one file per ten degrees of latitude, loaded when a place is chosen),
`bands.js`, `places.js` (towns of 1,000 people or more that fall on mapped land, with their
countries), `measures.js` (the AVONET measurements of the thirty painted birds, so the first land's portraits
are drawn to scale without loading `birds.js`) and `aos-coverage.json`. A square with fewer than 10 nesting species of its own names the
nearest square that has them, preferring one whose land takes the same recipe, and keeps whatever
lists it has of its own; the game borrows the nesting birds and says so. A bird the borrowing
square has only as a visitor, and which nests on the borrowed list, nests there in the game: at first
the square's own visitor entry won, and far-northern squares that borrowed a list of eighteen nesting
birds were left with three.

## Numbers from the 2026-12-20 build

- The grid: 720 by 316 quarter-degree cells, 61,717 of them land, in 232 regions (181 CEC Level III,
  51 RESOLVE). 4,613 one-degree squares hold land.
- Requests to GBIF: June lists for 4,613 squares, January lists for 2,580, whole-year lists for 1,005
  two-degree blocks (and 324 single squares from an earlier pass); for the names it cannot place, 125
  bands, 733 blocks for the year and 519 blocks each for June and January; about 2,500 species keys
  and 384 checklist names looked up; 690 names in the audit; and the rescue pass, up to five requests
  for each of 57 species.
- 2,524 squares have a nesting list of their own (10 species or more). 2,088 borrow one, 350 of them
  from more than six degrees away. 19 lone-island squares had a short June list; counting their
  sedentary birds, seven reach 10, one (the Swan Islands) keeps a list of 8, and eleven have none or
  one and borrow, Clipperton and Clarion among them.
- 2,429 species in `birds.js`. 2,169 are on the AOS checklist; 260 are not: 26 established escapes on a
  June or January list, and 234 visitors, strays and escapes recorded on the map, four of them named by a
  country's own list (`country_newcomers.py`). Nest traits for 2,268; a clutch size of their own for 2,025 and the family
  median for 397; a measured song for 283; 22 carry the measurements of the species they were split
  from (flag S) and 6 those of a living relative (flag K: 4 in `AVO_KIN`, and the Eastern Barn Owl and White-backed Stilt
  in `AVO_KIN_BEYOND`).
- The checklist: 2,190 living species. 2,153 in under their own name, 37 sharing an entry, none absent
  (`aos-coverage.json` has each with its status). 50 are on the map only by the rescue pass, 47 of
  them only from before 2005 or from specimens. 7 are on the map only at the place the checklist's
  own text gives for their record (flag P, `PUBLISHED` in `universe.py`; the sentences are in
  `SOURCES.md`). One rescued species was left out and three trimmed by hand (`RESCUE_SKIP` and
  `RESCUE_ONLY`): the Little Bittern's three Ohio skins; the Socorro Dove's records of captive birds
  in the south-western United States; and the Eurasian Woodcock's and Eurasian Blackcap's records
  outside the places the checklist says they have reached.
- Places: 32,537 towns in 39 countries and territories.
