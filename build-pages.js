// Generates the TV pages from the store configs:
//   stores/<store>.json  ->  <store>/<section>.html  (+ <store>/index.html listing them)
//
// Run after adding or editing a store:   npm run build
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const ROOT = __dirname;

// The GitHub repo the live product data is read from (raw.githubusercontent.com).
function repoSlug() {
  try {
    const url = execSync('git config --get remote.origin.url', { cwd: ROOT }).toString().trim();
    const m = url.match(/github\.com[:/](.+?\/.+?)(\.git)?$/);
    if (m) return m[1];
  } catch (e) {}
  return 'Carpe-Omnia/citiRootsMenu';
}

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// "Popular Flower" -> "Popular<br>Flower" so titles sit on two big lines
function titleHtml(title) {
  const i = title.indexOf(' ');
  return i < 0 ? esc(title) : esc(title.slice(0, i)) + '<br>' + esc(title.slice(i + 1));
}

// Delivery truck icon for the delivery-hours pill
const TRUCK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M1.5 5.5h12v10h-12zM13.5 9h4.2l3.3 3.6v2.9h-7.5z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><circle cx="6" cy="17.5" r="2" fill="currentColor"/><circle cx="17.5" cy="17.5" r="2" fill="currentColor"/></svg>';

// "12:00", "18:00" -> "12 – 6 PM"; "11:30", "21:00" -> "11:30 AM – 9 PM"
function clock(t) {
  const [h, m] = String(t).split(':').map(Number);
  return { text: (h % 12 || 12) + (m ? ':' + String(m).padStart(2, '0') : ''), pm: h >= 12 };
}
function hoursLabel(start, end) {
  const a = clock(start), b = clock(end);
  return a.pm === b.pm ? `${a.text} – ${b.text} ${b.pm ? 'PM' : 'AM'}`
    : `${a.text} ${a.pm ? 'PM' : 'AM'} – ${b.text} ${b.pm ? 'PM' : 'AM'}`;
}

function page(store, section, repo) {
  const d = store.display;
  const sources = [
    `https://raw.githubusercontent.com/${repo}/main/data/${store.id}/products.json`,
    `../data/${store.id}/products.json`,
  ].join('|');
  const [a1, a2] = section.accent || ['#c8f169', '#8fd14f'];
  const emblem = d.emblem
    ? `\n    <div class="emblem"><img src="../${esc(d.emblem)}" alt=""></div>` : '';
  // Logo image, or the store's name set in type when there is no logo file
  const wordmark = d.wordmark
    ? `<img class="wordmark" src="../${esc(d.wordmark)}" alt="${esc(store.name)}">`
    : `<span class="wordmark-text">${esc(d.wordmarkText || store.name)}</span>`;
  // Delivery hours, e.g. "delivery": { "start": "12:00", "end": "18:00" }.
  // display.js switches the text to "Delivering now" during those hours.
  const dl = store.delivery;
  const delivery = dl && dl.start && dl.end
    ? `\n    <div class="delivery" data-start="${esc(dl.start)}" data-end="${esc(dl.end)}">${TRUCK}<span>Delivery ${esc(hoursLabel(dl.start, dl.end))}</span></div>` : '';
  // Optional large, faint brand mark behind everything
  const watermark = d.watermark
    ? `\n  <div class="watermark"><img src="../${esc(d.watermark)}" alt=""></div>` : '';
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(store.name)} | ${esc(section.title)}</title>
<link rel="stylesheet" href="../assets/display.css">
</head>
<body data-store="${esc(store.id)}" data-store-theme="${esc(d.theme || store.id)}"
      data-category="${esc(section.title)}" data-sources="${esc(sources)}"${d.orientation ? ` data-orientation="${esc(d.orientation)}"` : ''}${d.rotate ? ` data-rotate="${Number(d.rotate)}"` : ''}
      style="--accent: ${esc(a1)}; --accent-2: ${esc(a2)};${d.background ? ` --pattern: url(../${esc(d.background)});` : ''}"${d.background ? ' class="has-pattern"' : ''}>
<div id="stage">
  <div class="glow one"></div>
  <div class="glow two"></div>${watermark}
  <header>
    <div class="eyebrow">${wordmark}<span class="rule"></span><span class="count"></span></div>${emblem}
    <h1>${titleHtml(section.title)}</h1>
    <p class="tagline">${esc(section.tagline || '')}</p>${delivery}
  </header>
  <div id="slides"></div>
  <footer>
    <div class="dots"></div>
    <div class="bar"><i></i></div>
  </footer>
