// Builds /press/ from the same data files as the three data pages, so a number on it can't
// go stale on its own. The header and footer come from /about/, so they always match.
//   node content/blog-tools/press.mjs
// Then the share card, once: SHARP=<path to sharp> node content/blog-tools/share.mjs press
// Luis's photo shows when images/press/v1/luis-carreno-800.webp exists (and the big one
// beside it, luis-carreno.jpg, to download). Without it the page is complete as it is.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = (...p) => readFileSync(join(ROOT, ...p), 'utf8').replace(/\r\n/g, '\n');
const n = x => Number(x).toLocaleString('en-US');
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const must = (ok, why) => { if (!ok) { console.error('Stopped: ' + why); process.exit(1); } };

// ── the numbers ──────────────────────────────────────────────────────────────
const states = JSON.parse(read('content', 'salon-stats', 'states.json')).sort((a, b) => a.name.localeCompare(b.name));
const rules = JSON.parse(read('content', 'salon-stats', 'policies.json'));
const csv = read('downloads', 'beauty-price-report-2027.csv').split('\n').slice(1).filter(l => l && !l.startsWith('"')).map(l => l.split(','));
const price = (t, s) => { const r = csv.find(c => c[0] === t && c[1] === s); must(r, `no price for ${t} ${s}`); return r[2]; };
const share = (list, label) => { const r = list.find(x => x.label === label); must(r, `no rule ${label}`); return r; };
must(states.length === 51, 'expected 50 states and DC');

const sum = k => states.reduce((a, s) => a + s[k], 0);
// What each trade had in 2019 isn't in the file, only how much it changed, so the
// national change per trade is typed from the raw Census counts and checked against
// the total: 757,926 hair, 265,922 nails and 116,128 barbers in 2019.
const US19 = { hair: 757926, nails: 265922, barbers: 116128 };
must(US19.hair + US19.nails + US19.barbers === sum('all19'), 'the 2019 trades no longer add up to the 2019 total');
const grew = (now, was) => (now / was - 1) * 100;
const us = {
  name: 'United States', all: sum('all'), hair: sum('hair'), nails: sum('nails'), barbers: sum('barbers'), per: sum('all') / sum('pop') * 1e4,
  grew: grew(sum('all'), sum('all19')), hairGrew: grew(sum('hair'), US19.hair), nailsGrew: grew(sum('nails'), US19.nails), barbersGrew: grew(sum('barbers'), US19.barbers),
  receipts: Math.round(states.reduce((a, s) => a + s.receipts * s.all, 0) / sum('all')),
};
// Rank among the 50 states, by the exact figure. DC is left out: it's a city.
const order = states.filter(s => s.name !== 'District of Columbia').sort((a, b) => b.all / b.pop - a.all / a.pop).map(s => s.name);
// Rounded once, here: rounding a rounded number was one off for 13 states.
// name, all, hair, nails, barbers, per, grew, hairGrew, nailsGrew, barbersGrew, receipts, rank
const row = s => [s.name, s.all, s.hair, s.nails, s.barbers, ...[s.per, s.grew, s.hairGrew, s.nailsGrew, s.barbersGrew].map(x => Math.round(x) || 0), s.receipts, order.indexOf(s.name) + 1];
const DATA = [us, ...states].map(row);
must(DATA.every(r => r.every(v => v !== undefined && v !== null && !Number.isNaN(v))), 'a state is missing a number');

// The first sentence and table are drawn here too, by the same script the browser runs.
const js = read('press', 'press.js');
const { sentence, rows } = new Function(js.slice(js.indexOf('// shared:start'), js.indexOf('// shared:end')) + '; return { sentence, rows };')();

// ── the page ─────────────────────────────────────────────────────────────────
const about = read('about', 'index.html');
const cut = (a, b) => { const i = about.indexOf(a), j = about.indexOf(b); must(i > 0 && j > i, `/about/ no longer has ${a}`); return about.slice(i, j); };
const header = cut('<a class="d-skip"', '<main id="main">').replace(/ref=about-/g, 'ref=press-');
const foot = about.slice(about.indexOf('</main>'));
const ver = about.match(/site\.css\?v=(\d+)/)[1];

const TITLE = 'Press: Beauty Business Numbers You Can Quote | BKRDY';
const DESC = 'Counts of US beauty businesses by state, what nails, lashes and waxing cost, and what a no-show costs. Free to quote, with charts, logos and a contact.';
const MAIL = 'mailto:hello@bkrdy.com?subject=Press';
const arrow = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg>';
const half = share(rules.late, 'Half the price'), full = share(rules.noshow, 'Full price');

