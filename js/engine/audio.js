/**
 * Zvočni sloj — proceduralni učinki, proceduralni ambient in govorni paket.
 * Pogodba: dev/CONTRACTS.md §7. Zvočni jezik: dev/art-bible.md §8.
 *
 * ── Načela ──────────────────────────────────────────────────────────────
 *  - Učinki so PROCEDURALNI (WebAudio). Nobene zvočne datoteke za UI: paket bi
 *    bil velik, na iOS bi se prvi predvajal z zamikom, tu pa rabimo odziv v isti
 *    sličici kot pritisk. Vsak učinek ima MASO: kratek attack, telo pri nizki
 *    frekvenci, mehka eksponentna krivulja. Nikoli fanfara, nikoli "correct!".
 *  - Barva ne nosi pomena in ZVOK TUDI NE: 'confirm' ni pohvala, ampak občutek,
 *    da se je predmet usedel na mesto. 'roundEnd' je zaprtje, ne slavje.
 *  - Govor je POSNETEK iz paketa (assets/audio/<lang>/…), nikoli runtime TTS.
 *    TTS (js/engine/tts.js) je izključno za dino zanimivosti.
 *  - Vsak kanal ima svoje stikalo v `store.get().sound` — izklopljen kanal je
 *    POPOLNOMA tiho (ne "tiše"): nič se ne ustvari, nič se ne predvaja.
 *
 * ── Zakaj dekodiran AudioBuffer in ne HTMLAudioElement za govor ──────────
 *  1. iOS dovoli le peščico hkratnih <audio> elementov in vsak od njih se sam
 *     pogaja z avdio sejo — ambient bi se ob vsakem navodilu "duckal" po
 *     sistemsko, slišno in nekontrolirano. Buffer teče po ISTEM grafu, zato
 *     ducking naredimo sami, gladko in za 180 ms.
 *  2. Zamik: prvi `HTMLAudioElement.play()` na iPhonu je pogosto 100–300 ms.
 *     `BufferSource.start()` je v isti sličici — otrok tapne "poslušaj še
 *     enkrat" in zvok je TAM.
 *  3. `onended` na bufferju je zanesljiv; `ended` na <audio> na WebKit včasih
 *     ne pride, če se element med predvajanjem odklopi iz DOM-a.
 *  Ceno (poraba pomnilnika) plačamo z majhnim LRU cachejem — govorni posnetki
 *  so kratki (< 1,5 s), 24 jih je nekaj sto kilobajtov dekodiranega zvoka.
 */

import * as store from './store.js';
import { mulberry32 } from './rng.js';

/* ══════════════════════════════════════════════════════════════════════════
   Konstante
   ══════════════════════════════════════════════════════════════════════════ */

/** Glasnosti posameznih vodil. Ambient je namerno na robu slišnosti. */
const BUS_GAIN = { sfx: 0.85, voice: 1, ambient: 0.075 };

/** Koliko se ambient umakne med govorom in koliko traja vrnitev. */
const DUCK_FACTOR = 0.34;
const DUCK_DOWN = 0.18;
const DUCK_UP = 0.45;

/** Križni prehod med ambientoma. */
const AMB_FADE_IN = 1.4;
const AMB_FADE_OUT = 0.9;

/** Zaščita pred plazom učinkov (npr. hitro tapkanje po tipkovnici). */
const SFX_MIN_GAP = 0.024;
const SFX_MAX_VOICES = 8;

/** LRU cache dekodiranih posnetkov. */
const VOICE_CACHE_MAX = 24;

/** Dolžina proceduralnega ambienta pred brezšivno zanko (sekunde). */
const AMB_SECONDS = 8;
/** Ciljni RMS zapečene zanke — oba ambienta na isti ravni pred vodilom. */
const AMB_RMS = 0.4;

const MANIFEST_URL = new URL('../../assets/audio/manifest.json', import.meta.url);
const AUDIO_BASE = new URL('../../assets/audio/', import.meta.url);

/* ══════════════════════════════════════════════════════════════════════════
   Stanje modula
   ══════════════════════════════════════════════════════════════════════════ */

let ctx = null;
let master = null;
let comp = null;
let busSfx = null;
let busVoice = null;
let busAmb = null;

