import { useSyncExternalStore } from 'react';

/**
 * Two screens do not need a router library: the hash says which board is open.
 * `#/` is the list, `#/b/<id>` a board. Hash routes also work on GitHub Pages without a server rewrite.
 */
export type Route = { name: 'boards' } | { name: 'board'; id: string };

export function parseRoute(hash: string): Route {
  const match = /^#\/b\/([\w-]+)/.exec(hash);
  return match ? { name: 'board', id: match[1] } : { name: 'boards' };
}

const subscribe = (cb: () => void) => {
  window.addEventListener('hashchange', cb);
  return () => window.removeEventListener('hashchange', cb);
};

export function useRoute(): Route {
  const hash = useSyncExternalStore(subscribe, () => window.location.hash);
  return parseRoute(hash);
}

export const boardHref = (id: string) => `#/b/${id}`;

export const go = (href: string) => {
  window.location.hash = href.slice(1);
};
