/**
 * i18n — dostop do dvojezične vsebine (sl/en).
 *
 * Načela:
 *  - Jezik je LASTNIŠTVO store-a; ta modul ga samo bere. Ob vsakem dostopu
 *    preveri `store.lang()`, tako da menjava jezika kjerkoli (tudi prek uvoza
 *    napredka) takoj velja. Sprememba sproži poslušalce v mikroopravilu, da se
 *    izris, ki je ravno v teku, ne prekine sam sebi.
 *  - Manjkajoč ključ vrne KLJUČ SAM (npr. "round.end.title") — napaka je vidna
 *    na zaslonu in v `console.warn`, aplikacija pa teče naprej.
 *  - `formatNumber` je lastna implementacija. `Intl.NumberFormat('sl-SI')`
 *    štirimestnih števil sploh ne skupinja (4382 → "4382"), mi pa jih moramo
 *    (4.382); poleg tega Intl na starejših WebKit gradnjah ni zanesljiv.
 *  - Vsa vsebina je globoko zamrznjena: noben modul je ne more po nesreči
 *    spremeniti med rundo.
 */

import * as store from '../engine/store.js';
import sl from './sl.js';
import en from './en.js';

/** Vsi slovarji — dev/i18n-check.html jih primerja med seboj. */
export const DICTS = Object.freeze({ sl, en });

const GROUP_SEP = { sl: '.', en: ',' };
const DECIMAL_SEP = { sl: ',', en: '.' };
/** Presledek pred % je slovensko pravilo; angleščina ga nima. */
const PERCENT_SEP = { sl: ' ', en: '' };

const VAR_RE = /\{(\w+)\}/g;

deepFreeze(sl);
deepFreeze(en);

let active = normalizeLang(store.lang());
let strings = DICTS[active].strings;

const listeners = new Set();
const warned = new Set();

/* ── Jezik ──────────────────────────────────────────────────────── */

function normalizeLang(value) {
  return value === 'en' ? 'en' : 'sl';
}

/** Vrne true, če se je jezik od zadnjega dostopa spremenil. */
function pullFromStore() {
  const next = normalizeLang(store.lang());
  if (next === active) return false;
  active = next;
  strings = DICTS[active].strings;
  if (document.documentElement.lang !== active) document.documentElement.lang = active;
  return true;
}

function notify() {
  for (const fn of Array.from(listeners)) {
    try {
      fn(active);
    } catch (e) {
      console.warn('i18n: poslušalec jezika je vrgel napako', e);
    }
  }
}

/**
 * Poravnaj se s store-om pred vsakim branjem. Obvestilo gre v mikroopravilo:
 * scena, ki ravno riše, se ne prekine sredi izrisa.
 */
function ensureCurrent() {
  if (pullFromStore()) queueMicrotask(notify);
}

/** Trenutni jezik ('sl' | 'en'). */
export function lang() {
  ensureCurrent();
  return active;
}

/** Nastavi jezik in takoj obvesti poslušalce (uporablja starševski kotiček). */
export function setLang(next) {
  const target = normalizeLang(next);
  store.setLang(target);
  if (pullFromStore()) notify();
}