/** Deterministični šum: zvok je vsakič isti, kar je pri UI učinkih vrlina. */
const noiseRng = mulberry32(0x51e6d0);
let noiseBuffer = null;

/** Zadnji čas predvajanja po imenu učinka + števec živih glasov. */
const lastPlayed = new Map();
let liveVoices = 0;

/** Ambient. */
let ambName = null;          // kaj NAJ igra (želja)
let ambNode = null;          // {src, gain, lfo, lfoGain, filter}
const ambBuffers = new Map(); // ime -> AudioBuffer
let ambSuspended = false;    // ustavljen zaradi ozadja / zaklenjenega konteksta

/** Ducking. */
let duckDepth = 0;

/** Govorni paket. */
let manifest = null;                 // {ext, langs:{sl:[key…], en:[key…]}}
let manifestPromise = null;
const voiceKeys = { sl: new Set(), en: new Set() };
const voiceCache = new Map();        // slug -> AudioBuffer (Map ohranja vrstni red = LRU)
const voiceLoading = new Map();      // slug -> Promise<AudioBuffer|null>
let currentSay = null;               // {src, key, resolve}

/* ══════════════════════════════════════════════════════════════════════════
   Graf
   ══════════════════════════════════════════════════════════════════════════ */

function ensureContext() {
  if (ctx) return ctx;
  const Ctor = window.AudioContext || window.webkitAudioContext;
  if (!Ctor) return null;
  try {
    ctx = new Ctor({ latencyHint: 'interactive' });
  } catch (e) {
    console.warn('audio: AudioContext ni na voljo', e);
    return null;
  }

  // Blag kompresor drži vrhove skupaj, ko se učinek, govor in ambient srečajo.
  comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -14;
  comp.knee.value = 14;
  comp.ratio.value = 3;
  comp.attack.value = 0.004;
  comp.release.value = 0.18;

  master = ctx.createGain();
  master.gain.value = 0.9;

  busSfx = ctx.createGain();
  busSfx.gain.value = BUS_GAIN.sfx;
  busVoice = ctx.createGain();
  busVoice.gain.value = BUS_GAIN.voice;
  busAmb = ctx.createGain();
  busAmb.gain.value = 0;

  busSfx.connect(master);
  busVoice.connect(master);
  busAmb.connect(master);
  master.connect(comp);
  comp.connect(ctx.destination);

  return ctx;
}

function running() {
  return !!ctx && ctx.state === 'running';
}

function sound() {
  try {
    return store.get().sound || {};
  } catch {
    return { effects: true, voice: true, ambient: true };
  }
}

/* ══════════════════════════════════════════════════════════════════════════
   Odklep (§7: kliči na VSAK pointerdown)
   ══════════════════════════════════════════════════════════════════════════ */

/**
 * Odklene oz. prebudi avdio kontekst. Mora biti POCENI — visi na vsakem
 * pointerdown, ker iOS kontekst suspendira ob vsaki vrnitvi iz ozadja in ga
 * je dovoljeno prebuditi samo znotraj uporabnikove geste.
 */
export function unlock() {
  const c = ensureContext();
  if (!c) return;
  if (c.state === 'running') {
    if (ambSuspended) restoreAmbient();
    return;
  }
  const p = c.resume();
  if (p && typeof p.then === 'function') {
    p.then(() => {
      if (ambSuspended) restoreAmbient();
    }).catch(() => {
      /* brskalnik še ne dovoli — naslednji dotik bo poskusil znova */
    });
  }
}

/* ══════════════════════════════════════════════════════════════════════════
   Gradniki proceduralnih učinkov
   ══════════════════════════════════════════════════════════════════════════ */

/** Dve sekundi belega šuma, ustvarjenega s seedanim rng — vedno enak zvok. */
function getNoise() {
  if (noiseBuffer) return noiseBuffer;
  const len = Math.floor(ctx.sampleRate * 2);
  noiseBuffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = noiseBuffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = noiseRng() * 2 - 1;
  return noiseBuffer;
}

