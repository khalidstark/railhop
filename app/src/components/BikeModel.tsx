import { useEffect, useRef, useState } from 'react';
import { assetUrl, availableAssets } from '../lib/assets';

function BikeSvg() {
  return (
    <svg viewBox="0 0 120 90" className="h-full w-full" aria-hidden="true">
      <ellipse cx="60" cy="80" rx="48" ry="5" fill="#102A43" opacity=".08" />
      <circle cx="30" cy="58" r="20" stroke="#102A43" strokeWidth="5" fill="none" />
      <circle cx="90" cy="58" r="20" stroke="#102A43" strokeWidth="5" fill="none" />
      <path d="M30 58 L50 30 H78 L90 58 M50 30 L60 58 L78 30 M46 22 H58 M78 30 L74 18 H86" stroke="#16B8A6" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <circle cx="60" cy="58" r="4" fill="#102A43" />
    </svg>
  );
}

/** Pedal bike preview: the Higgsfield GLB when available (assets/models/bike.glb), an SVG otherwise. */
export function BikeModel({ className = '' }: { className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [mode, setMode] = useState<'svg' | '3d'>('svg');

  useEffect(() => {
    let disposed = false;
    let cleanup: (() => void) | undefined;
    (async () => {
      const set = await availableAssets();
      if (!set.has('models/bike.glb') || disposed || !ref.current) return;
      try {
        const THREE = await import('three');
        const { GLTFLoader } = await import('three/examples/jsm/loaders/GLTFLoader.js');
        const { MeshoptDecoder } = await import('three/examples/jsm/libs/meshopt_decoder.module.js');
        if (disposed || !ref.current) return;
        const el = ref.current;
        const w = el.clientWidth || 112;
        const h = el.clientHeight || 96;
        const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
        renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
        renderer.setSize(w, h);
        renderer.outputColorSpace = THREE.SRGBColorSpace;
        const scene = new THREE.Scene();
        const cam = new THREE.PerspectiveCamera(30, w / h, 0.1, 50);
        cam.position.set(0, 0.9, 4.2);
        cam.lookAt(0, 0.6, 0);
        scene.add(new THREE.HemisphereLight(0xffffff, 0xb0c4d4, 2.2));
        const dir = new THREE.DirectionalLight(0xffffff, 1.6);
        dir.position.set(2, 4, 3);
        scene.add(dir);
        const loader = new GLTFLoader();
        loader.setMeshoptDecoder(MeshoptDecoder);
        const gltf = await loader.loadAsync(assetUrl('models/bike.glb'));
        if (disposed) {
          renderer.dispose();
          return;
        }
        const obj = gltf.scene;
        // scale to a real bike length (~1.8 m) and centre it
        const box = new THREE.Box3().setFromObject(obj);
        const size = box.getSize(new THREE.Vector3());
        const s = 1.8 / Math.max(size.x, size.z, 0.001);
        obj.scale.setScalar(s);
        const box2 = new THREE.Box3().setFromObject(obj);
        const c = box2.getCenter(new THREE.Vector3());
        obj.position.sub(new THREE.Vector3(c.x, box2.min.y, c.z));
        const pivot = new THREE.Group();
        pivot.add(obj);
        scene.add(pivot);
        el.appendChild(renderer.domElement);
        setMode('3d');
        const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        let raf = 0;
        const t0 = performance.now();
        const loop = () => {
          pivot.rotation.y = reduced ? 0.6 : 0.6 + ((performance.now() - t0) / 1000) * 0.5;
          renderer.render(scene, cam);
          if (!reduced) raf = requestAnimationFrame(loop);
        };
        loop();
        cleanup = () => {
          cancelAnimationFrame(raf);
          renderer.dispose();
          renderer.domElement.remove();
        };
      } catch {
        setMode('svg');
      }
    })();
    return () => {
      disposed = true;
      cleanup?.();
    };
  }, []);

  return (
    <div ref={ref} className={`relative ${className}`} aria-label="Pedal bike" role="img">
      {mode === 'svg' && <BikeSvg />}
    </div>
  );
}
