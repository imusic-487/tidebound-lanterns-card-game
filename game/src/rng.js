// Seeded randomness: every duel is reproducible from its seed number.
// The same seed always deals the same decks, so a screenshot, a bug report
// and a rematch can all point at exactly the same game.

/** Create a mulberry32 generator from any integer seed. */
export function makeRng(seed) {
  let state = (seed >>> 0) || 0x9e3779b9;
  return function nextRandom() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Shuffle a copy of `items` in place order determined by `rng`. */
export function shuffled(items, rng) {
  const out = items.slice();
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = out[i];
    out[i] = out[j];
    out[j] = tmp;
  }
  return out;
}

/** Pick one element of a non-empty list using `rng`. */
export function pickOne(items, rng) {
  return items[Math.floor(rng() * items.length)];
}

/** Integer in [low, high] inclusive, drawn from `rng`. */
export function randomInt(rng, low, high) {
  return low + Math.floor(rng() * (high - low + 1));
}
