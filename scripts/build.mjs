// Build the site from site/ + games.json into dist/, then check it.
// Usage: node scripts/build.mjs          build + check (exit 1 on any problem, nothing is deployed)
//        node scripts/build.mjs --check  same, kept for clarity in CI logs
// No dependencies: Node 20+ only.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const SRC = path.join(ROOT, 'site');
const OUT = path.join(ROOT, 'dist');
const LANGS = ['zh', 'en', 'ja', 'ko'];
const ORIGIN_IN_SOURCE = 'https://even1101.github.io'; // the address written in the source files

const problems = [];
const fail = msg => problems.push(msg);

// ---------- load and validate games.json ----------
const data = JSON.parse(fs.readFileSync(path.join(ROOT, 'games.json'), 'utf8'));
const site = data.site;
const SITE = String(site.url || '').replace(/\/+$/, '');
if (!/^https:\/\/[a-z0-9.-]+$/.test(SITE)) fail(`games.json: site.url must look like https://example.com (got "${site.url}")`);
const isDate = v => /^\d{4}-\d{2}-\d{2}$/.test(v || '');
if (!isDate(site.updated)) fail('games.json: site.updated must be YYYY-MM-DD');

const games = data.games || [];
const slugs = new Set();
for (const g of games) {
  const where = `games.json → ${g.slug || '(no slug)'}`;
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(g.slug || '')) fail(`${where}: slug must be lowercase letters, digits and hyphens`);
  if (slugs.has(g.slug)) fail(`${where}: duplicate slug`);
  slugs.add(g.slug);
  if (!/^\/[a-z0-9/-]+\/$/.test(g.path || '')) fail(`${where}: path must start and end with "/" and use lowercase, e.g. /${g.slug}/`);
  if (!isDate(g.added) || !isDate(g.updated)) fail(`${where}: added and updated must be YYYY-MM-DD`);
  for (const k of ['cover', 'coverWebp']) if (g[k] && !fs.existsSync(path.join(SRC, g[k]))) fail(`${where}: ${k} file site${g[k]} is missing`);
  if (!g.cover) fail(`${where}: cover is required`);
  // every game keeps its own files (page, cover, assets) inside its own folder
  for (const k of ['cover', 'coverWebp']) if (g[k] && g.path && !g[k].startsWith(g.path)) fail(`${where}: ${k} must be inside the game folder ${g.path} (e.g. ${g.path}cover.jpg)`);
  if (g.cover && !/\.(jpe?g|png)$/i.test(g.cover)) fail(`${where}: cover must be .jpg or .png (share previews do not all support webp)`);
  if (g.coverWebp && !/\.webp$/i.test(g.coverWebp)) fail(`${where}: coverWebp must be .webp`);
  if (!g.icon) fail(`${where}: icon is required (180×180 PNG, e.g. ${g.path}icon.png)`);
  else {
    if (!g.icon.startsWith(g.path || '\0')) fail(`${where}: icon must be inside the game folder ${g.path}`);
    if (!/\.png$/i.test(g.icon)) fail(`${where}: icon must be a .png`);
    if (!fs.existsSync(path.join(SRC, g.icon))) fail(`${where}: icon file site${g.icon} is missing`);
  }
  const [cw, ch] = g.coverSize || [];
  if (!(cw >= 1200 && ch >= 600 && cw / ch >= 1.85 && cw / ch <= 2.05)) fail(`${where}: coverSize should be about 1200×630 (1.91:1); got ${cw}×${ch}`);
  for (const k of ['cover', 'coverWebp']) if (g[k] && fs.existsSync(path.join(SRC, g[k])) && fs.statSync(path.join(SRC, g[k])).size > 500 * 1024) fail(`${where}: ${k} is larger than 500 KB, compress it`);
  if (!fs.existsSync(path.join(SRC, g.path, 'index.html'))) fail(`${where}: site${g.path}index.html is missing`);
  for (const l of LANGS) {
    const t = g.text?.[l];
    if (!t) { fail(`${where}: text.${l} is missing`); continue; }
    for (const k of ['name', 'tag', 'title', 'desc', 'alt', 'faq']) if (!t[k]) fail(`${where}: text.${l}.${k} is empty`);
    if (t.desc && (t.desc.length < 30 || t.desc.length > 300)) fail(`${where}: text.${l}.desc should be 30–300 characters (now ${t.desc.length})`);
  }
}
stop();

// ---------- helpers ----------
const esc = v => String(v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const jsonInner = v => JSON.stringify(String(v)).slice(1, -1); // text safe inside a "..." JSON or JS string
const abs = p => SITE + p;
const ld = obj => '  <script type="application/ld+json">' + JSON.stringify(obj).replace(/</g, '\\u003c') + '</script>';

function copyDir(from, to) {
  fs.mkdirSync(to, { recursive: true });
  for (const e of fs.readdirSync(from, { withFileTypes: true })) {
    if (e.name.startsWith('.')) continue;
    const a = path.join(from, e.name), b = path.join(to, e.name);
    e.isDirectory() ? copyDir(a, b) : fs.copyFileSync(a, b);
  }
}
function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    e.isDirectory() ? walk(p, out) : out.push(p);
  }
  return out;
}
function stop() {
  if (!problems.length) return;
  console.error('\n✗ Build stopped. Fix these and push again:\n');
  for (const p of problems) console.error('  - ' + p);
  console.error('');
  process.exit(1);
}

