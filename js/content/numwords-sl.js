/**
 * Slovenske besede za števila — SLOVNIČNI modul, ne tabela.
 *
 * ─── Zakaj slovnica in ne seznam ────────────────────────────────────────────
 *
 *  Obseg naloge je 0 … 1 000 000. Tabela bi bila milijon vnosov; slovenščina pa
 *  je pri številih izjemno pravilna, zato je pravil manj kot dvajset. Vse, kar
 *  je nepravilno (dvojina pri milijonih, "dve" samo znotraj "dvesto"), je
 *  zapisano kot izjema na enem mestu.
 *
 * ─── Pravila, ki jih modul uveljavlja ───────────────────────────────────────
 *
 *  1. INVERZIJA enic pred deseticami:  82 → "dvainosemdeset", 21 → "enaindvajset".
 *  2. SKUPAJ se piše vse DO STOTIC:    322 → "tristodvaindvajset", 101 → "stoena".
 *     (Slovenski pravopis: števniki do tisoč so ena beseda.)
 *  3. "tisoč" stoji SAMOSTOJNO:        33 000 → "triintrideset tisoč"
 *     (nikoli "triintridesettisoč"), 4 382 → "štiri tisoč tristodvainosemdeset".
 *  4. Množitelj 1 pri tisočicah IZPADE: 1 000 → "tisoč", 1 001 → "tisoč ena".
 *  5. "dva tisoč", ne "dve tisoč" — moška oblika. Ženska "dve" živi izključno
 *     znotraj zloženke "dvesto"; zato je 2 → "dva", 200 → "dvesto", 2 000 →
 *     "dva tisoč", 2 000 000 → "dva milijona".
 *  6. Milijon je SAMOSTALNIK in se sklanja po dvojini:
 *        1 → milijon · 2 → dva milijona · 3 → trije milijoni · 4 → štirje milijoni
 *        5 in več, in vsi sestavljeni (22, 101 …) → milijonov
 *     Sestavljeni števniki v slovenščini zahtevajo rodilnik množine, zato
 *     "dvaindvajset milijonov" in ne dvojine.
 *  7. "tisoč" je nepregiben (sto tisoč, pet tisoč), "milijon" ni.
 *
 * ─── Kosi in zvok ───────────────────────────────────────────────────────────
 *
 *  Aplikacija besedno obliko GOVORI. Posnetka za vsako od milijona besed ni,
 *  je pa za vsak KOS: 0–99 (100 posnetkov), stotice (9), "tisoč", oblike
 *  milijona. Skupaj ~112 posnetkov pokrije cel obseg. Zato `numberToChunks()`
 *  vrne zaporedje kosov s ključi posnetkov in z mestom, ki ga kos pomeni —
 *  scena lahko izgovorjeni kos hkrati poudari v zapisani besedi (šestletnik
 *  besede še ne bere; zapis je opora, ne naloga).
 *
 *  Kos: { text, key, place, joined }
 *    text   … zapis kosa
 *    key    … ključ posnetka za `audio.say()`
 *    place  … ime mesta iz `place.label` / `place.count` v sl.js
 *    joined … true = piše se STIKOMA s prejšnjim kosom (brez presledka)
 *
 * Modul je čist: brez DOM-a, brez i18n, brez naključja. Uporablja ga tudi
 * dev/numwords-tests.html, ki je edini dokaz pravilnosti.
 */

export const LANG = 'sl';

/** Pogodbeni obseg moda "Velika števila". */
export const MAX = 1000000;

/** Nad tem modul odneha (vrne prazen niz) — zunaj vsakega učnega namena. */
const HARD_MAX = 999999999;

/* ── Besedne osnove ──────────────────────────────────────────────── */

const ONES = ['nič', 'ena', 'dva', 'tri', 'štiri', 'pet', 'šest', 'sedem', 'osem', 'devet'];

const TEENS = [
  'deset', 'enajst', 'dvanajst', 'trinajst', 'štirinajst',
  'petnajst', 'šestnajst', 'sedemnajst', 'osemnajst', 'devetnajst'
];

const TENS = [
  '', '', 'dvajset', 'trideset', 'štirideset',
  'petdeset', 'šestdeset', 'sedemdeset', 'osemdeset', 'devetdeset'
];

/** Stotice so zloženke; "dvesto" je edino mesto, kjer živi ženska oblika "dve". */
const HUNDREDS = [
  '', 'sto', 'dvesto', 'tristo', 'štiristo',
  'petsto', 'šeststo', 'sedemsto', 'osemsto', 'devetsto'
];

