/**
 * Muzej — razstavna dvorana zbirke.
 *
 * Muzej je razlog za vračanje: zanimiv je tudi takrat, ko se nič ne odklene.
 * Zato so vsi 22 podstavki vidni od prvega obiska naprej (tiha najava, ne dražilo),
 * zbirka pa ima tri mirne razporeditve — po dobi, po prehrani in primerjalno steno
 * velikosti, kjer velikost postane otipljiva ob otrokovi višini.
 *
 * ── Kaj datoteka izvaža ───────────────────────────────────────────────────
 *   scene                      pogodba scene-manager.js
 *   injectMuseumStyle()        vgradi slog (uporablja ga tudi slovesnost)
 *   h(tag, props, ...kids)     drobni gradnik DOM
 *   svgNode(markup)            razčleni SVG niz v element
 *   dinoSilhouette(dino, o)    silhueta po arhetipu (brez slikovnih datotek)
 *   childSilhouette()          silhueta šestletnika (1,2 m) za primerjavo
 *   dinoName / dietLabel / periodLabel / lengthText / heightText / weightText
 *   factRows(dino)             pari oznaka/vrednost za hrbtno stran kartice
 *   cardBackBody(dino)         celotna hrbtna stran kartice (uporabi slovesnost)
 *   scalePlot(dino)            primerjava velikosti z otrokom
 *   speakFact(dino) / voiceReady()
 *   tokenRgb / mixRgb / rgba / hash32   pomožno za canvas slovesnosti
 *
 * Slike (assets/img/) še ne obstajajo. Vse, kar se tu vidi, je CSS gradient ali
 * inline SVG; ko ilustracije pridejo, se vstavijo kot dodatna plast, ne kot nadomestek.
 */

import * as store from '../engine/store.js';
import { go } from '../app/scene-manager.js';
import { t, plural, formatNumber, lang } from '../content/i18n.js';
import { DINOS, getDino } from '../content/dinos.js';
import { mountDinoArt } from './dino-art.js';
import { mountBackdrop } from '../app/art.js';

/* ══════════════════════════════════════════════════════════════════════════
   Slog
   ══════════════════════════════════════════════════════════════════════════ */

const STYLE_ID = 'da-style-museum';

