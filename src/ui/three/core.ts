import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

/** Real domino proportions: 1 : 2 : 0.3. */
export const TILE = { w: 1, h: 2, d: 0.3, r: 0.07 };
export const BRASS = '#b8995a';

/** Pip layouts on a 3×3 grid. Index = pip count. */
export const PIP_GRID: Array<Array<[number, number]>> = [
  [],
  [[1, 1]],
  [[0, 0], [2, 2]],
  [[0, 0], [1, 1], [2, 2]],
  [[0, 0], [2, 0], [0, 2], [2, 2]],
  [[0, 0], [2, 0], [1, 1], [0, 2], [2, 2]],
  [[0, 0], [2, 0], [0, 1], [2, 1], [0, 2], [2, 2]],
];

let glOk: boolean | null = null;
export function webglAvailable(): boolean {
  if (glOk !== null) return glOk;
  try {
    const c = document.createElement('canvas');
    glOk = !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    glOk = false;
  }
  return glOk;
}

export function makeRenderer(): THREE.WebGLRenderer | null {
  try {
    const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
    // Phones are fill-rate limited: 1.5× is still crisp on a 3× screen at a fraction of the cost.
    const coarse = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, coarse ? 1.5 : 2));
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = THREE.NoToneMapping;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFShadowMap;
    r.setClearColor(0x000000, 0);
    r.domElement.style.display = 'block';
    r.domElement.style.width = '100%';
    r.domElement.style.height = '100%';
    r.domElement.setAttribute('aria-hidden', 'true');
    return r;
  } catch {
    return null;
  }
}

/* ------------------------------------------------------------------------- */
/* Toppling geometry                                                         */
/* ------------------------------------------------------------------------- */

type P = [number, number];

/** A tile's 2D silhouette, pivoting clockwise (toward +x) on its bottom-right edge at x = p. */
function silhouette(p: number, w: number, h: number, th: number): P[] {
  const c = Math.cos(th);
  const s = Math.sin(th);
  return ([[-w, 0], [0, 0], [0, h], [-w, h]] as P[]).map(([x, y]) => [p + x * c + y * s, -x * s + y * c]);
}

function inside(pt: P, poly: P[]): boolean {
  let sign = 0;
  for (let i = 0; i < poly.length; i++) {
    const [ax, ay] = poly[i];
    const [bx, by] = poly[(i + 1) % poly.length];
    const cr = (bx - ax) * (pt[1] - ay) - (by - ay) * (pt[0] - ax);
    if (Math.abs(cr) < 1e-9) continue;
    const sg = Math.sign(cr);
    if (sign === 0) sign = sg;
    else if (sg !== sign) return false;
  }
  return true;
}

/** Angle at which a falling tile first touches its neighbour (itself tilted by `phi`), spacing `d`. */
function contactAngle(d: number, w: number, h: number, phi: number): number {
  const B = silhouette(d, w, h, phi);
  const hit = (th: number) => {
    const A = silhouette(0, w, h, th);
    return A.some((p) => inside(p, B)) || B.some((p) => inside(p, A));
  };
  const HALF = Math.PI / 2;
  let lo = 0;
  let hi = HALF;
  let found = false;
  for (let k = 1; k <= 120; k++) {
    const th = (k / 120) * HALF;
    if (hit(th)) {
      hi = th;
      lo = ((k - 1) / 120) * HALF;
      found = true;
      break;
    }
  }
  if (!found) return HALF;
  for (let k = 0; k < 14; k++) {
    const m = (lo + hi) / 2;
    if (hit(m)) hi = m;
    else lo = m;
  }
  return lo;
}

const restCache = new Map<string, { first: number; rest: number[] }>();

/**
 * Resting angles for a fully collapsed row of `n` tiles: the last lies flat,
 * every other leans on the one after it. `first` is the angle at which a tile
 * touches a still-standing neighbour.
 */
