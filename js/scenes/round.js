/**
 * Zaslon runde — gostitelj učnih nalog.
 *
 * Odgovornost zaslona: postavitev, izris stimulusa, priklop vnosnega gradnika,
 * faza popravka, povzetek runde in vodena demo naloga.
 * Odgovornost RoundEngine (js/engine/round.js): vrstni red nalog, težavnost,
 * šibka dejstva, flash, ocenjevanje, shranjevanje in konec runde.
 *
 * ── Pogodba, ki jo ta zaslon potrebuje od RoundEngine ─────────────────────
 *   startRound({ mode, onFinish, resume }) -> RoundController
 *   RoundController {
 *     total: number,                        // koliko nalog ima runda (10)
 *     subscribe(fn) -> unsubscribe,         // fn(state); OBVEZNO takoj pokliče s trenutnim stanjem
 *     state() -> RoundState,                // sinhrono trenutno stanje
 *     submit(response): void,               // otrokov odgovor (tudi v fazi popravka)
 *     replayAudio?(): void,                 // ponovi zvočni stimulus
 *     leave?(): void,                       // otrok zapusti rundo (engine shrani stanje)
 *     onVisibility?(visible): void,         // flash faza mora preživeti odhod v ozadje
 *     destroy?(): void
 *   }
 *   RoundState {
 *     phase: 'task'|'flash'|'recall'|'correct'|'done',
 *     index: number,                        // 0-based zaporedna naloga
 *     total: number,
 *     done: number,                         // koliko nalog je zaključenih (= zapolnjene pike)
 *     task: Task|null,
 *     correctAnswer?: any,                  // v fazi 'correct'
 *     scaffold?: object,                    // v fazi 'correct'; sicer task.scaffold
 *     locked?: boolean                      // vnos naj bo onemogočen
 *   }
 * Zaslon deluje tudi, če engine ponuja samo `state()` — takrat se osveži po
 * vsakem odgovoru; `subscribe` je nujen le za flash odštevanje.
 *
 * Vnos: js/engine/input-widgets.js -> mount(container, inputSpec, {onAnswer, disabled})
 * Oboje se lahko podtakne prek params (dev/round-lab.html), zato dinamični uvoz.
 */

import * as store from '../engine/store.js';
import { mulberry32 } from '../engine/rng.js';
import { mountBackdrop } from '../app/art.js';

/* ══════════════════════════════════════════════════════════════════════════
   Slog (vgnezden, da je zaslon samozadosten tudi v dev laboratoriju)
   ══════════════════════════════════════════════════════════════════════════ */

