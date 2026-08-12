/**
 * Domači zaslon — nočni tabor ob robu izkopnega polja.
 *
 * To je prvi vtis in edina "karta" aplikacije: sedem postaj ekspedicije
 * (šest učnih modov + muzej). Otrok NE ZNA BRATI, zato nobena informacija
 * ne visi na besedilu: vsaka postaja ima veliko, samoumevno ikono in ob
 * dotiku IZGOVORI svoje ime. Isti dotik je hkrati gesta, ki odklene zvok.
 *
 * Postavitev (dev/art-bible.md §6):
 *   glava   — ilustrirana veduta tabora s pozdravom (zgornja ~27 % zaslona)
 *   telo    — mreža 2 × 3 postaj (palčna cona)
 *   noga    — muzej s tiho števko najdb
 *
 * Ozadje je večplastna parallax scena iz vgrajenih SVG-jev: ilustracije še ni,
 * a zaslon mora biti lep TUDI brez nje. Ko `assets/img/` obstaja, se plastem
 * doda `src` in SVG postane zasilna varianta.
 */

import * as store from '../engine/store.js';
import { mulberry32 } from '../engine/rng.js';
import { t, formatNumber } from '../content/i18n.js';
import { DINO_IDS } from '../content/dinos.js';
import { go, has } from '../app/scene-manager.js';
import { mountParallax } from '../app/parallax.js';
import { mountBackdrop, mountIcon } from '../app/art.js';
import { emit, setScene, currentScene } from '../app/particles.js';

/* ══════════════════════════════════════════════════════════════════════
   Slog — vgnezden, da je zaslon samozadosten (isti vzorec kot scenes/round.js)
   ══════════════════════════════════════════════════════════════════════ */

const STYLE_ID = 'da-style-home';

