import * as THREE from 'three';

/**
 * Ways to dress the menu dominoes, for fun: the default lacquered tiles,
 * soft-bodied jello (see jelly.ts), polished chrome, and black tiles with
 * glowing pips.
 */
export type Look = 'classic' | 'jello' | 'chrome' | 'neon';

export const LOOKS: ReadonlyArray<{ id: Look; label: string }> = [
  { id: 'classic', label: 'Classic' },
  { id: 'jello', label: 'Jello' },
  { id: 'chrome', label: 'Chrome' },
  { id: 'neon', label: 'Neon' },
];

export function isLook(x: unknown): x is Look {
  return LOOKS.some((l) => l.id === x);
}

export interface FaceMaps {
  map: THREE.Texture;
  bumpMap: THREE.Texture;
  roughnessMap: THREE.Texture;
  glowMap: THREE.Texture;
}

const JELLO = ['#ff2d55', '#ff9f0a', '#a8e01e', '#0aa8ff', '#9b5cff', '#ff4fc3'];

export function jelloColor(i: number): string {
  return JELLO[i % JELLO.length];
}

let glowTex: THREE.CanvasTexture | null = null;
/** The coloured light a jello tile lets through, pooled on the floor beneath it. */
export function jelloGlow(): THREE.Mesh {
  if (!glowTex) {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const ctx = c.getContext('2d')!;
    const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.45, 'rgba(255,255,255,0.45)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    glowTex = new THREE.CanvasTexture(c);
  }
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(2.4, 2.4),
    new THREE.MeshBasicMaterial({ map: glowTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.55 }),
  );
  m.rotation.x = -Math.PI / 2;
  m.renderOrder = 2;
  return m;
}

/** A tile's six materials (the pip face is index 1) for one look. */
export function skin(
  look: Look,
  i: number,
  faces: FaceMaps,
  classic: { body: THREE.Material; face: THREE.Material },
): THREE.Material[] {
  let body: THREE.Material;
  let face: THREE.Material;
  if (look === 'classic') {
    ({ body, face } = classic);
  } else if (look === 'jello') {
    // Gelatin: light really passes through and bends (transmission), the colour deepens
    // the thicker it is (attenuation), a little scatters inside (emissive), and the wet
    // surface throws sharp highlights.
    const color = new THREE.Color(JELLO[i % JELLO.length]);
    const jelly = {
      color: color.clone().lerp(new THREE.Color('#ffffff'), 0.45),
      transmission: 1,
      thickness: 0.9,
      ior: 1.34,
      attenuationColor: color,
      attenuationDistance: 0.32,
      emissive: color,
      emissiveIntensity: 0.12,
      roughness: 0.03,
      clearcoat: 1,
      clearcoatRoughness: 0.01,
      specularIntensity: 1,
    };
    body = new THREE.MeshPhysicalMaterial(jelly);
    face = new THREE.MeshPhysicalMaterial({ ...jelly, map: faces.map });
  } else if (look === 'chrome') {
    const metal = { color: '#f1f2f5', metalness: 1, roughness: 0.07, clearcoat: 0.4 };
    body = new THREE.MeshPhysicalMaterial(metal);
    face = new THREE.MeshPhysicalMaterial({ ...metal, map: faces.map, bumpMap: faces.bumpMap, bumpScale: 2.5 });
  } else {
    const black = { color: '#131315', metalness: 0.2, roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.04 };
    body = new THREE.MeshPhysicalMaterial(black);
    face = new THREE.MeshPhysicalMaterial({ ...black, emissive: '#d4fa75', emissiveMap: faces.glowMap, emissiveIntensity: 3, bumpMap: faces.bumpMap, bumpScale: 2.5 });
  }
  return [body, face, body, body, body, body];
}
