/**
 * Sledenje glifu s prstom — vnosni gradnik vrste `trace` (CONTRACTS §6).
 *
 *   mount(container, inputSpec, { onAnswer, disabled })
 *     -> { destroy(), setDisabled(b), highlight(value) }
 *
 * Zakaj: otrok, ki črko OBRIŠE, si jo zapomni z roko. Motorična sled je edini
 * zanesljiv popravek za zamenjave b/d — zato je vrstni red potez vsiljen (b se
 * začne s palico, d s krogcem), a **ohlapno**: zgrešena poteza se tiho vrne na
 * začetek, brez kazni, brez rdeče, brez zvoka. Naloga ni "ne zgreši", ampak
 * "ponovi gib, dokler ni gladek".
 *
 * Načela izvedbe:
 *  - Pointer dogodki po `pointerId` s `setPointerCapture`; nič `click`, nič
 *    `touch*`, nič `<input>` — nativna tipkovnica se ne odpre.
 *  - Koridor je velikodušen (12 % širine glifa), viden žleb pa ožji, tako da
 *    otrok "zadene" tudi, ko je videti, da je zunaj.
 *  - Vse barve, trajanja in pisave pridejo iz `css/tokens.css`; prosojnost gre
 *    prek `globalAlpha`, da v datoteki ni niti ene trde barve.
 *  - Risba je na enem samem canvasu; zanka rAF teče SAMO, dokler se kaj
 *    premika, in se sama ustavi (baterija, 60 fps).
 *  - Zlati prah za prstom je TAKTILEN odziv, ne nagrada: brez pokanja, brez
 *    fanfar. Ob dokončanju se črka le umiri v zlato.
 */

import { t, formatNumber } from '../content/i18n.js';
import { strokesFor } from '../content/strokes.js';
import { mulberry32 } from './rng.js';

/* ══════════════════════════════════════════════════════════════════════════
   Nastavitve občutka
   ══════════════════════════════════════════════════════════════════════════ */

/** Koridor okoli poti — delež širine glifa. Velikodušno je namerno. */
const TOL = 0.12;
/** Začetna pika je še bolj odpuščajoča: otrok jo mora najti, ne zadeti. */
const START_TOL = 0.17;
/** Kje je prst tako daleč, da očitno ni več na poti. */
const LOST_TOL = TOL * 2.6;
/** Gostota vzorčenja poti (enote glifa). */
const STEP = 0.008;
/** Koliko poti naprej sme prst "skočiti" — prepreči bližnjice čez ovinke. */
const LOOKAHEAD = 0.22;
/** Koliko poti zunaj koridorja prenesemo, preden se poteza umiri nazaj. */
const STRAY_LIMIT = 0.3;
/** Delež poteze, ki že šteje kot dokončana (konice ni treba zadeti). */
const DONE_AT = 0.94;

const WINDOW = Math.round(LOOKAHEAD / STEP);
const MAX_DUST = 90;

/* ══════════════════════════════════════════════════════════════════════════
   Slog — vgnezden, da gradnik deluje tudi v dev straneh
   ══════════════════════════════════════════════════════════════════════════ */

const STYLE_ID = 'da-style-trace-widget';

