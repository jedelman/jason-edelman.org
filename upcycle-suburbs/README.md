# Upcycle the Suburbs

Jason, 2026-12-02: "getting econometrics on turning subdevelopments into high density walkable neighborhoods. Ghent
streets was a warmup." It grew out of the Hampton Roads transit model's finding, in his words: "Shorter trips not
faster transit."

Not yet published on jason-edelman.org: this folder isn't in `scripts/build.mjs`, and nothing here is public copy
until Jason has read it.

## The direction (Jason, 2026-12-03)

"It's _mostly_ about shops and jobs. When I say "dense" I'm referring to Jane Jacobs' "dense mixture of uses" not
just to housing density. We should ask about what proportion of the tax bill streets cost compared to other items -
schools, police, fire, libraries. And Marohn - the guy who advanced the linear street feet argument - makes the
argument from utilities upkeep per linear street foot, not just road surface. Tax base and housing matter because
they affect equity, but keep in mind this is a qualitative as well as a quantitative argument."

## Study 1: what's a walk away (Norfolk, draft)

Every home in Norfolk, the walk along its streets to the nearest cluster of shops, the jobs within a half-mile walk,
Jacobs's four conditions, the tax bill by function, the sewer mains per home, and value per acre, by civic league,
grouped by the median year built of each league's single-family houses. Page: `study-1/index.html` (reads
`leagues.json`, `mixture.json` and four map rasters).

| Era | Homes | Median walk to shops | Within ¼-mile walk | Jobs within ½-mile walk | Sewer main per home | Value per acre |
|---|---|---|---|---|---|---|
| before 1930 | 12,943 | 983 ft | 67% | 1,426 | 29 ft | $2.44M |
| 1946–70 | 51,891 | 1,881 ft | 33% | 164 | 41 ft | $1.26M |

- **Shops.** Postwar homes walk about twice as far to shops, and the gap holds within rings of distance from downtown
  (0–2 mi: 932 vs 2,321 ft; 2–3 mi: 1,228 vs 1,941 ft). It holds with 1, 5 or 20 shop jobs as the cluster threshold.
- **Jobs.** At 2–3 miles out, jobs within a half-mile walk are about equal (543 vs 591): the jobs gap is mostly
  location; the shops gap is form.
- **Jacobs's conditions.** Postwar leagues are last or next to last on all four (jobs per 100 residents 23 vs 75;
  intersections per sq mi 148 vs 237; middle half of building years 12 vs 42 years; residents and jobs per acre 10.7
  vs 21.4). The walk bends about the same (1.70 vs 1.64 times the straight line); 68% of postwar parcel land is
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

## Data

```
pip install shapely pandas numpy pyproj pillow scipy
python3 data/scripts/fetch_norfolk.py     # raw layers into data/raw/ (gitignored); no owner names kept
python3 data/scripts/analyze_norfolk.py   # data/output/norfolk_leagues.csv, norfolk_city_checks.json
python3 data/scripts/build_study1.py      # study-1/leagues.json, map-light.png, map-dark.png
python3 data/scripts/tax_bill.py          # data/output/norfolk_tax_bill.json (figures typed from the FY2026 budget)
python3 data/scripts/analyze_mixture.py   # walk graph, LODES jobs, ACS cars: norfolk_mixture.csv, *_eras.json
python3 data/scripts/analyze_pipes.py     # sewer mains per home, priced: norfolk_pipes.csv, *_eras.json
python3 data/scripts/build_walk.py        # study-1/walk-light.png, walk-dark.png, mixture.json
```

Checks: the assessor repeats an account's value on every building card, so values are taken once per account
(1,036 multi-card accounts). Taxable total $28.99B, 98.7% of the assessor's certified 2025 land book of
$29,366,711,600. Tax at $1.23 per $100 (FY2026 ordinance). Street upkeep at $16,907 per lane-mile, collectors and
local streets, proposed FY2027 (CTB, May 2026), two moving lanes per local street: that is the state's payment to
the city, not the full cost. Walk graph: 5 unsplit T-junctions joined; homes snapped to the main network (median snap
224 ft). LODES 2023 total 130,869 jobs, 22,015 in retail or accommodation and food service.

## Research notes

- `research/literature.md`: the causal literature (upzoning, walkability premiums, fiscal productivity, density and
  driving), with what's been re-checked at source.
- `research/virginia-law.md`: state law 2023–2026, HOAs, local single-family zoning, street connectivity.
- `research/marohn-and-costs.md`: Marohn's per-foot argument in his own words, and Hampton Roads unit costs.

## Possible next studies (Jason's call)

1. The zoning: what each district allows by right; where a corner shop, accessory unit or lot split is legal.
2. Prices: hedonic model on Norfolk's 19,620 recorded sales since 2020, pricing a shorter walk to shops.
3. The whole pipe: water mains and storm drains (not on the public map server), and current unit costs.
4. The conversion: a per-lot pro forma for corner shops, ADUs and lot splits (§ 15.2-2286.2).
5. Virginia Beach and Chesapeake, where the subdivision is the city.
6. The qualitative side: how Jason wants it to come in.
