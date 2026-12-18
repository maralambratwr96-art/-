import * as THREE from 'three';
import { BuildingSpec } from '../data/worldData';
import { ProceduralTextures } from './textures';

export interface AvatarRig {
  group: THREE.Group;
  bodyPivot: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  radarRing: THREE.Mesh;
  shirtMesh: THREE.Mesh;
  setShirtColor: (hex: string) => void;
}

export interface PigeonRig {
  group: THREE.Group;
  leftWing: THREE.Group;
  rightWing: THREE.Group;
  phase: number;
  orbitCenter: THREE.Vector3;
  orbitRadius: number;
  orbitHeight: number;
  orbitSpeed: number;
  heightWave: number;
  isBurstOnly: boolean;
  feedSlot: number; // >=0 means currently swooping down to eat scattered grain
}

export interface LoftFlagRig {
  pivot: THREE.Group;
  phase: number;
}

// Composite articulated 3D avatar (shoes, legs, torso/galabeya, collar, arms, hands, neck, head, eyes, hair/cap, radar ring, contact shadow)
export function createAvatarGroup(
  textures: ProceduralTextures,
  options: {
    shirtColor: string;
    pantsColor: string;
    skinTone: number;
    hairColor: number;
    hasCap?: boolean;
    capColor?: string;
    isGalabeya?: boolean;
    ringColor: number;
    castShadow?: boolean;
  }
): AvatarRig {
  const group = new THREE.Group();
  const bodyPivot = new THREE.Group();
  group.add(bodyPivot);

  const skinMat = new THREE.MeshStandardMaterial({
    color: options.skinTone,
    roughness: 0.72,
    metalness: 0.02,
  });
  const shirtMat = new THREE.MeshStandardMaterial({
    color: options.shirtColor,
    roughness: 0.85,
    metalness: 0.05,
  });
  const pantsMat = new THREE.MeshStandardMaterial({
    color: options.pantsColor,
    roughness: 0.9,
    metalness: 0.03,
  });
  const shoeMat = new THREE.MeshStandardMaterial({
    color: 0x1d1c1a,
    roughness: 0.55,
    metalness: 0.12,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: options.hairColor,
    roughness: 0.9,
    metalness: 0.0,
  });

  // Legs
  const makeLeg = (xOffset: number) => {
    const legPivot = new THREE.Group();
    legPivot.position.set(xOffset, 0.76, 0);
    const thigh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.115, 0.095, 0.68, 10),
      pantsMat
    );
    thigh.position.y = -0.34;
    thigh.castShadow = !!options.castShadow;
    legPivot.add(thigh);

    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.1, 0.27), shoeMat);
    shoe.position.set(0, -0.71, 0.045);
    shoe.castShadow = !!options.castShadow;
    legPivot.add(shoe);

    return legPivot;
  };

  const leftLeg = makeLeg(-0.14);
  const rightLeg = makeLeg(0.14);
  bodyPivot.add(leftLeg, rightLeg);

  // Torso (either casual jacket/shirt or Egyptian galabeya for elder fancier)
  let shirtMesh: THREE.Mesh;
  if (options.isGalabeya) {
    shirtMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.27, 0.37, 1.15, 14),
      shirtMat
    );
    shirtMesh.position.y = 0.84;
  } else {
    shirtMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.27, 0.24, 0.68, 12),
      shirtMat
    );
    shirtMesh.position.y = 1.09;
    // Belt accent
    const belt = new THREE.Mesh(
      new THREE.CylinderGeometry(0.248, 0.248, 0.06, 12),
      shoeMat
    );
    belt.position.y = 0.77;
    bodyPivot.add(belt);
  }
  shirtMesh.castShadow = !!options.castShadow;
  shirtMesh.receiveShadow = true;
  bodyPivot.add(shirtMesh);

  // Collar / scarf accent
  const collar = new THREE.Mesh(
    new THREE.TorusGeometry(0.14, 0.04, 8, 16),
    new THREE.MeshStandardMaterial({
      color: options.isGalabeya ? 0xe6dbc5 : 0x26292e,
      roughness: 0.78,
    })
  );
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 1.41;
  bodyPivot.add(collar);

  // Arms
  const makeArm = (xOffset: number) => {
    const armPivot = new THREE.Group();
    armPivot.position.set(xOffset, 1.35, 0);
    const sleeve = new THREE.Mesh(
      new THREE.CylinderGeometry(0.085, 0.072, 0.54, 10),
      shirtMat
    );
    sleeve.position.y = -0.25;
    sleeve.castShadow = !!options.castShadow;
    armPivot.add(sleeve);

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.068, 10, 8), skinMat);
    hand.position.y = -0.54;
    armPivot.add(hand);

    return armPivot;
  };
  const leftArm = makeArm(-0.32);
  const rightArm = makeArm(0.32);
  bodyPivot.add(leftArm, rightArm);

  // Neck + Head
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.095, 0.14, 10), skinMat);
  neck.position.y = 1.47;
  bodyPivot.add(neck);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.215, 16, 14), skinMat);
  head.position.y = 1.66;
  head.castShadow = !!options.castShadow;
  bodyPivot.add(head);

  // Eyes facing +Z
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x151414, roughness: 0.3 });
  const leftEye = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 8), eyeMat);
  leftEye.position.set(-0.07, 1.68, 0.19);
  const rightEye = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 8), eyeMat);
  rightEye.position.set(0.07, 1.68, 0.19);
  bodyPivot.add(leftEye, rightEye);

  // Hair or Cap
  if (options.hasCap) {
    const capMat = new THREE.MeshStandardMaterial({
      color: options.capColor || '#26303d',
      roughness: 0.72,
    });
    const capCrown = new THREE.Mesh(
      new THREE.SphereGeometry(0.228, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.56),
      capMat
    );
    capCrown.position.y = 1.69;
    capCrown.castShadow = !!options.castShadow;
    bodyPivot.add(capCrown);

    if (!options.isGalabeya) {
      const brim = new THREE.Mesh(
        new THREE.CylinderGeometry(0.2, 0.21, 0.03, 12, 1, false, -0.7, 1.4),
        capMat
      );
      brim.position.set(0, 1.72, 0.14);
      brim.rotation.x = 0.08;
      bodyPivot.add(brim);
    }
  } else {
    const hair = new THREE.Mesh(
      new THREE.SphereGeometry(0.226, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55),
      hairMat
    );
    hair.position.set(0, 1.69, -0.015);
    bodyPivot.add(hair);
  }

  // Soft contact shadow plane
  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(1.5, 1.5),
    new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      depthWrite: false,
      opacity: 0.55,
    })
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.02;
  group.add(shadowPlane);

  // Ground radar ring (honors user's RingGeometry radar motif around each fancier)
  const radarRing = new THREE.Mesh(
    new THREE.RingGeometry(0.95, 1.12, 36),
    new THREE.MeshBasicMaterial({
      color: options.ringColor,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    })
  );
  radarRing.rotation.x = -Math.PI / 2;
  radarRing.position.y = 0.04;
  group.add(radarRing);

  return {
    group,
    bodyPivot,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    radarRing,
    shirtMesh,
    setShirtColor: (hex: string) => {
      (shirtMesh.material as THREE.MeshStandardMaterial).color.set(hex);
    },
  };
}

