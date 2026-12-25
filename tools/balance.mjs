// Подбирает лимит ходов и пороги звёзд по играм бота и пишет js/balance.js.
// Уровни независимы, поэтому считаются в нескольких потоках.
import { writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { LEVELS } from '../js/levels.js';
import { play } from './bot.mjs';

const GAMES = 120;
const quantile = (list, q) => [...list].sort((a, b) => a - b)[Math.min(list.length - 1, Math.floor(list.length * q))];
const round = (n) => Math.round(n / 100) * 100;

function tune(k) {
  const level = LEVELS[k];
  const seeds = Array.from({ length: GAMES }, (_, s) => 1000 * (k + 1) + s);
  const free = seeds.map((s) => play({ ...level, moves: 400 }, s).used);
  const ease = 0.95 - 0.25 * (k / (LEVELS.length - 1)); // от 95% побед бота к 70%
  const slack = Math.round(6 * Math.max(0, 1 - k / 10)); // запас для новичка в первые дни
  const moves = Math.max(12, quantile(free, ease) + 1 + slack);
  const wins = seeds.map((s) => play({ ...level, moves }, s)).filter((r) => r.won);
  const scores = wins.map((r) => r.score);
  return { k, rate: wins.length / GAMES, line: [moves, round(quantile(scores, 0.3)), round(quantile(scores, 0.7))] };
}

if (isMainThread) {
  const threads = Math.max(1, Math.min(4, availableParallelism() - 2));
  const parts = await Promise.all(Array.from({ length: threads }, (_, t) => new Promise((resolve, reject) => {
    const worker = new Worker(new URL(import.meta.url), { workerData: { t, threads } });
    worker.once('message', resolve);
    worker.once('error', reject);
  })));
  const rows = parts.flat().sort((a, b) => a.k - b.k);
  rows.forEach((r) => console.log(`${r.k + 1}\tпобед ${Math.round(r.rate * 100)}%\t${r.line.join('\t')}`));
  writeFileSync(
    new URL('../js/balance.js', import.meta.url),
    `// Создано командой npm run balance: [ходы, очки на 2 звезды, очки на 3 звезды]\nexport const BALANCE = [\n${rows.map((r) => `  [${r.line.join(', ')}],`).join('\n')}\n];\n`,
  );
} else {
  const mine = LEVELS.map((_, k) => k).filter((k) => k % workerData.threads === workerData.t);
  parentPort.postMessage(mine.map(tune));
}