export function topple(n: number, d: number, w: number, h: number) {
  const k = `${d}|${w}|${h}`;
  let c = restCache.get(k);
  if (!c) {
    c = { first: contactAngle(d, w, h, 0), rest: [Math.PI / 2] };
    restCache.set(k, c);
  }
  while (c.rest.length < n) c.rest.push(contactAngle(d, w, h, c.rest[c.rest.length - 1]));
  // rest[j] counts from the end of the row: rest[0] = last tile.
  const rest = Array.from({ length: n }, (_, i) => c!.rest[n - 1 - i]);
  return { first: c.first, rest };
}

const leanCache = new Map<string, number[]>();

/**
 * Angles for a row whose last tile stands at `end` (0 = upright, π/2 = flat)
 * and every earlier tile leans on the one after it. Returned first→last.
 */
export function leanAngles(n: number, d: number, w: number, h: number, end: number): number[] {
  const k = `${d}|${w}|${h}|${end.toFixed(4)}`;
  let c = leanCache.get(k);
  if (!c) {
    c = [end];
    leanCache.set(k, c);
  }
  while (c.length < n) {
    const prev = c[c.length - 1];
    // The lean converges after a handful of tiles; stop recomputing once it does.
    const next = c.length > 8 && Math.abs(prev - c[c.length - 2]) < 1e-4 ? prev : contactAngle(d, w, h, prev);
    c.push(next);
  }
  return Array.from({ length: n }, (_, i) => c![n - 1 - i]);
}

/**
 * Angles for a cascade at time `t` (seconds since the push). Tile i starts at
 * i·T, falls with gravity to its contact angle, then is carried down as the
 * next tile falls.
 */
export function cascadeAngles(t: number, n: number, T: number, first: number, rest: number[], out: number[]) {
  for (let i = n - 1; i >= 0; i--) {
    const u = Math.min(1, Math.max(0, (t - i * T) / (i === n - 1 ? T * 1.5 : T)));
    const free = u * u;
    if (i === n - 1) {
      out[i] = rest[i] * free;
    } else {
      const fNext = rest[i + 1] > 0 ? out[i + 1] / rest[i + 1] : 1;
      out[i] = fNext > 0 ? first + (rest[i] - first) * fNext : first * free;
    }
  }
  return out;
}

/* ------------------------------------------------------------------------- */
/* Faces                                                                     */
/* ------------------------------------------------------------------------- */

export interface FaceSpec {
  bg: string;
  ink: string;
  top: number;
  bottom?: number;
  label?: string;
  n?: number;
  mark?: { text: string; color: string };
}

const FACE_W = 256;
const FACE_H = 512;
const DISPLAY = '"Inter Tight Variable", "Inter Tight", system-ui, sans-serif';
const MONO = '"IBM Plex Mono", ui-monospace, monospace';

function pips(ctx: CanvasRenderingContext2D, count: number, y0: number, ink: string) {
  const s = FACE_W;
  const pad = s * 0.25;
  const step = (s - pad * 2) / 2;
  const r = s * 0.068;
  for (const [px, py] of PIP_GRID[Math.max(0, Math.min(6, count))]) {
    const cx = pad + px * step;
    const cy = y0 + pad + py * step;
    // Drilled pip: dark well with a faint lip catching the light.
    ctx.fillStyle = ink;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.10)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, r + 1, Math.PI * 0.15, Math.PI * 0.85);
    ctx.stroke();
  }
}

function wrap(ctx: CanvasRenderingContext2D, text: string, max: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = '';
  for (const w of words) {
    const next = line ? `${line} ${w}` : w;
    if (ctx.measureText(next).width <= max || !line) line = next;
    else {
      lines.push(line);
      line = w;
    }
  }
  if (line) lines.push(line);
  return lines;
}