// Multi-part Cairo residential apartment building + ground storefront + rooftop wooden pigeon loft (غية حمام)
export function createBuildingGroup(
  spec: BuildingSpec,
  textures: ProceduralTextures,
  nightMaterials: THREE.MeshStandardMaterial[],
  loftFlags?: LoftFlagRig[]
): THREE.Group {
  const group = new THREE.Group();
  group.position.set(spec.x, 0, spec.z);

  const facadeTex = textures.getFacadeTextures(spec.wallColor, spec.trimColor, spec.styleVariant);

  // Base ground plinth / sidewalk skirt
  const plinth = new THREE.Mesh(
    new THREE.BoxGeometry(spec.w + 1.2, 0.35, spec.d + 1.2),
    new THREE.MeshStandardMaterial({ color: 0x7e766b, roughness: 0.92 })
  );
  plinth.position.y = 0.175;
  plinth.receiveShadow = true;
  group.add(plinth);

  // Main tower body with lit night windows emissiveMap
  const wallMat = new THREE.MeshStandardMaterial({
    map: facadeTex.map,
    emissive: new THREE.Color(0xffbe70),
    emissiveMap: facadeTex.emissiveMap,
    emissiveIntensity: 0.08,
    roughness: 0.88,
    metalness: 0.02,
  });
  nightMaterials.push(wallMat);

  const body = new THREE.Mesh(new THREE.BoxGeometry(spec.w, spec.h, spec.d), wallMat);
  body.position.y = spec.h / 2 + 0.3;
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  // Rooftop parapet trim
  const trimMat = new THREE.MeshStandardMaterial({
    color: spec.trimColor,
    roughness: 0.82,
    metalness: 0.02,
  });
  const roofCap = new THREE.Mesh(new THREE.BoxGeometry(spec.w + 0.35, 0.7, spec.d + 0.35), trimMat);
  roofCap.position.y = spec.h + 0.35;
  roofCap.receiveShadow = true;
  roofCap.castShadow = true;
  group.add(roofCap);

  // Subtle recessed dark roof deck
  const roofDeck = new THREE.Mesh(
    new THREE.BoxGeometry(spec.w - 0.6, 0.15, spec.d - 0.6),
    new THREE.MeshStandardMaterial({ color: 0x5c5750, roughness: 0.95 })
  );
  roofDeck.position.y = spec.h + 0.66;
  roofDeck.receiveShadow = true;
  group.add(roofDeck);

  // Ground-floor awning/shop fascia for landmark buildings
  if (spec.shopLabel) {
    const awningMat = new THREE.MeshStandardMaterial({
      map: spec.shopLabel.includes('قهوة') ? textures.awningStripe : undefined,
      color: spec.shopLabel.includes('قهوة') ? 0xffffff : spec.shopColor || '#3d5a80',
      roughness: 0.78,
    });
    const awning = new THREE.Mesh(new THREE.BoxGeometry(spec.w * 0.62, 0.35, 2.2), awningMat);
    awning.position.set(0, 3.1, spec.d / 2 + 0.9);
    awning.rotation.x = 0.22;
    awning.castShadow = true;
    group.add(awning);

    // Warm glowing shopfront window band
    const shopWin = new THREE.Mesh(
      new THREE.BoxGeometry(spec.w * 0.56, 2.4, 0.18),
      new THREE.MeshStandardMaterial({
        color: 0x2f2d2a,
        emissive: 0xffc87a,
        emissiveIntensity: 0.22,
        roughness: 0.4,
        metalness: 0.3,
      })
    );
    shopWin.position.set(0, 1.5, spec.d / 2 + 0.06);
    nightMaterials.push(shopWin.material as THREE.MeshStandardMaterial);
    group.add(shopWin);
  }

  // Balcony projections on front & side
  const balMat = new THREE.MeshStandardMaterial({ color: spec.trimColor, roughness: 0.85 });
  const railMat = new THREE.MeshStandardMaterial({ color: 0x2f3338, roughness: 0.45, metalness: 0.65 });
  for (let floor = 1; floor <= 2; floor++) {
    const by = floor * 4.2 + 1.5;
    if (by < spec.h - 1.5) {
      const bal = new THREE.Mesh(new THREE.BoxGeometry(spec.w * 0.4, 0.28, 1.3), balMat);
      bal.position.set(floor % 2 === 0 ? spec.w * 0.18 : -spec.w * 0.18, by, spec.d / 2 + 0.6);
      bal.castShadow = true;
      group.add(bal);

      const rail = new THREE.Mesh(new THREE.BoxGeometry(spec.w * 0.4, 0.72, 0.12), railMat);
      rail.position.set(bal.position.x, by + 0.5, spec.d / 2 + 1.18);
      group.add(rail);
    }
  }

  // Rooftop water tank + satellite dish on every building
  const tank = new THREE.Mesh(
    new THREE.CylinderGeometry(0.9, 0.9, 1.8, 12),
    new THREE.MeshStandardMaterial({ color: 0xc2cbd4, roughness: 0.35, metalness: 0.4 })
  );
  tank.position.set(spec.w * 0.3, spec.h + 1.6, -spec.d * 0.28);
  tank.castShadow = true;
  group.add(tank);

  // Iconic Cairo rooftop wooden pigeon loft (غية حمام)
  if (spec.hasLoft && spec.loftSize) {
    const loft = createPigeonLoft(spec.loftSize, textures, spec.loftFlagColor || '#e76f51', loftFlags);
    const ox = spec.loftOffset?.x ?? 0;
    const oz = spec.loftOffset?.z ?? 0;
    loft.position.set(ox, spec.h + 0.72, oz);
    group.add(loft);
  }

  return group;
}

