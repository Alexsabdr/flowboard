import { useEffect, useState } from 'react';

export type Scheme = 'light' | 'dark';
const KEY = 'flowboard.scheme';

function initial(): Scheme {
  const saved = localStorage.getItem(KEY);
  if (saved === 'light' || saved === 'dark') return saved;
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

/** Day or evening: the choice is remembered; until then the system setting decides. */
export function useScheme(): [Scheme, (s: Scheme) => void] {
  const [scheme, setScheme] = useState<Scheme>(initial);
  useEffect(() => {
    document.documentElement.dataset.scheme = scheme;
  }, [scheme]);
  return [
    scheme,
    (s) => {
      localStorage.setItem(KEY, s);
      setScheme(s);
    },
  ];
}
