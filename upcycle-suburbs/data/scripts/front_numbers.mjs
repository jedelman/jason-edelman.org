// Ties the front page's numbers, and the numbers written on its drawing, to the files they were measured into.
// node upcycle-suburbs/data/scripts/front_numbers.mjs   (npm run check runs it). Writes nothing.
// A number that isn't here has no measured file in the repo: the rents of the four homes are checked against the README's
// account of them, and quoted figures (Vauban, the Census, prices) carry their source on the page itself.
import { readFileSync } from 'node:fs';
const at = p => new URL('../../' + p, import.meta.url), text = p => readFileSync(at(p), 'utf8'), json = p => JSON.parse(text(p));
const P = json('data/output/poplar_hall.json'), K = json('data/output/poplar_hall_parks.json'), I = json('data/output/upcycle_in_place.json').levels.centres, M = json('data/output/upcycle_in_place.json').meta.levels.centres;
const L = json('data/output/poplar_hall_bus.json'), D = json('data/output/redraw.json'), near = D.redrawn.getting_there_today, far = D.redrawn.staying_open_centres, stop = D.network.a_stop_within_ten_minutes, old = D.todays_map.every_ten_minutes.getting_there_today;
const C = json('data/output/car_cost_frame.json'), T = json('../ghent-streets/car-free/map.json').totals, R = json('data/output/ghent_rent.json'), place = json('front/place.json'), notes = text('README.md').replace(/\s+/g, ' ');
const strip = s => s.replace(/<(style|script|noscript)[\s\S]*?<\/\1>/g, '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').replace(/ ([.,])/g, '$1');
const page = strip(text('index.html')), drawing = text('front/drawing.js');
const n = (v, to = 1) => (Math.round(v / to) * to).toLocaleString('en-US'), green = w => 100 * (T.ground_share[w].green_public + T.ground_share[w].green_private), B = P.boxes, H = P.the_house, W = P.walk;
const written = (re) => { const m = notes.match(re); return m ? Number(m[1].replace(',', '')) : NaN; };
const paid = written(/and \$([\d,]+) once the loan is paid/), bank = written(/rent at \$([\d,]+) in year one/), lender = written(/public lender.s rate[^$]*\$([\d,]+), under market/);
const SAYS = [
  // the week
  `Groceries ${n(H.grocery)} of 20 minutes`, `The pharmacy ${n(H.pharmacy)} of 20`, `The doctor ${n(H.clinic)} of 45`, `temple ${n(H.worship)} of 30`, `The library ${n(H.library)} of 30`, `out of town ${n(H.travel)} of 60`,
  `${n(H.j45, 1000)} jobs within 45 minutes`, `A park ${n(H.park)}, and the limit is 10`, `for the ${n(H.pop)} people in the 400-meter square`,
  `each car costs about $${n(C['what households spend'].a_car_a_year, 100)} a year`, `spends about $${n(C['what households spend'].a_household_a_year, 100)} a year`,
  // one park, then the buses
  `Today, ${n(B.today.all_eight)} in 100 people in Poplar Hall`, `near every home, ${n(B.a_park_near_every_home.all_eight)} could`, `The other ${100 - Math.round(B.a_park_near_every_home.all_eight)} in 100 are all too far from a supermarket`,
  // the new bus
  `about $${n(L.cost.a_household, 100)} a year for each household in Poplar Hall`, `gets ${n(B.and_a_bus_every_ten_minutes.all_eight)} in 100 to the whole week`, `${L.along_the_streets.walk_or_this_line_in_20_minutes.average_wait} of ${L.along_the_streets.homes} homes reach that supermarket`, `${L.line.miles.toFixed(1)} miles, from Red Mill Road`, `about ${n(L.cost.bus_hours_a_year, 100)} hours a year`, `over about ${n(L.cost.households)} households`, `is ${n(P.week.one_short_of.park)} in 100`,
  // the neighbors
  `Today only ${n(P.frame.all_eight)}% of us`, `${P.frame.all_eight}% pass and ${n(P.frame.three_or_more_short)}% are three or more`, `about ${n(W.a_supermarket_needs, 100)} people within a fifteen-minute walk`, `has ${n(W.ghent_today, 10)}`, `Poplar Hall has ${n(W.typical_home_today, 100)}`, `The park misses by ${['none', 'one', 'two', 'three', 'four', 'five', 'six'][Math.round(H.park) - 10]} minutes`,
  `Poplar Hall’s ${n(W.typical_home_today, 100)} becomes ${n(W.with_strip_malls_and_centers_filled, 100)}`,
  // the region, and Ghent
  `Do that ${D.the_first_lines.lines} times, and ${n(D.the_first_lines.worse_off.either, 1000)} of us end up`, `So the next ${D.network.lines - D.the_first_lines.lines} lines are for those ${n(D.the_first_lines.worse_off.either, 1000)}`, `That makes ${D.network.lines} lines`, `and ${n(near.whole_week)} in 100 of us could do the whole week`, `about $${n(D.dollars_a_household, 10)} a year for each household, up from $${n(D.todays_dollars_a_household, 10)} today`, `About ${n(stop.gain_one, 10000)} of us would get a stop close by`, `Between ${n(Math.min(D.worse_off.either, D.other_departure_times.worse_off), 1000)} and ${n(Math.max(D.worse_off.either, D.other_departure_times.worse_off), 1000)} would lose a stop or a trip`,
  `${n(far.people_here_now)} in 100 of us who live here now could do the whole week, up from ${n(P.frame.all_eight)} today`, `Count the new neighbors, and it’s ${n(far.whole_week)}.`, `There’d be ${D.network_with_homes.lines} lines instead of ${D.network.lines}, and each household would pay about $${n(D.dollars_a_household - D.network_with_homes.dollars_a_household, 10)} a year less`, `${n(D.network.buses_out)} buses out at once`, `$${n(D.network.millions_a_year)} million a year, plus $${D.kept_across_the_harbor.millions_a_year.toFixed(1)} million`, `They’d cost $${n(D.the_first_lines.millions_a_year)} million a year`, `${n(D.worse_off.either, 100)} would still lose something, or ${n(D.other_departure_times.worse_off, 100)} with the other set`, `${near.whole_week}% with one set of departure times and ${D.other_departure_times.whole_week}% with another`, `about $${n(D.network_with_homes.dollars_a_household, 10)} a household`, `About ${n(D.worse_off_with_homes.either, 100)} people would still lose a stop or a trip, even`, `gets ${n(old.whole_week)} in 100 there`, `With only today’s parks and libraries it’s ${n(D.redrawn.with_todays_parks)} in 100`, `to about ${n(D.network_with_homes.households, 1000)}`, `It costs $${n(D.network_with_homes.millions_a_year)} million a year`, `Of the people here now, ${far.people_here_now}% could do the whole week, and ${far.whole_week.toFixed(1)}% of everyone`, `${n(100 - near.need.pharmacy)}% are more than 20 minutes from a pharmacy and ${n(100 - near.need.grocery)}% from a supermarket`, `up to ${n(M.added, 1000)} of them`, `Green goes from ${n(green('today'))}% to ${n(green('car_free'))}% of Ghent`,
  // the ground
  `about $${n(paid, 10)} a month`, `The going rent is $${n(R.ghent_today.median_gross_rent_a_month)}`, `public loan $${n(lender, 10)}`, `bank loan $${n(bank, 10)}`,
  // the street
  `Roughly ${P.children_5_to_14_within_five_minutes} children live`, `All ${P.children_5_to_14_within_five_minutes} of them`,
];
const DRAWN = [
  `Math.round(${n(P.frame.all_eight)} + ${Math.round(near.whole_week) - Math.round(P.frame.all_eight)} * cam.near)} in 100`, `Math.round(${n(near.whole_week)} + ${Math.round(far.whole_week) - Math.round(near.whole_week)} * cam.then)} in 100`,
  `'${n(W.typical_home_today, 100)} people within a fifteen-minute walk'`, `'${n(W.with_strip_malls_and_centers_filled, 100)} people within a fifteen-minute walk'`, `'${P.children_5_to_14_within_five_minutes} children, five minutes`,
  `$${n(lender, 10)}`, `$${n(paid, 10)}`,
];
const games = place.play.reduce((a, g) => a + g[1], 0), homes = [1, 2, 3].map(k => place.buildings.filter(b => b[0] === k).length);
const TRUE = [
  ['one new bus line, with the parks, gives nearly all of Poplar Hall the week', L.with_parks_and_the_line_but_todays_timetable_elsewhere > 97 && L.along_the_streets.walk_or_this_line_in_20_minutes.average_wait / L.along_the_streets.homes > .95], ['it costs a household less than half of what a car does', L.cost.a_household < C['what households spend'].a_car_a_year / 2],
  ['all of those 39 are short of groceries, and nearly all of a library', Math.abs(B.a_park_near_every_home.short_of.grocery - (100 - B.a_park_near_every_home.all_eight)) < .11 && B.a_park_near_every_home.short_of.library / B.a_park_near_every_home.short_of.grocery > .95],
  ['new neighbors double the people who’d share the bus', (W.with_strip_malls_and_centers_filled - W.typical_home_today) / P.week.people > .95],
  ['a public loan starts at about the going rent, and a bank’s higher', Math.abs(lender / R.ghent_today.median_gross_rent_a_month - 1) < .03 && bank > 1.05 * R.ghent_today.median_gross_rent_a_month],
  ['“Roughly half” rents', P.households_that_rent.percent > 45 && P.households_that_rent.percent < 55], ['most of its streets are posted at 20', P.street_length_by_posted_speed_percent['20'] > 50],
  ['two in three are missing three or more', Math.abs(P.frame.three_or_more_short - 66.7) < 2], ['a household’s buses cost far less than a car', D.dollars_a_household / C['what households spend'].a_car_a_year < .15], ['the drawing has every new line', json('front/region.json').lines.length === D.network.lines && json('front/region.json').lines2.length === D.network_with_homes.lines], ['30 in 100, and 40 after five years of building', /goes from 30\.0% to 40% after 21,807 homes/.test(text('data/bikeweek/README.md').replace(/\s+/g, ' ')) && Math.round(21807 / 4319) === 5], ['the bigger map costs a household less', D.network_with_homes.dollars_a_household < D.dollars_a_household], ['Ghent’s people nearly double', T.people.car_free / T.people.today > 1.85 && T.people.car_free / T.people.today < 2],
  [`the drawing has ${games} children playing`, games === P.children_5_to_14_within_five_minutes], ['the sources say how many homes the two new parks reach', page.includes(`They put ${K.two_new_parks.reach} of the ${K.short_of_one} orange homes within ten minutes`) && page.includes(`One park alone reaches ${K.one_new_park.reaches}.`)],
  ['the homes a path would reach', page.includes(`Of the ${K.left_over.homes} left over, ${K.left_over.within_170_m_of_todays_park} are within 170 meters of the park`) && K.left_over.homes === K.short_of_one - K.two_new_parks.reach],
  ['the drawing’s homes are the study’s', homes[0] === K.near_a_park_today && homes[1] === K.two_new_parks.reach && homes[1] + homes[2] === K.short_of_one], ['two parks reach nearly every home that’s too far from one', K.two_new_parks.reach / K.short_of_one > .95 && page.includes('Two new parks, in the right places, would reach nearly every home')],
];
const wrong = [...SAYS.filter(s => !page.includes(s)).map(s => `the page doesn’t say “${s}”`), ...DRAWN.filter(s => !drawing.includes(s)).map(s => `the drawing doesn’t say “${s}”`), ...TRUE.filter(t => !t[1]).map(t => `not so: ${t[0]}`)];
if (wrong.length) { console.error(wrong.join('\n')); process.exit(1); }
console.log(`${SAYS.length + DRAWN.length + TRUE.length} numbers on the front page match what was measured`);
