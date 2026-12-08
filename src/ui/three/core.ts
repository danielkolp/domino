import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

/** Real domino proportions: 1 : 2 : 0.3. */
export const TILE = { w: 1, h: 2, d: 0.3, r: 0.07 };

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
    r.shadowMap.type = THREE.PCFSoftShadowMap;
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
const LABEL = '"Familjen Grotesk Variable", sans-serif';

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

  // Divider groove.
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
      ctx.font = `500 26px ${LABEL}`;
      ctx.globalAlpha = 0.55;
      ctx.textBaseline = 'alphabetic';
      ctx.fillText(String(f.n).padStart(3, '0'), 22, FACE_H - 22);
      ctx.globalAlpha = 1;
    }
  } else if (f.bottom !== undefined) {
    pips(ctx, f.bottom, FACE_H / 2, f.ink);
  }

  if (f.mark) {
    ctx.font = `500 24px ${LABEL}`;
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
/* Ivory, close up                                                           */
/* ------------------------------------------------------------------------- */

const IV_W = 512;
const IV_H = 1024;

function grainNoise(ctx: CanvasRenderingContext2D, w: number, h: number, amount: number) {
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    // Fine grain plus the odd darker fleck, like polished bone.
    const n = (Math.random() - 0.5) * amount - (Math.random() < 0.002 ? amount * 1.5 : 0);
    d[i] += n;
    d[i + 1] += n;
    d[i + 2] += n;
  }
  ctx.putImageData(img, 0, 0);
}

function canvas(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return { c, ctx: c.getContext('2d', { willReadFrequently: true })! };
}

function pipCentres(count: number, y0: number): Array<[number, number]> {
  const pad = IV_W * 0.25;
  const step = (IV_W - pad * 2) / 2;
  return PIP_GRID[Math.max(0, Math.min(6, count))].map(([px, py]) => [pad + px * step, y0 + pad + py * step]);
}

let grainTex: THREE.CanvasTexture | null = null;
/** A near-white grain to multiply over a tile's plain sides. */
export function ivoryGrain(): THREE.CanvasTexture {
  if (grainTex) return grainTex;
  const { c, ctx } = canvas(256, 256);
  ctx.fillStyle = '#f4f4f4';
  ctx.fillRect(0, 0, 256, 256);
  grainNoise(ctx, 256, 256, 12);
  grainTex = new THREE.CanvasTexture(c);
  grainTex.colorSpace = THREE.SRGBColorSpace;
  return grainTex;
}

/**
 * The pip face of an ivory tile seen close up: a colour map with drilled,
 * inked pips and a divider groove, and matching bump and roughness maps so
 * the light catches the wells and the polish.
 */
