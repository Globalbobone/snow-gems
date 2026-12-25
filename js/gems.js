// Огранённые камни рисуются кодом: грани освещены слева сверху.
const NS = 'http://www.w3.org/2000/svg';

export const GEM_NAMES = ['Шар', 'Ёлка', 'Льдинка', 'Звезда', 'Подарок', 'Леденец'];

export function svg(tag, attrs = {}, children = []) {
  const el = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  el.append(...children);
  return el;
}

const mix = (a, b, t) => `rgb(${a.map((x, i) => Math.round(x + (b[i] - x) * t)).join(' ')})`;
const poly = (points, fill, extra = {}) =>
  svg('polygon', { points: points.map((p) => p.map((n) => n.toFixed(1)).join(',')).join(' '), fill, ...extra });
const ring = (n, radius, turn = 0, [cx, cy] = [50, 50]) =>
  Array.from({ length: n }, (_, k) => {
    const a = ((k + turn) / n) * Math.PI * 2 - Math.PI / 2;
    return [cx + Math.cos(a) * radius, cy + Math.sin(a) * radius];
  });

function faceted(points, [dark, light], { center = [50, 50], table = 0.55 } = {}) {
  const inner = points.map(([x, y]) => [
    center[0] + (x - center[0]) * table,
    center[1] + (y - center[1]) * table,
  ]);
  const facets = points.map((p, k) => {
    const n = (k + 1) % points.length;
    const q = points[n];
    const length = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
    const lit = ((q[1] - p[1]) * -0.5 + (q[0] - p[0]) * 0.85) / length;
    const fill = mix(dark, light, 0.42 + lit * 0.42);
    return poly([p, q, inner[n], inner[k]], fill, { stroke: fill, 'stroke-width': 0.6 });
  });
  return [...facets, poly(inner, mix(dark, light, 0.62))];
}

