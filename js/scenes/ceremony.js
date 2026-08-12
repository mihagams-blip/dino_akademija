/**
 * Izkopna slovesnost — edina prava nagrada v celi igri.
 *
 * Prizor: pogled se spusti na izkopno polje. Otrok s prstom briše pesek
 * (canvas, `destination-out`) in pod njim se pokaže fosil. Ko je razkritega
 * dovolj, fosil zažari, kartica se dvigne v svetlobni snop in odleti v muzej.
 *
 * Načela:
 *  - Nagrada je bila zapisana PRED slovesnostjo (`store.pendingCeremony`);
 *    `store.clearCeremony()` pokličemo šele, ko kartica pristane.
 *  - Otrok ne sme obtičati: po ~8 s brez dotika pesek odpihne samodejno.
 *  - Časovniki se ob `visibilitychange` PAVZIRAJO, ne izgubijo.
 *  - Od drugega odklepa naprej je na voljo tih preskok brisanja.
 *  - Nič konfetov, nič fanfar. Slovesnost je mirna, filmska, zaslužena.
 *
 * Slike (assets/img/) še ne obstajajo: pesek je proceduralno naslikan na canvas,
 * fosil in kartica sta inline SVG silhueti iz `museum.js`.
 */

import * as store from '../engine/store.js';
import { go } from '../app/scene-manager.js';
import { mountBackdrop, probeImage } from '../app/art.js';
import { mountDinoArt } from './dino-art.js';
import { t } from '../content/i18n.js';
import { getDino } from '../content/dinos.js';
import { mulberry32 } from '../engine/rng.js';
import {
  injectMuseumStyle,
  h,
  svgNode,
  hash32,
  tokenRgb,
  mixRgb,
  rgba,
  bindTap,
  sfx,
  ensureAudio,
  dinoSilhouette,
  dinoName,
  cardBackBody,
  stopSpeech
} from './museum.js';

/* ══════════════════════════════════════════════════════════════════════════
   Slog
   ══════════════════════════════════════════════════════════════════════════ */

const STYLE_ID = 'da-style-ceremony';