</div>
<script src="../assets/qrcode.js"></script>
<script src="../assets/display.js"></script>
</body>
</html>
`;
}

function indexPage(store) {
  const links = store.sections
    .map(s => `  <li><a href="${esc(s.id)}.html">${esc(s.title)}</a></li>`).join('\n');
  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><title>${esc(store.name)} TV menus</title>
<meta name="robots" content="noindex">
<style>body{font:24px/1.6 system-ui,sans-serif;background:#111;color:#eee;padding:60px}a{color:#9be873}</style>
</head><body>
<h1>${esc(store.name)} TV menus</h1>
<p>Open one page per TV. Double-click (or press OK twice on the remote) for fullscreen.</p>
<ul>
${links}
</ul>
<p>Add <code>?seconds=20</code> to a link to change how long each product stays up.</p>
</body></html>
`;
}

const repo = repoSlug();
const stores = fs.readdirSync(path.join(ROOT, 'stores')).filter(f => f.endsWith('.json'))
  .map(f => JSON.parse(fs.readFileSync(path.join(ROOT, 'stores', f), 'utf8')));

for (const store of stores) {
  const dir = path.join(ROOT, store.id);
  fs.mkdirSync(dir, { recursive: true });
  for (const section of store.sections) {
    fs.writeFileSync(path.join(dir, `${section.id}.html`), page(store, section, repo));
  }
  fs.writeFileSync(path.join(dir, 'index.html'), indexPage(store));
  console.log(`${store.name}: ${store.sections.map(s => `${store.id}/${s.id}.html`).join(', ')}`);
}
console.log(`Live data is read from github.com/${repo}`);

// ---- Store index for the mobile feed (index.html): data/stores.json ----
// Each store config points at its entry in data/nj-dispensaries.json via "listing",
// which supplies the address and map position used for "miles away".
const listingFile = path.join(ROOT, 'data', 'nj-dispensaries.json');
const listings = fs.existsSync(listingFile)
  ? Object.fromEntries(JSON.parse(fs.readFileSync(listingFile, 'utf8')).dispensaries.map(d => [d.id, d]))
  : {};
const manifest = stores.map(store => {
  const l = listings[store.listing];
  if (!l) console.warn(`! ${store.id}: "listing" ${JSON.stringify(store.listing)} not found in data/nj-dispensaries.json (no distance shown)`);
  return {
    id: store.id,
    name: store.name,
    listing: store.listing || null,
    address: l ? l.address : null,
    city: l ? l.city : null,
    lat: l ? l.lat : null,
    lng: l ? l.lng : null,
    website: l ? l.website : null,
    phone: l ? l.phone : null,
    // Delivery hours from the store config; "deliveryLicensed" is the state
    // listing's delivery flag, kept for a future "delivery available" filter.
    delivery: store.delivery && store.delivery.start ? store.delivery : null,
    deliveryLicensed: l ? !!l.delivery : null,
    display: store.display,
    sections: store.sections.map(s => ({ id: s.id, title: s.title, accent: s.accent })),
    products: `data/${store.id}/products.json`,
  };
});
fs.writeFileSync(path.join(ROOT, 'data', 'stores.json'), JSON.stringify({ stores: manifest }, null, 2) + '\n');

// ---- Directory of every store's TV pages: dir.html ----
// A short link to open on a laptop or a store's TV: pick the store, then the page.
fs.writeFileSync(path.join(ROOT, 'dir.html'), dirPage(stores, manifest));
console.log(`dir.html: ${stores.length} stores`);

