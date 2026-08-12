/** Seedan RNG (mulberry32). Seed = reproducibilnost napak; tester je star 6 let. */

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function rng() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), 1 | t);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Naključno celo število v [min, max] (obojestransko vključno). */
export function int(rng, min, max) {
  return min + Math.floor(rng() * (max - min + 1));
}

/** Naključen element seznama. */
export function pick(rng, arr) {
  return arr[Math.floor(rng() * arr.length)];
}

/** Fisher–Yates; vrne NOV seznam. */
export function shuffle(rng, arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** n različnih elementov iz seznama (ali manj, če je seznam krajši). */
export function sample(rng, arr, n) {
  return shuffle(rng, arr).slice(0, Math.min(n, arr.length));
}

/** Uteženi izbor: items = [{item, weight}]. */
export function weighted(rng, items) {
  const total = items.reduce((s, x) => s + Math.max(0, x.weight), 0);
  if (total <= 0) return items.length ? items[0].item : undefined;
  let r = rng() * total;
  for (const x of items) {
    r -= Math.max(0, x.weight);
    if (r <= 0) return x.item;
  }
  return items[items.length - 1].item;
}

/** Seed za novo rundo — čas + naključje, a shranjen, da se runda obnovi enako. */
export function freshSeed() {
  return (Date.now() ^ (Math.random() * 0xffffffff)) >>> 0;
}