/** Zabeleži živ glas, da lahko omejimo hkratnost. */
function trackVoice(node, stopAt) {
  liveVoices++;
  node.onended = () => {
    liveVoices = Math.max(0, liveVoices - 1);
    node.onended = null;
    try { node.disconnect(); } catch { /* že odklopljen */ }
  };
  try { node.stop(stopAt); } catch { /* stop je že načrtovan */ }
}

/**
 * Ovojnica z maso: hiter, a ne sunkovit attack in eksponenten upad.
 * Eksponentna krivulja nikoli ne pade na 0 (WebAudio to prepove) — 0.0001.
 */
function shape(gain, t0, peak, attack, decay) {
  const g = gain.gain;
  g.setValueAtTime(0.0001, t0);
  g.linearRampToValueAtTime(peak, t0 + attack);
  g.exponentialRampToValueAtTime(0.0001, t0 + attack + decay);
}

/**
 * Ton (telo učinka).
 * @param {object} o {type, freq, to?, t0, attack, decay, peak, dest, lowpass?}
 */
function tone(o) {
  const osc = ctx.createOscillator();
  osc.type = o.type || 'sine';
  osc.frequency.setValueAtTime(o.freq, o.t0);
  if (o.to && o.to !== o.freq) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.to), o.t0 + o.attack + o.decay * 0.9);
  }
  const g = ctx.createGain();
  shape(g, o.t0, o.peak, o.attack, o.decay);

  let tail = g;
  if (o.lowpass) {
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(o.lowpass, o.t0);
    g.connect(lp);
    tail = lp;
  }
  osc.connect(g);
  tail.connect(o.dest);
  osc.start(o.t0);
  trackVoice(osc, o.t0 + o.attack + o.decay + 0.05);
}

/**
 * Šumna plast (zrak, prah, tresk).
 * @param {object} o {t0, attack, decay, peak, dest, type, freq, to?, q?, mid?}
 */
function noise(o) {
  const src = ctx.createBufferSource();
  src.buffer = getNoise();
  // Naključen odmik znotraj bufferja, da se ponovitve ne slišijo enako.
  src.loop = true;
  const offset = noiseRng() * 1.5;

  const filter = ctx.createBiquadFilter();
  filter.type = o.type || 'bandpass';
  filter.frequency.setValueAtTime(o.freq, o.t0);
  if (o.mid) filter.frequency.linearRampToValueAtTime(o.mid, o.t0 + (o.attack + o.decay) * 0.4);
  if (o.to) filter.frequency.linearRampToValueAtTime(o.to, o.t0 + o.attack + o.decay);
  filter.Q.value = o.q == null ? 0.9 : o.q;

  const g = ctx.createGain();
  shape(g, o.t0, o.peak, o.attack, o.decay);

  src.connect(filter);
  filter.connect(g);
  g.connect(o.dest);
  src.start(o.t0, offset);
  trackVoice(src, o.t0 + o.attack + o.decay + 0.05);
}

/* ── Recepti učinkov ─────────────────────────────────────────────────────
   Vsak < 250 ms, razen 'dig'. Vsi imajo nizko telo (maso) in mehak rep. */

