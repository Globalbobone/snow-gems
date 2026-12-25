import { Game, SIZE, CELLS, areAdjacent } from './engine.js';
import { LEVELS } from './levels.js';
import { loadProgress, saveProgress, recordWin } from './storage.js';
import { installSprite, icon, gemIcon, GEM_NAMES } from './gems.js';
import { sounds, setSound, unlockSound } from './sound.js';
import { startSnow } from './snow.js';

const $ = (id) => document.getElementById(id);
const wait = (ms) => new Promise((done) => setTimeout(done, ms));
const number = new Intl.NumberFormat('ru-RU');

function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

function plural(n, one, few, many) {
  const form = new Intl.PluralRules('ru').select(n);
  return form === 'one' ? one : form === 'few' ? few : many;
}

installSprite();
const firework = startSnow($('snow'));
const progress = loadProgress(LEVELS.length);
setSound(progress.sound);

let warned = false;
function save() {
  if (saveProgress(progress) || warned) return;
  warned = true;
  $('tip').textContent = 'Браузер не разрешил сохранить прогресс';
}

// ───── Календарь ─────

function starRow(count) {
  const box = el('span', { className: 'star-row' });
  for (let k = 0; k < 3; k++) box.append(icon('icon-star', k < count ? 'star on' : 'star'));
  return box;
}

function countdownText() {
  const now = new Date();
  if (now.getMonth() === 0 && now.getDate() <= 14) return `С Новым, ${now.getFullYear()} годом!`;
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const days = Math.round((new Date(now.getFullYear() + 1, 0, 1) - today) / 864e5);
  return `До Нового года ${days} ${plural(days, 'день', 'дня', 'дней')}`;
}

function showCalendar() {
  state = null;
  $('game').hidden = true;
  $('calendar').hidden = false;
  const done = progress.levels.length;
  $('countdown').textContent = countdownText();
  $('continue').textContent = done === 0 ? 'Начать с 1 декабря'
    : done < LEVELS.length ? `Продолжить: ${done + 1} декабря` : 'Сыграть 31 декабря ещё раз';
  $('days').replaceChildren(...LEVELS.map((_, k) => {
    const result = progress.levels[k];
    const button = el('button', { className: 'day', disabled: k > done });
    button.dataset.level = k;
    button.append(el('span', { className: 'date', textContent: k + 1 }));
    if (result) {
      button.append(starRow(result.stars));
      button.ariaLabel = `${k + 1} декабря, звёзд: ${result.stars} из 3`;
    } else if (k > done) {
      button.append(icon('icon-lock', 'lock'));
      button.ariaLabel = `${k + 1} декабря, закрыто`;
    } else {
      button.classList.add('today');
      button.append(el('span', { className: 'play', textContent: 'играть' }));
      button.ariaLabel = `${k + 1} декабря, играть`;
    }
    return el('li', {}, button);
  }));
  const stars = progress.levels.reduce((sum, l) => sum + l.stars, 0);
  $('total').textContent = `Собрано звёзд: ${stars} из ${LEVELS.length * 3}`;
}

// ───── Игра ─────

let state = null; // { game, index, nodes, ice, busy, selected, cursor, tool, hintTimer }

function openLevel(index, { push = false } = {}) {
  clearTimeout(state?.hintTimer);
  const level = LEVELS[index];
  const game = new Game(level);
  state = { game, index, nodes: new Map(), busy: false, selected: null, cursor: null, tool: null };
  if (push) history.pushState({ playing: true }, '');
  $('calendar').hidden = true;
  $('game').hidden = false;
  scrollTo(0, 0);
  $('title').textContent = `${index + 1} декабря`;
  $('tip').textContent = level.tip ?? '';

  const cells = el('div', { className: 'layer' });
  state.ice = [];
  for (let i = 0; i < CELLS; i++) {
    const cell = el('i', { className: game.open[i] ? `cell ${(i + Math.floor(i / SIZE)) % 2 ? 'odd' : ''}` : 'cell hole' });
    place(cell, i);
    state.ice.push(cell);
    cells.append(cell);
  }
  state.pieces = el('div', { className: 'layer' });
  state.fx = el('div', { className: 'layer fx' });
  $('board').replaceChildren(cells, state.pieces, state.fx);
  $('goals').replaceChildren(...level.goals.map((goal) => {
    const label = goal.type === 'ice' ? 'Растопить лёд' : goal.type === 'score' ? 'Набрать очки' : GEM_NAMES[goal.color];
    const picture = goal.type === 'ice' ? icon('icon-ice', 'gem') : goal.type === 'score' ? icon('icon-star', 'gem') : gemIcon(goal.color);
    return el('li', { title: label, ariaLabel: label }, picture, el('b'));
  }));
  renderIce(game.ice);
  render(game.board, Object.fromEntries(game.board.map((p, i) => p && [p.id, Math.floor(i / SIZE) - SIZE]).filter(Boolean)));
  renderHud(game.score, game.remaining());
  armHint();
}