const CSS = `
.tw {
  display: grid;
  grid-template-rows: minmax(0, 1fr);
  align-self: stretch;
  min-height: 0;
  font-family: var(--font-ui);
  transition: opacity var(--dur-ui) var(--ease-ui);
}
.tw[data-disabled] { opacity: 0.5; }
.tw[data-disabled] .tw-canvas,
.tw[data-disabled] .tw-again { pointer-events: none; }

/* Tablica je kos svetle kosti, na katero otrok riše. */
.tw-tablet {
  position: relative;
  display: grid;
  min-height: 0;
  border-radius: var(--r-lg);
  background: linear-gradient(176deg, var(--bone-50) 45%, var(--bone-100));
  box-shadow: var(--sh-raised), inset 0 0 0 1px color-mix(in srgb, var(--bone-300) 78%, transparent);
  overflow: hidden;
}

.tw-canvas {
  display: block;
  width: 100%;
  height: 100%;
  touch-action: none;
  -webkit-user-select: none;
  user-select: none;
  -webkit-tap-highlight-color: transparent;
}
.tw-canvas:focus-visible { outline: 3px solid var(--lantern-500); outline-offset: -6px; }

/* Napotek utihne, ko se prst prvič dotakne — ni več potreben. */
.tw-cap {
  position: absolute;
  top: var(--sp-3);
  left: var(--sp-5);
  right: var(--sp-5);
  text-align: center;
  font-size: var(--fs-small);
  font-weight: 600;
  letter-spacing: 0.02em;
  color: var(--ink-600);
  pointer-events: none;
  transition: opacity var(--dur-ui) var(--ease-ui);
}
.tw-cap[data-quiet] { opacity: 0; }

/* Ponovni poskus je vedno na voljo — in vedno tih. */
.tw-again {
  -webkit-appearance: none;
  appearance: none;
  position: absolute;
  right: var(--sp-2);
  bottom: var(--sp-2);
  width: var(--tap);
  height: var(--tap);
  border: 0;
  padding: 0;
  display: grid;
  place-items: center;
  border-radius: var(--r-pill);
  background: transparent;
  color: var(--ink-600);
  opacity: 0.42;
  cursor: pointer;
  touch-action: none;
  -webkit-tap-highlight-color: transparent;
  transition: transform var(--dur-enter) var(--ease-enter), opacity var(--dur-ui) var(--ease-ui);
}
.tw-again svg { width: 26px; height: 26px; display: block; }
.tw-again[data-pressed] {
  transform: scale(0.9);
  opacity: 0.85;
  transition-duration: var(--dur-micro);
  transition-timing-function: var(--ease-micro);
}
.tw-again:focus-visible { outline: 3px solid var(--lantern-500); outline-offset: -8px; opacity: 0.85; }

.tw-note {
  display: grid;
  place-items: center;
  padding: var(--sp-5);
  color: var(--ink-600);
  font-size: var(--fs-body);
  text-align: center;
}
`;

let stylesReady = false;

function ensureStyles() {
  if (stylesReady || document.getElementById(STYLE_ID)) {
    stylesReady = true;
    return;
  }
  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = CSS;
  document.head.append(style);
  stylesReady = true;
}

const ICON_AGAIN =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" ' +
  'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
  '<path d="M20 11a8 8 0 1 0-2.1 6.1"/><path d="M20 5v6h-6"/></svg>';

/* ══════════════════════════════════════════════════════════════════════════
   Drobni pomočki
   ══════════════════════════════════════════════════════════════════════════ */

function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value === null || value === undefined || value === false) continue;
    if (key === 'class') el.className = value;
    else if (key === 'text') el.textContent = value;
    else if (key === 'html') el.innerHTML = value;
    else el.setAttribute(key, value === true ? '' : String(value));
  }
  for (const kid of kids) if (kid) el.append(kid);
  return el;
}

/** Barve, pisave in trajanja pridejo IZKLJUČNO iz tokenov. */
function readPalette(el) {
  const cs = getComputedStyle(el);
  const fallback = cs.color;
  const color = (name) => cs.getPropertyValue(name).trim() || fallback;
  const font = (name) => cs.getPropertyValue(name).trim() || 'sans-serif';
  const dur = (name, whenMissing) => {
    const value = parseFloat(cs.getPropertyValue(name));
    return Number.isFinite(value) && value > 0 ? value : whenMissing;
  };
  return {
    ink: color('--ink-900'),
    inkSoft: color('--ink-600'),
    gold: color('--lantern-500'),
    goldSoft: color('--lantern-400'),
    goldPale: color('--lantern-300'),
    night: color('--night-900'),
    fontUi: font('--font-ui'),
    durUi: dur('--dur-ui', 240),
    durEnter: dur('--dur-enter', 380),
    durScene: dur('--dur-scene', 560)
  };
}

/** Enakomerno vzorčenje poti — po tem je iskanje najbližje točke poceni. */
function resample(points, step) {
  const out = [[points[0][0], points[0][1]]];
  let carry = 0;
  for (let i = 1; i < points.length; i += 1) {
    const [x0, y0] = points[i - 1];
    const [x1, y1] = points[i];
    const dx = x1 - x0;
    const dy = y1 - y0;
    const len = Math.hypot(dx, dy);
    if (len < 1e-6) continue;
    let at = step - carry;
    while (at <= len) {
      out.push([x0 + (dx * at) / len, y0 + (dy * at) / len]);
      at += step;
    }
    carry = len - (at - step);
  }
  const last = points[points.length - 1];
  const tail = out[out.length - 1];
  if (Math.hypot(last[0] - tail[0], last[1] - tail[1]) > 1e-6) out.push([last[0], last[1]]);
  return out;
}