const counts = [
  { img: 'chart-map', alt: 'A map of the states by solo beauty businesses for every 10,000 people. Georgia has the most, 73, and Alaska the fewest, 17.', big: n(us.all),
    say: `US beauty businesses had no employees in 2024. That’s ${Math.round(us.grew)}% more than in 2019.`, how: 'Hair, nails and barbers. US Census Bureau counts that came out in September 2026.',
    page: '/guides/salon-industry-statistics/', png: '/images/reports/solo-beauty-map-2024-v2.png', file: '/downloads/solo-beauty-businesses-2024.csv', what: 'how many there are' },
  { img: 'chart-prices', alt: 'A chart of what nine nail, lash and waxing services cost, with the middle price and the range most menus charge.', big: `$${price('Nails', 'Gel manicure')}`,
    say: `is the middle price of a gel manicure. A classic lash set is $${price('Lashes', 'Classic full set')} and a Brazilian wax is $${price('Waxing', 'Brazilian wax')}.`, how: '110 published menus in 40 states, read in December 2026.',
    page: '/guides/beauty-price-report/', png: '/images/reports/beauty-prices-2027.png', file: '/downloads/beauty-price-report-2027.csv', what: 'what services cost' },
  { img: 'chart-rules', alt: 'Two bar charts. Of the studios that print a fee as a share of the price, 67% charge half for cancelling late and 70% charge the full price for a no-show.', big: `${full.share}%`,
    say: `of studios that print a no-show fee charge the full price. For cancelling late, ${half.share}% charge half.`, how: `The websites of ${rules.opened} nail, lash and waxing studios, read in December 2026. ${full.of} print a no-show fee as a share of the price, ${half.of} a late one.`,
    page: '/guides/salon-cancellation-fees/', png: '/images/reports/no-show-fees-2027.png', file: '/downloads/salon-cancellation-fees-2027.csv', what: 'what a no-show costs' },
];
for (const c of counts) for (const f of [c.png, c.file, `/images/press/v1/${c.img}.webp`, c.page + 'index.html']) must(existsSync(join(ROOT, f)), `${f} is missing`);

const photo = existsSync(join(ROOT, 'images', 'press', 'v1', 'luis-carreno-800.webp'));
const tr = r => `<tr><th scope="row">${esc(r[0])}</th><td>${esc(r[1])}</td><td>${esc(r[2])}</td></tr>`;