const place = (node, i, r = Math.floor(i / SIZE)) => {
  node.style.transform = `translate(${(i % SIZE) * 100}%, ${r * 100}%)`;
};

function renderIce(ice) {
  ice.forEach((n, i) => { state.ice[i].dataset.ice = n; });
}

function renderHud(score, remaining) {
  const { game, index } = state;
  $('moves').textContent = game.moves;
  $('moves-word').textContent = plural(game.moves, 'ход', 'хода', 'ходов');
  $('moves').parentElement.classList.toggle('few', game.moves <= 5);
  $('score').textContent = number.format(score);
  // Первая звезда даётся за сами цели, поэтому до их выполнения не горит.
  const complete = remaining.every((n) => n === 0);
  $('stars').replaceChildren(starRow(starsFor(index, score) - (complete ? 0 : 1)));
  [...$('goals').children].forEach((li, k) => {
    li.classList.toggle('done', remaining[k] === 0);
    li.lastChild.textContent = remaining[k] === 0 ? '✓' : number.format(remaining[k]);
  });
  for (const [id, iconId, title, count] of [
    ['hammer', 'icon-hammer', 'Молоток', progress.hammers],
    ['shuffle', 'icon-shuffle', 'Перемешать', progress.shuffles],
  ]) {
    $(id).replaceChildren(icon(iconId), el('span', { textContent: title }), el('b', { textContent: count }));
    $(id).disabled = count === 0;
    if (id === 'hammer') $(id).ariaPressed = String(state.tool === 'hammer');
  }
}

const starsFor = (index, score) => 1 + LEVELS[index].stars.filter((n) => score >= n).length;

/** Приводит камни на экране к состоянию board; spawned — откуда падают новые. */
function render(board, spawned = {}) {
  const alive = new Set();
  const fresh = [];
  board.forEach((p, i) => {
    if (!p) return;
    alive.add(p.id);
    let node = state.nodes.get(p.id);
    if (!node) {
      node = el('div', { className: 'piece' }, gemIcon(p.color, p.kind));
      node.dataset.kind = p.kind;
      if (p.id in spawned) {
        place(node, i, spawned[p.id]);
        fresh.push([node, i]);
      } else {
        node.classList.add('born');
        place(node, i);
      }
      state.nodes.set(p.id, node);
      state.pieces.append(node);
      return;
    }
    if (node.dataset.kind !== p.kind) {
      node.dataset.kind = p.kind;
      node.replaceChildren(gemIcon(p.color, p.kind));
      node.classList.add('born');
    }
    place(node, i);
  });
  if (fresh.length) {
    state.pieces.getBoundingClientRect(); // фиксируем старт до запуска перехода
    fresh.forEach(([node, i]) => place(node, i));
  }
  for (const [id, node] of state.nodes) {
    if (alive.has(id)) continue;
    state.nodes.delete(id);
    node.classList.add('gone');
    setTimeout(() => node.remove(), 260);
  }
}

function addFx(className, i, ms, text = '') {
  const node = el('div', { className: `effect ${className}`, textContent: text });
  node.style.left = `${(i % SIZE) * 12.5}%`;
  node.style.top = `${Math.floor(i / SIZE) * 12.5}%`;
  state.fx.append(node);
  setTimeout(() => node.remove(), ms);
}

