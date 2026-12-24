// The salon numbers: how many solo beauty businesses each state has (US Census
// Bureau) and what studios print about late cancellations. content/salon-stats/
// holds the counts, so a chart, its table and the download can't disagree.
//   :::state-map            solo beauty businesses per 10,000 people, on a tile map
//   :::state-table          every state
//   :::state-bars per       the top ten; also: grew, nails-grew, barbers-grew
//   :::rule-bars late       one rule: notice, late, noshow, grace
// Studios are never named here: /content/ is inside the web root.
import { readFileSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = join(resolve(dirname(fileURLToPath(import.meta.url)), '..', '..'), 'content', 'salon-stats');
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const cache = {};
const load = f => cache[f] ??= JSON.parse(readFileSync(join(DIR, `${f}.json`), 'utf8'));
const n = x => Number(x).toLocaleString('en-US');
const sign = x => `${x > 0 ? '+' : ''}${Math.round(x)}%`;

// The usual tile layout: one square per state, near its real place.
const TILES = { AK: [0, 0], ME: [10, 0], VT: [9, 1], NH: [10, 1], WA: [0, 2], ID: [1, 2], MT: [2, 2], ND: [3, 2], MN: [4, 2], IL: [5, 2], WI: [6, 2], MI: [7, 2], NY: [8, 2], RI: [9, 2], MA: [10, 2], OR: [0, 3], NV: [1, 3], WY: [2, 3], SD: [3, 3], IA: [4, 3], IN: [5, 3], OH: [6, 3], PA: [7, 3], NJ: [8, 3], CT: [9, 3], CA: [0, 4], UT: [1, 4], CO: [2, 4], NE: [3, 4], MO: [4, 4], KY: [5, 4], WV: [6, 4], VA: [7, 4], MD: [8, 4], DE: [9, 4], AZ: [1, 5], NM: [2, 5], KS: [3, 5], AR: [4, 5], TN: [5, 5], NC: [6, 5], SC: [7, 5], DC: [8, 5], OK: [3, 6], LA: [4, 6], MS: [5, 6], AL: [6, 6], GA: [7, 6], HI: [0, 7], TX: [3, 7], FL: [8, 7] };
const NAMES = { AL: 'Alabama', AK: 'Alaska', AZ: 'Arizona', AR: 'Arkansas', CA: 'California', CO: 'Colorado', CT: 'Connecticut', DE: 'Delaware', DC: 'District of Columbia', FL: 'Florida', GA: 'Georgia', HI: 'Hawaii', ID: 'Idaho', IL: 'Illinois', IN: 'Indiana', IA: 'Iowa', KS: 'Kansas', KY: 'Kentucky', LA: 'Louisiana', ME: 'Maine', MD: 'Maryland', MA: 'Massachusetts', MI: 'Michigan', MN: 'Minnesota', MS: 'Mississippi', MO: 'Missouri', MT: 'Montana', NE: 'Nebraska', NV: 'Nevada', NH: 'New Hampshire', NJ: 'New Jersey', NM: 'New Mexico', NY: 'New York', NC: 'North Carolina', ND: 'North Dakota', OH: 'Ohio', OK: 'Oklahoma', OR: 'Oregon', PA: 'Pennsylvania', RI: 'Rhode Island', SC: 'South Carolina', SD: 'South Dakota', TN: 'Tennessee', TX: 'Texas', UT: 'Utah', VT: 'Vermont', VA: 'Virginia', WA: 'Washington', WV: 'West Virginia', WI: 'Wisconsin', WY: 'Wyoming' };
// One green, light to dark. Letters turn white where the square is dark enough.
const STEPS = [[25, '#E3EBDC', '#1F2A3C'], [35, '#C3D3B7', '#1F2A3C'], [45, '#9DB48D', '#1F2A3C'], [55, '#64824F', '#FFFFFF'], [Infinity, '#3D5630', '#FFFFFF']];
// The rounded number picks the shade, so a square that says 25 is never in "under 25".
const step = v => STEPS.find(s => Math.round(v) < s[0]);

export function stateMap() {
  const by = Object.fromEntries(load('states').map(s => [s.name, s]));
  const C = 56, G = 4;
  const tiles = Object.entries(TILES).map(([ab, [x, y]]) => {
    const s = by[NAMES[ab]], [, bg, ink] = step(s.per);
    return `<g transform="translate(${x * (C + G)} ${y * (C + G)})"><title>${esc(s.name)}: ${s.per.toFixed(1)} for every 10,000 people, ${n(s.all)} in all</title><rect width="${C}" height="${C}" rx="10" fill="${bg}"/><text x="${C / 2}" y="24" text-anchor="middle" fill="${ink}" class="st-ab">${ab}</text><text x="${C / 2}" y="43" text-anchor="middle" fill="${ink}" class="st-v">${Math.round(s.per)}</text></g>`;
  }).join('');
  const key = [['Under 25', 0], ['25 to 34', 1], ['35 to 44', 2], ['45 to 54', 3], ['55 or more', 4]];
  return `<figure class="pr st-map"><figcaption class="pr-title">Solo hair, nail and barber businesses for every 10,000 people, 2024</figcaption>
  <svg viewBox="0 0 ${11 * (C + G) - G} ${8 * (C + G) - G}" role="img" aria-label="A map of the states by solo beauty businesses for every 10,000 people. Georgia has the most, 73, then Mississippi, Louisiana and Florida. Alaska has the fewest, 17. The table on this page has every state.">${tiles}</svg>
  <p class="st-key">${key.map(([l, i]) => `<span><i style="background:${STEPS[i][1]}"></i>${l}</span>`).join('')}</p>
</figure>`;
}

const bars = (title, rows, max, share) => `<figure class="pr pr--share" aria-label="${esc(title)}">
  <figcaption class="pr-title">${esc(title)}</figcaption>
  <div class="pr-rows">${rows.map(r => `<div class="pr-row" tabindex="0" style="--l:0%;--h:${(r.v / max * 100).toFixed(1)}%"><span class="pr-name">${esc(r.label)}</span><span class="pr-track"><i></i><em>${esc(r.tip)}</em></span><span class="pr-mid">${esc(r.show)}</span></div>`).join('')}</div>${share || ''}
</figure>`;

export function stateBars(kind) {
  const all = load('states');
  const K = {
    per: ['Most solo beauty businesses for every 10,000 people', 'per', s => String(Math.round(s.per)), s => `${n(s.all)} businesses, ${n(s.pop)} people`],
    grew: ['Fastest growth in solo beauty businesses, 2019 to 2024', 'grew', s => sign(s.grew), s => `${n(s.all19)} in 2019, ${n(s.all)} in 2024`],
    'nails-grew': ['Fastest growth in solo nail businesses, 2019 to 2024', 'nailsGrew', s => sign(s.nailsGrew), s => `${n(s.nails)} in 2024`],
    'barbers-grew': ['Fastest growth in solo barber businesses, 2019 to 2024', 'barbersGrew', s => sign(s.barbersGrew), s => `${n(s.barbers)} in 2024`],
  }[kind];
  const top = [...all].sort((a, b) => b[K[1]] - a[K[1]]).slice(0, 10);
  return bars(K[0], top.map(s => ({ label: s.name, v: s[K[1]], show: K[2](s), tip: K[3](s) })), top[0][K[1]]);
}

export function stateTable() {
  return `<div class="bq-table__wrap"><table class="bq-table st-table"><thead><tr><th>State</th><th>All three</th><th>Per 10,000 people</th><th>Since 2019</th><th>Hair and beauty</th><th>Nails</th><th>Barbers</th></tr></thead><tbody>` +
    [...load('states')].sort((a, b) => a.name.localeCompare(b.name)).map(s => `<tr><td scope="row"><strong>${esc(s.name)}</strong></td><td>${n(s.all)}</td><td>${Math.round(s.per)}</td><td>${sign(s.grew)}</td><td>${n(s.hair)}</td><td>${n(s.nails)}</td><td>${n(s.barbers)}</td></tr>`).join('') +
    `</tbody></table></div><p class="bq-prices__how">US Census Bureau, Nonemployer Statistics 2024 and 2019: businesses with no employees and at least $1,000 in receipts. Population is the Census Bureau's 2024 estimate.</p>`;
}

export function ruleBars(kind) {
  const p = load('policies');
  const T = {
    notice: ['How much notice studios want', p.notice, p.noticeN], late: ['What cancelling late costs', p.late, p.lateN],
    noshow: ['What a no-show costs', p.noshow, p.nsN], grace: ['How late is too late', p.grace, p.graceN],
  }[kind];
  return bars(`${T[0]}, on the ${T[2]} sites that say`, T[1].map(r => ({ label: r.label, v: r.share, show: `${r.share}%`, tip: `${r.n} of ${T[2]} studios` })), 100);
}
