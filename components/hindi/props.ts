// The village's shapes and materials, all made in code (no downloads). Colours and sizes follow docs/art-bible.md.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { Kind } from "../../lib/hindi/village";

const MATS = new Map<string, THREE.MeshStandardMaterial>();
export function mat(color: number, rough = 0.85, map?: THREE.Texture) {
  const key = `${color}:${rough}:${map?.uuid ?? ""}`;
  let m = MATS.get(key);
  if (!m) MATS.set(key, (m = new THREE.MeshStandardMaterial({ color, roughness: rough, map: map ?? null })));
  return m;
}
/** Frees what `mat` made, when the village closes. */
export function dropMaterials() { MATS.forEach((m) => { m.map?.dispose(); m.dispose(); }); MATS.clear(); }

export function canvasTexture(size: number, draw: (g: CanvasRenderingContext2D, s: number) => void, repeatX = 1, repeatY = 1) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  draw(c.getContext("2d")!, size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeatX, repeatY);
  t.anisotropy = 4;
  return t;
}
// the same "random" every visit, so the village never rearranges itself
export function dice(seed: number) { return () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646; }
export const speckle = (base: string, dots: string[], n: number, r: number) => (g: CanvasRenderingContext2D, s: number) => {
  const d = dice(7);
  g.fillStyle = base; g.fillRect(0, 0, s, s);
  for (let i = 0; i < n; i++) { g.fillStyle = dots[i % dots.length]; g.beginPath(); g.arc(d() * s, d() * s, r * (0.5 + d()), 0, 7); g.fill(); }
};

type V = [number, number, number];
export function mesh(geo: THREE.BufferGeometry, material: THREE.Material, [x, y, z]: V = [0, 0, 0]) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = true;
  return m;
}
export const block = (w: number, h: number, d: number, material: THREE.Material, at: V, round = 0.08) => mesh(new RoundedBoxGeometry(w, h, d, 2, Math.min(round, w / 2, h / 2, d / 2)), material, at);
export const ball = (r: number, material: THREE.Material, at: V, detail = 12) => mesh(new THREE.SphereGeometry(r, detail, Math.max(6, detail - 4)), material, at);
export const tube = (top: number, bottom: number, h: number, material: THREE.Material, at: V, sides = 10) => mesh(new THREE.CylinderGeometry(top, bottom, h, sides), material, at);

/** Joins everything that never moves into one mesh per material: far fewer draw calls on a phone. */
export function bake(group: THREE.Group) {
  group.updateMatrixWorld(true);
  const by = new Map<THREE.Material, THREE.BufferGeometry[]>();
  group.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
    g.applyMatrix4(m.matrixWorld);
    by.set(m.material as THREE.Material, [...(by.get(m.material as THREE.Material) ?? []), g]);
    m.geometry.dispose();
  });
  const out = new THREE.Group();
  by.forEach((list, material) => { out.add(mesh(mergeGeometries(list)!, material)); list.forEach((g) => g.dispose()); });
  return out;
}

