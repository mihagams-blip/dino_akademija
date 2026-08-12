/**
 * Mod: VELIKE ČRKE — postaja "črkovna plast".
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * Pedagoška podlaga (dev/research-branje.md)
 * ─────────────────────────────────────────────────────────────────────────────
 * V transparentni pisavi (slovenščina) je bistvo POVEZAVA GRAFEM ↔ FONEM, ne
 * prepoznavanje oblike črke. Zato ni nobene naloge tipa "poišči enako obliko";
 * vsaka naloga v tem modu gre skozi glas:
 *
 *   sound      slišim raztegnjen glas  → izberem črko
 *   firstSound vidim/slišim besedo     → izberem njeno PRVO črko
 *   word       vidim črko              → izberem sliko, ki se z njo začne
 *   trace      vidim črko              → obrišem jo s prstom (motorično kodiranje)
 *   pair-bd    sidrna beseda           → B ali D (šele ko sta obe trdni)
 *
 * Ključne odločitve, ki jih raziskava vsiljuje:
 *  - §5.3, pravilo 1: zapornikov (B C Č D G K P T) NIKOLI ne predvajamo izolirano
 *    — pripel bi se polglasnik ("buh") in to dokazano ovira zlivanje. Družina
 *    `sound` zato obstaja samo za trajnike; zaporniki gredo skozi CELO BESEDO.
 *  - Vrstni red črk sledi POGOSTOSTI V ZAČETNICAH in vizualni razločnosti
 *    (§4, pas 1), ne abecedi. SLO in EN imata svoj vrstni red in svojo fonetiko.
 *  - b in d se uvedeta v RAZLIČNIH pasovih (d v set3, b v set5 — enako, kot to
 *    naredi tudi angleški Letters and Sounds) in se do zadnjega pasu nikoli ne
 *    pojavita kot izbiri iste naloge. Diskriminacija je svoj pas, s sidrno
 *    besedo kot oporo.
 *  - Distraktorji so VEDNO prave črke iz otrokovega nabora. Nikoli izmišljenih
 *    zrcalnih glifov — ti aktivno škodujejo lomljenju zrcalne invariance.
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * Tehnične opombe
 * ─────────────────────────────────────────────────────────────────────────────
 *  - Modul je čist: nič DOM-a, nič audio.js, nič Math.random(). Vse naključje
 *    gre skozi podani `rng`, sicer se runda ne obnovi enako.
 *  - `generateTask` prejme neobvezno zastavico `audioAvailable`. Če je `false`,
 *    ne nastane nobena naloga, ki bi bila brez zvoka nerešljiva (nem telefon ne
 *    sme proizvesti naloge, ki je ni mogoče rešiti). Privzeto `true`.
 *  - Datoteka je hkrati SKUPNO JEDRO obeh črkovnih modov: `letters-lower.js`
 *    uvozi `createLetterMode()` in mu doda še most velika ↔ mala črka. Obe
 *    datoteki pišem jaz; deljenje prepreči 400 vrstic podvojene logike.
 */

import { pick, shuffle, weighted } from '../engine/rng.js';
import { t, letters as letterTable, wordsFor, anchor } from '../content/i18n.js';

/* ══════════════════════════════════════════════════════════════════════════
   Podatki o črkah
   ══════════════════════════════════════════════════════════════════════════ */

/**
 * Pasovi so kumulativni nabori črk. Vsak nabor doda ~5 novih črk, prejšnje
 * ostanejo v igri. `mixed` je vse brez poudarka, `pairs` doda diskriminacijo
 * zamenljivih parov (in šele tam smeta b in d stati drug ob drugem).
 */
export const LETTER_BANDS = Object.freeze(['set1', 'set2', 'set3', 'set4', 'set5', 'mixed', 'pairs']);

/** Indeks pasu, od katerega naprej je diskriminacija b/d dovoljena. */
const PAIRS_INDEX = LETTER_BANDS.indexOf('pairs');

