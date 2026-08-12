/**
 * Mod: MALE ČRKE — postaja "drobna plast".
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * Zakaj svoj mod in ne le stikalo velikost zapisa
 * ─────────────────────────────────────────────────────────────────────────────
 * Otrok velike črke sreča prvi (napisi, imena, plakati), male pa so tiste, s
 * katerimi bo dejansko bral. Prehod ni kozmetičen: A in a sta dve različni
 * obliki za isti glas, m/n, u/v, i/j, c/e in predvsem b/d pa so v malih zapisu
 * bistveno bliže druga drugi kot v velikih.
 *
 * Ta mod zato podeduje vse družine nalog iz `letters-upper.js` (glas → črka,
 * prva črka besede, črka → slika, sledenje, par b/d), doda pa svojo:
 *
 *   bridge   vidim A → izberem a   (in obratno)
 *
 * Most se vozi v obe smeri. Smer velika → mala je pogostejša, ker je to cilj;
 * smer mala → velika pa preverja, da otrok res ve, da gre za ISTO črko, in ne
 * le, da si je zapomnil eno preslikavo.
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * Pomembno: most NI naloga ujemanja oblik
 * ─────────────────────────────────────────────────────────────────────────────
 * Ujemanje oblik brez glasu ni predbranje (dev/research-branje.md §1.5). Zato je
 * most le ena od družin — nikoli več kot slaba tretjina runde — in ob napaki
 * dobi isto oporo kot vse ostalo: črko s sidrno besedo in sliko. Otrok se torej
 * vrne h glasu, ne k obliki.
 *
 * Distraktorji so vedno prave male črke iz otrokovega nabora; b in d se do
 * zadnjega pasu nikoli ne pojavita kot izbiri iste naloge (to podeduje jedro).
 */

import { shuffle } from '../engine/rng.js';
import { t } from '../content/i18n.js';
import {
  LETTER_BANDS,
  createLetterMode,
  check as sharedCheck,
  display,
  chooseLetter,
  pickDistractors,
  choiceCount,
  anchorScaffold
} from './letters-upper.js';

/** Kako pogosto gre most v smer velika → mala (cilj tega moda). */
const TO_LOWER_SHARE = 0.62;

/**
 * Most med velikostma zapisa. Stimulus je ena velikost, izbire so druga.
 * Distraktorji se izbirajo po tabeli zamenljivosti TISTE velikosti, v kateri so
 * izbire — v malih je past b/d/p/q, v velikih E/F in O/Q.
 */
function makeCaseBridge(ctx) {
  const letter = chooseLetter(ctx, ctx.pool);
  if (!letter) return null;

  const toLower = ctx.rng() < TO_LOWER_SHARE;
  const shownCase = toLower ? 'upper' : 'lower';
  const answerCase = toLower ? 'lower' : 'upper';

  const wanted = choiceCount(ctx.difficulty, ctx.mercy) - 1;
  const distractors = pickDistractors({ ...ctx, letterCase: answerCase }, letter, wanted);
  if (distractors.length < 1) return null;

  const choices = shuffle(ctx.rng, [letter, ...distractors]).map((item) => ({
    value: display(item, answerCase),
    glyph: display(item, answerCase),
    label: display(item, answerCase)
  }));

  return {
    id: `${ctx.modeId}:bridge:${letter}:${answerCase}`,
    bucket: `${ctx.modeId}:bridge`,
    difficulty: ctx.difficulty,
    stimulus: {
      kind: 'glyph',
      value: display(letter, shownCase),
      sub: t(toLower ? 'task.findLower' : 'task.findUpper')
    },
    input: { kind: 'choices', choices },
    answer: display(letter, answerCase),
    scaffold: anchorScaffold(ctx, letter)
  };
}

/**
 * Prvi pasovi so most sam po sebi (otrok pravkar spoznava male oblike), pozneje
 * se teža prenese nazaj na glasovne družine.
 */
const EXTRA_FAMILIES = {
  bridge: {
    make: makeCaseBridge,
    weight: (ctx) => (ctx.bandIndex <= 2 ? 3.2 : 2),
    // Most je opora, ne runda: ujemanje oblik brez glasu ni predbranje.
    max: 3
  }
};

/* ══════════════════════════════════════════════════════════════════════════
   Mod
   ══════════════════════════════════════════════════════════════════════════ */

export const id = 'lettersLower';
export const bands = LETTER_BANDS;
export const backdrop = 'stage-letters-small';
export const icon = 'ui/mode-lettersLower';
export const titleKey = 'mode.lettersLower';

const lower = createLetterMode({
  modeId: id,
  letterCase: 'lower',
  extraFamilies: EXTRA_FAMILIES
});

export const generateTask = lower.generateTask;

/** Primerjava je občutljiva na velikost zapisa: 'a' je pravilno, 'A' ni. */
export const check = sharedCheck;

export default { id, bands, backdrop, icon, titleKey, generateTask, check };
