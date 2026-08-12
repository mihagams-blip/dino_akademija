/**
 * Mod "Velika števila" — mestne vrednosti do 1 000 000.
 *
 * ═══════════════════════════════════════════════════════════════════════════
 *  ZVOK NAJPREJ
 * ═══════════════════════════════════════════════════════════════════════════
 *
 *  Šestletnik, ki se šele uči brati, NE MORE prebrati "triintrideset tisoč"
 *  kot tekoče besedilo. Beseda je zato v tem modu v prvi vrsti SLIŠANA:
 *  aplikacija besedno obliko govori, otrok sestavi ali izbere ŠTEVILKO (in
 *  obratno). Zapisana beseda je zgolj VELIKA opora — scena jo sme pokazati in
 *  v njej poudariti kos, ki ravno zveni (`stimulus.chunks`), nikoli pa ni
 *  naloga sama. Produktivno branje besednih oblik je pozen pas.
 *
 *  Posledica za generator: naloge družine `read` nastanejo SAMO, kadar govorni
 *  paket res ima posnetke za vse kose danega števila. Nem telefon ne sme
 *  proizvesti naloge, ki je ni mogoče rešiti. Preostale štiri družine so
 *  popolnoma tihe in mod deluje tudi brez zvoka.
 *
 *  Posnetkov ni milijon: `numwords-*.js` število razstavi na KOSE (0–99,
 *  stotice, "tisoč", oblike milijona) — ~112 posnetkov pokrije cel obseg.
 *
 * ═══════════════════════════════════════════════════════════════════════════
 *  Dve VPRAŠANJI o mestnih vrednostih, ki se NIKOLI ne mešata
 * ═══════════════════════════════════════════════════════════════════════════
 *
 *   KANONIČNO   "Katera števka je na mestu stotic?"   → odgovor je ŠTEVKA (3)
 *   NAPREDNO    "Koliko stotic je skupaj?"            → odgovor je KOLIČINA (43)
 *
 *  Obe vprašanji sta pravilni in obe se v šoli uporabljata, a pomenita nekaj
 *  povsem drugega. Če ju aplikacija meša (ali celo uporabi isto besedilo za
 *  obe), otroka nauči napačno. Zato:
 *   - kanonično vprašanje ima svoj ključ `task.placeDigit` in je v vseh pasovih;
 *   - napredno vprašanje ima svoj ključ `task.placeTotal`, obstaja šele od pasu
 *     `b4` naprej in nastane SAMO, če ta ključ res obstaja (`has()`). Kadar ga
 *     ni, napredne družine preprosto ni — raje manj nalog kot dvoumna naloga.
 *  Napredno vprašanje je vedno postavljeno na števila z ničlami pod mestom
 *  vprašanja (3 500 → 35 stotic), da je odgovor dvomesten in preverljiv.
 *
 * ═══════════════════════════════════════════════════════════════════════════
 *  Družine nalog (buckets)
 * ═══════════════════════════════════════════════════════════════════════════
 *
 *   bigPlace:<pas>   razstavi — katera števka je na mestu X
 *   bigTotal:<pas>   razstavi — koliko X je skupaj (napredno, b4+)
 *   bigBuild:<pas>   sestavi — 3 tisočice + 5 desetic → 3050  (PAST NIČLE)
 *   bigRead:<pas>    preberi — slišim → sestavim/izberem število (rabi zvok)
 *   bigCmp:<pas>     primerjaj — večje / manjše
 *   bigFlash:<pas>   blisk — 2-mestno število ali DVE mestni komponenti
 *
 *  PAST NIČLE je obvezna in ni stranski učinek: "3 tisočice in 5 desetic" je
 *  3050, ne 35. Zato družina `build` nikoli ne izbere samih sosednjih mest —
 *  od pasu `med` naprej je med izbranimi mesti vsaj ena vrzel.
 *
 *  BLISK meri mestne vrednosti, ne obsega spomina. Delovni spomin šestletnika
 *  drži 4–5 enot, zato blisne SAMO dvomestno število ali dve komponenti
 *  ("3 tisočice, 5 desetic"). Blisniti 4 382 bi merilo spomin.
 *
 * ═══════════════════════════════════════════════════════════════════════════
 *  Tehnično
 * ═══════════════════════════════════════════════════════════════════════════
 *
 *  - Modul je čist: brez DOM-a, brez `Math.random()`. Vse naključje gre skozi
 *    podani `rng`, sicer se runda iz shranjenega semena ne obnovi enako.
 *  - Števila so SESTAVLJENA po števkah (nikoli žreb-in-zavrni), zato vsaka veja
 *    že po konstrukciji ustreza svojemu pasu in svoji težavnosti.
 *  - Ločila tisočic vedno prek `formatNumber()` (SLO 4.382 · ENG 4,382).
 *  - Opora ob napaki je povsod ista in prepoznavna: `placeCards` — stolpci
 *    mestnih vrednosti z imenom mesta in števko.
 */

