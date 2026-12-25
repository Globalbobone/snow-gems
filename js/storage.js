// Прогресс в localStorage. Всё прочитанное считается недоверенным и проверяется.
const KEY = 'snow-gems:progress:v1';
const MAX_BOOSTERS = 99;

const int = (value, min, max, fallback) =>
  Number.isInteger(value) && value >= min && value <= max ? value : fallback;

export const emptyProgress = () => ({ levels: [], hammers: 3, shuffles: 3, sound: true });

export function sanitize(raw, levelCount) {
  const clean = emptyProgress();
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) return clean;
  clean.hammers = int(raw.hammers, 0, MAX_BOOSTERS, clean.hammers);
  clean.shuffles = int(raw.shuffles, 0, MAX_BOOSTERS, clean.shuffles);
  clean.sound = raw.sound !== false;
  // Уровни открываются по порядку, поэтому первая битая запись обрывает список.
  for (const item of Array.isArray(raw.levels) ? raw.levels.slice(0, levelCount) : []) {
    const stars = int(item?.stars, 1, 3, 0);
    if (!stars) break;
    clean.levels.push({ stars, best: int(item.best, 0, 1e7, 0) });
  }
  return clean;
}

export function loadProgress(levelCount, store = globalThis.localStorage) {
  try {
    return sanitize(JSON.parse(store.getItem(KEY)), levelCount);
  } catch {
    return emptyProgress();
  }
}

/** false — браузер не дал сохранить (приватный режим, нет места). */
export function saveProgress(progress, store = globalThis.localStorage) {
  try {
    store.setItem(KEY, JSON.stringify(progress));
    return true;
  } catch {
    return false;
  }
}

export function recordWin(progress, index, stars, score) {
  const before = progress.levels[index];
  if (!before && index !== progress.levels.length) return { reward: false };
  const reward = stars === 3 && (before?.stars ?? 0) < 3;
  progress.levels[index] = {
    stars: Math.max(stars, before?.stars ?? 0),
    best: Math.max(score, before?.best ?? 0),
  };
  if (reward) {
    progress.hammers = Math.min(MAX_BOOSTERS, progress.hammers + 1);
    progress.shuffles = Math.min(MAX_BOOSTERS, progress.shuffles + 1);
  }
  return { reward };
}
