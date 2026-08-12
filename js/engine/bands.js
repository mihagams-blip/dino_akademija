/**
 * Pasovi težavnosti (bands) z vrati mojstrstva.
 *
 * Načelo: otrok napreduje šele, ko mojstrstvo POKAŽE (odlična runda), in nazaduje
 * šele, ko se dvakrat zapored zares muči. Vmes je "tiha milost" — pas ostane isti,
 * generator pa vzorči lažji konec pasu, tako da otrok ne opazi, da mu je bilo olajšano.
 *
 * Javni vmesnik (CONTRACTS §5):
 *   currentBand(modeId, bands) -> string|null
 *   onRoundFinished(modeId, bands, perfect, firstTryCount?) -> {band, moved, mercy}
 *   mercyLevel(modeId) -> 0|1
 *
 * Razširitve nad pogodbo (dokumentirano v povzetku):
 *   - onRoundFinished sprejme 4. neobvezni argument `firstTryCount` (0..10). Brez njega
 *     runda ne more biti ocenjena kot "šibka" in do degradacije nikoli ne pride.
 *   - setDemonstrated(modeId, band) — zapiše izkazano raven (uvodna umeritev, uvoz
 *     podatkov, starševski kotiček). currentBand jo ob PRVEM zagonu moda upošteva.
 *   - bandProgress(modeId, bands) — za prikaz napredka na domačem zaslonu.
 */

import * as store from './store.js';

/** Toliko zaporednih neodličnih rund vklopi tiho milost. */
const MERCY_AFTER_ROUNDS = 2;
/** Toliko zaporednih ŠIBKIH rund spusti otroka za en pas. */
const WEAK_ROUNDS_TO_DEMOTE = 2;
/** Runda je "šibka", če je bilo prvič pravilnih toliko ali manj (od 10). */
const WEAK_FIRST_TRY_MAX = 6;

function clamp(n, min, max) {
  return n < min ? min : n > max ? max : n;
}

function usable(bands) {
  return Array.isArray(bands) && bands.length > 0;
}

/** Indeks izkazane ravni (iz umeritve/uvoza) ali -1, če je ni. */
function demonstratedIndex(st, bands) {
  const d = st.demonstrated;
  if (typeof d === 'string') {
    const i = bands.indexOf(d);
    if (i >= 0) return i;
  }
  if (Number.isInteger(d)) return clamp(d, 0, bands.length - 1);
  return -1;
}

/**
 * Trenutni pas moda. Ob PRVEM zagonu (ali če shranjenega pasu ni več na seznamu)
 * začne EN pas pod izkazano ravnjo; brez podatkov na prvem pasu.
 * Izbrani pas se takoj zapiše, da je runda in domači zaslon vedno usklajena.
 */
export function currentBand(modeId, bands) {
  if (!usable(bands)) {
    console.warn('bands: mod', modeId, 'nima seznama pasov');
    return null;
  }
  const st = store.modeState(modeId);
  const known = bands.indexOf(st.band);
  if (known >= 0) return bands[known];

  const dem = demonstratedIndex(st, bands);
  const start = dem >= 0 ? clamp(dem - 1, 0, bands.length - 1) : 0;
  store.updateMode(modeId, { band: bands[start] });
  return bands[start];
}

/** Zapiši izkazano raven (umeritev). Vpliva samo na PRVI zagon moda. */
export function setDemonstrated(modeId, band) {
  store.updateMode(modeId, { demonstrated: band });
}

/** Za prikaz napredka: kje na lestvici pasov otrok je. */
export function bandProgress(modeId, bands) {
  if (!usable(bands)) return { band: null, index: 0, total: 0 };
  const band = currentBand(modeId, bands);
  return { band, index: Math.max(0, bands.indexOf(band)), total: bands.length };
}

/**
 * Zaključek runde: posodobi števce, pas in milost.
 *
 * @param {string} modeId
 * @param {string[]} bands
 * @param {boolean} perfect         10/10 prvič pravilnih
 * @param {number} [firstTryCount]  koliko od 10 je bilo prvič pravilnih
 * @returns {{band: string|null, moved: 'up'|'down'|null, mercy: 0|1}}
 */
export function onRoundFinished(modeId, bands, perfect, firstTryCount) {
  if (!usable(bands)) return { band: null, moved: null, mercy: 0 };

  const band = currentBand(modeId, bands);
  const st = store.modeState(modeId);
  const i = Math.max(0, bands.indexOf(band));

  const patch = {
    rounds: (st.rounds || 0) + 1,
    lastPlayedAt: Date.now()
  };
  let moved = null;

  if (perfect) {
    patch.perfect = (st.perfect || 0) + 1;
    patch.nonPerfectStreak = 0;
    patch.weakStreak = 0;
    if (i < bands.length - 1) {
      patch.band = bands[i + 1];
      moved = 'up';
    }
  } else {
    patch.nonPerfectStreak = (st.nonPerfectStreak || 0) + 1;
    const weakRound = Number.isFinite(firstTryCount) && firstTryCount <= WEAK_FIRST_TRY_MAX;
    const streak = weakRound ? (st.weakStreak || 0) + 1 : 0;
    patch.weakStreak = streak;

    if (streak >= WEAK_ROUNDS_TO_DEMOTE && i > 0) {
      patch.band = bands[i - 1];
      patch.weakStreak = 0;
      // Nižji pas je že olajšanje; milost se nanj ne sešteva.
      patch.nonPerfectStreak = 0;
      moved = 'down';
    }
  }

  store.updateMode(modeId, patch);
  return { band: patch.band || band, moved, mercy: mercyLevel(modeId) };
}

/**
 * Tiha milost: 1 = generator naj vzorči lažji konec trenutnega pasu.
 * Vklopi se po dveh zaporednih neodličnih rundah, ugasne ob odlični (ali ob degradaciji).
 */
export function mercyLevel(modeId) {
  return (store.modeState(modeId).nonPerfectStreak || 0) >= MERCY_AFTER_ROUNDS ? 1 : 0;
}