// Traditional Egyptian wooden rooftop pigeon loft ("غية حمام خشب")
function createPigeonLoft(
  size: { w: number; d: number; h: number },
  textures: ProceduralTextures,
  flagColor: string,
  loftFlags?: LoftFlagRig[]
): THREE.Group {
  const loft = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({
    map: textures.woodLoft,
    roughness: 0.88,
    metalness: 0.02,
  });
  const beamMat = new THREE.MeshStandardMaterial({ color: 0x4c321c, roughness: 0.92 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x624328, roughness: 0.86 });

  // Four sturdy raised stilts ("قوايم الغية")
  const stiltH = 2.0;
  const corners = [
    [-size.w / 2 + 0.35, -size.d / 2 + 0.35],
    [size.w / 2 - 0.35, -size.d / 2 + 0.35],
    [-size.w / 2 + 0.35, size.d / 2 - 0.35],
    [size.w / 2 - 0.35, size.d / 2 - 0.35],
  ];
  corners.forEach(([cx, cz]) => {
    const stilt = new THREE.Mesh(new THREE.BoxGeometry(0.32, stiltH, 0.32), beamMat);
    stilt.position.set(cx, stiltH / 2, cz);
    stilt.castShadow = true;
    loft.add(stilt);
  });

  // Main elevated slatted wooden cage body
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(size.w, size.h * 0.72, size.d), woodMat);
  cabin.position.y = stiltH + (size.h * 0.72) / 2;
  cabin.castShadow = true;
  cabin.receiveShadow = true;
  loft.add(cabin);

  // Extended landing deck / veranda ("مصطبة الغية")
  const deck = new THREE.Mesh(new THREE.BoxGeometry(size.w + 1.4, 0.22, size.d + 1.8), beamMat);
  deck.position.set(0, stiltH + 0.08, 0.45);
  deck.castShadow = true;
  loft.add(deck);

  // Slanted shade roof overhang
  const overhang = new THREE.Mesh(new THREE.BoxGeometry(size.w + 1.2, 0.24, size.d + 1.2), roofMat);
  overhang.position.y = stiltH + size.h * 0.72 + 0.14;
  overhang.castShadow = true;
  loft.add(overhang);

  // Corner waving bamboo flagpole ("راية / عصاية التسييب")
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.055, 0.075, 4.4, 8),
    new THREE.MeshStandardMaterial({ color: 0xb08b57, roughness: 0.78 })
  );
  pole.position.set(size.w / 2 + 0.35, stiltH + size.h * 0.65 + 1.9, size.d / 2 + 0.3);
  loft.add(pole);

  const flagPivot = new THREE.Group();
  flagPivot.position.set(size.w / 2 + 0.35, stiltH + size.h * 0.65 + 3.6, size.d / 2 + 0.3);
  const flag = new THREE.Mesh(
    new THREE.PlaneGeometry(1.7, 0.9),
    new THREE.MeshStandardMaterial({ color: flagColor, side: THREE.DoubleSide, roughness: 0.85 })
  );
  flag.position.set(0.85, 0, 0);
  flagPivot.add(flag);
  loft.add(flagPivot);
  if (loftFlags) {
    loftFlags.push({ pivot: flagPivot, phase: size.w * 0.9 + flagColor.charCodeAt(1) });
  }

  return loft;
}

// Articulated flying 3D pigeon with flapping wings
export function createPigeonGroup(bodyColor: number, wingTipColor: number): {
  group: THREE.Group;
  leftWing: THREE.Group;
  rightWing: THREE.Group;
} {
  const group = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: bodyColor, roughness: 0.75 });
  const tipMat = new THREE.MeshStandardMaterial({ color: wingTipColor, roughness: 0.8 });

  const torso = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.56, 8), bodyMat);
  torso.rotation.x = Math.PI / 2;
  group.add(torso);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.105, 8, 8), tipMat);
  head.position.set(0, 0.08, 0.24);
  group.add(head);

  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.03, 0.26), tipMat);
  tail.position.set(0, 0.02, -0.32);
  group.add(tail);

  const makeWing = (side: -1 | 1) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.1, 0.04, 0.04);
    const panel = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.035, 0.24), bodyMat);
    panel.position.set(side * 0.29, 0, -0.02);
    pivot.add(panel);
    const tip = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.03, 0.18), tipMat);
    tip.position.set(side * 0.62, 0, -0.05);
    pivot.add(tip);
    return pivot;
  };

  const leftWing = makeWing(-1);
  const rightWing = makeWing(1);
  group.add(leftWing, rightWing);

  return { group, leftWing, rightWing };
}

// Neighborhood ficus/palm tree
export function createTreeGroup(height = 6.5): THREE.Group {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.3, height * 0.55, 8),
    new THREE.MeshStandardMaterial({ color: 0x5c4634, roughness: 0.94 })
  );
  trunk.position.y = (height * 0.55) / 2;
  trunk.castShadow = true;
  g.add(trunk);

  const foliageMat1 = new THREE.MeshStandardMaterial({ color: 0x3b6040, roughness: 0.88 });
  const foliageMat2 = new THREE.MeshStandardMaterial({ color: 0x4b744e, roughness: 0.86 });

  const crown1 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.85, 0), foliageMat1);
  crown1.position.y = height * 0.68;
  crown1.scale.set(1.1, 0.85, 1.05);
  crown1.castShadow = true;
  g.add(crown1);

  const crown2 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.3, 0), foliageMat2);
  crown2.position.set(0.65, height * 0.82, 0.4);
  crown2.castShadow = true;
  g.add(crown2);

  return g;
}

