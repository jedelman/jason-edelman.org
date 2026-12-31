// Stand on the set with the pretend phone and direct it. node headset/test/onset.mjs [folder for pictures]
// Add the word link after the folder (or '') for the second half: a set that came in the link, and a plain screen.
import { phone } from './pretend.mjs';
const out = process.argv[2], { page, at, ok, wait, S, key, swipe, shot, enter, close } = await phone({ path: '/set/', out, size: '.08', lines: ['more reeds along the creek', 'and make it dawn', 'put a ruined mill by the bend', 'lose the trees'] });

if (process.argv[3] !== 'link') {
  await page.goto(at); await enter(); let s = await S(); ok('it says hello', s.note?.title === 'Your set'); const yaw = s.yaw, x = s.eye.x, z = s.eye.z, was = s.live; await shot('1-hello');
  await swipe(-.3); s = await S(); ok(`a swipe turns you (${yaw.toFixed(2)} to ${s.yaw.toFixed(2)})`, s.yaw > yaw + .2); await swipe(0, -.3); ok('and tips you', (await S()).pitch < s.pitch - .1); await swipe(.3, .3);
  await page.evaluate(() => { pad.k = 4; }); await wait(480); ok('it shows it is listening', (await S()).note?.title === 'Listening'); await shot('2-listening'); await wait(900); await page.evaluate(() => { pad.k = 0; }); await wait(900);
  s = await S(); ok(`one breath, two orders: ${s.live.reeds} reeds, ${s.air.light}`, s.live.reeds === was.reeds + 420 && s.air.light === 'dawn' && s.script === 1); ok('and it says so', s.note?.title === 'More reeds. Dawn.'); await shot('3-done');
  await page.evaluate(() => { lines.splice(0, 9, 'put a ruined mill by the bend'); }); await key(4, 500); s = await S(); ok('what it can’t do goes to the crew', s.crew === 1 && s.note?.title === 'One for the crew' && s.script === 1);
  await key(2, 120); s = await S(); ok('the bottom button takes it back', s.live.reeds === was.reeds && s.air.light === 'dusk' && s.script === 0);
  await page.evaluate(() => inside.look(.2, -.2)); await wait(150); await key(1, 200); ok('a quick press goes nowhere', (await S()).eye.x === x); await key(1, 1300, 900); s = await S(); ok(`a held one takes you there (${Math.hypot(s.eye.x - x, s.eye.z - z).toFixed(1)} m)`, Math.hypot(s.eye.x - x, s.eye.z - z) > 2);
  await page.evaluate(() => { lines.splice(0, 9, 'take me up a tree'); }); await key(4, 500, 900); ok('up a tree', (await S()).lift > 5);
  await page.evaluate(() => { inside.direct('put two herons there'); return document.exitFullscreen(); }); await wait(300); const r = await page.inputValue('#result'); console.log(r); ok('it’s all there to copy', /1\. put two herons there \(at/.test(r) && /For the crew\n- put a ruined mill/.test(r) && /The set\nhttp.*#/.test(r));
} else {
  await page.goto(at); await page.click('#peek'); await wait(900); const bare = (await S()).live.reeds; await page.fill('#words', 'taller reeds, and lots of reeds along the creek'); await page.press('#words', 'Enter'); await wait(500); let s = await S(); ok('typing works on a plain screen', s.live.reeds > bare && s.script === 1);
  const link = page.url(); ok('the address is the set', link.includes('#')); if (out) await page.screenshot({ path: `${out}/4-screen.png` }); await page.click('#leave'); await page.goto('about:blank'); await page.goto(link); ok('the link says what it holds', /made with 1 direction\b/.test(await page.textContent('#who'))); if (out) await page.screenshot({ path: `${out}/0-front.png`, fullPage: true });
  await page.click('#peek'); await wait(900); const t = await S(); ok('and the set is standing', t.live.reeds === s.live.reeds); await page.mouse.move(600, 200); await page.mouse.down(); await page.mouse.move(420, 200, { steps: 6 }); await page.mouse.up(); await wait(500); ok('dragging looks around', Math.abs((await S()).yaw - t.yaw) > .1);
  await page.goto('about:blank'); await page.goto(`${at}#nonsense`); await page.click('#peek'); await wait(600); ok('a broken link still opens', (await S()).live.reeds === 90);
}
await close();
