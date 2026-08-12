/**
 * Mod "Računam do 20" — seštevanje in odštevanje v obsegu 0–20.
 *
 * ─── Pedagoško izhodišče (1. razred) ────────────────────────────────────────
 *
 *  - Pasovi gredo od varnega proti osrednji oviri prvega razreda:
 *      within10  →  to20 (brez prehoda)  →  cross10 (PREHOD ČEZ DESETICO).
 *  - Težavnost znotraj pasu resnično stopnjuje prek omejitev operandov
 *    (glej `addLevel` / `subLevel`) — 'hard' ni isti račun z drugačno oznako.
 *  - Ob napaki dobi otrok oporo (`scaffold`):
 *      · prehod čez desetico → razčlenitev `makeTen` (8 + 5 → 8 + 2 = 10, ostane 3),
 *      · sicer količina odgovora na ten-frame (vizualno ↔ simbolno).
 *  - Odštevanje s prehodom je razloženo kot DOPOLNJEVANJE:
 *      15 − 7  →  7 + 3 = 10,  10 + 5 = 15.
 *    Za šestletnika je štetje navzgor bistveno zanesljivejše od "razdiranja",
 *    obstoječi izris `makeTen` pa ga pokaže brez ene same nove vrste opore.
 *
 * ─── Družine (buckets) ──────────────────────────────────────────────────────
 *
 *      add20:<pas>     sub20:<pas>     quant20:<pas>
 *
 *  Družina, ne posamezna naloga: šibkost pri "prehodu čez desetico pri seštevanju"
 *  se meri skupaj, ne po posameznem računu. `quant20` je ločen namenoma —
 *  zgrešena količina na ten-frame ni računska napaka in ne sme kvariti uteži
 *  seštevanja oz. odštevanja.
 *
 * ─── Vnos ───────────────────────────────────────────────────────────────────
 *
 *  Vedno ena velika tipkovnica (`keypad`). `splitKeypad` tu NIMA smisla: pri
 *  odgovorih do 20 bi bila delitev na desetice in enice le motorična obremenitev
 *  brez učne vrednosti — prostorska opora mestnim vrednostim pripada modu math100.
 *
 * ─── Blisk (flashMs) ────────────────────────────────────────────────────────
 *
 *  Samo pri STRUKTURIRANI KOLIČINI na ten-frame (~2 s), nikoli pri zapisu števila.
 *  Večmestne številke se NE bliskajo — to bi bila naloga iz spomina, ne iz
 *  mentalne vizualizacije. Bliskovne naloge nimajo zvoka, da govor ne tekmuje
 *  s kratkim prikazom.
 *
 * Modul je čist: brez DOM-a, brez `Math.random` — vse naključje pride iz `rng`,
 * zato je runda iz istega semena vedno enaka.
 */

import { int, pick, weighted } from '../engine/rng.js';
import { t } from '../content/i18n.js';

/* ── Pogodba modula (CONTRACTS §4) ───────────────────────────────── */

export const id = 'math20';
export const bands = ['within10', 'to20', 'cross10'];
export const backdrop = 'stage-math';
export const icon = 'ui/mode-math20';
export const titleKey = 'mode.math20';

/* ── Znaki ───────────────────────────────────────────────────────── */

/** Pravi minus (U+2212), ne vezaj: enake širine kot plus, poravnan z digiti.
 *  Andika ga ima v podnaboru "latin" (glej unicode-range v css/fonts.css). */
const MINUS = '−';
const PLUS = '+';

/* ── Uravnavanje ─────────────────────────────────────────────────── */

/** Verjetnost bliskovne naloge s količino. Pri 'hard' nikoli — takrat šteje račun. */
const FLASH_CHANCE = { easy: 0.16, med: 0.1, hard: 0 };
/** Trajanje bliska (ms). Krajše, ko je količina večja od ~15 (glej quantityTask). */
const FLASH_MS = { easy: 2200, med: 1900, hard: 1700 };
/** Verjetnost naloge z manjkajočim seštevancem (8 + ? = 13) — le pri seštevanju. */
const MISSING_CHANCE = { easy: 0.12, med: 0.2, hard: 0.16 };
/** Koliko poskusov damo izbiri, da se ogne že uporabljenim nalogam. */
const PICK_TRIES = 12;
/** Meje uteži šibkih družin — utež naj vpliva, a nikoli ne izniči druge družine. */
const WEIGHT_MIN = 0.25;
const WEIGHT_MAX = 3;

const LEVELS = ['easy', 'med', 'hard'];

/* ── Govorna opora (neobvezna) ───────────────────────────────────── */

