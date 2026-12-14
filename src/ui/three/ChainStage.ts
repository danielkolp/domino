import * as THREE from 'three';
import { STAGES } from '../theme';
import { contactBlob, disposeObject, faceTexture, leanAngles, glossyFloor, makeRenderer, tileGeometry, TILE } from './core';

export interface StageItem {
  pips?: number;
  gold?: boolean;
  n: number;
  label: string;
  tier: number;
}

export interface StageEvents {
  /** A new tile hit the table. */
  onLand?: (tier: number) => void;
  /** A falling tile struck the next one (or the table, on a miss). */
  onImpact?: (strength: number) => void;
}

interface Tile {
  n: number;
  tier: number;
  index: number;
  pivot: THREE.Group;
  /** Soft contact shadow under the tile. */
  ao: THREE.Mesh;
  born: number;
  landed: boolean;
}

/** A tile pivoting on its front-bottom edge under gravity until it hits something. */
interface Fall {
  idx: number;
  theta: number;
  omega: number;
  stop: number; // contact angle
  restitution: number;
  from: number[]; // every tile's lean before the fall …
  to: number[]; // … and after it
  startAt: number;
  hits: number;
  done: boolean;
}

// Tiles stand thin side along the row (x) and fall forward onto the next face, like a real run.
const SPACING = 1.12; // centre-to-centre; ~0.56 of the height, as in a real run
const DROP = 0.2; // seconds for a new tile to drop into its slot
const GRAVITY = 34; // angular: θ'' = G·sin θ (a rod pivoting on its base edge)
const PUSH = 1.5; // rad/s nudge that starts a fall

/**
 * The run as a real domino run, rendered with three.js. Every accepted answer
 * drops a new tile into the next slot; the landing shakes the previous tile
 * loose and it topples forward onto the new one. The camera holds on the
 * newest tile, the run receding behind it. On a miss the last tile falls flat.
 */
export class ChainStage {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(30, 1, 0.1, 200);
  private sun = new THREE.DirectionalLight('#fff4dd', 2.4);
  private fill = new THREE.HemisphereLight('#f3f7ff', '#807461', 1.2);
  /** Soft, shadowless light from the viewer's side so the tile faces stay readable. */
  private faceLight = new THREE.DirectionalLight('#fff4e2', 1.1);
  /** A polished table: the mirror is what makes the tiles read as standing on it. */
  private floor = glossyFloor(34, 9);
  private aoStrength = 0.5;
  private ghost: THREE.LineSegments;
  private ghostMat: THREE.LineDashedMaterial;
  private tiles: Tile[] = [];
  private lean: number[] = [];
  private fall: Fall | null = null;
  private shudder = 0; // time the newest tile was struck
  private nudge = 0;
  private raf = 0;
  private last = 0;
  private dirty = true;
  private camX = Number.NaN;
  private broken = false;
  private scatterAt = 0;
  private reduced = false;
  private tier = 0;
  private best = 0;
  private items: StageItem[] = [];
  private ro: ResizeObserver;
  private fontsHooked = false;

  static create(host: HTMLElement, opts: { compact: boolean; events?: StageEvents }): ChainStage | null {
    const r = makeRenderer();
    return r ? new ChainStage(host, r, opts.compact, opts.events ?? {}) : null;
  }

  private constructor(
    private host: HTMLElement,
    renderer: THREE.WebGLRenderer,
    private compact: boolean,
    private events: StageEvents,
  ) {
    this.renderer = renderer;
    host.appendChild(renderer.domElement);

    // Variance shadow maps blur: a long soft shadow instead of a hard-edged cut-out.
    renderer.shadowMap.type = THREE.VSMShadowMap;
    this.sun.shadow.radius = 7;
    this.sun.shadow.blurSamples = 16;
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.02;
    Object.assign(this.sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 0.5, far: 40 });
    this.sun.shadow.camera.updateProjectionMatrix();
    this.scene.add(this.sun, this.sun.target, this.fill, this.faceLight, this.faceLight.target, this.floor.group);

