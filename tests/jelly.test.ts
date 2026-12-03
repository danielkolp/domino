import { describe, expect, it } from 'vitest';
import { TILE } from '../src/ui/three/core';
import { JellyWorld, type Pose } from '../src/ui/three/jelly';

const AREA: [number, number, number, number] = [-3, 20, -4, 4];
const upright = (x: number): Pose => ({ p: [x, TILE.h / 2, 0], q: [0, 0, 0, 1] });
const run = (w: JellyWorld, seconds: number) => {
  for (let t = 0; t < seconds * 60; t++) w.step(1 / 60);
};
const top = (w: JellyWorld, t: number) => {
  const p = w.pose(t);
  return p.p[1];
};

describe('jello dominoes', () => {
  it('stand on their own, sagging only a little', () => {
    const w = new JellyWorld([upright(0)], AREA);
    run(w, 3);
    expect(top(w, 0)).toBeGreaterThan(TILE.h / 2 * 0.85);
    expect(w.restlessness()).toBeLessThan(0.05);
  });

  it('knock each other over in a row', () => {
    const w = new JellyWorld(Array.from({ length: 8 }, (_, i) => upright(i * 1.1)), AREA);
    run(w, 0.5);
    w.poke(0, [0, TILE.h * 0.9, 0], [1, 0, 0], 6);
    run(w, 6);
    for (let i = 0; i < 8; i++) expect(top(w, i)).toBeLessThan(0.8);
  });

  it('wobble and settle after a flick, without passing through each other', () => {
    const w = new JellyWorld([upright(0), upright(1.1)], AREA);
    run(w, 0.5);
    w.poke(0, [0, TILE.h * 0.9, 0], [1, 0, 0], 6);
    run(w, 5);
    const [a, b] = [w.centre(0), w.centre(1)];
    expect(Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])).toBeGreaterThan(TILE.d * 0.9);
  });

  it('fall asleep once everything has settled, and wake when poked', () => {
    const w = new JellyWorld(Array.from({ length: 6 }, (_, i) => upright(i * 1.1)), AREA);
    run(w, 0.5);
    w.poke(0, [0, TILE.h * 0.9, 0], [1, 0, 0], 6);
    expect(w.asleep).toBe(false);
    // The stage stops stepping once it's asleep.
    for (let t = 0; t < 600 && !w.asleep; t++) w.step(1 / 60);
    expect(w.asleep).toBe(true);
    w.poke(3, w.centre(3), [0, 1, 0], 2);
    expect(w.asleep).toBe(false);
  });
});
