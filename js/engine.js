// Чистая логика игры: ни DOM, ни таймеров. Случайность приходит параметром rng.
export const SIZE = 8;
export const CELLS = SIZE * SIZE;

const col = (i) => i % SIZE;
const row = (i) => Math.floor(i / SIZE);
const at = (r, c) => r * SIZE + c;
const inside = (r, c) => r >= 0 && r < SIZE && c >= 0 && c < SIZE;

export const areAdjacent = (a, b) =>
  Math.abs(col(a) - col(b)) + Math.abs(row(a) - row(b)) === 1;

export class Game {
  constructor(level, rng = Math.random) {
    this.level = level;
    this.rng = rng;
    this.nextId = 1;
    this.moves = level.moves;
    this.score = 0;
    this.collected = {};
    this.status = 'playing';
    const layout = (level.layout ?? Array(SIZE).fill('.'.repeat(SIZE))).join('');
    this.open = [...layout].map((ch) => ch !== '#');
    this.ice = [...layout].map((ch) => (ch === '1' ? 1 : ch === '2' ? 2 : 0));
    this.board = Array(CELLS).fill(null);
    this.fillFresh();
  }

  pick(list) {
    return list[Math.floor(this.rng() * list.length)];
  }

  piece(color, kind = 'gem') {
    return { id: this.nextId++, color: kind === 'star' ? -1 : color, kind };
  }

  fillFresh() {
    do {
      for (let i = 0; i < CELLS; i++) {
        this.board[i] = null;
        if (!this.open[i]) continue;
        const same = (r, c, dr, dc) => {
          if (!inside(r + 2 * dr, c + 2 * dc)) return -1;
          const p = this.board[at(r + dr, c + dc)];
          const q = this.board[at(r + 2 * dr, c + 2 * dc)];
          return p && q && p.color === q.color ? p.color : -1;
        };
        const banned = [same(row(i), col(i), 0, -1), same(row(i), col(i), -1, 0)];
        this.board[i] = this.piece(
          this.pick(this.level.colors.filter((c) => !banned.includes(c))),
        );
      }
    } while (!this.findMove());
  }

  /** Сколько осталось по каждой цели (0 — выполнена). */
  remaining() {
    return this.level.goals.map((g) => {
      if (g.type === 'ice') return this.ice.reduce((a, b) => a + b, 0);
      if (g.type === 'score') return Math.max(0, g.n - this.score);
      return Math.max(0, g.n - (this.collected[g.color] ?? 0));
    });
  }

  runs() {
    const found = [];
    for (const horizontal of [true, false]) {
      for (let line = 0; line < SIZE; line++) {
        let run = [];
        let color = -1;
        const flush = () => {
          if (run.length >= 3) found.push({ cells: run, horizontal, color });
        };
        for (let k = 0; k < SIZE; k++) {
          const i = horizontal ? at(line, k) : at(k, line);
          const c = this.board[i]?.color ?? -1;
          if (c >= 0 && c === color) {
            run.push(i);
          } else {
            flush();
            run = c >= 0 ? [i] : [];
            color = c;
          }
        }
        flush();
      }
    }
    return found;
  }

  /** Пересекающиеся линии одного цвета объединяются в одну фигуру. */
  groups() {
    const groups = [];
    for (const run of this.runs()) {
      const touching = groups.filter((g) => run.cells.some((i) => g.cells.has(i)));
      const merged = { color: run.color, cells: new Set(run.cells), runs: [run] };
      for (const g of touching) {
        g.cells.forEach((i) => merged.cells.add(i));
        merged.runs.push(...g.runs);
        groups.splice(groups.indexOf(g), 1);
      }
      groups.push(merged);
    }
    return groups;
  }

  /** Что убрать и какие особые камни создать по текущим совпадениям. */
  matchPlan(swapped = []) {
    const groups = this.groups();
    if (!groups.length) return null;
    const plan = { clear: new Set(), create: [], spent: new Set(), effects: [] };
    for (const g of groups) {
      g.cells.forEach((i) => plan.clear.add(i));
      const longest = g.runs.reduce((a, b) => (b.cells.length > a.cells.length ? b : a));
      const crossed = g.runs.some((r) => r.horizontal) && g.runs.some((r) => !r.horizontal);
      let kind = null;
      if (longest.cells.length >= 5) kind = 'star';
      else if (crossed) kind = 'bomb';
      else if (longest.cells.length === 4) kind = longest.horizontal ? 'col' : 'row';
      if (!kind) continue;
      const cross = [...g.cells].find((i) => g.runs.filter((r) => r.cells.includes(i)).length > 1);
      const spot =
        swapped.find((i) => g.cells.has(i)) ??
        (kind === 'bomb' ? cross : null) ??
        longest.cells[Math.floor(longest.cells.length / 2)];
      plan.create.push({ i: spot, color: g.color, kind });
    }
    return plan;
  }