const CSS = `
.cer-pit { z-index: 0; }
/* Pod peskom ni črnina, ampak zbita vlažna prst — izkop mora izgledati kopan. */
.cer-depth {
  position: absolute;
  inset: 0;
  background:
    radial-gradient(70% 40% at 50% 47%,
      color-mix(in srgb, var(--lantern-700) 58%, var(--night-800)),
      color-mix(in srgb, var(--lantern-700) 26%, var(--night-900)) 68%,
      var(--night-900) 100%),
    linear-gradient(180deg, var(--night-900) 0%, var(--night-800) 40%, var(--night-900) 100%);
}
/* Robovi jame: dve mehki senci, ki dasta globino brez ene same ilustracije. */
.cer-depth::after {
  content: "";
  position: absolute;
  inset: 0;
  background:
    radial-gradient(120% 40% at 50% 0%, color-mix(in srgb, var(--night-900) 88%, transparent), transparent 62%),
    radial-gradient(120% 44% at 50% 100%, color-mix(in srgb, var(--night-900) 92%, transparent), transparent 60%);
}

.cer-fossil {
  position: absolute;
  left: 9%;
  right: 9%;
  top: 50%;
  transform: translate3d(0, -50%, 0);
  /* Zakopana kost je prašna, ne bela — sicer izgleda kot nalepka na temi. */
  color: color-mix(in srgb, var(--bone-100) 58%, var(--lantern-700));
  transition: transform var(--dur-ceremony) var(--ease-ui);
}
.cer-fossil[data-lit] { color: var(--bone-50); }
.cer-fossil svg { width: 100%; height: auto; display: block; }
.cer-fossil-img { width: 100%; height: auto; display: block; }
/* Naslikano okostje ima lastno svetlobo — barvanje prek color bi ga umazalo. */
.cer-fossil[data-painted] { color: inherit; }
.cer-fossil[data-painted] .cer-fossil-img {
  filter: brightness(calc(0.72 + var(--reveal, 0) * 0.28));
  transition: filter var(--dur-ui) var(--ease-ui);
}
.cer-fossil-glow {
  position: absolute;
  inset: -26% -14%;
  border-radius: var(--r-pill);
  background: radial-gradient(60% 60% at 50% 50%, color-mix(in srgb, var(--lantern-400) 62%, transparent), transparent 72%);
  opacity: calc(var(--reveal, 0) * 0.42);
  transition: opacity var(--dur-ui) var(--ease-ui);
}
.cer-fossil-cracks {
  stroke: color-mix(in srgb, var(--night-900) 62%, transparent);
  stroke-width: 2.2;
  fill: none;
}
.cer-fossil[data-lit] { transform: translate3d(0, -50%, 0) scale(1.03); }
.cer-fossil[data-lit] .cer-fossil-glow {
  opacity: 1;
  transition: opacity var(--dur-ceremony) var(--ease-ui);
}

.cer-sand {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  display: block;
  pointer-events: auto;
  touch-action: none;
  opacity: 1;
  transition: opacity var(--dur-ceremony) var(--ease-ui);
}
.cer-sand[data-gone] { opacity: 0; pointer-events: none; }
.cer-sand[data-quick] { transition-duration: var(--dur-ui); }

/* Svetilka sledi prstu — samo transform, brez sence. */
.cer-lantern {
  position: absolute;
  top: 0;
  left: 0;
  width: 340px;
  height: 340px;
  margin: -170px 0 0 -170px;
  border-radius: var(--r-pill);
  background: radial-gradient(50% 50% at 50% 50%, color-mix(in srgb, var(--lantern-300) 26%, transparent), transparent 70%);
  opacity: 0;
  transform: translate3d(50vw, 46vh, 0);
  transition: opacity var(--dur-ui) var(--ease-ui);
  mix-blend-mode: screen;
}
.cer-lantern[data-on] { opacity: 1; }

.cer-vig {
  position: absolute;
  inset: 0;
  background: radial-gradient(116% 80% at 50% 46%, transparent 36%, color-mix(in srgb, var(--night-900) 88%, transparent) 100%);
}
.cer-scrim {
  position: absolute;
  inset: 0 0 auto 0;
  height: 34%;
  background: linear-gradient(180deg, color-mix(in srgb, var(--night-900) 88%, transparent), transparent);
}
.cer-scrim--foot {
  inset: auto 0 0 0;
  height: 26%;
  background: linear-gradient(0deg, color-mix(in srgb, var(--night-900) 88%, transparent), transparent);
}

/* Snop svetlobe, v katerega se dvigne kartica. */
.cer-beam {
  position: absolute;
  left: 50%;
  top: -6%;
  width: min(120%, 520px);
  height: 116%;
  margin-left: min(-60%, -260px);
  background: linear-gradient(180deg, color-mix(in srgb, var(--lantern-400) 30%, transparent), transparent 78%);
  -webkit-clip-path: polygon(34% 0, 66% 0, 100% 100%, 0 100%);
          clip-path: polygon(34% 0, 66% 0, 100% 100%, 0 100%);
  opacity: 0;
  transition: opacity var(--dur-ceremony) var(--ease-ui);
}
.cer-beam[data-on] { opacity: 1; }

/* ── Besedilo ─────────────────────────────────────────────────────────── */
.cer-head {
  position: relative;
  z-index: 2;
  text-align: center;
  pointer-events: none;
}
.cer-kicker {
  font-size: var(--fs-small);
  font-weight: 600;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: color-mix(in srgb, var(--lantern-400) 82%, transparent);
}
.cer-lead {
  margin-top: var(--sp-1);
  font-size: var(--fs-title);
  font-weight: 600;
  color: var(--bone-50);
}
.cer-hint {
  margin-top: var(--sp-1);
  font-size: var(--fs-small);
  color: color-mix(in srgb, var(--bone-50) 62%, transparent);
  transition: opacity var(--dur-ui) var(--ease-ui);
}
.cer-hint[data-hidden] { opacity: 0; }

.cer-stage {
  position: relative;
  z-index: 2;
  min-height: 0;
  display: grid;
  place-items: center;
  pointer-events: none;
}

/* ── Kartica ──────────────────────────────────────────────────────────── */
.cer-card {
  position: relative;
  width: min(100%, 380px);
  max-height: 100%;
  display: grid;
  grid-template-rows: auto minmax(0, 1fr);
  border-radius: var(--r-lg);
  overflow: hidden;
  pointer-events: auto;
  background: linear-gradient(180deg, var(--bone-50), var(--bone-100));
  box-shadow: var(--sh-float), inset 0 0 0 1px color-mix(in srgb, var(--bone-300) 70%, transparent);
  opacity: 0;
  transition:
    transform var(--dur-ceremony) var(--ease-enter),
    opacity var(--dur-ceremony) var(--ease-ui);
}
.cer-card[data-in] { opacity: 1; transform: none; }
.cer-card[data-fly] {
  opacity: 0;
  transform: translate3d(0, -34vh, 0) scale(0.72);
  transition:
    transform var(--dur-scene) var(--ease-scene),
    opacity var(--dur-scene) var(--ease-ui);
}
.cer-card-top {
  position: relative;
  height: 132px;
  display: grid;
  place-items: end center;
  padding: var(--sp-3) var(--sp-4) var(--sp-2);
  color: color-mix(in srgb, var(--lantern-300) 92%, transparent);
  background:
    radial-gradient(88% 66% at 50% 6%, color-mix(in srgb, var(--lantern-500) 26%, transparent), transparent 72%),
    linear-gradient(180deg, var(--night-700), var(--night-800));
}
.cer-card-top svg { width: 100%; height: 100%; display: block; }
.cer-card-top > .da-morph { place-self: stretch; }
.cer-card-body {
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
  -webkit-overflow-scrolling: touch;
  padding: var(--sp-4) var(--sp-4) var(--sp-5);
}

/* ── Noga ─────────────────────────────────────────────────────────────── */
.cer-foot {
  position: relative;
  z-index: 2;
  display: flex;
  gap: var(--sp-3);
  align-items: center;
  justify-content: center;
  padding-top: var(--sp-3);
  min-height: var(--tap);
  pointer-events: none;
}
.cer-foot > * { pointer-events: auto; }
.cer-foot .btn { flex: 1 1 0; max-width: 220px; }
.cer-foot .cer-skip {
  margin-left: auto;
  padding-inline: var(--sp-4);
  flex: 0 0 auto;
}
.cer-said {
  font-size: var(--fs-small);
  color: color-mix(in srgb, var(--lantern-300) 80%, transparent);
  opacity: 0;
  transition: opacity var(--dur-ui) var(--ease-ui);
}
.cer-said[data-on] { opacity: 1; }

@media (prefers-reduced-motion: reduce) {
  .cer-lantern { display: none; }
  .cer-fossil[data-lit] { transform: translate3d(0, -50%, 0); }
}
`;