/**
 * Navodilo naloge se sme prebrati na glas samo, če posnetek res obstaja —
 * sicer bi scena narisala gumb za zvočnik, ki ne naredi nič. Zvok je edini
 * stranski učinek tega modula in nikoli ne vpliva na nalogo ali odgovor:
 * dokler se `audio.js` ne naloži (ali ga ni), naloge preprosto nimajo zvoka.
 */
let voice = null;
import('../engine/audio.js')
  .then((mod) => {
    voice = mod;
  })
  .catch(() => {
    voice = null;
  });

function audioKey(key) {
  if (!voice || typeof voice.hasVoice !== 'function') return undefined;
  try {
    return voice.hasVoice(key) ? key : undefined;
  } catch (e) {
    return undefined;
  }
}

/* ══════════════════════════════════════════════════════════════════
   Dejstva
   Obseg do 20 je majhen, zato dejstva NAŠTEJEMO. Tako je pokritost
   enakomerna (nobeno dejstvo ni "redko po sreči"), meje pasov in
   težavnosti pa so preverljive na enem mestu.
   ══════════════════════════════════════════════════════════════════ */

const factCache = new Map();

/** Vsa dejstva za (operacija, pas, težavnost); memoizirano. */
function facts(op, band, difficulty) {
  const key = `${op}|${band}|${difficulty}`;
  const cached = factCache.get(key);
  if (cached) return cached;

  let list = buildFacts(op, band, difficulty);
  // Varovalka: nabor ne sme biti nikoli prazen (runda se ne sme ustaviti).
  if (!list.length) list = buildFacts(op, band, 'med');
  if (!list.length) list = buildFacts(op, bands[0], difficulty);
  factCache.set(key, list);
  return list;
}

function buildFacts(op, band, difficulty) {
  const out = [];
  if (op === 'add') {
    for (let a = 1; a <= 19; a++) {
      for (let b = 1; b <= 19; b++) {
        if (a + b > 20) continue;
        if (!inAddBand(a, b, band)) continue;
        if (addLevel(a, b, band) !== difficulty) continue;
        out.push([a, b]);
      }
    }
    return out;
  }
  for (let m = 2; m <= 20; m++) {
    for (let b = 1; b < m; b++) {
      if (!inSubBand(m, b, band)) continue;
      if (subLevel(m, b, band) !== difficulty) continue;
      out.push([m, b]);
    }
  }
  return out;
}

/* ── Pasovi ──────────────────────────────────────────────────────── */

function inAddBand(a, b, band) {
  const sum = a + b;
  if (band === 'within10') return sum <= 10;
  // Brez prehoda: enice se seštejejo pod deset (10 + 7, 12 + 3, 10 + 10).
  if (band === 'to20') return sum >= 11 && sum <= 20 && (a % 10) + (b % 10) <= 9;
  // Prehod čez desetico je v obsegu 20 vedno enomestni + enomestni.
  return a <= 9 && b <= 9 && sum >= 11;
}

function inSubBand(m, b, band) {
  const rest = m - b;
  if (band === 'within10') return m <= 10 && rest >= 1;
  // Brez prehoda: odštejemo cel deset ali največ toliko, kolikor je enic.
  if (band === 'to20') return m >= 11 && m <= 20 && (b === 10 || b <= m % 10) && rest >= 1;
  // Prehod navzdol: enic je premalo, zato je treba desetico razdreti.
  return m >= 11 && m <= 18 && b <= 9 && (m % 10) < b && rest >= 2;
}

/* ── Stopnjevanje znotraj pasu ───────────────────────────────────── */

function addLevel(a, b, band) {
  const sum = a + b;
  if (band === 'within10') {
    // Velikost vsote je pri majhnih številih najboljši pokazatelj napora.
    if (sum <= 6) return 'easy';
    if (sum <= 8) return 'med';
    return 'hard';
  }
  if (band === 'to20') {
    // Sidro deset je najlažje; sicer odloča, kako blizu prehoda so enice.
    if (a === 10 || b === 10) return 'easy';
    return (a % 10) + (b % 10) <= 6 ? 'med' : 'hard';
  }
  // cross10: dlje čez desetico, težje.
  if (sum <= 12) return 'easy';
  if (sum <= 15) return 'med';
  return 'hard';
}

function subLevel(m, b, band) {
  if (band === 'within10') {
    if (m <= 5) return 'easy';
    if (m <= 8) return 'med';
    return 'hard';
  }
  if (band === 'to20') {
    // Sidri: odštejemo cel deset (15 − 10) ali vse enice (15 − 5).
    if (b === 10 || b === m % 10) return 'easy';
    return m % 10 <= 5 ? 'med' : 'hard';
  }
  // cross10: večji odštevanec = globlji poseg v desetico.
  if (b <= 4) return 'easy';
  if (b <= 6) return 'med';
  return 'hard';
}