function dirPage(stores, manifest) {
  const byId = Object.fromEntries(manifest.map(m => [m.id, m]));
  const data = stores.map(st => {
    const m = byId[st.id] || {};
    return {
      id: st.id,
      name: st.name,
      city: m.city || null,
      logo: st.display.emblem || st.display.wordmark || null,
      orientation: st.display.orientation || 'landscape',
      rotate: st.display.rotate || 0,
      delivery: m.delivery ? hoursLabel(m.delivery.start, m.delivery.end) : null,
      accent: (st.sections[0] && st.sections[0].accent) || ['#c8f169', '#8fd14f'],
      sections: st.sections.map(sec => ({ id: sec.id, title: sec.title, tagline: sec.tagline || '' })),
    };
  }).sort((a, b) => a.name.localeCompare(b.name));
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>Weedr | Store pages</title>
<style>
@font-face { font-family: "Fraunces"; font-weight: 600; src: url(assets/fonts/fraunces-latin-600-normal.woff2) format("woff2"); }
@font-face { font-family: "Outfit"; font-weight: 400; src: url(assets/fonts/outfit-latin-400-normal.woff2) format("woff2"); }
@font-face { font-family: "Outfit"; font-weight: 600; src: url(assets/fonts/outfit-latin-600-normal.woff2) format("woff2"); }
* { box-sizing: border-box; margin: 0; padding: 0; }
body { min-height: 100vh; background: radial-gradient(120% 60% at 0% 0%, #17301f, transparent 60%), #0b1510; color: #f6f1e4; font: 400 18px/1.4 "Outfit", system-ui, sans-serif; padding: clamp(20px, 4vw, 56px); }
a { color: inherit; text-decoration: none; }
header { display: flex; align-items: center; gap: 16px; flex-wrap: wrap; margin-bottom: 28px; }
h1 { font: 600 clamp(30px, 4vw, 46px)/1.1 "Fraunces", Georgia, serif; flex: 1; }
h1 small { display: block; font: 400 16px "Outfit", sans-serif; color: rgba(246, 241, 228, 0.6); margin-top: 6px; }
input[type=search] { width: min(320px, 100%); padding: 12px 16px; border-radius: 12px; border: 1px solid rgba(255,255,255,0.18); background: rgba(0,0,0,0.3); color: inherit; font: inherit; }
.grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 18px; }
.store { display: flex; align-items: center; gap: 18px; padding: 18px; border-radius: 18px; background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.1); cursor: pointer; text-align: left; color: inherit; font: inherit; transition: transform 0.15s, border-color 0.15s, background 0.15s; }
.store:hover, .store:focus-visible { transform: translateY(-2px); border-color: var(--a); background: rgba(255,255,255,0.08); outline: none; }
.logo { flex: none; width: 76px; height: 76px; border-radius: 14px; background: rgba(0,0,0,0.35); display: grid; place-items: center; padding: 8px; }
.logo img { max-width: 100%; max-height: 100%; }
.store b { display: block; font: 600 22px/1.2 "Fraunces", Georgia, serif; }
.store span { color: rgba(246, 241, 228, 0.6); font-size: 15px; }
.tag { display: inline-block; margin-top: 6px; padding: 3px 10px; border-radius: 999px; background: #1f9d55; color: #fff; font-size: 12px; font-weight: 600; }
#detail[hidden], #list[hidden] { display: none; }
.back { display: inline-flex; gap: 8px; align-items: center; padding: 10px 16px; border-radius: 12px; background: rgba(255,255,255,0.08); border: 0; color: inherit; font: inherit; cursor: pointer; margin-bottom: 24px; }
.head { display: flex; align-items: center; gap: 20px; margin-bottom: 24px; }
.head .logo { width: 96px; height: 96px; }
.head h2 { font: 600 clamp(28px, 4vw, 40px)/1.1 "Fraunces", Georgia, serif; }
.layout { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; margin-bottom: 22px; color: rgba(246, 241, 228, 0.7); }
.layout button { padding: 8px 14px; border-radius: 999px; border: 1px solid rgba(255,255,255,0.2); background: transparent; color: inherit; font: inherit; font-size: 15px; cursor: pointer; }
.layout button[aria-pressed=true] { background: var(--a); border-color: var(--a); color: #0b1510; font-weight: 600; }
.pages { display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 16px; }
.page { display: block; padding: 22px 24px; border-radius: 18px; background: linear-gradient(135deg, var(--a), var(--b)); color: #0b1510; transition: transform 0.15s; }
.page:hover, .page:focus-visible { transform: translateY(-3px); outline: none; }
.page b { display: block; font: 600 28px/1.15 "Fraunces", Georgia, serif; }
.page i { display: block; font-style: normal; opacity: 0.75; margin-top: 4px; }
.page em { display: inline-block; margin-top: 12px; font-style: normal; font-weight: 600; font-size: 14px; padding: 4px 10px; border-radius: 999px; background: rgba(0,0,0,0.15); }
.hint { margin-top: 26px; color: rgba(246, 241, 228, 0.55); font-size: 15px; }
.feedlink { color: #c8f169; }
</style>
</head>
<body>
<section id="list">
  <header>
    <h1>Store pages<small>Pick a store, then the page to put on its TV.</small></h1>
    <input type="search" id="q" placeholder="Search stores" aria-label="Search stores">
  </header>
  <div class="grid" id="grid"></div>
  <p class="hint">Looking for the phone feed? It's at <a class="feedlink" href="./">the home page</a>.</p>
</section>
<section id="detail" hidden></section>
<script>
var STORES = ${JSON.stringify(data)};
var esc = function (t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
var grid = document.getElementById('grid'), list = document.getElementById('list'), detail = document.getElementById('detail');
var logo = function (s) { return '<div class="logo">' + (s.logo ? '<img src="' + esc(s.logo) + '" alt="">' : '') + '</div>'; };

function renderList(filter) {
  var f = (filter || '').toLowerCase();
  grid.innerHTML = STORES.filter(function (s) { return !f || (s.name + ' ' + (s.city || '')).toLowerCase().indexOf(f) >= 0; })
    .map(function (s) {
      return '<a class="store" href="#' + esc(s.id) + '" style="--a:' + esc(s.accent[0]) + '">' + logo(s) +
        '<div><b>' + esc(s.name) + '</b><span>' + esc(s.city || '') + ' · ' + s.sections.length + ' page' + (s.sections.length === 1 ? '' : 's') + '</span>' +
        (s.delivery ? '<br><span class="tag">Delivery ' + esc(s.delivery) + '</span>' : '') + '</div></a>';
    }).join('') || '<p>No stores match.</p>';
}

// Layout choice for the links: the store's own setting, or force wide / tall for a quick look
var layout = 'store';
function pageHref(s, sec) {
  var q = layout === 'wide' ? '?orientation=landscape&rotate=0' : layout === 'tall' ? '?orientation=portrait&rotate=0' : '';
  return s.id + '/' + sec.id + '.html' + q;
}
function storeLayoutText(s) {
  return s.orientation === 'portrait' ? (s.rotate ? 'tall, on a TV turned on its side' : 'tall') : 'wide';
}

function renderDetail(s) {
  var counts = {};
  detail.style.setProperty('--a', s.accent[0]);
  detail.style.setProperty('--b', s.accent[1]);
  detail.innerHTML =
    '<button class="back" type="button">&larr; All stores</button>' +
    '<div class="head">' + logo(s) + '<div><h2>' + esc(s.name) + '</h2><span>' + esc(s.city || '') + '</span></div></div>' +
    '<div class="layout">Layout: ' +
      ['store', 'wide', 'tall'].map(function (k) {
        var label = k === 'store' ? 'Store setting (' + storeLayoutText(s) + ')' : k === 'wide' ? 'Wide' : 'Tall';
        return '<button type="button" data-layout="' + k + '" aria-pressed="' + (layout === k) + '">' + esc(label) + '</button>';
      }).join('') + '</div>' +
    '<div class="pages">' + s.sections.map(function (sec) {
      return '<a class="page" href="' + esc(pageHref(s, sec)) + '" data-section="' + esc(sec.title) + '"><b>' + esc(sec.title) + '</b>' +
        (sec.tagline ? '<i>' + esc(sec.tagline) + '</i>' : '') + '<em class="count">&nbsp;</em></a>';
    }).join('') + '</div>' +
    '<p class="hint">On the TV, double-click the page (or press OK twice on the remote) to go fullscreen.</p>';
  detail.querySelector('.back').onclick = function () { location.hash = ''; };
  detail.querySelectorAll('[data-layout]').forEach(function (b) {
    b.onclick = function () { layout = b.dataset.layout; renderDetail(s); };
  });
  // Product counts per page, from the latest scrape
  fetch('data/' + s.id + '/products.json', { cache: 'no-cache' }).then(function (r) { return r.json(); }).then(function (items) {
    items.forEach(function (p) { counts[p.category] = (counts[p.category] || 0) + 1; });
    detail.querySelectorAll('.page').forEach(function (a) {
      var n = counts[a.dataset.section] || 0;
      a.querySelector('.count').textContent = n + ' product' + (n === 1 ? '' : 's');
    });
  }).catch(function () {});
}

function route() {
  var id = decodeURIComponent(location.hash.slice(1));
  var s = STORES.filter(function (x) { return x.id === id; })[0];
  list.hidden = !!s; detail.hidden = !s;
  if (s) { layout = 'store'; renderDetail(s); window.scrollTo(0, 0); }
}
document.getElementById('q').addEventListener('input', function (e) { renderList(e.target.value); });
window.addEventListener('hashchange', route);
renderList('');
route();
</script>
</body>
</html>
`;
}
console.log(`data/stores.json: ${manifest.length} stores (${manifest.filter(m => m.lat != null).length} with a location)`);
