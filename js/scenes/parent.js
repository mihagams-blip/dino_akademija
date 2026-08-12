/**
 * Starševski kotiček — edini zaslon aplikacije, ki je namenjen ODRASLEMU.
 *
 * Zakaj obstaja in zakaj je zaklenjen:
 *  - Preklop jezika sme biti SAMO tukaj. Če ga otrok (ki še ne bere) po nesreči
 *    preklopi, ostane brez opore v vseh nalogah — napaka je zanj nepopravljiva.
 *  - Web ne more prebrati sistemske glasnosti. Utišan telefon je torej neviden,
 *    zvočne naloge pa nerešljive. Zato je tu "preizkus zvoka": odrasel pove,
 *    ali zvok sliši; aplikacija tega sama ne more ugotoviti.
 *  - Statistika je INFORMATIVNA, nikoli ocena otroka: koliko rund, kje je,
 *    katere družine nalog se še usedajo. Brez odstotkov "uspešnosti otroka",
 *    brez primerjav, brez zvezdic.
 *
 * Vstopna zapora (brez nativne tipkovnice, brez confirm/prompt):
 *   1) pridrži tri sekunde (šestletnik odneha ali ne razume namena),
 *   2) preprost zmnožek iz poštevanke z izbiro — vsakič drug, žreb iz rng.js.
 *
 * Estetika: ista paleta kot otroški zasloni, a mirna, gosta, informativna —
 * hladne nočne kartice, topla svetilka samo za aktivna stanja in vstopni gumb.
 *
 * Besedila: `tx()` najprej vpraša js/content/i18n.js; ključi, ki jih slovarja
 * (tuji datoteki) še nimata, so v ZASILNEM slovarju spodaj in so zapisani v
 * STATE.md pod "Zahtevane spremembe pogodb". Ko jih agent D doda, zasilni
 * slovar samodejno neha veljati (i18n ima prednost) in ga je moč izbrisati.
 */

import * as store from '../engine/store.js';
import { mulberry32, int, shuffle } from '../engine/rng.js';
import { t, has, lang, setLang, formatNumber, formatPercent, plural, DICTS } from '../content/i18n.js';
import { DINO_IDS } from '../content/dinos.js';

/* ══════════════════════════════════════════════════════════════════════════
   Konstante
   ══════════════════════════════════════════════════════════════════════════ */

const STYLE_ID = 'da-style-parent';
/** Različica podatkovne sheme + predpomnilnika (usklajeno s sw.js). */
const APP_VERSION = 'da.v1';
const HOLD_ENTER_MS = 3000;
const HOLD_RESET_MS = 1600;
/** Koliko šibkih družin nalog največ naštejemo. */
const WEAK_LIMIT = 8;

/* ══════════════════════════════════════════════════════════════════════════
   Zasilna besedila — SAMO ključi, ki jih sl.js/en.js še nimata.
   Ne dodajaj sem ničesar, kar v slovarju že obstaja.
   ══════════════════════════════════════════════════════════════════════════ */

const FALLBACK = {
  sl: {
    'parent.gate.why': 'Ta del je za odrasle.',
    'parent.sound.test': 'Preizkus zvoka',
    'parent.sound.play': 'Predvajaj zvok',
    'parent.sound.ask': 'Ali slišiš ta zvok?',
    'parent.sound.ok': 'Zvok deluje.',
    'parent.sound.help': 'Telefon je najbrž utišan. Preveri stikalo ob strani in glasnost med predvajanjem.',
    'parent.sound.why': 'Spletna stran ne more prebrati sistemske glasnosti, zato to preverimo skupaj.',
    'parent.data.copy': 'Kopiraj besedilo',
    'parent.data.exportFileHint': 'Shrani se kot datoteka .json.',
    'parent.data.importFileHint': 'Izberi datoteko .json s te naprave.',
    'parent.data.selectHint': 'Besedilo je označeno. Pridrži in izberi Kopiraj.',
    'parent.data.resetHold': 'Pridrži za brisanje',
    'parent.diag.sw': 'Service worker',
    'parent.diag.swNone': 'Ni nameščen',
    'parent.diag.swWaiting': 'Se namešča',
    'parent.diag.swInsecure': 'Zahteva HTTPS',
    'parent.diag.voices': 'Glasovi naprave',
    'parent.diag.voicesNone': 'Ni glasov',
    'parent.diag.fps': 'Sličice',
    'parent.diag.cacheImg': 'Predpomnjene slike',
    'parent.diag.measuring': 'Merim …'
  },
  en: {
    'parent.gate.why': 'This part is for grown-ups.',
    'parent.sound.test': 'Sound check',
    'parent.sound.play': 'Play a sound',
    'parent.sound.ask': 'Do you hear this sound?',
    'parent.sound.ok': 'Sound works.',
    'parent.sound.help': 'The phone is probably muted. Check the side switch and the volume while it plays.',
    'parent.sound.why': 'A web page cannot read the system volume, so we check it together.',
    'parent.data.copy': 'Copy as text',
    'parent.data.exportFileHint': 'Saved as a .json file.',
    'parent.data.importFileHint': 'Pick a .json file from this device.',
    'parent.data.selectHint': 'The text is selected. Long-press and choose Copy.',
    'parent.data.resetHold': 'Hold to erase',
    'parent.diag.sw': 'Service worker',
    'parent.diag.swNone': 'Not installed',
    'parent.diag.swWaiting': 'Installing',
    'parent.diag.swInsecure': 'Needs HTTPS',
    'parent.diag.voices': 'Device voices',
    'parent.diag.voicesNone': 'No voices',
    'parent.diag.fps': 'Frames',
    'parent.diag.cacheImg': 'Cached images',
    'parent.diag.measuring': 'Measuring …'
  }
};

/** Prevod s prednostjo i18n; zasilni slovar samo za še nedodane ključe. */
function tx(key, vars) {
  if (has(key)) return t(key, vars);
  const table = FALLBACK[lang()] || FALLBACK.sl;
  const s = table[key] ?? FALLBACK.sl[key] ?? key;
  return vars ? s.replace(/\{(\w+)\}/g, (m, k) => (vars[k] != null ? String(vars[k]) : m)) : s;
}

/* ══════════════════════════════════════════════════════════════════════════
   Slog — vgnezden, da je zaslon samozadosten tudi v dev laboratoriju
   ══════════════════════════════════════════════════════════════════════════ */

