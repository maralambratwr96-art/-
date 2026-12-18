import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  BUILDINGS,
  CameraPreset,
  FANCIER_NPCS,
  LngLat,
  PICKUP_ITEMS,
  PROXIMITY_METERS,
  PickupSpec,
  STREET_LABELS,
  TimeOfDay,
  WORLD_HALF_EXTENT,
  calculateMetersDistance,
  worldToLngLat,
} from '../data/worldData';
import {
  AvatarRig,
  LoftFlagRig,
  PigeonRig,
  createAvatarGroup,
  createBuildingGroup,
  createBusStopCanopyGroup,
  createCafeTableSet,
  createEgyptianDovecoteGroup,
  createFootballPitchGroup,
  createKioskGroup,
  createMarketStallGroup,
  createMicrobusGroup,
  createMosqueGroup,
  createPickupGroup,
  createPigeonGroup,
  createStreetLampGroup,
  createTireWorkshopGroup,
  createTreeGroup,
  createTukTukGroup,
} from './builders';
import { createProceduralTextures } from './textures';

export interface ProjectedLabel {
  id: string;
  label: string;
  specialty: string;
  sx: number;
  sy: number;
  visible: boolean;
  distance: number;
  isNear: boolean;
  color: string;
}

export interface ProjectedLandmark {
  id: string;
  label: string;
  sx: number;
  sy: number;
  visible: boolean;
}

export interface EngineSnapshot {
  playerX: number;
  playerZ: number;
  playerRotY: number;
  playerLngLat: LngLat;
  nearestNpcId: string | null;
  nearestDistance: number;
  projectedLabels: ProjectedLabel[];
  projectedLandmarks: ProjectedLandmark[];
  flockActive: boolean;
  feedingActive: boolean;
  isSprinting: boolean;
  walkTarget: { x: number; z: number } | null;
}

export interface SceneEngineCallbacks {
  onSnapshot: (snapshot: EngineSnapshot) => void;
  onPickup: (pickup: PickupSpec) => void;
  onContextLost: () => void;
  onContextRestored: () => void;
}