function injectStyle() {
  if (document.getElementById(STYLE_ID)) return;
  const node = document.createElement('style');
  node.id = STYLE_ID;
  node.textContent = CSS;
  document.head.append(node);
}

/* ══════════════════════════════════════════════════════════════════════════
   Časovnik, ki preživi odhod v ozadje
   ══════════════════════════════════════════════════════════════════════════ */

function pausableTimer(ms, fn) {
  let remaining = ms;
  let startedAt = 0;
  let id = 0;
  let dead = false;

  const start = () => {
    if (dead || id) return;
    startedAt = performance.now();
    id = window.setTimeout(() => {
      id = 0;
      dead = true;
      fn();
    }, remaining);
  };
  const pause = () => {
    if (!id) return;
    window.clearTimeout(id);
    id = 0;
    remaining = Math.max(0, remaining - (performance.now() - startedAt));
  };
  const reset = (next) => {
    if (dead) return;
    pause();
    remaining = next == null ? ms : next;
    start();
  };
  const stop = () => {
    pause();
    dead = true;
  };
  start();
  return { start, pause, reset, stop, get done() { return dead; } };
}

/* ══════════════════════════════════════════════════════════════════════════
   Fosil
   ══════════════════════════════════════════════════════════════════════════ */

/**
 * Fosil = silhueta arhetipa v barvi kosti + nekaj razpok, ki jo razdelijo na
 * kosti. Razpoke so semenjene z id-jem, zato je vsak fosil svoj, a vedno isti.
 */
function fossilNode(dino) {
  const sil = dinoSilhouette(dino);
  const vb = (sil.getAttribute('viewBox') || '0 0 240 120').split(/\s+/).map(Number);
  const [vx, vy, vw, vh] = vb;
  const rng = mulberry32(hash32(dino.id));
  const clipId = `cer-clip-${hash32(dino.id).toString(36)}`;

  const parts = sil.innerHTML;
  const lines = [];
  const count = 7 + Math.floor(rng() * 4);
  for (let i = 0; i < count; i++) {
    const x = vx + vw * ((i + 0.5 + (rng() - 0.5) * 0.5) / count);
    const slant = (rng() - 0.5) * vw * 0.05;
    lines.push(`<path d="M${x.toFixed(1)} ${vy - 2} L${(x + slant).toFixed(1)} ${(vy + vh + 2).toFixed(1)}"/>`);
  }

  const svg = svgNode(
    `<svg viewBox="${vb.join(' ')}" preserveAspectRatio="xMidYMax meet" fill="currentColor" aria-hidden="true">` +
      `<defs><clipPath id="${clipId}">${parts}</clipPath></defs>` +
      `<g>${parts}</g>` +
      `<g class="cer-fossil-cracks" clip-path="url(#${clipId})">${lines.join('')}</g>` +
      `</svg>`
  );

  const node = h(
    'div',
    { class: 'cer-fossil', role: 'img', 'aria-label': dinoName(dino) },
    h('span', { class: 'cer-fossil-glow', 'aria-hidden': 'true' }),
    svg
  );

  // Naslikano okostje prevzame mesto silhuete, brž ko se naloži. Isto sliko
  // otrok kasneje vidi v muzeju, zato je razkritje in kartica ista žival.
  probeImage(`assets/img/fossils/${dino.id}.webp`).then((img) => {
    if (!img) return;
    const el = document.createElement('img');
    el.className = 'cer-fossil-img';
    el.src = img.src;
    el.alt = '';
    el.draggable = false;
    svg.replaceWith(el);
    node.dataset.painted = '';
  });

  return node;
}