import { int, pick, shuffle, weighted } from '../engine/rng.js';
import { t, has, lang as currentLang, formatNumber } from '../content/i18n.js';
import * as wordsSl from '../content/numwords-sl.js';
import * as wordsEn from '../content/numwords-en.js';

/* ── Pogodba modula (CONTRACTS §4) ───────────────────────────────── */

export const id = 'bignumbers';

/** b2 = 10–99 · b3 = 100–999 · b4 = tisočice · b5 = desettisočice · b6 = do milijona */
export const bands = ['b2', 'b3', 'b4', 'b5', 'b6'];

export const backdrop = 'stage-bignumbers';
export const icon = 'ui/mode-bignumbers';
export const titleKey = 'mode.bigNumbers';

/* ── Mesta ───────────────────────────────────────────────────────── */

/** Ime mesta po potenci. Enaka imena so ključi v `place.label` / `place.count`. */
const PLACE_BY_EXP = [
  'ones',
  'tens',
  'hundreds',
  'thousands',
  'tenThousands',
  'hundredThousands',
  'millions'
];

/** Koliko števk ima število v posameznem pasu. */
const BAND_DIGITS = { b2: 2, b3: 3, b4: 4, b5: 5, b6: 6 };

/** Od tega pasu naprej sme nastopiti napredno vprašanje "koliko X skupaj". */
const TOTAL_FROM_BAND = bands.indexOf('b4');

const LEVELS = ['easy', 'med', 'hard'];

/* ── Uravnavanje ─────────────────────────────────────────────────── */

/** Verjetnost ničle na nevodilnem mestu — 'easy' so okrogla, 'hard' polna števila. */
const ZERO_CHANCE = { easy: 0.55, med: 0.3, hard: 0.06 };

/** Trajanje bliska. Komponente držijo dlje kot gola števka. */
const FLASH_MS = { easy: 1600, med: 1300, hard: 1050 };
const FLASH_MS_PARTS = { easy: 2000, med: 1700, hard: 1400 };

/** Koliko poskusov damo sestavljanju, da se ogne že uporabljenim nalogam. */
const BUILD_TRIES = 14;

/** Meje uteži šibkih družin — utež naj vpliva, a nikoli ne izniči druge družine. */
const WEIGHT_MIN = 0.25;
const WEIGHT_MAX = 3;

/** Osnovne uteži vrst nalog. `total` se doda le v višjih pasovih. */
const TYPE_WEIGHT = {
  place: 1.15,
  build: 1.05,
  read: 1.0,
  compare: 0.8,
  flash: 0.5,
  total: 0.55
};

/* ── Besedne oblike ──────────────────────────────────────────────── */

const PACKS = { sl: wordsSl, en: wordsEn };

function packFor(code) {
  return PACKS[code] || PACKS.sl;
}

/* ── Govorna opora (neobvezna) ───────────────────────────────────── */

/**
 * Zvok je edini stranski učinek tega modula in nikoli ne vpliva na odgovor.
 * Modul ga uvozi leno: dokler paket ni znan, zvočnih nalog ni.
 */
let voice = null;
import('../engine/audio.js')
  .then((mod) => {
    voice = mod;
  })
  .catch(() => {
    voice = null;
  });

/** Ključ posnetka navodila ali `undefined` — scena ne sme narisati gluhega zvočnika. */
function audioKey(key) {
  if (!voice || typeof voice.hasVoice !== 'function') return undefined;
  try {
    return voice.hasVoice(key) ? key : undefined;
  } catch (e) {
    return undefined;
  }
}

/** Ali paket zna izgovoriti VSE kose danega števila. */
function canSpeakAll(keys) {
  if (!voice || typeof voice.hasVoice !== 'function') return false;
  try {
    return keys.length > 0 && keys.every((k) => voice.hasVoice(k));
  } catch (e) {
    return false;
  }
}

