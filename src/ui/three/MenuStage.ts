import * as THREE from 'three';
import { brassPin, cascadeAngles, disposeObject, faceTexture, makeRenderer, softFloor, tileGeometry, TILE, topple } from './core';

// Blanks and low numbers up front, like a set fresh out of the box.
const FACES: Array<[number, number]> = [
  [1, 0], [1, 1], [2, 1], [1, 3], [4, 3], [3, 5], [6, 2], [5, 6], [2, 4], [6, 6], [0, 3], [5, 5],
];

const SPACING = 1.1;
const IVORY = '#ece6d8';
const BLACK = '#0d0d0c';

// Cycle (seconds): stand, fall, lie still, stand back up.
const STAND = 2.2;
const T = 0.13;
const HOLD = 1.6;
const REWIND = 1.1;

/**
 * Menu figure: a short run of ivory dominoes drawn like a plate in an atlas —
 * orthographic, evenly lit, a soft contact shadow and nothing more. Every few
 * seconds the first tile is pushed and the run goes down, then resets.
 */
export class MenuStage {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
  private pivots: THREE.Group[] = [];
  private angles: number[] = [];
  private raf = 0;
  private t0 = 0;
  private ro: ResizeObserver;
  private n = FACES.length;
  private cycle: number;
  private fall: { first: number; rest: number[] };
  private bounds: THREE.Vector3[];
  private floor: ReturnType<typeof softFloor>;

  static create(host: HTMLElement, reduced: boolean) {
    const r = makeRenderer();
    return r ? new MenuStage(host, r, reduced) : null;
  }

