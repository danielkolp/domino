import { TILE } from './core';

/**
 * Just enough rigid-body physics for dominoes on a table, so the menu tiles
 * react when a player drags one around: a tilted tile falls under gravity
 * about its bottom edge, its top strikes the next tile and passes its momentum
 * on, it comes to rest leaning on whatever it hit (or flat on the floor), and
 * a tile that is pushed sideways slides.
 *
 * Tiles stand with their thin side along x (the pip face looks along -x) and
 * only ever tip over along x; `dir` says which way. Each body is a plain object
 * so the rules can be tested without three.js.
 */
export interface Body {
  /** Centre of the tile's footprint on the floor. */
  x: number;
  z: number;
  /** Direction it tips: +1 towards +x, -1 towards -x. */
  dir: 1 | -1;
  /** Tilt from upright in radians (0 standing, π/2 flat on the floor). */
  theta: number;
  /** Angular velocity of the tilt (rad/s). */
  omega: number;
  /** Being dragged: kinematic (it keeps its tilt) and immune to the others. */
  held: boolean;
}

const L = TILE.h;
const D = TILE.d;
const W = TILE.w;
const FLAT = Math.PI / 2;
/** θ'' = GRAVITY·sin θ for a slab pivoting on one edge (3g/2L at this scale, tuned to read well). */
const GRAVITY = 15;
/** Share of a falling tile's spin handed to the tile it strikes. */
const TRANSFER = 0.8;
/** A tile tilted further than this lies on the floor (or on another tile). */
const LYING = 1.25;
/** How far a tile's tip reaches along the floor when it lies on a tile of thickness D. */
const REACH = Math.sqrt(L * L - D * D);

export function standingRow(n: number, spacing: number): Body[] {
  return Array.from({ length: n }, (_, i) => ({ x: i * spacing + D / 2, z: 0, dir: 1 as const, theta: 0, omega: 0, held: false }));
}

/** The bottom edge a tile turns about. */
export function hingeX(b: Body): number {
  return b.x + b.dir * (D / 2);
}

/** The steepest angle `b` can reach before it meets the floor or another tile, and which tile stops it (-1: the floor). */
export function limitFor(bodies: readonly Body[], i: number): { angle: number; by: number } {
  const b = bodies[i];
  const hx = hingeX(b);
  let angle = FLAT;
  let by = -1;
  for (let j = 0; j < bodies.length; j++) {
    if (j === i) continue;
    const o = bodies[j];
    if (Math.abs(o.z - b.z) >= W * 0.95) continue; // side by side, they miss each other
    let hit = Infinity;
    if (o.theta > LYING) {
      // `o` lies on the floor: `b` comes to rest across its near top edge.
      const oh = (hingeX(o) - hx) * b.dir;
      const near = o.dir === b.dir ? oh - D : oh - L;
      if (near > 0.001 && near <= REACH) hit = Math.atan2(near, D);
    } else {
      // `o` stands or leans: `b`'s top meets its near face.
      const foot = (o.x - hx) * b.dir - D / 2;
      if (foot <= 0.001 || foot >= L) continue;
      const lean = o.dir === b.dir ? o.theta : -o.theta;
      hit = contactAngle(foot, lean);
    }
    if (hit < angle) {
      angle = hit;
      by = j;
    }
  }
  return { angle, by };
}

/** Angle at which a tile's top touches a face rising from `foot` at `lean` from upright (positive: leaning away). */
function contactAngle(foot: number, lean: number): number {
  const t = Math.tan(Math.max(-1.45, Math.min(1.45, lean)));
  const f = (a: number) => L * Math.sin(a) - foot - L * Math.cos(a) * t;
  if (f(0) >= 0) return Infinity; // already overlapping: ignore rather than lock up
  if (f(FLAT) < 0) return Infinity; // out of reach
  let lo = 0;
  let hi = FLAT;
  for (let k = 0; k < 24; k++) {
    const mid = (lo + hi) / 2;
    if (f(mid) < 0) lo = mid;
    else hi = mid;
  }
  return lo;
}