// Warm Cairo street lamp with emissive bulb head
export function createStreetLampGroup(bulbMaterials: THREE.MeshStandardMaterial[]): THREE.Group {
  const g = new THREE.Group();
  const metalMat = new THREE.MeshStandardMaterial({
    color: 0x2a2f36,
    roughness: 0.45,
    metalness: 0.72,
  });
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.13, 6.2, 8), metalMat);
  pole.position.y = 3.1;
  pole.castShadow = true;
  g.add(pole);

  const arm = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.09, 0.09), metalMat);
  arm.position.set(0.55, 6.1, 0);
  g.add(arm);

  const bulbMat = new THREE.MeshStandardMaterial({
    color: 0xfff3d4,
    emissive: 0xffb95c,
    emissiveIntensity: 0.25,
    roughness: 0.2,
  });
  bulbMaterials.push(bulbMat);
  const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.16, 0.28), bulbMat);
  bulb.position.set(1.1, 6.02, 0);
  g.add(bulb);

  return g;
}

// Egyptian street café table & wooden chairs ("ترابيزة قهوة الغواة")
export function createCafeTableSet(): THREE.Group {
  const g = new THREE.Group();
  const metalMat = new THREE.MeshStandardMaterial({ color: 0x3b4048, roughness: 0.4, metalness: 0.65 });
  const topMat = new THREE.MeshStandardMaterial({ color: 0xcbbca4, roughness: 0.65 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x6f4b2f, roughness: 0.85 });

  const tableBase = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.22, 0.74, 8), metalMat);
  tableBase.position.y = 0.37;
  g.add(tableBase);

  const tableTop = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.05, 16), topMat);
  tableTop.position.y = 0.75;
  tableTop.castShadow = true;
  g.add(tableTop);

  // Two small tea glasses on the table
  const glassMat = new THREE.MeshStandardMaterial({ color: 0xb95322, roughness: 0.2, metalness: 0.15 });
  const cup1 = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.032, 0.1, 8), glassMat);
  cup1.position.set(-0.14, 0.82, 0.1);
  const cup2 = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.032, 0.1, 8), glassMat);
  cup2.position.set(0.16, 0.82, -0.08);
  g.add(cup1, cup2);

  // 3 café chairs
  for (let i = 0; i < 3; i++) {
    const angle = (i * Math.PI * 2) / 3 + 0.4;
    const chair = new THREE.Group();
    chair.position.set(Math.cos(angle) * 0.92, 0, Math.sin(angle) * 0.92);
    chair.rotation.y = -angle - Math.PI / 2;

    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.06, 0.42), woodMat);
    seat.position.y = 0.45;
    seat.castShadow = true;
    chair.add(seat);

    const back = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.06), woodMat);
    back.position.set(0, 0.68, -0.18);
    chair.add(back);

    const legGeo = new THREE.BoxGeometry(0.05, 0.45, 0.05);
    [
      [-0.17, -0.17],
      [0.17, -0.17],
      [-0.17, 0.17],
      [0.17, 0.17],
    ].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(legGeo, metalMat);
      leg.position.set(lx, 0.225, lz);
      chair.add(leg);
    });

    g.add(chair);
  }

  return g;
}

// Iconic Egyptian traditional mud-brick/plaster dovecote tower ("برج حمام بلدي") centerpiece for central plaza
export function createEgyptianDovecoteGroup(): THREE.Group {
  const g = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0xb8ab94, roughness: 0.9 });
  const plasterMat = new THREE.MeshStandardMaterial({ color: 0xe6dac5, roughness: 0.88 });
  const clayMat = new THREE.MeshStandardMaterial({ color: 0xb3643b, roughness: 0.85 });
  const holeMat = new THREE.MeshStandardMaterial({ color: 0x2a2018, roughness: 0.95 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x6b4728, roughness: 0.86 });

  // Stepped octagonal pedestal
  const base1 = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.5, 0.55, 8), stoneMat);
  base1.position.y = 0.275;
  base1.receiveShadow = true;
  base1.castShadow = true;
  g.add(base1);

  const base2 = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.35, 1.5, 8), stoneMat);
  base2.position.y = 1.25;
  base2.castShadow = true;
  base2.receiveShadow = true;
  g.add(base2);

  // Lower decorative terracotta band
  const band1 = new THREE.Mesh(new THREE.CylinderGeometry(2.16, 2.16, 0.26, 8), clayMat);
  band1.position.y = 2.02;
  g.add(band1);

  // Main tapered white-plaster dovecote body
  const tower = new THREE.Mesh(new THREE.CylinderGeometry(1.38, 1.98, 4.6, 12), plasterMat);
  tower.position.y = 4.4;
  tower.castShadow = true;
  tower.receiveShadow = true;
  g.add(tower);

  // Rows of pigeonhole niches + wooden landing perches
  for (let row = 0; row < 3; row++) {
    const ry = 3.25 + row * 1.15;
    const rad = 1.88 - row * 0.16;
    const holes = 8;
    for (let i = 0; i < holes; i++) {
      const a = (i / holes) * Math.PI * 2 + row * 0.25;
      const hole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.2, 8), holeMat);
      hole.rotation.z = Math.PI / 2;
      hole.rotation.y = -a;
      hole.position.set(Math.cos(a) * rad, ry, Math.sin(a) * rad);
      g.add(hole);

      if (i % 2 === 0) {
        const perch = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.06, 0.08), woodMat);
        perch.position.set(Math.cos(a) * (rad + 0.16), ry - 0.14, Math.sin(a) * (rad + 0.16));
        perch.rotation.y = -a;
        g.add(perch);
      }
    }
  }

  // Crown dome + terracotta finial
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(1.52, 1.38, 0.35, 12), clayMat);
  rim.position.y = 6.75;
  g.add(rim);

  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(1.42, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2),
    plasterMat
  );
  dome.position.y = 6.85;
  dome.castShadow = true;
  g.add(dome);

  const spire = new THREE.Mesh(new THREE.ConeGeometry(0.24, 1.1, 8), clayMat);
  spire.position.y = 8.65;
  g.add(spire);

  // Small decorative green planter ring around pedestal corners
  const bushMat = new THREE.MeshStandardMaterial({ color: 0x3b6040, roughness: 0.9 });
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + Math.PI / 4;
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.35, 0.45, 8), clayMat);
    pot.position.set(Math.cos(a) * 3.1, 0.55, Math.sin(a) * 3.1);
    const bush = new THREE.Mesh(new THREE.DodecahedronGeometry(0.42, 0), bushMat);
    bush.position.set(pot.position.x, 0.92, pot.position.z);
    g.add(pot, bush);
  }

  return g;
}