/**
 * Groba poizvedba: ali je naložen ŠTEVILSKI govorni paket. Posamezno število
 * se preveri še enkrat, ko je izžrebano — ta poizvedba samo odloči, ali je
 * družina `read` sploh v igri.
 */
const PROBE_KEYS = ['num.0', 'num.1', 'num.20', 'num.100', 'num.thousand'];

/* ── Besedila navodil ────────────────────────────────────────────── */

/**
 * Kanonično vprašanje. Če `task.placeDigit` (še) ni v slovarju, pade na
 * `task.placeCount` — takrat pa napredna družina `total` sploh ne nastane,
 * zato se vprašanji nikoli ne prekrijeta.
 */
function promptPlaceDigit(place) {
  const params = { place: t(`place.count.${place}`) };
  const key = has('task.placeDigit') ? 'task.placeDigit' : 'task.placeCount';
  return { text: t(key, params), key };
}

/** Napredno vprašanje. Obstaja samo ob svojem ključu (glej `totalAllowed`). */
function promptPlaceTotal(place) {
  const params = { place: t(`place.count.${place}`) };
  return { text: t('task.placeTotal', params), key: 'task.placeTotal' };
}

function totalAllowed(band) {
  return bands.indexOf(band) >= TOTAL_FROM_BAND && has('task.placeTotal');
}

/** Primerjava: smer "manjše" obstaja le, kadar zanjo obstaja besedilo. */
function promptCompare(rng) {
  if (has('task.whichSmaller') && rng() < 0.45) {
    return { text: t('task.whichSmaller'), key: 'task.whichSmaller', wantBigger: false };
  }
  return { text: t('task.compare'), key: 'task.compare', wantBigger: true };
}

/* ── Pomožno: števila ────────────────────────────────────────────── */

function digitCount(value) {
  return String(Math.abs(Math.trunc(value))).length;
}

/** Stolpci mestnih vrednosti od najvišjega proti enicam. */
function columnsOf(value) {
  const digits = String(Math.trunc(Math.abs(value))).split('');
  const top = digits.length - 1;
  return digits.map((d, i) => {
    const exp = top - i;
    return { place: PLACE_BY_EXP[exp], exp, digit: Number(d), unit: Math.pow(10, exp) };
  });
}

/**
 * Opora ob napaki: mestne kartice. Ovojnica je povsod enaka (`value`,
 * `columns`), dodatki (`parts`, `pair`, `highlight`) so neobvezni — preprost
 * izris, ki pozna samo `columns`, deluje pri vseh vrstah nalog.
 */
function placeScaffold(value, highlight, extra) {
  const data = { value, columns: columnsOf(value), highlight: highlight || null };
  if (extra) Object.assign(data, extra);
  return { kind: 'placeCards', data };
}

/** Sestavi število z danim številom števk; ničle so pogostejše pri lažjih. */
function makeNumber(rng, len, level) {
  const zero = ZERO_CHANCE[level] !== undefined ? ZERO_CHANCE[level] : ZERO_CHANCE.med;
  const digits = [int(rng, 1, 9)];
  for (let i = 1; i < len; i++) digits.push(rng() < zero ? 0 : int(rng, 1, 9));
  return Number(digits.join(''));
}

/**
 * Število za nalogo. Pas `b6` občasno postreže z mejnikom 1 000 000 — otrok ga
 * sme videti in vtipkati, saj je meja obsega in ne posebna izjema.
 */
function bandNumber(rng, band, level) {
  if (band === 'b6' && level === 'easy' && rng() < 0.14) return 1000000;
  return makeNumber(rng, BAND_DIGITS[band] || 2, level);
}

/** Različna števka od dane (0–9, ali 1–9 na vodilnem mestu). */
function otherDigit(rng, digit, leading) {
  const min = leading ? 1 : 0;
  let out = digit;
  for (let i = 0; i < 8 && out === digit; i++) out = int(rng, min, 9);
  if (out === digit) out = digit === min ? min + 1 : min;
  return out;
}

