// Beauty scholarships and grants. content/grants/programs.json is the only place
// a deadline lives, so the page, the spreadsheet, the calendar file and the
// printed sheet can't disagree. Each month: read every official page, fix the
// JSON, set "checked", then run this file and build.mjs.
//   :::grants-answer          the short answer, written from the dates
//   :::grants student         one list: student, tickets, pro, hard, closed
//   node content/blog-tools/grants.mjs           writes the .csv and .ics, and checks the data
//   node content/blog-tools/grants.mjs --sheet   also prints the one-page PDF (needs Chrome)
// "today" is the checked date, never the build date: a page built later must not
// claim it was read again. /grants.js moves the day forward in the browser.
import { readFileSync, writeFileSync, existsSync, unlinkSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { runInNewContext } from 'node:vm';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
let data;
const load = () => data ??= JSON.parse(readFileSync(join(ROOT, 'content', 'grants', 'programs.json'), 'utf8'));
const day = (iso, o) => new Date(iso + 'T12:00:00Z').toLocaleDateString('en-US', { timeZone: 'UTC', month: 'short', day: 'numeric', ...o });
const long = iso => day(iso, { month: 'long', year: 'numeric' });
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const TRADES = [['hair', 'Hair'], ['barber', 'Barbering'], ['nails', 'Nails'], ['skin', 'Skin'], ['lashes', 'Lashes'], ['massage', 'Massage']];
const EVERY = { month: 'Every month', quarter: 'Every quarter', always: 'Any time' };

const state = (p, on) => p.group === 'closed' || (p.closes && p.closes < on) ? 'closed' : p.opens && p.opens > on ? 'soon' : 'open';
const byDate = (a, b) => (a.closes || '9999').localeCompare(b.closes || '9999');
const list = g => load().programs.filter(p => p.group === g).sort(byDate);

export function grantsAnswer() {
  const { checked } = load(), programs = load().programs.filter(p => p.group !== 'tickets');
  const open = programs.filter(p => state(p, checked) === 'open'), soon = programs.filter(p => state(p, checked) === 'soon');
  const students = open.filter(p => p.group === 'student').length;
  const bcl = open.filter(p => p.set === 'bcl');
  const big = bcl.length ? `<p>The date to know is ${long(bcl[0].closes)}. ${bcl.length} scholarships from Beauty Changes Lives close that night: ${bcl.reduce((n, p) => n + p.awards, 0)} awards worth up to $${bcl.reduce((n, p) => n + p.total, 0).toLocaleString('en-US')} in all.</p>` : '';
  return `<aside class="bq-answer"><p class="bq-answer__l">Checked ${long(checked)}</p><p>${open.length} scholarships and grants for beauty students and working pros are open${soon.length ? `, and ${soon.length} more open soon` : ''}. ${students} of the open ones are for students.</p>${big}</aside>`;
}

const row = (p, on) => {
  const s = state(p, on), when = p.every ? EVERY[p.every] : p.closes ? day(p.closes) : 'Closed';
  const sub = p.group === 'closed' ? '' : p.every ? 'Open' : s === 'soon' ? `Opens ${day(p.opens)}` : s === 'open' ? 'Open now' : 'Closed';
  return `<li class="gr-i gr-i--${s}"${p.closes ? ` data-closes="${p.closes}"` : ''}${p.opens ? ` data-opens="${p.opens}"` : ''}${p.trades ? ` data-trades="${p.trades.join(' ')}"` : ''}>
  <p class="gr-d"><b>${when}</b>${sub ? `<span>${sub}</span>` : ''}</p>
  <div class="gr-m"><h3><a href="${esc(p.url)}" target="_blank" rel="noopener">${esc(p.name)}</a></h3><p class="gr-f">${esc(p.from)}</p><p>${esc(p.who)}.</p>${p.note || p.why ? `<p class="gr-n">${esc(p.note || p.why)}</p>` : ''}</div>
  <p class="gr-a"><b>${esc(p.amount)}</b>${p.awards ? `<span>${p.amount.startsWith('Free') ? plural(p.awards, 'ticket') : plural(p.awards, 'award')}${p.every === 'month' ? ' a month' : ''}</span>` : ''}</p>
</li>`;
};

export function grantsList(g) {
  const { checked } = load(), rows = list(g);
  if (!rows.length) return '';
  const used = TRADES.filter(([k]) => rows.some(p => p.trades?.includes(k)));
  const pick = g === 'student' ? `<div class="gr-pick" role="group" aria-label="What are you studying?" hidden><button type="button" aria-pressed="true" data-t="">All</button>${used.map(([k, l]) => `<button type="button" aria-pressed="false" data-t="${k}">${l}</button>`).join('')}</div><p class="gr-say" role="status" hidden></p>` : '';
  return `<div class="gr" data-grants>${pick}<ul class="gr-l">${rows.map(p => row(p, checked)).join('')}</ul></div>`;
}

// ---- files -------------------------------------------------------------

const q = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
const NAMES = { student: 'Student scholarship', tickets: 'Free show ticket', pro: 'Grant for working pros and owners', hard: 'Emergency help', closed: 'Closed or paused' };

function csv() {
  const { checked, programs } = load();
  const head = ['Program', 'From', 'Kind', 'Amount', 'Awards', 'Who can apply', 'Opens', 'Closes', 'Trades', 'Good to know', 'Official page', 'Checked'];
  return '\ufeff' + [head, ...programs.map(p => [p.name, p.from, NAMES[p.group], p.amount, p.awards, p.who, p.opens, p.closes || (p.every ? EVERY[p.every] : ''), (p.trades || []).join(', '), p.note || p.why, p.url, checked])].map(r => r.map(q).join(',')).join('\r\n') + '\r\n';
}

// One all-day event on each deadline, with a reminder a week before.
function ics() {
  const { checked, programs } = load(), t = s => String(s).replace(/([\\;,])/g, '\\$1').replace(/\n/g, '\\n');
  const next = iso => new Date(Date.parse(iso + 'T12:00:00Z') + 864e5).toISOString().slice(0, 10).replace(/-/g, '');
  // Lines over 75 bytes have to be folded, or some calendars drop the event.
  const fold = l => { const out = []; let b = ''; for (const c of l) { if (Buffer.byteLength(b + c) > 73) { out.push(b); b = ' '; } b += c; } return [...out, b].join('\r\n'); };
  const ev = programs.filter(p => p.closes && state(p, checked) !== 'closed').sort(byDate).map(p => ['BEGIN:VEVENT', `UID:${p.id}-${p.closes}@bkrdy.com`, `DTSTAMP:${checked.replace(/-/g, '')}T120000Z`,
    `DTSTART;VALUE=DATE:${p.closes.replace(/-/g, '')}`, `DTEND;VALUE=DATE:${next(p.closes)}`, `SUMMARY:${t(`Last day: ${p.name} (${p.amount})`)}`,
    `DESCRIPTION:${t(`${p.who}. ${p.note || ''}\nApply: ${p.url}\nChecked ${long(checked)} by bkrdy.com/guides/beauty-grants-scholarships/. Read the official page before you apply.`)}`, `URL:${p.url}`,
    'TRANSP:TRANSPARENT', 'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${t(`${p.name} closes in a week`)}`, 'TRIGGER:-P7D', 'END:VALARM', 'END:VEVENT']);
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//BKRDY//Beauty scholarships//EN', 'CALSCALE:GREGORIAN', 'X-WR-CALNAME:Beauty scholarships and grants', ...ev.flat(), 'END:VCALENDAR'].map(fold).join('\r\n') + '\r\n';
}

// The door sign's own QR maker, run here instead of in a browser.
function code(url) {
  const window = {};
  runInNewContext(readFileSync(join(ROOT, 'free', 'door-sign', 'qr.js'), 'utf8'), { window, Uint8Array, Error, TextEncoder });
  const { n, d } = window.bkQR(url, 'M');
  let path = '';
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (d[y * n + x]) path += `M${x} ${y}h1v1h-1z`;
  return `<svg viewBox="0 0 ${n} ${n}" shape-rendering="crispEdges"><path fill="#1F2A3C" d="${path}"/></svg>`;
}

// One page for a school's noticeboard, with a code that opens the live list.
function sheet() {
  const { checked } = load(), rows = [...list('student'), ...list('tickets')].filter(p => state(p, checked) !== 'closed').sort(byDate);
  const at = (...p) => 'file:///' + join(ROOT, ...p).replace(/\\/g, '/');
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Beauty school scholarships, ${long(checked)}</title><style>
@page{size:letter;margin:0}
@font-face{font-family:Fraunces;font-weight:400 500;src:url('${at('fonts', 'fraunces-v1-latin.woff2')}')}
@font-face{font-family:'Plus Jakarta Sans';font-weight:500 700;src:url('${at('fonts', 'plus-jakarta-sans-v1-latin.woff2')}')}
*{margin:0;box-sizing:border-box}body{width:8.5in;height:11in;padding:.5in .55in .4in;color:#1F2A3C;font:500 10px/1.32 'Plus Jakarta Sans',sans-serif;display:flex;flex-direction:column}
header{display:flex;justify-content:space-between;gap:.3in;align-items:center;margin-bottom:.16in}h1{font:400 37px/1.04 Fraunces,serif;letter-spacing:-.02em}header p{font-size:12.5px;line-height:1.45;margin-top:8px;max-width:4.9in;color:#4A4F5C}
#qr{width:1.12in;height:1.12in;flex:none}#qr svg{width:100%;height:100%;display:block}figure{text-align:center;font-size:10px;font-weight:700}
table{border-collapse:collapse;width:100%}th{text-align:left;font-size:10.6px;font-weight:700;color:#4A4F5C;padding:0 10px 5px 0}td{padding:5.4px 10px 5.4px 0;border-top:1px solid #DCD8D0;vertical-align:top}td:first-child{white-space:nowrap;font-weight:700;color:#A6482A}td:nth-child(2){font-weight:700;width:2.35in}td:nth-child(3){white-space:nowrap;font-weight:700}td:last-child{padding-right:0;color:#4A4F5C}
footer{margin-top:auto;padding-top:10px;display:flex;justify-content:space-between;gap:20px;font-size:10.6px;color:#4A4F5C}footer b{color:#1F2A3C}
</style></head><body><header><div><h1>Beauty school scholarships</h1><p>For cosmetology, barbering, nails, skin, lashes and massage. Never pay to apply for a scholarship. Read the official page before you start.</p></div><figure><div id="qr">${code('https://bkrdy.com/guides/beauty-grants-scholarships/')}</div>Links to apply</figure></header>
<table><thead><tr><th>Closes</th><th>Scholarship</th><th>Amount</th><th>Who can apply</th></tr></thead><tbody>${rows.map(p => `<tr><td>${p.closes ? day(p.closes) : EVERY[p.every]}</td><td>${esc(p.name)}</td><td>${esc(p.amount)}</td><td>${esc(p.who)}${state(p, checked) === 'soon' ? `. Opens ${day(p.opens)}` : ''}</td></tr>`).join('')}</tbody></table>
<footer><span><b>bkrdy.com/guides/beauty-grants-scholarships</b></span><span>Dates read on the official pages ${long(checked)}. Print a new one each month.</span></footer></body></html>`;
}

function problems() {
  const { checked, programs } = load(), bad = [], iso = /^\d{4}-\d{2}-\d{2}$/;
  if (!iso.test(checked)) bad.push('checked is not a date');
  if (new Set(programs.map(p => p.id)).size !== programs.length) bad.push('two programs share an id');
  for (const p of programs) {
    for (const k of ['id', 'group', 'name', 'from', 'amount', 'who', 'url']) if (!p[k]) bad.push(`${p.id}: no ${k}`);
    if (!NAMES[p.group]) bad.push(`${p.id}: unknown group`);
    if (p.group === 'closed' ? !p.why : !p.closes && !p.every) bad.push(`${p.id}: needs ${p.group === 'closed' ? 'why' : 'closes or every'}`);
    for (const k of ['opens', 'closes']) if (p[k] && !iso.test(p[k])) bad.push(`${p.id}: ${k} is not a date`);
    if (p.opens && p.closes && p.opens > p.closes) bad.push(`${p.id}: opens after it closes`);
    if (p.group === 'student' && !p.trades?.length) bad.push(`${p.id}: no trades`);
    if (p.closes && p.closes < checked) bad.push(`${p.id}: closed before the day it was checked, move it to "closed" or give the new date`);
    if (/[\u2013\u2014]/.test(JSON.stringify(p))) bad.push(`${p.id}: has a long dash`);
    if (/\.$/.test(p.who)) bad.push(`${p.id}: "who" ends with a period, the page adds one`);
  }
  return bad;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const bad = problems();
  if (bad.length) { console.error('Fix these first:\n  ' + bad.join('\n  ')); process.exit(1); }
  const out = f => join(ROOT, 'downloads', f);
  writeFileSync(out('beauty-scholarships-grants.csv'), csv());
  writeFileSync(out('beauty-scholarship-deadlines.ics'), ics());
  console.log(`${load().programs.length} programs, checked ${load().checked}. Wrote the .csv and the .ics.`);
  if (process.argv.includes('--sheet')) {
    const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
    const f = join(process.env.TEMP || '/tmp', 'grants-sheet.html');
    writeFileSync(f, sheet());
    execFileSync(CHROME, ['--headless=new', '--disable-gpu', '--no-pdf-header-footer', '--allow-file-access-from-files', `--print-to-pdf=${out('beauty-school-scholarships.pdf')}`, '--virtual-time-budget=8000', 'file:///' + f.replace(/\\/g, '/')], { stdio: 'ignore' });
    if (existsSync(f)) unlinkSync(f);
    const pages = (readFileSync(out('beauty-school-scholarships.pdf'), 'latin1').match(/\/Type\s*\/Page\b/g) || []).length;
    if (pages !== 1) { console.error(`The printed sheet runs to ${pages} pages. Make the rows tighter in sheet().`); process.exit(1); }
    console.log('Wrote the printed sheet, one page.');
  }
}