const CSS = `
/* ── Glava ─────────────────────────────────────────────────────────────── */
.par-head {
  display: grid;
  grid-template-columns: var(--tap) 1fr var(--tap);
  align-items: center;
  gap: var(--sp-2);
}
.par-icon {
  width: var(--tap);
  height: var(--tap);
  padding: 0;
  display: grid;
  place-items: center;
  border-radius: var(--r-pill);
}
.par-icon svg { width: 26px; height: 26px; }
.par-title {
  font-size: min(5.6vw, 24px);
  font-weight: 600;
  letter-spacing: -0.01em;
  text-align: center;
  color: var(--bone-50);
}

/* ── Vstopna zapora ────────────────────────────────────────────────────── */
.par-gate {
  min-height: 0;
  display: grid;
  align-content: center;
  justify-items: center;
  gap: var(--sp-5);
  text-align: center;
}
.par-gate-lead { max-width: 24ch; }

.par-dial {
  position: relative;
  width: min(52vw, 200px);
  height: min(52vw, 200px);
  padding: 0;
  border: 0;
  background: transparent;
  border-radius: var(--r-pill);
  display: grid;
  place-items: center;
  touch-action: none;
  cursor: pointer;
}
.par-dial-ring {
  position: absolute;
  inset: 0;
  border-radius: var(--r-pill);
  box-shadow:
    inset 0 0 0 2px color-mix(in srgb, var(--night-500) 92%, transparent),
    var(--sh-raised);
  background: radial-gradient(circle at 50% 38%, color-mix(in srgb, var(--night-600) 90%, transparent), var(--night-800) 74%);
}
/* Svetilka se ob pritisku "razgori" — sij je LOČENA plast (art-bible §4). */
.par-dial-halo {
  position: absolute;
  inset: -22%;
  border-radius: var(--r-pill);
  pointer-events: none;
  background: radial-gradient(circle, color-mix(in srgb, var(--lantern-400) 34%, transparent), transparent 62%);
  opacity: 0;
  transform: scale(0.4);
  transition: opacity var(--dur-ui) var(--ease-ui), transform var(--dur-ui) var(--ease-ui);
}
.par-dial-fill {
  position: absolute;
  inset: 9px;
  border-radius: var(--r-pill);
  background: radial-gradient(circle at 50% 40%, var(--lantern-300), var(--lantern-500) 58%, var(--lantern-700));
  transform: scale(0.18);
  transition: transform var(--dur-ui) var(--ease-ui);
}
.par-dial-core {
  position: relative;
  width: 34%;
  height: 34%;
  border-radius: var(--r-pill);
  box-shadow: inset 0 0 0 2px color-mix(in srgb, var(--bone-50) 40%, transparent);
}
.par-dial[data-pressed] .par-dial-halo { opacity: 1; transform: scale(1); }

.par-gate-note { min-height: calc(var(--fs-body) * 1.6); }

/* Zmnožek na papirju — ista "kost" kot učne kartice, a manjša in tiha. */
.par-quiz { display: grid; justify-items: center; gap: var(--sp-4); width: 100%; }
.par-quiz-card {
  display: grid;
  justify-items: center;
  gap: var(--sp-1);
  padding: var(--sp-4) var(--sp-6);
  border-radius: var(--r-lg);
  background:
    radial-gradient(120% 90% at 50% -10%, color-mix(in srgb, var(--lantern-300) 30%, transparent), transparent 62%),
    linear-gradient(180deg, var(--bone-50), var(--bone-100));
  box-shadow: var(--sh-float), inset 0 0 0 1px color-mix(in srgb, var(--bone-300) 60%, transparent);
  animation: par-rise var(--dur-enter) var(--ease-enter) both;
}
.par-quiz-lead {
  font-family: var(--font-ui);
  font-size: var(--fs-small);
  font-weight: 600;
  color: var(--ink-600);
}
.par-quiz-q {
  font-family: var(--font-learn);
  font-weight: 700;
  font-size: min(12vw, 54px);
  letter-spacing: 0.04em;
  color: var(--ink-900);
}
.par-quiz-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: var(--sp-3);
  width: min(100%, 320px);
}
.par-choice {
  min-height: var(--tap);
  padding: var(--sp-2) var(--sp-3);
  border: 0;
  border-radius: var(--r-md);
  font-family: var(--font-learn);
  font-weight: 700;
  font-size: min(7vw, 30px);
  letter-spacing: 0.04em;
  color: var(--bone-50);
  background: color-mix(in srgb, var(--night-600) 92%, transparent);
  box-shadow: inset 0 0 0 1px var(--night-500), var(--sh-raised);
  touch-action: manipulation;
  cursor: pointer;
  transition: transform var(--dur-micro) var(--ease-micro), box-shadow var(--dur-micro) var(--ease-micro);
}
.par-choice[data-pressed] { transform: scale(0.955); box-shadow: var(--sh-press); }

@keyframes par-rise { from { opacity: 0; transform: translate3d(0, 14px, 0); } }

/* ── Telo: gost, drseč seznam kartic ───────────────────────────────────── */
.par-body {
  min-height: 0;
  overflow-y: auto;
  overflow-x: hidden;
  overscroll-behavior: contain;
  -webkit-overflow-scrolling: touch;
  display: grid;
  align-content: start;
  gap: var(--sp-3);
  padding: var(--sp-3) 2px var(--sp-5);
  /* Vsebina se pod glavo in nad nogo raztopi, namesto da se ob njiju odreže. */
  -webkit-mask-image: linear-gradient(180deg, transparent 0, var(--night-900) 18px, var(--night-900) calc(100% - 18px), transparent 100%);
  mask-image: linear-gradient(180deg, transparent 0, var(--night-900) 18px, var(--night-900) calc(100% - 18px), transparent 100%);
}
.par-card {
  display: grid;
  gap: var(--sp-2);
  padding: var(--sp-4) var(--sp-4) var(--sp-3);
  border-radius: var(--r-md);
  background: linear-gradient(180deg,
    color-mix(in srgb, var(--night-700) 94%, transparent),
    color-mix(in srgb, var(--night-800) 94%, transparent));
  box-shadow:
    inset 0 0 0 1px color-mix(in srgb, var(--night-500) 62%, transparent),
    var(--sh-raised);
  animation: par-rise var(--dur-ui) var(--ease-ui) both;
}
.par-card-title {
  font-size: var(--fs-small);
  font-weight: 600;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: color-mix(in srgb, var(--lantern-400) 88%, transparent);
}
.par-rows { display: grid; }
.par-rows > * + * {
  border-top: 1px solid color-mix(in srgb, var(--night-500) 46%, transparent);
}

/* Statična vrstica: oznaka levo, vrednost desno. */
.par-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--sp-3);
  min-height: 44px;
  padding: var(--sp-2) 0;
}
.par-label {
  font-size: var(--fs-small);
  color: color-mix(in srgb, var(--bone-50) 72%, transparent);
}
.par-value {
  font-size: var(--fs-small);
  font-weight: 600;
  color: var(--bone-50);
  text-align: right;
  font-variant-numeric: tabular-nums;
  overflow-wrap: anywhere;
}
.par-value--dim { font-weight: 400; color: color-mix(in srgb, var(--bone-50) 58%, transparent); }

/* Vrstica-gumb: cela vrstica je tap tarča (≥ 64 px). */
.par-row-btn {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--sp-3);
  width: 100%;
  min-height: var(--tap);
  padding: var(--sp-2) 0;
  border: 0;
  background: transparent;
  color: inherit;
  font-family: var(--font-ui);
  text-align: left;
  cursor: pointer;
  touch-action: manipulation;
  transition: transform var(--dur-micro) var(--ease-micro), opacity var(--dur-micro) var(--ease-micro);
}
.par-row-btn[data-pressed] { transform: scale(0.985); opacity: 0.86; }
.par-row-btn:focus-visible { outline: 3px solid var(--lantern-300); outline-offset: 2px; }
.par-row-side { display: flex; align-items: center; gap: var(--sp-3); flex: none; }

/* Stikalo: stanje pove tudi besedilo, nikoli samo barva (art-bible §2). */
.par-sw {
  position: relative;
  width: 54px;
  height: 32px;
  flex: none;
  border-radius: var(--r-pill);
  background: color-mix(in srgb, var(--night-900) 72%, transparent);
  box-shadow: inset 0 0 0 1px var(--night-500);
}
.par-sw::after {
  content: "";
  position: absolute;
  inset: 0;
  border-radius: inherit;
  background: linear-gradient(180deg, var(--lantern-700), var(--lantern-500));
  opacity: 0;
  transition: opacity var(--dur-ui) var(--ease-ui);
}
.par-sw > i {
  position: absolute;
  top: 4px;
  left: 4px;
  width: 24px;
  height: 24px;
  border-radius: var(--r-pill);
  background: var(--bone-50);
  box-shadow: var(--sh-press);
  transform: translate3d(0, 0, 0);
  transition: transform var(--dur-ui) var(--ease-ui);
  z-index: 1;
}
[aria-checked="true"] > .par-row-side > .par-sw::after { opacity: 0.55; }
[aria-checked="true"] > .par-row-side > .par-sw > i { transform: translate3d(22px, 0, 0); }

/* Segmentiran preklop (jezik) */
.par-seg { display: grid; grid-template-columns: 1fr 1fr; gap: var(--sp-2); }
.par-seg-btn {
  position: relative;
  min-height: var(--tap);
  padding: var(--sp-2) var(--sp-3);
  border: 0;
  border-radius: var(--r-md);
  font-family: var(--font-ui);
  font-size: var(--fs-small);
  font-weight: 600;
  color: var(--bone-50);
  background: color-mix(in srgb, var(--night-900) 46%, transparent);
  box-shadow: inset 0 0 0 1px var(--night-500);
  cursor: pointer;
  touch-action: manipulation;
  overflow: hidden;
  transition: transform var(--dur-micro) var(--ease-micro);
}
.par-seg-btn::before {
  content: "";
  position: absolute;
  inset: 0;
  background: linear-gradient(180deg, var(--lantern-400), var(--lantern-500));
  opacity: 0;
  transition: opacity var(--dur-ui) var(--ease-ui);
}
.par-seg-btn > span { position: relative; }
.par-seg-btn[aria-pressed="true"] { color: var(--night-900); }
.par-seg-btn[aria-pressed="true"]::before { opacity: 1; }
.par-seg-btn[data-pressed] { transform: scale(0.965); }

/* Dejanja znotraj kartice */
.par-actions { display: grid; gap: var(--sp-2); padding-top: var(--sp-2); }
.par-actions--two { grid-template-columns: 1fr 1fr; }
.par-btn {
  min-height: var(--tap);
  padding: var(--sp-2) var(--sp-4);
  border: 0;
  border-radius: var(--r-md);
  font-family: var(--font-ui);
  font-size: var(--fs-small);
  font-weight: 600;
  color: var(--bone-50);
  background: color-mix(in srgb, var(--night-600) 88%, transparent);
  box-shadow: inset 0 0 0 1px var(--night-500);
  cursor: pointer;
  touch-action: manipulation;
  transition: transform var(--dur-micro) var(--ease-micro), box-shadow var(--dur-micro) var(--ease-micro);
}
.par-btn[data-pressed] { transform: scale(0.965); box-shadow: var(--sh-press); }
.par-btn:focus-visible { outline: 3px solid var(--lantern-300); outline-offset: 2px; }
.par-btn--warm {
  color: var(--night-900);
  background: linear-gradient(180deg, var(--lantern-400), var(--lantern-500));
  box-shadow: var(--sh-raised), var(--sh-inset);
}
/* Nepovratno dejanje ima najmanj vizualne teže — nikoli ne vabi na dotik. */
.par-btn--ghost {
  color: color-mix(in srgb, var(--bone-50) 70%, transparent);
  background: transparent;
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--night-500) 80%, transparent);
}

/* Gumb s pridržanjem: napolnjenost je vodoravna, da je berljiva kot napredek. */
.par-btn--hold { position: relative; overflow: hidden; }
.par-fill-bar {
  position: absolute;
  inset: 0;
  border-radius: inherit;
  background: linear-gradient(90deg, var(--lantern-700), var(--lantern-500));
  opacity: 0.55;
  transform-origin: left center;
  transform: scale3d(0, 1, 1);
  transition: transform var(--dur-ui) var(--ease-ui);
  pointer-events: none;
}
.par-btn--hold > span { position: relative; }

.par-hint {
  font-size: var(--fs-small);
  line-height: 1.4;
  color: color-mix(in srgb, var(--bone-50) 56%, transparent);
}
.par-note {
  font-size: var(--fs-small);
  line-height: 1.4;
  color: color-mix(in srgb, var(--lantern-300) 92%, transparent);
}
.par-note:empty { display: none; }

/* Izbirno besedilo (izvoz brez prenosa datoteke) */
.par-select {
  max-height: 30dvh;
  overflow: auto;
  padding: var(--sp-3);
  border-radius: var(--r-sm);
  background: color-mix(in srgb, var(--night-900) 70%, transparent);
  box-shadow: inset 0 0 0 1px var(--night-500);
  font-family: ui-monospace, Menlo, monospace;
  font-size: 15px;
  line-height: 1.35;
  color: color-mix(in srgb, var(--bone-50) 82%, transparent);
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  -webkit-user-select: text;
  user-select: text;
}
/* Vidno skrit, a še vedno v postavitvi — z display:none se <input type=file>
   v starejšem WebKitu ne odzove na programski click(). */
.par-file {
  position: absolute;
  width: 1px;
  height: 1px;
  opacity: 0;
  pointer-events: none;
}

/* Postaje */
.par-mode { display: grid; gap: 2px; padding: var(--sp-3) 0; }
/* Neigrana postaja: naj je oko preskoči, a naj bo vidno, da obstaja. */
.par-mode--idle { opacity: 0.55; }
.par-mode-top { display: flex; align-items: center; justify-content: space-between; gap: var(--sp-3); }
.par-mode-name { font-size: var(--fs-small); font-weight: 600; color: var(--bone-50); }
.par-mode-meta {
  font-size: 15px;
  color: color-mix(in srgb, var(--bone-50) 56%, transparent);
  font-variant-numeric: tabular-nums;
}
.par-chip {
  flex: none;
  padding: 3px var(--sp-2);
  border-radius: var(--r-pill);
  font-size: 15px;
  font-weight: 600;
  color: var(--lantern-300);
  background: color-mix(in srgb, var(--lantern-700) 26%, transparent);
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--lantern-700) 46%, transparent);
}
.par-chip--quiet {
  color: color-mix(in srgb, var(--bone-50) 66%, transparent);
  background: color-mix(in srgb, var(--night-900) 52%, transparent);
  box-shadow: inset 0 0 0 1px var(--night-500);
}
.par-tag {
  margin-left: var(--sp-2);
  font-size: 15px;
  font-weight: 400;
  color: color-mix(in srgb, var(--bone-50) 45%, transparent);
}
.par-chips { display: flex; flex-wrap: wrap; gap: var(--sp-2); padding: var(--sp-2) 0 var(--sp-1); }
.par-chips .par-chip { font-family: ui-monospace, Menlo, monospace; font-weight: 400; }

/* Noga */
.par-foot { display: grid; padding-top: var(--sp-3); }

@media (prefers-reduced-motion: reduce) {
  .par-card, .par-quiz-card { animation: none; }
}
`;

