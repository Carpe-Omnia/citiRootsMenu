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
console.log(`data/stores.json: ${manifest.length} stores (${manifest.filter(m => m.lat != null).length} with a location)`);