/** Zamenja dve različni števki (nikoli tako, da bi vodilna postala 0). */
function swapTwoDigits(rng, value) {
  const digits = String(value).split('');
  const pairs = [];
  for (let i = 0; i < digits.length; i++) {
    for (let j = i + 1; j < digits.length; j++) {
      if (digits[i] === digits[j]) continue;
      if (i === 0 && digits[j] === '0') continue;
      pairs.push([i, j]);
    }
  }
  if (!pairs.length) return null;
  const [i, j] = pick(rng, pairs);
  const out = digits.slice();
  const tmp = out[i];
  out[i] = out[j];
  out[j] = tmp;
  return Number(out.join(''));
}

/** Zamenja eno števko na naključnem mestu. */
function tweakOneDigit(rng, value) {
  const digits = String(value).split('');
  const i = int(rng, 0, digits.length - 1);
  digits[i] = String(otherDigit(rng, Number(digits[i]), i === 0));
  return Number(digits.join(''));
}

/**
 * Motilci za poslušanje. Namenoma vsebujejo tudi napačno VELIKOSTNO stopnjo
 * (4 382 → 438 oz. 43 820): prav ta zamenjava je jedro razumevanja mestnih
 * vrednosti in je pri poslušanju najpogostejša napaka.
 */
function numberDistractors(rng, value, count) {
  const out = [];
  const seen = new Set([value]);
  const candidates = [];

  const swapped = swapTwoDigits(rng, value);
  if (swapped !== null) candidates.push(swapped);
  candidates.push(tweakOneDigit(rng, value));
  if (value >= 100) candidates.push(Math.floor(value / 10));
  if (value <= 99999) candidates.push(value * 10);
  candidates.push(tweakOneDigit(rng, value));

  for (const candidate of shuffle(rng, candidates)) {
    if (out.length >= count) break;
    if (!Number.isFinite(candidate) || candidate <= 0) continue;
    if (seen.has(candidate)) continue;
    seen.add(candidate);
    out.push(candidate);
  }
  // Zasilno dopolnilo, če je bilo število preveč enolično (npr. 1 000 000).
  for (let i = 0; out.length < count && i < 20; i++) {
    const candidate = value + int(rng, 1, 9) * Math.pow(10, int(rng, 0, digitCount(value) - 1));
    if (seen.has(candidate) || candidate <= 0) continue;
    seen.add(candidate);
    out.push(candidate);
  }
  return out;
}

/** Izbire s številkami — oznaka vedno skozi formatNumber (4.382 / 4,382). */
function numberChoices(rng, values) {
  return shuffle(rng, values).map((value) => ({ value, label: formatNumber(value) }));
}

/* ── Pomožno: uravnavanje ────────────────────────────────────────── */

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

/* ══════════════════════════════════════════════════════════════════
   Vrste nalog
   Vsaka dobi `ctx` in vrne Task (CONTRACTS §4). Vse so ponovljive:
   klic z istim `rng` stanjem da isto nalogo.
   ══════════════════════════════════════════════════════════════════ */

/* 1) RAZSTAVI — kanonično: katera števka je na mestu X. */

function placeTask(ctx) {
  const { rng, band, level } = ctx;
  const value = bandNumber(rng, band, level);
  const columns = columnsOf(value);

  // easy = skrajni mesti (vodilno, enice) · hard = notranja mesta · med = vse.
  const inner = columns.slice(1, -1);
  let pool = columns;
  if (level === 'easy') pool = [columns[0], columns[columns.length - 1]];
  else if (level === 'hard' && inner.length) pool = inner;

  const target = pick(rng, pool);
  const prompt = promptPlaceDigit(target.place);

  // Motilci so PRAVE števke istega števila — natanko tiste, ki jih otrok zamenja.
  const others = shuffle(
    rng,
    Array.from(new Set(columns.map((c) => c.digit))).filter((d) => d !== target.digit)
  ).slice(0, 3);
  while (others.length < 2) {
    const extra = otherDigit(rng, target.digit, false);
    if (extra !== target.digit && !others.includes(extra)) others.push(extra);
  }

  return {
    id: `bn:place:${value}:${target.place}`,
    bucket: `bigPlace:${band}`,
    difficulty: level,
    stimulus: {
      kind: 'number',
      value: formatNumber(value),
      sub: prompt.text,
      audio: audioKey(prompt.key)
    },
    input: {
      kind: 'choices',
      choices: shuffle(rng, [target.digit, ...others]).map((d) => ({
        value: d,
        label: formatNumber(d)
      }))
    },
    answer: target.digit,
    scaffold: placeScaffold(value, target.place)
  };
}