  private constructor(
    private host: HTMLElement,
    renderer: THREE.WebGLRenderer,
    private reduced: boolean,
  ) {
    this.renderer = renderer;
    host.appendChild(renderer.domElement);
    this.fall = topple(this.n, SPACING, TILE.d, TILE.h);
    this.cycle = STAND + this.n * T + T * 1.5 + HOLD + REWIND + 0.4;

    // Light from almost overhead: faces read flat, shadows stay short and soft.
    const key = new THREE.DirectionalLight('#ffffff', 1.5);
    key.position.set(-2.5, 10, 3.5);
    key.target.position.set(6, 0, 0);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    key.shadow.radius = 6;
    key.shadow.bias = -0.0005;
    Object.assign(key.shadow.camera, { left: -10, right: 10, top: 10, bottom: -10, near: 0.5, far: 30 });
    key.shadow.camera.updateProjectionMatrix();
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    const fill = new THREE.HemisphereLight('#ffffff', '#2a2925', 2.1);
    // A floor that melts into the page: slightly lighter than the charcoal, fading out all round.
    this.floor = softFloor(this.n * SPACING + 3.8, 4.6);
    this.floor.tone('#0b0b0a', '#ece6d8', 0.1);
    this.floor.shadowMat.opacity = 0.6;
    this.floor.group.position.set(((this.n - 1) * SPACING + TILE.d + TILE.h) / 2 - 0.2, 0, 0);
    this.scene.add(key, key.target, fill, this.floor.group);

    // Tiles stand thin side along the row (x); the pip face looks back at the viewer (-x).
    const geo = tileGeometry(TILE.d, TILE.h, TILE.w);
    FACES.forEach(([top, bottom], i) => {
      const { tex } = faceTexture(renderer, { bg: IVORY, ink: BLACK, top, bottom });
      const body = new THREE.MeshStandardMaterial({ color: IVORY, roughness: 0.55 });
      const face = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.5 });
      const mesh = new THREE.Mesh(geo, [body, face, body, body, body, body]);
      mesh.castShadow = true;
      mesh.receiveShadow = false;
      mesh.position.set(-TILE.d / 2, TILE.h / 2, 0);
      const pin = brassPin();
      pin.rotation.z = Math.PI / 2;
      pin.position.set(-TILE.d / 2 - 0.01, 0, 0);
      mesh.add(pin);
      const pivot = new THREE.Group();
      pivot.position.set(i * SPACING + TILE.d, 0, 0);
      pivot.add(mesh);
      this.scene.add(pivot);
      this.pivots.push(pivot);
    });

    // Everything the run can occupy, standing or fallen: the frame is fitted to it.
    const x1 = (this.n - 1) * SPACING + TILE.d + TILE.h;
    this.bounds = [];
    // Include the whole floor pool, so its fade finishes inside the canvas rather than at its edge.
    for (const x of [-0.9, x1 + 0.9]) for (const y of [0, TILE.h + 0.05]) for (const z of [-2.1, 2.1]) this.bounds.push(new THREE.Vector3(x, y, z));

    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(host);
    this.resize();
    if (!reduced) this.raf = requestAnimationFrame(this.frame);
  }

  /** Stop rendering (a dialog covers the stage, or the tab is hidden) and resume without a jump. */
  setPaused(paused: boolean) {
    if (this.reduced) return;
    if (paused && this.raf) {
      cancelAnimationFrame(this.raf);
      this.raf = 0;
      this.pausedAt = performance.now();
    } else if (!paused && !this.raf) {
      if (this.t0 && this.pausedAt) this.t0 += performance.now() - this.pausedAt;
      this.raf = requestAnimationFrame(this.frame);
    }
  }
  private pausedAt = 0;
  private slow = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;

  dispose() {
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.ro.disconnect();
    disposeObject(this.scene);
    this.floor.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }

  private resize() {
    const w = this.host.clientWidth;
    const h = this.host.clientHeight;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);

    // Three-quarter axonometric view from the front left, fitted to the run.
    const centre = new THREE.Vector3(((this.n - 1) * SPACING + TILE.h) / 2, 0.8, 0);
    const dir = new THREE.Vector3(-1, 0.62, 1.15).normalize();
    this.camera.position.copy(centre).addScaledVector(dir, 30);
    this.camera.lookAt(centre);
    this.camera.updateMatrixWorld();
    const inv = this.camera.matrixWorldInverse;
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const p of this.bounds) {
      const v = p.clone().applyMatrix4(inv);
      minX = Math.min(minX, v.x);
      maxX = Math.max(maxX, v.x);
      minY = Math.min(minY, v.y);
      maxY = Math.max(maxY, v.y);
    }
    const pad = 0.02;
    let bw = (maxX - minX) * (1 + pad * 2);
    let bh = (maxY - minY) * (1 + pad * 2);
    const aspect = w / h;
    if (bw / bh > aspect) bh = bw / aspect;
    else bw = bh * aspect;
    const cxv = (minX + maxX) / 2;
    const cyv = (minY + maxY) / 2;
    Object.assign(this.camera, { left: cxv - bw / 2, right: cxv + bw / 2, top: cyv + bh / 2, bottom: cyv - bh / 2 });
    this.camera.updateProjectionMatrix();
    if (this.reduced || !this.raf) this.renderer.render(this.scene, this.camera);
  }

  private lastDraw = 0;
  private frame = (ms: number) => {
    this.raf = requestAnimationFrame(this.frame);
    // The menu is ambient: 30 fps is plenty, and halves the cost on phones.
    if (this.slow && ms - this.lastDraw < 30) return;
    this.lastDraw = ms;
    if (!this.t0) this.t0 = ms;
    const t = ((ms - this.t0) / 1000) % this.cycle;
    const { first, rest } = this.fall;
    const end = STAND + this.n * T + T * 1.5;
    if (t < STAND) {
      this.angles.fill(0, 0, this.n);
    } else if (t < end + HOLD) {
      cascadeAngles(t - STAND, this.n, T, first, rest, this.angles);
    } else {
      const u = Math.min(1, (t - end - HOLD) / REWIND);
      const k = 1 - u * u * (3 - 2 * u);
      for (let i = 0; i < this.n; i++) this.angles[i] = rest[i] * k;
    }
    for (let i = 0; i < this.n; i++) this.pivots[i].rotation.z = -(this.angles[i] ?? 0);
    this.renderer.render(this.scene, this.camera);
  };
}
