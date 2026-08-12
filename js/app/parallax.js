/**
 * Parallax — večplastno ilustrirano ozadje z globino.
 *
 * Načela (dev/art-bible.md §4, §5):
 *  - Globina prek plasti: sky 0.15 → far 0.35 → mid 0.6 → near 1.0.
 *  - Gibanje: nagib naprave, ČE je dovoljenje že dano; sicer (in vedno vzporedno)
 *    zelo počasno "dihanje" — Ken Burns na plasti + sinusni zamik po globini.
 *  - Animiramo SAMO `transform`. Nobenega branja postavitve v zanki (nič layout thrasha):
 *    plasti so `position:absolute`, zamik pišemo neposredno v `style.transform`.
 *  - `prefers-reduced-motion`: dihanje in nagib izklopljena, plasti mirujejo.
 *
 * Dovoljenje za nagib: iOS ga zahteva iz uporabnikove geste. Tega TU ne zahtevamo
 * (otroški zaslon ne sme prikazovati sistemskih pozivov). Če ga kdaj dovoli
 * starševski kotiček, naj nastavi `window.daTiltGranted = true` — nato se nagib
 * vklopi sam ob naslednjem priklopu.
 *
 * Vmesnik (dev/CONTRACTS.md):
 *   mountParallax(container, layers) -> { destroy(), setTilt(on) }
 *   layers: [{ src?:string, svg?:string, depth:number, className?:string }]
 */

const STYLE_ID = 'da-style-parallax';

/* Trajanje Ken Burns diha je iz art-bible §5 (24 s, alternate); ni globalni token,
   ker velja samo za ozadja — zato lokalna spremenljivka in ne trda vrednost. */
const CSS = `
.plx {
  position: absolute;
  inset: 0;
  overflow: hidden;
  pointer-events: none;
  --plx-breath: 24s;
}
.plx-layer {
  position: absolute;
  inset: calc(var(--plx-over, 24px) * -1);
  transform: translate3d(0, 0, 0);
  will-change: transform;
}
.plx-inner {
  position: absolute;
  inset: 0;
  background-position: center;
  background-size: cover;
  background-repeat: no-repeat;
  transform-origin: 50% 54%;
  animation: plx-breathe var(--plx-breath) var(--ease-ui) infinite alternate;
  animation-delay: var(--plx-delay, 0s);
}
.plx-inner > svg {
  position: absolute;
  inset: 0;
  display: block;
  width: 100%;
  height: 100%;
}
@keyframes plx-breathe {
  from { transform: scale(1); }
  to   { transform: scale(1.035); }
}
@media (prefers-reduced-motion: reduce) {
  .plx-inner { animation: none; }
}
`;

/* ── Stanje modula ─────────────────────────────────────────────────── */

const instances = new Set();
let raf = 0;
let last = 0;
let clock = 0;

/* Nagib: tarča iz senzorja, `cur` se vanjo mehko lovi. */
let tiltOn = false;
let tiltBound = false;
let tgtX = 0;
let tgtY = 0;
let curX = 0;
let curY = 0;