/* ── Identiteta naloge ───────────────────────────────────────────── */

function plainId(op, a, b) {
  return op === 'add' ? `m20:add:${a}+${b}` : `m20:sub:${a}-${b}`;
}

function missingId(a, b) {
  return `m20:miss:${a}+?=${a + b}`;
}

/**
 * Vsi zapisi ISTEGA dejstva. Runda ne sme prinesti 8 + 5 in 5 + 8 ali
 * 8 + 5 in 8 + ? = 13 — otrok bi to prebral kot ponavljanje, ne kot vajo.
 */
function factIds(op, a, b) {
  if (op !== 'add') return [plainId('sub', a, b)];
  return [plainId('add', a, b), plainId('add', b, a), missingId(a, b), missingId(b, a)];
}

function alreadyUsed(avoid, op, a, b) {
  const ids = factIds(op, a, b);
  for (const one of ids) if (avoid.includes(one)) return true;
  return false;
}

/* ── Opore ───────────────────────────────────────────────────────── */

/**
 * `makeTen` pri prehodu, sicer količina odgovora na ten-frame.
 * Podatki ustrezajo izrisu v js/scenes/round.js:
 *   makeTen  { a, b, toTen, rest }  →  a + toTen = 10 ; 10 + rest = a + b
 */
function scaffoldFor(op, band, x, y, answer) {
  if (band === 'cross10') {
    if (op === 'add') {
      const toTen = 10 - x;
      return { kind: 'makeTen', data: { a: x, b: y, toTen, rest: y - toTen, answer } };
    }
    // 15 − 7 pokažemo kot dopolnjevanje: 7 + 3 = 10, 10 + 5 = 15.
    const toTen = 10 - y;
    return { kind: 'makeTen', data: { a: y, b: answer, toTen, rest: answer - toTen, answer: x } };
  }
  return { kind: 'tenframe', data: { value: answer } };
}

/* ── Pomožno ─────────────────────────────────────────────────────── */

function normalizeBand(band) {
  return bands.includes(band) ? band : bands[0];
}

/**
 * Tiha milost (`mercy` = 1) vzorči lažji konec pasu — en korak navzdol,
 * nikoli dva: otrok mora ostati v pasu, ki ga vadi.
 */
function normalizeDifficulty(difficulty, mercy) {
  let i = LEVELS.indexOf(difficulty);
  if (i < 0) i = 1;
  if (mercy) i = Math.max(0, i - 1);
  return LEVELS[i];
}

function clampWeight(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return 1;
  return Math.max(WEIGHT_MIN, Math.min(WEIGHT_MAX, n));
}

/** Izbor dejstva, ki se poskuša ogniti že uporabljenim nalogam. */
function pickFact(rng, list, avoid, op) {
  let fallback = null;
  for (let i = 0; i < PICK_TRIES; i++) {
    const fact = pick(rng, list);
    if (!fact) break;
    if (!fallback) fallback = fact;
    if (!alreadyUsed(avoid, op, fact[0], fact[1])) return fact;
  }
  return fallback;
}

/* ── Bliskovna količina ──────────────────────────────────────────── */

/** Razpon količine po pasu in težavnosti. */
const QUANT_RANGE = {
  within10: { easy: [3, 7], med: [5, 10], hard: [6, 10] },
  to20: { easy: [11, 14], med: [12, 17], hard: [14, 20] },
  cross10: { easy: [11, 14], med: [13, 18], hard: [15, 20] }
};

/**
 * Strukturirana količina na ten-frame: pokaže se ~2 s, nato se skrije in otrok
 * vnese, koliko jih je bilo. Uči mentalno vizualizacijo (nad 10 sta okvirja dva,
 * kar naravno ločuje desetico in enice).
 */
function quantityTask({ rng, band, difficulty, avoid }) {
  const range = (QUANT_RANGE[band] || QUANT_RANGE.within10)[difficulty] || [5, 10];
  let value = int(rng, range[0], range[1]);
  for (let i = 0; i < PICK_TRIES && avoid.includes(`m20:quant:${value}`); i++) {
    value = int(rng, range[0], range[1]);
  }
  // Večja količina potrebuje malo več časa, a ostaja v okviru dveh sekund.
  const flashMs = value > 15 ? FLASH_MS[difficulty] + 300 : FLASH_MS[difficulty];

  return {
    id: `m20:quant:${value}`,
    bucket: `quant20:${band}`,
    difficulty,
    stimulus: { kind: 'tenframe', value, sub: t('task.countObjects') },
    flashMs,
    input: { kind: 'keypad', maxDigits: 2 },
    answer: value,
    scaffold: { kind: 'tenframe', data: { value } }
  };
}

