/**
 * Mod "Računam do 100" — seštevanje in odštevanje po mestnih vrednostih.
 *
 * ─── Pedagoško izhodišče ────────────────────────────────────────────────────
 *
 *  Pasovi vodijo od čistih desetic do polnega dvomestnega računa:
 *      tens             40 + 30, 90 − 40      (samo desetice; enice mirujejo)
 *      twoPlusOne       34 + 5, 47 − 3        (dvomestno ± enomestno, brez prehoda)
 *      twoPlusOneCross  38 + 5, 42 − 7        (dvomestno ± enomestno, S PREHODOM)
 *      twoPlusTwo       34 + 25, 52 − 27      (dvomestno ± dvomestno)
 *
 *  Znotraj pasu težavnost resnično stopnjuje prek omejitev operandov — pri
 *  prehodu ne raste le velikost števil, ampak tudi "razdalja prenosa"
 *  (koliko čez desetico gremo oz. kako globoko si izposodimo).
 *
 *  Opora ob napaki so MESTNE KARTICE (`placeCards`): odgovor se razstavi na
 *  desetice in enice ter pokaže s palicami in kockami. Prav mestna vrednost je
 *  tisto, kar pri prehodu popusti — zato je opora povsod ista in prepoznavna.
 *
 * ─── Vnos: splitKeypad ──────────────────────────────────────────────────────
 *
 *  Levi palec vnaša desetice, desni enice. Tu prostorska delitev res uči:
 *  roka ponovi isto delitev, ki jo otrok dela v glavi. Zato v tem modu:
 *   - vsi rezultati so v obsegu 10–99 (ena števka desetic, ena enic).
 *     100 se ne pojavi — na razdeljeni tipkovnici ga ni mogoče sestaviti;
 *   - PRVA naloga runde dobi `input.intro = true`. To je znak sceni, naj pokaže
 *     enkratni animirani uvod tipkovnice (kaj je leva in kaj desna stran).
 *     Scena si zapomni, da ga je že pokazala; mod tega ne ve in ne hrani —
 *     zastavica je zgolj "tu bi bil pravi trenutek".
 *
 * ─── Družine (buckets) ──────────────────────────────────────────────────────
 *
 *      add100:<pas>     sub100:<pas>     place100:tens
 *
 *  `place100:tens` je ločena družina za naloge branja mestne vrednosti
 *  (palice in kocke → število). Pojavijo se samo v prvem pasu kot uvod v
 *  razdeljeno tipkovnico; napaka pri njih ni računska napaka.
 *
 * ─── Brez bliska ────────────────────────────────────────────────────────────
 *
 *  V tem modu NI nalog s `flashMs`. Bliskati večmestno število bi bila naloga
 *  iz spomina, ne iz mentalne vizualizacije (glej math20, kjer blisk dobi
 *  strukturirana količina na ten-frame).
 *
 * Modul je čist: brez DOM-a, brez `Math.random` — vse naključje pride iz `rng`,
 * zato je runda iz istega semena vedno enaka. Dejstev je preveč za naštevanje,
 * zato so operandi SESTAVLJENI po mestih; vsaka veja že po konstrukciji ustreza
 * svojemu pasu in svoji težavnosti (nobenega zavračanja in ponovnega žreba).
 */

import { int, weighted } from '../engine/rng.js';
import { t } from '../content/i18n.js';

/* ── Pogodba modula (CONTRACTS §4) ───────────────────────────────── */

export const id = 'math100';
export const bands = ['tens', 'twoPlusOne', 'twoPlusOneCross', 'twoPlusTwo'];
export const backdrop = 'stage-math';
export const icon = 'ui/mode-math100';
export const titleKey = 'mode.math100';

/* ── Znaki ───────────────────────────────────────────────────────── */

/** Pravi minus (U+2212), ne vezaj — enake širine kot plus. */
const MINUS = '−';
const PLUS = '+';

/* ── Uravnavanje ─────────────────────────────────────────────────── */