const CSS = `
.home {
  /* Lokalni konstanti tega zaslona (nista globalna tokena):
     --home-hold  — dolgi pritisk na svetilko odpre starševski kotiček
     --home-step  — zamik vstopa ploščic druga za drugo */
  --home-hold: 1200ms;
  --home-step: 46ms;
  --home-ico: min(16vw, 74px);
}

/* ── Glava: veduta tabora ─────────────────────────────────────────── */
.home-head {
  position: relative;
  display: grid;
  grid-template-rows: auto 1fr auto;
  min-height: clamp(150px, 27dvh, 250px);
  padding-bottom: var(--sp-2);
}
.home-mark {
  position: relative;
  grid-row: 1;
  justify-self: start;
  width: var(--tap);
  height: var(--tap);
  padding: var(--sp-1);
  display: grid;
  place-items: center;
  border: 0;
  -webkit-appearance: none;
  appearance: none;
  border-radius: var(--r-pill);
  background: transparent;
  color: var(--lantern-400);
  cursor: pointer;
  touch-action: manipulation;
}
.home-mark:focus-visible { outline: 3px solid var(--lantern-300); outline-offset: 2px; }
.home-mark svg { width: 100%; height: 100%; display: block; }
.home-mark-ring {
  position: absolute;
  inset: var(--sp-1);
  border-radius: var(--r-pill);
  box-shadow: 0 0 0 2px color-mix(in srgb, var(--lantern-400) 80%, transparent);
  transform: scale(0.55);
  opacity: 0;
  pointer-events: none;
  transition:
    transform var(--dur-ui) var(--ease-ui),
    opacity var(--dur-ui) var(--ease-ui);
}
.home-mark[data-hold] .home-mark-ring {
  transform: scale(1);
  opacity: 0.85;
  transition:
    transform var(--home-hold) linear,
    opacity var(--dur-micro) var(--ease-micro);
}
.home-hello {
  position: relative;
  grid-row: 3;
  display: grid;
  gap: var(--sp-1);
  max-width: 22ch;
  animation: home-rise var(--dur-scene) var(--ease-ui) both;
}
/* Pozdrav leži čez naslikan tabor — brez podlage bi se belo besedilo izgubilo
   v siju svetilke. Podlaga je mehka in sega čez rob besedila. */
.home-hello::before {
  content: '';
  position: absolute;
  inset: calc(var(--sp-3) * -1) calc(var(--sp-5) * -1) calc(var(--sp-2) * -1) calc(var(--sp-4) * -1);
  border-radius: var(--r-lg);
  background: radial-gradient(120% 130% at 22% 50%,
    color-mix(in srgb, var(--night-900) 82%, transparent) 32%,
    transparent 100%);
  pointer-events: none;
}
.home-hello > * { position: relative; }
.home-hello .t-small { color: color-mix(in srgb, var(--bone-50) 62%, transparent); }

/* ── Telo: postaje ────────────────────────────────────────────────── */
.home-body {
  display: grid;
  grid-template-rows: auto 1fr;
  gap: var(--sp-3);
  min-height: 0;
  padding-top: var(--sp-2);
}
/* Brez odprte runde ni prve vrstice — mreža dobi ves prostor. */
.home-body--plain { grid-template-rows: 1fr; }
.home-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  grid-auto-rows: 1fr;
  gap: var(--sp-3);
  min-height: 0;
}

/* Ploščica postaje: zaboj z izkopa, obsijan z desne zgoraj (ena sama luč). */
.home-tile {
  position: relative;
  display: grid;
  grid-template-rows: 1fr auto;
  place-items: center;
  gap: var(--sp-2);
  min-height: var(--tap);
  min-width: var(--tap);
  padding: var(--sp-3) var(--sp-2);
  border: 0;
  -webkit-appearance: none;
  appearance: none;
  border-radius: var(--r-lg);
  overflow: hidden;
  font-family: var(--font-ui);
  color: var(--bone-50);
  background:
    radial-gradient(112% 76% at 78% -12%, color-mix(in srgb, var(--lantern-400) 17%, transparent), transparent 64%),
    linear-gradient(166deg, var(--night-600), var(--night-700) 56%, var(--night-800));
  box-shadow:
    var(--sh-raised),
    inset 0 1px 0 color-mix(in srgb, var(--lantern-300) 15%, transparent),
    inset 0 0 0 1px color-mix(in srgb, var(--night-500) 62%, transparent);
  cursor: pointer;
  touch-action: manipulation;
  -webkit-tap-highlight-color: transparent;
  animation: home-tile-in var(--dur-enter) var(--ease-enter) both;
  animation-delay: calc(var(--i, 0) * var(--home-step));
  transition:
    transform var(--dur-micro) var(--ease-micro),
    box-shadow var(--dur-micro) var(--ease-micro),
    opacity var(--dur-ui) var(--ease-ui);
}
.home-tile[data-pressed] {
  transform: scale(0.955);
  box-shadow: var(--sh-press), inset 0 0 0 1px color-mix(in srgb, var(--night-500) 62%, transparent);
}
.home-tile:focus-visible { outline: 3px solid var(--lantern-300); outline-offset: 3px; }

.home-ico {
  width: var(--home-ico);
  aspect-ratio: 1;
  max-height: 100%;
  display: grid;
  place-items: center;
  border-radius: var(--r-pill);
  background:
    radial-gradient(circle at 32% 26%, color-mix(in srgb, var(--night-500) 82%, transparent), var(--night-800) 74%);
  box-shadow:
    inset 0 0 0 1px color-mix(in srgb, var(--night-500) 78%, transparent),
    inset 0 1px 0 color-mix(in srgb, var(--lantern-300) 12%, transparent);
}
.home-ico > svg { width: 74%; height: 74%; display: block; }

.home-label {
  font-size: var(--fs-small);
  font-weight: 600;
  line-height: 1.16;
  text-align: center;
  letter-spacing: 0.005em;
  color: color-mix(in srgb, var(--bone-50) 92%, transparent);
  text-wrap: balance;
}

/* ── Nadaljevanje odprte runde ────────────────────────────────────── */
.home-resume {
  display: grid;
  grid-template-columns: auto 1fr auto;
  align-items: center;
  gap: var(--sp-3);
  min-height: var(--tap);
  padding: var(--sp-2) var(--sp-3);
  border: 0;
  -webkit-appearance: none;
  appearance: none;
  border-radius: var(--r-lg);
  font-family: var(--font-ui);
  color: var(--bone-50);
  text-align: left;
  background:
    linear-gradient(100deg, color-mix(in srgb, var(--lantern-500) 20%, var(--night-700)), var(--night-700) 62%);
  box-shadow: var(--sh-raised), inset 0 0 0 1px color-mix(in srgb, var(--lantern-500) 32%, transparent);
  cursor: pointer;
  touch-action: manipulation;
  animation: home-rise var(--dur-enter) var(--ease-enter) both;
  transition: transform var(--dur-micro) var(--ease-micro), box-shadow var(--dur-micro) var(--ease-micro);
}
.home-resume[data-pressed] { transform: scale(0.975); box-shadow: var(--sh-press); }
.home-resume-ico { width: 44px; height: 44px; }
.home-resume-ico > svg { width: 100%; height: 100%; display: block; }
.home-resume-mid { display: grid; gap: var(--sp-2); min-width: 0; }
.home-resume-label {
  font-size: var(--fs-small);
  font-weight: 600;
  color: color-mix(in srgb, var(--bone-50) 88%, transparent);
}
.home-dots { display: flex; gap: 5px; align-items: center; }
.home-dot {
  width: 8px;
  height: 8px;
  border-radius: var(--r-pill);
  box-shadow: inset 0 0 0 1.5px color-mix(in srgb, var(--bone-50) 34%, transparent);
}
.home-dot[data-on] { background: color-mix(in srgb, var(--lantern-400) 92%, transparent); box-shadow: none; }
.home-resume-go { width: 32px; height: 32px; color: var(--lantern-400); }
.home-resume-go > svg { width: 100%; height: 100%; display: block; }

/* ── Noga: muzej ─────────────────────────────────────────────────── */
.home-foot { padding-top: var(--sp-3); }
.home-museum {
  display: grid;
  grid-template-columns: auto 1fr auto;
  align-items: center;
  gap: var(--sp-4);
  width: 100%;
  min-height: 84px;
  padding: var(--sp-3) var(--sp-4);
  border: 0;
  -webkit-appearance: none;
  appearance: none;
  border-radius: var(--r-lg);
  font-family: var(--font-ui);
  color: var(--bone-50);
  text-align: left;
  background:
    radial-gradient(90% 140% at 88% -20%, color-mix(in srgb, var(--jade-400) 15%, transparent), transparent 62%),
    linear-gradient(170deg, var(--night-700), var(--night-800));
  box-shadow:
    var(--sh-raised),
    inset 0 1px 0 color-mix(in srgb, var(--lantern-300) 10%, transparent),
    inset 0 0 0 1px color-mix(in srgb, var(--night-500) 58%, transparent);
  cursor: pointer;
  touch-action: manipulation;
  animation: home-rise var(--dur-enter) var(--ease-enter) both;
  animation-delay: calc(6 * var(--home-step));
  transition: transform var(--dur-micro) var(--ease-micro), box-shadow var(--dur-micro) var(--ease-micro);
}
.home-museum[data-pressed] { transform: scale(0.975); box-shadow: var(--sh-press); }
.home-museum:focus-visible { outline: 3px solid var(--lantern-300); outline-offset: 3px; }
.home-museum-ico { width: 54px; height: 54px; }
.home-museum-ico > svg,
.home-museum-ico > img { width: 100%; height: 100%; display: block; }
.home-museum-label { font-size: var(--fs-body); font-weight: 600; }
/* Tiha števka najdb — informacija, ne slavje. */
.home-count {
  font-family: var(--font-learn);
  font-weight: 700;
  font-size: var(--fs-small);
  letter-spacing: 0.04em;
  color: color-mix(in srgb, var(--bone-50) 74%, transparent);
  font-variant-numeric: tabular-nums;
}

/* ── Filmski odhod v mod ─────────────────────────────────────────── */
.home[data-launching] .home-head,
.home[data-launching] .home-foot,
.home[data-launching] .home-resume {
  opacity: 0;
  transform: translate3d(0, 10px, 0);
  transition:
    opacity var(--dur-ui) var(--ease-ui),
    transform var(--dur-ui) var(--ease-ui);
  pointer-events: none;
}
.home[data-launching] .home-tile:not([data-launch]) {
  opacity: 0;
  transform: translate3d(0, 14px, 0) scale(0.94);
  pointer-events: none;
}
.home-tile[data-launch] {
  z-index: 2;
  transform: translate3d(var(--lx, 0px), var(--ly, 0px), 0) scale(var(--ls, 1.1));
  box-shadow: var(--sh-float), inset 0 0 0 1px color-mix(in srgb, var(--lantern-400) 42%, transparent);
  transition:
    transform var(--dur-scene) var(--ease-scene),
    box-shadow var(--dur-scene) var(--ease-scene);
}

/* ── Ključni kadri ───────────────────────────────────────────────── */
@keyframes home-rise {
  from { opacity: 0; transform: translate3d(0, 14px, 0); }
}
@keyframes home-tile-in {
  from { opacity: 0; transform: translate3d(0, 20px, 0) scale(0.94); }
}

/* ── Ikone ────────────────────────────────────────────────────────
   Vseh sedem govori EN jezik: toplo linijsko risbo svetilkine barve na
   temnem medaljonu. Nič belih ploščic — te bi razbile enotnost sveta. */
.ico { display: block; overflow: visible; }
.ico-rule {
  fill: none;
  stroke: color-mix(in srgb, var(--lantern-400) 55%, transparent);
  stroke-width: 1.6;
  stroke-linecap: round;
}
.ico-guide {
  fill: none;
  stroke: color-mix(in srgb, var(--lantern-400) 46%, transparent);
  stroke-width: 1.5;
  stroke-linecap: round;
  stroke-dasharray: 3 4.5;
}
.ico-tick { fill: none; stroke: color-mix(in srgb, var(--lantern-400) 42%, transparent); stroke-width: 1; }
.ico-glyph {
  font-family: var(--font-learn);
  font-weight: 700;
  fill: var(--lantern-300);
  letter-spacing: 0.02em;
}
.ico-warm { fill: var(--lantern-400); }
.ico-bright { fill: var(--lantern-300); }
.ico-warm-soft { fill: color-mix(in srgb, var(--lantern-400) 18%, transparent); }
.ico-line {
  fill: none;
  stroke: var(--lantern-400);
  stroke-width: 2.6;
  stroke-linecap: round;
  stroke-linejoin: round;
}
.ico-line-thin {
  fill: none;
  stroke: var(--lantern-300);
  stroke-width: 2;
  stroke-linecap: round;
  stroke-linejoin: round;
}
.ico-dark { fill: var(--night-900); }

/* ── Ozadje (plasti parallaxa) ───────────────────────────────────── */
.bd-900 { fill: var(--night-900); }
.bd-800 { fill: var(--night-800); }
.bd-700 { fill: var(--night-700); }
.bd-600 { fill: var(--night-600); }
.bd-star { fill: var(--bone-50); color: var(--bone-50); }
.bd-rim { fill: none; stroke: var(--lantern-400); stroke-width: 2; opacity: 0.15; }
.bd-post { fill: none; stroke: var(--night-900); stroke-width: 5; stroke-linecap: round; }
.bd-rib { fill: none; stroke: var(--night-500); stroke-width: 3.4; stroke-linecap: round; }
.bd-rope { fill: none; stroke: color-mix(in srgb, var(--bone-50) 22%, transparent); stroke-width: 1.6; }
.bd-flame { fill: var(--lantern-300); }
.bd-door { fill: var(--lantern-500); opacity: 0.17; }
.bd-s-900 { stop-color: var(--night-900); }
.bd-s-800 { stop-color: var(--night-800); }
.bd-s-700 { stop-color: var(--night-700); }
.bd-s-l300 { stop-color: var(--lantern-300); }
.bd-s-l400 { stop-color: var(--lantern-400); }

@media (max-height: 700px) {
  .home { --home-ico: min(13vw, 58px); }
  .home-museum { min-height: 74px; }
  .home-museum-ico { width: 46px; height: 46px; }
}

@media (prefers-reduced-motion: reduce) {
  .home-tile,
  .home-museum,
  .home-resume,
  .home-hello { animation: none; }
}
`;