const RECIPES = {
  /** Leseni klik z drobnim trebuhom. ~110 ms. */
  tap(t0, dest, wobble) {
    tone({ type: 'sine', freq: 168 * wobble, to: 124 * wobble, t0, attack: 0.003, decay: 0.088, peak: 0.5, dest, lowpass: 900 });
    tone({ type: 'triangle', freq: 524 * wobble, t0, attack: 0.002, decay: 0.055, peak: 0.055, dest, lowpass: 2600 });
    noise({ t0, attack: 0.003, decay: 0.042, peak: 0.15, dest, type: 'bandpass', freq: 1500 * wobble, q: 1.2 });
  },

  /** Kamen se usede v ležišče. ~200 ms. Prizvok je HARMONIK telesa, ne melodija. */
  confirm(t0, dest, wobble) {
    const f = 104 * wobble;
    tone({ type: 'sine', freq: f, to: f * 0.76, t0, attack: 0.005, decay: 0.185, peak: 0.55, dest, lowpass: 700 });
    tone({ type: 'triangle', freq: f * 3, t0, attack: 0.004, decay: 0.145, peak: 0.085, dest, lowpass: 2200 });
    noise({ t0, attack: 0.006, decay: 0.12, peak: 0.12, dest, type: 'bandpass', freq: 720, to: 380, q: 0.8 });
  },

  /** Predmet se dvigne nazaj — lažje od 'confirm', brez nizkega telesa. ~180 ms. */
  undo(t0, dest, wobble) {
    tone({ type: 'triangle', freq: 332 * wobble, to: 148 * wobble, t0, attack: 0.018, decay: 0.165, peak: 0.32, dest, lowpass: 1200 });
    noise({ t0, attack: 0.04, decay: 0.115, peak: 0.09, dest, type: 'highpass', freq: 780, q: 0.7 });
  },

  /** Zaprtje škatle: nizka osnova + oktava. Miren, brez vzpona. ~240 ms. */
  roundEnd(t0, dest) {
    tone({ type: 'sine', freq: 118, t0, attack: 0.022, decay: 0.215, peak: 0.5, dest, lowpass: 620 });
    tone({ type: 'sine', freq: 236, t0, attack: 0.026, decay: 0.185, peak: 0.17, dest, lowpass: 1400 });
    tone({ type: 'sine', freq: 354, t0, attack: 0.03, decay: 0.14, peak: 0.045, dest, lowpass: 2400 });
    noise({ t0, attack: 0.03, decay: 0.2, peak: 0.05, dest, type: 'lowpass', freq: 900, q: 0.5 });
  },

  /** Krtačenje po pesku in kamnu — edini daljši učinek. ~430 ms. */
  dig(t0, dest) {
    noise({ t0, attack: 0.09, decay: 0.33, peak: 0.2, dest, type: 'bandpass', freq: 520, mid: 1900, to: 780, q: 0.85 });
    noise({ t0: t0 + 0.03, attack: 0.11, decay: 0.29, peak: 0.045, dest, type: 'highpass', freq: 3000, q: 0.5 });
    tone({ type: 'sine', freq: 58, t0, attack: 0.04, decay: 0.36, peak: 0.22, dest, lowpass: 140 });
    // Drobni kamenčki, ki odskočijo.
    for (const [at, f] of [[0.12, 2400], [0.21, 3100], [0.33, 1900]]) {
      noise({ t0: t0 + at, attack: 0.002, decay: 0.028, peak: 0.05, dest, type: 'bandpass', freq: f, q: 2.4 });
    }
  }
};

/**
 * Predvajaj učinek. Tiho in brez napake, če zvok ni na voljo ali je izklopljen.
 * @param {'tap'|'confirm'|'undo'|'roundEnd'|'dig'} name
 */
export function sfx(name) {
  const recipe = RECIPES[name];
  if (!recipe) return;
  if (!sound().effects) return;
  if (!running()) {
    // Ni odklenjeno: ne poskušaj — resume() zunaj geste na iOS itak ne uspe.
    ensureContext();
    return;
  }
  if (liveVoices > SFX_MAX_VOICES) return;

  const now = ctx.currentTime;
  const prev = lastPlayed.get(name) || 0;
  if (now - prev < SFX_MIN_GAP) return;
  lastPlayed.set(name, now);

  // Drobno deterministično razglašenje: zaporedni tapi niso strojno enaki.
  const wobble = 0.97 + noiseRng() * 0.06;
  try {
    recipe(now + 0.002, busSfx, wobble);
  } catch (e) {
    console.warn('audio: učinek ni uspel', name, e);
  }
}

/* ══════════════════════════════════════════════════════════════════════════
   Ambient — proceduralen, zapečen v eno brezšivno zanko
   ══════════════════════════════════════════════════════════════════════════

   Zakaj zapečeno v buffer in ne živo razporejanje z oscilatorji:
   razporejanje s setTimeout teče tudi v ozadju, se razsinhronizira ob
   suspendiranem kontekstu in po nepotrebnem greje baterijo. Ena zanka = en
   BufferSource = skoraj nič CPU. Zanka se križno zlije sama vase, da ni šiva. */

