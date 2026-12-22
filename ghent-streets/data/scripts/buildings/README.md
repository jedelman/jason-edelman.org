# Ghent's buildings and plants, measured

What the parcel explorer (`explorer/`) and the 3D walk at street-smarts.jason-edelman.org/ghent/ draw: 893 buildings on
the explorer's district, and every tree, shrub and hedge the laser saw there.

## What is measured, what is read, what is drawn

- **Walls** stand on the City of Norfolk's building footprints.
- **Roofs** are measured on 872 of the 893: planes fitted to the points of the U.S. Geological Survey's airborne laser
  survey (3D Elevation Program, project VA_HamptonRoads_B23, flown February 19, 2024), squared to the building's axes.
- **Fronts** are read on 531, out of the 696 that aren't garages or sheds: storeys, the openings on each floor, porches,
  materials, colours and cornices, noted from the City assessor's street photo of the lot. Claude, an AI model, did the
  reading. Some of the photos date from 2007, some fronts are half hidden by trees, and there will be mistakes. The photos
  belong to the City and aren't here. Neither are the readings, because they're filed by lot number.
- **Everything else is drawn**: sides and backs, window sizes, fronts with no usable photo, garage doors.
- **Plants** are measured: position, height and spread. The flight was in winter, so crowns were bare; near-infrared
  photos from June 2025 (USDA NAIP) tell a living plant from a pole, a car or a wall.
- **The City's tree inventory** gives a tree its species and trunk where the survey finds a crown for it. Of its 2,085
  rows in the explorer's district, 728 have a crown of their own, 319 share one, 15 were moved with their neighbours
  (a whole group sat the same distance off), and 140 are too young for the survey to see and stay where the City has
  them. The other 883 are left out: 433 fall on a roof, 342 are stacked on one point, and 108 have no crown over them.
  A tree the inventory doesn't have (3,219) gets no species.

## The files

| Script | Makes | From |
|---|---|---|
| `union.py` | `union.json`, every footprint either model draws | `ghent.json`, street-smarts' `survey.json`, `splits.json` |
| `near.py` *tile out* | the laser points on or near a footprint; join the tiles as `near.npy` | a `.laz` tile, `union.json` |
| `roofs.py` `roofs.pkl` | roof planes and their pieces | `near.npy`, `union.json` |
| `records.py` `rec.pkl` | walls, floors, openings, porches, cornices, chimneys (`shell.py`, `facade.py`, `corners.py`) | `roofs.pkl`, the readings |
| `export.py` `rec.pkl all.json` | the compact records | `rec.pkl` |
| `publish.py` `all.json ghent.json out` | `explorer/data/buildings.json`, without lot numbers | `all.json` |
| `grid.py` *tile* `g/`*out* | half-metre grids of what stands on the ground | a `.laz` tile |
| `naip.py` | `naip/ghent_all.npz`, colour and near-infrared | USDA NAIP |
| `mosaic.py`, `trees.py` | `mosaic.npz`, `crowns.npz` | `g/`, `naip/`, `union.json` |
| `plants.py` | `plants_explorer.json` (published as `explorer/data/plants.json`) and `plants_survey.json` | the above |

Run them from an empty working folder. `paths.py` finds this repo; set `STREET_SMARTS` to that repo's folder if it isn't
beside this one, and `GHENT_READINGS` to the readings. Needs numpy, scipy, shapely, laspy, Pillow and scikit-image.
A rebuild gives the published records back for 892 of the 893. The other, a garage, has a roof that only an earlier
version of `roofs.py` resolved.

## A record

Lengths are in cm from the building's own origin and heights in cm above its ground, unless it says otherwise. Drawn by
`explorer/buildings.js`; `explorer/newbuild.js` makes records of the same form for new buildings.

| Key | Meaning |
|---|---|
| `o` | the origin, [x, y] in metres, the explorer's frame |
| `k` | 0 house, 1 apartments, 2 shop, 3 other, 4 garage or shed |
| `m` | 1: roof measured; 2: front read from a photo; 3: both |
| `b`, `fh`, `fl`, `H` | height of the ground floor, floor to floor, floors, eave |
| `n` | the way the front looks, degrees anticlockwise from east |
| `c` | colours: wall, upper wall, trim, roof, door, shutters or 0, awning or 0 |
| `g`, `sp` | wall materials below and above height `sp`: 0 brick, 1 painted brick, 2 siding, 3 shingle, 4 plain, 5 stone |
| `F` | roof faces, [kind, [x, y, z, …]]: 0 roof, 1 porch, 2 dormer, 3 flat, 4 soffit |
| `E` | roof edges, [x0, y0, z0, x1, y1, z1, kind]: 0 fascia, 1 flat coping, 2 small step |
| `W`, `J` | walls, [x0, y0, x1, y1, foot and top at each end, bay]; walls where one roof steps above another |
| `O` | openings, [x, y, direction, z, width, height, kind, flags]: 0 window, 1 small, 2 arched, 3 door, 4 door with sidelights, 5 double door, 6 shop window, 7 garage door, 8 open; flags 1 front, 2 drawn, 4 no shutters |
| `C`, `a` | chimneys, [x, y, width, depth, top], and their angle |
| `P` | porches: outline `u`, storeys `l`, posts `s` and `c`, rails `r` and `x`, skirts `e`; for galleries, deck heights `v` |
| `S`, `K`, `G` | steps; cornices, [x0, y0, x1, y1, z, up, kind, direction]; the ground floor's outline |
