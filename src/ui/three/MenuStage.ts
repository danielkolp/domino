import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { brassPin, cascadeAngles, disposeObject, ivoryFace, ivoryGrain, glossyFloor, makeRenderer, tileGeometry, TILE, topple } from './core';
import * as CANNON from 'cannon-es';
import { allAsleep, dominoWorld, grip, handBody, letGo, LIFT, moveHand, nudge, stepWorld, tileBody } from './menu-world';

// Blanks and low numbers up front, like a set fresh out of the box.
const FACES: Array<[number, number]> = [
  [1, 0], [1, 1], [2, 1], [1, 3], [4, 3], [3, 5], [6, 2], [5, 6], [2, 4], [6, 6], [0, 3], [5, 5],
];

const SPACING = 1.1;
const IVORY = '#f6f6f4';

// Cycle (seconds): stand, fall, lie still, stand back up.
const STAND = 2.2;
const T = 0.13;
const HOLD = 1.6;
const REWIND = 1.1;

/**
 * Menu figure: a short run of ivory dominoes drawn like a plate in an atlas —
 * orthographic, evenly lit, a soft contact shadow and nothing more. Every few
 * seconds the first tile is pushed and the run goes down, then resets.
 *
 * Grabbing a tile (mouse or touch) stops the cascade for good, where it is:
 * from then on the tiles are solid bodies (see menu-world.ts). The grabbed
 * tile hangs from the point it was gripped and swings as it is carried; it
 * knocks into the others, and it falls, tumbles or is thrown when let go.
 */
/** The menu's own buttons and links sit over the scene: a press on one is never a grab. */
function overControl(e: PointerEvent): boolean {
  const el = e.target as Element | null;
  return !!el?.closest?.('button, a, input, select, textarea, label, summary, dialog, [role="dialog"]');
}