/* ══════════════════════════════════════════════════════════════════════
   Drobni pripomočki
   ══════════════════════════════════════════════════════════════════════ */

function h(tag, props = {}, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k === 'class') n.className = v;
    else if (k === 'text') n.textContent = v;
    else if (k === 'html') n.innerHTML = v;
    else if (k === 'dataset') Object.assign(n.dataset, v);
    else n.setAttribute(k, v === true ? '' : String(v));
  }
  for (const c of kids.flat()) {
    if (c == null || c === false) continue;
    n.append(c.nodeType ? c : document.createTextNode(String(c)));
  }
  return n;
}

function injectStyle() {
  if (document.getElementById(STYLE_ID)) return;
  document.head.append(h('style', { id: STYLE_ID, text: CSS }));
}

/** Trajanje iz CSS (vir resnice je slog, ne dvojnik v JS). */
function cssMs(el, name, fallback) {
  try {
    const raw = getComputedStyle(el).getPropertyValue(name).trim();
    if (raw.endsWith('ms')) return parseFloat(raw);
    if (raw.endsWith('s')) return parseFloat(raw) * 1000;
  } catch {
    /* privzeto spodaj */
  }
  return fallback;
}

const prefersReduced = () =>
  typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ── Zvok: modul morda še ne obstaja, zaslon mora delovati brez njega ── */

