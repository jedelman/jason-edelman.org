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
| Peer-reviewed papers, found through [Consensus](https://consensus.app/) | Abstracts and summaries, not full texts | The rules (see "The rules against the evidence") and the "From study" lines |

Each bird's guide entry links to the pages it was checked against. The Marsh Wren has one source only: its Audubon
page could not be found. The Carolina Chickadee has one source only, for the reason in the table.

Not reachable from the session that did this work: Cornell's All About Birds and eBird (both refuse automated
requests) and Wikipedia (rate-limited). None was used. The papers were read as the abstract and summary that
Consensus returns, not as full texts, so a figure quoted from one is the figure its abstract gives.

## The songs

No recording is played or shipped. Every song is synthesized in the browser from a short list of notes in
`js/data.js`. For 29 birds those notes were written from one recording: the one Cornell's Birds of the World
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
  minutes before those on west-facing ones (Paterno et al. 2023). The game keeps the light and gives up the order
  within it.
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

## Where the land is

Nowhere yet. All 28 native birds are birds of eastern North America, but the land is not a real place, and by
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