export function ivoryFace(renderer: THREE.WebGLRenderer, top: number, bottom: number, ivory: string) {
  const pips = [...pipCentres(top, 0), ...pipCentres(bottom, IV_H / 2)];
  const r = IV_W * 0.072;
  const mid = IV_H / 2;

  // Colour.
  const col = canvas(IV_W, IV_H);
  let ctx = col.ctx;
  ctx.fillStyle = ivory;
  ctx.fillRect(0, 0, IV_W, IV_H);
  // A touch brighter in the middle and cooler towards the edges, like polished porcelain.
  const tone = ctx.createRadialGradient(IV_W / 2, mid, IV_W * 0.2, IV_W / 2, mid, IV_H * 0.62);
  tone.addColorStop(0, 'rgba(255,255,255,0.35)');
  tone.addColorStop(1, 'rgba(120,124,132,0.12)');
  ctx.fillStyle = tone;
  ctx.fillRect(0, 0, IV_W, IV_H);
  grainNoise(ctx, IV_W, IV_H, 9);
  for (const [cx, cy] of pips) {
    // Worn rim, then the inked well, lit from inside on its lower-right wall.
    ctx.fillStyle = 'rgba(50,52,58,0.16)';
    ctx.beginPath();
    ctx.arc(cx, cy, r * 1.14, 0, Math.PI * 2);
    ctx.fill();
    const well = ctx.createRadialGradient(cx + r * 0.3, cy + r * 0.3, r * 0.1, cx, cy, r);
    well.addColorStop(0, '#29292b');
    well.addColorStop(0.7, '#131314');
    well.addColorStop(1, '#080809');
    ctx.fillStyle = well;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.16)';
    ctx.lineWidth = r * 0.16;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.84, Math.PI * 0.05, Math.PI * 0.6);
    ctx.stroke();
  }
  // The divider: an inked groove with a lit lower lip.
  ctx.fillStyle = '#141415';
  ctx.fillRect(IV_W * 0.12, mid - 5, IV_W * 0.76, 8);
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  ctx.fillRect(IV_W * 0.12, mid + 3, IV_W * 0.76, 2);

  // Bump: pips and groove sunk into the surface.
  const bump = canvas(IV_W, IV_H);
  ctx = bump.ctx;
  ctx.fillStyle = '#c8c8c8';
  ctx.fillRect(0, 0, IV_W, IV_H);
  grainNoise(ctx, IV_W, IV_H, 6);
  for (const [cx, cy] of pips) {
    const g = ctx.createRadialGradient(cx, cy, r * 0.55, cx, cy, r * 1.08);
    g.addColorStop(0, '#000');
    g.addColorStop(1, '#c8c8c8');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 1.08, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#303030';
  ctx.fillRect(IV_W * 0.12, mid - 5, IV_W * 0.76, 8);

  // Roughness (green channel): highly polished ivory, glossier ink.
  const rough = canvas(IV_W, IV_H);
  ctx = rough.ctx;
  ctx.fillStyle = '#3c3c3c';
  ctx.fillRect(0, 0, IV_W, IV_H);
  grainNoise(ctx, IV_W, IV_H, 14);
  ctx.fillStyle = '#2a2a2a';
  for (const [cx, cy] of pips) {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Glow (emissive): the pips and groove alone, white on black. The Glass look etches them with it.
  const glow = canvas(IV_W, IV_H);
  ctx = glow.ctx;
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, IV_W, IV_H);
  ctx.fillStyle = '#fff';
  for (const [cx, cy] of pips) {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillRect(IV_W * 0.12, mid - 4, IV_W * 0.76, 6);

  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const tex = (c: HTMLCanvasElement, srgb: boolean) => {
    const t = new THREE.CanvasTexture(c);
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = aniso;
    return t;
  };
  return { map: tex(col.c, true), bumpMap: tex(bump.c, false), roughnessMap: tex(rough.c, false), glowMap: tex(glow.c, true) };
}

/* ------------------------------------------------------------------------- */
/* Meshes                                                                    */
/* ------------------------------------------------------------------------- */

const geoCache = new Map<string, THREE.BufferGeometry>();
export function tileGeometry(x: number, y: number, z: number, segments = 3, radius = TILE.r) {
  const k = `${x}|${y}|${z}|${segments}|${radius}`;
  let g = geoCache.get(k);
  if (!g) {
    g = new RoundedBoxGeometry(x, y, z, segments, radius);
    geoCache.set(k, g);
  }
  return g;
}

export function shadowGround(opacity: number) {
  const g = new THREE.Mesh(new THREE.PlaneGeometry(400, 60), new THREE.ShadowMaterial({ opacity }));
  g.rotation.x = -Math.PI / 2;
  g.receiveShadow = true;
  return g;
}

let fadeTex: THREE.CanvasTexture | null = null;
/** White in the middle, easing to black at the edge: an alpha map that melts a plane into the page. */
function fadeTexture() {
  if (fadeTex) return fadeTex;
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
  // A smooth-step falloff: no visible rim where the floor ends.
  for (let i = 0; i <= 10; i++) {
    const t = i / 10;
    const v = 1 - t * t * (3 - 2 * t);
    const c = Math.round(v * 255);
    g.addColorStop(t, `rgb(${c},${c},${c})`);
  }
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  fadeTex = new THREE.CanvasTexture(c);
  return fadeTex;
}

let blobTex: THREE.CanvasTexture | null = null;
/** A soft dark blob: ambient occlusion under a tile. */
export function contactBlob() {
  if (!blobTex) {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const ctx = c.getContext('2d')!;
    const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(0,0,0,0.85)');
    g.addColorStop(0.5, 'rgba(0,0,0,0.35)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    blobTex = new THREE.CanvasTexture(c);
  }
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false, opacity: 0.5 }),
  );
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.004;
  m.renderOrder = 1;
  return m;
}