/**
 * Vrstni red uvajanja črk.
 *
 * SLO (25 črk, brez Q W X Y): izhodišče je priporočilo iz raziskave
 * (A M I O S E L T U N P R K V D J Z G H C B Č Š Ž F) — nabor, ki omogoča
 * sestavljanje največ besed. B je premaknjen v zadnji nabor, da je od D
 * oddaljen dva pasova.
 *
 * EN (26 črk): sledi razporedu Letters and Sounds (s a t p i n / m d g o c k …),
 * ki iz istega razloga postavi d zgodaj in b pozno.
 */
const LETTER_SETS = Object.freeze({
  sl: Object.freeze([
    ['A', 'M', 'I', 'O', 'S'],
    ['E', 'L', 'T', 'U', 'N'],
    ['P', 'R', 'K', 'V', 'D'],
    ['J', 'Z', 'G', 'H', 'C'],
    ['B', 'Č', 'Š', 'Ž', 'F']
  ]),
  en: Object.freeze([
    ['S', 'A', 'T', 'I', 'P'],
    ['N', 'M', 'O', 'E', 'C'],
    ['D', 'G', 'R', 'U', 'L'],
    ['H', 'F', 'V', 'K', 'J'],
    ['B', 'W', 'Y', 'Z', 'Q', 'X']
  ])
});

/**
 * Zaporniki in zlitniki — glasovi, ki jih IZOLIRANO ni mogoče izgovoriti brez
 * pripetega polglasnika. Za te črke ne obstaja posnetek samega glasu; slišijo
 * se samo v celi besedi. (research-branje §5.3)
 */
const STOPS = Object.freeze({ sl: 'BCČDGKPT', en: 'BCDGJKPQTX' });

/**
 * Zamenljive črke — vir "težkih" distraktorjev. Velike in male oblike se
 * razlikujejo (E/F je težava velikih, b/d in p/q težava malih), zato ločeni
 * tabeli. Ključ je vedno velika črka; prikaz obrne `display()`.
 * Nabor je nadmnožica obeh jezikov — presek z otrokovim naborom naredi koda.
 */
const CONFUSABLE = Object.freeze({
  upper: Object.freeze({
    A: 'RVM', B: 'DPRE', C: 'ČGOS', Č: 'CŠG', D: 'BOPQ', E: 'FBZ', F: 'EPT',
    G: 'CQOČ', H: 'NMK', I: 'JTL', J: 'ILY', K: 'HRX', L: 'ITJ', M: 'NWH',
    N: 'MHU', O: 'QCGD', P: 'RBFD', Q: 'OGD', R: 'PBK', S: 'ŠCZ', Š: 'SČŽ',
    T: 'IFL', U: 'VNO', V: 'UWY', W: 'MVU', X: 'KYV', Y: 'VXT', Z: 'ŽSE', Ž: 'ZŠS'
  }),
  lower: Object.freeze({
    A: 'OEC', B: 'DPHQ', C: 'EOSČ', Č: 'CŠE', D: 'BPQO', E: 'CAOS', F: 'TLR',
    G: 'QYPJ', H: 'NBK', I: 'JLT', J: 'IGY', K: 'HXR', L: 'ITJ', M: 'NWH',
    N: 'MHRU', O: 'ACED', P: 'QBDG', Q: 'PGBD', R: 'NVK', S: 'ŠCZE', Š: 'SČŽ',
    T: 'FLIR', U: 'VNOA', V: 'UWYR', W: 'VMU', X: 'KYV', Y: 'VGJX', Z: 'ŽSX', Ž: 'ZŠS'
  })
});

/**
 * Besede, katerih emoji otrok skoraj zanesljivo poimenuje DRUGAČE, kot je
 * beseda zapisana (🐠 = "riba", ne "akvarij"; 🌲 = "drevo", ne "gozd").
 * V slikovnih nalogah bi bile nerešljive ali dvoumne, zato jih izpustimo —
 * tako pri pravilnem odgovoru kot pri distraktorjih.
 * To je odločitev MODA, ne vsebine: sl.js in en.js ostaneta nedotaknjena.
 */
