import * as CANNON from 'cannon-es';
import { describe, expect, it } from 'vitest';
import { dominoWorld, grip, handBody, letGo, moveHand, nudge, stepWorld, tileBody } from '../src/ui/three/menu-world';

const AREA: [number, number, number, number] = [-2, 20, -3, 3];
/** Tilt from upright, from the tile's long axis. */
const tilt = (b: CANNON.Body) => Math.acos(Math.min(1, b.quaternion.vmult(new CANNON.Vec3(0, 1, 0)).y));
const run = (world: CANNON.World, seconds: number, each?: (dt: number) => void) => {
  for (let t = 0; t < seconds; t += 1 / 60) {
    each?.(1 / 60);
    stepWorld(world, 1 / 60);
  }
};

function row(n: number, spacing: number) {
  const world = dominoWorld(AREA);
  const tiles = Array.from({ length: n }, (_, i) => {
    const b = tileBody(i * spacing, 1, 0);
    world.addBody(b);
    return b;
  });
  return { world, tiles };
}

describe('menu dominoes physics', () => {
  it('a row left alone stays standing', () => {
    const { world, tiles } = row(6, 1.1);
    run(world, 2);
    for (const b of tiles) expect(tilt(b)).toBeLessThan(0.01);
  });

  it('a push on the first tile brings the whole row down', () => {
    const { world, tiles } = row(10, 1.1);
    // Tip the first past its balance point towards +x, pivoting on its front bottom edge.
    const lean = 0.3;
    const t = tiles[0];
    t.quaternion.setFromEuler(0, 0, -lean);
    t.position.set(0.15 + (-0.15 * Math.cos(lean) + Math.sin(lean)), 0.15 * Math.sin(lean) + Math.cos(lean) + 0.002, 0);
    run(world, 4);
    for (const b of tiles) expect(tilt(b)).toBeGreaterThan(0.6);
  });

  it('a gripped tile is lifted and carried, and falls when let go', () => {
    const { world, tiles } = row(1, 1.1);
    const hand = handBody();
    world.addBody(hand);
    const t = tiles[0];
    const joint = grip(world, t, hand, new CANNON.Vec3(0, 1.8, 0));
    const target = new CANNON.Vec3(3, 2.15, 1);
    run(world, 2, (dt) => moveHand(hand, target, dt));
    expect(t.position.x).toBeCloseTo(3, 0);
    expect(t.position.y).toBeGreaterThan(1.1); // off the floor
    letGo(world, t, joint);
    run(world, 2);
    expect(t.position.y).toBeLessThan(1.05);
  });

  it('a tap near the top tips a standing tile over, away from the viewer', () => {
    const { world, tiles } = row(1, 1.1);
    nudge(tiles[0], new CANNON.Vec3(-0.15, 1.8, 0), new CANNON.Vec3(1, 0, -1.15));
    run(world, 2);
    expect(tilt(tiles[0])).toBeGreaterThan(1.3);
    expect(tiles[0].position.x).toBeGreaterThan(0.5);
  });

  it('a tap on a tile in a resting row brings down everything after it', () => {
    const { world, tiles } = row(6, 1.1);
    run(world, 2); // everything asleep
    nudge(tiles[2], new CANNON.Vec3(-0.15 + 2.2, 1.8, 0), new CANNON.Vec3(1, 0, -1.15));
    run(world, 4);
    for (const b of tiles.slice(2)) expect(tilt(b)).toBeGreaterThan(0.6);
    for (const b of tiles.slice(0, 2)) expect(tilt(b)).toBeLessThan(0.01);
  });
});