  area(kind, i) {
    const cells = [];
    for (let j = 0; j < CELLS; j++) {
      if (!this.board[j]) continue;
      const dr = Math.abs(row(j) - row(i));
      const dc = Math.abs(col(j) - col(i));
      if (
        (kind === 'row' && dr === 0) ||
        (kind === 'col' && dc === 0) ||
        (kind === 'bomb' && dr <= 1 && dc <= 1) ||
        (kind === 'cross' && (dr === 0 || dc === 0)) ||
        (kind === 'bigcross' && (dr <= 1 || dc <= 1)) ||
        (kind === 'bigbomb' && dr <= 2 && dc <= 2) ||
        kind === 'all'
      ) {
        cells.push(j);
      }
    }
    return cells;
  }

  cellsOfColor(color) {
    const cells = [];
    this.board.forEach((p, i) => p && p.color === color && cells.push(i));
    return cells;
  }

  /** Обмен двух особых камней (или звезды с любым). Камни уже переставлены. */
  comboPlan(a, b, steps) {
    const pa = this.board[a];
    const pb = this.board[b];
    const spent = new Set([a, b]);
    const plan = (clear, effects) => ({
      clear: new Set([a, b, ...clear]), create: [], spent, effects,
    });
    if (pa.kind === 'star' && pb.kind === 'star') {
      return plan(this.area('all', b), [{ kind: 'all', i: b }]);
    }
    if (pa.kind === 'star' || pb.kind === 'star') {
      const other = pa.kind === 'star' ? pb : pa;
      const starAt = pa.kind === 'star' ? a : b;
      const targets = this.cellsOfColor(other.color);
      if (other.kind !== 'gem') {
        for (const i of targets) {
          if (this.board[i].kind !== 'gem') continue;
          const kind = other.kind === 'bomb' ? 'bomb' : this.pick(['row', 'col']);
          this.board[i] = { ...this.board[i], kind };
        }
        steps.push({ type: 'morph', board: [...this.board] });
        spent.delete(starAt === a ? b : a);
      }
      return plan(targets, [{ kind: 'star', i: starAt, targets }]);
    }
    const bombs = [pa, pb].filter((p) => p.kind === 'bomb').length;
    const kind = ['cross', 'bigcross', 'bigbomb'][bombs];
    return plan(this.area(kind, b), [{ kind, i: b }]);
  }

  applyClear(plan, cascade) {
    const queue = [...plan.clear];
    const clear = new Set(queue);
    const effects = [...plan.effects];
    while (queue.length) {
      const i = queue.shift();
      const p = this.board[i];
      if (!p || p.kind === 'gem' || plan.spent.has(i)) continue;
      let hit;
      if (p.kind === 'star') {
        const colors = [...new Set(this.board.filter((q) => q && q.color >= 0).map((q) => q.color))];
        hit = colors.length ? this.cellsOfColor(this.pick(colors)) : [];
      } else {
        hit = this.area(p.kind, i);
      }
      effects.push({ kind: p.kind, i, targets: hit });
      for (const j of hit) {
        if (!clear.has(j)) {
          clear.add(j);
          queue.push(j);
        }
      }
    }

    let gained = plan.create.length * 50;
    const cleared = [];
    for (const i of clear) {
      const p = this.board[i];
      if (!p) continue;
      cleared.push({ i, id: p.id, color: p.color });
      if (p.color >= 0) this.collected[p.color] = (this.collected[p.color] ?? 0) + 1;
      gained += 10 * Math.min(cascade, 8);
      if (this.ice[i] > 0) {
        this.ice[i]--;
        gained += 20;
      }
      this.board[i] = null;
    }
    for (const c of plan.create) this.board[c.i] = this.piece(c.color, c.kind);
    this.score += gained;

    const step = {
      type: 'clear', cleared, effects, gained, cascade,
      created: plan.create.map((c) => c.i),
      ice: [...this.ice], afterClear: [...this.board],
      score: this.score, remaining: this.remaining(),
    };
    step.spawned = this.fall();
    step.afterFall = [...this.board];
    return step;
  }

  /** Камни падают вниз, пролетая сквозь дыры поля; сверху сыплются новые. */
  fall() {
    const spawned = {};
    for (let c = 0; c < SIZE; c++) {
      const slots = [];
      for (let r = SIZE - 1; r >= 0; r--) if (this.open[at(r, c)]) slots.push(at(r, c));
      const pieces = slots.map((i) => this.board[i]).filter(Boolean);
      const missing = slots.length - pieces.length;
      for (let k = 0; k < missing; k++) {
        const p = this.piece(this.pick(this.level.colors));
        spawned[p.id] = -1 - k;
        pieces.push(p);
      }
      slots.forEach((i, k) => { this.board[i] = pieces[k]; });
    }
    return spawned;
  }

