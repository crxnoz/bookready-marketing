// Two charts other sites can use, in the style of the state map (map-image.mjs):
//   images/reports/beauty-prices-2027.png    what nine services cost, from the price report
//   images/reports/no-show-fees-2027.png     what cancelling late and not showing up cost
// 2400x1360 (1200x680 at 2x), the source printed on each. The numbers are read from the
// same files as the pages, so a chart and its page can't disagree.
// It also writes the small versions the press page shows (images/press/v1/chart-*.webp).
//   SHARP=<path to sharp> node content/blog-tools/report-images.mjs
// The host caches images for a year: new numbers get a new file name.
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync, unlinkSync, mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const sharp = createRequire(import.meta.url)(process.env.SHARP);
const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const at = (...p) => 'file:///' + join(ROOT, ...p).replace(/\\/g, '/');
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const page = (title, sub, key, chart, src) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><style>
@font-face{font-family:Fraunces;font-weight:400 500;src:url('${at('fonts', 'fraunces-v1-latin.woff2')}')}
@font-face{font-family:'Plus Jakarta Sans';font-weight:500 700;src:url('${at('fonts', 'plus-jakarta-sans-v1-latin.woff2')}')}
*{margin:0;box-sizing:border-box}body{width:1200px;height:680px;background:#F7F6F3;color:#1F2A3C;font-family:'Plus Jakarta Sans',sans-serif;font-weight:500;position:relative;overflow:hidden}
aside{position:absolute;left:56px;top:46px;width:316px}h1{font:400 42px/1.08 Fraunces,serif;letter-spacing:-.02em}
.sub{margin-top:20px;font-size:18px;line-height:1.45;color:#4A4F5C}
.key{margin-top:28px;display:grid;gap:11px;font-size:17px;color:#4A4F5C}.key span{display:flex;align-items:center;gap:12px}
.key .bar{width:34px;height:14px;border-radius:5px;background:#9DB48D}.key .mid{width:6px;height:24px;margin:0 14px;border-radius:3px;background:#1F2A3C}
main{position:absolute;left:424px;right:56px;top:50px}
h2{font:700 17px 'Plus Jakarta Sans';margin:0 0 6px}
.row{display:grid;grid-template-columns:172px 1fr 62px;align-items:center;gap:16px;height:42px;font-size:18px}
.track{position:relative;height:42px}.track::before{content:"";position:absolute;left:0;right:0;top:50%;height:1px;background:rgba(31,42,60,.14)}
.track i{position:absolute;top:13px;height:16px;border-radius:5px;background:#9DB48D}.track b{position:absolute;top:8px;width:6px;height:26px;margin-left:-3px;border-radius:3px;background:#1F2A3C;box-shadow:0 0 0 2px #F7F6F3}
.price .row{grid-template-columns:160px 1fr 50px 108px;gap:14px}.r{font-size:16px;color:#4A4F5C;font-variant-numeric:tabular-nums}
.v{font-weight:700;text-align:right;font-variant-numeric:tabular-nums}
.g+.g{margin-top:18px}
.share .row{grid-template-columns:172px 1fr 62px;height:52px;font-size:19px}.share .track{height:52px}.share .track i{left:0;top:12px;height:28px;border-radius:0 6px 6px 0}.share .track i.top{background:#64824F}
.share .g+.g{margin-top:44px}.share h2{font-size:20px;margin-bottom:4px}.share p{font-size:16px;color:#4A4F5C;margin-bottom:10px}
.src{position:absolute;left:56px;right:52px;bottom:34px;font-size:16px;color:#4A4F5C}.src b{color:#1F2A3C;font-weight:700}
</style></head><body><aside><h1>${title}</h1><p class="sub">${sub}</p>${key}</aside>${chart}<p class="src">${src}</p></body></html>`;

// ── prices ───────────────────────────────────────────────────────────────────
const csv = f => readFileSync(join(ROOT, 'downloads', f), 'utf8').split(/\r?\n/).slice(1).filter(l => l && !l.startsWith('"')).map(l => l.split(','));
const prices = Object.fromEntries(csv('beauty-price-report-2027.csv').map(([t, s, mid, lo, hi, n]) => [`${t}|${s}`, { mid: +mid, lo: +lo, hi: +hi, n: +n }]));
const PICK = [
  ['Nails', ['Gel manicure', 'Acrylic full set', 'Classic pedicure']],
  ['Lashes', ['Classic full set', 'Volume full set', 'Classic fill']],
  ['Waxing', ['Eyebrow wax', 'Brazilian wax', 'Full leg wax']],
];
const MAX = 300, pc = n => `${(n / MAX * 100).toFixed(2)}%`;
const priceRows = `<main class="price">${PICK.map(([t, list]) => `<div class="g"><h2>${t}</h2>${list.map(s => {
  const p = prices[`${t}|${s}`]; if (!p || p.hi > MAX) throw new Error(`no price for ${t} ${s}`);
  return `<div class="row"><span>${esc(s)}</span><span class="track"><i style="left:${pc(p.lo)};width:${pc(p.hi - p.lo)}"></i><b style="left:${pc(p.mid)}"></b></span><span class="v">$${p.mid}</span><span class="r">$${p.lo} to $${p.hi}</span></div>`;
}).join('')}</div>`).join('')}</main>`;

// ── rules ────────────────────────────────────────────────────────────────────
const rules = JSON.parse(readFileSync(join(ROOT, 'content', 'salon-stats', 'policies.json'), 'utf8'));
const panel = (h, p, rows) => { const top = Math.max(...rows.map(r => r.share)); return `<div class="g"><h2>${h}</h2><p>${p}</p>${rows.map(r => `<div class="row"><span>${esc(r.label)}</span><span class="track"><i class="${r.share === top ? 'top' : ''}" style="width:${r.share}%"></i></span><span class="v">${r.share}%</span></div>`).join('')}</div>`; };
const ruleRows = `<main class="share">${panel('Cancelling late', `The ${rules.lateN} studios that print a fee as a share of the price`, rules.late)}${panel('Not showing up', `The ${rules.nsN} studios that print one`, rules.noshow)}</main>`;

const OUT = [
  ['beauty-prices-2027.png', 'chart-prices.webp', page('What nails, lashes and waxing cost', 'From 110 published US menus in 40 states, December 2026',
    '<p class="key"><span><i class="bar"></i>What most charge</span><span><i class="mid"></i>The middle price</span></p>', priceRows,
    '<b>bkrdy.com/guides/beauty-price-report</b> &nbsp; Regular prices for one visit, before tip and tax')],
  ['no-show-fees-2027.png', 'chart-rules.webp', page('What it costs to miss a beauty appointment', `Fees as a share of the price, from the websites of ${rules.opened} US nail, lash and waxing studios, December 2026`,
    '', ruleRows, '<b>bkrdy.com/guides/salon-cancellation-fees</b> &nbsp; What studios print, not how often they charge it')],
];

mkdirSync(join(ROOT, 'images', 'press', 'v1'), { recursive: true });
for (const [file, small, html] of OUT) {
  const f = `${process.env.TEMP}/report-image.html`, shot = `${process.env.TEMP}/report-image.png`, out = join(ROOT, 'images', 'reports', file);
  writeFileSync(f, html);
  execFileSync(CHROME, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--allow-file-access-from-files', '--force-device-scale-factor=2', `--screenshot=${shot}`,
    '--window-size=1200,680', '--virtual-time-budget=8000', 'file:///' + f.replace(/\\/g, '/')], { stdio: 'ignore' });
  await sharp(shot).png({ palette: true, quality: 92 }).toFile(out);
  await sharp(out).resize(1000).webp({ quality: 86 }).toFile(join(ROOT, 'images', 'press', 'v1', small));
  unlinkSync(shot);
  console.log(file);
}
await sharp(join(ROOT, 'images', 'reports', 'solo-beauty-map-2024-v2.png')).resize(1000).webp({ quality: 86 }).toFile(join(ROOT, 'images', 'press', 'v1', 'chart-map.webp'));