const STYLE_ID = 'da-style-round';
const CSS = `
.rnd-head {
  display: grid;
  grid-template-columns: var(--tap) 1fr var(--tap);
  align-items: center;
  gap: var(--sp-2);
}
.rnd-icon-btn {
  width: var(--tap);
  height: var(--tap);
  padding: 0;
  display: grid;
  place-items: center;
  border-radius: var(--r-pill);
}
.rnd-icon-btn svg { width: 28px; height: 28px; }

/* ── Tiha vrstica napredka: pike ne poznajo pravilno/napačno ───────────── */
.rnd-dots {
  display: flex;
  justify-content: center;
  align-items: center;
  gap: var(--sp-2);
  height: var(--tap);
}
.rnd-dot {
  position: relative;
  width: 12px;
  height: 12px;
  border-radius: var(--r-pill);
  box-shadow: inset 0 0 0 2px color-mix(in srgb, var(--bone-50) 30%, transparent);
  transition: transform var(--dur-ui) var(--ease-ui);
}
.rnd-dot > b {
  position: absolute;
  inset: 2px;
  border-radius: var(--r-pill);
  background: color-mix(in srgb, var(--bone-50) 88%, transparent);
  transform: scale(0.2);
  opacity: 0;
  transition:
    transform var(--dur-enter) var(--ease-enter),
    opacity var(--dur-ui) var(--ease-ui);
}
.rnd-dot[data-on] > b { transform: scale(1); opacity: 1; }
.rnd-dot[data-now] { transform: scale(1.34); }
.rnd-dot[data-now] { box-shadow: inset 0 0 0 2px color-mix(in srgb, var(--lantern-400) 78%, transparent); }
.rnd-dots--big { height: auto; gap: var(--sp-3); }
.rnd-dots--big .rnd-dot { width: 18px; height: 18px; }

/* ── Vsebina: učna površina iz kosti ───────────────────────────────────── */
.rnd-content {
  min-height: 0;
  display: grid;
  align-items: center;
  padding-block: var(--sp-4) var(--sp-3);
}
.rnd-card {
  position: relative;
  display: grid;
  align-content: center;
  justify-items: center;
  gap: var(--sp-3);
  width: 100%;
  min-height: 0;
  padding: var(--sp-5) var(--sp-4);
  border-radius: var(--r-lg);
  overflow: hidden;
  background:
    radial-gradient(120% 88% at 50% -6%, color-mix(in srgb, var(--lantern-300) 34%, transparent), transparent 62%),
    linear-gradient(180deg, var(--bone-50), var(--bone-100));
  box-shadow:
    var(--sh-float),
    inset 0 1px 0 color-mix(in srgb, var(--bone-50) 70%, transparent),
    inset 0 0 0 1px color-mix(in srgb, var(--bone-300) 60%, transparent);
}
/* Zelo tiha papirnata zrnatost — nikoli ne sme motiti berljivosti. */
.rnd-card::after {
  content: "";
  position: absolute;
  inset: 0;
  pointer-events: none;
  opacity: 0.5;
  background-image:
    radial-gradient(circle at 20% 30%, color-mix(in srgb, var(--bone-300) 42%, transparent) 0 1px, transparent 1.5px),
    radial-gradient(circle at 70% 65%, color-mix(in srgb, var(--bone-300) 34%, transparent) 0 1px, transparent 1.5px);
  background-size: 22px 22px, 31px 31px;
}
.rnd-stim-wrap {
  display: grid;
  justify-items: center;
  gap: var(--sp-2);
  max-width: 100%;
  transition: transform var(--dur-ui) var(--ease-ui);
}
.rnd-stim-wrap[data-enter] { animation: rnd-stim-in var(--dur-enter) var(--ease-enter) both; }
@keyframes rnd-stim-in {
  from { opacity: 0; transform: translate3d(0, 16px, 0) scale(0.94); }
}
.rnd-stim {
  font-family: var(--font-learn);
  color: var(--ink-900);
  letter-spacing: 0.04em;
  text-align: center;
  line-height: 1.06;
  max-width: 100%;
  overflow-wrap: break-word;
}
.rnd-stim[data-kind="number"],
.rnd-stim[data-kind="text"] {
  font-size: calc(var(--fs-task) * var(--stim-scale, 1));
  font-weight: 700;
}
.rnd-stim[data-kind="glyph"] {
  font-size: var(--fs-glyph);
  font-weight: 400;
  line-height: 0.92;
}
.rnd-stim[data-kind="emoji"] {
  font-size: calc(var(--fs-glyph) * 0.62);
  letter-spacing: 0.08em;
  line-height: 1.05;
}
.rnd-stim[data-kind="image"] { display: grid; justify-items: center; }
.rnd-stim img {
  display: block;
  max-width: min(72vw, 320px);
  max-height: 34dvh;
  border-radius: var(--r-md);
  object-fit: contain;
}
.rnd-sub {
  font-family: var(--font-learn);
  font-size: var(--fs-small);
  color: var(--ink-600);
  letter-spacing: 0.04em;
  text-align: center;
}

/* ── Zvočni stimulus: brez velikega gumba je naloga nezaznavna ─────────── */
.rnd-speak {
  display: grid;
  place-items: center;
  gap: var(--sp-2);
  width: min(46vw, 190px);
  height: min(46vw, 190px);
  padding: 0;
  border-radius: var(--r-xl);
  color: var(--night-900);
}
.rnd-speak svg { width: 44%; height: 44%; }
.rnd-speak-label {
  font-family: var(--font-ui);
  font-size: var(--fs-small);
  font-weight: 600;
}
.rnd-speak--mini {
  width: var(--tap);
  height: var(--tap);
  border-radius: var(--r-pill);
}
.rnd-speak--mini svg { width: 30px; height: 30px; }

/* ── Grafika: deseterica in mestne vrednosti ───────────────────────────── */
.rnd-frames { display: grid; gap: var(--sp-2); justify-items: center; }
.rnd-tenframe {
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  gap: 3px;
  padding: 3px;
  border-radius: var(--r-sm);
  background: color-mix(in srgb, var(--ink-600) 22%, transparent);
  width: min(72vw, 300px);
}
.rnd-tenframe > i {
  position: relative;
  aspect-ratio: 1;
  border-radius: 4px;
  background: var(--bone-50);
}
.rnd-tenframe > i::after {
  content: "";
  position: absolute;
  inset: 16%;
  border-radius: var(--r-pill);
  background: var(--ink-900);
  transform: scale(0);
  transition: transform var(--dur-enter) var(--ease-enter);
}
.rnd-tenframe > i[data-on]::after { transform: scale(1); }

.rnd-pv { display: flex; align-items: flex-end; gap: var(--sp-4); }
.rnd-pv-group { display: flex; align-items: flex-end; gap: 5px; }
.rnd-pv-rod {
  width: 13px;
  height: min(22vw, 108px);
  border-radius: 3px;
  background:
    repeating-linear-gradient(180deg,
      var(--ink-900) 0 calc(min(22vw, 108px) / 10 - 1.5px),
      color-mix(in srgb, var(--bone-50) 70%, transparent) calc(min(22vw, 108px) / 10 - 1.5px) calc(min(22vw, 108px) / 10));
}
.rnd-pv-cube {
  width: 13px;
  height: 13px;
  border-radius: 3px;
  background: var(--ink-900);
}

/* ── Faza popravka: mirno, brez rdeče, brez tresenja ───────────────────── */
.rnd-card[data-phase="correct"] .rnd-stim-wrap { transform: translate3d(0, -4px, 0) scale(0.86); }
.rnd-fix {
  display: grid;
  justify-items: center;
  gap: var(--sp-3);
  width: 100%;
  animation: rnd-fix-in var(--dur-enter) var(--ease-ui) both;
}
@keyframes rnd-fix-in {
  from { opacity: 0; transform: translate3d(0, 14px, 0); }
}
.rnd-fix-answer {
  display: flex;
  align-items: baseline;
  gap: var(--sp-3);
  padding: var(--sp-2) var(--sp-5);
  border-radius: var(--r-pill);
  background: color-mix(in srgb, var(--lantern-400) 30%, var(--bone-50));
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--lantern-700) 46%, transparent);
}
.rnd-fix-lead {
  font-family: var(--font-ui);
  font-size: var(--fs-small);
  font-weight: 600;
  color: var(--ink-600);
}
.rnd-fix-value {
  font-family: var(--font-learn);
  font-weight: 700;
  font-size: min(11vw, 52px);
  letter-spacing: 0.04em;
  color: var(--ink-900);
}
.rnd-fix-do {
  font-family: var(--font-ui);
  font-size: var(--fs-small);
  color: var(--ink-600);
}
.rnd-scaffold {
  display: grid;
  justify-items: center;
  gap: var(--sp-2);
  padding: var(--sp-3) var(--sp-4);
  border-radius: var(--r-md);
  background: color-mix(in srgb, var(--bone-300) 30%, transparent);
}
.rnd-chain { display: flex; align-items: center; gap: var(--sp-2); flex-wrap: wrap; justify-content: center; }
.rnd-chip {
  font-family: var(--font-learn);
  font-weight: 700;
  font-size: min(6.6vw, 30px);
  letter-spacing: 0.04em;
  color: var(--ink-900);
  padding: 2px var(--sp-3);
  border-radius: var(--r-sm);
  background: var(--bone-50);
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--bone-300) 80%, transparent);
}
.rnd-chip--op { background: transparent; box-shadow: none; color: var(--ink-600); }
.rnd-anchor { display: grid; justify-items: center; gap: var(--sp-1); }
.rnd-anchor-emoji { font-size: min(14vw, 62px); line-height: 1; }
.rnd-anchor-word {
  font-family: var(--font-learn);
  font-weight: 700;
  font-size: min(7vw, 32px);
  letter-spacing: 0.04em;
  color: var(--ink-900);
}

/* Mirna "obrni pozornost" gesta: ena sama počasna kretnja navzdol. */
.rnd-caret {
  width: 30px;
  height: 30px;
  color: color-mix(in srgb, var(--ink-600) 70%, transparent);
  animation: rnd-caret-nudge 2.4s var(--ease-ui) infinite;
}
@keyframes rnd-caret-nudge {
  0%, 62%, 100% { transform: translate3d(0, 0, 0); opacity: 0.75; }
  76% { transform: translate3d(0, 6px, 0); opacity: 1; }
}

/* ── Vnos: palčna cona, spodnjih ~45 % ─────────────────────────────────── */
.rnd-input {
  position: relative;
  display: grid;
  align-items: stretch;
  min-height: clamp(272px, 45dvh, 400px);
  transition: opacity var(--dur-ui) var(--ease-ui);
}
.rnd-input[data-hidden] { opacity: 0; pointer-events: none; }
.rnd-input-host { display: grid; min-height: 0; }

/* Demo: obroč okoli vnosa + kazalec */
.rnd-demo-ring {
  position: absolute;
  inset: calc(var(--sp-2) * -1);
  border-radius: var(--r-lg);
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--lantern-400) 62%, transparent);
  pointer-events: none;
  animation: rnd-ring-breathe 2.8s var(--ease-ui) infinite;
}
@keyframes rnd-ring-breathe {
  0%, 100% { opacity: 0.45; transform: scale(0.995); }
  50% { opacity: 1; transform: scale(1); }
}
.rnd-demo-tap {
  position: absolute;
  left: 50%;
  bottom: 12%;
  width: 34px;
  height: 34px;
  margin-left: -17px;
  pointer-events: none;
}
.rnd-demo-tap > i,
.rnd-demo-tap > b {
  position: absolute;
  inset: 0;
  border-radius: var(--r-pill);
}
.rnd-demo-tap > i { background: color-mix(in srgb, var(--lantern-300) 82%, transparent); transform: scale(0.42); }
.rnd-demo-tap > b {
  box-shadow: 0 0 0 2px color-mix(in srgb, var(--lantern-300) 70%, transparent);
  animation: rnd-tap-ring 2.2s var(--ease-ui) infinite;
}
@keyframes rnd-tap-ring {
  0% { transform: scale(0.42); opacity: 0.9; }
  70%, 100% { transform: scale(1); opacity: 0; }
}
.rnd-hint {
  justify-self: center;
  max-width: 32ch;
  padding: var(--sp-2) var(--sp-4);
  border-radius: var(--r-pill);
  background: color-mix(in srgb, var(--night-700) 84%, transparent);
  box-shadow: inset 0 0 0 1px var(--night-500);
  font-size: var(--fs-small);
  color: color-mix(in srgb, var(--bone-50) 88%, transparent);
  text-align: center;
  animation: rnd-stim-in var(--dur-ui) var(--ease-ui) both;
}

/* ── Povzetek runde ────────────────────────────────────────────────────── */
.rnd-sum {
  display: grid;
  justify-items: center;
  align-content: center;
  gap: var(--sp-5);
  text-align: center;
  animation: rnd-sum-in var(--dur-scene) var(--ease-ui) both;
}
@keyframes rnd-sum-in {
  from { opacity: 0; transform: translate3d(0, 20px, 0); }
}
.rnd-sum-text { display: grid; gap: var(--sp-2); max-width: 26ch; }
.rnd-actions {
  display: grid;
  gap: var(--sp-3);
  align-content: end;
  padding-bottom: var(--sp-4);
}

/* ── List za potrditev izhoda (brez confirm()) ─────────────────────────── */
.rnd-sheet { position: absolute; inset: 0; display: grid; align-items: end; z-index: 5; }
.rnd-sheet-scrim {
  position: absolute;
  inset: 0;
  background: color-mix(in srgb, var(--night-900) 76%, transparent);
  animation: rnd-fade-in var(--dur-ui) var(--ease-ui) both;
}
@keyframes rnd-fade-in { from { opacity: 0; } }
.rnd-sheet-panel {
  position: relative;
  display: grid;
  gap: var(--sp-3);
  padding: var(--sp-5) var(--sp-4) calc(var(--safe-b) + var(--sp-5));
  border-radius: var(--r-xl) var(--r-xl) 0 0;
  background: linear-gradient(180deg, var(--night-700), var(--night-800));
  box-shadow: var(--sh-float), inset 0 1px 0 color-mix(in srgb, var(--night-500) 90%, transparent);
  animation: rnd-sheet-in var(--dur-enter) var(--ease-enter) both;
}
@keyframes rnd-sheet-in { from { transform: translate3d(0, 100%, 0); } }
.rnd-sheet-panel .t-body { text-align: left; }

@media (prefers-reduced-motion: reduce) {
  .rnd-caret,
  .rnd-demo-ring,
  .rnd-demo-tap > b { animation: none; }
  .rnd-demo-ring { opacity: 0.9; }
}
`;

