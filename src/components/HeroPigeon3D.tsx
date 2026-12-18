import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import {
  HeroPigeonRig,
  attachStudioEnvironment,
  buildProceduralPigeonHero,
  createRadialShadowTexture,
  detectSoftwareWebGL,
  scheduleAfterDraw,
} from '../three/kingdomModels';
import type { BirdRarity, UpgradePath } from '../types/kingdom';

interface HeroPigeon3DProps {
  bodyColorHex?: string;
  path: UpgradePath;
  pathTier?: number;
  stars: number;
  rarity?: BirdRarity;
  medalsCount?: number;
  className?: string;
  interactive?: boolean;
  cameraDistance?: number;
}

export const HeroPigeon3D: React.FC<HeroPigeon3DProps> = ({
  bodyColorHex = '#5a6875',
  path,
  pathTier = 0,
  stars,
  rarity,
  medalsCount = 0,
  className = '',
  interactive = true,
  cameraDistance = 3.9,
}) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const rigRef = useRef<HeroPigeonRig | null>(null);
  const burstRef = useRef<{ pts: THREE.Points; age: number; active: boolean } | null>(null);
  const prevStarsRef = useRef(stars);

  const modelKey = `${bodyColorHex}-${path}-${pathTier}-${stars}-${rarity || ''}-${medalsCount}`;

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x11171f);
    sceneRef.current = scene;

    const w = Math.max(120, container.clientWidth);
    const h = Math.max(120, container.clientHeight);
    const camera = new THREE.PerspectiveCamera(36, w / h, 0.1, 40);
    camera.position.set(1.65, 2.05, cameraDistance);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(w, h);
    renderer.shadowMap.enabled = !isSoftwareGl;
    container.appendChild(renderer.domElement);

    const envTex = attachStudioEnvironment(renderer, scene);

    const hemi = new THREE.HemisphereLight(0xfff0d4, 0x1b2738, 0.9);
    scene.add(hemi);
    const key = new THREE.DirectionalLight(0xffdfb0, 2.2);
    key.position.set(4, 6, 4);
    key.castShadow = !isSoftwareGl;
    scene.add(key);
    const rim = new THREE.DirectionalLight(0x4fb39a, 1.0);
    rim.position.set(-4, 3, -3);
    scene.add(rim);

    // Contact shadow grounding plane
    const shadowTex = createRadialShadowTexture();
    const shadowPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(2.6, 2.6),
      new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: 0.55 })
    );
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = 0.01;
    scene.add(shadowPlane);

    // Golden upgrade burst particle pool
    const pCount = 28;
    const pPos = new Float32Array(pCount * 3);
    const pVel = new Float32Array(pCount * 3);
    for (let i = 0; i < pCount; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 0.25 + Math.random() * 0.5;
      pPos[i * 3] = Math.cos(a) * r;
      pPos[i * 3 + 1] = 1.2 + Math.random() * 0.6;
      pPos[i * 3 + 2] = Math.sin(a) * r;
      pVel[i * 3] = Math.cos(a) * (0.6 + Math.random() * 0.9);
      pVel[i * 3 + 1] = 0.9 + Math.random() * 1.2;
      pVel[i * 3 + 2] = Math.sin(a) * (0.6 + Math.random() * 0.9);
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
    const pMat = new THREE.PointsMaterial({
      color: 0xfbbf24,
      size: 0.1,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const pts = new THREE.Points(pGeo, pMat);
    pts.userData.vel = pVel;
    scene.add(pts);
    burstRef.current = { pts, age: 0, active: false };

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enabled = interactive;
    controls.enableDamping = !isSoftwareGl;
    controls.autoRotate = !isSoftwareGl;
    controls.autoRotateSpeed = interactive ? 1.1 : 1.7;
    controls.enablePan = false;
    controls.enableZoom = interactive;
    controls.minDistance = 2.4;
    controls.maxDistance = 6.2;
    controls.target.set(0, 1.05, 0);
    controls.update();

    const rig = buildProceduralPigeonHero({
      bodyColorHex,
      path,
      pathTier,
      stars,
      rarity,
      medalsCount,
      withPedestal: true,
    });
    scene.add(rig.root);
    rigRef.current = rig;

    const ro = new ResizeObserver(() => {
      if (!container) return;
      const nw = Math.max(120, container.clientWidth);
      const nh = Math.max(120, container.clientHeight);
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
    });
    ro.observe(container);

    let disposed = false;
    let frameId = 0;
    let timerId = 0;
    const clock = new THREE.Clock();

    const tick = () => {
      if (disposed) return;
      const dt = Math.min(0.05, clock.getDelta());
      const elapsed = clock.getElapsedTime();
      const cur = rigRef.current;
      if (cur) {
        // Gentle proud breathing & wing poise
        cur.birdGroup.position.y = Math.sin(elapsed * 2.2) * 0.04;
        const flap = Math.sin(elapsed * 3.1) * 0.14;
        cur.leftWing.rotation.z = flap + 0.1;
        cur.rightWing.rotation.z = -flap - 0.1;
        cur.tailGroup.rotation.x = Math.sin(elapsed * 2.2) * 0.06;
        cur.starOrbit.rotation.y = elapsed * 0.9;
        cur.medalOrbit.rotation.y = -elapsed * 0.7;
        if (cur.haloMesh) {
          cur.haloMesh.rotation.z = elapsed * 0.6;
        }
      }

      if (burstRef.current && burstRef.current.active) {
        const b = burstRef.current;
        b.age += dt;
        const pos = b.pts.geometry.attributes.position as THREE.BufferAttribute;
        const vel = b.pts.userData.vel as Float32Array;
        for (let i = 0; i < pCount; i++) {
          pos.setXYZ(
            i,
            pos.getX(i) + vel[i * 3] * dt,
            pos.getY(i) + vel[i * 3 + 1] * dt,
            pos.getZ(i) + vel[i * 3 + 2] * dt
          );
        }
        pos.needsUpdate = true;
        const mat = b.pts.material as THREE.PointsMaterial;
        mat.opacity = Math.max(0, 1 - b.age / 1.1);
        if (b.age >= 1.1) {
          b.active = false;
          mat.opacity = 0;
        }
      }

      controls.update();
      renderer.render(scene, camera);
      if (isSoftwareGl) {
        scheduleAfterDraw(renderer, tick, (id) => {
          timerId = id;
        });
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };
    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(timerId);
      ro.disconnect();
      controls.dispose();
      shadowTex.dispose();
      envTex.dispose();
      pGeo.dispose();
      pMat.dispose();
      scene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.geometry?.dispose();
          if (Array.isArray(m.material)) m.material.forEach((mt) => mt.dispose());
          else m.material?.dispose();
        }
      });
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      sceneRef.current = null;
      rigRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Swap 3D pigeon armor/stars/medals immediately when player upgrades
  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;
    if (rigRef.current) {
      const old = rigRef.current.root;
      scene.remove(old);
      old.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.geometry?.dispose();
          if (Array.isArray(m.material)) m.material.forEach((mt) => mt.dispose());
          else m.material?.dispose();
        }
      });
    }
    const next = buildProceduralPigeonHero({
      bodyColorHex,
      path,
      pathTier,
      stars,
      rarity,
      medalsCount,
      withPedestal: true,
    });
    scene.add(next.root);
    rigRef.current = next;

    // Trigger golden burst particle celebration on star upgrade!
    if (stars > prevStarsRef.current && burstRef.current) {
      const b = burstRef.current;
      const pos = b.pts.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < pos.count; i++) {
        const a = Math.random() * Math.PI * 2;
        pos.setXYZ(i, Math.cos(a) * 0.25, 1.35, Math.sin(a) * 0.25);
      }
      pos.needsUpdate = true;
      b.age = 0;
      b.active = true;
      (b.pts.material as THREE.PointsMaterial).opacity = 1;
    }
    prevStarsRef.current = stars;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modelKey]);

  return (
    <div
      ref={mountRef}
      className={`w-full h-full ${interactive ? 'cursor-grab active:cursor-grabbing' : ''} ${className}`}
    />
  );
};
