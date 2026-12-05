import { TILE } from './core';

/**
 * Jello dominoes as real soft bodies (XPBD, position-based dynamics with
 * compliance). Each tile is a lattice of particles split into tetrahedra.
 * Every tet edge is a slightly stretchy distance constraint and every tet
 * keeps its volume, so a tile squashes, bulges, sags, wobbles and springs
 * back like gelatin. Ten substeps per 60 Hz frame keep it stable.
 *
 * Tiles collide with the floor (with friction, so they pivot on their foot),
 * the walls of the play area and each other: a point of its surface (the
 * particles and points between them) that ends up inside another tile's
 * current box is pushed out, and the push dents that tile near the contact.
 * A tile that is only creeping gets extra damping, so a soft pile settles.
 *
 * Positions are world space, in tile units (a tile is 2 tall).
 */

export const JELLY = {
  gravity: 60,
  frame: 1 / 60,
  substeps: 10,
  /** Edge compliance: higher is softer and wobblier. */
  edges: 6e-4,
  /** Volume compliance: gelatin is nearly incompressible. */
  volume: 0,
  /** Share of an edge's relative speed removed per substep: how fast the wobble dies. */
  damping: 0.008,
  friction: 0.9,
  /** A tile moving less than this per frame is only creeping: it gets `calmDamping` and `settle` too, so it comes to rest. */
  calm: 0.004,
  calmDamping: 0.1,
  /** Share of a creeping tile's speed removed per substep. */
  settle: 0.01,
  /** Friction between tiles. */
  stick: 0.5,
  /** Share of a contact push that doesn't turn into speed. */
  dead: 0.85,
  /** Grab: how softly the hand holds its patch. */
  grip: 2e-3,
};

/** Lattice: particles across the thickness, up the height, across the width. */
const NX = 2;
const NY = 6;
const NZ = 3;
export const PER_TILE = NX * NY * NZ;

const idx = (x: number, y: number, z: number) => (x * NY + y) * NZ + z;

/** Rest positions of one tile, centred on the origin (x thin, y tall, z wide). */
const REST = new Float64Array(PER_TILE * 3);
for (let x = 0; x < NX; x++)
  for (let y = 0; y < NY; y++)
    for (let z = 0; z < NZ; z++) {
      const i = idx(x, y, z) * 3;
      REST[i] = (x / (NX - 1) - 0.5) * TILE.d;
      REST[i + 1] = (y / (NY - 1) - 0.5) * TILE.h;
      REST[i + 2] = (z / (NZ - 1) - 0.5) * TILE.w;
    }

/** Six tets per lattice cell (the Kuhn split, which lines up across neighbouring cells). */
const TETS: number[] = [];
for (let x = 0; x < NX - 1; x++)
  for (let y = 0; y < NY - 1; y++)
    for (let z = 0; z < NZ - 1; z++) {
      const c = (b: number) => idx(x + (b & 1), y + ((b >> 1) & 1), z + ((b >> 2) & 1));
      for (const t of [[0, 1, 3, 7], [0, 1, 5, 7], [0, 2, 3, 7], [0, 2, 6, 7], [0, 4, 5, 7], [0, 4, 6, 7]]) TETS.push(...t.map(c));
    }
const TET_COUNT = TETS.length / 4;

const EDGES: number[] = [];
{
  const seen = new Set<number>();
  for (let t = 0; t < TET_COUNT; t++)
    for (let a = 0; a < 4; a++)
      for (let b = a + 1; b < 4; b++) {
        const i = TETS[t * 4 + a];
        const j = TETS[t * 4 + b];
        const k = Math.min(i, j) * PER_TILE + Math.max(i, j);
        if (!seen.has(k)) {
          seen.add(k);
          EDGES.push(i, j);
        }
      }
}
const EDGE_COUNT = EDGES.length / 2;

const restLen = new Float64Array(EDGE_COUNT);
for (let e = 0; e < EDGE_COUNT; e++) {
  const a = EDGES[e * 2] * 3;
  const b = EDGES[e * 2 + 1] * 3;
  restLen[e] = Math.hypot(REST[b] - REST[a], REST[b + 1] - REST[a + 1], REST[b + 2] - REST[a + 2]);
}