/* ══════════════════════════════════════════════════════════════════
   Generator
   ══════════════════════════════════════════════════════════════════ */

/**
 * @param {{rng:Function, lang?:string, band?:string, difficulty?:string,
 *          weakWeight?:Function, avoid?:string[], mercy?:number}} opts
 * @returns {object} Task (CONTRACTS §4)
 */
export function generateTask(opts) {
  const o = opts || {};
  const rng = o.rng;
  if (typeof rng !== 'function') throw new Error('math20: generateTask potrebuje rng');

  const band = normalizeBand(o.band);
  const difficulty = normalizeDifficulty(o.difficulty, o.mercy);
  const weightOf = typeof o.weakWeight === 'function' ? o.weakWeight : () => 1;
  const avoid = Array.isArray(o.avoid) ? o.avoid : [];

  // 1) Občasno bliskovna količina — pogosteje, če je ta družina šibka.
  const flashChance = Math.min(0.3, (FLASH_CHANCE[difficulty] || 0) * clampWeight(weightOf(`quant20:${band}`)));
  if (flashChance > 0 && rng() < flashChance) {
    return quantityTask({ rng, band, difficulty, avoid });
  }

  // 2) Operacija: šibkejša družina je pogosteje na vrsti.
  const op = weighted(rng, [
    { item: 'add', weight: clampWeight(weightOf(`add20:${band}`)) },
    { item: 'sub', weight: clampWeight(weightOf(`sub20:${band}`)) }
  ]);

  // 3) Oblika se odloči PRED izborom dejstva, da preverjanje `avoid` velja za
  //    pravi zapis naloge (8 + ? = 13 je isto dejstvo kot 8 + 5).
  const wantMissing =
    op === 'add' && !(band === 'cross10' && difficulty === 'hard') && rng() < (MISSING_CHANCE[difficulty] || 0);

  const fact = pickFact(rng, facts(op, band, difficulty), avoid, op);
  if (!fact) throw new Error(`math20: ni dejstev za ${op}/${band}/${difficulty}`);

  const [x, y] = fact;
  const answer = op === 'add' ? x + y : x - y;
  const bucket = `${op}20:${band}`;
  const scaffold = scaffoldFor(op, band, x, y, answer);

  if (wantMissing) {
    // Manjkajoči seštevanec: del–celota, ne le "izračunaj".
    return {
      id: missingId(x, y),
      bucket,
      difficulty,
      stimulus: {
        kind: 'number',
        value: `${x} ${PLUS} ? = ${x + y}`,
        sub: t('task.missingNumber'),
        audio: audioKey('task.missingNumber')
      },
      input: { kind: 'keypad', maxDigits: 2 },
      answer: y,
      scaffold
    };
  }

  return {
    id: plainId(op, x, y),
    bucket,
    difficulty,
    stimulus: {
      kind: 'number',
      value: `${x} ${op === 'add' ? PLUS : MINUS} ${y}`,
      sub: t('task.compute'),
      audio: audioKey('task.compute')
    },
    input: { kind: 'keypad', maxDigits: 2 },
    answer,
    scaffold
  };
}

/* ── Preverjanje ─────────────────────────────────────────────────── */

/**
 * Odgovor je število, ne glede na to, kako ga gradnik odda (število, niz,
 * seznam števk). Prazen vnos ni odgovor.
 */
export function check(task, response) {
  const value = toNumber(response);
  return Number.isFinite(value) && value === Number(task && task.answer);
}

function toNumber(value) {
  if (value === null || value === undefined) return NaN;
  if (typeof value === 'number') return Number.isFinite(value) ? value : NaN;
  if (typeof value === 'string') {
    const clean = value.trim();
    if (clean === '') return NaN;
    const n = Number(clean);
    return Number.isFinite(n) ? n : NaN;
  }
  if (Array.isArray(value)) {
    if (!value.length) return NaN;
    const parts = value.map((v) => Number(v));
    if (parts.some((n) => !Number.isFinite(n))) return NaN;
    // [1, 3] so števke (13); [10, 3] so že mestne vrednosti (13).
    return parts.some((n) => n > 9) ? parts.reduce((s, n) => s + n, 0) : Number(parts.join(''));
  }
  if (typeof value === 'object') {
    if ('value' in value) return toNumber(value.value);
    if ('tens' in value || 'ones' in value) {
      const tens = Number(value.tens) || 0;
      const ones = Number(value.ones) || 0;
      return (tens > 9 ? tens : tens * 10) + ones;
    }
  }
  return NaN;
}