/** Verjetnost naloge z mestnimi vrednostmi (samo pas 'tens') — ~1 na rundo. */
const PLACE_CHANCE = { easy: 0.22, med: 0.1, hard: 0 };
/** Koliko poskusov damo sestavljanju, da se ogne že uporabljenim nalogam. */
const BUILD_TRIES = 12;
/** Meje uteži šibkih družin — utež naj vpliva, a nikoli ne izniči druge družine. */
const WEIGHT_MIN = 0.25;
const WEIGHT_MAX = 3;

const LEVELS = ['easy', 'med', 'hard'];

/* ── Govorna opora (neobvezna) ───────────────────────────────────── */

/**
 * Navodilo se sme prebrati na glas samo, če posnetek res obstaja — sicer bi
 * scena narisala gumb za zvočnik, ki ne naredi nič. Zvok je edini stranski
 * učinek tega modula in nikoli ne vpliva na nalogo ali odgovor.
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
   Sestavljanje računov
   Vsaka funkcija vrne [a, b]. Meje so izbrane tako, da je rezultat
   VEDNO med 10 in 99 in oba operanda pripadata svojemu pasu.
   ══════════════════════════════════════════════════════════════════ */

/* Pas 'tens' — samo cele desetice; težavnost = velikost največjega števila. */

function addTens(rng, level) {
  const sum = level === 'easy' ? int(rng, 3, 5) : level === 'med' ? int(rng, 6, 7) : int(rng, 8, 9);
  const first = int(rng, 1, sum - 1);
  return [first * 10, (sum - first) * 10];
}

function subTens(rng, level) {
  const from = level === 'easy' ? int(rng, 3, 5) : level === 'med' ? int(rng, 6, 7) : int(rng, 8, 9);
  const take = int(rng, 1, from - 1);
  return [from * 10, take * 10];
}

/* Pas 'twoPlusOne' — dvomestno ± enomestno BREZ prehoda.
   Stopnjujeta se velikost desetic in velikost enomestnega števila. */

function addTwoPlusOne(rng, level) {
  const tens = level === 'easy' ? int(rng, 1, 4) : level === 'med' ? int(rng, 3, 7) : int(rng, 5, 9);
  const small = level === 'easy' ? int(rng, 1, 4) : level === 'med' ? int(rng, 3, 6) : int(rng, 5, 9);
  const ones = int(rng, 0, 9 - small); // brez prehoda: enice ostanejo pod deset
  return [tens * 10 + ones, small];
}

function subTwoPlusOne(rng, level) {
  const tens = level === 'easy' ? int(rng, 1, 4) : level === 'med' ? int(rng, 3, 7) : int(rng, 5, 9);
  const small = level === 'easy' ? int(rng, 1, 4) : level === 'med' ? int(rng, 2, 6) : int(rng, 5, 9);
  const ones = int(rng, small, 9); // brez izposoje: enic je dovolj
  return [tens * 10 + ones, small];
}

/* Pas 'twoPlusOneCross' — dvomestno ± enomestno S PREHODOM.
   Težavnost je razdalja prenosa, ne le velikost števil. */

function addTwoPlusOneCross(rng, level) {
  // over = koliko čez desetico pademo (0 = točno na desetico: 47 + 3 = 50)
  const over = level === 'easy' ? 0 : level === 'med' ? int(rng, 1, 3) : int(rng, 4, 8);
  const small = int(rng, over + 1, 9);
  const ones = 10 + over - small; // enice + small = 10 + over
  const tens = level === 'easy' ? int(rng, 1, 6) : level === 'med' ? int(rng, 1, 7) : int(rng, 2, 8);
  return [tens * 10 + ones, small];
}

function subTwoPlusOneCross(rng, level) {
  if (level === 'easy') {
    // Cela desetica: izposoja je vidna in čista (40 − 7 = 33).
    return [int(rng, 2, 5) * 10, int(rng, 1, 9)];
  }
  const ones = int(rng, 1, 4);
  const small = level === 'med' ? int(rng, ones + 1, Math.min(9, ones + 4)) : int(rng, ones + 5, 9);
  const tens = level === 'med' ? int(rng, 2, 7) : int(rng, 3, 9);
  return [tens * 10 + ones, small];
}