const main = `<main id="main">

      <!-- ─── Head ─── -->
      <section class="v-phead">
        <div class="v-wrap v-phead__copy">
          <p class="v-mono v-eyebrow">Press</p>
          <h1 class="v-h1 v-h1--page">Numbers for your story<span class="d-dot">.</span></h1>
          <p class="v-lede">We count how many beauty businesses each state has, what they charge, and what a no-show costs. Quote any of it. If you’re on a deadline, write to us. A person reads every message.</p>
          <div class="v-hero__ctas">
            <a class="v-btn" href="${MAIL}">Email hello@bkrdy.com ${arrow}</a>
            <a class="v-btn v-btn--ghost" href="#your-state">Get your state’s number</a>
          </div>
        </div>
      </section>

      <!-- ─── Three counts ─── -->
      <section class="v-sec" id="numbers">
        <div class="v-wrap">
          <div class="ps-head">
            <h2 class="v-h2">Three counts you can quote<span class="d-dot">.</span></h2>
            <p class="v-body">Free to use in a story, a class or a talk, charts too. Please link to the page the number came from. None of these numbers come from our customers’ accounts.</p>
          </div>
          <div class="ps-counts">
            ${counts.map(c => `<article class="ps-count">
              <a class="ps-count__pic" href="${c.png}" aria-label="Open the chart: ${c.what}"><img src="/images/press/v1/${c.img}.webp" alt="${esc(c.alt)}" width="1000" height="567" loading="lazy" decoding="async" /></a>
              <p class="ps-count__say"><b>${c.big}</b> ${c.say}</p>
              <p class="ps-count__how">${c.how}</p>
              <p class="ps-links"><a href="${c.page}">How we counted</a><a href="${c.png}" download>Chart</a><a href="${c.file}" download>Spreadsheet</a></p>
            </article>`).join('\n            ')}
          </div>
        </div>
      </section>

      <!-- ─── Your state ─── -->
      <section class="v-sec" id="your-state">
        <div class="v-wrap">
          <div class="ps-head">
            <h2 class="v-h2">Your state, in one sentence<span class="d-dot">.</span></h2>
            <p class="v-body">Pick a state and copy the sentence. The table beside it has each trade.</p>
          </div>
          <div class="ps-state" data-ps-state>
            <div class="ps-state__say">
              <label for="ps-pick">State</label>
              <select id="ps-pick" data-ps-pick>${DATA.map((r, i) => `<option value="${i}">${esc(r[0])}</option>`).join('')}</select>
              <p class="ps-quote" data-ps-say aria-live="polite">${esc(sentence(DATA[0], us.per))}</p>
              <p class="ps-src">Source: BKRDY, from US Census Bureau data</p>
              <button class="v-btn" type="button" data-ps-copy>Copy the sentence</button>
            </div>
            <div class="ps-state__more">
              <table>
                <thead><tr><th scope="col">No employees</th><th scope="col">2024</th><th scope="col">Since 2019</th></tr></thead>
                <tbody data-ps-rows>${rows(DATA[0]).map(tr).join('')}</tbody>
              </table>
              <p class="ps-src">Someone who rents a chair and files as self-employed counts as a business here. <a href="/guides/salon-industry-statistics/#every-state">See every state in one table</a></p>
            </div>
            <script type="application/json" data-ps-data>${JSON.stringify(DATA)}</script>
          </div>
        </div>
      </section>

      <!-- ─── Who we are ─── -->
      <section class="v-sec" id="about">
        <div class="v-wrap ps-who">
          <div>
            <h2 class="v-h2">What BKRDY is<span class="d-dot">.</span></h2>
            <p class="ps-lead">BKRDY is booking software for US beauty pros: lash artists, nail techs, barbers, hair stylists and estheticians. Each one gets a designed booking site, a calendar, deposits and reminders.</p>
            <dl class="ps-facts">
              <div><dt>Say it</dt><dd>“Book-ready.” Write it BKRDY, in capitals. It was called BookReady until mid-2026.</dd></div>
              <div><dt>Made by</dt><dd>DaysGraphic LLC, a small design studio in the United States</dd></div>
              <div><dt>Started</dt><dd>2025, launched in 2026</dd></div>
              <div><dt>Price</dt><dd>Free plan, $0. Paid plans from $21 a month. No commission on bookings; Stripe’s card fee is 2.9% + 30¢.</dd></div>
              <div><dt>Works on</dt><dd>Any phone or computer. The iPhone app is in the US App Store.</dd></div>
            </dl>
          </div>
          <div class="ps-luis${photo ? ' has-photo' : ''}">
            ${photo ? '<img src="/images/press/v1/luis-carreno-800.webp" alt="Luis Carreno, founder of BKRDY" width="800" height="800" loading="lazy" decoding="async" />' : ''}
            <h3>Luis Carreno, founder</h3>
            <p>Luis builds booking sites, payments and an AI assistant for independent lash, nail and hair pros. He speaks English and Spanish.</p>
            <h4>Ask him about</h4>
            <ul>
              <li>What a no-show really costs someone who works alone</li>
              <li>What an AI assistant can safely do for a small business, and where it should stop</li>
              <li>A booking marketplace or your own site</li>
              <li>The first 90 days after leaving a salon to go solo</li>
            </ul>
            <p class="ps-links"><a href="mailto:hello@bkrdy.com?subject=Interview%20with%20Luis">Ask for an interview</a>${photo ? '<a href="/images/press/v1/luis-carreno.jpg" download>Photo</a>' : ''}</p>
          </div>
        </div>
      </section>

      <!-- ─── Logos and pictures ─── -->
      <section class="v-sec" id="logos">
        <div class="v-wrap">
          <div class="ps-head">
            <h2 class="v-h2">Logos and pictures<span class="d-dot">.</span></h2>
            <p class="v-body">Please don’t stretch or recolor the logo. The studios, names and amounts in the screenshots are made up.</p>
          </div>
          <div class="ps-files">
            ${[['navy-on-light', 'For light backgrounds', ''], ['cream-on-dark', 'For dark backgrounds', ' is-dark'], ['mark-navy', 'The mark on its own', '']].map(([f, l, c]) => `<figure class="ps-file"><span class="ps-file__pic is-logo${c}${f === 'mark-navy' ? ' is-mark' : ''}"><img src="/images/press/logo/bkrdy-${f}.svg" alt="The BKRDY logo" loading="lazy" decoding="async" /></span><figcaption>${l}<span class="ps-links"><a href="/images/press/logo/bkrdy-${f}.svg" download>SVG</a><a href="/images/press/logo/bkrdy-${f}.png" download>PNG</a></span></figcaption></figure>`).join('\n            ')}
            ${[['booking-site', 'A studio’s booking site', 'A lash and nail studio’s booking site, with a photo and a Book button'], ['calendar', 'The calendar', 'A day in the BKRDY calendar, with three artists side by side'], ['editing-a-site', 'Editing the site', 'A hair studio’s booking site open in the BKRDY editor, where an owner clicks anything to change it']].map(([f, l, a]) => `<figure class="ps-file"><span class="ps-file__pic"><img src="/images/press/v1/bkrdy-${f}-900.webp" alt="${a}" loading="lazy" decoding="async" /></span><figcaption>${l}<span class="ps-links"><a href="/images/press/v1/bkrdy-${f}.png" download>PNG</a></span></figcaption></figure>`).join('\n            ')}
          </div>
        </div>
      </section>

      <!-- ─── Ask ─── -->
      <section class="v-sec">
        <div class="v-wrap">
          <div class="v-night">
            <div class="v-night__copy">
              <h2 class="v-h2">Need a number<br />we don’t have<span class="d-dot">?</span></h2>
              <p class="v-body">Tell us the state, the trade and your deadline. If it can be counted, we’ll try, and we’ll show you how we did it.</p>
              <div class="v-night__ctas">
                <a class="v-btn" href="${MAIL}">Email hello@bkrdy.com</a>
              </div>
            </div>
          </div>
        </div>
      </section>

    `;

