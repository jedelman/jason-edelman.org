# Upcycle the Suburbs

Jason, 2026-12-02: "getting econometrics on turning subdevelopments into high density walkable neighborhoods. Ghent
streets was a warmup." It grew out of the Hampton Roads transit model's finding, in his words: "Shorter trips not
faster transit."

Not yet published on jason-edelman.org: this folder isn't in `scripts/build.mjs`, and nothing here is public copy
until Jason has read it.

## Study 1: what an acre gives, what it asks (Norfolk, draft)

Every parcel's 2025 assessment, every street, sidewalk and 2020 census block in Norfolk, by civic league, grouped by
the median year built of each league's single-family houses. Page: `study-1/index.html` (reads `leagues.json` and the
two map rasters).

| Era | Homes (share of city) | Value per parcel acre | Land / buildings | Local street per home | Street upkeep / tax per home |
|---|---|---|---|---|---|
| before 1930 | 12,943 (13%) | $2.44M | $0.63M / $1.80M | 24 ft | $151 / $3,373 |
| 1946–70 | 51,891 (51%) | $1.26M | $0.38M / $0.88M | 33 ft | $213 / $3,056 |

- Postwar subdivisions hold half of Norfolk's homes and 58% of its neighborhood parcel land, and yield half the
  taxable value per acre. About 79% of the gap is buildings, not land.
- Holding distance to downtown roughly fixed, the gap shrinks (1.8× within 2 miles, 1.3× at 2–3) but holds.
- On street upkeep alone the subdivisions pay their way easily (7% of the tax bill at the state's rate).
- It's a cross-section: era stands in for form and also carries location, house size and Norfolk's history of who
  could buy where. Separating those is the econometric work ahead.

## Data

```
pip install shapely pandas numpy pyproj pillow
python3 data/scripts/fetch_norfolk.py     # raw layers into data/raw/ (gitignored); no owner names kept
python3 data/scripts/analyze_norfolk.py   # data/output/norfolk_leagues.csv, norfolk_city_checks.json
python3 data/scripts/build_study1.py      # study-1/leagues.json, map-light.png, map-dark.png
```

Checks: the assessor repeats an account's value on every building card, so values are taken once per account
(1,036 multi-card accounts). Taxable total $28.99B, 98.7% of the assessor's certified 2025 land book of
$29,366,711,600. Tax at $1.23 per $100 (FY2026 ordinance). Street upkeep at $16,907 per lane-mile, collectors and
local streets, proposed FY2027 (CTB, May 2026), two moving lanes per local street: that is the state's payment to
the city, not the full cost.

## Research notes

- `research/literature.md`: the causal literature (upzoning, walkability premiums, fiscal productivity, density and
  driving), with what's been re-checked at source.
- `research/virginia-law.md`: state law 2023–2026, HOAs, local single-family zoning, street connectivity.

## Possible next studies (Jason's call)

1. Prices: hedonic model on Norfolk's 19,620 recorded sales since 2020, with location controls.
2. Before and after: Norfolk's by-right ADUs (Ordinance 50114, September 2025) and the state ADU law (July 2027).
3. The conversion: a per-lot pro forma for ADUs, lot splits (the 3,000 sq ft district now required by § 15.2-2286.2)
   and corner shops.
4. Virginia Beach and Chesapeake, where the subdivision is the city.
5. Where the subdivisions sit: jobs and shops within 10 km, which the literature says moves driving more than density.
