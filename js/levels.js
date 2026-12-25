import { BALANCE } from './balance.js';

// '.' — клетка, '#' — дыра, '1' и '2' — слои льда под камнем.
const MAPS = {
  patch: ['........', '........', '..1111..', '..1111..', '..1111..', '..1111..', '........', '........'],
  corners: ['#......#', '........', '........', '........', '........', '........', '........', '#......#'],
  floor: ['........', '........', '........', '........', '........', '........', '11111111', '11111111'],
  tree: ['...11...', '...11...', '..1111..', '..1111..', '.111111.', '.111111.', '11111111', '...22...'],
  window: ['........', '.11..11.', '.11..11.', '........', '........', '.11..11.', '.11..11.', '........'],
  donut: ['........', '........', '..1111..', '..1##1..', '..1##1..', '..1111..', '........', '........'],
  diamond: ['##....##', '#......#', '...11...', '..1221..', '..1221..', '...11...', '#......#', '##....##'],
  snowflake: ['1..11..1', '.1.11.1.', '..1111..', '11122111', '11122111', '..1111..', '.1.11.1.', '1..11..1'],
  hourglass: ['11111111', '.111111.', '#.1111.#', '##.22.##', '##.22.##', '#.1111.#', '.111111.', '11111111'],
  frame: ['11111111', '1......1', '1......1', '1......1', '1......1', '1......1', '1......1', '11111111'],
  house: ['##.11.##', '#.1111.#', '.111111.', '11111111', '1.2..2.1', '1.2..2.1', '1......1', '11111111'],
  stripes: ['........', '22222222', '........', '........', '22222222', '........', '........', '22222222'],
  gate: ['........', '........', '..#..#..', '..#11#..', '..#11#..', '..#11#..', '........', '11111111'],
  star: ['...22...', '...22...', '.222222.', '22222222', '.222222.', '..2222..', '.22..22.', '.2....2.'],
};

const ice = () => ({ type: 'ice' });
const take = (color, n) => ({ type: 'color', color, n });
const score = (n) => ({ type: 'score', n });

// Камни: 0 шар, 1 ёлка, 2 льдинка, 3 звезда, 4 подарок, 5 леденец.
const five = [0, 1, 2, 3, 4];
const all = [0, 1, 2, 3, 4, 5];

const DAYS = [
  { colors: five, goals: [take(0, 15)], tip: 'Поменяйте соседние камни, чтобы собрать три одинаковых в ряд' },
  { colors: five, goals: [take(1, 18), take(3, 18)], tip: 'Четыре в ряд дают ракету: она сметает целую линию' },
  { colors: five, goals: [ice()], map: 'patch', tip: 'Соберите камни на льду, чтобы растопить его' },
  { colors: five, goals: [score(3500)], tip: 'Фигура уголком или буквой Т даёт хлопушку: взрыв 3 на 3' },
  { colors: five, goals: [take(4, 28), take(2, 28)], map: 'corners', tip: 'Пять в ряд дают снежный шар: он убирает все камни одного вида' },
  { colors: five, goals: [ice()], map: 'floor' },
  { colors: five, goals: [take(1, 40)], tip: 'Два особых камня можно обменять друг с другом' },
  { colors: five, goals: [ice(), take(3, 20)], map: 'window' },
  { colors: all, goals: [take(5, 24)], tip: 'Новый камень: леденец' },
  { colors: all, goals: [ice()], map: 'donut' },
  { colors: five, goals: [score(7000)], map: 'corners' },
  { colors: all, goals: [take(0, 22), take(2, 22), take(5, 22)] },
  { colors: five, goals: [ice()], map: 'tree', tip: 'Тёмный лёд тает за два раза' },
  { colors: all, goals: [ice(), take(4, 20)], map: 'patch' },
  { colors: five, goals: [ice()], map: 'diamond' },
  { colors: all, goals: [score(4500)] },
  { colors: five, goals: [ice(), take(1, 35)], map: 'frame' },
  { colors: all, goals: [take(3, 28), take(0, 28)], map: 'corners' },
  { colors: five, goals: [ice()], map: 'hourglass' },
  { colors: all, goals: [ice()], map: 'window' },
  { colors: five, goals: [take(0, 35), take(1, 35), take(2, 35)] },
  { colors: five, goals: [ice()], map: 'snowflake' },
  { colors: all, goals: [ice(), take(5, 25)], map: 'donut' },
  { colors: five, goals: [ice()], map: 'stripes' },
  { colors: five, goals: [ice(), take(4, 40)], map: 'house' },
  { colors: all, goals: [take(1, 40), take(5, 40)] },
  { colors: five, goals: [ice(), score(7000)], map: 'gate' },
  { colors: all, goals: [ice()], map: 'diamond' },
  { colors: five, goals: [ice(), take(0, 45)], map: 'snowflake' },
  { colors: five, goals: [ice(), take(2, 45)], map: 'frame' },
  { colors: five, goals: [ice(), take(3, 50)], map: 'star', tip: 'Последний лист календаря!' },
];

export const LEVELS = DAYS.map(({ map, ...day }, k) => ({
  ...day,
  layout: map ? MAPS[map] : undefined,
  moves: BALANCE[k]?.[0] ?? 30,
  stars: BALANCE[k]?.slice(1) ?? [Infinity, Infinity],
}));
