// Runs md.php on every page in the sitemap and checks what an AI agent would get.
//   node content/blog-tools/md-check.mjs
// Needs PHP on this computer. Checks each page: it answers, it's Markdown, its headings
// and links made it across, and no page code leaked in.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const PORT = 5199;
const base = `http://127.0.0.1:${PORT}`;
// md.php is the router, so every request goes to it, the way .htaccess sends them on the site.
const php = spawn('php', ['-S', `127.0.0.1:${PORT}`, 'md.php'], { cwd: root, stdio: 'ignore' });
const get = (p) => fetch(base + p, { headers: { Accept: 'text/markdown' } });

const plain = (s) => s.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&nbsp;|&#160;/g, ' ').replace(/&#39;|&rsquo;|&#8217;/g, '’').replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>');
const letters = (s) => s.toLowerCase().replace(/\]\([^)]*\)/g, '').replace(/[^\p{L}\p{N}]+/gu, '');

try {
  for (let i = 0; i < 40; i++) { try { await get('/'); break; } catch { await new Promise((r) => setTimeout(r, 100)); } }
  const pages = [...fs.readFileSync(path.join(root, 'sitemap.xml'), 'utf8').matchAll(/<loc>https:\/\/bkrdy\.com(\/[^<]*)<\/loc>/g)].map((m) => m[1]);
  const bad = [];
  let html = 0, md = 0;
  for (const p of pages) {
    const file = path.join(root, p, 'index.html');
    if (!fs.existsSync(file)) { bad.push(`${p} no index.html`); continue; }
    const src = fs.readFileSync(file, 'utf8');
    const res = await get(p);
    const out = await res.text();
    html += src.length; md += out.length;
    if (res.status !== 200) { bad.push(`${p} answered ${res.status}`); continue; }
    if (!/^text\/markdown/.test(res.headers.get('content-type') || '')) bad.push(`${p} is ${res.headers.get('content-type')}`);
    if (/<\/?(div|span|p|a|script|svg|section)\b|\bfunction\s*\(|Warning:|Fatal error/i.test(out.replace(/```[\s\S]*?```/g, ''))) bad.push(`${p} has page code in it`);
    if (!/^# \S/m.test(out)) bad.push(`${p} has no main heading`);
    const main = (src.match(/<main[\s\S]*?<\/main>/) || [''])[0].replace(/<(script|style|svg|template|noscript|form)\b[\s\S]*?<\/\1>/g, '');
    // Ticks, dashes and crossed-out lines must come across as words, or an agent reads
    // "not included" as included.
    const count = (s, re) => (s.match(re) || []).length;
    const yes = count(main, /aria-label="Included"/g), no = count(main, /aria-label="Not included"/g) + count(main, /<li class="is-no"/g);
    if (count(out, /(?<!Not )\bIncluded\b(?= \|)/g) !== yes) bad.push(`${p} has ${yes} ticks, the Markdown says ${count(out, /(?<!Not )\bIncluded\b(?= \|)/g)}`);
    if (count(out, /Not included(?= \||: )/g) !== no) bad.push(`${p} has ${no} "not included", the Markdown says ${count(out, /Not included(?= \||: )/g)}`);
    for (const m of main.matchAll(/data-monthly="(\$\d+)"/g)) if (!out.includes(`${m[1]} (billed monthly)`)) bad.push(`${p} lost the monthly price ${m[1]}`);
    const have = letters(out);
    for (const h of main.matchAll(/<h[12]\b([^>]*)>([\s\S]*?)<\/h[12]>/g)) {
      if (/hidden/.test(h[1])) continue;
      const want = letters(plain(h[2]));
      if (want && !have.includes(want)) bad.push(`${p} lost the heading "${plain(h[2]).replace(/\s+/g, ' ').trim().slice(0, 60)}"`);
    }
  }
  const no = [];
  for (const p of ['/content/', '/content/blog/', '/md.php', '/nope/', '/..%2f..%2f', '/docs/']) if ((await get(p)).status !== 404) no.push(p);
  if (no.length) bad.push('should be 404: ' + no.join(' '));
  console.log(`${pages.length} pages, ${bad.length} problems. ${Math.round(html / 1024)} KB as pages, ${Math.round(md / 1024)} KB as Markdown.`);
  for (const b of bad.slice(0, 40)) console.log(' ', b);
  process.exitCode = bad.length ? 1 : 0;
} finally {
  php.kill();
}
