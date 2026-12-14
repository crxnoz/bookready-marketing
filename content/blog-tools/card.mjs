// The share card (1200x630): the Daylight look of bkrdy.com. The eyebrow and the
// headline on the sunset, its hills along the bottom. Used by covers.mjs (articles)
// and share.mjs (every other page). Rendered by headless Chrome from the site's own
// fonts; the headline shrinks until it fits four lines.
import { writeFileSync, unlinkSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';

const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const MARK = 'M101.18,63.83c20.06-13.78,10.57-41.01,10.57-41.01C102.41-.3,77.67,0,77.67,0h-39.13v36.4H0v110.81h57.98s.04,0,.1,0h.65v-.02c5.38-.23,38.12-3.03,38.12-37.13s-36.9-36.58-38.79-36.6V19h19.6c6.89,0,18.11,5.72,18.16,17.4s-10.39,17.33-10.39,17.33c0,0-4.03,1.49-7.03,1.67,0,0,3.41,30.8,35.57,54.93v-25.2s-12.01-15.06-12.81-21.31ZM58.07,92.13s19.53.32,19.53,17.93-18.27,18.13-19.54,18.15H19.53V55.4h19.01v55.4h19.53v-19.01.33Z';

// Two skies, so a run of cards isn't one repeated picture.
const ART = {
  sunset: { file: 'sunset.webp', sky: 'linear-gradient(#FCEADC,#FAD3BB 55%,#F6AF90)' },
  dawn: { file: 'dawn.webp', sky: 'linear-gradient(#F7E3D6,#FBEFE4)' },
};

export function cardHtml(root, { eyebrow, title, url, art = 'sunset' }) {
  const a = ART[art] || ART.sunset;
  const at = (...p) => 'file:///' + join(root, ...p).replace(/\\/g, '/');
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><style>
@font-face{font-family:Fraunces;font-weight:400 500;src:url('${at('fonts', 'fraunces-v1-latin.woff2')}')}
@font-face{font-family:'Plus Jakarta Sans';font-weight:500 700;src:url('${at('fonts', 'plus-jakarta-sans-v1-latin.woff2')}')}
*{margin:0;box-sizing:border-box}
body{width:1200px;height:630px;background:${a.sky};color:#1F2A3C;position:relative;overflow:hidden;font-family:'Plus Jakarta Sans',sans-serif;-webkit-font-smoothing:antialiased}
.art{position:absolute;left:0;right:0;bottom:0;height:330px;background:url('${at('images', 'demo', 'v1', a.file)}') center bottom/1200px auto;-webkit-mask-image:linear-gradient(transparent,#000 46%)}
.in{position:absolute;inset:0;padding:54px 64px;display:flex;flex-direction:column}
.wm{display:flex;align-items:center;gap:14px;font-weight:700;font-size:30px;letter-spacing:-.03em}
.eb{font-weight:600;font-size:22px;color:#7A3B22;margin:46px 0 16px}
h1{font-family:Fraunces,serif;font-weight:400;font-size:80px;line-height:1.02;letter-spacing:-.02em;max-width:1000px;text-wrap:balance}
h1 i{font-style:normal;color:#B4532F}
.u{position:absolute;right:64px;top:66px;font-weight:600;font-size:22px}
</style></head><body><div class="art"></div>
<div class="in">
  <div class="wm"><svg viewBox="0 0 512 512" width="56" height="56"><rect width="512" height="512" rx="128" fill="#1F2A3C"/><path transform="translate(146 114) scale(1.929)" fill="#F8F3EA" d="${MARK}"/></svg>BKRDY</div>
  ${eyebrow ? `<p class="eb">${esc(eyebrow)}</p>` : '<p class="eb">&nbsp;</p>'}<h1 id="t">${esc(title).replace(/(\S+-\S+)/g, '<span style="white-space:nowrap">$1</span>').replace(/([.?])$/, '<i>$1</i>')}</h1>
  <div class="u">${esc(url)}</div>
</div>
<script>
document.fonts.ready.then(function () {
  var t = document.getElementById('t'), s = 80;
  var over = function () { return t.scrollHeight > 290 || t.scrollWidth > t.clientWidth; };
  while (over() && s > 34) { s -= 2; t.style.fontSize = s + 'px'; }
});
</script></body></html>`;
}

// Renders one card to `out` (a .jpg path).
export async function renderCard(sharp, root, card, out) {
  const f = `${process.env.TEMP}/bq-card.html`, shot = `${process.env.TEMP}/bq-card.png`;
  writeFileSync(f, cardHtml(root, card));
  execFileSync(CHROME, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--allow-file-access-from-files', `--screenshot=${shot}`,
    '--window-size=1200,630', '--virtual-time-budget=8000', 'file:///' + f.replace(/\\/g, '/')], { stdio: 'ignore' });
  await sharp(shot).resize(1200, 630).jpeg({ quality: 86, progressive: true, mozjpeg: true }).toFile(out);
  unlinkSync(shot);
}
