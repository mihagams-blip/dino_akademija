/**
 * TTS — ovoj okrog `speechSynthesis`, IZKLJUČNO za dino zanimivosti.
 *
 * Zakaj samo za zanimivosti: sistemski glasovi so nepredvidljivi (na napravi
 * jih morda sploh ni, kakovost niha, slovenščina je pogosto neinstalirana).
 * Vse, kar otrok POTREBUJE za rešitev naloge, gre skozi govorni paket
 * (js/engine/audio.js → say()). Zanimivost je dodatek: če je ni slišati,
 * ostane besedilo na kartici in nič ni izgubljeno.
 *
 * ── Pasti, ki jih ta modul lovi ─────────────────────────────────────────
 *  1. `getVoices()` je ob prvem klicu PRAZEN. Chrome sproži `voiceschanged`,
 *     iOS Safari pa ga pogosto sploh ne sproži — zato poleg dogodka teče še
 *     anketa vsakih 250 ms in po 3 s obupamo (in smo tiho).
 *  2. `cancel()` + takojšen `speak()` zaklene vrsto: izgovorjava se nikoli ne
 *     začne in `speaking` ostane `true` za vedno. Med njima počakamo 140 ms.
 *  3. Objekt `SpeechSynthesisUtterance` je treba DRŽATI v spremenljivki. Če ga
 *     pobere GC med govorom (Chrome), `onend` nikoli ne pride in Promise visi.
 *  4. Prehod v ozadje na iOS izgovorjavo ubije brez `onend`. Ob
 *     `visibilitychange` sami prekličemo in Promise izpolnimo.
 *  5. Chrome po ~15 s tiho utihne; občasen `resume()` to prepreči. Vrh tega
 *     teče varovalka, ki po ocenjenem trajanju + 5 s vse pospravi.
 */

import * as store from './store.js';

/** Med `cancel()` in `speak()` mora miniti vsaj toliko, sicer se vrsta zaklene. */
const WEDGE_MS = 140;
/** Če se govor v tem času ne začne, glasu ni oz. ga sistem ne dovoli. */
const START_TIMEOUT_MS = 1400;
/** Prepreči Chromov tihi izklop po ~15 s. */
const KEEPALIVE_MS = 7000;

/** Zaželeni glasovi po jeziku, od najboljšega naprej. */
const PREFERRED = {
  sl: ['tina'],
  en: ['samantha', 'daniel', 'karen', 'moira', 'google us english', 'alex']
};

const synth = typeof window !== 'undefined' ? window.speechSynthesis : null;

let voices = [];
let readyPromise = null;

/** Trenutna izgovorjava — referenca preprečuje GC (past 3). */
let current = null;
let keepalive = 0;
let watchdog = 0;
/** Generacija: `speak()` ima med čakanjem na glasove več `await` točk. Če vmes
    pride nov klic ali preklic, se stara veja tiho opusti. */
let generation = 0;

/* ── Glasovi ────────────────────────────────────────────────────────────── */

function grabVoices() {
  if (!synth) return false;
  try {
    const list = synth.getVoices();
    if (list && list.length) {
      voices = list;
      return true;
    }
  } catch {
    /* nekateri brskalniki vržejo, dokler sinteza ni pripravljena */
  }
  return false;
}

/** Počakaj na seznam glasov (dogodek ALI anketa ALI iztek). */
export function ready() {
  if (readyPromise) return readyPromise;
  readyPromise = new Promise((resolve) => {
    if (!synth) {
      resolve(false);
      return;
    }
    let poll = 0;
    let bail = 0;
    let settled = false;

    const finish = () => {
      if (settled) return;
      settled = true;
      if (poll) clearInterval(poll);
      if (bail) clearTimeout(bail);
      try { synth.removeEventListener('voiceschanged', onChange); } catch { /* starejši API */ }
      resolve(voices.length > 0);
    };
    const onChange = () => {
      if (grabVoices()) finish();
    };

    if (grabVoices()) {
      finish();
      return;
    }
    try { synth.addEventListener('voiceschanged', onChange); } catch { synth.onvoiceschanged = onChange; }
    poll = setInterval(onChange, 250);
    bail = setTimeout(finish, 3000);
  });
  return readyPromise;
}

// Sproži nalaganje takoj ob uvozu — do prve zanimivosti bo seznam pripravljen.
ready();

function langCode() {
  return store.lang() === 'en' ? 'en' : 'sl';
}

/** Najboljši razpoložljivi glas za jezik ali `null`. */
function pickVoice(code) {
  const wanted = code === 'en' ? 'en' : 'sl';
  const matching = voices.filter((v) => {
    const tag = String(v.lang || '').toLowerCase().replace('_', '-');
    return tag === wanted || tag.startsWith(wanted + '-');
  });
  if (!matching.length) return null;

  const order = PREFERRED[wanted] || [];
  const score = (v) => {
    const name = String(v.name || '').toLowerCase();
    const idx = order.findIndex((p) => name.includes(p));
    // Nižje je bolje: znano ime, nato lokalni glas, nato karkoli.
    return (idx === -1 ? order.length + 1 : idx) * 10 + (v.localService ? 0 : 3);
  };
  return matching.slice().sort((a, b) => score(a) - score(b))[0];
}