/**
 * A floor the dominoes stand on: a slightly different tone from the page that fades
 * out in every direction (so it blends into the background), with a shadow-catching
 * layer on top for crisp-but-soft cast shadows.
 */
export function softFloor(width = 50, depth = 14) {
  const group = new THREE.Group();
  const floorMat = new THREE.MeshBasicMaterial({ color: '#888', transparent: true, alphaMap: fadeTexture(), depthWrite: false });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(width, depth), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.003;
  floor.renderOrder = 0;
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(width, depth), new THREE.ShadowMaterial({ opacity: 0.3, transparent: true }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.receiveShadow = true;
  group.add(floor, shadow);
  return {
    group,
    shadowMat: shadow.material,
    /** Tint the floor as a blend between the page background and its ink colour. */
    tone(bg: string, ink: string, mix: number) {
      floorMat.color.set(bg).lerp(new THREE.Color(ink), mix);
    },
    dispose() {
      floor.geometry.dispose();
      shadow.geometry.dispose();
      floorMat.dispose();
      shadow.material.dispose();
    },
  };
}

let smokeTex: THREE.CanvasTexture | null = null;
/** Soft drifting smoke: a few octaves of blurred value noise, in the green channel. */
function smokeTexture() {
  if (smokeTex) return smokeTex;
  const size = 256;
  const out = new Float32Array(size * size);
  let amp = 1;
  let total = 0;
  for (const cells of [3, 6, 12, 24]) {
    const grid = Array.from({ length: (cells + 1) * (cells + 1) }, () => Math.random());
    const at = (x: number, y: number) => grid[(y % cells) * (cells + 1) + (x % cells)];
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const fx = (x / size) * cells;
        const fy = (y / size) * cells;
        const ix = Math.floor(fx);
        const iy = Math.floor(fy);
        const sx = (fx - ix) * (fx - ix) * (3 - 2 * (fx - ix));
        const sy = (fy - iy) * (fy - iy) * (3 - 2 * (fy - iy));
        const top = at(ix, iy) * (1 - sx) + at(ix + 1, iy) * sx;
        const bottom = at(ix, iy + 1) * (1 - sx) + at(ix + 1, iy + 1) * sx;
        out[y * size + x] += (top * (1 - sy) + bottom * sy) * amp;
      }
    }
    total += amp;
    amp *= 0.5;
  }
  const { c, ctx } = canvas(size, size);
  const img = ctx.createImageData(size, size);
  for (let i = 0; i < out.length; i++) {
    // Wisps rather than an even haze: only the upper part of the noise shows.
    const v = Math.max(0, Math.min(1, (out[i] / total - 0.42) * 2.4));
    const b = Math.round(v * v * 255);
    img.data.set([b, b, b, 255], i * 4);
  }
  ctx.putImageData(img, 0, 0);
  smokeTex = new THREE.CanvasTexture(c);
  smokeTex.wrapS = smokeTex.wrapT = THREE.RepeatWrapping;
  return smokeTex;
}

/**
 * A dark lacquered floor with smoke in it that fades out all round, like
 * softFloor, but it mirrors what stands on it. Call `reflect` before each
 * render: it draws the scene upside down into a texture the floor shows.
 */