const CSS = `
/* ── Dvorana: tri plasti globine + vinjeta ────────────────────────────── */
.mus-hall,
.cer-pit {
  position: absolute;
  top: calc(-1 * (var(--safe-t) + var(--sp-3)));
  right: calc(-1 * (var(--safe-r) + var(--sp-4)));
  bottom: calc(-1 * (var(--safe-b) + var(--sp-4)));
  left: calc(-1 * (var(--safe-l) + var(--sp-4)));
  z-index: 0;
  overflow: hidden;
  pointer-events: none;
}
.mus-layer {
  position: absolute;
  inset: -6% -4%;
  transform: translate3d(0, calc(var(--scroll, 0) * var(--depth) * -1px), 0);
  will-change: transform;
}
.mus-layer > i {
  position: absolute;
  inset: 0;
  display: block;
  animation: mus-breathe 26s var(--ease-ui) infinite alternate;
}
@keyframes mus-breathe { to { transform: scale(1.035); } }

/* Zadnja stena dvorane: topel bazen svetilke visoko, hladen padec navzdol. */
.mus-layer--sky > i {
  background:
    radial-gradient(74% 46% at 50% 2%, color-mix(in srgb, var(--lantern-500) 30%, transparent), transparent 66%),
    radial-gradient(120% 60% at 50% 104%, color-mix(in srgb, var(--jade-600) 20%, transparent), transparent 62%),
    linear-gradient(180deg, var(--night-700) 0%, var(--night-800) 46%, var(--night-900) 88%);
}
/* Vitrinska stena: visoki loki v ozadju, ravno toliko, da dvorana ni prazna. */
.mus-layer--far > i {
  opacity: 0.85;
  background:
    repeating-linear-gradient(90deg,
      transparent 0 62px,
      color-mix(in srgb, var(--night-500) 92%, transparent) 62px 64px,
      color-mix(in srgb, var(--night-600) 60%, transparent) 64px 76px,
      transparent 76px 132px),
    radial-gradient(120% 40% at 50% 8%, color-mix(in srgb, var(--lantern-700) 16%, transparent), transparent 68%);
  -webkit-mask-image: linear-gradient(180deg, transparent 2%, currentColor 26%, currentColor 66%, transparent 92%);
          mask-image: linear-gradient(180deg, transparent 2%, currentColor 26%, currentColor 66%, transparent 92%);
}
/* Tla dvorane: topel odsev svetilke pred vitrinami. */
.mus-layer--near > i {
  background:
    linear-gradient(180deg, transparent 52%, color-mix(in srgb, var(--night-700) 94%, transparent) 70%, var(--night-900) 100%),
    radial-gradient(64% 24% at 50% 86%, color-mix(in srgb, var(--lantern-700) 26%, transparent), transparent 70%);
}
.mus-vig {
  position: absolute;
  inset: 0;
  background: radial-gradient(118% 84% at 50% 40%, transparent 40%, color-mix(in srgb, var(--night-900) 82%, transparent) 100%);
}

/* Prašni delci — samo transform/opacity, brez sence. */
.mus-mote {
  position: absolute;
  width: 3px;
  height: 3px;
  border-radius: var(--r-pill);
  background: color-mix(in srgb, var(--lantern-300) 70%, transparent);
  opacity: 0;
  animation: mus-drift 19s linear infinite;
}
@keyframes mus-drift {
  0%   { opacity: 0; transform: translate3d(0, 0, 0) scale(0.7); }
  12%  { opacity: 0.5; }
  70%  { opacity: 0.32; }
  100% { opacity: 0; transform: translate3d(14px, -180px, 0) scale(1.15); }
}

/* ── Glava ────────────────────────────────────────────────────────────── */
.mus-head {
  position: relative;
  z-index: 1;
  display: grid;
  grid-template-columns: var(--tap) 1fr var(--tap);
  align-items: center;
  gap: var(--sp-2);
}
.mus-icon-btn {
  width: var(--tap);
  height: var(--tap);
  padding: 0;
  display: grid;
  place-items: center;
  border-radius: var(--r-pill);
}
.mus-icon-btn svg { width: 28px; height: 28px; }
.mus-title-block { text-align: center; min-width: 0; }
.mus-count {
  margin-top: 2px;
  font-size: var(--fs-small);
  font-variant-numeric: tabular-nums;
  color: color-mix(in srgb, var(--lantern-300) 76%, transparent);
}

/* ── Razporeditev (tiho, brez točk) ───────────────────────────────────── */
.mus-chips {
  position: relative;
  z-index: 1;
  display: flex;
  gap: var(--sp-3);
  padding: var(--sp-3) 0 var(--sp-2);
}
.mus-chip {
  flex: 1 1 0;
  min-height: var(--tap);
  padding: var(--sp-2) var(--sp-2);
  border-radius: var(--r-lg);
  font-size: var(--fs-small);
  font-weight: 600;
  color: color-mix(in srgb, var(--bone-50) 74%, transparent);
  background: color-mix(in srgb, var(--night-700) 78%, transparent);
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--night-500) 80%, transparent);
}
.mus-chip[data-on] {
  color: var(--night-900);
  background: linear-gradient(180deg, var(--lantern-400), var(--lantern-500));
  box-shadow: var(--sh-raised), var(--sh-inset);
}

/* ── Drsna vsebina ────────────────────────────────────────────────────── */
.mus-body {
  position: relative;
  z-index: 1;
  min-height: 0;
  display: grid;
  grid-template-rows: auto auto 1fr;
}
.mus-scroll {
  position: relative;
  z-index: 1;
  min-height: 0;
  overflow-y: auto;
  overflow-x: hidden;
  overscroll-behavior: contain;
  -webkit-overflow-scrolling: touch;
  padding-bottom: var(--sp-5);
}
.mus-empty {
  padding: var(--sp-4) var(--sp-3) var(--sp-5);
  text-align: center;
}
.mus-group + .mus-group { margin-top: var(--sp-5); }
.mus-group-label {
  display: block;
  padding: 0 var(--sp-1) var(--sp-2);
  font-size: var(--fs-small);
  font-weight: 600;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: color-mix(in srgb, var(--bone-50) 60%, transparent);
}
.mus-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(104px, 1fr));
  gap: var(--sp-4) var(--sp-3);
}

/* ── Podstavek s kartico ──────────────────────────────────────────────── */
.mus-plinth {
  position: relative;
  display: grid;
  gap: 0;
  padding: 0;
  border: 0;
  background: none;
  color: inherit;
  font: inherit;
  text-align: left;
  transition: transform var(--dur-ui) var(--ease-ui), opacity var(--dur-ui) var(--ease-ui);
}
.mus-plinth[data-pressed] { transform: scale(0.955); }
.mus-plinth[data-locked] { opacity: 0.72; }
.mus-card {
  position: relative;
  aspect-ratio: 4 / 5;
  border-radius: var(--r-md);
  overflow: hidden;
  display: grid;
  grid-template-rows: 1fr auto;
  background:
    radial-gradient(96% 62% at 50% 8%, color-mix(in srgb, var(--lantern-500) 20%, transparent), transparent 70%),
    linear-gradient(180deg, var(--night-700), var(--night-800));
  box-shadow: var(--sh-raised), inset 0 0 0 1px color-mix(in srgb, var(--night-500) 78%, transparent);
}
.mus-card-sil {
  display: grid;
  place-items: end center;
  padding: var(--sp-3) var(--sp-2) var(--sp-1);
  min-height: 0;
  color: color-mix(in srgb, var(--lantern-300) 88%, transparent);
}
.mus-card-sil svg { width: 100%; height: 100%; max-height: 100%; display: block; }
.mus-plate {
  padding: var(--sp-2) var(--sp-2);
  background: linear-gradient(180deg, var(--bone-50), var(--bone-100));
  box-shadow: inset 0 1px 0 color-mix(in srgb, var(--bone-50) 80%, transparent);
}
.mus-plate-name {
  display: block;
  font-family: var(--font-learn);
  font-size: max(13px, min(3.4vw, 15px));
  font-weight: 700;
  line-height: 1.15;
  letter-spacing: 0.02em;
  color: var(--ink-900);
  overflow-wrap: anywhere;
}
.mus-plate-sub {
  display: block;
  margin-top: 1px;
  font-size: 11px;
  font-weight: 500;
  color: var(--ink-600);
}
/* Zaklenjeno: samo tiho vprašanje, nikoli obris tega, kar še ni najdeno. */
.mus-card--locked {
  background: linear-gradient(180deg, var(--night-800), var(--night-900));
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--night-600) 70%, transparent);
}
.mus-locked-mark {
  display: grid;
  place-items: center;
  font-family: var(--font-learn);
  font-size: min(9vw, 34px);
  font-weight: 700;
  color: color-mix(in srgb, var(--bone-50) 17%, transparent);
}
.mus-plinth-base {
  height: 10px;
  margin: 0 var(--sp-2);
  border-radius: 0 0 var(--r-sm) var(--r-sm);
  background: linear-gradient(180deg, color-mix(in srgb, var(--night-600) 90%, transparent), var(--night-800));
  box-shadow: 0 8px 16px -10px color-mix(in srgb, var(--night-900) 90%, transparent);
}
/* Nova najdba: kratek, tih sij ob prihodu v dvorano — brez poskakovanja. */
.mus-plinth[data-arrived] .mus-card::after {
  content: "";
  position: absolute;
  inset: 0;
  background: radial-gradient(80% 60% at 50% 40%, color-mix(in srgb, var(--lantern-400) 46%, transparent), transparent 72%);
  opacity: 0;
  animation: mus-arrive 2600ms var(--ease-ui) 1 both;
}
@keyframes mus-arrive { 0% { opacity: 0; } 22% { opacity: 1; } 100% { opacity: 0; } }

/* ── Primerjalna stena velikosti ──────────────────────────────────────── */
.mus-wall { display: grid; gap: var(--sp-3); }
.mus-wall-note {
  font-size: var(--fs-small);
  color: color-mix(in srgb, var(--bone-50) 62%, transparent);
}
.mus-wall-row {
  position: relative;
  display: grid;
  grid-template-columns: 1fr auto;
  align-items: end;
  gap: var(--sp-3);
  min-height: var(--tap);
  padding: var(--sp-2) var(--sp-3) var(--sp-2);
  border: 0;
  border-radius: var(--r-md);
  background: linear-gradient(180deg, color-mix(in srgb, var(--night-700) 62%, transparent), transparent);
  text-align: left;
  transition: transform var(--dur-micro) var(--ease-micro);
}
.mus-wall-row[data-pressed] { transform: scale(0.985); }
.mus-plot {
  position: relative;
  display: block;
  min-width: 0;
}
.mus-plot-ground {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 1px;
  background: color-mix(in srgb, var(--bone-50) 22%, transparent);
}
.mus-fig {
  position: absolute;
  bottom: 1px;
  display: block;
  color: color-mix(in srgb, var(--lantern-300) 90%, transparent);
}
.mus-fig svg { width: 100%; height: 100%; display: block; }
.mus-fig--child { color: color-mix(in srgb, var(--jade-400) 82%, transparent); }
/* Otrok je v vsaki vrstici iste barve kot na kartici — merilo se prepozna. */
.mus-fig--ghost { color: color-mix(in srgb, var(--jade-400) 62%, transparent); }
.mus-wall-meta { padding-bottom: 2px; text-align: right; }
.mus-wall-name {
  font-family: var(--font-learn);
  font-size: max(13px, min(3.4vw, 15px));
  font-weight: 700;
  color: color-mix(in srgb, var(--bone-50) 92%, transparent);
}
.mus-wall-size {
  font-size: var(--fs-small);
  font-variant-numeric: tabular-nums;
  color: color-mix(in srgb, var(--lantern-300) 76%, transparent);
}

/* ── Podrobnost: kartica se približa in obrne ─────────────────────────── */
.mus-detail {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  padding: calc(var(--safe-t) + var(--sp-4)) var(--sp-4) calc(var(--safe-b) + var(--sp-4));
  perspective: 1400px;
  background: color-mix(in srgb, var(--night-900) 76%, transparent);
  opacity: 0;
  transition: opacity var(--dur-ui) var(--ease-ui);
}
.mus-detail[data-open] { opacity: 1; }
.mus-detail-card {
  position: relative;
  width: min(100%, 400px);
  height: min(78dvh, 640px);
  transform-origin: center center;
  transition: transform var(--dur-scene) var(--ease-scene);
}
.mus-flip {
  position: relative;
  width: 100%;
  height: 100%;
  transform-style: preserve-3d;
  transition: transform var(--dur-scene) var(--ease-scene);
}
.mus-flip[data-face="back"] { transform: rotateY(180deg); }
.mus-face {
  position: absolute;
  inset: 0;
  border-radius: var(--r-lg);
  overflow: hidden;
  -webkit-backface-visibility: hidden;
          backface-visibility: hidden;
  box-shadow: var(--sh-float), inset 0 0 0 1px color-mix(in srgb, var(--night-500) 70%, transparent);
}
.mus-face--front {
  display: grid;
  grid-template-rows: 1fr auto;
  background:
    radial-gradient(92% 58% at 50% 6%, color-mix(in srgb, var(--lantern-500) 24%, transparent), transparent 70%),
    linear-gradient(180deg, var(--night-700), var(--night-800));
}
.mus-face--back {
  transform: rotateY(180deg);
  display: block;
  overflow-y: auto;
  overscroll-behavior: contain;
  -webkit-overflow-scrolling: touch;
  padding: var(--sp-4) var(--sp-4) var(--sp-5);
  background: linear-gradient(180deg, var(--bone-50), var(--bone-100));
}
.mus-flip[data-face="front"] .mus-face--back { pointer-events: none; }
.mus-flip[data-face="back"] .mus-face--front { pointer-events: none; }

.mus-back-head {
  display: grid;
  grid-template-columns: 1fr auto;
  align-items: start;
  gap: var(--sp-3);
}
.mus-back-name {
  font-family: var(--font-learn);
  font-size: min(6.6vw, 28px);
  font-weight: 700;
  line-height: 1.1;
  letter-spacing: 0.02em;
  color: var(--ink-900);
}
.mus-back-latin {
  margin-top: 2px;
  font-size: var(--fs-small);
  font-style: italic;
  color: var(--ink-600);
}
.mus-speak {
  width: var(--tap);
  height: var(--tap);
  padding: 0;
  display: grid;
  place-items: center;
  border-radius: var(--r-pill);
  color: var(--ink-900);
  background: color-mix(in srgb, var(--bone-300) 46%, transparent);
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--bone-300) 90%, transparent);
}
.mus-speak svg { width: 26px; height: 26px; }
.mus-speak[data-pressed] { transform: scale(0.94); }

.mus-facts {
  margin-top: var(--sp-4);
  display: grid;
  grid-template-columns: auto 1fr;
  gap: var(--sp-2) var(--sp-4);
  align-items: baseline;
}
.mus-fact-k {
  font-size: var(--fs-small);
  font-weight: 600;
  color: var(--ink-600);
}
.mus-fact-v {
  font-family: var(--font-learn);
  font-size: max(16px, min(4.2vw, 19px));
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  letter-spacing: 0.02em;
  color: var(--ink-900);
}
.mus-sep {
  height: 1px;
  margin: var(--sp-4) 0;
  background: color-mix(in srgb, var(--bone-300) 92%, transparent);
}
.mus-text {
  font-family: var(--font-learn);
  font-size: max(16px, min(4.2vw, 18px));
  line-height: 1.5;
  letter-spacing: 0.02em;
  color: var(--ink-900);
}
.mus-bench {
  margin-top: var(--sp-3);
  font-family: var(--font-learn);
  font-size: max(15px, min(3.9vw, 17px));
  line-height: 1.45;
  color: var(--ink-600);
}

/* Primerjava velikosti na hrbtni strani */
.mus-scale { margin-top: var(--sp-4); --gutter: 46px; }
.mus-scale-plot {
  position: relative;
  height: 156px;
  border-radius: var(--r-sm);
  background:
    linear-gradient(180deg, transparent 62%, color-mix(in srgb, var(--bone-300) 30%, transparent) 100%);
}
.mus-scale-plot .mus-plot-ground {
  left: var(--gutter);
  background: color-mix(in srgb, var(--ink-600) 52%, transparent);
}
.mus-scale-plot .mus-fig { color: color-mix(in srgb, var(--ink-900) 88%, transparent); }
.mus-scale-plot .mus-fig--child { color: color-mix(in srgb, var(--jade-600) 92%, transparent); }
/* Navpična os meritev — oznake stojijo v svojem stolpcu, nikoli čez risbo. */
.mus-axis {
  position: absolute;
  left: var(--gutter);
  top: 0;
  bottom: 0;
  width: 1px;
  background: color-mix(in srgb, var(--ink-600) 32%, transparent);
}
.mus-guide {
  position: absolute;
  left: var(--gutter);
  right: 0;
  height: 1px;
  background: repeating-linear-gradient(90deg,
    color-mix(in srgb, var(--jade-600) 70%, transparent) 0 5px,
    transparent 5px 11px);
}
.mus-tick {
  position: absolute;
  left: 0;
  width: calc(var(--gutter) - 7px);
  text-align: right;
  font-size: 12px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  transform: translate3d(0, 50%, 0);
  color: var(--ink-600);
}
.mus-tick--child { color: var(--jade-600); }
.mus-scale-legend {
  margin-top: var(--sp-2);
  padding-left: var(--gutter);
  font-size: 12px;
  font-variant-numeric: tabular-nums;
  color: var(--ink-600);
}

.mus-close {
  position: absolute;
  top: calc(var(--safe-t) + var(--sp-2));
  right: var(--sp-2);
  width: var(--tap);
  height: var(--tap);
  padding: 0;
  display: grid;
  place-items: center;
  border-radius: var(--r-pill);
  color: var(--bone-50);
  background: color-mix(in srgb, var(--night-700) 82%, transparent);
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--night-500) 80%, transparent);
}
.mus-close svg { width: 26px; height: 26px; }
.mus-close[data-pressed] { transform: scale(0.94); }

.mus-foot {
  position: relative;
  z-index: 1;
  min-height: 22px;
  padding-top: var(--sp-2);
  text-align: center;
}
.mus-foot-hint {
  font-size: var(--fs-small);
  color: color-mix(in srgb, var(--bone-50) 64%, transparent);
  transition: opacity var(--dur-ui) var(--ease-ui);
}
.mus-foot-hint[data-hidden] { opacity: 0; }

@media (prefers-reduced-motion: reduce) {
  .mus-layer { transform: none; }
  .mus-layer > i { animation: none; }
  .mus-mote { display: none; }
  .mus-plinth[data-arrived] .mus-card::after { animation-duration: 900ms; }
}
`;