export class MenuStage {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
  /** Each tile turns about a hinge (its bottom edge) inside a base that carries its position. */
  private pivots: THREE.Group[] = [];
  private bases: THREE.Group[] = [];
  private meshes: THREE.Mesh[] = [];
  private world: CANNON.World | null = null;
  private bodies: CANNON.Body[] = [];
  private hand = handBody();
  private angles: number[] = [];
  private raf = 0;
  private t0 = 0;
  private ro: ResizeObserver;
  private n = FACES.length;
  private cycle: number;
  private fall: { first: number; rest: number[] };
  private bounds: THREE.Vector3[];
  private floor: ReturnType<typeof glossyFloor>;
  private env: THREE.Texture;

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
    Object.assign(key.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12, near: 0.5, far: 30 });
    key.shadow.camera.updateProjectionMatrix();
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    key.shadow.normalBias = 0.02;
    key.intensity = 1.15;
    const fill = new THREE.HemisphereLight('#ffffff', '#1d1d20', 0.55);
    // A soft room to reflect: the polish and the brass pins pick up highlights from it.
    const pmrem = new THREE.PMREMGenerator(renderer);
    this.env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();
    this.scene.environment = this.env;
    this.scene.environmentIntensity = 0.7;
    renderer.toneMapping = THREE.NeutralToneMapping;
    renderer.toneMappingExposure = 0.72;
    // Dark smoked lacquer that mirrors the tiles, melting into the page all round.
    const [ax0, ax1, az0, az1] = this.area;
    this.floor = glossyFloor(ax1 - ax0 + 3, az1 - az0 + 2.6);
    this.floor.shadowMat.opacity = 0.6;
    this.floor.group.position.set((ax0 + ax1) / 2, 0, (az0 + az1) / 2);
    // A rim light from behind: the lacquer flashes along the rounded edges and on anything lying down.
    const rim = new THREE.DirectionalLight('#ffffff', 0.9);
    rim.position.set(18, 7, -8);
    rim.target.position.set(6, 0, 0);
    this.scene.add(key, key.target, rim, rim.target, fill, this.floor.group);

    // Tiles stand thin side along the row (x); the pip face looks back at the viewer (-x).
    const geo = tileGeometry(TILE.d, TILE.h, TILE.w, 8, 0.1);
    // Lacquered: a hard clear coat over the ivory catches sharp reflections of the room.
    const polish = { clearcoat: 1, clearcoatRoughness: 0.03, specularIntensity: 0.8 };
    const body = new THREE.MeshPhysicalMaterial({ color: IVORY, map: ivoryGrain(), roughness: 0.22, ...polish });
    FACES.forEach(([top, bottom], i) => {
      const maps = ivoryFace(renderer, top, bottom, IVORY);
      const face = new THREE.MeshPhysicalMaterial({ ...maps, bumpScale: 2.5, roughness: 1, ...polish });
      const mesh = new THREE.Mesh(geo, [body, face, body, body, body, body]);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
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

    // Everything the run can occupy, standing or fallen: the frame is fitted to it.
    this.bounds = [];
    // Include the whole floor pool, so its fade finishes inside the canvas rather than at its edge.
    for (const x of [this.area[0] - 0.1, this.area[1] + 0.3]) for (const y of [0, TILE.h + 0.05]) for (const z of [this.area[2], this.area[3]]) this.bounds.push(new THREE.Vector3(x, y, z));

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
  /** The hand moves on a level plane just above where the tile was gripped. */
  private handPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  /** After the first grab the cascade is over: the physics moves the tiles. */
  private handled = false;
  /**
   * The tile under the pointer. Until the pointer moves a few pixels it is only pressed
   * (letting go then is a tap that tips it over); after that it is gripped and carried.
   */
  private drag: {
    i: number;
    pointer: number;
    at: THREE.Vector3;
    sx: number;
    sy: number;
    dx: number;
    dz: number;
    target: CANNON.Vec3;
    joint: CANNON.PointToPointConstraint | null;
  } | null = null;
  private stopped = false;
  private hovering = false;
  private sim = 0;
  private simAt = 0;

  /** The ray under a pointer, or false when the pointer is outside the stage. */
  private aim(e: PointerEvent): boolean {
    const r = this.renderer.domElement.getBoundingClientRect();
    if (!r.width || e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) return false;
    const ndc = new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    this.ray.setFromCamera(ndc, this.camera);
    return true;
  }

  private hitAt(e: PointerEvent): { i: number; point: THREE.Vector3 } | null {
    if (this.stopped || overControl(e) || !this.aim(e)) return null;
    const hit = this.ray.intersectObjects(this.meshes, false)[0];
    return hit ? { i: this.meshes.indexOf(hit.object as THREE.Mesh), point: hit.point } : null;
  }

  /** Where the pointer meets the hand's plane. */
  private handPoint(e: PointerEvent): THREE.Vector3 | null {
    if (!this.aim(e)) return null;
    return this.ray.ray.intersectPlane(this.handPlane, new THREE.Vector3());
  }

  private onDown = (e: PointerEvent) => {
    if (e.button > 0 || this.drag) return;
    const hit = this.hitAt(e);
    if (!hit) return;
    e.preventDefault(); // no text selection or focus change under the tile
    if (!this.handled) this.takeOver();
    const { i, point } = hit;
    // The hand rises a little as it takes the weight, then follows the pointer at that height.
    this.handPlane.constant = -(point.y + LIFT);
    const p = this.handPoint(e) ?? point;
    this.drag = {
      i,
      pointer: e.pointerId,
      at: point.clone(),
      sx: e.clientX,
      sy: e.clientY,
      dx: point.x - p.x,
      dz: point.z - p.z,
      target: new CANNON.Vec3(point.x, point.y + LIFT, point.z),
      joint: null,
    };
    this.setCursor('grabbing');
    this.run();
  };

  private onMove = (e: PointerEvent) => {
    if (!this.drag) {
      // Hover feedback: an open hand over a tile.
      if (e.pointerType !== 'mouse' || this.stopped) return;
      const over = !!this.hitAt(e);
      if (over !== this.hovering) {
        this.hovering = over;
        this.setCursor(over ? 'grab' : '');
      }
      return;
    }
    if (e.pointerId !== this.drag.pointer) return;
    const d = this.drag;
    if (!d.joint) {
      if (Math.hypot(e.clientX - d.sx, e.clientY - d.sy) < 5) return;
      d.joint = grip(this.world!, this.bodies[d.i], this.hand, new CANNON.Vec3(d.at.x, d.at.y, d.at.z));
    }
    const p = this.handPoint(e);
    if (!p) return;
    const [x0, x1, z0, z1] = this.area;
    this.drag.target.x = Math.min(x1, Math.max(x0, p.x + this.drag.dx));
    this.drag.target.z = Math.min(z1, Math.max(z0, p.z + this.drag.dz));
    this.run();
  };

  private onUp = (e: PointerEvent) => {
    if (!this.drag || e.pointerId !== this.drag.pointer) return;
    const { i, joint, at } = this.drag;
    if (joint) {
      // Let go: it keeps whatever speed and spin the hand gave it.
      letGo(this.world!, this.bodies[i], joint);
    } else if (e.type === 'pointerup') {
      // A tap: knock it over, away from the viewer.
      const away = new THREE.Vector3();
      this.camera.getWorldDirection(away);
      nudge(this.bodies[i], new CANNON.Vec3(at.x, at.y, at.z), new CANNON.Vec3(away.x, 0, away.z));
    }
    this.drag = null;
    this.setCursor(this.hovering ? 'grab' : '');
    this.run();
  };

  /** A touch that grabbed a tile must not scroll the page. */
  private onTouchMove = (e: TouchEvent) => {
    if (this.drag) e.preventDefault();
  };

  /** Where tiles can go: the visible floor. */
  private get area(): [number, number, number, number] {
    const x1 = (this.n - 1) * SPACING + TILE.d + TILE.h;
    return [-1.8, x1 + 1.6, -3.1, 3.1];
  }

  /** First grab: freeze the cascade where it is and hand every tile, as it stands or lies, to the physics. */
  private takeOver() {
    this.handled = true;
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    const world = dominoWorld(this.area);
    world.addBody(this.hand);
    const p = new THREE.Vector3();
    const q = new THREE.Quaternion();
    this.bodies = this.meshes.map((mesh) => {
      // Out of the cascade's hinge groups and straight into the scene, keeping its pose.
      this.scene.attach(mesh);
      mesh.getWorldPosition(p);
      mesh.getWorldQuaternion(q);
      const b = tileBody(p.x, p.y + 0.002, p.z);
      b.quaternion.set(q.x, q.y, q.z, q.w);
      world.addBody(b);
      return b;
    });
    this.world = world;
  }

  /** Run the simulation while anything moves or is held; it stops once every tile has come to rest. */
  private run() {
    if (this.sim) return;
    this.simAt = performance.now();
    this.sim = requestAnimationFrame(this.tick);
  }

  private tick = (ms: number) => {
    const world = this.world;
    if (!world) return;
    const dt = Math.min(1 / 30, Math.max(0, (ms - this.simAt) / 1000));
    this.simAt = ms;
    if (this.drag?.joint) moveHand(this.hand, this.drag.target, dt);
    stepWorld(world, dt);
    this.sync();
    this.draw();
    this.sim = !this.drag && allAsleep(this.bodies) ? 0 : requestAnimationFrame(this.tick);
  };

  /** Place every tile where its body is. */
  private sync() {
    this.bodies.forEach((b, i) => {
      const m = this.meshes[i];
      m.position.set(b.position.x, b.position.y, b.position.z);
      m.quaternion.set(b.quaternion.x, b.quaternion.y, b.quaternion.z, b.quaternion.w);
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
    cancelAnimationFrame(this.sim);
    this.world = null;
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
    this.env.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }

  private draw() {
    this.floor.reflect(this.renderer, this.scene, this.camera);
    this.renderer.render(this.scene, this.camera);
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
    if (this.reduced || !this.raf || this.handled) this.draw();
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
    this.draw();
  };
}