/**
 * Skrajšaj zanko na `n - f` in rep zlij v GLAVO (enakomerna moč), nato izenači
 * glasnost.
 *
 * Smer zlivanja je bistvena: na indeksu 0 mora ostati material, ki v izvirniku
 * SLEDI zadnjemu ohranjenemu vzorcu (`data[len]`), sicer je na mestu zanke skok
 * — pri rjavem šumu se sliši kot udarec vsakih osem sekund.
 */
function seamless(data, sampleRate, fadeSec, targetRms) {
  const n = data.length;
  const f = Math.min(Math.floor(sampleRate * fadeSec), Math.floor(n / 3));
  const len = n - f;
  const out = new Float32Array(len);
  out.set(data.subarray(0, len));
  for (let i = 0; i < f; i++) {
    const x = i / f;
    out[i] = out[i] * Math.sqrt(x) + data[len + i] * Math.sqrt(1 - x);
  }

  // Oba ambienta na isto raven: preklop 'camp' ↔ 'museum' ne sme biti skok.
  let sum = 0;
  for (let i = 0; i < len; i++) sum += out[i] * out[i];
  const rms = Math.sqrt(sum / len);
  if (!rms) return out;

  // Vrhove pobere mehka nasičitev, ne skaliranje celote: redek cvrček sicer
  // potisne ves veter pod slišno mejo. Pod ~0.5 je tanh praktično linearen.
  const k = targetRms / rms;
  for (let i = 0; i < len; i++) out[i] = Math.tanh((out[i] * k) / 0.95) * 0.95;
  return out;
}

/** Kratek zvenj okrog dane frekvence (šum × sinus = ozek pas). */
function burst(out, sampleRate, at, dur, freq, amp, rng) {
  const start = Math.floor(at * sampleRate);
  const len = Math.floor(dur * sampleRate);
  if (start < 0 || start + len >= out.length) return;
  for (let i = 0; i < len; i++) {
    const x = i / len;
    const envelope = Math.pow(1 - x, 2.6);
    const carrier = Math.sin((2 * Math.PI * freq * i) / sampleRate);
    out[start + i] += carrier * envelope * amp * (0.55 + rng() * 0.45);
  }
}

/** Nočni tabor: veter, redke cvrčalke, občasno počenje ognja. */
function buildCamp(sampleRate) {
  const rng = mulberry32(0x0ca3f1);
  const n = Math.floor(sampleRate * AMB_SECONDS);
  const out = new Float32Array(n);

  // Veter: rjav šum (integriran beli) + dve zelo počasni nihanji glasnosti.
  let brown = 0;
  for (let i = 0; i < n; i++) {
    brown = brown * 0.986 + (rng() * 2 - 1) * 0.09;
    const t = i / sampleRate;
    const drift = 0.62 + 0.26 * Math.sin(2 * Math.PI * 0.031 * t) + 0.12 * Math.sin(2 * Math.PI * 0.017 * t + 1.3);
    out[i] = brown * 1.4 * drift;
  }

  // Cvrčalke: nekaj dogodkov, vsak je vlak kratkih visokih zvenjev.
  const safeEnd = AMB_SECONDS - 1.1;
  for (let e = 0; e < 13; e++) {
    const at = 0.2 + rng() * (safeEnd - 0.2);
    const pulses = 4 + Math.floor(rng() * 5);
    const rate = 17 + rng() * 7;
    const freq = 4150 + rng() * 700;
    const amp = 0.02 + rng() * 0.016;
    for (let p = 0; p < pulses; p++) {
      burst(out, sampleRate, at + p / rate, 0.016, freq, amp, rng);
    }
  }

  // Ogenj: redki, topli poki nizko v spektru.
  for (let e = 0; e < 9; e++) {
    burst(out, sampleRate, 0.3 + rng() * (safeEnd - 0.3), 0.014, 900 + rng() * 900, 0.05 + rng() * 0.03, rng);
  }

  return seamless(out, sampleRate, 0.7, AMB_RMS);
}