/* ══════════════════════════════════════════════════════════════════════════
   Drobni pripomočki
   ══════════════════════════════════════════════════════════════════════════ */

const ICON_BACK =
  '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M15 4.5 7.6 12 15 19.5" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';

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

/**
 * Dotik po pointerId: pritisk drži en sam prst, spust šteje samo, če je prst
 * ostal nad gumbom (drsenje stran = tiha preklic). `click` namenoma ne
 * uporabljamo; tipkovnica je pokrita ločeno, da je zaslon dostopen.
 */
function onTap(el, handler) {
  let pid = null;
  el.addEventListener('pointerdown', (e) => {
    if (pid !== null) return;
    pid = e.pointerId;
    el.dataset.pressed = '';
    try { el.setPointerCapture(e.pointerId); } catch { /* brez zajema gre tudi */ }
  });
  const release = (e, fire) => {
    if (pid === null || e.pointerId !== pid) return;
    pid = null;
    delete el.dataset.pressed;
    try { el.releasePointerCapture(e.pointerId); } catch { /* ni bilo zajema */ }
    if (fire) handler(e);
  };
  el.addEventListener('pointerup', (e) => {
    const r = el.getBoundingClientRect();
    const inside = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
    release(e, inside);
  });
  el.addEventListener('pointercancel', (e) => release(e, false));
  el.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    handler(e);
  });
  return el;
}