export function glossyFloor(width: number, depth: number, { tint = '#171718', smoke = '#46464b', strength = 0.32 } = {}) {
  const group = new THREE.Group();
  const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
  const uniforms = {
    fadeMap: { value: fadeTexture() },
    smokeMap: { value: smokeTexture() },
    reflMap: { value: target.texture },
    tint: { value: new THREE.Color(tint) },
    smoke: { value: new THREE.Color(smoke) },
    strength: { value: strength },
    resolution: { value: new THREE.Vector2(1, 1) },
    smokeScale: { value: new THREE.Vector2(width / 6, depth / 6) },
  };
  const floorMat = new THREE.ShaderMaterial({
    uniforms,
    // Drawn with the opaque objects (blending by hand) so see-through tiles show the floor behind them.
    transparent: false,
    blending: THREE.CustomBlending,
    blendSrc: THREE.SrcAlphaFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    // Without its own alpha factors the canvas gets the fade squared, and light pages glow white.
    blendSrcAlpha: THREE.OneFactor,
    blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
    depthWrite: false,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D fadeMap;
      uniform sampler2D smokeMap;
      uniform sampler2D reflMap;
      uniform vec3 tint;
      uniform vec3 smoke;
      uniform float strength;
      uniform vec2 resolution;
      uniform vec2 smokeScale;
      varying vec2 vUv;
      void main() {
        float fade = texture2D(fadeMap, vUv).g;
        float wisp = texture2D(smokeMap, vUv * smokeScale).g;
        vec3 base = mix(tint, smoke, wisp);
        vec4 mirror = texture2D(reflMap, gl_FragCoord.xy / resolution);
        // The smoke dulls the mirror a little where it is thickest.
        float k = strength * (1.0 - 0.45 * wisp);
        vec3 col = base * (1.0 - mirror.a * k) + mirror.rgb * k;
        gl_FragColor = vec4(col, fade);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(width, depth), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.003;
  floor.renderOrder = -1;
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(width, depth), new THREE.ShadowMaterial({ opacity: 0.5, transparent: true }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.receiveShadow = true;
  group.add(floor, shadow);
  const size = new THREE.Vector2();
  const clear = new THREE.Color();
  return {
    group,
    shadowMat: shadow.material,
    /** Retint for a page palette: the floor is the background lifted towards the ink. */
    tone(bg: string, ink: string, mix: number, mirror: number) {
      uniforms.tint.value.set(bg).lerp(new THREE.Color(ink), mix * 0.5);
      uniforms.smoke.value.set(bg).lerp(new THREE.Color(ink), mix * 1.6);
      uniforms.strength.value = mirror;
    },
    reflect(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera) {
      renderer.getDrawingBufferSize(size);
      if (target.width !== size.x || target.height !== size.y) target.setSize(size.x, size.y);
      uniforms.resolution.value.copy(size);
      const prev = renderer.getRenderTarget();
      const alpha = renderer.getClearAlpha();
      renderer.getClearColor(clear);
      group.visible = false;
      // Mirror the world in the floor (y = 0); three flips the face winding for a negative scale.
      scene.scale.y = -1;
      scene.updateMatrixWorld(true);
      renderer.setRenderTarget(target);
      renderer.setClearColor(0x000000, 0);
      renderer.clear();
      renderer.render(scene, camera);
      scene.scale.y = 1;
      scene.updateMatrixWorld(true);
      group.visible = true;
      renderer.setRenderTarget(prev);
      renderer.setClearColor(clear, alpha);
    },
    dispose() {
      floor.geometry.dispose();
      shadow.geometry.dispose();
      floorMat.dispose();
      shadow.material.dispose();
      target.dispose();
    },
  };
}

export function disposeObject(root: THREE.Object3D) {
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.material) {
      const mats = Array.isArray(m.material) ? m.material : [m.material];
      for (const mat of mats) {
        const std = mat as THREE.MeshStandardMaterial;
        std.map?.dispose();
        std.bumpMap?.dispose();
        std.roughnessMap?.dispose();
        std.emissiveMap?.dispose();
        mat.dispose();
      }
    }
  });
}