/** Advance the simulation by `dt` seconds. Returns whether anything moved. */
export function step(bodies: Body[], dt: number): boolean {
  const n = Math.max(1, Math.ceil(dt / (1 / 240)));
  const h = Math.min(dt, 1 / 20) / n;
  let moved = false;
  for (let s = 0; s < n; s++) {
    for (let i = 0; i < bodies.length; i++) {
      const b = bodies[i];
      if (b.held || (b.theta === 0 && b.omega === 0)) continue;
      b.omega += GRAVITY * Math.sin(b.theta) * h;
      let next = b.theta + b.omega * h;
      const { angle, by } = limitFor(bodies, i);
      if (next >= angle) {
        if (by >= 0) {
          const o = bodies[by];
          if (!o.held && o.theta < LYING && b.omega > 0) {
            if (o.theta === 0 && o.omega === 0) o.dir = b.dir;
            if (o.dir === b.dir) {
              o.omega = Math.max(o.omega, b.omega * TRANSFER);
              o.theta = Math.max(o.theta, 0.01);
            }
          }
          b.omega = 0; // rests against it, and follows as it goes down
        } else {
          b.omega = Math.abs(b.omega) > 0.6 ? -b.omega * 0.18 : 0; // a small bounce off the floor
        }
        next = Math.min(next, angle);
      }
      if (next <= 0) {
        next = 0;
        b.omega = 0;
      }
      if (Math.abs(next - b.theta) > 1e-6) moved = true;
      b.theta = next;
    }
  }
  return moved;
}

/**
 * The held tile has moved: shove whatever it overlaps. Struck on its face, a
 * standing tile tips away; struck on its side it slides. Lying tiles pass
 * under the lifted tile.
 */
export function push(bodies: Body[], held: number, vx: number, vz: number, area: [number, number, number, number]): void {
  const k = bodies[held];
  // A held tile that lies down sweeps its whole length; an upright one only its thickness.
  const [k0, k1] = footprint(k);
  for (let j = 0; j < bodies.length; j++) {
    const o = bodies[j];
    if (j === held || o.theta > 1) continue;
    const dx = o.x - (k0 + k1) / 2;
    const dz = o.z - k.z;
    const ox = (k1 - k0) / 2 + D / 2 - Math.abs(dx);
    const oz = W - Math.abs(dz);
    if (ox <= 0 || oz <= 0) continue;
    if (ox <= oz) {
      const s = (Math.sign(dx) || Math.sign(vx) || 1) as 1 | -1;
      o.x += s * ox;
      if (o.theta === 0 && o.omega === 0) o.dir = s;
      if (o.dir === s) {
        o.theta = Math.max(o.theta, 0.03);
        o.omega = Math.max(o.omega, 1.4 + Math.abs(vx) * 0.35);
      }
    } else {
      o.z += (Math.sign(dz) || Math.sign(vz) || 1) * oz;
    }
    o.x = Math.min(area[1], Math.max(area[0], o.x));
    o.z = Math.min(area[3], Math.max(area[2], o.z));
  }
}

/** The x-extent a tile covers on the floor, by how far it has tipped. */
function footprint(b: Body): [number, number] {
  const reach = L * Math.sin(b.theta) + D * Math.cos(b.theta);
  const h = hingeX(b);
  return b.dir > 0 ? [h - D * Math.cos(b.theta), h + reach - D] : [h - reach + D, h + D * Math.cos(b.theta)];
}

/** Let go of a tile: it carries on falling from its tilt, and a quick flick throws an upright one over. */
export function release(b: Body, vx: number): void {
  b.held = false;
  b.omega = 0;
  if (b.theta < 0.3 && Math.abs(vx) > 2.5) {
    b.dir = vx > 0 ? 1 : -1;
    b.theta = Math.max(b.theta, 0.05);
    b.omega = Math.min(7, Math.abs(vx) * 0.8);
  }
}
