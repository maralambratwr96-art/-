import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { BirdRarity, BuildingKey, UpgradePath } from '../types/kingdom';

export function detectSoftwareWebGL(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export function attachStudioEnvironment(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene
): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;
  pmrem.dispose();
  return envTex;
}

export function scheduleAfterDraw(
  renderer: THREE.WebGLRenderer,
  cb: () => void,
  registerTimer: (id: number) => void
): void {
  const gl = renderer.getContext() as WebGL2RenderingContext;
  if (!gl || typeof gl.fenceSync !== 'function') {
    registerTimer(window.setTimeout(cb, 80));
    return;
  }
  const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
  gl.flush();
  const poll = () => {
    const st = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
    if (st === gl.UNSIGNALED) {
      registerTimer(window.setTimeout(poll, 5));
    } else {
      if (sync) gl.deleteSync(sync);
      registerTimer(window.setTimeout(cb, 80));
    }
  };
  registerTimer(window.setTimeout(poll, 5));
}

export function createRadialShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const g = ctx.createRadialGradient(64, 64, 6, 64, 64, 62);
    g.addColorStop(0, 'rgba(0,0,0,0.52)');
    g.addColorStop(0.55, 'rgba(0,0,0,0.22)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const RARITY_HEX: Record<BirdRarity, number> = {
  common: 0x94a3b8,
  rare: 0x4fb39a,
  epic: 0xc084fc,
  legendary: 0xfbbf24,
};

const PATH_HEX: Record<UpgradePath, number> = {
  hawk: 0xe05a47,
  fortress: 0x4fb39a,
  commander: 0xd9a558,
};

export interface HeroPigeonRig {
  root: THREE.Group;
  birdGroup: THREE.Group;
  leftWing: THREE.Group;
  rightWing: THREE.Group;
  tailGroup: THREE.Group;
  starOrbit: THREE.Group;
  medalOrbit: THREE.Group;
  haloMesh: THREE.Mesh | null;
}

export interface HeroPigeonOptions {
  bodyColorHex?: string;
  path: UpgradePath;
  pathTier?: number;
  stars: number;
  rarity?: BirdRarity;
  medalsCount?: number;
  withPedestal?: boolean;
  scale?: number;
}

function makeStarMesh(colorHex: number, size: number): THREE.Mesh {
  const shape = new THREE.Shape();
  const outer = size;
  const inner = size * 0.44;
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: size * 0.25,
    bevelEnabled: true,
    bevelThickness: size * 0.08,
    bevelSize: size * 0.06,
    bevelSegments: 2,
  });
  geo.center();
  const mat = new THREE.MeshStandardMaterial({
    color: colorHex,
    emissive: colorHex,
    emissiveIntensity: 0.55,
    metalness: 0.85,
    roughness: 0.2,
  });
  return new THREE.Mesh(geo, mat);
}

