// The state map as a picture other sites can use: images/reports/solo-beauty-map-2024-v2.png,
// 2400x1360 (1200x680 at 2x). Same tiles as :::state-map, with the source printed on it.
//   SHARP=<path to sharp> node content/blog-tools/map-image.mjs
// The host caches images for a year: new numbers get a new file name.
import { createRequire } from 'node:module';
import { writeFileSync, unlinkSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { stateMap } from './stats.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const sharp = createRequire(import.meta.url)(process.env.SHARP);
const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const at = (...p) => 'file:///' + join(ROOT, ...p).replace(/\\/g, '/');
const svg = stateMap().match(/<svg[\s\S]*<\/svg>/)[0], key = stateMap().match(/<p class="st-key">[\s\S]*?<\/p>/)[0];
const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><style>
@font-face{font-family:Fraunces;font-weight:400 500;src:url('${at('fonts', 'fraunces-v1-latin.woff2')}')}
@font-face{font-family:'Plus Jakarta Sans';font-weight:500 700;src:url('${at('fonts', 'plus-jakarta-sans-v1-latin.woff2')}')}
*{margin:0;box-sizing:border-box}body{width:1200px;height:680px;background:#F7F6F3;color:#1F2A3C;font-family:'Plus Jakarta Sans',sans-serif;position:relative;overflow:hidden}
aside{position:absolute;left:56px;top:46px;width:316px}h1{font:400 42px/1.08 Fraunces,serif;letter-spacing:-.02em}
.sub{margin-top:20px;font-size:18px;line-height:1.45;color:#4A4F5C}
svg{position:absolute;right:52px;top:52px;width:752px}
.st-ab{font:700 15px 'Plus Jakarta Sans'}.st-v{font:500 14px 'Plus Jakarta Sans';font-variant-numeric:tabular-nums}
.st-key{margin-top:28px;display:grid;gap:9px;font-size:17px;color:#4A4F5C}.st-key span{display:flex;align-items:center;gap:11px}.st-key i{width:21px;height:21px;border-radius:6px}
.src{position:absolute;left:56px;right:52px;bottom:34px;font-size:16px;color:#4A4F5C}.src b{color:#1F2A3C;font-weight:700}
</style></head><body><aside><h1>Where America’s beauty pros work solo</h1>
<p class="sub">Hair, nail and barber businesses with no employees, for every 10,000 people, 2024</p>${key}</aside>${svg}
<p class="src"><b>bkrdy.com/guides/salon-industry-statistics</b> &nbsp; From US Census Bureau data: Nonemployer Statistics and population, 2024</p></body></html>`;
const f = `${process.env.TEMP}/st-map.html`, shot = `${process.env.TEMP}/st-map.png`;
writeFileSync(f, html);
execFileSync(CHROME, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--allow-file-access-from-files', '--force-device-scale-factor=2', `--screenshot=${shot}`,
  '--window-size=1200,680', '--virtual-time-budget=8000', 'file:///' + f.replace(/\\/g, '/')], { stdio: 'ignore' });
await sharp(shot).png({ palette: true, quality: 92 }).toFile(join(ROOT, 'images', 'reports', 'solo-beauty-map-2024-v2.png'));
unlinkSync(shot);