/** Muzej: globok prostor, zrak, zelo redko posedanje konstrukcije. */
function buildMuseum(sampleRate) {
  const rng = mulberry32(0x3a97b2);
  const n = Math.floor(sampleRate * AMB_SECONDS);
  const out = new Float32Array(n);

  let brown = 0;
  let lp = 0;
  for (let i = 0; i < n; i++) {
    const white = rng() * 2 - 1;
    brown = brown * 0.9965 + white * 0.035;
    lp = lp * 0.72 + white * 0.28;
    const t = i / sampleRate;
    const drift = 0.7 + 0.3 * Math.sin(2 * Math.PI * 0.013 * t + 0.6);
    // Nizek prostor + tanek sloj zraka (beli minus nizki = visoki del).
    out[i] = brown * 2.6 * drift + (white - lp) * 0.012;
  }

  const safeEnd = AMB_SECONDS - 1.1;
  for (let e = 0; e < 3; e++) {
    burst(out, sampleRate, 0.8 + rng() * (safeEnd - 0.8), 0.4, 54 + rng() * 14, 0.05, rng);
  }
  // Komaj zaznaven odsev stekla vitrine.
  burst(out, sampleRate, 2.4 + rng() * 2, 0.9, 2100, 0.006, rng);

  return seamless(out, sampleRate, 0.8, AMB_RMS);
}

const AMB_BUILDERS = { camp: buildCamp, museum: buildMuseum };
const AMB_TONE = { camp: 9000, museum: 1500 };

function ambBuffer(name) {
  if (ambBuffers.has(name)) return ambBuffers.get(name);
  const build = AMB_BUILDERS[name];
  if (!build) return null;
  const data = build(ctx.sampleRate);
  const buf = ctx.createBuffer(1, data.length, ctx.sampleRate);
  buf.copyToChannel(data, 0);
  ambBuffers.set(name, buf);
  return buf;
}

function stopAmbNode(node, fade) {
  if (!node) return;
  const now = ctx.currentTime;
  try {
    node.gain.gain.cancelScheduledValues(now);
    node.gain.gain.setValueAtTime(Math.max(0.0001, node.gain.gain.value), now);
    node.gain.gain.linearRampToValueAtTime(0, now + fade);
    node.src.stop(now + fade + 0.05);
    if (node.lfo) node.lfo.stop(now + fade + 0.05);
  } catch { /* že ustavljen */ }
}

function startAmbNode(name) {
  const buf = ambBuffer(name);
  if (!buf) return null;

  const src = ctx.createBufferSource();
  src.buffer = buf;
  src.loop = true;

  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = AMB_TONE[name] || 8000;
  filter.Q.value = 0.4;

  const gain = ctx.createGain();
  const now = ctx.currentTime;
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(1, now + AMB_FADE_IN);

  // Zelo počasno dihanje glasnosti, da zanka ni statična.
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 0.031;
  const lfoGain = ctx.createGain();
  lfoGain.gain.value = 0.13;
  lfo.connect(lfoGain);
  lfoGain.connect(gain.gain);
  lfo.start(now);

  src.connect(filter);
  filter.connect(gain);
  gain.connect(busAmb);
  src.start(now, noiseRng() * buf.duration);

  return { src, gain, filter, lfo, lfoGain, name };
}

function applyAmbBus() {
  if (!busAmb) return;
  const target = ambNode && sound().ambient ? BUS_GAIN.ambient * (1 - duckDepth * (1 - DUCK_FACTOR)) : 0;
  const now = ctx.currentTime;
  busAmb.gain.cancelScheduledValues(now);
  busAmb.gain.setValueAtTime(busAmb.gain.value, now);
  busAmb.gain.linearRampToValueAtTime(target, now + (duckDepth ? DUCK_DOWN : DUCK_UP));
}

/**
 * Ambient je IZKLOPLJEN.
 *
 * Zanka šuma je v testiranju motila: na majhnem zvočniku telefona ne bere kot
 * "nočni tabor", ampak kot pokvarjen zvočnik, in med učenjem odvrača pozornost.
 * Zdaj je zvok samo tam, kjer nekaj pomeni — odziv na dotik in govor.
 *
 * Funkcija ostaja v pogodbi (§7), da klici scen ne popokajo; vsak klic samo
 * poskrbi, da nič ne igra.
 *
 * @param {'camp'|'museum'|null} _name  ohranjeno zaradi pogodbe; se ne upošteva
 */