function tetVolume(p: Float64Array, o: number, t: number): number {
  const i0 = (o + TETS[t * 4]) * 3;
  const i1 = (o + TETS[t * 4 + 1]) * 3;
  const i2 = (o + TETS[t * 4 + 2]) * 3;
  const i3 = (o + TETS[t * 4 + 3]) * 3;
  const ax = p[i1] - p[i0], ay = p[i1 + 1] - p[i0 + 1], az = p[i1 + 2] - p[i0 + 2];
  const bx = p[i2] - p[i0], by = p[i2 + 1] - p[i0 + 1], bz = p[i2 + 2] - p[i0 + 2];
  const cx = p[i3] - p[i0], cy = p[i3 + 1] - p[i0 + 1], cz = p[i3 + 2] - p[i0 + 2];
  return ((ay * bz - az * by) * cx + (az * bx - ax * bz) * cy + (ax * by - ay * bx) * cz) / 6;
}
const restVol = new Float64Array(TET_COUNT);
for (let t = 0; t < TET_COUNT; t++) restVol[t] = tetVolume(REST, 0, t);

/** Particles on each face of the lattice, for finding a tile's current box. */
const FACE = {
  x0: [] as number[], x1: [] as number[], y0: [] as number[], y1: [] as number[], z0: [] as number[], z1: [] as number[],
};
for (let x = 0; x < NX; x++)
  for (let y = 0; y < NY; y++)
    for (let z = 0; z < NZ; z++) {
      const i = idx(x, y, z);
      if (x === 0) FACE.x0.push(i);
      if (x === NX - 1) FACE.x1.push(i);
      if (y === 0) FACE.y0.push(i);
      if (y === NY - 1) FACE.y1.push(i);
      if (z === 0) FACE.z0.push(i);
      if (z === NZ - 1) FACE.z1.push(i);
    }

/**
 * Collision points: the lattice is coarse (0.4 apart up the tile), so a thin
 * edge could slip between its particles. Every tile also tests points on its
 * surface between them, each a weighted blend of a cell's corners.
 */
const SAMPLE_IDS: number[][] = [];
const SAMPLE_WTS: number[][] = [];
{
  const SX = 2, SY = (NY - 1) * 2, SZ = (NZ - 1) * 2;
  for (let a = 0; a <= SX; a++)
    for (let b = 0; b <= SY; b++)
      for (let c = 0; c <= SZ; c++) {
        if (a > 0 && a < SX && b > 0 && b < SY && c > 0 && c < SZ) continue;
        const fx = (a / SX) * (NX - 1), fy = (b / SY) * (NY - 1), fz = (c / SZ) * (NZ - 1);
        const x0 = Math.min(Math.floor(fx), NX - 2), y0 = Math.min(Math.floor(fy), NY - 2), z0 = Math.min(Math.floor(fz), NZ - 2);
        const ids: number[] = [];
        const wts: number[] = [];
        for (let k = 0; k < 8; k++) {
          const dx = k & 1, dy = (k >> 1) & 1, dz = (k >> 2) & 1;
          const wt = (dx ? fx - x0 : 1 - fx + x0) * (dy ? fy - y0 : 1 - fy + y0) * (dz ? fz - z0 : 1 - fz + z0);
          if (wt > 1e-6) {
            ids.push(idx(x0 + dx, y0 + dy, z0 + dz));
            wts.push(wt);
          }
        }
        SAMPLE_IDS.push(ids);
        SAMPLE_WTS.push(wts);
      }
}

export type Vec = [number, number, number];
/** A tile's place: centre and rotation (quaternion x, y, z, w). */
export interface Pose {
  p: Vec;
  q: [number, number, number, number];
}

/** A tile's current box: centre, axes (thin, tall, wide) and half sizes. */
interface Box {
  c: Vec;
  ax: [Vec, Vec, Vec];
  half: Vec;
}

export class JellyWorld {
  readonly tiles: number;
  readonly pos: Float64Array;
  private prev: Float64Array;
  private vel: Float64Array;
  private w: Float64Array;
  private acc = 0;
  /** Pull downwards, in tile units per second squared: the menu's gravity slider scales it. */
  gravity = JELLY.gravity;
  private boxes: Box[];
  private grabbed: { tile: number; parts: number[]; offs: Float64Array; target: Vec } | null = null;

