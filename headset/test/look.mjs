// Drive the real page with a pretend phone, remote and voice. node headset/test/look.mjs [folder for pictures]
// Add the word link after the folder (or '') for the second half: a valley that came in the link.
// There's no graphics card in the cloud, so it runs small and quick; with a folder it stops at each place for one full-size picture.
import { join } from 'node:path'; import { phone } from './pretend.mjs';
const out = process.argv[2], { page, at, ok, wait, S, key, swipe, shot, enter, close } = await phone({ out, lines: ['put the robin on the ridge', 'and make it sing'] });
const house = n => page.evaluate(n => { const h = inside.houses.find(h => h.name === n); return { state: h.state, kept: h.kept }; }, n);

if (process.argv[3] !== 'link') { // the three practice houses
  await page.goto(at); await enter(); ok('remote says it is connected', /Connected/.test(await page.textContent('#pair-note')));
  let s = await S(); ok(`it opens on Start (${s.here})`, s.here === 'Start' && s.shown === 'Start'); await shot('1-start');
  await key(1, 250); ok('a quick press is not a yes', (await house('Start')).state === 0); await key(1, 1300); ok('a held press is', (await house('Start')).state === 2);
  await swipe(-.3); s = await S(); ok(`a flick goes one house along (${s.here})`, s.here === 'Voice' && Math.abs(s.at - 2) < .05);
  await key(4, 1500); s = await S(); ok(`it shows what it heard, across a pause (${s.heard?.words})`, s.heard?.words === 'put the robin on the ridge and make it sing'); ok('speaking kept nothing', !(await house('Voice')).kept.length); await shot('2-heard');
  await swipe(.3); await swipe(-.3); s = await S(); ok('the words are still there after a swipe away and back', !!s.heard?.words); await key(1, 1300); ok('the pad keeps them', (await house('Voice')).kept.length === 1);
  await swipe(.9); s = await S(); ok(`a long swipe goes two (${s.here})`, s.here === 'Lines'); await key(1, 1300); ok('the lines open', (await S()).chart); await shot('3-lines'); await swipe(.3); s = await S(); ok(`a swipe bends them (${s.bow.toFixed(2)})`, s.bow > 1.05); await key(1, 1300); ok('and they close', !(await S()).chart);
  await page.evaluate(() => document.exitFullscreen()); await wait(300); const r = await page.inputValue('#result'); console.log(r); ok('what was said is there to copy', r.includes('To Voice: put the robin on the ridge and make it sing'));
  await page.reload(); await page.click('#peek'); await wait(900); await page.mouse.move(600, 300); await page.mouse.down(); await page.mouse.move(420, 300, { steps: 6 }); await page.mouse.up(); await wait(700); ok('dragging works on a plain screen', (await S()).here === 'Voice'); await page.click('#leave'); ok('leaving works', await page.isVisible('#go'));
} else { // a valley that came in the link
  const list = [['Orchard', 2, 'Pruned.'], ['Harbor', 1, 'Dredging the north channel.'], ['Library', 0, 'Two shelves or three? The room takes either.'], ['Bakery', 1, ''], ['Mill', 2, ''], ['Ferry', 0, 'Needs a new key before it can run.'], ['Post office', 2, 'All sorted.']];
  await page.goto(`${at}#${Buffer.from(JSON.stringify(list)).toString('base64url')}`); ok('the page says who came', /7 houses.*2 lit, 2 working, 3 dark/.test(await page.textContent('#who'))); if (out) await page.screenshot({ path: join(out, '0-front.png'), fullPage: true });
  await enter(); let s = await S(); const row = await page.evaluate(() => inside.houses.map(h => h.state)); ok(`whoever wants you is in the middle (${row.join('')})`, row[3] === 0 && (row[2] === 0 || row[4] === 0) && row[0] === 2 && row[6] === 2); ok('and it opens there', s.here === 'Library'); await shot('4-valley');
  await swipe(-.6); await wait(200); await shot('5-along'); await key(2, 150); s = await S(); ok('the bottom button is everyone', s.here === 'Everyone'); await shot('6-everyone'); await key(4, 1500); await key(1, 1300); ok('and they can all be told something', await page.evaluate(() => inside.everyone.kept.length === 1)); await key(2, 150); ok('and back', (await S()).here !== 'Everyone');
  await page.evaluate(() => { location.hash = 'not-a-list'; }); await wait(1500); ok('a broken link still opens', await page.evaluate(() => inside.houses.length === 3));
}
await close();