export function ambient(_name) {
  ambName = null;
  ambSuspended = false;
  if (running()) syncAmbient();
}

function syncAmbient() {
  if (!running()) return;
  const wanted = null; // glej ambient(): ambient je namerno izklopljen

  if (ambNode && ambNode.name === wanted) {
    applyAmbBus();
    return;
  }
  if (ambNode) {
    stopAmbNode(ambNode, AMB_FADE_OUT);
    ambNode = null;
  }
  if (wanted) ambNode = startAmbNode(wanted);
  applyAmbBus();
}

function restoreAmbient() {
  ambSuspended = false;
  syncAmbient();
}

/**
 * Umik ambienta med govorom. Dodatek k pogodbi §7 (uporablja ga tts.js).
 * @param {boolean} active
 */
export function duck(active) {
  duckDepth = active ? 1 : 0;
  if (running()) applyAmbBus();
}

/* ══════════════════════════════════════════════════════════════════════════
   Govorni paket
   ══════════════════════════════════════════════════════════════════════════ */

/** Ključ → ime datoteke. ISTA pretvorba je v tools/make-voice-pack.sh. */
function slug(key) {
  return String(key).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

function readManifest(json) {
  manifest = null;
  voiceKeys.sl.clear();
  voiceKeys.en.clear();
  if (!json || typeof json !== 'object') return;
  const langs = json.langs && typeof json.langs === 'object' ? json.langs : {};
  manifest = { ext: typeof json.ext === 'string' ? json.ext : 'm4a' };
  for (const code of ['sl', 'en']) {
    const list = Array.isArray(langs[code]) ? langs[code] : Array.isArray(langs[code]?.keys) ? langs[code].keys : [];
    for (const k of list) voiceKeys[code].add(slug(k));
  }
}

/**
 * Manifest se naloži ENKRAT, ob uvozu modula. Če ga ni (paket še ni zgeneriran),
 * ostane `manifest = null` in cel govorni kanal je tiho — aplikacija to preživi.
 */
function loadManifest() {
  if (manifestPromise) return manifestPromise;
  // `no-cache` (preveri pri strežniku), NE `force-cache`: ko paketa še ni bilo,
  // se v predpomnilnik zapiše 404 in `force-cache` ga vrača tudi potem, ko paket
  // obstaja — govor bi ostal trajno tiho. Manifest je 4 KB, offline pokrije SW.
  manifestPromise = fetch(MANIFEST_URL, { cache: 'no-cache' })
    .then((r) => (r.ok ? r.json() : null))
    .then((json) => {
      readManifest(json);
      return manifest;
    })
    .catch(() => {
      manifest = null;
      return null;
    });
  return manifestPromise;
}

loadManifest();

/** Promise, ki se izpolni, ko je manifest znan (ali dokazano ga ni). Dodatek k §7. */
export function voicePackReady() {
  return loadManifest();
}

/**
 * Ali obstaja posnetek za ključ v trenutnem jeziku.
 * Vrne `false` tudi, kadar je govorni kanal izklopljen — generator naloge, ki
 * jo je mogoče rešiti SAMO s poslušanjem, je takrat ne sme ustvariti.
 */
export function hasVoice(key) {
  if (!key || !manifest) return false;
  if (!sound().voice) return false;
  const code = store.lang() === 'en' ? 'en' : 'sl';
  return voiceKeys[code].has(slug(key));
}

function cachePut(id, buf) {
  voiceCache.set(id, buf);
  while (voiceCache.size > VOICE_CACHE_MAX) {
    const oldest = voiceCache.keys().next().value;
    voiceCache.delete(oldest);
  }
}

function loadClip(code, key) {
  const id = `${code}/${slug(key)}`;
  if (voiceCache.has(id)) {
    const buf = voiceCache.get(id);
    voiceCache.delete(id);   // osveži mesto v LRU
    voiceCache.set(id, buf);
    return Promise.resolve(buf);
  }
  if (voiceLoading.has(id)) return voiceLoading.get(id);

  const url = new URL(`${code}/${slug(key)}.${manifest.ext}`, AUDIO_BASE);
  const p = fetch(url, { cache: 'force-cache' })
    .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error('HTTP ' + r.status))))
    .then((bytes) => ctx.decodeAudioData(bytes))
    .then((buf) => {
      cachePut(id, buf);
      return buf;
    })
    .catch((e) => {
      console.warn('audio: posnetka ni bilo mogoče naložiti', id, e && e.message);
      return null;
    })
    .finally(() => {
      voiceLoading.delete(id);
    });

  voiceLoading.set(id, p);
  return p;
}