/* ══════════════════════════════════════════════════════════════════════════
   Besedila — vgrajen zasilni slovar; prednost ima js/content/i18n.js
   ══════════════════════════════════════════════════════════════════════════ */

const STRINGS = {
  sl: {
    'round.back': 'Nazaj',
    'round.progress': 'Napredek: {done} od {total}',
    'round.leave.title': 'Zapustiš izkop?',
    'round.leave.body': 'Runda se shrani. Nadaljuješ lahko pozneje.',
    'round.leave.stay': 'Ostanem',
    'round.leave.go': 'Zapusti rundo',
    'round.repeat': 'Poslušaj',
    'round.recall': 'Kaj si videl?',
    'round.fix.lead': 'Pravilno je',
    'round.fix.do': 'Zdaj vnesi še ti.',
    'round.demo.hint.choices': 'Dotakni se pravilnega odgovora.',
    'round.demo.hint.keypad': 'Vtipkaj odgovor in potrdi.',
    'round.demo.hint.trace': 'Sledi črti s prstom.',
    'round.sum.title': 'Runda je končana',
    'round.sum.perfect': 'Vseh deset že prvič. Izjemen izkop.',
    'round.sum.good': '{n} od {total} že prvič. Lepo napreduješ.',
    'round.sum.done': 'Vse naloge so rešene — prav to šteje.',
    'round.sum.today': 'Danes: {n}. runda',
    'round.again': 'Še ena runda',
    'round.home': 'V tabor',
    'round.loading': 'Pripravljam nalogo …'
  },
  en: {
    'round.back': 'Back',
    'round.progress': 'Progress: {done} of {total}',
    'round.leave.title': 'Leave the dig?',
    'round.leave.body': 'Your round is saved. You can continue later.',
    'round.leave.stay': 'Stay',
    'round.leave.go': 'Leave round',
    'round.repeat': 'Listen',
    'round.recall': 'What did you see?',
    'round.fix.lead': 'The answer is',
    'round.fix.do': 'Now enter it yourself.',
    'round.demo.hint.choices': 'Touch the right answer.',
    'round.demo.hint.keypad': 'Type the answer and confirm.',
    'round.demo.hint.trace': 'Trace the line with your finger.',
    'round.sum.title': 'Round complete',
    'round.sum.perfect': 'All ten on the first try. A fine dig.',
    'round.sum.good': '{n} of {total} on the first try. Good progress.',
    'round.sum.done': 'Every task solved — that is what counts.',
    'round.sum.today': 'Today: round {n}',
    'round.again': 'One more round',
    'round.home': 'To camp',
    'round.loading': 'Preparing the task …'
  }
};