const VAGUE_PICTURES = Object.freeze({
  sl: new Set(['AKVARIJ', 'EVRO', 'ELEKTRIKA', 'IGRAČA', 'IGRA', 'UTRINEK', 'FANT', 'GOZD', 'CVET', 'CIRKUS', 'ŠOLA']),
  en: new Set(['INSECT', 'NIGHT', 'QUEEN', 'QUIET', 'X-RAY', 'XYLOPHONE', 'XMAS', 'YELLOW', 'ZOO', 'UP'])
});

/* ══════════════════════════════════════════════════════════════════════════
   Pomožno
   ══════════════════════════════════════════════════════════════════════════ */

function normalizeLang(value) {
  return value === 'en' ? 'en' : 'sl';
}

/**
 * Prikaz črke v pravilni velikosti zapisa. Podatki so vedno v velikih.
 * Izvoženo, ker `letters-lower.js` (moja druga datoteka) gradi most med obema
 * velikostma zapisa in potrebuje isto logiko.
 */
export function display(letter, letterCase) {
  return letterCase === 'lower' ? letter.toLowerCase() : letter;
}

/**
 * Nabori črk za dani jezik, presekani z abecedo, ki jo dejansko ponuja i18n.
 * Če bi se vsebina kdaj razširila, gredo neznane črke v zadnji nabor — mod
 * nikoli ne izgubi črke in nikoli ne cilja na črko, ki je ni.
 */
function setsForLang(code) {
  const alphabet = letterTable().map((entry) => entry.letter);
  const known = new Set(alphabet);
  const used = new Set();
  const sets = LETTER_SETS[code].map((group) => {
    const kept = group.filter((letter) => known.has(letter));
    kept.forEach((letter) => used.add(letter));
    return kept;
  });
  const leftovers = alphabet.filter((letter) => !used.has(letter));
  if (leftovers.length) sets[sets.length - 1] = sets[sets.length - 1].concat(leftovers);
  return sets.filter((group) => group.length > 0);
}

/** Besede za črko, ki jih je dovoljeno pokazati kot sliko. */
function pictureWords(letter, code) {
  const vague = VAGUE_PICTURES[code];
  return wordsFor(letter).filter((entry) => entry && entry.emoji && !vague.has(entry.word));
}

/** Iz `avoid` (seznam id-jev) potegni, katere črke in družine so že bile. */
function readAvoid(avoid) {
  const letters = new Set();
  const families = new Map();
  if (!Array.isArray(avoid)) return { letters, families };
  for (const taskId of avoid) {
    if (typeof taskId !== 'string') continue;
    const parts = taskId.split(':');
    if (parts.length < 3) continue;
    families.set(parts[1], (families.get(parts[1]) || 0) + 1);
    letters.add(parts[2].toUpperCase());
  }
  return { letters, families };
}

/** Koliko izbir naj ima naloga. Milost odvzame eno (najmanj dve). */
export function choiceCount(difficulty, mercy) {
  const base = difficulty === 'hard' ? 4 : difficulty === 'med' ? 3 : 2;
  return mercy ? Math.max(2, base - 1) : base;
}

/** B in D smeta stati skupaj šele v zadnjem pasu. */
function bdBlocked(ctx, a, b) {
  if (ctx.bandIndex >= PAIRS_INDEX) return false;
  return (a === 'B' && b === 'D') || (a === 'D' && b === 'B');
}

/**
 * Izbor črke: najprej nove črke tega pasu, nato še ne uporabljene v tej rundi,
 * šele nazadnje karkoli. Tako runda vadi tisto, kar je sveže, in se ne ponavlja.
 */