export function injectMuseumStyle() {
  if (document.getElementById(STYLE_ID)) return;
  const node = document.createElement('style');
  node.id = STYLE_ID;
  node.textContent = CSS;
  document.head.append(node);
}

/* ══════════════════════════════════════════════════════════════════════════
   Drobni pripomočki
   ══════════════════════════════════════════════════════════════════════════ */

export function h(tag, props = {}, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k === 'class') n.className = v;
    else if (k === 'text') n.textContent = v;
    else if (k === 'html') n.innerHTML = v;
    else if (k === 'dataset') Object.assign(n.dataset, v);
    else if (k === 'style') n.setAttribute('style', v);
    else n.setAttribute(k, v === true ? '' : String(v));
  }
  for (const c of kids.flat()) {
    if (c == null || c === false) continue;
    n.append(c.nodeType ? c : document.createTextNode(String(c)));
  }
  return n;
}

/** Razčleni SVG niz v element (HTML razčlenjevalnik pozna svg vsebino). */
export function svgNode(markup) {
  const wrap = document.createElement('div');
  wrap.innerHTML = markup.trim();
  return wrap.firstElementChild;
}

/** Stabilno 32-bitno seme iz niza — isti dinozaver ima vedno isti fosil. */
export function hash32(text) {
  let hsh = 2166136261;
  const s = String(text);
  for (let i = 0; i < s.length; i++) {
    hsh ^= s.charCodeAt(i);
    hsh = Math.imul(hsh, 16777619);
  }
  return hsh >>> 0;
}

/** Vrednost tokena iz :root — tokeni ostanejo edini vir barv tudi za canvas. */
export function tokenRgb(name, fallback = '#000000') {
  const raw = getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;
  return hexToRgb(raw);
}