    // The empty slot where the next answer will stand.
    const edges = new THREE.EdgesGeometry(new THREE.BoxGeometry(TILE.d, TILE.h, TILE.w));
    this.ghostMat = new THREE.LineDashedMaterial({ color: '#141413', dashSize: 0.08, gapSize: 0.07, transparent: true, opacity: 0.35 });
    this.ghost = new THREE.LineSegments(edges, this.ghostMat);
    this.ghost.computeLineDistances();
    this.scene.add(this.ghost);
    this.placeGhost();
    this.applyStage();

    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(host);
    this.resize();
    this.raf = requestAnimationFrame(this.frame);
  }

  setEvents(events: StageEvents) {
    this.events = events;
  }

  setReduced(v: boolean) {
    this.reduced = v;
    this.dirty = true;
  }

  /** Sync tiles with the chain. Cheap when nothing changed (called every render). */
  setItems(items: StageItem[], best: number, tier: number) {
    this.items = items;
    if (tier !== this.tier) {
      this.tier = tier;
      this.applyStage();
    }
    this.best = best;
    const lastN = this.tiles[this.tiles.length - 1]?.n ?? 0;
    const newest = items[items.length - 1]?.n ?? 0;
    if (items.length === this.tiles.length && lastN === newest) return;

    // The chain only grows within a run; rebuild if it ever doesn't.
    if (items.length < this.tiles.length || this.tiles.some((t, i) => items[i]?.n !== t.n)) {
      for (const t of this.tiles) {
        this.scene.remove(t.pivot, t.ao);
        disposeObject(t.pivot);
        disposeAo(t.ao);
      }
      this.tiles = [];
      this.fall = null;
    }
    const initial = this.tiles.length === 0 && items.length > 1;
    const now = performance.now() / 1000;
    this.settle();
    for (let i = this.tiles.length; i < items.length; i++) {
      const born = initial || this.reduced ? -10 : now;
      this.tiles.push(this.makeTile(items[i], i, born));
    }
    const n = this.tiles.length;
    const to = leanAngles(n, SPACING, TILE.d, TILE.h, 0);
    if (initial || this.reduced || n < 2) {
      this.lean = to.slice();
    } else {
      // The landing shakes the previous tile loose; it falls onto the new one.
      const from = this.lean.slice();
      while (from.length < n) from.push(0);
      this.fall = {
        idx: n - 2,
        theta: from[n - 2],
        omega: PUSH,
        stop: to[n - 2],
        restitution: 0.22,
        from,
        to,
        startAt: now + DROP,
        hits: 0,
        done: false,
      };
      this.lean = from;
    }
    this.placeGhost();
    this.dirty = true;
    this.hookFonts();
  }

  /** Send the tiles outward from their slots at the end of a lost run. */
  collapse() {
    if (this.broken) return;
    this.broken = true;
    this.settle();
    const n = this.tiles.length;
    this.ghostMat.color.set('#e2412b');
    this.ghostMat.opacity = 0.9;
    this.dirty = true;
    if (!n) return;
    if (this.reduced) {
      this.lean = leanAngles(n, SPACING, TILE.d, TILE.h, Math.PI / 2);
      return;
    }
    this.scatterAt = performance.now() / 1000;
    this.ghost.visible = false;
    this.nudge = 0.09;
  }

  dispose() {
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.ro.disconnect();
    for (const t of this.tiles) {
      disposeObject(t.pivot);
      disposeAo(t.ao);
    }
    this.ghost.geometry.dispose();
    this.ghostMat.dispose();
    this.floor.dispose();
    this.sun.shadow.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }

  /* ----------------------------------------------------------------------- */

  /** Finish any fall in progress instantly (a fast answer arrived mid-topple). */
  private settle() {
    if (this.fall && !this.fall.done) this.lean = this.fall.to.slice();
    this.fall = null;
    for (const t of this.tiles) t.landed = true;
  }

  private makeTile(it: StageItem, index: number, born: number): Tile {
    const s = STAGES[Math.max(0, Math.min(STAGES.length - 1, it.tier))];
    const accent = STAGES[Math.max(2, this.tier)].accent;
    const { tex } = faceTexture(this.renderer, {
      bg: it.gold ? '#ffcd62' : s.tile,
      ink: it.gold ? '#361800' : s.tileInk,
      top: it.pips ?? it.tier + 1,
      label: it.label,
      n: it.n,
      mark: this.best > 0 && it.n === this.best ? { text: 'PB', color: accent } : undefined,
    });
    const body = new THREE.MeshStandardMaterial({ color: it.gold ? '#ffc043' : s.tile, roughness: it.gold ? .22 : .36 });
    const face = new THREE.MeshPhysicalMaterial({ map: tex, roughness: 0.43, clearcoat: 0.32, clearcoatRoughness: 0.28 });
    // Groups: +x (the face, toward the next tile), -x, +y, -y, +z, -z.
    const mesh = new THREE.Mesh(tileGeometry(TILE.d, TILE.h, TILE.w), [face, body, body, body, body, body]);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.position.set(-TILE.d / 2, TILE.h / 2, 0);

    // Pivot on the front-bottom edge: a tile tips forward, face first, onto the next.
    const pivot = new THREE.Group();
    pivot.add(mesh);
    pivot.position.set(index * SPACING + TILE.d, 0, 0);
    this.scene.add(pivot);
    const ao = contactBlob();
    this.scene.add(ao);
    return { n: it.n, tier: it.tier, index, pivot, ao, born, landed: born < 0 };
  }

  /** Redraw labels once the display face has loaded (canvas text falls back otherwise). */
  private hookFonts() {
    if (this.fontsHooked || !document.fonts) return;
    this.fontsHooked = true;
    const want = ['700 40px "Inter Tight Variable"', '500 24px "Familjen Grotesk Variable"'];
    if (want.every((f) => document.fonts.check(f))) return;
    Promise.all(want.map((f) => document.fonts.load(f)))
      .then(() => {
        if (!this.raf) return;
        for (const t of this.tiles) {
          const it = this.items.find((x) => x.n === t.n);
          if (!it) continue;
          const fresh = this.makeTile(it, t.index, -10);
          fresh.pivot.position.copy(t.pivot.position);
          fresh.pivot.rotation.copy(t.pivot.rotation);
          this.scene.remove(t.pivot);
          disposeObject(t.pivot);
          t.pivot = fresh.pivot;
          this.scene.remove(fresh.ao);
          disposeAo(fresh.ao);
        }
        this.dirty = true;
      })
      .catch(() => {});
  }

  private applyStage() {
    const s = STAGES[Math.max(0, Math.min(STAGES.length - 1, this.tier))];
    this.floor.shadowMat.opacity = s.dark ? 0.75 : 0.5;
    this.aoStrength = s.dark ? 0.85 : 0.8;
    this.faceLight.intensity = s.dark ? 0.9 : 1.1;
    this.floor.tone(s.bg, s.ink, s.dark ? 0.1 : 0.15, s.dark ? 0.4 : 0.24);
    this.fill.intensity = s.dark ? 0.9 : 1.25;
    this.sun.intensity = s.dark ? 2.6 : 2.4;
    if (!this.broken) {
      this.ghostMat.color.set(s.dark ? s.accent : s.ink);
      this.ghostMat.opacity = s.dark ? 0.5 : 0.32;
    }
    this.dirty = true;
  }

  private placeGhost() {
    const i = this.tiles.length;
    this.ghost.position.set(i * SPACING + TILE.d / 2, TILE.h / 2, 0);
  }

  private resize() {
    const w = this.host.clientWidth;
    const h = this.host.clientHeight;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.dirty = true;
  }

  /** Integrate the active fall. Returns true while anything is still moving. */
  private stepFall(t: number, dt: number): boolean {
    const f = this.fall;
    if (!f || f.done) return false;
    if (t < f.startAt) return true;
    // Integrate real elapsed time so a slow or throttled frame never slows the fall.
    const steps = Math.max(4, Math.ceil(dt / 0.004));
    const h = dt / steps;
    for (let k = 0; k < steps; k++) {
      f.omega += GRAVITY * Math.sin(Math.max(f.theta, 0.02)) * h;
      f.theta += f.omega * h;
      if (f.theta >= f.stop) {
        f.theta = f.stop;
        const v = f.omega;
        f.hits++;
        if (f.hits === 1) {
          this.events.onImpact?.(Math.min(1.4, v / 6));
          this.nudge = Math.min(0.09, v * 0.012);
          if (f.stop < Math.PI / 2 - 0.01) this.shudder = t;
        }
        f.omega = -v * f.restitution;
        if (Math.abs(f.omega) < 0.25 || f.hits > 3) {
          f.omega = 0;
          f.done = true;
          break;
        }
      }
    }
    // Every other tile follows the falling one into its new lean.
    const start = f.from[f.idx] ?? 0;
    const span = f.stop - start;
    const p = span > 1e-6 ? Math.min(1, Math.max(0, (f.theta - start) / span)) : 1;
    for (let i = 0; i < this.tiles.length; i++) {
      this.lean[i] = i === f.idx ? f.theta : (f.from[i] ?? 0) + ((f.to[i] ?? 0) - (f.from[i] ?? 0)) * p;
    }
    if (f.done) this.lean = f.to.slice();
    return true;
  }

  private frame = (ms: number) => {
    this.raf = requestAnimationFrame(this.frame);
    const t = ms / 1000;
    const real = Math.min(0.25, this.last ? t - this.last : 1 / 60);
    const dt = Math.min(1 / 30, real);
    this.last = t;
    let busy = this.dirty;
    this.dirty = false;
    const n = this.tiles.length;

    if (this.stepFall(t, real)) busy = true;

    for (let i = 0; i < n; i++) {
      const tile = this.tiles[i];
      const age = t - tile.born;
      if (this.scatterAt && !this.reduced) {
        const elapsed = Math.max(0, t - this.scatterAt);
        const p = Math.min(1, elapsed / 0.9);
        const travel = 1 - Math.pow(1 - p, 3);
        const direction = i % 2 ? 1 : -1;
        const spread = 0.65 + (i % 4) * 0.22;
        tile.pivot.position.set(
          i * SPACING + TILE.d + direction * spread * travel,
          Math.sin(Math.PI * p) * (0.65 + (i % 3) * 0.23),
          direction * (0.7 + (i % 3) * 0.28) * travel,
        );
        tile.pivot.rotation.set(direction * 1.5 * travel, direction * 1.8 * travel, -(this.lean[i] ?? 0) - (1.4 + i % 3) * travel);
        // Come down onto the table: lift or lower each piece so its lowest corner touches.
        tile.pivot.updateMatrixWorld(true);
        tile.pivot.position.y -= bounds.setFromObject(tile.pivot).min.y * travel;
        tile.ao.position.set(bounds.getCenter(centre).x, 0.004, centre.z);
        if (p < 1) busy = true;
        continue;
      }
      let y = 0;
      let rz = -(this.lean[i] ?? 0);
      if (age >= 0 && age < DROP) {
        const k = age / DROP;
        y = 1.4 * (1 - k * k);
        busy = true;
      } else if (!tile.landed) {
        tile.landed = true;
        this.events.onLand?.(tile.tier);
        this.nudge = Math.max(this.nudge, 0.03);
      }
      // The newest tile rocks when it is struck from behind.
      if (i === n - 1 && this.shudder && !this.broken) {
        const s = t - this.shudder;
        if (s < 0.5) {
          rz -= 0.07 * Math.exp(-s * 9) * Math.sin(s * 34);
          busy = true;
        }
      }
      if (tile.pivot.position.y !== y || tile.pivot.rotation.z !== rz) {
        tile.pivot.position.y = y;
        tile.pivot.rotation.z = rz;
        busy = true;
      }
      // Contact shadow: spreads as the tile tips and fades as it is lifted. A tile
      // lying on the run keeps one too, or it reads as hovering.
      const lean = this.lean[i] ?? 0;
      const k = Math.max(0.6, 1 - lean / 1.8);
      (tile.ao.material as THREE.MeshBasicMaterial).opacity = (this.aoStrength * k) / (1 + Math.max(0, y) * 3);
      tile.ao.scale.set(1.45 + lean * 1.8, 2.1, 1);
      tile.ao.position.set(tile.pivot.position.x - TILE.d / 2 + lean * 0.55, 0.004, 0);
    }

    // Camera: hold on the newest tile from the front three-quarter; the run recedes behind it.
    const focus = n ? (n - 1) * SPACING + TILE.d / 2 : 0;
    if (Number.isNaN(this.camX) || this.reduced) this.camX = focus;
    else this.camX += (focus - this.camX) * (1 - Math.exp(-dt * 5));
    if (Math.abs(focus - this.camX) > 0.002) busy = true;
    if (this.nudge > 0.001 && !this.reduced) {
      this.nudge *= Math.exp(-dt * 14);
      busy = true;
    } else this.nudge = 0;

    const fov = (this.camera.fov * Math.PI) / 180;
    const viewH = this.compact ? 3.4 : 3.75;
    // A phone's strip is short: aim higher there, or the tile tops are cut off.
    const aim = this.compact ? 0.8 : AIM;
    const dist = viewH / (2 * Math.tan(fov / 2));
    const cx = this.camX;
    const j = this.nudge ? (Math.random() - 0.5) * this.nudge : 0;
    // Look slightly behind the newest tile so it sits right of centre with the run on the left.
    const lookX = cx - (this.compact ? 0.5 : 1.4);
    // Aim low enough that the table shows beneath the tiles.
    this.camera.position.set(lookX + DIR.x * dist, aim + DIR.y * dist + j, DIR.z * dist);
    this.camera.lookAt(lookX, aim + j * 0.5, 0);
    // The table travels with the run, so a long chain never walks off its edge.
    this.floor.group.position.x = cx - 3;
    this.sun.position.set(cx + 4, 8, 6);
    this.sun.target.position.set(cx - 1.5, 0, 0);

    if (busy) {
      this.ghost.visible = false;
      this.floor.reflect(this.renderer, this.scene, this.camera);
      this.ghost.visible = !this.scatterAt;
      this.renderer.render(this.scene, this.camera);
    }
  };
}

function disposeAo(m: THREE.Mesh) {
  m.geometry.dispose();
  (m.material as THREE.Material).dispose();
}

const DIR = new THREE.Vector3(1.15, 0.52, 1).normalize();
const AIM = 0.42;
const bounds = new THREE.Box3();
const centre = new THREE.Vector3();