export function chooseLetter(ctx, candidates) {
  if (!candidates || candidates.length === 0) return null;
  const unused = candidates.filter((letter) => !ctx.usedLetters.has(letter));
  const focused = unused.filter((letter) => ctx.focus.has(letter));
  let tier = candidates;
  if (unused.length) tier = unused;
  if (focused.length && ctx.rng() < 0.65) tier = focused;
  return pick(ctx.rng, tier);
}

/**
 * Distraktorji. Vedno prave črke iz nabora.
 *  easy  → nobene zamenljive (razlikovanje mora biti očitno)
 *  med   → največ ena zamenljiva
 *  hard  → čim več zamenljivih (to je bistvo težke naloge)
 * Ob milosti zamenljivih ni.
 *
 * Prepoved b/d velja za CEL nabor izbir, ne le za razmerje do odgovora: tudi
 * naloga z odgovorom P ne sme pred zadnjim pasom postaviti b in d drug ob
 * drugega. Zato se vsak kandidat preveri proti že izbranim.
 *
 * @param {string[]=} exclude črke, ki so v naboru že (npr. vsiljeni par)
 */
export function pickDistractors(ctx, answerLetter, wanted, exclude) {
  if (wanted <= 0) return [];
  const taken = new Set([answerLetter, ...(exclude || [])]);
  const allowed = (candidate) => {
    if (taken.has(candidate)) return false;
    for (const chosen of taken) if (bdBlocked(ctx, chosen, candidate)) return false;
    return true;
  };

  const confuseTable = CONFUSABLE[ctx.letterCase];
  const confusable = [...(confuseTable[answerLetter] || '')].filter((letter) => ctx.pool.includes(letter));
  const plain = ctx.pool.filter((letter) => !confusable.includes(letter));
  const quota = ctx.mercy ? 0 : ctx.difficulty === 'hard' ? wanted : ctx.difficulty === 'med' ? 1 : 0;

  const out = [];
  const take = (list, limit) => {
    for (const letter of shuffle(ctx.rng, list)) {
      if (out.length >= limit) break;
      if (!allowed(letter)) continue;
      out.push(letter);
      taken.add(letter);
    }
  };
  take(confusable, Math.min(quota, wanted)); // najprej težke, kolikor jih smemo
  take(plain, wanted); // dopolni z očitno drugačnimi
  take(confusable, wanted); // v ozkem pasu ni druge izbire
  return out;
}

/** Izbire iz črk — glif je hkrati oznaka; barva ne nosi pomena. */
function letterChoices(ctx, answerLetter, extras) {
  const wanted = Math.max(1, choiceCount(ctx.difficulty, ctx.mercy) - 1);
  const forced = [...new Set(extras || [])]
    .filter((letter) => letter !== answerLetter && ctx.pool.includes(letter))
    .slice(0, wanted);
  const rest = pickDistractors(ctx, answerLetter, wanted - forced.length, forced);
  const letters = [answerLetter, ...forced, ...rest];
  if (letters.length < 2) return null;
  return shuffle(ctx.rng, letters).map((letter) => ({
    value: display(letter, ctx.letterCase),
    glyph: display(letter, ctx.letterCase),
    label: display(letter, ctx.letterCase)
  }));
}

/** Opora ob napaki: črka + sidrna beseda + slika. Točno tista povezava, ki manjka. */
export function anchorScaffold(ctx, letter) {
  const fixed = anchor(letter);
  const words = pictureWords(letter, ctx.code);
  const word = fixed || (words.length ? pick(ctx.rng, words) : null);
  if (!word) return undefined;
  return {
    kind: 'letterAnchor',
    data: { letter: display(letter, ctx.letterCase), word: word.word, emoji: word.emoji }
  };
}

/* ══════════════════════════════════════════════════════════════════════════
   Generatorji nalog
   ══════════════════════════════════════════════════════════════════════════ */