function hexToRgb(hex) {
  let s = String(hex).replace('#', '').trim();
  if (s.length === 3) s = s[0] + s[0] + s[1] + s[1] + s[2] + s[2];
  const n = parseInt(s, 16);
  if (!Number.isFinite(n)) return { r: 0, g: 0, b: 0 };
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

export function mixRgb(a, b, ratio) {
  const k = Math.max(0, Math.min(1, ratio));
  return {
    r: Math.round(a.r + (b.r - a.r) * k),
    g: Math.round(a.g + (b.g - a.g) * k),
    b: Math.round(a.b + (b.b - a.b) * k)
  };
}

export function rgba(c, alpha = 1) {
  return `rgba(${c.r}, ${c.g}, ${c.b}, ${alpha})`;
}

const ICON_BACK =
  '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M15 4.5 7.6 12 15 19.5" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const ICON_CLOSE =
  '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>';
const ICON_SPEAKER =
  '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 9h3.4L12 5v14L7.4 15H4z" fill="currentColor"/><path d="M15.4 8.9a4.3 4.3 0 0 1 0 6.2M18.2 6.2a8.2 8.2 0 0 1 0 11.6" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"/></svg>';

/**
 * Dotik po pointerId. Nikoli `click` — na iOS zamuja in se sproži tudi po drsanju.
 * Enter/Space ostaneta za tipkovnico (namizni razvoj, dostopnost).
 */
export function bindTap(el, handler, opts = {}) {
  const slop = opts.slop == null ? 12 : opts.slop;
  let id = null;
  let sx = 0;
  let sy = 0;

  const clear = () => {
    id = null;
    delete el.dataset.pressed;
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', onUp);
    window.removeEventListener('pointercancel', onCancel);
  };
  const onMove = (e) => {
    if (e.pointerId !== id) return;
    if (Math.abs(e.clientX - sx) > slop || Math.abs(e.clientY - sy) > slop) clear();
  };
  const onUp = (e) => {
    if (e.pointerId !== id) return;
    const done = Math.abs(e.clientX - sx) <= slop && Math.abs(e.clientY - sy) <= slop;
    clear();
    if (done) handler(e);
  };
  const onCancel = (e) => {
    if (e.pointerId === id) clear();
  };
  const onDown = (e) => {
    if (id !== null || (e.pointerType === 'mouse' && e.button !== 0)) return;
    // Notranji gumb "prevzame" dotik, da ga prednik ne obravnava še enkrat.
    // Dogodek se kljub temu dvigne do okna (tam se odklene zvok).
    if (e.daTapClaimed) return;
    e.daTapClaimed = true;
    id = e.pointerId;
    sx = e.clientX;
    sy = e.clientY;
    el.dataset.pressed = '';
    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onCancel);
  };
  const onKey = (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    if (e.daTapClaimed) return;
    e.daTapClaimed = true;
    e.preventDefault();
    handler(e);
  };

  el.addEventListener('pointerdown', onDown);
  el.addEventListener('keydown', onKey);
  return () => {
    clear();
    el.removeEventListener('pointerdown', onDown);
    el.removeEventListener('keydown', onKey);
  };
}

/** Neobvezni zvok — muzej deluje tudi brez zvočnega modula. */
let audioMod = null;
export async function ensureAudio() {
  if (audioMod !== null) return;
  try {
    audioMod = await import('../engine/audio.js');
  } catch {
    audioMod = false;
  }
}
export function sfx(name) {
  try {
    if (audioMod) audioMod.sfx?.(name);
  } catch (e) {
    console.warn('sfx', e);
  }
}

/* ══════════════════════════════════════════════════════════════════════════
   Silhuete — arhetipi namesto slikovnih datotek
   ══════════════════════════════════════════════════════════════════════════
   Vsak arhetip ima TESNO obrezan viewBox: spodnji rob je tla, širina je dolžina
   živali. Zato lahko primerjalna stena postavi silhueto na pravo merilo tako, da
   ji nastavi širino = dolžina × piksli-na-meter.                                */

const ARCHETYPES = {
  theropod: {
    vb: '25 4 213 89',
    parts: [
      '<path d="M148 46 C180 40 210 32 238 24 L238 36 C210 46 180 58 152 62 Z"/>',
      '<ellipse cx="124" cy="50" rx="36" ry="20"/>',
      '<ellipse cx="142" cy="54" rx="22" ry="18"/>',
      '<path d="M110 38 C98 26 86 16 70 12 L64 22 C78 30 92 42 100 54 Z"/>',
      '<path d="M76 6 C60 4 40 10 30 18 C25 22 27 29 36 29 L72 27 C84 25 88 11 76 6 Z"/>',
      '<path d="M36 30 L72 28 L70 35 L42 35 Z"/>',
      '<path d="M126 62 C122 74 118 82 114 92 L126 92 C132 80 138 70 144 62 Z"/>',
      '<path d="M148 62 C147 74 145 82 143 92 L155 92 C157 80 159 70 161 62 Z"/>',
      '<path d="M104 88 L130 88 L130 93 L100 93 Z"/>',
      '<path d="M136 88 L162 88 L162 93 L134 93 Z"/>',
      '<path d="M110 54 C104 60 102 66 104 70 L112 68 C112 62 114 58 118 55 Z"/>'
    ]
  },
  sauropod: {
    vb: '43 3 195 113',
    parts: [
      '<path d="M156 62 C190 54 214 46 238 36 L238 48 C214 60 188 72 160 80 Z"/>',
      '<ellipse cx="126" cy="72" rx="44" ry="25"/>',
      '<path d="M104 58 C88 42 74 26 60 14 L72 8 C90 20 106 40 116 62 Z"/>',
      '<path d="M60 4 C50 3 43 9 43 16 C43 22 50 26 60 24 C70 22 73 11 68 6 Z"/>',
      '<path d="M100 92 L114 92 L112 116 L98 116 Z"/>',
      '<path d="M118 92 L132 92 L132 116 L118 116 Z"/>',
      '<path d="M142 92 L157 92 L157 116 L142 116 Z"/>',
      '<path d="M160 92 L173 92 L171 116 L158 116 Z"/>'
    ]
  },
  ceratopsian: {
    vb: '42 7 194 85',
    parts: [
      '<path d="M120 18 C106 8 86 12 80 28 C74 44 76 66 88 78 C104 88 124 80 128 62 C132 44 130 26 120 18 Z"/>',
      '<ellipse cx="146" cy="58" rx="44" ry="22"/>',
      '<path d="M186 50 C206 48 222 50 236 54 L236 64 C220 68 204 70 186 70 Z"/>',
      '<path d="M96 46 C86 38 70 36 58 42 C50 46 48 56 56 62 C66 70 84 72 98 66 Z"/>',
      '<path d="M58 42 C48 44 42 50 44 58 L58 62 Z"/>',
      '<path d="M72 40 L54 16 L62 12 L84 36 Z"/>',
      '<path d="M88 36 L74 10 L82 7 L98 32 Z"/>',
      '<path d="M52 46 L46 34 L52 32 L58 44 Z"/>',
      '<path d="M108 76 L122 76 L120 92 L106 92 Z"/>',
      '<path d="M126 78 L138 78 L138 92 L126 92 Z"/>',
      '<path d="M164 76 L178 76 L178 92 L164 92 Z"/>',
      '<path d="M180 76 L192 76 L190 92 L178 92 Z"/>'
    ]
  },
  armored: {
    vb: '32 6 206 82',
    parts: [
      '<ellipse cx="126" cy="54" rx="52" ry="22"/>',
      '<path d="M172 48 C196 44 216 40 238 34 L238 44 C216 54 194 60 174 62 Z"/>',
      '<path d="M80 48 C66 42 52 40 42 44 C34 47 32 56 40 60 C52 66 70 66 84 60 Z"/>',
      '<path d="M96 34 L106 12 L116 34 Z"/>',
      '<path d="M120 30 L132 6 L144 30 Z"/>',
      '<path d="M148 34 L158 12 L168 34 Z"/>',
      '<path d="M204 44 L216 32 L218 40 Z"/>',
      '<path d="M214 46 L228 36 L228 44 Z"/>',
      '<path d="M92 68 L104 68 L102 88 L90 88 Z"/>',
      '<path d="M110 70 L122 70 L122 88 L110 88 Z"/>',
      '<path d="M144 68 L156 68 L156 88 L144 88 Z"/>',
      '<path d="M160 68 L172 68 L170 88 L158 88 Z"/>'
    ]
  },
  ornithopod: {
    vb: '34 12 204 84',
    parts: [
      '<path d="M154 46 C182 42 208 36 236 28 L238 40 C210 50 182 60 156 64 Z"/>',
      '<ellipse cx="126" cy="54" rx="38" ry="22"/>',
      '<ellipse cx="142" cy="58" rx="22" ry="18"/>',
      '<path d="M104 44 C92 34 80 26 66 22 L62 32 C74 38 88 48 96 58 Z"/>',
      '<path d="M68 14 C56 12 44 16 38 24 C34 29 37 35 45 35 L66 33 C76 31 78 17 68 14 Z"/>',
      '<path d="M126 66 C122 78 118 86 114 96 L126 96 C132 84 138 74 144 66 Z"/>',
      '<path d="M148 66 C147 78 145 86 143 96 L155 96 C157 84 159 74 161 66 Z"/>',
      '<path d="M108 56 C102 62 100 68 102 72 L110 70 C110 64 112 60 116 57 Z"/>'
    ]
  },
  pterosaur: {
    vb: '46 12 168 188',
    parts: [
      '<ellipse cx="120" cy="120" rx="40" ry="26"/>',
      '<path d="M100 106 C94 88 92 70 96 56 L110 60 C108 76 110 94 116 108 Z"/>',
      '<path d="M88 34 C76 30 60 32 52 40 C46 46 50 54 60 54 L100 50 C110 46 100 38 88 34 Z"/>',
      '<path d="M92 36 C104 20 128 12 146 16 C138 30 118 40 100 44 Z"/>',
      '<path d="M112 100 C140 88 176 84 214 92 C186 104 152 116 122 118 Z"/>',
      '<path d="M104 142 L116 142 L112 200 L100 200 Z"/>',
      '<path d="M132 142 L144 142 L146 200 L134 200 Z"/>'
    ]
  },
  marine: {
    vb: '10 10 226 58',
    parts: [
      '<path d="M40 36 C70 18 120 14 168 24 C176 26 182 30 186 34 C182 40 174 44 166 46 C120 56 70 52 40 40 Z"/>',
      '<path d="M40 36 C30 32 18 32 10 36 C18 40 30 42 40 40 Z"/>',
      '<path d="M186 34 C198 22 214 14 232 10 C226 24 224 34 226 44 C226 54 230 62 236 68 C216 60 198 48 186 40 Z"/>',
      '<path d="M76 46 C74 56 78 64 86 68 C90 60 90 52 88 46 Z"/>',
      '<path d="M132 44 C132 54 138 62 146 66 C148 58 146 50 144 44 Z"/>'
    ]
  }
};