let audio = null;

async function loadAudio() {
  if (audio !== null) return;
  try {
    audio = await import('../engine/audio.js');
  } catch {
    audio = false; // ni na voljo; ne poskušaj več
  }
}

function say(key) {
  try { if (audio) audio.say?.(key); } catch (e) { console.warn('say', e); }
}
function sfx(name) {
  try { if (audio) audio.sfx?.(name); } catch (e) { console.warn('sfx', e); }
}
function ambient(name) {
  try { if (audio) audio.ambient?.(name); } catch (e) { console.warn('ambient', e); }
}

/* ══════════════════════════════════════════════════════════════════════
   Ikone postaj — vse inline SVG, brez slikovnih datotek.
   Vsaka mora biti razumljiva BREZ branja: števila so ponazorjena z
   deseterico oz. paličicami (isti jezik kot opore v rundi), črke s
   samim glifom na kostenem lističu.
   ══════════════════════════════════════════════════════════════════════ */

function ico(inner) {
  return `<svg class="ico" viewBox="0 0 64 64" aria-hidden="true" focusable="false">${inner}</svg>`;
}

/** Računam do 20 — deseterica s sedmimi polnimi polji (isti jezik kot opore v rundi). */
function icoTenFrame() {
  const x0 = 4;
  const y0 = 17;
  const cw = 11.2;
  const ch = 15;
  let grid = '';
  for (let i = 1; i < 5; i++) {
    const x = (x0 + i * cw).toFixed(1);
    grid += `<path class="ico-rule" d="M${x} ${y0} L${x} ${y0 + ch * 2}"/>`;
  }
  grid += `<path class="ico-rule" d="M${x0} ${y0 + ch} L${x0 + cw * 5} ${y0 + ch}"/>`;

  let dots = '';
  for (let i = 0; i < 7; i++) {
    const cx = (x0 + cw * ((i % 5) + 0.5)).toFixed(1);
    const cy = (y0 + ch * ((i < 5 ? 0 : 1) + 0.5)).toFixed(1);
    dots += `<circle class="ico-bright" cx="${cx}" cy="${cy}" r="4.1"/>`;
  }
  return ico(
    `<rect class="ico-line" x="${x0}" y="${y0}" width="${cw * 5}" height="${ch * 2}" rx="4"/>` +
    grid +
    dots
  );
}

/**
 * Računam do 100 — tri desetiške paličice in dve enici (32).
 * Malo, a VELIKIH elementov: pri velikosti ikone je gostejša delitev videti
 * kot črtna koda, ne kot desetice.
 */
function icoRods() {
  let rods = '';
  for (let i = 0; i < 3; i++) {
    const x = 5 + i * 12.5;
    rods += `<rect class="ico-warm-soft" x="${x}" y="9" width="10" height="38" rx="3"/>`;
    rods += `<rect class="ico-line" stroke-width="1.9" x="${x}" y="9" width="10" height="38" rx="3"/>`;
    let ticks = '';
    for (let j = 1; j < 10; j++) {
      const y = (9 + j * 3.8).toFixed(1);
      ticks += `M${x} ${y} L${x + 10} ${y} `;
    }
    rods += `<path class="ico-tick" stroke-width="1.3" d="${ticks.trim()}"/>`;
  }
  // Ena sama enica: dve majhni kocki druga nad drugo bi brali kot dvopičje.
  return ico(rods + `<rect class="ico-bright" x="46" y="35" width="12" height="12" rx="3"/>`);
}

/** Velike črke — sam glif, brez črtovja. */
function icoUpper() {
  return ico(`<text class="ico-glyph" x="32" y="48" font-size="48" text-anchor="middle">A</text>`);
}

/** Male črke — glif v črtovju (kot v zvezku), da se na pogled loči od velikih. */
function icoLower() {
  return ico(
    `<path class="ico-guide" d="M12 25 L52 25"/>` +
    `<path class="ico-rule" d="M12 48 L52 48"/>` +
    `<text class="ico-glyph" x="32" y="48" font-size="41" text-anchor="middle">a</text>`
  );
}

/** Velika števila — mestne kartice 300 / 40 / 2 (število razstavljeno na dele). */
function icoPlaceCards() {
  const card = (x, y, w, label) =>
    `<rect class="ico-warm-soft" x="${x}" y="${y}" width="${w}" height="16" rx="4.5"/>` +
    `<rect class="ico-line" stroke-width="1.8" x="${x}" y="${y}" width="${w}" height="16" rx="4.5"/>` +
    `<text class="ico-glyph" x="${x + w / 2}" y="${y + 12.4}" font-size="12.5" text-anchor="middle">${label}</text>`;
  return ico(card(3, 6, 58, '300') + card(3, 24, 42, '40') + card(3, 42, 26, '2'));
}

/** Dino kviz — silhueta sauropoda pod povečevalnim steklom. */
function icoDino() {
  return ico(
    `<path class="ico-warm" d="M17 33 C11 31, 6 27, 3 22 C9 26, 14 30, 19 31 Z"/>` +
    `<ellipse class="ico-warm" cx="29" cy="37" rx="15" ry="8.4"/>` +
    `<path class="ico-warm" d="M37 31 C40 23, 45 16, 51 12 L56 17 C50 21, 45 27, 42 35 Z"/>` +
    `<ellipse class="ico-warm" cx="55" cy="14" rx="5.4" ry="3.6"/>` +
    `<circle class="ico-dark" cx="56.5" cy="13" r="1"/>` +
    `<rect class="ico-warm" x="19" y="42" width="5" height="12" rx="2.5"/>` +
    `<rect class="ico-warm" x="26" y="43" width="5" height="11" rx="2.5"/>` +
    `<rect class="ico-warm" x="33" y="42" width="5" height="12" rx="2.5"/>` +
    `<rect class="ico-warm" x="39" y="43" width="5" height="11" rx="2.5"/>` +
    `<circle class="ico-line-thin" cx="17" cy="17" r="8.4"/>` +
    `<path class="ico-line-thin" d="M23.2 23.2 L28 28"/>`
  );
}

