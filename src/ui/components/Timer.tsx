import { useEffect, useRef, useState } from 'react';
import { sound } from '../../audio/sound';

interface CountdownOpts {
  /** performance.now() timestamp at which time runs out. */
  deadline: number;
  running: boolean;
  onExpire: () => void;
}

/**
 * rAF-driven countdown. Ticks audibly every second under 4s and every half
 * second under 2s, so the clock feels mechanical rather than smooth.
 */
export function useCountdown({ deadline, running, onExpire }: CountdownOpts): number {
  const [left, setLeft] = useState(() => Math.max(0, deadline - performance.now()));
  const expired = useRef(false);
  const lastSlot = useRef(Infinity);
  const expireRef = useRef(onExpire);
  expireRef.current = onExpire;

  useEffect(() => {
    expired.current = false;
    lastSlot.current = Infinity;
    setLeft(Math.max(0, deadline - performance.now()));
  }, [deadline]);

  useEffect(() => {
    if (!running) return;
    let raf = 0;
    const loop = () => {
      const l = Math.max(0, deadline - performance.now());
      setLeft(l);
      // Boundary (in ms) of the current tick slot; strictly decreasing as time runs down.
      const slot = l < 2000 ? Math.ceil(l / 500) * 500 : Math.ceil(l / 1000) * 1000;
      if (l < 4000 && l > 0 && slot < lastSlot.current) {
        lastSlot.current = slot;
        sound.tick(1 - l / 4000);
      }
      if (l <= 0) {
        if (!expired.current) {
          expired.current = true;
          expireRef.current();
        }
        return;
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [deadline, running]);

  return left;
}

export function TimerBar({ left, total, tension }: { left: number; total: number; tension: number }) {
  const frac = Math.max(0, Math.min(1, left / total));
  const hot = left < 3000;
  const seconds = Math.round(total / 1000);
  return (
    <div
      className="relative w-full"
      style={{ height: 3 + Math.round(tension * 9), background: 'var(--rule)', transition: 'height 500ms' }}
      role="progressbar"
      aria-label="Time remaining"
      aria-valuemin={0}
      aria-valuemax={seconds}
      aria-valuenow={Math.ceil(left / 1000)}
    >
      <div
        className="absolute left-0 top-0 h-full"
        style={{ width: `${frac * 100}%`, background: hot ? 'var(--signal)' : 'var(--accent)' }}
      />
      <div className="pointer-events-none absolute inset-0 flex">
        {Array.from({ length: Math.ceil(seconds / 5) }).map((_, i) => (
          <span key={i} className="h-full flex-1" style={{ borderLeft: i ? '1px solid var(--bg)' : 'none' }} />
        ))}
      </div>
    </div>
  );
}

export function TimerDigits({ left, size }: { left: number; size: number }) {
  const secs = Math.floor(left / 1000);
  const tenths = Math.floor((left % 1000) / 100);
  const hot = left < 3000;
  return (
    <span
      className="mono tabular-nums leading-none"
      style={{ color: hot ? 'var(--signal)' : 'var(--ink)', fontWeight: 500, fontSize: size, letterSpacing: '-0.04em' }}
    >
      {String(secs).padStart(2, '0')}
      <span style={{ opacity: 0.4 }}>.{tenths}</span>
    </span>
  );
}
