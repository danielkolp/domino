import * as THREE from 'three';
import { brassPin, cascadeAngles, disposeObject, faceTexture, makeRenderer, softFloor, tileGeometry, TILE, topple } from './core';
import { push, release, standingRow, step, type Body } from './domino-physics';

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
/** How high a grabbed tile is lifted off the floor. */
const LIFT = 0.18;

/**
 * Menu figure: a short run of ivory dominoes drawn like a plate in an atlas —
 * orthographic, evenly lit, a soft contact shadow and nothing more. Every few
 * seconds the first tile is pushed and the run goes down, then resets.
 *
 * Grabbing a tile (mouse or touch) stops the cascade for good: the run stands
 * up and every tile can be dragged around the floor, with physics (see
 * domino-physics.ts): tiles knock each other over, lean, slide and can be flicked.
 */
export class MenuStage {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
  /** Each tile turns about a hinge (its bottom edge) inside a base that carries its position. */
  private pivots: THREE.Group[] = [];
  private bases: THREE.Group[] = [];
  private meshes: THREE.Mesh[] = [];
  private bodies: Body[] = [];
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
      pivot.position.set(TILE.d / 2, 0, 0);
      pivot.add(mesh);
      const base = new THREE.Group();
      base.position.set(i * SPACING + TILE.d / 2, 0, 0);
      base.add(pivot);
      this.scene.add(base);
      this.pivots.push(pivot);
      this.bases.push(base);
      this.meshes.push(mesh);
    });
    this.bodies = standingRow(this.n, SPACING);

    // Everything the run can occupy, standing or fallen: the frame is fitted to it.
    const x1 = (this.n - 1) * SPACING + TILE.d + TILE.h;
    this.bounds = [];
    // Include the whole floor pool, so its fade finishes inside the canvas rather than at its edge.
    for (const x of [-0.9, x1 + 0.9]) for (const y of [0, TILE.h + 0.05]) for (const z of [-2.1, 2.1]) this.bounds.push(new THREE.Vector3(x, y, z));

    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(host);
    this.resize();
    if (!reduced) this.raf = requestAnimationFrame(this.frame);

    // The stage itself lets clicks through to the page; tiles are picked from window events.
    window.addEventListener('pointerdown', this.onDown, true);
    window.addEventListener('pointermove', this.onMove);
    window.addEventListener('pointerup', this.onUp);
    window.addEventListener('pointercancel', this.onUp);
    window.addEventListener('touchmove', this.onTouchMove, { passive: false });
  }

  /* ---------- dragging ---------- */
  private ray = new THREE.Raycaster();
  private ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  /** After the first grab the cascade is over: tiles only move when dragged. */
  private handled = false;
  private drag: { i: number; dx: number; dz: number; pointer: number; vx: number; vz: number; at: number } | null = null;
  private stopped = false;
  private hovering = false;
  private settle = 0;
  private sim = 0;
  private simAt = 0;
  private still = 0;

  /** The ray under a pointer, or null when the pointer is outside the stage. */
  private aim(e: PointerEvent): boolean {
    const r = this.renderer.domElement.getBoundingClientRect();
    if (!r.width || e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) return false;
    const ndc = new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    this.ray.setFromCamera(ndc, this.camera);
    return true;
  }

  private tileAt(e: PointerEvent): number {
    if (this.stopped || !this.aim(e)) return -1;
    const hit = this.ray.intersectObjects(this.meshes, false)[0];
    return hit ? this.meshes.indexOf(hit.object as THREE.Mesh) : -1;
  }

  private floorPoint(e: PointerEvent): THREE.Vector3 | null {
    if (!this.aim(e)) return null;
    return this.ray.ray.intersectPlane(this.ground, new THREE.Vector3());
  }

  private onDown = (e: PointerEvent) => {
    if (e.button > 0 || this.drag) return;
    const i = this.tileAt(e);
    if (i < 0) return;
    const p = this.floorPoint(e);
    if (!p) return;
    e.preventDefault(); // no text selection or focus change under the tile
    if (!this.handled) this.takeOver();
    const b = this.bodies[i];
    // Picked up as it is (upright, tipping or lying): it stops moving and nothing can knock it.
    Object.assign(b, { held: true, omega: 0 });
    this.drag = { i, dx: b.x - p.x, dz: b.z - p.z, pointer: e.pointerId, vx: 0, vz: 0, at: performance.now() };
    this.bases[i].position.y = LIFT;
    this.setCursor('grabbing');
    this.run();
  };

  private onMove = (e: PointerEvent) => {
    if (!this.drag) {
      // Hover feedback: an open hand over a tile.
      if (e.pointerType !== 'mouse' || this.stopped) return;
      const over = this.tileAt(e) >= 0;
      if (over !== this.hovering) {
        this.hovering = over;
        this.setCursor(over ? 'grab' : '');
      }
      return;
    }
    if (e.pointerId !== this.drag.pointer) return;
    const p = this.floorPoint(e);
    if (!p) return;
    const [x0, x1, z0, z1] = this.area;
    const b = this.bodies[this.drag.i];
    const x = Math.min(x1, Math.max(x0, p.x + this.drag.dx));
    const z = Math.min(z1, Math.max(z0, p.z + this.drag.dz));
    // Smoothed hand speed, for shoves and for a flick on release.
    const now = performance.now();
    const dt = Math.max(1, now - this.drag.at) / 1000;
    this.drag.vx = this.drag.vx * 0.5 + ((x - b.x) / dt) * 0.5;
    this.drag.vz = this.drag.vz * 0.5 + ((z - b.z) / dt) * 0.5;
    this.drag.at = now;
    b.x = x;
    b.z = z;
    push(this.bodies, this.drag.i, this.drag.vx, this.drag.vz, this.area);
    this.run();
  };

  private onUp = (e: PointerEvent) => {
    if (!this.drag || e.pointerId !== this.drag.pointer) return;
    const { i, vx, at } = this.drag;
    // A hand that stopped before letting go doesn't throw.
    release(this.bodies[i], performance.now() - at > 90 ? 0 : vx);
    this.bases[i].position.y = 0;
    this.drag = null;
    this.setCursor(this.hovering ? 'grab' : '');
    this.run();
  };

  /** A touch that grabbed a tile must not scroll the page. */
  private onTouchMove = (e: TouchEvent) => {
    if (this.drag) e.preventDefault();
  };

  /** Where tiles may be put down: the visible floor. */
  private get area(): [number, number, number, number] {
    const x1 = (this.n - 1) * SPACING + TILE.d + TILE.h;
    return [-0.8, x1 + 0.6, -2.1, 2.1];
  }

  /** First grab: stop the cascade where it is; from here on the physics moves the tiles. */
  private takeOver() {
    this.handled = true;
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.pivots.forEach((p, i) => {
      // The cascade only ever tips tiles towards +x, so its pose maps straight onto the bodies.
      Object.assign(this.bodies[i], { dir: 1, theta: Math.max(0, -p.rotation.z), omega: 0 });
    });
  }

  /** Run the simulation until everything is still and nothing is held. */
  private run() {
    if (this.sim) return;
    this.simAt = performance.now();
    this.still = 0;
    this.sim = requestAnimationFrame(this.tick);
  }

  private tick = (ms: number) => {
    const dt = Math.min(0.05, Math.max(0, (ms - this.simAt) / 1000));
    this.simAt = ms;
    const moved = step(this.bodies, dt);
    this.sync();
    this.renderer.render(this.scene, this.camera);
    this.still = moved || this.drag ? 0 : this.still + 1;
    this.sim = this.still > 10 ? 0 : requestAnimationFrame(this.tick);
  };

  /** Place every tile where its body is. */
  private sync() {
    this.bodies.forEach((b, i) => {
      this.bases[i].position.x = b.x;
      this.bases[i].position.z = b.z;
      this.pivots[i].position.x = b.dir * (TILE.d / 2);
      this.meshes[i].position.x = -b.dir * (TILE.d / 2);
      this.pivots[i].rotation.z = -b.dir * b.theta;
    });
  }

  private setCursor(c: string) {
    document.documentElement.style.cursor = c;
  }

  /** Stop rendering (a dialog covers the stage, or the tab is hidden) and resume without a jump. */
  setPaused(paused: boolean) {
    // Under a dialog the tiles can't be grabbed either.
    this.stopped = paused;
    if (paused && this.drag) this.onUp({ pointerId: this.drag.pointer } as PointerEvent);
    if (this.reduced || this.handled) return;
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
    cancelAnimationFrame(this.settle);
    cancelAnimationFrame(this.sim);
    this.raf = 0;
    window.removeEventListener('pointerdown', this.onDown, true);
    window.removeEventListener('pointermove', this.onMove);
    window.removeEventListener('pointerup', this.onUp);
    window.removeEventListener('pointercancel', this.onUp);
    window.removeEventListener('touchmove', this.onTouchMove);
    if (this.hovering || this.drag) this.setCursor('');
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
    if (this.reduced || !this.raf || this.handled) this.renderer.render(this.scene, this.camera);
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