/** Predhodno naloži posnetke (npr. za naslednjo nalogo). Dodatek k §7. */
export function preload(keys) {
  if (!manifest || !running()) return Promise.resolve();
  const code = store.lang() === 'en' ? 'en' : 'sl';
  const list = (Array.isArray(keys) ? keys : [keys]).filter((k) => k && voiceKeys[code].has(slug(k)));
  return Promise.all(list.map((k) => loadClip(code, k))).then(() => undefined);
}

function endCurrentSay() {
  if (!currentSay) return;
  const done = currentSay;
  currentSay = null;
  try { done.src.onended = null; done.src.stop(); } catch { /* že končan */ }
  try { done.src.disconnect(); } catch { /* že odklopljen */ }
  duck(false);
  done.resolve(false);
}

/**
 * Predvajaj posnetek iz govornega paketa.
 * Vrnjeni Promise se IZPOLNI (nikoli ne zavrne): `true` = posnetek je odigral
 * do konca, `false` = ni ga bilo, kanal je izklopljen ali ga je prekinil nov klic.
 * Hkrati govori največ en posnetek — nov klic tiho prekine prejšnjega.
 * @param {string} key
 * @returns {Promise<boolean>}
 */
export function say(key) {
  endCurrentSay();
  if (!key || !manifest || !sound().voice) return Promise.resolve(false);
  const c = ensureContext();
  if (!c) return Promise.resolve(false);

  const code = store.lang() === 'en' ? 'en' : 'sl';
  if (!voiceKeys[code].has(slug(key))) return Promise.resolve(false);
  if (!running()) {
    unlock();
    if (!running()) return Promise.resolve(false);
  }

  return loadClip(code, key).then(
    (buf) =>
      new Promise((resolve) => {
        if (!buf || !running() || !sound().voice) {
          resolve(false);
          return;
        }
        endCurrentSay();
        const src = ctx.createBufferSource();
        src.buffer = buf;
        src.connect(busVoice);
        const entry = { src, key, resolve };
        src.onended = () => {
          if (currentSay !== entry) return;
          currentSay = null;
          duck(false);
          try { src.disconnect(); } catch { /* že odklopljen */ }
          resolve(true);
        };
        currentSay = entry;
        duck(true);
        src.start();
      })
  );
}

/* ══════════════════════════════════════════════════════════════════════════
   Ozadje / vrnitev
   ══════════════════════════════════════════════════════════════════════════ */

function onHidden() {
  endCurrentSay();
  if (ambNode) {
    stopAmbNode(ambNode, 0.2);
    ambNode = null;
  }
  if (ambName) ambSuspended = true;
  // Konteksta ne suspendiramo sami: iOS to naredi in ga bo unlock() prebudil.
}

function onVisible() {
  if (!ctx) return;
  if (ctx.state === 'running') {
    if (ambSuspended) restoreAmbient();
    return;
  }
  // Safari 16+ pogosto dovoli resume tudi tu; sicer počakamo na prvi dotik.
  const p = ctx.resume();
  if (p && typeof p.then === 'function') {
    p.then(() => {
      if (ambSuspended) restoreAmbient();
    }).catch(() => { /* naslednji pointerdown */ });
  }
}

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') onHidden();
  else onVisible();
});
window.addEventListener('pagehide', onHidden);

/**
 * Diagnostika za starševski kotiček. Dodatek k §7.
 * @returns {{ready:boolean, state:string, pack:boolean, keys:number, ambient:string|null}}
 */
export function state() {
  const code = store.lang() === 'en' ? 'en' : 'sl';
  return {
    ready: running(),
    state: ctx ? ctx.state : 'none',
    pack: !!manifest,
    keys: manifest ? voiceKeys[code].size : 0,
    ambient: ambNode ? ambNode.name : null
  };
}