const FX = {
  row: ['beam-row'], col: ['beam-col'], cross: ['beam-row', 'beam-col'],
  bigcross: ['beam-row wide', 'beam-col wide'], bomb: ['burst'], bigbomb: ['burst big'],
  all: ['burst huge'], star: ['burst'],
};

async function playSteps(steps) {
  const mine = state;
  for (const step of steps) {
    if (step.type !== 'clear') {
      if (step.type === 'shuffle') $('tip').textContent = 'Перемешиваем камни';
      render(step.board);
      await wait(380);
      if (state !== mine) return false;
      continue;
    }
    for (const fx of step.effects) FX[fx.kind].forEach((name) => addFx(name, fx.i, 450));
    if (step.effects.length) sounds.blast();
    sounds.match(step.cascade);
    renderIce(step.ice);
    render(step.afterClear);
    renderHud(step.score, step.remaining);
    addFx('points', step.cleared[Math.floor(step.cleared.length / 2)].i, 800, `+${step.gained}`);
    await wait(step.effects.length ? 300 : 210);
    if (state !== mine) return false;
    render(step.afterFall, step.spawned);
    await wait(340);
    if (state !== mine) return false;
  }
  return true;
}

async function perform(action) {
  const mine = state;
  if (mine.busy) return;
  mine.busy = true;
  select(null);
  clearHint();
  const steps = await action();
  if (state !== mine) return;
  if (steps) {
    save();
    renderHudMoves();
    if (!(await playSteps(steps))) return;
    if (mine.game.status === 'won') return win();
    if (mine.game.status === 'lost') return lose();
  }
  mine.busy = false;
  armHint();
}

function renderHudMoves() {
  $('moves').textContent = state.game.moves;
  $('moves-word').textContent = plural(state.game.moves, 'ход', 'хода', 'ходов');
}

function trySwap(a, b) {
  const { game } = state;
  if (!game.board[a] || !game.board[b]) return;
  perform(async () => {
    const [na, nb] = [a, b].map((i) => state.nodes.get(game.board[i].id));
    const steps = game.swap(a, b);
    place(na, b);
    place(nb, a);
    const mine = state;
    await wait(170);
    if (!steps && state === mine) {
      sounds.wrong();
      place(na, a);
      place(nb, b);
      await wait(170);
    }
    return steps;
  });
}

function useHammer(i) {
  if (!state.game.board[i] || progress.hammers === 0) return;
  perform(async () => {
    progress.hammers--;
    setTool(null);
    return state.game.hammer(i);
  });
}

function setTool(tool) {
  state.tool = tool;
  $('hammer').ariaPressed = String(tool === 'hammer');
  $('board').classList.toggle('aiming', tool === 'hammer');
  $('tip').textContent = tool === 'hammer' ? 'Выберите камень, который нужно разбить' : '';
}

// ───── Конец уровня ─────

async function win() {
  const mine = state;
  const { game, index } = mine;
  const finale = game.finale();
  // Результат уже известен: сохраняем до анимации, чтобы он не пропал при закрытии вкладки.
  const stars = starsFor(index, game.score);
  const { reward } = recordWin(progress, index, stars, game.score);
  save();
  $('tip').textContent = 'Уровень пройден!';
  sounds.win();
  for (let k = 0; k < 3; k++) setTimeout(firework, k * 250);
  if (!(await playSteps(finale))) return;
  renderHud(game.score, game.remaining());
  await wait(300);
  if (state !== mine) return;
  const last = index === LEVELS.length - 1;
  if (last) for (let k = 0; k < 12; k++) setTimeout(firework, k * 350);
  openDialog(last ? 'С Новым годом!' : `${index + 1} декабря пройдено`, [
    starRow(stars),
    el('p', { className: 'big', textContent: `${number.format(game.score)} ${plural(game.score, 'очко', 'очка', 'очков')}` }),
    el('p', { textContent: `Лучший результат: ${number.format(progress.levels[index].best)}` }),
    ...(reward ? [el('p', { textContent: 'За три звезды: молоток и перемешивание' })] : []),
    ...(last ? [el('p', { textContent: 'Все листы календаря сорваны. Пусть год будет лёгким и сияющим!' })] : []),
  ], [
    last ? ['К календарю', leave] : ['Следующий день', () => openLevel(index + 1)],
    ['Сыграть ещё раз', () => openLevel(index)],
  ], leave);
}