/** Muzej — vitrina z amonitom na podstavku. */
function icoMuseum() {
  const arch = 'M14 50 L14 27 A18 18 0 0 1 50 27 L50 50';
  return ico(
    `<path class="ico-warm-soft" d="${arch} Z"/>` +
    `<path class="ico-line" d="${arch}"/>` +
    `<path class="ico-line-thin" d="M31 42 C25 42, 22 38, 22.5 33 C23 27.5, 28 24, 34 25 C39.5 26, 43 30.5, 42 36"/>` +
    `<path class="ico-line-thin" d="M32 36 C29.5 36, 28.5 34, 29.5 32.2 C30.6 30.3, 33.5 30.4, 34.4 32.4"/>` +
    `<rect class="ico-warm" x="6" y="50" width="52" height="7" rx="3.4"/>`
  );
}

/** Svetilka — znak aplikacije (dolgi pritisk odpre starševski kotiček). */
function icoLantern() {
  return `<svg class="ico" viewBox="0 0 40 40" aria-hidden="true" focusable="false">
    <defs><radialGradient id="daMarkGlow" cx="50%" cy="52%" r="50%">
      <stop offset="0" class="bd-s-l300" stop-opacity="0.55"/>
      <stop offset="1" class="bd-s-l300" stop-opacity="0"/>
    </radialGradient></defs>
    <circle cx="20" cy="21" r="19" fill="url(#daMarkGlow)"/>
    <path class="ico-line-thin" d="M20 4 C16.5 4, 16.5 9, 20 9"/>
    <path class="ico-warm" d="M12.5 10 L27.5 10 L25.6 13.6 L14.4 13.6 Z"/>
    <path class="ico-warm-soft" d="M14.4 13.6 L25.6 13.6 L27.4 27 L12.6 27 Z"/>
    <path class="ico-line-thin" d="M14.4 13.6 L25.6 13.6 L27.4 27 L12.6 27 Z"/>
    <ellipse class="bd-flame" cx="20" cy="20.4" rx="3" ry="4.6"/>
    <rect class="ico-warm" x="12" y="27" width="16" height="4" rx="1.8"/>
  </svg>`;
}

const ICON_PLAY =
  '<svg class="ico" viewBox="0 0 32 32" aria-hidden="true" focusable="false">' +
  '<path fill="currentColor" d="M11 7.5 24 16 11 24.5Z"/></svg>';

/* ══════════════════════════════════════════════════════════════════════
   Ozadje — nočni tabor v štirih plasteh.
   Vse mere so v prostoru 390 × 844 (iPhone portret), sidrano na VRH scene,
   da ostane veduta vidna nad mrežo postaj.
   ══════════════════════════════════════════════════════════════════════ */

/* Sidranje na vrh (`xMidYMin`) je namerno: veduta tabora mora ostati vidna
   nad mrežo postaj tudi na nižjih zaslonih in na širokih namiznih oknih. */
function svgLayer(inner, defs) {
  return `<svg viewBox="0 0 390 844" preserveAspectRatio="xMidYMin slice" aria-hidden="true" focusable="false">
    <defs>${defs || ''}</defs>${inner}</svg>`;
}

/** Zvezde so seedane: tabor je KRAJ, ne naključje ob vsakem obisku. */
function starField() {
  const rng = mulberry32(0x0da5c0);
  let dots = '';
  for (let i = 0; i < 84; i++) {
    const x = (rng() * 390).toFixed(1);
    const y = (Math.pow(rng(), 1.6) * 190).toFixed(1);
    const r = (0.5 + rng() * 1.15).toFixed(2);
    const o = (0.14 + rng() * 0.6).toFixed(2);
    dots += `<circle cx="${x}" cy="${y}" r="${r}" opacity="${o}"/>`;
  }
  // Tri svetlejše, s tankim bleskom — oko potrebuje nekaj sidrišč.
  const glint = (x, y) =>
    `<path d="M${x} ${y - 5} L${x} ${y + 5} M${x - 5} ${y} L${x + 5} ${y}" fill="none" stroke="currentColor" stroke-width="0.9" opacity="0.5"/>` +
    `<circle cx="${x}" cy="${y}" r="1.5" opacity="0.9"/>`;
  return `<g class="bd-star">${dots}${glint(74, 58)}${glint(196, 34)}${glint(348, 96)}</g>`;
}

function layerSky() {
  const defs =
    `<linearGradient id="daSkyG" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" class="bd-s-900"/>
      <stop offset="0.12" class="bd-s-800"/>
      <stop offset="0.205" class="bd-s-700"/>
      <stop offset="0.30" class="bd-s-800"/>
      <stop offset="0.52" class="bd-s-900"/>
      <stop offset="1" class="bd-s-900"/>
    </linearGradient>
    <radialGradient id="daMoonG" cx="50%" cy="50%" r="50%">
      <stop offset="0" class="bd-s-l300" stop-opacity="0.20"/>
      <stop offset="1" class="bd-s-l300" stop-opacity="0"/>
    </radialGradient>`;
  // Luna je HLADNO sidrišče na vrhu; edina topla luč v sceni je svetilka spodaj.
  const moon =
    `<circle cx="214" cy="76" r="34" fill="url(#daMoonG)"/>` +
    `<circle class="bd-star" cx="214" cy="76" r="10" opacity="0.88"/>`;
  return svgLayer(`<rect width="390" height="844" fill="url(#daSkyG)"/>${moon}${starField()}`, defs);
}

function layerFar() {
  const ridge =
    'M0 186 L30 168 L52 178 L86 152 L116 174 L146 158 L182 178 L210 162 ' +
    'L244 180 L276 158 L312 174 L348 162 L390 182 L390 844 L0 844 Z';
  return svgLayer(`<path class="bd-800" d="${ridge}"/>`);
}