/* 2) RAZSTAVI — napredno: koliko X je skupaj (b4+, samo ob svojem besedilu). */

function totalTask(ctx) {
  const { rng, band, level } = ctx;
  const len = BAND_DIGITS[band] || 4;
  const topExp = len - 1;
  const askExp = topExp - 1;

  const lead = level === 'hard' ? int(rng, 2, 9) : int(rng, 1, 9);
  const second = level === 'easy' ? 0 : int(rng, 0, 9);
  const value = lead * Math.pow(10, topExp) + second * Math.pow(10, askExp);
  const answer = lead * 10 + second;
  const place = PLACE_BY_EXP[askExp];
  const prompt = promptPlaceTotal(place);

  return {
    id: `bn:total:${value}:${place}`,
    bucket: `bigTotal:${band}`,
    difficulty: level,
    stimulus: {
      kind: 'number',
      value: formatNumber(value),
      sub: prompt.text,
      audio: audioKey(prompt.key)
    },
    input: { kind: 'digitEntry', maxDigits: 2 },
    answer,
    scaffold: placeScaffold(value, place)
  };
}

/* 3) SESTAVI — mestne komponente v število. PAST NIČLE. */

/**
 * Izbere mesta komponent. Od `med` naprej je med mesti vsaj ena vrzel, zato
 * odgovor VEDNO vsebuje notranjo ničlo (3 tisočice + 5 desetic = 3050).
 * Kadar pas za vrzel ni dovolj širok, ostane ena sama komponenta — to je past
 * ničle v najčistejši obliki (4 desetice = 40).
 */
function partExponents(len, level) {
  const top = len - 1;
  const wanted = level === 'easy' ? [top, top - 1] : level === 'med' ? [top, top - 2] : [top, top - 2, top - 4];
  const out = [];
  for (const exp of wanted) {
    if (exp >= 0 && !out.includes(exp)) out.push(exp);
  }
  if (level === 'hard' && out.length < 3 && !out.includes(0) && top >= 2) out.push(0);
  return out.sort((a, b) => b - a);
}

function buildTask(ctx) {
  const { rng, band, level } = ctx;
  const len = BAND_DIGITS[band] || 2;
  const exps = partExponents(len, level);

  const parts = exps.map((exp) => ({
    place: PLACE_BY_EXP[exp],
    exp,
    unit: Math.pow(10, exp),
    count: int(rng, 1, 9),
    label: t(`place.label.${PLACE_BY_EXP[exp]}`)
  }));
  const value = parts.reduce((sum, part) => sum + part.count * part.unit, 0);
  const partId = parts.map((p) => `${p.count}x${p.exp}`).join('+');

  return {
    id: `bn:build:${partId}`,
    bucket: `bigBuild:${band}`,
    difficulty: level,
    stimulus: {
      kind: 'placevalue',
      value: { parts, digits: len },
      sub: t('task.buildNumber'),
      audio: audioKey('task.buildNumber')
    },
    input: { kind: 'digitEntry', maxDigits: Math.min(7, digitCount(value)) },
    answer: value,
    scaffold: placeScaffold(value, null, { parts })
  };
}

/* 4) PREBERI — zvok ↔ številka. */