// Composite 12+ part procedural PBR hero pigeon with path armor, orbiting stars & medals
export function buildProceduralPigeonHero(opts: HeroPigeonOptions): HeroPigeonRig {
  const root = new THREE.Group();
  const birdGroup = new THREE.Group();
  const stars = Math.max(1, Math.min(5, opts.stars || 1));
  const pathTier = Math.max(0, Math.min(3, opts.pathTier || 0));
  const medalsCount = Math.max(0, Math.min(6, opts.medalsCount || 0));
  const pathHex = PATH_HEX[opts.path] || 0xd9a558;
  const rarityHex = RARITY_HEX[opts.rarity || (stars >= 5 ? 'legendary' : stars === 4 ? 'epic' : stars >= 2 ? 'rare' : 'common')];

  const baseColor = new THREE.Color(opts.bodyColorHex || '#5a6875');
  // Blend slight crisp slate-white elegance so birds always read beautifully
  const plumageMat = new THREE.MeshPhysicalMaterial({
    color: baseColor.clone().lerp(new THREE.Color(0xd8dfe6), 0.35),
    roughness: 0.62,
    metalness: 0.08,
  });
  const neckMat = new THREE.MeshPhysicalMaterial({
    color: opts.path === 'hawk' ? 0x2f5a57 : opts.path === 'fortress' ? 0x1e5c4c : 0x3b4d70,
    roughness: 0.28,
    metalness: 0.45,
    iridescence: 0.9,
    iridescenceIOR: 1.4,
  });
  const armorMat = new THREE.MeshStandardMaterial({
    color: opts.path === 'hawk' ? 0xc84e3d : opts.path === 'fortress' ? 0xd4a44d : 0xe5b85b,
    metalness: 0.9,
    roughness: 0.22,
  });
  const darkFeatherMat = new THREE.MeshStandardMaterial({
    color: 0x232b35,
    roughness: 0.72,
    metalness: 0.05,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: pathHex,
    emissive: pathHex,
    emissiveIntensity: 0.22 + pathTier * 0.14,
    roughness: 0.35,
    metalness: 0.55,
  });

  // 1. Torso via LatheGeometry (organic plump Egyptian pigeon chest!)
  const torsoPts = [
    new THREE.Vector2(0.0, -0.58),
    new THREE.Vector2(0.18, -0.5),
    new THREE.Vector2(0.36, -0.22),
    new THREE.Vector2(0.42, 0.08),
    new THREE.Vector2(0.35, 0.36),
    new THREE.Vector2(0.24, 0.52),
    new THREE.Vector2(0.0, 0.58),
  ];
  const torsoGeo = new THREE.LatheGeometry(torsoPts, 18);
  const torso = new THREE.Mesh(torsoGeo, plumageMat);
  torso.rotation.x = Math.PI * 0.38;
  torso.position.set(0, 0.92, 0.04);
  torso.scale.set(0.95, 1.08, 1.0);
  torso.castShadow = true;
  birdGroup.add(torso);

  // 2. Iridescent neck collar
  const neckGeo = new THREE.CylinderGeometry(0.19, 0.31, 0.36, 16);
  const neck = new THREE.Mesh(neckGeo, neckMat);
  neck.position.set(0, 1.24, 0.34);
  neck.rotation.x = -0.22;
  neck.castShadow = true;
  birdGroup.add(neck);

  // 3. Chest plate armor (grows richer with pathTier!)
  const chestPlateGeo = new THREE.SphereGeometry(0.32, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.58);
  const chestPlate = new THREE.Mesh(chestPlateGeo, armorMat);
  chestPlate.position.set(0, 1.02, 0.3);
  chestPlate.rotation.x = Math.PI * 0.42;
  chestPlate.scale.set(0.92, 0.72, 0.85);
  chestPlate.castShadow = true;
  birdGroup.add(chestPlate);

  // 4. Head
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 14), plumageMat);
  head.position.set(0, 1.48, 0.44);
  head.scale.set(0.94, 0.98, 1.08);
  head.castShadow = true;
  birdGroup.add(head);

  // 5. Eyes (left & right amber irises + dark pupils)
  const irisMat = new THREE.MeshStandardMaterial({
    color: opts.path === 'hawk' ? 0xff7b29 : 0xfbbf24,
    emissive: opts.path === 'hawk' ? 0xff5a1a : 0xd9a558,
    emissiveIntensity: 0.4,
    roughness: 0.15,
  });
  const pupilMat = new THREE.MeshStandardMaterial({ color: 0x0a0d12, roughness: 0.1 });
  [-1, 1].forEach((side) => {
    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 10), irisMat);
    iris.position.set(side * 0.155, 1.5, 0.56);
    birdGroup.add(iris);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), pupilMat);
    pupil.position.set(side * 0.185, 1.5, 0.585);
    birdGroup.add(pupil);
  });

  // 6. Cere & Beak
  const cere = new THREE.Mesh(
    new THREE.SphereGeometry(0.055, 8, 8),
    new THREE.MeshStandardMaterial({ color: 0xf1ebe0, roughness: 0.7 })
  );
  cere.position.set(0, 1.47, 0.64);
  cere.scale.set(1.2, 0.75, 0.85);
  birdGroup.add(cere);

  const beak = new THREE.Mesh(
    new THREE.ConeGeometry(0.052, 0.22, 8),
    new THREE.MeshStandardMaterial({ color: 0x262a30, roughness: 0.35, metalness: 0.25 })
  );
  beak.rotation.x = Math.PI * 0.52;
  beak.position.set(0, 1.43, 0.74);
  birdGroup.add(beak);

  // 7. Distinct Path Head Crest / Crown
  if (opts.path === 'hawk') {
    for (let i = 0; i < 3; i++) {
      const blade = new THREE.Mesh(new THREE.ConeGeometry(0.045 - i * 0.008, 0.28 + i * 0.04, 6), accentMat);
      blade.position.set((i - 1) * 0.06, 1.7 + (i === 1 ? 0.05 : 0), 0.34 - i * 0.02);
      blade.rotation.x = -0.82;
      birdGroup.add(blade);
    }
  } else if (opts.path === 'fortress') {
    const helm = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.042, 8, 16, Math.PI), armorMat);
    helm.position.set(0, 1.62, 0.42);
    helm.rotation.x = 0.25;
    birdGroup.add(helm);
    const shieldGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.08, 0), accentMat);
    shieldGem.position.set(0, 1.71, 0.54);
    birdGroup.add(shieldGem);
  } else {
    const crownBand = new THREE.Mesh(new THREE.TorusGeometry(0.155, 0.025, 8, 20), armorMat);
    crownBand.position.set(0, 1.66, 0.43);
    crownBand.rotation.x = Math.PI / 2 - 0.12;
    birdGroup.add(crownBand);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.13, 5), armorMat);
      spike.position.set(Math.cos(a) * 0.145, 1.73, 0.43 + Math.sin(a) * 0.145);
      birdGroup.add(spike);
    }
  }

  // 8. Articulated Left & Right Wings (with layered feathers & golden pauldrons!)
  const makeWing = (side: -1 | 1): THREE.Group => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.34, 1.12, 0.06);

    // Shoulder armor pauldron
    const pauldron = new THREE.Mesh(
      new THREE.SphereGeometry(0.21, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.55),
      armorMat
    );
    pauldron.rotation.z = side * -0.9;
    pauldron.position.set(side * 0.05, 0.06, 0.05);
    pauldron.scale.set(1.0, 0.65, 1.15);
    pauldron.castShadow = true;
    pivot.add(pauldron);

    // Primary wing blade (ExtrudeGeometry for sleek airfoil silhouette!)
    const wingShape = new THREE.Shape();
    wingShape.moveTo(0, 0.08);
    wingShape.quadraticCurveTo(0.42, 0.2, 0.88, -0.05);
    wingShape.lineTo(0.76, -0.32);
    wingShape.quadraticCurveTo(0.32, -0.26, 0, -0.14);
    wingShape.closePath();

    const wingGeo = new THREE.ExtrudeGeometry(wingShape, {
      depth: 0.05,
      bevelEnabled: true,
      bevelThickness: 0.02,
      bevelSize: 0.015,
      bevelSegments: 2,
    });
    const wingMesh = new THREE.Mesh(wingGeo, plumageMat);
    wingMesh.rotation.x = Math.PI / 2 - 0.18;
    if (side === -1) {
      wingMesh.scale.x = -1;
    }
    wingMesh.position.set(0, 0, -0.02);
    wingMesh.castShadow = true;
    pivot.add(wingMesh);

    // Dark wingtip feather trim
    const tipGeo = new THREE.BoxGeometry(0.46, 0.04, 0.2);
    const tip = new THREE.Mesh(tipGeo, darkFeatherMat);
    tip.position.set(side * 0.66, -0.06, -0.18);
    tip.rotation.y = side * -0.32;
    tip.rotation.z = side * -0.12;
    pivot.add(tip);

    // Path-tier glowing feather stripe
    if (pathTier >= 1) {
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.025, 0.06), accentMat);
      stripe.position.set(side * 0.45, 0.04, 0.02);
      stripe.rotation.y = side * -0.18;
      pivot.add(stripe);
    }

    return pivot;
  };

  const leftWing = makeWing(-1);
  const rightWing = makeWing(1);
  birdGroup.add(leftWing, rightWing);

  // 9. Layered Fan Tail
  const tailGroup = new THREE.Group();
  tailGroup.position.set(0, 0.72, -0.45);
  [-0.22, 0, 0.22].forEach((angle, idx) => {
    const feather = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, 0.035, 0.62),
      idx === 1 ? darkFeatherMat : plumageMat
    );
    feather.position.set(Math.sin(angle) * 0.14, 0, -0.25);
    feather.rotation.y = angle;
    feather.rotation.x = 0.2;
    feather.castShadow = true;
    tailGroup.add(feather);
  });
  birdGroup.add(tailGroup);

  // 10. Legs & Golden Rings
  const legMat = new THREE.MeshStandardMaterial({ color: 0xc95d4c, roughness: 0.55 });
  const ringMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.92, roughness: 0.18 });
  [-0.14, 0.14].forEach((x) => {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.024, 0.42, 8), legMat);
    leg.position.set(x, 0.42, 0.04);
    birdGroup.add(leg);
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.038, 0.012, 6, 12), ringMat);
    band.rotation.x = Math.PI / 2;
    band.position.set(x, 0.34, 0.04);
    birdGroup.add(band);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.03, 0.16), legMat);
    foot.position.set(x, 0.22, 0.08);
    birdGroup.add(foot);
  });

  // 11. Floating Halo Ring for high-tier or Commander birds
  let haloMesh: THREE.Mesh | null = null;
  if (stars >= 4 || opts.path === 'commander' || pathTier >= 2) {
    haloMesh = new THREE.Mesh(
      new THREE.TorusGeometry(0.46, 0.022, 8, 32),
      new THREE.MeshStandardMaterial({
        color: rarityHex,
        emissive: rarityHex,
        emissiveIntensity: 0.65,
        metalness: 0.9,
        roughness: 0.15,
      })
    );
    haloMesh.position.set(0, 1.88, 0.15);
    haloMesh.rotation.x = Math.PI / 2 - 0.15;
    birdGroup.add(haloMesh);
  }

  root.add(birdGroup);

  // 12. Optional Marble & Brass Pedestal (grounded flush at y = 0)
  if (opts.withPedestal) {
    const pedBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.92, 1.05, 0.18, 28),
      new THREE.MeshStandardMaterial({ color: 0x1c242f, roughness: 0.52, metalness: 0.3 })
    );
    pedBase.position.y = 0.09;
    pedBase.receiveShadow = true;
    root.add(pedBase);

    const pedTop = new THREE.Mesh(
      new THREE.CylinderGeometry(0.76, 0.86, 0.08, 28),
      new THREE.MeshStandardMaterial({ color: 0x26313f, roughness: 0.38, metalness: 0.45 })
    );
    pedTop.position.y = 0.2;
    pedTop.receiveShadow = true;
    root.add(pedTop);

    const glowRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.84, 0.025, 8, 36),
      new THREE.MeshStandardMaterial({
        color: rarityHex,
        emissive: rarityHex,
        emissiveIntensity: 0.8,
        metalness: 0.8,
        roughness: 0.2,
      })
    );
    glowRing.rotation.x = Math.PI / 2;
    glowRing.position.y = 0.21;
    root.add(glowRing);
  }

  // 13. Orbiting 3D Golden Stars matching exact star level (1★..5★)
  const starOrbit = new THREE.Group();
  starOrbit.position.y = 1.96;
  for (let i = 0; i < stars; i++) {
    const a = (i / stars) * Math.PI * 2;
    const star = makeStarMesh(0xfbbf24, 0.11);
    star.position.set(Math.cos(a) * 0.92, Math.sin(a * 2) * 0.06, Math.sin(a) * 0.92);
    starOrbit.add(star);
  }
  root.add(starOrbit);

  // 14. Orbiting Medal Gems for earned medals
  const medalOrbit = new THREE.Group();
  medalOrbit.position.y = 0.55;
  const medalColors = [0x4fb39a, 0x7aa2f7, 0xe05a47, 0xf59e0b, 0xc084fc, 0xfbbf24];
  for (let i = 0; i < medalsCount; i++) {
    const a = (i / Math.max(1, medalsCount)) * Math.PI * 2;
    const gem = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.085, 0),
      new THREE.MeshStandardMaterial({
        color: medalColors[i % medalColors.length],
        emissive: medalColors[i % medalColors.length],
        emissiveIntensity: 0.55,
        metalness: 0.75,
        roughness: 0.18,
      })
    );
    gem.position.set(Math.cos(a) * 1.12, 0, Math.sin(a) * 1.12);
    medalOrbit.add(gem);
  }
  root.add(medalOrbit);

  if (opts.scale && opts.scale !== 1) {
    root.scale.setScalar(opts.scale);
  }

  return {
    root,
    birdGroup,
    leftWing,
    rightWing,
    tailGroup,
    starOrbit,
    medalOrbit,
    haloMesh,
  };
}

