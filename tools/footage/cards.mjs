#!/usr/bin/env node
/**
 * Trailer title cards: renders each card of a JSON list to a transparent 2560x1440 PNG with the game's own
 * shipped type (public/assets/ui/fonts: Barlow, Barlow Condensed, Barlow Semi Condensed; OFL) and the menu's
 * "Dawn Line" palette (src/shell/dom/kit.ts SHELL_COLORS), so the cards read as the game's own UI.
 *
 *   node tools/footage/cards.mjs --cards=out/trailer/cards.json [--out=out/trailer/cards] [--only=id,id] [--preview]
 *
 * cards.json: [{ "id": "c01", "kind": "caption|stat|wordmark|lower|end|credits|watermark", "text": "...", "sub": "...",
 *                "align": "center|left", "y": 0.5, "size": 1.0, "lines": ["..."] }]
 * kind "watermark": the small footage bug in a corner ("◆ REAL GAME FOOTAGE · RENDERED IN REAL TIME"): accent diamond +
 *   one uppercase line, Barlow Semi Condensed, ink at `opacity` (default 0.66). Fields: text, corner "br|bl|tr|tl"
 *   (default br), mx / my = margins as fractions of the width / height (defaults 0.025 / 0.034), size (default 1).
 * --preview also writes <id>.preview.jpg composited over a dark gradient for review.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const arg = (name, def) => {
  const a = process.argv.find((x) => x === `--${name}` || x.startsWith(`--${name}=`));
  if (!a) return def;
  return a.includes('=') ? a.slice(a.indexOf('=') + 1) : true;
};
const CARDS = path.resolve(repoRoot, String(arg('cards', 'out/trailer/cards.json')));
const OUT = path.resolve(repoRoot, String(arg('out', 'out/trailer/cards')));
const ONLY = arg('only', null) ? String(arg('only')).split(',') : null;
const PREVIEW = Boolean(arg('preview', false));
const W = Number(arg('width', 2560));
const H = Number(arg('height', 1440));
fs.mkdirSync(OUT, { recursive: true });

const fontDir = path.join(repoRoot, 'public', 'assets', 'ui', 'fonts');
const font = (family, weight, file) =>
  `@font-face{font-family:'${family}';font-weight:${weight};src:url(data:font/woff2;base64,${fs.readFileSync(path.join(fontDir, file)).toString('base64')}) format('woff2');}`;
const FONTS = [
  font('Barlow', 400, 'barlow-400.woff2'),
  font('Barlow', 500, 'barlow-500.woff2'),
  font('Barlow Condensed', 500, 'barlowcondensed-500.woff2'),
  font('Barlow Condensed', 600, 'barlowcondensed-600.woff2'),
  font('Barlow Condensed', 700, 'barlowcondensed-700.woff2'),
  font('Barlow Semi Condensed', 500, 'barlowsemicondensed-500.woff2'),
  font('Barlow Semi Condensed', 600, 'barlowsemicondensed-600.woff2'),
].join('\n');

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
// Text shadow keeps light type legible over bright sky without a plate (the menu's own approach is a gradient scrim).
const SHADOW = '0 0 calc(var(--u)*2.2) rgba(4,6,9,0.55), 0 calc(var(--u)*0.15) calc(var(--u)*0.6) rgba(4,6,9,0.6)';

function cardHtml(c) {
  const size = c.size ?? 1;
  const align = c.align ?? 'center';
  const y = c.y ?? 0.5;
  const body = (() => {
    switch (c.kind) {
      case 'wordmark':
        return `<div class="wm"><span class="wm1">${esc(c.text ?? 'Fable')}</span><span class="wm2">${esc(c.sub ?? 'Space Program')}</span></div>`;
      case 'stat':
        return `<div class="stat"><div class="num">${esc(c.text)}</div><div class="rule"></div><div class="lab">${esc(c.sub ?? '')}</div></div>`;
      case 'lower':
        return `<div class="lower${c.plate ? ' plate' : ''}"><i></i><span>${esc(c.text)}</span>${c.sub ? `<em>${esc(c.sub)}</em>` : ''}</div>`;
      case 'end':
        return `<div class="end"><div class="wm"><span class="wm1">${esc(c.text ?? 'Fable')}</span><span class="wm2">${esc(c.sub ?? 'Space Program')}</span></div>${(c.lines ?? []).map((l, i) => `<div class="endl${i === 0 ? ' first' : ''}">${esc(l)}</div>`).join('')}</div>`;
      case 'labels':
        // Positioned annotations (px on the 2560x1440 frame): a thin ring on the point and the name beside it.
        return (c.items ?? []).map((it) => `<div class="pt" style="left:${it.x}px;top:${it.y}px"><i></i><span>${esc(it.text)}</span></div>`).join('');
      case 'watermark': {
        // Pinned to a corner (not the centred .wrap): the trailing letter-spacing is cancelled so the right edge is the ink's.
        const corner = c.corner ?? 'br';
        const mx = ((c.mx ?? 0.025) * W).toFixed(1);
        const my = ((c.my ?? 0.034) * H).toFixed(1);
        const pos = `${corner[0] === 't' ? `top:${my}px` : `bottom:${my}px`};${corner[1] === 'l' ? `left:${mx}px` : `right:${mx}px`}`;
        return `<div class="wmk" style="${pos};color:rgba(236,230,218,${c.opacity ?? 0.66})"><i></i><span>${esc(c.text)}</span></div>`;
      }
      case 'dark':
        return '';
      case 'credits':
        return `<div class="credits">${(c.lines ?? []).map((l) => `<div>${esc(l)}</div>`).join('')}</div>`;
      default:
        return `<div class="cap"><div class="t">${esc(c.text)}</div>${c.sub ? `<div class="rule"></div><div class="s">${esc(c.sub)}</div>` : ''}</div>`;
    }
  })();
  return `<!doctype html><html><head><meta charset="utf-8"><style>
${FONTS}
:root{--u:${(H / 100) * size}px;--ink:#ECE6DA;--ink2:rgba(236,230,218,0.78);--accent:#E8A14A;--data:#7FB2E5}
html,body{margin:0;width:${W}px;height:${H}px;background:${c.kind === 'dark' ? `rgba(4,6,9,${c.opacity ?? 0.55})` : 'transparent'};overflow:hidden}
.wrap{position:absolute;left:0;right:0;top:${(y * 100).toFixed(2)}%;transform:translateY(-50%);display:flex;justify-content:${align === 'left' ? 'flex-start' : 'center'};padding:0 ${align === 'left' ? (c.x !== undefined ? `${(c.x * 100).toFixed(2)}vw` : 'calc(var(--u)*8)') : '0'};color:var(--ink);text-shadow:${SHADOW};text-align:${align}}
.cap .t{font-family:'Barlow Condensed';font-weight:600;text-transform:uppercase;font-size:calc(var(--u)*6.4);letter-spacing:0.16em;line-height:1}
.cap .s{font-family:'Barlow Semi Condensed';font-weight:500;text-transform:uppercase;font-size:calc(var(--u)*2.1);letter-spacing:0.34em;color:var(--ink2)}
.rule{width:calc(var(--u)*5);height:max(2px,calc(var(--u)*0.22));background:var(--accent);margin:calc(var(--u)*1.6) ${align === 'left' ? '0' : 'auto'};box-shadow:none}
.stat .num{font-family:'Barlow Condensed';font-weight:700;font-size:calc(var(--u)*13);line-height:0.9;letter-spacing:0.01em;font-feature-settings:'tnum' 1}
.stat .lab{font-family:'Barlow Semi Condensed';font-weight:600;text-transform:uppercase;font-size:calc(var(--u)*2.4);letter-spacing:0.36em;color:var(--ink2)}
.wm{display:inline-block;font-family:'Barlow Condensed';text-transform:uppercase;line-height:0.86}
.wm span{display:block}
.wm1{font-weight:700;font-size:calc(var(--u)*17);letter-spacing:-0.01em}
.wm2{font-weight:500;font-size:calc(var(--u)*17*0.4);letter-spacing:0.34em;margin-top:calc(var(--u)*1.3);padding-left:0.34em}
.lower{display:flex;align-items:center;white-space:nowrap;gap:calc(var(--u)*1.2);font-family:'Barlow Semi Condensed';font-weight:600;text-transform:uppercase;font-size:calc(var(--u)*2.2);letter-spacing:0.26em}
.lower.plate{background:rgba(4,6,9,0.62);padding:calc(var(--u)*0.9) calc(var(--u)*1.6);text-shadow:none}
.lower i{display:block;width:calc(var(--u)*0.9);height:calc(var(--u)*0.9);background:var(--accent);transform:rotate(45deg)}
.lower em{font-style:normal;color:var(--ink2);font-weight:500;margin-left:calc(var(--u)*0.6)}
.end{text-align:center}
.endl{font-family:'Barlow Semi Condensed';font-weight:500;text-transform:uppercase;font-size:calc(var(--u)*2.3);letter-spacing:0.32em;color:var(--ink2);margin-top:calc(var(--u)*1.1)}
.endl.first{margin-top:calc(var(--u)*4.5);color:var(--ink);font-weight:600}
.pt{position:fixed;width:0;height:0}
.pt i{position:absolute;left:-15px;top:-15px;width:26px;height:26px;border:2px solid rgba(236,230,218,0.75);border-radius:50%}
.pt span{position:absolute;left:24px;top:-12px;white-space:nowrap;font-family:'Barlow Semi Condensed';font-weight:600;font-size:22px;letter-spacing:0.22em;color:rgba(236,230,218,0.85);text-transform:uppercase}
.credits{font-family:'Barlow';font-weight:400;font-size:calc(var(--u)*1.35);line-height:1.55;color:var(--ink2);text-align:center;max-width:calc(var(--u)*150);margin:0 auto}
.wmk{position:fixed;display:flex;align-items:center;gap:calc(var(--u)*0.72);white-space:nowrap;font-family:'Barlow Semi Condensed';font-weight:600;text-transform:uppercase;font-size:calc(var(--u)*1.56);line-height:1;letter-spacing:0.18em;text-shadow:0 0 calc(var(--u)*0.9) rgba(4,6,9,0.5),0 calc(var(--u)*0.08) calc(var(--u)*0.3) rgba(4,6,9,0.55)}
.wmk span{margin-right:-0.18em}
.wmk i{display:block;flex:none;width:calc(var(--u)*0.62);height:calc(var(--u)*0.62);background:var(--accent);transform:rotate(45deg);box-shadow:0 0 calc(var(--u)*0.5) rgba(4,6,9,0.45)}
</style></head><body>${c.kind === 'labels' || c.kind === 'watermark' ? body : `<div class="wrap">${body}</div>`}</body></html>`;
}

const cards = JSON.parse(fs.readFileSync(CARDS, 'utf8')).filter((c) => !ONLY || ONLY.includes(c.id));
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
for (const c of cards) {
  await page.setContent(cardHtml(c), { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  const file = path.join(OUT, `${c.id}.png`);
  await page.screenshot({ path: file, omitBackground: true });
  if (PREVIEW) {
    await page.evaluate(() => {
      document.body.style.background = 'linear-gradient(180deg,#0b1a2e 0%,#3b5a7a 55%,#c9a77a 100%)';
    });
    await page.screenshot({ path: path.join(OUT, `${c.id}.preview.jpg`), type: 'jpeg', quality: 80 });
  }
  console.log(`card ${c.id} -> ${file}`);
}
await browser.close();