  constructor(
    poses: Pose[],
    private area: [number, number, number, number],
  ) {
    this.tiles = poses.length;
    const n = this.tiles * PER_TILE;
    this.pos = new Float64Array(n * 3);
    this.prev = new Float64Array(n * 3);
    this.vel = new Float64Array(n * 3);
    // One unit of mass per tile, shared by its particles.
    this.w = new Float64Array(n).fill(PER_TILE);
    poses.forEach((pose, t) => this.place(t, pose));
    this.calm = new Uint8Array(this.tiles);
    this.boxes = poses.map(() => ({ c: [0, 0, 0], ax: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], half: [TILE.d / 2, TILE.h / 2, TILE.w / 2] }));
  }

  /** Put tile `t` at `pose`, at rest and undeformed. */
  place(t: number, pose: Pose) {
    for (let i = 0; i < PER_TILE; i++) {
      const v = rotate(pose.q, [REST[i * 3], REST[i * 3 + 1], REST[i * 3 + 2]]);
      const k = (t * PER_TILE + i) * 3;
      for (let a = 0; a < 3; a++) {
        this.pos[k + a] = this.prev[k + a] = pose.p[a] + v[a];
        this.vel[k + a] = 0;
      }
    }
  }

  /** Blend every particle towards where it sits in `poses` (0 → 1), at rest: for rewinding. */
  blendTo(poses: Pose[], k: number) {
    this.wake();
    poses.forEach((pose, t) => {
      for (let i = 0; i < PER_TILE; i++) {
        const v = rotate(pose.q, [REST[i * 3], REST[i * 3 + 1], REST[i * 3 + 2]]);
        const j = (t * PER_TILE + i) * 3;
        for (let a = 0; a < 3; a++) {
          this.pos[j + a] += (pose.p[a] + v[a] - this.pos[j + a]) * k;
          this.prev[j + a] = this.pos[j + a];
          this.vel[j + a] = 0;
        }
      }
    });
  }

  /** Seconds in a row that nothing has visibly moved. */
  private still = 0;
  private snap = new Float64Array(0);
  /** Tiles that were only creeping last frame (1) and get extra damping. */
  private calm = new Uint8Array(0);

  /** Nothing has visibly moved for a second: the caller can stop stepping (and drawing) until it's touched. */
  get asleep(): boolean {
    return this.still >= 1 && !this.grabbed;
  }

  /** Something touched it: keep it running. */
  wake() {
    this.still = 0;
    this.calm.fill(0);
  }

  /** Advance by `dt` seconds of wall time, in fixed frames. */
  step(dt: number) {
    if (this.snap.length !== this.pos.length) this.snap = new Float64Array(this.pos.length);
    this.snap.set(this.pos);
    this.acc = Math.min(this.acc + dt, JELLY.frame * 4);
    let frames = 0;
    while (this.acc >= JELLY.frame) {
      this.acc -= JELLY.frame;
      frames++;
      const h = JELLY.frame / JELLY.substeps;
      for (let s = 0; s < JELLY.substeps; s++) this.substep(h);
    }
    if (!frames) return;
    let moved = 0;
    for (let t = 0; t < this.tiles; t++) {
      let m = 0;
      for (let i = t * PER_TILE * 3; i < (t + 1) * PER_TILE * 3; i += 3) {
        m = Math.max(m, Math.hypot(this.pos[i] - this.snap[i], this.pos[i + 1] - this.snap[i + 1], this.pos[i + 2] - this.snap[i + 2]));
      }
      this.calm[t] = m / frames < JELLY.calm && this.grabbed?.tile !== t ? 1 : 0;
      moved = Math.max(moved, m);
    }
    // A slow creep (a millimetre a frame) counts as still; a real movement starts the count again.
    const perFrame = moved / frames;
    if (perFrame < 0.003) this.still += frames * JELLY.frame;
    else if (perFrame > 0.006) this.still = 0;
  }

  private substep(h: number) {
    const { pos, prev, vel, w } = this;
    const n = w.length;
    for (let i = 0; i < n; i++) {
      const k = i * 3;
      vel[k + 1] -= this.gravity * h;
      prev[k] = pos[k];
      prev[k + 1] = pos[k + 1];
      prev[k + 2] = pos[k + 2];
      pos[k] += vel[k] * h;
      pos[k + 1] += vel[k + 1] * h;
      pos[k + 2] += vel[k + 2] * h;
    }
    for (let t = 0; t < this.tiles; t++) {
      this.solveEdges(t, h);
      this.solveVolumes(t, h);
    }
    this.solveGrab(h);
    this.collideTiles();
    this.collideBounds();
    for (let i = 0; i < n * 3; i++) vel[i] = (pos[i] - prev[i]) / h;
    for (let t = 0; t < this.tiles; t++) {
      this.dampEdges(t, this.calm[t] ? JELLY.calmDamping : JELLY.damping);
      if (!this.calm[t]) continue;
      // Only creeping: let it come to rest instead of sliding and shivering for ever.
      for (let i = t * PER_TILE * 3; i < (t + 1) * PER_TILE * 3; i++) vel[i] *= 1 - JELLY.settle;
    }
  }

  private solveEdges(t: number, h: number) {
    const { pos, w } = this;
    const o = t * PER_TILE;
    const alpha = JELLY.edges / (h * h);
    for (let e = 0; e < EDGE_COUNT; e++) {
      const i = o + EDGES[e * 2];
      const j = o + EDGES[e * 2 + 1];
      const a = i * 3;
      const b = j * 3;
      const dx = pos[b] - pos[a], dy = pos[b + 1] - pos[a + 1], dz = pos[b + 2] - pos[a + 2];
      const len = Math.hypot(dx, dy, dz);
      if (len < 1e-9) continue;
      const wsum = w[i] + w[j];
      const lambda = -(len - restLen[e]) / (wsum + alpha) / len;
      pos[a] -= lambda * w[i] * dx;
      pos[a + 1] -= lambda * w[i] * dy;
      pos[a + 2] -= lambda * w[i] * dz;
      pos[b] += lambda * w[j] * dx;
      pos[b + 1] += lambda * w[j] * dy;
      pos[b + 2] += lambda * w[j] * dz;
    }
  }

  private solveVolumes(t: number, h: number) {
    const { pos, w } = this;
    const o = t * PER_TILE;
    const alpha = JELLY.volume / (h * h);
    const g = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
    for (let tt = 0; tt < TET_COUNT; tt++) {
      const ids = [o + TETS[tt * 4], o + TETS[tt * 4 + 1], o + TETS[tt * 4 + 2], o + TETS[tt * 4 + 3]];
      const p = ids.map((i) => i * 3);
      const ax = pos[p[1]] - pos[p[0]], ay = pos[p[1] + 1] - pos[p[0] + 1], az = pos[p[1] + 2] - pos[p[0] + 2];
      const bx = pos[p[2]] - pos[p[0]], by = pos[p[2] + 1] - pos[p[0] + 1], bz = pos[p[2] + 2] - pos[p[0] + 2];
      const cx = pos[p[3]] - pos[p[0]], cy = pos[p[3] + 1] - pos[p[0] + 1], cz = pos[p[3] + 2] - pos[p[0] + 2];
      // dV/dp1 = (b × c)/6, dV/dp2 = (c × a)/6, dV/dp3 = (a × b)/6, dV/dp0 = −(their sum).
      g[3] = (by * cz - bz * cy) / 6; g[4] = (bz * cx - bx * cz) / 6; g[5] = (bx * cy - by * cx) / 6;
      g[6] = (cy * az - cz * ay) / 6; g[7] = (cz * ax - cx * az) / 6; g[8] = (cx * ay - cy * ax) / 6;
      g[9] = (ay * bz - az * by) / 6; g[10] = (az * bx - ax * bz) / 6; g[11] = (ax * by - ay * bx) / 6;
      g[0] = -(g[3] + g[6] + g[9]); g[1] = -(g[4] + g[7] + g[10]); g[2] = -(g[5] + g[8] + g[11]);
      const vol = (g[9] * cx + g[10] * cy + g[11] * cz);
      let denom = alpha;
      for (let k = 0; k < 4; k++) denom += w[ids[k]] * (g[k * 3] ** 2 + g[k * 3 + 1] ** 2 + g[k * 3 + 2] ** 2);
      if (denom < 1e-12) continue;
      const lambda = -(vol - restVol[tt]) / denom;
      for (let k = 0; k < 4; k++) {
        const s = lambda * w[ids[k]];
        pos[p[k]] += s * g[k * 3];
        pos[p[k] + 1] += s * g[k * 3 + 1];
        pos[p[k] + 2] += s * g[k * 3 + 2];
      }
    }
  }

  /** Damp the relative speed of each edge's ends along the edge: the wobble dies, falling doesn't. */
  private dampEdges(t: number, damping: number) {
    const { pos, vel } = this;
    const o = t * PER_TILE;
    for (let e = 0; e < EDGE_COUNT; e++) {
      const a = (o + EDGES[e * 2]) * 3;
      const b = (o + EDGES[e * 2 + 1]) * 3;
      const dx = pos[b] - pos[a], dy = pos[b + 1] - pos[a + 1], dz = pos[b + 2] - pos[a + 2];
      const len = Math.hypot(dx, dy, dz) || 1;
      const nx = dx / len, ny = dy / len, nz = dz / len;
      const rel = (vel[b] - vel[a]) * nx + (vel[b + 1] - vel[a + 1]) * ny + (vel[b + 2] - vel[a + 2]) * nz;
      const s = rel * damping * 0.5;
      vel[a] += s * nx; vel[a + 1] += s * ny; vel[a + 2] += s * nz;
      vel[b] -= s * nx; vel[b + 1] -= s * ny; vel[b + 2] -= s * nz;
    }
  }

  private collideBounds() {
    const { pos, prev } = this;
    const [x0, x1, z0, z1] = this.area;
    for (let i = 0; i < pos.length; i += 3) {
      if (pos[i + 1] < 0) {
        pos[i + 1] = 0;
        // Friction: the foot grips instead of skating.
        pos[i] = prev[i] + (pos[i] - prev[i]) * (1 - JELLY.friction);
        pos[i + 2] = prev[i + 2] + (pos[i + 2] - prev[i + 2]) * (1 - JELLY.friction);
      }
      pos[i] = Math.min(x1, Math.max(x0, pos[i]));
      pos[i + 2] = Math.min(z1, Math.max(z0, pos[i + 2]));
    }
  }

  /** Each tile's current box, measured from its faces (so a squashed tile has a squashed box). */
  private measure(t: number): Box {
    const b = this.boxes[t];
    const o = t * PER_TILE;
    const mean = (list: number[]): Vec => {
      const m: Vec = [0, 0, 0];
      for (const i of list) for (let a = 0; a < 3; a++) m[a] += this.pos[(o + i) * 3 + a];
      return [m[0] / list.length, m[1] / list.length, m[2] / list.length];
    };
    const x0 = mean(FACE.x0), x1 = mean(FACE.x1), y0 = mean(FACE.y0), y1 = mean(FACE.y1), z0 = mean(FACE.z0), z1 = mean(FACE.z1);
    const up = sub(y1, y0);
    const across = sub(z1, z0);
    const hy = len(up) / 2;
    const ey = scale(up, 1 / (hy * 2 || 1));
    let ez = sub(across, scale(ey, dot(across, ey)));
    ez = scale(ez, 1 / (len(ez) || 1));
    const ex = cross(ey, ez);
    b.c = scale(add(y0, y1), 0.5);
    b.ax = [ex, ey, ez];
    b.half = [Math.abs(dot(sub(x1, x0), ex)) / 2, hy, len(across) / 2];
    return b;
  }

  private collideTiles() {
    for (let t = 0; t < this.tiles; t++) this.measure(t);
    for (let a = 0; a < this.tiles; a++)
      for (let b = 0; b < this.tiles; b++) {
        if (a === b) continue;
        const A = this.boxes[a];
        const B = this.boxes[b];
        if (len(sub(A.c, B.c)) > 2.6) continue;
        // A moving tile that touches a resting one sets it moving too: no creep damping on a hit.
        if (this.pushOut(a, B, b) && this.calm[a] !== this.calm[b]) this.calm[a] = this.calm[b] = 0;
      }
  }

  /** Push tile `a`'s surface out of tile `b`'s box; `b` gives way near the contact by the same amount. */
  private pushOut(a: number, B: Box, b: number): boolean {
    const { pos, prev } = this;
    let touched = false;
    const pad = 0.01;
    const o = a * PER_TILE;
    const p: Vec = [0, 0, 0];
    const pp: Vec = [0, 0, 0];
    for (let s = 0; s < SAMPLE_IDS.length; s++) {
      const ids = SAMPLE_IDS[s];
      const wts = SAMPLE_WTS[s];
      p[0] = p[1] = p[2] = pp[0] = pp[1] = pp[2] = 0;
      let w2 = 0;
      for (let j = 0; j < ids.length; j++) {
        const k = (o + ids[j]) * 3;
        const wt = wts[j];
        w2 += wt * wt;
        for (let q = 0; q < 3; q++) {
          p[q] += pos[k + q] * wt;
          pp[q] += prev[k + q] * wt;
        }
      }
      let best = Infinity;
      let axis = -1;
      let sign = 1;
      for (let q = 0; q < 3; q++) {
        const l = (p[0] - B.c[0]) * B.ax[q][0] + (p[1] - B.c[1]) * B.ax[q][1] + (p[2] - B.c[2]) * B.ax[q][2];
        const depth = B.half[q] + pad - Math.abs(l);
        if (depth <= 0) {
          axis = -1;
          break;
        }
        if (depth < best) {
          best = depth;
          axis = q;
          sign = l >= 0 ? 1 : -1;
        }
      }
      if (axis < 0) continue;
      touched = true;
      // The two tiles share the push.
      const n = scale(B.ax[axis], sign * best * 0.5);
      const nx = B.ax[axis][0], ny = B.ax[axis][1], nz = B.ax[axis][2];
      // Gelatin is tacky: sliding along the other tile is mostly held back.
      const mx = p[0] + n[0] - pp[0], my = p[1] + n[1] - pp[1], mz = p[2] + n[2] - pp[2];
      const along = mx * nx + my * ny + mz * nz;
      const t: Vec = [(mx - along * nx) * JELLY.stick, (my - along * ny) * JELLY.stick, (mz - along * nz) * JELLY.stick];
      // Move the point by spreading the push over the corners it's blended from.
      for (let j = 0; j < ids.length; j++) {
        const k = (o + ids[j]) * 3;
        const f = wts[j] / w2;
        for (let q = 0; q < 3; q++) {
          // Contacts are soft and dead: the push moves the point without throwing it, so a pile settles.
          pos[k + q] += (n[q] - t[q]) * f;
          prev[k + q] += n[q] * JELLY.dead * f;
        }
      }
      // The other tile gives way most where it was hit: a local dent.
      let total = 0;
      const wtsB = this.dent;
      for (let j = 0; j < PER_TILE; j++) {
        const m = (b * PER_TILE + j) * 3;
        const d = Math.hypot(pos[m] - p[0], pos[m + 1] - p[1], pos[m + 2] - p[2]);
        const wt = Math.max(0, 1 - d / 0.8) ** 2;
        wtsB[j] = wt;
        total += wt;
      }
      if (!total) continue;
      for (let j = 0; j < PER_TILE; j++) {
        if (!wtsB[j]) continue;
        const m = (b * PER_TILE + j) * 3;
        const f = wtsB[j] / total;
        for (let q = 0; q < 3; q++) {
          pos[m + q] -= n[q] * f;
          prev[m + q] -= n[q] * f * JELLY.dead;
        }
      }
    }
    return touched;
  }
  private dent = new Float64Array(PER_TILE);

  /** Take hold of tile `t` near `at`: the nearby particles follow the hand softly. */
  grab(t: number, at: Vec) {
    const near: Array<[number, number]> = [];
    for (let i = 0; i < PER_TILE; i++) {
      const k = (t * PER_TILE + i) * 3;
      near.push([Math.hypot(this.pos[k] - at[0], this.pos[k + 1] - at[1], this.pos[k + 2] - at[2]), i]);
    }
    near.sort((x, y) => x[0] - y[0]);
    const parts = near.filter(([d], n) => n < 3 || d < 0.55).map(([, i]) => t * PER_TILE + i);
    const offs = new Float64Array(parts.length * 3);
    parts.forEach((p, n) => {
      for (let a = 0; a < 3; a++) offs[n * 3 + a] = this.pos[p * 3 + a] - at[a];
    });
    this.grabbed = { tile: t, parts, offs, target: [...at] };
    this.wake();
  }

  moveGrab(to: Vec) {
    if (this.grabbed) this.grabbed.target = [...to];
  }

  release() {
    this.grabbed = null;
  }

  private solveGrab(h: number) {
    const g = this.grabbed;
    if (!g) return;
    const alpha = JELLY.grip / (h * h);
    g.parts.forEach((p, n) => {
      const k = p * 3;
      const s = this.w[p] / (this.w[p] + alpha);
      for (let a = 0; a < 3; a++) this.pos[k + a] += (g.target[a] + g.offs[n * 3 + a] - this.pos[k + a]) * s;
    });
  }

  /** A flick at `at` on tile `t`: the particles near it are shoved along `dir`. */
  poke(t: number, at: Vec, dir: Vec, strength: number) {
    this.wake();
    for (let i = 0; i < PER_TILE; i++) {
      const k = (t * PER_TILE + i) * 3;
      const d = Math.hypot(this.pos[k] - at[0], this.pos[k + 1] - at[1], this.pos[k + 2] - at[2]);
      const f = Math.max(0, 1 - d / 1.2) * strength;
      for (let a = 0; a < 3; a++) this.vel[k + a] += dir[a] * f;
    }
  }

  /** Mean speed of all particles: near zero once everything has settled. */
  restlessness(): number {
    let s = 0;
    for (let i = 0; i < this.vel.length; i += 3) s += Math.hypot(this.vel[i], this.vel[i + 1], this.vel[i + 2]);
    return s / (this.vel.length / 3);
  }

  /** Tile `t`'s centre and rotation, fitted to its particles. */
  pose(t: number): Pose {
    const b = this.measure(t);
    return { p: [...b.c], q: quatFromAxes(b.ax[0], b.ax[1], b.ax[2]) };
  }

  /** Centre of tile `t`. */
  centre(t: number): Vec {
    return [...this.measure(t).c];
  }
}