// Classic Egyptian three-wheeled Tuk-Tuk ("توك توك")
export function createTukTukGroup(
  bodyColor: number,
  headlightMaterials: THREE.MeshStandardMaterial[]
): THREE.Group {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({
    color: bodyColor,
    roughness: 0.38,
    metalness: 0.35,
  });
  const blackMat = new THREE.MeshStandardMaterial({
    color: 0x1a1c20,
    roughness: 0.72,
    metalness: 0.12,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x7ea2b8,
    roughness: 0.15,
    metalness: 0.5,
  });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x151515, roughness: 0.9 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xc2c8cf, roughness: 0.3, metalness: 0.8 });

  // Lower chassis tub
  const lower = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.62, 2.35), bodyMat);
  lower.position.set(0, 0.56, -0.05);
  lower.castShadow = true;
  lower.receiveShadow = true;
  g.add(lower);

  // Rear passenger seat back
  const rearCab = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.92, 0.92), blackMat);
  rearCab.position.set(0, 1.18, -0.76);
  rearCab.castShadow = true;
  g.add(rearCab);

  // Front curved fairing + windshield
  const fairing = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.75, 0.42), bodyMat);
  fairing.position.set(0, 0.98, 0.95);
  g.add(fairing);

  const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.62, 0.08), glassMat);
  windshield.position.set(0, 1.56, 0.88);
  windshield.rotation.x = -0.18;
  g.add(windshield);

  // Canvas roof canopy + pillars
  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.14, 2.18), blackMat);
  roof.position.set(0, 1.88, -0.12);
  roof.castShadow = true;
  g.add(roof);

  // Front & Rear wheels
  const makeWheel = (x: number, z: number) => {
    const wg = new THREE.Group();
    wg.position.set(x, 0.32, z);
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.18, 12), tireMat);
    tire.rotation.z = Math.PI / 2;
    tire.castShadow = true;
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.2, 8), rimMat);
    rim.rotation.z = Math.PI / 2;
    wg.add(tire, rim);
    return wg;
  };
  g.add(makeWheel(0, 0.96), makeWheel(-0.68, -0.75), makeWheel(0.68, -0.75));

  // Emissive headlight
  const lightMat = new THREE.MeshStandardMaterial({
    color: 0xfff8dc,
    emissive: 0xffe49e,
    emissiveIntensity: 0.3,
    roughness: 0.2,
  });
  headlightMaterials.push(lightMat);
  const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.1, 10), lightMat);
  lamp.rotation.x = Math.PI / 2;
  lamp.position.set(0, 0.92, 1.18);
  g.add(lamp);

  return g;
}

// Floating collectible item ("كيس كُلفة" or "ريشة ذهبية")
export function createPickupGroup(kind: 'grain' | 'feather'): THREE.Group {
  const g = new THREE.Group();

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.45, 0.62, 24),
    new THREE.MeshBasicMaterial({
      color: kind === 'grain' ? 0xe9c46a : 0x66cfc2,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.05;
  g.add(ring);

  const floatGroup = new THREE.Group();
  floatGroup.position.y = 0.95;
  floatGroup.name = 'floatCore';

  if (kind === 'grain') {
    const sackMat = new THREE.MeshStandardMaterial({ color: 0xc29958, roughness: 0.9 });
    const tieMat = new THREE.MeshStandardMaterial({ color: 0xd97736, roughness: 0.75 });
    const sack = new THREE.Mesh(new THREE.SphereGeometry(0.38, 12, 10), sackMat);
    sack.scale.set(1, 1.18, 0.85);
    const knot = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.28, 8), tieMat);
    knot.position.y = 0.48;
    floatGroup.add(sack, knot);
  } else {
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xf4c078,
      emissive: 0xd99b29,
      emissiveIntensity: 0.45,
      roughness: 0.25,
      metalness: 0.65,
    });
    const vane = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.92, 0.05), goldMat);
    vane.rotation.z = 0.3;
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.035, 1.15, 6), goldMat);
    shaft.rotation.z = 0.3;
    floatGroup.add(vane, shaft);
  }

  g.add(floatGroup);
  return g;
}