function readTask(ctx) {
  const { rng, band, level, pack, choiceAudio } = ctx;
  const value = bandNumber(rng, band, level);
  const chunks = pack.numberToChunks(value);
  const keys = chunks.map((c) => c.key);
  const word = pack.numberToWords(value);

  // Zadnja obramba: če paket tega števila ne zna izgovoriti, naloge NI.
  // Generator v tem primeru vzame drugo vrsto naloge.
  if (!canSpeakAll(keys)) return null;

  // Vidim številko → izberem med SLIŠANIMI oblikami. Zahteva zvočne izbire;
  // dokler jih vnosni gradnik nima, te smeri ni (glej STATE.md).
  if (choiceAudio && level !== 'easy' && rng() < 0.35) {
    const wrong = numberDistractors(rng, value, 2).filter((n) => canSpeakAll(pack.audioKeys(n)));
    if (wrong.length >= 1) {
      const options = shuffle(rng, [value, ...wrong.slice(0, 2)]);
      return {
        id: `bn:read:spoken:${value}`,
        bucket: `bigRead:${band}`,
        difficulty: level,
        stimulus: {
          kind: 'number',
          value: formatNumber(value),
          sub: t('task.readNumber'),
          audio: audioKey('task.readNumber')
        },
        input: {
          kind: 'choices',
          choices: options.map((n) => ({
            value: n,
            audio: pack.audioKeys(n),
            a11yLabel: pack.numberToWords(n)
          }))
        },
        answer: value,
        scaffold: placeScaffold(value)
      };
    }
  }

  // Slišim besedo → izberem številko (lažje) ali jo sestavim (težje).
  const asChoices = level === 'easy' || rng() < 0.4;
  const stimulus = {
    kind: 'audio',
    value: word,
    chunks,
    audio: keys.length === 1 ? keys[0] : keys,
    sub: t('task.hearNumber')
  };

  if (asChoices) {
    const wrong = numberDistractors(rng, value, 2);
    return {
      id: `bn:read:pick:${value}`,
      bucket: `bigRead:${band}`,
      difficulty: level,
      stimulus,
      input: { kind: 'choices', choices: numberChoices(rng, [value, ...wrong]) },
      answer: value,
      scaffold: placeScaffold(value)
    };
  }

  return {
    id: `bn:read:type:${value}`,
    bucket: `bigRead:${band}`,
    difficulty: level,
    stimulus,
    input: { kind: 'digitEntry', maxDigits: Math.min(7, digitCount(value)) },
    answer: value,
    scaffold: placeScaffold(value)
  };
}

/* 5) PRIMERJAJ — večje / manjše. */

function comparePair(rng, len, level) {
  const a = makeNumber(rng, len, level === 'easy' ? 'med' : level);
  const digits = String(a).split('');
  let b = null;

  if (level === 'easy') {
    // Razlika je na VODILNEM mestu — vidna brez štetja mest.
    digits[0] = String(otherDigit(rng, Number(digits[0]), true));
    b = Number(digits.join(''));
  } else if (level === 'med' && digits.length > 1) {
    // Enaka vodilna števka; razlika je eno mesto nižje.
    digits[1] = String(otherDigit(rng, Number(digits[1]), false));
    b = Number(digits.join(''));
  } else {
    // Iste števke, drug vrstni red — brez branja mest ni rešljivo.
    b = swapTwoDigits(rng, a);
  }

  if (b === null || b === a) b = tweakOneDigit(rng, a);
  if (b === a) b = a + 1;
  return [a, b];
}

function compareTask(ctx) {
  const { rng, band, level } = ctx;
  const [a, b] = comparePair(rng, BAND_DIGITS[band] || 2, level);
  const prompt = promptCompare(rng);
  const answer = prompt.wantBigger ? Math.max(a, b) : Math.min(a, b);

  return {
    id: `bn:cmp:${Math.min(a, b)}:${Math.max(a, b)}:${prompt.wantBigger ? 'gt' : 'lt'}`,
    bucket: `bigCmp:${band}`,
    difficulty: level,
    stimulus: {
      kind: 'text',
      value: prompt.text,
      audio: audioKey(prompt.key)
    },
    input: { kind: 'choices', choices: numberChoices(rng, [a, b]) },
    answer,
    scaffold: placeScaffold(answer, null, {
      pair: [
        { value: a, columns: columnsOf(a) },
        { value: b, columns: columnsOf(b) }
      ]
    })
  };
}

/* 6) BLISK — samo dvomestno ali DVE mestni komponenti. */

