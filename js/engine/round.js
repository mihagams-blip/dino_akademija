/**
 * RoundEngine — vodi eno rundo desetih nalog.
 *
 * Engine NE riše ničesar. Sestavi rundo, drži stanje, odloča o fazah in popravkih,
 * sceno (`js/scenes/round.js`) pa obvešča prek callbackov. Scena riše stimulus,
 * napredek in vnos (`js/engine/input-widgets.js`) ter kliče metode kontrolerja.
 *
 * ─── Uporaba ────────────────────────────────────────────────────────────────
 *
 *   import { startRound, resumeRound, pendingRound, TOTAL_TASKS } from '../engine/round.js';
 *
 *   const ctrl = startRound({
 *     mode,                     // modul iz js/modes/*.js (CONTRACTS §4)
 *     autoStart: false,         // true (privzeto) = prva naloga v mikrotasku
 *     timing: { settleMs, freezeMs },   // neobvezno; privzeto iz tokens.css
 *     onTask(p)     {},         // NOVA predstavitev naloge (tudi ponovitev)
 *     onPhase(p)    {},         // vsaka menjava faze
 *     onResult(r)   {},         // odziv na odgovor
 *     onProgress(p) {},         // pike napredka
 *     onFinish(f)   {}          // konec runde
 *   });
 *   ctrl.begin();               // če je autoStart:false — kliči, ko je DOM pripravljen
 *
 * ─── Kontroler ──────────────────────────────────────────────────────────────
 *
 *   ctrl.task         trenutna naloga (Task) ali null
 *   ctrl.taskIndex    indeks naloge v rundi (0..9) — stabilen tudi pri ponovitvi
 *   ctrl.index        koliko pik napredka je polnih (0..10)
 *   ctrl.total        10 (= TOTAL_TASKS)
 *   ctrl.phase        'idle'|'flash'|'input'|'reveal'|'correction'|'settled'|'paused'|'done'
 *   ctrl.canReplay    ali sme scena zdaj ponuditi ponovitev stimulusa
 *   ctrl.band         pas, na katerem runda teče
 *   ctrl.mercy        0|1 — tiha milost (lažji konec pasu)
 *   ctrl.plan         {seed, band, mercy, difficulties[], weakSlots[], tasks[]} (dev/testi)
 *   ctrl.begin()      začne rundo (idempotentno)
 *   ctrl.submit(v)    odda odgovor; vrne true, če je naloga s tem rešena
 *   ctrl.replayStimulus()  ponovi flash/zvok; vrne true, če se je zgodilo
 *   ctrl.setHandlers(h)    zamenja/dopolni callbacke
 *   ctrl.destroy()    pospravi časovnike in poslušalce (shranjene runde NE briše)
 *
 * ─── Faze ───────────────────────────────────────────────────────────────────
 *
 *   idle        pred begin()
 *   flash       stimulus je viden, vnos je zaklenjen (samo naloge s `flashMs`)
 *   input       stimulus je viden ali skrit (glej `showStimulus`), vnos je odprt
 *   reveal      po napaki: vse zamrznjeno, viden pravilen odgovor + `scaffold`
 *   correction  otrok mora pravilen odgovor ENKRAT sam vnesti (brez časovnice);
 *               napačni vnosi tu ne štejejo in ne kaznujejo
 *   settled     naloga je rešena, kratek vizualni oddih pred naslednjo
 *   paused      app je šel v ozadje med krhkim stimulusom; ISTA naloga se predstavi znova
 *   done        runda je zaključena
 *
 * ─── Payload (enak za onTask / onPhase / onProgress) ────────────────────────
 *
 *   { phase, task, taskIndex, index, total, position, isRepeat, represented,
 *     showStimulus, canReplay, replays, attempts, answer?, scaffold? }
 *
 *   `answer` in `scaffold` sta prisotna SAMO v fazah 'reveal' in 'correction'.
 *   `index` je število polnih pik — ponovitev že rešene naloge ga ne poveča.
 *   `position` je zaporedna številka predstavitve (vključno s ponovitvami).
 *
 * ─── onResult ───────────────────────────────────────────────────────────────
 *
 *   { ok, stage: 'answer'|'correction', firstTry, corrected, response,
 *     task, taskIndex, answer }
 *
 * ─── onFinish ───────────────────────────────────────────────────────────────
 *
 *   { perfect, firstTryCount, tasks, mode, modeId, band, mercy, total, dinoId }
 *
 * ─── Pravila, ki jih engine jamči ───────────────────────────────────────────
 *
 *  - Šablona težavnosti: 3 easy / 4 med / 3 hard; prva naloga NIKOLI ni 'hard'.
 *  - Brez podvojenih nalog (generator dobi seznam `avoid`).
 *  - Šibka dejstva: največ 3 od 10 slotov dobi resnično utež; NIKOLI zadnji slot.
 *  - Napaka → produkcijski popravek: zamrzni, pokaži pravilen odgovor + scaffold,
 *    otrok pravilen odgovor enkrat sam vnese, šele nato naprej. Naloga se vrne
 *    v vrsto z razmikom ≥ 2 nalogi (če razmika do konca runde ni več, ponovitve ni).
 *  - Pike napredka NE razlikujejo prvič-pravilnih od popravljenih.
 *  - `flashMs`: pokaži stimulus, skrij, nato odpri vnos. Če gre app v ozadje med
 *    krhkim stimulusom (flash ali zvok) pred odgovorom, se prikaz razveljavi in
 *    ISTA naloga predstavi znova — nikoli ne šteje kot napaka.
 *  - Ob vsakem odgovoru: store.recordAnswer(bucket, firstTry) + store.saveRound().
 *  - Konec: bands.onRoundFinished → store.noteRoundFinished → (odlična runda)
 *    reward.unlockFossil → store.clearRound → onFinish.
 *
 * ─── Pričakovanja do mod modula ─────────────────────────────────────────────
 *
 *  Poleg CONTRACTS §4 engine upošteva neobvezno polje `bucketPrefix` (npr. 'add20'),
 *  s katerim najde šibke buckete tega moda. Brez njega uporabi `mode.id`.
 *  Engine težavnost naloge VSILI po šabloni (`task.difficulty` prepiše).
 */

