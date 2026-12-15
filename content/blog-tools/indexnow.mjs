// Tells Bing (and the other engines on IndexNow) which pages changed, so they
// read them in minutes instead of weeks. Copilot and ChatGPT's search both lean
// on Bing's index, and ChatGPT sends as many visitors as Google does (2026-12-15).
//   node content/blog-tools/indexnow.mjs --since 2026-12-14   pages changed since a day
//   node content/blog-tools/indexnow.mjs migration free       just these
//   add --send to really send; without it, it only lists them.
// Run it after a push is live. The key is public on purpose: the engines read
// it at https://bkrdy.com/6316547d125c2e6e626c5dbbe343c068.txt to know the site is ours.
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const KEY = '6316547d125c2e6e626c5dbbe343c068';
const HOST = 'bkrdy.com';
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const args = process.argv.slice(2);
const send = args.includes('--send');
const at = args.indexOf('--since');
const since = at >= 0 ? args[at + 1] : null;
// Names work with or without slashes: Git Bash turns a leading / into a Windows path.
const named = args.filter((a, i) => !a.startsWith('--') && !(at >= 0 && i === at + 1)).map(a => `/${a.replace(/^\/|\/$/g, '')}/`.replace('//', '/'));

const map = [...readFileSync(resolve(ROOT, 'sitemap.xml'), 'utf8').matchAll(/<loc>([^<]+)<\/loc>(?:<lastmod>([^<]+)<\/lastmod>)?/g)].map(m => ({ url: m[1], mod: m[2] || '' }));
const urls = named.length ? named.map(p => `https://${HOST}${p}`) : since ? map.filter(p => p.mod >= since).map(p => p.url) : [];
const unknown = urls.filter(u => !map.some(p => p.url === u));
if (!urls.length || unknown.length) { console.log(unknown.length ? `Not in the sitemap: ${unknown.join(' ')}` : 'Nothing to send. Use --since YYYY-MM-DD or name pages.'); process.exit(1); }
console.log(`${urls.length} pages${send ? '' : ' (not sent, add --send)'}\n${urls.join('\n')}`);
if (!send) process.exit(0);

const key = await fetch(`https://${HOST}/${KEY}.txt`).then(r => r.text()).catch(() => '');
if (key.trim() !== KEY) { console.log('The key file is not live yet. Push first.'); process.exit(1); }
const r = await fetch('https://api.indexnow.org/indexnow', { method: 'POST', headers: { 'Content-Type': 'application/json; charset=utf-8' }, body: JSON.stringify({ host: HOST, key: KEY, keyLocation: `https://${HOST}/${KEY}.txt`, urlList: urls }) });
console.log(r.status === 200 || r.status === 202 ? `Sent (${r.status}).` : `Refused: ${r.status} ${(await r.text()).slice(0, 200)}`);
process.exit(r.ok ? 0 : 1);
