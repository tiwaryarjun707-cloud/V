import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Crown } from 'lucide-react';

interface RoyalCrown3DProps {
  variant?: 'gold' | 'platinum';
  sizeClass?: string;
}

function isSoftwareWebGl(): boolean {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') || probe.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export function RoyalCrown3D({ variant = 'gold', sizeClass = 'w-full h-56' }: RoyalCrown3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [fallback, setFallback] = useState(false);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = isSoftwareWebGl();
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setFallback(true);
      return;
    }

    const w = container.clientWidth || 260;
    const h = container.clientHeight || 220;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.2;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h);
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(38, w / Math.max(h, 1), 0.1, 50);
    camera.position.set(0, 1.3, 4.4);
    camera.lookAt(0, 0.25, 0);

    scene.add(new THREE.HemisphereLight(0xfffbeb, 0x3f3421, 1.0));
    const key = new THREE.DirectionalLight(0xfff3c4, 3.0);
    key.position.set(3, 5, 4);
    scene.add(key);
    const rim = new THREE.DirectionalLight(variant === 'gold' ? 0xf59e0b : 0x60a5fa, 1.8);
    rim.position.set(-4, 1, -3);
    scene.add(rim);

    // Composite Multi-Part Royal Crown Group
    const crownGroup = new THREE.Group();
    scene.add(crownGroup);

    const primaryHex = variant === 'gold' ? 0xd9b24c : 0xd5dce6;
    const trimHex = variant === 'gold' ? 0xf3e5ab : 0x93c5fd;
    const metalMat = new THREE.MeshPhysicalMaterial({
      color: primaryHex,
      metalness: 0.96,
      roughness: 0.16,
      clearcoat: 0.85,
      clearcoatRoughness: 0.1,
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: trimHex,
      metalness: 0.92,
      roughness: 0.2,
    });
    const gemMat = new THREE.MeshPhysicalMaterial({
      color: variant === 'gold' ? 0xffffff : 0x60a5fa,
      metalness: 0.1,
      roughness: 0.05,
      emissive: variant === 'gold' ? 0xd4af37 : 0x3b82f6,
      emissiveIntensity: 0.25,
    });

    // 1. Base cylindrical band
    const baseGeo = new THREE.CylinderGeometry(1.06, 0.96, 0.42, 48, 1, true);
    const baseBand = new THREE.Mesh(baseGeo, metalMat);
    baseBand.material.side = THREE.DoubleSide;
    baseBand.position.y = 0.0;
    crownGroup.add(baseBand);

    // 2. Lower & upper beveled rims
    const lowerRimGeo = new THREE.TorusGeometry(0.96, 0.06, 16, 48);
    const lowerRim = new THREE.Mesh(lowerRimGeo, trimMat);
    lowerRim.rotation.x = Math.PI / 2;
    lowerRim.position.y = -0.2;
    crownGroup.add(lowerRim);

    const upperRimGeo = new THREE.TorusGeometry(1.06, 0.045, 16, 48);
    const upperRim = new THREE.Mesh(upperRimGeo, trimMat);
    upperRim.rotation.x = Math.PI / 2;
    upperRim.position.y = 0.21;
    crownGroup.add(upperRim);

    // 3. 6 sculpted spires with faceted jewel finials
    const spireGeo = new THREE.ConeGeometry(0.24, 0.86, 4);
    const orbGeo = new THREE.OctahedronGeometry(0.095, 0);
    const studGeo = new THREE.SphereGeometry(0.05, 12, 12);

    const count = 6;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      const sx = Math.cos(a) * 1.02;
      const sz = Math.sin(a) * 1.02;

      const spire = new THREE.Mesh(spireGeo, metalMat);
      spire.position.set(sx, 0.62, sz);
      spire.lookAt(0, 0.62, 0);
      spire.rotateX(-0.18);
      crownGroup.add(spire);

      const orb = new THREE.Mesh(orbGeo, gemMat);
      orb.position.set(Math.cos(a) * 1.12, 1.08, Math.sin(a) * 1.12);
      crownGroup.add(orb);

      const stud = new THREE.Mesh(studGeo, gemMat);
      stud.position.set(Math.cos(a) * 1.03, 0.0, Math.sin(a) * 1.03);
      crownGroup.add(stud);
    }

    // 4. Floating royal halo ring
    const haloGeo = new THREE.TorusGeometry(1.52, 0.015, 12, 64);
    const haloMat = new THREE.MeshBasicMaterial({
      color: variant === 'gold' ? 0xe5c158 : 0x60a5fa,
      transparent: true,
      opacity: 0.48,
    });
    const halo = new THREE.Mesh(haloGeo, haloMat);
    halo.rotation.x = Math.PI * 0.56;
    halo.position.y = 0.25;
    crownGroup.add(halo);

    let pointerX = 0;
    const onMove = (e: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      if (!rect.width) return;
      pointerX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    };
    container.addEventListener('pointermove', onMove, { passive: true });

    let frameId = 0;
    let disposed = false;
    let lastTs = performance.now();

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl || typeof gl.fenceSync !== 'function') {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const st = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (st === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const tick = (now = performance.now()) => {
      if (disposed) return;
      const dt = Math.min(Math.max((now - lastTs) / 1000, 0.001), 0.1);
      lastTs = now;
      const t = now * 0.001;

      crownGroup.rotation.y += (0.55 + pointerX * 0.45) * dt;
      crownGroup.position.y = 0.05 + Math.sin(t * 1.4) * 0.07;
      crownGroup.rotation.z = Math.sin(t * 0.9) * 0.05;
      halo.rotation.z -= 0.35 * dt;

      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(() => tick(performance.now()));
      } else {
        frameId = window.requestAnimationFrame(tick);
      }
    };

    tick(performance.now());

    const onResize = () => {
      const nw = container.clientWidth || 260;
      const nh = container.clientHeight || 220;
      camera.aspect = nw / Math.max(nh, 1);
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
    };
    window.addEventListener('resize', onResize, { passive: true });

    return () => {
      disposed = true;
      window.cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      container.removeEventListener('pointermove', onMove);
      window.removeEventListener('resize', onResize);
      baseGeo.dispose();
      lowerRimGeo.dispose();
      upperRimGeo.dispose();
      spireGeo.dispose();
      orbGeo.dispose();
      studGeo.dispose();
      haloGeo.dispose();
      metalMat.dispose();
      trimMat.dispose();
      gemMat.dispose();
      haloMat.dispose();
      envTex.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [variant]);

  if (fallback) {
    return (
      <div className={`${sizeClass} flex items-center justify-center`}>
        <Crown className={`w-16 h-16 ${variant === 'gold' ? 'text-amber-500' : 'text-blue-400'}`} />
      </div>
    );
  }

  return <div ref={mountRef} className={sizeClass} data-testid="royal-crown-3d" />;
}
