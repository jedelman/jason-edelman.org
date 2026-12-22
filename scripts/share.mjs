/**
 * What a page shows when its link is shared, and its tab icon.
 *
 * build.mjs calls addShareTags() on every HTML file in public/, so a new page (a watch digest, a journal
 * entry) gets a preview without anyone writing tags. It only fills gaps: a tag a page already has stays as
 * the page wrote it. The title and description come from the page's own <title> and meta description; only
 * the picture comes from here, one per section. The pictures in img/share/ are drawn by scripts/share-cards.mjs.
 *
 * SECTIONS: the first folder of the path → its card.
 *   title, line   what the card says: words already on the site, never new ones
 *   say           instead of title and line: one large sentence
 *   pic           a picture beside the words, a path in this repo (crop: [x, y, w, h] in its pixels)
 *   maps          the Today / Unsprawled pair instead of a picture
 *   image, alt    a picture made elsewhere, used as it is
 *   site          og:site_name, when the section goes by its own name
 */
export const DOMAIN = 'https://jason-edelman.org';

export const SECTIONS = {
  '': { file: 'home', say: 'Together, we can create new and better ways of being.' },
  'cv': { title: 'Curriculum vitae', line: 'Leader, organizer, analyst, developer. Social cybernetics for the next economy.' },
  'urbanism': { title: 'Urbanism', line: '“The way cities work is not working for most of us, and this is what I aim to change.”', pic: 'img/projects/street-smarts.webp' },
  'upcycle-suburbs': { site: 'Upcycle the Suburbs', title: 'Upcycle the Suburbs', maps: true },
  'ghent-streets': { site: 'Ghent Streets', image: '/ghent-streets/assets/media/hero-801-share.jpg', alt: "801 Stockley Gardens in Ghent Streets' parcel explorer, its porch set as a bistro under string lights." },
  'dev-journal': { title: 'Dev Journal', line: 'What we built, what broke, what we learned.' },
  'talks': { title: 'Navigating GenAI in Higher Education', line: '“The most important question: who decides?”' },
  'workshop': { title: 'Under Development', line: 'Prototypes, private builds, and projects I’ve set aside.' },
  'atlas-of-care': { site: 'Atlas of Care', title: 'Atlas of Care', line: 'What do you do to hold the world together? Who does that for you?', pic: 'img/projects/atlas-of-care.webp' },
  'broadsheet': { site: 'Broadsheet', title: 'Broadsheet', line: 'If you could publish a newspaper, what would be on the front page?', pic: 'img/projects/broadsheet.webp' },
  'library': { site: 'Library', title: 'Library', line: 'A lending library with no server of its own.', pic: 'img/projects/library.webp' },
  'scout-two': { title: 'Scout Two', line: 'Scout’s Nervous System', pic: 'img/projects/scout-two.webp' },
  'operator-field': { title: 'Operator Field', line: 'A touch instrument for designing FM synth patches.', pic: 'img/projects/operator-field.webp' },
  'mithlond': { site: 'Mithlond', title: 'Mithlond', line: 'Community Compute for Hampton Roads', pic: 'img/projects/mithlond.webp' },
  'abolish-lawns': { site: 'Abolish Lawns', title: 'Abolish Lawns', line: 'The American lawn is an enforced land use regime. It should be abolished.', pic: 'img/projects/abolish-lawns.webp' },
  'eastside-commons': { site: 'Eastside Commons', title: 'Eastside Commons', line: 'Military Circle Master Plan', pic: 'img/projects/eastside-commons.webp' },
  'qri': { title: 'ORI', line: 'Optical Resonator Inference', pic: 'img/projects/qri.webp' },
  'dawn-chorus': { site: 'Dawn Chorus', title: 'Dawn Chorus', pic: 'dawn-chorus/a1-first-dawn-whole-land.png', crop: [330, 138, 800, 500] },
  'greenstone': { title: 'Greenstone', line: 'An original soulslike in a patchwork of 128 fields whose hedges are home to everybeast.' },
  'folded-arms': { title: 'Folded Arms', line: 'An open-city game about organizing, set in Barcelona in the 1890s.' },
  'like-fractal': { title: 'Like Fractal', line: 'Bluesky, but every post is a like, and the only thing you can do is like a like.' },
  'like-tower': { file: 'like-fractal', title: 'Like Fractal' },
};

/** The card for a path in public/: { url, alt, site, own } (own: drawn here, 1200 x 630). */
export function cardFor(rel) {
  const top = rel.includes('/') ? rel.split('/')[0] : '';
  const known = SECTIONS[top] ? top : '';
  const s = SECTIONS[known];
  return {
    url: DOMAIN + (s.image || `/img/share/${s.file || known}.jpg`),
    alt: s.alt || s.say || (s.maps
      ? 'Two maps of Hampton Roads: today, homes spread across most of the land; unsprawled, the same people gathered in clusters, with the land they left given back.'
      : [s.title, s.line].filter(Boolean).join(': ')),
    site: s.site || 'Jason Edelman',
    own: !s.image,
  };
}

const attr = (s) => s.replace(/&(?!#?\w+;)/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

/** Fill in a page's missing share tags and icon. rel is its path in public/. Returns the page, changed or not. */
export function addShareTags(html, rel) {
  const end = html.indexOf('</head>');
  if (end < 0) return html;
  const head = html.slice(0, end);
  // Only real tags count: a page's comments and scripts can mention one.
  const tags = head.replace(/<!--[\s\S]*?-->|<(script|style)\b[\s\S]*?<\/\1>/gi, '');
  const meta = (key) => {
    const m = tags.match(new RegExp(`<meta\\b[^>]*\\b(?:property|name)=["']${key}["'][^>]*>`, 'i'));
    return m ? (m[0].match(/\bcontent="([^"]*)"/i) || m[0].match(/\bcontent='([^']*)'/i) || [, ''])[1] : null;
  };
  const card = cardFor(rel);
  const title = (tags.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [, ''])[1].replace(/\s+/g, ' ').trim();
  const path = '/' + rel.replace(/(^|\/)index\.html$/, '$1').replace(/\.html$/, '');
  const out = [];
  const add = (key, value, kind = 'property') => { if (value && meta(key) === null) out.push(`<meta ${kind}="${key}" content="${attr(value)}">`); };

  add('og:type', 'website');
  add('og:site_name', card.site);
  add('og:title', title);
  add('og:description', meta('description'));
  add('og:url', DOMAIN + path);
  if (meta('og:image') === null) {
    out.push(`<meta property="og:image" content="${card.url}">`);
    if (card.own) out.push('<meta property="og:image:width" content="1200">', '<meta property="og:image:height" content="630">');
    add('og:image:alt', card.alt);
  }
  add('twitter:card', 'summary_large_image', 'name');
  if (!/<link\b[^>]*\brel=["'][^"']*\bicon\b/i.test(tags)) {
    out.push('<link rel="icon" href="/favicon.ico" sizes="32x32">', '<link rel="icon" href="/favicon.svg" type="image/svg+xml">',
      '<link rel="apple-touch-icon" href="/apple-touch-icon.png">');
  }
  if (!out.length) return html;
  return `${head.trimEnd()}\n  ${out.join('\n  ')}\n${html.slice(end)}`;
}
