// Звуки синтезируются на лету, аудиофайлов нет.
let ctx = null;
let enabled = true;

export const setSound = (on) => { enabled = on; };

/** Браузеры разрешают звук только после касания, поэтому вызываем из обработчика. */
export function unlockSound() {
  const Audio = window.AudioContext ?? window.webkitAudioContext;
  if (!enabled || !Audio) return;
  ctx ??= new Audio();
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
}

function bell(freq, delay = 0, length = 0.5, volume = 0.12, type = 'sine') {
  if (!enabled || !ctx || ctx.state !== 'running') return;
  const start = ctx.currentTime + delay;
  for (const [ratio, level] of [[1, 1], [2.76, 0.25]]) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq * ratio;
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume * level, start + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
    osc.connect(gain).connect(ctx.destination);
    osc.start(start);
    osc.stop(start + length + 0.05);
  }
}

const SCALE = [523, 587, 659, 784, 880, 1047, 1175, 1319, 1568];
export const sounds = {
  match: (cascade) => {
    const k = Math.min(cascade - 1, SCALE.length - 3);
    bell(SCALE[k]);
    bell(SCALE[k + 2], 0.06);
  },
  blast: () => { bell(196, 0, 0.35, 0.14, 'triangle'); bell(1568, 0.04, 0.6, 0.05); },
  wrong: () => bell(180, 0, 0.18, 0.08, 'triangle'),
  win: () => [523, 659, 784, 1047, 1319].forEach((f, k) => bell(f, k * 0.12, 0.9)),
  lose: () => [440, 370, 330].forEach((f, k) => bell(f, k * 0.2, 0.6, 0.09)),
};
