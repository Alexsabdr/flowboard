/** Russian plural: 1 доска, 2 доски, 5 досок; 11–14 always take the third form. */
export function plural(n: number, [one, few, many]: [string, string, string]) {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return one;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few;
  return many;
}

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** "только что", "5 минут назад", "вчера", then a date. */
export function ago(time: number, now = Date.now()): string {
  const d = now - time;
  if (d < MINUTE) return 'только что';
  if (d < HOUR) {
    const m = Math.floor(d / MINUTE);
    return `${m} ${plural(m, ['минуту', 'минуты', 'минут'])} назад`;
  }
  if (d < DAY) {
    const h = Math.floor(d / HOUR);
    return `${h} ${plural(h, ['час', 'часа', 'часов'])} назад`;
  }
  if (d < 2 * DAY) return 'вчера';
  return new Date(time).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' });
}
