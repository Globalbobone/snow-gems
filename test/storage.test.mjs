import test from 'node:test';
import assert from 'node:assert/strict';
import { sanitize, emptyProgress, loadProgress, saveProgress, recordWin } from '../js/storage.js';

test('битые данные дают чистый прогресс', () => {
  for (const raw of [null, 5, 'x', [], undefined]) assert.deepEqual(sanitize(raw, 31), emptyProgress());
  assert.deepEqual(loadProgress(31, { getItem: () => '{oops' }), emptyProgress());
  assert.deepEqual(loadProgress(31, { getItem() { throw new Error('denied'); } }), emptyProgress());
});

test('значения вне диапазона и лишние поля отбрасываются', () => {
  const raw = JSON.parse('{"levels":[{"stars":3,"best":500,"x":1},{"stars":9},{"stars":2}],"hammers":-1,"shuffles":"<b>","__proto__":{"bad":1}}');
  const p = sanitize(raw, 31);
  assert.deepEqual(p, { ...emptyProgress(), levels: [{ stars: 3, best: 500 }] });
  assert.equal(p.bad, undefined);
  assert.equal(sanitize({ levels: Array(99).fill({ stars: 1, best: 1 }) }, 31).levels.length, 31);
});

test('сохранение и загрузка', () => {
  let value = null;
  const store = { getItem: () => value, setItem: (_, v) => { value = v; } };
  const p = emptyProgress();
  assert.deepEqual(recordWin(p, 0, 3, 900), { reward: true });
  assert.deepEqual(recordWin(p, 0, 1, 100), { reward: false });
  assert.deepEqual(recordWin(p, 5, 3, 900), { reward: false }); // уровень ещё закрыт
  assert.ok(saveProgress(p, store));
  assert.deepEqual(loadProgress(31, store), p);
  assert.deepEqual(p.levels, [{ stars: 3, best: 900 }]);
  assert.equal(p.hammers, 4);
  assert.equal(saveProgress(p, { setItem() { throw new Error('quota'); } }), false);
});
