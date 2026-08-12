/**
 * Delci — EN SAM deljen canvas (#fx) za vse scene.
 *
 * Načela (dev/art-bible.md §4, §5):
 *  - Nočni prah v snopu svetilke: počasen, subtilen. Nikoli konfeti, nikoli nagrada.
 *  - Bazen delcev je predalociran; v zanki ni nobene alokacije (nič GC sunkov).
 *  - rAF z dt; zanka se USTAVI ob `document.hidden` in ko ni ne delcev ne ambienta.
 *  - DPR omejen na 2 — iPhone s 3× bi risal 2,25× več pikslov brez vidne razlike.
 *  - Canvas ne pozna `var()`, zato barve enkrat preberemo iz tokenov in razčlenimo.
 *  - `prefers-reduced-motion`: delci so izklopljeni.
 *
 * Vmesnik (dev/CONTRACTS.md):
 *   initFx(canvasEl)    — klican enkrat iz main.js
 *   emit(kind, opts)    — 'dust' | 'spark' | 'sand'
 *   setScene(name)      — ambientni sistem za sceno
 */

import { mulberry32, freshSeed } from '../engine/rng.js';

/* ── Meje ──────────────────────────────────────────────────────────── */

const CAP = 280;      // največ hkratnih delcev (mobilni GPU brez težav)
const MAX_DPR = 2;

/**
 * Ambientni sistemi po scenah.
 *   rate   — delcev na sekundo
 *   warm   — delež toplih (svetilkinih) delcev; ostali so bledi
 *   beam   — snop svetilke v deležih zaslona; delci se v njem zgostijo in posvetlijo
 *   rise   — navpična hitrost (px/s, negativno = navzgor, topel zrak)
 *   drift  — vodoravna hitrost
 */
const SCENES = {
  camp: {
    rate: 6.5, warm: 0.78,
    beam: { x: 0.78, y: 0.10, spread: 0.30, bias: 0.66 },
    rise: [-15, -5], drift: [-6, 6], size: [1.0, 3.0], ttl: [8, 16], alpha: [0.14, 0.5]
  },
  museum: {
    rate: 3.2, warm: 0.28,
    beam: { x: 0.5, y: 0.0, spread: 0.5, bias: 0.34 },
    rise: [-8, -2], drift: [-4, 4], size: [0.9, 2.4], ttl: [10, 18], alpha: [0.09, 0.3]
  },
  round: {
    rate: 1.5, warm: 0.5,
    beam: { x: 0.5, y: 0.04, spread: 0.45, bias: 0.2 },
    rise: [-10, -3], drift: [-4, 4], size: [0.9, 2.2], ttl: [9, 15], alpha: [0.07, 0.22]
  },
  ceremony: {
    rate: 5, warm: 0.88,
    beam: { x: 0.5, y: 0.16, spread: 0.28, bias: 0.7 },
    rise: [-12, -4], drift: [-5, 5], size: [1.0, 3.2], ttl: [7, 14], alpha: [0.16, 0.55]
  }
};

/**
 * Izbruhi. `dust` je privzet: mehak dvig prahu ob dotiku — taktilen odziv, ne pohvala.
 */
const KINDS = {
  dust:  { count: 10, speed: [8, 30],   grav: -5,  drag: 1.6, ttl: [1.6, 3.4], size: [1.2, 3.2], alpha: [0.22, 0.6], warm: 0.85 },
  spark: { count: 8,  speed: [40, 115], grav: 40,  drag: 2.6, ttl: [0.5, 1.2], size: [0.9, 2.0], alpha: [0.45, 0.9], warm: 1 },
  sand:  { count: 16, speed: [20, 75],  grav: 150, drag: 0.9, ttl: [0.7, 1.7], size: [1.0, 2.6], alpha: [0.28, 0.7], warm: 0.55 }
};

/* ── Stanje modula ─────────────────────────────────────────────────── */

