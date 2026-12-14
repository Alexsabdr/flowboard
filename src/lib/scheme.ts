import { useEffect, useState } from 'react';

export type Scheme = 'light' | 'dark';
const KEY = 'flowboard.scheme';

function initial(): Scheme {
  const saved = localStorage.getItem(KEY);
  // white paper by default; the evening theme is there for those who pick it
  return saved === 'dark' ? 'dark' : 'light';
}

/** Day or evening: the choice is remembered; until then it is day. */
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
