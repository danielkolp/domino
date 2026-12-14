import { motion } from 'motion/react';
import { forwardRef } from 'react';

/** Pip layouts on a 3×3 grid, domino-face style. Index = pip count. */
const PIPS: Array<Array<[number, number]>> = [
  [],
  [[1, 1]],
  [[0, 0], [2, 2]],
  [[0, 0], [1, 1], [2, 2]],
  [[0, 0], [2, 0], [0, 2], [2, 2]],
  [[0, 0], [2, 0], [1, 1], [0, 2], [2, 2]],
  [[0, 0], [2, 0], [0, 1], [2, 1], [0, 2], [2, 2]],
];

export function Pips({ count, size = 30, color = 'currentColor' }: { count: number; size?: number; color?: string }) {
  const r = size * 0.075;
  const pad = size * 0.22;
  const step = (size - pad * 2) / 2;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden>
      {PIPS[Math.max(0, Math.min(6, count))].map(([x, y], i) => (
        <circle key={i} cx={pad + x * step} cy={pad + y * step} r={r} fill={color} />
      ))}
    </svg>
  );
}

interface TileProps {
  pips?: number;
  gold?: boolean;
  n: number;
  label: string;
  tier: number;
  compact?: boolean;
  fresh?: boolean;
  broken?: boolean;
}

/**
 * Top half shows rarity, falling back to tier for unscored chains.
 */
export const DominoTile = forwardRef<HTMLDivElement, TileProps>(function DominoTile(
  { n, label, tier, compact, fresh, broken, gold, pips },
  ref,
) {
  const w = compact ? 42 : 62;
  const h = compact ? 76 : 112;
  return (
    <motion.div
      ref={ref}
      layout="position"
      initial={fresh ? { y: -46, rotate: -9, opacity: 0 } : false}
      animate={{ y: 0, rotate: 0, opacity: 1 }}
      transition={{ type: 'spring', stiffness: 900, damping: 26, mass: 0.7 }}
      className="relative shrink-0 select-none"
      style={{
        width: w,
        height: h,
        background: broken ? 'transparent' : gold ? '#ffcd62' : 'var(--tile)',
        color: gold ? '#361800' : 'var(--tile-ink)',
        border: broken ? '1px dashed var(--signal, #e2412b)' : '1px solid var(--tile-edge)',
        borderRadius: 3,
        boxShadow: broken ? 'none' : '2px 2px 0 var(--tile-shadow)',
      }}
      aria-label={`${n}. ${label}`}
    >
      <div className="flex items-center justify-center" style={{ height: h / 2 - 1 }}>
        {broken ? (
          <span className="mono" style={{ color: '#e2412b', fontSize: compact ? 18 : 26, fontWeight: 500 }}>
            ×
          </span>
        ) : (
          <Pips count={pips ?? tier + 1} size={compact ? 22 : 34} />
        )}
      </div>
      <div className="relative" style={{ height: 1, margin: '0 18%', background: 'currentColor', opacity: 0.55 }}>
        <span
          className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full"
          style={{ width: compact ? 4 : 5, height: compact ? 4 : 5, background: '#b8995a' }}
        />
      </div>
      <div className="flex flex-col justify-between px-[5px] pt-[5px] pb-[4px]" style={{ height: h / 2 - 1 }}>
        <span
          className="font-semibold uppercase leading-[1.05]"
          style={{
            fontSize: compact ? 7 : 8.5,
            letterSpacing: '0.01em',
            overflow: 'hidden',
            display: '-webkit-box',
            WebkitLineClamp: compact ? 2 : 3,
            WebkitBoxOrient: 'vertical',
            wordBreak: 'break-word',
          }}
        >
          {label}
        </span>
        <span className="mono" style={{ fontSize: compact ? 7 : 8, opacity: 0.6 }}>
          {String(n).padStart(3, '0')}
        </span>
      </div>
    </motion.div>
  );
});