import * as store from './store.js';
import { mulberry32, freshSeed, shuffle } from './rng.js';
import { currentBand, mercyLevel, onRoundFinished as notifyBands } from './bands.js';

/** Dolžina runde. Pike napredka = to število. */
export const TOTAL_TASKS = 10;

/** Šablona težavnosti runde (premeša se, prva naloga ne sme biti 'hard'). */
const TEMPLATE = ['easy', 'easy', 'easy', 'med', 'med', 'med', 'med', 'hard', 'hard', 'hard'];
/** Največ toliko nalog v rundi cilja šibka dejstva. */
const MAX_WEAK_TASKS = 3;
/** Brez šibkih bucketov toliko slotov vseeno dobi resnično utež (prednost nevidenemu). */
const NOVELTY_SLOTS = 2;
/** Najmanj toliko nalog mora biti med napako in ponovitvijo (čist priklic, ne papagaj). */
const MIN_REQUEUE_GAP = 2;
/** Koliko ponovitev iste naloge največ dovolimo v eni rundi. */
const MAX_REQUEUES_PER_TASK = 2;
/** Koliko ponovitev stimulusa (flash/zvok) sme otrok sprožiti pri eni predstavitvi. */
const MAX_REPLAYS = 2;
/** Toliko poskusov damo generatorju, da vrne novo (nepodvojeno) nalogo. */
const GEN_ATTEMPTS = 16;
/**
 * Zamrznitev po napaki: otrok mora pravilen odgovor najprej VIDETI, šele nato
 * lahko tapne. Učna vrednost (ne vizualna), zato ni token v tokens.css.
 */
const FREEZE_AFTER_ERROR_MS = 900;
/** Različica shranjene slike runde. */
const SNAPSHOT_V = 1;