let external = null;

async function loadI18n() {
  if (external) return;
  try {
    const m = await import('../content/i18n.js');
    if (typeof m.t === 'function') external = m.t;
  } catch {
    // i18n modul še ni na voljo — uporabimo vgrajeni slovar.
  }
}

function t(key, vars) {
  let s = null;
  if (external) {
    const r = external(key);
    if (r && r !== key) s = r;
  }
  if (s == null) {
    const table = STRINGS[store.lang()] || STRINGS.sl;
    s = table[key] ?? STRINGS.sl[key] ?? key;
  }
  return vars ? s.replace(/\{(\w+)\}/g, (m, k) => (vars[k] != null ? vars[k] : m)) : s;
}

/* ══════════════════════════════════════════════════════════════════════════
   Drobni pripomočki
   ══════════════════════════════════════════════════════════════════════════ */

const ICON_BACK =
  '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M15 4.5 7.6 12 15 19.5" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const ICON_SPEAKER =
  '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 9h3.4L12 5v14L7.4 15H4z" fill="currentColor"/><path d="M15.4 8.9a4.3 4.3 0 0 1 0 6.2M18.2 6.2a8.2 8.2 0 0 1 0 11.6" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"/></svg>';
const ICON_CARET =
  '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M6 9.5 12 15l6-5.5" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';

function h(tag, props = {}, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k === 'class') n.className = v;
    else if (k === 'text') n.textContent = v;
    else if (k === 'html') n.innerHTML = v;
    else if (k === 'dataset') Object.assign(n.dataset, v);
    else if (k.startsWith('on')) n.addEventListener(k.slice(2).toLowerCase(), v);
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

/** Trajanje iz tokenov (CSS je vir resnice tudi za JS koreografijo). */
function cssMs(name, fallback) {
  const raw = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  if (raw.endsWith('ms')) return parseFloat(raw);
  if (raw.endsWith('s')) return parseFloat(raw) * 1000;
  return fallback;
}

/** Primerjava odgovorov, neodvisna od tipa (število vs. niz vs. seznam). */
function sameAnswer(a, b) {
  if (a === b) return true;
  if (a == null || b == null) return false;
  if (Array.isArray(a) || Array.isArray(b)) return JSON.stringify(a) === JSON.stringify(b);
  if (typeof a === 'object' || typeof b === 'object') return JSON.stringify(a) === JSON.stringify(b);
  return String(a) === String(b);
}

function answerLabel(task, value) {
  const choice = task?.input?.choices?.find((c) => sameAnswer(c.value, value));
  if (choice) return choice.label ?? choice.glyph ?? choice.emoji ?? String(choice.value);
  return value == null ? '' : String(value);
}

