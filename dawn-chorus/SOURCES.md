# Dawn Chorus: where the natural history comes from

Every sentence in `js/life.js`, and every `fact` line in `js/data.js`, was written on 2026-12-19 from a page
read that day. The words are ours; the facts are theirs. Where two sources disagreed, or a claim could not be
found in either, the claim was cut or softened and is listed below.

The same day the game itself was checked against the sources: its rules against published studies, and its
songs against recordings. Those two checks are the sections "The rules against the evidence" and "The songs".

## Sources

| Source | What it is | Used for |
|---|---|---|
| [Audubon Field Guide](https://www.audubon.org/field-guide) | Species accounts adapted from Kenn Kaufman, *Lives of North American Birds* (1996), with IUCN status | 29 of the 30 birds, plus the brown-headed cowbird and Canada goose |
| [Animal Diversity Web](https://animaldiversity.org/) | Species accounts from the University of Michigan Museum of Zoology | 29 of the 30 birds (the Carolina chickadee account there is a stub and was not used) |
| [Audubon: How to Build a Bluebird Nest Box](https://www.audubon.org/news/how-build-bluebird-nest-box) | Article | Why bluebirds declined (cavities, fence posts, cold winters, competition) |
| [American Bird Conservancy: Keep Cats Indoors](https://abcbirds.org/solutions/keep-cats-indoors/) | Advocacy page | The estimate of birds killed by cats |
| [U.S. Fish & Wildlife Service: Administrative Flyways](https://www.fws.gov/partner/migratory-bird-program-administrative-flyways) | Agency page | The four flyways |
| [Birds of the World](https://birdsoftheworld.org/), Cornell Lab of Ornithology | The introduction to each species account, which is open to read; each has its own authors and DOI | The "From study" line for 29 of the 30 birds, and clutch and brood numbers |
| [NestWatch: All About Birdhouses](https://nestwatch.org/learn/all-about-birdhouses/), Cornell Lab of Ornithology | Nest box guidance, by species | Which birds fit which box, where a box should stand, how starlings and house sparrows are kept out |
| [Macaulay Library](https://www.macaulaylibrary.org/), Cornell Lab of Ornithology | The recording Birds of the World features for each species | Measuring pitch and timing for the songs (see "The songs") |
| [North American Breeding Bird Survey Dataset 1966 to 2025](https://doi.org/10.5066/P144YU3S), 2026 release (Ziolkowski, Lutmerding, Skalos, English and Hudson; U.S. Geological Survey) | Roadside point counts on fixed routes in the United States and Canada, each June. CC0 | An outside check of the real places' lists, and, for four routes in five, a second source for which birds nest in a square (`data/bbs_check.mjs`, `data/bbs_nesters.py`). The raw files are not in this repository; the summaries `data/bbs-check.json` and `data/bbs-added.json` are |
| English Wikipedia, "List of birds of ..." for 32 countries and territories (for example [Nicaragua](https://en.wikipedia.org/wiki/List_of_birds_of_Nicaragua)), read 2026-12-20 | Country bird lists that follow the AOS Check-list and cite Bird Checklists of the World (Avibase, D. Lepage) as their source. CC BY-SA | An outside check only: whether each listed, non-accidental species is on a list of a square in that country (`data/country_check.py`). The pages are not in this repository and nothing in the game is taken from them; `data/country-check.json` holds the counts and the names not found. Avibase itself refuses automated requests and was not read |
| [EOD – eBird Observation Dataset](https://doi.org/10.15468/aomfnb), Cornell Lab of Ornithology, through GBIF, CC BY 4.0 | The number of birds written on each checklist record | How many of a kind are seen together in June, September and January (`data/groups.json`): a wren alone or in twos, a starling in a crowd |
| Peer-reviewed papers, found through [Consensus](https://consensus.app/) | Abstracts and summaries, not full texts | The rules (see "The rules against the evidence") and the "From study" lines |

Each bird's guide entry links to the pages it was checked against. The Marsh Wren has one source only: its Audubon
page could not be found. The Carolina Chickadee has one source only, for the reason in the table.

Not reachable from the session that did this work: Cornell's All About Birds and the eBird site (both refuse automated
requests) and Wikipedia (rate-limited). None was used. The eBird counts above came through GBIF's open copy of
the eBird data, not from eBird's own site. The papers were read as the abstract and summary that
Consensus returns, not as full texts, so a figure quoted from one is the figure its abstract gives.

## The songs

**The songs heard are real recordings** (since 2026-12-20): five for each painted bird and up to three for every other bird that has any, from iNaturalist,
licensed CC0, CC BY, CC BY-SA or CC BY-NC, credited one by one in `songs/CREDITS.md` and on each bird's
field-guide page. The README's "The songs heard" says how they were chosen. What follows is about the
synthesized songs, which still play until a recording loads and for birds without one.

None of the Cornell recordings below is played or shipped. Every synthesized song is built in the browser
from a short list of notes in `js/data.js`. For 29 birds those notes were written from one recording: the one Cornell's Birds of the World
features on the species' introduction page, from the Macaulay Library. Each was downloaded once, measured
(the pitch at the start and end of every note, its length, and the gap after it) and discarded. The numbers are
in `test/song-measurements.json`. `node test/songs.mjs` plays each synthesized song in a browser and checks
that its pitch sits inside the recording's range.

| Bird | What the recording is | Recording | Recordist | Date | Pitch, 5th to 95th percentile |
|---|---|---|---|---|---|
| American Goldfinch | Song | [ML 230747651](https://macaulaylibrary.org/audio/230747651) | Jay McGowan | 03 May 2020 | 3188 to 6844 Hz |
| American Kestrel | Calls | [ML 133146](https://macaulaylibrary.org/audio/133146) | Dave Herr | 21 Jun 1998 | 4247 to 5016 Hz |
| Bald Eagle | Calls | [ML 92022701](https://macaulaylibrary.org/audio/92022701) | Paul Marvin | 30 Mar 2018 | 2156 to 3094 Hz |
| Barred Owl | Song | [ML 125364](https://macaulaylibrary.org/audio/125364) | Thomas G. Sander | 28 May 1992 | 422 to 703 Hz |
| Barn Swallow | Song (American) | [ML 63124](https://macaulaylibrary.org/audio/63124) | Dave Herr | 04 Jul 1992 | 2906 to 5016 Hz |
| Belted Kingfisher | Calls | [ML 100770](https://macaulaylibrary.org/audio/100770) | Wil Hershberger | 10 Apr 1999 | 2109 to 4172 Hz |
| Blue Jay | Calls | [ML 43998451](https://macaulaylibrary.org/audio/43998451) | Matthew D. Medler | 23 Jun 2013 | 3047 to 3562 Hz |
| Bobolink | Song | [ML 527284](https://macaulaylibrary.org/audio/527284) | Wil Hershberger | 10 Jun 2013 | 2344 to 7875 Hz |
| Carolina Chickadee | Song | [ML 100797](https://macaulaylibrary.org/audio/100797) | Wil Hershberger | 05 May 1999 | 3938 to 6891 Hz |
| Carolina Wren | Song (Northern) | [ML 191224](https://macaulaylibrary.org/audio/191224) | Wil Hershberger | 03 Jul 2012 | 2203 to 4031 Hz |
| Cedar Waxwing | Calls | [ML 166156861](https://macaulaylibrary.org/audio/166156861) | Christopher McPherson | 28 Jun 2019 | 6609 to 7828 Hz |
| Downy Woodpecker | Calls (Eastern) | [ML 75518341](https://macaulaylibrary.org/audio/75518341) | Glen Chapman | 18 Nov 2017 | not compared: The recording is the pik call. The game plays the drum roll, which was not measured, and ends on a pik at the measured pitch. |
| Eastern Bluebird | Song (Eastern) | [ML 27018561](https://macaulaylibrary.org/audio/27018561) | Jay McGowan | 13 Apr 2016 | 2016 to 3234 Hz |
| Eastern Meadowlark | Song (Eastern) | [ML 74595151](https://macaulaylibrary.org/audio/74595151) | Robert Bethel | 04 May 2016 | 2672 to 4594 Hz |
| European Starling | Song | [ML 14861](https://macaulaylibrary.org/audio/14861) | Peter Paul Kellogg | 31 Mar 1960 | 5344 to 8672 Hz |
| Great Blue Heron | Calls | [ML 171437551](https://macaulaylibrary.org/audio/171437551) | Paul Marvin | 01 Aug 2019 | 1172 to 1746 Hz |
| Gray Catbird | Song | [ML 62798391](https://macaulaylibrary.org/audio/62798391) | Matthew D. Medler | 28 May 2017 | 1969 to 5953 Hz |
| House Sparrow | Song | [ML 138707321](https://macaulaylibrary.org/audio/138707321) | Brad Walker | 03 Feb 2019 | 2812 to 5672 Hz |
| Killdeer | Calls | [ML 110228](https://macaulaylibrary.org/audio/110228) | Wil Hershberger | 20 May 2001 | 4172 to 4636 Hz |
| Northern Bobwhite | Song (Eastern) | [ML 63289481](https://macaulaylibrary.org/audio/63289481) | Tom Johnson | 14 Jul 2017 | 1451 to 2672 Hz |
| Northern Cardinal | Song (Common) | [ML 96661961](https://macaulaylibrary.org/audio/96661961) | Jay McGowan | 03 Apr 2018 | 1781 to 3422 Hz |
| Northern Mockingbird | Song | [ML 534473](https://macaulaylibrary.org/audio/534473) | Wil Hershberger | 03 Jul 2017 | 1922 to 4219 Hz |
| Osprey | Display (American) | [ML 105731](https://macaulaylibrary.org/audio/105731) | Geoffrey A. Keller | 05 May 1996 | 2156 to 4688 Hz |
| Pileated Woodpecker | Calls | [ML 6841](https://macaulaylibrary.org/audio/6841) | Arthur A. Allen | 05 Jun 1951 | 1688 to 5016 Hz |
| Prothonotary Warbler | Song | [ML 99435531](https://macaulaylibrary.org/audio/99435531) | Tom Johnson | 10 May 2018 | 4031 to 6427 Hz |
| Ruby-throated Hummingbird | Display | [ML 26295](https://macaulaylibrary.org/audio/26295) | Randolph Little | 01 Jul 1976 | not compared: The recording is a display flight, mostly wing sound. The game plays high chips, which were not measured. |
| Red-winged Blackbird | Song (Common) | [ML 100740](https://macaulaylibrary.org/audio/100740) | Wil Hershberger | 28 Mar 1999 | 1969 to 5062 Hz |
| Wood Duck | Calls | [ML 136505](https://macaulaylibrary.org/audio/136505) | Mike Andersen | 09 Apr 2006 | 1031 to 3234 Hz |
| Wood Thrush | Song | [ML 247001691](https://macaulaylibrary.org/audio/247001691) | Wil Hershberger | 02 Jul 2020 | 1875 to 6094 Hz |

What this does and does not establish:

- The pitch range, the number of notes and their timing follow one recording of one bird. Individuals and
  regions differ, and several of these birds have many songs.
- Timbre is not matched. A synthesized whistle, buzz or trill stands in for the real voice, and the mockingbird,
  catbird, starling and wood thrush are far simpler than the bird.
- The downy woodpecker's drum, the hummingbird's chips and the marsh wren's song were not measured.
- Nobody has compared the songs by ear with the recordings.

## The rules against the evidence

Each rule below was checked against a source read on 2026-12-19. "Kept" means the rule already agreed.
"Changed" means the rule was rewritten to agree. The papers are linked from the field guide entries that use
them.

| Rule in the game | What the source says | Result |
|---|---|---|
| Nests fail to predators, open nests about three times as often as holes and boxes | Birds of the World (Halkin et al. 2026): cardinals fledge young from 15 to 37 percent of nests. Martin & Li 1992: among birds sharing one Arizona forest, open nesters had the lowest nest success and hole nesters higher. Remeš et al. 2012: predation caused 72 percent of nest failure across more than 10,000 Australian songbird nests | Changed. Before, about 9 percent of nests were raided and the kind of nest made no difference. Now about three open nests in ten and under one hole nest in ten are lost |
| Ground nests are raided more than shrub nests, and shrub nests more than canopy nests | Remeš et al. 2012 found no effect of nest site (ground, shrub or canopy) on predation | Changed twice. This ordering was added from assumption during the same pass, then removed when the study contradicted it: all open nests now share one rate. Martin et al. 2017 add that a roofed nest a bird builds is not reliably safer than an open cup, which the game does not model |
| An open nest touching lawn or built ground is raided half again as often | Etterson et al. 2014: in 200 wood thrush nests in central Virginia, predation was higher close to an agricultural edge | Changed (new rule) |
| Lawn within 2 hexes lets cowbirds in | Etterson et al. 2014; Cox et al. 2012 (more forest cover, less parasitism); Bernath-Plaisted et al. 2017 (infrastructure brought four times the cowbirds) | Changed: built ground counts as well as lawn. Gustafson et al. 2002 found the opposite pattern in one region, and the guide says so |
| Nests beside a red-winged blackbird are safer | Quinn & Ueta 2008, a review of 62 studies: birds nesting near an aggressive species mainly gain lower predation. Lawson et al. 2023: blackbirds mob cowbirds, and neighbours are parasitized less | Changed: it was complete protection; now raids fall to about a third and cowbirds to half |
| A killdeer's broken-wing display | Birds of the World (Jackson & Jackson 2020): the display draws a predator from its own nest | Changed: it used to protect neighbouring nests too. Now its own nest only |
| Starlings need lawn in reach | Kerpez & Smith 1990: more starling nests nearer farmland and large lawns | Kept |
| Starlings take woodpecker holes | Ingold 1989: starlings took 52 percent of red-bellied woodpecker cavities in one study | Kept |
| A starling cannot use a small box | NestWatch: an entrance hole under 1 1/2 inches keeps starlings out | Kept, and now checked |
| A starling cannot use a big box | Bowers et al. 2023: kestrel boxes used by starlings in the same season were 26 percent less successful. NestWatch: kestrel boxes need watching for starlings | Changed: starlings now take big boxes where lawn is in reach |
| Starlings ruin the hole-nesters around them | Koenig 2003: of 27 native hole-nesters, only sapsuckers declined in a way that fits. Koch et al. 2012: the effect is modest where holes are plentiful | Kept as is. In the game they take a hole, not a population, and more holes means less harm |
| House sparrows take small boxes near buildings | NestWatch: house sparrows fit a 1 1/4 inch hole and prefer human habitation. Bailey et al. 2020: about a third of 871 box keepers had seen a non-native bird take an occupied box | Kept. The distance the game uses was not checked |
| Cats hunt within 3 hexes of houses | Hanmer et al. 2017: 38 pet cats went a median of 99 m from home at their farthest. Pirie et al. 2022: cats at the edge of town went a mean of 65 m into wild ground | Changed: cats now hunt mostly in the first hex or two |
| A blue jay plants oaks on open ground | Darley-Hill & Johnson 1981: jays cached 133,000 acorns, 54 percent of one stand's crop, a mean of 1.1 km away. Wright et al. 2026: over 80 percent of caches are robbed and about 3 percent become seedlings | Kept. The game's rate is its own |
| Mowing a meadow in the nesting season destroys the nests on it | Perlut et al. 2006: haying caused every active bobolink nest to fail | Kept |
| A bobwhite nests on ground burned in the last two years; a winter burn is the safe one | Rosche et al. 2021: of 48 nests, half were on ground burned two years before, and fire destroyed two. Rosche et al. 2019: bobwhites chose ground burned in the dormant season | Kept |
| Chickadees carry other birds through winter | Dolby & Grubb 1998: with chickadees and titmice removed, downy woodpeckers and nuthatches fed less freely | Kept |
| A bluebird box wants open ground | Horn et al. 1996: bluebirds did better in boxes farther from tall trees. NestWatch says the same | Kept |
| Wood duck and prothonotary boxes belong at the water | NestWatch: a wood duck box within 100 feet of water, a prothonotary box over or within 16 feet of it | Kept |
| Clutches and broods | Birds of the World and Audubon | Changed: bobwhite 8 to 12 eggs, kingfisher 5 to 6, meadowlark and wood thrush one brood to two, mockingbird two to three |
| Winter geese on the meadows | Audubon: Canada geese graze, and many winter in towns | Changed: they graze lawns too |
| Portrait sizes | Animal Diversity Web lengths | Changed for the heron, kingfisher and meadowlark. The order of sizes is right; the scale is compressed so that a wren and an eagle fit one card |
| Incubation and fledging time (since 2026-12-21) | Amniote Life History Database ([Myhrvold et al. 2015](https://doi.org/10.1890/15-0846R.1)), `incubation_d` and `fledging_age_d` | Changed: every bird's nest runs on its own figures, or its genus's, family's or order's middle. The game's time is the square root of the real one, so the order is real and the spread is narrowed |
| Which parent sits and which feeds (since 2026-12-21) | [Wang et al. 2023](https://doi.org/10.1038/s41467-023-42767-5), Nature Communications 14:6980, Source Data, CC BY 4.0: who builds, incubates and provisions in 1,533 species. Default from [Cockburn 2006](https://doi.org/10.1098/rspb.2005.3458): both parents in 81% of species | Changed: where one parent raises the young the other leaves the nest from laying to fledging; where both incubate they take turns; a parent sitting alone leaves the eggs for short spells to feed |
| Precocial young leave on foot (since 2026-12-21) | The game's own list of precocial families; the walking brood is the game's picture of brood-leading | Changed: the brood follows its parent in a line and stays within a hex of the nest |
| Nightjars call before dawn (since 2026-12-21) | [Perez-Granados et al. 2021](https://doi.org/10.1080/03949370.2021.1886182) (two Neotropical nightjars call at dusk, through the night and at dawn); [Lerminiaux et al. 2025](https://doi.org/10.1139/cjz-2024-0137), Canadian Journal of Zoology 103 (the Common Poorwill is most active at dusk and dawn) | Changed: nightjars join the dawn chorus, ahead of the light |
| Portrait proportions (since 2026-12-21) | AVONET measurements of each species; total lengths from the Amniote Life History Database ([Myhrvold et al. 2015](https://doi.org/10.1890/15-0846R.1)) | Changed: every bird, the painted thirty included, drawn to scale from its own bill, tarsus, wing, tail and hand-wing index. Laid flat, 514 portraits come out at a median 0.995 of their published lengths |
| Birds that hunt birds (since 2026-12-21) | Avian Diet Database: [Hurlbert et al. 2021](https://doi.org/10.1038/s41597-021-01049-9), Scientific Data 8:260, CC0 | Changed (new rule): 33 birds hunt the pairs on the map, each with its own share of birds in the diet and its own range of prey sizes (`data/predation.json`) |
| A hunter takes what is plentiful | [Bourbour et al. 2024](https://doi.org/10.1111/1365-2656.14122), Journal of Animal Ecology 93:1176: in migrating sharp-shinned hawks, prey in the diet tracked prey abundance from eBird | Changed (new rule): a hunter goes where most birds of its size are |
| One attack in five succeeds, fewer on a flock | [Roth & Lima 2003](https://doi.org/10.1093/condor/105.3.474), The Condor 105:474: urban Cooper's Hawks caught a bird in 35 of 179 attacks, and attacks on single birds succeeded more often than attacks on flocks | Changed (new rule). Other studies found less: Eurasian Sparrowhawks 9.6% on mixed flocks (Krams et al. 2020, Journal of Field Ornithology), about 10% for three raptors on shorebirds (Cresswell 1996, Ibis) |
| Raptors take nestlings | [Cox et al. 2012](https://doi.org/10.1525/auk.2012.11169), The Auk 129:147: on camera, raptors were among the commonest predators of flycatcher and bunting nests, more so during the nestling stage | Changed (new rule): half the hunter's strikes at a nest with young take the young |
| A lost male is replaced, a lost female is not | [Marra & Holmes 1997](https://doi.org/10.1890/0012-9658(1997)078[0947:aredtt]2.0.co;2), Ecology 78:947: in Black-throated Blue Warblers, a removed male was always replaced, a removed female never, and only one of nine territories emptied of both was taken again | Changed (new rule), with the sitting bird standing for the female. One species' result is applied to every bird |
| The order of first song at dawn | [Leopold & Eynon 1961](https://doi.org/10.2307/1365621), The Condor 63:269 (the PDF from Jason). Table 5: the light, in foot-candles, at the first daybreak song of 20 species in southern Wisconsin, 1945 to 1948, by month and sky. Page 280: the light at the beginning of civil twilight averaged 0.029 foot-candle in 21 readings. Table 8 gives the order over all months: Field Sparrow 0.016, Robin 0.021, Catbird 0.024, Song Sparrow 0.025, Cardinal 0.030, Mourning Dove 0.036, Yellowthroat 0.040, House Wren 0.048, Eastern Meadowlark 0.080 | Changed (new rule): the dawn line is the beginning of civil twilight, and each of the 20 sings ahead of it or behind it by the log of its light against 0.029, from the clear May and June mornings of table 5, weighted by mornings (js/dawnlight.js). The meter read down to 0.012 and lower songs were entered as 0.012, so the earliest values are upper bounds. Over May and June the Yellowthroat comes out earlier (0.012) than over all months in table 8 (0.040). Warbling Vireo and Red-winged Blackbird rest on 5 and 3 mornings |
| Who robs a nest, by place | [DeGregorio et al. 2016](https://doi.org/10.1093/biosci/biw071), BioScience 66:655, supplementary Appendices A and B (from Jason): 1,764 robberies on camera at nests in 54 studies across the United States and Canada, named by predator. Snakes 426, mesopredators 428 (cats 24), rodents 235, raptors 221, other birds 146 (cowbirds 106), corvids 136, arthropods 104, other mammals 68. The paper: the number of kinds of predator at a place was a poor predictor of how often its nests were robbed | Changed. The chance of a raid is as it was; the robber is drawn from the animals that live at the place (GBIF occurrence maps, two-degree cells, a cell counted only where at least three of its map pixels hold records) and the birds nesting within 2 hexes of an open nest, each weighted by its count on camera. Two names corrected: "Sciurus vulgaris", a Eurasian squirrel, read as the American red squirrel; "Ursus americana" as Ursus americanus. Outside the filmed area (Hawaii, the Caribbean, Mexico south of 24.5 N, Central America, Greenland) the robber goes unnamed. Cats and raptors keep their own rules. Rodents and ants are kept from the nests of birds over 300 g (the game's line) |
| Jays and crows rob open nests (replaced) | [Barton et al. 2025](https://doi.org/10.1111/ibi.13436), Ibis 168:42: corvids made 31% of the predation of songbird clutches in British nest-camera studies. [Reidy & Thompson 2012](https://doi.org/10.1525/california/9780520273139.003.0011): in Texas, birds made 25 and cowbirds 15 of 126 events | Dropped, 12-21: a jay or crow nearby had added three sevenths to an open nest's risk. The North American count (corvids 136 of 1,764) and DeGregorio's finding on predator richness replaced it |

## Claims that were in the game and did not survive

| Bird | Was | Why it went | Now |
|---|---|---|---|
| Carolina Chickadee | Winter flocks "form around chickadees and follow their calls" | Not in a source read | Other birds travel in roving flocks with chickadees |
| Downy Woodpecker | Chickadees "cannot build" a hole | Audubon: chickadees excavate or enlarge cavities in dead wood | Names bluebirds, wrens and prothonotary warblers instead |
| Pileated Woodpecker | Holes "the largest any woodpecker here makes" | Not in a source read | Rectangular feeding holes; a new nest cavity most years |
| Blue Jay | "Thousands of acorns in a season"; oaks spreading north after the ice | Not in a source read | It stores acorns in the ground and probably helps trees spread |
| Wood Thrush | "Needs unbroken woods"; "one from each side of its voice box" | Audubon: it will nest in suburbs with enough large trees. The mechanism was not in a source read | Two notes at once; fragmentation lets cowbirds in |
| Ruby-throated Hummingbird | "Many cross the Gulf of Mexico in one flight"; "weighs about as much as a penny" | Audubon: some cross, many go around | 2 to 6 grams; some cross, many go around |
| Eastern Meadowlark | Lost from fields "cut for hay in June" | Not in a source read | Declining as grassland is lost |
| Bobolink | "Argentina and back, about twelve thousand miles" | Animal Diversity Web gives nearly 9,500 km one way, to Brazil, Uruguay, Paraguay and northern Argentina | The source's figure |
| Eastern Bluebird | "Nearly vanished" | Sources say declined | Declined, with the causes Audubon gives |
| American Kestrel | "Hovers into the wind" | Not in a source read | Hovers over a field |
| Northern Bobwhite | "Where burning stopped, the bobwhite went quiet" | Audubon: the causes of its decline are not well understood | Prefers growth that follows fire, farming or logging; causes not well understood |
| Red-winged Blackbird | Takes on "a heron" | Sources name hawks and crows | A hawk or a crow |
| Marsh Wren | "A dozen or more" dummy nests | Source says "numerous" | Many |
| Great Blue Heron | Colonies used "for years" | Not in a source read | Cut |
| Osprey | DDT "nearly emptied the Chesapeake of it" | Not in a source read | Seriously endangered by pesticides; recovered after the 1972 ban |
| Prothonotary Warbler | "Common in the Great Dismal Swamp" | Not in a source read | Cut |
| Northern Mockingbird | Sings on "moonlit" nights | Sources say at night | At night |
| Bald Eagle | Nest "the largest of any bird on the continent" | Audubon: one of the largest | Among the largest; the two-ton record |
| European Starling | Released "in Central Park" | Animal Diversity Web says New York City | New York City |
| House Sparrow | "Will kill bluebirds in the box to take it" | Partly supported: listed as a predator of bluebird adults and chicks, and said to evict native birds | Evicts native birds; the guide entry gives both statements |
| American Goldfinch | Cowbird chicks "starve on its all-seed diet" | The cause was not in a source read; one study found no cowbird fledged from a goldfinch nest | The finding without the cause |

## What stays stylized on purpose

These are the game's own choices. The field guide says so above each bird's account, and in its notes on nest
loss, the dawn line and the songs.

- **The dawn line.** In life each species starts singing at its own level of light, and birds with larger eyes
  start earlier (Thomas et al. 2002). The light does arrive from the east: on east-facing slopes birds began 4.7
  minutes before those on west-facing ones (Paterno et al. 2023). The game keeps the light, and the 20 birds Leopold
  measured sing at their own light within it (below); every other bird sings as the line reaches it. How far ahead of
  the line a bird sings, a tenth of the land for each tenfold less light, is the game's own scale.
- **Time.** A day is thirty seconds and a year is twelve days. A nest takes under two days.
- **Nest loss is kinder than life.** Holes being safer than open nests is real. The rates are well under the
  real ones (a cardinal loses 63 to 85 percent of its nests; an open nest in the game loses about 30), or a land
  would never fill. Burrows, heron colonies and platform nests are set lowest, which is the game's own choice.
- **Clutches and broods are single numbers.** Each bird lays one fixed clutch a fixed number of times, taken from
  the middle of the range its sources give. Real clutches vary with the bird, the season and the latitude.
- **Who needs what hole.** A barred owl, wood duck or kestrel nests only in a pileated cavity or a big box. In
  life they also use natural hollows, and the owl uses old hawk nests.
- **Residents and migrants.** Several birds the game treats as one or the other are both, depending on latitude
  (killdeer, red-winged blackbird, kestrel, bluebird, great blue heron, cedar waxwing).
- **The evening gathering** of every species' young over one marsh is the game's own picture.
- **Sizes and distances.** A game hex is not a real distance, and the birds on the map are drawn far larger
  than a hex could hold.
- **The powers.** A power takes one true thing about a bird and makes it a rule. These were not checked against
  a study and are the game's own: the hummingbird's boost to flowers, the waxwing's sowing of fruit, the
  bobolink's following, the jay's alarm, a thicket halving what a cat takes, and the kestrel and owl keeping
  mice down.

## The places

Added 2026-12-19 and widened the same day. A player can name a place, or let the browser give a position,
and the land becomes that country with the birds recorded there. Everything below was downloaded and read
that day; `data/README.md` has the download addresses and the build steps.

| Dataset | What the game takes from it | Licence |
|---|---|---|
| Ecological Regions of North America, Level III (Commission for Environmental Cooperation). The shapefile is the U.S. EPA's, dated 2010-05-01 in its metadata | Which of 15 Level I and 181 Level III regions a point in Canada, the United States or Mexico is in | The file's metadata gives its use and access constraints as "None" |
| [Ecological Regions of North America: Toward a Common Perspective](http://www.cec.org/files/documents/publications/1701-ecological-regions-north-america-toward-common-perspective-en.pdf), CEC 1997 | The one-line description of each Level I region, and the names for its kinds of ground, written from the report's "Biological setting" paragraphs | Report, read and paraphrased |
| RESOLVE Ecoregions 2017: Dinerstein, Olson, Joshi, Vynne and 45 others 2017, "An Ecoregion-Based Approach to Protecting Half the Terrestrial Realm", *BioScience* 67(6): 534-545, [doi 10.1093/biosci/bix014](https://doi.org/10.1093/biosci/bix014). Shapefile from [ecoregions.appspot.com](https://ecoregions.appspot.com/) | The region and biome of a point in Greenland, Central America, the Caribbean, Bermuda, Hawaii, and on Socorro, Clarion, Clipperton and Cocos Island (51 regions), and the far Aleutians' outline | CC BY 4.0 (the file's own licence field, on every record used) |
| [GBIF](https://www.gbif.org/) occurrence records, class Aves, human observations, 2005 to 2026, CC BY 4.0 and CC0 records only. Most are from the [eBird Observation Dataset](https://doi.org/10.15468/aomfnb), Cornell Lab of Ornithology | Counts per species per one-degree square for June and for January, and per two-degree block for the whole year. No records are shipped, only which species and how common | CC BY 4.0 and CC0 |
| [AOS Checklist of North and Middle American Birds](https://checklist.americanornithology.org/) | English names; which species are introduced, non-breeding, accidental or extinct; and the list the game's coverage is measured against | Not stated in the file, which is why the file is not in this repository |
| AVONET: Tobias et al. 2022, *Ecology Letters*, [doi 10.1111/ele.13898](https://doi.org/10.1111/ele.13898) | Body mass; bill, leg, wing and tail lengths; habitat, diet and lifestyle categories | The figshare record names no licence. Not confirmed |
| Nest traits: Chia et al. 2023, *Scientific Data*, [doi 10.1038/s41597-023-02837-1](https://doi.org/10.1038/s41597-023-02837-1) | Nest site and structure | CC BY 4.0 |
| Amniote life-history database: Myhrvold et al. 2015, *Ecology*, [doi 10.1890/15-0846R.1](https://doi.org/10.1890/15-0846R.1) | Clutch size and broods per year | CC0 |
| Song frequencies: Friis, Sabino, Santos and Cardoso, data for "Ecological adaptation and birdsong: how body and bill sizes affect passerine sound frequencies", [doi 10.5061/dryad.n2z34tmzr](https://doi.org/10.5061/dryad.n2z34tmzr) | Peak song frequency and duration for 257 of the species | CC0 |
| Nine GBIF records under CC BY-NC 4.0, let in on 12-20 at Jason's word for six birds no open record places in a country whose list names them: [iNaturalist research-grade observations](https://www.gbif.org/dataset/50c9509d-22c7-4a22-a47d-8c48425ef4a7) (seven), [xeno-canto](https://www.gbif.org/dataset/b1047888-ae52-4179-9dd5-5448ea342a24) (one), and the [Academy of Natural Sciences of Philadelphia Ornithology Collection](https://www.gbif.org/dataset/8658262c-f762-11e1-a439-00145eb45e9a) (one) | A visitor entry on the record's square: Ring-necked Pheasant (Dominican Republic), Pearly-eyed Thrasher (Grenada), Rock Pigeon (Greenland), Yellow-lored Amazon and Great Green Macaw (Honduras), Hispaniolan Amazon (U.S. Virgin Islands) | CC BY-NC 4.0: attribution, no commercial use. The game is not sold |
| Country bird lists, English Wikipedia "List of birds of ..." (CC BY-SA 4.0), read for which birds each country names | For the 106 pairs no record places, a visitor entry on every square of the country with its chance divided among them, labelled in the field guide as there on the list's word (`data/listed-on-word.json`). Only the birds' names are taken from the pages | CC BY-SA 4.0; the pages are not in this repository |
| [GeoNames](https://www.geonames.org/), `cities1000`, `admin1CodesASCII` and `countryInfo` | Names and positions of 32,537 towns, and the names of their states and countries | CC BY 4.0 |

The queries to GBIF were facet counts, not a download, so there is no single GBIF download DOI to cite.

### What is measured, what is inferred, what is the game's own

- **Measured, from the tables:** which region a point is in; which species are on a square's June and
  January lists and in its block's whole-year list, and roughly how common each is; body mass and the
  lengths each portrait is drawn to (bill length and depth, tarsus, folded wing, tail, hand-wing index); habitat and diet category; nest site and structure for 2,051
  species; clutch size for 1,826; song pitch for 258.
- **Inferred, and marked as such in the guide:** clutch size from the family's median for 366
  species; song pitch scaled from body mass for the rest, using the fit over 1,014 passerines in the
  song table (pitch falls as mass rises, which is also what [Mikula et al. 2020](https://consensus.app/papers/details/w:0b9d43f6-0ae2-4c8a-8940-94ae2247e33e/?utm_source=claude_desktop)
  report across 5,085 passerines, read as an abstract through Consensus); whether a bird stays the
  winter, from its share of the square's January records against its share in June; the measurements
  of 21 species the checklist has split since the trait table was made, which are those of the
  species they were split from.
- **The game's own:** which hexes a generated bird may nest on (a rule that reads the nest table and the
  habitat category); what it costs and scores; the colours of a generated portrait (by family or genus,
  from general knowledge, so a sketch); a portrait's body plan (the outline, head size, neck, bare thigh
  and posture), with the body's length and the long necks fitted to published total lengths; the pattern of notes in a generated song; one calendar of four
  seasons everywhere; a town, lawns and cats in every place; the far north's chorus being worth more
  Song (a tuning so that a land of shorebirds and ducks still fills); the species score, which counts 6
  for each of the first thirty species and 2 for each one after; which ground a winter guest or a bird
  of passage is drawn over; and which of the fifteen land recipes a RESOLVE biome is given.
- **Non-passerine song pitch** is scaled from the passerine fit by a factor of the game's own. There is
  no measurement behind it.

### What the three lists are and are not

- **Nests here** is every species with at least 2 records and at least 0.03% of the records in that
  one-degree square in June, 2005 to 2026, where the square has at least 30 June records.
- **Winters here** is the same test on January, for a species not on the June list.
- **Visits** is any record at all in the square's two-degree block, in any month, for a species on
  neither list (at first only one on the AOS checklist; since 12-20 any species but hybrids, extinct birds and
  the names in `LUMPED_HERE`). The block is coarser than the square, so a coastal stray can
  be listed for a town 150 km inland.

They are lists of birds people reported, so they lean toward places people go and birds that are easy
to see. The June list includes some birds still on passage in early June or summering without nesting;
the species the AOS marks as non-breeding are shown as visitors and cannot be called down. All three
miss most night birds. A one-degree square is large (about 110 km north to south), so a mountain town
gets the valley's birds too. 2,088 of the 4,613 squares have too few June records for a
nesting list of their own and borrow the nearest square's, preferring one with the same kind of ground;
the guide says when a list is borrowed, and 350 of them borrow from more than six degrees away.

Brood parasites on a square's list (among them the Brown-headed and Bronzed Cowbirds) are not offered
as nesters; their presence switches the cowbird rule on. Starlings and house sparrows invade only
where they are on the list.

### "All birds", measured

The measure is the AOS checklist, which was not used to build the lists: 2,190 living species.
2,153 are in the game under their own name, 37 share an entry with another species, and none is absent. `data/aos-coverage.json` names every one with its status.

Four things make the count kinder than it sounds, and they are stated here so nobody has to find them:

- "In" means on at least one square's list. It says nothing about whether the bird is on the lists of
  all the squares it lives in. The spot check in `test/places.mjs` (52 birds at 25
  places) is a small answer to that, written from general knowledge, and is not a survey.
- 50 species are on the map only because of the rescue pass: a record from before 2005, a
  museum skin, or a single sighting outside June and January. 47 of them are known here only
  from before 2005 or from specimens, and the game says so on the card.
- 7 species have no record GBIF can put on the map. Each stands on the one square the checklist
  names for its record (the table below), and the card quotes it.
- 4 Hawaiian species have no measurements of their own and are drawn from a living relative's.
- 37 species share an entry with another because the records cannot tell them apart.

### Birds placed from the checklist's own text

The sentences below are the AOS Check-list's, read on 2026-12-20 from the PDFs its committee
publishes. The 7th edition is a scan, so the spacing of its words is restored here. Latitude and
longitude are GeoNames' for Juan Díaz, Pacora, Sea Ranch and Bridgetown; those of Attu, Agattu,
Shemya, Red Bay and the Bay of Panama are from general knowledge, checked only by the square's region
being the right one.

| Species | The checklist's sentence | Where it is read |
|---|---|---|
| Sick's Swift | "Accidental in Panama (Juan Díaz, western Panamá province, 4 August 1923; Rogers 1939)." | 52nd supplement, 2011, in the [supplements 2000 to 2026](https://americanornithology.org/wp-content/uploads/2026/11/1_NACC_Supplements_2000_2026.pdf) |
| Wandering Albatross | "Accidental in California (The Sea Ranch, Sonoma County, 11-12 July 1967; Paxton 1968), Panama (Bay of Panama, August 1937; Murphy 1938), and Japan" | [7th edition, 1998](https://americanornithology.org/wp-content/uploads/2019/07/AOSChecklistTin-Falcon.pdf) |
| Buff-necked Ibis | "Accidental in Panama (near Pacora, eastern Panamá province; Wetmore 1965)." | 7th edition, same file |
| Yellow Bittern | "Accidental in Alaska (Attu, in the Aleutian Islands, 17-22 May 1989, specimen; Gibson and Kessel 1992)." | 7th edition, same file |
| Eastern Cattle-Egret | "accidental in Alaska (Agattu Island, Aleutians, 19 June 1988; Gibson and Kessel 1992)." | 65th supplement, 2024, in the supplements file |
| Eurasian Goshawk | "Accidental [subspecies gentilis] in Labrador (Red Bay; 11 Nov. 1925; specimen, Univ. Mich. Mus. Zool. #62390; Van Tyne 1943) and [subspecies albidus] in Alaska (Shemya Island; 25–27 May 2001; photos; Schwitters 2008; and another individual 17 Sept. 2001; Gibson and Byrd 2007)." | 64th supplement, 2023, in the supplements file |
| Little Bittern | "Accidental in the Lesser Antilles (Barbados; 10–31 December 1995, photograph; Buckley et al. 2009)." | 51st supplement, 2010, in the supplements file |

Two rescued species were read against the same text, and records outside it were left out:

| Species | The checklist's sentence | What was kept |
|---|---|---|
| Eurasian Woodcock | "Casual in eastern North America (recorded from Newfoundland, southwestern Quebec, New Jersey, Pennsylvania, Virginia, and Alabama, mostly in the 19th Century), and in Greenland, Iceland, the Faeroe Islands, and Spitsbergen." ([7th edition](https://americanornithology.org/wp-content/uploads/2019/07/AOSChecklistGall-Charad.pdf)) | GBIF's records in Newfoundland (1862), Pennsylvania (a skin) and Greenland (three). An Ohio sighting of 1935 and a Lake Huron skin of 1987 were left out. |
| Eurasian Blackcap | "Accidental (subspecies atricapilla) in southeastern Greenland (Ammassalik town, Ammassalik-area, 15 November 1916; specimen; Salomonsen 1963)." (58th supplement, 2017) | GBIF's 1916 skin at that place. Four skins labelled from north-west Greenland in 1936 and one from Santa Barbara in 1966 were left out. |

The supplements file is set in two columns, and a plain reading runs the columns together: the Blackcap's account first read as
"Accidental in western Alaska (Gambell, St. Lawrence Island ...)", which is the next account's sentence. Each sentence above was
read again with the columns kept apart.

**The four Hawaiian birds** take the measurements of the Omao (for the Kamao), the Maui Alauahio (Kakawahie), the Hawaii Akepa
(Oahu Akepa) and the Kauai Nukupuu (Kauai Akialoa). The first three are in the same genus. The fourth is not: no akialoa is in
the trait table, and the 7th edition placed the akialoas in the nukupuus' genus, *Hemignathus* ([file](https://americanornithology.org/wp-content/uploads/2019/07/AOSChecklistSturn-Estril.pdf)).
An akialoa's bill was far longer than a nukupuu's, so that sketch is the weakest of the four.

### The names GBIF could not place

The first build of the real places read GBIF by species key. GBIF gives a record a species key only
when its own taxonomy knows the name, and eBird's copy at GBIF is written under eBird's current names,
which that taxonomy is behind. 29 birds were written under names it could not place, 4.78 million
eBird records on the map's box in all, and the first build had none of those records: Cooper's Hawk
(3,744,652, now *Astur cooperii*), Yellow-headed Caracara (244,407), Least Bittern (209,768), Snowy
Plover (156,793), Wilson's Plover (129,826), Red-throated Ant-Tanager (105,655), Northern
Plain-Xenops (58,395), Cocos Booby (30,756) and smaller numbers for the rest. Those are counts of
eBird records from 2005 to 2026 between 5 and 84 degrees north and 180 and 10 degrees west under each
written name, asked of GBIF on 2026-12-20. Cooper's Hawk had still looked present, because a
few squares had it from other datasets. These birds are now counted by the name as written and added
to the lists (`data/README.md` has the method and its limits: for them the game knows the two-degree
block for June and January and shares the count among the block's squares).

How it was found: by reading the list of absent species and not believing one of them. That is not a
method that finds the next one. `gbif_names_audit.py` is the nearest thing to one: it checks every
name eBird wrote in June and January of 2024 against GBIF's matcher. A name eBird used only in other
months or other years would get past it.

### The names GBIF keeps apart

The count by region (`data/biome-coverage.json`) lists, as a by-product, every species-rank name with
records on the map that came out as no bird of the game. Most are escaped cage birds and waterfowl,
hybrids, and Old World birds far out of range. 34 are birds of the checklist under a name GBIF's backbone
keeps as a species and the checklist does not, and until this pass their records were dropped. They are
now added to the checklist species named here (`GBIF_AS` in `data/universe.py`):

| GBIF's name | Read as the checklist's |
|---|---|
| *Acanthis hornemanni* (Hoary Redpoll) | *Acanthis flammea*, Redpoll |
| *Corvus caurinus* (Northwestern Crow) | *Corvus brachyrhynchos*, American Crow |
| *Passerella megarhyncha*, *P. schistacea*, *P. unalaschcensis* | *Passerella iliaca*, Fox Sparrow |
| *Thalasseus acuflavidus* (Cabot's Tern) | *Thalasseus sandvicensis*, Sandwich Tern |
| *Glaucidium californicum*, *G. hoskinsii*, *G. cobanense* | *Glaucidium gnoma*, Northern Pygmy-Owl |
| *Saxicola stejnegeri* (Amur Stonechat) | *Saxicola maurus*, Asian Stonechat |
| *Fulica caribaea* (Caribbean Coot) | *Fulica americana*, American Coot |
| *Stelgidopteryx ridgwayi* | *Stelgidopteryx serripennis*, Northern Rough-winged Swallow |
| *Amazilia cyanocephala* | *Saucerottia cyanocephala*, Azure-crowned Hummingbird |
| *Kittacincla malabarica* | *Copsychus malabaricus*, White-rumped Shama |
| *Aulacorhynchus caeruleogularis* | *Aulacorhynchus prasinus*, Northern Emerald-Toucanet |
| *Ramphocelus icteronotus* | *Ramphocelus flammigerus*, Flame-rumped Tanager |
| *Sittasomus griseus* | *Sittasomus griseicapillus*, Olivaceous Woodcreeper |
| *Xenops genibarbis* | *Xenops mexicanus*, Northern Plain-Xenops |
| *Phaethornis superciliosus* | *Phaethornis longirostris*, Long-billed Hermit |
| *Trogon violaceus* | *Trogon caligatus*, Gartered Trogon |
| *Notharchus macrorhynchos* | *Notharchus hyperrhynchus*, White-necked Puffbird |
| *Saucerottia saucerottei* | *Saucerottia hoffmanni*, Blue-vented Hummingbird |
| *Pampa excellens* | *Pampa curvipennis*, Wedge-tailed Sabrewing |
| *Geothlypis bairdi* | *Geothlypis semiflava*, Olive-crowned Yellowthroat |
| *Lampornis cinereicauda* | *Lampornis castaneoventris*, White-throated Mountain-gem |
| *Hylophilus viridiflavus* | *Hylophilus flavipes*, Scrub Greenlet |
| *Deconychura longicauda* | *Deconychura typica*, Long-tailed Woodcreeper |
| *Platyrinchus albogularis* | *Platyrinchus mystaceus*, White-throated Spadebill |
| *Corapipo leucorrhoa* | *Corapipo altera*, White-ruffed Manakin |
| *Sporophila americana* | *Sporophila corvina*, Variable Seedeater |
| *Leptotila battyi* | *Leptotila plumbeiceps*, Gray-headed Dove |
| *Thamnophilus punctatus* | *Thamnophilus atrinucha*, Black-crowned Antshrike |
| *Myrmeciza immaculata* | *Hafferia zeledoni*, Zeledon's Antbird |
| *Onychorhynchus mexicanus* | *Onychorhynchus coronatus*, Tropical Royal-Flycatcher |

How far each is checked: a script confirmed that every name on the left is absent from the checklist
file and every name on the right is on it. Which checklist species a left-hand name belongs to is from
knowledge of how the checklist treats it, not from reading each account this session. The one read in
the checklist's own text is the Northwestern Crow, "lost by merger" with the American Crow
([supplements, 2000 to 2026](https://americanornithology.org/wp-content/uploads/2026/11/1_NACC_Supplements_2000_2026.pdf)).
English names on the right are the checklist file's. The records involved are few: the largest, the
fox sparrows, pygmy-owls and Hoary Redpoll, are tens of June or January records each since 2005, because
eBird, which holds most of the records, already writes these birds under the checklist's names.

Nine names are left out because their records here could belong to more than one checklist species:
*Troglodytes troglodytes* (Winter Wren or Pacific Wren; 251 June or January records in 6 squares, the
largest of all the names dropped), *Pica pica*, *Lanius excubitor*, *Anthus spinoletta*, *Motacilla
flava*, *Momotus momota*, *Basileuterus tristriatus*, *Puffinus assimilis* and *Pterodroma feae*.
After this pass 88 species-rank names with a June or January record are still no bird of the game:
two of those nine (the wren and the magpie; the other seven have records only in other months), and
escapes, hybrids and strays the checklist does not count.

**A source not reached.** The four Hawaiian birds drawn from a relative could have measurements of
their own from AVOTREX, a published trait dataset for extinct birds. Its data file is on Dryad, which
refused the automated request, and the R package of the same name holds only its family trees. It was
not fetched another way. Someone downloading the file by hand could replace the four stand-ins.

### Corrections made along the way

- AVONET's migration column codes the Purple Martin and the Rufous Hummingbird as sedentary. It was
  replaced by the January lists and is used only where a square has none.
- The nest table lists every site and structure a species has been recorded using, so the Mallard
  appears with a cavity. A hole now counts only for a species with no open nest on its row.
- A bird that nests in a crevice (the Snow Bunting) was at first described as burrowing into a bank.
- Squares with 10 or 11 species of their own were at first given a neighbour's list, which dropped the
  two birds found only on Guadalupe Island.
- The CEC file attaches the Pribilof Islands to the Ahklun and Kilbuck Mountains, under Marine West
  Coast Forest. They are treeless and RESOLVE maps them as Aleutian Islands tundra, so the game gives
  them the Aleutian region.
- The squares cut by the map's edge at the Panama-Colombia border at first took in records from the
  Colombian side (Northern Screamer, Sooty-capped Puffbird). They are now asked for Panama's records only.
- An island off Venezuela (La Blanquilla) was at first on the map and brought Margarita's birds with
  it. It is off the map now.
- Visitors were at first all in the lowest class of commonness, so a stray flamingo was as likely to
  pass over Norfolk as a Bay-breasted Warbler. A visitor's class now has its own steps, and the lowest
  class is drawn far less often.
- A lone island (Cocos, Socorro, Clipperton) would have been lent the nearest mainland's nesting birds.
  It now keeps its own short list.

### Where it stops

The map is the AOS checklist's area: Greenland and Alaska to Panama, the Caribbean, Bermuda, Hawaii
with its north-western atolls, the Aleutians past the date line, and Socorro, Clarion, Clipperton and
Cocos Island. Off it: South America with Trinidad, Tobago and the islands off Venezuela; Iceland; and
the sliver of Panama's Darien east of 77.4 degrees west, where the line that keeps Colombia out is
drawn. A point at sea within about two degrees of mapped land is given the nearest land. Place names
are in English as GeoNames has them.

### The classic land

The classic land is not a real place. All 28 of its native birds are birds of eastern North America, but the land is not a real place, and by
the range descriptions in Animal Diversity Web and Birds of the World the full set breeds together only in a
narrow band near 40 degrees north:

- Two are southern. The Carolina chickadee ranges north only to New Jersey and Pennsylvania, and the
  prothonotary warbler breeds along the Atlantic coast from northern Florida to southern New York.
- Two are northern. The bobolink breeds from 40 to 50 degrees north, and the cedar waxwing breeds across the
  southern half of Canada and the northern half of the United States.

The other 24 are widespread across the east. These are written descriptions, not range maps, and the edges of a
range are where a description is least exact. The interactions were checked study by study (see the table above),
and those studies come from Virginia, Missouri, Ohio, Vermont, Mississippi, Arizona, England and Australia, so
the rules describe how these kinds of birds behave, not one region's community.

## Not checked

- The Marsh Wren has no Cornell account in the game: its Birds of the World page could not be found under the
  name tried, so it has no "From study" line and its song was not measured.
- The winter ducks are not a named species and have no account.
- The papers were read as abstracts. A figure may have conditions the abstract leaves out.
- Nobody has compared the songs by ear with recordings.
- The distance at which house sparrows reach a box, and the rates of every power, are the game's own numbers.
- The real places: nobody has checked a generated bird's nest site, picture or voice against a field
  guide, beyond a few dozen read by eye. The lists were compared with the Breeding Bird Survey (United States and Canada), with range centres and with 32 country lists, not with a breeding bird atlas. 116 bird-and-country pairs from those lists are on no square of their country (115 of them are on a list elsewhere in a biome the country touches, `data/residue-by-biome.json`): for 93 GBIF holds no record of the bird there at all, and for the rest none that is open, located and from 1950 or later (`data/country-residue.json`).
- The name tables that tie the checklist's names to GBIF's and AVONET's were written from memory of
  the checklist's changes and checked only against the files, not against the checklist's supplements.
- AVONET's licence is not confirmed, and neither are the terms for the AOS checklist file. `js/geo/birds.js`
  holds values derived from AVONET for 2,429 species, and `data/aos-coverage.json` holds the
  checklist's English and scientific names. This needs a look before the game is made public.
- The location button was run in headless Chromium on the branch preview's HTTPS address, with a
  granted position and a refusal. It has not been tried on a real phone.