function lose() {
  const { game, index } = state;
  sounds.lose();
  const left = game.remaining();
  const list = el('ul', { className: 'left' }, ...LEVELS[index].goals.flatMap((goal, k) => {
    if (!left[k]) return [];
    const name = goal.type === 'ice' ? 'Лёд' : goal.type === 'score' ? 'Очки' : GEM_NAMES[goal.color];
    return [el('li', { textContent: `${name}: ещё ${number.format(left[k])}` })];
  }));
  openDialog('Ходы закончились', [el('p', { textContent: 'Не хватило совсем немного:' }), list], [
    ['Попробовать ещё раз', () => openLevel(index)],
    ['К календарю', leave],
  ], leave);
}

function openDialog(title, body, actions, onCancel) {
  const dialog = $('dialog');
  const buttons = actions.map(([label, run], k) => {
    const button = el('button', { className: k ? 'secondary' : 'primary', textContent: label });
    button.addEventListener('click', () => { dialog.close(); run(); });
    return button;
  });
  dialog.oncancel = (event) => {
    event.preventDefault();
    dialog.close();
    onCancel();
  };
  dialog.replaceChildren(el('h2', { id: 'dialog-title', textContent: title }), ...body, el('div', { className: 'actions' }, ...buttons));
  dialog.showModal();
}

function showHelp() {
  const line = (picture, text) => el('li', {}, picture, el('span', { textContent: text }));
  openDialog('Как играть', [
    el('p', { textContent: 'Меняйте соседние камни местами: проведите пальцем или коснитесь двух камней по очереди.' }),
    el('ul', { className: 'rules' },
      line(gemIcon(0, 'row'), 'Четыре в ряд: ракета сметает линию'),
      line(gemIcon(1, 'bomb'), 'Уголок или буква Т: хлопушка взрывает 3 на 3'),
      line(gemIcon(0, 'star'), 'Пять в ряд: снежный шар убирает все камни одного вида'),
      line(icon('icon-ice', 'gem'), 'Лёд тает, когда камень над ним исчезает')),
    el('p', { textContent: 'Меняйте особые камни друг с другом: взрыв будет сильнее. Прогресс хранится в этом браузере.' }),
  ], [['Понятно', () => {}]], () => {});
}

const leave = () => (history.state?.playing ? history.back() : showCalendar());

// ───── Подсказка хода ─────

function clearHint() {
  clearTimeout(state?.hintTimer);
  state?.pieces.querySelectorAll('.hint').forEach((n) => n.classList.remove('hint'));
}

function armHint() {
  clearHint();
  const mine = state;
  mine.hintTimer = setTimeout(() => {
    if (state !== mine || mine.busy) return;
    const { game } = mine;
    game.findMove()?.forEach((i) => mine.nodes.get(game.board[i].id)?.classList.add('hint'));
  }, 7000);
}

// ───── Ввод ─────

function select(i) {
  const mark = (cell, on) => {
    const p = cell === null ? null : state.game.board[cell];
    if (p) state.nodes.get(p.id)?.classList.toggle('selected', on);
  };
  state.pieces.querySelectorAll('.selected').forEach((n) => n.classList.remove('selected'));
  state.selected = i;
  mark(i, true);
}

function tap(i) {
  if (state.busy || !state.game.board[i]) return;
  if (state.tool === 'hammer') return useHammer(i);
  if (state.selected === i) return select(null);
  if (state.selected !== null && areAdjacent(state.selected, i)) return trySwap(state.selected, i);
  select(i);
}

let press = null;
const board = $('board');

