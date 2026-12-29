// The village in Three.js. All shapes are made in code; only the characters are downloaded models
// (mela-*.glb: Meshy shapes, CC BY 4.0, coloured from our own drawings; character-*.glb are Kenney, CC0).
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { speaking } from "../../lib/hindi/speech";
import { THINGS, type Kind, type Who } from "../../lib/hindi/village";
import { ball, bake, block, canvasTexture, cat, dice, dropMaterials, house, mat, mesh, monkey, speckle, thing, tree, tube } from "./props";

export type Door = { id: string; label: string; pic: string; x: number; z: number; color: number };
export const DOORS: Door[] = [
  { id: "monster", label: "Fruit shop game", pic: "🍎", x: 11, z: -6, color: 0xe0661f },
  { id: "memory", label: "School memory game", pic: "🏫", x: -11, z: -6, color: 0x2f5fc4 },
  { id: "jungle", label: "Jungle gate", pic: "🌴", x: 0, z: -13, color: 0x2e7d4f },
];
const PEOPLE_AT: Record<Who, [number, number]> = { dadi: [-6, 2], ravi: [7, 1], chiku: [-2, -6], billi: [4, 7] };
const ITEMS_AT: [Kind, number, number][] = [
  ["paani", 9, 7], ["doodh", -9, 7], ["roti", 3, -3], ["aam", 11, 4], ["aam", -12, 1], ["aam", 2, 11], ["aam", -4, 9],
  ["seb", 8, -2], ["seb", -7, -2], ["lal", -10, 11], ["neela", 12, 11], ["peela", -2, 4],
];

export type Spot = { key: string; x: number; z: number; type: "who" | "item" | "door" };
export const SPOTS: Spot[] = [
  ...(Object.entries(PEOPLE_AT).map(([key, [x, z]]) => ({ key, x, z, type: "who" })) as Spot[]),
  ...ITEMS_AT.map(([kind, x, z], i): Spot => ({ key: `${kind}#${i}`, x, z, type: "item" })),
  ...DOORS.map((d): Spot => ({ key: d.id, x: d.x, z: d.z + 2.2, type: "door" })),
];

export type Quality = "low" | "medium" | "high";
export const QUALITY = { low: { pixels: 1, shadow: 0, grass: 250 }, medium: { pixels: 1.25, shadow: 1024, grass: 900 }, high: { pixels: 1.75, shadow: 2048, grass: 2000 } };
export function guessQuality(): Quality {
  const cores = navigator.hardwareConcurrency ?? 4, memory = (navigator as { deviceMemory?: number }).deviceMemory ?? 4;
  return cores <= 4 || memory <= 2 ? "low" : cores >= 8 && memory >= 8 ? "high" : "medium";
}

// the light follows the clock on the device
const skyNow = (hour = new Date().getHours()) =>
  hour >= 6 && hour < 16 ? { top: "#3f8fe0", low: "#cdeaff", sun: 0xfff1d0, power: 2.6, fill: 1.1, height: 14 }
  : hour >= 16 && hour < 19 ? { top: "#5b6fc4", low: "#ffc48a", sun: 0xffb36b, power: 2.4, fill: 0.9, height: 8 }
  : { top: "#33477f", low: "#8d9fd6", sun: 0xc4d2ff, power: 1.9, fill: 1.35, height: 12 };

function emoji(text: string, size: number) {
  const t = canvasTexture(128, (g) => { g.font = "96px sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(text, 64, 70); });
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true }));
  s.scale.set(size, size, 1);
  return s;
}
// Models in public/models, with their height in the village. The child is Meera unless a boy's face was picked
// (Kenney "Mini Characters", CC0, until we have a boy of our own).
type Model = [file: string, height: number];
const LOOKS: Record<string, Model> = { "👦": ["character-male-f", 2.1], "👦🏽": ["character-male-a", 2.1] };
const MEERA: Model = ["mela-meera", 1.9];
const NEIGHBOURS: Record<string, Model> = { dadi: ["mela-dadi", 2.3], ravi: ["mela-ravi", 2.45], chiku: ["mela-chiku", 1.6] };
/** A person: a simple stand-in until the model arrives, so a failed download still leaves someone there. */
function person(shirt: number) {
  const g = new THREE.Group(), stand = new THREE.Group();
  stand.add(tube(0.3, 0.45, 1.3, mat(shirt), [0, 0.65, 0], 12), ball(0.4, mat(0xd99a6c), [0, 1.7, 0]));
  g.add(stand);
  return { g, stand };
}

