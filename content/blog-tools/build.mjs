// Builds the BKRDY blog from Markdown.
//   node content/blog-tools/build.mjs [--quiet]
//
// Sources: content/blog/<key>.md (gitignored from nothing, but /content/ is
// 403'd and robots-disallowed, and every .md is 403'd, so a draft is not
// reachable even by its direct URL).
//
// A post is written to the public web root only when `status: published` AND
// its `date` has arrived. Drafts and future-dated posts produce no directory,
// no sitemap entry and no llms.txt line, so the approval gate in
// content/blog-tools/blog-loop.md is the only way anything goes live.
//
// Output:
//   <section>/<slug>/index.html   the article (section is `blog` or `guides`)
//   blog/index.html, guides/index.html   the hubs
//   sitemap.xml   the /blog/ and /guides/ entries, rewritten in place
//   llms.txt      the managed article list between its two markers
//
// Nav and footer are lifted at build time from pricing/index.html, a page this
// script does not own, so the blog's chrome follows the rest of the site
// without a copy of it living here to go stale. Since
// 2026-12-14 that is the Daylight shell: `header.d-nav` and `footer.d-foot`, styled by
// /site.css, which also carries the article (.bq-*) styles.
import { readFileSync, writeFileSync, readdirSync, mkdirSync, existsSync, rmSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { frontMatter, markdown, stripTags, slugify } from './md.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const SRC = join(ROOT, 'content', 'blog');
const ORIGIN = 'https://bkrdy.com';
const SHELL_SOURCE = join(ROOT, 'pricing', 'index.html');
const QUIET = process.argv.includes('--quiet');
const TODAY = process.env.BLOG_TODAY || new Date().toISOString().slice(0, 10);

export const PILLARS = [
  { id: 'switching', label: 'Switching', blurb: 'Leaving a platform, and what it really costs to stay.' },
  { id: 'money', label: 'Money on the table', blurb: 'Deposits, no-show fees, pricing, and the cash you are not collecting.' },
  { id: 'coming-back', label: 'Getting them back', blurb: 'Rebooking, reminders, waitlists, reviews, client records.' },
  { id: 'your-site', label: 'Your own site', blurb: 'The booking page, the link in bio, the site that is yours.' },
  { id: 'the-week', label: 'Running the week', blurb: 'Calendars, capacity, drops, after-hours, the shape of your days.' },
  { id: 'going-solo', label: 'Going solo', blurb: 'Booth rent, going independent, the first ninety days, and building your first book.' },
];
const PILLAR = id => PILLARS.find(p => p.id === id) || PILLARS[1];

const SECTIONS = {
  blog: { path: 'blog', title: 'Notes', lead: 'What we learn from running booking sites for beauty pros. One a day, Monday to Friday, no filler.', crumb: 'Blog' },
  guides: { path: 'guides', title: 'Guides', lead: 'Step by step playbooks for the jobs that keep coming back: deposits, no-shows, rebooking, reviews, and leaving a platform you have outgrown.', crumb: 'Guides' },
};

const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const log = (...a) => { if (!QUIET) console.log(...a); };
const fmtDate = d => { try { return new Date(d + 'T12:00:00Z').toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' }); } catch { return d; } };
const shortDate = d => { try { return new Date(d + 'T12:00:00Z').toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' }); } catch { return d; } };

// ── the site shell ───────────────────────────────────────────────────────────
function shell() {
  const src = readFileSync(SHELL_SOURCE, 'utf8');
  const nav = src.match(/[ \t]*<header class="d-nav"[\s\S]*?<\/header>/);
  const foot = src.match(/[ \t]*<footer class="d-foot"[\s\S]*?<\/footer>/);
  if (!nav || !foot) throw new Error(`could not lift the nav and footer out of ${SHELL_SOURCE}`);
  // The source page marks Pricing as the open link and tags its signup links
  // ref=pricing-*. Re-point both at the section being built.
  const navFor = section => nav[0]
    .replace(/ aria-current="page"| data-here/g, '')
    .replace('data-pop="nav-resources"', 'data-pop="nav-resources" data-here')
    .replace(/ref=pricing-/g, `ref=${section}-`);
  return { navFor, footer: foot[0] };
}

// ── posts ────────────────────────────────────────────────────────────────────
export function loadPosts() {
  if (!existsSync(SRC)) return [];
  return readdirSync(SRC).filter(n => n.endsWith('.md')).map(n => {
    const [meta, body] = frontMatter(readFileSync(join(SRC, n), 'utf8'));
    const key = meta.key || n.replace(/\.md$/, '');
    const section = SECTIONS[meta.section] ? meta.section : 'blog';
    // The lede is everything before the first `##`: the opening paragraphs and
    // the short-answer block. The photo is placed between it and the body, so
    // the article always opens with words rather than stock photography.
    const cut = body.search(/^##\s+/m);
    const lede = cut < 0 ? body : body.slice(0, cut);
    const rest = cut < 0 ? '' : body.slice(cut);
    const L = markdown(lede), R = markdown(rest);
    return {
      ...meta, key, section, body, file: n,
      slug: meta.slug || key,
      pillar: PILLAR(meta.pillar).id,
      status: meta.status || 'published',
      lede: L.html, html: R.html, faq: R.faq.length ? R.faq : L.faq,
      headings: R.headings.filter(h => !/^(questions|faq)$/i.test(h.text)),
      words: L.words + R.words, minutes: Math.max(2, Math.round((L.words + R.words) / 225)),
      url: `/${SECTIONS[section].path}/${meta.slug || key}/`,
    };
  });
}
const live = p => p.status === 'published' && String(p.date || '9999') <= TODAY;
const byDate = (a, b) => String(b.date).localeCompare(String(a.date));

// ── read next ──────────────────────────────────────────────────────────────
// Three articles under each one, picked by what they're about. It used to be the
// two newest, so a guide from June was linked from nowhere and Google read it
// and left it out (15 of 160 pages, 2026-12-15). Two rules: nobody has fewer
// than FEWEST articles pointing at them, and after that the closest in topic win.
const SHOWN = 3, FEWEST = 3;
const COMMON = new Set('the and for with you your that this from are not have will can who what when how they their them our one all but was has more out get into than then there its just about only over before after every'.split(' '));

function readNext(posts) {
  const docs = posts.map(p => {
    const tf = {};
    for (const w of stripTags(`${p.title} ${p.title} ${p.title} ${p.keywords || ''} ${p.html}`).toLowerCase().match(/[a-z]{3,}/g) || [])
      if (!COMMON.has(w)) tf[w] = (tf[w] || 0) + 1;
    return tf;
  });
  const df = {};
  for (const d of docs) for (const w in d) df[w] = (df[w] || 0) + 1;
  const vecs = docs.map(d => {
    const v = {}; let n = 0;
    for (const w in d) { v[w] = (1 + Math.log(d[w])) * Math.log(posts.length / df[w]); n += v[w] ** 2; }
    for (const w in v) v[w] /= Math.sqrt(n) || 1;
    return v;
  });
  const near = posts.map((p, i) => posts.map((q, j) => {
    let s = 0;
    if (i !== j) for (const w in vecs[i]) if (vecs[j][w]) s += vecs[i][w] * vecs[j][w];
    return { j, s };
  }).filter(x => x.j !== i).sort((a, b) => b.s - a.s || posts[a.j].key.localeCompare(posts[b.j].key)));

  // Each article's closest one first, then the ones nobody points at, then closest again.
  const picks = posts.map((p, i) => new Set(near[i].slice(0, 1).map(x => x.j)));
  const into = posts.map((p, j) => picks.filter(s => s.has(j)).length);
  const order = posts.map((p, j) => j).sort((a, b) => into[a] - into[b] || posts[a].key.localeCompare(posts[b].key));
  for (const j of order) for (const { j: i } of near[j]) {
    if (into[j] >= FEWEST) break;
    if (picks[i].size < SHOWN && !picks[i].has(j)) { picks[i].add(j); into[j]++; }
  }
  return new Map(posts.map((p, i) => {
    for (const { j } of near[i]) { if (picks[i].size >= SHOWN) break; picks[i].add(j); }
    const rank = new Map(near[i].map((x, r) => [x.j, r]));
    return [p.key, [...picks[i]].sort((a, b) => rank.get(a) - rank.get(b)).map(j => posts[j])];
  }));
}

// ── one article ──────────────────────────────────────────────────────────────
function photoFigure(p) {
  const big = `/images/blog/${p.photo}-photo-1600.webp`;
  if (!p.photo || !existsSync(join(ROOT, big.slice(1)))) return '';
  return `<figure class="bq-photo"><img src="${big}" srcset="/images/blog/${p.photo}-photo-800.webp 800w, ${big} 1600w"` +
    ` sizes="(max-width: 760px) calc(100vw - 32px), 680px" width="1600" height="900" alt="${esc(p.photoAlt || '')}" fetchpriority="high">` +
    photoCaptionHtml(p) + '</figure>';
}

// A caption, a photo credit, or both. Pexels photos carry their credit
// (photos-pexels.mjs); Pexels asks for a visible link back, which this is.
function photoCaptionHtml(p) {
  const credit = p.photoCredit && p.photoCreditUrl
    ? `Photo: <a href="${esc(p.photoCreditUrl)}" rel="noopener">${esc(p.photoCredit)}</a> on <a href="https://www.pexels.com" rel="noopener">Pexels</a>`
    : '';
  const parts = [p.photoCaption ? esc(p.photoCaption) : '', credit].filter(Boolean);
  return parts.length ? `<figcaption>${parts.join(' ')}</figcaption>` : '';
}
// The 720px copy of a graphic is served to phones when it exists.
const withGraphicSrcset = html => html.replace(/<img src="\/images\/blog\/([a-z0-9-]+)\.webp"/g, (all, f) =>
  existsSync(join(ROOT, 'images', 'blog', `${f}-720.webp`))
    ? `<img src="/images/blog/${f}.webp" srcset="/images/blog/${f}-720.webp 720w, /images/blog/${f}.webp 1200w" sizes="(max-width: 760px) calc(100vw - 32px), 560px"`
    : all);

function ogImage(p) {
  const f = `/images/blog/${p.shareCard || `${p.key}-card.jpg`}`;
  return existsSync(join(ROOT, f.slice(1))) ? ORIGIN + f : `${ORIGIN}/images/og/v5/${p.section === 'guides' ? 'guides' : 'blog'}.jpg`;
}

function articlePage(p, related, sh) {
  const S = SECTIONS[p.section], pil = PILLAR(p.pillar);
  const og = ogImage(p);
  const ld = [
    { '@context': 'https://schema.org', '@type': 'BlogPosting', headline: p.title, description: p.description,
      datePublished: p.date, dateModified: p.modified || p.updated || p.date, url: ORIGIN + p.url, image: og,
      author: { '@type': 'Organization', name: 'BKRDY', url: ORIGIN },
      publisher: { '@type': 'Organization', name: 'BKRDY', url: ORIGIN },
      mainEntityOfPage: { '@type': 'WebPage', '@id': ORIGIN + p.url }, articleSection: pil.label },
    // A page with numbers of its own is also a dataset, so Google Dataset Search can list it.
    ...(p.dataset ? [{ '@context': 'https://schema.org', '@type': 'Dataset', name: p.dataset, description: p.description,
      url: ORIGIN + p.url, isAccessibleForFree: true, temporalCoverage: p.datasetCovers, spatialCoverage: 'United States',
      creator: { '@type': 'Organization', name: 'BKRDY', url: ORIGIN },
      distribution: [{ '@type': 'DataDownload', encodingFormat: 'text/csv', contentUrl: ORIGIN + p.datasetFile }] }] : []),
    { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: ORIGIN + '/' },
      { '@type': 'ListItem', position: 2, name: S.crumb, item: `${ORIGIN}/${S.path}/` },
      { '@type': 'ListItem', position: 3, name: p.title, item: ORIGIN + p.url }] },
  ];
  // The FAQ schema is generated from the Questions section, so it can only ever
  // say what the page says.
  if (p.faq.length) ld.push({ '@context': 'https://schema.org', '@type': 'FAQPage',
    mainEntity: p.faq.map(f => ({ '@type': 'Question', name: f.q,
      acceptedAnswer: { '@type': 'Answer', text: stripTags(f.a.join(' ')) } })) });

  const faqHtml = p.faq.length ? `<div class="bq-faq">${p.faq.map(f =>
    `<details class="bq-faq__i"><summary><span>${esc(f.q)}</span></summary><div class="bq-faq__a">${f.a.join('')}</div></details>`).join('')}</div>` : '';

  const body = `
  <article class="bq" data-bq-article>
    <div class="bq-prog" aria-hidden="true"><i data-bq-bar></i></div>
    <div class="bq-wrap">
      <p class="bq-crumb"><a href="/${S.path}/">${S.crumb}</a> <span aria-hidden="true">/</span> <em>${esc(pil.label)}</em></p>
      <h1 class="bq-h">${esc(p.title)}</h1>
      <p class="bq-meta">${p.updated ? `<time datetime="${esc(p.updated)}">Updated ${fmtDate(p.updated)}</time>` : `<time datetime="${esc(p.date)}">${fmtDate(p.date)}</time>`} <span aria-hidden="true">·</span> <span>${p.minutes} min read</span></p>
      <div class="bq-lede">${p.lede}</div>
      ${photoFigure(p)}
      <div class="bq-body">
${withGraphicSrcset(p.html)}
${faqHtml}
      </div>

      <aside class="bq-cta">
        <h2>Start free. Add a card when you're ready.</h2>
        <p>The Free plan is a real booking site with deposits and email reminders, at no cost. Solo is $18 a month billed yearly, or $21 monthly, when you want card on file and unlimited texts. BKRDY takes 0% commission on every plan.</p>
        <div class="bq-cta__b">
          <a class="bq-cta__p" href="https://app.bkrdy.me/register?ref=${p.section}-cta">Start for free</a>
          <a class="bq-cta__s" href="/pricing/">See pricing</a>
        </div>
      </aside>

      ${related.length ? `<nav class="bq-next" aria-labelledby="bq-next-h">
        <p class="bq-next__h" id="bq-next-h">Read next</p>
        ${related.map(r => `<a href="${r.url}"><em>${esc(PILLAR(r.pillar).label)}</em><b>${esc(r.title)}</b><s>${esc(r.description)}</s></a>`).join('\n        ')}
      </nav>` : ''}
    </div>
  </article>`;

  return page({
    title: (p.metaTitle || `${p.title} | BKRDY`),
    description: p.description,
    path: p.url, og, ogType: 'article', ld, body, sh, section: p.section,
    head: `  <meta property="article:published_time" content="${esc(p.date)}" />\n` +
          `  <meta property="article:section" content="${esc(pil.label)}" />\n`,
  });
}

// ── a hub ────────────────────────────────────────────────────────────────────
function hubPage(section, posts, sh) {
  const S = SECTIONS[section];
  const list = posts.filter(p => p.section === section).sort(byDate);
  const [feat, ...rest] = list;
  const used = PILLARS.filter(x => list.some(p => p.pillar === x.id));
  const row = p => `<a class="bq-row" href="${p.url}" data-pillar="${esc(p.pillar)}">` +
    `<em>${esc(PILLAR(p.pillar).label)} <span aria-hidden="true">·</span> ${shortDate(p.date)}</em>` +
    `<b>${esc(p.title)}</b><s>${esc(p.description)}</s></a>`;

  const body = `
  <div class="bq bq-hub">
    <div class="bq-wrap">
      <h1 class="bq-hub__h">${esc(S.title)}</h1>
      <p class="bq-hub__lead">${esc(S.lead)}</p>
      ${used.length > 1 ? `<div class="bq-chips" role="group" aria-label="Filter by topic">
        <button type="button" class="is-on" data-filter="all" aria-pressed="true">All</button>
        ${used.map(x => `<button type="button" data-filter="${x.id}" aria-pressed="false">${esc(x.label)}</button>`).join('\n        ')}
      </div>` : ''}
      ${feat ? `<a class="bq-feat" href="${feat.url}" data-pillar="${esc(feat.pillar)}">
        ${existsSync(join(ROOT, 'images', 'blog', `${feat.key}-card.jpg`)) ? `<img src="/images/blog/${feat.key}-card.jpg" width="1200" height="630" alt="" loading="eager">` : ''}
        <em>${esc(PILLAR(feat.pillar).label)} <span aria-hidden="true">·</span> ${shortDate(feat.date)}</em>
        <b>${esc(feat.title)}</b><s>${esc(feat.description)}</s>
      </a>` : '<p class="bq-hub__empty">The first articles are being written.</p>'}
      <div class="bq-rows">
        ${rest.map(row).join('\n        ')}
      </div>
      <p class="bq-hub__none" hidden>Nothing in that topic yet.</p>
    </div>
  </div>`;

  const ld = [
    { '@context': 'https://schema.org', '@type': 'Blog', name: `BKRDY ${S.title}`, url: `${ORIGIN}/${S.path}/`,
      description: S.lead,
      blogPost: list.slice(0, 20).map(p => ({ '@type': 'BlogPosting', headline: p.title, url: ORIGIN + p.url, datePublished: p.date })) },
    { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: ORIGIN + '/' },
      { '@type': 'ListItem', position: 2, name: S.crumb, item: `${ORIGIN}/${S.path}/` }] },
  ];
  return page({ title: `${S.title} | BKRDY`, description: S.lead, path: `/${S.path}/`,
    og: `${ORIGIN}/images/og/v5/${S.path}.jpg`, ogType: 'website', ld, body, sh, section, head: '' });
}

// ── the page shell ───────────────────────────────────────────────────────────
const CALC = '?v=3'; // the same for calc.css and calc.js, which only the price pages load
const V = '?v=20261222'; // bump when site.css or site.js changes: the host caches them for an hour

const GRANTS = '?v=1'; // grants.css and grants.js, only on the scholarships page
function page({ title, description, path, og, ogType, ld, body, sh, section, head }) {
  return `<!doctype html>
<html lang="en">
<head>
  <link rel="icon" href="/favicon.ico" sizes="any" />
  <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
  <link rel="icon" type="image/png" sizes="96x96" href="/favicon-96.png" />
  <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <meta name="theme-color" content="#FCEADC" />
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(description)}" />
  <link rel="canonical" href="${ORIGIN}${path}" />

  <meta property="og:type" content="${ogType}" />
  <meta property="og:url" content="${ORIGIN}${path}" />
  <meta property="og:site_name" content="BKRDY" />
  <meta property="og:title" content="${esc(title.replace(/ \| BKRDY$/, ''))}" />
  <meta property="og:description" content="${esc(description)}" />
  <meta property="og:image" content="${og}" />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />
${head}
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${esc(title.replace(/ \| BKRDY$/, ''))}" />
  <meta name="twitter:description" content="${esc(description)}" />
  <meta name="twitter:image" content="${og}" />

  <link rel="preload" href="/fonts/fraunces-v1-latin.woff2" as="font" type="font/woff2" crossorigin />
  <link rel="preload" href="/fonts/plus-jakarta-sans-v1-latin.woff2" as="font" type="font/woff2" crossorigin />
  <link rel="stylesheet" href="/site.css${V}" />${/class="(?:pc|pr|pr [^"]*|bq-table bq-prices|bq-table st-table)"/.test(body) ? `\n  <link rel="stylesheet" href="/calc.css${CALC}" />` : ''}${body.includes('data-grants') ? `\n  <link rel="stylesheet" href="/grants.css${GRANTS}" />` : ''}

${ld.map(x => `  <script type="application/ld+json">\n${JSON.stringify(x, null, 2).split('\n').map(l => '  ' + l).join('\n')}\n  </script>`).join('\n')}
</head>
<body>
  <a class="d-skip" href="#main">Skip to the page</a>

${sh.navFor(section)}
  <main id="main">
${body}
  </main>

${sh.footer}

  <script src="/nav.js"></script>
  <script src="/site.js${V}" defer></script>
  <script src="/blog.js"></script>${body.includes('data-price-calc') ? `\n  <script src="/calc.js${CALC}" defer></script>` : ''}${body.includes('data-grants') ? `\n  <script src="/grants.js${GRANTS}" defer></script>` : ''}
</body>
</html>
`;
}

// ── sitemap + llms.txt ───────────────────────────────────────────────────────
// When each file last really changed: the date of the newest commit that
// touched it, or today when it has changes not committed yet. Null when git
// cannot answer (no git, not a checkout), and then no date moves.
// A commit that only changed the menu or footer every page shares does not make
// a page newer: adding "App" to the menu (2026-11-13) would otherwise have dated
// some 130 pages "today" for Google. menu-only-commits.txt names those commits
// by subject (a subject survives a rebase, a hash does not) and the pages each
// one really changed; for every other page the commit is skipped.
function menuOnlyCommits() {
  const f = join(ROOT, 'content', 'blog-tools', 'menu-only-commits.txt');
  const map = new Map();
  if (!existsSync(f)) return map;
  for (const raw of readFileSync(f, 'utf8').split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const [subject, pages = ''] = line.split(' | ');
    map.set(subject.trim(), new Set(pages.split(/\s+/).filter(Boolean)));
  }
  return map;
}

function fileDates(glob) {
  try {
    const git = args => execFileSync('git', args, { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] });
    const dates = new Map();
    const menuOnly = menuOnlyCommits();
    let day = null;
    let keep = null;
    for (const line of git(['log', '--format=@%cs %s', '--name-only', '--', glob]).split(/\r?\n/)) {
      if (line.startsWith('@')) {
        day = line.slice(1, 11);
        keep = menuOnly.get(line.slice(12)) ?? null;
      } else if (line && day && !dates.has(line) && (!keep || keep.has(line))) dates.set(line, day);
    }
    for (const line of git(['status', '--porcelain', '--', glob]).split(/\r?\n/)) {
      const file = line.slice(3).trim().replace(/^"|"$/g, '');
      if (file) dates.set(file, TODAY);
    }
    return dates;
  } catch { return null; }
}
const pageDates = () => fileDates('*.html');

// An article's date is the day it went live, and it stayed the only date the
// sitemap and the page gave, whatever happened to the words after. On
// 2026-11-11 the sitemap dated 36 articles June or July that had been
// corrected on November 3, while Google was leaving them out of its index.
// So each article also carries the day its source last changed, never earlier
// than the date it gives itself, and both the sitemap and the page's
// dateModified read that one value, so the two can never disagree.
function stampModified(posts) {
  const edited = fileDates('content/blog/*.md');
  for (const p of posts) {
    const own = String(p.updated || p.date || '');
    const day = edited ? edited.get(`content/blog/${p.file}`) : null;
    p.modified = day && day > own ? day : own;
  }
}

function updateSitemap(posts) {
  const f = join(ROOT, 'sitemap.xml');
  let xml = readFileSync(f, 'utf8');
  const eol = xml.includes('\r\n') ? '\r\n' : '\n';
  // Drop every /blog/ and /guides/ url, then write the live ones back in one
  // block before </urlset>. A draft therefore cannot leave a stale entry behind.
  xml = xml.replace(/^[ \t]*<url>(?:(?!<\/url>)[\s\S])*?<loc>https:\/\/bkrdy\.com\/(?:blog|guides)\/[^<]*<\/loc>[\s\S]*?<\/url>[ \t]*\r?\n/gm, '');
  // What is left is every other page, and its date was typed by hand. Those
  // went stale: on 2026-11-11 the homepage still said June 8, a day after a
  // relaunch changed nearly every page, and a sitemap whose dates are wrong
  // teaches Google to ignore all of them. So each date follows its file. It
  // only ever moves forward, so a shallow checkout cannot push one back.
  const dates = pageDates();
  if (dates) {
    xml = xml.replace(/(<loc>https:\/\/bkrdy\.com\/([^<]*)<\/loc>\s*<lastmod>)([^<]+)(<\/lastmod>)/g,
      (row, head, path, was, tail) => {
        const day = dates.get(`${path}index.html`);
        return day && day > was ? head + day + tail : row;
      });
  }
  const rows = [];
  for (const s of Object.keys(SECTIONS)) {
    const list = posts.filter(p => p.section === s).sort(byDate);
    if (!list.length) continue;
    rows.push(`  <url><loc>${ORIGIN}/${SECTIONS[s].path}/</loc><lastmod>${list[0].date}</lastmod><changefreq>daily</changefreq><priority>0.7</priority></url>`);
    for (const p of list) rows.push(`  <url><loc>${ORIGIN}${p.url}</loc><lastmod>${p.modified || p.updated || p.date}</lastmod><changefreq>monthly</changefreq><priority>0.8</priority></url>`);
  }
  xml = xml.replace(/[ \t]*<\/urlset>/, rows.join(eol) + eol + '</urlset>');
  writeFileSync(f, xml);
  return rows.length;
}

const LLMS_START = '<!-- blog:start -->';
const LLMS_END = '<!-- blog:end -->';
function updateLlms(posts) {
  const f = join(ROOT, 'llms.txt');
  let txt = readFileSync(f, 'utf8');
  const eol = txt.includes('\r\n') ? '\r\n' : '\n';
  const lines = posts.sort(byDate).slice(0, 40)
    .map(p => `- [${p.title}](${ORIGIN}${p.url}): ${p.description}`).join(eol);
  const block = `${LLMS_START}${eol}${lines}${eol}${LLMS_END}`;
  if (txt.includes(LLMS_START) && txt.includes(LLMS_END)) {
    txt = txt.replace(new RegExp(`${LLMS_START}[\\s\\S]*?${LLMS_END}`), block);
  } else {
    txt = txt.replace(/\s*$/, `${eol}${eol}## Articles${eol}${eol}${block}${eol}`);
  }
  writeFileSync(f, txt);
  return posts.length;
}

// ── run ──────────────────────────────────────────────────────────────────────
export function build() {
  const sh = shell();
  const all = loadPosts();
  stampModified(all);
  const posts = all.filter(live);
  const held = all.filter(p => !live(p));

  // Which directories this script owns. Kept in one manifest under /content/
  // rather than a marker file in each public folder, so nothing strays into the
  // web root. A page that stops being live (unpublished, or its date was pushed
  // out) is removed, but only if this script is the one that created it.
  const mf = join(ROOT, 'content', 'blog-tools', 'generated.json');
  const owned = new Set(existsSync(mf) ? JSON.parse(readFileSync(mf, 'utf8')) : []);

  for (const p of held) {
    const rel = `${SECTIONS[p.section].path}/${p.slug}`;
    if (owned.has(rel) && existsSync(join(ROOT, rel, 'index.html'))) {
      rmSync(join(ROOT, rel), { recursive: true, force: true });
      owned.delete(rel);
      log(`removed /${rel}/ (${p.status === 'published' ? 'dated ' + p.date : p.status})`);
    }
  }

  let written = 0;
  const next = readNext(posts);
  for (const p of posts) {
    const rel = `${SECTIONS[p.section].path}/${p.slug}`;
    mkdirSync(join(ROOT, rel), { recursive: true });
    const html = articlePage(p, next.get(p.key), sh);
    const out = join(ROOT, rel, 'index.html');
    const before = existsSync(out) ? readFileSync(out, 'utf8') : '';
    if (before !== html) { writeFileSync(out, html); written++; log(`wrote /${rel}/`); }
    owned.add(rel);
  }
  writeFileSync(mf, JSON.stringify([...owned].sort(), null, 1) + '\n');
  for (const s of Object.keys(SECTIONS)) {
    const f = join(ROOT, SECTIONS[s].path, 'index.html');
    const html = hubPage(s, posts, sh);
    if (!existsSync(f) || readFileSync(f, 'utf8') !== html) { writeFileSync(f, html); written++; log(`wrote /${SECTIONS[s].path}/`); }
  }
  const urls = updateSitemap(posts);
  updateLlms(posts);
  log(`\n${posts.length} live, ${held.length} held back (${held.filter(p => p.status === 'draft').length} drafts), ${written} files changed, ${urls} sitemap urls`);
  return { posts, held, written };
}

if (import.meta.url === `file://${process.argv[1].replace(/\\/g, '/')}` || process.argv[1]?.endsWith('build.mjs')) build();
