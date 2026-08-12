/**
 * Vnosni gradniki — engine je LASTNIK vsega vnosa (CONTRACTS §6).
 *
 * Modi opišejo samo `task.input`; risanje, dotik, dostopnost in videz so tukaj.
 * Zato so vsi zasloni na dotik enaki: ista masa gumba, isti ritem, iste tarče.
 *
 *   mount(container, inputSpec, { onAnswer, disabled })
 *     -> { destroy(), setDisabled(b), highlight(value) }
 *
 * Načela:
 *  - Vsak pritisk se sledi po `pointerId`. Dva prsta hkrati (splitKeypad) sta
 *    dva neodvisna pritiska; en prst nikoli ne "ukrade" tipke drugemu.
 *  - Nič `click`, nič `touch*`, nič `<input>` — nativna tipkovnica se ne odpre.
 *  - Animiramo SAMO `transform` in `opacity`. Senca se ne animira; pritisnjeno
 *    stanje prekriža dva sloja senc (::before dvignjena, ::after pritisnjena).
 *  - Tipka NE pove, ali je odgovor pravilen. To je naloga scene.
 *  - Barva ne nosi pomena: pravilno se poudari z obročem in umirjenim zatemnitvijo
 *    ostalih, nikoli z zeleno/rdečo.
 *
 * Vidna hierarhija: kar otrok BERE (izbire), je na kosti/papirju; kar otrok
 * UPRAVLJA (tipkovnice), je temno terensko orodje, osvetljeno s svetilko.
 */

import { t, formatNumber } from '../content/i18n.js';

/* ══════════════════════════════════════════════════════════════════════════
   Slog — vgnezden, da gradnik deluje tudi v dev/widgets-lab.html
   ══════════════════════════════════════════════════════════════════════════ */

const STYLE_ID = 'da-style-input-widgets';

