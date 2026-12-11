# Norfolk, VA capital improvement plan: projects by year, FY2010 to FY2027

This is the project list from each year's adopted (FY2010 to FY2016: "approved") Capital Improvement Plan (CIP),
taken from the City of Norfolk's budget documents and combined into one long table so the projects can later be
tagged to places. The data is collected and cited only, with no analysis.

Collected 2026-12-03. Every source is an official City of Norfolk document on norfolk.gov or data.norfolk.gov. No
archive.org copies were needed.

In the repo, only the CSV, this README and `scripts/` are committed; `raw/`, `text/` and `work/` are gitignored.
`python3 data/capex/scripts/fetch.py` downloads the documents into `raw/` again, then `parse_old.py`, `parse_new.py`
and `build.py` rebuild the rest (they need `pdftotext`). The data.norfolk.gov downloads described below aren't refetched.

## Files

| Path | What it is |
|---|---|
| `norfolk_cip_projects_by_year.csv` | 1,457 rows: one row per project per fiscal year, FY2010 to FY2027 |
| `raw/FY2010_…FY2016_Approved_Budget_Book_full.pdf` | Full approved budget books from the norfolk.gov Archive Center (the CIP is one section inside each) |
| `raw/FY20xx_*CIP.pdf` | The "Capital Improvement Plan" section PDFs for FY2017 to FY2027, from norfolk.gov DocumentCenter |
| `raw/FY20xx_*Ordinances.pdf`, `raw/FY2019_CIP_Transmittal_Ordinance.pdf` | The adopted-budget ordinance sections for FY2017 to FY2027. Downloaded for reference but **not parsed**. The FY2017, FY2020 and FY2023 files are scanned images with no text layer. |
| `raw/socrata_<id>.csv` | Full downloads of the five data.norfolk.gov CIP project datasets (see "Tagging aids" below) |
| `text/*.txt` | `pdftotext -layout` output for every PDF (pages separated by form feeds) |
| `work/fyYYYY.json` | The parser's output for each year: rows, subtotals, totals and issues found |
| `work/checks.json` | The total checks behind the table below |
| `scripts/` | The extraction code: `parse_old.py` for FY2010 to FY2024, `parse_new.py` for FY2025 to FY2027, `build.py` for the CSV and the checks |

## CSV columns

| Column | Meaning |
|---|---|
| `fiscal_year` | The budget's fiscal year (FY2026 = July 1, 2025 to June 30, 2026) |
| `fund` | `general capital`, `parking`, `storm water`, `wastewater`, `water`, `other (waste management)`, `other (maritime facility)`. How it was derived is under "Fund" below. |
| `category_as_published` | The section heading the project sits under in the summary table, verbatim (the FY2024 headings are in capitals) |
| `project_name` | Verbatim from the summary table (Uses of Funds, or the CIP Summary from FY2025 on) |
| `approved_amount` | The adopted (approved) appropriation for that fiscal year, in dollars. `0` means the project appears with $0 or "-" for the year. Blank means the document shows "TBD". |
| `five_year_amount` | The five-year total the document gives (the adopted year plus four planned years) |
| `location_text` | Verbatim location. FY2010 to FY2024: the "Property Address" field on the project's detail page. FY2025 to FY2027: the text under "Location:" on the detail page. Blank where the document's field is blank. |
| `source_url` | The document the row comes from |
| `source_page` | The PDF page (in the file at `source_url`) of the summary-table line the amount was read from |
| `wards`, `superwards` | FY2025 to FY2027 only: the "Wards:" and "Superwards:" values on the detail page, verbatim. They are not in the documents before FY2025. |
| `department` | Department on the detail page (FY2025 to FY2027: "Department - Program") |
| `account_or_unit_no` | FY2010 to FY2024: the detail page's "Account #" (e.g. `4000 10 3041`). FY2027: "Project Unit #". Neither appears in FY2025 or FY2026. |
| `detail_page` | PDF page of the project's own description page, which has the description, location and financial summary |
| `table` | `Uses of Funds`; `Five-Year Plan Summary only` (projects listed only in the five-year table, with $0 in the adopted year: FY2010 to FY2018, where Uses of Funds lists only funded and TBD projects); or `Capital Improvement Plan Summary` (FY2025 on) |
| `note` | Flags: TBD amounts, the program line under a project (FY2024), "appropriations to date" (FY2025 on), and one-off issues listed below |