interface CollisionBox {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

// Pre-allocated math helpers (zero GC inside animation loop)
const _projVec = new THREE.Vector3();
const _targetCamPos = new THREE.Vector3();
const _targetLookAt = new THREE.Vector3();
const _currentLookAt = new THREE.Vector3();
const _raycaster = new THREE.Raycaster();
const _pointerNdc = new THREE.Vector2();
const _groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const _intersectPt = new THREE.Vector3();

function detectSoftwareGl(): boolean {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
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

export class MadinatAlAmalEngine {
  private container: HTMLElement;
  private callbacks: SceneEngineCallbacks;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private isSoftwareGl: boolean;
  private textures: ReturnType<typeof createProceduralTextures>;

  private frameId = 0;
  private disposed = false;
  private clock = new THREE.Clock();
  private elapsed = 0;
  private snapshotAccum = 0;

  // Player state
  private playerRig: AvatarRig;
  private playerPos = new THREE.Vector3(0, 0, 7.6);
  private playerRotY = Math.PI; // facing north toward the dovecote & workshop street
  private playerVelocity = new THREE.Vector2(0, 0);
  private walkPhase = 0;
  private walkTarget: THREE.Vector3 | null = null;
  private joystickVec = { x: 0, y: 0 };
  private keysPressed = new Set<string>();
  private sprintToggle = false;

  // Camera state
  private cameraPreset: CameraPreset = 'chase';
  private orbitYaw = -0.35;
  private orbitPitch = 0.56;
  private zoomDistance = 21;
  private isDragging = false;
  private dragMoved = false;
  private lastPointerX = 0;
  private lastPointerY = 0;

  // World actors
  private npcRigs: Map<
    string,
    {
      rig: AvatarRig;
      homePos: THREE.Vector3;
      basePos: THREE.Vector3;
      baseRotY: number;
      patrolRadius: number;
      patrolPhase: number;
      waveTimer: number;
      color: string;
      shortLabel: string;
      specialty: string;
    }
  > = new Map();
  private pigeons: PigeonRig[] = [];
  private whistleBurstTimer = 0;
  private feedTimer = 0;
  private feedOrigin = new THREE.Vector3();
  private grainGroup: THREE.Group;
  private loftFlags: LoftFlagRig[] = [];
  private cruisingTukTuk: THREE.Group | null = null;
  private tukTukAngle = 0;
  private microbuses: { group: THREE.Group; speed: number; minX: number; maxX: number }[] = [];
  private pickups: { spec: PickupSpec; group: THREE.Group; respawnTimer: number }[] = [];
  private waypointMesh: THREE.Mesh;
  private waypointBeacon: THREE.Mesh;
  private collisionBoxes: CollisionBox[] = [];

  // Lighting refs for time-of-day switching
  private keyLight: THREE.DirectionalLight;
  private fillLight: THREE.HemisphereLight;
  private rimLight: THREE.DirectionalLight;
  private nightWindowMaterials: THREE.MeshStandardMaterial[] = [];
  private lampBulbMaterials: THREE.MeshStandardMaterial[] = [];
  private headlightMaterials: THREE.MeshStandardMaterial[] = [];
  private lampPointLights: THREE.PointLight[] = [];
  private skyMesh: THREE.Mesh;
  private sunDisc: THREE.Mesh;
  private starField: THREE.Points;
  private currentTimeOfDay: TimeOfDay = 'sunset';

  constructor(
    container: HTMLElement,
    initialShirtColor: string,
    callbacks: SceneEngineCallbacks
  ) {
    this.container = container;
    this.callbacks = callbacks;
    this.isSoftwareGl = detectSoftwareGl();

    // Renderer
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);
    this.renderer.setSize(width, height);
    container.appendChild(this.renderer.domElement);

    // Scene & Studio Environment Reflection
    this.scene = new THREE.Scene();
    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    pmremGenerator.dispose();

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.textures = createProceduralTextures(maxAniso);

    // Camera
    this.camera = new THREE.PerspectiveCamera(48, width / height, 0.5, 850);
    this.camera.position.set(0, 14, 24);

    // Sky Dome
    const skyGeo = new THREE.SphereGeometry(460, 24, 16);
    const skyMat = new THREE.MeshBasicMaterial({
      map: this.textures.skyGradSunset,
      side: THREE.BackSide,
      fog: false,
      depthWrite: false,
    });
    this.skyMesh = new THREE.Mesh(skyGeo, skyMat);
    this.scene.add(this.skyMesh);

    // Celestial Sun/Moon Disc
    this.sunDisc = new THREE.Mesh(
      new THREE.CircleGeometry(22, 32),
      new THREE.MeshBasicMaterial({ color: 0xffd194, fog: false, depthWrite: false })
    );
    this.sunDisc.position.set(175, 68, -280);
    this.sunDisc.lookAt(0, 0, 0);
    this.scene.add(this.sunDisc);

    // Night Starfield
    const starCount = 480;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.random() * Math.PI * 0.44;
      const r = 420;
      starPos[i * 3] = Math.sin(phi) * Math.cos(theta) * r;
      starPos[i * 3 + 1] = Math.cos(phi) * r + 15;
      starPos[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * r;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    this.starField = new THREE.Points(
      starGeo,
      new THREE.PointsMaterial({ color: 0xeef3ff, size: 1.5, sizeAttenuation: false, fog: false })
    );
    this.starField.visible = false;
    this.scene.add(this.starField);

    // 3-Point Warm/Cool Studio Outdoor Lighting
    this.fillLight = new THREE.HemisphereLight(0x9fb8e8, 0x705843, 0.72);
    this.scene.add(this.fillLight);

    this.keyLight = new THREE.DirectionalLight(0xffd09a, 1.95);
    this.keyLight.position.set(55, 68, 42);
    this.keyLight.castShadow = !this.isSoftwareGl;
    this.keyLight.shadow.mapSize.set(2048, 2048);
    this.keyLight.shadow.camera.near = 10;
    this.keyLight.shadow.camera.far = 340;
    const sd = 125;
    this.keyLight.shadow.camera.left = -sd;
    this.keyLight.shadow.camera.right = sd;
    this.keyLight.shadow.camera.top = sd;
    this.keyLight.shadow.camera.bottom = -sd;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.02;
    this.scene.add(this.keyLight);

    this.rimLight = new THREE.DirectionalLight(0x88a8e8, 0.58);
    this.rimLight.position.set(-48, 36, -52);
    this.scene.add(this.rimLight);

    // Build Ground & Streets
    this.buildStreetsAndPlaza();

    // Build Buildings & Rooftop Wooden Pigeon Lofts (غيات الحمام)
    this.buildNeighborhoodBuildings();

    // Build Trees, Street Lamps, Café Seating, and Kilo 4.5 Landmarks
    this.buildStreetProps();
    this.buildKilo45Landmarks();

    // Build Player Avatar
    this.playerRig = createAvatarGroup(this.textures, {
      shirtColor: initialShirtColor,
      pantsColor: '#252b34',
      skinTone: 0xd9a882,
      hairColor: 0x1a1512,
      hasCap: true,
      capColor: '#1e242e',
      ringColor: 0x2a9d8f,
      castShadow: !this.isSoftwareGl,
    });
    this.playerRig.group.position.copy(this.playerPos);
    this.playerRig.group.rotation.y = this.playerRotY;
    this.scene.add(this.playerRig.group);

    // Build NPC Fanciers
    this.buildNpcs();

    // Build Flying Pigeon Flocks over rooftop lofts
    this.buildPigeonFlocks();

    // Scattered grain cluster (shown when player throws feed "رمي كُلفة")
    this.grainGroup = new THREE.Group();
    const grainMat = new THREE.MeshStandardMaterial({ color: 0xe2b74a, roughness: 0.85 });
    for (let i = 0; i < 24; i++) {
      const dot = new THREE.Mesh(new THREE.SphereGeometry(0.08 + (i % 3) * 0.02, 6, 6), grainMat);
      const a = (i / 24) * Math.PI * 2 + (i % 4) * 0.3;
      const r = 0.25 + (i % 5) * 0.28;
      dot.position.set(Math.cos(a) * r, 0.05, Math.sin(a) * r);
      this.grainGroup.add(dot);
    }
    this.grainGroup.visible = false;
    this.scene.add(this.grainGroup);

    // Collectible grain sacks & golden feathers across Madinat Al-Amal
    this.buildPickups();

    // Tap-to-walk ground waypoint indicator
    this.waypointMesh = new THREE.Mesh(
      new THREE.RingGeometry(0.55, 0.78, 28),
      new THREE.MeshBasicMaterial({
        color: 0xf4a261,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
      })
    );
    this.waypointMesh.rotation.x = -Math.PI / 2;
    this.waypointMesh.position.y = 0.06;
    this.waypointMesh.visible = false;
    this.scene.add(this.waypointMesh);

    // Tall vertical golden guidance beacon visible over buildings when navigating via map
    this.waypointBeacon = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.42, 46, 12, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0xf4c078,
        transparent: true,
        opacity: 0.34,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    this.waypointBeacon.position.y = 23;
    this.waypointBeacon.visible = false;
    this.scene.add(this.waypointBeacon);

    // Apply initial Cairo golden-hour atmosphere
    this.setTimeOfDay('sunset');

    // Pre-warm shaders on real GPUs
    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.pushSnapshot();
    this.tick();
  }

  private buildStreetsAndPlaza() {
    // Extended ground apron beyond playable boundary so outdoor scene never ends in a void
    const earth = new THREE.Mesh(
      new THREE.PlaneGeometry(960, 960),
      new THREE.MeshStandardMaterial({ color: 0x6c655a, roughness: 0.96, metalness: 0.0 })
    );
    earth.rotation.x = -Math.PI / 2;
    earth.position.y = -0.08;
    earth.receiveShadow = true;
    this.scene.add(earth);

    // Asphalt grid base covering expanded neighborhood (370×370m+)
    const asphaltPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(WORLD_HALF_EXTENT * 2.35, WORLD_HALF_EXTENT * 2.35),
      new THREE.MeshStandardMaterial({ map: this.textures.asphalt, roughness: 0.94, metalness: 0.02 })
    );
    asphaltPlane.rotation.x = -Math.PI / 2;
    asphaltPlane.position.y = 0;
    asphaltPlane.receiveShadow = true;
    this.scene.add(asphaltPlane);

    // Subtle yellow-white dashed street lane markings along main East-West, North-South, and outer ring avenues (±56)
    const dashMat = new THREE.MeshBasicMaterial({
      color: 0xe6dcc8,
      transparent: true,
      opacity: 0.52,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
    const dashGeo = new THREE.PlaneGeometry(3.4, 0.26);
    for (let x = -175; x <= 175; x += 8.5) {
      if (Math.abs(x) < 11) continue;
      [0, 56, -56].forEach((zLane) => {
        const d = new THREE.Mesh(dashGeo, dashMat);
        d.rotation.x = -Math.PI / 2;
        d.position.set(x, 0.02, zLane);
        this.scene.add(d);
      });
    }
    for (let z = -130; z <= 175; z += 8.5) {
      if (Math.abs(z) < 11) continue;
      [0, 56, -56].forEach((xLane) => {
        const d = new THREE.Mesh(dashGeo, dashMat);
        d.rotation.x = -Math.PI / 2;
        d.rotation.z = Math.PI / 2;
        d.position.set(xLane, 0.02, z);
        this.scene.add(d);
      });
    }

    // Suez Highway Boulevard ("محور السويس") at z = -142
    const hwyRoad = new THREE.Mesh(
      new THREE.PlaneGeometry(WORLD_HALF_EXTENT * 2.1, 20),
      new THREE.MeshStandardMaterial({ color: 0x26292e, roughness: 0.92, metalness: 0.04 })
    );
    hwyRoad.rotation.x = -Math.PI / 2;
    hwyRoad.position.set(0, 0.025, -142);
    hwyRoad.receiveShadow = true;
    this.scene.add(hwyRoad);

    // Concrete center median barrier along Suez Highway
    const barrierMat = new THREE.MeshStandardMaterial({ color: 0xa59f93, roughness: 0.9 });
    const median = new THREE.Mesh(new THREE.BoxGeometry(WORLD_HALF_EXTENT * 2.0, 0.85, 0.9), barrierMat);
    median.position.set(0, 0.42, -142);
    median.castShadow = true;
    this.scene.add(median);
    this.collisionBoxes.push({
      minX: -WORLD_HALF_EXTENT,
      maxX: WORLD_HALF_EXTENT,
      minZ: -142.85,
      maxZ: -141.15,
    });

    // Dual highway lane dashed markings (z = -137 and z = -147)
    const hwyDashGeo = new THREE.PlaneGeometry(5.0, 0.3);
    const hwyDashMat = new THREE.MeshBasicMaterial({ color: 0xf0c96b, opacity: 0.78, transparent: true });
    for (let x = -175; x <= 175; x += 12) {
      [-137, -147].forEach((hz) => {
        const hd = new THREE.Mesh(hwyDashGeo, hwyDashMat);
        hd.rotation.x = -Math.PI / 2;
        hd.position.set(x, 0.04, hz);
        this.scene.add(hd);
      });
    }

    // Central Plaza Roundabout ("ساحة مدينة الأمل")
    const plazaDisk = new THREE.Mesh(
      new THREE.CircleGeometry(10.5, 40),
      new THREE.MeshStandardMaterial({
        map: this.textures.plazaTile,
        roughness: 0.86,
        polygonOffset: true,
        polygonOffsetFactor: -1,
      })
    );
    plazaDisk.rotation.x = -Math.PI / 2;
    plazaDisk.position.y = 0.02;
    plazaDisk.receiveShadow = true;
    this.scene.add(plazaDisk);

    // Raised curb border ring around plaza
    const curb = new THREE.Mesh(
      new THREE.RingGeometry(10.1, 10.9, 44),
      new THREE.MeshStandardMaterial({ color: 0xbda788, roughness: 0.85, side: THREE.DoubleSide })
    );
    curb.rotation.x = -Math.PI / 2;
    curb.position.y = 0.04;
    this.scene.add(curb);

    // Sidewalk aprons across inner and outer district blocks
    const quadOffsets = [
      { x: 28, z: -26, w: 42, d: 38 },
      { x: 28, z: 26, w: 42, d: 38 },
      { x: -28, z: -26, w: 42, d: 38 },
      { x: -28, z: 26, w: 42, d: 38 },
      // Outer East & West blocks
      { x: 96, z: -22, w: 54, d: 30 },
      { x: 96, z: 26, w: 54, d: 30 },
      { x: -96, z: -24, w: 54, d: 30 },
      { x: -96, z: 26, w: 54, d: 30 },
      // Outer North & South blocks
      { x: 0, z: -94, w: 88, d: 46 },
      { x: 0, z: 94, w: 88, d: 46 },
    ];
    const swMat = new THREE.MeshStandardMaterial({ map: this.textures.sidewalk, roughness: 0.92 });
    quadOffsets.forEach((q) => {
      const slab = new THREE.Mesh(new THREE.BoxGeometry(q.w, 0.14, q.d), swMat);
      slab.position.set(q.x, 0.02, q.z);
      slab.receiveShadow = true;
      this.scene.add(slab);
    });
    // Centerpiece Egyptian mud-brick/plaster dovecote tower ("برج حمام بلدي")
    const dovecote = createEgyptianDovecoteGroup();
    dovecote.position.set(0, 0, 0);
    this.scene.add(dovecote);
    this.collisionBoxes.push({ minX: -3.8, maxX: 3.8, minZ: -3.8, maxZ: 3.8 });
  }

  private buildNeighborhoodBuildings() {
    BUILDINGS.forEach((spec) => {
      const building = createBuildingGroup(
        spec,
        this.textures,
        this.nightWindowMaterials,
        this.loftFlags
      );
      this.scene.add(building);

      // Add AABB collision with comfortable player margin
      const pad = 0.95;
      this.collisionBoxes.push({
        minX: spec.x - spec.w / 2 - pad,
        maxX: spec.x + spec.w / 2 + pad,
        minZ: spec.z - spec.d / 2 - pad,
        maxZ: spec.z + spec.d / 2 + pad,
      });
    });
  }

  private buildStreetProps() {
    // Trees framing the central plaza, ring roads, and outer districts
    const treeCoords = [
      [11, 11, 6.2],
      [-11, -11, 6.8],
      [11, -11, 5.8],
      [-11, 11, 6.4],
      [40, 4, 7.0],
      [-40, 2, 6.4],
      [8, -32, 6.6],
      [-8, 34, 6.0],
      [28, -4, 5.9],
      [-28, -6, 6.1],
      // Outer district trees
      [68, -8, 6.8],
      [68, 8, 6.4],
      [98, -8, 7.2],
      [-68, -8, 6.5],
      [-68, 8, 6.7],
      [-98, 8, 6.9],
      [8, -66, 6.6],
      [-8, -66, 6.2],
      [8, 66, 6.4],
      [-8, 66, 6.9],
    ];
    treeCoords.forEach(([x, z, h]) => {
      const tree = createTreeGroup(h);
      tree.position.set(x, 0, z);
      this.scene.add(tree);
    });

    // Street lamps along the main cross streets
    const lampSpots: [number, number, number][] = [
      [7.5, -7.5, -Math.PI / 2],
      [-7.5, -7.5, 0],
      [7.5, 7.5, Math.PI],
      [-7.5, 7.5, Math.PI / 2],
      [26, -7.2, Math.PI / 2],
      [26, 7.2, -Math.PI / 2],
      [-26, 7.2, -Math.PI / 2],
      [-26, -7.2, Math.PI / 2],
      [7.2, 26, Math.PI],
      [-7.2, -26, 0],
    ];
    lampSpots.forEach(([x, z, rot], idx) => {
      const lamp = createStreetLampGroup(this.lampBulbMaterials);
      lamp.position.set(x, 0, z);
      lamp.rotation.y = rot;
      this.scene.add(lamp);

      // Keep active PointLights low (<= 4) for fast rendering across hardware & software WebGL
      if (idx < 4) {
        const pt = new THREE.PointLight(0xffb864, 0, 22, 1.5);
        pt.position.set(x, 5.6, z);
        this.scene.add(pt);
        this.lampPointLights.push(pt);
      }
    });

    // Cairo street café seating outside "قهوة الغواة" (near محمود - زاجل)
    const cafeCoords: [number, number][] = [
      [-18, 12.2],
      [-22, 12.4],
      [-25, 12.2],
    ];
    cafeCoords.forEach(([x, z]) => {
      const set = createCafeTableSet();
      set.position.set(x, 0, z);
      this.scene.add(set);
    });

    // Parked classic Cairo Tuk-Tuk near Workshop Street ("شارع الورشة")
    const parkedTuk = createTukTukGroup(0xe2b13c, this.headlightMaterials);
    parkedTuk.position.set(17.5, 0, -4.8);
    parkedTuk.rotation.y = -Math.PI / 2;
    this.scene.add(parkedTuk);
    this.collisionBoxes.push({ minX: 16.0, maxX: 19.0, minZ: -6.0, maxZ: -3.6 });

    // Cruising Tuk-Tuk slowly circling the central plaza roundabout
    const cruiser = createTukTukGroup(0x2a6f97, this.headlightMaterials);
    cruiser.position.set(13, 0, 0);
    this.scene.add(cruiser);
    this.cruisingTukTuk = cruiser;
  }

  private buildKilo45Landmarks() {
    // 1. Al-Amal Grand Mosque ("مسجد الأمل الكبير") at (-62, -112)
    const mosque = createMosqueGroup(this.nightWindowMaterials);
    mosque.position.set(-62, 0, -112);
    this.scene.add(mosque);
    this.collisionBoxes.push({ minX: -72, maxX: -52, minZ: -120, maxZ: -104 });

    // 2. Five-a-side Synthetic Turf Football Pitch ("الملعب الخماسي") at (66, -112)
    const pitch = createFootballPitchGroup(this.lampBulbMaterials, this.textures.footballTurf);
    pitch.position.set(66, 0, -112);
    this.scene.add(pitch);
    // Low side-rail collision along the pitch boundaries so players walk around cleanly
    this.collisionBoxes.push({ minX: 52.5, maxX: 79.5, minZ: -121.5, maxZ: -102.5 });

    // 3. Microbus Station Canopy & Parked Microbuses ("موقف ميكروباصات ٤.٥") at (16, -124)
    const canopy = createBusStopCanopyGroup();
    canopy.position.set(16, 0, -124);
    this.scene.add(canopy);
    this.collisionBoxes.push({ minX: 11.8, maxX: 20.2, minZ: -126.0, maxZ: -122.4 });

    const parkedBus1 = createMicrobusGroup(0xd97736, this.headlightMaterials);
    parkedBus1.position.set(27.5, 0, -125.5);
    parkedBus1.rotation.y = Math.PI / 2;
    this.scene.add(parkedBus1);
    this.collisionBoxes.push({ minX: 24.4, maxX: 30.6, minZ: -127.0, maxZ: -124.0 });

    const parkedBus2 = createMicrobusGroup(0x2a9d8f, this.headlightMaterials);
    parkedBus2.position.set(6.5, 0, -125.5);
    parkedBus2.rotation.y = Math.PI / 2;
    this.scene.add(parkedBus2);
    this.collisionBoxes.push({ minX: 3.4, maxX: 9.6, minZ: -127.0, maxZ: -124.0 });

    // 4. Two Cruising Microbuses on Suez Highway ("محور السويس")
    const eastBus = createMicrobusGroup(0x2c5c8f, this.headlightMaterials);
    eastBus.position.set(-80, 0, -137);
    eastBus.rotation.y = Math.PI / 2; // heading east (+X)
    this.scene.add(eastBus);
    this.microbuses.push({ group: eastBus, speed: 19, minX: -182, maxX: 182 });

    const westBus = createMicrobusGroup(0xb9382f, this.headlightMaterials);
    westBus.position.set(90, 0, -147);
    westBus.rotation.y = -Math.PI / 2; // heading west (-X)
    this.scene.add(westBus);
    this.microbuses.push({ group: westBus, speed: -22, minX: -182, maxX: 182 });

    // Highway street lights along median divider
    for (let x = -140; x <= 140; x += 40) {
      const lamp = createStreetLampGroup(this.lampBulbMaterials);
      lamp.position.set(x, 0, -142);
      lamp.rotation.y = 0;
      this.scene.add(lamp);
    }

    // 5. Popular East Market Stalls ("سوق ٤.٥ الشعبي") flanking z = ±9.5 (open aisle around Tarek at 82,12)
    const stallColors = ['#c85a32', '#2a9d8f', '#c9972e', '#3b5a82', '#9c3d24', '#4e7556'];
    const stallCoords: [number, number, number][] = [
      [66, -9.5, 0],
      [76, -9.5, 0],
      [86, -9.5, 0],
      [64, 9.5, Math.PI],
      [72, 9.5, Math.PI],
      [91, 9.5, Math.PI],
    ];
    stallCoords.forEach(([sx, sz, rot], idx) => {
      const stall = createMarketStallGroup(stallColors[idx % stallColors.length]);
      stall.position.set(sx, 0, sz);
      stall.rotation.y = rot;
      this.scene.add(stall);
      this.collisionBoxes.push({ minX: sx - 2.3, maxX: sx + 2.3, minZ: sz - 1.3, maxZ: sz + 1.3 });
    });

    // 6. Classic Cairo Corner Kiosk ("كشك عم عبده") facing central plaza
    const kiosk = createKioskGroup(this.nightWindowMaterials);
    kiosk.position.set(-15.5, 0, 7.4);
    kiosk.rotation.y = Math.PI * 0.72;
    this.scene.add(kiosk);
    this.collisionBoxes.push({ minX: -17.4, maxX: -13.6, minZ: 5.8, maxZ: 9.0 });

    // 7. Tire & Mechanic Workshop Corner ("ورشة الكاوتش والميكانيكا") along Workshop Street
    const workshop = createTireWorkshopGroup();
    workshop.position.set(34, 0, -9.2);
    this.scene.add(workshop);
    this.collisionBoxes.push({ minX: 31.0, maxX: 37.0, minZ: -11.2, maxZ: -7.2 });
  }

  private buildPickups() {
    PICKUP_ITEMS.forEach((spec) => {
      const group = createPickupGroup(spec.kind);
      group.position.set(spec.x, 0, spec.z);
      this.scene.add(group);
      this.pickups.push({ spec, group, respawnTimer: 0 });
    });
  }

  private buildNpcs() {
    FANCIER_NPCS.forEach((npc) => {
      const rig = createAvatarGroup(this.textures, {
        shirtColor: npc.shirtColor,
        pantsColor: npc.pantsColor,
        skinTone: npc.skinTone,
        hairColor: npc.hairColor,
        hasCap: npc.hasCap,
        capColor: npc.capColor,
        isGalabeya: npc.isGalabeya,
        ringColor: npc.ringColor,
        castShadow: !this.isSoftwareGl,
      });
      const homePos = new THREE.Vector3(npc.position.x, 0, npc.position.z);
      const basePos = homePos.clone();
      rig.group.position.copy(basePos);
      rig.group.rotation.y = npc.rotationY;
      this.scene.add(rig.group);

      this.npcRigs.set(npc.id, {
        rig,
        homePos,
        basePos,
        baseRotY: npc.rotationY,
        patrolRadius: npc.patrolRadius,
        patrolPhase: npc.position.x * 0.4 + npc.position.z * 0.25,
        waveTimer: 0,
        color: npc.shirtColor,
        shortLabel: npc.shortLabel,
        specialty: npc.specialty,
      });
    });
  }

  private buildPigeonFlocks() {
    const loftCenters: { x: number; z: number; h: number; count: number; isBurstOnly: boolean }[] = [
      { x: 32, z: 18, h: 25, count: 9, isBurstOnly: false },    // برج الغية الكبير
      { x: 22, z: -20, h: 23, count: 7, isBurstOnly: false },   // غية شارع الورشة
      { x: -24, z: -28, h: 24, count: 5, isBurstOnly: false },  // غية شارع المسجد
      { x: 82, z: -24, h: 26, count: 6, isBurstOnly: false },   // سوق الحمام الشرقي
      { x: -82, z: -28, h: 25, count: 6, isBurstOnly: false },  // ميدان النور الغربي
      { x: 0, z: -80, h: 26, count: 5, isBurstOnly: false },    // شارع الفجر
      { x: -62, z: -112, h: 28, count: 6, isBurstOnly: false }, // فوق قبة مسجد الأمل
      { x: 0, z: 0, h: 19, count: 10, isBurstOnly: true },      // سرب التصفير الإضافي
    ];

    const palettes: [number, number][] = [
      [0xf3f1ec, 0x727882], // أبيض صافي
      [0x9fa7b2, 0x3b424d], // أزرق قطيفة / بلدي
      [0xd8cbb8, 0x6e4f3a], // بندق / أحمر غزار
      [0xebe5da, 0x4b4238], // كرزلي
    ];

    loftCenters.forEach((fc, ci) => {
      for (let i = 0; i < fc.count; i++) {
        const [bodyC, tipC] = palettes[(i + ci) % palettes.length];
        const { group, leftWing, rightWing } = createPigeonGroup(bodyC, tipC);
        const radius = fc.isBurstOnly ? 10 + (i % 4) * 4.5 : 8 + (i % 5) * 3.4;
        const height = fc.h + (i % 3) * 2.2;
        const phase = (i / fc.count) * Math.PI * 2 + ci * 1.1;

        group.scale.setScalar(fc.isBurstOnly ? 1.15 : 1.0);
        group.position.set(fc.x + Math.cos(phase) * radius, height, fc.z + Math.sin(phase) * radius);
        group.visible = !fc.isBurstOnly;
        this.scene.add(group);

        this.pigeons.push({
          group,
          leftWing,
          rightWing,
          phase,
          orbitCenter: new THREE.Vector3(fc.x, 0, fc.z),
          orbitRadius: radius,
          orbitHeight: height,
          orbitSpeed: 0.42 + (i % 4) * 0.11,
          heightWave: 0.9 + (i % 3) * 0.6,
          isBurstOnly: fc.isBurstOnly,
          feedSlot: -1,
        });
      }
    });
  }

  public setTimeOfDay(mode: TimeOfDay) {
    this.currentTimeOfDay = mode;
    const skyMat = this.skyMesh.material as THREE.MeshBasicMaterial;

    if (mode === 'morning') {
      skyMat.map = this.textures.skyGradMorning;
      this.scene.background = new THREE.Color(0xcbdbe8);
      this.scene.fog = new THREE.FogExp2(0xcadbe8, 0.0052);
      this.fillLight.color.set(0xbad4f2);
      this.fillLight.groundColor.set(0x7c7262);
      this.fillLight.intensity = 0.88;
      this.keyLight.color.set(0xfff1dc);
      this.keyLight.intensity = 2.05;
      this.keyLight.position.set(40, 82, 55);
      this.rimLight.color.set(0xaac8f0);
      this.rimLight.intensity = 0.45;
      this.renderer.toneMappingExposure = 1.06;
      this.nightWindowMaterials.forEach((m) => (m.emissiveIntensity = 0.0));
      this.lampBulbMaterials.forEach((m) => (m.emissiveIntensity = 0.05));
      this.headlightMaterials.forEach((m) => (m.emissiveIntensity = 0.1));
      this.lampPointLights.forEach((l) => (l.intensity = 0));
      (this.sunDisc.material as THREE.MeshBasicMaterial).color.set(0xfff1c4);
      this.sunDisc.position.set(85, 118, -145);
      this.sunDisc.lookAt(0, 0, 0);
      this.starField.visible = false;
    } else if (mode === 'night') {
      skyMat.map = this.textures.skyGradNight;
      this.scene.background = new THREE.Color(0x131d33);
      this.scene.fog = new THREE.FogExp2(0x131d33, 0.0072);
      this.fillLight.color.set(0x4b6399);
      this.fillLight.groundColor.set(0x28211b);
      this.fillLight.intensity = 0.56;
      this.keyLight.color.set(0x88a8e8);
      this.keyLight.intensity = 0.72;
      this.keyLight.position.set(-45, 58, 35);
      this.rimLight.color.set(0xffb873);
      this.rimLight.intensity = 0.38;
      this.renderer.toneMappingExposure = 1.15;
      this.nightWindowMaterials.forEach((m) => (m.emissiveIntensity = 0.92));
      this.lampBulbMaterials.forEach((m) => (m.emissiveIntensity = 1.8));
      this.headlightMaterials.forEach((m) => (m.emissiveIntensity = 2.0));
      this.lampPointLights.forEach((l) => (l.intensity = 3.2));
      (this.sunDisc.material as THREE.MeshBasicMaterial).color.set(0xe4ecff);
      this.sunDisc.position.set(-100, 92, -140);
      this.sunDisc.lookAt(0, 0, 0);
      this.starField.visible = true;
    } else {
      // Classic Cairo Golden Hour ("عصاري / قبل الغروب" - iconic pigeon-flying hour)
      skyMat.map = this.textures.skyGradSunset;
      this.scene.background = new THREE.Color(0xd29c6f);
      this.scene.fog = new THREE.FogExp2(0xd09b72, 0.0058);
      this.fillLight.color.set(0x9cb4e0);
      this.fillLight.groundColor.set(0x73523a);
      this.fillLight.intensity = 0.72;
      this.keyLight.color.set(0xffc98d);
      this.keyLight.intensity = 2.0;
      this.keyLight.position.set(62, 42, 34);
      this.rimLight.color.set(0x809fd6);
      this.rimLight.intensity = 0.58;
      this.renderer.toneMappingExposure = 1.08;
      this.nightWindowMaterials.forEach((m) => (m.emissiveIntensity = 0.16));
      this.lampBulbMaterials.forEach((m) => (m.emissiveIntensity = 0.32));
      this.headlightMaterials.forEach((m) => (m.emissiveIntensity = 0.45));
      this.lampPointLights.forEach((l) => (l.intensity = 0.45));
      (this.sunDisc.material as THREE.MeshBasicMaterial).color.set(0xffb870);
      this.sunDisc.position.set(115, 42, -150);
      this.sunDisc.lookAt(0, 0, 0);
      this.starField.visible = false;
    }
    skyMat.needsUpdate = true;
  }

  public setCameraPreset(preset: CameraPreset) {
    this.cameraPreset = preset;
    if (preset === 'chase') {
      this.orbitPitch = 0.56;
      this.zoomDistance = 21;
    } else if (preset === 'overhead') {
      this.orbitPitch = 1.24;
      this.zoomDistance = 40;
    } else if (preset === 'street') {
      this.orbitPitch = 0.25;
      this.zoomDistance = 12;
    }
  }

  public setJoystickInput(x: number, y: number) {
    this.joystickVec.x = x;
    this.joystickVec.y = y;
    if (Math.hypot(x, y) > 0.1) {
      this.clearWalkTarget();
    }
  }

  public setPlayerShirtColor(hex: string) {
    this.playerRig.setShirtColor(hex);
  }

  public triggerWhistle() {
    this.whistleBurstTimer = 9.0;
    this.pushSnapshot();
  }

  public triggerFeed() {
    // Drop golden grain 2.2m directly ahead of the player
    this.feedOrigin.set(
      this.playerPos.x + Math.sin(this.playerRotY) * 2.2,
      0,
      this.playerPos.z + Math.cos(this.playerRotY) * 2.2
    );
    this.grainGroup.position.copy(this.feedOrigin);
    this.grainGroup.visible = true;
    this.feedTimer = 7.0;

    // Assign 5 visible non-burst pigeons to swoop down & eat
    let assigned = 0;
    for (const p of this.pigeons) {
      if (!p.isBurstOnly && assigned < 5) {
        p.feedSlot = assigned;
        assigned++;
      } else {
        p.feedSlot = -1;
      }
    }
    this.pushSnapshot();
  }

  public setSprintToggle(enabled: boolean) {
    this.sprintToggle = enabled;
  }

  public triggerNpcWave(npcId: string) {
    const entry = this.npcRigs.get(npcId);
    if (entry) {
      entry.waveTimer = 2.8;
    }
  }

  public teleportNear(x: number, z: number) {
    const resolved = this.resolveCollisions(x, z);
    this.playerPos.set(resolved.x, 0, resolved.z);
    this.clearWalkTarget();
    this.playerRig.group.position.copy(this.playerPos);
    this.pushSnapshot();
  }

  public clearWalkTarget() {
    this.walkTarget = null;
    this.waypointMesh.visible = false;
    this.waypointBeacon.visible = false;
  }

  public walkToWorldPoint(x: number, z: number) {
    const resolved = this.resolveCollisions(x, z);
    this.walkTarget = new THREE.Vector3(resolved.x, 0, resolved.z);
    this.waypointMesh.position.set(resolved.x, 0.06, resolved.z);
    this.waypointMesh.visible = true;
    this.waypointBeacon.position.set(resolved.x, 23, resolved.z);
    this.waypointBeacon.visible = true;
    this.pushSnapshot();
  }

  public showGuideBeacon(x: number, z: number) {
    const resolved = this.resolveCollisions(x, z);
    this.waypointMesh.position.set(resolved.x, 0.06, resolved.z);
    this.waypointMesh.visible = true;
    this.waypointBeacon.position.set(resolved.x, 23, resolved.z);
    this.waypointBeacon.visible = true;
  }

  public clearGuideBeacon() {
    if (!this.walkTarget) {
      this.waypointMesh.visible = false;
      this.waypointBeacon.visible = false;
    }
  }

  private resolveCollisions(nx: number, nz: number): { x: number; z: number } {
    let x = THREE.MathUtils.clamp(nx, -WORLD_HALF_EXTENT + 4, WORLD_HALF_EXTENT - 4);
    let z = THREE.MathUtils.clamp(nz, -WORLD_HALF_EXTENT + 4, WORLD_HALF_EXTENT - 4);

    for (const box of this.collisionBoxes) {
      if (x > box.minX && x < box.maxX && z > box.minZ && z < box.maxZ) {
        const dxMin = Math.abs(x - box.minX);
        const dxMax = Math.abs(box.maxX - x);
        const dzMin = Math.abs(z - box.minZ);
        const dzMax = Math.abs(box.maxZ - z);
        const m = Math.min(dxMin, dxMax, dzMin, dzMax);
        if (m === dxMin) x = box.minX;
        else if (m === dxMax) x = box.maxX;
        else if (m === dzMin) z = box.minZ;
        else z = box.maxZ;
      }
    }
    return { x, z };
  }

  private bindEvents() {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);

    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.handlePointerDown);
    window.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerup', this.handlePointerUp);
    dom.addEventListener('wheel', this.handleWheel, { passive: false });
    dom.addEventListener('webglcontextlost', this.handleContextLost);
    dom.addEventListener('webglcontextrestored', this.handleContextRestored);
  }

  private handleResize = () => {
    if (this.disposed) return;
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  };

  private handleKeyDown = (e: KeyboardEvent) => {
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    this.keysPressed.add(e.key.toLowerCase());
  };

  private handleKeyUp = (e: KeyboardEvent) => {
    this.keysPressed.delete(e.key.toLowerCase());
  };

  private handlePointerDown = (e: PointerEvent) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    this.isDragging = true;
    this.dragMoved = false;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
  };

