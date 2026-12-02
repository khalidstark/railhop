// The small 3D scene of the solution chapter: a bike (bikes first), a RAILHOP point with its
// three bikes plus an owner's bike rolling in (owners add supply), and two points with a bike
// hopping between them (riders rebalance). Uses assets/models/bike.glb and bike_point.glb when
// present, simple geometry otherwise.

import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { asset } from "./assets";
import { lerp, smooth } from "./orbit/geo3";
import { reducedMotion } from "./motion";

export type BikeScene = { setStep: (s: number) => void; setActive: (a: boolean) => void; hop: () => { x: number; y: number; a: number }; dispose: () => void };

const NAVY = 0x102a43, TEAL = 0x16b8a6, SKY = 0x4c85e8, AMBER = 0xf3ac4d;

function tube(a: THREE.Vector3, b: THREE.Vector3, r: number, mat: THREE.Material) {
  const len = a.distanceTo(b);
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 10), mat);
  m.position.copy(a).add(b).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
  return m;
}

/** A simple bike, 1.7 m long, wheels on the ground, facing +x. */
function makeBike(color: number) {
  const g = new THREE.Group();
  const frame = new THREE.MeshStandardMaterial({ color, roughness: 0.35, metalness: 0.3 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x1b2430, roughness: 0.6 });
  const steel = new THREE.MeshStandardMaterial({ color: 0xc7d0da, roughness: 0.3, metalness: 0.8 });
  const wheel = (x: number) => {
    const w = new THREE.Group();
    w.add(new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.035, 12, 48), dark));
    w.add(new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.008, 6, 48), steel));
    for (let i = 0; i < 8; i++) { const s = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.6, 4), steel); s.rotation.z = (i / 8) * Math.PI; w.add(s); }
    w.position.set(x, 0.37, 0);
    w.name = "wheel";
    return w;
  };
  g.add(wheel(-0.55), wheel(0.55));
  const V = (x: number, y: number) => new THREE.Vector3(x, y, 0);
  const rear = V(-0.55, 0.37), front = V(0.55, 0.37), bb = V(-0.05, 0.36), seat = V(-0.18, 0.95), head = V(0.42, 0.98);
  [[rear, bb], [rear, seat], [bb, seat], [seat, head], [bb, head], [head, front]].forEach(([a, b]) => g.add(tube(a, b, 0.024, frame)));
  g.add(tube(seat, V(-0.21, 1.02), 0.016, steel));
  const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.05, 0.12), dark); saddle.position.set(-0.22, 1.05, 0); g.add(saddle);
  g.add(tube(head, V(0.38, 1.12), 0.016, steel));
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.5, 8), steel); bar.rotation.x = Math.PI / 2; bar.position.set(0.38, 1.12, 0); g.add(bar);
  const basket = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, 0.26), new THREE.MeshStandardMaterial({ color: TEAL, roughness: 0.5 })); basket.position.set(0.56, 0.98, 0); g.add(basket);
  g.traverse((o) => { (o as THREE.Mesh).castShadow = true; });
  return g;
}

function makePoint(bikes: number) {
  const g = new THREE.Group();
  const pad = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.06, 1.9), new THREE.MeshStandardMaterial({ color: 0xe6edf3, roughness: 0.9 }));
  pad.position.y = 0.03; pad.receiveShadow = true; g.add(pad);
  const edge = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.065, 0.12), new THREE.MeshStandardMaterial({ color: TEAL, roughness: 0.5 }));
  edge.position.set(0, 0.035, 0.9); g.add(edge);
  const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.9, 0.16), new THREE.MeshStandardMaterial({ color: NAVY, roughness: 0.4 }));
  post.position.set(-1.45, 0.95, -0.7); g.add(post);
  const sign = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.5, 0.5), new THREE.MeshStandardMaterial({ color: TEAL, emissive: TEAL, emissiveIntensity: 0.25 }));
  sign.position.set(-1.45, 1.75, -0.7); g.add(sign);
  for (let i = 0; i < bikes; i++) {
    const b = makeBike(NAVY); b.rotation.y = Math.PI / 2; b.position.set(-0.6 + i * 0.75, 0.06, 0); g.add(b);
  }
  return g;
}

async function glb(path: string, size: number) {
  const url = await asset(path);
  if (!url) return null;
  try {
    const g = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(url);
    const o = g.scene, box = new THREE.Box3().setFromObject(o), s = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
    const k = size / Math.max(s.x, s.z);
    o.scale.setScalar(k); o.position.set(-c.x * k, -box.min.y * k, -c.z * k);
    o.traverse((m) => { (m as THREE.Mesh).castShadow = true; });
    const h = new THREE.Group(); h.add(o); return h;
  } catch { return null; }
}

