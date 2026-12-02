// The globe behind the opening of the RAILHOP story. Engine pieces come from the almatafi orbit
// scene (lit Earth from NASA Blue Marble / Black Marble, cloud and atmosphere shells, stars,
// keyframe blending, DPR caps, async precompile, half-res bloom). New here: three data
// satellites (buildings, heat, streets) with labels, and the real East Nile Monorail track
// drawn on the globe with its 22 stations.

import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { Line2 } from "three/addons/lines/Line2.js";
import { LineMaterial } from "three/addons/lines/LineMaterial.js";
import { LineGeometry } from "three/addons/lines/LineGeometry.js";
import { lerp, llToVec, smooth, sunVec } from "./geo3";
import * as S from "./shaders";
import { reducedMotion } from "../motion";

export type GlobeScene = {
  /** Story position: an index into the keyframes (fractions blend between them). */
  setProgress: (p: number) => void;
  setActive: (active: boolean) => void;
  /** Resolves once the globe has drawn its first textured frame. */
  ready: Promise<void>;
  dispose: () => void;
};

type Cam = { pos: THREE.Vector3; target: THREE.Vector3; up: THREE.Vector3; offX: number; offY: number };
type Look = Cam & { satScale: number; labels: number; line: number; beacon: number; stars: number };

type Sat = {
  rig: THREE.Group; model: THREE.Object3D | null;
  node: number; inc: number; alt: number; u0: number; speed: number;
  u: number; pos: THREE.Vector3; vel: THREE.Vector3; up: THREE.Vector3; side: THREE.Vector3;
  trail: THREE.Line; label: HTMLElement | null;
};

const DEG = Math.PI / 180;
const CAIRO = { lat: 30.035, lon: 31.53 }; // middle of the East Nile Monorail
const TEAL = new THREE.Color("#16B8A6"), SKY = new THREE.Color("#4C85E8"), AMBER = new THREE.Color("#F3AC4D");