/**
 * Pin a mesh's vertices (in the tile's rest frame) to the lattice: each to
 * the tet that best contains it, by barycentric weights. `skin` then moves
 * them with the deformed tile.
 */
export function bindSkin(vertices: ArrayLike<number>): { tet: Int32Array; bary: Float32Array } {
  const count = vertices.length / 3;
  const tet = new Int32Array(count);
  const bary = new Float32Array(count * 4);
  const inv = Array.from({ length: TET_COUNT }, (_, t) => {
    const p = [0, 1, 2, 3].map((k) => TETS[t * 4 + k] * 3);
    const m = [0, 1, 2].map((k) => [REST[p[k + 1]] - REST[p[0]], REST[p[k + 1] + 1] - REST[p[0] + 1], REST[p[k + 1] + 2] - REST[p[0] + 2]]);
    return { o: [REST[p[0]], REST[p[0] + 1], REST[p[0] + 2]], inv: invert3(m) };
  });
  for (let v = 0; v < count; v++) {
    const x = [vertices[v * 3], vertices[v * 3 + 1], vertices[v * 3 + 2]];
    let bestT = 0;
    let bestMin = -Infinity;
    let bestB = [1, 0, 0, 0];
    for (let t = 0; t < TET_COUNT; t++) {
      const { o, inv: m } = inv[t];
      const r = [x[0] - o[0], x[1] - o[1], x[2] - o[2]];
      // Columns of the edge matrix are the tet's edges from corner 0: solve for their weights.
      const b1 = m[0][0] * r[0] + m[0][1] * r[1] + m[0][2] * r[2];
      const b2 = m[1][0] * r[0] + m[1][1] * r[1] + m[1][2] * r[2];
      const b3 = m[2][0] * r[0] + m[2][1] * r[1] + m[2][2] * r[2];
      const bs = [1 - b1 - b2 - b3, b1, b2, b3];
      const lo = Math.min(...bs);
      if (lo > bestMin) {
        bestMin = lo;
        bestT = t;
        bestB = bs;
      }
    }
    tet[v] = bestT;
    bary.set(bestB, v * 4);
  }
  return { tet, bary };
}