export function house(x: number, z: number, wall: number, roof: number) {
  const g = new THREE.Group();
  const tiles = canvasTexture(64, (c, s) => {
    c.fillStyle = "#fff"; c.fillRect(0, 0, s, s);
    c.strokeStyle = "rgba(0,0,0,.28)"; c.lineWidth = 3;
    for (let row = 0; row < 4; row++) for (let i = -1; i < 5; i++) { c.beginPath(); c.arc(i * 16 + (row % 2) * 8 + 8, row * 16, 9, 0, Math.PI); c.stroke(); }
  }, 3, 2);
  const roofMat = mat(roof, 0.7, tiles), wood = mat(0x7c4a21, 0.8), trim = mat(0xfff7e8, 0.8), glass = mat(0x9fd0e8, 0.15);
  g.add(block(3.5, 0.3, 2.9, mat(0xb8a48c), [0, 0.15, 0]), block(3.2, 2.3, 2.6, mat(wall, 0.95), [0, 1.4, 0], 0.12));
  const gable = new THREE.Shape([new THREE.Vector2(-1.6, 0), new THREE.Vector2(1.6, 0), new THREE.Vector2(0, 1.15)]);
  g.add(mesh(new THREE.ExtrudeGeometry(gable, { depth: 2.55, bevelEnabled: false }), mat(wall, 0.95), [0, 2.5, -1.275]));
  for (const side of [-1, 1]) {
    const slope = block(2.25, 0.18, 3.1, roofMat, [side * 0.92, 3.1, 0], 0.05);
    slope.rotation.z = -side * 0.62;
    g.add(slope);
  }
  g.add(tube(0.11, 0.11, 3.15, roofMat, [0, 3.76, 0]).rotateX(Math.PI / 2));
  g.add(block(1.02, 1.6, 0.12, trim, [0, 1.05, 1.3]), block(0.82, 1.45, 0.14, wood, [0, 0.99, 1.33]), ball(0.06, mat(0xffc857, 0.3), [0.25, 1, 1.43], 8));
  for (const wx of [-1.08, 1.08]) {
    g.add(block(0.72, 0.72, 0.1, trim, [wx, 1.6, 1.3]), block(0.56, 0.56, 0.12, glass, [wx, 1.6, 1.32]), block(0.05, 0.56, 0.14, trim, [wx, 1.6, 1.33]));
    g.add(block(0.8, 0.14, 0.24, wood, [wx, 1.18, 1.4]));
    for (let i = 0; i < 4; i++) g.add(ball(0.09, mat([0xff5d8f, 0xffc857][i % 2], 0.6), [wx - 0.27 + i * 0.18, 1.3, 1.42], 8));
  }
  // a toran of marigolds and mango leaves over the door
  for (let i = 0; i < 9; i++) {
    const tx = -0.6 + i * 0.15, sag = Math.sin((i / 8) * Math.PI) * 0.1;
    g.add(ball(0.07, mat(i % 2 ? 0xff9f1c : 0xffd23f, 0.6), [tx, 1.98 - sag, 1.38], 8));
    if (i % 2) g.add(mesh(new THREE.ConeGeometry(0.05, 0.2, 5), mat(0x3f8f3a), [tx, 1.83 - sag, 1.38]));
  }
  for (const px of [-1.3, 1.3]) g.add(tube(0.2, 0.14, 0.32, mat(0xc2603f), [px, 0.45, 1.55]), ball(0.24, mat(0x3f8f3a), [px, 0.76, 1.55], 8));
  g.position.set(x, 0, z);
  return g;
}

/** A round, layered tree; `crown` is returned so it can sway. */
export function tree(x: number, z: number, seed: number) {
  const d = dice(seed + 3), g = new THREE.Group(), crown = new THREE.Group();
  g.add(tube(0.22, 0.36, 1.9, mat(0x8a5a32), [0, 0.95, 0], 8));
  const greens = [0x3f8f3a, 0x55a63f, 0x2f7d4a];
  for (let i = 0; i < 7; i++) crown.add(ball(0.75 + d() * 0.45, mat(greens[i % 3], 0.9), [(d() - 0.5) * 1.6, (d() - 0.3) * 1.1, (d() - 0.5) * 1.6], 10));
  const joined = bake(crown);
  joined.position.y = 2.7;
  g.add(joined);
  g.position.set(x, 0, z);
  return { g, crown: joined as THREE.Object3D };
}