const shine = (points) => poly(points, '#fff', { opacity: 0.38 });
const line = (d, stroke, width, extra = {}) =>
  svg('path', { d, stroke, 'stroke-width': width, fill: 'none', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', ...extra });

const GEMS = [
  () => [
    svg('rect', { x: 41, y: 3, width: 18, height: 14, rx: 3, fill: '#e9b949' }),
    svg('rect', { x: 41, y: 11, width: 18, height: 5, fill: '#a87417' }),
    ...faceted(ring(10, 40, 0.5, [50, 55]), [[122, 6, 22], [255, 92, 92]], { center: [50, 55] }),
    shine([[34, 40], [48, 35], [41, 50], [33, 54]]),
  ],
  () => [
    svg('rect', { x: 43, y: 80, width: 14, height: 16, rx: 2, fill: '#8a5a33' }),
    ...faceted(
      [[50, 3], [72, 34], [63, 35], [83, 60], [72, 61], [93, 86], [7, 86], [28, 61], [17, 60], [37, 35], [28, 34]],
      [[2, 74, 48], [74, 222, 140]], { center: [50, 58], table: 0.5 },
    ),
    shine([[50, 33], [55, 44], [41, 52]]),
  ],
  () => [
    ...faceted(ring(6, 46), [[12, 70, 160], [140, 224, 255]], { table: 0.66 }),
    ...[0, 60, 120].map((a) =>
      line('M50 26V74M43 31l7 6 7-6M43 69l7-6 7 6', '#f2fbff', 4.5, { transform: `rotate(${a} 50 50)` })),
  ],
  () => {
    const outer = ring(5, 49, 0, [50, 53]);
    const inner = ring(5, 23, 0.5, [50, 53]);
    const c = [50, 53];
    return outer.flatMap((p, k) => [
      poly([p, inner[k], c], k < 2 ? '#e79a12' : '#d07d06'),
      poly([p, inner[(k + 4) % 5], c], k === 0 || k > 2 ? '#fff0a3' : '#ffd23f'),
    ]);
  },
  () => [
    ...faceted([[16, 24], [84, 24], [92, 32], [92, 86], [84, 94], [16, 94], [8, 86], [8, 32]],
      [[72, 22, 140], [196, 130, 255]], { center: [50, 59], table: 0.72 }),
    svg('rect', { x: 43, y: 24, width: 14, height: 70, fill: '#ffd9f2' }),
    svg('rect', { x: 8, y: 52, width: 84, height: 13, fill: '#ffd9f2' }),
    line('M50 24C40 2 20 6 26 18c3 6 16 6 24 6 8 0 21 0 24-6C80 6 60 2 50 24Z', '#ffd9f2', 7),
  ],
  () => [
    ...faceted([[50, 2], [90, 50], [50, 98], [10, 50]], [[214, 150, 168], [255, 255, 255]], { table: 0.62 }),
    ...[[[30, 26], [40, 14], [78, 64.4], [68, 76.4]], [[14, 45.2], [23, 34.4], [60, 86], [50, 98]]]
      .map((p) => poly(p, '#ff3f7a', { opacity: 0.88 })),
    shine([[50, 14], [66, 33], [58, 38], [44, 22]]),
  ],
];

const STAR = () => [
  ...ring(12, 47).map((p, k, list) =>
    poly([p, list[(k + 1) % 12], [50, 50]], ['#ff5a5f', '#ffd23f', '#46d98a', '#53c7ff', '#b980ff', '#ff8fb8'][k % 6])),
  svg('circle', { cx: 50, cy: 50, r: 30, fill: '#0d1f38' }),
  ...[0, 60, 120].map((a) =>
    line('M50 26V74M44 32l6 5 6-5M44 68l6-5 6 5', '#fff', 5, { transform: `rotate(${a} 50 50)` })),
];

const arrows = (turn) => [
  svg('g', { transform: `rotate(${turn} 50 50)` }, [
    line('M4 50H96M16 38L4 50l12 12M84 38l12 12-12 12', '#0d1f38', 15),
    line('M4 50H96M16 38L4 50l12 12M84 38l12 12-12 12', '#fff', 7),
  ]),
];

const OVERLAYS = {
  row: () => arrows(0),
  col: () => arrows(90),
  bomb: () => [
    svg('circle', { cx: 50, cy: 52, r: 37, fill: 'none', stroke: '#0d1f38', 'stroke-width': 13 }),
    svg('circle', { cx: 50, cy: 52, r: 37, fill: 'none', stroke: '#fff', 'stroke-width': 7, 'stroke-dasharray': '14 9.25' }),
  ],
};

const ICONS = {
  hammer: () => [
    svg('rect', { x: 45, y: 34, width: 12, height: 60, rx: 5, fill: '#b9793f' }),
    svg('rect', { x: 20, y: 8, width: 62, height: 32, rx: 7, fill: '#d8e3ee' }),
    svg('rect', { x: 20, y: 27, width: 62, height: 13, rx: 6, fill: '#93a7bd' }),
  ],
  shuffle: () => [line('M8 30h16c26 0 26 42 52 42h14M8 72h16c26 0 26-42 52-42h14M79 18l13 12-13 12M79 60l13 12-13 12', 'currentColor', 9)],
  back: () => [line('M62 18L30 50l32 32', 'currentColor', 11)],
  help: () => [line('M34 34c0-24 34-24 34-2 0 16-18 15-18 32', 'currentColor', 10), svg('circle', { cx: 50, cy: 83, r: 7, fill: 'currentColor' })],
  soundOn: () => [poly([[12, 36], [30, 36], [52, 16], [52, 84], [30, 64], [12, 64]], 'currentColor'), line('M66 36q12 14 0 28M78 24q24 26 0 52', 'currentColor', 8)],
  soundOff: () => [poly([[12, 36], [30, 36], [52, 16], [52, 84], [30, 64], [12, 64]], 'currentColor'), line('M66 38l22 24M88 38L66 62', 'currentColor', 8)],
  lock: () => [svg('rect', { x: 22, y: 44, width: 56, height: 42, rx: 8, fill: 'currentColor' }), line('M34 44V32c0-22 32-22 32 0v12', 'currentColor', 9)],
  ice: () => [
    svg('rect', { x: 8, y: 8, width: 84, height: 84, rx: 16, fill: '#8fd6f7' }),
    line('M22 40L40 22M24 62L62 24M50 78l28-28', '#fff', 7),
  ],
  star: () => GEMS[3](),
};

export function installSprite() {
  const symbol = (id, children) => svg('symbol', { id, viewBox: '0 0 100 100' }, children);
  const sprite = svg('svg', { width: 0, height: 0, 'aria-hidden': 'true', class: 'sprite' }, [
    ...GEMS.map((draw, k) => symbol(`gem-${k}`, draw())),
    symbol('kind-star', STAR()),
    ...Object.entries(OVERLAYS).map(([k, draw]) => symbol(`kind-${k}`, draw())),
    ...Object.entries(ICONS).map(([k, draw]) => symbol(`icon-${k}`, draw())),
  ]);
  document.body.prepend(sprite);
}

export function icon(id, className = 'icon') {
  return svg('svg', { class: className, viewBox: '0 0 100 100', 'aria-hidden': 'true' }, [svg('use', { href: `#${id}` })]);
}

export function gemIcon(color, kind = 'gem', className = 'gem') {
  if (kind === 'star') return icon('kind-star', className);
  const el = icon(`gem-${color}`, className);
  if (kind !== 'gem') el.append(svg('use', { href: `#kind-${kind}` }));
  return el;
}
