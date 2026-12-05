import * as THREE from 'three';
import { TILE } from './core';

/**
 * Glass tiles that break. Each tile is cut ahead of time into a handful of
 * shards: a Voronoi split of its face, pushed through its thickness, so every
 * piece is a convex prism and the pips stay printed on the pieces they fall on.
 *
 * Shards are cheap on purpose: each is one small mesh moved by its own simple
 * rigid-body step (gravity, bouncing and tipping flat on the floor, the walls
 * of the play area). They don't collide with each other or with the tiles.
 * A broken tile is put back by flying its shards home.
 */

/** Cut patterns: neighbouring tiles break differently. */
const PATTERNS = 3;
/** Shards per tile. */
const PIECES = 13;
export const SHARD_GRAVITY = 70;

interface Shape {
  geo: THREE.BufferGeometry;
  /** Centre of the shard in the tile's own frame. */
  at: THREE.Vector3;
  /** Its corners around that centre: what touches the floor. */
  corners: THREE.Vector3[];
  /** Rotational inertia (per unit mass), from its size. */
  inertia: number;
}

function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type P = [number, number];

/** Keep the part of convex polygon `poly` on the near side of the line halfway from `a` to `b`. */
function clip(poly: P[], a: P, b: P): P[] {
  const nx = b[0] - a[0];
  const ny = b[1] - a[1];
  const c = (nx * (a[0] + b[0])) / 2 + (ny * (a[1] + b[1])) / 2;
  const side = (p: P) => p[0] * nx + p[1] * ny - c;
  const out: P[] = [];
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i];
    const q = poly[(i + 1) % poly.length];
    const sp = side(p);
    const sq = side(q);
    if (sp <= 0) out.push(p);
    if (sp * sq < 0) {
      const t = sp / (sp - sq);
      out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]);
    }
  }
  return out;
}

/** One cut pattern: Voronoi cells of the face (z across, y up), more and smaller towards the middle. */
function cells(seed: number): P[][] {
  const r = rng(seed);
  const hw = TILE.w / 2;
  const hh = TILE.h / 2;
  const seeds: P[] = [];
  for (let i = 0; i < PIECES; i++) {
    // Squared towards the centre: glass breaks finer where it was struck.
    const sz = (r() * 2 - 1) * Math.abs(r() * 2 - 1) ** 0.4;
    const sy = (r() * 2 - 1) * Math.abs(r() * 2 - 1) ** 0.4;
    seeds.push([sz * hw * 0.95, sy * hh * 0.95]);
  }
  const rect: P[] = [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]];
  return seeds.map((s, i) => seeds.reduce((poly, o, j) => (i === j || poly.length < 3 ? poly : clip(poly, s, o)), rect)).filter((p) => p.length >= 3);
}

/** A prism through the tile's thickness (x) over polygon `poly` (z, y); the -x cap carries the pips (material 1). */
function prism(poly: P[]): Shape {
  // Centre of area.
  let area = 0, cz = 0, cy = 0;
  for (let i = 0; i < poly.length; i++) {
    const [z0, y0] = poly[i];
    const [z1, y1] = poly[(i + 1) % poly.length];
    const cr = z0 * y1 - z1 * y0;
    area += cr;
    cz += (z0 + z1) * cr;
    cy += (y0 + y1) * cr;
  }
  area /= 2;
  cz /= 6 * area;
  cy /= 6 * area;
  const hd = TILE.d / 2;
  const at = new THREE.Vector3(0, cy, cz);
  const pos: number[] = [];
  const nor: number[] = [];
  const uv: number[] = [];
  const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y - cy, z - cz);
  // The pip face's texture, as the tile's own -x face maps it: u across (z), v up (y).
  const uvOf = (p: THREE.Vector3) => [(p.z + cz + TILE.w / 2) / TILE.w, (p.y + cy + TILE.h / 2) / TILE.h];
  const tri = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, n: THREE.Vector3, textured: boolean) => {
    const face = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(c, a));
    if (face.dot(n) < 0) [b, c] = [c, b];
    for (const p of [a, b, c]) {
      pos.push(p.x, p.y, p.z);
      nor.push(n.x, n.y, n.z);
      uv.push(...(textured ? uvOf(p) : [0, 0]));
    }
  };
  const geo = new THREE.BufferGeometry();
  // Pip cap first (group, material 1), then the back cap and the broken edges (material 0).
  const front = poly.map(([z, y]) => v(-hd, y, z));
  const back = poly.map(([z, y]) => v(hd, y, z));
  const nFront = new THREE.Vector3(-1, 0, 0);
  for (let i = 1; i < front.length - 1; i++) tri(front[0], front[i], front[i + 1], nFront, true);
  const capCount = pos.length / 3;
  const nBack = new THREE.Vector3(1, 0, 0);
  for (let i = 1; i < back.length - 1; i++) tri(back[0], back[i], back[i + 1], nBack, false);
  for (let i = 0; i < poly.length; i++) {
    const j = (i + 1) % poly.length;
    const mid = new THREE.Vector3(0, (front[i].y + front[j].y) / 2, (front[i].z + front[j].z) / 2);
    const n = new THREE.Vector3(0, front[j].z - front[i].z, -(front[j].y - front[i].y)).normalize();
    if (n.dot(mid) < 0) n.negate();
    tri(front[i], front[j], back[j], n, false);
    tri(front[i], back[j], back[i], n, false);
  }
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.addGroup(0, capCount, 1);
  geo.addGroup(capCount, pos.length / 3 - capCount, 0);
  geo.computeBoundingSphere();
  const corners = [...front, ...back];
  const radius = Math.max(...corners.map((c) => c.length()));
  return { geo, at, corners, inertia: 0.4 * radius * radius };
}