function easeOut(x) {
  return 1 - (1 - x) * (1 - x);
}

/* ══════════════════════════════════════════════════════════════════════════
   Gradnik
   ══════════════════════════════════════════════════════════════════════════ */

/**
 * @param {HTMLElement} container gostitelj (scena ga pred klicem izprazni)
 * @param {{kind:string, trace?:object, expected?:any}} inputSpec
 * @param {{onAnswer:(value:any)=>void, disabled?:boolean}} options
 */
export function mount(container, inputSpec, options = {}) {
  const spec = inputSpec && typeof inputSpec === 'object' ? inputSpec : {};
  const onAnswer = typeof options.onAnswer === 'function' ? options.onAnswer : () => {};
  const expected = spec.expected === undefined ? true : spec.expected;

  if (!container || typeof container.append !== 'function') {
    console.warn('trace-widget: manjka vsebnik');
    return { destroy() {}, setDisabled() {}, highlight() {} };
  }

  ensureStyles();

  const traceSpec = spec.trace && typeof spec.trace === 'object' ? spec.trace : {};
  const glyph = String(traceSpec.glyph || traceSpec.letter || spec.glyph || '');
  const data = strokesFor(glyph);

  // Manjkajoči podatki NE smejo zamrzniti runde (STATE.md, moda 8/9):
  // gradnik tiho odgovori in scena teče naprej.
  if (!data) {
    console.warn('trace-widget: ni potez za glif "' + glyph + '"');
    const root = h('div', { class: 'tw' }, h('p', { class: 'tw-note', text: t('errors.generic') }));
    container.append(root);
    let dead = false;
    const skip = setTimeout(() => {
      if (!dead) onAnswer(expected);
    }, 700);
    return {
      destroy() {
        dead = true;
        clearTimeout(skip);
        root.remove();
      },
      setDisabled() {},
      highlight() {}
    };
  }

  /* ── Zgradba ─────────────────────────────────────────────────────────── */

  const root = h('div', { class: 'tw', role: 'group', 'aria-label': t('task.traceLetter') });
  const tablet = h('div', { class: 'tw-tablet' });
  const canvas = h('canvas', {
    class: 'tw-canvas',
    tabindex: '0',
    role: 'img',
    'aria-label': t('a11y.letter', { letter: glyph })
  });
  const caption = h('p', { class: 'tw-cap', text: t('task.traceStart') });
  const again = h('button', {
    type: 'button',
    class: 'tw-again',
    'aria-label': t('common.again'),
    html: ICON_AGAIN
  });

  tablet.append(canvas, caption, again);
  root.append(tablet);
  container.append(root);

  const ctx = canvas.getContext('2d');
  const pal = readPalette(root);
  const rand = mulberry32(0x5eed57);
  const reduceMotion =
    typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ── Poti ────────────────────────────────────────────────────────────── */

  const strokes = data.strokes.map((s) => {
    const samples = resample(s.points, STEP);
    return {
      src: s,
      samples,
      last: samples.length - 1,
      // Koliko poti pred koncem že velja za "prišel do konca", ko otrok dvigne
      // prst. Kratke poteze zahtevajo delež, dolge le zadnjih 12 % širine glifa
      // — otrok, ki se ustavi tik pred koncem, je gib NAREDIL.
      slack: Math.min(TOL, s.length * 0.25),
      done: false,
      progress: 0
    };
  });

  /* ── Stanje ──────────────────────────────────────────────────────────── */

  let dead = false;
  let disabled = !!options.disabled;
  let guiding = false;
  let answered = false;
  let finished = false;

  let current = 0;
  let activeId = null;
  const downIds = new Set();
  let awaitLift = false;
  let stray = 0;
  let lastUnit = null;
  let touched = false;

  let fade = { from: 0, at: 1 }; // umik zgrešene poteze
  let finishAt = 1; // 0…1 med umirjanjem končane črke
  let nudgeAt = 1; // 0…1 opozorilo "začni pri piki"

  const dust = [];

  // Postavitev v pikslih; preračuna se ob vsaki spremembi velikosti.
  let box = { x: 0, y: 0, size: 1 };
  let dpr = 1;

  if (disabled) root.dataset.disabled = '';

  /* ── Preslikava koordinat ────────────────────────────────────────────── */

  function layout() {
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(1, rect.width);
    const hh = Math.max(1, rect.height);
    dpr = Math.min(window.devicePixelRatio || 1, 2); // clamp: 3× ne prinese nič vidnega
    const pxW = Math.max(1, Math.round(w * dpr));
    const pxH = Math.max(1, Math.round(hh * dpr));
    if (canvas.width !== pxW) canvas.width = pxW;
    if (canvas.height !== pxH) canvas.height = pxH;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const padX = Math.max(14, w * 0.06);
    const padTop = Math.max(26, hh * 0.11); // prostor za napotek
    const padBottom = Math.max(14, hh * 0.05);
    const size = Math.max(40, Math.min(w - 2 * padX, hh - padTop - padBottom));
    box = {
      x: (w - size) / 2,
      y: padTop + Math.max(0, (hh - padTop - padBottom - size) / 2),
      size,
      w,
      h: hh
    };
  }

  const toPxX = (ux) => box.x + ux * box.size;
  const toPxY = (uy) => box.y + uy * box.size;

  function toUnit(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left - box.x) / box.size,
      y: (event.clientY - rect.top - box.y) / box.size
    };
  }

  /** Najbližja točka poti v oknu naprej — brez bližnjic čez ovinke. */
  function probe(stroke, from, x, y) {
    const start = Math.max(0, from - 3);
    const end = Math.min(stroke.last, from + WINDOW);
    let index = start;
    let dist = Infinity;
    for (let i = start; i <= end; i += 1) {
      const d = Math.hypot(stroke.samples[i][0] - x, stroke.samples[i][1] - y);
      if (d < dist) {
        dist = d;
        index = i;
      }
    }
    return { index, dist };
  }

  /* ── Zanka ───────────────────────────────────────────────────────────── */

  let rafId = null;
  let lastTick = 0;

  function busy() {
    return dust.length > 0 || activeId !== null || fade.at < 1 || finishAt < 1 || nudgeAt < 1;
  }

  function tick(now) {
    rafId = null;
    if (dead) return;
    const dt = Math.min(48, Math.max(1, now - lastTick));
    lastTick = now;

    const step = (value, ms) => Math.min(1, value + dt / Math.max(1, ms));
    if (fade.at < 1) fade.at = step(fade.at, reduceMotion ? 1 : pal.durUi);
    if (finishAt < 1) finishAt = step(finishAt, reduceMotion ? 1 : pal.durEnter);
    if (nudgeAt < 1) nudgeAt = step(nudgeAt, pal.durEnter);

    if (!reduceMotion) {
      for (let i = dust.length - 1; i >= 0; i -= 1) {
        const p = dust[i];
        p.life -= dt;
        if (p.life <= 0) {
          dust.splice(i, 1);
          continue;
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 0.000018 * dt; // prah se počasi useda
        p.vx *= 0.985;
      }
    } else if (dust.length) {
      dust.length = 0;
    }

    draw();
    if (busy()) wake();
  }

  function wake() {
    if (dead || rafId !== null) return;
    lastTick = performance.now();
    rafId = requestAnimationFrame(tick);
  }

  /* ── Risanje ─────────────────────────────────────────────────────────── */

  function pathTo(stroke, upto) {
    const end = Math.max(0, Math.min(stroke.last, Math.round(upto)));
    ctx.beginPath();
    ctx.moveTo(toPxX(stroke.samples[0][0]), toPxY(stroke.samples[0][1]));
    for (let i = 1; i <= end; i += 1) {
      ctx.lineTo(toPxX(stroke.samples[i][0]), toPxY(stroke.samples[i][1]));
    }
  }

  function draw() {
    const S = box.size;
    const grooveW = Math.max(9, S * 0.085);
    const inkW = Math.max(6, S * 0.058);
    const tolPx = S * TOL;

    ctx.clearRect(0, 0, box.w || 0, box.h || 0);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // 1. Žleb: vsa pot, vklesana v kost. Ožji od koridorja — otrok zadene lažje,
    //    kot izgleda.
    ctx.strokeStyle = pal.ink;
    ctx.lineWidth = grooveW;
    for (const stroke of strokes) {
      if (stroke.src.dot) continue;
      ctx.globalAlpha = stroke.done ? 0.05 : 0.105;
      pathTo(stroke, stroke.last);
      ctx.stroke();
    }

    // 2. Med vodenjem (popravek) se pot trenutne poteze rahlo prižge.
    if (guiding && current < strokes.length) {
      ctx.globalAlpha = 0.22;
      ctx.strokeStyle = pal.goldSoft;
      ctx.lineWidth = grooveW;
      pathTo(strokes[current], strokes[current].last);
      ctx.stroke();
    }

    // 3. Zlati vpis: kar je otrok že obrisal.
    const settle = finished ? easeOut(finishAt) : 0;
    for (let i = 0; i < strokes.length; i += 1) {
      const stroke = strokes[i];
      let upto = -1;
      if (stroke.done) upto = stroke.last;
      else if (i === current && stroke.progress > 0) upto = stroke.progress;
      if (upto < 0 && !(i === current && fade.at < 1)) continue;

      let alpha = 1;
      if (upto < 0) {
        upto = fade.from * (1 - easeOut(fade.at));
        alpha = 1 - easeOut(fade.at);
      }
      if (upto <= 0) continue;

      if (stroke.src.dot) {
        ctx.globalAlpha = alpha;
        ctx.fillStyle = pal.gold;
        ctx.beginPath();
        ctx.arc(toPxX(stroke.samples[0][0]), toPxY(stroke.samples[0][1]), inkW * 0.62, 0, Math.PI * 2);
        ctx.fill();
        continue;
      }

      // Topel sij pod vpisom — svetilka, ne barvni obris.
      ctx.globalAlpha = alpha * (0.16 + settle * 0.1);
      ctx.strokeStyle = pal.goldSoft;
      ctx.lineWidth = inkW * 2.3;
      pathTo(stroke, upto);
      ctx.stroke();

      ctx.globalAlpha = alpha * 0.95;
      ctx.strokeStyle = pal.gold;
      ctx.lineWidth = inkW * (1 + settle * 0.06);
      pathTo(stroke, upto);
      ctx.stroke();
    }

    // 4. Oznake potez: kje začeti in kam.
    if (!finished) {
      const placed = [];
      for (let i = current; i < strokes.length; i += 1) {
        const spot = markerSpot(strokes[i], placed, i === current);
        placed.push(spot);
        drawMarker(spot, i, i === current, tolPx);
      }
      if (current < strokes.length) drawArrow(strokes[current], S);
    }

    // 5. Prah za prstom.
    if (dust.length) {
      ctx.fillStyle = pal.goldPale;
      for (const p of dust) {
        ctx.globalAlpha = (p.life / p.max) * 0.75;
        ctx.beginPath();
        ctx.arc(toPxX(p.x), toPxY(p.y), p.r * S, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 6. Svetilkin krog okoli prsta.
    if (activeId !== null && lastUnit && !reduceMotion) {
      const gx = toPxX(lastUnit.x);
      const gy = toPxY(lastUnit.y);
      const r = tolPx * 1.5;
      const grad = ctx.createRadialGradient(gx, gy, 0, gx, gy, r);
      grad.addColorStop(0, pal.goldSoft);
      grad.addColorStop(1, 'transparent');
      ctx.globalAlpha = 0.2;
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(gx, gy, r, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.globalAlpha = 1;
  }

  /**
   * Kje stoji številka poteze. Mnogo velikih črk (B D E F M N P R) ima dve
   * potezi z ISTIM začetkom — druga številka bi se skrila pod prvo. Zato jo
   * odmaknemo naprej po njeni lastni poti: še vedno stoji na svoji potezi,
   * a je vidna. Trenutna poteza se nikoli ne premakne — tam mora pristati prst.
   */
  function markerSpot(stroke, placed, pinned) {
    if (pinned) return stroke.samples[0];
    const hop = Math.max(1, Math.round(0.05 / STEP));
    let at = 0;
    for (let tries = 0; tries < 4; tries += 1) {
      const p = stroke.samples[Math.min(stroke.last, at)];
      const clash = placed.some((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) < 0.085);
      if (!clash) return p;
      at += hop;
    }
    return stroke.samples[Math.min(stroke.last, at)];
  }

  function drawMarker(spot, index, isCurrent, tolPx) {
    const px = toPxX(spot[0]);
    const py = toPxY(spot[1]);
    const r = box.size * (isCurrent ? 0.055 : 0.042);

    if (isCurrent) {
      // Obroč pokaže, kako velikodušen je cilj. Ne utripa; zaniha le, če je
      // otrok začel drugje.
      const grow = 1 + (1 - easeOut(nudgeAt)) * 0.35;
      ctx.globalAlpha = 0.16 + (1 - easeOut(nudgeAt)) * 0.2;
      ctx.strokeStyle = pal.gold;
      ctx.lineWidth = Math.max(2, box.size * 0.008);
      ctx.beginPath();
      ctx.arc(px, py, tolPx * 0.86 * grow, 0, Math.PI * 2);
      ctx.stroke();

      ctx.globalAlpha = guiding ? 1 : 0.92;
      ctx.fillStyle = pal.gold;
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.globalAlpha = 0.26;
      ctx.strokeStyle = pal.inkSoft;
      ctx.lineWidth = Math.max(1.5, box.size * 0.006);
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.globalAlpha = isCurrent ? 1 : 0.5;
    ctx.fillStyle = isCurrent ? pal.night : pal.inkSoft;
    ctx.font = '600 ' + Math.round(r * 1.24) + 'px ' + pal.fontUi;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(formatNumber(index + 1), px, py + r * 0.06);
  }

  /** Puščica malo naprej po poti: smer je del navodila, ne okrasek. */
  function drawArrow(stroke, S) {
    if (stroke.src.dot) return;
    const ahead = Math.max(3, Math.min(22, Math.round(stroke.last * 0.22)));
    const at = Math.min(stroke.last - 1, Math.round(stroke.progress) + ahead);
    if (at <= 2) return;
    const prev = stroke.samples[Math.max(0, at - 4)];
    const here = stroke.samples[at];
    const dx = here[0] - prev[0];
    const dy = here[1] - prev[1];
    const len = Math.hypot(dx, dy);
    if (len < 1e-5) return;

    const ux = dx / len;
    const uy = dy / len;
    const px = toPxX(here[0]);
    const py = toPxY(here[1]);
    const arm = S * 0.036;

    ctx.globalAlpha = 0.38;
    ctx.strokeStyle = pal.ink;
    ctx.lineWidth = Math.max(2, S * 0.012);
    ctx.beginPath();
    ctx.moveTo(px - ux * arm - uy * arm, py - uy * arm + ux * arm);
    ctx.lineTo(px, py);
    ctx.lineTo(px - ux * arm + uy * arm, py - uy * arm - ux * arm);
    ctx.stroke();
  }

  /* ── Prah ────────────────────────────────────────────────────────────── */

  function spawnDust(x, y, count) {
    if (reduceMotion) return;
    for (let i = 0; i < count && dust.length < MAX_DUST; i += 1) {
      const life = pal.durScene * (0.5 + rand() * 0.7);
      dust.push({
        x: x + (rand() - 0.5) * 0.035,
        y: y + (rand() - 0.5) * 0.035,
        vx: (rand() - 0.5) * 0.00016,
        vy: -0.00012 - rand() * 0.00018,
        life,
        max: life,
        r: 0.004 + rand() * 0.0055
      });
    }
  }

  /* ── Potek naloge ────────────────────────────────────────────────────── */

  function quietCaption() {
    if (touched) return;
    touched = true;
    caption.dataset.quiet = '';
  }

  function releasePointer() {
    if (activeId === null) return;
    try {
      if (canvas.hasPointerCapture(activeId)) canvas.releasePointerCapture(activeId);
    } catch (e) {
      /* zajetje je lahko že sproščeno — ni pomembno */
    }
    activeId = null;
    lastUnit = null;
  }

  /** Zgrešeno potezo tiho umaknemo nazaj na začetek. Brez kazni, brez zvoka. */
  function softReset() {
    const stroke = strokes[current];
    if (!stroke) return;
    fade = { from: stroke.progress, at: reduceMotion ? 1 : 0 };
    stroke.progress = 0;
    stray = 0;
    releasePointer();
    if (downIds.size > 0) awaitLift = true;
    wake();
  }

  function completeStroke() {
    const stroke = strokes[current];
    if (!stroke) return;
    stroke.done = true;
    stroke.progress = stroke.last;
    current += 1;
    stray = 0;
    fade = { from: 0, at: 1 };
    releasePointer();
    if (downIds.size > 0) awaitLift = true;
    if (current >= strokes.length) finish();
    wake();
  }

  function finish() {
    finished = true;
    finishAt = reduceMotion ? 1 : 0;
    // Mehak dogodek: prah se dvigne s celotne črke in se umiri. Brez fanfar.
    for (const stroke of strokes) {
      for (let i = 0; i <= stroke.last; i += Math.max(1, Math.round(stroke.last / 7))) {
        spawnDust(stroke.samples[i][0], stroke.samples[i][1], 1);
      }
    }
    if (!answered) {
      answered = true;
      try {
        onAnswer(expected);
      } catch (err) {
        console.warn('trace-widget: onAnswer je vrgel napako', err);
      }
    }
  }

  function restart() {
    for (const stroke of strokes) {
      stroke.done = false;
      stroke.progress = 0;
    }
    current = 0;
    stray = 0;
    fade = { from: 0, at: 1 };
    nudgeAt = 1;
    if (!answered) finished = false;
    releasePointer();
    wake();
  }

  /* ── Dotik ───────────────────────────────────────────────────────────── */

  function blocked() {
    return dead || disabled || finished;
  }

  function onDown(event) {
    downIds.add(event.pointerId);
    if (blocked() || activeId !== null || awaitLift) return;
    if (typeof event.button === 'number' && event.button > 0) return;
    const stroke = strokes[current];
    if (!stroke) return;

    const p = toUnit(event);
    const start = stroke.samples[0];
    if (Math.hypot(p.x - start[0], p.y - start[1]) > START_TOL) {
      nudgeAt = 0; // obroč se enkrat razširi: "začni tukaj"
      wake();
      return;
    }

    event.preventDefault();
    quietCaption();
    activeId = event.pointerId;
    try {
      canvas.setPointerCapture(event.pointerId);
    } catch (e) {
      /* brez zajetja delamo naprej; konec ujamemo prek pointercancel */
    }
    lastUnit = p;
    stroke.progress = 0;
    stray = 0;
    fade = { from: 0, at: 1 };
    spawnDust(p.x, p.y, 2);

    if (stroke.src.dot) completeStroke();
    wake();
  }

  /** Ena vmesna točka poti prsta. Vrne 'stop', ko se je poteza zaključila ali umaknila. */
  function feed(p, moved) {
    const stroke = strokes[current];
    if (!stroke) return 'stop';

    const hit = probe(stroke, stroke.progress, p.x, p.y);
    if (hit.dist <= TOL) {
      if (hit.index > stroke.progress) stroke.progress = hit.index;
      stray = 0;
      if (stroke.progress >= stroke.last * DONE_AT) {
        completeStroke();
        return 'stop';
      }
      return 'ok';
    }

    stray += moved;
    if (hit.dist > LOST_TOL || stray > STRAY_LIMIT) {
      softReset();
      return 'stop';
    }
    return 'ok';
  }

  /**
   * Hitro drsenje da med dvema dogodkoma velik skok. Vmesne točke vstavimo sami
   * (brez odvisnosti od `getCoalescedEvents`), sicer bi hiter, a PRAVILEN gib
   * padel iz koridorja — ravno otroka, ki mu gre dobro, bi kaznovali.
   */
  function onMove(event) {
    if (event.pointerId !== activeId || blocked()) return;

    const p = toUnit(event);
    const from = lastUnit || p;
    const span = Math.hypot(p.x - from.x, p.y - from.y);
    const steps = Math.max(1, Math.min(24, Math.ceil(span / 0.045)));

    for (let i = 1; i <= steps; i += 1) {
      const k = i / steps;
      const q = { x: from.x + (p.x - from.x) * k, y: from.y + (p.y - from.y) * k };
      lastUnit = q;
      if (feed(q, span / steps) === 'stop') return;
    }

    lastUnit = p;
    spawnDust(p.x, p.y, span > 0.02 ? 2 : 1);
    wake();
  }

  function onUp(event) {
    downIds.delete(event.pointerId);
    if (downIds.size === 0) awaitLift = false;
    if (event.pointerId !== activeId) return;
    const stroke = strokes[current];
    releasePointer();
    if (!stroke || blocked()) return;
    // Ob dvigu sodimo velikodušno: zadnji košček poteze ni več informacija.
    if ((stroke.last - stroke.progress) * STEP <= stroke.slack) completeStroke();
    else softReset();
    wake();
  }

  function onCancel(event) {
    downIds.delete(event.pointerId);
    if (downIds.size === 0) awaitLift = false;
    if (event.pointerId !== activeId) return;
    softReset();
  }

  /** Tipkovnica je samo dostopnostna pot na namizju; otroški vnos je prst. */
  function onKey(event) {
    if (event.key !== 'Enter' && event.key !== ' ' && event.key !== 'Spacebar') return;
    event.preventDefault();
    if (blocked()) return;
    quietCaption();
    completeStroke();
  }

  /* ── Poslušalci ──────────────────────────────────────────────────────── */

  const bound = [];
  function on(el, type, fn, opts) {
    el.addEventListener(type, fn, opts);
    bound.push({ el, type, fn, opts });
  }

  on(canvas, 'pointerdown', onDown);
  on(canvas, 'pointermove', onMove);
  on(canvas, 'pointerup', onUp);
  on(canvas, 'pointercancel', onCancel);
  on(canvas, 'lostpointercapture', onCancel);
  on(canvas, 'keydown', onKey);

  // Gumb za ponovni poskus — pointer, nikoli click.
  let againId = null;
  on(again, 'pointerdown', (event) => {
    if (againId !== null || blocked()) return;
    againId = event.pointerId;
    again.dataset.pressed = '';
    event.preventDefault();
    event.stopPropagation();
    try {
      again.setPointerCapture(event.pointerId);
    } catch (e) {
      /* ni ključno */
    }
  });
  on(again, 'pointerup', (event) => {
    if (event.pointerId !== againId) return;
    againId = null;
    delete again.dataset.pressed;
    event.stopPropagation();
    if (!blocked()) restart();
  });
  on(again, 'pointercancel', (event) => {
    if (event.pointerId !== againId) return;
    againId = null;
    delete again.dataset.pressed;
  });
  on(again, 'keydown', (event) => {
    if (event.key !== 'Enter' && event.key !== ' ' && event.key !== 'Spacebar') return;
    event.preventDefault();
    if (!blocked()) restart();
  });

  /* ── Velikost ────────────────────────────────────────────────────────── */

  let observer = null;
  if (typeof ResizeObserver === 'function') {
    observer = new ResizeObserver(() => {
      if (dead) return;
      layout();
      wake();
    });
    observer.observe(canvas);
  } else {
    on(window, 'resize', () => {
      if (dead) return;
      layout();
      wake();
    });
  }

  layout();
  wake();

  /* ── Javni vmesnik ───────────────────────────────────────────────────── */

  return {
    destroy() {
      dead = true;
      if (rafId !== null) cancelAnimationFrame(rafId);
      rafId = null;
      if (observer) observer.disconnect();
      releasePointer();
      for (const b of bound) b.el.removeEventListener(b.type, b.fn, b.opts);
      bound.length = 0;
      dust.length = 0;
      root.remove();
    },

    setDisabled(next) {
      if (dead) return;
      disabled = !!next;
      if (disabled) {
        root.dataset.disabled = '';
        releasePointer();
      } else {
        delete root.dataset.disabled;
      }
      wake();
    },

    /**
     * Med popravkom scena pokaže pravilen odgovor. Pri sledenju to ni vrednost,
     * ampak POT: prižgemo jo in okrepimo začetno piko trenutne poteze.
     */
    highlight(value) {
      if (dead) return;
      guiding = value !== null && value !== undefined && value !== false;
      if (guiding) root.dataset.guiding = '';
      else delete root.dataset.guiding;
      wake();
    }
  };
}

export default { mount };