/** A small 3D model for each thing the child can pick up. */
export function thing(kind: Kind) {
  const g = new THREE.Group();
  if (kind === "paani") {
    const pot = new THREE.LatheGeometry([[0.01, 0], [0.26, 0.04], [0.38, 0.28], [0.32, 0.52], [0.15, 0.62], [0.22, 0.74]].map(([x, y]) => new THREE.Vector2(x, y)), 14);
    g.add(mesh(pot, mat(0xb5562f, 0.6)), tube(0.17, 0.17, 0.02, mat(0x49a6d8, 0.1), [0, 0.7, 0], 14));
  } else if (kind === "doodh") {
    g.add(tube(0.22, 0.24, 0.55, mat(0xfdfcf7, 0.3), [0, 0.28, 0], 14), tube(0.12, 0.22, 0.14, mat(0xfdfcf7, 0.3), [0, 0.62, 0], 14), tube(0.13, 0.13, 0.08, mat(0x2b7fd4, 0.5), [0, 0.73, 0], 14));
  } else if (kind === "roti") {
    g.add(tube(0.46, 0.4, 0.07, mat(0xc9ced4, 0.3), [0, 0.04, 0], 18));
    for (let i = 0; i < 3; i++) g.add(tube(0.34, 0.34, 0.05, mat([0xe8c27a, 0xdcae63, 0xefce8c][i], 0.9), [i * 0.04 - 0.04, 0.11 + i * 0.055, 0], 18));
  } else if (kind === "aam") {
    const m = ball(0.3, mat(0xffb01f, 0.45), [0, 0.32, 0], 14);
    m.scale.set(0.9, 1.15, 0.85); m.rotation.z = 0.35;
    g.add(m, ball(0.12, mat(0xef6a2e, 0.5), [0.08, 0.45, 0.17], 8), mesh(new THREE.ConeGeometry(0.09, 0.3, 5), mat(0x3f8f3a), [-0.2, 0.68, 0]).rotateZ(1));
  } else if (kind === "seb") {
    const m = ball(0.3, mat(0xd7263d, 0.35), [0, 0.3, 0], 14);
    m.scale.y = 0.92;
    g.add(m, tube(0.025, 0.025, 0.18, mat(0x6b4423), [0, 0.62, 0], 6), ball(0.08, mat(0x3f8f3a), [0.1, 0.62, 0], 6));
  } else {
    const petal = mat(kind === "lal" ? 0xe0283f : kind === "neela" ? 0x3565e0 : 0xffd60a, 0.6);
    g.add(tube(0.04, 0.04, 0.6, mat(0x3f8f3a), [0, 0.3, 0], 6), ball(0.13, mat(kind === "peela" ? 0xb5651d : 0xffd23f), [0, 0.66, 0.02], 10));
    for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2; const p = ball(0.15, petal, [Math.cos(a) * 0.22, 0.66 + Math.sin(a) * 0.22, 0], 8); p.scale.z = 0.45; g.add(p); }
    g.add(ball(0.12, mat(0x55a63f), [0.14, 0.24, 0], 8));
  }
  return g;
}

export function cat() {
  const g = new THREE.Group(), fur = mat(0xf2a23a), cream = mat(0xfff1d6), dark = mat(0x2a1c14, 0.3);
  const body = ball(0.42, fur, [0, 0.45, -0.1]); body.scale.set(0.85, 0.95, 1.15);
  g.add(body, ball(0.2, cream, [0, 0.38, 0.28]), ball(0.34, fur, [0, 0.98, 0.18]), ball(0.15, cream, [0, 0.89, 0.45]), ball(0.04, mat(0xe86a8a), [0, 0.94, 0.6], 8));
  for (const s of [-1, 1]) g.add(mesh(new THREE.ConeGeometry(0.12, 0.26, 6), fur, [s * 0.2, 1.31, 0.14]), ball(0.055, dark, [s * 0.12, 1.04, 0.49], 8), tube(0.09, 0.09, 0.3, cream, [s * 0.17, 0.15, 0.24], 8));
  const tail = new THREE.Group();
  tail.position.set(0, 0.35, -0.5);
  for (let i = 0; i < 5; i++) tail.add(ball(0.11, i === 4 ? cream : fur, [0, i * i * 0.04, -i * 0.11], 8));
  g.add(tail);
  return { g, tail };
}

export function monkey() {
  const g = new THREE.Group(), fur = mat(0x8a5530), skin = mat(0xf0c59a), dark = mat(0x22150d, 0.3);
  const body = ball(0.4, fur, [0, 0.75, 0]); body.scale.set(0.9, 1.15, 0.85);
  g.add(body, ball(0.24, skin, [0, 0.72, 0.18]), ball(0.44, fur, [0, 1.55, 0]), ball(0.3, skin, [0, 1.48, 0.22]), ball(0.17, skin, [0, 1.35, 0.42]), ball(0.04, dark, [0, 1.42, 0.58], 8));
  for (const s of [-1, 1]) g.add(ball(0.17, fur, [s * 0.46, 1.62, 0]), ball(0.1, skin, [s * 0.5, 1.62, 0.09], 8), ball(0.06, dark, [s * 0.13, 1.6, 0.5], 8), tube(0.1, 0.09, 0.45, fur, [s * 0.18, 0.25, 0.02]), ball(0.12, skin, [s * 0.18, 0.06, 0.1], 8));
  const arms = [-1, 1].map((s) => {
    const a = new THREE.Group();
    a.position.set(s * 0.34, 1.02, 0);
    a.add(tube(0.08, 0.07, 0.55, fur, [s * 0.12, -0.22, 0]).rotateZ(s * 0.45), ball(0.1, skin, [s * 0.25, -0.47, 0], 8));
    g.add(a);
    return a;
  });
  return { g, arms };
}