function layerMid() {
  const terrace1 = 'M0 240 C68 226, 138 222, 206 234 C266 244, 330 238, 390 224';
  const terrace2 = 'M0 300 C80 288, 160 296, 238 308 C300 318, 344 312, 390 300';

  let ribs = '';
  for (let i = 0; i < 4; i++) {
    const x = 126 + i * 25;
    ribs += `<path class="bd-rib" d="M${x} 336 C${x + 2} 312, ${x + 13} 305, ${x + 22} 311"/>`;
  }

  return svgLayer(
    `<path class="bd-700" d="${terrace1} L390 844 L0 844 Z"/>` +
    `<path class="bd-rim" d="${terrace1}"/>` +
    `<path class="bd-800" d="${terrace2} L390 844 L0 844 Z"/>` +
    ribs +
    // Šotor ob robu izkopa — silhueta, ne predmet; nad mrežo se vidi le vrh.
    `<path class="bd-900" d="M62 258 L96 214 L130 258 Z"/>` +
    `<path class="bd-door" d="M92 258 L101 230 L112 258 Z"/>` +
    `<path class="bd-rope" d="M132 254 L152 260"/>`
  );
}

function layerNear() {
  const dune = 'M0 352 C64 336, 140 346, 212 360 C280 373, 336 364, 390 348';
  const defs =
    `<radialGradient id="daLanternG" cx="50%" cy="50%" r="50%">
      <stop offset="0" class="bd-s-l300" stop-opacity="0.42"/>
      <stop offset="0.32" class="bd-s-l400" stop-opacity="0.13"/>
      <stop offset="1" class="bd-s-l400" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="daGroundG" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" class="bd-s-l400" stop-opacity="0.09"/>
      <stop offset="1" class="bd-s-l400" stop-opacity="0"/>
    </linearGradient>
    <linearGradient id="daGlassG" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" class="bd-s-l300" stop-opacity="0.34"/>
      <stop offset="1" class="bd-s-l400" stop-opacity="0.12"/>
    </linearGradient>`;

  // Svetilka je majhna in stoji NA izkopu: en sam topel vir, ki pojasni
  // tople robove teras in hrbtno svetlobo ploščic. Znak aplikacije (zgoraj
  // levo) je zato edina velika svetilka na zaslonu — nič podvajanja.
  // Svetilka visi na zabitem kolu: majhna, a EDINI topel vir. Kol se spusti za
  // mrežo postaj, telo svetilke pa v celoti ostane nad njo — nič odrezanega.
  const lantern =
    `<circle cx="300" cy="204" r="150" fill="url(#daLanternG)"/>` +
    `<path class="bd-post" d="M327 300 L327 174"/>` +
    `<path class="bd-post" d="M327 177 L301 177" stroke-width="4.5"/>` +
    `<path class="bd-rope" d="M300 177 L300 186"/>` +
    `<path class="bd-rope" d="M294 186 C294 180, 306 180, 306 186"/>` +
    `<path class="bd-900" d="M291 186 L309 186 L306.5 191 L293.5 191 Z"/>` +
    `<path d="M293.5 191 L306.5 191 L309 212 L291 212 Z" fill="url(#daGlassG)"/>` +
    `<path class="bd-rope" d="M293.5 191 L306.5 191 L309 212 L291 212 Z"/>` +
    `<ellipse class="bd-flame" cx="300" cy="202" rx="3.2" ry="5.4"/>` +
    `<rect class="bd-900" x="289" y="212" width="22" height="5" rx="2.2"/>`;

  return svgLayer(
    lantern +
    `<path class="bd-900" d="${dune} L390 844 L0 844 Z"/>` +
    `<path class="bd-rim" d="${dune}" opacity="0.14"/>` +
    `<rect x="0" y="352" width="390" height="190" fill="url(#daGroundG)"/>`,
    defs
  );
}

const BACKDROP = [
  { svg: layerSky(), depth: 0.12 },
  { svg: layerFar(), depth: 0.32 },
  { svg: layerMid(), depth: 0.6 },
  { svg: layerNear(), depth: 1 }
];

/* ══════════════════════════════════════════════════════════════════════
   Postaje
   ══════════════════════════════════════════════════════════════════════ */

/**
 * Šest učnih modov. Vrstni red: števila, črke, mešano — ritem, ne abeceda.
 *   id   — ključ moda (i18n `mode.*`, govorni posnetek, store)
 *   file — ime modula v `js/modes/`; scenes/round.js ga uvozi po tem imenu
 */
const STATIONS = [
  { id: 'math20', file: 'math20', icon: icoTenFrame },
  { id: 'math100', file: 'math100', icon: icoRods },
  { id: 'lettersUpper', file: 'letters-upper', icon: icoUpper },
  { id: 'lettersLower', file: 'letters-lower', icon: icoLower },
  { id: 'bigNumbers', file: 'bignumbers', icon: icoPlaceCards },
  { id: 'dinoQuiz', file: 'dinoquiz', icon: icoDino }
];

const STATION_BY_ID = new Map(STATIONS.map((s) => [s.id, s]));

/* ══════════════════════════════════════════════════════════════════════
   Dotik — pointer dogodki po pointerId (nikoli click, nikoli touch*)
   ══════════════════════════════════════════════════════════════════════ */

const MOVE_TOLERANCE = 18; // px; nad tem otrok drsa, ne tapka

/**
 * Poveže element z dejanjem. `onPress` steče ob dotiku (govor, prah),
 * `onActivate` ob spustu prsta na istem elementu.
 */