// ---------- build ----------
fs.rmSync(OUT, { recursive: true, force: true });
copyDir(SRC, OUT);

// homepage: cards, game texts, ItemList, the "which games" FAQ answer
const homeFile = path.join(OUT, 'index.html');
let home = fs.readFileSync(homeFile, 'utf8');
const zh = g => g.text.zh;
const cards = games.map(g => {
  const k = `g:${g.slug}:`;
  const [w, h] = g.coverSize || [1200, 600];
  return `      <article class="game-card">
        <a class="game-thumb" href="${g.path}" tabindex="-1">
          <picture>
${g.coverWebp ? `            <source srcset="${g.coverWebp}" type="image/webp">\n` : ''}            <img src="${g.cover}" width="${w}" height="${h}" loading="lazy" data-alt="${k}alt" alt="${esc(zh(g).alt)}">
          </picture>
        </a>
        <div class="game-info">
          <span class="game-tag" data-i="${k}tag">${esc(zh(g).tag)}</span>
          <h3 data-i="${k}title">${esc(zh(g).title)}</h3>
          <p data-i="${k}desc">${esc(zh(g).desc)}</p>
          <a href="${g.path}" class="play-btn" data-i="play">立即遊玩</a>
        </div>
      </article>`;
}).join('\n\n');
const gameText = {};
for (const l of LANGS) {
  gameText[l] = {};
  for (const g of games) for (const f of ['tag', 'title', 'desc', 'alt']) gameText[l][`g:${g.slug}:${f}`] = g.text[l][f];
}
const itemList = ld({
  '@context': 'https://schema.org', '@type': 'ItemList', name: '精選遊戲',
  itemListElement: games.map((g, i) => ({
    '@type': 'ListItem', position: i + 1,
    item: {
      '@type': 'VideoGame', name: zh(g).name, alternateName: g.text.en.name, url: abs(g.path), image: abs(g.cover),
      description: zh(g).desc, genre: g.genre, gamePlatform: g.platforms, isAccessibleForFree: true,
      datePublished: g.added, dateModified: g.updated,
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
    },
  })),
});
const faqAnswer = l => { const f = site.faqGames[l]; return f.before + games.map(g => g.text[l].faq).join(f.join) + f.after; };

const need = ['<!-- @GAME_CARDS', '<!-- @ITEMLIST -->', '/*@GAME_TEXT*/{}'];
for (const n of need) if (!home.includes(n)) fail(`site/index.html: marker ${n} is missing`);
stop();
home = home
  .replace(/ *<!-- @GAME_CARDS[^\n]*-->/, cards)
  .replace('  <!-- @ITEMLIST -->', itemList)
  .replace('/*@GAME_TEXT*/{}', JSON.stringify(gameText).replace(/</g, '\\u003c'))
  .split('\n').map(line => line.replace(/\{\{FAQ_GAMES:(\w+)\}\}/g, (_, l) =>
    line.includes('<div id="faq">') ? esc(faqAnswer(l)) : jsonInner(faqAnswer(l)))).join('\n');
fs.writeFileSync(homeFile, home);

// sitemap.xml
const url = (loc, lastmod, prio, img) => `  <url>
    <loc>${esc(loc)}</loc>
    <lastmod>${lastmod}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>${prio}</priority>${img ? `
    <image:image>
      <image:loc>${esc(img)}</image:loc>
    </image:image>` : ''}
  </url>`;
const newest = [site.updated, ...games.map(g => g.updated)].sort().pop();
fs.writeFileSync(path.join(OUT, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${[url(SITE + '/', newest, '1.0', games[0] && abs(games[0].cover)),
  ...games.map(g => url(abs(g.path), g.updated, '0.9', abs(g.cover))),
  ...(site.pages || []).map(p => url(abs(p), site.updated, '0.3'))].join('\n')}
</urlset>
`);

// llms.txt
fs.writeFileSync(path.join(OUT, 'llms.txt'), [
  ...site.llmsIntro, '', '## Games', '',
  ...games.map(g => `- [${g.text.zh.name} ${g.text.en.name}](${abs(g.path)}): ${g.llmsSummary || g.text.zh.desc}`),
  ...games.filter(g => g.llmsFacts?.length).flatMap(g => ['', `## ${g.text.en.name} facts`, '', ...g.llmsFacts.map(f => '- ' + f)]),
  '', ...site.llmsOutro, '',
].join('\n'));

