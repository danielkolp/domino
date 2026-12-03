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

/**
 * True when the visible height is small: a phone held sideways, or any phone with the
 * on-screen keyboard open. The game then drops decoration so the answer field stays in view.
 */
export function useShortViewport(limit = 560): boolean {
  const read = () => (window.visualViewport?.height ?? window.innerHeight) < limit;
  const [short, setShort] = useState(() => typeof window !== 'undefined' && read());
  useEffect(() => {
    const vv = window.visualViewport;
    const on = () => setShort(read());
    on();
    vv?.addEventListener('resize', on);
    window.addEventListener('resize', on);
    return () => {
      vv?.removeEventListener('resize', on);
      window.removeEventListener('resize', on);
    };
  }, [limit]);
  return short;
}