board.addEventListener('pointerdown', (e) => {
  if (!e.isPrimary || !state || state.busy || e.button !== 0) return;
  const box = board.getBoundingClientRect();
  const c = Math.floor(((e.clientX - box.left) / box.width) * SIZE);
  const r = Math.floor(((e.clientY - box.top) / box.height) * SIZE);
  if (c < 0 || r < 0 || c >= SIZE || r >= SIZE) return;
  press = { r, c, x: e.clientX, y: e.clientY, reach: (box.width / SIZE) * 0.35, id: e.pointerId };
  board.setPointerCapture(e.pointerId);
  setCursor(null);
});

board.addEventListener('pointermove', (e) => {
  if (!press || e.pointerId !== press.id || state?.tool) return;
  const dx = e.clientX - press.x;
  const dy = e.clientY - press.y;
  if (Math.max(Math.abs(dx), Math.abs(dy)) < press.reach) return;
  const horizontal = Math.abs(dx) > Math.abs(dy);
  const r = press.r + (horizontal ? 0 : Math.sign(dy));
  const c = press.c + (horizontal ? Math.sign(dx) : 0);
  const from = press.r * SIZE + press.c;
  press = null;
  if (state && r >= 0 && c >= 0 && r < SIZE && c < SIZE) trySwap(from, r * SIZE + c);
});

board.addEventListener('pointerup', (e) => {
  if (!press || e.pointerId !== press.id) return;
  const i = press.r * SIZE + press.c;
  press = null;
  if (state) tap(i);
});
board.addEventListener('pointercancel', () => { press = null; });

function setCursor(i) {
  if (!state) return;
  state.ice.forEach((cell, k) => cell.classList.toggle('cursor', k === i));
  state.cursor = i;
}

board.addEventListener('keydown', (e) => {
  if (!state) return;
  const step = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0] }[e.key];
  if (step) {
    e.preventDefault();
    const now = state.cursor ?? 27;
    const r = Math.min(SIZE - 1, Math.max(0, Math.floor(now / SIZE) + step[0]));
    const c = Math.min(SIZE - 1, Math.max(0, (now % SIZE) + step[1]));
    setCursor(r * SIZE + c);
  } else if ((e.key === 'Enter' || e.key === ' ') && state.cursor !== null) {
    e.preventDefault();
    tap(state.cursor);
  }
});

function renderSoundButtons() {
  document.querySelectorAll('[data-action=sound]').forEach((b) => {
    b.replaceChildren(icon(progress.sound ? 'icon-soundOn' : 'icon-soundOff'));
    b.ariaPressed = String(progress.sound);
  });
}

const actions = {
  back: leave,
  help: showHelp,
  sound: () => {
    progress.sound = !progress.sound;
    setSound(progress.sound);
    unlockSound();
    save();
    renderSoundButtons();
  },
};
document.querySelectorAll('[data-action]').forEach((b) => b.addEventListener('click', actions[b.dataset.action]));
document.querySelector('[data-action=back]').append(icon('icon-back'));
document.querySelector('[data-action=help]').append(icon('icon-help'));

$('hammer').addEventListener('click', () => {
  if (!state.busy) setTool(state.tool ? null : 'hammer');
});
$('shuffle').addEventListener('click', () => {
  if (state.busy || progress.shuffles === 0) return;
  setTool(null);
  perform(async () => {
    progress.shuffles--;
    renderHud(state.game.score, state.game.remaining());
    return state.game.shuffle();
  });
});
$('continue').addEventListener('click', () =>
  openLevel(Math.min(progress.levels.length, LEVELS.length - 1), { push: true }));
$('days').addEventListener('click', (e) => {
  const button = e.target.closest('.day');
  if (button && !button.disabled) openLevel(Number(button.dataset.level), { push: true });
});

addEventListener('pointerup', unlockSound);
addEventListener('keydown', unlockSound);
addEventListener('popstate', () => {
  if ($('dialog').open) $('dialog').close();
  clearTimeout(state?.hintTimer);
  if (history.state?.playing) {
    // Кнопка «вперёд»: открываем текущий уровень заново.
    openLevel(Math.min(progress.levels.length, LEVELS.length - 1));
  } else {
    showCalendar();
  }
});

history.replaceState(null, '');
renderSoundButtons();
showCalendar();