/** Znanih 22 razvrstimo ročno — heuristika velja le za morebitne nove vnose. */
const ARCHETYPE_BY_ID = {
  tyrannosaurus: 'theropod',
  giganotosaurus: 'theropod',
  allosaurus: 'theropod',
  spinosaurus: 'theropod',
  velociraptor: 'theropod',
  compsognathus: 'theropod',
  gallimimus: 'theropod',
  eoraptor: 'theropod',
  brachiosaurus: 'sauropod',
  diplodocus: 'sauropod',
  argentinosaurus: 'sauropod',
  triceratops: 'ceratopsian',
  protoceratops: 'ceratopsian',
  stegosaurus: 'armored',
  ankylosaurus: 'armored',
  iguanodon: 'ornithopod',
  parasaurolophus: 'ornithopod',
  pachycephalosaurus: 'ornithopod',
  plateosaurus: 'ornithopod',
  therizinosaurus: 'ornithopod',
  pteranodon: 'pterosaur',
  mosasaurus: 'marine'
};

function archetypeFor(dino) {
  const named = ARCHETYPE_BY_ID[dino?.id];
  if (named && ARCHETYPES[named]) return ARCHETYPES[named];
  if (dino?.group === 'pterosaur') return ARCHETYPES.pterosaur;
  if (dino?.group === 'marine-reptile') return ARCHETYPES.marine;
  if (dino?.diet === 'herbivore') {
    if ((dino.lengthM || 0) >= 15) return ARCHETYPES.sauropod;
    return ARCHETYPES.ornithopod;
  }
  return ARCHETYPES.theropod;
}

/** Razmerje dolžina : višina risbe — potrebuje ga primerjalna stena. */
export function silhouetteAspect(dino) {
  const [, , w, hh] = archetypeFor(dino).vb.split(' ').map(Number);
  return w / hh;
}

/**
 * Silhueta dinozavra. `fit`:
 *   'meet'  — vpiše se v okvir (mreža, kartica)
 *   'exact' — okvir JE merilo; risba ga zapolni (primerjalna stena)
 */
export function dinoSilhouette(dino, opts = {}) {
  const arch = archetypeFor(dino);
  const par = opts.fit === 'exact' ? 'none' : 'xMidYMax meet';
  return svgNode(
    `<svg viewBox="${arch.vb}" preserveAspectRatio="${par}" fill="currentColor" aria-hidden="true">${arch.parts.join('')}</svg>`
  );
}

const CHILD_VB = '6 1 34 119';
const CHILD_PARTS = [
  '<circle cx="23" cy="12" r="11"/>',
  '<path d="M12 24 C12 22 34 22 34 24 L36 62 C36 66 10 66 10 62 Z"/>',
  '<path d="M12 26 L6 56 L11 58 L17 30 Z"/>',
  '<path d="M34 26 L40 56 L35 58 L29 30 Z"/>',
  '<path d="M14 62 L21 62 L21 118 L13 118 Z"/>',
  '<path d="M25 62 L32 62 L33 118 L25 118 Z"/>',
  '<path d="M9 114 L22 114 L22 120 L9 120 Z"/>',
  '<path d="M25 114 L38 114 L38 120 L25 120 Z"/>'
].join('');

/** Šestletnik, 1,2 m — merilo, ob katerem velikost sploh kaj pomeni. */
export function childSilhouette() {
  return svgNode(
    `<svg viewBox="${CHILD_VB}" preserveAspectRatio="none" fill="currentColor" aria-hidden="true">${CHILD_PARTS}</svg>`
  );
}

/** Višina otroka v metrih in razmerje širina : višina njegove risbe. */
export const CHILD_HEIGHT_M = 1.2;
const CHILD_ASPECT = 34 / 119;

/* ══════════════════════════════════════════════════════════════════════════
   Podatki na kartici
   ══════════════════════════════════════════════════════════════════════════ */

export function dinoName(dino) {
  return dino?.name?.[lang()] || dino?.name?.sl || '';
}

export function dietLabel(dino) {
  return t(`museum.diet.${dino.diet}`);
}

export function periodLabel(dino) {
  return t(`museum.period.${dino.period}`);
}

export function lengthText(dino) {
  return `${formatNumber(dino.lengthM)} ${t('museum.unit.m')}`;
}

export function heightText(dino) {
  return `${formatNumber(dino.heightM)} ${t('museum.unit.m')}`;
}

export function weightText(dino) {
  const kg = dino.weightKg || 0;
  if (kg >= 1000) return `${formatNumber(Math.round((kg / 1000) * 10) / 10)} ${t('museum.unit.t')}`;
  return `${formatNumber(kg)} ${t('museum.unit.kg')}`;
}

export function livedText(dino) {
  const range = Array.isArray(dino.mya) ? dino.mya : [];
  const mid = range.length === 2 ? Math.round((range[0] + range[1]) / 2) : range[0];
  return Number.isFinite(mid) ? plural('count.mya', mid) : '';
}

/** Pari oznaka/vrednost. Višina je v risbi merila, zato je tu ni. */
export function factRows(dino) {
  return [
    [t('museum.fact.diet'), dietLabel(dino)],
    [t('museum.fact.length'), lengthText(dino)],
    [t('museum.fact.weight'), weightText(dino)],
    [t('museum.fact.period'), periodLabel(dino)],
    [t('museum.fact.lived'), livedText(dino)]
  ].filter(([, v]) => v);
}

/* ══════════════════════════════════════════════════════════════════════════
   Govor — zanimivost prebere sistemski glas, če obstaja
   ══════════════════════════════════════════════════════════════════════════ */

let ttsMod = null;
let voicesChecked = false;
let voiceOk = false;

async function loadTts() {
  if (ttsMod !== null) return;
  try {
    ttsMod = await import('../engine/tts.js');
  } catch {
    ttsMod = false;
  }
}

