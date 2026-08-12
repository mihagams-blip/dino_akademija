/**
 * Angleške besede za števila — isti vmesnik kot numwords-sl.js.
 *
 * ─── Pravila ────────────────────────────────────────────────────────────────
 *
 *  1. Desetice z enicami se pišejo z VEZAJEM: 22 → "twenty-two", 82 → "eighty-two".
 *  2. Stotica je dvobesedna: 300 → "three hundred"; ostanek sledi BREZ "and"
 *     (ameriška šolska konvencija): 101 → "one hundred one",
 *     4 382 → "four thousand three hundred eighty-two".
 *  3. Množitelj 1 se NE izpusti: 1 000 → "one thousand", 1 000 000 → "one million"
 *     (nasprotno kot v slovenščini, kjer je 1 000 samo "tisoč").
 *  4. "thousand" in "million" sta nepregibna: "five thousand", "two million".
 *
 *  Zaradi točke 3 in 4 je angleščina bistveno bolj pravilna od slovenščine —
 *  izjem ni nobenih. Modul je kljub temu zgrajen enako, da moda ni treba
 *  pisati dvakrat: `numberToChunks()` vrne isto obliko kosov (glej sl).
 *
 *  Ključi posnetkov so ENAKI kot v slovenščini (`num.82`, `num.300`,
 *  `num.thousand` …); govorni paket ima ločen imenik za vsak jezik, zato
 *  se ne mešata.
 *
 * Modul je čist: brez DOM-a, brez i18n, brez naključja.
 */

export const LANG = 'en';

/** Pogodbeni obseg moda "Velika števila". */
export const MAX = 1000000;

const HARD_MAX = 999999999;

/* ── Besedne osnove ──────────────────────────────────────────────── */

const ONES = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];

const TEENS = [
  'ten', 'eleven', 'twelve', 'thirteen', 'fourteen',
  'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'
];

const TENS = [
  '', '', 'twenty', 'thirty', 'forty',
  'fifty', 'sixty', 'seventy', 'eighty', 'ninety'
];

/** Enaka imena mest kot v sl.js / en.js (`place.label`, `place.count`). */
const PLACE_NAMES = [
  { ones: 'ones', tens: 'tens', hundreds: 'hundreds' },
  { ones: 'thousands', tens: 'tenThousands', hundreds: 'hundredThousands' }
];

/* ── Osnovne besede ──────────────────────────────────────────────── */

/**
 * Beseda za 0 … 99. Vezaj samo, kadar sta obe mesti zasedeni.
 * @param {number} n
 * @returns {string}
 */
function words0to99(n) {
  if (n < 10) return ONES[n];
  if (n < 20) return TEENS[n - 10];
  const ones = n % 10;
  const tens = Math.floor(n / 10);
  return ones === 0 ? TENS[tens] : TENS[tens] + '-' + ONES[ones];
}

/**
 * Kosi ene skupine (1 … 999). V angleščini se kosi vedno ločijo s presledkom,
 * zato je `joined` povsod false — polje ostaja zaradi enotnega vmesnika.
 * @param {number} n 1 … 999
 * @param {number} scale 0 = enote, 1 = tisočice
 */
function groupChunks(n, scale) {
  const names = PLACE_NAMES[scale] || PLACE_NAMES[0];
  const out = [];
  const hundreds = Math.floor(n / 100);
  const rest = n % 100;

  if (hundreds > 0) {
    out.push({
      text: ONES[hundreds] + ' hundred',
      key: `num.${hundreds * 100}`,
      place: names.hundreds,
      joined: false
    });
  }
  if (rest > 0) {
    out.push({
      text: words0to99(rest),
      key: `num.${rest}`,
      place: rest < 10 ? names.ones : names.tens,
      joined: false
    });
  }
  return out;
}

/* ── Vhod ────────────────────────────────────────────────────────── */

function normalize(value) {
  const n = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(n)) return null;
  const i = Math.trunc(n);
  if (i < 0 || i > HARD_MAX) return null;
  return i;
}

/* ── Javni vmesnik ───────────────────────────────────────────────── */

/**
 * Zaporedje kosov besede. Prazno polje pomeni neveljaven vhod.
 * @param {number} value 0 … 1 000 000 (modul zmore do 999 999 999)
 * @returns {Array<{text:string,key:string,place:string,joined:boolean}>}
 */
export function numberToChunks(value) {
  const n = normalize(value);
  if (n === null) return [];
  if (n === 0) return [{ text: ONES[0], key: 'num.0', place: 'ones', joined: false }];

  const out = [];
  const millions = Math.floor(n / 1000000);
  const thousands = Math.floor(n / 1000) % 1000;
  const rest = n % 1000;

  if (millions > 0) {
    out.push(...groupChunks(millions, 0).map((chunk) => ({ ...chunk, place: 'millions' })));
    out.push({ text: 'million', key: 'num.million1', place: 'millions', joined: false });
  }

  if (thousands > 0) {
    // Množitelj 1 ostane: "one thousand".
    out.push(...groupChunks(thousands, 1));
    out.push({ text: 'thousand', key: 'num.thousand', place: 'thousands', joined: false });
  }

  if (rest > 0) out.push(...groupChunks(rest, 0));

  return out;
}

/**
 * Beseda za število.
 * @param {number} value 0 … 1 000 000
 * @returns {string} prazen niz pri neveljavnem vhodu
 */
export function numberToWords(value) {
  const chunks = numberToChunks(value);
  let out = '';
  for (const chunk of chunks) {
    out += out === '' || chunk.joined ? chunk.text : ' ' + chunk.text;
  }
  return out;
}

/**
 * Ključi posnetkov v vrstnem redu izgovorjave.
 * @param {number} value
 * @returns {string[]}
 */
export function audioKeys(value) {
  return numberToChunks(value).map((chunk) => chunk.key);
}

export default { LANG, MAX, numberToWords, numberToChunks, audioKeys };