// 1. Al-Amal Grand Mosque ("مسجد الأمل الكبير") — courtyard, arched glowing windows, emerald dome & tall minaret
export function createMosqueGroup(nightMaterials: THREE.MeshStandardMaterial[]): THREE.Group {
  const g = new THREE.Group();

  const stoneMat = new THREE.MeshStandardMaterial({ color: 0xc8bfa8, roughness: 0.88 });
  const creamMat = new THREE.MeshStandardMaterial({ color: 0xede5d4, roughness: 0.82 });
  const emeraldMat = new THREE.MeshStandardMaterial({ color: 0x1e6b52, roughness: 0.38, metalness: 0.15 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xd9aa45, roughness: 0.28, metalness: 0.72 });
  const darkWoodMat = new THREE.MeshStandardMaterial({ color: 0x5c3c24, roughness: 0.85 });
  const windowMat = new THREE.MeshStandardMaterial({
    color: 0x3b4d47,
    emissive: 0xffc873,
    emissiveIntensity: 0.2,
    roughness: 0.35,
  });
  nightMaterials.push(windowMat);

  // Courtyard stone plinth
  const courtyard = new THREE.Mesh(new THREE.BoxGeometry(22, 0.35, 19), stoneMat);
  courtyard.position.y = 0.175;
  courtyard.receiveShadow = true;
  g.add(courtyard);

  // Main prayer hall body
  const hall = new THREE.Mesh(new THREE.BoxGeometry(15, 7.6, 13), creamMat);
  hall.position.set(0, 4.15, -1.2);
  hall.castShadow = true;
  hall.receiveShadow = true;
  g.add(hall);

  // Decorative emerald roof cornice parapet
  const cornice = new THREE.Mesh(new THREE.BoxGeometry(15.6, 0.7, 13.6), emeraldMat);
  cornice.position.set(0, 8.2, -1.2);
  g.add(cornice);

  // Front entrance portal + wooden door facing south toward neighborhood
  const portal = new THREE.Mesh(new THREE.BoxGeometry(4.2, 5.2, 1.3), creamMat);
  portal.position.set(0, 2.95, 5.6);
  portal.castShadow = true;
  g.add(portal);

  const door = new THREE.Mesh(new THREE.BoxGeometry(2.3, 3.6, 0.3), darkWoodMat);
  door.position.set(0, 2.15, 6.2);
  g.add(door);

  // Arched glowing windows on front, back & side walls
  const winGeo = new THREE.BoxGeometry(1.3, 2.4, 0.24);
  [-5, -2.5, 2.5, 5].forEach((wx) => {
    const wf = new THREE.Mesh(winGeo, windowMat);
    wf.position.set(wx, 4.3, 5.32);
    g.add(wf);
    const wb = new THREE.Mesh(winGeo, windowMat);
    wb.position.set(wx, 4.3, -7.72);
    g.add(wb);
  });
  [-4.2, -1.2, 1.8].forEach((wz) => {
    const wl = new THREE.Mesh(new THREE.BoxGeometry(0.24, 2.4, 1.3), windowMat);
    wl.position.set(-7.52, 4.3, wz);
    g.add(wl);
    const wr = new THREE.Mesh(new THREE.BoxGeometry(0.24, 2.4, 1.3), windowMat);
    wr.position.set(7.52, 4.3, wz);
    g.add(wr);
  });

  // Octagonal drum + emerald dome + golden finial spire
  const drum = new THREE.Mesh(new THREE.CylinderGeometry(4.1, 4.4, 1.8, 8), creamMat);
  drum.position.set(0, 9.2, -1.2);
  drum.castShadow = true;
  g.add(drum);

  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(4.0, 20, 14, 0, Math.PI * 2, 0, Math.PI / 2),
    emeraldMat
  );
  dome.position.set(0, 10.0, -1.2);
  dome.castShadow = true;
  g.add(dome);

  const finialBase = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.14, 2.1, 8), goldMat);
  finialBase.position.set(0, 14.8, -1.2);
  const crescentOrb = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.08, 8, 16, Math.PI * 1.4), goldMat);
  crescentOrb.position.set(0, 15.9, -1.2);
  crescentOrb.rotation.z = 0.7;
  g.add(finialBase, crescentOrb);

  // Tall octagonal minaret on the SE corner of the mosque
  const minX = 8.4;
  const minZ = 4.8;
  const minBase = new THREE.Mesh(new THREE.BoxGeometry(3.2, 5.2, 3.2), stoneMat);
  minBase.position.set(minX, 2.9, minZ);
  minBase.castShadow = true;
  g.add(minBase);

  const minShaft1 = new THREE.Mesh(new THREE.CylinderGeometry(1.18, 1.36, 9.5, 8), creamMat);
  minShaft1.position.set(minX, 10.2, minZ);
  minShaft1.castShadow = true;
  g.add(minShaft1);

  const balcony = new THREE.Mesh(new THREE.CylinderGeometry(1.78, 1.35, 0.75, 8), emeraldMat);
  balcony.position.set(minX, 15.0, minZ);
  g.add(balcony);

  const minShaft2 = new THREE.Mesh(new THREE.CylinderGeometry(0.86, 1.02, 4.4, 8), creamMat);
  minShaft2.position.set(minX, 17.5, minZ);
  g.add(minShaft2);

  // Glowing lantern top inside minaret crown
  const lantern = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.56, 1.4, 8), windowMat);
  lantern.position.set(minX, 20.3, minZ);
  g.add(lantern);

  const minCap = new THREE.Mesh(new THREE.ConeGeometry(0.95, 2.6, 8), emeraldMat);
  minCap.position.set(minX, 22.1, minZ);
  const minFinial = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, 1.2, 6), goldMat);
  minFinial.position.set(minX, 23.9, minZ);
  g.add(minCap, minFinial);

  return g;
}