## Coverage and total checks, by year

Every year from FY2010 to FY2027 was found and extracted. For each year, `approved_amount` was summed and compared
with the total the document itself states. FY2010 to FY2024 use the "Total Capital Improvement (Plan)" line at the end
of the CIP Uses of Funds table. FY2025 to FY2027 use the "Total" row of the Fund Summary table on the CIP
introduction page. `five_year_amount` was checked the same way, against the Five-Year Plan Summary's total row
(FY2010 to FY2024) or the Fund Summary's "Total" column (FY2025 to FY2027).

| FY | Source (official City of Norfolk) | Got it | Summary pages used (pdf) | Rows (funded / $0 / TBD) | Sum of approved_amount | Document's stated total | Diff | Sum of five_year_amount | Document five-year total | Diff |
|---|---|---|---|---|---|---|---|---|---|---|
| 2010 | https://www.norfolk.gov/ArchiveCenter/ViewFile/Item/238 | yes | 423-431 | 89 (79 / 8 / 2) | 160,393,568 | 160,393,568 (Total Capital Improvement, pdf p.426) | 0 | 551,576,164 | 551,576,164 | 0 |
| 2011 | https://www.norfolk.gov/ArchiveCenter/ViewFile/Item/237 | yes | 445-453 | 100 (76 / 22 / 2) | 170,066,919 | 170,066,919 (Total Capital Improvement, pdf p.448) | 0 | 630,519,805 | 640,519,805 | -10,000,000 (see FY2011 note) |
| 2012 | https://www.norfolk.gov/ArchiveCenter/ViewFile/Item/242 | yes | 378-385 | 62 (54 / 8 / 0) | 151,640,300 | 151,640,300 (Total Capital Improvement, pdf p.380) | 0 | 502,851,300 | 502,851,300 | 0 |
| 2013 | https://www.norfolk.gov/ArchiveCenter/ViewFile/Item/1153 | yes | 429-438 | 69 (57 / 12 / 0) | 93,580,300 | 93,580,300 (Total Capital Improvement, pdf p.431) | 0 | 379,653,282 | 379,653,282 | 0 |
| 2014 | https://www.norfolk.gov/ArchiveCenter/ViewFile/Item/1155 | yes | 479-488 | 69 (57 / 12 / 0) | 129,290,582 | 129,290,582 (Total Capital Improvement, pdf p.481) | 0 | 436,326,982 | 436,326,982 | 0 |
| 2015 | https://www.norfolk.gov/ArchiveCenter/ViewFile/Item/1156 | yes | 521-529 | 60 (55 / 5 / 0) | 104,353,800 | 104,353,800 (Total Capital Improvement, pdf p.523) | 0 | 423,871,600 | 423,871,600 | 0 |
| 2016 | https://www.norfolk.gov/ArchiveCenter/ViewFile/Item/1157 | yes | 517-525 | 54 (50 / 4 / 0) | 155,505,200 | 155,505,200 (Total Capital Improvement, pdf p.519) | 0 | 399,194,000 | 399,194,000 | 0 |
| 2017 | https://www.norfolk.gov/DocumentCenter/View/25712 | yes | 13-20 | 50 (46 / 4 / 0) | 97,029,200 | 97,029,200 (Total Capital Improvement Plan, pdf p.15) | 0 | 357,969,000 | 357,969,000 | 0 |
| 2018 | https://www.norfolk.gov/DocumentCenter/View/30304 | yes | 13-20 | 57 (51 / 6 / 0) | 84,229,933 | 84,229,933 (Total Capital Improvement Plan, pdf p.16) | 0 | 409,313,000 | 409,313,000 | 0 |
| 2019 | https://www.norfolk.gov/DocumentCenter/View/37879 | yes | 13-21 | 57 (54 / 3 / 0) | 112,039,271 | 112,039,271 (Total Capital Improvement Plan, pdf p.15) | 0 | 525,526,304 | 525,526,304 | 0 |
| 2020 | https://www.norfolk.gov/DocumentCenter/View/50346 | yes | 13-22 | 72 (60 / 12 / 0) | 133,885,700 | 133,885,700 (Total Capital Improvement Plan, pdf p.16) | 0 | 623,175,620 | 623,175,620 | 0 |
| 2021 | https://www.norfolk.gov/DocumentCenter/View/61539/15-Capital-Improvement-Plan | yes | 13-23 | 94 (52 / 42 / 0) | 151,020,200 | 151,020,200 (Total Capital Improvement Plan, pdf p.16) | 0 | 717,156,000 | 717,156,000 | 0 |
| 2022 | https://www.norfolk.gov/DocumentCenter/View/66551/15-Capital-Improvement-Plan | yes | 13-23 | 88 (74 / 14 / 0) | 187,508,200 | 187,508,200 (Total Capital Improvement Plan, pdf p.16) | 0 | 724,844,000 | 724,844,000 | 0 |
| 2023 | https://www.norfolk.gov/DocumentCenter/View/71620/14-Capital-Improvement-Plan | yes | 13-25 | 105 (90 / 15 / 0) | 299,822,385 | 299,822,385 (Total Capital Improvement Plan, pdf p.17) | 0 | 1,061,203,185 | 1,061,203,185 (see FY2023 note) | 0 |
| 2024 | https://www.norfolk.gov/DocumentCenter/View/78199/15-Capital-Improvement-Plan | yes | 13-36 | 116 (100 / 16 / 0) | 395,613,169 | 395,613,169 (Total Capital Improvement Plan, pdf p.23) | 0 | 1,591,093,969 | 1,591,093,969 | 0 |
| 2025 | https://www.norfolk.gov/DocumentCenter/View/88672/14-Capital-Improvement-Plan | yes | 16-19 | 121 (93 / 28 / 0) | 285,272,220 | 285,272,220 (Fund Summary, pdf p.3) | 0 | 1,442,696,039 | 1,442,696,039 | 0 |
| 2026 | https://www.norfolk.gov/DocumentCenter/View/102269/14-Capital-Improvement-Plan | yes | 13-15 | 103 (85 / 18 / 0) | 260,207,613 | 260,207,613 (Fund Summary, pdf p.3) | 0 | 1,382,872,813 | 1,382,872,813 | 0 |
| 2027 | https://www.norfolk.gov/DocumentCenter/View/113999/14-Capital-Improvement-Plan | yes | 13-15 | 91 (60 / 31 / 0) | 352,215,093 | 352,215,093 (Fund Summary, pdf p.3) | 0 | 1,168,450,103 | 1,168,450,103 | 0 |