  private handlePointerMove = (e: PointerEvent) => {
    if (!this.isDragging) return;
    const dx = e.clientX - this.lastPointerX;
    const dy = e.clientY - this.lastPointerY;
    if (Math.hypot(dx, dy) > 4) this.dragMoved = true;

    this.orbitYaw -= dx * 0.0065;
    this.orbitPitch = THREE.MathUtils.clamp(this.orbitPitch + dy * 0.005, 0.22, 1.32);

    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
  };

  private handlePointerUp = (e: PointerEvent) => {
    if (!this.isDragging) return;
    const wasClick = !this.dragMoved;
    this.isDragging = false;

    if (wasClick) {
      // Tap/click ground to walk smoothly there
      const rect = this.renderer.domElement.getBoundingClientRect();
      _pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      _pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      _raycaster.setFromCamera(_pointerNdc, this.camera);
      if (_raycaster.ray.intersectPlane(_groundPlane, _intersectPt)) {
        const hitX = _intersectPt.x;
        const hitZ = _intersectPt.z;
        if (Math.abs(hitX) < WORLD_HALF_EXTENT && Math.abs(hitZ) < WORLD_HALF_EXTENT) {
          this.walkToWorldPoint(hitX, hitZ);
        }
      }
    }
  };

  private handleWheel = (e: WheelEvent) => {
    e.preventDefault();
    this.zoomDistance = THREE.MathUtils.clamp(this.zoomDistance + e.deltaY * 0.025, 9, 52);
  };