const neutralWeight = () => 1;

/* ── Pomožno ─────────────────────────────────────────────────────── */

/** Trajanje iz tokens.css (--dur-*) v milisekundah. */
function cssMs(name, fallback) {
  try {
    const raw = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    if (raw.endsWith('ms')) return parseFloat(raw);
    if (raw.endsWith('s')) return parseFloat(raw) * 1000;
  } catch (e) {
    // Brez DOM-a (ali pred naložitvijo CSS) uporabimo rezervo.
  }
  return fallback;
}

/** Zvok je neobvezen modul drugega agenta — naloži se ob prvi rabi, tiho. */
let audioMod = null;
let audioTried = false;
async function ensureAudio() {
  if (audioTried) return audioMod;
  audioTried = true;
  try {
    audioMod = await import('./audio.js');
  } catch (e) {
    audioMod = null;
  }
  return audioMod;
}

function playStimulusAudio(key) {
  if (!key) return;
  ensureAudio().then((m) => {
    if (!m || typeof m.say !== 'function') return;
    try {
      m.say(key);
    } catch (e) {
      console.warn('round: predvajanje stimulusa ni uspelo', e);
    }
  });
}

function scalarEq(a, b) {
  if (a === b) return true;
  const sa = String(a).trim();
  const sb = String(b).trim();
  if (sa === '' || sb === '') return sa === sb;
  const na = Number(sa);
  const nb = Number(sb);
  if (Number.isFinite(na) && Number.isFinite(nb)) return na === nb;
  return sa === sb;
}

/** Privzeta primerjava odgovora, če mod ne izvaža check(). */
function sameAnswer(expected, got) {
  if (Array.isArray(expected) || Array.isArray(got)) {
    const a = Array.isArray(expected) ? expected : [expected];
    const b = Array.isArray(got) ? got : [got];
    return a.length === b.length && a.every((v, i) => scalarEq(v, b[i]));
  }
  return scalarEq(expected, got);
}

function validTask(t) {
  return !!(
    t &&
    typeof t.id === 'string' &&
    t.id.length > 0 &&
    typeof t.bucket === 'string' &&
    t.bucket.length > 0 &&
    t.stimulus &&
    typeof t.stimulus.kind === 'string' &&
    t.input &&
    typeof t.input.kind === 'string' &&
    t.answer !== undefined
  );
}

function bucketPrefix(mode) {
  return typeof mode.bucketPrefix === 'string' && mode.bucketPrefix ? mode.bucketPrefix : mode.id;
}

/* ── Sestava runde ───────────────────────────────────────────────── */

/** 3 easy / 4 med / 3 hard, premešano; prva naloga nikoli 'hard'. */
function planDifficulties(rng) {
  const plan = shuffle(rng, TEMPLATE);
  if (plan[0] === 'hard') {
    const swappable = [];
    for (let i = 1; i < plan.length; i++) if (plan[i] !== 'hard') swappable.push(i);
    const j = swappable[Math.floor(rng() * swappable.length)];
    const tmp = plan[0];
    plan[0] = plan[j];
    plan[j] = tmp;
  }
  return plan;
}

/** Kateri sloti smejo ciljati šibka dejstva. Zadnji slot NIKOLI. */
function planWeakSlots(rng, weakCount) {
  const k = weakCount > 0 ? Math.min(MAX_WEAK_TASKS, weakCount) : NOVELTY_SLOTS;
  const pool = [];
  for (let i = 0; i < TOTAL_TASKS - 1; i++) pool.push(i);
  return shuffle(rng, pool).slice(0, k).sort((a, b) => a - b);
}