export interface CitadelBuildResult {
  root: THREE.Group;
  shieldDome: THREE.Mesh | null;
  flockGroup: THREE.Group;
  beaconLight: THREE.Mesh;
  hitMeshes: { mesh: THREE.Object3D; key: BuildingKey }[];
}

export function buildKingdomCitadel3D(
  buildings: Record<BuildingKey, { level: number }>,
  shieldActive: boolean
): CitadelBuildResult {
  const root = new THREE.Group();
  const hitMeshes: { mesh: THREE.Object3D; key: BuildingKey }[] = [];

  const stoneMat = new THREE.MeshStandardMaterial({ color: 0xc5b293, roughness: 0.88, metalness: 0.04 });
  const darkStoneMat = new THREE.MeshStandardMaterial({ color: 0x6e6250, roughness: 0.85, metalness: 0.08 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x7b4c2a, roughness: 0.76, metalness: 0.06 });
  const trimWoodMat = new THREE.MeshStandardMaterial({ color: 0x52311b, roughness: 0.8, metalness: 0.05 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xd9a558, metalness: 0.9, roughness: 0.22 });
  const emeraldMat = new THREE.MeshStandardMaterial({ color: 0x1f6f5c, roughness: 0.52, metalness: 0.2 });
  const crimsonMat = new THREE.MeshStandardMaterial({ color: 0xb84638, roughness: 0.58, metalness: 0.1 });
  const winGlowMat = new THREE.MeshStandardMaterial({
    color: 0xffd27a,
    emissive: 0xffa733,
    emissiveIntensity: 0.95,
    roughness: 0.2,
  });

  // Extended sunlit rooftop courtyard terrain (never floating box in void)
  const terrain = new THREE.Mesh(
    new THREE.CircleGeometry(72, 40),
    new THREE.MeshStandardMaterial({ color: 0x453b31, roughness: 0.96, metalness: 0.02 })
  );
  terrain.rotation.x = -Math.PI / 2;
  terrain.position.y = -0.05;
  terrain.receiveShadow = true;
  root.add(terrain);

  // Raised octagonal main fortress terrace
  const terrace = new THREE.Mesh(
    new THREE.CylinderGeometry(8.8, 9.6, 0.45, 8),
    darkStoneMat
  );
  terrace.position.y = 0.2;
  terrace.receiveShadow = true;
  root.add(terrace);

  const innerFloor = new THREE.Mesh(
    new THREE.CylinderGeometry(8.2, 8.2, 0.08, 8),
    stoneMat
  );
  innerFloor.position.y = 0.44;
  innerFloor.receiveShadow = true;
  root.add(innerFloor);

  // Outer low parapet wall segments around terrace
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.65, 1.05, 0.65), darkStoneMat);
    pillar.position.set(Math.cos(a) * 8.15, 0.92, Math.sin(a) * 8.15);
    pillar.castShadow = true;
    root.add(pillar);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.3, 4), brassMat);
    cap.rotation.y = Math.PI / 4;
    cap.position.set(Math.cos(a) * 8.15, 1.6, Math.sin(a) * 8.15);
    root.add(cap);
  }

  // Surrounding distant Cairo rooftop silhouettes for natural horizon depth
  const neighMat = new THREE.MeshStandardMaterial({ color: 0x56483b, roughness: 0.95 });
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    const r = 18 + (i % 3) * 6;
    const h = 2.6 + (i % 4) * 1.4;
    const w = 3.2 + (i % 3) * 1.1;
    const blk = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), neighMat);
    blk.position.set(Math.cos(a) * r, h / 2 - 0.1, Math.sin(a) * r);
    blk.rotation.y = a;
    root.add(blk);
  }

  // 1. CENTER: CITADEL (قلعة الغية الرئيسية)
  const cLvl = buildings.citadel?.level || 1;
  const citadelGroup = new THREE.Group();
  citadelGroup.position.set(0, 0.48, 0);
  const cHeight = 2.8 + cLvl * 0.28;
  const cBase = new THREE.Mesh(new THREE.BoxGeometry(3.8, 1.2, 3.8), stoneMat);
  cBase.position.y = 0.6;
  cBase.castShadow = true;
  cBase.receiveShadow = true;
  citadelGroup.add(cBase);

  const cBody = new THREE.Mesh(new THREE.BoxGeometry(3.1, cHeight, 3.1), woodMat);
  cBody.position.y = 1.2 + cHeight / 2;
  cBody.castShadow = true;
  citadelGroup.add(cBody);

  // Wooden lattice balcony rim
  const balcony = new THREE.Mesh(new THREE.BoxGeometry(3.65, 0.24, 3.65), trimWoodMat);
  balcony.position.y = 1.2 + cHeight;
  balcony.castShadow = true;
  citadelGroup.add(balcony);

  // Arched glowing windows on 4 faces
  for (let f = 0; f < 4; f++) {
    const a = (f * Math.PI) / 2;
    const win = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.85, 0.08), winGlowMat);
    win.position.set(Math.sin(a) * 1.56, 2.2, Math.cos(a) * 1.56);
    win.rotation.y = a;
    citadelGroup.add(win);
  }

  // Grand Ottoman/Egyptian loft dome via LatheGeometry
  const domePts = [
    new THREE.Vector2(0, 1.55),
    new THREE.Vector2(0.35, 1.38),
    new THREE.Vector2(0.85, 1.05),
    new THREE.Vector2(1.18, 0.55),
    new THREE.Vector2(1.22, 0),
  ];
  const dome = new THREE.Mesh(new THREE.LatheGeometry(domePts, 20), emeraldMat);
  dome.position.y = 1.32 + cHeight;
  dome.castShadow = true;
  citadelGroup.add(dome);

  const finial = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.85, 10), brassMat);
  finial.position.y = 3.25 + cHeight;
  citadelGroup.add(finial);

  // Corner turrets appear at level 2+
  if (cLvl >= 2) {
    [
      [-1.55, -1.55],
      [1.55, -1.55],
      [-1.55, 1.55],
      [1.55, 1.55],
    ].forEach(([tx, tz]) => {
      const tur = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 1.1, 10), woodMat);
      tur.position.set(tx, 1.85 + cHeight, tz);
      citadelGroup.add(tur);
      const tCap = new THREE.Mesh(new THREE.ConeGeometry(0.4, 0.55, 10), brassMat);
      tCap.position.set(tx, 2.65 + cHeight, tz);
      citadelGroup.add(tCap);
    });
  }
  root.add(citadelGroup);
  hitMeshes.push({ mesh: citadelGroup, key: 'citadel' });

  // 2. TRAINING YARD (ميدان التدريب الجوي) — Front-Right
  const trLvl = buildings.training?.level || 1;
  const trainGroup = new THREE.Group();
  trainGroup.position.set(4.6, 0.48, 2.6);
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 1.9, 0.2, 20), trimWoodMat);
  ring.position.y = 0.1;
  ring.receiveShadow = true;
  trainGroup.add(ring);

  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 2.4 + trLvl * 0.18, 8), woodMat);
  pole.position.y = (2.4 + trLvl * 0.18) / 2;
  pole.castShadow = true;
  trainGroup.add(pole);

  const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.06, 8, 20), crimsonMat);
  hoop.position.set(0.65, 1.8 + trLvl * 0.1, 0);
  trainGroup.add(hoop);

  const flag = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.46, 0.05), crimsonMat);
  flag.position.set(0.5, 2.3 + trLvl * 0.16, 0);
  trainGroup.add(flag);
  root.add(trainGroup);
  hitMeshes.push({ mesh: trainGroup, key: 'training' });

  // 3. WATCHTOWER & SHIELD (برج المراقبة والدرع) — Back-Right
  const twLvl = buildings.tower?.level || 1;
  const towerGroup = new THREE.Group();
  towerGroup.position.set(4.4, 0.48, -3.5);
  const twH = 3.2 + twLvl * 0.3;
  const twBody = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 1.05, twH, 8), darkStoneMat);
  twBody.position.y = twH / 2;
  twBody.castShadow = true;
  towerGroup.add(twBody);

  const twDeck = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 0.9, 0.3, 8), woodMat);
  twDeck.position.y = twH + 0.12;
  towerGroup.add(twDeck);

  const beaconLight = new THREE.Mesh(new THREE.OctahedronGeometry(0.36, 0), winGlowMat);
  beaconLight.position.y = twH + 0.72;
  towerGroup.add(beaconLight);

  const twRoof = new THREE.Mesh(new THREE.ConeGeometry(1.12, 0.75, 8), brassMat);
  twRoof.position.y = twH + 1.4;
  towerGroup.add(twRoof);
  root.add(towerGroup);
  hitMeshes.push({ mesh: towerGroup, key: 'tower' });

  // 4. NESTS / DOVECOTE (العشوش والفقاسة الملكية) — Front-Left
  const nLvl = buildings.nests?.level || 1;
  const nestsGroup = new THREE.Group();
  nestsGroup.position.set(-4.6, 0.48, 2.6);
  const nH = 1.9 + nLvl * 0.22;
  const nBody = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.35, nH, 12), stoneMat);
  nBody.position.y = nH / 2;
  nBody.castShadow = true;
  nestsGroup.add(nBody);

  const nDome = new THREE.Mesh(
    new THREE.SphereGeometry(1.12, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2),
    woodMat
  );
  nDome.position.y = nH;
  nestsGroup.add(nDome);

  // Perch sticks jutting out like classic Egyptian pigeon towers
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const perch = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.65, 6), trimWoodMat);
    perch.rotation.z = Math.PI / 2;
    perch.rotation.y = a;
    perch.position.set(Math.cos(a) * 1.38, nH * 0.68, Math.sin(a) * 1.38);
    nestsGroup.add(perch);
  }
  root.add(nestsGroup);
  hitMeshes.push({ mesh: nestsGroup, key: 'nests' });

  // 5. STOREHOUSE (مخزن الكُلفة والغنائم) — Back-Left
  const sLvl = buildings.store?.level || 1;
  const storeGroup = new THREE.Group();
  storeGroup.position.set(-4.4, 0.48, -3.5);
  const sW = 2.6 + Math.min(0.8, sLvl * 0.08);
  const sBody = new THREE.Mesh(new THREE.BoxGeometry(sW, 1.7 + sLvl * 0.12, 2.2), woodMat);
  sBody.position.y = (1.7 + sLvl * 0.12) / 2;
  sBody.castShadow = true;
  storeGroup.add(sBody);

  const sRoof = new THREE.Mesh(new THREE.ConeGeometry(sW * 0.78, 0.95, 4), trimWoodMat);
  sRoof.rotation.y = Math.PI / 4;
  sRoof.position.y = 2.1 + sLvl * 0.12;
  storeGroup.add(sRoof);

  // Grain sacks at doorway
  for (let i = 0; i < 3; i++) {
    const sack = new THREE.Mesh(
      new THREE.SphereGeometry(0.32, 10, 8),
      new THREE.MeshStandardMaterial({ color: 0xc29e67, roughness: 0.92 })
    );
    sack.scale.set(1, 1.2, 0.9);
    sack.position.set(-0.6 + i * 0.55, 0.28, 1.4);
    storeGroup.add(sack);
  }
  root.add(storeGroup);
  hitMeshes.push({ mesh: storeGroup, key: 'store' });

  // Optional translucent 3D Shield Dome when shield is active
  let shieldDome: THREE.Mesh | null = null;
  if (shieldActive) {
    shieldDome = new THREE.Mesh(
      new THREE.SphereGeometry(9.2, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.55),
      new THREE.MeshPhysicalMaterial({
        color: 0x4fb39a,
        transparent: true,
        opacity: 0.14,
        roughness: 0.1,
        metalness: 0.1,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    shieldDome.position.y = 0.2;
    root.add(shieldDome);
  }

  // Soaring 3D ambient flock circling above the citadel
  const flockGroup = new THREE.Group();
  for (let i = 0; i < 8; i++) {
    const p = new THREE.Group();
    const b = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.45, 6), stoneMat);
    b.rotation.x = Math.PI / 2;
    const lw = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.03, 0.18), stoneMat);
    lw.position.x = -0.22;
    const rw = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.03, 0.18), stoneMat);
    rw.position.x = 0.22;
    p.add(b, lw, rw);
    p.userData = {
      angle: (i / 8) * Math.PI * 2,
      radius: 4.5 + (i % 3) * 1.4,
      height: 7.2 + (i % 4) * 0.6,
      speed: 0.45 + (i % 3) * 0.12,
    };
    flockGroup.add(p);
  }
  root.add(flockGroup);

  return { root, shieldDome, flockGroup, beaconLight, hitMeshes };
}