function refreshVoices() {
  const synth = window.speechSynthesis;
  if (!synth) {
    voiceOk = false;
    return;
  }
  const wanted = lang() === 'en' ? 'en' : 'sl';
  let list = [];
  try {
    list = synth.getVoices() || [];
  } catch {
    list = [];
  }
  // Prazen seznam pomeni "še ni naložen", ne "ni glasu" — takrat poskusimo vseeno.
  voiceOk = list.length === 0 || list.some((v) => String(v.lang || '').toLowerCase().startsWith(wanted));
  voicesChecked = true;
}

export function voiceReady() {
  if (ttsMod && typeof (ttsMod.speak || ttsMod.say) === 'function') return true;
  if (!('speechSynthesis' in window)) return false;
  if (!voicesChecked) refreshVoices();
  return voiceOk;
}

export function speakText(text) {
  if (!text || !store.get().sound?.voice) return;
  try {
    const fn = ttsMod && (ttsMod.speak || ttsMod.say);
    if (typeof fn === 'function') {
      fn(text, { lang: lang() === 'en' ? 'en-GB' : 'sl-SI' });
      return;
    }
  } catch (e) {
    console.warn('tts modul', e);
  }
  try {
    const synth = window.speechSynthesis;
    if (!synth) return;
    synth.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = lang() === 'en' ? 'en-GB' : 'sl-SI';
    u.rate = 0.92;
    u.pitch = 1;
    synth.speak(u);
  } catch (e) {
    console.warn('govor', e);
  }
}

export function stopSpeech() {
  try {
    ttsMod && ttsMod.stop?.();
  } catch {
    /* modul govora nima ustavljanja — ni usodno */
  }
  try {
    window.speechSynthesis?.cancel();
  } catch {
    /* brskalnik brez govora */
  }
}

export function speakFact(dino) {
  const fact = dino?.fact?.[lang()] || dino?.fact?.sl;
  if (!fact) return;
  speakText(`${dinoName(dino)}. ${fact}`);
}

/* ══════════════════════════════════════════════════════════════════════════
   Primerjava velikosti
   ══════════════════════════════════════════════════════════════════════════ */

/**
 * Risba: otrok (1,2 m) in žival na ISTEM merilu, na skupni črti tal.
 * Vodoravna črtkana črta pri otrokovi višini pove, kolikokrat ga žival preseže.
 * Velikosti se postavijo šele, ko je element v dokumentu (potrebujemo širino).
 */
export function scalePlot(dino) {
  const GUTTER = 46;
  const GAP = 10;

  const plot = h('div', { class: 'mus-plot mus-scale-plot' });
  const axis = h('div', { class: 'mus-axis', 'aria-hidden': 'true' });
  const guide = h('div', { class: 'mus-guide', 'aria-hidden': 'true' });
  const ground = h('div', { class: 'mus-plot-ground', 'aria-hidden': 'true' });
  const childBox = h('span', { class: 'mus-fig mus-fig--child' }, childSilhouette());
  const dinoBox = h('span', { class: 'mus-fig' }, dinoSilhouette(dino, { fit: 'exact' }));
  const childTick = h('span', {
    class: 'mus-tick mus-tick--child',
    text: `${formatNumber(CHILD_HEIGHT_M)} ${t('museum.unit.m')}`
  });
  const dinoTick = h('span', {
    class: 'mus-tick',
    text: `${formatNumber(dino.heightM)} ${t('museum.unit.m')}`
  });
  plot.append(axis, guide, childBox, dinoBox, childTick, dinoTick, ground);

  const wrap = h(
    'div',
    { class: 'mus-scale' },
    plot,
    h('p', { class: 'mus-scale-legend', text: `${t('museum.fact.length')}: ${lengthText(dino)}` })
  );

  wrap.layout = () => {
    const w = plot.clientWidth - GUTTER;
    const hgt = plot.clientHeight;
    if (w <= 0 || !hgt) return;
    const childW = CHILD_HEIGHT_M * CHILD_ASPECT;
    const aspect = silhouetteAspect(dino);
    const drawnH = dino.lengthM / aspect;
    const worldW = childW + dino.lengthM;
    const worldH = Math.max(CHILD_HEIGHT_M, drawnH, dino.heightM) * 1.1;
    const px = Math.min((w - GAP - 6) / worldW, (hgt - 14) / worldH);

    const cw = Math.max(2, childW * px);
    const ch = CHILD_HEIGHT_M * px;
    childBox.style.width = `${cw}px`;
    childBox.style.height = `${ch}px`;
    childBox.style.left = `${GUTTER + 2}px`;

    const dw = dino.lengthM * px;
    const dh = drawnH * px;
    dinoBox.style.width = `${dw}px`;
    dinoBox.style.height = `${dh}px`;
    dinoBox.style.left = `${GUTTER + 2 + cw + GAP}px`;

    guide.style.bottom = `${ch}px`;
    childTick.style.bottom = `${ch}px`;
    dinoTick.style.bottom = `${Math.min(hgt - 8, dino.heightM * px)}px`;
    // Če se oznaki prekrivata, otrokovo umaknemo — dinozavrova nosi novo informacijo.
    childTick.style.opacity = Math.abs(dino.heightM - CHILD_HEIGHT_M) * px < 14 ? '0' : '1';
  };
  return wrap;
}

/* ══════════════════════════════════════════════════════════════════════════
   Kartica
   ══════════════════════════════════════════════════════════════════════════ */

/** Sprednja stran: silhueta nad muzejsko ploščico. */
export function cardFrontBody(dino, opts = {}) {
  // Okostje ⇄ živa žival: če par ilustracij obstaja, prevzame mesto silhuete.
  // V mreži je kartica premajhna za gesto — tam pokažemo samo okostje.
  const art = mountDinoArt(dino, {
    fallback: dinoSilhouette(dino),
    label: dinoName(dino),
    hold: opts.hold !== false
  });
  return [
    h('span', { class: 'mus-card-sil' }, art),
    h(
      'span',
      { class: 'mus-plate' },
      h('span', { class: 'mus-plate-name', text: dinoName(dino) }),
      h('span', { class: 'mus-plate-sub', text: periodLabel(dino) })
    )
  ];
}

/**
 * Hrbtna stran: dejstva, zanimivost, otroški mostiček in merilo velikosti.
 * Vrne element z metodo `layout()` — pokliči jo, ko je v dokumentu.
 */
export function cardBackBody(dino, opts = {}) {
  const fact = dino.fact?.[lang()] || dino.fact?.sl || '';
  const bench = dino.benchmark?.[lang()] || dino.benchmark?.sl || '';

  const facts = h('div', { class: 'mus-facts' });
  for (const [k, v] of factRows(dino)) {
    facts.append(h('span', { class: 'mus-fact-k', text: k }), h('span', { class: 'mus-fact-v', text: v }));
  }

  const head = h(
    'div',
    { class: 'mus-back-head' },
    h(
      'div',
      {},
      h('h3', { class: 'mus-back-name', text: dinoName(dino) }),
      h('p', { class: 'mus-back-latin', text: dino.latin || '' })
    )
  );

  let speakBtn = null;
  if (opts.speak !== false && voiceReady()) {
    speakBtn = h('button', {
      class: 'mus-speak',
      type: 'button',
      html: ICON_SPEAKER,
      'aria-label': t('a11y.replayVoice')
    });
    bindTap(speakBtn, () => speakFact(dino));
    head.append(speakBtn);
  }

  const scale = scalePlot(dino);
  const root = h(
    'div',
    { class: 'mus-back-body' },
    head,
    facts,
    h('div', { class: 'mus-sep', 'aria-hidden': 'true' }),
    h('p', { class: 'mus-text', text: fact }),
    bench && h('p', { class: 'mus-bench', text: bench }),
    scale
  );
  root.layout = () => scale.layout();
  return root;
}