/** Neobvezni zvok — igra teče tudi, če paket še ne obstoji. */
let audioMod = null;
async function loadAudio() {
  if (audioMod !== null) return;
  try {
    audioMod = await import('../engine/audio.js');
  } catch {
    audioMod = false; // ni na voljo; ne poskušaj več
  }
}
function sfx(name) {
  try { if (audioMod) audioMod.sfx?.(name); } catch (e) { console.warn('sfx', e); }
}

/* ══════════════════════════════════════════════════════════════════════════
   Izris stimulusa
   ══════════════════════════════════════════════════════════════════════════ */

function tenFrame(filled, total = 10) {
  const frame = h('div', { class: 'rnd-tenframe', 'aria-hidden': 'true' });
  for (let i = 0; i < total; i++) frame.append(h('i', i < filled ? { dataset: { on: '' } } : {}));
  return frame;
}

function tenFrames(value) {
  const n = Math.max(0, Math.round(Number(value) || 0));
  const wrap = h('div', { class: 'rnd-frames', role: 'img', 'aria-label': String(n) });
  const full = Math.min(4, Math.max(1, Math.ceil(n / 10) || 1));
  for (let i = 0; i < full; i++) wrap.append(tenFrame(Math.min(10, Math.max(0, n - i * 10))));
  return wrap;
}

function placeValue(value) {
  let tens = 0;
  let ones = 0;
  if (value && typeof value === 'object') {
    tens = Number(value.tens) || 0;
    ones = Number(value.ones) || 0;
  } else {
    const n = Math.max(0, Math.round(Number(value) || 0));
    tens = Math.floor(n / 10);
    ones = n % 10;
  }
  const wrap = h('div', { class: 'rnd-pv', role: 'img', 'aria-label': String(tens * 10 + ones) });
  const rods = h('div', { class: 'rnd-pv-group' });
  for (let i = 0; i < Math.min(9, tens); i++) rods.append(h('i', { class: 'rnd-pv-rod' }));
  const cubes = h('div', { class: 'rnd-pv-group' });
  for (let i = 0; i < Math.min(9, ones); i++) cubes.append(h('i', { class: 'rnd-pv-cube' }));
  if (tens) wrap.append(rods);
  if (ones) wrap.append(cubes);
  return wrap;
}

/** Daljša učna vsebina se pomanjša, a nikoli pod berljivo mejo. */
function stimScale(text) {
  const len = String(text).length;
  if (len <= 5) return 1;
  if (len <= 7) return 0.82;
  if (len <= 10) return 0.66;
  if (len <= 14) return 0.52;
  return 0.42;
}

function renderStimulus(stimulus, onRepeat) {
  const kind = stimulus?.kind || 'text';
  const value = stimulus?.value;
  const wrap = h('div', { class: 'rnd-stim-wrap', dataset: { enter: '' } });

  if (kind === 'audio') {
    wrap.append(
      h(
        'button',
        {
          class: 'btn rnd-speak',
          type: 'button',
          'aria-label': t('round.repeat'),
          onClick: onRepeat
        },
        h('span', { html: ICON_SPEAKER, 'aria-hidden': 'true' }),
        h('span', { class: 'rnd-speak-label', text: t('round.repeat') })
      )
    );
  } else if (kind === 'tenframe') {
    wrap.append(h('div', { class: 'rnd-stim', dataset: { kind } }, tenFrames(value)));
  } else if (kind === 'placevalue') {
    wrap.append(h('div', { class: 'rnd-stim', dataset: { kind } }, placeValue(value)));
  } else if (kind === 'image') {
    wrap.append(
      h('div', { class: 'rnd-stim', dataset: { kind } }, h('img', { src: String(value), alt: stimulus.alt || '' }))
    );
  } else {
    const text = value == null ? '' : String(value);
    const node = h('div', { class: 'rnd-stim', dataset: { kind }, text });
    if (kind === 'number' || kind === 'text') node.style.setProperty('--stim-scale', String(stimScale(text)));
    wrap.append(node);
  }

  if (stimulus?.sub) wrap.append(h('p', { class: 'rnd-sub', text: stimulus.sub }));

  // Zvočna opora ob vizualni nalogi: manjši gumb, a še vedno polna tap tarča.
  if (kind !== 'audio' && stimulus?.audio) {
    wrap.append(
      h('button', {
        class: 'btn btn--quiet rnd-speak rnd-speak--mini',
        type: 'button',
        'aria-label': t('round.repeat'),
        html: ICON_SPEAKER,
        onClick: onRepeat
      })
    );
  }
  return wrap;
}

/** Namesto skritega stimulusa (po flashu) mirno vprašanje, ne prazna luknja. */
function renderRecall() {
  return h(
    'div',
    { class: 'rnd-stim-wrap', dataset: { enter: '' } },
    h('div', { class: 'rnd-stim', dataset: { kind: 'text' }, text: '· · ·' }),
    h('p', { class: 'rnd-sub', text: t('round.recall') })
  );
}

/* ── Opore (scaffold) ────────────────────────────────────────────────────
   Pričakovane oblike podatkov (razširitev pogodbe, opisana v povzetku):
     makeTen     { a, b, toTen, rest, answer? }
     tenframe    { value } | number
     placeCards  { tens, ones } | number
     letterAnchor{ letter, word, emoji? }                                     */

function chip(text, op) {
  return h('span', { class: op ? 'rnd-chip rnd-chip--op' : 'rnd-chip', text: String(text) });
}

