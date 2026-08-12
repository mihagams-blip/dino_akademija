/**
 * Scene manager — zasloni kot moduli z enter/exit, filmski prehodi.
 * (Nadgradnja MODES vzorca iz zadnji-spust: dodan življenjski cikel.)
 *
 * Pogodba scene:
 *   {
 *     id: string,
 *     backdrop?: string,                  // ime ilustrirane scene (scene-layer)
 *     ambient?: string,                   // ime ambientalnega zvoka
 *     enter(el, params) : void|Promise,   // izriši vsebino v `el` (.screen)
 *     exit?() : void,                     // pospravi (listenerji, timerji)
 *     update?(dt) : void,                 // opcijsko, klicano v rAF, če obstaja
 *     onVisibility?(visible) : void       // preklop v ozadje/nazaj
 *   }
 */

const registry = new Map();
let current = null;
let currentEl = null;
let transitioning = false;
let rafId = 0;
let lastT = 0;

const ui = () => document.getElementById('ui');

export function register(scene) {
  registry.set(scene.id, scene);
}

export function has(id) {
  return registry.has(id);
}

export function currentId() {
  return current ? current.id : null;
}

/**
 * Preklop na sceno. Prehod je usklajen: stara odide, nova pride;
 * med prehodom so dotiki blokirani, da otrok ne odpre dveh zaslonov.
 */
export async function go(id, params = {}) {
  const scene = registry.get(id);
  if (!scene) throw new Error(`Scena "${id}" ni registrirana`);
  if (transitioning) return;
  transitioning = true;

  const root = ui();
  const prevEl = currentEl;
  const prev = current;

  // Nova plast se pripravi POD staro, nato se stara umakne.
  const el = document.createElement('section');
  el.className = 'screen';
  el.dataset.scene = id;
  el.dataset.anim = 'in';
  root.appendChild(el);

  document.body.dataset.scene = id;
  await scene.enter(el, params);

  current = scene;
  currentEl = el;

  if (prev) {
    if (prevEl) {
      prevEl.dataset.anim = 'out';
      prevEl.style.pointerEvents = 'none';
      const gone = () => prevEl.remove();
      prevEl.addEventListener('animationend', gone, { once: true });
      setTimeout(gone, 900); // varovalo, če animationend ne pride (ozadje)
    }
    try { prev.exit?.(); } catch (e) { console.warn('exit', prev.id, e); }
  }

  startLoop();
  transitioning = false;
  return el;
}

/* ── rAF zanka: teče samo, če jo trenutna scena potrebuje ───────── */

function startLoop() {
  const needs = typeof current?.update === 'function';
  if (!needs) {
    if (rafId) cancelAnimationFrame(rafId);
    rafId = 0;
    return;
  }
  if (rafId) return;
  lastT = performance.now();
  const tick = (t) => {
    const dt = Math.min(0.05, (t - lastT) / 1000);
    lastT = t;
    try { current.update(dt); } catch (e) { console.warn('update', e); }
    rafId = requestAnimationFrame(tick);
  };
  rafId = requestAnimationFrame(tick);
}

document.addEventListener('visibilitychange', () => {
  const visible = document.visibilityState === 'visible';
  if (!visible && rafId) {
    cancelAnimationFrame(rafId);
    rafId = 0;
  } else if (visible) {
    startLoop();
  }
  try { current?.onVisibility?.(visible); } catch (e) { console.warn('onVisibility', e); }
});