  private handleContextLost = (e: Event) => {
    e.preventDefault();
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.callbacks.onContextLost();
  };

  private handleContextRestored = () => {
    this.callbacks.onContextRestored();
    if (!this.disposed) this.tick();
  };

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick = () => {
    if (this.disposed) return;
    const rawDt = this.clock.getDelta();
    const dt = Math.min(rawDt, 0.08);
    this.elapsed += dt;

    this.updatePlayer(dt);
    this.updateNpcs(dt);
    this.updatePigeons(dt);
    this.updateAmbientWorld(dt);
    this.updateCamera(dt);

    // Subtle sky breathing pulse on waypoint & vertical beacon
    if (this.waypointMesh.visible) {
      const s = 1 + Math.sin(this.elapsed * 5) * 0.14;
      this.waypointMesh.scale.set(s, s, 1);
      const bMat = this.waypointBeacon.material as THREE.MeshBasicMaterial;
      bMat.opacity = 0.22 + Math.sin(this.elapsed * 4) * 0.12;
    }

    this.renderer.render(this.scene, this.camera);

    this.snapshotAccum += dt;
    if (this.snapshotAccum >= 0.065) {
      this.snapshotAccum = 0;
      this.pushSnapshot();
    }

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private updatePlayer(dt: number) {
    // Combine keyboard WASD / Arrows + virtual Joystick in camera-relative XZ space
    let inputX = this.joystickVec.x;
    let inputZ = -this.joystickVec.y;

    if (this.keysPressed.has('w') || this.keysPressed.has('arrowup')) inputZ -= 1;
    if (this.keysPressed.has('s') || this.keysPressed.has('arrowdown')) inputZ += 1;
    if (this.keysPressed.has('a') || this.keysPressed.has('arrowleft')) inputX -= 1;
    if (this.keysPressed.has('d') || this.keysPressed.has('arrowright')) inputX += 1;

    const inputLen = Math.hypot(inputX, inputZ);
    const isSprinting = this.sprintToggle || this.keysPressed.has('shift');
    const maxSpeed = isSprinting ? 13.0 : 8.4;

    let desiredVx = 0;
    let desiredVz = 0;

    if (inputLen > 0.05) {
      this.clearWalkTarget();
      const nx = inputX / Math.max(1, inputLen);
      const nz = inputZ / Math.max(1, inputLen);
      // Camera-relative directions so "Up" always walks away from camera
      const sinY = Math.sin(this.orbitYaw);
      const cosY = Math.cos(this.orbitYaw);
      desiredVx = (nx * cosY + nz * sinY) * maxSpeed;
      desiredVz = (-nx * sinY + nz * cosY) * maxSpeed;
    } else if (this.walkTarget) {
      const dx = this.walkTarget.x - this.playerPos.x;
      const dz = this.walkTarget.z - this.playerPos.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 0.75) {
        this.clearWalkTarget();
      } else {
        desiredVx = (dx / dist) * maxSpeed * 0.92;
        desiredVz = (dz / dist) * maxSpeed * 0.92;
      }
    }

    this.playerVelocity.x = THREE.MathUtils.damp(this.playerVelocity.x, desiredVx, 11, dt);
    this.playerVelocity.y = THREE.MathUtils.damp(this.playerVelocity.y, desiredVz, 11, dt);

    const speed = Math.hypot(this.playerVelocity.x, this.playerVelocity.y);
    if (speed > 0.08) {
      const resolved = this.resolveCollisions(
        this.playerPos.x + this.playerVelocity.x * dt,
        this.playerPos.z + this.playerVelocity.y * dt
      );
      this.playerPos.x = resolved.x;
      this.playerPos.z = resolved.z;

      const targetYaw = Math.atan2(this.playerVelocity.x, this.playerVelocity.y);
      let deltaYaw = targetYaw - this.playerRotY;
      while (deltaYaw > Math.PI) deltaYaw -= Math.PI * 2;
      while (deltaYaw < -Math.PI) deltaYaw += Math.PI * 2;
      this.playerRotY += deltaYaw * (1 - Math.exp(-12 * dt));

      this.walkPhase += dt * speed * 1.45;
      const swing = Math.sin(this.walkPhase) * Math.min(0.68, speed * 0.09);
      this.playerRig.leftLeg.rotation.x = swing;
      this.playerRig.rightLeg.rotation.x = -swing;
      this.playerRig.leftArm.rotation.x = -swing * 0.75;
      this.playerRig.rightArm.rotation.x = swing * 0.75;
      this.playerRig.bodyPivot.position.y = Math.abs(Math.cos(this.walkPhase * 2)) * 0.055;
    } else {
      // Gentle idle breathing
      this.playerRig.leftLeg.rotation.x = THREE.MathUtils.damp(this.playerRig.leftLeg.rotation.x, 0, 10, dt);
      this.playerRig.rightLeg.rotation.x = THREE.MathUtils.damp(this.playerRig.rightLeg.rotation.x, 0, 10, dt);
      this.playerRig.leftArm.rotation.x = THREE.MathUtils.damp(this.playerRig.leftArm.rotation.x, 0, 10, dt);
      this.playerRig.rightArm.rotation.x = THREE.MathUtils.damp(this.playerRig.rightArm.rotation.x, 0, 10, dt);
      this.playerRig.bodyPivot.position.y = Math.sin(this.elapsed * 2.2) * 0.02;
    }

    this.playerRig.group.position.copy(this.playerPos);
    this.playerRig.group.rotation.y = this.playerRotY;

    // Radar ring subtle scale breath
    const ringScale = 1 + Math.sin(this.elapsed * 2.6) * 0.06;
    this.playerRig.radarRing.scale.set(ringScale, ringScale, 1);
  }