let canvas = null;
let g = null;                 // 2D kontekst
let dpr = 1;
let w = 0;                    // CSS px
let h = 0;
let raf = 0;
let last = 0;
let live = 0;                 // koliko delcev je živih
let spawnAcc = 0;             // nabiralnik za necelo število delcev na okvir
let cfg = SCENES.camp;
let sceneName = 'camp';
let reduced = false;
let cursor = 0;               // krožni kazalec za iskanje mrtvega delca
let spriteWarm = null;
let spritePale = null;

const rnd = mulberry32(freshSeed());
const pool = new Array(CAP);

/* ── Pomožno ───────────────────────────────────────────────────────── */

function rr(a, b) {
  return a + rnd() * (b - a);
}

function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

/** Barva iz tokena → "r, g, b". Canvas ne pozna CSS spremenljivk. */
function rgbFromToken(name, fallback) {
  let raw = '';
  try {
    raw = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  } catch {
    raw = '';
  }
  if (!raw) raw = fallback;

  if (raw.charAt(0) === '#') {
    let hex = raw.slice(1);
    if (hex.length === 3) hex = hex[0] + hex[0] + hex[1] + hex[1] + hex[2] + hex[2];
    if (hex.length >= 6) {
      const n = parseInt(hex.slice(0, 6), 16);
      if (Number.isFinite(n)) return `${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}`;
    }
  }
  const m = raw.match(/(\d+)\D+(\d+)\D+(\d+)/);
  if (m) return `${m[1]}, ${m[2]}, ${m[3]}`;
  return '255, 233, 184';
}

/** Mehak okrogel sprite; risan enkrat, nato samo drawImage (brez gradientov v zanki). */
function buildSprite(rgb) {
  const size = 64;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const cx = c.getContext('2d');
  const grad = cx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, `rgba(${rgb}, 1)`);
  grad.addColorStop(0.35, `rgba(${rgb}, 0.55)`);
  grad.addColorStop(1, `rgba(${rgb}, 0)`);
  cx.fillStyle = grad;
  cx.fillRect(0, 0, size, size);
  return c;
}

/* ── Bazen ─────────────────────────────────────────────────────────── */

function makeParticle() {
  return {
    alive: false,
    x: 0, y: 0, vx: 0, vy: 0,
    grav: 0, drag: 0,
    age: 0, ttl: 1,
    fadeIn: 0.4, fadeOut: 0.8,
    size: 1, alpha: 1, warm: true,
    swayAmp: 0, swayFreq: 0, swayPhase: 0
  };
}

/** Vrne prost delec ali null (nikoli ne alocira med tekom). */
function take() {
  for (let i = 0; i < CAP; i++) {
    const idx = (cursor + i) % CAP;
    if (!pool[idx].alive) {
      cursor = (idx + 1) % CAP;
      pool[idx].alive = true;
      live++;
      return pool[idx];
    }
  }
  return null;
}

/* ── Ambient ───────────────────────────────────────────────────────── */

/**
 * Postavi delec v snop svetilke: bližje osi snopa je svetlejši.
 * Snop se s padanjem širi (stožec), tako kot resnična svetloba v prahu.
 */
function spawnAmbient() {
  const p = take();
  if (!p) return;

  const beam = cfg.beam;
  const bx = beam.x * w;
  const by = beam.y * h;
  const inBeam = rnd() < beam.bias;

  let prox = 0;
  if (inBeam) {
    const down = rr(0, 0.85) * h;                    // kako globoko pod virom
    const half = w * (0.05 + beam.spread * (down / h));
    const off = (rnd() * 2 - 1) * half;
    p.x = bx + off;
    p.y = by + down;
    prox = 1 - clamp01(Math.abs(off) / (half || 1));
  } else {
    p.x = rr(-0.05, 1.05) * w;
    p.y = rr(0, 1) * h;
    prox = 0;
  }

  p.vx = rr(cfg.drift[0], cfg.drift[1]);
  p.vy = rr(cfg.rise[0], cfg.rise[1]);
  p.grav = 0;
  p.drag = 0.05;
  p.ttl = rr(cfg.ttl[0], cfg.ttl[1]);
  p.age = 0;
  p.fadeIn = 1.6;
  p.fadeOut = 2.4;
  p.size = rr(cfg.size[0], cfg.size[1]) * (1 + prox * 0.35);
  p.alpha = rr(cfg.alpha[0], cfg.alpha[1]) * (0.45 + prox * 0.75);
  p.warm = rnd() < cfg.warm;
  p.swayAmp = rr(2, 9);
  p.swayFreq = rr(0.15, 0.5);
  p.swayPhase = rnd() * Math.PI * 2;
}

