import test from 'node:test';
import assert from 'node:assert/strict';
import { Game, CELLS, SIZE } from '../js/engine.js';
import { LEVELS } from '../js/levels.js';
import { play, seeded } from '../tools/bot.mjs';

const level = (extra = {}) => ({ colors: [0, 1, 2, 3, 4], goals: [{ type: 'score', n: 1e9 }], moves: 20, ...extra });

/** Поле без совпадений и ходов: цвета 10..., затем нужные клетки. */
function setup(cells, extra) {
  const g = new Game(level(extra), seeded(1));
  for (let i = 0; i < CELLS; i++) g.board[i] = g.piece(10 + ((i % SIZE) + 3 * Math.floor(i / SIZE)) % 7);
  for (const [i, color, kind] of cells) g.board[i] = g.piece(color, kind);
  return g;
}
const first = (steps) => steps.find((s) => s.type === 'clear');

test('стартовое поле: нет готовых линий, есть ход', () => {
  LEVELS.forEach((l, k) => {
    for (let s = 0; s < 20; s++) {
      const g = new Game(l, seeded(k * 100 + s));
      assert.equal(g.runs().length, 0);
      assert.ok(g.findMove());
    }
  });
});

test('пустой обмен и обмен через клетку отклоняются без траты хода', () => {
  const g = setup([]);
  const before = [...g.board];
  assert.equal(g.swap(0, 1), null);
  assert.equal(g.swap(0, 2), null);
  assert.equal(g.swap(7, 8), null); // соседние номера, но разные ряды
  assert.deepEqual(g.board, before);
  assert.equal(g.moves, 20);
});

test('три в ряд убираются, ход тратится, поле заполняется', () => {
  const g = setup([[0, 1], [1, 1], [10, 1]]);
  const step = first(g.swap(2, 10));
  assert.deepEqual(step.cleared.map((c) => c.i).sort(), [0, 1, 2]);
  assert.equal(g.moves, 19);
  assert.ok(g.board.every(Boolean));
});

test('особые камни: 4 в ряд, уголок, 5 в ряд', () => {
  const four = first(setup([[0, 1], [1, 1], [10, 1], [3, 1]]).swap(10, 2));
  assert.equal(four.afterClear[2].kind, 'col');
  const corner = first(setup([[0, 1], [1, 1], [3, 1], [10, 1], [18, 1]]).swap(3, 2));
  assert.equal(corner.afterClear[2].kind, 'bomb');
  const five = first(setup([[0, 1], [1, 1], [10, 1], [3, 1], [4, 1]]).swap(10, 2));
  assert.equal(five.afterClear[2].kind, 'star');
  assert.equal(five.afterClear[2].color, -1);
});

test('ракета сметает ряд и запускает задетую ракету', () => {
  const g = setup([[0, 1, 'row'], [1, 1], [10, 1], [5, 2, 'col']]);
  const cells = new Set(first(g.swap(10, 2)).cleared.map((c) => c.i));
  for (let k = 0; k < SIZE; k++) {
    assert.ok(cells.has(k));
    assert.ok(cells.has(k * SIZE + 5));
  }
});

test('комбинации особых камней', () => {
  const size = (a, b) => first(setup([[27, 1, a], [28, 2, b]]).swap(27, 28)).cleared.length;
  assert.equal(size('row', 'col'), 15);
  assert.equal(size('bomb', 'bomb'), 25);
  assert.equal(size('row', 'bomb'), 39);
  assert.equal(size('star', 'star'), 64);
  const g = setup([[27, -1, 'star'], [28, 2], [0, 2], [63, 2]]);
  assert.deepEqual(first(g.swap(27, 28)).cleared.map((c) => c.i).sort((a, b) => a - b), [0, 27, 28, 63]);
});

test('снежный шар с ракетой превращает камни цвета в ракеты', () => {
  const g = setup([[27, -1, 'star'], [28, 2, 'row'], [0, 2], [63, 2]]);
  const steps = g.swap(27, 28);
  assert.equal(steps[0].type, 'morph');
  assert.notEqual(steps[0].board[0].kind, 'gem');
  assert.ok(first(steps).cleared.length > 8);
});

test('лёд тает по слою за раз', () => {
  const layout = ['221.....', ...Array(7).fill('........')];
  const g = setup([[0, 1], [1, 1], [10, 1]], { layout });
  assert.deepEqual(first(g.swap(2, 10)).ice.slice(0, 3), [1, 1, 0]);
});

test('тупик распознаётся и перемешивается', () => {
  const g = setup([]);
  assert.equal(g.findMove(), null);
  g.shuffle();
  assert.ok(g.findMove());
  assert.equal(g.runs().length, 0);
});

test('после конца игры ходы не принимаются', () => {
  const g = setup([[0, 1], [1, 1], [10, 1]], { moves: 1 });
  g.swap(2, 10);
  assert.equal(g.status, 'lost');
  assert.equal(g.swap(...(g.findMove() ?? [0, 1])), null);
  assert.equal(g.hammer(0), null);
});

test('каждый уровень проходим, но не гарантирован', () => {
  LEVELS.forEach((l, k) => {
    const wins = Array.from({ length: 24 }, (_, s) => play(l, 777000 + k * 100 + s)).filter((r) => r.won).length;
    assert.ok(wins >= 10, `уровень ${k + 1}: ${wins} из 24`);
  });
});