/** (a) Slišim raztegnjen glas → izberem črko. Samo trajniki, samo če je zvok. */
function makeSound(ctx) {
  if (!ctx.audioAvailable) return null;
  const stops = STOPS[ctx.code];
  const candidates = ctx.pool.filter((letter) => !stops.includes(letter));
  const letter = chooseLetter(ctx, candidates);
  if (!letter) return null;
  const choices = letterChoices(ctx, letter);
  if (!choices) return null;

  return {
    id: `${ctx.modeId}:sound:${letter}`,
    bucket: `${ctx.modeId}:sound`,
    difficulty: ctx.difficulty,
    stimulus: {
      kind: 'audio',
      value: null,
      audio: `letter.sound.${letter}`,
      sub: t('task.hearLetter')
    },
    input: { kind: 'choices', choices },
    answer: display(letter, ctx.letterCase),
    scaffold: anchorScaffold(ctx, letter)
  };
}

/**
 * (c) Prva črka besede. Slika je vedno vidna, posnetek besede je dodatek —
 * naloga je torej rešljiva tudi na nemem telefonu, zvok pa jo naredi fonemsko.
 */
function makeFirstSound(ctx) {
  const candidates = ctx.pool.filter((letter) => pictureWords(letter, ctx.code).length > 0);
  const letter = chooseLetter(ctx, candidates);
  if (!letter) return null;
  const word = pick(ctx.rng, pictureWords(letter, ctx.code));
  const choices = letterChoices(ctx, letter);
  if (!choices) return null;

  return {
    id: `${ctx.modeId}:firstSound:${letter}:${word.word}`,
    bucket: `${ctx.modeId}:firstSound`,
    difficulty: ctx.difficulty,
    stimulus: {
      kind: 'emoji',
      value: word.emoji,
      audio: ctx.audioAvailable ? `word.${word.word}` : undefined,
      sub: t('task.firstLetter')
    },
    input: { kind: 'choices', choices },
    answer: display(letter, ctx.letterCase),
    scaffold: anchorScaffold(ctx, letter)
  };
}

/**
 * (b) Vidim črko → izberem sliko, ki se z njo začne.
 * Slike so BREZ napisa: če bi bila beseda izpisana, bi otrok ujemal obliki in
 * bi se glasu izognil. Glas črke se sliši samo pri trajnikih (§5.3).
 */
function makeWord(ctx) {
  const withPictures = ctx.pool.filter((letter) => pictureWords(letter, ctx.code).length > 0);
  const letter = chooseLetter(ctx, withPictures);
  if (!letter) return null;

  const target = pick(ctx.rng, pictureWords(letter, ctx.code));
  const wanted = choiceCount(ctx.difficulty, ctx.mercy) - 1;
  // Distraktorji se iščejo SAMO med črkami z uporabno sliko, sicer bi težka
  // naloga tiho zdrsnila na dve izbiri.
  const others = pickDistractors({ ...ctx, pool: withPictures }, letter, wanted);
  if (others.length < 1) return null;

  const options = [{ value: target.word, emoji: target.emoji }];
  for (const other of others) {
    const word = pick(ctx.rng, pictureWords(other, ctx.code));
    options.push({ value: word.word, emoji: word.emoji });
  }

  const isStop = STOPS[ctx.code].includes(letter);
  return {
    id: `${ctx.modeId}:word:${letter}:${target.word}`,
    bucket: `${ctx.modeId}:word`,
    difficulty: ctx.difficulty,
    stimulus: {
      kind: 'glyph',
      value: display(letter, ctx.letterCase),
      audio: ctx.audioAvailable && !isStop ? `letter.sound.${letter}` : undefined,
      sub: t('task.wordStartsWith', { letter: display(letter, ctx.letterCase) })
    },
    input: { kind: 'choices', choices: shuffle(ctx.rng, options) },
    answer: target.word,
    scaffold: anchorScaffold(ctx, letter)
  };
}

