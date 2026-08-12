/**
 * Nagrada: izkop fosila po odlični rundi.
 *
 * Pravila (CONTRACTS §9):
 *  - Žreb BREZ vračanja: kandidat je samo ZAKLENJEN dinozaver. Ko je enkrat v zbirki,
 *    ne more biti več izžreban — zato se zbirka nikoli ne ponavlja.
 *  - Rahla pristranskost proti dinozavrom, katerih dejstva se navezujejo na otrokove
 *    šibke buckete: nagrada tiho pripelje vsebino, ki jo otrok potrebuje.
 *  - Nagrada se zapiše (store.grantDino) PRED slovesnostjo. Če app umre sredi
 *    slovesnosti, jo main.js ob naslednjem zagonu predvaja iz pendingCeremony.
 *
 * Javni vmesnik:
 *   unlockFossil(modeId) -> dinoId|null
 *   replayPendingCeremony() -> {dinoId, mode, modeId, at, dino, replay}|null
 *   getDino(id), catalog(), lockedDinos(), injectCatalog(list)
 *
 * Katalog `../content/dinos.js` piše drug agent. Datoteke še ni nujno na disku,
 * zato je uvoz dinamičen in zavarovan — modul mora delovati tudi brez nje.
 */

import * as store from './store.js';
import { mulberry32, freshSeed, weighted } from './rng.js';

/** Osnovna utež kandidata. */
const BASE_WEIGHT = 1;
/** Prispevek enega ujemanja s šibkim bucketom. */
const MATCH_BONUS = 0.35;
/** Zgornja meja pristranskosti — nagrada ostane žreb, ne razpored. */
const MAX_BONUS = 0.7;

let CATALOG = [];

try {
  const mod = await import('../content/dinos.js');
  CATALOG = normalize(mod && mod.DINOS);
} catch (e) {
  // Katalog še ni napisan: nagrade ni, igra pa mora teči naprej.
  console.warn('reward: katalog dinozavrov ni na voljo', e && e.message ? e.message : e);
}

function normalize(list) {
  if (!Array.isArray(list)) return [];
  return list.filter((d) => d && typeof d.id === 'string' && d.id.length > 0);
}

/** Vstavi katalog ročno — uporabljajo dev strani (dev/engine-tests.html). */
export function injectCatalog(list) {
  CATALOG = normalize(list);
  return CATALOG.length;
}

export function catalog() {
  return CATALOG.slice();
}

export function getDino(id) {
  return CATALOG.find((d) => d.id === id) || null;
}

export function lockedDinos() {
  return CATALOG.filter((d) => !store.isUnlocked(d.id));
}

/**
 * Iz katerih bucketov "govori" ta dinozaver. Katalog sme povezavo zapisati na več
 * načinov (buckets, tags, facts[].bucket) — beremo vse, kar prepoznamo.
 */
function dinoBuckets(dino) {
  const out = [];
  const push = (v) => {
    if (typeof v === 'string' && v) out.push(v);
  };
  if (Array.isArray(dino.buckets)) dino.buckets.forEach(push);
  if (Array.isArray(dino.tags)) dino.tags.forEach(push);
  if (Array.isArray(dino.facts)) {
    dino.facts.forEach((f) => {
      if (!f) return;
      push(f.bucket);
      if (Array.isArray(f.buckets)) f.buckets.forEach(push);
    });
  }
  return out;
}

/** Ujemanje je družinsko: 'add20:cross' se ujema z 'add20' in obratno. */
function related(weakKey, tag) {
  if (weakKey === tag) return true;
  return weakKey.startsWith(`${tag}:`) || tag.startsWith(`${weakKey}:`);
}

function biasWeight(dino, weakList) {
  if (!weakList.length) return BASE_WEIGHT;
  const tags = dinoBuckets(dino);
  if (!tags.length) return BASE_WEIGHT;
  let hits = 0;
  for (const w of weakList) {
    if (tags.some((t) => related(w, t))) hits++;
  }
  return BASE_WEIGHT + Math.min(MAX_BONUS, hits * MATCH_BONUS);
}

/**
 * Odkleni en fosil. Vrne ID dinozavra ali null, če je zbirka že polna
 * (oz. katalog ni na voljo).
 */
export function unlockFossil(modeId) {
  const locked = lockedDinos();
  if (!locked.length) return null;

  const weakList = store.weakBuckets('');
  const rng = mulberry32(freshSeed());
  const chosen = weighted(
    rng,
    locked.map((d) => ({ item: d, weight: biasWeight(d, weakList) }))
  );
  const dino = chosen || locked[0];

  // Zapis PRED slovesnostjo — kartica ne sme izginiti, če app umre med animacijo.
  store.grantDino(dino.id, modeId);
  return dino.id;
}

/**
 * Podatki za sceno slovesnosti ob zagonu. Zapisa NE počisti —
 * to naredi scena (store.clearCeremony()), ko je slovesnost odigrana.
 */
export function replayPendingCeremony() {
  const p = store.pendingCeremony();
  if (!p || !p.dinoId) return null;
  return {
    dinoId: p.dinoId,
    mode: p.mode || null,
    modeId: p.mode || null,
    at: p.at || 0,
    dino: getDino(p.dinoId),
    replay: true
  };
}