/* ══════════════════════════════════════════════════════════════════════════
   Scena
   ══════════════════════════════════════════════════════════════════════════ */

const ORDERS = ['default', 'period', 'diet', 'scale'];
const PERIOD_ORDER = ['triassic', 'jurassic', 'cretaceous'];
const DIET_ORDER = ['herbivore', 'carnivore', 'omnivore', 'piscivore'];

let ctx = null;
let museumArt = null;

function unlockedList() {
  return DINOS.filter((d) => store.isUnlocked(d.id));
}

function buildPlinth(dino, focusId) {
  const unlocked = store.isUnlocked(dino.id);
  const card = h('span', { class: unlocked ? 'mus-card' : 'mus-card mus-card--locked' });

  if (unlocked) {
    card.append(...cardFrontBody(dino, { hold: false }));
  } else {
    card.append(h('span', { class: 'mus-locked-mark', 'aria-hidden': 'true', text: '?' }));
  }

  const btn = h(
    'button',
    {
      class: 'mus-plinth',
      type: 'button',
      dataset: unlocked ? {} : { locked: '' },
      'aria-label': unlocked ? dinoName(dino) : t('museum.locked')
    },
    card,
    h('span', { class: 'mus-plinth-base', 'aria-hidden': 'true' })
  );
  if (unlocked && dino.id === focusId) btn.dataset.arrived = '';

  bindTap(btn, () => {
    sfx('tap');
    if (unlocked) openDetail(dino, card);
    else hideHint();
  });
  return btn;
}

function groupSection(labelText, items, focusId) {
  const grid = h('div', { class: 'mus-grid' });
  items.forEach((d) => grid.append(buildPlinth(d, focusId)));
  return h('section', { class: 'mus-group' }, labelText && h('span', { class: 'mus-group-label', text: labelText }), grid);
}

/** Primerjalna stena: vse najdbe na enem merilu, otrok kot mera v vsaki vrstici. */
function buildWall() {
  const found = unlockedList().slice().sort((a, b) => a.lengthM - b.lengthM);
  const wrap = h('div', { class: 'mus-wall' });

  if (!found.length) {
    wrap.append(h('p', { class: 'mus-wall-note t-body', text: t('museum.emptyBody') }));
    wrap.layout = () => {};
    return wrap;
  }

  const rows = [];
  const maxLength = Math.max(...found.map((d) => d.lengthM), CHILD_HEIGHT_M);

  for (const dino of found) {
    const plot = h('div', { class: 'mus-plot' });
    const ghost = h('span', { class: 'mus-fig mus-fig--ghost' }, childSilhouette());
    const fig = h('span', { class: 'mus-fig' }, dinoSilhouette(dino, { fit: 'exact' }));
    plot.append(ghost, fig, h('span', { class: 'mus-plot-ground', 'aria-hidden': 'true' }));

    const row = h(
      'button',
      { class: 'mus-wall-row', type: 'button', 'aria-label': `${dinoName(dino)}, ${lengthText(dino)}` },
      plot,
      h(
        'span',
        { class: 'mus-wall-meta' },
        h('span', { class: 'mus-wall-name', text: dinoName(dino) }),
        h('br'),
        h('span', { class: 'mus-wall-size', text: lengthText(dino) })
      )
    );
    bindTap(row, () => {
      sfx('tap');
      openDetail(dino, row);
    });
    rows.push({ dino, plot, ghost, fig, row });
    wrap.append(row);
  }

  wrap.layout = () => {
    const width = rows[0]?.plot.clientWidth || 0;
    if (!width) return;
    const px = width / maxLength;
    const childW = CHILD_HEIGHT_M * CHILD_ASPECT * px;
    const childH = CHILD_HEIGHT_M * px;
    for (const r of rows) {
      const aspect = silhouetteAspect(r.dino);
      const w = r.dino.lengthM * px;
      const hh = w / aspect;
      r.fig.style.width = `${w}px`;
      r.fig.style.height = `${hh}px`;
      r.fig.style.left = `${childW + 8}px`;
      r.ghost.style.width = `${Math.max(2, childW)}px`;
      r.ghost.style.height = `${childH}px`;
      r.ghost.style.left = '0px';
      r.plot.style.height = `${Math.max(childH, hh) + 6}px`;
    }
  };
  return wrap;
}

function buildBody(order, focusId) {
  if (order === 'scale') return buildWall();

  const wrap = h('div', {});
  if (order === 'period') {
    for (const p of PERIOD_ORDER) {
      const items = DINOS.filter((d) => d.period === p);
      if (items.length) wrap.append(groupSection(t(`museum.period.${p}`), items, focusId));
    }
  } else if (order === 'diet') {
    for (const dt of DIET_ORDER) {
      const items = DINOS.filter((d) => d.diet === dt);
      if (items.length) wrap.append(groupSection(t(`museum.diet.${dt}`), items, focusId));
    }
  } else {
    wrap.append(groupSection(null, DINOS, focusId));
  }
  wrap.layout = () => {};
  return wrap;
}

function renderBody() {
  if (!ctx) return;
  const body = buildBody(ctx.order, ctx.focusId);
  ctx.body = body;
  ctx.dom.list.replaceChildren(body);
  requestAnimationFrame(() => {
    try {
      body.layout?.();
    } catch (e) {
      console.warn('museum: postavitev merila', e);
    }
    focusArrival();
  });
}

function focusArrival() {
  if (!ctx || !ctx.focusId) return;
  const node = ctx.dom.list.querySelector('[data-arrived]');
  ctx.focusId = null;
  if (!node) return;
  const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  try {
    node.scrollIntoView({ block: 'center', behavior: reduce ? 'auto' : 'smooth' });
  } catch {
    node.scrollIntoView(false);
  }
}

function hideHint() {
  if (ctx?.dom.hint) ctx.dom.hint.dataset.hidden = '';
}

/* ── Podrobnost ──────────────────────────────────────────────────────────── */

function openDetail(dino, sourceEl) {
  if (!ctx || ctx.detail) return;
  hideHint();

  const front = h('div', { class: 'mus-face mus-face--front' }, ...cardFrontBody(dino));
  const back = h('div', { class: 'mus-face mus-face--back' });
  const backBody = cardBackBody(dino);
  back.append(backBody);

  const flip = h('div', { class: 'mus-flip', dataset: { face: 'front' } }, front, back);
  const card = h('div', { class: 'mus-detail-card' }, flip);
  const close = h('button', {
    class: 'mus-close',
    type: 'button',
    html: ICON_CLOSE,
    'aria-label': t('a11y.close')
  });
  const scrim = h('div', { class: 'mus-detail', role: 'dialog', 'aria-label': dinoName(dino) }, card, close);

  const overlay = document.getElementById('overlay') || document.body;
  overlay.append(scrim);

  // Približevanje: kartica začne natanko tam, kjer je otrok tapnil.
  const from = sourceEl.getBoundingClientRect();
  const to = card.getBoundingClientRect();
  if (to.width > 0 && from.width > 0) {
    const s = Math.max(0.2, Math.min(1, from.width / to.width));
    const dx = from.left + from.width / 2 - (to.left + to.width / 2);
    const dy = from.top + from.height / 2 - (to.top + to.height / 2);
    card.style.transform = `translate3d(${dx}px, ${dy}px, 0) scale(${s})`;
  }

  requestAnimationFrame(() => {
    scrim.dataset.open = '';
    card.style.transform = '';
  });

  const flipTo = (face) => {
    flip.dataset.face = face;
    if (face === 'back') {
      requestAnimationFrame(() => backBody.layout?.());
      ctx.speakTimer = window.setTimeout(() => speakFact(dino), 420);
    } else {
      stopSpeech();
    }
  };

  // Kartica se NE obrne sama: sprednja stran je žival (drži = oživi), obrat na
  // dejstva je otrokova odločitev — tap kjerkoli razen na sami ilustraciji.

  const unbindCard = bindTap(card, () => {
    window.clearTimeout(ctx.flipTimer);
    flipTo(flip.dataset.face === 'back' ? 'front' : 'back');
  });
  const unbindClose = bindTap(close, () => closeDetail());
  const unbindScrim = bindTap(scrim, (e) => {
    if (e.target === scrim) closeDetail();
  });

  ctx.detail = {
    scrim,
    card,
    from,
    destroy() {
      unbindCard();
      unbindClose();
      unbindScrim();
      scrim.remove();
    }
  };
}

