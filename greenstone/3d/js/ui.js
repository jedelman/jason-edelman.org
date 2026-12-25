// Everything on the glass: the HUD, what she can do, talk, menus, notices.
//
// Other systems call say, menu, notice, toast and boss; nothing else writes to the page. While a talk or a menu is open
// `modal` is true and the world stands still.
const $ = (id) => document.getElementById(id);

export function makeUI(X) {
  const { input } = X;
  let talk = null, menu = null, toastText = '', toastT = 0, noticeText = null, noticeT = 0, placeShown = '', placeT = 0, helpMode = 'keys';
  const HELP = {
    keys: 'Move WASD · run Shift · turn the camera with the mouse, or Q and C · act E',
    pad: 'Move with the left stick · run B · turn the camera with the right stick · act Ⓐ',
    touch: 'Left thumb moves (push far to run) · right thumb turns the camera · ● acts',
  };
  const ui = {
    get modal() { return !!(talk || menu); },
    hint: (verb) => ({ act: { keys: 'E', pad: 'Ⓐ', touch: '●' } }[verb]?.[input.mode] || ''),
    /** Somebeast speaks. lines: strings, or functions run when they're reached. Resolves when it's over. */
    say(who, lines) { return new Promise((done) => { talk = { who, lines: [...lines], i: 0, done }; input.release(); step(); }); },
    /** A list to choose from. opts: [{ label, small, cost, disabled, go }]. Resolves with the choice, or null if left. */
    menu(title, opts, { lede = '' } = {}) { return new Promise((done) => { menu = { title, lede, opts, sel: Math.max(0, opts.findIndex((o) => !o.disabled)), done }; input.release(); }); },
    /** Large words in the middle of the screen: a captain down, a piece of Mercy found. */
    notice(big, small = '', { red = false } = {}) { noticeText = { big, small, red }; noticeT = red ? 2.6 : 4.2; },
    /** One line, for something small. */
    toast(text, t = 4) { toastText = text; toastT = t; },
    /** A captain's name and life along the foot of the screen; null takes it away. */
    boss(b) { ui._boss = b; },
    close() { talk?.done(); talk = null; menu?.done(null); menu = null; },
    /** For tests: what's open. */
    get state() { return { talk: talk && { who: talk.who, line: talk.lines[talk.i] }, menu: menu && { title: menu.title, sel: menu.sel, opts: menu.opts.map((o) => o.label) }, toast: toastT > 0 ? toastText : '', notice: noticeT > 0 ? noticeText : null }; },
    update,
  };
  function step() {
    while (talk && talk.i < talk.lines.length && typeof talk.lines[talk.i] === 'function') { talk.lines[talk.i](); talk.i++; }
    if (talk && talk.i >= talk.lines.length) { const d = talk.done; talk = null; d(); }
  }
  /** Every step, last. h: what main.js gathered { prompt, read, place, status, log, chron, fade }. */
  function update(dt, h) {
    if (talk) { if (input.hit.act || input.hit.ok || input.hit.strike || input.hit.roll) { talk.i++; step(); } }
    else if (menu) {
      const n = menu.opts.length, go = (d) => { for (let k = 0; k < n; k++) { menu.sel = (menu.sel + d + n) % n; if (!menu.opts[menu.sel].disabled) break; } };
      if (input.hit.up) go(-1);
      if (input.hit.down) go(1);
      const pick = input.digit ? input.digit - 1 : input.hit.ok || input.hit.act || input.hit.strike ? menu.sel : -1;
      if (menu.opts[pick] && !menu.opts[pick].disabled) { const o = menu.opts[pick], d = menu.done; menu = null; o.go?.(); d(o); }
      else if (input.hit.back || input.hit.menu) { const d = menu.done; menu = null; d(null); }
    }
    toastT = Math.max(0, toastT - dt); noticeT = Math.max(0, noticeT - dt);
    if (h.place !== placeShown) { placeShown = h.place; placeT = 0; $('place').textContent = h.place; }
    placeT += dt;
    $('place').style.opacity = String(Math.max(0, Math.min(1, placeT * 3, (3.2 - placeT) * 1.5)));
    const p = h.prompt;
    const text = talk ? `${talk.who}: ${talk.lines[talk.i]}` : menu ? `${menu.title}  ${menu.opts.map((o, i) => (i === menu.sel ? `[${o.label}]` : o.label)).join('  ')}` : p ? (p.go ? `${ui.hint('act')}  ${p.text}` : p.text) : '';
    if ($('prompt').textContent !== text) $('prompt').textContent = text;
    $('prompt').style.opacity = text ? '1' : '0';
    const read = noticeT > 0 && noticeText ? `${noticeText.big}. ${noticeText.small}` : toastT > 0 ? toastText : h.read;
    if ($('read').textContent !== read) $('read').textContent = read;
    $('status').textContent = h.status; $('log').textContent = h.log;
    $('chron').replaceChildren(...h.chron.map((x) => { const el = document.createElement('div'); el.textContent = x.text; el.style.opacity = String(x.opacity); return el; }));
    $('act').hidden = input.mode !== 'touch';
    if (input.mode !== helpMode) { helpMode = input.mode; $('help').textContent = HELP[helpMode] || HELP.keys; }
    $('fade').style.opacity = String(h.fade);
  }
  $('act').addEventListener('touchstart', (e) => { e.preventDefault(); input.pressAct(); }, { passive: false });
  $('act').addEventListener('click', () => input.pressAct());
  return ui;
}