export function createVillage(canvas: HTMLCanvasElement, face: string, hat: string, onFrame: (near: string) => void, quality: Quality = guessQuality()) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "low-power" });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const sky = skyNow();
  const scene = new THREE.Scene();
  scene.background = canvasTexture(256, (g, s) => { const k = g.createLinearGradient(0, 0, 0, s); k.addColorStop(0, sky.top); k.addColorStop(0.75, sky.low); g.fillStyle = k; g.fillRect(0, 0, s, s); });
  scene.fog = new THREE.Fog(new THREE.Color(sky.low), 34, 75);
  const camera = new THREE.PerspectiveCamera(46, 1, 0.5, 140);
  scene.add(new THREE.HemisphereLight(new THREE.Color(sky.top).lerp(new THREE.Color(0xffffff), 0.7), 0x8a6f3c, sky.fill * 0.85));
  const sun = new THREE.DirectionalLight(sky.sun, sky.power * 1.2);
  Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 13, bottom: -13, near: 1, far: 50 });
  sun.shadow.normalBias = 0.03;
  sun.shadow.radius = 3;
  scene.add(sun, sun.target);

  // ground, lanes and kerbs
  const grass = canvasTexture(256, speckle("#6faa45", ["#7dbb4f", "#5f9a3c", "#8cc45a"], 900, 3), 14, 14);
  const ground = mesh(new THREE.PlaneGeometry(90, 90), mat(0xffffff, 1, grass));
  ground.rotation.x = -Math.PI / 2;
  ground.castShadow = false;
  const stone = (x: number, y: number) => canvasTexture(128, (g, s) => {
    speckle("#cdb48c", ["#c2a67c", "#d8c29d"], 200, 2)(g, s);
    g.strokeStyle = "rgba(90,70,45,.35)"; g.lineWidth = 2;
    for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++) g.strokeRect(c * 44 - (r % 2) * 22, r * 32, 44, 32);
  }, x, y);
  scene.add(ground, block(2.6, 0.06, 28, mat(0xffffff, 0.95, stone(1, 11)), [0, 0.01, 0]), block(28, 0.05, 2.6, mat(0xffffff, 0.95, stone(11, 1)), [0, 0.01, 0]));

  const walls: { x: number; z: number; r: number }[] = [], tall: THREE.Vector3[] = [];
  const still = new THREE.Group(); // everything that never moves, joined at the end
  for (const s of [-1, 1]) for (const [a, b] of [[-14, -1.5], [1.5, 14]]) {
    still.add(block(0.18, 0.14, b - a, mat(0xe9e2d0), [s * 1.4, 0.07, (a + b) / 2], 0.04), block(b - a, 0.14, 0.18, mat(0xe9e2d0), [(a + b) / 2, 0.07, s * 1.4], 0.04));
  }
  const addHouse = (x: number, z: number, wall: number, roof: number) => { still.add(house(x, z, wall, roof)); walls.push({ x, z, r: 1.9 }); tall.push(new THREE.Vector3(x, 0, z)); };
  addHouse(-6.5, -1.5, 0xf6cf74, 0xb8432f);
  const walls3 = [0xf3b0a0, 0xbfe0d0, 0xf5e0a8];
  DOORS.forEach((d, i) => {
    addHouse(d.x, d.z, walls3[i], d.color);
    const board = canvasTexture(128, (g, s) => { g.fillStyle = "#7c4a21"; g.fillRect(0, 0, s, s); g.fillStyle = "#fff3d6"; g.fillRect(8, 8, s - 16, s - 16); g.font = "76px sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(d.pic, 64, 70); });
    scene.add(mesh(new THREE.BoxGeometry(1.25, 1.25, 0.12), mat(0xffffff, 0.8, board), [d.x, 4.75, d.z]));
    still.add(tube(0.07, 0.07, 0.6, mat(0x7c4a21), [d.x, 4, d.z]));
  });

  // Ravi's market stall: posts, a striped cloth awning, a counter and baskets of fruit
  const [rx, rz] = PEOPLE_AT.ravi;
  for (const [px, pz] of [[-1.2, -0.9], [2.4, -0.9]]) still.add(tube(0.09, 0.1, 3.1, mat(0x7c4a21), [rx + px, 1.55, rz + pz]));
  for (let i = 0; i < 8; i++) {
    const c = mat(i % 2 ? 0xfff3d6 : 0xd7263d, 0.9), sx = rx - 1.13 + i * 0.52;
    const cloth = block(0.52, 0.09, 1.6, c, [sx, 3.12, rz - 0.55], 0.03);
    cloth.rotation.x = 0.2;
    still.add(cloth, ball(0.26, c, [sx, 2.94, rz + 0.22], 10));
  }
  still.add(block(1.7, 0.75, 0.85, mat(0xa9672c), [rx + 1.65, 0.38, rz - 0.4]), block(1.85, 0.12, 1, mat(0xd39a58), [rx + 1.65, 0.82, rz - 0.4]));
  (["aam", "seb", "doodh"] as Kind[]).forEach((kind, i) => {
    const x = rx + 1.1 + i * 0.55;
    still.add(tube(0.27, 0.19, 0.18, mat(0xb98a4a, 1), [x, 0.97, rz - 0.4], 10));
    for (let n = 0; n < (kind === "doodh" ? 2 : 4); n++) { const f = thing(kind); f.scale.setScalar(0.42); f.position.set(x + (n % 2) * 0.2 - 0.1, 0.98 + (n > 1 ? 0.1 : 0), rz - 0.48 + (n > 1 ? 0.18 : 0)); still.add(f); }
  });
  walls.push({ x: rx + 1.65, z: rz - 0.4, r: 0.85 });

  // a pond with a stone rim, a well, lamp posts and a fence
  const pond = { x: -13.5, z: 12.5 };
  for (let i = 0; i < 18; i++) { const a = (i / 18) * Math.PI * 2; const s = ball(0.35, mat(0xa9a294, 0.9), [pond.x + Math.cos(a) * 2.5, 0.1, pond.z + Math.sin(a) * 2.5], 8); s.scale.y = 0.6; still.add(s); }
  const waterGeo = new THREE.CircleGeometry(2.5, 36);
  const water = mesh(waterGeo, mat(0x3aa0c9, 0.08), [pond.x, 0.09, pond.z]);
  water.rotation.x = -Math.PI / 2;
  water.castShadow = false;
  scene.add(water);
  walls.push({ x: pond.x, z: pond.z, r: 2.8 });
  still.add(tube(0.9, 0.95, 0.8, mat(0xb5562f), [6.2, 0.4, -5.5], 14), tube(0.72, 0.72, 0.05, mat(0x2c6f8f, 0.1), [6.2, 0.81, -5.5], 14), block(0.14, 2, 0.14, mat(0x7c4a21), [5.4, 1, -5.5]), block(0.14, 2, 0.14, mat(0x7c4a21), [7, 1, -5.5]), tube(0, 1.25, 0.6, mat(0xb8432f), [6.2, 2.25, -5.5], 8));
  walls.push({ x: 6.2, z: -5.5, r: 1.2 });
  for (const [x, z] of [[-2, 2], [2, -2], [2, 8], [-2, -10]]) still.add(tube(0.07, 0.1, 2.6, mat(0x394150, 0.5), [x, 1.3, z]), ball(0.2, mat(0xffe9a8, 0.2), [x, 2.7, z]), tube(0.02, 0.28, 0.18, mat(0x394150, 0.5), [x, 2.92, z]));
  for (let i = -16; i <= 16; i += 1.1) for (const [x, z] of [[i, -16.6], [-16.6, i], [16.6, i]]) still.add(block(0.14, 0.8, 0.14, mat(0xfff3d6), [x, 0.4, z], 0.04));
  for (let i = -16; i <= 16; i += 8) for (const [x, z, w, d] of [[i, -16.6, 8, 0.07], [-16.6, i, 0.07, 8], [16.6, i, 0.07, 8]]) still.add(block(w, 0.1, d, mat(0xfff3d6), [x, 0.6, z], 0.03));

  const crowns: THREE.Object3D[] = [];
  [[-14, -12], [14, -12], [-14, 5], [14, -1], [-7, 14], [8, 14], [6, -10], [-6, -11], [14, 14], [-16, -3], [18, 6], [-19, 10], [-9, -19], [9, -19], [19, -9]].forEach(([x, z], i) => {
    const t = tree(x, z, i + 1);
    scene.add(t.g);
    crowns.push(t.crown);
    walls.push({ x, z, r: 0.8 });
    tall.push(new THREE.Vector3(x, 0, z));
  });
  // far hills, so the world does not stop at the fence
  for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2; const h = ball(9, mat([0x5f9a55, 0x4f8a60][i % 2], 1), [Math.cos(a) * 38, -4, Math.sin(a) * 38], 14); h.scale.y = 0.75; still.add(h); }
  scene.add(bake(still));

  // grass tufts and little flowers: one draw call each, whatever their number
  const d = dice(99), tuft = new THREE.InstancedMesh(new THREE.ConeGeometry(0.09, 0.3, 4), mat(0xffffff, 1), QUALITY.high.grass), dummy = new THREE.Object3D();
  for (let i = 0; i < tuft.count; i++) {
    let x = 0, z = 0;
    while (Math.abs(x) < 1.7 || Math.abs(z) < 1.7 || Math.hypot(x - pond.x, z - pond.z) < 3) { x = d() * 32 - 16; z = d() * 32 - 16; }
    dummy.position.set(x, 0.12, z);
    dummy.scale.setScalar(0.6 + d() * 0.8);
    dummy.updateMatrix();
    tuft.setMatrixAt(i, dummy.matrix);
    tuft.setColorAt(i, new THREE.Color(i % 23 === 0 ? 0xff7aa2 : i % 31 === 0 ? 0xffe066 : i % 2 ? 0x5f9a3c : 0x86bd52));
  }
  tuft.receiveShadow = true;
  scene.add(tuft);

  // clouds, birds, butterflies and falling leaves
  const clouds = [[-20, 13, -30], [8, 16, -34], [26, 12, -24]].map(([x, y, z]) => {
    const c = new THREE.Group();
    for (let i = 0; i < 5; i++) c.add(ball(1.5 + (i % 3) * 0.5, mat(0xffffff, 1), [i * 1.6 - 3.2, (i % 2) * 0.7, 0], 10));
    const one = bake(c);
    one.children.forEach((m) => (m.castShadow = false));
    one.position.set(x, y, z);
    scene.add(one);
    return one;
  });
  const flyer = (color: number, size: number) => {
    const g = new THREE.Group();
    const wings = [-1, 1].map((s) => { const w = new THREE.Group(); w.add(mesh(new THREE.CircleGeometry(size, 8), new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }), [s * size, 0, 0]).rotateX(-Math.PI / 2)); g.add(w); return w; });
    scene.add(g);
    return { g, wings };
  };
  const birds = [0, 1, 2].map(() => flyer(0x2b2f3a, 0.22));
  const butterflies = [0xff7aa2, 0xffc145, 0x6fc3ff, 0xc792ea].map((c) => flyer(c, 0.11));
  const leafMat = new THREE.MeshBasicMaterial({ color: 0x7fae3d, side: THREE.DoubleSide }), leafGeo = new THREE.CircleGeometry(0.09, 5);
  const leaves = Array.from({ length: 12 }, () => { const l = new THREE.Mesh(leafGeo, leafMat); scene.add(l); return l; });

  // each person starts as a stand-in and becomes a character when the model arrives
  const loader = new GLTFLoader(), mixers: THREE.AnimationMixer[] = [];
  let disposed = false;
  type Cast = { play: (name: string) => void; gesture: (name: string) => void };
  const cast: Record<string, Cast> = {};
  const dress = (who: ReturnType<typeof person>, [file, tall]: Model, key: string) =>
    loader.load(`/models/${file}.glb`, (model) => {
      if (disposed) return;
      const height = new THREE.Box3().setFromObject(model.scene).getSize(new THREE.Vector3()).y;
      model.scene.scale.setScalar(tall / height);
      const ours = file.startsWith("mela-"); // thin eyelid and side layers would speckle if they took shadows
      model.scene.traverse((o) => {
        o.castShadow = true;
        o.receiveShadow = !ours;
        // our drawings are already shaded: mostly show them as drawn, or the sun picks out ridges as stripes
        const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
        if (ours && m?.map) { m.emissive.set(0xffffff); m.emissiveMap = m.map; m.emissiveIntensity = 0.7; m.color.setScalar(0.25); }
      });
      who.g.remove(who.stand);
      who.g.add(model.scene);
      const mixer = new THREE.AnimationMixer(model.scene);
      mixers.push(mixer);
      const find = (n: string) => THREE.AnimationClip.findByName(model.animations, n);
      // our models have no run, so they walk faster
      const clip = (n: string) => { if (n === "sprint" && !find(n)) return mixer.clipAction(find("walk")!).setEffectiveTimeScale(1.6); return mixer.clipAction(find(n)!).setEffectiveTimeScale(1); };
      let base = clip("idle").play(), once: THREE.AnimationAction | null = null;
      cast[key] = {
        // blend between standing, walking and running
        play(n) { if (n === "talk" && !find(n)) n = "idle"; const next = clip(n); if (next === base) return; next.reset().play(); base.crossFadeTo(next, 0.2, false); base = next; },
        gesture(n) { if (!find(n)) return; once?.stop(); once = clip(n).reset().setLoop(THREE.LoopOnce, 1); base.setEffectiveWeight(0); once.play(); },
      };
      mixer.addEventListener("finished", () => { once?.stop(); once = null; base.setEffectiveWeight(1); });
    });

  const patch = canvasTexture(64, (g, s) => { const k = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2); k.addColorStop(0, "rgba(30,20,10,.45)"); k.addColorStop(1, "rgba(30,20,10,0)"); g.fillStyle = k; g.fillRect(0, 0, s, s); });
  const patchMat = new THREE.MeshBasicMaterial({ map: patch, transparent: true, depthWrite: false }), patchGeo = new THREE.PlaneGeometry(1.5, 1.5).rotateX(-Math.PI / 2);
  const shade = (o: THREE.Object3D) => { const m = new THREE.Mesh(patchGeo, patchMat); m.position.y = 0.09; o.add(m); };

  const me = person(0xe11d74);
  shade(me.g);
  dress(me, LOOKS[face] ?? MEERA, "me");
  const badge = emoji(face, 0.55);
  badge.position.y = 2.75;
  me.g.add(badge);
  if (hat) { const h = emoji(hat, 0.8); h.position.y = 3.3; me.g.add(h); }
  scene.add(me.g);
  const things = new Map<string, THREE.Object3D>();
  let tail: THREE.Object3D | null = null, arms: THREE.Object3D[] = [];
  const people: Record<string, THREE.Object3D> = {};
  for (const [key, [x, z]] of Object.entries(PEOPLE_AT)) {
    let body: THREE.Object3D;
    if (key === "billi") { const c = cat(); body = c.g; tail = c.tail; }
    else if (key === "chiku") { const m = monkey(), g = new THREE.Group(); g.add(m.g); arms = m.arms; dress({ g, stand: m.g }, NEIGHBOURS.chiku, key); body = g; }
    else { const who = person(key === "dadi" ? 0x9d4edd : 0x0d9488); dress(who, NEIGHBOURS[key], key); body = who.g; }
    body.position.set(x, 0, z);
    shade(body);
    scene.add(body);
    things.set(key, body);
    people[key] = body;
    walls.push({ x, z, r: 0.7 });
  }
  ITEMS_AT.forEach(([kind, x, z], i) => {
    const g = new THREE.Group();
    const model = thing(kind);
    model.position.y = 0.45;
    g.add(tube(0.55, 0.65, 0.28, mat(0xe9e2d0), [0, 0.14, 0], 16), model);
    g.position.set(x, 0, z);
    scene.add(g);
    things.set(`${kind}#${i}`, g);
  });
  const arrow = mesh(new THREE.ConeGeometry(0.45, 0.8, 4), new THREE.MeshBasicMaterial({ color: 0xffc400, fog: false }));
  arrow.rotation.x = Math.PI;
  arrow.castShadow = false;
  scene.add(arrow);
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.35, 0.55, 24), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85 }));
  ring.rotation.x = -Math.PI / 2;
  ring.visible = false;
  scene.add(ring);

  let level = quality;
  function setQuality(next: Quality) {
    level = next;
    const q = QUALITY[next];
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, q.pixels));
    renderer.shadowMap.enabled = q.shadow > 0;
    sun.castShadow = q.shadow > 0;
    if (q.shadow) { sun.shadow.mapSize.set(q.shadow, q.shadow); sun.shadow.map?.dispose(); sun.shadow.map = null; }
    tuft.count = q.grass;
    scene.traverse((o) => { const m = (o as THREE.Mesh).material as THREE.Material | undefined; if (m) m.needsUpdate = true; });
    canvas.width = 0; // the frame loop resizes it at the new sharpness
    canvas.dataset.quality = next;
  }
  setQuality(quality);

  const pos = new THREE.Vector3(0, 0, 4);
  let target: THREE.Vector3 | null = null, pointing = "", talking = "", speed = 0;
  const lead = new THREE.Vector3(), heading = new THREE.Vector3();
  const carried = new THREE.Group();
  carried.position.set(0, 1.0, 0.55);
  me.g.add(carried);
  const keys = new Set<string>();
  const onKey = (e: KeyboardEvent) => { if (e.key.startsWith("Arrow")) { e.preventDefault(); e.type === "keydown" ? keys.add(e.key) : keys.delete(e.key); } };
  window.addEventListener("keydown", onKey);
  window.addEventListener("keyup", onKey);
  const ray = new THREE.Raycaster();
  const walkTo = (x: number, z: number) => { target = new THREE.Vector3(THREE.MathUtils.clamp(x, -16, 16), 0, THREE.MathUtils.clamp(z, -16, 16)); ring.position.set(target.x, 0.08, target.z); ring.visible = true; };
  const onTap = (e: PointerEvent) => {
    const b = canvas.getBoundingClientRect();
    ray.setFromCamera(new THREE.Vector2(((e.clientX - b.left) / b.width) * 2 - 1, -((e.clientY - b.top) / b.height) * 2 + 1), camera);
    const hit = ray.intersectObject(ground)[0];
    if (hit) walkTo(hit.point.x, hit.point.z);
  };
  canvas.addEventListener("pointerdown", onTap);

  // the camera glides: high over the village first, then behind the child, and close in for a talk
  const eye = new THREE.Vector3(14, 24, 30), look = new THREE.Vector3(0, 0, 0), wantEye = new THREE.Vector3(), wantLook = new THREE.Vector3();
  const turnTo = (o: THREE.Object3D, angle: number, k: number) => { o.rotation.y += Math.atan2(Math.sin(angle - o.rotation.y), Math.cos(angle - o.rotation.y)) * k; };

  const timer = new THREE.Timer();
  let t = 0, frame = 0, slow = 0;
  renderer.setAnimationLoop((time) => {
    timer.update(time);
    const raw = timer.getDelta(), dt = Math.min(raw, 0.25);
    t += dt;
    // a device that cannot keep up drops one level by itself
    if (level !== "low" && t > 3 && (slow = raw > 1 / 24 ? slow + 1 : Math.max(0, slow - 2)) > 45) { slow = 0; setQuality(level === "high" ? "medium" : "low"); }
    const w = canvas.clientWidth, h = canvas.clientHeight, ratio = renderer.getPixelRatio();
    if ((canvas.width !== Math.floor(w * ratio) || canvas.height !== Math.floor(h * ratio)) && w) { renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
    const move = new THREE.Vector3((keys.has("ArrowRight") ? 1 : 0) - (keys.has("ArrowLeft") ? 1 : 0), 0, (keys.has("ArrowDown") ? 1 : 0) - (keys.has("ArrowUp") ? 1 : 0));
    if (move.lengthSq()) target = null;
    else if (target) move.subVectors(target, pos);
    const far = move.length();
    const walking = far > 0.15;
    if (walking) {
      const top = target ? Math.min(7, 1.5 + far * 4) : 7; // slows as it arrives
      speed += (top - speed) * (1 - Math.exp(-7 * dt));
      pos.addScaledVector(move.normalize(), Math.min(target ? far : 1e9, speed * dt));
      turnTo(me.g, Math.atan2(move.x, move.z), 1 - Math.exp(-14 * dt));
      for (const o of walls) {
        const dx = pos.x - o.x, dz = pos.z - o.z, gap = Math.hypot(dx, dz) || 0.01;
        // push out, and a little sideways so nobody gets stuck against a wall
        if (gap < o.r) { pos.x = o.x + (dx / gap) * o.r - (dz / gap) * 0.08; pos.z = o.z + (dz / gap) * o.r + (dx / gap) * 0.08; }
      }
    } else { target = null; ring.visible = false; speed = 0; }
    // the camera looks a little ahead of a walking child
    lead.lerp(heading.copy(move).multiplyScalar(walking ? speed * 0.22 : 0), 1 - Math.exp(-3 * dt));
    me.g.position.copy(pos);
    cast.me?.play(walking ? (far > 5 ? "sprint" : "walk") : "idle");
    for (const key of Object.keys(NEIGHBOURS)) cast[key]?.play(key === talking && speaking() ? "talk" : "idle");
    for (const m of mixers) m.update(dt);

    // two who talk face each other, turned a little towards the camera so both faces show
    const partner = !walking ? people[talking] : undefined;
    const faceTo = (from: THREE.Vector3, to: THREE.Vector3) => {
      const a = new THREE.Vector2(to.x - from.x, to.z - from.z).normalize(), c = new THREE.Vector2(eye.x - from.x, eye.z - from.z).normalize();
      return Math.atan2(a.x + c.x * 1.3, a.y + c.y * 1.3);
    };
    for (const [key, body] of Object.entries(people)) turnTo(body, key === talking ? faceTo(body.position, pos) : 0, 1 - Math.exp(-6 * dt));
    if (partner) turnTo(me.g, faceTo(pos, partner.position), 1 - Math.exp(-8 * dt));
    if (partner) {
      const mx = (pos.x + partner.position.x) / 2, mz = (pos.z + partner.position.z) / 2;
      // from the side, so both faces show and neither hides the other
      const side = new THREE.Vector3(pos.z - partner.position.z, 0, partner.position.x - pos.x).normalize();
      if (side.z < 0) side.negate();
      side.z += 0.2;
      side.normalize().multiplyScalar(6.2);
      wantEye.set(mx + side.x, 3.6, mz + side.z); wantLook.set(mx, 1.3, mz);
    } else {
      // a house or tree between the camera and the child: look from higher up instead
      const hidden = tall.some((o) => o.z > pos.z && o.z - pos.z < 6 && Math.abs(o.x - pos.x) < 2.4);
      wantEye.set(pos.x + lead.x, hidden ? 13 : 6.2, pos.z + lead.z + (hidden ? 7.2 : 9)); wantLook.set(pos.x + lead.x, 1.3, pos.z + lead.z - 0.8);
    }
    const glide = 1 - Math.exp(-(t < 2.5 ? 1.6 : 4) * dt);
    camera.position.copy(eye.lerp(wantEye, glide));
    camera.lookAt(look.lerp(wantLook, glide));
    sun.position.set(pos.x + 11, sky.height * 0.85, pos.z + 5);
    sun.target.position.copy(pos);

    crowns.forEach((c, i) => { c.rotation.z = Math.sin(t * 0.9 + i) * 0.035; c.rotation.x = Math.cos(t * 0.7 + i * 2) * 0.025; });
    clouds.forEach((c) => { c.position.x += dt * 0.5; if (c.position.x > 40) c.position.x = -40; });
    birds.forEach((b, i) => { const a = t * 0.18 + i * 0.35; b.g.position.set(Math.cos(a) * (14 + i), 8 + i * 0.6 + Math.sin(t + i) * 0.3, Math.sin(a) * (14 + i) - 6); b.g.rotation.y = -a; b.wings.forEach((wing, s) => (wing.rotation.z = (s ? 1 : -1) * Math.sin(t * 7 + i) * 0.7)); });
    butterflies.forEach((b, i) => { const a = t * (0.5 + i * 0.07) + i * 1.7; b.g.position.set([-5, 5, -10, 9][i] + Math.sin(a) * 2, 1.2 + Math.sin(t * 2.3 + i) * 0.4, [5, 5, 10, 9][i] + Math.cos(a * 1.3) * 2); b.g.rotation.y = a; b.wings.forEach((wing, s) => (wing.rotation.z = (s ? 1 : -1) * Math.abs(Math.sin(t * 14 + i)))); });
    leaves.forEach((l, i) => { const c = crowns[i % crowns.length].parent!.position, fall = (t * 0.35 + i * 0.23) % 1; l.position.set(c.x + Math.sin(t + i) * 0.8 + fall, 3 - fall * 2.9, c.z + Math.cos(t * 0.8 + i)); l.rotation.set(t * 2 + i, t + i, 0); });
    const ripple = waterGeo.attributes.position;
    for (let i = 1; i < ripple.count; i++) ripple.setZ(i, Math.sin(t * 2 + i * 0.9) * 0.035);
    ripple.needsUpdate = true;
    if (tail) tail.rotation.y = Math.sin(t * 2.2) * 0.6;
    arms.forEach((a, i) => (a.rotation.x = talking === "chiku" ? Math.sin(t * 6 + i * 3) * 0.7 : Math.sin(t * 1.5 + i) * 0.1));
    things.forEach((o, key) => { if (key.includes("#")) { o.children[1].position.y = 0.45 + Math.sin(t * 2 + o.position.x) * 0.08; o.children[1].rotation.y = t * 0.8 + o.position.z; } });
    const goal = SPOTS.find((s) => s.key.split("#")[0] === pointing && (things.get(s.key)?.visible ?? true));
    arrow.visible = !!goal && talking !== pointing;
    if (goal) { arrow.position.set(goal.x, 3.6 + Math.sin(t * 4) * 0.25, goal.z); arrow.rotation.y = t * 2; }
    if (frame++ % 4 === 0) {
      let near = "", best = 2.1;
      for (const s of SPOTS) {
        if (things.get(s.key)?.visible === false) continue;
        const gap = Math.hypot(pos.x - s.x, pos.z - s.z);
        if (gap < best) { best = gap; near = s.key; }
      }
      talking = near in people ? near : "";
      onFrame(near);
    }
    renderer.render(scene, camera);
    if (frame % 30 === 0) canvas.dataset.stats = `${renderer.info.render.calls} draws, ${renderer.info.render.triangles} triangles`;
  });

  return {
    /** walk beside a spot, not onto it */
    go(key: string) { const s = SPOTS.find((x) => x.key === key)!; s.type === "who" ? walkTo(s.x - 1.8, s.z + 0.15) : walkTo(s.x, s.z + 0.4); },
    point(at: string) { pointing = at; },
    show(key: string, visible: boolean) { const o = things.get(key); if (o) { if (!visible && o.visible) cast.me?.gesture("pick-up"); o.visible = visible; } },
    /** `pic` is the emoji of what is carried, repeated for more than one */
    carry(pic: string) {
      carried.clear();
      const kind = (Object.keys(THINGS) as Kind[]).find((k) => pic.startsWith(THINGS[k].pic));
      if (!kind) return;
      const n = Math.round(pic.length / THINGS[kind].pic.length);
      for (let i = 0; i < n; i++) { const m = thing(kind); m.scale.setScalar(0.6); m.position.x = (i - (n - 1) / 2) * 0.4; carried.add(m); }
    },
    /** a nod or a shake of the head */
    react(who: string, ok: boolean) { cast[who]?.gesture(ok ? "emote-yes" : "emote-no"); },
    cheer() { cast.me?.gesture("emote-yes"); },
    setQuality,
    dispose() {
      disposed = true;
      renderer.setAnimationLoop(null);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("keyup", onKey);
      canvas.removeEventListener("pointerdown", onTap);
      scene.traverse((o) => { const m = o as THREE.Mesh; m.geometry?.dispose(); const mt = m.material as THREE.MeshBasicMaterial | undefined; mt?.map?.dispose(); mt?.dispose(); });
      (scene.background as THREE.Texture).dispose();
      dropMaterials();
      renderer.dispose();
    },
  };
}
