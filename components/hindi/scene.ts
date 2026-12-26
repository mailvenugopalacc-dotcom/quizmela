// The village in Three.js. All shapes are made in code: no model or texture files.
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { THINGS, type Kind, type Who } from "../../lib/hindi/village";

export type Door = { id: string; label: string; pic: string; x: number; z: number; color: number };
export const DOORS: Door[] = [
  { id: "monster", label: "Fruit shop game", pic: "🍎", x: 11, z: -6, color: 0xf97316 },
  { id: "memory", label: "School memory game", pic: "🏫", x: -11, z: -6, color: 0x2563eb },
  { id: "jungle", label: "Jungle gate", pic: "🌴", x: 0, z: -13, color: 0x15803d },
];
const PEOPLE_AT: Record<Who, [number, number, number]> = { dadi: [-6, 2, 0xc026d3], ravi: [7, 1, 0x0d9488], chiku: [-2, -6, 0xa16207], billi: [4, 7, 0xf59e0b] };
const ITEMS_AT: [Kind, number, number][] = [
  ["paani", 9, 7], ["doodh", -9, 7], ["roti", 3, -3], ["aam", 11, 4], ["aam", -12, 1], ["aam", 2, 11], ["aam", -4, 9],
  ["seb", 8, -2], ["seb", -7, -2], ["lal", -10, 11], ["neela", 12, 11], ["peela", -2, 4],
];

export type Spot = { key: string; x: number; z: number; type: "who" | "item" | "door" };
export const SPOTS: Spot[] = [
  ...(Object.entries(PEOPLE_AT).map(([key, [x, z]]) => ({ key, x, z, type: "who" }))as Spot[]),
  ...ITEMS_AT.map(([kind, x, z], i): Spot => ({ key: `${kind}#${i}`, x, z, type: "item" })),
  ...DOORS.map((d): Spot => ({ key: d.id, x: d.x, z: d.z + 2.2, type: "door" })),
];

const mat = (color: number) => new THREE.MeshLambertMaterial({ color });
const box = (w: number, h: number, d: number, color: number, x = 0, y = 0, z = 0) => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(color));
  m.position.set(x, y, z);
  return m;
};
function emoji(text: string, size: number) {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d")!;
  g.font = "96px sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
  g.fillText(text, 64, 70);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true }));
  s.scale.set(size, size, 1);
  return s;
}
/** A blocky person with swinging arms and legs. */
function person(shirt: number, face: string) {
  const g = new THREE.Group(), blocks = new THREE.Group();
  g.add(blocks);
  const limb = (x: number, y: number, color: number, h: number) => {
    const pivot = new THREE.Group();
    pivot.position.set(x, y, 0);
    pivot.add(box(0.28, h, 0.28, color, 0, -h / 2, 0));
    blocks.add(pivot);
    return pivot;
  };
  const limbs = [limb(-0.22, 0.8, 0x334155, 0.8), limb(0.22, 0.8, 0x334155, 0.8), limb(0.55, 1.6, shirt, 0.75), limb(-0.55, 1.6, shirt, 0.75)];
  blocks.add(box(0.8, 0.85, 0.45, shirt, 0, 1.22, 0));
  const head = emoji(face, 1.15);
  head.position.y = 2.2;
  blocks.add(head);
  return { g, limbs, blocks };
}
// Kenney "Mini Characters" (CC0), in public/models. The child's model follows the face they picked.
const LOOKS: Record<string, string> = { "👧": "female-b", "👧🏽": "female-c", "👦🏽": "male-a" };
const NEIGHBOURS: Record<string, string> = { dadi: "female-d", ravi: "male-e" };

function house(x: number, z: number, wall: number, roof: number) {
  const g = new THREE.Group();
  const top = new THREE.Mesh(new THREE.ConeGeometry(2.6, 1.6, 4), mat(roof));
  top.position.y = 3.2;
  top.rotation.y = Math.PI / 4;
  g.add(box(3.2, 2.4, 2.6, wall, 0, 1.2, 0), top, box(0.9, 1.4, 0.1, 0x78350f, 0, 0.7, 1.33));
  g.position.set(x, 0, z);
  return g;
}