/**
 * Gumb "pridrži N ms". Napolnjenost riše rAF zanka scene (glej scene.update),
 * ne CSS prehod: `prefers-reduced-motion` skrajša VSE prehode na 120 ms, kar bi
 * kazalnik napolnjenosti spremenilo v laž.
 */
function makeHold(el, fillEl, durationMs, onComplete, shape = 'disc') {
  const state = { el, fillEl, durationMs, onComplete, shape, start: 0, active: false };
  const stop = () => {
    if (!state.active) return;
    state.active = false;
    holds.delete(state);
    fillEl.style.transition = '';
    fillEl.style.transform = '';
    delete el.dataset.pressed;
  };
  el.addEventListener('pointerdown', (e) => {
    if (state.active) return;
    state.active = true;
    state.start = performance.now();
    state.pid = e.pointerId;
    el.dataset.pressed = '';
    fillEl.style.transition = 'none';
    holds.add(state);
    try { el.setPointerCapture(e.pointerId); } catch { /* brez zajema gre tudi */ }
  });
  const end = (e) => {
    if (state.pid !== undefined && e.pointerId !== state.pid) return;
    stop();
  };
  el.addEventListener('pointerup', end);
  el.addEventListener('pointercancel', end);
  // Tipkovnica: pridrževanje ni izvedljivo, zato Enter/preslednica sprožita takoj.
  el.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    onComplete();
  });
  state.stop = stop;
  return state;
}

/** Vsi trenutno pridržani gumbi; polni jih rAF zanka scene. */
const holds = new Set();

function tickHolds(now) {
  for (const s of Array.from(holds)) {
    const p = Math.min(1, (now - s.start) / s.durationMs);
    s.fillEl.style.transform =
      s.shape === 'bar' ? `scale3d(${p.toFixed(4)}, 1, 1)` : `scale(${(0.18 + 0.82 * p).toFixed(4)})`;
    if (p >= 1) {
      s.stop();
      try { s.onComplete(); } catch (e) { console.warn('hold', e); }
    }
  }
}

function cancelHolds() {
  for (const s of Array.from(holds)) s.stop();
}

/** Odloži besedilo v odložišče; vrne true ob uspehu. */
async function copyText(text) {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch { /* zavrnjeno ali ni na voljo — poskusi izbiro */ }
  return false;
}

/** Označi vsebino elementa, da jo je moč kopirati ročno (iOS "Kopiraj"). */
function selectContents(node) {
  try {
    const range = document.createRange();
    range.selectNodeContents(node);
    const sel = window.getSelection();
    sel.removeAllRanges();
    sel.addRange(range);
    return true;
  } catch {
    return false;
  }
}

function bytes(n) {
  if (!Number.isFinite(n) || n < 0) return '–';
  if (n < 1024) return `${formatNumber(n)} B`;
  if (n < 1024 * 1024) return `${formatNumber(Math.round(n / 1024))} kB`;
  return `${formatNumber(Math.round((n / (1024 * 1024)) * 10) / 10)} MB`;
}

function readFileText(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(reader.error || new Error('branje datoteke'));
    reader.readAsText(file);
  });
}

/* ══════════════════════════════════════════════════════════════════════════
   Neobvezni moduli (zvok) — kotiček mora delovati tudi brez njih
   ══════════════════════════════════════════════════════════════════════════ */

let audioMod = null;

async function loadAudio() {
  if (audioMod !== null) return audioMod;
  try {
    audioMod = await import('../engine/audio.js');
  } catch {
    audioMod = false;
  }
  return audioMod;
}

/**
 * Zasilni ton, kadar js/engine/audio.js še ne obstaja. Dva topla utripa,
 * nato se kontekst zapre — nikoli ne ostane odprt drugi AudioContext.
 */
function fallbackTone() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return false;
  try {
    const ac = new AC();
    const now = ac.currentTime;
    [[0, 294], [0.26, 392]].forEach(([offset, freq]) => {
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + offset);
      gain.gain.setValueAtTime(0.0001, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.2, now + offset + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.36);
      osc.connect(gain).connect(ac.destination);
      osc.start(now + offset);
      osc.stop(now + offset + 0.42);
    });
    setTimeout(() => { try { ac.close(); } catch { /* že zaprt */ } }, 1400);
    return true;
  } catch {
    return false;
  }
}