  resolve(plan, steps) {
    let cascade = 1;
    while (plan) {
      steps.push(this.applyClear(plan, cascade++));
      plan = this.matchPlan();
    }
  }

  settle(steps) {
    if (this.status !== 'playing') return;
    if (this.remaining().every((n) => n === 0)) this.status = 'won';
    else if (this.moves <= 0) this.status = 'lost';
    else if (!this.findMove()) this.shuffle(steps);
  }

  swapCells(a, b) {
    [this.board[a], this.board[b]] = [this.board[b], this.board[a]];
  }

  isCombo(a, b) {
    const p = this.board[a];
    const q = this.board[b];
    return p.kind === 'star' || q.kind === 'star' || (p.kind !== 'gem' && q.kind !== 'gem');
  }

  /** Возвращает список шагов для анимации или null, если ход недопустим. */
  swap(a, b) {
    if (this.status !== 'playing' || !this.board[a] || !this.board[b] || !areAdjacent(a, b)) return null;
    const steps = [];
    this.swapCells(a, b);
    let plan;
    if (this.isCombo(a, b)) {
      plan = this.comboPlan(a, b, steps);
    } else {
      plan = this.matchPlan([b, a]);
      if (!plan) {
        this.swapCells(a, b);
        return null;
      }
    }
    this.moves--;
    this.resolve(plan, steps);
    this.settle(steps);
    return steps;
  }

  /** Бустер «молоточек»: разбивает один камень, ход не тратится. */
  hammer(i) {
    if (this.status !== 'playing' || !this.board[i]) return null;
    const steps = [];
    this.resolve({ clear: new Set([i]), create: [], spent: new Set(), effects: [] }, steps);
    this.settle(steps);
    return steps;
  }

  /** Салют после победы: оставшиеся ходы превращаются в ракеты. */
  finale() {
    const steps = [];
    if (this.status !== 'won') return steps;
    const plain = [];
    this.board.forEach((p, i) => p && p.kind === 'gem' && plain.push(i));
    const chosen = [];
    this.score += this.moves * 100;
    for (; this.moves > 0; this.moves--) {
      if (chosen.length >= 12 || !plain.length) continue;
      const [i] = plain.splice(Math.floor(this.rng() * plain.length), 1);
      this.board[i] = { ...this.board[i], kind: this.pick(['row', 'col']) };
      chosen.push(i);
    }
    const specials = [];
    this.board.forEach((p, i) => p && p.kind !== 'gem' && specials.push(i));
    if (specials.length) {
      steps.push({ type: 'morph', board: [...this.board] });
      this.resolve({ clear: new Set(specials), create: [], spent: new Set(), effects: [] }, steps);
    }
    return steps;
  }

  shuffle(steps = []) {
    const slots = [];
    this.board.forEach((p, i) => p && slots.push(i));
    const pieces = slots.map((i) => this.board[i]);
    for (let attempt = 0; ; attempt++) {
      if (attempt >= 60) {
        // Перестановкой не выходит — перекрашиваем обычные камни.
        pieces.forEach((p, k) => {
          if (p.kind === 'gem') pieces[k] = { ...p, color: this.pick(this.level.colors) };
        });
      }
      for (let k = pieces.length - 1; k > 0; k--) {
        const j = Math.floor(this.rng() * (k + 1));
        [pieces[k], pieces[j]] = [pieces[j], pieces[k]];
      }
      slots.forEach((i, k) => { this.board[i] = pieces[k]; });
      if (!this.runs().length && this.findMove()) break;
    }
    steps.push({ type: 'shuffle', board: [...this.board] });
    return steps;
  }

  validMoves() {
    const result = [];
    for (let a = 0; a < CELLS; a++) {
      if (!this.board[a]) continue;
      const near = [];
      if (col(a) < SIZE - 1) near.push(a + 1);
      if (row(a) < SIZE - 1) near.push(a + SIZE);
      for (const b of near) if (this.board[b] && this.isValid(a, b)) result.push([a, b]);
    }
    return result;
  }

  findMove() {
    return this.validMoves()[0] ?? null;
  }

  isValid(a, b) {
    if (this.isCombo(a, b)) return true;
    this.swapCells(a, b);
    const ok = this.lineThrough(a) || this.lineThrough(b);
    this.swapCells(a, b);
    return ok;
  }

  lineThrough(i) {
    const color = this.board[i].color;
    const count = (dr, dc) => {
      let n = 0;
      let r = row(i) + dr;
      let c = col(i) + dc;
      while (inside(r, c) && this.board[at(r, c)]?.color === color) {
        n++; r += dr; c += dc;
      }
      return n;
    };
    return count(0, 1) + count(0, -1) >= 2 || count(1, 0) + count(-1, 0) >= 2;
  }

  clone(rng) {
    const g = Object.create(Game.prototype);
    return Object.assign(g, this, {
      rng, board: [...this.board], ice: [...this.ice], collected: { ...this.collected },
    });
  }
}
