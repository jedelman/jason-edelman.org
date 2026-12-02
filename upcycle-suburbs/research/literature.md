# The causal literature, mapped for Upcycle the Suburbs

Gathered by a research agent on 2026-12-02, each finding with the URL and a verbatim quote it fetched. **✓ =
re-read at the source by Claude the same day.** Design tags: DiD difference-in-differences, SC synthetic control, RD
boundary discontinuity, IV instrumental variable, FE panel fixed effects, XS cross-section, MA meta-analysis, SIM
simulation, ADV advocacy or descriptive.

## 1. Upzoning and lot-size reform → supply and prices

- ✓ **Auckland, Greenaway-McGrevy & Phillips 2023, *J. Urban Econ.* (DiD):** "21,808 additional dwellings were
  permitted over the five years following the zoning reform, corresponding to approximately 4.11% of the dwelling
  stock of the Auckland region." https://cowles.yale.edu/sites/default/files/2024-02/p1863.pdf
  - Greenaway-McGrevy 2025 (SC, city level): "approximately doubled new dwelling permits per capita within five
    years." Rents (SC, working paper): "approximately 28% higher under the counterfactual."
- **Stacy et al. 2023, *Urban Studies* (FE, 1,136 cities):** "0.8% increase in housing supply within three to nine
  years", mostly "at the higher end of the rent price distribution."
- **Kulka, Sood & Chiumenti 2023 (RD, Greater Boston):** relaxing density limits "such as minimum lot size… is most
  effective at increasing housing supply."
- **Null: Freemark 2020, *Urban Affairs Review* (DiD, Chicago transit-area upzoning):** "no perceptible uptick in new
  housing-unit permitting" in five years; land prices rose.
- **Houston (Hamilton 2023, Mercatus, DiD on the 2013 extension):** "no measurable effect on land values"; "tens of
  thousands of small-lot, single-family houses have been built." No causal supply estimate exists for Houston. The
  paper's abstract and text disagree on the 1998 minimum (1,400 vs 3,500 sq ft by right).
- **Minneapolis 2040 (Gu & Munro 2025, SC):** rents "17.5-34% lower" than counterfactual, "not the result of new
  housing supply, but… likely due to weakened housing demand." Minneapolis Fed, Oct 2026: 317 plex units in
  2020–25, "just 2 percent" of multifamily permits.
- **Portland RIP (city, ADV):** "over 1,400 ADU and middle housing units" Aug 2021–Jun 2024. **SB 9 (Terner, ADV):**
  "limited so far." **California ADUs (Furman, descriptive):** about 13% of Bay Area permits; no causal estimate.

*Reading:* citywide reform with real land demand (Auckland) produces housing; localized or plex-only reform often
produces a trickle. Open: does lot-size or plex reform produce anything in car-oriented suburbs where rents don't
cover new construction? Houston is the nearest analogue and lacks a causal estimate.

## 2. Walkability price premium

- **Cortright 2009 (XS hedonic, 90,000+ sales, 15 metros):** each Walk Score point "associated with between a $700
  and $3,000 increase in home values" (APA's summary misquotes $500).
- **Leinberger & Alfonzo 2012, Brookings (XS, 61 DC places, income control only):** one walkability step "commands
  $301.76 per month more in residential rents"; the authors concede income "served as a proxy for other factors."
- **Pivo & Fisher 2010 (XS, commercial):** "a 10 point increase in walkability increases property values by 1 to 9
  percent." **Hamilton & Dourado 2018 (XS, zip codes):** "0.14 percent" per Walk Score point.

*Reading:* consistent sign, nothing well identified; no repeat-sales, DiD or IV estimate found. Open: does
retrofitting walkability into a subdivision create value, or does the premium reflect the scarcity of old central
walkable places? Norfolk's 19,620 sales since 2020 could test part of this.

## 3. Fiscal productivity of land-use patterns

- **Halifax 2013 (SIM):** the widely cited "$3.1 billion" saving includes private costs (peak trip time alone
  −$1.17B); the municipal-only net is "$715 million for Scenario B", and the denser scenario yields "$203 million
  less" tax. Advocacy totals often blend these.
- **Smart Growth America, *Building Better Budgets* 2013 (ADV, 17 studies):** "saves an average of 38 percent on
  upfront costs"; "10 times more tax revenue" per acre.
- **Urban3 (ADV):** Asheville Walmart "about $6,500 an acre" vs "$634,000 downtown an acre"; no independent audit
  found.
- **Peer-reviewed:** Hortas-Rico & Solé-Ollé 2010 (XS, Spain, abstract only): low density "lead[s] to greater
  provision costs"; Mattson 2021 (XS, 1,102 US cities): density "negatively associated with per capita municipal
  expenditures", police excepted; Ahlfeldt & Pietrostefani 2019 (MA): elasticity 0.17 for service costs, "better
  interpreted as associations."
- **Pipes, Speir & Stephenson 2002 *JAPA* (SIM; agent could read only the 2000 dissertation):** water and sewer
  $242.34 a year per dwelling on quarter-acre lots vs $477.55 on one-acre lots; "Lot size is found to have the most
  pronounced effect."
- No peer-reviewed study of lane-miles per household as a liability was found.

*Reading:* matches Study 1. Cost per home falls with smaller lots, but per-acre revenue metrics flatter dense land
and advocacy totals mix in private costs. Open: how much does infill on built networks lower long-run replacement
liability per household?

## 4. Density, mixed use → driving

- **Ewing & Cervero 2010, *JAPA* (MA):** VMT elasticities: population density −0.04, land-use mix −0.09,
  intersection density −0.12, job access by auto −0.20, distance to downtown −0.22. Only 1 of 9 density studies
  controlled for self-selection.
- **Stevens 2017, *JAPA* (meta-regression):** "Compact development features do not appear to have much influence on
  driving." Ewing & Cervero's 2017 reply shows Stevens's own corrected elasticities are larger than theirs (density
  −0.22, distance to downtown −0.63): a dispute over meaning, not size.
- ✓ **Duranton & Turner 2018, *JUE* (IV on geology + sorting model):** "the elasticity of vehicle kilometers
  traveled (vkt) with respect to this measure of density is between -7% and -10%", density measured within 10 km of
  where a driver lives, and "sensitive to the scale at which we measure density." Moving the lowest-density decile
  to top-decile density, "an 867 fold increase", gives "about a 5% decrease in aggregate driving" (43% for that
  decile). "Urban density appears to have a small causal effect on driving."
  https://economics.brown.edu/sites/g/files/dprerj726/files/news/Duranton_Turner_unp_2017.pdf
- Cao, Mokhtarian & Handy 2009 (review of 38): built environment effects survive self-selection controls, but
  "the practical importance… was seldom assessed."
- Leinberger & Alfonzo 2012 (XS): walkable places spend about 12% of income on transport and 30% on housing,
  against 15% and 18% elsewhere: housing plus transport costs *more* in walkable places in that sample.

*Reading (Claude):* the uncomfortable one for this project. At −0.08, doubling a subdivision's density alone cuts
its residents' driving about 5% (2^−0.082). What moves driving is density and jobs within about 10 km, that is,
where the subdivision sits in the region. "Shorter trips not faster transit" (Jason, 12-02) survives, but shorter
trips come from jobs and shops arriving near homes at the 10 km scale, not from houses packed closer together.
