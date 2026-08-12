/**
 * Trajno stanje — localStorage `da.v1`.
 *
 * Pravila (iz načrta, ne spreminjaj brez razloga):
 *  - write-through ob VSAKEM odgovoru; dodaten flush na visibilitychange/pagehide
 *    (beforeunload na mobilnih ni zanesljiv).
 *  - Nagrada se zapiše PRED slovesnostjo (pendingCeremony) in se ob zagonu predvaja.
 *  - Kar je odvisno od jezika (črke, številske besede), ima ključ s predpono `sl:`/`en:`.
 *    Matematični pasovi in zbirka dinozavrov so SKUPNI obema jezikoma.
 *  - Šibka dejstva se sledijo po DRUŽINAH bucketov (npr. "add20:cross"), ne po instancah.
 */

const KEY = 'da.v1';

/** @typedef {'sl'|'en'} Lang */

const DEFAULTS = () => ({
  v: 1,
  lang: /** @type {Lang} */ ('sl'),
  sound: { effects: true, voice: true, ambient: true },
  /** ID-ji odklenjenih dinozavrov, v vrstnem redu odklepanja. */
  collection: [],
  /** {dinoId, mode, at} — zapisano PRED slovesnostjo; predvajaj ob zagonu. */
  pendingCeremony: null,
  /** modeId -> napredek. Za jezikovno odvisne mode je modeId že vključen v ključ spodaj. */
  modes: {},
  /** bucketKey -> {seen, miss, lastMissAt} */
  weak: {},
  /** Shranjena runda v teku (za obnovo po ubitem tabu). */
  round: null,
  /** Zaključeno število rund v tej seji-dnevu (za mehki namig o koncu). */
  session: { day: '', rounds: 0 },
  parent: { pin: null, seenSetup: false },
  /** Kateri modi so že imeli vodeno demo nalogo. */
  demoSeen: {},
  stats: { totalRounds: 0, totalPerfect: 0, totalTasks: 0, totalFirstTry: 0 }
});

let state = load();
let dirty = false;

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return DEFAULTS();
    const parsed = JSON.parse(raw);
    if (!parsed || parsed.v !== 1) return DEFAULTS();
    // Plitva združitev z privzetki — nove ključe dobijo stari zapisi.
    return { ...DEFAULTS(), ...parsed, sound: { ...DEFAULTS().sound, ...(parsed.sound || {}) } };
  } catch {
    return DEFAULTS();
  }
}

function persist() {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
    dirty = false;
    return true;
  } catch (e) {
    // Poln ali onemogočen localStorage — igra mora teči naprej.
    console.warn('store: zapis ni uspel', e);
    return false;
  }
}

/** Write-through: kliči po vsaki pomembni spremembi. */
export function save() {
  return persist();
}

function touch() {
  dirty = true;
  persist();
}

/* ── Branje ─────────────────────────────────────────────────────── */

export function get() {
  return state;
}

export function lang() {
  return state.lang;
}

/** Ključ, ki je odvisen od jezika (črke, številske besede). */
export function langKey(id) {
  return `${state.lang}:${id}`;
}

/* ── Nastavitve ─────────────────────────────────────────────────── */

export function setLang(next) {
  if (next !== 'sl' && next !== 'en') return;
  state.lang = next;
  document.documentElement.lang = next;
  touch();
}

export function setSound(patch) {
  state.sound = { ...state.sound, ...patch };
  touch();
}

/* ── Napredek modov ─────────────────────────────────────────────── */

export function modeState(modeId) {
  if (!state.modes[modeId]) {
    state.modes[modeId] = {
      band: null,             // trenutni pas; null = določi bands.js ob prvem zagonu
      rounds: 0,
      perfect: 0,
      nonPerfectStreak: 0,    // za tiho milost (2 zaporedni → lažji konec pasu)
      lastPlayedAt: 0
    };
  }
  return state.modes[modeId];
}

export function updateMode(modeId, patch) {
  state.modes[modeId] = { ...modeState(modeId), ...patch };
  touch();
}

/* ── Šibka dejstva (družine bucketov) ───────────────────────────── */

export function recordAnswer(bucket, firstTryCorrect) {
  const w = state.weak[bucket] || (state.weak[bucket] = { seen: 0, miss: 0, lastMissAt: 0 });
  w.seen++;
  if (!firstTryCorrect) {
    w.miss++;
    w.lastMissAt = Date.now();
  } else if (w.miss > 0) {
    // Uspeh počasi zaceli šibkost — sicer bucket ostane "šibek" za vedno.
    w.miss = Math.max(0, w.miss - 0.34);
  }
  state.stats.totalTasks++;
  if (firstTryCorrect) state.stats.totalFirstTry++;
  touch();
}

/** Utež za pretirano vzorčenje: 1 = običajno, >1 = šibko. */
export function weakWeight(bucket) {
  const w = state.weak[bucket];
  if (!w || w.seen === 0) return 1.35; // še nevideno = rahlo prednostno
  return 1 + Math.min(2.5, (w.miss / Math.max(1, w.seen)) * 4);
}

export function weakBuckets(prefix) {
  return Object.entries(state.weak)
    .filter(([k, v]) => k.startsWith(prefix) && v.miss >= 1)
    .sort((a, b) => b[1].miss - a[1].miss)
    .map(([k]) => k);
}

/* ── Runda v teku (obnova po ubitem tabu) ───────────────────────── */

export function saveRound(snapshot) {
  state.round = snapshot;
  touch();
}

export function loadRound() {
  return state.round;
}

export function clearRound() {
  state.round = null;
  touch();
}

/* ── Zbirka in slovesnost ───────────────────────────────────────── */

export function isUnlocked(dinoId) {
  return state.collection.includes(dinoId);
}

/**
 * Zapiši nagrado PREDEN se slovesnost začne. Če app umre sredi slovesnosti,
 * se ob naslednjem zagonu predvaja iz pendingCeremony — kartica ni izgubljena.
 */
export function grantDino(dinoId, modeId) {
  if (!state.collection.includes(dinoId)) state.collection.push(dinoId);
  state.pendingCeremony = { dinoId, mode: modeId, at: Date.now() };
  touch();
}

export function pendingCeremony() {
  return state.pendingCeremony;
}

export function clearCeremony() {
  state.pendingCeremony = null;
  touch();
}

/* ── Seja ───────────────────────────────────────────────────────── */

function today() {
  const d = new Date();
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

export function noteRoundFinished(perfect) {
  const t = today();
  if (state.session.day !== t) state.session = { day: t, rounds: 0 };
  state.session.rounds++;
  state.stats.totalRounds++;
  if (perfect) state.stats.totalPerfect++;
  touch();
}

export function roundsToday() {
  return state.session.day === today() ? state.session.rounds : 0;
}

/* ── Starševski kotiček: izvoz / uvoz ───────────────────────────── */

export function exportJSON() {
  return JSON.stringify(state, null, 2);
}

export function importJSON(text) {
  const parsed = JSON.parse(text);
  if (!parsed || parsed.v !== 1) throw new Error('Neznana različica podatkov');
  state = { ...DEFAULTS(), ...parsed };
  persist();
  return true;
}

export function reset() {
  state = DEFAULTS();
  persist();
}

/* ── Flush ob odhodu (mobilni OS ubija tabe brez opozorila) ─────── */

function flush() {
  if (dirty) persist();
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') flush();
});
window.addEventListener('pagehide', flush);
