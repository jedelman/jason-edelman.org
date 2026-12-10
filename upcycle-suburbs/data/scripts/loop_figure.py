"""Draw the money loop from flows.json: today, and a year after the move under the market and the climate fund.

    python3 data/scripts/loop_figure.py           # the seven cities -> data/figures/loop.html
    python3 data/scripts/loop_figure.py norfolk   # Norfolk alone   -> data/figures/loop-norfolk.html

The region's run also writes unsprawl-hr/loop.json, the flows and the story the Unsprawled page draws its loop from.

Standalone pages with the numbers inside them (they stay off the site, like the rest of data/). Rerun after
unsprawl_flows.py. Norfolk alone holds pay at today's while its households grow by a third, so the region is the honest
loop; Norfolk's is kept for comparison.
"""
import sys
import json
import os

HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.normpath(os.path.join(HERE, ".."))
SRC = os.path.join(DATA, "output", "flows.json")
OUT = {"region": os.path.join(DATA, "figures", "loop.html"),
       "norfolk": os.path.join(DATA, "figures", "loop-norfolk.html")}
PAGE_JSON = os.path.normpath(os.path.join(DATA, "..", "unsprawl-hr", "loop.json"))

PAGE = r"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>__TITLE__</title>
<link href="https://fonts.googleapis.com/css2?family=Public+Sans:wght@400;600;800&display=swap" rel="stylesheet">
<style>
  :root {
    color-scheme: light dark;
    --bg: light-dark(#ffffff, #121417);
    --panel: light-dark(#f4f7fb, #1a1e23);
    --ink: light-dark(#16191d, #eceef0);
    --muted: light-dark(#5b6470, #a3abb5);
    --rule: light-dark(#d9dee5, #2c323a);
    --in: light-dark(#257de0, #338ced);
    --out: light-dark(#f47230, #e76624);
    --fund: light-dark(#00b894, #00a888);
    --local: light-dark(#8d97a3, #6f7a87);
  }
  * { box-sizing: border-box; }
  body { margin: 0; background: var(--bg); color: var(--ink); font: 16px/1.5 "Public Sans", system-ui, sans-serif; }
  main { max-width: 1060px; margin: 0 auto; padding: 32px 20px 64px; }
  h1 { font-size: 1.6rem; font-weight: 800; margin: 0 0 6px; letter-spacing: -0.01em; }
  .lede { color: var(--muted); margin: 0 0 20px; max-width: 46rem; }
  .controls { display: flex; flex-wrap: wrap; gap: 6px; margin: 0 0 14px; }
  .controls button { font: inherit; font-size: .9rem; padding: 7px 12px; border-radius: 8px; border: 1px solid var(--rule);
    background: var(--panel); color: var(--ink); cursor: pointer; }
  .controls button[aria-pressed="true"] { background: var(--ink); color: var(--bg); border-color: var(--ink); }
  .stage { display: grid; grid-template-columns: minmax(0, 1fr) 280px; gap: 20px; align-items: start; }
  @media (max-width: 860px) { .stage { grid-template-columns: 1fr; } }
  svg { width: 100%; height: auto; display: block; }
  .node rect { fill: var(--panel); stroke: var(--rule); }
  .node text { fill: var(--ink); font-weight: 600; font-size: 15px; text-anchor: middle; }
  .node .sub { fill: var(--muted); font-weight: 400; font-size: 12px; }
  .flow { fill: none; stroke-linecap: butt; transition: stroke-width .5s ease, opacity .4s ease; }
  .flow.est { stroke-opacity: .5; }
  .flow.est.thin { stroke-dasharray: 6 4; stroke-opacity: .8; }
  .hit { fill: none; stroke: transparent; cursor: pointer; }
  .vlabel { font-size: 12px; fill: var(--ink); paint-order: stroke; stroke: var(--bg); stroke-width: 4px;
    stroke-linejoin: round; transition: opacity .4s ease; pointer-events: none; }
  .k-in { stroke: var(--in); } .k-out { stroke: var(--out); } .k-fund { stroke: var(--fund); } .k-local { stroke: var(--local); }
  .dim .flow { opacity: .18; } .dim .flow.on { opacity: 1; }
  aside { background: var(--panel); border-radius: 12px; padding: 16px 18px; }
  aside h2 { font-size: 1rem; margin: 0 0 8px; }
  aside p { margin: 0 0 10px; font-size: .95rem; }
  .big { font-size: 1.7rem; font-weight: 800; line-height: 1.1; display: block; }
  .key { display: flex; flex-wrap: wrap; gap: 14px; margin: 10px 0 0; font-size: .85rem; color: var(--muted); }
  .key span { display: inline-flex; align-items: center; gap: 6px; }
  .key i { width: 22px; height: 0; border-top: 5px solid; display: inline-block; }
  .key i.est { border-top-style: dashed; }
  .tip { position: fixed; pointer-events: none; background: var(--ink); color: var(--bg); padding: 8px 10px; border-radius: 8px;
    font-size: .85rem; max-width: 300px; opacity: 0; transition: opacity .12s; z-index: 5; }
  table { border-collapse: collapse; width: 100%; font-size: .9rem; margin-top: 8px; }
  th, td { text-align: left; padding: 6px 8px; border-bottom: 1px solid var(--rule); vertical-align: top; }
  td.n { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
  details { margin-top: 24px; }
  summary { cursor: pointer; font-weight: 600; }
  .notes { color: var(--muted); font-size: .9rem; max-width: 50rem; }
</style>
</head>
<body>
<main>
  <h1>__TITLE__</h1>
  <p class="lede">Money a year, in 2022 dollars. Blue comes into __WHERE__ from outside, orange leaves, grey goes round
  inside, and green is the climate fund. Paler lines are estimates; full-strength ones are measured. Line width is the money.</p>
  <div class="controls" role="group" aria-label="State">
    <button data-s="today" aria-pressed="true">Today</button>
    <button data-s="market" aria-pressed="false">After the move: the market</button>
    <button data-s="fund" aria-pressed="false">After the move: the climate fund</button>
    <button data-s="after_2084" aria-pressed="false">After the bonds are repaid</button>
  </div>
  <div class="stage">
    <svg id="loop" viewBox="0 0 1000 650" role="img" aria-labelledby="loop-title">
      <title id="loop-title">Money flows between households, firms, local government, federal and state government,
      landholders, the climate fund and the world outside __WHERE__</title>
      <defs id="defs"></defs>
      <g id="flows"></g>
      <g id="labels"></g>
      <g id="nodes"></g>
    </svg>
    <aside id="story" aria-live="polite"></aside>
  </div>
  <div class="key">
    <span><i style="border-color:var(--in)"></i>comes in from outside __WHERE__</span>
    <span><i style="border-color:var(--out)"></i>leaves __WHERE__</span>
    <span><i style="border-color:var(--local)"></i>goes round inside</span>
    <span><i style="border-color:var(--fund)"></i>the climate fund</span>
    <span><i style="border-color:var(--muted);opacity:.5"></i>estimated (thin ones dashed)</span>
  </div>
  <details open>
    <summary>Every flow, as a table</summary>
    <table><thead><tr><th>From</th><th>To</th><th>What</th><th class="n">A year</th><th class="n">Against today</th></tr></thead>
    <tbody id="rows"></tbody></table>
  </details>
  <details>
    <summary>How the numbers were made</summary>
    <div class="notes">__NOTES__
    </div>
  </details>
</main>
<div class="tip" id="tip" role="tooltip"></div>
<script>
const D = __DATA__;
const P = __PLACE__;
const NODES = {
  federal:     { x: 300, y: 62,  label: "Federal and state", sub: P.gov },
  outside:     { x: 800, y: 62,  label: P.outside, sub: "the rest of the world" },
  households:  { x: 190, y: 330, label: "Households", sub: P.residents },
  firms:       { x: 680, y: 330, label: "Firms", sub: P.firms },
  city:        { x: 440, y: 590, label: P.city, sub: "local government" },
  landholders: { x: 90,  y: 590, label: "Landholders", sub: "whoever holds the land" },
  fund:        { x: 880, y: 590, label: "Climate fund", sub: "the trust and its bonds" },
};
const W = 150, H = 50;
const MAXV = Math.max(...Object.values(D.states).flat().map(f => f.value));
const SCALE = 46 / MAXV;                      // px of line per dollar a year: the widest flow is 46 px
const svg = document.getElementById("loop");
const $ = id => document.getElementById(id);
const fmt = v => Math.abs(v) >= 1e9 ? `$${(v / 1e9).toFixed(2)}B` : `$${Math.round(v / 1e6).toLocaleString()}M`;
const sgn = v => (v > 0 ? "+" : v < 0 ? "−" : "") + fmt(Math.abs(v)).replace("$-", "$");
const key = f => `${f.from}>${f.to}>${f.label.split(":")[0].split(",")[0].slice(0, 26)}`;

// a stable identity for each flow across states, so the lines can grow and shrink
const ALL = new Map();
for (const s of Object.keys(D.states)) for (const f of D.states[s]) {
  let k = f.from + ">" + f.to + ">" + (f.label.startsWith("land rent") ? "land" : f.label.startsWith("household spending") ? "spend"
          : f.label.startsWith("car spending that") ? "carpay" : f.label.startsWith("car spending on") ? "carleak"
          : f.label.startsWith("property tax") ? "tax" : f.label.slice(0, 18));
  f._k = k; if (!ALL.has(k)) ALL.set(k, f);
}
// lay each flow out once: pairs of nodes get stacked curves, each direction on its own side
const pairs = {};
for (const [k, f] of ALL) { const p = [f.from, f.to].sort().join("|"); (pairs[p] = pairs[p] || []).push(k); }
const geom = {};
for (const [p, ks] of Object.entries(pairs)) {
  ks.sort();
  const byDir = {};
  ks.forEach(k => { const f = ALL.get(k); const d = f.from < f.to ? 1 : -1; (byDir[d] = byDir[d] || []).push(k); });
  for (const [d, list] of Object.entries(byDir)) list.forEach((k, i) => { geom[k] = { side: +d, rank: i }; });
}
function pathFor(f, w) {
  const a = NODES[f.from], b = NODES[f.to], g = geom[f._k];
  const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy);
  const nx = -dy / len, ny = dx / len;                 // normal
  const bend = 32 + g.rank * 50;                       // each direction bends to its own left, so the two sides part
  const cx = (a.x + b.x) / 2 + nx * bend, cy = (a.y + b.y) / 2 + ny * bend;
  const q = t => [(1 - t) ** 2 * a.x + 2 * (1 - t) * t * cx + t * t * b.x, (1 - t) ** 2 * a.y + 2 * (1 - t) * t * cy + t * t * b.y];
  const inside = (pt, n) => Math.abs(pt[0] - n.x) < W / 2 + 4 && Math.abs(pt[1] - n.y) < H / 2 + 4;
  let t0 = 0, t1 = 1;
  while (t0 < .5 && inside(q(t0), a)) t0 += .005;
  while (t1 > .5 && inside(q(t1), b)) t1 -= .005;
  const head = Math.max(10, w * 0.9 + 6);               // leave room for the arrowhead
  const segLen = (() => { let L = 0, p = q(t1); for (let t = t1; t > t0; t -= .005) { const r = q(t); L += Math.hypot(r[0] - p[0], r[1] - p[1]); p = r; if (L > head) return t; } return t0; })();
  const tEnd = segLen;
  // re-express the trimmed curve as a quadratic between t0 and tEnd
  const P0 = q(t0), P2 = q(tEnd);
  const tm = (t0 + tEnd) / 2, M = q(tm);
  const C = [2 * M[0] - (P0[0] + P2[0]) / 2, 2 * M[1] - (P0[1] + P2[1]) / 2];
  const tip = q(t1), back = q(tEnd);
  const ang = Math.atan2(tip[1] - back[1], tip[0] - back[0]);
  return { d: `M${P0[0].toFixed(1)},${P0[1].toFixed(1)} Q${C[0].toFixed(1)},${C[1].toFixed(1)} ${P2[0].toFixed(1)},${P2[1].toFixed(1)}`,
           mid: q((t0 + t1) / 2), at: t => q(t0 + (t1 - t0) * t), tip, ang, head };
}
const ns = "http://www.w3.org/2000/svg";
const el = (n, a) => { const e = document.createElementNS(ns, n); for (const k in a) e.setAttribute(k, a[k]); return e; };
const lines = {};
for (const [k, f] of ALL) {
  const g = el("g", { "data-k": k });
  const path = el("path", { class: `flow k-${f.kind}${f.measured ? "" : " est"}` });
  const arrow = el("path", { class: `flow k-${f.kind}`, style: "stroke-width:0" });
  const hit = el("path", { class: "hit", "stroke-width": 18, tabindex: 0 });
  g.append(path, arrow, hit); $("flows").append(g);
  const lab = el("text", { class: "vlabel", "text-anchor": "middle" }); $("labels").append(lab);
  lines[k] = { g, path, arrow, hit, lab };
}
for (const [id, n] of Object.entries(NODES)) {
  const g = el("g", { class: "node", id: "n-" + id });
  g.append(el("rect", { x: n.x - W / 2, y: n.y - H / 2, width: W, height: H, rx: 10 }));
  const t = el("text", { x: n.x, y: n.y - 3 }); t.textContent = n.label;
  const s = el("text", { x: n.x, y: n.y + 15, class: "sub" }); s.textContent = n.sub;
  g.append(t, s); $("nodes").append(g);
}
const today = Object.fromEntries(D.states.today.map(f => [f._k, f.value]));
const STORY = __STORY__;
function show(state) {
  const cur = Object.fromEntries(D.states[state].map(f => [f._k, f]));
  for (const [k, L] of Object.entries(lines)) {
    const f = cur[k], v = f ? f.value : 0, base = ALL.get(k);
    const w = v > 0 ? Math.max(1.5, v * SCALE) : 0;
    const p = pathFor(f || base, w);
    L.path.setAttribute("d", p.d); L.hit.setAttribute("d", p.d);
    L.path.style.strokeWidth = w; L.path.style.opacity = v > 0 ? 1 : 0;
    L.path.classList.toggle("thin", w < 5);
    const h = p.head, a = p.ang, [x, y] = p.tip, hw = Math.max(5, w / 2 + 4);
    const bx = x - Math.cos(a) * h, by = y - Math.sin(a) * h;
    L.arrow.setAttribute("d", `M${x},${y} L${bx - Math.sin(a) * hw},${by + Math.cos(a) * hw} L${bx + Math.sin(a) * hw},${by - Math.cos(a) * hw} Z`);
    L.arrow.style.fill = getComputedStyle(L.path).stroke;
    L.arrow.style.opacity = v > 0 ? ((f || base).measured ? 1 : .6) : 0;
    L.lab.textContent = v >= MAXV * 0.03 || (f && ["land", "fund"].some(s => k.includes(s))) || (f && f.kind === "fund") ? fmt(v) : "";
    L.lab.style.opacity = v > 0 ? 1 : 0;
    L.f = f; L.v = v; L.p = p;
  }
  // place value labels along their lines where they don't collide with each other or with the nodes
  const boxes = Object.values(NODES).map(n => [n.x - W / 2 - 4, n.y - H / 2 - 4, n.x + W / 2 + 4, n.y + H / 2 + 4]);
  const hits = (b) => boxes.some(o => b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1]);
  const order = Object.entries(lines).filter(([, L]) => L.lab.textContent).sort((a, b) => b[1].v - a[1].v);
  for (const [, L] of order) {
    const w = L.lab.textContent.length * 7 + 10, h = 20;
    let best = null;
    for (const t of [.5, .4, .6, .32, .68, .25, .75, .45, .55]) {
      const [x, y] = L.p.at(t), b = [x - w / 2, y - h / 2, x + w / 2, y + h / 2];
      if (!hits(b)) { best = [x, y, b]; break; }
    }
    if (!best) { const [x, y] = L.p.at(.5); best = [x, y, [x - w / 2, y - h / 2, x + w / 2, y + h / 2]]; }
    boxes.push(best[2]);
    L.lab.setAttribute("x", best[0]); L.lab.setAttribute("y", best[1] + 4);
  }
  document.querySelectorAll(".controls button").forEach(b => b.setAttribute("aria-pressed", b.dataset.s === state));
  $("story").innerHTML = STORY[state];
  $("rows").innerHTML = D.states[state].slice().sort((a, b) => b.value - a.value).map(f => {
    const d = f.value - (today[f._k] || 0);
    return `<tr><td>${NODES[f.from].label}</td><td>${NODES[f.to].label}</td><td>${f.label}${f.measured ? "" : ""}</td>` +
           `<td class="n">${fmt(f.value)}</td><td class="n">${state === "today" || Math.abs(d) < 5e5 ? "" : sgn(d)}</td></tr>`;
  }).join("");
}
const tip = $("tip");
for (const [k, L] of Object.entries(lines)) {
  const on = e => {
    if (!L.v) return;
    const d = L.v - (today[k] || 0);
    tip.innerHTML = `<b>${fmt(L.v)}</b> a year · ${L.f.measured ? "measured" : "estimated"}<br>${L.f.label}` +
      (Math.abs(d) >= 5e5 && document.querySelector('[aria-pressed="true"]').dataset.s !== "today" ? `<br>${sgn(d)} against today` : "");
    tip.style.opacity = 1; svg.classList.add("dim"); L.path.classList.add("on"); L.arrow.classList.add("on");
    const r = (e.clientX ? e : L.hit.getBoundingClientRect());
    tip.style.left = Math.min((e.clientX || r.left) + 14, innerWidth - 320) + "px";
    tip.style.top = ((e.clientY || r.top) + 14) + "px";
  };
  const off = () => { tip.style.opacity = 0; svg.classList.remove("dim"); L.path.classList.remove("on"); L.arrow.classList.remove("on"); };
  L.hit.addEventListener("pointermove", on); L.hit.addEventListener("pointerleave", off);
  L.hit.addEventListener("focus", on); L.hit.addEventListener("blur", off);
}
document.querySelectorAll(".controls button").forEach(b => b.addEventListener("click", () => show(b.dataset.s)));
show(new URLSearchParams(location.search).get("s") || "today");
</script>
</body>
</html>
"""


def main():
    scope = (sys.argv[1:] or ["region"])[0]
    o = json.load(open(SRC))
    region = scope == "region"
    L = o["loop_region" if region else "loop_norfolk"]
    fund = o["climate_fund_region" if region else "climate_fund"]
    st = L["states"]
    get = lambda s, pre: next((f["value"] for f in st[s] if f["label"].startswith(pre)), 0.0)
    M = lambda v: f"${v / 1e9:,.2f}B" if abs(v) >= 1e9 else f"${v / 1e6:,.0f}M"
    spend_today = get("today", "household spending")
    leak_today = get("today", "car spending on")
    charge = fund["charge_per_household_a_year"]
    res = f"{L['residents_share_of_pay_earned_here'] * 100:.0f}%"
    if region:
        place = {"gov": "government, outside the region", "outside": "Outside the region",
                 "residents": "the region's residents", "firms": "in the region", "city": "The seven cities"}
        where, here, title = "the seven cities", "in the region", "The region's money loop, today and after the move"
        notes = f"""
      <p>The seven cities are Chesapeake, Hampton, Newport News, Norfolk, Portsmouth, Suffolk and Virginia Beach. Pay is
      BEA's county earnings for 2022. The region's residents earn {res} of the pay earned in the seven cities, so each kind
      of pay is split in that proportion between residents and people living outside them. Benefits and dividends are
      BEA's too, taxes are the IRS's and BEA's, contracts are USAspending's, and the cities' revenue and aid are the
      Auditor of Public Accounts' figures for fiscal 2022.</p>
      <p>Household spending is personal income times the nation's ratio of spending to income. Car spending is the
      cities' cars (ACS) at $6,470 each; 13 cents of each car dollar pays the people who sell, fuel, fix and insure cars,
      from the Census Bureau's business counts. Land rent is the land under the region's homes at the net rental yield:
      Norfolk's from its assessor; the other six cities' estimated from Norfolk's assessor, their ACS home values and the
      Federal Housing Finance Agency's county land shares for 2022. These are estimates, and they're drawn paler.</p>
      <p>The move reaches the model's frame, {L['frame_households'] / 1e3:,.0f} thousand of the seven cities'
      {L['households'] / 1e3:,.0f} thousand households; the rest stay as they are. The same people stay in the region,
      so pay is held at today's. After the move households have 0.34 fewer cars each, from the car study's two slopes
      stretched to the new density. Under the market, that saving is bid into land rent, and the land rent of the ground
      given back moves to the new city's ground. Under the climate fund, the trust holds the new city's ground and
      charges ${charge:,.0f} a household a year until the last bond is repaid, about 2084, built on Norfolk's rules. The
      street money freed pays stewards. Flows the data doesn't measure (imports, business to business, saving) aren't
      drawn.</p>
      <p>Source: <code>upcycle-suburbs/data/scripts/unsprawl_flows.py</code>, <code>loop_region</code> and
      <code>climate_fund_region</code> in <code>flows.json</code>.</p>"""
    else:
        place = {"gov": "government, outside Norfolk", "outside": "Outside Norfolk", "residents": "Norfolk's residents",
                 "firms": "in Norfolk", "city": "City of Norfolk"}
        where, here, title = "Norfolk", "in Norfolk", "Norfolk's money loop, today and after the move"
        notes = f"""
      <p>Pay is BEA's county earnings for 2022. Norfolk's residents earn {res} of the pay earned in Norfolk, so each kind
      of pay is split in that proportion between residents and people living outside the city. Benefits and dividends
      are BEA's too, taxes are the IRS's and BEA's, contracts are USAspending's, and the city's revenue and aid are the
      Auditor of Public Accounts' figures for fiscal 2022.</p>
      <p>Household spending is personal income times the nation's ratio of spending to income. Car spending is the city's
      cars (ACS) at $6,470 each; 13 cents of each car dollar pays the people who sell, fuel, fix and insure cars, from the
      Census Bureau's business counts. Land rent is the assessed land under Norfolk's homes at the net rental yield.
      These are estimates, and they're drawn paler.</p>
      <p><b>A flaw, kept in view:</b> the after states count the car saving of Norfolk's households after the move, a third
      more than today, but hold Norfolk's income at today's. The people moving in bring their pay with them. The region's
      loop doesn't have this problem, because the same people stay in it.</p>
      <p>Source: <code>upcycle-suburbs/data/scripts/unsprawl_flows.py</code>, <code>loop_norfolk</code> in
      <code>flows.json</code>.</p>"""
    first = f"""<p><span class="big">{res}</span>of the pay earned {here} goes to people who live here. The rest leaves
          with the commuters.</p>"""
    if region:
        first += f"""
          <p><span class="big">{L['federal_pay_earned_here'] / L['earnings_place_of_work'] * 100:.0f}%</span>of the pay
          earned in the region is federal civilian and military pay, and federal contracts add
          {M(get('today', 'federal contracts'))} a year.</p>"""
    story = {
        "today": f"""<h2>Today</h2>
          {first}
          <p><span class="big">{M(leak_today)}</span>a year leaves with car spending: vehicles, fuel and insurance made
          elsewhere.</p>
          <p><span class="big">{M(get('today', 'land rent'))}</span>a year goes to whoever holds the land under the
          homes.</p>""",
        "market": f"""<h2>After the move: the market</h2>
          <p>Each household keeps 0.34 fewer cars, and {M(leak_today - get('market', 'car spending on'))} a year stops
          leaving.</p>
          <p><span class="big">{M(get('market', 'land rent'))}</span>a year goes to landholders, {M(get('market', 'land rent') - get('today', 'land rent'))}
          more than today: the car saving, bid into the land of the new city.</p>
          <p>Household spending {here} barely moves: {"+" if get('market', 'household spending') >= spend_today else ""}{M(get('market', 'household spending') - spend_today).replace('$-', '−$')} a year.</p>""",
        "fund": f"""<h2>After the move: the climate fund</h2>
          <p><span class="big">{M(get('fund', 'the ground charge'))}</span>a year in ground charges, ${charge:,.0f} a
          household, repays the bonds that bought the new city's land and paid the swaps (${fund['uses']['total'] / 1e9:.1f}B,
          in today's money).</p>
          <p>Landholders get {M(get('fund', 'land rent'))}, on the ground the move doesn't reach.</p>
          <p><span class="big">+{M(get('fund', 'household spending') - spend_today)}</span>a year more household spending
          {here} than today.</p>""",
        "after_2084": f"""<h2>After the bonds are repaid</h2>
          <p>About 2084 the last bond is repaid and the charge can end. One generation pays off the land; the next
          inherits it.</p>
          <p><span class="big">+{M(get('after_2084', 'household spending') - spend_today)}</span>a year more household
          spending {here} than today: what land rent and cars took, kept.</p>
          <p>Or the charge carries on and pays for the next thing. That's a choice for later.</p>""",
    }
    html = (PAGE.replace("__DATA__", json.dumps({"states": st}))
                .replace("__STORY__", json.dumps(story))
                .replace("__PLACE__", json.dumps(place))
                .replace("__NOTES__", notes)
                .replace("__TITLE__", title)
                .replace("__WHERE__", where))
    out = OUT[scope]
    os.makedirs(os.path.dirname(out), exist_ok=True)
    open(out, "w").write(html)
    print("wrote", out)
    if region:
        page = {"states": st, "story": story, "place": place, "where": where,
                "fund_need": fund["uses"]["total"], "charge_per_household": charge,
                "frame_households": L["frame_households"], "households": L["households"]}
        json.dump(page, open(PAGE_JSON, "w"), separators=(",", ":"))
        print("wrote", PAGE_JSON, os.path.getsize(PAGE_JSON), "bytes")


if __name__ == "__main__":
    main()