function bindTap(el, { onPress, onActivate }) {
  let pid = null;
  let sx = 0;
  let sy = 0;

  const release = () => {
    if (pid !== null) {
      try { el.releasePointerCapture(pid); } catch { /* zajem je že izgubljen */ }
    }
    pid = null;
    delete el.dataset.pressed;
  };

  el.addEventListener('pointerdown', (e) => {
    if (pid !== null || ctx?.launching) return;
    pid = e.pointerId;
    sx = e.clientX;
    sy = e.clientY;
    el.dataset.pressed = '';
    try { el.setPointerCapture(pid); } catch { /* brez zajema gre tudi */ }
    onPress?.(e);
  });

  el.addEventListener('pointermove', (e) => {
    if (e.pointerId !== pid) return;
    if (Math.abs(e.clientX - sx) > MOVE_TOLERANCE || Math.abs(e.clientY - sy) > MOVE_TOLERANCE) release();
  });

  el.addEventListener('pointerup', (e) => {
    if (e.pointerId !== pid) return;
    release();
    onActivate?.(e);
  });

  el.addEventListener('pointercancel', (e) => {
    if (e.pointerId === pid) release();
  });

  // Dostopnost: sprožitev s tipkovnice nima pointerja (detail === 0).
  el.addEventListener('click', (e) => {
    if (e.detail === 0) onActivate?.(e);
  });
}

/* ══════════════════════════════════════════════════════════════════════
   Scena
   ══════════════════════════════════════════════════════════════════════ */

/** Živi kontekst zaslona; null, ko scena ni aktivna. */
let ctx = null;

function teardown() {
  if (!ctx) return;
  clearTimeout(ctx.holdTimer);
  ctx.timers.forEach((id) => clearTimeout(id));
  try { ctx.plx?.destroy?.(); } catch (e) { console.warn('parallax destroy', e); }
  try { ctx.art?.destroy?.(); } catch (e) { console.warn('backdrop destroy', e); }
  // Ambient delcev pospravi le, če ga vmes ni prevzela druga scena.
  if (currentScene() === 'camp') setScene(null);
  ctx = null;
}

/** Zvočno ime postaje: paket ima posnetke pod istimi ključi kot i18n. */
function speakStation(id) {
  const now = performance.now();
  if (ctx && now - ctx.lastSpoke < 400) return;
  if (ctx) ctx.lastSpoke = now;
  say(`mode.${id}`);
}

/** Mehak dvig prahu pod prstom — taktilen odziv, ne nagrada. */
function puff(e) {
  if (!e || typeof e.clientX !== 'number') return;
  emit('dust', { x: e.clientX, y: e.clientY, count: 9, power: 0.9 });
}

/**
 * Filmski prehod: izbrana postaja se dvigne in odplava proti sredini,
 * ostalo se umakne. Šele nato menjava scene — nikoli oster rez.
 */
function launch(tile, run) {
  if (!ctx || ctx.launching) return;
  ctx.launching = true;

  const reduced = prefersReduced();
  const work = run();  // uvoz moda steče vzporedno s koreografijo

  if (!reduced) {
    ctx.dom.root.dataset.launching = '';
    if (tile) {
      // Eno samo branje postavitve, izven zanke — nič thrasha.
      const r = tile.getBoundingClientRect();
      const host = ctx.dom.grid.getBoundingClientRect();
      tile.style.setProperty('--lx', `${(host.left + host.width / 2 - (r.left + r.width / 2)).toFixed(1)}px`);
      tile.style.setProperty('--ly', `${(host.top + host.height / 2 - (r.top + r.height / 2)).toFixed(1)}px`);
      tile.style.setProperty('--ls', '1.12');
      tile.dataset.launch = '';
      emit('dust', { x: r.left + r.width / 2, y: r.top + r.height / 2, count: 14, power: 1.1 });
    }
  }

  const delay = reduced ? 0 : Math.round(cssMs(ctx.dom.root, '--dur-scene', 560) * 0.55);
  const id = setTimeout(async () => {
    const ok = await work;
    if (ok || !ctx) return;
    // Cilj ni na voljo — vrni zaslon v mirno stanje, nikoli ne obtiči.
    ctx.launching = false;
    delete ctx.dom.root.dataset.launching;
    if (tile) delete tile.dataset.launch;
  }, delay);
  ctx.timers.push(id);
}

/**
 * Odpri učni mod. Modul preverimo VNAPREJ: če ga (še) ni, se scena ne zamenja
 * in zaslon ostane živ — brez tega bi neuspeh v `enter()` zaklenil prehode.
 * Vrne false, kadar mod ni na voljo.
 */
async function openMode(station, params) {
  if (!has('round') || !station) return false;
  // Imena datotek so vezljiva ('letters-upper' vs 'lettersUpper') — poskusi obe.
  const names = [station.file, station.id].filter((n, i, a) => n && a.indexOf(n) === i);
  for (const name of names) {
    try {
      await import(`../modes/${name}.js`);
    } catch {
      continue;
    }
    await go('round', { mode: name, ...(params || {}) });
    return true;
  }
  console.warn(`Mod "${station.id}" še ni na voljo`);
  return false;
}

async function openScene(id, params) {
  if (!has(id)) return false;
  await go(id, params || {});
  return true;
}

/* ── Gradniki zaslona ─────────────────────────────────────────────── */

function buildHead(root) {
  // Znak je hkrati skrita vrata: DOLGI pritisk (> 1,2 s) odpre starševski kotiček.
  const mark = h(
    'button',
    {
      class: 'home-mark',
      type: 'button',
      'aria-label': t('home.parent'),
      html: icoLantern()
    },
    h('span', { class: 'home-mark-ring' })
  );

  const hold = cssMs(root, '--home-hold', 1200);
  const stopHold = () => {
    clearTimeout(ctx.holdTimer);
    ctx.holdTimer = 0;
    delete mark.dataset.hold;
  };

  bindTap(mark, {
    onPress: (e) => {
      puff(e);
      mark.dataset.hold = '';
      clearTimeout(ctx.holdTimer);
      ctx.holdTimer = setTimeout(() => {
        delete mark.dataset.hold;
        sfx('confirm');
        openScene('parent');
      }, hold);
    },
    onActivate: (e) => {
      stopHold();
      // S tipkovnico dolgega pritiska ni — bralnik zaslona gre naravnost tja.
      if (e && e.detail === 0) openScene('parent');
    }
  });
  // Dolgi pritisk mora umreti tudi, če prst uide z gumba.
  mark.addEventListener('pointercancel', stopHold);
  mark.addEventListener('pointerleave', stopHold);

  const hello = h(
    'div',
    { class: 'home-hello' },
    h('h1', { class: 't-title', text: t('home.greeting') }),
    h('p', { class: 't-small', text: t('home.pick') })
  );

  return { head: h('header', { class: 'home-head' }, mark, hello), mark };
}

