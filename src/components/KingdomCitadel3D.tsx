import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import {
  CitadelBuildResult,
  attachStudioEnvironment,
  buildKingdomCitadel3D,
  detectSoftwareWebGL,
  scheduleAfterDraw,
} from '../three/kingdomModels';
import type { BuildingKey } from '../types/kingdom';

interface KingdomCitadel3DProps {
  buildings: Record<BuildingKey, { level: number }>;
  shieldActive: boolean;
  className?: string;
  onSelectBuilding?: (key: BuildingKey) => void;
}

export const KingdomCitadel3D: React.FC<KingdomCitadel3DProps> = ({
  buildings,
  shieldActive,
  className = '',
  onSelectBuilding,
}) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const citadelRef = useRef<CitadelBuildResult | null>(null);
  const onSelectRef = useRef(onSelectBuilding);
  onSelectRef.current = onSelectBuilding;

  const buildingsKey = `${buildings.citadel.level}-${buildings.training.level}-${buildings.tower.level}-${buildings.nests.level}-${buildings.store.level}-${shieldActive ? 1 : 0}`;

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x281e1a);
    scene.fog = new THREE.FogExp2(0x281e1a, 0.022);
    sceneRef.current = scene;

    const w = Math.max(240, container.clientWidth);
    const h = Math.max(200, container.clientHeight);
    const camera = new THREE.PerspectiveCamera(42, w / h, 0.2, 160);
    camera.position.set(12.5, 9.2, 13.5);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(w, h);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    const envTex = attachStudioEnvironment(renderer, scene);

    // Golden-hour 3-point rig
    const hemi = new THREE.HemisphereLight(0xffcf96, 0x2c3442, 0.85);
    scene.add(hemi);

    const key = new THREE.DirectionalLight(0xffd292, 2.35);
    key.position.set(14, 18, 10);
    key.castShadow = !isSoftwareGl;
    if (key.castShadow) {
      key.shadow.mapSize.set(1024, 1024);
      const d = 12;
      key.shadow.camera.left = -d;
      key.shadow.camera.right = d;
      key.shadow.camera.top = d;
      key.shadow.camera.bottom = -d;
      key.shadow.bias = -0.0005;
      key.shadow.normalBias = 0.02;
    }
    scene.add(key);

    const rim = new THREE.DirectionalLight(0x6da4ff, 0.75);
    rim.position.set(-14, 9, -12);
    scene.add(rim);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.autoRotate = !isSoftwareGl;
    controls.autoRotateSpeed = 0.55;
    controls.enablePan = false;
    controls.minDistance = 8.5;
    controls.maxDistance = 26;
    controls.maxPolarAngle = Math.PI * 0.46;
    controls.minPolarAngle = 0.35;
    controls.target.set(0, 2.2, 0);
    controls.update();

    const citadel = buildKingdomCitadel3D(buildings, shieldActive);
    scene.add(citadel.root);
    citadelRef.current = citadel;

    // Clickable building raycasting
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let downPos = { x: 0, y: 0 };
    const onPointerDown = (e: PointerEvent) => {
      downPos = { x: e.clientX, y: e.clientY };
    };
    const onPointerUp = (e: PointerEvent) => {
      if (Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y) > 6) return;
      if (!citadelRef.current || !onSelectRef.current) return;
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      for (const entry of citadelRef.current.hitMeshes) {
        const hits = raycaster.intersectObject(entry.mesh, true);
        if (hits.length > 0) {
          onSelectRef.current(entry.key);
          break;
        }
      }
    };
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    const onResize = () => {
      if (!container) return;
      const nw = Math.max(240, container.clientWidth);
      const nh = Math.max(200, container.clientHeight);
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
    };
    const ro = new ResizeObserver(onResize);
    ro.observe(container);

    let disposed = false;
    let frameId = 0;
    let timerId = 0;
    const clock = new THREE.Clock();

    const tick = () => {
      if (disposed) return;
      const elapsed = clock.getElapsedTime();
      const cur = citadelRef.current;
      if (cur) {
        cur.beaconLight.rotation.y = elapsed * 1.4;
        cur.beaconLight.position.y += Math.sin(elapsed * 2.4) * 0.002;
        if (cur.shieldDome) {
          const mat = cur.shieldDome.material as THREE.MeshPhysicalMaterial;
          mat.opacity = 0.12 + Math.sin(elapsed * 1.8) * 0.035;
        }
        cur.flockGroup.children.forEach((bird, idx) => {
          const d = bird.userData;
          const a = d.angle + elapsed * d.speed;
          const x = Math.cos(a) * d.radius;
          const z = Math.sin(a) * d.radius;
          bird.position.set(x, d.height + Math.sin(elapsed * 1.6 + idx) * 0.3, z);
          bird.rotation.y = -a;
          const flap = Math.sin(elapsed * 11 + idx * 1.4) * 0.45;
          if (bird.children[1]) bird.children[1].rotation.z = flap;
          if (bird.children[2]) bird.children[2].rotation.z = -flap;
        });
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
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      controls.dispose();
      envTex.dispose();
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
      citadelRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Rebuild citadel buildings smoothly when levels or shield state change
  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;
    if (citadelRef.current) {
      const old = citadelRef.current.root;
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
    const next = buildKingdomCitadel3D(buildings, shieldActive);
    scene.add(next.root);
    citadelRef.current = next;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [buildingsKey]);

  return <div ref={mountRef} className={`w-full h-full cursor-grab active:cursor-grabbing ${className}`} />;
};