export function createGlobeScene(canvas: HTMLCanvasElement, labels: HTMLElement[]): GlobeScene {
  const small = Math.min(window.innerWidth, window.innerHeight) < 700;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: "high-performance" });
  let dpr = Math.min(window.devicePixelRatio || 1, small ? 1.5 : 1.6);
  renderer.setPixelRatio(dpr);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.setClearColor(0x050a12, 1);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.005, 200);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.35;

  // Sun: December (subsolar −22°). Its longitude moves per keyframe so Cairo ends at dusk.
  const SUN_LON = [-6, -14, -30, -40];
  const sun = sunVec(-22, SUN_LON[0]);
  const light = new THREE.DirectionalLight(0xfff4e6, 1.8);
  light.position.copy(sun).multiplyScalar(10);
  scene.add(light, new THREE.HemisphereLight(0x6a8fbf, 0x101820, 0.4));

  // ---- Earth -------------------------------------------------------------------------------
  const ua = navigator.userAgent, ver = (re: RegExp, none: number) => +(ua.match(re)?.[1] ?? none);
  const bitmaps = typeof createImageBitmap === "function" && !(/^((?!chrome|android).)*safari/i.test(ua) && ver(/Version\/(\d+)/, 0) < 17)
    && ver(/Firefox\/(\d+)/, 99) >= 98;
  const loader = bitmaps ? new THREE.ImageBitmapLoader().setOptions({ imageOrientation: "flipY", premultiplyAlpha: "none" }) : new THREE.ImageLoader();
  const loads: Promise<void>[] = [];
  const tex = (url: string, srgb: boolean, wrap = true) => {
    const t = new THREE.Texture();
    t.flipY = !bitmaps;
    t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    if (wrap) t.wrapS = THREE.RepeatWrapping;
    loads.push(new Promise((done) => loader.load(url, (img: ImageBitmap | HTMLImageElement) => {
      if (!disposed) { t.image = img; t.needsUpdate = true; renderer.initTexture(t); } else (img as Partial<ImageBitmap>).close?.();
      done();
    }, undefined, () => done())));
    return t;
  };

  let resolveReady!: () => void;
  const ready = new Promise<void>((r) => { resolveReady = r; });
  const day = tex("/globe/earth-day-4k.jpg", true, false);
  const night = tex("/globe/earth-night-4k.jpg", false);
  const water = tex("/globe/earth-water.png", false);
  const clouds = tex("/globe/earth-clouds-4k.jpg", false);
  let dayLoaded = false;

  const earthU = {
    uDay: { value: day }, uNight: { value: night }, uClouds: { value: clouds }, uWater: { value: water },
    uSun: { value: sun }, uCloudShift: { value: 0 }, uRim: { value: 1 },
  };
  const earth = new THREE.Mesh(new THREE.SphereGeometry(1, 192, 128),
    new THREE.ShaderMaterial({ uniforms: earthU, vertexShader: S.earthVert, fragmentShader: S.earthFrag }));
  scene.add(earth);

  const cloudU = { uClouds: { value: clouds }, uSun: { value: sun }, uCloudShift: { value: 0 }, uOpacity: { value: 0.85 } };
  const cloudMesh = new THREE.Mesh(new THREE.SphereGeometry(1.007, 160, 110),
    new THREE.ShaderMaterial({ uniforms: cloudU, vertexShader: S.earthVert, fragmentShader: S.cloudFrag, transparent: true, depthWrite: false }));
  cloudMesh.renderOrder = 1;
  scene.add(cloudMesh);

  const atmoU = { uSun: { value: sun }, uStrength: { value: 1.25 } };
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(1.1, 128, 96),
    new THREE.ShaderMaterial({ uniforms: atmoU, vertexShader: S.atmoVert, fragmentShader: S.atmoFrag, side: THREE.BackSide,
      blending: THREE.AdditiveBlending, transparent: true, depthWrite: false })));

  // ---- Stars -------------------------------------------------------------------------------
  const starU = { uTime: { value: 0 }, uPx: { value: dpr }, uOpacity: { value: 1 } };
  {
    const n = 4200, pos = new Float32Array(n * 3), size = new Float32Array(n), seed = new Float32Array(n);
    const v = new THREE.Vector3();
    for (let i = 0; i < n; i++) {
      v.set(Math.random() * 2 - 1, Math.random() * 2 - 1, Math.random() * 2 - 1).normalize().multiplyScalar(80);
      pos.set([v.x, v.y, v.z], i * 3);
      size[i] = Math.random() < 0.06 ? 3.2 + Math.random() * 2 : 1.2 + Math.random() * 1.4;
      seed[i] = Math.random();
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("aSize", new THREE.BufferAttribute(size, 1));
    g.setAttribute("aSeed", new THREE.BufferAttribute(seed, 1));
    scene.add(new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: starU, vertexShader: S.starVert, fragmentShader: S.starFrag,
      blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })));
  }

  // ---- The monorail on the globe -----------------------------------------------------------
  // The real OSM track (monorail_east.geojson) as a glowing tube with a pulse running along it,
  // its 22 stops as dots, and a beacon over Cairo for the zoom from orbit.
  // Screen-space lines, so the 54 km track stays a crisp 3 px stroke from 2,500 km up to 400 km.
  const lineMat = new LineMaterial({ color: TEAL.clone().multiplyScalar(1.15), linewidth: 3.5, transparent: true, opacity: 0, depthWrite: false });
  const glowMat = new LineMaterial({ color: TEAL.clone().multiplyScalar(0.8), linewidth: 9, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
  const dot = glowTexture();
  const stopMat = new THREE.PointsMaterial({ size: 9, sizeAttenuation: false, map: dot, color: 0xffffff, transparent: true, opacity: 0, depthWrite: false });
  const trainMat = new THREE.PointsMaterial({ size: 16, sizeAttenuation: false, map: dot, color: AMBER.clone().multiplyScalar(1.4), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
  let stops: THREE.Points | null = null, curve: THREE.CatmullRomCurve3 | null = null;
  const trainGeo = new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(new Float32Array(3), 3));
  const train = new THREE.Points(trainGeo, trainMat);
  train.frustumCulled = false; train.renderOrder = 6; scene.add(train);
  const beaconMat = new THREE.ShaderMaterial({
    uniforms: { uOpacity: { value: 0 }, uColor: { value: TEAL.clone().multiplyScalar(1.6) } },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: /* glsl */ `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `uniform float uOpacity; uniform vec3 uColor; varying vec2 vUv;
      void main() { float a = pow(1.0 - vUv.y, 1.6) * smoothstep(0.0, 0.25, 1.0 - abs(vUv.x - 0.5) * 2.0); gl_FragColor = vec4(uColor * a * uOpacity, 1.0); }`,
  });
  const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.0018, 0.0006, 0.16, 24, 1, true), beaconMat);
  {
    const base = llToVec(CAIRO.lat, CAIRO.lon, 1);
    beacon.position.copy(base).multiplyScalar(1 + 0.08);
    beacon.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), base.clone().normalize());
    beacon.renderOrder = 4;
    scene.add(beacon);
  }
  fetch("/data/monorail_east.geojson").then((r) => r.json()).then((fc) => {
    if (disposed) return;
    const f = fc.features[0];
    const coords: [number, number][] = f.geometry.coordinates;
    const pts = coords.map(([lon, lat]) => llToVec(lat, lon, 1.0003));
    curve = new THREE.CatmullRomCurve3(pts);
    const flat: number[] = [];
    curve.getSpacedPoints(500).forEach((v) => flat.push(v.x, v.y, v.z));
    const g = new LineGeometry(); g.setPositions(flat);
    const glow = new Line2(g, glowMat), line = new Line2(g, lineMat);
    glow.renderOrder = 3; line.renderOrder = 4;
    scene.add(glow, line);
    const total = f.properties.length_m as number;
    const list = f.properties.stops as { m: number }[];
    const sp = new Float32Array(list.length * 3);
    list.forEach((s, i) => { const v = curve!.getPointAt(Math.min(1, s.m / total)); sp.set([v.x, v.y, v.z], i * 3); });
    stops = new THREE.Points(new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(sp, 3)), stopMat);
    stops.renderOrder = 5;
    scene.add(stops);
  }).catch(() => { /* the globe still works without the track */ });

  // ---- Data satellites ---------------------------------------------------------------------
  // Stand-ins for the three data feeds (buildings, heat, streets). The NASA models (Aqua,
  // Suomi NPP, from NASA 3D Resources) fly sun-synchronous-like polar and inclined orbits.
  const sats: Sat[] = [
    makeSat(-8, 98, 700, 0.9, 0.05, TEAL, labels[0]),
    makeSat(62, 64, 820, -0.5, 0.042, AMBER, labels[1]),
    makeSat(20, 32, 760, 2.4, 0.036, SKY, labels[2]),
  ];
  const gltf = new GLTFLoader();
  gltf.setMeshoptDecoder(MeshoptDecoder);
  const MODELS: [string, (o: THREE.Object3D) => void][] = [
    ["/models/aqua.glb", (o) => { o.rotation.set(0, Math.PI / 2, 0); }],
    ["/models/snpp.glb", (o) => { o.rotation.set(0, 0, 0); }],
    ["/models/aqua.glb", (o) => { o.rotation.set(0, Math.PI / 2, 0); }],
  ];
  MODELS.forEach(([url, orient], i) => {
    gltf.load(url, (g) => {
      if (disposed) return;
      const o = g.scene;
      const box = new THREE.Box3().setFromObject(o);
      const c = box.getCenter(new THREE.Vector3()), s = box.getSize(new THREE.Vector3());
      o.position.sub(c);
      const holder = new THREE.Group();
      holder.add(o);
      holder.scale.setScalar(1 / Math.max(s.x, s.y, s.z));
      orient(holder);
      o.traverse((m) => {
        const mesh = m as THREE.Mesh;
        if (!mesh.isMesh) return;
        (Array.isArray(mesh.material) ? mesh.material : [mesh.material]).forEach((mat) => {
          const sm = mat as THREE.MeshStandardMaterial; if ("envMapIntensity" in sm) sm.envMapIntensity = 0.5;
          Object.values(mat).forEach((v) => (v as THREE.Texture | null)?.isTexture && renderer.initTexture(v));
        });
      });
      precompile(holder).then(() => { if (disposed) return; sats[i].rig.add(holder); sats[i].model = holder; });
    }, undefined, () => { /* no model: the trail and label still show */ });
  });

  function makeSat(nodeLon: number, incDeg: number, altKm: number, u0: number, speed: number, color: THREE.Color, label: HTMLElement | undefined): Sat {
    const rig = new THREE.Group();
    scene.add(rig);
    const TN = 160;
    const trailGeo = new THREE.BufferGeometry();
    trailGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(TN * 3), 3));
    const col = new Float32Array(TN * 3);
    for (let i = 0; i < TN; i++) { const a = Math.pow(i / (TN - 1), 2.2) * 1.1; col.set([color.r * a, color.g * a, color.b * a], i * 3); }
    trailGeo.setAttribute("color", new THREE.BufferAttribute(col, 3));
    const trail = new THREE.Line(trailGeo, new THREE.LineBasicMaterial({ vertexColors: true, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }));
    trail.frustumCulled = false;
    scene.add(trail);
    return {
      rig, model: null, node: nodeLon, inc: incDeg * DEG, alt: altKm / 6371, u0, speed,
      u: 0, pos: new THREE.Vector3(), vel: new THREE.Vector3(), up: new THREE.Vector3(), side: new THREE.Vector3(), trail, label: label ?? null,
    };
  }

  const tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3(), q = new THREE.Vector3();
  function orbitPoint(s: Sat, u: number, out: THREE.Vector3, vel?: THREE.Vector3) {
    const n = llToVec(0, s.node, 1, tmpA);
    const e = llToVec(0, s.node + 90, 1, tmpB);
    const ci = Math.cos(s.inc), si = Math.sin(s.inc);
    const mx = e.x * ci, my = si, mz = e.z * ci;
    const cu = Math.cos(u), su = Math.sin(u);
    out.set(n.x * cu + mx * su, n.y * cu + my * su, n.z * cu + mz * su).multiplyScalar(1 + s.alt);
    if (vel) vel.set(-n.x * su + mx * cu, -n.y * su + my * cu, -n.z * su + mz * cu).normalize();
    return out;
  }

  const basis = new THREE.Matrix4(), proj = new THREE.Vector3(), toCam = new THREE.Vector3();
  function placeSat(s: Sat, scale: number, labelOpacity: number) {
    orbitPoint(s, s.u, s.pos, s.vel);
    s.up.copy(s.pos).normalize();
    s.side.crossVectors(s.vel, s.up).normalize();
    s.rig.position.copy(s.pos);
    basis.makeBasis(s.vel, s.up, s.side);
    s.rig.quaternion.setFromRotationMatrix(basis);
    s.rig.scale.setScalar(Math.max(scale, 1e-4));
    s.rig.visible = scale > 0.0005;
    const tp = s.trail.geometry.getAttribute("position") as THREE.BufferAttribute;
    const TN = tp.count;
    for (let i = 0; i < TN; i++) { orbitPoint(s, s.u - 1.3 * (1 - i / (TN - 1)), q); tp.setXYZ(i, q.x, q.y, q.z); }
    tp.needsUpdate = true;
    (s.trail.material as THREE.LineBasicMaterial).opacity = Math.min(1, scale * 25);
    s.trail.visible = scale > 0.0005;
    if (s.label) {
      // Hidden behind the Earth: the ray from the camera to the satellite crosses the sphere.
      toCam.copy(camera.position).sub(s.pos);
      const d = toCam.length(); toCam.divideScalar(d);
      const b = s.pos.dot(toCam), c = s.pos.lengthSq() - 1;
      const hidden = b < 0 && b * b - c > 0;
      proj.copy(s.pos).project(camera);
      const x = (proj.x * 0.5 + 0.5) * cw, y = (-proj.y * 0.5 + 0.5) * ch;
      const a = hidden || proj.z > 1 ? 0 : labelOpacity;
      s.label.style.opacity = a.toFixed(2);
      if (a > 0) s.label.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
    }
  }

  // ---- Camera keyframes --------------------------------------------------------------------
  const Y = new THREE.Vector3(0, 1, 0);
  let aspect = 1;
  const drag = { lat: 0, lon: 0, vlat: 0, vlon: 0, mx: 0, my: 0 };

  // Text sits left in English and right in Arabic: the globe takes the other side.
  const side = () => (document.documentElement.dir === "rtl" ? -1 : 1);
  function globe(lat: number, lon: number, dist: number, offX: number, offY = 0): Cam {
    // Phones: the text sits on top, so the globe moves into the lower half and pulls back to fit the width.
    const portrait = aspect < 0.9;
    const d = portrait ? dist * Math.min(1.6, 0.9 / aspect) : dist;
    return { pos: llToVec(lat, lon, d), target: new THREE.Vector3(), up: Y.clone(), offX: portrait ? 0 : offX * side(), offY: portrait ? (offY || 0.22) : offY };
  }
  function above(lat: number, lon: number, alt: number, tiltDeg: number, offX: number): Cam {
    // From above a place and to its south, tilted `tilt` from straight down, looking at it.
    const portrait = aspect < 0.9;
    const a = portrait ? alt * Math.min(1.9, 1.05 / aspect) : alt;
    const target = llToVec(lat, lon, 1);
    const pos = llToVec(lat - (a * 57.3) * Math.tan(tiltDeg * DEG), lon, 1 + a);
    return { pos, target, up: target.clone().normalize(), offX: portrait ? 0 : offX * side(), offY: portrait ? 0.16 : 0 };
  }
  const keys: ((p: number) => Look)[] = [
    () => ({ ...globe(16, 18, 5.2, 0.2), satScale: 0.1, labels: 1, line: 0, beacon: 0, stars: 1 }),
    () => ({ ...globe(26, 31, 3.2, 0.17, 0.02), satScale: 0.045, labels: 0, line: 0.6, beacon: 1, stars: 1 }),
    () => ({ ...above(CAIRO.lat, CAIRO.lon, 0.4, 14, 0.16), satScale: 0.0, labels: 0, line: 1, beacon: 0, stars: 0.6 }),
    () => ({ ...above(CAIRO.lat, CAIRO.lon, 0.03, 38, 0.17), satScale: 0.0, labels: 0, line: 1, beacon: 0, stars: 0.2 }),
  ];

  // ---- Post --------------------------------------------------------------------------------
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.6, 0.5, 0.88);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  function precompile(o: THREE.Object3D, into = scene) {
    renderer.setRenderTarget(composer.readBuffer);
    const done = renderer.compileAsync(o, camera, into);
    renderer.setRenderTarget(null);
    return done;
  }
  Promise.all(loads).then(async () => {
    if (disposed || !day.image) return;
    const quad = new THREE.PlaneGeometry(), post = new THREE.Scene();
    [bloom.materialHighPassFilter, ...bloom.separableBlurMaterials, bloom.compositeMaterial, bloom.blendMaterial]
      .forEach((m) => post.add(new THREE.Mesh(quad, m)));
    await Promise.all([precompile(scene), precompile(post, post)]);
    quad.dispose();
    dayLoaded = true;
  });

  let cw = 1, ch = 1;
  function resize() {
    const w = canvas.clientWidth || window.innerWidth, h = canvas.clientHeight || window.innerHeight;
    cw = w; ch = h;
    aspect = w / h;
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    composer.setPixelRatio(dpr);
    composer.setSize(w, h);
    bloom.resolution.set(w / 2, h / 2);
    camera.aspect = aspect;
    starU.uPx.value = dpr;
    lineMat.resolution.set(w, h); glowMat.resolution.set(w, h);
  }
  const ro = new ResizeObserver(resize);
  ro.observe(canvas);
  resize();

  // ---- Input (hero only): drag to spin --------------------------------------------------------
  let dragging = false, lastX = 0, lastY = 0;
  const onDown = (e: PointerEvent) => { if (target < 0.6) { dragging = true; lastX = e.clientX; lastY = e.clientY; } };
  const onMove = (e: PointerEvent) => {
    drag.mx = (e.clientX / window.innerWidth) * 2 - 1; drag.my = (e.clientY / window.innerHeight) * 2 - 1;
    if (!dragging) return;
    drag.vlon = -(e.clientX - lastX) * 0.22; drag.vlat = (e.clientY - lastY) * 0.12;
    drag.lon += drag.vlon; drag.lat = Math.max(-40, Math.min(40, drag.lat + drag.vlat));
    lastX = e.clientX; lastY = e.clientY;
  };
  const onUp = () => { dragging = false; };
  canvas.addEventListener("pointerdown", onDown);
  window.addEventListener("pointermove", onMove, { passive: true });
  window.addEventListener("pointerup", onUp);

  // ---- Loop --------------------------------------------------------------------------------
  let target = 0, p = 0, active = true, disposed = false, raf = 0, last = performance.now(), time = 0;
  let intro = 0, firstDrawn = false, slowFrames = 0;
  const cam: Cam = { pos: new THREE.Vector3(0, 0, 8), target: new THREE.Vector3(), up: Y.clone(), offX: 0, offY: 0 };
  const heroOff = new THREE.Vector3(), heroDir = new THREE.Vector3(), heroQ = new THREE.Quaternion();
  const still = reducedMotion();

  function blend(x: number): Look {
    const i = Math.max(0, Math.min(keys.length - 1, Math.floor(x)));
    const j = Math.min(keys.length - 1, i + 1);
    const t = smooth(0, 1, x - i);
    const a = keys[i](x), b = keys[j](x);
    return {
      pos: a.pos.lerp(b.pos, t), target: a.target.lerp(b.target, t), up: a.up.lerp(b.up, t).normalize(),
      offX: lerp(a.offX, b.offX, t), offY: lerp(a.offY, b.offY, t), satScale: lerp(a.satScale, b.satScale, t),
      labels: lerp(a.labels, b.labels, t), line: lerp(a.line, b.line, t), beacon: lerp(a.beacon, b.beacon, t), stars: lerp(a.stars, b.stars, t),
    };
  }

  function frame(now: number) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;
    if (!active) return;
    time += still ? 0 : dt;
    if (dayLoaded) intro = still ? 1 : Math.min(1, intro + dt / 2.4);

    p += (target - p) * (1 - Math.exp(-dt * 7));

    sats.forEach((s) => { s.u = s.u0 + time * s.speed + p * 0.15; });

    if (!dragging) { drag.lon += drag.vlon; drag.vlon *= 0.93; drag.vlat *= 0.9; }
    // Slow idle spin in the hero.
    if (!still) drag.lon += dt * 1.2 * (1 - smooth(0.05, 0.5, p));
    const heroW = 1 - smooth(0.15, 0.8, p);
    const look = blend(p);
    if (heroW > 0.001) {
      const off = llToVec(drag.lat * heroW + drag.my * 2 * heroW, 0, 1, heroOff);
      const r = look.pos.length();
      const dir = heroDir.copy(look.pos).normalize();
      dir.applyQuaternion(heroQ.setFromAxisAngle(Y, (drag.lon - drag.mx * 2) * heroW * DEG));
      dir.y += off.y * 0.5; dir.normalize();
      look.pos.copy(dir.multiplyScalar(r));
    }
    const e = 1 - Math.pow(1 - intro, 3);
    look.pos.multiplyScalar(lerp(2.2, 1, e));

    const k = 1 - Math.exp(-dt * 9);
    const snap = firstDrawn && !still ? k : 1;
    cam.pos.lerp(look.pos, snap);
    cam.target.lerp(look.target, snap);
    cam.up.lerp(look.up, snap).normalize();
    cam.offX = lerp(cam.offX, look.offX, snap);
    cam.offY = lerp(cam.offY, look.offY, snap);
    camera.position.copy(cam.pos);
    camera.up.copy(cam.up);
    camera.lookAt(cam.target);
    camera.setViewOffset(cw, ch, -cam.offX * cw, -cam.offY * ch, cw, ch);
    camera.near = Math.max(0.0015, (cam.pos.length() - 1) * 0.2);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();

    const si = Math.max(0, Math.min(SUN_LON.length - 1, Math.floor(p)));
    sunVec(-22, lerp(SUN_LON[si], SUN_LON[Math.min(SUN_LON.length - 1, si + 1)], smooth(0, 1, p - si)), sun);
    light.position.copy(sun).multiplyScalar(10);
    const alt = cam.pos.length() - 1;
    earthU.uRim.value = smooth(0.12, 1.4, alt);
    earthU.uCloudShift.value = cloudU.uCloudShift.value = time * 0.0009;
    cloudU.uOpacity.value = lerp(0.85, 0.0, smooth(0.5, 0.06, alt));
    starU.uTime.value = time; starU.uOpacity.value = look.stars;
    lineMat.opacity = look.line; glowMat.opacity = look.line * 0.22;
    stopMat.opacity = smooth(0.4, 1, look.line);
    if (curve) {
      const tp = trainGeo.getAttribute("position") as THREE.BufferAttribute, v = curve.getPointAt((time * 0.05) % 1);
      tp.setXYZ(0, v.x, v.y, v.z); tp.needsUpdate = true;
    }
    trainMat.opacity = smooth(0.5, 1, look.line);
    beaconMat.uniforms.uOpacity.value = look.beacon * (0.75 + 0.25 * Math.sin(time * 2.4));
    beacon.visible = look.beacon > 0.01;
    renderer.toneMappingExposure = lerp(0.0, 1.0, Math.min(1, intro * 1.6));
    sats.forEach((s) => placeSat(s, look.satScale * (s.model ? 1 : 0), look.labels * Math.min(1, intro * 1.4)));

    if (!dayLoaded) return;
    composer.render(dt);
    if (!firstDrawn) { firstDrawn = true; resolveReady(); }

    if (dt > 0.028) slowFrames++; else slowFrames = Math.max(0, slowFrames - 1);
    if (slowFrames > 30 && dpr > 1) { dpr = 1; slowFrames = 0; resize(); }
  }
  raf = requestAnimationFrame(frame);
  if (process.env.NODE_ENV !== "production") (window as unknown as Record<string, unknown>).__globe = { sats, camera, scene };

  return {
    setProgress: (x) => { target = x; if (still) p = x; },
    setActive: (a) => { if (a && !active) last = performance.now(); active = a; },
    ready,
    dispose: () => {
      disposed = true;
      cancelAnimationFrame(raf);
      loader.abort();
      ro.disconnect();
      canvas.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      scene.traverse((o) => {
        const m = o as THREE.Mesh;
        m.geometry?.dispose();
        const mats = m.material ? (Array.isArray(m.material) ? m.material : [m.material]) : [];
        mats.forEach((mat) => {
          Object.values((mat as THREE.ShaderMaterial).uniforms ?? {}).forEach((u) => (u.value as THREE.Texture)?.isTexture && (u.value as THREE.Texture).dispose());
          mat.dispose();
        });
      });
      [day, clouds, night, water].forEach((t) => (t.image as Partial<ImageBitmap> | null)?.close?.());
      pmrem.dispose();
      composer.dispose();
      renderer.dispose();
    },
  };
}

/** A soft round dot (white core, fading edge) for the station and train sprites. */
function glowTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d")!;
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, "rgba(255,255,255,1)");
  grad.addColorStop(0.35, "rgba(255,255,255,0.9)");
  grad.addColorStop(0.55, "rgba(255,255,255,0.25)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