/** Ali je za trenutni (ali podani) jezik na voljo glas. */
export function available(code) {
  if (!synth) return false;
  return !!pickVoice(code || langCode());
}

/* ── Govor ──────────────────────────────────────────────────────────────── */

function clearTimers() {
  if (keepalive) { clearInterval(keepalive); keepalive = 0; }
  if (watchdog) { clearTimeout(watchdog); watchdog = 0; }
}

/** Prekini govor. Morebitni Promise se izpolni z `false`. */
export function cancel() {
  generation++;
  clearTimers();
  const entry = current;
  current = null;
  if (entry) {
    entry.utterance.onend = null;
    entry.utterance.onerror = null;
    entry.utterance.onstart = null;
    entry.settle(false);
  }
  if (!synth) return;
  try { synth.cancel(); } catch { /* nekateri WebKit-i vržejo, če ni v teku */ }
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function duckAmbient(active) {
  try {
    const mod = await import('./audio.js');
    mod.duck?.(active);
  } catch {
    /* zvočni sloj ni na voljo — nič hudega */
  }
}

/**
 * Izgovori besedilo v trenutnem jeziku. SAMO za dino zanimivosti.
 * Vrnjeni Promise se vedno IZPOLNI: `true` = izgovorjeno do konca,
 * `false` = ni glasu, govor je izklopljen ali pa je bil prekinjen.
 * @param {string} text
 * @param {{rate?:number, pitch?:number}=} opts
 * @returns {Promise<boolean>}
 */
export async function speak(text, opts) {
  cancel();
  const mine = generation;
  const body = typeof text === 'string' ? text.trim() : '';
  if (!synth || !body) return false;

  let allowed = true;
  try { allowed = store.get().sound.voice !== false; } catch { /* privzeto dovoljeno */ }
  if (!allowed) return false;

  await ready();
  if (generation !== mine) return false;   // vmes je prišel nov klic
  const code = langCode();
  const voice = pickVoice(code);
  if (!voice) return false;   // glasu za jezik ni → tiho

  // Past 2: po cancel() mora vrsta zadihati, sicer se speak() nikoli ne začne.
  await sleep(WEDGE_MS);
  if (generation !== mine) return false;
  if (document.visibilityState === 'hidden') return false;

  const utterance = new SpeechSynthesisUtterance(body);
  utterance.voice = voice;
  utterance.lang = voice.lang || (code === 'en' ? 'en-US' : 'sl-SI');
  // Šestletnik: rahlo počasneje od privzetega, brez otročjega višanja tona.
  utterance.rate = opts && opts.rate ? opts.rate : 0.92;
  utterance.pitch = opts && opts.pitch ? opts.pitch : 1;
  utterance.volume = 1;

  return new Promise((resolve) => {
    let done = false;
    const settle = (value) => {
      if (done) return;
      done = true;
      clearTimers();
      duckAmbient(false);
      resolve(value);
    };
    const entry = { utterance, settle };
    current = entry;

    let started = false;
    utterance.onstart = () => {
      started = true;
      if (watchdog) clearTimeout(watchdog);
      // Past 5: varovalka na ocenjeno trajanje (~13 znakov/s) + 5 s rezerve.
      const estimate = (body.length / 13 / utterance.rate) * 1000 + 5000;
      watchdog = setTimeout(() => {
        if (current === entry) cancel();
      }, estimate);
    };
    utterance.onend = () => {
      if (current !== entry) return;
      current = null;
      settle(true);
    };
    utterance.onerror = () => {
      if (current !== entry) return;
      current = null;
      settle(false);
    };

    // Varovalka mora obstajati ŽE pred speak(): če se onstart sproži sinhrono,
    // ga sicer prepišemo in izgubimo ročico na časovnik.
    watchdog = setTimeout(() => {
      if (!started && current === entry) cancel();
    }, START_TIMEOUT_MS);

    duckAmbient(true);
    try {
      synth.speak(utterance);
    } catch (e) {
      console.warn('tts: speak ni uspel', e);
      current = null;
      settle(false);
      return;
    }

    // Past 5: Chrome po ~15 s utihne; nedolžen resume to prepreči.
    keepalive = setInterval(() => {
      if (!current) return;
      try { synth.resume(); } catch { /* ni podprto */ }
    }, KEEPALIVE_MS);
  });
}

/* ── Ozadje ─────────────────────────────────────────────────────────────── */

// Past 4: iOS izgovorjavo v ozadju ubije brez `onend`.
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') cancel();
});
window.addEventListener('pagehide', cancel);
