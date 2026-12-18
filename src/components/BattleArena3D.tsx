import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import {
  HeroPigeonRig,
  attachStudioEnvironment,
  buildProceduralPigeonHero,
  detectSoftwareWebGL,
  scheduleAfterDraw,
} from '../three/kingdomModels';
import type { UpgradePath } from '../types/kingdom';

export interface ArenaFighterSpec {
  id: string;
  path: UpgradePath;
  stars: number;
  colorHex?: string;
}

interface BattleArena3DProps {
  attackers: ArenaFighterSpec[];
  defenders: ArenaFighterSpec[];
  activeRound?: number; // 1..5 during live clash, 0 for showcase orbit
  attackerHpPct?: number;
  defenderHpPct?: number;
  victoryMode?: boolean | null; // null while fighting, true/false in report header
  className?: string;
}

const DEFAULT_ATK: ArenaFighterSpec[] = [
  { id: 'a1', path: 'hawk', stars: 2, colorHex: '#4fb39a' },
  { id: 'a2', path: 'fortress', stars: 2, colorHex: '#3b82f6' },
  { id: 'a3', path: 'commander', stars: 3, colorHex: '#d9a558' },
  { id: 'a4', path: 'hawk', stars: 2, colorHex: '#4fb39a' },
  { id: 'a5', path: 'fortress', stars: 1, colorHex: '#60a5fa' },
];

const DEFAULT_DEF: ArenaFighterSpec[] = [
  { id: 'd1', path: 'hawk', stars: 2, colorHex: '#b84638' },
  { id: 'd2', path: 'fortress', stars: 2, colorHex: '#7f352e' },
  { id: 'd3', path: 'commander', stars: 2, colorHex: '#c45b47' },
  { id: 'd4', path: 'hawk', stars: 1, colorHex: '#a33a2c' },
  { id: 'd5', path: 'fortress', stars: 2, colorHex: '#6b2c25' },
];

