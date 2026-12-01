// A tiny seeded random source (mulberry32), so one seed always grows the same
// valley, the same weather and the same wolves — screenshots included.
/** @returns a function that answers a float in [0, 1) from `seed`. */
export function createRandom(seed) {
  let a = seed >>> 0;
  return function random() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Integer in [min, max] from `random`. */
export function randomInt(random, min, max) {
  return min + Math.floor(random() * (max - min + 1));
}

/** One item of `list`, picked by `random`. */
export function randomPick(random, list) {
  return list[Math.floor(random() * list.length)];
}