function buildTasks({ mode, rng, lang, band, mercy, difficulties, weakSlots }) {
  const weak = new Set(weakSlots);
  const tasks = [];
  const avoid = [];

  for (let i = 0; i < TOTAL_TASKS; i++) {
    const difficulty = difficulties[i];
    const weakWeight = weak.has(i) ? store.weakWeight : neutralWeight;
    let fresh = null;
    let fallback = null;

    for (let attempt = 0; attempt < GEN_ATTEMPTS; attempt++) {
      let candidate;
      try {
        candidate = mode.generateTask({
          rng,
          lang,
          band,
          difficulty,
          weakWeight,
          avoid,
          mercy,
          index: i,
          total: TOTAL_TASKS
        });
      } catch (e) {
        console.warn('round: generator naloge je vrgel napako', e);
        continue;
      }
      if (!validTask(candidate)) continue;
      fallback = candidate;
      if (!avoid.includes(candidate.id)) {
        fresh = candidate;
        break;
      }
    }

    const chosen = fresh || fallback;
    if (!chosen) throw new Error(`Mod "${mode.id}" ni vrnil veljavne naloge (slot ${i})`);
    if (!fresh) console.warn('round: generator ni imel nove naloge, ponovljena', chosen.id);

    // Šablona težavnosti je engine-ova; generatorjeva vrednost je le predlog.
    tasks.push({ ...chosen, difficulty });
    avoid.push(chosen.id);
  }

  return tasks;
}

/* ── Javni vstopi ────────────────────────────────────────────────── */

/**
 * Sestavi in začne novo rundo.
 * @param {{mode: object, onFinish?: Function, onTask?: Function, onPhase?: Function,
 *          onResult?: Function, onProgress?: Function, autoStart?: boolean,
 *          timing?: {settleMs?: number, freezeMs?: number}}} opts
 */
export function startRound(opts) {
  const o = opts || {};
  const mode = o.mode;
  if (!mode || typeof mode.generateTask !== 'function' || typeof mode.id !== 'string') {
    throw new Error('startRound: podati je treba mod z id in generateTask()');
  }

  const lang = store.lang();
  const band = currentBand(mode.id, mode.bands);
  const mercy = mercyLevel(mode.id);
  const seed = freshSeed();
  const rng = mulberry32(seed);

  const difficulties = planDifficulties(rng);
  const weakList = store.weakBuckets(bucketPrefix(mode));
  const weakSlots = planWeakSlots(rng, weakList.length);
  const tasks = buildTasks({ mode, rng, lang, band, mercy, difficulties, weakSlots });

  const state = {
    v: SNAPSHOT_V,
    modeId: mode.id,
    seed,
    lang,
    band,
    mercy,
    startedAt: Date.now(),
    difficulties,
    weakSlots,
    tasks,
    /** Vrsta predstavitev: indeksi v `tasks` (ponovitve so isti indeks še enkrat). */
    queue: tasks.map((_, i) => i),
    pos: 0,
    stats: tasks.map(() => ({ firstTry: null, resolved: false })),
    requeues: tasks.map(() => 0)
  };

  store.saveRound(state);
  return makeController(state, o);
}

/**
 * Obnovi prekinjeno rundo (ubit tab, zaprt brskalnik).
 * Zaradi `check()` in pasov potrebuje ISTI mod modul; ob neujemanju vrne null.
 * Trenutna naloga se vedno predstavi od začetka (tudi flash faza).
 */
export function resumeRound(opts) {
  const o = opts || {};
  const snap = store.loadRound();
  if (!snap || snap.v !== SNAPSHOT_V) return null;

  const mode = o.mode;
  if (!mode || mode.id !== snap.modeId) return null;

  const sane =
    Array.isArray(snap.tasks) &&
    snap.tasks.length === TOTAL_TASKS &&
    Array.isArray(snap.queue) &&
    Array.isArray(snap.stats) &&
    snap.stats.length === TOTAL_TASKS &&
    Array.isArray(snap.requeues) &&
    Number.isInteger(snap.pos) &&
    snap.pos >= 0;

  if (!sane || snap.pos >= snap.queue.length) {
    // Poškodovana ali tik pred koncem prekinjena slika — raje čista nova runda.
    store.clearRound();
    return null;
  }

  return makeController(snap, o);
}