function renderScaffold(scaffold) {
  if (!scaffold || !scaffold.kind) return null;
  const d = scaffold.data ?? {};
  const box = h('div', { class: 'rnd-scaffold' });

  if (scaffold.kind === 'makeTen') {
    const { a, b, toTen, rest } = d;
    if ([a, b, toTen, rest].some((x) => x == null)) return null;
    box.append(
      h('div', { class: 'rnd-chain' }, chip(a), chip('+', true), chip(toTen), chip('=', true), chip(10)),
      h('div', { class: 'rnd-chain' }, chip(10), chip('+', true), chip(rest), chip('=', true), chip(Number(a) + Number(b)))
    );
    return box;
  }
  if (scaffold.kind === 'tenframe') {
    const v = typeof d === 'object' ? d.value : d;
    if (v == null) return null;
    box.append(tenFrames(v));
    return box;
  }
  if (scaffold.kind === 'placeCards') {
    const src = typeof d === 'object' && d !== null && 'tens' in d ? d : { tens: Math.floor(Number(d) / 10), ones: Number(d) % 10 };
    if (!Number.isFinite(src.tens) || !Number.isFinite(src.ones)) return null;
    box.append(
      h('div', { class: 'rnd-chain' }, chip(src.tens * 10), chip('+', true), chip(src.ones)),
      placeValue(src)
    );
    return box;
  }
  if (scaffold.kind === 'letterAnchor') {
    if (!d.word) return null;
    box.append(
      h(
        'div',
        { class: 'rnd-anchor' },
        d.emoji ? h('div', { class: 'rnd-anchor-emoji', text: d.emoji, 'aria-hidden': 'true' }) : null,
        h('div', { class: 'rnd-anchor-word', text: String(d.word) })
      )
    );
    return box;
  }
  return null;
}

/* ══════════════════════════════════════════════════════════════════════════
   Scena
   ══════════════════════════════════════════════════════════════════════════ */

/** Živi kontekst zaslona; null, ko scena ni aktivna. */
let ctx = null;

let stageArt = null;

function teardown() {
  try { stageArt?.destroy?.(); } catch (e) { console.warn('backdrop destroy', e); }
  stageArt = null;
  if (!ctx) return;
  try { ctx.widget?.destroy?.(); } catch (e) { console.warn('widget destroy', e); }
  try { ctx.unsubscribe?.(); } catch (e) { console.warn('unsubscribe', e); }
  try { ctx.controller?.destroy?.(); } catch (e) { console.warn('controller destroy', e); }
  ctx.timers.forEach((id) => clearTimeout(id));
  ctx = null;
}

async function resolveMode(modeParam) {
  if (!modeParam) throw new Error('round: manjka mode');
  if (typeof modeParam === 'string') {
    const m = await import(`../modes/${modeParam}.js`);
    return m.default && m.default.id ? m.default : m;
  }
  return modeParam;
}

async function resolveDeps(params) {
  const deps = {
    startRound: params.startRound,
    resumeRound: params.resumeRound,
    mountInput: params.mountInput
  };
  if (!deps.startRound) {
    const m = await import('../engine/round.js');
    deps.startRound = m.startRound;
    deps.resumeRound = m.resumeRound;
  }
  if (!deps.mountInput) {
    const m = await import('../engine/input-widgets.js');
    deps.mountInput = m.mount;
  }
  return deps;
}

/* ── Skelet zaslona ──────────────────────────────────────────────────────── */

function buildSkeleton(el) {
  const dots = h('div', { class: 'rnd-dots', role: 'img' });
  const dotEls = [];
  for (let i = 0; i < 10; i++) {
    const d = h('span', { class: 'rnd-dot' }, h('b'));
    dotEls.push(d);
    dots.append(d);
  }

  const back = h('button', {
    class: 'btn btn--ghost rnd-icon-btn',
    type: 'button',
    'aria-label': t('round.back'),
    html: ICON_BACK,
    onClick: askLeave
  });

  const head = h('header', { class: 'rnd-head' }, back, dots, h('span'));
  const card = h('div', { class: 'rnd-card' });
  const content = h('section', { class: 'rnd-content' }, card);
  const inputHost = h('div', { class: 'rnd-input-host' });
  const input = h('section', { class: 'rnd-input' }, inputHost);

  el.append(head, content, input);
  return { dots, dotEls, card, content, input, inputHost, back };
}

function setDots(done, index, total) {
  const { dotEls, dots } = ctx.dom;
  dotEls.forEach((d, i) => {
    if (i >= total) {
      d.hidden = true;
      return;
    }
    d.hidden = false;
    if (i < done) d.dataset.on = '';
    else delete d.dataset.on;
    if (i === index && index < total) d.dataset.now = '';
    else delete d.dataset.now;
  });
  dots.setAttribute('aria-label', t('round.progress', { done, total }));
}

/* ── Vnos ────────────────────────────────────────────────────────────────── */

function mountWidget(spec, onAnswer, { disabled = false } = {}) {
  const { inputHost } = ctx.dom;
  try { ctx.widget?.destroy?.(); } catch (e) { console.warn('widget destroy', e); }
  ctx.widget = null;
  inputHost.replaceChildren();
  if (!spec) return;
  ctx.widget = ctx.deps.mountInput(inputHost, spec, { onAnswer, disabled });
}

/* ── Izris stanja runde ──────────────────────────────────────────────────── */

function repeatAudio() {
  const c = ctx?.controller;
  if (c && typeof c.replayAudio === 'function') {
    c.replayAudio();
    return;
  }
  const key = ctx?.lastTask?.stimulus?.audio;
  if (key && audioMod) {
    try { audioMod.say?.(key); } catch (e) { console.warn('say', e); }
  }
}