/* ══════════════════════════════════════════════════════════════════════════
   Stanje scene
   ══════════════════════════════════════════════════════════════════════════ */

/** Živi kontekst; null, ko scena ni aktivna. Zapora se ob izhodu vedno zapre. */
let ctx = null;
/** Predpomnjeni seznami pasov po modih (dinamični uvoz je lahko 404). */
const bandsCache = new Map();

function alive(el) {
  return ctx !== null && ctx.el === el;
}

/* ══════════════════════════════════════════════════════════════════════════
   Vstopna zapora
   ══════════════════════════════════════════════════════════════════════════ */

/** Zmnožek iz poštevanke z motilci; vsakič drug (rng, nikoli Math.random). */
function makeGateQuestion() {
  const rng = mulberry32((Date.now() ^ 0x9e3779b9) >>> 0);
  const a = int(rng, 6, 9);
  const b = int(rng, 6, 9);
  const answer = a * b;
  const wrong = new Set();
  const candidates = [answer + a, answer - a, answer + b, answer - b, answer + 1, answer - 2];
  for (const c of shuffle(rng, candidates)) {
    if (c > 0 && c !== answer && !wrong.has(c)) wrong.add(c);
    if (wrong.size === 3) break;
  }
  return { a, b, answer, choices: shuffle(rng, [answer, ...wrong]) };
}

function renderGate(el) {
  const back = onTap(
    h('button', { class: 'btn btn--ghost par-icon', type: 'button', 'aria-label': t('common.back'), html: ICON_BACK }),
    goHome
  );
  const head = h('header', { class: 'par-head' }, back, h('h1', { class: 'par-title', text: t('parent.title') }), h('span'));

  const gate = h('section', { class: 'par-gate' });
  const note = h('p', { class: 'par-hint par-gate-note', role: 'status', 'aria-live': 'polite' });
  const foot = h('footer', { class: 'par-foot' }, note);

  /* 1. korak — pridrži tri sekunde. */
  const fill = h('span', { class: 'par-dial-fill' });
  const dial = h(
    'button',
    { class: 'par-dial', type: 'button', 'aria-label': t('parent.enterHold') },
    h('span', { class: 'par-dial-ring' }),
    h('span', { class: 'par-dial-halo' }),
    fill,
    h('span', { class: 'par-dial-core' })
  );
  makeHold(dial, fill, HOLD_ENTER_MS, () => {
    note.textContent = '';
    step2();
  });
  dial.addEventListener('pointerdown', () => { note.textContent = t('parent.enterHolding'); });
  dial.addEventListener('pointerup', () => { note.textContent = ''; });
  dial.addEventListener('pointercancel', () => { note.textContent = ''; });

  gate.append(
    h('p', { class: 't-body par-gate-lead', text: tx('parent.gate.why') }),
    dial,
    h('p', { class: 't-small', text: t('parent.enterHold') })
  );

  /* 2. korak — zmnožek z izbiro. */
  function step2() {
    const q = makeGateQuestion();
    const grid = h('div', { class: 'par-quiz-grid' });
    for (const value of q.choices) {
      const btn = h('button', {
        class: 'par-choice',
        type: 'button',
        text: formatNumber(value),
        'aria-label': t('a11y.answerChoice', { value })
      });
      onTap(btn, () => {
        if (value === q.answer) {
          ctx.unlocked = true;
          render(el);
          return;
        }
        step2(); // brez graje: samo nov račun
      });
      grid.append(btn);
    }
    gate.replaceChildren(
      h(
        'div',
        { class: 'par-quiz' },
        h(
          'div',
          { class: 'par-quiz-card' },
          h('span', { class: 'par-quiz-lead', text: t('task.compute') }),
          h('span', { class: 'par-quiz-q', text: `${formatNumber(q.a)} × ${formatNumber(q.b)}` })
        ),
        grid
      )
    );
  }

  el.replaceChildren(head, gate, foot);
}

/* ══════════════════════════════════════════════════════════════════════════
   Gradniki vrstic
   ══════════════════════════════════════════════════════════════════════════ */

function card(titleKey, ...kids) {
  return h('section', { class: 'par-card' }, h('h2', { class: 'par-card-title', text: titleKey }), ...kids);
}

function row(label, value, dim) {
  return h(
    'div',
    { class: 'par-row' },
    h('span', { class: 'par-label', text: label }),
    h('span', { class: dim ? 'par-value par-value--dim' : 'par-value', text: value })
  );
}

/** Vrstica z vrednostjo, ki se dopolni pozneje (asinhrona diagnostika). */
function liveRow(label, initial) {
  const value = h('span', { class: 'par-value par-value--dim', text: initial });
  const node = h('div', { class: 'par-row' }, h('span', { class: 'par-label', text: label }), value);
  return { node, set: (text, dim) => {
    value.textContent = text;
    value.className = dim ? 'par-value par-value--dim' : 'par-value';
  } };
}

function switchRow(label, checked, onToggle) {
  const valueText = h('span', { class: 'par-value', text: checked ? t('parent.settings.on') : t('parent.settings.off') });
  const sw = h('span', { class: 'par-sw', 'aria-hidden': 'true' }, h('i'));
  const btn = h(
    'button',
    { class: 'par-row-btn', type: 'button', role: 'switch', 'aria-checked': checked ? 'true' : 'false' },
    h('span', { class: 'par-label', text: label }),
    h('span', { class: 'par-row-side' }, valueText, sw)
  );
  onTap(btn, () => {
    const next = btn.getAttribute('aria-checked') !== 'true';
    btn.setAttribute('aria-checked', next ? 'true' : 'false');
    valueText.textContent = next ? t('parent.settings.on') : t('parent.settings.off');
    onToggle(next);
  });
  return btn;
}

/** @param {'warm'|'ghost'=} tone */
function actionBtn(label, onPress, tone) {
  const cls = tone === 'warm' ? 'par-btn par-btn--warm' : tone === 'ghost' ? 'par-btn par-btn--ghost' : 'par-btn';
  return onTap(h('button', { class: cls, type: 'button', text: label }), onPress);
}

/* ══════════════════════════════════════════════════════════════════════════
   Kartica: nastavitve (jezik, zvok, preizkus zvoka)
   ══════════════════════════════════════════════════════════════════════════ */