const url = 'https://bkrdy.com/press/', og = 'https://bkrdy.com/images/og/v5/press.jpg';
const ld = [
  { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'Home', item: 'https://bkrdy.com/' }, { '@type': 'ListItem', position: 2, name: 'Press', item: url }] },
  { '@context': 'https://schema.org', '@type': 'WebPage', name: 'BKRDY press', url, description: DESC, about: { '@type': 'Organization', name: 'BKRDY', alternateName: ['BookReady', 'Book Ready'], url: 'https://bkrdy.com/', logo: 'https://bkrdy.com/images/press/logo/bkrdy-mark-navy.png', founder: { '@type': 'Person', name: 'Luis Carreno' }, contactPoint: { '@type': 'ContactPoint', contactType: 'press', email: 'hello@bkrdy.com', availableLanguage: ['English', 'Spanish'] } } },
];
const html = `<!doctype html>
<html lang="en">
  <head>
    <link rel="icon" href="/favicon.ico" sizes="any" />
    <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
    <link rel="icon" type="image/png" sizes="96x96" href="/favicon-96.png" />
    <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width,initial-scale=1" />
    <meta name="theme-color" content="#FCEADC" />
    <title>${TITLE}</title>
    <meta name="description" content="${DESC}" />
    <link rel="canonical" href="${url}" />

    <meta property="og:type" content="website" />
    <meta property="og:url" content="${url}" />
    <meta property="og:site_name" content="BKRDY" />
    <meta property="og:title" content="${TITLE}" />
    <meta property="og:description" content="${DESC}" />
    <meta property="og:image" content="${og}" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${TITLE}" />
    <meta name="twitter:description" content="${DESC}" />
    <meta name="twitter:image" content="${og}" />

    <link rel="preload" href="/fonts/fraunces-v1-latin.woff2" as="font" type="font/woff2" crossorigin />
    <link rel="preload" href="/fonts/plus-jakarta-sans-v1-latin.woff2" as="font" type="font/woff2" crossorigin />
    <link rel="stylesheet" href="/site.css?v=${ver}" />
    <link rel="stylesheet" href="/press/press.css?v=1" />
${ld.map(x => `\n    <script type="application/ld+json">\n${JSON.stringify(x, null, 2).replace(/^/gm, '      ')}\n    </script>`).join('\n')}
  </head>
  <body>
    ${header}${main}${foot.replace('<script src="/nav.js"></script>', '<script src="/press/press.js?v=1" defer></script>\n    <script src="/nav.js"></script>')}`;
must(!/[\u2013\u2014]/.test(main + DESC + TITLE), 'there is a long dash on the page');
mkdirSync(join(ROOT, 'press'), { recursive: true });
writeFileSync(join(ROOT, 'press', 'index.html'), html);
console.log(`press/index.html: ${DATA.length - 1} states, ${photo ? 'with' : 'without'} the photo`);
