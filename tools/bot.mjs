import { Game } from '../js/engine.js';

export function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Играет как внимательный человек: смотрит на один ход вперёд, иногда зевает. */
export function play(level, seed) {
  const rng = seeded(seed);
  const game = new Game(level, rng);
  const total = game.remaining().map((n) => Math.max(1, n));
  let used = 0;
  while (game.status === 'playing') {
    const options = game.validMoves();
    let best = options[Math.floor(rng() * options.length)];
    if (rng() > 0.2) {
      let top = -Infinity;
      for (const move of options) {
        const g = game.clone(seeded(seed * 31 + used));
        const first = g.swap(...move).find((s) => s.type === 'clear');
        const left = first.remaining.reduce((sum, n, k) => sum + n / total[k], 0);
        const value = -left * 100 + first.cleared.length * 0.2 + first.created.length * 2 + rng() * 0.5;
        if (value > top) { top = value; best = move; }
      }
    }
    game.swap(...best);
    used++;
  }
  const won = game.status === 'won';
  if (won) game.finale();
  return { won, used, score: game.score };
}