Other checks:

- **Subtotals (FY2010 to FY2024):** every "Subtotal <category>" line in Uses of Funds (9 to 13 a year) equals the sum
  of its extracted rows. No mismatches.
- **General capital (FY2010 to FY2018):** the sum of the `general capital` rows equals the document's "Total General
  Capital" line every year.
- **Funds (FY2025 to FY2027):** the sums by fund equal the Fund Summary rows for Parking, Storm Water, Wastewater and
  Water, and `general capital` equals the Fund Summary's "General Fund" plus "Norfolk Public Schools", in both the
  adopted-year and five-year columns.
- **Five-year table vs Uses of Funds (FY2010 to FY2024):** the adopted-year amount in the Five-Year Plan Summary
  agrees with Uses of Funds for every project matched by page number.
- **FY2026 ordinance:** FY2026 has 68 funded `general capital` rows, the same count as the 68 general capital projects
  in Ordinance 49,965 named in the brief. The ordinance itself was not parsed.
- **Against data.norfolk.gov:** FY2025: all 121 names and amounts match `6njp-hen5`. FY2026: 102 of 103 match
  `dpv9-3yq2`, and the totals are equal. The one difference is a name: the document's "Acquire Metal Detectors for
  NCSB Buildings" appears in the dataset as "Install Video Surveillance Systems in NCSB Facilities". FY2027: all 88
  distinct names and amounts match `6tqj-4az3`. FY2024: all 100 funded projects in `jbfz-2t3g` match, with the same
  total (395,613,169). FY2020: the `fumf-ph9r` "amount" field sums to 126,494,600, against 133,885,700 in the adopted
  document. Of the 46 names that match, 45 have the same amount. The dataset also has an `fy2020_proposed_amount`
  column. Its stage is unclear.

