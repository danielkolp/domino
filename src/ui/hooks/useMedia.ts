import { useEffect, useState } from 'react';

export function useMedia(query: string): boolean {
  const [match, setMatch] = useState(() => typeof window !== 'undefined' && window.matchMedia(query).matches);
  useEffect(() => {
    const m = window.matchMedia(query);
    const on = () => setMatch(m.matches);
    on();
    m.addEventListener('change', on);
    return () => m.removeEventListener('change', on);
  }, [query]);
  return match;
}

/** Track the visual viewport so the answer field stays above the on-screen keyboard. */
export function useViewportHeight() {
  useEffect(() => {
    const vv = window.visualViewport;
    const set = () =>
      document.documentElement.style.setProperty('--vvh', `${Math.round(vv?.height ?? window.innerHeight)}px`);
    set();
    vv?.addEventListener('resize', set);
    window.addEventListener('resize', set);
    return () => {
      vv?.removeEventListener('resize', set);
      window.removeEventListener('resize', set);
    };
  }, []);
}
