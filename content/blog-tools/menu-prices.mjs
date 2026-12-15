// Turns a list of studios' published prices into content/prices/<key>.json.
//   node content/blog-tools/menu-prices.mjs waxing <menus.jsonl>
//
// The list itself stays out of this repo: it names studios, and everything here
// is served on the web. One line is one menu. A printed range counts as its
// middle, "from $60" counts as 60. low to high is 8 menus in 10, so a page can
// say "most" and mean it. A service fewer than MIN menus price is left
// off rather than guessed at.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const MIN = 8;
// label, then the minutes the calculator starts on when the menus don't say.
const TRADES = {
  waxing: { trade: 'Waxing', start: 'brazilian', services: {
    brow: ['Eyebrow wax', 15], lip: ['Lip wax', 10], chin: ['Chin wax', 10], underarm: ['Underarm wax', 15], bikini_line: ['Bikini line wax', 20],
    brazilian: ['Brazilian wax', 30], half_leg: ['Half leg wax', 25], full_leg: ['Full leg wax', 40], back: ['Back wax', 30], chest: ['Chest wax', 30] } },
  nails: { trade: 'Nails', start: 'gel_manicure', services: {
    classic_manicure: ['Classic manicure', 35], gel_manicure: ['Gel manicure', 60], builder_gel: ['Builder gel (BIAB)', 90], dip_powder: ['Dip powder', 60],
    acrylic_full_set: ['Acrylic full set', 90], acrylic_fill: ['Acrylic fill', 60], gel_x_full_set: ['Gel-X full set', 90], classic_pedicure: ['Classic pedicure', 45],
    gel_pedicure: ['Gel pedicure', 60], removal: ['Removal on its own', 20], nail_art_per_nail: ['Nail art, per nail', 0] } },
  lashes: { trade: 'Lashes', start: 'classic_full_set', services: {
    classic_full_set: ['Classic full set', 120], hybrid_full_set: ['Hybrid full set', 135], volume_full_set: ['Volume full set', 150], mega_volume_full_set: ['Mega volume full set', 165],
    classic_fill_2wk: ['Classic fill', 60], hybrid_fill_2wk: ['Hybrid fill', 60], volume_fill_2wk: ['Volume fill', 75],
    classic_fill_3wk: ['Classic fill, 3 weeks', 75], hybrid_fill_3wk: ['Hybrid fill, 3 weeks', 75], volume_fill_3wk: ['Volume fill, 3 weeks', 90],
    lash_lift: ['Lash lift', 60], lash_lift_and_tint: ['Lash lift and tint', 60], removal: ['Lash removal', 30] } },
};

const [key, file] = process.argv.slice(2), T = TRADES[key];
if (!T || !file) { console.error(`usage: menu-prices.mjs ${Object.keys(TRADES).join('|')} <menus.jsonl>`); process.exit(1); }
const menus = readFileSync(file, 'utf8').split('\n').filter(l => l.trim()).map(l => JSON.parse(l));
const at = (a, q) => { const i = (a.length - 1) * q, lo = Math.floor(i); return a[lo] + (a[Math.min(lo + 1, a.length - 1)] - a[lo]) * (i - lo); };
const sorted = a => a.filter(n => Number.isFinite(n) && n > 0).sort((x, y) => x - y);

const services = [], left = [];
for (const [k, [label, minutes]] of Object.entries(T.services)) {
  const p = sorted(menus.map(m => m.prices?.[k]).filter(Boolean).map(v => v.from ? v.low : (v.low + v.high) / 2));
  if (p.length < MIN) { left.push(`${label} (${p.length})`); continue; }
  const t = sorted(menus.map(m => Number(m.minutes?.[k])));
  services.push({ key: k, label, n: p.length, low: Math.round(at(p, 0.1)), mid: Math.round(at(p, 0.5)), high: Math.round(at(p, 0.9)),
    minutes: t.length >= 5 ? Math.round(at(t, 0.5) / 5) * 5 : minutes, timed: t.length });
}
const day = menus.map(m => m.read_on).sort().pop();
const out = { trade: T.trade, start: T.start, menus: menus.length, states: new Set(menus.map(m => m.state)).size,
  month: new Date(`${day}T12:00:00Z`).toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' }), services };
mkdirSync(join(ROOT, 'content', 'prices'), { recursive: true });
writeFileSync(join(ROOT, 'content', 'prices', `${key}.json`), JSON.stringify(out, null, 1) + '\n');
console.log(`${key}: ${out.menus} menus, ${out.states} states`);
for (const s of services) console.log(`  ${s.label.padEnd(24)} $${s.low} to $${s.high}, middle $${s.mid}  (${s.n} menus, ${s.minutes} min${s.timed >= 5 ? ` from ${s.timed}` : ''})`);
if (left.length) console.log(`  left off, under ${MIN} menus: ${left.join(', ')}`);