/**
 * Odprta runda. Obliko posnetka pozna samo RoundEngine, zato vprašamo njega
 * (`pendingRound()`); posnetka nikoli ne razčlenjujemo sami.
 */
async function resumeInfo() {
  let snap = null;
  try {
    const engine = await import('../engine/round.js');
    snap = typeof engine.pendingRound === 'function' ? engine.pendingRound() : null;
  } catch (e) {
    console.warn('pendingRound', e);
  }
  if (!snap || !STATION_BY_ID.has(snap.modeId)) return null;
  const total = Number(snap.total) > 0 ? Number(snap.total) : 10;
  const done = Number(snap.done);
  return {
    id: snap.modeId,
    total,
    done: Math.max(0, Math.min(total, Number.isFinite(done) ? done : 0))
  };
}

function buildResume(info) {
  const station = STATION_BY_ID.get(info.id);
  const dots = h('div', { class: 'home-dots', 'aria-hidden': 'true' });
  for (let i = 0; i < info.total; i++) {
    dots.append(h('span', i < info.done ? { class: 'home-dot', dataset: { on: '' } } : { class: 'home-dot' }));
  }

  const btn = h(
    'button',
    {
      class: 'home-resume',
      type: 'button',
      'aria-label': `${t('home.resume')} — ${t(`mode.${info.id}`)}`
    },
    h('span', { class: 'home-resume-ico' }, mountIcon(`assets/img/ui/mode-${station.id}.webp`, station.icon())),
    h(
      'span',
      { class: 'home-resume-mid' },
      h('span', { class: 'home-resume-label', text: t('home.resume') }),
      dots
    ),
    h('span', { class: 'home-resume-go', html: ICON_PLAY })
  );

  bindTap(btn, {
    onPress: (e) => {
      puff(e);
      speakStation(info.id);
    },
    onActivate: () => launch(null, () => openMode(station, { resume: true }))
  });
  return btn;
}

function buildTile(station, index) {
  const name = t(`mode.${station.id}`);
  const tile = h(
    'button',
    {
      class: 'home-tile',
      type: 'button',
      style: `--i:${index}`,
      'aria-label': t('a11y.modeTile', { name })
    },
    h('span', { class: 'home-ico' }, mountIcon(`assets/img/ui/mode-${station.id}.webp`, station.icon())),
    h('span', { class: 'home-label', text: name })
  );

  bindTap(tile, {
    onPress: (e) => {
      // PRVI dotik odklene zvok in postaja pove svoje ime — otrok ne bere.
      speakStation(station.id);
      puff(e);
    },
    onActivate: () => launch(tile, () => openMode(station))
  });
  return tile;
}

function buildMuseum() {
  const total = DINO_IDS.length;
  let found = 0;
  for (const id of DINO_IDS) {
    try { if (store.isUnlocked(id)) found++; } catch { /* prazna zbirka */ }
  }

  const btn = h(
    'button',
    {
      class: 'home-museum',
      type: 'button',
      'aria-label': `${t('mode.museum')} — ${t('home.collection', { a: found, b: total })}`
    },
    h('span', { class: 'home-museum-ico' }, mountIcon('assets/img/ui/mode-museum.webp', icoMuseum())),
    h('span', { class: 'home-museum-label', text: t('mode.museum') }),
    // Števka je namenoma gola: "3/22" razume tudi tisti, ki še ne bere.
    h('span', {
      class: 'home-count',
      'aria-hidden': 'true',
      text: `${formatNumber(found)}/${formatNumber(total)}`
    })
  );

  bindTap(btn, {
    onPress: (e) => {
      puff(e);
      speakStation('museum');
    },
    onActivate: () => launch(null, () => openScene('museum'))
  });
  return btn;
}

/* ── Življenjski cikel ────────────────────────────────────────────── */

export const scene = {
  id: 'home',
  backdrop: 'scene-camp',
  ambient: 'camp',

  async enter(el, params = {}) {
    injectStyle();
    el.classList.add('home');
    await loadAudio();

    ctx = {
      dom: { root: el, grid: null },
      plx: null,
      launching: false,
      holdTimer: 0,
      lastSpoke: 0,
      timers: []
    };

    // Ozadje živi v #scene-layer (pod delci in UI), ne v zaslonu samem.
    const sceneLayer = document.getElementById('scene-layer');
    if (sceneLayer) {
      // Narisane plasti držijo mesto; naslikana scena jih mirno prekrije,
      // brž ko se naloži (in ostanejo, če je ni).
      ctx.plx = mountParallax(sceneLayer, BACKDROP);
      ctx.art = mountBackdrop(sceneLayer, scene.backdrop);
    }

    setScene('camp');
    ambient(scene.ambient);

    const { head } = buildHead(el);

    const grid = h('div', { class: 'home-grid', role: 'group', 'aria-label': t('home.pick') });
    STATIONS.forEach((s, i) => grid.append(buildTile(s, i)));
    ctx.dom.grid = grid;

    const info = params.resume === false ? null : await resumeInfo();
    const body = info
      ? h('section', { class: 'home-body' }, buildResume(info), grid)
      : h('section', { class: 'home-body home-body--plain' }, grid);

    const foot = h('footer', { class: 'home-foot' }, buildMuseum());

    el.append(head, body, foot);
  },

  exit() {
    teardown();
  }
};

export default scene;