export function createVillage(canvas: HTMLCanvasElement, face: string, hat: string, onFrame: (near: string) => void) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "low-power" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x9bd8ff);
  scene.fog = new THREE.Fog(0x9bd8ff, 30, 60);
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 100);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x4d7c0f, 2.2));
  const sun = new THREE.DirectionalLight(0xfff2cc, 1.4);
  sun.position.set(6, 12, 8);
  scene.add(sun);
  const ground = box(34, 1, 34, 0x84cc16, 0, -0.5, 0);
  scene.add(ground, box(2.4, 0.04, 26, 0xe7c88a, 0, 0.02, 0), box(26, 0.04, 2.4, 0xe7c88a, 0, 0.02, 0));

  const walls: { x: number; z: number; r: number }[] = [];
  const addHouse = (x: number, z: number, wall: number, roof: number) => { scene.add(house(x, z, wall, roof)); walls.push({ x, z, r: 1.9 }); };
  addHouse(-6.5, -1.5, 0xfde68a, 0xdc2626);
  for (const d of DOORS) {
    addHouse(d.x, d.z, 0xfef3c7, d.color);
    const sign = emoji(d.pic, 1.6);
    sign.position.set(d.x, 5, d.z);
    scene.add(sign);
  }
  for (const [x, z] of [[-14, -12], [14, -12], [-14, 6], [14, -1], [-7, 14], [8, 14], [-15, 14], [6, -10], [-6, -11]]) {
    const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(1.4, 0), mat(0x15803d));
    crown.position.set(x, 2.5, z);
    scene.add(crown, box(0.5, 1.6, 0.5, 0x78350f, x, 0.8, z));
    walls.push({ x, z, r: 0.8 });
  }

  // each person starts as blocks and becomes a character when the model arrives, so a failed download still leaves someone there
  const loader = new GLTFLoader(), mixers: THREE.AnimationMixer[] = [];
  let disposed = false, walkPlay = (_: boolean) => {};
  const dress = (who: ReturnType<typeof person>, name: string, ready: (mixer: THREE.AnimationMixer, clip: (n: string) => THREE.AnimationAction) => void) =>
    loader.load(`/models/character-${name}.glb`, (model) => {
      if (disposed) return;
      const height = new THREE.Box3().setFromObject(model.scene).getSize(new THREE.Vector3()).y;
      model.scene.scale.setScalar(2.1 / height);
      who.g.remove(who.blocks);
      who.g.add(model.scene);
      const mixer = new THREE.AnimationMixer(model.scene);
      mixers.push(mixer);
      ready(mixer, (n) => mixer.clipAction(THREE.AnimationClip.findByName(model.animations, n)!));
    });

  const me = person(0xe11d74, face);
  dress(me, LOOKS[face] ?? "male-f", (_, clip) => {
    const idle = clip("idle").play(), walk = clip("walk").play();
    walk.weight = 0;
    walkPlay = (on) => { walk.weight = on ? 1 : 0; idle.weight = on ? 0 : 1; };
    const badge = emoji(face, 0.7);
    badge.position.y = 2.8;
    me.g.add(badge);
  });
  if (hat) { const h = emoji(hat, 0.8); h.position.y = 3.35; me.g.add(h); }
  scene.add(me.g);
  const things = new Map<string, THREE.Object3D>();
  for (const [key, [x, z, shirt]] of Object.entries(PEOPLE_AT)) {
    let body: THREE.Object3D;
    if (key === "billi") { body = emoji("🐱", 1.6); body.position.set(x, 0.8, z); }
    else {
      const who = person(shirt, { dadi: "👵", ravi: "👨", chiku: "🐵" }[key as "dadi"]);
      if (NEIGHBOURS[key]) dress(who, NEIGHBOURS[key], (_, clip) => void clip("idle").play());
      body = who.g;
      body.position.set(x, 0, z);
    }
    scene.add(body);
    things.set(key, body);
    walls.push({ x, z, r: 0.7 });
  }
  ITEMS_AT.forEach(([kind, x, z], i) => {
    const g = new THREE.Group();
    const icon = emoji(THINGS[kind].pic, 1.2);
    icon.position.y = 0.95;
    g.add(box(0.9, 0.3, 0.9, 0xffffff, 0, 0.15, 0), icon);
    g.position.set(x, 0, z);
    scene.add(g);
    things.set(`${kind}#${i}`, g);
  });
  const arrow = emoji("⬇️", 1.2);
  scene.add(arrow);
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.35, 0.55, 20), new THREE.MeshBasicMaterial({ color: 0xffffff }));
  ring.rotation.x = -Math.PI / 2;
  ring.visible = false;
  scene.add(ring);

  const pos = new THREE.Vector3(0, 0, 4);
  let target: THREE.Vector3 | null = null, pointing = "", carried: THREE.Sprite | null = null;
  const keys = new Set<string>();
  const onKey = (e: KeyboardEvent) => { if (e.key.startsWith("Arrow")) { e.preventDefault(); e.type === "keydown" ? keys.add(e.key) : keys.delete(e.key); } };
  window.addEventListener("keydown", onKey);
  window.addEventListener("keyup", onKey);
  const ray = new THREE.Raycaster();
  const walkTo = (x: number, z: number) => { target = new THREE.Vector3(THREE.MathUtils.clamp(x, -16, 16), 0, THREE.MathUtils.clamp(z, -16, 16)); ring.position.set(target.x, 0.06, target.z); ring.visible = true; };
  const onTap = (e: PointerEvent) => {
    const b = canvas.getBoundingClientRect();
    ray.setFromCamera(new THREE.Vector2(((e.clientX - b.left) / b.width) * 2 - 1, -((e.clientY - b.top) / b.height) * 2 + 1), camera);
    const hit = ray.intersectObject(ground)[0];
    if (hit) walkTo(hit.point.x, hit.point.z);
  };
  canvas.addEventListener("pointerdown", onTap);

  const clock = new THREE.Clock();
  let t = 0, frame = 0;
  renderer.setAnimationLoop(() => {
    const dt = Math.min(clock.getDelta(), 0.25);
    t += dt;
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (canvas.width !== Math.floor(w * renderer.getPixelRatio()) && w) { renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
    const move = new THREE.Vector3((keys.has("ArrowRight") ? 1 : 0) - (keys.has("ArrowLeft") ? 1 : 0), 0, (keys.has("ArrowDown") ? 1 : 0) - (keys.has("ArrowUp") ? 1 : 0));
    if (move.lengthSq()) target = null;
    else if (target) move.subVectors(target, pos);
    const far = move.length();
    const walking = far > 0.15;
    if (walking) {
      pos.addScaledVector(move.normalize(), Math.min(far < 1 && target ? far : 1e9, 7 * dt));
      me.g.rotation.y = Math.atan2(move.x, move.z);
      for (const o of walls) {
        const dx = pos.x - o.x, dz = pos.z - o.z, d = Math.hypot(dx, dz) || 0.01;
        // push out, and a little sideways so nobody gets stuck against a wall
        if (d < o.r) { pos.x = o.x + (dx / d) * o.r - (dz / d) * 0.08; pos.z = o.z + (dz / d) * o.r + (dx / d) * 0.08; }
      }
    } else { target = null; ring.visible = false; }
    me.limbs.forEach((l, i) => (l.rotation.x = walking ? Math.sin(t * 10) * (i % 3 ? -0.6 : 0.6) : 0));
    me.g.position.copy(pos);
    walkPlay(walking);
    for (const m of mixers) m.update(dt);
    camera.position.set(pos.x, 9.5, pos.z + 11);
    camera.lookAt(pos.x, 1, pos.z - 1);
    things.forEach((o, key) => { if (key.includes("#")) o.children[1].position.y = 0.95 + Math.sin(t * 2 + o.position.x) * 0.12; });
    const goal = SPOTS.find((s) => s.key.split("#")[0] === pointing && (things.get(s.key)?.visible ?? true));
    arrow.visible = !!goal;
    if (goal) arrow.position.set(goal.x, 3.6 + Math.sin(t * 4) * 0.25, goal.z);
    if (frame++ % 4 === 0) {
      let near = "", best = 2.1;
      for (const s of SPOTS) {
        if (things.get(s.key)?.visible === false) continue;
        const d = Math.hypot(pos.x - s.x, pos.z - s.z);
        if (d < best) { best = d; near = s.key; }
      }
      onFrame(near);
    }
    renderer.render(scene, camera);
  });

  return {
    /** walk beside a spot, not onto it */
    go(key: string) { const s = SPOTS.find((x) => x.key === key)!; walkTo(s.x, s.z + (s.type === "who" ? 1.2 : 0.4)); },
    point(at: string) { pointing = at; },
    show(key: string, visible: boolean) { const o = things.get(key); if (o) o.visible = visible; },
    carry(pic: string) { if (carried) me.g.remove(carried); carried = pic ? emoji(pic, 0.9) : null; if (carried) { carried.position.set(0, 1.3, 0.6); me.g.add(carried); } },
    dispose() {
      disposed = true;
      renderer.setAnimationLoop(null);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("keyup", onKey);
      canvas.removeEventListener("pointerdown", onTap);
      scene.traverse((o) => { const m = o as THREE.Mesh; m.geometry?.dispose(); const mt = m.material as THREE.MeshBasicMaterial | undefined; mt?.map?.dispose(); mt?.dispose(); });
      renderer.dispose();
    },
  };
}