function settingsCard(el) {
  const sound = store.get().sound || {};

  /* Jezik — po preklopu se zaslon izriše na novo, da so vsa besedila usklajena. */
  const seg = h('div', { class: 'par-seg', role: 'group', 'aria-label': t('parent.settings.language') });
  for (const code of ['sl', 'en']) {
    const btn = h(
      'button',
      { class: 'par-seg-btn', type: 'button', 'aria-pressed': lang() === code ? 'true' : 'false' },
      h('span', { text: code === 'sl' ? t('parent.settings.langSl') : t('parent.settings.langEn') })
    );
    onTap(btn, () => {
      if (lang() === code) return;
      setLang(code);
      render(el); // ponovno naložen zaslon (zahteva naloge)
    });
    seg.append(btn);
  }

  const rows = h(
    'div',
    { class: 'par-rows' },
    switchRow(t('parent.settings.effects'), sound.effects !== false, (v) => store.setSound({ effects: v })),
    switchRow(t('parent.settings.voice'), sound.voice !== false, (v) => store.setSound({ voice: v }))
    // Stikala za ambient ni: zanka šuma je odstranjena (glej audio.js → ambient()).
  );

  /* Preizkus zvoka: brskalnik ne vidi utišanega telefona — vidi ga odrasel. */
  const note = h('p', { class: 'par-note', role: 'status', 'aria-live': 'polite' });
  const answers = h('div', { class: 'par-actions par-actions--two' });
  const play = actionBtn(tx('parent.sound.play'), async () => {
    answers.replaceChildren();
    note.textContent = '';
    const mod = await loadAudio();
    let played = false;
    if (mod) {
      try {
        mod.unlock?.();
        mod.sfx?.('confirm');
        setTimeout(() => { try { mod.sfx?.('tap'); } catch { /* tiho */ } }, 280);
        setTimeout(() => { try { mod.say?.('task.compute'); } catch { /* posnetka ni */ } }, 620);
        played = true;
        ctx.audioTouched = true;
      } catch (e) {
        console.warn('preizkus zvoka', e);
      }
    }
    if (!played) {
      played = fallbackTone();
      if (played) ctx.audioTouched = true;
    }
    if (!played) {
      note.textContent = t('errors.audioBlocked');
      return;
    }
    note.textContent = tx('parent.sound.ask');
    answers.append(
      actionBtn(t('common.yes'), () => {
        answers.replaceChildren();
        note.textContent = tx('parent.sound.ok');
      }),
      actionBtn(t('common.no'), () => {
        answers.replaceChildren();
        note.textContent = tx('parent.sound.help');
      })
    );
  }, 'warm');

  return card(
    t('parent.settings.title'),
    h('p', { class: 'par-label', text: t('parent.settings.language') }),
    seg,
    rows,
    h('p', { class: 'par-card-title', text: tx('parent.sound.test'), style: 'padding-top:var(--sp-2)' }),
    h('p', { class: 'par-hint', text: tx('parent.sound.why') }),
    h('div', { class: 'par-actions' }, play),
    answers,
    note
  );
}

/* ══════════════════════════════════════════════════════════════════════════
   Kartica: statistika (informativno, brez ocen otroka)
   ══════════════════════════════════════════════════════════════════════════ */

/** Pasovi moda; brez modula (še ni napisan) vrne null in raven se ne prikaže. */
async function modeBands(baseId) {
  if (bandsCache.has(baseId)) return bandsCache.get(baseId);
  let list = null;
  try {
    const m = await import(`../modes/${baseId}.js`);
    const mod = m.default && m.default.bands ? m.default : m;
    if (Array.isArray(mod.bands) && mod.bands.length) list = mod.bands;
  } catch {
    list = null; // mod (še) ne obstaja
  }
  bandsCache.set(baseId, list);
  return list;
}

function splitModeKey(key) {
  const i = key.indexOf(':');
  return i === -1 ? { base: key, tag: '' } : { base: key.slice(i + 1), tag: key.slice(0, i) };
}

function modeName(base) {
  const key = `mode.${base}`;
  return has(key) ? t(key) : base;
}

function statsCard(el) {
  const s = store.get();
  const stats = s.stats || {};
  const tasks = Number(stats.totalTasks) || 0;
  const firstTry = Number(stats.totalFirstTry) || 0;

  const totals = h(
    'div',
    { class: 'par-rows' },
    row(t('parent.stats.today'), plural('count.rounds', store.roundsToday())),
    row(t('parent.stats.rounds'), formatNumber(Number(stats.totalRounds) || 0)),
    row(t('parent.stats.perfect'), formatNumber(Number(stats.totalPerfect) || 0)),
    row(t('parent.stats.tasks'), formatNumber(tasks)),
    row(t('parent.stats.firstTry'), tasks > 0 ? formatPercent(firstTry / tasks) : '–'),
    row(t('home.museum'), t('home.collection', { a: (s.collection || []).length, b: DINO_IDS.length }))
  );

  /* Po postajah: najprej igrane (po številu rund), nato še neigrane. */
  const played = Object.keys(s.modes || {});
  const knownBases = Object.keys(DICTS[lang()].strings.mode || {}).filter((k) => k !== 'museum');
  const playedBases = new Set(played.map((k) => splitModeKey(k).base));
  const entries = played
    .map((key) => ({ key, st: s.modes[key] }))
    .sort((a, b) => (b.st.rounds || 0) - (a.st.rounds || 0));
  for (const base of knownBases) {
    if (!playedBases.has(base)) entries.push({ key: base, st: null });
  }

  const modeRows = h('div', { class: 'par-rows' });
  for (const entry of entries) {
    const { base, tag } = splitModeKey(entry.key);
    const st = entry.st;
    const chip = st && st.band ? h('span', { class: 'par-chip par-chip--quiet', text: '…' }) : null;
    const name = h('span', { class: 'par-mode-name', text: modeName(base) });
    if (tag) name.append(h('span', { class: 'par-tag', text: tag.toUpperCase() }));

    const meta = st
      ? `${plural('count.rounds', st.rounds || 0)} · ${t('parent.stats.perfect')}: ${formatNumber(st.perfect || 0)}`
      : t('parent.stats.never');

    modeRows.append(
      h(
        'div',
        { class: st ? 'par-mode' : 'par-mode par-mode--idle' },
        h('div', { class: 'par-mode-top' }, name, chip),
        h('div', { class: 'par-mode-meta', text: meta })
      )
    );

    // Raven zahteva seznam pasov iz modula; dopolni se, ko (in če) je na voljo.
    if (chip) {
      modeBands(base).then((list) => {
        if (!alive(el)) return;
        if (!list) {
          chip.textContent = String(st.band);
          return;
        }
        const i = list.indexOf(st.band);
        chip.textContent = i >= 0 ? t('parent.stats.level', { n: i + 1 }) : String(st.band);
        if (i >= 0) chip.className = 'par-chip';
      });
    }
  }

  /* Šibke družine nalog: tehnični ključi so za odraslega uporabna informacija. */
  const weak = store.weakBuckets('').slice(0, WEAK_LIMIT);
  const weakBox = weak.length
    ? h('div', { class: 'par-chips' }, ...weak.map((k) => h('span', { class: 'par-chip', text: k })))
    : h('p', { class: 'par-hint', text: t('parent.stats.weakEmpty') });

  return card(
    t('parent.stats.title'),
    totals,
    h('p', { class: 'par-card-title', text: t('parent.stats.perMode') }),
    modeRows,
    h('p', { class: 'par-card-title', text: t('parent.stats.weak') }),
    weakBox
  );
}