function flashTask(ctx) {
  const { rng, band, level } = ctx;
  const len = BAND_DIGITS[band] || 2;

  if (len <= 2) {
    const value = makeNumber(rng, 2, level === 'easy' ? 'med' : 'hard');
    return {
      id: `bn:flash:n:${value}`,
      bucket: `bigFlash:${band}`,
      difficulty: level,
      stimulus: {
        kind: 'number',
        value: formatNumber(value),
        sub: t('task.remember'),
        audio: audioKey('task.remember')
      },
      flashMs: FLASH_MS[level],
      input: { kind: 'digitEntry', maxDigits: 2 },
      answer: value,
      scaffold: placeScaffold(value)
    };
  }

  // Dve komponenti: otrok drži DVE enoti ("3 tisočice, 5 desetic"), ne štirih števk.
  const top = len - 1;
  const lowExp = int(rng, 0, Math.max(0, top - 2));
  const exps = [top, lowExp];
  const parts = exps.map((exp) => ({
    place: PLACE_BY_EXP[exp],
    exp,
    unit: Math.pow(10, exp),
    count: int(rng, 1, 9),
    label: t(`place.label.${PLACE_BY_EXP[exp]}`)
  }));
  const value = parts.reduce((sum, part) => sum + part.count * part.unit, 0);

  return {
    id: `bn:flash:p:${parts.map((p) => `${p.count}x${p.exp}`).join('+')}`,
    bucket: `bigFlash:${band}`,
    difficulty: level,
    stimulus: {
      kind: 'placevalue',
      value: { parts, digits: len },
      sub: t('task.remember'),
      audio: audioKey('task.remember')
    },
    flashMs: FLASH_MS_PARTS[level],
    input: { kind: 'digitEntry', maxDigits: Math.min(7, digitCount(value)) },
    answer: value,
    scaffold: placeScaffold(value, null, { parts })
  };
}

const BUILDERS = {
  place: placeTask,
  total: totalTask,
  build: buildTask,
  read: readTask,
  compare: compareTask,
  flash: flashTask
};

/* ══════════════════════════════════════════════════════════════════
   Generator
   ══════════════════════════════════════════════════════════════════ */

/** Katere vrste so v tem trenutku sploh mogoče (zvok, besedila, pas). */
function availableTypes(ctx) {
  const out = ['place', 'build', 'compare', 'flash'];
  if (ctx.audioOk) out.push('read');
  if (totalAllowed(ctx.band)) out.push('total');
  return out;
}

function chooseType(ctx) {
  const items = availableTypes(ctx).map((type) => ({
    item: type,
    weight: TYPE_WEIGHT[type] * clampWeight(ctx.weightOf(bucketOf(type, ctx.band)))
  }));
  return weighted(ctx.rng, items);
}

function bucketOf(type, band) {
  const family = {
    place: 'bigPlace',
    total: 'bigTotal',
    build: 'bigBuild',
    read: 'bigRead',
    compare: 'bigCmp',
    flash: 'bigFlash'
  }[type];
  return `${family}:${band}`;
}

/**
 * @param {{rng:Function, lang?:string, band?:string, difficulty?:string,
 *          weakWeight?:Function, avoid?:string[], mercy?:number,
 *          audioAvailable?:boolean, choiceAudio?:boolean}} opts
 * @returns {object} Task (CONTRACTS §4)
 */
export function generateTask(opts) {
  const o = opts || {};
  const rng = o.rng;
  if (typeof rng !== 'function') throw new Error('bignumbers: generateTask potrebuje rng');

  const band = normalizeBand(o.band);
  const level = normalizeDifficulty(o.difficulty, o.mercy);
  const code = (o.lang || currentLang()) === 'en' ? 'en' : 'sl';
  const pack = packFor(code);
  const avoid = Array.isArray(o.avoid) ? o.avoid : [];

  const ctx = {
    rng,
    band,
    level,
    pack,
    avoid,
    weightOf: typeof o.weakWeight === 'function' ? o.weakWeight : () => 1,
    // Zvočna naloga nastane samo, kadar je številski paket res naložen.
    audioOk: o.audioAvailable !== false && canSpeakAll(PROBE_KEYS),
    choiceAudio: o.choiceAudio === true
  };

  const build = BUILDERS[chooseType(ctx)];

  let fallback = null;
  for (let i = 0; i < BUILD_TRIES; i++) {
    const candidate = build(ctx);
    if (!candidate) break; // vrsta v tem trenutku ni izvedljiva (npr. ni posnetkov)
    if (!fallback) fallback = candidate;
    if (!avoid.includes(candidate.id)) return candidate;
  }
  // Razstavljanje je vedno mogoče: brez zvoka, brez novih ključev, v vsakem pasu.
  return fallback || placeTask(ctx);
}

/* ── Preverjanje ─────────────────────────────────────────────────── */

/**
 * Odgovor pride kot število (izbire, `digitEntry`) ali kot niz števk. Mod ne
 * sme biti občutljiv na to, kako ga gradnik zapakira; manjkajoč odgovor ni 0.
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
    return Number(parts.join(''));
  }
  if (typeof value === 'object' && 'value' in value) return toNumber(value.value);
  return NaN;
}
