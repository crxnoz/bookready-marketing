// Real menu prices, and the calculator that sits beside them.
//
// content/prices/<key>.json holds what we counted from studios' own published
// menus (menu-prices.mjs makes it). Two marks in an article draw from it, so
// the table, the calculator and the sentence about how many menus can't
// disagree:
//   :::menu-prices waxing        the table
//   :::price-calculator waxing   the calculator, starting on that trade
//   :::price-chart waxing        the same numbers as the table, drawn
//   :::fill-chart                what a fill costs next to a new set
// The studios are never named, on the page or in the repo: /content/ is inside
// the web root.
import { readFileSync, readdirSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = join(resolve(dirname(fileURLToPath(import.meta.url)), '..', '..'), 'content', 'prices');
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const cache = {};

export function menuPrices(key) {
  return cache[key] ??= JSON.parse(readFileSync(join(DIR, `${key}.json`), 'utf8'));
}
export const priceKeys = () => readdirSync(DIR).filter(f => f.endsWith('.json')).map(f => f.slice(0, -5)).sort();

const span = s => s.low === s.high ? `$${s.low}` : `$${s.low} to $${s.high}`;

/** "31 US menus in December 2026": the words every mention of the count uses. */
export const counted = m => `${m.menus} published US menus in ${m.month}`;

export function menuPricesTable(key) {
  const m = menuPrices(key);
  return `<div class="bq-table__wrap"><table class="bq-table bq-prices"><thead><tr><th>Service</th><th>Most charge</th><th>Middle price</th><th>Menus</th></tr></thead><tbody>` +
    m.services.map(s => `<tr><td scope="row"><strong>${esc(s.label)}</strong></td><td>${span(s)}</td><td>$${s.mid}</td><td>${s.n}</td></tr>`).join('') +
    `</tbody></table></div><p class="bq-prices__how">We read ${counted(m)}, from ${m.states} states. &ldquo;Most charge&rdquo; leaves out the lowest and highest one in ten. Regular single visits only: no memberships, first-visit offers or sales.</p>`;
}

// Every row is one service on one dollar scale: the bar is what most menus
// charge, the dot is the middle price. The table under it has the same numbers,
// so nothing is only in the picture.
export function priceChart(key) {
  const m = menuPrices(key);
  const top = Math.max(...m.services.map(s => s.high));
  const step = [5, 10, 20, 25, 50, 100].find(n => top / n <= 5) ?? 200;
  const max = Math.ceil(top / step) * step;
  const at = n => `${(n / max * 100).toFixed(2)}%`;
  const ticks = Array.from({ length: max / step + 1 }, (_, i) => i * step);
  return `<figure class="pr" aria-label="${esc(m.trade)}: what most menus charge and the middle price, by service. The table below has the same numbers.">
  <figcaption class="pr-key"><span><i class="pr-k-bar"></i>What most menus charge</span><span><i class="pr-k-dot"></i>Middle price</span></figcaption>
  <div class="pr-rows">` + m.services.map(s =>
    `<div class="pr-row" tabindex="0" style="--l:${at(s.low)};--h:${at(s.high)};--m:${at(s.mid)}"><span class="pr-name">${esc(s.label)}</span><span class="pr-track"><i></i><b></b><em>${span(s)}, middle $${s.mid}. ${s.n} menus</em></span><span class="pr-mid">$${s.mid}</span></div>`).join('') +
  `</div>
  <div class="pr-axis" aria-hidden="true"><span>${ticks.map(t => `<s style="left:${at(t)}">$${t}</s>`).join('')}</span></div>
</figure>`;
}

// What a fill costs as a share of a new set, on menus that list both. Counted by
// menu-pairs.mjs from the same private lists.
export function fillChart() {
  const d = JSON.parse(readFileSync(join(DIR, '..', 'price-report', 'fills.json'), 'utf8'));
  return `<figure class="pr pr--share" aria-label="What a fill costs as a share of a new set, on the same menu">
  <figcaption class="pr-title">A fill, as a share of a new set</figcaption>
  <div class="pr-rows">` + d.map(x =>
    `<div class="pr-row" tabindex="0" style="--l:0%;--h:${x.share}%"><span class="pr-name">${esc(x.label)}</span><span class="pr-track"><i></i><em>${x.share}% of a new set. ${x.menus} menus list both</em></span><span class="pr-mid">${x.share}%</span></div>`).join('') +
  `</div>
</figure>`;
}

// ── the calculator ───────────────────────────────────────────────────────────
// The same sum as /blog/how-to-price-nails-as-a-beginner/: what you need to earn
// an hour, plus your monthly costs as an hour, times your time, plus product.
// calc.js does it again in the browser. Keep the two in step.
export const EXAMPLE = { product: 4, hourly: 50, monthly: 800, hours: 100 };

export function priceOf({ minutes, product, hourly, monthly, hours }) {
  const pay = hourly * minutes / 60, costs = hours > 0 ? monthly / hours * minutes / 60 : 0;
  const exact = pay + costs + product;
  return { pay, costs, product, exact, price: exact < 30 ? Math.round(exact) : Math.round(exact / 5) * 5 };
}

const money = n => `$${Math.round(n)}`;

export function priceCalculator(key) {
  // Every trade we've counted, nails first. A choice carries its trade, because
  // "removal" is a service in two of them.
  const keys = key === 'all' ? priceKeys().sort((a, b) => (b === 'nails') - (a === 'nails')) : [key];
  const groups = keys.map(k => ({ ...menuPrices(k), id: k }));
  const list = groups.flatMap(g => g.services.filter(s => s.minutes).map(s => ({ ...s, key: `${g.id}-${s.key}`, trade: g.trade })));
  const start = list.find(s => s.key === `${groups[0].id}-${groups[0].start}`) ?? list[0];
  const r = priceOf({ ...EXAMPLE, minutes: start.minutes });
  const option = s => `<option value="${s.key}"${s === start ? ' selected' : ''}>${esc(s.label)}</option>`;
  const options = groups.length > 1
    ? groups.map(g => `<optgroup label="${esc(g.trade)}">${list.filter(s => s.trade === g.trade).map(option).join('')}</optgroup>`).join('')
    : list.map(option).join('');
  const data = Object.fromEntries(list.map(s => [s.key, { l: s.low, h: s.high, m: s.minutes, n: s.n }]));
  const box = (id, label, value, before, after) =>
    `<label class="pc-f"><span>${label}</span><span class="pc-in">${before ? `<i>${before}</i>` : ''}<input type="number" inputmode="decimal" min="0" step="any" data-pc="${id}" value="${value}">${after ? `<i>${after}</i>` : ''}</span></label>`;

  return `<section class="pc" data-price-calc data-prices="${esc(JSON.stringify(data))}" aria-label="Price calculator">
  <div class="pc-form">
    <label class="pc-f pc-f--wide"><span>What are you pricing?</span><span class="pc-in pc-in--sel"><select data-pc="service">${options}</select></span></label>
    ${box('minutes', 'Your time', start.minutes, '', 'min')}
    ${box('product', 'Product', EXAMPLE.product, '$', '')}
    ${box('hourly', 'You want to earn', EXAMPLE.hourly, '$', 'an hour')}
    <details class="pc-more"><summary>Rent and other monthly costs: <b data-pc-sum>$${EXAMPLE.monthly} a month</b></summary>
      <div>${box('monthly', 'Rent, insurance, software, laundry', EXAMPLE.monthly, '$', 'a month')}${box('hours', 'Hours with clients', EXAMPLE.hours, '', 'a month')}</div>
    </details>
    <p class="pc-note" data-pc-note>These are example numbers. Put in yours: the whole visit with cleanup, and what one client uses up.</p>
  </div>
  <div class="pc-out" aria-live="polite">
    <p class="pc-l">Charge about</p>
    <p class="pc-price" data-pc-price>$${r.price}</p>
    <dl class="pc-sum"><div><dt>Your time</dt><dd data-pc-pay>${money(r.pay)}</dd></div><div><dt>Monthly costs</dt><dd data-pc-costs>${money(r.costs)}</dd></div><div><dt>Product</dt><dd data-pc-prod>${money(r.product)}</dd></div></dl>
    <div class="pc-range" data-pc-range aria-hidden="true"><i></i><b></b><s data-pc-low>$${start.low}</s><s data-pc-high>$${start.high}</s></div>
    <p class="pc-say" data-pc-say>Most of the ${start.n} menus we read charge ${span(start)}. Put in your numbers to see where you land.</p>
    <a class="pc-cta" href="https://app.bkrdy.me/register?ref=price-calculator">Put it on my booking page</a>
  </div>
</section>`;
}