/** Motorično kodiranje: obris glifa. Občasno — poteza pomni drugače kot oko. */
function makeTrace(ctx) {
  const letter = chooseLetter(ctx, ctx.pool);
  if (!letter) return null;
  const isStop = STOPS[ctx.code].includes(letter);
  const glyph = display(letter, ctx.letterCase);

  return {
    id: `${ctx.modeId}:trace:${letter}`,
    bucket: `${ctx.modeId}:trace`,
    difficulty: ctx.difficulty,
    stimulus: {
      kind: 'glyph',
      value: glyph,
      audio: ctx.audioAvailable && !isStop ? `letter.sound.${letter}` : undefined,
      sub: t('task.traceLetter')
    },
    input: {
      kind: 'trace',
      trace: { glyph, letter, case: ctx.letterCase, lang: ctx.code }
    },
    answer: glyph,
    scaffold: anchorScaffold(ctx, letter)
  };
}

/**
 * Diskriminacija B/D. Nikoli prej kot v zadnjem pasu in nikoli brez sidra:
 * otrok izbira med črkama tako, da se spomni BANANE oziroma DREVESA — torej
 * po glasu in pomenu, ne po tem, na katero stran gleda trebušček.
 */
function makePairBd(ctx) {
  if (ctx.bandIndex < PAIRS_INDEX) return null;
  if (!ctx.pool.includes('B') || !ctx.pool.includes('D')) return null;

  const letter = pick(ctx.rng, ['B', 'D']);
  const sidebar = anchor(letter);
  if (!sidebar) return null;
  const partner = letter === 'B' ? 'D' : 'B';
  const choices = letterChoices(ctx, letter, [partner]);
  if (!choices) return null;

  return {
    id: `${ctx.modeId}:pair-bd:${letter}`,
    bucket: `${ctx.modeId}:pair-bd`,
    difficulty: ctx.difficulty,
    stimulus: {
      kind: 'emoji',
      value: sidebar.emoji,
      audio: ctx.audioAvailable ? `word.${sidebar.word}` : undefined,
      sub: t('task.firstLetter')
    },
    input: { kind: 'choices', choices },
    answer: display(letter, ctx.letterCase),
    scaffold: {
      kind: 'letterAnchor',
      data: { letter: display(letter, ctx.letterCase), word: sidebar.word, emoji: sidebar.emoji }
    }
  };
}

/** Vgrajene družine. `letters-lower.js` doda svojo (most velika ↔ mala). */
const BASE_FAMILIES = Object.freeze({
  sound: {
    make: makeSound,
    weight: (ctx) => (ctx.audioAvailable ? 2.4 : 0),
    max: 3
  },
  firstSound: {
    make: makeFirstSound,
    weight: () => 3,
    max: 4
  },
  word: {
    make: makeWord,
    weight: () => 2.6,
    max: 4
  },
  trace: {
    // Zgodaj več (roka se uči obliko), pozneje redkeje. Nikoli več kot dvakrat
    // na rundo — sledenje traja in runda mora ostati pretežno glasovna.
    make: makeTrace,
    weight: (ctx) => (ctx.bandIndex <= 1 ? 1.2 : 0.7),
    max: 2
  },
  'pair-bd': {
    make: makePairBd,
    weight: (ctx) => (ctx.bandIndex >= PAIRS_INDEX ? 3.2 : 0),
    max: 3
  }
});

/* ══════════════════════════════════════════════════════════════════════════
   Sestavljanje moda
   ══════════════════════════════════════════════════════════════════════════ */

/**
 * Zgradi generator črkovnega moda.
 *
 * @param {Object} config
 * @param {string} config.modeId              'lettersUpper' | 'lettersLower'
 * @param {'upper'|'lower'} config.letterCase velikost zapisa v prikazu
 * @param {Object=} config.extraFamilies      dodatne družine {make, weight}
 * @returns {{generateTask: Function}}
 */