let patterns: Shape[][] | null = null;
function shapes(i: number): Shape[] {
  patterns ??= Array.from({ length: PATTERNS }, (_, k) => cells(0x5eed + k * 7919).map(prism));
  return patterns[i % PATTERNS];
}

interface Shard {
  mesh: THREE.Mesh;
  shape: Shape;
  vel: THREE.Vector3;
  spin: THREE.Vector3;
  resting: number;
  /** Where it was when it started flying home. */
  from?: { p: THREE.Vector3; q: THREE.Quaternion };
}

const _q = new THREE.Quaternion();
const _v = new THREE.Vector3();
const _r = new THREE.Vector3();
const _w = new THREE.Vector3();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();
const _tq = new THREE.Quaternion();

export class Shards {
  /** Pull on flying shards; the menu's gravity slider scales it. */
  gravity = SHARD_GRAVITY;
  private broken = new Map<number, { group: THREE.Group; shards: Shard[]; settled: number }>();

  constructor(
    private scene: THREE.Scene,
    private area: [number, number, number, number],
  ) {}

  isBroken(i: number) {
    return this.broken.has(i);
  }

  /** Anything still flying or sliding. */
  get moving() {
    for (const b of this.broken.values()) if (b.shards.some((s) => s.resting < 0.3)) return true;
    return false;
  }

  /** Seconds tile `i`'s pieces have all lain still. */
  settled(i: number) {
    return this.broken.get(i)?.settled ?? 0;
  }