/* ══════════════════════════════════════════════════════════════════════════
   Kartica: podatki (izvoz, uvoz, ponastavitev)
   ══════════════════════════════════════════════════════════════════════════ */

function dataCard(el) {
  // Sporočilo, ki je nastalo tik pred ponovnim izrisom (uvoz, brisanje).
  const note = h('p', { class: 'par-note', role: 'status', 'aria-live': 'polite', text: ctx.flash || '' });
  ctx.flash = '';
  const extra = h('div', { class: 'par-actions' });

  /* Izvoz kot datoteka. */
  const exportFile = actionBtn(t('parent.data.export'), () => {
    try {
      const json = store.exportJSON();
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const d = new Date();
      const stamp = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      const a = h('a', { href: url, download: `dino-akademija-${stamp}.json` });
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      note.textContent = tx('parent.data.exportFileHint');
    } catch (e) {
      console.warn('izvoz', e);
      note.textContent = t('errors.generic');
    }
  });

  /* Izvoz kot besedilo: odložišče, sicer označen izpis za ročno kopiranje. */
  const exportText = actionBtn(tx('parent.data.copy'), async () => {
    const json = store.exportJSON();
    if (await copyText(json)) {
      extra.replaceChildren();
      note.textContent = t('parent.data.copied');
      return;
    }
    const pre = h('div', { class: 'par-select', text: json, tabindex: '0' });
    extra.replaceChildren(pre);
    note.textContent = selectContents(pre) ? tx('parent.data.selectHint') : t('parent.data.copyFail');
  });

  /* Uvoz: EDINO mesto v aplikaciji, kjer je <input> dovoljen (starševski UI). */
  const file = h('input', { class: 'par-file', type: 'file', accept: 'application/json,.json', 'aria-hidden': 'true', tabindex: '-1' });
  file.addEventListener('change', async () => {
    const f = file.files && file.files[0];
    file.value = '';
    if (!f) return;
    try {
      const text = await readFileText(f);
      store.importJSON(text);
      ctx.flash = t('parent.data.importOk');
      render(el); // jezik in števci se lahko spremenijo
    } catch (e) {
      console.warn('uvoz', e);
      note.textContent = t('parent.data.importFail');
    }
  });
  const importBtn = actionBtn(t('parent.data.import'), () => file.click());

  /* Ponastavitev: dve potrditvi — vprašanje, nato pridržanje. Brez confirm(). */
  const resetBox = h('div', { class: 'par-actions' });
  const resetBtn = actionBtn(t('parent.data.reset'), () => {
    if (resetBox.childElementCount) { resetBox.replaceChildren(); return; }
    note.textContent = '';
    resetBox.replaceChildren(
      h('p', { class: 'par-label', text: t('parent.data.resetAsk') }),
      h('p', { class: 'par-hint', text: t('parent.data.resetWarn') }),
      h(
        'div',
        { class: 'par-actions par-actions--two' },
        actionBtn(t('common.cancel'), () => resetBox.replaceChildren()),
        holdConfirm()
      )
    );
  }, 'ghost');

  function holdConfirm() {
    const fill = h('span', { class: 'par-fill-bar', 'aria-hidden': 'true' });
    const btn = h(
      'button',
      { class: 'par-btn par-btn--hold', type: 'button' },
      fill,
      h('span', { text: tx('parent.data.resetHold') })
    );
    makeHold(
      btn,
      fill,
      HOLD_RESET_MS,
      () => {
        store.reset();
        ctx.flash = t('parent.data.resetDone');
        render(el);
      },
      'bar'
    );
    return btn;
  }

  return card(
    t('parent.data.title'),
    h('div', { class: 'par-actions par-actions--two' }, exportFile, exportText),
    h('p', { class: 'par-hint', text: `${tx('parent.data.exportFileHint')} ${t('parent.data.exportHint')}` }),
    h('div', { class: 'par-actions' }, importBtn, file),
    h('p', { class: 'par-hint', text: tx('parent.data.importFileHint') }),
    extra,
    h('div', { class: 'par-actions' }, resetBtn),
    resetBox,
    note
  );
}

/* ══════════════════════════════════════════════════════════════════════════
   Kartica: diagnostika
   ══════════════════════════════════════════════════════════════════════════ */

function storageWorks() {
  try {
    localStorage.setItem('da.probe', '1');
    localStorage.removeItem('da.probe');
    return true;
  } catch {
    return false;
  }
}

/**
 * Pisave: `check()` sam po sebi laže — dokler pisave nihče ne uporabi, vrne false.
 * Zato jo najprej naložimo in šele nato preverimo (Andika je za učno vsebino
 * nenadomestljiva; njena odsotnost je resna diagnostična informacija).
 */
async function fontsReady() {
  try {
    if (!document.fonts || typeof document.fonts.check !== 'function') return null;
    await Promise.all([document.fonts.load('16px Andika'), document.fonts.load('600 16px Fredoka')]);
    return document.fonts.check('16px Andika') && document.fonts.check('600 16px Fredoka');
  } catch {
    return null;
  }
}

/** Glasovi naprave za trenutni jezik (runtime TTS je samo opora, ne osnova). */
function deviceVoices() {
  try {
    if (!window.speechSynthesis) return null;
    const all = window.speechSynthesis.getVoices() || [];
    const prefix = lang() === 'en' ? 'en' : 'sl';
    const mine = all.filter((v) => String(v.lang || '').toLowerCase().startsWith(prefix));
    return { all: all.length, mine };
  } catch {
    return null;
  }
}

async function swStatus() {
  if (!('serviceWorker' in navigator)) return tx('parent.diag.swNone');
  if (!window.isSecureContext) return tx('parent.diag.swInsecure');
  try {
    const reg = await navigator.serviceWorker.getRegistration();
    if (!reg) return tx('parent.diag.swNone');
    if (reg.active) return t('parent.diag.storageOk');
    if (reg.installing || reg.waiting) return tx('parent.diag.swWaiting');
    return tx('parent.diag.swNone');
  } catch {
    return tx('parent.diag.swNone');
  }
}

