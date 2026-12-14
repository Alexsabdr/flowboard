/** Who this tab is to the others: a name and a colour, kept for the tab's life. */
export interface Identity {
  name: string;
  color: string;
}

const ANIMALS = ['Выдра', 'Сова', 'Лиса', 'Ёж', 'Барсук', 'Рысь', 'Цапля', 'Бобр', 'Кит', 'Сокол', 'Енот', 'Тюлень'];
export const PEER_COLORS = ['#c2552d', '#2f7a55', '#1f4e8c', '#6a4c9c', '#b98a1e', '#b0336f', '#2a7d8c'];

const KEY = 'flowboard.identity';

export function pickIdentity(random = Math.random): Identity {
  return {
    name: ANIMALS[Math.floor(random() * ANIMALS.length)],
    color: PEER_COLORS[Math.floor(random() * PEER_COLORS.length)],
  };
}

/**
 * Session storage, not local: every tab is its own "person", which is exactly what you want when
 * showing two tabs side by side.
 */
export function loadIdentity(): Identity {
  try {
    const saved = JSON.parse(sessionStorage.getItem(KEY) ?? 'null');
    if (saved?.name && saved?.color) return saved;
  } catch {
    // a damaged value: pick a new one
  }
  const identity = pickIdentity();
  sessionStorage.setItem(KEY, JSON.stringify(identity));
  return identity;
}

export function saveIdentity(identity: Identity) {
  sessionStorage.setItem(KEY, JSON.stringify(identity));
}

/** Two letters for an avatar: «Выдра» → «Вы». */
export const initials = (name: string) => name.trim().slice(0, 2) || '?';

/**
 * Two tabs that drew the same colour would look like one person. The tab with the larger id gives way and
 * takes the first colour nobody uses, so exactly one of them changes.
 */
export function resolveColor(mine: { id: string; color: string }, peers: { id: string; color: string }[]): string {
  const clash = peers.some((p) => p.color === mine.color && p.id < mine.id);
  if (!clash) return mine.color;
  const taken = new Set(peers.map((p) => p.color));
  return PEER_COLORS.find((c) => !taken.has(c)) ?? mine.color;
}