/** Povzetek shranjene runde za domači zaslon ("Nadaljuj?"). Brez mod modula. */
export function pendingRound() {
  const snap = store.loadRound();
  if (!snap || snap.v !== SNAPSHOT_V || !Array.isArray(snap.stats)) return null;
  const done = snap.stats.filter((s) => s && s.resolved).length;
  if (done >= TOTAL_TASKS) return null;
  return { modeId: snap.modeId, band: snap.band, done, total: TOTAL_TASKS, startedAt: snap.startedAt };
}

/* ── Kontroler ───────────────────────────────────────────────────── */

function makeController(state, opts) {
  const mode = opts.mode;
  const handlers = {
    onTask: opts.onTask,
    onPhase: opts.onPhase,
    onResult: opts.onResult,
    onProgress: opts.onProgress,
    onFinish: opts.onFinish
  };
  const timing = opts.timing || {};

  let phase = 'idle';
  let timer = 0;
  let started = false;
  let finished = false;
  let destroyed = false;
  let attached = false;

  let attempts = 0;          // poskusi v tekoči predstavitvi
  let replays = 0;           // ponovitve stimulusa v tekoči predstavitvi
  let showStimulus = false;
  let isRepeat = false;      // tekoča predstavitev je ponovitev že rešene naloge
  let represented = false;   // tekoča predstavitev je posledica vrnitve iz ozadja
  let needsRepresent = false;

  const settleMs = Number.isFinite(timing.settleMs) ? timing.settleMs : cssMs('--dur-enter', 380);
  const freezeMs = Number.isFinite(timing.freezeMs) ? timing.freezeMs : FREEZE_AFTER_ERROR_MS;

  /* ── stanje ── */

  const taskIndex = () => state.queue[state.pos];
  const currentTask = () => state.tasks[taskIndex()] || null;
  const doneCount = () => state.stats.filter((s) => s.resolved).length;
  const firstTryCount = () => state.stats.filter((s) => s.firstTry === true).length;

  function clearTimer() {
    if (timer) {
      clearTimeout(timer);
      timer = 0;
    }
  }

  function save() {
    store.saveRound(state);
  }

  function canReplayNow() {
    return !destroyed && !finished && replays < MAX_REPLAYS && (phase === 'input' || phase === 'flash');
  }

  function payload(extra) {
    const task = currentTask();
    const p = {
      phase,
      task,
      taskIndex: taskIndex(),
      index: doneCount(),
      total: TOTAL_TASKS,
      position: state.pos,
      isRepeat,
      represented,
      showStimulus,
      canReplay: canReplayNow(),
      replays,
      attempts
    };
    // Pravilnega odgovora nikoli ne izdamo, dokler ni popravka.
    if ((phase === 'reveal' || phase === 'correction') && task) {
      p.answer = task.answer;
      p.scaffold = task.scaffold || null;
    }
    return extra ? Object.assign(p, extra) : p;
  }

  function emit(name, data) {
    const fn = handlers[name];
    if (typeof fn !== 'function') return;
    try {
      fn(data);
    } catch (e) {
      console.warn(`round: ${name} je vrgel napako`, e);
    }
  }

  function setPhase(next) {
    phase = next;
    emit('onPhase', payload());
  }

  /* ── predstavitev naloge ── */

  function present(again) {
    if (destroyed || finished) return;
    clearTimer();
    if (state.pos >= state.queue.length) {
      finish();
      return;
    }
    const ti = taskIndex();
    const task = state.tasks[ti];
    attempts = 0;
    replays = 0;
    needsRepresent = false;
    isRepeat = state.stats[ti].resolved;
    represented = !!again;

    emit('onTask', payload());
    emit('onProgress', payload());
    save();
    runStimulus(task);
  }

  function runStimulus(task) {
    clearTimer();
    playStimulusAudio(task.stimulus && task.stimulus.audio);
    const flash = Number(task.flashMs) > 0 ? Number(task.flashMs) : 0;
    showStimulus = true;
    if (flash) {
      setPhase('flash');
      timer = setTimeout(() => {
        timer = 0;
        if (destroyed || finished || phase !== 'flash') return;
        showStimulus = false;
        setPhase('input');
      }, flash);
    } else {
      setPhase('input');
    }
  }

  /** Naloga je krhka, dokler otrok ni odgovoril: stimulus je minljiv (flash ali zvok). */
  function fragile(task) {
    if (!task) return false;
    return Number(task.flashMs) > 0 || !!(task.stimulus && task.stimulus.audio);
  }

  /* ── odgovori ── */

  function record(task, ok) {
    try {
      store.recordAnswer(task.bucket, ok);
    } catch (e) {
      console.warn('round: zapis odgovora ni uspel', e);
    }
  }

  function checkAnswer(task, response) {
    if (typeof mode.check === 'function') {
      try {
        return !!mode.check(task, response);
      } catch (e) {
        console.warn('round: check() moda je vrgel napako', e);
      }
    }
    return sameAnswer(task.answer, response);
  }

  function submit(response) {
    if (destroyed || finished) return false;
    if (phase !== 'input' && phase !== 'correction') return false;

    const ti = taskIndex();
    const task = state.tasks[ti];
    if (!task) return false;
    const ok = checkAnswer(task, response);

    if (phase === 'correction') {
      // Brez časovnice in brez kazni: čakamo, da otrok pravilen odgovor vnese sam.
      if (!ok) {
        emit('onResult', {
          ok: false,
          stage: 'correction',
          firstTry: false,
          corrected: false,
          response,
          task,
          taskIndex: ti,
          answer: task.answer
        });
        return false;
      }
      emit('onResult', {
        ok: true,
        stage: 'correction',
        firstTry: false,
        corrected: true,
        response,
        task,
        taskIndex: ti,
        answer: task.answer
      });
      resolve(ti, true);
      return true;
    }

    attempts++;
    const stat = state.stats[ti];

    if (ok) {
      if (!stat.resolved) stat.firstTry = true;
      record(task, true);
      emit('onResult', {
        ok: true,
        stage: 'answer',
        firstTry: true,
        corrected: false,
        response,
        task,
        taskIndex: ti,
        answer: task.answer
      });
      resolve(ti, false);
      return true;
    }

    // Napaka → produkcijski popravek.
    if (!stat.resolved) stat.firstTry = false;
    record(task, false);
    showStimulus = true; // ob popravku mora biti celo dejstvo vidno, tudi pri flash nalogi
    emit('onResult', {
      ok: false,
      stage: 'answer',
      firstTry: false,
      corrected: false,
      response,
      task,
      taskIndex: ti,
      answer: task.answer
    });
    setPhase('reveal');
    save();
    clearTimer();
    timer = setTimeout(() => {
      timer = 0;
      if (destroyed || finished || phase !== 'reveal') return;
      setPhase('correction');
    }, freezeMs);
    return false;
  }

  /** Naloga rešena (prvič ali po popravku) → morebitna ponovitev + naprej. */
  function resolve(ti, corrected) {
    const stat = state.stats[ti];
    stat.resolved = true;
    if (corrected) requeue(ti);
    clearTimer();
    setPhase('settled');
    emit('onProgress', payload());
    save();
    timer = setTimeout(() => {
      timer = 0;
      if (destroyed || finished) return;
      advance();
    }, settleMs);
  }

  /**
   * Vrni nalogo v vrsto z razmikom ≥ MIN_REQUEUE_GAP nalog.
   * Če razmika do konca runde ni več, ponovitve NI — raje brez nje kot papagaj.
   */
  function requeue(ti) {
    if (state.requeues[ti] >= MAX_REQUEUES_PER_TASK) return false;
    const insertAt = state.pos + 1 + MIN_REQUEUE_GAP;
    if (insertAt > state.queue.length) return false;
    state.queue.splice(insertAt, 0, ti);
    state.requeues[ti]++;
    return true;
  }

  function advance() {
    state.pos++;
    save();
    if (state.pos >= state.queue.length) finish();
    else present(false);
  }

  /* ── konec runde ── */

  async function finish() {
    if (finished) return;
    finished = true;
    clearTimer();
    detach();
    showStimulus = false;
    setPhase('done');

    const correct = firstTryCount();
    const perfect = correct === TOTAL_TASKS;

    try {
      notifyBands(state.modeId, mode && mode.bands, perfect, correct);
    } catch (e) {
      console.warn('round: posodobitev pasu ni uspela', e);
    }
    store.noteRoundFinished(perfect);

    let dinoId = null;
    if (perfect) {
      try {
        const reward = await import('./reward.js');
        dinoId = reward.unlockFossil(state.modeId);
      } catch (e) {
        console.warn('round: nagrada ni na voljo', e);
      }
    }
    store.clearRound();

    emit('onFinish', {
      perfect,
      firstTryCount: correct,
      tasks: state.tasks,
      mode,
      modeId: state.modeId,
      band: state.band,
      mercy: state.mercy,
      total: TOTAL_TASKS,
      dinoId
    });
  }

  /* ── ozadje / vrnitev ── */

  function onVisibility() {
    if (destroyed || finished) return;
    const hidden = document.visibilityState === 'hidden';
    const task = currentTask();

    if (hidden) {
      if (fragile(task) && attempts === 0 && (phase === 'flash' || phase === 'input')) {
        // Stimulus je izgubljen: prikaz razveljavimo in nalogo ponovimo. Nikoli napaka.
        clearTimer();
        showStimulus = false;
        needsRepresent = true;
        setPhase('paused');
      } else if (phase === 'reveal') {
        // Zamrznitev naj traja polno tudi po vrnitvi (setTimeout v ozadju ni zanesljiv).
        clearTimer();
      }
      return;
    }

    if (needsRepresent) {
      needsRepresent = false;
      present(true);
      return;
    }
    if (phase === 'reveal' && !timer) {
      timer = setTimeout(() => {
        timer = 0;
        if (destroyed || finished || phase !== 'reveal') return;
        setPhase('correction');
      }, freezeMs);
    }
  }

  function attach() {
    if (attached) return;
    document.addEventListener('visibilitychange', onVisibility);
    attached = true;
  }

  function detach() {
    if (!attached) return;
    document.removeEventListener('visibilitychange', onVisibility);
    attached = false;
  }

  /* ── javni API ── */

  function begin() {
    if (started || destroyed || finished) return;
    started = true;
    present(false);
  }

  function replayStimulus() {
    if (!canReplayNow()) return false;
    const task = currentTask();
    if (!task) return false;
    replays++;
    runStimulus(task);
    return true;
  }

  function setHandlers(next) {
    if (!next) return;
    for (const k of ['onTask', 'onPhase', 'onResult', 'onProgress', 'onFinish']) {
      if (typeof next[k] === 'function') handlers[k] = next[k];
    }
  }

  function destroy() {
    if (destroyed) return;
    destroyed = true;
    clearTimer();
    detach();
  }

  attach();
  if (opts.autoStart !== false) queueMicrotask(begin);

  return {
    get task() {
      return currentTask();
    },
    get taskIndex() {
      return taskIndex();
    },
    get index() {
      return doneCount();
    },
    get total() {
      return TOTAL_TASKS;
    },
    get phase() {
      return phase;
    },
    get band() {
      return state.band;
    },
    get mercy() {
      return state.mercy;
    },
    get modeId() {
      return state.modeId;
    },
    get canReplay() {
      return canReplayNow();
    },
    get isRepeat() {
      return isRepeat;
    },
    get firstTryCount() {
      return firstTryCount();
    },
    get queue() {
      return state.queue.slice();
    },
    get plan() {
      return {
        seed: state.seed,
        band: state.band,
        mercy: state.mercy,
        difficulties: state.difficulties.slice(),
        weakSlots: state.weakSlots.slice(),
        tasks: state.tasks.slice()
      };
    },
    begin,
    submit,
    replayStimulus,
    setHandlers,
    destroy
  };
}