function renderCard(task, phase, state) {
  const { card } = ctx.dom;
  card.dataset.phase = phase;
  const parts = [];

  if (phase === 'recall') parts.push(renderRecall());
  else parts.push(renderStimulus(task.stimulus, repeatAudio));

  if (phase === 'correct') {
    const value = state.correctAnswer !== undefined ? state.correctAnswer : task.answer;
    const fix = h(
      'div',
      { class: 'rnd-fix' },
      h('span', { class: 'rnd-caret', html: ICON_CARET, 'aria-hidden': 'true' }),
      h(
        'div',
        { class: 'rnd-fix-answer' },
        h('span', { class: 'rnd-fix-lead', text: t('round.fix.lead') }),
        h('span', { class: 'rnd-fix-value', text: answerLabel(task, value) })
      ),
      renderScaffold(state.scaffold ?? task.scaffold),
      h('p', { class: 'rnd-fix-do', text: t('round.fix.do') })
    );
    parts.push(fix);
  }

  card.replaceChildren(...parts.filter(Boolean));
}

function applyState(state) {
  if (!ctx || !state) return;
  const total = state.total || ctx.total || 10;
  const index = Math.max(0, Math.min(total - 1, state.index || 0));
  const done = state.done != null ? state.done : index;
  setDots(done, state.phase === 'done' ? total : index, total);

  if (state.phase === 'done') return; // povzetek izriše onFinish

  const task = state.task;
  if (!task) return;

  const phase = state.phase || 'task';
  const cardKey = `${task.id}|${phase === 'flash' ? 'task' : phase}`;
  if (cardKey !== ctx.cardKey) {
    ctx.cardKey = cardKey;
    renderCard(task, phase, state);
    ctx.lastTask = task;
  }

  // Vnos: med flashem skrit, sicer priklopljen na trenutno nalogo.
  const inputKey = `${task.id}|${phase === 'correct' ? 'fix' : 'ask'}`;
  const { input } = ctx.dom;
  if (phase === 'flash') {
    input.dataset.hidden = '';
    ctx.widget?.setDisabled?.(true);
  } else {
    delete input.dataset.hidden;
    if (inputKey !== ctx.inputKey) {
      ctx.inputKey = inputKey;
      mountWidget(task.input, onAnswer, { disabled: !!state.locked });
      if (phase === 'correct') {
        const value = state.correctAnswer !== undefined ? state.correctAnswer : task.answer;
        ctx.widget?.highlight?.(value);
      }
    } else {
      ctx.widget?.setDisabled?.(!!state.locked);
    }
  }
}

function onAnswer(response) {
  if (!ctx || ctx.mode === null) return;
  sfx('tap');
  try {
    ctx.controller.submit(response);
  } catch (e) {
    console.warn('submit', e);
  }
  // Engine brez `subscribe` mora vsaj ponuditi `state()`.
  if (!ctx.unsubscribe && typeof ctx.controller.state === 'function') applyState(ctx.controller.state());
}

/* ── Potrditev izhoda ────────────────────────────────────────────────────── */

function askLeave() {
  if (!ctx || ctx.sheet) return;
  // Runda še ni v teku (demo ali povzetek) — pojdi brez vprašanja.
  if (!ctx.controller || ctx.finished) {
    goHome();
    return;
  }
  const panel = h(
    'div',
    { class: 'rnd-sheet-panel', role: 'dialog', 'aria-modal': 'true', 'aria-label': t('round.leave.title') },
    h('p', { class: 't-title', text: t('round.leave.title') }),
    h('p', { class: 't-body', text: t('round.leave.body') }),
    h('button', { class: 'btn', type: 'button', text: t('round.leave.stay'), onClick: closeSheet }),
    h('button', {
      class: 'btn btn--quiet',
      type: 'button',
      text: t('round.leave.go'),
      onClick: () => {
        try { ctx.controller.leave?.(); } catch (e) { console.warn('leave', e); }
        goHome();
      }
    })
  );
  const scrim = h('div', { class: 'rnd-sheet-scrim', onClick: closeSheet });
  ctx.sheet = h('div', { class: 'rnd-sheet' }, scrim, panel);
  ctx.dom.root.append(ctx.sheet);
  panel.querySelector('.btn')?.focus?.();
}

function closeSheet() {
  if (!ctx?.sheet) return;
  ctx.sheet.remove();
  ctx.sheet = null;
}

async function goHome() {
  const { go } = await import('../app/scene-manager.js');
  await go('home');
}

/* ── Povzetek ────────────────────────────────────────────────────────────── */

function summaryLine(result) {
  const total = result?.tasks?.length || ctx?.total || 10;
  const first = Number(result?.firstTryCount ?? 0);
  if (result?.perfect) return t('round.sum.perfect');
  if (first >= Math.ceil(total * 0.8)) return t('round.sum.good', { n: first, total });
  return t('round.sum.done');
}

async function handleFinish(result) {
  if (!ctx) return;
  ctx.finished = true;
  sfx('roundEnd');

  // Odlična runda → slovesnost (nagrada je zapisana v store PRED slovesnostjo).
  const pending = store.pendingCeremony();
  if (result?.perfect && pending) {
    const { go } = await import('../app/scene-manager.js');
    await go('ceremony', { dinoId: pending.dinoId, mode: pending.mode });
    return;
  }

  const total = result?.tasks?.length || ctx.total || 10;
  const { content, input, card } = ctx.dom;
  card.remove();
  setDots(total, total, total);

  const bigDots = h('div', { class: 'rnd-dots rnd-dots--big', 'aria-hidden': 'true' });
  for (let i = 0; i < total; i++) bigDots.append(h('span', { class: 'rnd-dot', dataset: { on: '' } }, h('b')));

  const roundsToday = store.roundsToday();
  content.replaceChildren(
    h(
      'div',
      { class: 'rnd-sum' },
      bigDots,
      h(
        'div',
        { class: 'rnd-sum-text' },
        h('h1', { class: 't-title', text: t('round.sum.title') }),
        h('p', { class: 't-body', text: summaryLine(result) }),
        roundsToday > 0 ? h('p', { class: 't-small', text: t('round.sum.today', { n: roundsToday }) }) : null
      )
    )
  );

  try { ctx.widget?.destroy?.(); } catch (e) { console.warn('widget destroy', e); }
  ctx.widget = null;
  input.replaceChildren(
    h(
      'div',
      { class: 'rnd-actions' },
      h('button', { class: 'btn', type: 'button', text: t('round.again'), onClick: restart }),
      h('button', { class: 'btn btn--quiet', type: 'button', text: t('round.home'), onClick: goHome })
    )
  );
}

