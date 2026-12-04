import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { TILE } from '../src/ui/three/core';
import { Shards } from '../src/ui/three/shatter';

const area: [number, number, number, number] = [-3, 16, -3, 3];
/** A glass tile lying flat on the floor, as the cascade's last tile lands. */
function lyingTile() {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(TILE.d, TILE.h, TILE.w), [new THREE.MeshBasicMaterial(), new THREE.MeshBasicMaterial()]);
  mesh.position.set(5, TILE.d / 2, 0);
  mesh.rotation.z = -Math.PI / 2;
  mesh.updateMatrixWorld();
  return mesh;
}
const still = () => new THREE.Vector3();

describe('glass shards', () => {
  it('cut the whole tile into pieces, with the pips on their face', () => {
    const scene = new THREE.Scene();
    const shards = new Shards(scene, area);
    const mesh = lyingTile();
    shards.break(0, mesh, still, still(), new THREE.Vector3(5, 0, 0), 0);
    const group = scene.children.at(-1)!;
    expect(group.children.length).toBeGreaterThanOrEqual(10);
    // The pieces' pip faces add up to the tile's face.
    let face = 0;
    for (const m of group.children as THREE.Mesh[]) {
      const pos = m.geometry.attributes.position;
      const pips = m.geometry.groups.find((g) => g.materialIndex === 1)!;
      for (let t = pips.start; t < pips.start + pips.count; t += 3) {
        const [a, b, c] = [0, 1, 2].map((k) => new THREE.Vector3().fromBufferAttribute(pos, t + k));
        face += new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(c, a)).length() / 2;
      }
    }
    expect(face).toBeCloseTo(TILE.w * TILE.h, 3);
    expect(mesh.visible).toBe(false);
  });

  it('fly apart, come to rest lying flat, and go back together', () => {
    const scene = new THREE.Scene();
    const shards = new Shards(scene, area);
    const mesh = lyingTile();
    shards.break(0, mesh, still, still(), new THREE.Vector3(5, 0, 0), 6);
    const pieces = scene.children.at(-1)!.children;
    let t = 0;
    for (; t < 5 && (shards.moving || t < 0.2); t += 1 / 60) shards.step(1 / 60);
    expect(t).toBeLessThan(3);
    for (const p of pieces) {
      expect(p.position.y).toBeGreaterThan(0);
      expect(p.position.y).toBeLessThan(0.5);
      expect(Math.abs(new THREE.Vector3(1, 0, 0).applyQuaternion(p.quaternion).y)).toBeGreaterThan(0.95);
    }
    // Scattered, not stacked where the tile was.
    const spread = Math.max(...pieces.map((p) => p.position.distanceTo(mesh.position)));
    expect(spread).toBeGreaterThan(0.8);
    shards.gather(0, mesh, 0.5);
    expect(shards.isBroken(0)).toBe(true);
    shards.gather(0, mesh, 1);
    expect(shards.isBroken(0)).toBe(false);
    expect(mesh.visible).toBe(true);
    expect(scene.children).not.toContain(pieces[0].parent);
  });
});
