import { useReducedMotion } from 'motion/react';
import { useEffect, useRef, type CSSProperties } from 'react';
import { webglAvailable } from '../three/core';
import { MenuStage } from '../three/MenuStage';

/**
 * Menu composition: a row of ivory dominoes in the dark, rendered in three.js.
 * Every few seconds the first is pushed and the row goes down, then stands
 * back up. Static under reduced motion; renders nothing without WebGL.
 */
export function FallingDominoes({ className, style }: { className?: string; style?: CSSProperties }) {
  const host = useRef<HTMLDivElement>(null);
  const reduce = !!useReducedMotion();

  useEffect(() => {
    if (!host.current || !webglAvailable()) return;
    const s = MenuStage.create(host.current, reduce);
    return () => s?.dispose();
  }, [reduce]);

  return (
    <figure className={className} style={style}>
      <div ref={host} className="menu-dominoes-stage" role="img" aria-label="A run of twelve dominoes that falls and resets" />
      <figcaption className="micro menu-dominoes-cap">
        <span>Fig. 1</span>
        <span>One push, twelve consequences</span>
      </figcaption>
    </figure>
  );
}
