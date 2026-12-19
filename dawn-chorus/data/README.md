# Dawn Chorus: how the map and the bird lists are built

The files in `js/geo/` are generated. These scripts make them from public datasets. Nothing here runs
when the game is played: the game only reads `js/geo/`, and it sends nothing anywhere.

Built 2026-12-19. `SOURCES.md` says what each dataset is, its licence, and what the game does and does
not take from it.

## What to download (into one `raw/` folder)

| Into | From |
|---|---|
| `raw/eco3/` | CEC Level III ecoregions shapefile: `https://dmap-prod-oms-edc.s3.us-east-1.amazonaws.com/ORD/Ecoregions/cec_na/NA_CEC_Eco_Level3.zip` (EPA's copy; unzip) |
| `raw/aos.csv` | AOS checklist: `https://checklist.americanornithology.org/taxa.csv?type=charset%3Dutf-8%3Bsubspecies%3Dno%3B` |
| `raw/avonet/*.csv` | AVONET workbook: `https://ndownloader.figshare.com/files/34480856`, then `python3 avonet_sheets.py <workbook> raw/avonet` |
| `raw/nest.csv` | Nest traits: `https://zenodo.org/api/records/10128906/files/NestTrait_v2.csv/content` |
| `raw/amniote/` | Amniote life-history database: `https://ndownloader.figshare.com/files/8067269` (unzip) |
| `raw/song/friis2022.csv` | Passerine song frequencies: `https://zenodo.org/api/records/6478283/files/Dryad_Dataset.csv/content` |
| `raw/cities1000/`, `raw/admin1/` | GeoNames: `https://download.geonames.org/export/dump/cities1000.zip` (unzip) and `admin1CodesASCII.txt` |

## Steps

    python3 eco_raster.py raw/eco3/NA_CEC_Eco_Level3 out/eco.json   # needs pyshp, Pillow, numpy
    python3 gbif_cells.py out/eco.json raw/cells 4 6                # June lists, one request per square
    python3 gbif_cells.py out/eco.json raw/cells01 4 1 raw/cells    # January lists, for squares with 30+ June records
    python3 universe.py raw out/eco.json out                        # names, traits, classes
    python3 pack.py raw out ../js/geo                               # the shipped modules

`gbif_cells.py` can be stopped and run again: it skips squares it already has. The two fetches make
about 5,900 requests to the GBIF occurrence API (3,570 and 2,338), four at a time. `universe.py` looks up each species key once and caches the names in
`raw/gbif_names.json`.

## What each step does

**`eco_raster.py`** draws the 181 Level III regions (Lambert azimuthal equal-area, as shipped) and
samples them at the centre of every quarter-degree cell from 170 to 50 degrees west and 14 to 84
degrees north: 480 by 280 cells, of which 48,427 are land.

**`gbif_cells.py`** asks GBIF, for each one-degree square holding any land, how many records each
bird species has there in one month. The filters: class Aves (`taxonKey=212`), human observations,
present, 2005 to 2026, and only records licensed CC BY 4.0 or CC0. It keeps counts per species, not
records.

**`universe.py`** keeps a square's list when it has at least 30 June records, and keeps a species on
it when it has at least 2 records and at least 0.03% of the square's records. It joins each species
to the AOS checklist (English name, and the flags for introduced, non-breeding and accidental), to
AVONET (body mass, bill, leg, wing and tail lengths, habitat, diet, lifestyle), to the nest-trait
table (site and structure), to the Amniote database (clutch size and broods per year; where a species
has none, the median of its family, flagged) and to the song table (peak frequency and duration,
passerines only). It fits song pitch to body mass over the passerines that have both, for the birds
with no measured song. A species with no AVONET row or no English name is dropped (7 were).

A species counts as staying the winter in a square when its share of that square's January records
is at least a quarter of its share of the June records (with at least 2 January records, in a square
with at least 30). AVONET's own migration column was tried first and put the Purple Martin and the
Rufous Hummingbird down as sedentary, so it is used only where a square has no January list.

**`pack.py`** writes `world.js` (the raster, run-length coded), `birds.js` (one row per species),
`cells<band>.js` (the lists, one file per ten degrees of latitude, loaded when a place is chosen),
`bands.js` and `places.js` (29,151 towns of 1,000 people or more in Canada, the United States and
Mexico that fall on mapped land). A square whose own list has fewer than 10 species borrows the list
of the nearest square within 6 degrees that has one, preferring one in the same Level I region, and
says so.

## Numbers from the 2026-12-19 build

- 3,570 one-degree squares hold land; 2,282 have their own list and 1,288 borrow one.
- 1,204 species, in 104 families. The median list has 112 species and the longest 270.
- Nest site and structure for 1,158 species. Clutch size measured for 1,087, and taken from the
  family for 117. Song pitch measured for 156; the rest are scaled from body mass.
- 822 squares with a June list have no January list.
- The shipped files come to about 1.4 MB, of which the place names are 0.8 MB.