/** Teža predpomnjenih slik: najprej Content-Length, šele nato blob (drago). */
async function imageCacheWeight() {
  if (!('caches' in window)) return null;
  let count = 0;
  let size = 0;
  const names = await caches.keys();
  for (const name of names) {
    const cache = await caches.open(name);
    const reqs = await cache.keys();
    for (const req of reqs) {
      if (!/\/assets\/img\//.test(req.url)) continue;
      count++;
      const res = await cache.match(req);
      if (!res) continue;
      const len = Number(res.headers.get('content-length'));
      if (Number.isFinite(len) && len > 0) {
        size += len;
      } else if (count <= 60) {
        try { size += (await res.blob()).size; } catch { /* neberljiv vnos */ }
      }
    }
  }
  return { count, size };
}

async function voicePackStatus() {
  try {
    const res = await fetch('./assets/audio/manifest.json', { cache: 'no-store' });
    if (!res.ok) return null;
    const m = await res.json();
    const parts = Object.keys(m || {}).map((k) => `${k}: ${formatNumber((m[k] || []).length)}`);
    return parts.length ? parts.join(' · ') : null;
  } catch {
    return null;
  }
}

function diagCard(el) {
  const screen = `${formatNumber(window.innerWidth)}×${formatNumber(window.innerHeight)} · ${formatNumber(window.devicePixelRatio || 1)}×`;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const fonts = liveRow(t('parent.diag.fonts'), '…');
  const sw = liveRow(tx('parent.diag.sw'), '…');
  const voices = liveRow(tx('parent.diag.voices'), '…');
  const pack = liveRow(t('parent.diag.voicePack'), '…');
  const cache = liveRow(tx('parent.diag.cacheImg'), tx('parent.diag.measuring'));
  const fps = liveRow(tx('parent.diag.fps'), '…');
  ctx.fpsRow = fps;

  const rows = h(
    'div',
    { class: 'par-rows' },
    row(t('parent.diag.version'), APP_VERSION),
    row(t('parent.diag.language'), lang().toUpperCase()),
    row(t('parent.diag.storage'), storageWorks() ? t('parent.diag.storageOk') : t('parent.diag.storageFail')),
    row(t('parent.diag.audio'), ctx.audioTouched ? t('parent.diag.audioReady') : t('parent.diag.audioLocked')),
    fonts.node,
    row(t('parent.diag.screen'), screen),
    row(t('parent.diag.motion'), reduced ? t('parent.settings.on') : t('parent.settings.off')),
    sw.node,
    voices.node,
    pack.node,
    cache.node,
    fps.node
  );

  const note = h('p', { class: 'par-note', role: 'status', 'aria-live': 'polite' });

  /* Poročilo za podporo: vse zgornje v eno besedilo. */
  const copyBtn = actionBtn(t('parent.diag.copyReport'), async () => {
    const lines = [];
    for (const r of rows.querySelectorAll('.par-row')) {
      const label = r.querySelector('.par-label');
      const value = r.querySelector('.par-value');
      if (label && value) lines.push(`${label.textContent}: ${value.textContent}`);
    }
    lines.push(`UA: ${navigator.userAgent}`);
    const text = lines.join('\n');
    note.textContent = (await copyText(text)) ? t('parent.data.copied') : t('parent.data.copyFail');
  });

  /* Asinhrone meritve — vsaka preveri, ali je scena še živa. */
  swStatus().then((v) => { if (alive(el)) sw.set(v, false); });

  fontsReady().then((v) => {
    if (!alive(el)) return;
    if (v === null) fonts.set('–', true);
    else fonts.set(v ? t('parent.diag.storageOk') : t('parent.diag.storageFail'), !v);
  });

  const fillVoices = () => {
    if (!alive(el)) return;
    const v = deviceVoices();
    if (!v || v.mine.length === 0) {
      voices.set(tx('parent.diag.voicesNone'), true);
      return;
    }
    const names = v.mine.slice(0, 3).map((x) => x.name).join(', ');
    voices.set(`${formatNumber(v.mine.length)} / ${formatNumber(v.all)} · ${names}`, false);
  };
  fillVoices();
  if (window.speechSynthesis && !ctx.voicesHooked) {
    ctx.voicesHooked = () => fillVoices();
    window.speechSynthesis.addEventListener?.('voiceschanged', ctx.voicesHooked);
  }

  voicePackStatus().then((v) => {
    if (!alive(el)) return;
    if (v) pack.set(v, false);
    else pack.set(t('parent.diag.voiceMissing'), true);
  });

  imageCacheWeight()
    .then((v) => {
      if (!alive(el)) return;
      if (!v) cache.set('–', true);
      else if (v.count === 0) cache.set(formatNumber(0), true);
      else cache.set(`${formatNumber(v.count)} · ${bytes(v.size)}`, false);
    })
    .catch(() => { if (alive(el)) cache.set('–', true); });

  return card(t('parent.diag.title'), rows, h('div', { class: 'par-actions' }, copyBtn), note);
}

/* ══════════════════════════════════════════════════════════════════════════
   Izris
   ══════════════════════════════════════════════════════════════════════════ */

async function goHome() {
  const { go } = await import('../app/scene-manager.js');
  await go('home');
}

function renderPanel(el) {
  const back = onTap(
    h('button', { class: 'btn btn--ghost par-icon', type: 'button', 'aria-label': t('common.back'), html: ICON_BACK }),
    goHome
  );
  const head = h('header', { class: 'par-head' }, back, h('h1', { class: 'par-title', text: t('parent.title') }), h('span'));

  const body = h('section', { class: 'par-body' }, settingsCard(el), statsCard(el), dataCard(el), diagCard(el));
  const foot = h('footer', { class: 'par-foot' }, actionBtn(t('parent.exit'), goHome));

  el.replaceChildren(head, body, foot);
}

function render(el) {
  if (!alive(el)) return;
  cancelHolds();
  detachVoices();
  ctx.fpsRow = null;
  if (ctx.unlocked) renderPanel(el);
  else renderGate(el);
}

function detachVoices() {
  if (ctx && ctx.voicesHooked && window.speechSynthesis) {
    window.speechSynthesis.removeEventListener?.('voiceschanged', ctx.voicesHooked);
    ctx.voicesHooked = null;
  }
}

/* ══════════════════════════════════════════════════════════════════════════
   Scena
   ══════════════════════════════════════════════════════════════════════════ */

export const scene = {
  id: 'parent',
  backdrop: null,
  ambient: null,

  enter(el) {
    injectStyle();
    ctx = {
      el,
      unlocked: false,       // zapora se ob VSAKEM vstopu zapre
      flash: '',             // sporočilo, ki preživi ponovni izris
      audioTouched: false,
      voicesHooked: null,
      fpsRow: null,
      frames: 0,
      fpsAt: performance.now()
    };
    render(el);
  },

  exit() {
    cancelHolds();
    detachVoices();
    ctx = null;
  },

  /** rAF zanka: polnjenje pridržanih gumbov + merilnik sličic. */
  update() {
    if (!ctx) return;
    const now = performance.now();
    if (holds.size) tickHolds(now);
    if (!ctx.fpsRow) return;
    ctx.frames++;
    const dt = now - ctx.fpsAt;
    if (dt < 600) return;
    const fps = Math.round((ctx.frames * 1000) / dt);
    ctx.frames = 0;
    ctx.fpsAt = now;
    ctx.fpsRow.set(`${formatNumber(fps)} fps`, false);
  },

  onVisibility(visible) {
    if (!visible) cancelHolds();
    if (ctx) {
      ctx.frames = 0;
      ctx.fpsAt = performance.now();
    }
  }
};