/* ══════════════════════════════════════════════════════════════════════════
   Pesek
   ══════════════════════════════════════════════════════════════════════════ */

const BRUSH_R = 46;      // polmer prsta v CSS px — radodaren, otrok ne cilja
const REVEAL_GOAL = 0.7; // koliko fosila mora biti odkritega
const IDLE_MS = 8000;    // po tolikšnem miru pesek odpihne samo
const GRID_X = 20;
const GRID_Y = 14;

let ctx = null;

/**
 * Naslikan pesek: sliko narišemo v načinu "cover" (brez tlakovanja, ker šiv na
 * teksturi ni preverjen), nato čeznjo pomnožimo bazen svetilke.
 */
function paintSandTexture(img, w, hh) {
  const { c2d } = ctx;
  c2d.setTransform(ctx.dpr, 0, 0, ctx.dpr, 0, 0);
  c2d.globalCompositeOperation = 'source-over';
  c2d.clearRect(0, 0, w, hh);

  const scale = Math.max(w / img.naturalWidth, hh / img.naturalHeight);
  const dw = img.naturalWidth * scale;
  const dh = img.naturalHeight * scale;
  c2d.drawImage(img, (w - dw) / 2, (hh - dh) / 2, dw, dh);

  // Svetilka: sredina topla in svetla, robovi potonejo v noč.
  const g = c2d.createRadialGradient(w * 0.5, hh * 0.4, 8, w * 0.5, hh * 0.46, Math.max(w, hh) * 0.86);
  g.addColorStop(0, 'rgba(255, 226, 168, 1)');
  g.addColorStop(0.44, 'rgba(196, 158, 104, 1)');
  g.addColorStop(1, 'rgba(28, 40, 54, 1)');
  c2d.globalCompositeOperation = 'multiply';
  c2d.fillStyle = g;
  c2d.fillRect(0, 0, w, hh);
  c2d.globalCompositeOperation = 'source-over';
}

function paintSand() {
  if (!ctx) return;
  const { canvas, c2d } = ctx;
  const w = ctx.cssW;
  const hh = ctx.cssH;
  if (!w || !hh) return;

  // Naslikana tekstura, če je na voljo; proceduralni pesek ostane kot rezerva.
  if (ctx.sandImg) {
    paintSandTexture(ctx.sandImg, w, hh);
    return;
  }

  const rng = mulberry32(ctx.seed);
  const deep = tokenRgb('--night-900', '#08111b');
  const cool = tokenRgb('--night-700', '#16293d');
  const warm = tokenRgb('--lantern-700', '#c98a22');
  const bright = tokenRgb('--lantern-400', '#ffd37e');
  const base = mixRgb(cool, warm, 0.54);
  const lit = mixRgb(base, bright, 0.44);
  const dark = mixRgb(base, deep, 0.66);

  c2d.setTransform(ctx.dpr, 0, 0, ctx.dpr, 0, 0);
  c2d.globalCompositeOperation = 'source-over';
  c2d.clearRect(0, 0, w, hh);

  // Bazen svetilke: topel v sredini, hladen proti robovom.
  const g = c2d.createRadialGradient(w * 0.5, hh * 0.4, 8, w * 0.5, hh * 0.46, Math.max(w, hh) * 0.82);
  g.addColorStop(0, rgba(lit, 1));
  g.addColorStop(0.42, rgba(base, 1));
  g.addColorStop(1, rgba(mixRgb(base, deep, 0.82), 1));
  c2d.fillStyle = g;
  c2d.fillRect(0, 0, w, hh);

  // Sipine: mehki pasovi, ki dajo pesku smer.
  for (let i = 0; i < 11; i++) {
    const y = (hh * (i + 0.4)) / 11;
    const amp = 8 + rng() * 22;
    c2d.beginPath();
    c2d.moveTo(-10, y);
    c2d.bezierCurveTo(w * 0.3, y - amp, w * 0.7, y + amp, w + 10, y - amp * 0.4);
    c2d.lineTo(w + 10, y + 26);
    c2d.bezierCurveTo(w * 0.7, y + amp + 26, w * 0.3, y - amp + 26, -10, y + 26);
    c2d.closePath();
    c2d.fillStyle = rgba(i % 2 ? lit : dark, 0.055);
    c2d.fill();
  }

  // Zrno: drobne pike, ki jih posamič ne vidiš, skupaj pa naredijo pesek.
  const grains = Math.min(3400, Math.round((w * hh) / 90));
  for (let i = 0; i < grains; i++) {
    const x = rng() * w;
    const y = rng() * hh;
    const light = rng() > 0.45;
    c2d.fillStyle = rgba(light ? lit : dark, 0.05 + rng() * 0.09);
    c2d.fillRect(x, y, 1.2, 1.2);
  }

  // Kamenčki: nekaj večjih zrn s toplim vrhom in hladno senco.
  for (let i = 0; i < 26; i++) {
    const x = rng() * w;
    const y = rng() * hh;
    const r = 2 + rng() * 4;
    c2d.beginPath();
    c2d.ellipse(x, y, r, r * 0.72, rng() * Math.PI, 0, Math.PI * 2);
    c2d.fillStyle = rgba(dark, 0.3);
    c2d.fill();
    c2d.beginPath();
    c2d.ellipse(x - r * 0.2, y - r * 0.25, r * 0.6, r * 0.4, 0, 0, Math.PI * 2);
    c2d.fillStyle = rgba(lit, 0.22);
    c2d.fill();
  }
  canvas.dataset.painted = '';
}