export function createLetterMode({ modeId, letterCase, extraFamilies }) {
  const families = { ...BASE_FAMILIES, ...(extraFamilies || {}) };
  const names = Object.keys(families);

  /**
   * @param {Object} params engine podaja: rng, lang, band, difficulty,
   *   weakWeight, avoid, mercy, index, total (+ naša razširitev audioAvailable)
   * @returns {Object|null} Task po pogodbi CONTRACTS §4
   */
  function generateTask(params) {
    const p = params || {};
    const rng = typeof p.rng === 'function' ? p.rng : null;
    if (!rng) throw new Error(`${modeId}: generateTask potrebuje rng`);

    const code = normalizeLang(p.lang);
    const sets = setsForLang(code);
    const bandIndex = Math.max(0, LETTER_BANDS.indexOf(p.band));
    const setIndex = Math.min(bandIndex, sets.length - 1);

    const pool = sets.slice(0, setIndex + 1).flat();
    // Pri `mixed` in `pairs` ni več "novih" črk — poudarek je enakomeren.
    const focus = new Set(bandIndex < sets.length ? sets[setIndex] : pool);
    const { letters: usedLetters, families: usedFamilies } = readAvoid(p.avoid);
    const weakWeight = typeof p.weakWeight === 'function' ? p.weakWeight : () => 1;

    const ctx = {
      rng,
      code,
      modeId,
      letterCase,
      pool,
      focus,
      sets,
      bandIndex,
      usedLetters,
      difficulty: p.difficulty === 'hard' || p.difficulty === 'med' ? p.difficulty : 'easy',
      mercy: p.mercy === 1 || p.mercy === true,
      audioAvailable: p.audioAvailable !== false
    };

    // Uteži: pedagoška osnova × šibka dejstva × kazen za že uporabljeno družino.
    // Zgornja meja na družino jamči mešano rundo — nikoli desetkrat isto.
    const items = [];
    for (const name of names) {
      const family = families[name];
      const base = family.weight(ctx);
      if (base <= 0) continue;
      const seen = usedFamilies.get(name) || 0;
      if (Number.isFinite(family.max) && seen >= family.max) continue;
      const weak = weakWeight(`${modeId}:${name}`) || 1;
      items.push({ item: name, weight: (base * weak) / (1 + seen * 0.9) });
    }

    // Izbrana družina lahko odpove (npr. črka brez uporabne slike) — takrat
    // gremo po preostalih, od najbolj do najmanj primerne, da runda nikoli ne
    // ostane brez naloge.
    const first = items.length ? weighted(rng, items) : null;
    const ranked = items
      .filter((entry) => entry.item !== first)
      .sort((a, b) => b.weight - a.weight)
      .map((entry) => entry.item);
    const rest = shuffle(rng, names.filter((name) => name !== first && !ranked.includes(name)));
    const order = [first, ...ranked, ...rest].filter(Boolean);

    for (const name of order) {
      let task = null;
      try {
        task = families[name].make(ctx);
      } catch (e) {
        console.warn(`${modeId}: družina "${name}" je odpovedala`, e);
      }
      if (task) return task;
    }
    return null;
  }

  return { generateTask };
}

/**
 * Odgovor. Izbire so nizi in primerjava je OBČUTLJIVA NA VELIKOST ZAPISA —
 * v modu malih črk je 'a' pravilen odgovor, 'A' pa ne.
 * Pri sledenju sodi o uspehu gradnik (on pozna poteze); mod mu verjame.
 */
export function check(task, response) {
  if (task && task.input && task.input.kind === 'trace') {
    return response !== false && response !== null && response !== undefined;
  }
  return String(task && task.answer) === String(response);
}

/* ══════════════════════════════════════════════════════════════════════════
   Mod: velike črke
   ══════════════════════════════════════════════════════════════════════════ */

export const id = 'lettersUpper';
export const bands = LETTER_BANDS;
export const backdrop = 'stage-letters';
export const icon = 'ui/mode-lettersUpper';
export const titleKey = 'mode.lettersUpper';

const upper = createLetterMode({ modeId: id, letterCase: 'upper' });

export const generateTask = upper.generateTask;

export default { id, bands, backdrop, icon, titleKey, generateTask, check };