// 2. Five-a-side Synthetic Turf Football Pitch ("الملعب الخماسي")
export function createFootballPitchGroup(
  bulbMaterials: THREE.MeshStandardMaterial[],
  turfTexture: THREE.CanvasTexture
): THREE.Group {
  const g = new THREE.Group();

  const concreteMat = new THREE.MeshStandardMaterial({ color: 0x8a8780, roughness: 0.92 });
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x2d343d, roughness: 0.5, metalness: 0.6 });
  const goalMat = new THREE.MeshStandardMaterial({ color: 0xf4f4f0, roughness: 0.4 });
  const netMat = new THREE.MeshStandardMaterial({
    color: 0xe6e6e0,
    transparent: true,
    opacity: 0.35,
    side: THREE.DoubleSide,
  });

  // Outer concrete apron
  const apron = new THREE.Mesh(new THREE.BoxGeometry(27.2, 0.16, 19.2), concreteMat);
  apron.position.y = 0.08;
  apron.receiveShadow = true;
  g.add(apron);

  // Striped green turf playing surface
  const turf = new THREE.Mesh(
    new THREE.PlaneGeometry(25.0, 17.0),
    new THREE.MeshStandardMaterial({ map: turfTexture, roughness: 0.88 })
  );
  turf.rotation.x = -Math.PI / 2;
  turf.position.y = 0.19;
  turf.receiveShadow = true;
  g.add(turf);

  // Two goal frames (East & West ends)
  [-12.2, 12.2].forEach((gx) => {
    const postGeo = new THREE.CylinderGeometry(0.08, 0.08, 2.2, 8);
    const p1 = new THREE.Mesh(postGeo, goalMat);
    p1.position.set(gx, 1.25, -2.0);
    const p2 = new THREE.Mesh(postGeo, goalMat);
    p2.position.set(gx, 1.25, 2.0);
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 4.16, 8), goalMat);
    bar.rotation.x = Math.PI / 2;
    bar.position.set(gx, 2.32, 0);
    const backNet = new THREE.Mesh(new THREE.PlaneGeometry(4.0, 2.15), netMat);
    backNet.rotation.y = Math.PI / 2;
    backNet.position.set(gx + (gx < 0 ? -0.9 : 0.9), 1.22, 0);
    g.add(p1, p2, bar, backNet);
  });

  // Perimeter low rail fence posts & corner floodlights
  const bulbMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xdcf4ff,
    emissiveIntensity: 0.35,
    roughness: 0.2,
  });
  bulbMaterials.push(bulbMat);

  const corners: [number, number][] = [
    [-13.0, -9.0],
    [13.0, -9.0],
    [-13.0, 9.0],
    [13.0, 9.0],
  ];
  corners.forEach(([cx, cz]) => {
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 9.2, 8), poleMat);
    mast.position.set(cx, 4.6, cz);
    mast.castShadow = true;
    const head = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.55, 0.45), poleMat);
    head.position.set(cx, 9.15, cz);
    head.lookAt(0, 0, 0);
    const lampFace = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.38, 0.14), bulbMat);
    lampFace.position.set(0, 0, 0.2);
    head.add(lampFace);
    g.add(mast, head);
  });

  // Side fence top horizontal bars
  const longRailGeo = new THREE.BoxGeometry(26.0, 0.1, 0.1);
  [-9.0, 9.0].forEach((rz) => {
    const topRail = new THREE.Mesh(longRailGeo, poleMat);
    topRail.position.set(0, 2.8, rz);
    const midRail = new THREE.Mesh(longRailGeo, poleMat);
    midRail.position.set(0, 1.4, rz);
    g.add(topRail, midRail);
  });
  const shortRailGeo = new THREE.BoxGeometry(0.1, 0.1, 18.0);
  [-13.0, 13.0].forEach((rx) => {
    const topRail = new THREE.Mesh(shortRailGeo, poleMat);
    topRail.position.set(rx, 2.8, 0);
    g.add(topRail);
  });

  return g;
}

// 3. Popular Cairo Street Market Stall ("بسطة سوق ٤.٥")
export function createMarketStallGroup(canopyColor: string): THREE.Group {
  const g = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x7c5633, roughness: 0.88 });
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x3b3f46, roughness: 0.65 });
  const canopyMat = new THREE.MeshStandardMaterial({ color: canopyColor, roughness: 0.78 });
  const sackMat = new THREE.MeshStandardMaterial({ color: 0xc29e63, roughness: 0.92 });

  // Wooden counter table
  const table = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.92, 1.9), woodMat);
  table.position.y = 0.46;
  table.castShadow = true;
  table.receiveShadow = true;
  g.add(table);

  // Corner poles
  const poleGeo = new THREE.CylinderGeometry(0.055, 0.055, 2.8, 6);
  [
    [-1.95, -0.85, 2.9],
    [1.95, -0.85, 2.9],
    [-1.95, 0.85, 2.5],
    [1.95, 0.85, 2.5],
  ].forEach(([px, pz, h]) => {
    const pole = new THREE.Mesh(poleGeo, poleMat);
    pole.scale.y = h / 2.8;
    pole.position.set(px, h / 2, pz);
    g.add(pole);
  });

  // Slanted canvas canopy
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(4.5, 0.1, 2.4), canopyMat);
  canopy.position.set(0, 2.75, 0.05);
  canopy.rotation.x = 0.16;
  canopy.castShadow = true;
  g.add(canopy);

  // Colorful produce crates on counter
  const crateColors = [0xd9534f, 0xe9a93b, 0x56a35c, 0xc7692e];
  crateColors.forEach((c, idx) => {
    const crate = new THREE.Mesh(
      new THREE.BoxGeometry(0.75, 0.34, 0.72),
      new THREE.MeshStandardMaterial({ color: c, roughness: 0.8 })
    );
    crate.position.set(-1.35 + idx * 0.9, 1.09, 0.12);
    g.add(crate);
  });

  // Two burlap grain sacks beside the stall
  [-1.1, -0.3].forEach((sx, i) => {
    const sack = new THREE.Mesh(new THREE.SphereGeometry(0.36, 10, 8), sackMat);
    sack.scale.set(1, 1.15, 0.9);
    sack.position.set(sx, 0.38, 1.18 + i * 0.1);
    g.add(sack);
  });

  return g;
}

// 4. Classic Egyptian White Microbus Van ("ميكروباص ٤.٥")
export function createMicrobusGroup(
  stripeColor: number,
  headlightMaterials: THREE.MeshStandardMaterial[]
): THREE.Group {
  const g = new THREE.Group();

  const bodyMat = new THREE.MeshStandardMaterial({ color: 0xf1efe9, roughness: 0.35, metalness: 0.18 });
  const stripeMat = new THREE.MeshStandardMaterial({ color: stripeColor, roughness: 0.4, metalness: 0.2 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x2a3d4d, roughness: 0.15, metalness: 0.55 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x18191c, roughness: 0.9 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xc2c8cf, roughness: 0.3, metalness: 0.8 });
  const rackMat = new THREE.MeshStandardMaterial({ color: 0x454b52, roughness: 0.6, metalness: 0.5 });

  // Lower van body chassis
  const body = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.15, 5.1), bodyMat);
  body.position.y = 0.92;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  // Colored stripe along sides
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.26, 5.12), stripeMat);
  stripe.position.y = 0.92;
  g.add(stripe);

  // Upper cabin & windows
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(2.02, 0.92, 4.65), bodyMat);
  cabin.position.set(0, 1.92, -0.1);
  cabin.castShadow = true;
  g.add(cabin);

  const sideWin = new THREE.Mesh(new THREE.BoxGeometry(2.06, 0.64, 3.85), glassMat);
  sideWin.position.set(0, 1.94, -0.2);
  g.add(sideWin);

  const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.72, 0.1), glassMat);
  windshield.position.set(0, 1.94, 2.22);
  windshield.rotation.x = -0.12;
  g.add(windshield);

  // Roof luggage rack
  const rack = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.12, 3.4), rackMat);
  rack.position.set(0, 2.45, -0.35);
  g.add(rack);

  // Wheels
  const makeWheel = (wx: number, wz: number) => {
    const wg = new THREE.Group();
    wg.position.set(wx, 0.38, wz);
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.24, 12), tireMat);
    tire.rotation.z = Math.PI / 2;
    tire.castShadow = true;
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.26, 8), rimMat);
    rim.rotation.z = Math.PI / 2;
    wg.add(tire, rim);
    return wg;
  };
  g.add(
    makeWheel(-1.02, 1.5),
    makeWheel(1.02, 1.5),
    makeWheel(-1.02, -1.55),
    makeWheel(1.02, -1.55)
  );

  // Headlights & red taillights
  const hlMat = new THREE.MeshStandardMaterial({
    color: 0xfff8dc,
    emissive: 0xffe49e,
    emissiveIntensity: 0.35,
    roughness: 0.2,
  });
  headlightMaterials.push(hlMat);
  [-0.72, 0.72].forEach((hx) => {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.22, 0.08), hlMat);
    hl.position.set(hx, 0.85, 2.57);
    g.add(hl);
    const tl = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.24, 0.08),
      new THREE.MeshStandardMaterial({ color: 0xcc2b2b, emissive: 0x991b1b, emissiveIntensity: 0.55 })
    );
    tl.position.set(hx, 0.88, -2.57);
    g.add(tl);
  });

  return g;
}