/** Move a bound mesh's vertices to tile `t`'s deformed shape, in world space. */
export function skin(world: JellyWorld, t: number, bind: { tet: Int32Array; bary: Float32Array }, out: Float32Array) {
  const o = t * PER_TILE;
  const p = world.pos;
  for (let v = 0; v < bind.tet.length; v++) {
    const tt = bind.tet[v];
    let x = 0, y = 0, z = 0;
    for (let k = 0; k < 4; k++) {
      const wgt = bind.bary[v * 4 + k];
      const i = (o + TETS[tt * 4 + k]) * 3;
      x += p[i] * wgt;
      y += p[i + 1] * wgt;
      z += p[i + 2] * wgt;
    }
    out[v * 3] = x;
    out[v * 3 + 1] = y;
    out[v * 3 + 2] = z;
  }
}

/* Small vector helpers. */
function add(a: Vec, b: Vec): Vec { return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; }
function sub(a: Vec, b: Vec): Vec { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
function scale(a: Vec, s: number): Vec { return [a[0] * s, a[1] * s, a[2] * s]; }
function dot(a: Vec, b: Vec): number { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
function len(a: Vec): number { return Math.hypot(a[0], a[1], a[2]); }
function cross(a: Vec, b: Vec): Vec { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }

function rotate(q: [number, number, number, number], v: Vec): Vec {
  const [x, y, z, w] = q;
  const ix = w * v[0] + y * v[2] - z * v[1];
  const iy = w * v[1] + z * v[0] - x * v[2];
  const iz = w * v[2] + x * v[1] - y * v[0];
  const iw = -x * v[0] - y * v[1] - z * v[2];
  return [ix * w + iw * -x + iy * -z - iz * -y, iy * w + iw * -y + iz * -x - ix * -z, iz * w + iw * -z + ix * -y - iy * -x];
}

/** Rotation whose columns are the axes `x`, `y`, `z`, as a quaternion. */
function quatFromAxes(x: Vec, y: Vec, z: Vec): [number, number, number, number] {
  const m00 = x[0], m10 = x[1], m20 = x[2];
  const m01 = y[0], m11 = y[1], m21 = y[2];
  const m02 = z[0], m12 = z[1], m22 = z[2];
  const tr = m00 + m11 + m22;
  if (tr > 0) {
    const s = 0.5 / Math.sqrt(tr + 1);
    return [(m21 - m12) * s, (m02 - m20) * s, (m10 - m01) * s, 0.25 / s];
  }
  if (m00 > m11 && m00 > m22) {
    const s = 2 * Math.sqrt(1 + m00 - m11 - m22);
    return [0.25 * s, (m01 + m10) / s, (m02 + m20) / s, (m21 - m12) / s];
  }
  if (m11 > m22) {
    const s = 2 * Math.sqrt(1 + m11 - m00 - m22);
    return [(m01 + m10) / s, 0.25 * s, (m12 + m21) / s, (m02 - m20) / s];
  }
  const s = 2 * Math.sqrt(1 + m22 - m00 - m11);
  return [(m02 + m20) / s, (m12 + m21) / s, 0.25 * s, (m10 - m01) / s];
}

/** Inverse of the matrix whose columns are m[0], m[1], m[2] (returned as rows). */
function invert3(m: number[][]): number[][] {
  const [a, b, c] = m;
  const det = a[0] * (b[1] * c[2] - b[2] * c[1]) - b[0] * (a[1] * c[2] - a[2] * c[1]) + c[0] * (a[1] * b[2] - a[2] * b[1]);
  const r = [cross(b as Vec, c as Vec), cross(c as Vec, a as Vec), cross(a as Vec, b as Vec)];
  return r.map((row) => row.map((v) => v / det));
}
