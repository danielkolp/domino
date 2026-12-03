import * as CANNON from 'cannon-es';
import { TILE } from './core';

/**
 * The physics behind the menu dominoes (cannon-es): a floor, invisible walls
 * at the edge of the visible floor, and one solid box per tile. Kept apart
 * from the stage so it can be tested without a renderer.
 */

/** Gravity in tile units (a tile is 2 tall): heavy and quick, without looking like slow motion. */
export const GRAVITY = 70;
/** A held tile is lifted this far above where it was gripped. */
export const LIFT = 0.35;
/** The most the hand can pull with, in multiples of a tile's weight: a heavy tile lags a fast hand. */
export const GRIP = 6;
export const STEP = 1 / 120;

const TILE_MATERIAL = new CANNON.Material('tile');

export type Area = [x0: number, x1: number, z0: number, z1: number];

export function dominoWorld(area: Area): CANNON.World {
  const world = new CANNON.World({ gravity: new CANNON.Vec3(0, -GRAVITY, 0) });
  world.allowSleep = true;
  (world.solver as CANNON.GSSolver).iterations = 20;
  // The floor (and walls) grip a tile's foot so it pivots instead of skating.
  Object.assign(world.defaultContactMaterial, { friction: 0.6, restitution: 0.04 });
  // Tile on tile slides freely. Cannon sizes friction from the bodies' weight rather than how hard
  // they press, so even a little here glues a falling tile to the next and the chain stops.
  world.addContactMaterial(new CANNON.ContactMaterial(TILE_MATERIAL, TILE_MATERIAL, { friction: 0, restitution: 0.05 }));

  const plane = (normal: CANNON.Vec3, x: number, z: number) => {
    const b = new CANNON.Body({ mass: 0, shape: new CANNON.Plane() });
    // A cannon plane faces its local +z.
    b.quaternion.setFromVectors(new CANNON.Vec3(0, 0, 1), normal);
    b.position.set(x, 0, z);
    world.addBody(b);
  };
  const [x0, x1, z0, z1] = area;
  plane(new CANNON.Vec3(0, 1, 0), 0, 0);
  plane(new CANNON.Vec3(1, 0, 0), x0, 0);
  plane(new CANNON.Vec3(-1, 0, 0), x1, 0);
  plane(new CANNON.Vec3(0, 0, 1), 0, z0);
  plane(new CANNON.Vec3(0, 0, -1), 0, z1);
  return world;
}

/** A tile standing thin side along x, its pip face towards -x, as the menu draws them. */
export function tileBody(x: number, y: number, z: number): CANNON.Body {
  const b = new CANNON.Body({
    mass: 1,
    material: TILE_MATERIAL,
    // One box each: cannon caches a shape's world vertices, so a shared box collides in the wrong place.
    shape: new CANNON.Box(new CANNON.Vec3(TILE.d / 2, TILE.h / 2, TILE.w / 2)),
    linearDamping: 0.05,
    angularDamping: 0.1,
    sleepSpeedLimit: 0.25,
    sleepTimeLimit: 0.35,
  });
  b.position.set(x, y, z);
  return b;
}

/** An invisible body for the hand to pull with: it collides with nothing. */
export function handBody(): CANNON.Body {
  const b = new CANNON.Body({ mass: 0, shape: new CANNON.Sphere(0.05) });
  b.collisionFilterGroup = 0;
  b.collisionFilterMask = 0;
  return b;
}

/** Hold `tile` at the world point `at` with a joint the hand pulls on. */
export function grip(world: CANNON.World, tile: CANNON.Body, hand: CANNON.Body, at: CANNON.Vec3) {
  const local = tile.quaternion.inverse().vmult(at.vsub(tile.position));
  hand.position.copy(at);
  const joint = new CANNON.PointToPointConstraint(tile, local, hand, new CANNON.Vec3(0, 0, 0), tile.mass * GRAVITY * GRIP);
  world.addConstraint(joint);
  // In the hand it swings, but settles rather than spinning on.
  tile.allowSleep = false;
  tile.angularDamping = 0.55;
  tile.linearDamping = 0.35;
  tile.wakeUp();
  return joint;
}

export function letGo(world: CANNON.World, tile: CANNON.Body, joint: CANNON.PointToPointConstraint) {
  world.removeConstraint(joint);
  tile.allowSleep = true;
  tile.angularDamping = 0.1;
  tile.linearDamping = 0.05;
}

/** Move the hand towards `target` over `dt`, eased so a jumpy pointer still pulls smoothly. */
export function moveHand(hand: CANNON.Body, target: CANNON.Vec3, dt: number) {
  if (dt <= 0) return;
  const k = 1 - Math.exp(-dt * 22);
  hand.position.vadd(target.vsub(hand.position).scale(k), hand.position);
}

/**
 * A tap on a tile: a short shove at the point that was tapped, through the
 * tile's thin side and away from the viewer, enough to tip it over.
 */
export function nudge(tile: CANNON.Body, at: CANNON.Vec3, away: CANNON.Vec3, strength = 2.2) {
  const across = tile.quaternion.vmult(new CANNON.Vec3(1, 0, 0));
  across.y = 0;
  if (across.lengthSquared() < 1e-6) across.set(away.x, 0, away.z); // lying flat: just push it along
  across.normalize();
  if (across.dot(away) < 0) across.negate(across);
  tile.wakeUp();
  tile.applyImpulse(across.scale(strength * tile.mass), at.vsub(tile.position));
}

/**
 * Advance the world by `dt`. A resting tile touched by a moving one wakes up:
 * cannon only wakes it for a hard hit, so a tile that toppled gently onto a
 * sleeping neighbour would otherwise lean on it as if it were a wall.
 */
export function stepWorld(world: CANNON.World, dt: number) {
  world.step(STEP, dt, 8);
  for (const c of world.contacts) {
    const a = c.bi;
    const b = c.bj;
    if (!a.mass || !b.mass) continue;
    if (a.sleepState === CANNON.Body.SLEEPING && b.sleepState !== CANNON.Body.SLEEPING) a.wakeUp();
    else if (b.sleepState === CANNON.Body.SLEEPING && a.sleepState !== CANNON.Body.SLEEPING) b.wakeUp();
  }
}

export function allAsleep(bodies: readonly CANNON.Body[]): boolean {
  return bodies.every((b) => b.sleepState === CANNON.Body.SLEEPING);
}