const CSS = `
.iw {
  display: grid;
  align-self: stretch;
  min-height: 0;
  font-family: var(--font-ui);
  transition: opacity var(--dur-ui) var(--ease-ui);
}
.iw[data-disabled] { opacity: 0.5; }
.iw[data-disabled] .iw-key { pointer-events: none; }

/* ── Tipka: masa, brez pomena v barvi ─────────────────────────────────── */
.iw-key {
  -webkit-appearance: none;
  appearance: none;
  position: relative;
  border: 0;
  margin: 0;
  padding: var(--sp-1);
  min-width: var(--tap);
  min-height: var(--tap);
  display: grid;
  place-items: center;
  border-radius: var(--r-md);
  color: var(--bone-50);
  background: linear-gradient(180deg, var(--night-600), var(--night-700));
  box-shadow: var(--sh-inset), inset 0 0 0 1px color-mix(in srgb, var(--night-500) 80%, transparent);
  cursor: pointer;
  touch-action: none;
  -webkit-user-select: none;
  user-select: none;
  -webkit-tap-highlight-color: transparent;
  transition: transform var(--dur-enter) var(--ease-enter), opacity var(--dur-ui) var(--ease-ui);
}
.iw-key::before,
.iw-key::after {
  content: "";
  position: absolute;
  inset: 0;
  border-radius: inherit;
  pointer-events: none;
  transition: opacity var(--dur-micro) var(--ease-micro);
}
.iw-key::before { box-shadow: var(--sh-raised); opacity: 1; }
.iw-key::after {
  box-shadow: var(--sh-press);
  background: color-mix(in srgb, var(--night-900) 20%, transparent);
  opacity: 0;
}
.iw-key[data-pressed] {
  transform: scale(0.955);
  transition-duration: var(--dur-micro);
  transition-timing-function: var(--ease-micro);
}
.iw-key[data-pressed]::before { opacity: 0; }
.iw-key[data-pressed]::after { opacity: 1; }
.iw-key:focus-visible { outline: 3px solid var(--lantern-300); outline-offset: 3px; }
.iw-key[data-off] { opacity: 0.38; cursor: default; }

/* Poudarek pravilne vrednosti: miren obroč, brez utripanja. */
.iw-key[data-hl] {
  z-index: 1;
  box-shadow: var(--sh-inset), inset 0 0 0 3px var(--lantern-400);
}
.iw[data-guiding] .iw-key:not([data-hl]) { opacity: 0.62; }

.iw-label {
  position: relative;
  z-index: 1;
  font-family: var(--font-learn);
  font-weight: 700;
  letter-spacing: 0.04em;
  line-height: 1;
  font-size: min(9vw, 38px);
}
.iw-ico {
  position: relative;
  z-index: 1;
  width: min(9vw, 34px);
  height: min(9vw, 34px);
  display: block;
}
.iw-ico svg { width: 100%; height: 100%; display: block; }

/* Potrditev je edina tipka v barvi svetilke — je dejanje, ne ocena. */
.iw-key--confirm {
  color: var(--night-900);
  background: linear-gradient(180deg, var(--lantern-400), var(--lantern-500));
  box-shadow: var(--sh-inset), inset 0 0 0 1px color-mix(in srgb, var(--lantern-700) 60%, transparent);
}
.iw-key--erase {
  color: color-mix(in srgb, var(--bone-50) 82%, transparent);
  background: linear-gradient(180deg, var(--night-700), var(--night-800));
}

/* ══ Izbire ══════════════════════════════════════════════════════════════ */
.iw--choices { align-content: center; gap: var(--sp-3); }
.iw--choices[data-flow="grid"][data-count="2"] { grid-template-columns: 1fr 1fr; grid-auto-rows: minmax(var(--tap), min(52vw, 236px)); }
.iw--choices[data-flow="grid"][data-count="3"] { grid-template-columns: repeat(4, 1fr); grid-auto-rows: minmax(var(--tap), min(34vw, 152px)); }
.iw--choices[data-flow="grid"][data-count="3"] > .iw-card { grid-column: span 2; }
.iw--choices[data-flow="grid"][data-count="3"] > .iw-card:nth-child(3) { grid-column: 2 / span 2; }
.iw--choices[data-flow="grid"][data-count="4"] { grid-template-columns: 1fr 1fr; grid-auto-rows: minmax(var(--tap), min(34vw, 152px)); }
.iw--choices[data-flow="rows"] { grid-template-columns: 1fr; }
.iw--choices[data-flow="rows"][data-count="2"] { grid-auto-rows: minmax(var(--tap), min(30vw, 128px)); }
.iw--choices[data-flow="rows"][data-count="3"] { grid-auto-rows: minmax(var(--tap), min(24vw, 106px)); }
.iw--choices[data-flow="rows"][data-count="4"] { grid-auto-rows: minmax(var(--tap), min(20vw, 84px)); }

/* Kartica = papirnat listič iz terenskega zvezka. */
.iw-card {
  -webkit-appearance: none;
  appearance: none;
  position: relative;
  border: 0;
  margin: 0;
  padding: var(--sp-2) var(--sp-3);
  min-height: var(--tap);
  display: grid;
  place-items: center;
  gap: var(--sp-1);
  border-radius: var(--r-lg);
  color: var(--ink-900);
  background: linear-gradient(176deg, var(--bone-50) 42%, var(--bone-100));
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--bone-300) 78%, transparent);
  cursor: pointer;
  touch-action: none;
  overflow: hidden;
  -webkit-user-select: none;
  user-select: none;
  -webkit-tap-highlight-color: transparent;
  transition: transform var(--dur-enter) var(--ease-enter), opacity var(--dur-ui) var(--ease-ui);
}
.iw-card::before,
.iw-card::after {
  content: "";
  position: absolute;
  inset: 0;
  border-radius: inherit;
  pointer-events: none;
  transition: opacity var(--dur-micro) var(--ease-micro);
}
.iw-card::before { box-shadow: var(--sh-raised); opacity: 1; }
.iw-card::after {
  box-shadow: var(--sh-press);
  background: color-mix(in srgb, var(--night-900) 10%, transparent);
  opacity: 0;
}
.iw-card[data-pressed] {
  transform: scale(0.965);
  transition-duration: var(--dur-micro);
  transition-timing-function: var(--ease-micro);
}
.iw-card[data-pressed]::before { opacity: 0; }
.iw-card[data-pressed]::after { opacity: 1; }
.iw-card:focus-visible { outline: 3px solid var(--lantern-300); outline-offset: 3px; }
.iw-card[data-hl] {
  z-index: 1;
  box-shadow: inset 0 0 0 3px var(--lantern-500);
}
/* Ostale kartice se umaknejo, a ostanejo papir — ne sivo blato. */
.iw--choices[data-guiding] .iw-card:not([data-hl]) { opacity: 0.82; }

.iw-glyph {
  position: relative;
  z-index: 1;
  font-family: var(--font-learn);
  font-weight: 700;
  letter-spacing: 0.04em;
  line-height: 1.1;
  text-align: center;
  overflow-wrap: anywhere;
}
.iw-glyph[data-size="xl"] { font-size: min(20vw, 92px); line-height: 1; }
.iw-glyph[data-size="lg"] { font-size: min(14vw, 60px); line-height: 1; }
.iw-glyph[data-size="md"] { font-size: min(7.4vw, 33px); }
.iw-glyph[data-size="sm"] { font-size: min(5.8vw, 25px); }
.iw-emoji {
  position: relative;
  z-index: 1;
  font-size: min(15vw, 64px);
  line-height: 1;
  letter-spacing: normal;
}

/* Slika: pod njo je vedno lep nadomestek, zato manjkajoča datoteka ne moti. */
.iw-figure { position: relative; z-index: 1; width: 100%; height: 100%; display: grid; place-items: center; }
.iw-figure > svg,
.iw-figure > img { grid-area: 1 / 1; width: 100%; height: 100%; object-fit: contain; display: block; }
.iw-figure > img { opacity: 0; transition: opacity var(--dur-ui) var(--ease-ui); }
.iw-figure > img[data-ready] { opacity: 1; }
.iw-caption {
  position: relative;
  z-index: 1;
  font-family: var(--font-learn);
  font-weight: 700;
  letter-spacing: 0.04em;
  font-size: var(--fs-small);
  color: var(--ink-600);
}

/* ══ Številčnice ═════════════════════════════════════════════════════════ */
.iw--pad { grid-template-rows: auto minmax(0, 1fr); gap: var(--sp-3); }
.iw-keys {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  grid-auto-rows: minmax(var(--tap), 1fr);
  gap: var(--sp-3);
}

/* Odčitek = listič v terenskem zvezku, na katerega otrok piše. */
.iw-readout {
  position: relative;
  display: grid;
  place-items: center;
  min-height: 76px;
  padding: var(--sp-2) var(--sp-4);
  border-radius: var(--r-lg);
  background: linear-gradient(176deg, var(--bone-50) 45%, var(--bone-100));
  box-shadow: var(--sh-raised), inset 0 0 0 1px color-mix(in srgb, var(--bone-300) 78%, transparent);
  overflow: hidden;
}
.iw-readout-value {
  grid-area: 1 / 1;
  font-family: var(--font-learn);
  font-weight: 700;
  letter-spacing: 0.06em;
  line-height: 1;
  color: var(--ink-900);
  transition: opacity var(--dur-ui) var(--ease-ui);
}
.iw-readout[data-size="lg"] .iw-readout-value { font-size: min(15vw, 62px); }
.iw-readout[data-size="md"] .iw-readout-value { font-size: min(10vw, 44px); }
.iw-readout-value[data-ghost] { color: var(--ink-600); opacity: 0.38; }
.iw-slots { grid-area: 1 / 1; display: flex; align-items: center; gap: var(--sp-2); }
.iw-slots[hidden] { display: none; }
.iw-slot {
  width: min(5vw, 22px);
  height: 4px;
  border-radius: var(--r-pill);
  background: color-mix(in srgb, var(--bone-300) 95%, transparent);
}
.iw-slot--break { width: var(--sp-2); height: 4px; background: transparent; }

/* ══ Deljena številčnica: levo desetice, desno enice ═════════════════════ */
.iw--split { grid-template-columns: 1fr 1fr; gap: var(--sp-4); }
.iw-panel { display: grid; grid-template-rows: auto minmax(0, 1fr); gap: var(--sp-2); min-height: 0; }
.iw-panel-cap {
  font-size: var(--fs-small);
  font-weight: 600;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  text-align: center;
  color: color-mix(in srgb, var(--lantern-300) 82%, transparent);
}
.iw-panel-keys {
  display: grid;
  grid-template-columns: 1fr 1fr;
  grid-auto-rows: minmax(var(--tap), 1fr);
  gap: var(--sp-3);
}
.iw-panel-keys .iw-label { font-size: min(7.6vw, 32px); }
/* Izbrana tipka ostane prižgana — to je odčitek, prostorsko pri svoji mestni vrednosti. */
.iw-key[data-on] {
  color: var(--night-900);
  background: linear-gradient(180deg, var(--lantern-400), var(--lantern-500));
  box-shadow: var(--sh-inset), inset 0 0 0 1px color-mix(in srgb, var(--lantern-700) 55%, transparent);
}
.iw-settle {
  position: absolute;
  z-index: 1;
  left: var(--sp-3);
  right: var(--sp-3);
  bottom: var(--sp-2);
  height: 3px;
  border-radius: var(--r-pill);
  background: color-mix(in srgb, var(--night-900) 55%, transparent);
  transform: scaleX(0);
  transform-origin: left center;
  animation: iw-settle 340ms linear forwards;
}
@keyframes iw-settle { to { transform: scaleX(1); } }

/* ══ Sledenje (zunanji modul) in nadomestna sporočila ════════════════════ */
.iw--trace { grid-template-rows: minmax(0, 1fr); }
.iw-host { display: grid; min-height: 0; }
.iw-note {
  display: grid;
  place-items: center;
  padding: var(--sp-5);
  border-radius: var(--r-lg);
  background: color-mix(in srgb, var(--night-700) 88%, transparent);
  box-shadow: inset 0 0 0 1px var(--night-500);
  color: color-mix(in srgb, var(--bone-50) 78%, transparent);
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
    else if (key === 'dataset') Object.assign(el.dataset, value);
    else el.setAttribute(key, value === true ? '' : String(value));
  }
  for (const kid of kids) if (kid) el.append(kid);
  return el;
}

/** Dolžina v znakih, ki jih otrok vidi (emoji šteje kot en znak). */
function glyphLength(text) {
  return Array.from(String(text)).length;
}

const ICON_ERASE =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" ' +
  'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
  '<path d="M9.2 5h9.3a2.5 2.5 0 0 1 2.5 2.5v9a2.5 2.5 0 0 1-2.5 2.5H9.2L2.7 12z"/>' +
  '<path d="M16.6 9.4 12 14M12 9.4 16.6 14"/></svg>';

const ICON_CONFIRM =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" ' +
  'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
  '<path d="M4.6 12.6 9.6 17.6 19.6 6.6"/></svg>';

/** Nadomestek za manjkajočo sliko: kamnita plast s fosilnim odtisom. */
function fossilPlaceholder(seedText) {
  const seed = Array.from(String(seedText || '')).reduce((a, c) => a + c.codePointAt(0), 0);
  const tilt = (seed % 24) - 12;
  return (
    '<svg viewBox="0 0 120 120" aria-hidden="true" focusable="false">' +
    '<defs><linearGradient id="iwg" x1="0" y1="0" x2="0" y2="1">' +
    '<stop offset="0" stop-color="var(--bone-100)"/>' +
    '<stop offset="1" stop-color="var(--bone-300)"/>' +
    '</linearGradient></defs>' +
    '<rect x="6" y="6" width="108" height="108" rx="18" fill="url(#iwg)"/>' +
    '<g transform="rotate(' + tilt + ' 60 60)" fill="none" stroke="var(--ink-600)" ' +
    'stroke-opacity=".42" stroke-width="4" stroke-linecap="round">' +
    '<path d="M34 78c10-30 26-42 52-42"/>' +
    '<path d="M42 84c8-24 22-34 44-34"/>' +
    '<path d="M46 62h0M54 54h0M64 47h0M75 43h0"/>' +
    '</g></svg>'
  );
}

/* ══════════════════════════════════════════════════════════════════════════
   Poslušalci in pritisk
   ══════════════════════════════════════════════════════════════════════════ */

/** Beleži VSE poslušalce, da jih destroy() odstrani do zadnjega. */
function createBinder() {
  const bound = [];
  return {
    on(el, type, fn, opts) {
      el.addEventListener(type, fn, opts);
      bound.push({ el, type, fn, opts });
    },
    removeAll() {
      for (const b of bound) b.el.removeEventListener(b.type, b.fn, b.opts);
      bound.length = 0;
    }
  };
}

/**
 * Naredi element odziven na dotik.
 *
 * Sledenje po `pointerId` + `setPointerCapture`: vsak prst ima svojo tipko,
 * zato dva palca hkrati delujeta neodvisno (deljena številčnica). Prst, ki
 * zdrsne s tipke, jo spusti brez sprožitve — otrok lahko premisli.
 */
function makePressable(el, binder, { onPress, isBlocked }) {
  let activeId = null;

  function setPressed(on) {
    if (on) el.dataset.pressed = '';
    else delete el.dataset.pressed;
  }

  function inside(event) {
    const r = el.getBoundingClientRect();
    const slop = 10;
    return (
      event.clientX >= r.left - slop &&
      event.clientX <= r.right + slop &&
      event.clientY >= r.top - slop &&
      event.clientY <= r.bottom + slop
    );
  }

  function release() {
    if (activeId === null) return;
    try {
      if (el.hasPointerCapture(activeId)) el.releasePointerCapture(activeId);
    } catch (e) {
      /* zajetje je lahko že sproščeno — ni pomembno */
    }
    activeId = null;
    setPressed(false);
  }

  binder.on(el, 'pointerdown', (event) => {
    if (activeId !== null) return; // tipka je že pod drugim prstom
    if (typeof event.button === 'number' && event.button > 0) return;
    if (isBlocked()) return;
    activeId = event.pointerId;
    try {
      el.setPointerCapture(event.pointerId);
    } catch (e) {
      /* brez zajetja delamo naprej; spust ujamemo prek pointercancel */
    }
    setPressed(true);
    event.preventDefault(); // brez sintetičnega klika, brez fokusa ob dotiku
  });

  binder.on(el, 'pointermove', (event) => {
    if (event.pointerId !== activeId) return;
    setPressed(inside(event));
  });

  binder.on(el, 'pointerup', (event) => {
    if (event.pointerId !== activeId) return;
    const hit = inside(event);
    release();
    if (hit && !isBlocked()) onPress();
  });

  binder.on(el, 'pointercancel', (event) => {
    if (event.pointerId === activeId) release();
  });

  binder.on(el, 'pointerleave', (event) => {
    if (event.pointerId === activeId) setPressed(false);
  });

  binder.on(el, 'lostpointercapture', (event) => {
    if (event.pointerId === activeId) release();
  });

  // Tipkovnica je samo za dostopnost na namizju; otroški vnos je dotik.
  binder.on(el, 'keydown', (event) => {
    if (event.key !== 'Enter' && event.key !== ' ' && event.key !== 'Spacebar') return;
    event.preventDefault();
    if (isBlocked()) return;
    setPressed(true);
    onPress();
  });

  binder.on(el, 'keyup', (event) => {
    if (event.key === 'Enter' || event.key === ' ' || event.key === 'Spacebar') setPressed(false);
  });

  return { el, release };
}

/* ══════════════════════════════════════════════════════════════════════════
   Skupno ogrodje gradnika
   ══════════════════════════════════════════════════════════════════════════ */

function createShell(container, kind, ariaLabel) {
  ensureStyles();
  const root = h('div', { class: 'iw iw--' + kind, role: 'group', 'aria-label': ariaLabel });
  const binder = createBinder();
  const presses = [];
  const timers = [];

  const shell = {
    root,
    binder,
    disabled: false,
    dead: false,

    /** Registrira tipko: pritisk s sledenjem po pointerId + dostopnost. */
    key(el, onPress, extraBlocked) {
      const press = makePressable(el, binder, {
        onPress,
        isBlocked: () => shell.disabled || shell.dead || (extraBlocked ? extraBlocked() : false)
      });
      presses.push(press);
      return el;
    },

    /** Vsi časovniki gredo skozi to funkcijo, da jih destroy() zanesljivo pobriše. */
    timer(fn, ms) {
      const id = setTimeout(() => {
        const at = timers.indexOf(id);
        if (at >= 0) timers.splice(at, 1);
        if (!shell.dead) fn();
      }, ms);
      timers.push(id);
      return id;
    },

    clearTimer(id) {
      const at = timers.indexOf(id);
      if (at >= 0) timers.splice(at, 1);
      clearTimeout(id);
    },

    applyDisabled(next) {
      shell.disabled = !!next;
      if (shell.disabled) root.dataset.disabled = '';
      else delete root.dataset.disabled;
      for (const press of presses) {
        press.release();
        press.el.setAttribute('aria-disabled', shell.disabled ? 'true' : 'false');
      }
    },

    teardown() {
      shell.dead = true;
      for (const id of timers) clearTimeout(id);
      timers.length = 0;
      for (const press of presses) press.release();
      presses.length = 0;
      binder.removeAll();
      root.remove();
    }
  };

  container.append(root);
  return shell;
}

/* ══════════════════════════════════════════════════════════════════════════
   1. Izbire — 2–4 velike kartice
   ══════════════════════════════════════════════════════════════════════════ */

function choiceText(choice) {
  if (choice.label !== undefined && choice.label !== null && choice.label !== '') return String(choice.label);
  if (choice.glyph) return String(choice.glyph);
  if (choice.emoji) return String(choice.emoji);
  if (choice.value === undefined || choice.value === null) return '';
  return String(choice.value);
}

function glyphSize(text) {
  const n = glyphLength(text);
  if (n <= 1) return 'xl';
  if (n <= 3) return 'lg';
  if (n <= 9) return 'md';
  return 'sm';
}

function buildChoiceBody(choice, binder) {
  const text = choiceText(choice);

  if (choice.image) {
    const figure = h('span', { class: 'iw-figure' });
    // Kamnita plast je narisana PRVA in ostane spodaj: če slike ni, kartica
    // še vedno zgleda namerno, brez počenega ikone-nadomestka.
    figure.insertAdjacentHTML('beforeend', fossilPlaceholder(text || choice.image));
    const img = h('img', { src: choice.image, alt: '', decoding: 'async' });
    binder.on(img, 'load', () => { img.dataset.ready = ''; });
    figure.append(img);
    return choice.label ? [figure, h('span', { class: 'iw-caption', text: String(choice.label) })] : [figure];
  }

  if (choice.emoji && !choice.label && !choice.glyph) {
    return [h('span', { class: 'iw-emoji', text: String(choice.emoji) })];
  }

  const parts = [];
  if (choice.emoji) parts.push(h('span', { class: 'iw-emoji', text: String(choice.emoji) }));
  parts.push(
    h('span', {
      class: 'iw-glyph',
      'data-size': choice.emoji ? 'sm' : glyphSize(text),
      text
    })
  );
  return parts;
}

function buildChoices(container, spec, onAnswer, disabled) {
  const list = (Array.isArray(spec.choices) ? spec.choices : []).slice(0, 4);
  const shell = createShell(container, 'choices', t('task.tapAnswer'));

  if (list.length === 0) {
    shell.root.append(h('p', { class: 'iw-note', text: t('errors.generic') }));
    return finishHandle(shell, () => {});
  }

  // Besede potrebujejo širino → vrstice; glifi in števila → mreža.
  const longest = list.reduce((max, c) => Math.max(max, glyphLength(choiceText(c))), 0);
  const hasImage = list.some((c) => !!c.image);
  const flow = !hasImage && longest > 3 ? 'rows' : 'grid';

  shell.root.dataset.flow = flow;
  shell.root.dataset.count = String(list.length);

  const cards = [];
  list.forEach((choice, index) => {
    const label = choice.label || choice.glyph || choice.emoji || String(choice.value);
    const card = h(
      'button',
      {
        type: 'button',
        class: 'iw-card',
        'aria-label': t('a11y.answerChoice', { value: label }),
        'aria-disabled': 'false'
      },
      ...buildChoiceBody(choice, shell.binder)
    );
    card.dataset.index = String(index);
    shell.key(card, () => onAnswer(choice.value));
    cards.push({ el: card, value: choice.value });
    shell.root.append(card);
  });

  function highlight(value) {
    const cleared = value === null || value === undefined;
    if (cleared) delete shell.root.dataset.guiding;
    else shell.root.dataset.guiding = '';
    for (const card of cards) {
      if (!cleared && sameValue(card.value, value)) card.el.dataset.hl = '';
      else delete card.el.dataset.hl;
    }
  }

  if (disabled) shell.applyDisabled(true);
  return finishHandle(shell, highlight);
}

/* ══════════════════════════════════════════════════════════════════════════
   2./3. Številčnica in vnos števk
   ══════════════════════════════════════════════════════════════════════════ */

function padKey(label, aria, extraClass) {
  return h(
    'button',
    { type: 'button', class: 'iw-key' + (extraClass ? ' ' + extraClass : ''), 'aria-label': aria, 'aria-disabled': 'false' },
    h('span', { class: 'iw-label', text: label })
  );
}

function iconKey(iconHtml, aria, extraClass) {
  const key = h('button', {
    type: 'button',
    class: 'iw-key ' + extraClass,
    'aria-label': aria,
    'aria-disabled': 'false'
  });
  key.append(h('span', { class: 'iw-ico', html: iconHtml }));
  return key;
}

function buildPad(container, spec, onAnswer, disabled, kind) {
  const grouped = kind === 'digitEntry';
  const maxDigits = clampInt(spec.maxDigits, 1, 7, grouped ? 7 : 3);
  const shell = createShell(container, 'pad', t('task.buildNumber'));
  shell.root.classList.add('iw--' + kind);

  let digits = [];
  let target = null;

  const readout = h('div', {
    class: 'iw-readout',
    'data-size': maxDigits > 3 ? 'md' : 'lg',
    role: 'status',
    'aria-live': 'polite',
    'aria-atomic': 'true'
  });
  const value = h('span', { class: 'iw-readout-value learn' });
  const slots = h('div', { class: 'iw-slots', 'aria-hidden': 'true' });
  buildSlots(slots, maxDigits, grouped);
  readout.append(slots, value);

  const keys = h('div', { class: 'iw-keys' });
  const digitKeys = new Map();

  for (let n = 1; n <= 9; n += 1) {
    const key = padKey(formatNumber(n), t('a11y.digit', { n }));
    shell.key(key, () => pushDigit(String(n)));
    digitKeys.set(String(n), key);
    keys.append(key);
  }

  const eraseKey = iconKey(ICON_ERASE, t('a11y.erase'), 'iw-key--erase');
  shell.key(eraseKey, popDigit, () => digits.length === 0);
  keys.append(eraseKey);

  const zero = padKey(formatNumber(0), t('a11y.digit', { n: 0 }));
  shell.key(zero, () => pushDigit('0'));
  digitKeys.set('0', zero);
  keys.append(zero);

  const confirmKey = iconKey(ICON_CONFIRM, t('a11y.confirm'), 'iw-key--confirm');
  shell.key(confirmKey, commit, () => digits.length === 0);
  keys.append(confirmKey);

  shell.root.append(readout, keys);

  function pushDigit(digit) {
    // Vodilna ničla se ne kopiči: "0" nato "5" je 5, ne 05.
    if (digits.length === 1 && digits[0] === '0' && maxDigits > 1) digits = [];
    if (digits.length >= maxDigits) return;
    digits.push(digit);
    render();
  }

  function popDigit() {
    if (digits.length === 0) return;
    digits.pop();
    render();
  }

  function commit() {
    if (digits.length === 0) return;
    const answer = Number(digits.join(''));
    // Listič je oddan: odčitek se sprazni PRED sporočilom sceni, da gradnik
    // nikoli ne obvisi s staro števko (scena lahko v onAnswer ostane pri istem
    // gradniku in samo pokliče highlight()).
    digits = [];
    render();
    onAnswer(answer);
  }

  function render() {
    const empty = digits.length === 0;
    const ghost = empty && target !== null;

    if (empty && !ghost) {
      value.textContent = '';
      slots.hidden = false;
    } else {
      slots.hidden = true;
      value.textContent = grouped
        ? formatNumber(Number((ghost ? target : digits.join('')) || 0))
        : String(ghost ? target : digits.join(''));
    }
    if (ghost) value.dataset.ghost = '';
    else delete value.dataset.ghost;

    eraseKey.toggleAttribute('data-off', empty);
    confirmKey.toggleAttribute('data-off', empty);
    renderGuide();
  }

  /** Med popravkom vodi otroka po eno števko naenkrat. */
  function renderGuide() {
    for (const key of digitKeys.values()) delete key.dataset.hl;
    delete confirmKey.dataset.hl;

    if (target === null) {
      delete shell.root.dataset.guiding;
      return;
    }
    shell.root.dataset.guiding = '';

    const typed = digits.join('');
    if (!target.startsWith(typed)) return; // otrok je zavil drugam — brez siljenja
    if (typed.length === target.length) {
      confirmKey.dataset.hl = '';
      return;
    }
    const next = digitKeys.get(target.charAt(typed.length));
    if (next) next.dataset.hl = '';
  }

  function highlight(next) {
    target = next === null || next === undefined || next === '' ? null : String(next);
    if (target !== null && !/^\d+$/.test(target)) target = null;
    render();
  }

  render();
  if (disabled) shell.applyDisabled(true);
  return finishHandle(shell, highlight);
}

function buildSlots(host, count, grouped) {
  host.replaceChildren();
  for (let i = 0; i < count; i += 1) {
    const remaining = count - i;
    if (grouped && i > 0 && remaining % 3 === 0) host.append(h('span', { class: 'iw-slot iw-slot--break' }));
    host.append(h('span', { class: 'iw-slot' }));
  }
}

/* ══════════════════════════════════════════════════════════════════════════
   4. Deljena številčnica — levo desetice, desno enice (dva palca hkrati)
   ══════════════════════════════════════════════════════════════════════════ */

const SETTLE_MS = 340;

function buildSplitPad(container, spec, onAnswer, disabled) {
  const shell = createShell(container, 'split', t('task.buildNumber'));
  const asDigit = spec.tensStyle === 'digit';

  let tens = null;
  let ones = null;
  let settleId = null;

  const tensKeys = new Map();
  const onesKeys = new Map();

  /**
   * Desetice so privzeto zapisane RAZŠIRJENO (10, 20 … 90): prižgani "40" in "7"
   * skupaj že sama povesta 47, zato deljena številčnica ne potrebuje odčitka in
   * vseh 20 tipk ostane v palčni coni pri polni velikosti tarče.
   */
  const tensLabel = (v) => formatNumber(asDigit ? v / 10 : v);
  const onesLabel = (v) => formatNumber(v);

  const tensPanel = buildPanel(t('place.label.tens'), [10, 20, 30, 40, 50, 60, 70, 80, 90, 0], tensKeys, tensLabel, (v) => {
    tens = v;
    afterPick();
  });

  const onesPanel = buildPanel(t('place.label.ones'), [1, 2, 3, 4, 5, 6, 7, 8, 9, 0], onesKeys, onesLabel, (v) => {
    ones = v;
    afterPick();
  });

  shell.root.append(tensPanel, onesPanel);

  function buildPanel(caption, values, registry, labelFor, onPick) {
    const panel = h('div', { class: 'iw-panel', role: 'group', 'aria-label': caption });
    panel.append(h('span', { class: 'iw-panel-cap', text: caption }));
    const grid = h('div', { class: 'iw-panel-keys' });
    for (const v of values) {
      const label = labelFor(v);
      const key = padKey(label, t('a11y.answerChoice', { value: label }));
      key.setAttribute('aria-pressed', 'false');
      shell.key(key, () => onPick(v));
      registry.set(v, key);
      grid.append(key);
    }
    panel.append(grid);
    return panel;
  }

  /** Po vsakem izboru: osveži prižgane tipke in prestavi odloženo potrditev. */
  function afterPick() {
    if (settleId !== null) {
      shell.clearTimer(settleId);
      settleId = null;
    }
    paint();
    if (tens === null || ones === null) return;
    settleId = shell.timer(() => {
      settleId = null;
      const total = tens + ones;
      paint();
      onAnswer(total);
    }, SETTLE_MS);
  }

  function paint() {
    paintPanel(tensKeys, tens);
    paintPanel(onesKeys, ones);
  }

  function paintPanel(registry, picked) {
    for (const [v, key] of registry) {
      const on = picked !== null && v === picked;
      key.toggleAttribute('data-on', on);
      key.setAttribute('aria-pressed', on ? 'true' : 'false');
      const bar = key.querySelector('.iw-settle');
      const wantBar = on && settleId !== null;
      if (wantBar && !bar) key.append(h('i', { class: 'iw-settle', 'aria-hidden': 'true' }));
      else if (!wantBar && bar) bar.remove();
    }
  }

  function highlight(next) {
    const clear = next === null || next === undefined || !Number.isFinite(Number(next));
    if (clear) delete shell.root.dataset.guiding;
    else shell.root.dataset.guiding = '';

    const num = clear ? 0 : Math.abs(Math.trunc(Number(next)));
    const wantTens = Math.floor((num % 100) / 10) * 10;
    const wantOnes = num % 10;

    for (const [v, key] of tensKeys) key.toggleAttribute('data-hl', !clear && v === wantTens);
    for (const [v, key] of onesKeys) key.toggleAttribute('data-hl', !clear && v === wantOnes);
  }

  paint();
  if (disabled) shell.applyDisabled(true);
  return finishHandle(shell, highlight);
}

/* ══════════════════════════════════════════════════════════════════════════
   5. Sledenje — dinamični uvoz tujega modula
   ══════════════════════════════════════════════════════════════════════════ */

function buildTrace(container, spec, opts) {
  ensureStyles();
  const root = h('div', { class: 'iw iw--trace' });
  const host = h('div', { class: 'iw-host' });
  root.append(host);
  container.append(root);

  let inner = null;
  let dead = false;
  let pendingDisabled = !!opts.disabled;
  let pendingHighlight;

  import('./trace-widget.js')
    .then((mod) => {
      if (dead) return;
      if (typeof mod.mount !== 'function') throw new Error('trace-widget.js nima mount()');
      inner = mod.mount(host, spec, { onAnswer: opts.onAnswer, disabled: pendingDisabled });
      if (pendingDisabled) inner.setDisabled?.(true);
      if (pendingHighlight !== undefined) inner.highlight?.(pendingHighlight);
    })
    .catch((err) => {
      console.warn('input-widgets: sledenje ni na voljo', err);
      if (dead) return;
      host.replaceChildren(h('p', { class: 'iw-note', text: t('errors.generic') }));
    });

  return {
    destroy() {
      dead = true;
      try {
        inner?.destroy?.();
      } catch (err) {
        console.warn('input-widgets: napaka pri destroy sledenja', err);
      }
      inner = null;
      root.remove();
    },
    setDisabled(next) {
      pendingDisabled = !!next;
      if (pendingDisabled) root.dataset.disabled = '';
      else delete root.dataset.disabled;
      inner?.setDisabled?.(pendingDisabled);
    },
    highlight(value) {
      pendingHighlight = value;
      inner?.highlight?.(value);
    }
  };
}

/* ══════════════════════════════════════════════════════════════════════════
   Skupno
   ══════════════════════════════════════════════════════════════════════════ */

function sameValue(a, b) {
  if (a === b) return true;
  if (a === null || a === undefined || b === null || b === undefined) return false;
  if (typeof a === 'object' || typeof b === 'object') return JSON.stringify(a) === JSON.stringify(b);
  return String(a) === String(b);
}

function clampInt(raw, min, max, fallback) {
  const n = Number(raw);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, Math.trunc(n)));
}

function finishHandle(shell, highlight) {
  return {
    destroy() {
      shell.teardown();
    },
    setDisabled(next) {
      if (shell.dead) return;
      shell.applyDisabled(next);
    },
    highlight(value) {
      if (shell.dead) return;
      highlight(value);
    }
  };
}

function buildFallback(container, kind) {
  ensureStyles();
  const root = h('div', { class: 'iw iw--note' }, h('p', { class: 'iw-note', text: t('errors.generic') }));
  container.append(root);
  console.warn('input-widgets: neznana vrsta vnosa "' + kind + '"');
  return {
    destroy() {
      root.remove();
    },
    setDisabled() {},
    highlight() {}
  };
}

/* ══════════════════════════════════════════════════════════════════════════
   Javni vmesnik (CONTRACTS §6)
   ══════════════════════════════════════════════════════════════════════════ */

/**
 * Priklopi vnosni gradnik v podani vsebnik.
 *
 * @param {HTMLElement} container gostitelj (scena ga pred klicem izprazni)
 * @param {{kind:string, choices?:Array, maxDigits?:number, trace?:object}} inputSpec
 * @param {{onAnswer:(value:any)=>void, disabled?:boolean}} options
 * @returns {{destroy:()=>void, setDisabled:(b:boolean)=>void, highlight:(value:any)=>void}}
 */
export function mount(container, inputSpec, options = {}) {
  const spec = inputSpec && typeof inputSpec === 'object' ? inputSpec : {};
  const onAnswer = typeof options.onAnswer === 'function' ? options.onAnswer : () => {};
  const disabled = !!options.disabled;

  if (!container || typeof container.append !== 'function') {
    console.warn('input-widgets: manjka vsebnik');
    return { destroy() {}, setDisabled() {}, highlight() {} };
  }

  switch (spec.kind) {
    case 'choices':
      return buildChoices(container, spec, onAnswer, disabled);
    case 'keypad':
      return buildPad(container, spec, onAnswer, disabled, 'keypad');
    case 'digitEntry':
      return buildPad(container, spec, onAnswer, disabled, 'digitEntry');
    case 'splitKeypad':
      return buildSplitPad(container, spec, onAnswer, disabled);
    case 'trace':
      return buildTrace(container, spec, { onAnswer, disabled });
    default:
      return buildFallback(container, spec.kind);
  }
}

export default { mount };