/* Pas 'twoPlusTwo' — dvomestno ± dvomestno.
   easy = brez prehoda, med = prehod pri manjših številih, hard = prehod pri večjih. */

function addTwoPlusTwo(rng, level) {
  if (level === 'easy') {
    const tensA = int(rng, 1, 4);
    const tensB = int(rng, 1, 5 - tensA);
    const onesA = int(rng, 0, 9);
    const onesB = int(rng, 0, 9 - onesA); // brez prehoda
    return [tensA * 10 + onesA, tensB * 10 + onesB];
  }
  const tensA = level === 'med' ? int(rng, 1, 5) : int(rng, 2, 6);
  const tensB = level === 'med' ? int(rng, 1, 6 - tensA) : int(rng, 2, 8 - tensA);
  const onesA = int(rng, 1, 9);
  const onesB = int(rng, 10 - onesA, 9); // prehod: enice se seštejejo čez deset
  return [tensA * 10 + onesA, tensB * 10 + onesB];
}

function subTwoPlusTwo(rng, level) {
  if (level === 'easy') {
    const tensA = int(rng, 3, 7);
    const tensB = int(rng, 1, tensA - 1);
    const onesB = int(rng, 0, 9);
    const onesA = int(rng, onesB, 9); // brez izposoje
    return [tensA * 10 + onesA, tensB * 10 + onesB];
  }
  // Izposoja: razlika desetic mora biti vsaj 2, sicer rezultat pade pod 10.
  const tensA = level === 'med' ? int(rng, 3, 6) : int(rng, 5, 9);
  const tensB = level === 'med' ? int(rng, 1, tensA - 2) : int(rng, 2, tensA - 2);
  const onesB = level === 'med' ? int(rng, 1, 9) : int(rng, 4, 9);
  const onesA = level === 'med' ? int(rng, 0, onesB - 1) : int(rng, 0, onesB - 3);
  return [tensA * 10 + onesA, tensB * 10 + onesB];
}

const BUILDERS = {
  tens: { add: addTens, sub: subTens },
  twoPlusOne: { add: addTwoPlusOne, sub: subTwoPlusOne },
  twoPlusOneCross: { add: addTwoPlusOneCross, sub: subTwoPlusOneCross },
  twoPlusTwo: { add: addTwoPlusTwo, sub: subTwoPlusTwo }
};

/* ── Identiteta naloge ───────────────────────────────────────────── */

function plainId(op, a, b) {
  return op === 'add' ? `m100:add:${a}+${b}` : `m100:sub:${a}-${b}`;
}

/** Pri seštevanju je 34 + 25 isto dejstvo kot 25 + 34 — v rundi le enkrat. */
function factIds(op, a, b) {
  return op === 'add' ? [plainId('add', a, b), plainId('add', b, a)] : [plainId('sub', a, b)];
}

function alreadyUsed(avoid, op, a, b) {
  const ids = factIds(op, a, b);
  for (const one of ids) if (avoid.includes(one)) return true;
  return false;
}

/* ── Pomožno ─────────────────────────────────────────────────────── */

function normalizeBand(band) {
  return bands.includes(band) ? band : bands[0];
}

/** Tiha milost (`mercy` = 1) vzorči lažji konec pasu — en korak, nikoli dva. */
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

/** Mestne kartice odgovora: 47 → 40 + 7, s palicami in kockami. */
function placeScaffold(answer) {
  return { kind: 'placeCards', data: { tens: Math.floor(answer / 10), ones: answer % 10 } };
}

/* ── Naloga z mestnimi vrednostmi ────────────────────────────────── */

/**
 * Palice in kocke → število. Uvod v razdeljeno tipkovnico: levi palec vnese
 * toliko desetic, kolikor je palic, desni toliko enic, kolikor je kock.
 */