/* ── Zanka ─────────────────────────────────────────────────────────── */

function step(dt) {
  if (cfg && cfg.rate > 0) {
    spawnAcc += cfg.rate * dt;
    while (spawnAcc >= 1) {
      spawnAcc -= 1;
      spawnAmbient();
    }
  }

  const margin = 48;
  for (let i = 0; i < CAP; i++) {
    const p = pool[i];
    if (!p.alive) continue;

    p.age += dt;
    if (p.age >= p.ttl) {
      p.alive = false;
      live--;
      continue;
    }

    p.swayPhase += p.swayFreq * dt;
    // Upor: lebdeči prah se umirja v obeh smereh, padajoč pesek le vodoravno.
    const damp = 1 - Math.min(0.9, p.drag * dt);
    p.vx *= damp;
    if (p.grav === 0) p.vy *= damp;
    else p.vy += p.grav * dt;
    p.x += (p.vx + Math.sin(p.swayPhase) * p.swayAmp) * dt;
    p.y += p.vy * dt;

    if (p.x < -margin || p.x > w + margin || p.y < -margin || p.y > h + margin) {
      p.alive = false;
      live--;
    }
  }
}

function draw() {
  g.clearRect(0, 0, w, h);
  if (live === 0) return;

  g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < CAP; i++) {
    const p = pool[i];
    if (!p.alive) continue;

    const fi = p.fadeIn > 0 ? Math.min(1, p.age / p.fadeIn) : 1;
    const fo = p.fadeOut > 0 ? Math.min(1, (p.ttl - p.age) / p.fadeOut) : 1;
    const a = p.alpha * (fi < fo ? fi : fo);
    if (a <= 0.004) continue;

    const d = p.size * 2;
    g.globalAlpha = a;
    g.drawImage(p.warm ? spriteWarm : spritePale, p.x - p.size, p.y - p.size, d, d);
  }
  g.globalAlpha = 1;
  g.globalCompositeOperation = 'source-over';
}

function tick(now) {
  raf = 0;
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  step(dt);
  draw();
  schedule();
}

/** Zanka teče samo, kadar je kaj za risati — brez tihega praznjenja baterije. */
function schedule() {
  if (reduced || !g || w === 0 || h === 0) return;
  const wants = !document.hidden && (live > 0 || (cfg && cfg.rate > 0));
  if (wants && !raf) {
    raf = requestAnimationFrame(tick);
  } else if (!wants && raf) {
    cancelAnimationFrame(raf);
    raf = 0;
  }
}

function stopLoop() {
  if (raf) cancelAnimationFrame(raf);
  raf = 0;
}

/* ── Velikost ──────────────────────────────────────────────────────── */

function resize() {
  if (!canvas) return;
  const nextDpr = Math.min(MAX_DPR, window.devicePixelRatio || 1);
  const cw = canvas.clientWidth || window.innerWidth;
  const ch = canvas.clientHeight || window.innerHeight;
  if (cw === w && ch === h && nextDpr === dpr) return;

  w = cw;
  h = ch;
  dpr = nextDpr;
  canvas.width = Math.max(1, Math.round(w * dpr));
  canvas.height = Math.max(1, Math.round(h * dpr));
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
}

/* ── Javni vmesnik ─────────────────────────────────────────────────── */