  private updateAmbientWorld(dt: number) {
    // 1. Waving bamboo rooftop loft flags
    for (const f of this.loftFlags) {
      f.pivot.rotation.y = Math.sin(this.elapsed * 2.6 + f.phase) * 0.24;
      f.pivot.rotation.z = Math.sin(this.elapsed * 4.2 + f.phase * 1.3) * 0.08;
    }

    // 2. Cruising Cairo Tuk-Tuk gently circling the central plaza roundabout
    if (this.cruisingTukTuk) {
      this.tukTukAngle += dt * 0.34;
      const r = 13.0;
      const tx = Math.cos(this.tukTukAngle) * r;
      const tz = Math.sin(this.tukTukAngle) * r;
      this.cruisingTukTuk.position.set(tx, 0, tz);
      this.cruisingTukTuk.rotation.y = Math.atan2(-Math.sin(this.tukTukAngle), Math.cos(this.tukTukAngle));
    }

    // 2b. Cruising Egyptian Microbuses along Suez Highway ("محور السويس")
    for (const bus of this.microbuses) {
      bus.group.position.x += bus.speed * dt;
      if (bus.speed > 0 && bus.group.position.x > bus.maxX) {
        bus.group.position.x = bus.minX;
      } else if (bus.speed < 0 && bus.group.position.x < bus.minX) {
        bus.group.position.x = bus.maxX;
      }
    }

    // 3. Collectible grain sacks & golden feathers
    for (const pk of this.pickups) {
      if (pk.respawnTimer > 0) {
        pk.respawnTimer = Math.max(0, pk.respawnTimer - dt);
        if (pk.respawnTimer === 0) pk.group.visible = true;
        continue;
      }

      const core = pk.group.getObjectByName('floatCore');
      if (core) {
        core.position.y = 0.95 + Math.sin(this.elapsed * 2.8 + pk.spec.x) * 0.14;
        core.rotation.y = this.elapsed * 1.6 + pk.spec.z * 0.1;
      }

      const dist = Math.hypot(this.playerPos.x - pk.spec.x, this.playerPos.z - pk.spec.z);
      if (dist < 1.85) {
        pk.group.visible = false;
        pk.respawnTimer = 28;
        this.callbacks.onPickup(pk.spec);
      }
    }
  }