// 5. Classic Egyptian Street Kiosk ("كشك عم عبده")
export function createKioskGroup(nightMaterials: THREE.MeshStandardMaterial[]): THREE.Group {
  const g = new THREE.Group();
  const baseMat = new THREE.MeshStandardMaterial({ color: 0xd9c39e, roughness: 0.82 });
  const redMat = new THREE.MeshStandardMaterial({ color: 0xb9382f, roughness: 0.72 });
  const counterMat = new THREE.MeshStandardMaterial({ color: 0x5c3c24, roughness: 0.86 });
  const windowGlow = new THREE.MeshStandardMaterial({
    color: 0xfff1c4,
    emissive: 0xffd175,
    emissiveIntensity: 0.35,
    roughness: 0.3,
  });
  nightMaterials.push(windowGlow);

  const body = new THREE.Mesh(new THREE.BoxGeometry(3.0, 2.6, 2.4), baseMat);
  body.position.y = 1.3;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  const band = new THREE.Mesh(new THREE.BoxGeometry(3.08, 0.45, 2.48), redMat);
  band.position.y = 2.42;
  g.add(band);

  const counterWin = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.0, 0.14), windowGlow);
  counterWin.position.set(0, 1.6, 1.22);
  g.add(counterWin);

  const shelf = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.12, 0.5), counterMat);
  shelf.position.set(0, 1.08, 1.42);
  g.add(shelf);

  const awning = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.12, 1.15), redMat);
  awning.position.set(0, 2.25, 1.62);
  awning.rotation.x = 0.32;
  awning.castShadow = true;
  g.add(awning);

  return g;
}

// 6. Tire & Mechanic Workshop Corner ("ورشة الكاوتش والميكانيكا")
export function createTireWorkshopGroup(): THREE.Group {
  const g = new THREE.Group();
  const metalMat = new THREE.MeshStandardMaterial({ color: 0x3b414a, roughness: 0.6, metalness: 0.5 });
  const awningMat = new THREE.MeshStandardMaterial({ color: 0x9c322b, roughness: 0.78 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x1a1a1c, roughness: 0.92 });
  const drumMat = new THREE.MeshStandardMaterial({ color: 0x2c5c8f, roughness: 0.55, metalness: 0.35 });

  // Shelter frame
  const roof = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.16, 3.4), awningMat);
  roof.position.set(0, 2.9, 0);
  roof.rotation.x = 0.12;
  roof.castShadow = true;
  g.add(roof);

  [
    [-2.5, -1.4],
    [2.5, -1.4],
    [-2.5, 1.4],
    [2.5, 1.4],
  ].forEach(([px, pz]) => {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.9, 8), metalMat);
    post.position.set(px, 1.45, pz);
    g.add(post);
  });

  // Two stacked black rubber tire towers
  const makeTireStack = (tx: number, tz: number, count: number) => {
    for (let i = 0; i < count; i++) {
      const tire = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.14, 8, 16), tireMat);
      tire.rotation.x = Math.PI / 2;
      tire.position.set(tx, 0.14 + i * 0.27, tz);
      tire.castShadow = true;
      g.add(tire);
    }
  };
  makeTireStack(-1.8, 0.7, 4);
  makeTireStack(-0.9, 0.85, 2);

  // Oil drum
  const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.95, 12), drumMat);
  drum.position.set(1.7, 0.475, 0.5);
  drum.castShadow = true;
  g.add(drum);

  return g;
}

// 7. Microbus Waiting Canopy ("موقف ميكروباصات ٤.٥")
export function createBusStopCanopyGroup(): THREE.Group {
  const g = new THREE.Group();
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x2c343f, roughness: 0.55, metalness: 0.6 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x2a6f97, roughness: 0.48, metalness: 0.25 });
  const benchMat = new THREE.MeshStandardMaterial({ color: 0x8d633d, roughness: 0.82 });
  const signMat = new THREE.MeshStandardMaterial({ color: 0xe9c46a, roughness: 0.55 });

  const roof = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.22, 3.4), roofMat);
  roof.position.y = 3.15;
  roof.castShadow = true;
  g.add(roof);

  [-3.6, 0, 3.6].forEach((px) => {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 3.15, 8), poleMat);
    post.position.set(px, 1.575, -1.1);
    g.add(post);
  });

  const bench = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.14, 0.65), benchMat);
  bench.position.set(0, 0.56, -0.75);
  bench.castShadow = true;
  g.add(bench);

  const signPole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 3.8, 8), poleMat);
  signPole.position.set(4.6, 1.9, 1.2);
  const signBoard = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.65, 0.12), signMat);
  signBoard.position.set(4.6, 3.5, 1.2);
  g.add(signPole, signBoard);

  return g;
}