function closeDetail() {
  if (!ctx?.detail) return;
  const { scrim, card, from, destroy } = ctx.detail;
  ctx.detail = null;
  window.clearTimeout(ctx.flipTimer);
  window.clearTimeout(ctx.speakTimer);
  stopSpeech();

  const to = card.getBoundingClientRect();
  if (to.width > 0 && from.width > 0) {
    const s = Math.max(0.2, Math.min(1, from.width / to.width));
    const dx = from.left + from.width / 2 - (to.left + to.width / 2);
    const dy = from.top + from.height / 2 - (to.top + to.height / 2);
    card.style.transform = `translate3d(${dx}px, ${dy}px, 0) scale(${s})`;
  }
  delete scrim.dataset.open;
  window.setTimeout(destroy, 420);
}

/* ── Ozadje in parallax ──────────────────────────────────────────────────── */

function buildHall() {
  const hall = h(
    'div',
    { class: 'mus-hall', 'aria-hidden': 'true' },
    h('div', { class: 'mus-layer mus-layer--sky', style: '--depth:.10' }, h('i')),
    h('div', { class: 'mus-layer mus-layer--far', style: '--depth:.26' }, h('i')),
    h('div', { class: 'mus-layer mus-layer--near', style: '--depth:.48' }, h('i'))
  );
  // Prah v snopu svetlobe — sedem delcev je dovolj, da zrak ni mrtev.
  for (let i = 0; i < 7; i++) {
    hall.append(
      h('span', {
        class: 'mus-mote',
        style: `left:${8 + i * 13}%; top:${52 + ((i * 7) % 26)}%; animation-delay:${-i * 2.7}s`
      })
    );
  }
  hall.append(h('div', { class: 'mus-vig' }));
  return hall;
}

/** Parallax: če obstaja skupni modul, ga uporabimo; sicer vežemo na drsenje. */
async function attachParallax(hall, scroller) {
  try {
    const mod = await import('../app/parallax.js');
    const fn = mod.attach || mod.mount || mod.init;
    if (typeof fn === 'function') {
      const handle = fn(hall, { scroller });
      if (handle) return () => handle.destroy?.();
    }
  } catch {
    /* modula ni — nadaljujemo z lastnim, enako tihim gibanjem */
  }
  let raf = 0;
  const apply = () => {
    raf = 0;
    hall.style.setProperty('--scroll', String(scroller.scrollTop));
  };
  const onScroll = () => {
    if (!raf) raf = requestAnimationFrame(apply);
  };
  scroller.addEventListener('scroll', onScroll, { passive: true });
  return () => {
    if (raf) cancelAnimationFrame(raf);
    scroller.removeEventListener('scroll', onScroll);
  };
}

/* ── Življenjski cikel ───────────────────────────────────────────────────── */

export const scene = {
  id: 'museum',
  backdrop: 'scene-museum',
  ambient: 'museum',

  async enter(el, params = {}) {
    injectMuseumStyle();
    // Naslikana dvorana pride pod vsebino; brez slike ostane CSS gradient.
    const sceneLayer = document.getElementById('scene-layer');
    if (sceneLayer) museumArt = mountBackdrop(sceneLayer, scene.backdrop);
    await ensureAudio();
    await loadTts();
    if (!voicesChecked) refreshVoices();
    try {
      window.speechSynthesis?.addEventListener?.('voiceschanged', refreshVoices);
    } catch {
      /* brskalnik brez govora */
    }

    const hall = buildHall();

    const back = h('button', {
      class: 'btn btn--quiet mus-icon-btn',
      type: 'button',
      html: ICON_BACK,
      'aria-label': t('a11y.back')
    });
    bindTap(back, () => {
      sfx('tap');
      Promise.resolve(go('home')).catch((e) => console.warn('museum: prehod v tabor', e));
    });

    const total = DINOS.length;
    const found = unlockedList().length;
    const count = h('p', { class: 'mus-count', text: t('museum.count', { a: found, b: total }) });

    const head = h(
      'header',
      { class: 'mus-head' },
      back,
      h(
        'div',
        { class: 'mus-title-block' },
        h('h1', { class: 't-title', text: t('museum.title') }),
        count
      ),
      h('span', { 'aria-hidden': 'true' })
    );

    const chipDefs = [
      { key: 'period', label: t('museum.fact.period') },
      { key: 'diet', label: t('museum.fact.diet') },
      { key: 'scale', label: t('museum.fact.length') }
    ];
    const chips = h('div', { class: 'mus-chips', role: 'group' });
    const chipNodes = [];
    for (const def of chipDefs) {
      const chip = h('button', {
        class: 'btn mus-chip',
        type: 'button',
        text: def.label,
        'aria-pressed': 'false'
      });
      bindTap(chip, () => {
        sfx('tap');
        ctx.order = ctx.order === def.key ? 'default' : def.key;
        syncChips();
        renderBody();
      });
      chipNodes.push({ key: def.key, node: chip });
      chips.append(chip);
    }

    const list = h('div', { class: 'mus-scroll' });

    const hint = h('p', {
      class: 'mus-foot-hint',
      text: found ? t('museum.tapCard') : t('museum.empty')
    });
    const foot = h('footer', { class: 'mus-foot' }, hint);

    // Prazna dvorana dobi eno mirno poved nad vitrinami; vse ostalo ostane vidno.
    const note = found
      ? h('span', { 'aria-hidden': 'true' })
      : h('div', { class: 'mus-empty' }, h('p', { class: 't-body', text: t('museum.emptyBody') }));

    const content = h('div', { class: 'mus-body' }, chips, note, list);

    el.append(hall, head, content, foot);

    ctx = {
      el,
      dom: { list, hint, count },
      order: ORDERS.includes(params.order) ? params.order : 'default',
      focusId: params.focus && store.isUnlocked(params.focus) ? params.focus : null,
      chipNodes,
      detail: null,
      flipTimer: 0,
      speakTimer: 0,
      detachParallax: null,
      onResize: null
    };

    syncChips();
    renderBody();

    ctx.detachParallax = await attachParallax(hall, list);

    ctx.onResize = () => {
      try {
        ctx?.body?.layout?.();
      } catch (e) {
        console.warn('museum: ponovna postavitev', e);
      }
    };
    window.addEventListener('resize', ctx.onResize, { passive: true });
  },

  exit() {
    try { museumArt?.destroy?.(); } catch (e) { console.warn('backdrop destroy', e); }
    museumArt = null;
    if (!ctx) return;
    window.clearTimeout(ctx.flipTimer);
    window.clearTimeout(ctx.speakTimer);
    stopSpeech();
    ctx.detail?.destroy();
    ctx.detachParallax?.();
    if (ctx.onResize) window.removeEventListener('resize', ctx.onResize);
    try {
      window.speechSynthesis?.removeEventListener?.('voiceschanged', refreshVoices);
    } catch {
      /* brskalnik brez govora */
    }
    ctx = null;
  },

  onVisibility(visible) {
    if (!visible) stopSpeech();
  }
};

function syncChips() {
  if (!ctx) return;
  for (const { key, node } of ctx.chipNodes) {
    const on = ctx.order === key;
    if (on) node.dataset.on = '';
    else delete node.dataset.on;
    node.setAttribute('aria-pressed', on ? 'true' : 'false');
  }
}

/** Uporabno za dev strani: odpri podrobnost brez tapa. */
export function openDinoDetail(dinoId) {
  const dino = getDino(dinoId);
  const node = ctx?.dom.list.querySelector('.mus-plinth');
  if (dino && node) openDetail(dino, node);
}