  private updateNpcs(dt: number) {
    this.npcRigs.forEach((npc) => {
      const dist = npc.basePos.distanceTo(this.playerPos);

      if (dist < 14) {
        // Pause patrolling and politely face player
        const targetYaw = Math.atan2(this.playerPos.x - npc.basePos.x, this.playerPos.z - npc.basePos.z);
        let dyaw = targetYaw - npc.rig.group.rotation.y;
        while (dyaw > Math.PI) dyaw -= Math.PI * 2;
        while (dyaw < -Math.PI) dyaw += Math.PI * 2;
        npc.rig.group.rotation.y += dyaw * (1 - Math.exp(-6 * dt));
        npc.rig.leftLeg.rotation.x = THREE.MathUtils.damp(npc.rig.leftLeg.rotation.x, 0, 8, dt);
        npc.rig.rightLeg.rotation.x = THREE.MathUtils.damp(npc.rig.rightLeg.rotation.x, 0, 8, dt);
        npc.rig.leftArm.rotation.x = THREE.MathUtils.damp(npc.rig.leftArm.rotation.x, 0, 8, dt);
        npc.rig.bodyPivot.position.y = Math.sin(this.elapsed * 2 + npc.homePos.x) * 0.022;
      } else {
        // Gentle strolling loop near landmark
        npc.patrolPhase += dt * 0.36;
        const tx = npc.homePos.x + Math.cos(npc.patrolPhase) * npc.patrolRadius;
        const tz = npc.homePos.z + Math.sin(npc.patrolPhase) * npc.patrolRadius;
        const vx = tx - npc.basePos.x;
        const vz = tz - npc.basePos.z;
        npc.basePos.x = THREE.MathUtils.damp(npc.basePos.x, tx, 2.5, dt);
        npc.basePos.z = THREE.MathUtils.damp(npc.basePos.z, tz, 2.5, dt);

        const moveYaw = Math.atan2(vx, vz);
        let dyaw = moveYaw - npc.rig.group.rotation.y;
        while (dyaw > Math.PI) dyaw -= Math.PI * 2;
        while (dyaw < -Math.PI) dyaw += Math.PI * 2;
        npc.rig.group.rotation.y += dyaw * (1 - Math.exp(-4 * dt));

        const swing = Math.sin(this.elapsed * 4.2 + npc.homePos.x) * 0.3;
        npc.rig.leftLeg.rotation.x = swing;
        npc.rig.rightLeg.rotation.x = -swing;
        npc.rig.leftArm.rotation.x = -swing * 0.6;
        npc.rig.bodyPivot.position.y = Math.abs(Math.cos(this.elapsed * 4.2)) * 0.03;
      }

      npc.rig.group.position.copy(npc.basePos);

      // Wave arm animation after player greets them
      if (npc.waveTimer > 0) {
        npc.waveTimer = Math.max(0, npc.waveTimer - dt);
        npc.rig.rightArm.rotation.z = -2.4 + Math.sin(this.elapsed * 14) * 0.35;
        npc.rig.rightArm.rotation.x = -0.3;
      } else {
        npc.rig.rightArm.rotation.z = THREE.MathUtils.damp(npc.rig.rightArm.rotation.z, 0, 8, dt);
        npc.rig.rightArm.rotation.x = THREE.MathUtils.damp(npc.rig.rightArm.rotation.x, 0, 8, dt);
      }
    });
  }