## Notes by year

- **FY2010 to FY2016** come from the full approved budget books. The CIP section's PDF page ranges are in
  `work/fyYYYY.json`. In FY2010 and FY2011, two projects each are shown as "TBD": Build South Anchor Branch Library
  and Construct New Environmental Action Center. Their `approved_amount` is blank.
- **FY2011:** the five-year total differs by $10,000,000 because of one row, "Other Government Advance (Light
  Rail)": $10,000,000 in FY2011, (10,000,000) in FY2012, and a row total of 0. The document's own column totals
  count the +$10M in FY2011 but leave the −$10M out of FY2012, so its five-year total (640,519,805) is $10M above
  the sum of the project rows' totals (630,519,805). The CSV carries the row's stated total of 0. The adopted-year
  total matches exactly. The row's five-year line has blank columns, so `note` holds its raw tokens.
- **FY2011:** the Maritime Fund Facility section has one project (Construct Cruise Terminal Pier Extension & Mooring
  Dolphin), with `fund` = `other (maritime facility)`.
- **FY2018 to FY2020:** Waste Management projects have `fund` = `other (waste management)`.
- **FY2019 to FY2024:** Uses of Funds has a Fund column. Its codes are defined in the FY2021 to FY2024 Reader's Guides: CP = General
  Fund (general capital), PF = Parking Facilities, SW = Storm Water Utility, SF = Wastewater Utility, WF = Water
  Utility, WM = Waste Management. In these years the headings are policy areas, so a heading such as "Neighborhood
  Development" can hold storm water, wastewater and water projects. Use `fund`, not the heading, for the fund.
- **FY2019 to FY2024:** Uses of Funds also lists projects with $0 in the adopted year. The FY2019 footnote reads:
  "Projects with zero funding in FY 2019 are included in the CIP - Uses of Funds because they have planned funding
  after FY 2019." There are 3 to 16 such rows a year, except FY2021, which has 42; its footnote adds: "Many of these
  projects were delayed as a result of the COVID-19 pandemic."
- **FY2023:** in this PDF, the page numbers printed in the Uses of Funds table are 2 lower than the detail pages'
  own footers, so detail pages were matched by title. All 105 were confirmed. In the Five-Year Plan Summary's total
  row, the PDF text layer runs the last two cells together ("118,165,2001061,203,185"). The five-year figure
  (1,061,203,185) equals the sum of the row's own year columns. The FY2023 five-year table also has one garbled name
  in the text layer. The project name in the CSV comes from Uses of Funds, which is clean.
- **FY2024:** each project has a program line under it (e.g. "Traffic Engineering"). It is kept in `note` as
  `program: …`. Page numbers of 1,000 and up are printed with a comma ("1,000"), which the parser handles.
- **FY2025:** the PDF's Calibri font maps its ligature glyphs to the wrong characters ("ti" comes out as "fi",
  "Pretty" as "Prefty", "Outfall" as "Ouffall"). Names and locations were rebuilt glyph by glyph
  (`scripts/glyphs.py`). All 121 rebuilt names match the data.norfolk.gov FY2025 dataset exactly.
