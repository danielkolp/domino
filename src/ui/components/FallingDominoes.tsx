import { useReducedMotion } from 'motion/react';
import { useEffect, useRef, type CSSProperties } from 'react';
import { webglAvailable } from '../three/core';
import type { Look } from '../three/menu-looks';
import { MenuStage } from '../three/MenuStage';

/**
 * Menu composition: a row of ivory dominoes in the dark, rendered in three.js.
 * Every few seconds the first is pushed and the row goes down, then stands
 * back up. Static under reduced motion; renders nothing without WebGL.
 */
export function FallingDominoes({ className, style, paused = false, look = 'classic', gravity = 1 }: { className?: string; style?: CSSProperties; paused?: boolean; look?: Look; gravity?: number }) {
  const host = useRef<HTMLDivElement>(null);
  const reduce = !!useReducedMotion();
  const stage = useRef<MenuStage | null>(null);
  const pausedRef = useRef(paused);
  pausedRef.current = paused;
  const lookRef = useRef(look);
  lookRef.current = look;
  const gravityRef = useRef(gravity);
  gravityRef.current = gravity;

  useEffect(() => {
    if (!host.current || !webglAvailable()) return;
    const s = MenuStage.create(host.current, reduce);
    stage.current = s;
    if (pausedRef.current) s?.setPaused(true);
    s?.setLook(lookRef.current);
    s?.setGravity(gravityRef.current);
    const onVisibility = () => s?.setPaused(document.hidden || pausedRef.current);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      stage.current = null;
      s?.dispose();
    };
  }, [reduce]);

  useEffect(() => {
    stage.current?.setLook(look);
  }, [look]);

  useEffect(() => {
    stage.current?.setGravity(gravity);
  }, [gravity]);

  // A dialog on top hides the stage: stop drawing it.
  useEffect(() => {
    stage.current?.setPaused(paused || document.hidden);
  }, [paused]);

  return (
    <figure className={className} style={style}>
      <div ref={host} className="menu-dominoes-stage" aria-hidden="true" />
    </figure>
  );
}