/**
 * Priklop na deljeni canvas. Varno se pokliče večkrat (drugi klic je brez učinka).
 * @param {HTMLCanvasElement} canvasEl
 */
export function initFx(canvasEl) {
  if (canvas === canvasEl || !canvasEl || typeof canvasEl.getContext !== 'function') return;

  canvas = canvasEl;
  g = canvas.getContext('2d', { alpha: true, desynchronized: true });
  if (!g) {
    canvas = null;
    return;
  }

  for (let i = 0; i < CAP; i++) pool[i] = makeParticle();

  spriteWarm = buildSprite(rgbFromToken('--lantern-300', '#ffe9b8'));
  spritePale = buildSprite(rgbFromToken('--bone-50', '#faf7f1'));

  const mq = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  reduced = !!(mq && mq.matches);
  if (mq) {
    const onChange = () => {
      reduced = mq.matches;
      if (reduced) {
        stopLoop();
        for (let i = 0; i < CAP; i++) pool[i].alive = false;
        live = 0;
        if (w && h) g.clearRect(0, 0, w, h);
      } else {
        schedule();
      }
    };
    if (typeof mq.addEventListener === 'function') mq.addEventListener('change', onChange);
  }

  resize();

  if (typeof ResizeObserver === 'function') {
    const ro = new ResizeObserver(() => {
      resize();
      schedule();
    });
    ro.observe(canvas);
  } else {
    window.addEventListener('resize', () => {
      resize();
      schedule();
    }, { passive: true });
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      stopLoop();
    } else {
      last = performance.now();
      schedule();
    }
  });

  last = performance.now();
  schedule();
}

/**
 * Kratek izbruh delcev.
 * @param {'dust'|'spark'|'sand'} kind
 * @param {{x?:number, y?:number, count?:number, spread?:number, power?:number}=} opts
 *        x/y v CSS pikslih zaslona (npr. iz pointer dogodka); privzeto sredina.
 */
export function emit(kind, opts) {
  if (reduced || !g || w === 0) return;
  const k = KINDS[kind] || KINDS.dust;
  const o = opts || {};
  const x = typeof o.x === 'number' ? o.x : w / 2;
  const y = typeof o.y === 'number' ? o.y : h / 2;
  const count = Math.max(1, Math.min(60, Math.round(o.count || k.count)));
  const power = typeof o.power === 'number' ? o.power : 1;
  const spread = typeof o.spread === 'number' ? o.spread : Math.PI * 2;
  const base = rnd() * Math.PI * 2;

  for (let i = 0; i < count; i++) {
    const p = take();
    if (!p) break;
    const ang = base + (rnd() - 0.5) * spread;
    const spd = rr(k.speed[0], k.speed[1]) * power;
    p.x = x + rr(-3, 3);
    p.y = y + rr(-3, 3);
    p.vx = Math.cos(ang) * spd;
    p.vy = Math.sin(ang) * spd;
    p.grav = k.grav;
    p.drag = k.drag;
    p.age = 0;
    p.ttl = rr(k.ttl[0], k.ttl[1]);
    p.fadeIn = 0.08;
    p.fadeOut = p.ttl * 0.6;
    p.size = rr(k.size[0], k.size[1]);
    p.alpha = rr(k.alpha[0], k.alpha[1]);
    p.warm = rnd() < k.warm;
    p.swayAmp = rr(0, 4);
    p.swayFreq = rr(0.3, 1.1);
    p.swayPhase = rnd() * Math.PI * 2;
  }
  schedule();
}

/**
 * Ambientni sistem scene. Neznano ime → prah ugasne (delci samo odplavajo).
 * @param {'camp'|'museum'|'round'|'ceremony'|null} name
 */
export function setScene(name) {
  const next = name && SCENES[name] ? name : null;
  if (next === sceneName) return;
  sceneName = next;
  cfg = next ? SCENES[next] : null;
  spawnAcc = 0;
  schedule();
}

/** Trenutni ambientni sistem (za dev orodja). */
export function currentScene() {
  return sceneName;
}