function placeTask({ rng, difficulty, avoid, intro }) {
  const tens = difficulty === 'easy' ? int(rng, 1, 4) : int(rng, 3, 8);
  let ones = difficulty === 'easy' ? int(rng, 1, 5) : int(rng, 0, 9);
  for (let i = 0; i < BUILD_TRIES && avoid.includes(`m100:pv:${tens * 10 + ones}`); i++) {
    ones = difficulty === 'easy' ? int(rng, 1, 5) : int(rng, 0, 9);
  }
  const answer = tens * 10 + ones;

  return {
    id: `m100:pv:${answer}`,
    bucket: 'place100:tens',
    difficulty,
    stimulus: {
      kind: 'placevalue',
      value: { tens, ones },
      sub: t('task.buildNumber'),
      audio: audioKey('task.buildNumber')
    },
    input: { kind: 'splitKeypad', maxDigits: 2, intro },
    answer,
    scaffold: placeScaffold(answer)
  };
}

/* ══════════════════════════════════════════════════════════════════
   Generator
   ══════════════════════════════════════════════════════════════════ */

/**
 * @param {{rng:Function, lang?:string, band?:string, difficulty?:string,
 *          weakWeight?:Function, avoid?:string[], mercy?:number, index?:number}} opts
 * @returns {object} Task (CONTRACTS §4)
 */
export function generateTask(opts) {
  const o = opts || {};
  const rng = o.rng;
  if (typeof rng !== 'function') throw new Error('math100: generateTask potrebuje rng');

  const band = normalizeBand(o.band);
  const difficulty = normalizeDifficulty(o.difficulty, o.mercy);
  const weightOf = typeof o.weakWeight === 'function' ? o.weakWeight : () => 1;
  const avoid = Array.isArray(o.avoid) ? o.avoid : [];
  // Prva naloga runde: scena naj (enkrat) pokaže uvod razdeljene tipkovnice.
  const intro = o.index === 0;

  // 1) V prvem pasu občasno naloga z mestnimi vrednostmi — opora za splitKeypad.
  if (band === 'tens') {
    const chance = Math.min(0.4, (PLACE_CHANCE[difficulty] || 0) * clampWeight(weightOf('place100:tens')));
    if (chance > 0 && rng() < chance) return placeTask({ rng, difficulty, avoid, intro });
  }

  // 2) Operacija: šibkejša družina je pogosteje na vrsti.
  const op = weighted(rng, [
    { item: 'add', weight: clampWeight(weightOf(`add100:${band}`)) },
    { item: 'sub', weight: clampWeight(weightOf(`sub100:${band}`)) }
  ]);

  // 3) Sestavi račun; nekaj poskusov, da se ogne že uporabljenim nalogam.
  const build = BUILDERS[band][op];
  let fact = null;
  let fallback = null;
  for (let i = 0; i < BUILD_TRIES; i++) {
    const candidate = build(rng, difficulty);
    if (!fallback) fallback = candidate;
    if (!alreadyUsed(avoid, op, candidate[0], candidate[1])) {
      fact = candidate;
      break;
    }
  }
  const [a, b] = fact || fallback;
  const answer = op === 'add' ? a + b : a - b;

  return {
    id: plainId(op, a, b),
    bucket: `${op}100:${band}`,
    difficulty,
    stimulus: {
      kind: 'number',
      value: `${a} ${op === 'add' ? PLUS : MINUS} ${b}`,
      sub: t('task.compute'),
      audio: audioKey('task.compute')
    },
    input: { kind: 'splitKeypad', maxDigits: 2, intro },
    answer,
    scaffold: placeScaffold(answer)
  };
}

/* ── Preverjanje ─────────────────────────────────────────────────── */

/**
 * Razdeljena tipkovnica lahko odda število, niz ali par (desetice, enice).
 * Vse tri oblike pomenijo isto — mod ne sme biti občutljiv na to, kako
 * gradnik pakira odgovor. Manjkajoča stran ni odgovor.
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
    // [4, 7] so števke (47); [40, 7] so že mestne vrednosti (47).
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
