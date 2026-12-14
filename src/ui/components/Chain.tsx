import { motion, useReducedMotion } from 'motion/react';
import { memo, useEffect, useRef, useState } from 'react';
import { ChainStage, type StageEvents } from '../three/ChainStage';
import { webglAvailable } from '../three/core';
import { DominoTile } from './DominoTile';

export interface ChainItem {
  pips?: number;
  gold?: boolean;
  n: number;
  label: string;
  tier: number;
}

interface Props {
  items: ChainItem[];
  best: number;
  compact?: boolean;
  collapsed?: boolean;
  broken?: boolean;
  /** Current tier: sets the stage lighting and the empty-slot colour. */
  tier?: number;
  /** Fired by the 3D stage: a tile lands, a tile strikes the next. */
  events?: StageEvents;
}

/**
 * The run as a physical row of dominoes: a lit three.js stage when WebGL is
 * available, flat tiles otherwise. The host element must have a height.
 */
export const Chain = memo(function Chain(props: Props) {
  const [failed, setFailed] = useState(() => !webglAvailable());
  const reduce = useReducedMotion();
  return (
    <div className="relative h-full w-full overflow-hidden">
      {failed ? <Chain2D {...props} /> : <Chain3D {...props} onFail={() => setFailed(true)} />}
      {props.collapsed && !reduce && <ScatterChips count={Math.min(26, 12 + props.items.length * 2)} />}
    </div>
  );
});

function ScatterChips({ count }: { count: number }) {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
      {Array.from({ length: count }, (_, i) => {
        const angle = i * 2.39996;
        const thrust = 35 + (i * 53 % 155);
        const x = Math.cos(angle) * thrust;
        const y = Math.sin(angle) * thrust * 0.65;
        return (
          <motion.i
            key={i}
            className="absolute"
            style={{
              left: '59%', top: '59%',
              width: 2 + (i % 6), height: 2 + (i % 4),
              background: ['#f4e5be', '#ae6d3a', '#e4673f'][i % 3],
              boxShadow: '0 0 6px #f28a3d88',
            }}
            initial={{ x: 0, y: 0, opacity: 1 }}
            animate={{ x, y: [0, y - 28, y + 32], rotate: (i % 2 ? -1 : 1) * 210, opacity: [1, 0.9, 0] }}
            transition={{ duration: 0.45 + (i % 6) * 0.055, ease: 'easeOut' }}
          />
        );
      })}
    </div>
  );
}

function Chain3D({ items, best, compact, collapsed, tier = 0, events, onFail }: Props & { onFail: () => void }) {
  const host = useRef<HTMLDivElement>(null);
  const stage = useRef<ChainStage | null>(null);
  const reduce = useReducedMotion();
  const latest = useRef({ items, best, tier });
  latest.current = { items, best, tier };
  const ev = useRef(events);
  ev.current = events;

  useEffect(() => {
    const s = ChainStage.create(host.current!, {
      compact: !!compact,
      events: { onLand: (t) => ev.current?.onLand?.(t), onImpact: (v) => ev.current?.onImpact?.(v) },
    });
    if (!s) {
      onFail();
      return;
    }
    stage.current = s;
    s.setReduced(!!reduce);
    s.setItems(latest.current.items, latest.current.best, latest.current.tier);
    return () => {
      s.dispose();
      stage.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [compact]);

  useEffect(() => {
    stage.current?.setItems(items, best, tier);
  }, [items, best, tier]);
  useEffect(() => {
    stage.current?.setReduced(!!reduce);
  }, [reduce]);
  useEffect(() => {
    if (collapsed) stage.current?.collapse();
  }, [collapsed, compact]);

  return (
    <div ref={host} className="relative h-full w-full overflow-hidden">
      <ol className="sr-only" aria-label={`Chain of ${items.length}`}>
        {items.map((it) => (
          <li key={it.n}>
            {it.n}. {it.label}
          </li>
        ))}
      </ol>
      {items.length === 0 && !collapsed && (
        <span
          className="micro pointer-events-none absolute z-[1]"
          style={{ color: 'var(--muted)', left: compact ? '4%' : '12%', top: compact ? '30%' : '42%', maxWidth: compact ? '40%' : 320 }}
        >
          Your first correct answer goes here.
        </span>
      )}
    </div>
  );
}

function Chain2D({ items, best, compact, collapsed, broken }: Props) {
  const scroller = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const lastN = items[items.length - 1]?.n ?? 0;

  useEffect(() => {
    const el = scroller.current;
    if (el) el.scrollTo({ left: el.scrollWidth, behavior: reduce ? 'auto' : 'smooth' });
  }, [items.length, reduce, broken]);

  const gap = compact ? 6 : 10;
  return (
    <div
      ref={scroller}
      className="scroll-x relative overflow-x-auto overflow-y-visible"
      style={{ paddingTop: compact ? 10 : 22, paddingBottom: 4 }}
      aria-label={`Chain of ${items.length}`}
    >
      <div className="flex items-end" style={{ gap, paddingLeft: 2, paddingRight: 24, minHeight: compact ? 80 : 118 }}>
        {items.length === 0 && !broken && (
          <span className="micro" style={{ color: 'var(--muted)', alignSelf: 'center' }}>
            Your first correct answer goes here.
          </span>
        )}
        {items.map((it, i) => (
          <div key={it.n} className="relative flex items-end">
            <motion.div
              style={{ transformOrigin: '100% 100%' }}
              animate={
                collapsed && !reduce
                  ? { x: (i % 2 ? 1 : -1) * (45 + (i % 4) * 18), y: [0, -48 - (i % 3) * 12, 18], rotate: (i % 2 ? 1 : -1) * (100 + (i % 3) * 55), opacity: [1, 1, 0.55] }
                  : collapsed && reduce
                    ? { opacity: 0.35 }
                    : { x: 0, y: 0, rotate: 0, opacity: 1 }
              }
              transition={collapsed && !reduce ? { duration: 0.85, ease: 'easeOut' } : { duration: reduce ? 0 : 0.2 }}
            >
              <DominoTile n={it.n} label={it.label} tier={it.tier} pips={it.pips} gold={it.gold} compact={compact} fresh={it.n === lastN && !collapsed} />
            </motion.div>
            {best > 0 && it.n === best && (
              <span
                className="micro absolute"
                style={{ right: -gap / 2 - 1, top: compact ? -10 : -20, color: 'var(--accent)', transform: 'translateX(50%)' }}
                title="Personal best"
              >
                PB
              </span>
            )}
          </div>
        ))}
        {broken && (
          <motion.div initial={reduce ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: reduce ? 0 : 0.1 }}>
            <DominoTile n={lastN + 1} label="BROKEN" tier={0} compact={compact} broken />
          </motion.div>
        )}
      </div>
    </div>
  );
}
