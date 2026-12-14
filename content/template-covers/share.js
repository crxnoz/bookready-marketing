// Share card for each template page (1200x630), in the Daylight look of bkrdy.com:
// the template's name and line on the sunset sky, and the website itself on the
// right, on a computer with its booking page on a phone in front.
// The computer picture is the page's cover (images/templates/v5/<key>.webp); the
// phone screen is shots/<key>-book.png (designs/templates/new-2026-12/phoneshots.cjs
// takes those from the live demo sites). Name and line come from the cards on
// templates/index.html. Writes images/og/v7/template-<key>.jpg; then run
// content/blog-tools/share.mjs to point the template pages at them.
//   node content/template-covers/share.js ["key key"]
// New cards need a new folder (Hostinger caches images for a year): SHARE_DIR=v8.
const { chromium } = require('C:/Users/carre/bookready/web/node_modules/playwright');
const sharp = require('C:/Users/carre/bookready-marketing/node_modules/sharp');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..', '..');
const SHOTS = path.join(__dirname, 'shots');
const DIR = process.env.SHARE_DIR || 'v7';
const OUT = path.join(ROOT, 'images', 'og', DIR);
const at = (...p) => 'file:///' + path.join(ROOT, ...p).replace(/\\/g, '/');
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const MARK = 'M101.18,63.83c20.06-13.78,10.57-41.01,10.57-41.01C102.41-.3,77.67,0,77.67,0h-39.13v36.4H0v110.81h57.98s.04,0,.1,0h.65v-.02c5.38-.23,38.12-3.03,38.12-37.13s-36.9-36.58-38.79-36.6V19h19.6c6.89,0,18.11,5.72,18.16,17.4s-10.39,17.33-10.39,17.33c0,0-4.03,1.49-7.03,1.67,0,0,3.41,30.8,35.57,54.93v-25.2s-12.01-15.06-12.81-21.31ZM58.07,92.13s19.53.32,19.53,17.93-18.27,18.13-19.54,18.15H19.53V55.4h19.01v55.4h19.53v-19.01.33Z';
const idx = fs.readFileSync(path.join(ROOT, 'templates', 'index.html'), 'utf8');
const info = {};
for (const m of idx.matchAll(/<a class="v-tpl" href="\/templates\/([a-z]+)\/"[\s\S]*?<h3 class="v-h3">([^<]+)<\/h3>[\s\S]*?<p class="v-tpl__mood">([^<]+)<\/p>/g)) info[m[1]] = { name: m[2].replace(/&amp;/g, '&'), line: m[3].replace(/&amp;/g, '&') };
const keys = process.argv[2] ? process.argv[2].split(' ') : Object.keys(info);