- **FY2026:** the summary pages drop the "ti" and "tt" ligatures (cid 415 and 425, e.g. "Proper es",
  "Pre y Lake"). They were restored as "ti" and "tt".
- **FY2027:** two projects are split across funds in the summary table, one row per fund: "Redevelop MacArthur Mall
  Site" (3 rows: general capital, wastewater, water) and "Construct Coastal Storm Risk Management Project" (2 rows:
  general capital, storm water).
  That is why there are 91 rows for 88 detail pages.

## Comparability across years (facts about the source, not adjustments)

- `approved_amount` is the appropriation printed in the adopted or approved budget document for that year. Amendments
  during the year, supplemental appropriations and actual spending are not in these documents. The "Annual
  Expenditures" dataset on data.norfolk.gov (`mdwe-dquf`) covers only FY2025 to FY2027 and has no capital projects
  fund. Its fund list is the General Fund, the enterprise and internal service funds, and a few special revenue funds.
- The headings changed over time:
  - FY2010 to FY2012: Education, Transportation, Economic Development, Cultural Facilities, Neighborhood Development,
    Public Buildings, Parks & Recreation Facilities, General & Other, plus utility and parking sections.
  - FY2013 to FY2018: priority areas (Accessibility, Mobility and Connectivity; Economic Vitality and Workforce
    Development; Environmental Sustainability; Lifelong Learning; Safe, Healthy and Inclusive Communities;
    Well-Managed Government), plus utility and parking sections.
  - FY2019 to FY2024: policy areas again (Education, Transportation, …, General & Other), with a Fund column.
  - FY2025 to FY2027: departments (Public Works, Transportation, Storm Water Management, Utilities - Water Fund, and
    so on).
- **Fund.** FY2010 to FY2018: projects above the "Total General Capital" line are `general capital`; the rest take
  their section heading (Parking Facilities, Storm Water Utility, Wastewater Utility, Water Utility, Maritime Fund
  Facility, Waste Management). FY2019 to FY2024: the Fund column. FY2025 to FY2027: the department heading
  ("Parking Facilities Fund", "Storm Water Management", "Utilities - Wastewater Fund", "Utilities - Water Fund").
  Everything else, including Norfolk Public Schools, is `general capital`. From FY2025 on, the Fund Summary shows
  Norfolk Public Schools as its own line, separate from the General Fund.
- Project names drift from year to year: "Improve Neighborhood Streets-Major" becomes "Improve Neighborhood Streets -
  Major" and later "Improve Neighborhood Streets". The last four digits of `account_or_unit_no` stay stable across
  years for recurring projects; the middle "department" digits change (e.g. Enhance Signals and Intersections is
  `4000 10 3041` from FY2010 to FY2019 and `4000 45 3041` from FY2020 to FY2024). That may help link the same project
  across years.

## Tagging aids (for assigning projects to places)

1. **`location_text` coverage.** "Citywide/various" counts rows whose location text matches city-wide, various,
   systemwide, all schools, all wards, or multiple. Many programs are city-wide every year (street lights, bridges,
   signals, neighborhood streets, storm water quality, water pipelines, school maintenance).

   | FY | Rows | location_text non-blank | of which citywide/various | wards field filled |
   |---|---|---|---|---|
   | 2010 | 89 | 87 | 41 | not in document |
   | 2011 | 100 | 99 | 44 | not in document |
   | 2012 | 62 | 54 | 34 | not in document |
   | 2013 | 69 | 69 | 45 | not in document |
   | 2014 | 69 | 69 | 39 | not in document |
   | 2015 | 60 | 60 | 37 | not in document |
   | 2016 | 54 | 48 | 37 | not in document |
   | 2017 | 50 | 50 | 40 | not in document |
   | 2018 | 57 | 57 | 39 | not in document |
   | 2019 | 57 | 57 | 37 | not in document |
   | 2020 | 72 | 72 | 39 | not in document |
   | 2021 | 94 | 65 | 31 | not in document |
   | 2022 | 88 | 74 | 32 | not in document |
   | 2023 | 105 | 60 | 30 | not in document |
   | 2024 | 116 | 54 | 29 | not in document |
   | 2025 | 121 | 121 | 37 | 117 |
   | 2026 | 103 | 103 | 31 | 92 |
   | 2027 | 91 | 91 | 28 | 88 |

   The blanks in FY2021 to FY2024 are blank "Property Address" fields in the documents themselves (spot-checked),
   not extraction misses.