async function restart() {
  const { go } = await import('../app/scene-manager.js');
  await go('round', { mode: ctx.mode, startRound: ctx.params.startRound, mountInput: ctx.params.mountInput });
}

/* ── Vodena demo naloga (samo ob prvem obisku moda) ──────────────────────── */

function demoHintKey(kind) {
  if (kind === 'trace') return 'round.demo.hint.trace';
  if (kind === 'choices') return 'round.demo.hint.choices';
  return 'round.demo.hint.keypad';
}

function runDemo(mode) {
  return new Promise((resolve) => {
    const band = store.modeState(mode.id).band || mode.bands?.[0] || null;
    let task = null;
    try {
      task = mode.generateTask({
        rng: mulberry32(0x00d1a0 + mode.id.length),
        lang: store.lang(),
        band,
        difficulty: 'easy',
        weakWeight: store.weakWeight,
        avoid: []
      });
    } catch (e) {
      console.warn('demo naloga', e);
    }
    if (!task) {
      resolve();
      return;
    }

    const { card, input, content } = ctx.dom;
    card.dataset.phase = 'task';
    card.replaceChildren(renderStimulus(task.stimulus, repeatAudio));

    const hint = h('p', { class: 'rnd-hint', text: t(demoHintKey(task.input?.kind)) });
    content.append(hint);

    const ring = h('div', { class: 'rnd-demo-ring', 'aria-hidden': 'true' });
    const tap = h('span', { class: 'rnd-demo-tap', 'aria-hidden': 'true' }, h('i'), h('b'));
    input.append(ring, tap);

    const finish = () => {
      hint.remove();
      ring.remove();
      tap.remove();
      const seen = store.get().demoSeen;
      seen[mode.id] = true;
      store.save();
      resolve();
    };

    const answer = (response) => {
      sfx('tap');
      const ok = typeof mode.check === 'function' ? mode.check(task, response) : sameAnswer(response, task.answer);
      if (ok) {
        sfx('confirm');
        finish();
        return;
      }
      // Demo ne pozna napake — samo znova pokaže, kam gre prst.
      ctx.widget?.highlight?.(task.answer);
    };

    mountWidget(task.input, answer, { disabled: false });
    ctx.widget?.highlight?.(task.answer);
  });
}

/**
 * Zažene rundo in se naroči na njeno stanje. Ločeno od `enter()`, ker se lahko
 * zgodi šele po demo nalogi.
 */
function startController() {
  const { mode, deps, params } = ctx;
  const controller =
    params.resume && typeof deps.resumeRound === 'function'
      ? deps.resumeRound() || deps.startRound({ mode, onFinish: handleFinish })
      : deps.startRound({ mode, onFinish: handleFinish });

  ctx.controller = controller;
  ctx.total = controller.total || 10;

  if (typeof controller.subscribe === 'function') {
    ctx.unsubscribe = controller.subscribe(applyState);
  } else if (typeof controller.state === 'function') {
    applyState(controller.state());
  } else {
    throw new Error('round: RoundController potrebuje subscribe() ali state()');
  }
}

/* ── Življenjski cikel scene ─────────────────────────────────────────────── */

export const scene = {
  id: 'round',
  backdrop: null,

  async enter(el, params = {}) {
    injectStyle();
    await loadI18n();
    await loadAudio();

    const mode = await resolveMode(params.mode);
    const deps = await resolveDeps(params);
    scene.backdrop = mode.backdrop || null;
    scene.ambient = null; // med rundo je ambient tih (art-bible §8)

    // Naslikan oder moda; brez slike ostane obstoječe ozadje zaslona.
    const sceneLayer = document.getElementById('scene-layer');
    if (sceneLayer) stageArt = mountBackdrop(sceneLayer, scene.backdrop);

    const dom = buildSkeleton(el);
    dom.root = el;

    ctx = {
      params,
      mode,
      deps,
      dom,
      widget: null,
      controller: null,
      unsubscribe: null,
      cardKey: null,
      inputKey: null,
      lastTask: null,
      total: 10,
      finished: false,
      sheet: null,
      timers: []
    };

    setDots(0, 0, 10);

    // Vodena demo naloga ob PRVEM obisku moda; ne šteje v rezultat.
    //
    // `enter()` na demo NE SME čakati: scene-manager prejšnji zaslon odstrani
    // šele, ko se `enter()` razreši, zato bi tabor (ali slovesnost) ves čas
    // demota ostal viden IN klikljiv pod novo sceno. Demo zato teče kot lastna
    // faza znotraj runde, rundo pa zaženemo, ko je končan.
    const needsDemo = !store.get().demoSeen[mode.id] && typeof mode.generateTask === 'function';
    if (needsDemo) {
      runDemo(mode).then(() => {
        if (!ctx) return; // scena je bila medtem zapuščena
        ctx.cardKey = null;
        ctx.inputKey = null;
        startController();
      });
      return;
    }

    startController();
  },

  exit() {
    teardown();
  },

  onVisibility(visible) {
    try { ctx?.controller?.onVisibility?.(visible); } catch (e) { console.warn('onVisibility', e); }
  }
};

/* Trajanja beremo iz tokenov — uporabljeno pri koreografiji povzetka. */
export const timings = {
  get ui() { return cssMs('--dur-ui', 240); },
  get enter() { return cssMs('--dur-enter', 380); }
};