const html = (k, sb) => `<!doctype html><html><head><meta charset="utf-8"><style>
  @font-face{font-family:Fraunces;font-weight:400 500;src:url('${at('fonts', 'fraunces-v1-latin.woff2')}')}
  @font-face{font-family:'Plus Jakarta Sans';font-weight:500 700;src:url('${at('fonts', 'plus-jakarta-sans-v1-latin.woff2')}')}
  *{margin:0;box-sizing:border-box}
  body{width:1200px;height:630px;overflow:hidden;background:linear-gradient(#FCEADC,#FAD3BB 55%,#F6AF90);color:#1F2A3C;font-family:'Plus Jakarta Sans',sans-serif;-webkit-font-smoothing:antialiased;position:relative}
  .art{position:absolute;left:0;right:0;bottom:0;height:330px;background:url('${at('images', 'demo', 'v1', 'sunset.webp')}') center bottom/1200px auto;-webkit-mask-image:linear-gradient(transparent,#000 46%)}
  .wm{position:absolute;left:64px;top:54px;display:flex;align-items:center;gap:14px;font-weight:700;font-size:30px;letter-spacing:-.03em}
  .u{position:absolute;right:64px;top:66px;font-weight:600;font-size:22px}
  .in{position:absolute;left:64px;top:170px;width:440px}
  .eb{font-weight:600;font-size:22px;color:#7A3B22;margin:0 0 14px}
  h1{font-family:Fraunces,serif;font-weight:400;font-size:84px;line-height:1;letter-spacing:-.02em}
  .ln{margin-top:20px;font-weight:500;font-size:25px;line-height:1.32;color:#3F4A5C;max-width:420px;text-wrap:balance}
  .win{position:absolute;left:540px;top:150px;width:580px;border-radius:14px;overflow:hidden;background:#F6F1EA;
    box-shadow:0 0 0 1px rgba(31,42,60,.10),0 34px 60px -22px rgba(74,34,20,.55)}
  .bar{height:30px;display:flex;align-items:center;gap:6px;padding:0 13px;background:#F6F1EA;border-bottom:1px solid rgba(31,42,60,.10)}
  .bar i{width:9px;height:9px;border-radius:50%;background:#D9CFC2}
  .bar b{flex:1;height:16px;margin:0 60px 0 26px;border-radius:8px;background:#EAE2D7}
  .win img{display:block;width:580px;height:362px;object-fit:cover;object-position:top}
  .phone{position:absolute;left:968px;top:204px;width:214px;height:448px;border-radius:36px;padding:8px;
    background:linear-gradient(150deg,#3a3d44 0%,#16171b 38%,#0c0d10 70%,#2a2c31 100%);
    box-shadow:inset 0 0 0 1px rgba(255,255,255,.14),inset 0 0 0 2.5px #050506,0 30px 50px -16px rgba(74,34,20,.6)}
  .screen{position:relative;width:100%;height:100%;border-radius:29px;overflow:hidden;background:var(--sb);display:flex;flex-direction:column}
  .screen img{display:block;width:100%;flex:1;min-height:0;object-fit:cover;object-position:top}
  .island{position:absolute;top:6px;left:50%;width:54px;height:16px;margin-left:-27px;border-radius:9px;background:#000;z-index:2}
  .sb{height:26px;flex:none}
</style></head><body>
<div class="art"></div>
<div class="wm"><svg viewBox="0 0 512 512" width="56" height="56"><rect width="512" height="512" rx="128" fill="#1F2A3C"/><path transform="translate(146 114) scale(1.929)" fill="#F8F3EA" d="${MARK}"/></svg>BKRDY</div>
<div class="u">bkrdy.com/templates/${k}</div>
<div class="in"><p class="eb">Template</p><h1 id="t">${esc(info[k].name)}</h1><p class="ln">${esc(info[k].line)}</p></div>
<div class="win"><div class="bar"><i></i><i></i><i></i><b></b></div><img src="${at('images', 'templates', 'v5', k + '.webp')}"></div>
<div class="phone"><div class="screen" style="--sb:${sb}"><div class="island"></div><div class="sb"></div><img src="${k}-book.png"></div></div>
<script>
document.fonts.ready.then(function () {
  var t = document.getElementById('t'), s = 84;
  // one word must never break; the name takes two lines at most
  var over = function () { return t.scrollWidth > t.clientWidth || t.scrollHeight > s * 2.1; };
  while (over() && s > 44) { s -= 2; t.style.fontSize = s + 'px'; }
});
</script></body></html>`;

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
  const p = await (await b.newContext({ viewport: { width: 1200, height: 630 } })).newPage();
  let bad = 0;
  for (const k of keys) {
    if (!info[k]) { console.log('no card on templates/index.html for', k); bad++; continue; }
    const shot = path.join(SHOTS, `${k}-book.png`), cover = path.join(ROOT, 'images', 'templates', 'v5', `${k}.webp`);
    if (!fs.existsSync(shot) || !fs.existsSync(cover)) { console.log('missing picture for', k); bad++; continue; }
    const { data } = await sharp(shot).extract({ left: 0, top: 0, width: 780, height: 6 }).resize(1, 1).raw().toBuffer({ resolveWithObject: true });
    const file = path.join(SHOTS, `share-${k}.html`);
    fs.writeFileSync(file, html(k, `rgb(${data[0]},${data[1]},${data[2]})`));
    await p.goto('file:///' + file.replace(/\\/g, '/'), { waitUntil: 'networkidle' });
    await p.evaluate(() => document.fonts.ready);
    await p.waitForTimeout(150);
    const fit = await p.evaluate(() => { const t = document.getElementById('t'), l = document.querySelector('.ln').getBoundingClientRect(); return { size: getComputedStyle(t).fontSize, lineEnd: Math.round(l.bottom), imgs: [...document.images].every(i => i.complete && i.naturalWidth > 0) }; });
    const png = await p.screenshot({ type: 'png' });
    const out = path.join(OUT, `template-${k}.jpg`);
    await sharp(png).jpeg({ quality: 86, progressive: true, mozjpeg: true }).toFile(out);
    console.log(`images/og/${DIR}/template-${k}.jpg`, (fs.statSync(out).size / 1024 | 0) + 'KB', 'name ' + fit.size, 'text ends at ' + fit.lineEnd, fit.imgs ? '' : 'PICTURE MISSING');
    if (!fit.imgs) bad++;
  }
  await b.close();
  process.exit(bad ? 1 : 0);
})();