export const BattleArena3D: React.FC<BattleArena3DProps> = ({
  attackers,
  defenders,
  activeRound = 0,
  attackerHpPct = 100,
  defenderHpPct = 100,
  victoryMode = null,
  className = '',
}) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const stateRef = useRef({ activeRound, attackerHpPct, defenderHpPct, victoryMode });
  stateRef.current = { activeRound, attackerHpPct, defenderHpPct, victoryMode };

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x1f191a);
    scene.fog = new THREE.FogExp2(0x1f191a, 0.025);

    const w = Math.max(240, container.clientWidth);
    const h = Math.max(140, container.clientHeight);
    const camera = new THREE.PerspectiveCamera(44, w / h, 0.2, 120);
    camera.position.set(0, 5.2, 13.8);
    camera.lookAt(0, 3.2, 0);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(w, h);
    container.appendChild(renderer.domElement);

    const envTex = attachStudioEnvironment(renderer, scene);

    const hemi = new THREE.HemisphereLight(0xffbe7b, 0x1e2533, 0.9);
    scene.add(hemi);
    const key = new THREE.DirectionalLight(0xffca80, 2.2);
    key.position.set(8, 12, 10);
    scene.add(key);
    const rim = new THREE.DirectionalLight(0x52a8ff, 0.95);
    rim.position.set(-10, 6, -8);
    scene.add(rim);

    // Rooftop valley floor + horizon buildings
    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(55, 32),
      new THREE.MeshStandardMaterial({ color: 0x2b2320, roughness: 0.95 })
    );
    floor.rotation.x = -Math.PI / 2;
    scene.add(floor);

    const woodMat = new THREE.MeshStandardMaterial({ color: 0x6e4326, roughness: 0.78 });
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0x564d44, roughness: 0.88 });
    const atkBannerMat = new THREE.MeshStandardMaterial({ color: 0x4fb39a, emissive: 0x1f6f5c, emissiveIntensity: 0.4 });
    const defBannerMat = new THREE.MeshStandardMaterial({ color: 0xe05a47, emissive: 0x8a2c22, emissiveIntensity: 0.4 });

    // Twin rival wooden pigeon towers facing each other
    const buildTower = (x: number, isAtk: boolean) => {
      const g = new THREE.Group();
      g.position.set(x, 0, -2.5);
      const base = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.4, 2.6), stoneMat);
      base.position.y = 0.7;
      g.add(base);
      const shaft = new THREE.Mesh(new THREE.BoxGeometry(2.1, 3.8, 2.1), woodMat);
      shaft.position.y = 3.3;
      g.add(shaft);
      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(1.15, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2),
        isAtk ? atkBannerMat : defBannerMat
      );
      dome.position.y = 5.2;
      g.add(dome);
      const spire = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.9, 8), new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.9, roughness: 0.2 }));
      spire.position.y = 6.5;
      g.add(spire);
      return g;
    };
    scene.add(buildTower(-8.2, true), buildTower(8.2, false));

    // Spawn 5 Attacker 3D Hero Pigeons vs 5 Defender 3D Hero Pigeons
    const atkList = attackers.length > 0 ? attackers.slice(0, 5) : DEFAULT_ATK;
    const defList = defenders.length > 0 ? defenders.slice(0, 5) : DEFAULT_DEF;

    const atkRigs: { rig: HeroPigeonRig; slotY: number; slotZ: number; idx: number }[] = [];
    const defRigs: { rig: HeroPigeonRig; slotY: number; slotZ: number; idx: number }[] = [];

    atkList.forEach((spec, idx) => {
      const rig = buildProceduralPigeonHero({
        path: spec.path,
        stars: spec.stars,
        bodyColorHex: spec.colorHex || '#4fb39a',
        withPedestal: false,
        scale: 0.72,
      });
      rig.root.rotation.y = Math.PI / 2;
      const slotY = 2.6 + (idx % 3) * 1.1;
      const slotZ = (idx - 2) * 1.3;
      rig.root.position.set(-4.8, slotY, slotZ);
      scene.add(rig.root);
      atkRigs.push({ rig, slotY, slotZ, idx });
    });

    defList.forEach((spec, idx) => {
      const rig = buildProceduralPigeonHero({
        path: spec.path,
        stars: spec.stars,
        bodyColorHex: spec.colorHex || '#e05a47',
        withPedestal: false,
        scale: 0.72,
      });
      rig.root.rotation.y = -Math.PI / 2;
      const slotY = 2.6 + (idx % 3) * 1.1;
      const slotZ = (idx - 2) * 1.3;
      rig.root.position.set(4.8, slotY, slotZ);
      scene.add(rig.root);
      defRigs.push({ rig, slotY, slotZ, idx });
    });

    // Center clash spark particles
    const sCount = 36;
    const sPos = new Float32Array(sCount * 3);
    for (let i = 0; i < sCount; i++) {
      sPos[i * 3] = (Math.random() - 0.5) * 3.5;
      sPos[i * 3 + 1] = 2.8 + (Math.random() - 0.5) * 2.5;
      sPos[i * 3 + 2] = (Math.random() - 0.5) * 3.2;
    }
    const sGeo = new THREE.BufferGeometry();
    sGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
    const sMat = new THREE.PointsMaterial({
      color: 0xfbbf24,
      size: 0.16,
      transparent: true,
      opacity: 0.75,
      depthWrite: false,
    });
    const sparks = new THREE.Points(sGeo, sMat);
    scene.add(sparks);

    const ro = new ResizeObserver(() => {
      if (!container) return;
      const nw = Math.max(240, container.clientWidth);
      const nh = Math.max(140, container.clientHeight);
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
      const elapsed = clock.getElapsedTime();
      const { activeRound: rnd, attackerHpPct: aHp, defenderHpPct: dHp, victoryMode: vic } =
        stateRef.current;

      // Smooth dramatic camera sway
      camera.position.x = Math.sin(elapsed * 0.35) * 2.2;
      camera.position.y = 5.0 + Math.cos(elapsed * 0.45) * 0.45;
      camera.lookAt(0, 3.3, -0.5);

      const aliveAtkCount = vic === false ? 1 : Math.max(1, Math.ceil((aHp / 100) * atkRigs.length));
      const aliveDefCount = vic === true ? 1 : Math.max(1, Math.ceil((dHp / 100) * defRigs.length));

      const clashSurge = rnd > 0 ? Math.abs(Math.sin(elapsed * 2.7)) * 3.1 : Math.sin(elapsed * 1.1) * 0.9;

      atkRigs.forEach(({ rig, slotY, slotZ, idx }) => {
        const down = idx >= aliveAtkCount && vic !== true;
        const targetX = down ? -5.8 : -4.2 + clashSurge + Math.sin(elapsed * 2.2 + idx) * 0.5;
        const targetY = down ? 0.5 : slotY + Math.sin(elapsed * 3.4 + idx * 1.3) * 0.35;
        rig.root.position.x = THREE.MathUtils.lerp(rig.root.position.x, targetX, 0.08);
        rig.root.position.y = THREE.MathUtils.lerp(rig.root.position.y, targetY, 0.08);
        rig.root.position.z = slotZ + Math.cos(elapsed * 1.8 + idx) * 0.3;
        rig.root.rotation.z = down ? 0.85 : Math.sin(elapsed * 3 + idx) * 0.14;
        const flap = Math.sin(elapsed * 14 + idx * 1.7) * 0.55;
        rig.leftWing.rotation.z = flap;
        rig.rightWing.rotation.z = -flap;
        rig.starOrbit.rotation.y = elapsed * 1.3;
      });

      defRigs.forEach(({ rig, slotY, slotZ, idx }) => {
        const down = idx >= aliveDefCount && vic !== false;
        const targetX = down ? 5.8 : 4.2 - clashSurge - Math.sin(elapsed * 2.2 + idx + 1) * 0.5;
        const targetY = down ? 0.5 : slotY + Math.sin(elapsed * 3.2 + idx * 1.5) * 0.35;
        rig.root.position.x = THREE.MathUtils.lerp(rig.root.position.x, targetX, 0.08);
        rig.root.position.y = THREE.MathUtils.lerp(rig.root.position.y, targetY, 0.08);
        rig.root.position.z = slotZ + Math.cos(elapsed * 1.9 + idx + 2) * 0.3;
        rig.root.rotation.z = down ? -0.85 : -Math.sin(elapsed * 3 + idx) * 0.14;
        const flap = Math.sin(elapsed * 14 + idx * 1.2 + 1) * 0.55;
        rig.leftWing.rotation.z = flap;
        rig.rightWing.rotation.z = -flap;
        rig.starOrbit.rotation.y = -elapsed * 1.3;
      });

      sparks.rotation.y = elapsed * 1.5;
      sMat.opacity = rnd > 0 ? 0.55 + Math.abs(Math.sin(elapsed * 8)) * 0.45 : 0.25;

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
      envTex.dispose();
      sGeo.dispose();
      sMat.dispose();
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
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return <div ref={mountRef} className={`w-full h-full ${className}`} />;
};