// a different domain later: change site.url only
if (SITE !== ORIGIN_IN_SOURCE) {
  for (const f of walk(OUT)) if (/\.(html|xml|txt|json)$/.test(f)) {
    const s = fs.readFileSync(f, 'utf8');
    if (s.includes(ORIGIN_IN_SOURCE)) fs.writeFileSync(f, s.split(ORIGIN_IN_SOURCE).join(SITE));
  }
}

// ---------- checks ----------
const files = walk(OUT);
const rel = f => path.relative(OUT, f);
const exists = p => fs.existsSync(path.join(OUT, decodeURIComponent(p.split(/[?#]/)[0]).replace(/\/$/, '/index.html')));

// search-engine ownership files (e.g. google0123abcd.html) must stay exactly as downloaded, so they are not checked
const isVerifyFile = f => /^(google[0-9a-f]+|yandex_[0-9a-f]+)\.html$/.test(path.basename(f)) && path.dirname(f) === OUT;
for (const f of files.filter(f => f.endsWith('.html') && !isVerifyFile(f))) {
  const s = fs.readFileSync(f, 'utf8'), name = rel(f);
  const doctypes = (s.match(/<!DOCTYPE html>/gi) || []).length;
  if (doctypes !== 1) fail(`${name}: has ${doctypes} <!DOCTYPE html> (a file pasted into another?)`);
  if (!/<title>[^<]{5,}<\/title>/.test(s)) fail(`${name}: <title> is missing or too short`);
  if (!/<meta name="description" content="[^"]{30,}"/.test(s)) fail(`${name}: meta description is missing or shorter than 30 characters`);
  if (/\{\{FAQ_GAMES|@GAME_CARDS|@ITEMLIST|\/\*@GAME_TEXT/.test(s)) fail(`${name}: a template marker was not replaced`);

  // structured data must parse
  for (const m of s.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
    try { JSON.parse(m[1]); } catch (e) { fail(`${name}: JSON-LD does not parse (${e.message})`); }
  }
  // every inline script must be valid JavaScript
  for (const m of s.matchAll(/<script(?![^>]*\bsrc=)(?![^>]*application\/ld\+json)[^>]*>([\s\S]*?)<\/script>/g)) {
    const code = m[1];
    if (!code.trim()) continue;
    try { new vm.Script(code); }
    catch (e) {
      try { new vm.Script('(async()=>{' + code + '\n})'); }  // allows top-level await
      catch (e2) { fail(`${name}: JavaScript syntax error: ${e2.message}`); }
    }
  }
  // internal links and assets must exist
  const markup = s.replace(/<script[\s\S]*?<\/script>/g, '');  // links written inside JavaScript are not page links
  for (const m of markup.matchAll(/\s(?:href|src|srcset)="([^"]+)"/g)) {
    const v = m[1].trim().split(/\s+/)[0];
    if (/^(#|mailto:|tel:|javascript:|data:|blob:|https?:|\/\/)/i.test(v)) {
      if (v.startsWith(SITE + '/') && !exists(v.slice(SITE.length))) fail(`${name}: link to missing page ${v}`);
      continue;
    }
    const target = v.startsWith('/') ? v : '/' + path.posix.join(path.posix.dirname(rel(f).split(path.sep).join('/')), v);
    if (!exists(target)) fail(`${name}: link to missing file ${v}`);
  }
}

for (const g of games) {
  const s = fs.readFileSync(path.join(OUT, g.path, 'index.html'), 'utf8'), name = `${g.path}index.html`;
  const canon = s.match(/<link rel="canonical" href="([^"]+)"/)?.[1];
  if (canon !== abs(g.path)) fail(`${name}: canonical should be ${abs(g.path)} (now ${canon || 'missing'})`);
  const og = s.match(/<meta property="og:image" content="([^"]+)"/)?.[1];
  if (og !== abs(g.cover)) fail(`${name}: og:image should be ${abs(g.cover)} (now ${og || 'missing'})`);
  const touch = s.match(/<link rel="apple-touch-icon" href="([^"]+)"/)?.[1];
  if (touch !== g.icon) fail(`${name}: apple-touch-icon should be ${g.icon} (now ${touch || 'missing'})`);
  if (!/"@type"\s*:\s*"VideoGame"/.test(s)) fail(`${name}: VideoGame structured data is missing`);
}

const ads = fs.existsSync(path.join(OUT, 'ads.txt')) ? fs.readFileSync(path.join(OUT, 'ads.txt'), 'utf8') : '';
if (site.adsPublisher && !ads.includes(site.adsPublisher)) fail(`ads.txt: must contain ${site.adsPublisher}`);
const robots = fs.existsSync(path.join(OUT, 'robots.txt')) ? fs.readFileSync(path.join(OUT, 'robots.txt'), 'utf8') : '';
if (!robots.includes(`Sitemap: ${SITE}/sitemap.xml`)) fail(`robots.txt: must contain "Sitemap: ${SITE}/sitemap.xml"`);

stop();
console.log(`✓ Built ${games.length} game(s), ${files.length} files → dist/  (${SITE})`);