  /**
   * Break tile `mesh` (index `i`) where it is. `velocity` gives the speed of any
   * point of the tile as it broke; `at` is where it was hit, and the pieces fly
   * out from there with `burst` on top.
   */
  break(i: number, mesh: THREE.Mesh, velocity: (p: THREE.Vector3) => THREE.Vector3, spin: THREE.Vector3, at: THREE.Vector3, burst: number) {
    if (this.broken.has(i)) return;
    mesh.updateWorldMatrix(true, false);
    const pose = mesh.matrixWorld;
    const tileQ = new THREE.Quaternion();
    pose.decompose(_p, tileQ, _s);
    const group = new THREE.Group();
    const r = rng(i * 131 + Math.floor(performance.now()));
    const shards = shapes(i).map((shape) => {
      const m = new THREE.Mesh(shape.geo, mesh.material);
      m.castShadow = mesh.castShadow;
      m.receiveShadow = mesh.receiveShadow;
      m.position.copy(shape.at).applyMatrix4(pose);
      m.quaternion.copy(tileQ);
      // Away from where it was struck, mostly sideways, and up off the floor: the speed into
      // the floor went into breaking it.
      const out = _v.subVectors(m.position, at).setY(0);
      if (out.lengthSq() < 1e-6) out.set(r() - 0.5, 0, r() - 0.5);
      out.normalize();
      const vel = velocity(m.position.clone());
      vel.y = Math.max(0, vel.y);
      vel.addScaledVector(out, burst * (0.6 + r() * 0.8));
      vel.y += burst * (0.5 + r() * 0.7);
      const tumble = new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).multiplyScalar(burst * 2.4).add(spin);
      group.add(m);
      return { mesh: m, shape, vel, spin: tumble, resting: 0 };
    });
    this.scene.add(group);
    mesh.visible = false;
    this.broken.set(i, { group, shards, settled: 0 });
  }

  step(dt: number) {
    if (!this.broken.size || dt <= 0) return;
    const sub = Math.max(1, Math.ceil(dt / (1 / 240)));
    const h = dt / sub;
    const [x0, x1, z0, z1] = this.area;
    for (const b of this.broken.values()) {
      let still = true;
      for (const s of b.shards) {
        if (s.from) continue;
        if (s.resting >= 0.3) continue;
        still = false;
        const { mesh, shape, vel, spin } = s;
        for (let k = 0; k < sub; k++) {
          vel.y -= this.gravity * h;
          mesh.position.addScaledVector(vel, h);
          const w = spin.length();
          if (w > 1e-6) mesh.quaternion.premultiply(_q.setFromAxisAngle(_w.copy(spin).divideScalar(w), w * h)).normalize();
          // The lowest corner against the floor: bounce, drag and tip the shard.
          let low = Infinity;
          for (const c of shape.corners) {
            _v.copy(c).applyQuaternion(mesh.quaternion);
            if (_v.y < low) {
              low = _v.y;
              _r.copy(_v);
            }
          }
          const bottom = mesh.position.y + low;
          if (bottom < 0) {
            mesh.position.y -= bottom;
            // Speed of the touching corner.
            const cv = _w.copy(spin).cross(_r).add(vel);
            if (cv.y < 0) {
              // Impulse along the floor normal, with the shard's turning taken into account.
              const rn = _s.set(-_r.z, 0, _r.x); // r × up
              const j = (-(1 + 0.22) * cv.y) / (1 + rn.lengthSq() / shape.inertia);
              vel.y += j;
              spin.addScaledVector(rn, j / shape.inertia);
              // Friction on the sliding corner: an impulse against its slide, which also turns the shard.
              const tx = cv.x, tz = cv.z;
              const tl = Math.hypot(tx, tz);
              if (tl > 1e-6) {
                const f = (Math.min(tl, 0.5 * j) / tl) * 0.6;
                const fric = _s.set(-tx * f, 0, -tz * f);
                vel.add(fric);
                spin.addScaledVector(fric.cross(_r).negate(), 1 / shape.inertia);
              }
            }
            // Rolling and rocking on the floor die away quickly; a fast skid carries on.
            const slow = vel.lengthSq() < 1;
            spin.multiplyScalar(slow ? 0.93 : 0.985);
            vel.x *= slow ? 0.97 : 0.995;
            vel.z *= slow ? 0.97 : 0.995;
          }
          // Walls of the play area.
          if (mesh.position.x < x0 || mesh.position.x > x1) {
            mesh.position.x = Math.min(x1, Math.max(x0, mesh.position.x));
            vel.x *= -0.3;
          }
          if (mesh.position.z < z0 || mesh.position.z > z1) {
            mesh.position.z = Math.min(z1, Math.max(z0, mesh.position.z));
            vel.z *= -0.3;
          }
        }
        const onFloor = mesh.position.y + this.lowest(s) < 0.01;
        if (onFloor && vel.length() < 0.4 && spin.length() < 3) {
          // Nearly stopped: lay it flat and let it rest.
          s.resting += dt;
          vel.setScalar(0);
          spin.setScalar(0);
          this.layFlat(s, dt);
        } else {
          s.resting = 0;
        }
      }
      b.settled = still ? b.settled + dt : 0;
    }
  }

  private lowest(s: Shard) {
    let low = Infinity;
    for (const c of s.shape.corners) low = Math.min(low, _v.copy(c).applyQuaternion(s.mesh.quaternion).y);
    return low;
  }

  /** Ease a resting shard onto its broad side, so none is left balanced on an edge. */
  private layFlat(s: Shard, dt: number) {
    const side = _v.set(1, 0, 0).applyQuaternion(s.mesh.quaternion);
    const target = _w.set(0, side.y >= 0 ? 1 : -1, 0);
    _tq.setFromUnitVectors(side, target);
    s.mesh.quaternion.premultiply(_q.identity().slerp(_tq, Math.min(1, dt * 10))).normalize();
    s.mesh.position.y -= this.lowest(s) + s.mesh.position.y;
  }

  /**
   * Fly tile `i`'s pieces home to the tile drawn at `pose` (its world matrix),
   * `u` of the way (0 → 1). At 1 the pieces go and the tile is shown again.
   */
  gather(i: number, mesh: THREE.Mesh, u: number) {
    const b = this.broken.get(i);
    if (!b) return;
    if (u >= 1) {
      this.restore(i, mesh);
      return;
    }
    mesh.updateWorldMatrix(true, false);
    mesh.matrixWorld.decompose(_p, _tq, _s);
    const k = u * u * (3 - 2 * u);
    for (const s of b.shards) {
      s.from ??= { p: s.mesh.position.clone(), q: s.mesh.quaternion.clone() };
      _v.copy(s.shape.at).applyMatrix4(mesh.matrixWorld);
      s.mesh.position.lerpVectors(s.from.p, _v, k);
      // A little hop on the way, so they don't drag along the floor.
      s.mesh.position.y += Math.sin(Math.PI * k) * 0.5;
      s.mesh.quaternion.slerpQuaternions(s.from.q, _tq, k);
    }
  }

  /** Put tile `i` back at once. */
  restore(i: number, mesh: THREE.Mesh) {
    const b = this.broken.get(i);
    if (!b) return;
    this.scene.remove(b.group);
    this.broken.delete(i);
    mesh.visible = true;
  }

  restoreAll(meshes: THREE.Mesh[]) {
    for (const i of [...this.broken.keys()]) this.restore(i, meshes[i]);
  }

  /** Where tile `i`'s pieces lie, on average. */
  centre(i: number): THREE.Vector3 | null {
    const b = this.broken.get(i);
    if (!b) return null;
    const c = new THREE.Vector3();
    for (const s of b.shards) c.add(s.mesh.position);
    return c.divideScalar(b.shards.length);
  }

  /** Each broken tile's index. */
  get tiles() {
    return [...this.broken.keys()];
  }

  dispose() {
    for (const b of this.broken.values()) this.scene.remove(b.group);
    this.broken.clear();
    for (const set of patterns ?? []) for (const s of set) s.geo.dispose();
    patterns = null;
  }
}
