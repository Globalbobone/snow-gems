// Снегопад на фоне и салют из конфетти.
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const COLORS = ['#ff5a5f', '#ffd23f', '#46d98a', '#53c7ff', '#b980ff', '#ffffff'];

export function startSnow(canvas) {
  const g = canvas.getContext('2d');
  let w = 0;
  let h = 0;
  let last = 0;
  let sparks = [];
  const flakes = Array.from({ length: 60 }, () => ({
    x: Math.random(), y: Math.random(), r: 0.8 + Math.random() * 2.2, phase: Math.random() * 6,
  }));
  const resize = () => {
    const ratio = Math.min(2, devicePixelRatio || 1);
    w = innerWidth;
    h = innerHeight;
    canvas.width = w * ratio;
    canvas.height = h * ratio;
    g.setTransform(ratio, 0, 0, ratio, 0, 0);
  };
  const frame = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    g.clearRect(0, 0, w, h);
    if (!calm.matches) {
      g.fillStyle = 'rgba(226, 240, 255, 0.55)';
      for (const f of flakes) {
        f.y += (f.r * 14 * dt) / h;
        if (f.y > 1.02) { f.y = -0.02; f.x = Math.random(); }
        g.beginPath();
        g.arc(f.x * w + Math.sin(now / 1800 + f.phase) * 14, f.y * h, f.r, 0, 7);
        g.fill();
      }
    }
    sparks = sparks.filter((s) => (s.life -= dt) > 0);
    canvas.classList.toggle('party', sparks.length > 0);
    for (const s of sparks) {
      s.vy += 260 * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      g.globalAlpha = Math.min(1, s.life);
      g.fillStyle = s.color;
      g.fillRect(s.x, s.y, 5, 5);
    }
    g.globalAlpha = 1;
    requestAnimationFrame(frame);
  };
  addEventListener('resize', resize);
  resize();
  requestAnimationFrame(frame);

  return function firework() {
    if (calm.matches) return;
    const x = w * (0.2 + Math.random() * 0.6);
    const y = h * (0.12 + Math.random() * 0.3);
    for (let k = 0; k < 50; k++) {
      const a = Math.random() * 7;
      const v = 60 + Math.random() * 220;
      sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.8 + Math.random(), color: COLORS[k % COLORS.length] });
    }
  };
}