  private updatePigeons(dt: number) {
    if (this.whistleBurstTimer > 0) {
      this.whistleBurstTimer = Math.max(0, this.whistleBurstTimer - dt);
    }
    if (this.feedTimer > 0) {
      this.feedTimer = Math.max(0, this.feedTimer - dt);
      if (this.feedTimer === 0) {
        this.grainGroup.visible = false;
        for (const p of this.pigeons) p.feedSlot = -1;
      }
    }

    const burstFactor = this.whistleBurstTimer > 0 ? 1.55 : 1.0;

    for (const p of this.pigeons) {
      if (p.isBurstOnly) {
        p.group.visible = this.whistleBurstTimer > 0;
        if (!p.group.visible) continue;
      }

      if (p.feedSlot >= 0 && this.feedTimer > 0) {
        // Swoop down to peck scattered golden grain at player's feet
        const angle = (p.feedSlot / 5) * Math.PI * 2 + 0.3;
        const tx = this.feedOrigin.x + Math.cos(angle) * 1.15;
        const tz = this.feedOrigin.z + Math.sin(angle) * 1.15;
        const peckBob = this.feedTimer < 5.2 ? Math.abs(Math.sin(this.elapsed * 11 + p.feedSlot)) * 0.14 : 0;
        const ty = 0.24 + peckBob;

        p.group.position.x = THREE.MathUtils.damp(p.group.position.x, tx, 2.2, dt);
        p.group.position.y = THREE.MathUtils.damp(p.group.position.y, ty, 2.4, dt);
        p.group.position.z = THREE.MathUtils.damp(p.group.position.z, tz, 2.2, dt);

        p.group.rotation.y = Math.atan2(this.feedOrigin.x - p.group.position.x, this.feedOrigin.z - p.group.position.z);
        p.group.rotation.z = 0;

        const isLanded = p.group.position.y < 0.85;
        const flap = isLanded
          ? 0.08 + Math.sin(this.elapsed * 6 + p.feedSlot) * 0.05
          : Math.sin(this.elapsed * 18 + p.phase) * 0.72;
        p.leftWing.rotation.z = flap;
        p.rightWing.rotation.z = -flap;
        continue;
      }

      p.phase += dt * p.orbitSpeed * burstFactor;
      const radBoost = this.whistleBurstTimer > 0 ? 1.35 : 1.0;
      const cx = p.orbitCenter.x + (p.isBurstOnly ? this.playerPos.x * 0.45 : 0);
      const cz = p.orbitCenter.z + (p.isBurstOnly ? this.playerPos.z * 0.45 : 0);
      const px = cx + Math.cos(p.phase) * p.orbitRadius * radBoost;
      const pz = cz + Math.sin(p.phase) * p.orbitRadius * radBoost;
      const py = p.orbitHeight + Math.sin(p.phase * 2.1) * p.heightWave + (this.whistleBurstTimer > 0 ? 2.5 : 0);

      p.group.position.x = THREE.MathUtils.damp(p.group.position.x, px, 3.0, dt);
      p.group.position.y = THREE.MathUtils.damp(p.group.position.y, py, 2.5, dt);
      p.group.position.z = THREE.MathUtils.damp(p.group.position.z, pz, 3.0, dt);

      // Face tangent flight direction
      const tx = -Math.sin(p.phase);
      const tz = Math.cos(p.phase);
      p.group.rotation.y = Math.atan2(tx, tz);
      p.group.rotation.z = -0.22; // graceful bank into turn

      // Wing flap cycle
      const flap = Math.sin(this.elapsed * 13 * burstFactor + p.phase * 4) * 0.65;
      p.leftWing.rotation.z = flap;
      p.rightWing.rotation.z = -flap;
    }
  }