const reduced = () =>
  typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function injectStyle() {
  if (document.getElementById(STYLE_ID)) return;
  const el = document.createElement('style');
  el.id = STYLE_ID;
  el.textContent = CSS;
  document.head.append(el);
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

/* ── Nagib naprave ─────────────────────────────────────────────────── */

function tiltAllowed() {
  if (typeof window.DeviceOrientationEvent === 'undefined') return false;
  // iOS: dovoljenje se zahteva iz geste — mi ga ne zahtevamo, le upoštevamo.
  if (typeof window.DeviceOrientationEvent.requestPermission === 'function') {
    return window.daTiltGranted === true;
  }
  return true;
}

function onOrient(e) {
  if (e.gamma == null && e.beta == null) return;
  // gamma: nagib levo/desno (±90), beta: naprej/nazaj (±180). Mirna cona ~±26°.
  tgtX = clamp((e.gamma || 0) / 26, -1, 1);
  tgtY = clamp(((e.beta || 0) - 40) / 26, -1, 1);
}

function bindTilt() {
  if (tiltBound || !tiltAllowed()) return;
  tiltBound = true;
  tiltOn = true;
  window.addEventListener('deviceorientation', onOrient, { passive: true });
}

/* ── Deljena zanka ─────────────────────────────────────────────────── */

const TILT_SHIFT = 1;    // množitelj nagiba (normaliziran −1…1)
const BREATH_SHIFT = 0.5; // dihanje je vedno bolj zadržano od nagiba

function tick(now) {
  raf = 0;
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  clock += dt;

  // Glajenje proti tarči — senzor je sunkovit, slika ne sme biti.
  const k = Math.min(1, dt * 3.4);
  curX += (tgtX - curX) * k;
  curY += (tgtY - curY) * k;

  for (const inst of instances) {
    for (const L of inst.layers) {
      const bx = Math.sin(clock * L.f1 + L.p1);
      const by = Math.sin(clock * L.f2 + L.p2);
      const x = (curX * TILT_SHIFT + bx * BREATH_SHIFT) * L.amp;
      const y = (curY * TILT_SHIFT + by * BREATH_SHIFT) * L.amp * 0.7;
      // Piši samo ob zaznavni spremembi — manj dela za kompozitor.
      if (Math.abs(x - L.px) > 0.05 || Math.abs(y - L.py) > 0.05) {
        L.px = x;
        L.py = y;
        L.el.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0)`;
      }
    }
  }

  schedule();
}

function schedule() {
  if (raf || instances.size === 0 || document.hidden || reduced()) return;
  raf = requestAnimationFrame(tick);
}

function stop() {
  if (raf) cancelAnimationFrame(raf);
  raf = 0;
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    stop();
  } else {
    last = performance.now();
    schedule();
  }
});

/* ── Priklop ───────────────────────────────────────────────────────── */

/**
 * Zgradi plasti v `container` in jih oživi.
 * @param {HTMLElement} container gostitelj (npr. #scene-layer)
 * @param {Array<{src?:string, svg?:string, depth?:number, className?:string}>} layers
 * @returns {{destroy():void, setTilt(on:boolean):void, root:HTMLElement|null}}
 */
export function mountParallax(container, layers) {
  const noop = { destroy() {}, setTilt() {}, root: null };
  if (!container || !Array.isArray(layers) || layers.length === 0) return noop;

  injectStyle();

  const root = document.createElement('div');
  root.className = 'plx';
  root.setAttribute('aria-hidden', 'true');

  const built = [];
  layers.forEach((spec, i) => {
    const depth = clamp(Number(spec.depth) || 0, 0, 1);
    const amp = 6 + depth * 20;            // največji zamik plasti v px

    const el = document.createElement('div');
    el.className = spec.className ? `plx-layer ${spec.className}` : 'plx-layer';
    // Preveč obrezano ozadje bi ob zamiku pokazalo rob — plast je toliko večja.
    el.style.setProperty('--plx-over', `${Math.ceil(amp * 1.6 + 10)}px`);

    const inner = document.createElement('div');
    inner.className = 'plx-inner';
    // Vsaka plast diha s svojim ritmom — sicer se sliši kot ena sama sapa.
    inner.style.setProperty('--plx-delay', `${(-4 * i).toFixed(1)}s`);

    if (spec.svg) {
      inner.innerHTML = spec.svg;
      const svg = inner.querySelector('svg');
      // Plast lahko sama pove, kako naj se obreže (npr. sidranje na vrh scene).
      if (svg && !svg.hasAttribute('preserveAspectRatio')) {
        svg.setAttribute('preserveAspectRatio', 'xMidYMid slice');
      }
    } else if (spec.src) {
      inner.style.backgroundImage = `url("${spec.src}")`;
    }

    el.append(inner);
    root.append(el);

    built.push({
      el,
      amp,
      px: 0,
      py: 0,
      f1: 0.045 + i * 0.011,   // počasno dihanje, vsaka plast malenkost drugače
      f2: 0.031 + i * 0.008,
      p1: i * 1.7,
      p2: i * 2.3 + 0.9
    });
  });

  container.append(root);

  const inst = { root, layers: built };
  instances.add(inst);
  bindTilt();
  last = performance.now();
  schedule();

  return {
    root,
    destroy() {
      instances.delete(inst);
      if (root.parentNode) root.remove();
      if (instances.size === 0) stop();
    },
    /** Ročni preklop nagiba (npr. če starševski kotiček pridobi dovoljenje). */
    setTilt(on) {
      if (on) bindTilt();
      tiltOn = !!on && tiltBound;
      if (!tiltOn) {
        tgtX = 0;
        tgtY = 0;
      }
    }
  };
}

/** Ali je nagib naprave dejansko v uporabi (za dev orodja). */
export function tiltActive() {
  return tiltOn;
}
