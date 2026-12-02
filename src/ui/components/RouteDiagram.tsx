import { useEffect, useRef, useState } from 'react';
import { TOPICS } from '../../config/topics';
import type { Domain } from '../../graph/schema';

export interface RouteNode {
  label: string;
  domain?: Domain;
}

interface Props {
  /** The starting subject. Drawn hollow. */
  origin: RouteNode;
  /** Every accepted answer, in order. */
  steps: Array<RouteNode & { relation: string }>;
  /** Present when the chain broke: the relation that was asked. */
  broke?: { relation: string };
  ariaLabel?: string;
}

const ROW = 106;
const TOP = 78;
const SIDE = 22;
const clip = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s);

/**
 * The route taken through the archive, drawn as a boustrophedon line —
 * left to right, then back — like a survey traverse on an old plate.
 */
export function RouteDiagram({ origin, steps, broke, ariaLabel }: Props) {
  const wrap = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(560);

  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setWidth(Math.max(260, Math.round(e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const cols = width < 420 ? 3 : width < 620 ? 4 : 5;
  // Room on the right for the last column's slanted labels.
  const right = cols === 3 ? 96 : 84;
  const labelMax = cols === 3 ? 15 : 22;
  const nodes: Array<RouteNode & { relation?: string; kind: 'origin' | 'step' | 'break' }> = [
    { ...origin, kind: 'origin' },
    ...steps.map((s) => ({ ...s, kind: 'step' as const })),
    ...(broke ? [{ label: '', relation: broke.relation, kind: 'break' as const }] : []),
  ];
  const span = (width - SIDE - 8 - right) / (cols - 1);
  const pos = nodes.map((_, i) => {
    const row = Math.floor(i / cols);
    const col = i % cols;
    const x = SIDE + 8 + (row % 2 === 0 ? col : cols - 1 - col) * span;
    return { x, y: TOP + row * ROW, row };
  });
  const rows = Math.ceil(nodes.length / cols);
  const height = TOP + (rows - 1) * ROW + 40;

  return (
    <div ref={wrap} className="w-full">
      <svg
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={ariaLabel ?? `Route of ${steps.length} answers`}
        style={{ display: 'block', overflow: 'visible' }}
      >
        {/* Survey grid: faint verticals at every column. */}
        {Array.from({ length: cols }, (_, c) => (
          <line
            key={c}
            x1={SIDE + 8 + c * span}
            x2={SIDE + 8 + c * span}
            y1={TOP - 60}
            y2={height - 8}
            stroke="var(--rule)"
            strokeDasharray="1 4"
          />
        ))}

        {/* Connectors. */}
        {nodes.slice(1).map((n, k) => {
          const a = pos[k];
          const b = pos[k + 1];
          const isBreak = n.kind === 'break';
          const turn = a.row !== b.row;
          const rel = (n.relation ?? '').toLowerCase();
          const midX = (a.x + b.x) / 2;
          const midY = (a.y + b.y) / 2;
          return (
            <g key={`c${k}`}>
              <line
                x1={a.x}
                y1={a.y}
                x2={b.x}
                y2={b.y}
                stroke={isBreak ? 'var(--red)' : 'var(--ink)'}
                strokeWidth={isBreak ? 1.25 : 1}
                strokeDasharray={isBreak ? '3 3' : undefined}
              />
              {rel &&
                (turn ? (
                  a.x > width / 2 ? (
                    // Right edge: set along the line, clear of the next node's slanted label.
                    <text
                      x={a.x + 12}
                      y={midY - 10}
                      transform={`rotate(90 ${a.x + 12} ${midY - 10})`}
                      textAnchor="middle"
                      className="route-rel"
                      fill={isBreak ? 'var(--red)' : 'var(--muted)'}
                    >
                      {clip(rel, 12)}
                    </text>
                  ) : (
                    <text
                      x={a.x - 8}
                      y={midY}
                      transform={`rotate(-90 ${a.x - 8} ${midY})`}
                      textAnchor="middle"
                      className="route-rel"
                      fill={isBreak ? 'var(--red)' : 'var(--muted)'}
                    >
                      {clip(rel, 12)}
                    </text>
                  )
                ) : (
                  <text
                    x={midX}
                    y={a.y + 15}
                    textAnchor="middle"
                    className="route-rel"
                    fill={isBreak ? 'var(--red)' : 'var(--muted)'}
                  >
                    {clip(rel, Math.max(8, Math.floor(span / 5.6)))}
                  </text>
                ))}
            </g>
          );
        })}

        {/* Nodes. */}
        {nodes.map((n, i) => {
          const { x, y } = pos[i];
          if (n.kind === 'break') {
            return (
              <g key={i} stroke="var(--red)" strokeWidth={2} strokeLinecap="square">
                <line x1={x - 6} y1={y - 6} x2={x + 6} y2={y + 6} />
                <line x1={x - 6} y1={y + 6} x2={x + 6} y2={y - 6} />
                <text
                  x={x + 4}
                  y={y - 12}
                  transform={`rotate(-32 ${x + 4} ${y - 12})`}
                  className="route-label"
                  fill="var(--red)"
                  stroke="none"
                >
                  BREAK
                </text>
              </g>
            );
          }
          const origin = n.kind === 'origin';
          return (
            <g key={i}>
              {origin ? (
                <circle cx={x} cy={y} r={5} fill="var(--bg)" stroke="var(--ink)" strokeWidth={1.25} />
              ) : (
                <rect
                  x={x - 4}
                  y={y - 6}
                  width={8}
                  height={12}
                  rx={1.2}
                  fill={n.domain ? TOPICS[n.domain].color : 'var(--ink)'}
                />
              )}
              <text
                x={x + 4}
                y={y - 12}
                transform={`rotate(-32 ${x + 4} ${y - 12})`}
                className="route-label"
                fill="var(--ink)"
              >
                {clip(n.label.toUpperCase(), labelMax)}
              </text>
              <text x={x} y={y + 27} textAnchor="middle" className="route-num" fill="var(--muted)">
                {origin ? 'START' : String(i).padStart(2, '0')}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