  private updateCamera(dt: number) {
    const horizDist = Math.cos(this.orbitPitch) * this.zoomDistance;
    const vertHeight = Math.sin(this.orbitPitch) * this.zoomDistance + (this.cameraPreset === 'street' ? 1.8 : 0.8);

    _targetCamPos.set(
      this.playerPos.x + Math.sin(this.orbitYaw) * horizDist,
      vertHeight,
      this.playerPos.z + Math.cos(this.orbitYaw) * horizDist
    );

    _targetLookAt.set(
      this.playerPos.x,
      this.cameraPreset === 'street' ? 2.1 : 1.5,
      this.playerPos.z
    );

    if (this.elapsed < 0.08) {
      this.camera.position.copy(_targetCamPos);
      _currentLookAt.copy(_targetLookAt);
    } else {
      const k = 1 - Math.exp(-7.5 * dt);
      this.camera.position.lerp(_targetCamPos, k);
      _currentLookAt.lerp(_targetLookAt, k);
    }
    this.camera.lookAt(_currentLookAt);
  }

  private pushSnapshot() {
    const playerLngLat = worldToLngLat(this.playerPos.x, this.playerPos.z);
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);

    let nearestNpcId: string | null = null;
    let nearestDistance = Infinity;
    const projectedLabels: ProjectedLabel[] = [];

    this.npcRigs.forEach((npc, id) => {
      const npcLngLat = worldToLngLat(npc.basePos.x, npc.basePos.z);
      const distance = calculateMetersDistance(playerLngLat, npcLngLat);
      if (distance < nearestDistance) {
        nearestDistance = distance;
        nearestNpcId = id;
      }

      _projVec.set(npc.basePos.x, 2.55, npc.basePos.z);
      _projVec.project(this.camera);
      const inFront = _projVec.z > -1 && _projVec.z < 1;
      const sx = (_projVec.x * 0.5 + 0.5) * width;
      const sy = (-_projVec.y * 0.5 + 0.5) * height;
      const visible = inFront && sx > -60 && sx < width + 60 && sy > -30 && sy < height + 30;

      projectedLabels.push({
        id,
        label: npc.shortLabel,
        specialty: npc.specialty,
        sx,
        sy,
        visible,
        distance: Math.round(distance),
        isNear: distance <= PROXIMITY_METERS,
        color: npc.color,
      });
    });

    const projectedLandmarks: ProjectedLandmark[] = STREET_LABELS.map((st) => {
      const ly =
        st.id === 'st-mosque'
          ? 24.5
          : st.id === 'st-plaza' || st.id === 'st-pitch'
          ? 9.8
          : 4.4;
      _projVec.set(st.x, ly, st.z);
      _projVec.project(this.camera);
      const inFront = _projVec.z > -1 && _projVec.z < 1;
      const sx = (_projVec.x * 0.5 + 0.5) * width;
      const sy = (-_projVec.y * 0.5 + 0.5) * height;
      const dist = Math.hypot(this.playerPos.x - st.x, this.playerPos.z - st.z);
      return {
        id: st.id,
        label: st.name,
        sx,
        sy,
        visible: inFront && dist < 75 && sx > 40 && sx < width - 40 && sy > 50 && sy < height - 90,
      };
    });

    this.callbacks.onSnapshot({
      playerX: this.playerPos.x,
      playerZ: this.playerPos.z,
      playerRotY: this.playerRotY,
      playerLngLat,
      nearestNpcId: nearestDistance <= PROXIMITY_METERS ? nearestNpcId : null,
      nearestDistance: Math.round(nearestDistance),
      projectedLabels,
      projectedLandmarks,
      flockActive: this.whistleBurstTimer > 0,
      feedingActive: this.feedTimer > 0,
      isSprinting: this.sprintToggle || this.keysPressed.has('shift'),
      walkTarget: this.walkTarget ? { x: this.walkTarget.x, z: this.walkTarget.z } : null,
    });
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);

    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.handlePointerDown);
    dom.removeEventListener('wheel', this.handleWheel);
    dom.removeEventListener('webglcontextlost', this.handleContextLost);
    dom.removeEventListener('webglcontextrestored', this.handleContextRestored);

    this.scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry?.dispose();
        if (Array.isArray(obj.material)) {
          obj.material.forEach((m) => m.dispose());
        } else {
          obj.material?.dispose();
        }
      }
    });

    this.textures.dispose();
    this.renderer.dispose();
    if (dom.parentElement === this.container) {
      this.container.removeChild(dom);
    }
  }
}