export function createBikeScene(canvas: HTMLCanvasElement): BikeScene {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
  renderer.setPixelRatio(dpr);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene();
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.6;
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
  const sun = new THREE.DirectionalLight(0xffffff, 2.2);
  sun.position.set(3, 6, 4); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6 });
  scene.add(sun, new THREE.HemisphereLight(0xffffff, 0xb8c4d0, 0.8));
  const ground = new THREE.Mesh(new THREE.CircleGeometry(9, 64), new THREE.ShadowMaterial({ opacity: 0.16 }));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);

  // Step 0: one bike
  const hero = new THREE.Group(); scene.add(hero);
  const heroBike = makeBike(NAVY); heroBike.scale.setScalar(1.6); hero.add(heroBike);
  // Step 1: a point with 3 bikes, an owner's (amber) bike rolls in
  const pointA = makePoint(3); scene.add(pointA);
  const owner = makeBike(AMBER); owner.rotation.y = Math.PI / 2; scene.add(owner);
  // Step 2: a second point; one bike hops from A (full) to B (empty)
  const pointB = makePoint(0); scene.add(pointB);
  const mover = makeBike(SKY); mover.rotation.y = 0; scene.add(mover);
  const arc = new THREE.Mesh(new THREE.TorusGeometry(2.6, 0.025, 8, 96, Math.PI), new THREE.MeshBasicMaterial({ color: TEAL, transparent: true, opacity: 0 }));
  arc.position.set(0, 0.05, 0.4); scene.add(arc);

  glb("models/bike.glb", 1.8).then((m) => { if (m && !disposed) { hero.remove(heroBike); m.scale.multiplyScalar(1.6); hero.add(m); } });
  glb("models/bike_point.glb", 3.0).then((m) => { if (m && !disposed) { pointA.clear(); pointA.add(m); } });

  let step = 0, s = 0, active = true, disposed = false, raf = 0, last = performance.now(), time = 0;
  const still = reducedMotion();
  const hopPos = new THREE.Vector3();
  let w = 1, h = 1;
  const resize = () => { w = canvas.clientWidth || 1; h = canvas.clientHeight || 1; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); };
  const ro = new ResizeObserver(resize); ro.observe(canvas); resize();

  const frame = (now: number) => {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (!active) return;
    time += still ? 0 : dt;
    s += (step - s) * (still ? 1 : 1 - Math.exp(-dt * 4));
    const a0 = 1 - smooth(0.2, 0.8, s), a1 = smooth(0.3, 0.9, s), a2 = smooth(1.3, 1.9, s);
    // Bike: spins slowly, shrinks away as the point arrives.
    hero.visible = a0 > 0.01; hero.scale.setScalar(Math.max(0.001, a0)); hero.rotation.y = time * 0.35 + 0.6;
    hero.traverse((o) => { if (o.name === "wheel") o.rotation.z = -time * 2; });
    // Point A moves left in step 2 to make room for B.
    pointA.visible = a1 > 0.01; pointA.scale.setScalar(Math.max(0.001, a1));
    pointA.position.set(lerp(0, -2.6, a2), 0, 0);
    const roll = smooth(0.6, 1.0, s) * (1 - a2);
    owner.visible = roll > 0.01; owner.position.set(lerp(5, 1.85, roll), 0.06, 0.15);
    pointB.visible = a2 > 0.01; pointB.scale.setScalar(Math.max(0.001, a2)); pointB.position.set(2.6, 0, 0);
    // The rebalancing hop loops every 3.2 s.
    const cyc = still ? 0.5 : (time % 3.2) / 3.2, k = smooth(0.1, 0.8, cyc);
    mover.visible = a2 > 0.5;
    hopPos.set(lerp(-2.0, 2.3, k), 0.06 + Math.sin(Math.PI * k) * 1.4, 0.45);
    mover.position.copy(hopPos);
    (arc.material as THREE.MeshBasicMaterial).opacity = a2 * 0.6;
    // Camera: closer on the single bike, wider for two points.
    const dist = lerp(lerp(5.2, 6.6, a1), 9.2, a2) * (camera.aspect < 0.9 ? 1.35 : 1);
    camera.position.set(dist * 0.55, dist * 0.42, dist * 0.78);
    camera.lookAt(0, lerp(0.9, 0.6, a1), 0);
    renderer.render(scene, camera);
  };
  raf = requestAnimationFrame(frame);

  return {
    setStep: (x) => { step = x; },
    setActive: (a) => { if (a && !active) last = performance.now(); active = a; },
    hop: () => {
      const v = hopPos.clone().add(new THREE.Vector3(0, 1.4, 0)).project(camera);
      return { x: (v.x * 0.5 + 0.5) * w, y: (-v.y * 0.5 + 0.5) * h, a: mover.visible ? smooth(0.15, 0.4, ((time % 3.2) / 3.2)) * (1 - smooth(0.75, 0.95, (time % 3.2) / 3.2)) : 0 };
    },
    dispose: () => {
      disposed = true; cancelAnimationFrame(raf); ro.disconnect();
      scene.traverse((o) => { const m = o as THREE.Mesh; m.geometry?.dispose(); (Array.isArray(m.material) ? m.material : m.material ? [m.material] : []).forEach((x) => x.dispose()); });
      pm.dispose(); renderer.dispose();
    },
  };
}
