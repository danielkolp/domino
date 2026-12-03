import { describe, expect, it } from 'vitest';
import { push, release, standingRow, step, type Body } from '../src/ui/three/domino-physics';

const AREA: [number, number, number, number] = [-5, 20, -5, 5];
const settle = (bodies: Body[], seconds = 8) => {
  for (let t = 0; t < seconds; t += 1 / 60) step(bodies, 1 / 60);
};

describe('domino physics', () => {
  it('a tipped first tile brings the whole row down, each resting on the next', () => {
    const row = standingRow(12, 1.1);
    row[0].theta = 0.05;
    row[0].omega = 1;
    settle(row);
    for (const b of row) expect(b.theta).toBeGreaterThan(0.9);
    // The last one has nothing in front of it and lies flat; the rest lean on their neighbour.
    expect(row[11].theta).toBeCloseTo(Math.PI / 2, 1);
    expect(row[0].theta).toBeLessThan(row[11].theta);
  });

  it('leaves tiles standing when nothing touches them', () => {
    const row = standingRow(5, 1.1);
    expect(step(row, 1)).toBe(false);
    for (const b of row) expect(b.theta).toBe(0);
  });

  it('a tile too far away is not knocked over', () => {
    const row = standingRow(2, 3);
    row[0].theta = 0.05;
    settle(row);
    expect(row[0].theta).toBeCloseTo(Math.PI / 2, 1);
    expect(row[1].theta).toBe(0);
  });

  it('a held tile shoved into a face tips it away, and into a side slides it', () => {
    const row = standingRow(2, 1.1);
    row[0].held = true;
    row[0].x = row[1].x - 0.2; // overlapping its face from -x
    push(row, 0, 2, 0, AREA);
    expect(row[1].dir).toBe(1);
    expect(row[1].omega).toBeGreaterThan(0);

    const side = standingRow(2, 1.1);
    side[0].held = true;
    side[0].x = side[1].x;
    side[0].z = side[1].z - 0.9; // overlapping its side from -z
    push(side, 0, 0, 1, AREA);
    expect(side[1].z).toBeGreaterThan(0);
    expect(side[1].theta).toBe(0);
  });

  it('a flick throws the released tile over in the direction it moved', () => {
    const [b] = standingRow(1, 1);
    b.held = true;
    release(b, -4);
    expect(b.dir).toBe(-1);
    settle([b]);
    expect(b.theta).toBeCloseTo(Math.PI / 2, 1);
    const [c] = standingRow(1, 1);
    release(c, 0.5);
    settle([c]);
    expect(c.theta).toBe(0);
  });
});