/** Naroči se na menjavo jezika. Vrne funkcijo za odjavo. */
export function onLangChange(fn) {
  if (typeof fn !== 'function') return () => {};
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/* ── Iskanje ključev ────────────────────────────────────────────── */

function lookup(key) {
  if (typeof key !== 'string' || key === '') return undefined;
  let node = strings;
  for (const part of key.split('.')) {
    if (node === null || typeof node !== 'object') return undefined;
    if (!Object.prototype.hasOwnProperty.call(node, part)) return undefined;
    node = node[part];
  }
  return node;
}

function reportMissing(key) {
  const id = `${active}:${key}`;
  if (warned.has(id)) return;
  warned.add(id);
  console.warn(`i18n: manjka ključ "${key}" (${active})`);
}

/**
 * Vstavi parametre: "{a} od {b}". Števila gredo skozi formatNumber, da so
 * ločila tisočic povsod enaka. Neznan parameter ostane nedotaknjen — vidno.
 */
function interpolate(template, params) {
  if (!params) return template;
  return template.replace(VAR_RE, (match, name) => {
    if (!Object.prototype.hasOwnProperty.call(params, name)) return match;
    const value = params[name];
    if (value === null || value === undefined) return match;
    return typeof value === 'number' ? formatNumber(value) : String(value);
  });
}

/**
 * Prevod ključa.
 * @param {string} key ločen s pikami, npr. 'round.end.title'
 * @param {Object=} params vrednosti za {zavite} oznake
 * @returns {string}
 */
export function t(key, params) {
  ensureCurrent();
  const value = lookup(key);
  if (typeof value === 'string') return interpolate(value, params);
  reportMissing(key);
  return key;
}

/** Ali ključ obstaja v trenutnem jeziku (za neobvezne namige). */
export function has(key) {
  ensureCurrent();
  return typeof lookup(key) === 'string';
}

/* ── Množina ────────────────────────────────────────────────────── */

/**
 * CLDR množinske kategorije.
 *  sl: one (…01), two (…02), few (…03, …04 in vsa decimalna), other
 *  en: one (natanko 1), other
 * Čista funkcija — uporablja jo tudi dev/i18n-check.html.
 */
export function pluralForm(langCode, n) {
  const value = Number(n);
  if (!Number.isFinite(value)) return 'other';
  const isInteger = Number.isInteger(value);
  const i = Math.abs(Math.trunc(value));
  if (normalizeLang(langCode) === 'sl') {
    if (!isInteger) return 'few';
    const rest = i % 100;
    if (rest === 1) return 'one';
    if (rest === 2) return 'two';
    if (rest === 3 || rest === 4) return 'few';
    return 'other';
  }
  return isInteger && i === 1 ? 'one' : 'other';
}

/**
 * Množinski prevod: `plural('count.rounds', 3)` → "3 runde".
 * {n} je vedno na voljo in gre skozi formatNumber.
 */
export function plural(key, n, params) {
  ensureCurrent();
  const node = lookup(key);
  if (node === null || typeof node !== 'object') {
    reportMissing(key);
    return key;
  }
  const form = pluralForm(active, n);
  const template = typeof node[form] === 'string' ? node[form] : node.other;
  if (typeof template !== 'string') {
    reportMissing(`${key}.${form}`);
    return key;
  }
  return interpolate(template, { n, ...(params || {}) });
}

/* ── Števila ────────────────────────────────────────────────────── */

function groupDigits(digits, separator) {
  if (digits.length <= 3) return digits;
  let out = '';
  for (let end = digits.length; end > 0; end -= 3) {
    const start = Math.max(0, end - 3);
    const chunk = digits.slice(start, end);
    out = out ? chunk + separator + out : chunk;
  }
  return out;
}

/**
 * Zapis števila po jeziku. Skupinja OD ŠTIRIMESTNIH naprej:
 *   sl → 4.382 · 1.000.000 · 3,5
 *   en → 4,382 · 1,000,000 · 3.5
 * @param {number} value
 * @param {('sl'|'en')=} langOverride za vzporedni prikaz v dev orodjih
 */
export function formatNumber(value, langOverride) {
  let code;
  if (langOverride) {
    code = normalizeLang(langOverride);
  } else {
    ensureCurrent();
    code = active;
  }

  const num = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(num)) return String(value);
  // Nad 1e21 JS preide v eksponentni zapis; takrat skupinjanje nima smisla.
  if (Math.abs(num) >= 1e21) return String(num);

  const negative = num < 0;
  const text = String(Math.abs(num));
  const dot = text.indexOf('.');
  const intPart = dot === -1 ? text : text.slice(0, dot);
  const fracPart = dot === -1 ? '' : text.slice(dot + 1);

  let out = groupDigits(intPart, GROUP_SEP[code]);
  if (fracPart) out += DECIMAL_SEP[code] + fracPart;
  return negative ? '-' + out : out;
}

/**
 * Delež kot odstotek: 0.84 → "84 %" (sl) oz. "84%" (en).
 * @param {number} ratio 0…1
 * @param {number=} digits decimalna mesta (privzeto 0)
 */
export function formatPercent(ratio, digits = 0) {
  const num = Number(ratio);
  if (!Number.isFinite(num)) return '–';
  ensureCurrent();
  const rounded = Number((num * 100).toFixed(Math.max(0, Math.min(3, digits))));
  return formatNumber(rounded) + PERCENT_SEP[active] + '%';
}

/* ── Črke in besedišče ──────────────────────────────────────────── */

/** Vse črke trenutnega jezika: [{letter, words:[{word, emoji}]}]. */
export function letters() {
  ensureCurrent();
  return DICTS[active].letters;
}

/** Samo črke, v učnem vrstnem redu abecede. */
export function alphabet() {
  return letters().map((entry) => entry.letter);
}

/** Vnos za posamezno črko (velikost zapisa ni pomembna) ali null. */
export function letterEntry(letter) {
  if (typeof letter !== 'string' || letter === '') return null;
  const wanted = letter.toUpperCase();
  return letters().find((entry) => entry.letter === wanted) || null;
}

/** Besede za črko: [{word, emoji}] — prazno polje, če črke ni. */
export function wordsFor(letter) {
  const entry = letterEntry(letter);
  return entry ? entry.words : [];
}

/**
 * Sidrna beseda za črko, ki se zlahka zamenja (b, d).
 * @returns {{word:string, emoji:string, hint:string}|null}
 */
export function anchor(letter) {
  ensureCurrent();
  if (typeof letter !== 'string' || letter === '') return null;
  const table = DICTS[active].anchors;
  const key = letter.toLowerCase();
  return Object.prototype.hasOwnProperty.call(table, key) ? table[key] : null;
}

/* ── Pomožno ────────────────────────────────────────────────────── */

function deepFreeze(node) {
  if (node === null || typeof node !== 'object' || Object.isFrozen(node)) return node;
  Object.freeze(node);
  for (const value of Object.values(node)) deepFreeze(value);
  return node;
}
