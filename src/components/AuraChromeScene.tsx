import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { AppTheme } from '../types/vplatform';

export type AuraFinish = 'chrome' | 'gold' | 'obsidian';
export type AuraViewMode = 'orbital' | 'sculptural' | 'minimal';

interface AuraChromeSceneProps {
  theme: AppTheme;
  finish: AuraFinish;
  viewMode: AuraViewMode;
  reducedMotion: boolean;
  scrollProgressRef: React.MutableRefObject<number>;
}

const _pointer = new THREE.Vector2(0, 0);

function detectSoftwareGl(): boolean {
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

export function AuraChromeScene({
  theme,
  finish,
  viewMode,
  reducedMotion,
  scrollProgressRef,
}: AuraChromeSceneProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [webglUnavailable, setWebglUnavailable] = useState(false);

  const stateRef = useRef({ theme, finish, viewMode, reducedMotion });
  useEffect(() => {
    stateRef.current = { theme, finish, viewMode, reducedMotion };
  }, [theme, finish, viewMode, reducedMotion]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareGl();
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglUnavailable(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setWebglUnavailable(true);
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(
      42,
      (container.clientWidth || window.innerWidth) / Math.max(container.clientHeight || window.innerHeight, 1),
      0.1,
      100
    );
    camera.position.set(0, 0.25, 6.2);

    // Warm/cool balanced three-point studio lighting
    const hemiLight = new THREE.HemisphereLight(0xf1f5ff, 0x1a1e2e, 0.9);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff4e0, 2.8);
    keyLight.position.set(5, 6, 5);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x3b82f6, 2.2);
    rimLight.position.set(-5, 2, -4);
    scene.add(rimLight);

    const accentPoint = new THREE.PointLight(0x8b5cf6, 1.8, 18);
    accentPoint.position.set(2.5, -2.5, 3);
    scene.add(accentPoint);

    // Composite Hero Group (Core metallic sphere + sculpted inner equatorial collar + dual gyro rings + satellite nodes)
    const rootGroup = new THREE.Group();
    rootGroup.position.x = window.innerWidth >= 1024 ? 1.55 : 0.2;
    scene.add(rootGroup);

    const coreGeo = new THREE.SphereGeometry(1.48, isSoftwareGl ? 40 : 64, isSoftwareGl ? 40 : 64);
    const coreMat = new THREE.MeshPhysicalMaterial({
      color: stateRef.current.theme === 'royal' ? 0xe8cd7e : 0xe6eaf0,
      metalness: 0.96,
      roughness: 0.11,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      reflectivity: 1.0,
    });
    const coreSphere = new THREE.Mesh(coreGeo, coreMat);
    rootGroup.add(coreSphere);

    // Sculpted equatorial collar band for multi-part visual richness
    const collarGeo = new THREE.TorusGeometry(1.52, 0.045, 16, 80);
    const collarMat = new THREE.MeshStandardMaterial({
      color: stateRef.current.theme === 'royal' ? 0xd4af37 : 0x3b82f6,
      metalness: 0.88,
      roughness: 0.24,
      emissive: stateRef.current.theme === 'royal' ? 0x926f1d : 0x1e3a8a,
      emissiveIntensity: stateRef.current.theme === 'royal' ? 0.22 : 0.35,
    });
    const collar = new THREE.Mesh(collarGeo, collarMat);
    collar.rotation.x = Math.PI * 0.42;
    rootGroup.add(collar);

    // Outer gyro ring 1
    const ring1Geo = new THREE.TorusGeometry(2.15, 0.022, 16, 96);
    const ringMat = new THREE.MeshStandardMaterial({
      color: 0xdbeafe,
      metalness: 0.92,
      roughness: 0.18,
    });
    const ring1 = new THREE.Mesh(ring1Geo, ringMat);
    ring1.rotation.set(Math.PI * 0.34, Math.PI * 0.12, 0);
    rootGroup.add(ring1);

    // Outer gyro ring 2
    const ring2Geo = new THREE.TorusGeometry(2.58, 0.014, 12, 96);
    const ring2Mat = new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      metalness: 0.85,
      roughness: 0.32,
    });
    const ring2 = new THREE.Mesh(ring2Geo, ring2Mat);
    ring2.rotation.set(-Math.PI * 0.28, Math.PI * 0.4, 0);
    rootGroup.add(ring2);

    // Floating satellite octahedral facets
    const satGeo = new THREE.OctahedronGeometry(0.11, 0);
    const satMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      metalness: 0.95,
      roughness: 0.15,
    });
    const satellites: THREE.Mesh[] = [];
    for (let i = 0; i < 6; i++) {
      const sat = new THREE.Mesh(satGeo, satMat);
      const angle = (i / 6) * Math.PI * 2;
      sat.position.set(Math.cos(angle) * 2.58, Math.sin(angle) * 0.72, Math.sin(angle) * 2.58);
      rootGroup.add(sat);
      satellites.push(sat);
    }

    const onPointerMove = (e: PointerEvent) => {
      _pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
      _pointer.y = -(e.clientY / window.innerHeight) * 2 + 1;
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || window.innerWidth;
      const h = Math.max(container.clientHeight || window.innerHeight, 1);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize, { passive: true });

    const targetCoreColor = new THREE.Color();
    const targetCollarColor = new THREE.Color();
    const targetRingColor = new THREE.Color();
    const targetRimColor = new THREE.Color();
    const targetAccentColor = new THREE.Color();

    let frameId = 0;
    let disposed = false;
    let lastTs = performance.now();

    function applyThemeColors(dt: number) {
      const { finish: curFinish, theme: curTheme } = stateRef.current;
      const effectiveFinish: AuraFinish =
        curFinish === 'gold' || curTheme === 'royal' ? 'gold' : curFinish;

      if (effectiveFinish === 'gold') {
        targetCoreColor.setHex(0xe8cd7e);
        targetCollarColor.setHex(0xd4af37);
        targetRingColor.setHex(0xc8a446);
        targetRimColor.setHex(0xfde68a);
        targetAccentColor.setHex(0xb88a2e);
        collarMat.emissive.setHex(0x8c6b1c);
        coreMat.roughness = THREE.MathUtils.damp(coreMat.roughness, 0.14, 6, dt);
        collarMat.emissiveIntensity = THREE.MathUtils.damp(collarMat.emissiveIntensity, 0.2, 6, dt);
      } else if (effectiveFinish === 'obsidian') {
        targetCoreColor.setHex(0x1f2937);
        targetCollarColor.setHex(0x6366f1);
        targetRingColor.setHex(0x3b82f6);
        targetRimColor.setHex(0x818cf8);
        targetAccentColor.setHex(0x7c3aed);
        collarMat.emissive.setHex(0x312e81);
        coreMat.roughness = THREE.MathUtils.damp(coreMat.roughness, 0.18, 6, dt);
        collarMat.emissiveIntensity = THREE.MathUtils.damp(collarMat.emissiveIntensity, 0.65, 6, dt);
      } else {
        targetCoreColor.setHex(0xe8edf4);
        targetCollarColor.setHex(0x3b82f6);
        targetRingColor.setHex(0xcbd5e1);
        targetRimColor.setHex(0x60a5fa);
        targetAccentColor.setHex(0x7c3aed);
        collarMat.emissive.setHex(0x1e3a8a);
        coreMat.roughness = THREE.MathUtils.damp(coreMat.roughness, 0.09, 6, dt);
        collarMat.emissiveIntensity = THREE.MathUtils.damp(collarMat.emissiveIntensity, 0.4, 6, dt);
      }

      const blend = 1 - Math.exp(-8 * dt);
      coreMat.color.lerp(targetCoreColor, blend);
      collarMat.color.lerp(targetCollarColor, blend);
      ringMat.color.lerp(targetRingColor, blend);
      rimLight.color.lerp(targetRimColor, blend);
      accentPoint.color.lerp(targetAccentColor, blend);
    }

    function afterDraw(cb: () => void) {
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
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    const tick = (now = performance.now()) => {
      if (disposed) return;
      const dt = Math.min(Math.max((now - lastTs) / 1000, 0.001), 0.1);
      lastTs = now;
      const elapsed = now * 0.001;
      const scroll = Math.min(Math.max(scrollProgressRef.current, 0), 1);
      const { viewMode: curMode, reducedMotion: curReduced } = stateRef.current;

      applyThemeColors(dt);

      const motionMul = curReduced ? 0 : 1;

      // Scroll-synchronized choreography: asymmetric right-stage hero sweeping across on scroll
      const wideOffset = window.innerWidth >= 1024 ? 1.55 : 0.2;
      const targetPosX = Math.cos(scroll * Math.PI * 1.4) * wideOffset;
      const targetPosY = (0.12 - scroll * 0.4) + (curReduced ? 0 : Math.sin(elapsed * 0.9) * 0.08);
      const targetScale =
        curMode === 'minimal' ? 0.88 : curMode === 'sculptural' ? 1.08 : 0.96 - scroll * 0.12;

      rootGroup.position.x = THREE.MathUtils.damp(rootGroup.position.x, targetPosX, 4.5, dt);
      rootGroup.position.y = THREE.MathUtils.damp(rootGroup.position.y, targetPosY, 4.5, dt);
      const s = THREE.MathUtils.damp(rootGroup.scale.x, targetScale, 4.5, dt);
      rootGroup.scale.setScalar(s);

      // Mouse-tracked rotation + scroll spin
      const rotXTarget = _pointer.y * 0.35 + scroll * Math.PI * 0.8;
      const rotYTarget = _pointer.x * 0.55 + scroll * Math.PI * 2.2;
      rootGroup.rotation.x = THREE.MathUtils.damp(rootGroup.rotation.x, rotXTarget, 3.6, dt);
      rootGroup.rotation.y = THREE.MathUtils.damp(rootGroup.rotation.y, rotYTarget, 3.6, dt);

      const ringSpread = curMode === 'sculptural' ? 1.24 : curMode === 'minimal' ? 0.0 : 1.0;
      const ringOpacityTarget = curMode === 'minimal' ? 0 : 1;
      ring1.visible = ringOpacityTarget > 0.01;
      ring2.visible = ringOpacityTarget > 0.01;

      ring1.scale.setScalar(THREE.MathUtils.damp(ring1.scale.x, Math.max(ringSpread, 0.01), 4, dt));
      ring2.scale.setScalar(THREE.MathUtils.damp(ring2.scale.x, Math.max(ringSpread, 0.01), 4, dt));

      collar.rotation.z += 0.32 * dt * motionMul;
      ring1.rotation.z += 0.24 * dt * motionMul;
      ring2.rotation.y -= 0.18 * dt * motionMul;

      for (let i = 0; i < satellites.length; i++) {
        const sat = satellites[i];
        sat.visible = curMode !== 'minimal';
        const angle = (i / satellites.length) * Math.PI * 2 + elapsed * 0.35 * motionMul + scroll * 3.0;
        const radius = curMode === 'sculptural' ? 3.15 : 2.58;
        sat.position.set(Math.cos(angle) * radius, Math.sin(angle * 1.3) * 0.85, Math.sin(angle) * radius);
        sat.rotation.x += 0.8 * dt * motionMul;
        sat.rotation.y += 1.1 * dt * motionMul;
      }

      camera.position.z = THREE.MathUtils.damp(camera.position.z, 6.2 - scroll * 0.65, 4, dt);
      camera.position.x = THREE.MathUtils.damp(camera.position.x, _pointer.x * 0.35, 3, dt);
      camera.lookAt(0, 0, 0);

      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(() => tick(performance.now()));
      } else {
        frameId = window.requestAnimationFrame(tick);
      }
    };

    tick(performance.now());

    return () => {
      disposed = true;
      window.cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      coreGeo.dispose();
      coreMat.dispose();
      collarGeo.dispose();
      collarMat.dispose();
      ring1Geo.dispose();
      ring2Geo.dispose();
      ringMat.dispose();
      ring2Mat.dispose();
      satGeo.dispose();
      satMat.dispose();
      envTex.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [scrollProgressRef]);

  if (webglUnavailable) {
    return (
      <div
        aria-hidden="true"
        className="w-full h-full flex items-center justify-center pointer-events-none"
      >
        <div
          className={`w-72 h-72 rounded-full ${
            theme === 'royal'
              ? 'bg-gradient-to-br from-amber-200 via-yellow-500 to-stone-300'
              : 'bg-gradient-to-br from-slate-200 via-blue-500 to-purple-700'
          } opacity-75 shadow-2xl`}
        />
      </div>
    );
  }

  return (
    <div
      ref={mountRef}
      data-testid="aura-chrome-canvas"
      className="w-full h-full"
    />
  );
}