/**
 * Imena mest po skupinah tisočic. Indeks 0 = enote, 1 = tisočice.
 * Ključi so enaki kot v `place.label` / `place.count` (sl.js, en.js).
 */
const PLACE_NAMES = [
  { ones: 'ones', tens: 'tens', hundreds: 'hundreds' },
  { ones: 'thousands', tens: 'tenThousands', hundreds: 'hundredThousands' }
];

/** Sklanjatev milijona. Ključ = najmanjši števnik, ki obliko sproži. */
const MILLION_FORMS = {
  1: { text: 'milijon', key: 'num.million1' },
  2: { text: 'milijona', key: 'num.million2' },
  3: { text: 'milijoni', key: 'num.million3' },
  5: { text: 'milijonov', key: 'num.million5' }
};

/** Moška imenovalniška oblika pred "milijoni" — samo 3 in 4 sta nepravilna. */
const MILLION_NUMERAL = {
  3: { text: 'trije', key: 'num.3m' },
  4: { text: 'štirje', key: 'num.4m' }
};

/* ── Osnovne besede ──────────────────────────────────────────────── */

/**
 * Beseda za 0 … 99. Nad 20 velja inverzija: enica + "in" + desetica, stikoma.
 * @param {number} n
 * @returns {string}
 */
function words0to99(n) {
  if (n < 10) return ONES[n];
  if (n < 20) return TEENS[n - 10];
  const ones = n % 10;
  const tens = Math.floor(n / 10);
  return ones === 0 ? TENS[tens] : ONES[ones] + 'in' + TENS[tens];
}

/**
 * Kosi ene skupine (1 … 999). Cela skupina se piše kot ENA beseda, zato je
 * kos z enicami/deseticami `joined`, kadar pred njim stoji stotica.
 * @param {number} n 1 … 999
 * @param {number} scale 0 = enote, 1 = tisočice
 * @returns {Array<{text:string,key:string,place:string,joined:boolean}>}
 */
function groupChunks(n, scale) {
  const names = PLACE_NAMES[scale] || PLACE_NAMES[0];
  const out = [];
  const hundreds = Math.floor(n / 100);
  const rest = n % 100;

  if (hundreds > 0) {
    out.push({
      text: HUNDREDS[hundreds],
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
      joined: hundreds > 0
    });
  }
  return out;
}

/** Oblika samostalnika "milijon" za dani števnik (dvojina!). */
function millionForm(count) {
  if (count === 1) return MILLION_FORMS[1];
  if (count === 2) return MILLION_FORMS[2];
  // Nepravilna sta LE gola 3 in 4; sestavljeni števniki (22, 103 …) gredo v rodilnik.
  if (count === 3 || count === 4) return MILLION_FORMS[3];
  return MILLION_FORMS[5];
}

/** Kosi števnika pred "milijon(a/i/ov)". Pri 1 ni števnika: samo "milijon". */
function millionNumeralChunks(count) {
  if (count === 1) return [];
  const special = MILLION_NUMERAL[count];
  if (special) return [{ text: special.text, key: special.key, place: 'millions', joined: false }];
  return groupChunks(count, 0).map((chunk) => ({ ...chunk, place: 'millions' }));
}

/* ── Vhod ────────────────────────────────────────────────────────── */

/** Vrne nenegativno celo število ali null (neveljaven vhod ni izjema, je molk). */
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
    const form = millionForm(millions);
    out.push(...millionNumeralChunks(millions));
    out.push({ text: form.text, key: form.key, place: 'millions', joined: false });
  }

  if (thousands > 0) {
    // Množitelj 1 izpade: 1 000 je "tisoč", ne "ena tisoč".
    if (thousands !== 1) out.push(...groupChunks(thousands, 1));
    out.push({ text: 'tisoč', key: 'num.thousand', place: 'thousands', joined: false });
  }

  if (rest > 0) out.push(...groupChunks(rest, 0));

  return out;
}

/**
 * Beseda za število. Kosi se zlepijo brez presledka le tam, kjer to zahteva
 * pravopis (znotraj skupine do 999).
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
 * Ključi posnetkov v vrstnem redu izgovorjave — generator naloge z njimi
 * preveri `audio.hasVoice()`, preden ustvari zvočno nalogo.
 * @param {number} value
 * @returns {string[]}
 */
export function audioKeys(value) {
  return numberToChunks(value).map((chunk) => chunk.key);
}

export default { LANG, MAX, numberToWords, numberToChunks, audioKeys };