export function drawFace(canvas: HTMLCanvasElement, f: FaceSpec) {
  canvas.width = FACE_W;
  canvas.height = FACE_H;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = f.bg;
  ctx.fillRect(0, 0, FACE_W, FACE_H);

  pips(ctx, f.top, 0, f.ink);

  // Divider groove (the brass pin is real geometry).
  ctx.fillStyle = f.ink;
  ctx.globalAlpha = 0.8;
  ctx.fillRect(FACE_W * 0.13, FACE_H / 2 - 3, FACE_W * 0.74, 6);
  ctx.globalAlpha = 1;

  if (f.label !== undefined) {
    const max = FACE_W - 44;
    const text = f.label.toUpperCase();
    let size = 46;
    let lines: string[] = [];
    for (; size >= 24; size -= 2) {
      ctx.font = `700 ${size}px ${DISPLAY}`;
      lines = wrap(ctx, text, max);
      if (lines.length <= 3 && lines.every((l) => ctx.measureText(l).width <= max)) break;
    }
    if (lines.length > 3) {
      lines = lines.slice(0, 3);
      lines[2] = `${lines[2].replace(/\s+\S*$/, '')}…`;
    }
    ctx.fillStyle = f.ink;
    ctx.textBaseline = 'top';
    const lh = size * 0.98;
    lines.forEach((l, i) => {
      // Squeeze rather than overflow on a single very long word.
      const wdt = ctx.measureText(l).width;
      ctx.save();
      ctx.translate(22, FACE_H / 2 + 26 + i * lh);
      if (wdt > max) ctx.scale(max / wdt, 1);
      ctx.fillText(l, 0, 0);
      ctx.restore();
    });
    if (f.n !== undefined) {
      ctx.font = `500 26px ${MONO}`;
      ctx.globalAlpha = 0.55;
      ctx.textBaseline = 'alphabetic';
      ctx.fillText(String(f.n).padStart(3, '0'), 22, FACE_H - 22);
      ctx.globalAlpha = 1;
    }
  } else if (f.bottom !== undefined) {
    pips(ctx, f.bottom, FACE_H / 2, f.ink);
  }

  if (f.mark) {
    ctx.font = `500 24px ${MONO}`;
    ctx.textBaseline = 'top';
    ctx.fillStyle = f.mark.color;
    ctx.fillRect(FACE_W - 74, 18, 56, 34);
    ctx.fillStyle = f.bg;
    ctx.fillText(f.mark.text, FACE_W - 66, 22);
  }
}

export function faceTexture(renderer: THREE.WebGLRenderer, f: FaceSpec) {
  const canvas = document.createElement('canvas');
  drawFace(canvas, f);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  return { tex, canvas };
}

/* ------------------------------------------------------------------------- */
/* Meshes                                                                    */
/* ------------------------------------------------------------------------- */

const geoCache = new Map<string, THREE.BufferGeometry>();
export function tileGeometry(x: number, y: number, z: number) {
  const k = `${x}|${y}|${z}`;
  let g = geoCache.get(k);
  if (!g) {
    g = new RoundedBoxGeometry(x, y, z, 3, TILE.r);
    geoCache.set(k, g);
  }
  return g;
}

let pinGeo: THREE.CylinderGeometry | null = null;
let pinMat: THREE.MeshStandardMaterial | null = null;
export function brassPin() {
  pinGeo ??= new THREE.CylinderGeometry(0.055, 0.055, 0.05, 20);
  pinMat ??= new THREE.MeshStandardMaterial({ color: BRASS, metalness: 0.85, roughness: 0.28 });
  const m = new THREE.Mesh(pinGeo, pinMat);
  m.castShadow = false;
  return m;
}

export function shadowGround(opacity: number) {
  const g = new THREE.Mesh(new THREE.PlaneGeometry(400, 60), new THREE.ShadowMaterial({ opacity }));
  g.rotation.x = -Math.PI / 2;
  g.receiveShadow = true;
  return g;
}

export function disposeObject(root: THREE.Object3D) {
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.material) {
      const mats = Array.isArray(m.material) ? m.material : [m.material];
      for (const mat of mats) {
        if (mat === pinMat) continue;
        const map = (mat as THREE.MeshStandardMaterial).map;
        map?.dispose();
        mat.dispose();
      }
    }
  });
}