2. **Detail pages name streets and neighborhoods in their descriptions** even when "Property Address" says
   "Citywide" or is blank. For example, FY2021 "Improve Colonial Avenue for Pedestrians" has a blank address field,
   and its description reads "along Colonial Avenue between W 27th Street and Princess Anne Road". The descriptions
   were not extracted into the CSV. `detail_page` points to each one, and `text/*.txt` holds the full text.
3. **Ward and superward fields** are in the FY2025 to FY2027 detail pages, carried into `wards` and `superwards`.
   City-wide projects list all wards (1, 2, 3, 4, 5) and both superwards (6, 7). The ward map is at
   https://www.norfolk.gov/544/Ward-Map-PDF (not downloaded).
4. **Geotagged CIP datasets on data.norfolk.gov: five years, not three.** All five are downloaded to `raw/`. Each has
   project name, location text, ward, latitude and longitude:
   - `fumf-ph9r` FY20: 137 rows (subprojects), 104 with coordinates. It also has a superward field.
   - `jbfz-2t3g` FY24: 155 rows (subprojects), 110 with coordinates.
   - `6njp-hen5` FY2025: 121 rows, 76 with coordinates.
   - **`dpv9-3yq2` FY2026: 103 rows, 64 with coordinates (not in the brief's list).**
   - **`6tqj-4az3` FY2027: 93 rows, 54 with coordinates (not in the brief's list).**

   The FY20 and FY24 sets break master projects into subprojects with their own locations, e.g. individual
   intersections or parks. They are finer-grained than the budget book.
5. **Dashboards and maps on the City's sites** (listed only; not data downloads): the data.norfolk.gov stories "CIP
   Projects FY 2025 Dashboard" (`ecg3-ir8x`), "FY 2026" (`ube4-bshq`) and "FY 2027" (`fcqi-ikxp`); "Capital
   Improvement Plan (CIP) Dashboard - FY24" (`nxiy-8fn7`, a link entry); and a Power BI "Capital Improvement Plan
   Dashboard" embedded at https://www.norfolk.gov/4895/Capital-Improvement-Plan-Dashboard. No official map or dataset
   of CIP project locations was found for years before FY20.
6. **Named-place projects.** Many project names carry the place themselves: "Improve Chesapeake Boulevard Drainage"
   (FY2023 to FY2027), "Provide funds to demolish Military Circle Mall" (FY2024), "Restore Medians & Improve Sidewalks
   in W. Ghent" (FY2010, five-year table only), "Improve Downtown Corridor Streetscaping", "Implement Wards Corner
   Neighborhood Plan", and so on.

## Not covered

- **FY2006 to FY2009:** the norfolk.gov archive (https://www.norfolk.gov/Archive.aspx?AMID=95) also lists FY2009
  (ADID 239), FY2008 (240), FY2007 (241) and FY2006 (243) budget books. They were not downloaded or extracted.
- **The ordinances** in `raw/` were not parsed. They are the legal appropriation and may differ in detail (e.g. in
  how projects are grouped) from the summary tables used here.
- **Detail-page descriptions and the planned-year amounts** (FY+1 to FY+4) are not in the CSV. The planned-year
  amounts are in the summary tables, and `work/fyYYYY.json` holds the parsed lines.

## Reproduce

```
python3 -I scripts/parse_old.py 2010 2011 … 2024
python3 -I scripts/parse_new.py 2025 2026 2027
python3 -I scripts/build.py
```

The scripts expect the PDFs in `raw/` and use `pdftotext` (poppler) and `pdfplumber`. The paths are set in
`scripts/common.py`.