function resizeCanvas() {
  if (!ctx) return;
  const { canvas } = ctx;
  const rect = canvas.getBoundingClientRect();
  const w = Math.max(1, Math.round(rect.width));
  const hh = Math.max(1, Math.round(rect.height));
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  ctx.cssW = w;
  ctx.cssH = hh;
  ctx.dpr = dpr;
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(hh * dpr);
  paintSand();
  replayStrokes();
  measureFossil();
}

/**
 * Naslikana tekstura peska pride za peto. Dokler je ni, riše proceduralni pesek;
 * ko se naloži, platno enkrat prerišemo. Brisanje se pri tem ne izgubi, ker se
 * poteze hranijo posebej in jih `replayStrokes()` ponovi.
 */
function loadSandTexture() {
  probeImage('assets/img/ui/sand.webp').then((img) => {
    if (!ctx || !img) return;
    ctx.sandImg = img;
    paintSand();
    replayStrokes();
  });
}

/** Odtis prsta: mehak rob, da se pesek ne reže z škarjami. */
function stamp(x, y) {
  const { c2d } = ctx;
  const g = c2d.createRadialGradient(x, y, BRUSH_R * 0.12, x, y, BRUSH_R);
  g.addColorStop(0, 'rgba(0,0,0,1)');
  g.addColorStop(0.78, 'rgba(0,0,0,0.98)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  c2d.globalCompositeOperation = 'destination-out';
  c2d.fillStyle = g;
  c2d.beginPath();
  c2d.arc(x, y, BRUSH_R, 0, Math.PI * 2);
  c2d.fill();
  c2d.globalCompositeOperation = 'source-over';
}

function markCells(x, y, radius) {
  const box = ctx.fossilBox;
  if (!box) return;
  const cw = box.w / GRID_X;
  const ch = box.h / GRID_Y;
  const i0 = Math.max(0, Math.floor((x - radius - box.x) / cw));
  const i1 = Math.min(GRID_X - 1, Math.floor((x + radius - box.x) / cw));
  const j0 = Math.max(0, Math.floor((y - radius - box.y) / ch));
  const j1 = Math.min(GRID_Y - 1, Math.floor((y + radius - box.y) / ch));
  for (let j = j0; j <= j1; j++) {
    for (let i = i0; i <= i1; i++) {
      const cx = box.x + (i + 0.5) * cw;
      const cy = box.y + (j + 0.5) * ch;
      if ((cx - x) ** 2 + (cy - y) ** 2 > radius * radius) continue;
      const k = j * GRID_X + i;
      if (!ctx.cells[k]) {
        ctx.cells[k] = 1;
        ctx.marked++;
      }
    }
  }
}

/** Poteza med dvema točkama — pointermove na iPhonu rad preskoči kos poti. */
function brushSegment(x0, y0, x1, y1, record = true) {
  const dist = Math.hypot(x1 - x0, y1 - y0);
  const steps = Math.max(1, Math.ceil(dist / (BRUSH_R * 0.42)));
  for (let i = 1; i <= steps; i++) {
    const k = i / steps;
    const x = x0 + (x1 - x0) * k;
    const y = y0 + (y1 - y0) * k;
    stamp(x, y);
    markCells(x, y, BRUSH_R * 0.72);
  }
  if (record && ctx.strokes.length < 900) {
    ctx.strokes.push([x0 / ctx.cssW, y0 / ctx.cssH, x1 / ctx.cssW, y1 / ctx.cssH]);
  }
}

function replayStrokes() {
  if (!ctx?.strokes.length) return;
  for (const [a, b, c, d] of ctx.strokes) {
    brushSegment(a * ctx.cssW, b * ctx.cssH, c * ctx.cssW, d * ctx.cssH, false);
  }
}

function measureFossil() {
  if (!ctx?.fossilEl || !ctx.canvas) return;
  const f = ctx.fossilEl.getBoundingClientRect();
  const c = ctx.canvas.getBoundingClientRect();
  if (!f.width || !c.width) return;
  // Malce razširjeno: otrok mora očistiti tudi rob okoli kosti.
  const padX = f.width * 0.04;
  const padY = f.height * 0.1;
  ctx.fossilBox = {
    x: f.left - c.left - padX,
    y: f.top - c.top - padY,
    w: f.width + padX * 2,
    h: f.height + padY * 2
  };
}

function progress() {
  return ctx ? ctx.marked / (GRID_X * GRID_Y) : 0;
}

function afterBrush() {
  if (!ctx || ctx.finished) return;
  const p = progress();
  ctx.fossilEl.style.setProperty('--reveal', p.toFixed(3));
  if (p >= REVEAL_GOAL) finishReveal(false);
}

/* ══════════════════════════════════════════════════════════════════════════
   Vnos
   ══════════════════════════════════════════════════════════════════════════ */

function localPoint(e) {
  const r = ctx.canvas.getBoundingClientRect();
  return { x: e.clientX - r.left, y: e.clientY - r.top };
}

function onDown(e) {
  if (!ctx || ctx.finished) return;
  try {
    // Zajem kazalca: prst sme zdrsniti čez rob canvasa in poteza teče naprej.
    ctx.canvas.setPointerCapture?.(e.pointerId);
  } catch {
    /* kazalec je že končal — brisanje deluje tudi brez zajema */
  }
  const p = localPoint(e);
  ctx.points.set(e.pointerId, p);
  hideHint();
  moveLantern(p);
  brushSegment(p.x, p.y, p.x, p.y);
  digSound();
  afterBrush();
  ctx.idle?.reset();
}

function onMove(e) {
  if (!ctx || ctx.finished) return;
  const prev = ctx.points.get(e.pointerId);
  if (!prev) return;
  const p = localPoint(e);
  ctx.points.set(e.pointerId, p);
  moveLantern(p);
  brushSegment(prev.x, prev.y, p.x, p.y);
  digSound();
  afterBrush();
  ctx.idle?.reset();
}

function onUp(e) {
  if (!ctx) return;
  ctx.points.delete(e.pointerId);
  try {
    ctx.canvas.releasePointerCapture?.(e.pointerId);
  } catch {
    /* kazalec je že sproščen */
  }
  if (!ctx.points.size) ctx.lantern?.removeAttribute('data-on');
}

function moveLantern(p) {
  if (!ctx?.lantern) return;
  ctx.lantern.dataset.on = '';
  ctx.lantern.style.transform = `translate3d(${p.x}px, ${p.y}px, 0)`;
}

/** Zvok kopanja je redek — sicer postane ropot. */
function digSound() {
  const now = performance.now();
  if (now - ctx.lastDig < 260) return;
  ctx.lastDig = now;
  sfx('dig');
}

function hideHint() {
  if (ctx?.hintEl && !('hidden' in ctx.hintEl.dataset)) ctx.hintEl.dataset.hidden = '';
}

/* ══════════════════════════════════════════════════════════════════════════
   Samodejni odpih in razkritje
   ══════════════════════════════════════════════════════════════════════════ */

function autoSweep() {
  if (!ctx || ctx.finished || ctx.sweeping) return;
  ctx.sweeping = true;
  hideHint();
  const box = ctx.fossilBox || { x: 0, y: 0, w: ctx.cssW, h: ctx.cssH };
  const cx = box.x + box.w / 2;
  const cy = box.y + box.h / 2;
  const maxR = Math.hypot(Math.max(cx, ctx.cssW - cx), Math.max(cy, ctx.cssH - cy)) * 1.05;
  const dur = 1100;
  const t0 = performance.now();

  const step = (now) => {
    if (!ctx || ctx.finished) return;
    const k = Math.min(1, (now - t0) / dur);
    const r = maxR * (k * k * (3 - 2 * k));
    const g = ctx.c2d.createRadialGradient(cx, cy, Math.max(0, r - BRUSH_R), cx, cy, r);
    g.addColorStop(0, 'rgba(0,0,0,1)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.c2d.globalCompositeOperation = 'destination-out';
    ctx.c2d.fillStyle = g;
    ctx.c2d.beginPath();
    ctx.c2d.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.c2d.fill();
    ctx.c2d.globalCompositeOperation = 'source-over';
    markCells(cx, cy, Math.max(0, r - BRUSH_R * 0.6));
    ctx.fossilEl.style.setProperty('--reveal', progress().toFixed(3));
    if (k < 1) {
      ctx.raf = requestAnimationFrame(step);
    } else {
      ctx.raf = 0;
      finishReveal(false);
    }
  };
  ctx.raf = requestAnimationFrame(step);
}

function finishReveal(instant) {
  if (!ctx || ctx.finished) return;
  ctx.finished = true;
  ctx.idle?.stop();
  if (ctx.raf) cancelAnimationFrame(ctx.raf);
  ctx.raf = 0;
  ctx.points.clear();

  if (instant) ctx.canvas.dataset.quick = '';
  ctx.canvas.dataset.gone = '';
  ctx.lantern?.removeAttribute('data-on');
  ctx.fossilEl.dataset.lit = '';
  ctx.fossilEl.style.setProperty('--reveal', '1');
  ctx.skipBtn?.remove();
  ctx.skipBtn = null;

  ctx.leadEl.textContent = t('ceremony.revealed');
  sfx('confirm');

  ctx.cardTimer = pausableTimer(instant ? 420 : 900, presentCard);
}

/* ══════════════════════════════════════════════════════════════════════════
   Kartica
   ══════════════════════════════════════════════════════════════════════════ */

function presentCard() {
  if (!ctx || ctx.carded) return;
  ctx.carded = true;

  const dino = ctx.dino;
  const body = cardBackBody(dino);
  const card = h(
    'article',
    { class: 'cer-card' },
    h(
      'div',
      { class: 'cer-card-top', 'aria-hidden': 'true' },
      mountDinoArt(dino, { fallback: dinoSilhouette(dino), label: dinoName(dino), prefer: 'life', hold: false })
    ),
    h('div', { class: 'cer-card-body' }, body)
  );

  ctx.stageEl.replaceChildren(card);
  ctx.beamEl.dataset.on = '';

  // Kartica se dvigne z mesta fosila — isti predmet, ne nov element od nikoder.
  const from = ctx.fossilEl.getBoundingClientRect();
  const to = card.getBoundingClientRect();
  if (from.width && to.width) {
    const s = Math.max(0.3, Math.min(1, from.width / to.width));
    const dx = from.left + from.width / 2 - (to.left + to.width / 2);
    const dy = from.top + from.height / 2 - (to.top + to.height / 2);
    card.style.transform = `translate3d(${dx}px, ${dy}px, 0) scale(${s})`;
  }
  requestAnimationFrame(() => {
    card.dataset.in = '';
    card.style.transform = '';
    requestAnimationFrame(() => body.layout?.());
  });

  ctx.cardEl = card;
  ctx.fossilEl.style.opacity = '0';
  ctx.fossilEl.style.transition = 'opacity var(--dur-ceremony) var(--ease-ui)';

  ctx.kickerEl.textContent = t('ceremony.title');
  ctx.leadEl.textContent = dinoName(dino);

  // Nagrada je odigrana: čakajoča slovesnost se ob naslednjem zagonu ne ponovi.
  store.clearCeremony();

  const keep = h('button', { class: 'btn', type: 'button', text: t('ceremony.keep') });
  const later = h('button', { class: 'btn btn--quiet', type: 'button', text: t('ceremony.later') });
  bindTap(keep, () => leave('museum'));
  bindTap(later, () => leave('home'));
  const said = h('p', { class: 'cer-said', text: t('ceremony.toMuseum') });
  ctx.footEl.replaceChildren(later, keep);
  ctx.saidEl = said;
  ctx.footEl.append(said);
  said.style.display = 'none';
}

function leave(target) {
  if (!ctx || ctx.leaving) return;
  ctx.leaving = true;
  sfx('tap');

  if (target === 'museum' && ctx.saidEl) {
    ctx.footEl.replaceChildren(ctx.saidEl);
    ctx.saidEl.style.display = '';
    requestAnimationFrame(() => ctx?.saidEl && (ctx.saidEl.dataset.on = ''));
  }
  if (ctx.cardEl) ctx.cardEl.dataset.fly = '';
  ctx.beamEl?.removeAttribute('data-on');

  const dinoId = ctx.dino.id;
  ctx.leaveTimer = pausableTimer(460, () => {
    Promise.resolve(go(target, target === 'museum' ? { focus: dinoId } : {})).catch((e) =>
      console.warn('ceremony: prehod', e)
    );
  });
}

/* ══════════════════════════════════════════════════════════════════════════
   Scena
   ══════════════════════════════════════════════════════════════════════════ */

let digArt = null;

export const scene = {
  id: 'ceremony',
  backdrop: 'scene-dig',
  ambient: null,

  async enter(el, params = {}) {
    injectMuseumStyle();
    injectStyle();
    // Naslikano izkopno polje pod jamo; brez slike ostane proceduralni pesek.
    const sceneLayer = document.getElementById('scene-layer');
    if (sceneLayer) digArt = mountBackdrop(sceneLayer, scene.backdrop);
    await ensureAudio();

    const dino = getDino(params.dinoId);
    if (!dino) {
      // Brez veljavne najdbe ni česa slaviti — zapis počistimo in gremo naprej.
      console.warn('ceremony: neznan dinozaver', params.dinoId);
      store.clearCeremony();
      try {
        await go('museum');
      } catch (e) {
        console.warn('ceremony: prehod v muzej', e);
      }
      return;
    }

    const canvas = h('canvas', { class: 'cer-sand', 'aria-hidden': 'true' });
    const fossil = fossilNode(dino);
    const lantern = h('span', { class: 'cer-lantern', 'aria-hidden': 'true' });
    const beam = h('span', { class: 'cer-beam', 'aria-hidden': 'true' });

    const pit = h(
      'div',
      { class: 'cer-pit' },
      h('div', { class: 'cer-depth', 'aria-hidden': 'true' }),
      beam,
      fossil,
      canvas,
      lantern,
      h('div', { class: 'cer-vig', 'aria-hidden': 'true' }),
      h('div', { class: 'cer-scrim', 'aria-hidden': 'true' }),
      h('div', { class: 'cer-scrim cer-scrim--foot', 'aria-hidden': 'true' })
    );
    // Pesek in svetilka morata prejemati dotike, čeprav je jama sicer neodzivna.
    pit.style.pointerEvents = 'none';
    canvas.style.pointerEvents = 'auto';

    const kicker = h('p', { class: 'cer-kicker', text: t('ceremony.title') });
    const lead = h('h1', { class: 'cer-lead', text: t('ceremony.brush') });
    const hint = h('p', { class: 'cer-hint', text: t('ceremony.brushHint') });
    const head = h('header', { class: 'cer-head' }, kicker, lead, hint);

    const stage = h('div', { class: 'cer-stage' });
    const foot = h('footer', { class: 'cer-foot' });

    el.append(pit, head, stage, foot);

    ctx = {
      dino,
      canvas,
      c2d: canvas.getContext('2d'),
      dpr: 1,
      cssW: 0,
      cssH: 0,
      seed: hash32(`${dino.id}:${params.mode || ''}`),
      sandImg: null,
      fossilEl: fossil,
      lantern,
      beamEl: beam,
      stageEl: stage,
      footEl: foot,
      kickerEl: kicker,
      leadEl: lead,
      hintEl: hint,
      cells: new Uint8Array(GRID_X * GRID_Y),
      marked: 0,
      strokes: [],
      points: new Map(),
      fossilBox: null,
      lastDig: 0,
      raf: 0,
      finished: false,
      sweeping: false,
      carded: false,
      leaving: false,
      idle: null,
      cardTimer: null,
      leaveTimer: null,
      skipBtn: null,
      onResize: null
    };

    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerup', onUp);
    canvas.addEventListener('pointercancel', onUp);

    // Prvi izris počaka na postavitev, sicer canvas še nima velikosti.
    requestAnimationFrame(() => {
      if (ctx) {
        resizeCanvas();
        loadSandTexture();
      }
    });

    ctx.onResize = () => {
      if (ctx && !ctx.finished) resizeCanvas();
    };
    window.addEventListener('resize', ctx.onResize, { passive: true });

    // Preskok brisanja je na voljo šele od druge najdbe naprej — prvič naj otrok
    // doživi celoten izkop. Nagrada je ob vstopu že v zbirki, zato šteje >= 2.
    const canSkip = store.get().collection.length >= 2 || params.replay === true;
    if (canSkip) {
      const skip = h('button', {
        class: 'btn btn--quiet cer-skip',
        type: 'button',
        text: t('common.continue')
      });
      bindTap(skip, () => {
        sfx('tap');
        finishReveal(true);
      });
      ctx.skipBtn = skip;
      foot.append(skip);
    }

    ctx.idle = pausableTimer(IDLE_MS, autoSweep);
  },

  exit() {
    try { digArt?.destroy?.(); } catch (e) { console.warn('backdrop destroy', e); }
    digArt = null;
    if (!ctx) return;
    ctx.idle?.stop();
    ctx.cardTimer?.stop();
    ctx.leaveTimer?.stop();
    if (ctx.raf) cancelAnimationFrame(ctx.raf);
    ctx.canvas.removeEventListener('pointerdown', onDown);
    ctx.canvas.removeEventListener('pointermove', onMove);
    ctx.canvas.removeEventListener('pointerup', onUp);
    ctx.canvas.removeEventListener('pointercancel', onUp);
    if (ctx.onResize) window.removeEventListener('resize', ctx.onResize);
    stopSpeech();
    ctx = null;
  },

  /** Slovesnost se ne sme izgubiti, ker je otrok pogledal domači zaslon. */
  onVisibility(visible) {
    if (!ctx) return;
    if (visible) {
      ctx.idle?.start();
      ctx.cardTimer?.start();
      ctx.leaveTimer?.start();
    } else {
      ctx.idle?.pause();
      ctx.cardTimer?.pause();
      ctx.leaveTimer?.pause();
      ctx.points.clear();
      ctx.lantern?.removeAttribute('data-on');
    }
  }
};
