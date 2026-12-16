import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { cascadeAngles, disposeObject, ivoryFace, ivoryGrain, glossyFloor, makeRenderer, tileGeometry, TILE, topple } from './core';
import * as CANNON from 'cannon-es';
import { allAsleep, dominoWorld, grip, GRAVITY, handBody, letGo, LIFT, moveHand, nudge, stepWorld, tileBody } from './menu-world';
import { jelloColor, jelloGlow, skin, type FaceMaps, type Look } from './menu-looks';
import { bindSkin, JELLY, JellyWorld, skin as skinJelly, type Pose } from './jelly';
import { SHARD_GRAVITY, Shards } from './shatter';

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
/** Glass breaks when it hits something faster than this (tile units a second): a tile toppling flat onto the floor does. */
const BREAK = 14;
/** Seconds a broken tile's pieces lie still before they fly back together, into a tile lying where they fell. */
const MEND_AFTER = 1.6;
const MEND = 0.9;
/** Seconds after mending that a tile, and whatever it touches, can't break. */
const FRESH = 2.5;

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
  /** Gravity as a multiple of the usual pull (the menu's slider). */
  private gravity = 1;
  /** Seconds between one tile of the cascade falling and the next: shorter under heavier gravity. */
  private step = T;
  private fall: { first: number; rest: number[] };
  private bounds: THREE.Vector3[];
  private floor: ReturnType<typeof glossyFloor>;
  private env: THREE.Texture;
  /** The look the tiles wear. */
  private look: Look = 'classic';
  private faceMaps: FaceMaps[] = [];
  private classic!: { body: THREE.Material; faces: THREE.Material[] };
  private skins = new Map<Look, THREE.Material[][]>();
  private geo!: THREE.BufferGeometry;
  private poked = -1;
  private glows: THREE.Mesh[] = [];
  /** Jello: the tiles are soft bodies (see jelly.ts), drawn from per-tile meshes that bend with them. */
  private jelly: JellyWorld | null = null;
  private jellyGeos: THREE.BufferGeometry[] = [];
  private jellyBind: ReturnType<typeof bindSkin> | null = null;
  /** Glass breaks: the pieces of broken tiles (see shatter.ts). */
  private shards: Shards;
  /** Hard hits waiting to break their tiles once the physics step is done. */
  private impacts: Array<{ i: number; at: THREE.Vector3; speed: number }> = [];
  /** Broken tiles flying back together: how far along (0 → 1). */
  private mending = new Map<number, number>();
  /** Just-mended tiles and the seconds before they can break again. */
  private fresh = new Map<number, number>();
  /** Which way each broken tile was turned (about the vertical) as it broke. */
  private brokeFacing = new Map<number, number>();
  /** The cascade has broken its last tile this time round. */
  private cascadeBroke = false;
  private lastFrame = 0;
  /** Jello's own show until someone touches it: wait, push the first tile, let the run fall and settle, stand back up. */
  private show: { phase: 'wait' | 'fall' | 'rewind'; t: number } = { phase: 'wait', t: 0 };

  static create(host: HTMLElement, reduced: boolean, ambient = false) {
    const r = makeRenderer();
    if (!r) return null;
    try {
      return new MenuStage(host, r, reduced, ambient);
    } catch {
      r.domElement.remove();
      r.dispose();
      return null;
    }
  }

  private constructor(
    private host: HTMLElement,
    renderer: THREE.WebGLRenderer,
    private reduced: boolean,
    private ambient: boolean,
  ) {
    this.renderer = renderer;
    if (ambient) renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25));
    host.appendChild(renderer.domElement);
    this.fall = topple(this.n, SPACING, TILE.d, TILE.h);
    this.cycle = this.cycleLength();

    // Light from almost overhead: faces read flat, shadows stay short and soft.
    const key = new THREE.DirectionalLight('#ffffff', 1.5);
    key.position.set(-2.5, 10, 3.5);
    key.target.position.set(6, 0, 0);
    key.castShadow = true;
    const shadowSize = ambient ? 1024 : 2048;
    key.shadow.mapSize.set(shadowSize, shadowSize);
    key.shadow.radius = 6;
    key.shadow.bias = -0.0005;
    Object.assign(key.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12, near: 0.5, far: 30 });
    key.shadow.camera.updateProjectionMatrix();
    renderer.shadowMap.type = THREE.PCFShadowMap;
    key.shadow.normalBias = 0.02;
    key.intensity = 1.15;
    const fill = new THREE.HemisphereLight('#ffffff', '#1d1d20', 0.55);
    // A soft room to reflect: the polish picks up highlights from it.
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
    this.shards = new Shards(this.scene, this.area);

    // Tiles stand thin side along the row (x); the pip face looks back at the viewer (-x).
    const geo = tileGeometry(TILE.d, TILE.h, TILE.w, 8, 0.1);
    this.geo = geo;
    // Lacquered: a hard clear coat over the ivory catches sharp reflections of the room.
    const polish = { clearcoat: 1, clearcoatRoughness: 0.03, specularIntensity: 0.8 };
    const body = new THREE.MeshPhysicalMaterial({ color: IVORY, map: ivoryGrain(), roughness: 0.22, ...polish });
    this.classic = { body, faces: [] };
    FACES.forEach(([top, bottom], i) => {
      const maps = ivoryFace(renderer, top, bottom, IVORY);
      this.faceMaps.push(maps);
      const { map, bumpMap, roughnessMap } = maps;
      const face = new THREE.MeshPhysicalMaterial({ map, bumpMap, roughnessMap, bumpScale: 2.5, roughness: 1, ...polish });
      this.classic.faces.push(face);
      const mesh = new THREE.Mesh(geo, [body, face, body, body, body, body]);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.position.set(-TILE.d / 2, TILE.h / 2, 0);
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
      const glow = jelloGlow();
      glow.visible = false;
      this.scene.add(glow);
      this.glows.push(glow);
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
    /** Picked up (rather than only pressed). */
    held: boolean;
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
    const hit = this.ray.intersectObjects(this.meshes.filter((m) => m.visible), false)[0];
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
    if (!this.handled && !this.jelly) this.takeOver();
    this.handled = true;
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
      held: false,
    };
    this.setCursor('grabbing');
    this.run();
  };

  private onMove = (e: PointerEvent) => {
    if (!this.drag) {
      // Hover feedback: an open hand over a tile.
      if (e.pointerType !== 'mouse' || this.stopped) return;
      const hit = this.hitAt(e);
      const over = !!hit;
      // Brushing the pointer across a jello tile makes it quiver.
      if (hit && hit.i !== this.poked && this.jelly) {
        const right = new THREE.Vector3().setFromMatrixColumn(this.camera.matrixWorld, 0).multiplyScalar(Math.sign(e.movementX || 1));
        this.jelly.poke(hit.i, [hit.point.x, hit.point.y, hit.point.z], [right.x, 0, right.z], 1.2);
        this.run();
      }
      this.poked = hit ? hit.i : -1;
      if (over !== this.hovering) {
        this.hovering = over;
        this.setCursor(over ? 'grab' : '');
      }
      return;
    }
    if (e.pointerId !== this.drag.pointer) return;
    const d = this.drag;
    if (!d.held) {
      if (Math.hypot(e.clientX - d.sx, e.clientY - d.sy) < 5) return;
      d.held = true;
      if (this.jelly) {
        this.jelly.grab(d.i, [d.at.x, d.at.y, d.at.z]);
        this.hand.position.set(d.at.x, d.at.y, d.at.z);
      } else {
        d.joint = grip(this.world!, this.bodies[d.i], this.hand, new CANNON.Vec3(d.at.x, d.at.y, d.at.z));
      }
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
    const { i, joint, at, held } = this.drag;
    const away = new THREE.Vector3();
    this.camera.getWorldDirection(away);
    if (this.jelly) {
      if (held) this.jelly.release();
      // A tap flicks it, away from the viewer.
      else if (e.type === 'pointerup') this.jelly.poke(i, [at.x, at.y, at.z], [away.x, 0, away.z], 5);
    } else if (joint) {
      // Let go: it keeps whatever speed and spin the hand gave it.
      letGo(this.world!, this.bodies[i], joint);
    } else if (e.type === 'pointerup') {
      // A tap: knock it over, away from the viewer.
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
    world.gravity.y = -GRAVITY * this.gravity;
    world.addBody(this.hand);
    const p = new THREE.Vector3();
    const q = new THREE.Quaternion();
    this.bodies = this.meshes.map((mesh, i) => {
      // Out of the cascade's hinge groups and straight into the scene, keeping its pose.
      this.scene.attach(mesh);
      mesh.getWorldPosition(p);
      mesh.getWorldQuaternion(q);
      const b = tileBody(p.x, p.y + 0.002, p.z);
      b.quaternion.set(q.x, q.y, q.z, q.w);
      // A tile lying in pieces joins the physics when it mends.
      if (!this.shards.isBroken(i)) world.addBody(b);
      return b;
    });
    // Glass: note every hard hit (cannon reports a contact once, as it starts, before resolving it).
    this.bodies.forEach((b, i) => {
      b.addEventListener('collide', (e: { contact: CANNON.ContactEquation; body: CANNON.Body }) => {
        if (this.look !== 'glass' || this.reduced) return;
        if (this.fresh.has(i) || this.fresh.has(this.bodies.indexOf(e.body))) return;
        const speed = Math.abs(e.contact.getImpactVelocityAlongNormal());
        if (speed < BREAK) return;
        const c = e.contact;
        const at = new THREE.Vector3(c.bi.position.x + c.ri.x, c.bi.position.y + c.ri.y, c.bi.position.z + c.ri.z);
        this.impacts.push({ i, at, speed });
      });
    });
    this.world = world;
  }

  /** Run the simulation while anything moves or is held; it stops once every tile has come to rest. */
  private run() {
    // While the cascade plays, its own loop draws every frame.
    if (this.sim || this.raf) return;
    this.simAt = performance.now();
    this.sim = requestAnimationFrame(this.tick);
  }

  private tick = (ms: number) => {
    const world = this.world;
    const dt = Math.min(1 / 30, Math.max(0, (ms - this.simAt) / 1000));
    this.simAt = ms;
    if (this.jelly) {
      this.stepJelly(dt);
    } else if (world) {
      if (this.drag?.joint) moveHand(this.hand, this.drag.target, dt);
      stepWorld(world, dt);
      this.sync();
      this.breakHits();
      this.mendSettled(dt);
    }
    this.shards.step(dt);
    this.draw();
    // The cascade's own loop has taken over drawing.
    if (this.raf) {
      this.sim = 0;
      return;
    }
    const jelly = this.jelly;
    const moving = jelly
      ? !!this.drag || !jelly.asleep || (!this.handled && !this.reduced)
      : !!world && (!!this.drag || this.shards.tiles.length > 0 || !allAsleep(this.bodies.filter((_, i) => !this.shards.isBroken(i))));
    this.sim = moving ? requestAnimationFrame(this.tick) : 0;
  };

  /** Break every glass tile that was hit hard in the last step. */
  private breakHits() {
    const world = this.world;
    for (const { i, at, speed } of this.impacts.splice(0)) {
      if (!world || this.shards.isBroken(i)) continue;
      const b = this.bodies[i];
      if (this.drag?.i === i) {
        if (this.drag.joint) letGo(world, b, this.drag.joint);
        this.drag = null;
        this.setCursor('');
      }
      world.removeBody(b);
      // Its long side, as seen from above (or its thin side, if it was standing up).
      const q = new THREE.Quaternion(b.quaternion.x, b.quaternion.y, b.quaternion.z, b.quaternion.w);
      const along = new THREE.Vector3(0, 1, 0).applyQuaternion(q).setY(0);
      if (along.lengthSq() < 0.05) along.set(1, 0, 0).applyQuaternion(q).setY(0);
      this.brokeFacing.set(i, Math.atan2(-along.z, along.x));
      const v = new THREE.Vector3(b.velocity.x, b.velocity.y, b.velocity.z);
      const w = new THREE.Vector3(b.angularVelocity.x, b.angularVelocity.y, b.angularVelocity.z);
      const c = new THREE.Vector3(b.position.x, b.position.y, b.position.z);
      this.shards.break(i, this.meshes[i], (p) => w.clone().cross(p.clone().sub(c)).add(v), w, at, Math.min(7, 1.5 + speed * 0.18));
    }
  }

  /**
   * Broken tiles whose pieces have lain still a while fly back together, into a
   * tile lying flat, pips up, where they fell: standing, it could topple and break again.
   */
  private mendSettled(dt: number) {
    for (const [i, left] of this.fresh) {
      if (left - dt <= 0) this.fresh.delete(i);
      else this.fresh.set(i, left - dt);
    }
    for (const i of this.shards.tiles) {
      let u = this.mending.get(i);
      if (u === undefined) {
        if (this.shards.settled(i) < MEND_AFTER) continue;
        u = 0;
        const mesh = this.meshes[i];
        // Long side along the way it lay as it broke; the thin side (and the pips' face) turned to the sky.
        const yaw = this.brokeFacing.get(i) ?? 0;
        mesh.quaternion
          .setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw)
          .multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -Math.PI / 2));
        const spot = this.freeSpot(this.shards.centre(i)!, yaw);
        mesh.position.set(spot.x, TILE.d / 2, spot.z);
      }
      u = Math.min(1, u + dt / MEND);
      this.mending.set(i, u);
      this.shards.gather(i, this.meshes[i], u);
      if (u >= 1) this.mend(i);
    }
  }

  /**
   * The nearest place to `near` where a tile lying flat, turned `yaw`, touches no
   * other tile: mended on top of one, the physics would fling them apart.
   */
  private freeSpot(near: THREE.Vector3, yaw: number): { x: number; z: number } {
    const [x0, x1, z0, z1] = this.area;
    // The lying tile's footprint, as a box on the floor.
    const hx = (Math.abs(Math.cos(yaw)) * TILE.h + Math.abs(Math.sin(yaw)) * TILE.w) / 2 + 0.08;
    const hz = (Math.abs(Math.sin(yaw)) * TILE.h + Math.abs(Math.cos(yaw)) * TILE.w) / 2 + 0.08;
    const others = this.world ? this.bodies.filter((b) => this.world!.bodies.includes(b)) : [];
    for (const b of others) b.updateAABB();
    const free = (x: number, z: number) =>
      x - hx > x0 && x + hx < x1 && z - hz > z0 && z + hz < z1 &&
      others.every((b) => b.aabb.upperBound.x < x - hx || b.aabb.lowerBound.x > x + hx || b.aabb.upperBound.z < z - hz || b.aabb.lowerBound.z > z + hz);
    for (let r = 0; r <= 6; r += 0.35) {
      const steps = r ? Math.ceil((2 * Math.PI * r) / 0.35) : 1;
      for (let k = 0; k < steps; k++) {
        const a = (k / steps) * Math.PI * 2;
        const x = near.x + Math.cos(a) * r;
        const z = near.z + Math.sin(a) * r;
        if (free(x, z)) return { x, z };
      }
    }
    return { x: Math.min(x1 - hx, Math.max(x0 + hx, near.x)), z: Math.min(z1 - hz, Math.max(z0 + hz, near.z)) };
  }

  /** Tile `i` whole again, where its mesh is now. */
  private mend(i: number) {
    this.mending.delete(i);
    this.brokeFacing.delete(i);
    const mesh = this.meshes[i];
    this.shards.restore(i, mesh);
    const b = this.bodies[i];
    if (!this.world || !b || this.world.bodies.includes(b)) return;
    this.fresh.set(i, FRESH);
    b.position.set(mesh.position.x, mesh.position.y + 0.002, mesh.position.z);
    b.quaternion.set(mesh.quaternion.x, mesh.quaternion.y, mesh.quaternion.z, mesh.quaternion.w);
    b.velocity.setZero();
    b.angularVelocity.setZero();
    this.world.addBody(b);
    b.wakeUp();
  }

  /** Every broken tile whole again at once. */
  private mendAll() {
    for (const i of this.shards.tiles) {
      if (this.world) this.mend(i);
      else this.shards.restore(i, this.meshes[i]);
    }
    this.cascadeBroke = false;
  }

  /** Where each tile stands at the start of the run. */
  private standing(): Pose[] {
    return this.meshes.map((_, i) => ({ p: [i * SPACING + TILE.d / 2, TILE.h / 2, 0], q: [0, 0, 0, 1] }));
  }

  private stepJelly(dt: number) {
    const jelly = this.jelly!;
    if (this.drag?.held) {
      moveHand(this.hand, this.drag.target, dt);
      jelly.moveGrab([this.hand.position.x, this.hand.position.y, this.hand.position.z]);
    }
    let rewinding = false;
    if (!this.handled && !this.reduced) {
      const show = this.show;
      show.t += dt;
      if (show.phase === 'wait' && show.t > 1.2) {
        jelly.poke(0, [0, TILE.h * 0.9, 0], [1, 0, 0], 6);
        Object.assign(show, { phase: 'fall', t: 0 });
      } else if (show.phase === 'fall' && show.t > 3 && (jelly.asleep || show.t > 10)) {
        Object.assign(show, { phase: 'rewind', t: 0 });
      } else if (show.phase === 'rewind') {
        rewinding = true;
        const done = show.t > 1.2;
        jelly.blendTo(this.standing(), done ? 1 : 1 - Math.exp(-dt * 4));
        if (done) Object.assign(show, { phase: 'wait', t: 0 });
      }
    }
    if (!rewinding && (!jelly.asleep || this.drag)) jelly.step(dt);
    this.syncJelly();
  }

  /** Bend each jello mesh to its tile's current shape. */
  private syncJelly() {
    const jelly = this.jelly!;
    this.jellyGeos.forEach((g, i) => {
      const attr = g.attributes.position as THREE.BufferAttribute;
      skinJelly(jelly, i, this.jellyBind!, attr.array as Float32Array);
      attr.needsUpdate = true;
      g.computeVertexNormals();
    });
  }

  /** Turn the tiles to jello: every tile, as it stands or lies, becomes a soft body. */
  private enterJelly() {
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    const p = new THREE.Vector3();
    const q = new THREE.Quaternion();
    const poses: Pose[] = this.meshes.map((mesh) => {
      this.scene.attach(mesh);
      mesh.getWorldPosition(p);
      mesh.getWorldQuaternion(q);
      return { p: [p.x, Math.max(p.y, 0.15), p.z], q: [q.x, q.y, q.z, q.w] };
    });
    this.jelly = new JellyWorld(poses, this.area);
    this.jelly.gravity = JELLY.gravity * this.gravity;
    if (!this.jellyBind) {
      // Rounder than a lacquered tile, and its vertices pinned to the soft body's lattice.
      const base = tileGeometry(TILE.d, TILE.h, TILE.w, 4, 0.13);
      this.jellyBind = bindSkin(base.attributes.position.array);
      const [x0, x1, z0, z1] = this.area;
      this.jellyGeos = this.meshes.map(() => {
        const g = base.clone();
        // The mesh moves in world space now; one sphere round the whole floor keeps picking working.
        g.boundingSphere = new THREE.Sphere(new THREE.Vector3((x0 + x1) / 2, 1, (z0 + z1) / 2), Math.hypot(x1 - x0, z1 - z0));
        return g;
      });
    }
    this.meshes.forEach((mesh, i) => {
      mesh.geometry = this.jellyGeos[i];
      mesh.position.set(0, 0, 0);
      mesh.quaternion.identity();
      mesh.frustumCulled = false;
    });
    this.show = { phase: 'wait', t: 0 };
    this.syncJelly();
    this.run();
  }

  /** Back from jello to solid tiles: where they lie if someone has played with them, else back into the cascade. */
  private leaveJelly() {
    const jelly = this.jelly!;
    this.jelly = null;
    if (this.drag) this.drag = null;
    this.meshes.forEach((mesh, i) => {
      const pose = jelly.pose(i);
      mesh.geometry = this.geo;
      mesh.frustumCulled = true;
      mesh.position.set(...pose.p);
      mesh.quaternion.set(...pose.q);
    });
    if (this.handled) {
      if (!this.world) {
        this.handled = false;
        this.takeOver();
      } else {
        this.bodies.forEach((b, i) => {
          const m = this.meshes[i];
          b.position.set(m.position.x, Math.max(m.position.y, TILE.d / 2), m.position.z);
          b.quaternion.set(m.quaternion.x, m.quaternion.y, m.quaternion.z, m.quaternion.w);
          b.velocity.setZero();
          b.angularVelocity.setZero();
          b.wakeUp();
        });
      }
      return;
    }
    // Nobody has touched them: stand them back in the cascade and start it over.
    this.meshes.forEach((mesh, i) => {
      this.pivots[i].add(mesh);
      mesh.position.set(-TILE.d / 2, TILE.h / 2, 0);
      mesh.quaternion.identity();
    });
    this.t0 = 0;
    if (!this.reduced && !this.stopped) this.raf = requestAnimationFrame(this.frame);
  }

  /** Put every tile in `look`'s materials. */
  private dress(look: Look) {
    if (this.look === 'glass' && look !== 'glass') this.mendAll();
    let mats = this.skins.get(look);
    if (!mats) {
      mats = this.meshes.map((_, i) => skin(look, i, this.faceMaps[i], { body: this.classic.body, face: this.classic.faces[i] }));
      this.skins.set(look, mats);
    }
    this.meshes.forEach((mesh, i) => (mesh.material = mats[i]));
    if (look === 'jello' && !this.jelly) this.enterJelly();
    else if (look !== 'jello' && this.jelly) this.leaveJelly();
    // Light goes through jello: no hard black shadow, a coloured glow on the floor instead.
    this.meshes.forEach((mesh, i) => {
      mesh.castShadow = look !== 'jello';
      this.glows[i].visible = look === 'jello';
      (this.glows[i].material as THREE.MeshBasicMaterial).color.set(jelloColor(i));
    });
    this.look = look;
  }

  /** Change how the tiles look. */
  /** Scale gravity (1 is the usual pull). Tiles in the air feel it at once; the cascade from its next round. */
  setGravity(scale: number) {
    const g = Math.min(3, Math.max(0.01, scale));
    if (g === this.gravity) return;
    this.gravity = g;
    this.shards.gravity = SHARD_GRAVITY * g;
    if (this.jelly) this.jelly.gravity = JELLY.gravity * g;
    if (this.world) {
      this.world.gravity.y = -GRAVITY * g;
      // Resting tiles wake to feel the new pull (they settle again straight away).
      for (const b of this.bodies) b.wakeUp();
      this.run();
    } else if (this.jelly) {
      this.run();
    }
  }

  private cycleLength() {
    return STAND + this.n * this.step + this.step * 1.5 + HOLD + REWIND + 0.4;
  }

  setLook(look: Look) {
    if (look === this.look) return;
    this.dress(look);
    if (this.raf) return;
    this.simAt = performance.now();
    this.draw();
    this.run();
  }

  /** Place every tile where its body is. */
  private sync() {
    this.bodies.forEach((b, i) => {
      // A tile in pieces is out of the physics; its mesh marks where it will mend.
      if (this.shards.isBroken(i)) return;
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
    if (this.jelly) {
      if (paused) {
        cancelAnimationFrame(this.sim);
        this.sim = 0;
      } else {
        this.run();
      }
      return;
    }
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
    // Looks not being worn right now aren't in the scene.
    for (const mats of this.skins.values()) for (const set of mats) for (const m of set) m.dispose();
    this.classic.body.dispose();
    for (const f of this.classic.faces) f.dispose();
    this.floor.dispose();
    this.shards.dispose();
    for (const g of this.jellyGeos) g.dispose();
    this.env.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }

  private draw() {
    // Each jello tile's glow sits on the floor under it.
    if (this.look === 'jello') {
      const p = new THREE.Vector3();
      this.meshes.forEach((m, i) => {
        if (this.jelly) p.set(...this.jelly.centre(i));
        else m.getWorldPosition(p);
        this.glows[i].position.set(p.x, 0.006, p.z);
        // Brighter when it stands right on the floor, fading as it is lifted.
        (this.glows[i].material as THREE.MeshBasicMaterial).opacity = 0.55 * Math.max(0, 1 - Math.max(0, p.y - 1.1) / 2);
      });
    }
    this.floor.reflect(this.renderer, this.scene, this.camera);
    this.renderer.render(this.scene, this.camera);
  }

  private needsDraw = true;
  private resize() {
    this.needsDraw = true;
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
    if ((this.slow || this.ambient) && ms - this.lastDraw < 30) return;
    this.lastDraw = ms;
    if (!this.t0) this.t0 = ms;
    if (ms - this.t0 >= this.cycle * 1000) {
      // A new round: it falls at the pace the gravity slider now asks for.
      this.t0 += Math.floor((ms - this.t0) / (this.cycle * 1000)) * this.cycle * 1000;
      this.step = T / Math.sqrt(this.gravity);
      this.cycle = this.cycleLength();
    }
    const t = (ms - this.t0) / 1000;
    const { first, rest } = this.fall;
    const end = STAND + this.n * this.step + this.step * 1.5;
    if (t < STAND) {
      if (this.ambient && this.angles.every(a => a === 0) && !this.needsDraw) return;
      this.angles.fill(0, 0, this.n);
    } else if (t < end + HOLD) {
      cascadeAngles(t - STAND, this.n, this.step, first, rest, this.angles);
    } else {
      const u = Math.min(1, (t - end - HOLD) / REWIND);
      const k = 1 - u * u * (3 - 2 * u);
      for (let i = 0; i < this.n; i++) this.angles[i] = rest[i] * k;
    }
    for (let i = 0; i < this.n; i++) this.pivots[i].rotation.z = -(this.angles[i] ?? 0);
    const dt = this.lastFrame ? Math.min(1 / 20, (ms - this.lastFrame) / 1000) : 0;
    this.lastFrame = ms;
    this.cascadeGlass(t, end, dt);
    this.needsDraw = false;
    this.draw();
  };

  /** Glass in the cascade: the last tile breaks as it slams flat on the floor, and mends as the run stands back up. */
  private cascadeGlass(t: number, end: number, dt: number) {
    const last = this.n - 1;
    const mesh = this.meshes[last];
    if (t < STAND) {
      // A new round: whole again.
      if (this.shards.isBroken(last)) this.shards.restore(last, mesh);
      this.cascadeBroke = false;
      return;
    }
    const landed = STAND + (this.n - 1) * this.step + this.step * 1.5;
    if (this.look === 'glass' && !this.cascadeBroke && t >= landed && t < end + HOLD) {
      this.cascadeBroke = true;
      // It turns about its hinge (the pivot) at the speed it had when it hit.
      const spin = new THREE.Vector3(0, 0, -(2 * this.fall.rest[last]) / (this.step * 1.5));
      const hinge = this.pivots[last].getWorldPosition(new THREE.Vector3());
      const centre = mesh.getWorldPosition(new THREE.Vector3());
      this.shards.break(last, mesh, (p) => spin.clone().cross(p.clone().sub(hinge)), spin.clone().multiplyScalar(0.3), centre.setY(0), 6);
    }
    if (this.shards.isBroken(last)) {
      if (t >= end + HOLD) this.shards.gather(last, mesh, Math.min(1, (t - end - HOLD) / (REWIND * 0.8)));
      else this.shards.step(dt);
    }
  }
}
