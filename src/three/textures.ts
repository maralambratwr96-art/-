import * as THREE from 'three';

function createCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function configureColorTexture(
  canvas: HTMLCanvasElement,
  anisotropy: number,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

export interface ProceduralTextures {
  asphalt: THREE.CanvasTexture;
  sidewalk: THREE.CanvasTexture;
  plazaTile: THREE.CanvasTexture;
  woodLoft: THREE.CanvasTexture;
  awningStripe: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  skyGradSunset: THREE.CanvasTexture;
  skyGradMorning: THREE.CanvasTexture;
  skyGradNight: THREE.CanvasTexture;
  footballTurf: THREE.CanvasTexture;
  facadeCache: Map<string, { map: THREE.CanvasTexture; emissiveMap: THREE.CanvasTexture }>;
  getFacadeTextures: (
    wallColor: string,
    trimColor: string,
    variant: string
  ) => { map: THREE.CanvasTexture; emissiveMap: THREE.CanvasTexture };
  dispose: () => void;
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextures {
  const allTextures: THREE.Texture[] = [];
  const facadeCache = new Map<string, { map: THREE.CanvasTexture; emissiveMap: THREE.CanvasTexture }>();

  // 1. Subtle Cairo Asphalt
  const [asphC, asphCtx] = createCanvas(256, 256);
  asphCtx.fillStyle = '#33363b';
  asphCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4200; i++) {
    const x = (Math.sin(i * 12.9898) * 43758.5453) % 1;
    const y = (Math.sin(i * 78.233) * 19341.123) % 1;
    const v = 42 + Math.floor(Math.abs(Math.sin(i * 4.17)) * 28);
    asphCtx.fillStyle = `rgb(${v},${v + 1},${v + 4})`;
    asphCtx.fillRect(Math.abs(x) * 256, Math.abs(y) * 256, 2, 2);
  }
  const asphalt = configureColorTexture(asphC, maxAnisotropy, 46, 46);
  allTextures.push(asphalt);

  // 2. Sidewalk paving blocks
  const [swC, swCtx] = createCanvas(256, 256);
  swCtx.fillStyle = '#9c9385';
  swCtx.fillRect(0, 0, 256, 256);
  swCtx.strokeStyle = 'rgba(65, 58, 48, 0.42)';
  swCtx.lineWidth = 3;
  for (let y = 0; y < 256; y += 64) {
    for (let x = 0; x < 256; x += 64) {
      const shade = ((x / 64 + y / 64) % 2 === 0) ? '#a69c8e' : '#968d7f';
      swCtx.fillStyle = shade;
      swCtx.fillRect(x + 2, y + 2, 60, 60);
      swCtx.strokeRect(x, y, 64, 64);
    }
  }
  const sidewalk = configureColorTexture(swC, maxAnisotropy, 14, 14);
  allTextures.push(sidewalk);

  // 3. Central Plaza interlocking Egyptian patterned tiles
  const [plC, plCtx] = createCanvas(256, 256);
  plCtx.fillStyle = '#b4a58f';
  plCtx.fillRect(0, 0, 256, 256);
  plCtx.strokeStyle = 'rgba(92, 74, 54, 0.35)';
  plCtx.lineWidth = 2;
  for (let y = 0; y < 256; y += 32) {
    for (let x = 0; x < 256; x += 32) {
      const isWarm = ((x + y) / 32) % 2 === 0;
      plCtx.fillStyle = isWarm ? '#c2b39c' : '#a99983';
      plCtx.fillRect(x + 1, y + 1, 30, 30);
      plCtx.strokeRect(x, y, 32, 32);
    }
  }
  const plazaTile = configureColorTexture(plC, maxAnisotropy, 5, 5);
  allTextures.push(plazaTile);

  // 4. Slatted weathered wood for Cairo rooftop pigeon lofts (غية حمام)
  const [wdC, wdCtx] = createCanvas(256, 256);
  wdCtx.fillStyle = '#735034';
  wdCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 22) {
    const tone = 92 + ((y * 7) % 34);
    wdCtx.fillStyle = `rgb(${tone + 20}, ${tone - 8}, ${tone - 36})`;
    wdCtx.fillRect(0, y, 256, 18);
    // Darker gap between wooden slats
    wdCtx.fillStyle = '#332011';
    wdCtx.fillRect(0, y + 18, 256, 4);
    // Subtle wood grain lines
    wdCtx.fillStyle = 'rgba(40, 24, 12, 0.18)';
    wdCtx.fillRect(0, y + 5, 256, 2);
    wdCtx.fillRect(0, y + 12, 256, 1);
  }
  // Vertical framing beams
  wdCtx.fillStyle = '#523620';
  wdCtx.fillRect(0, 0, 12, 256);
  wdCtx.fillRect(122, 0, 12, 256);
  wdCtx.fillRect(244, 0, 12, 256);
  const woodLoft = configureColorTexture(wdC, maxAnisotropy, 1, 1);
  allTextures.push(woodLoft);

  // 5. Traditional Cairo cafe awning stripes
  const [awC, awCtx] = createCanvas(256, 128);
  for (let x = 0; x < 256; x += 32) {
    awCtx.fillStyle = (x / 32) % 2 === 0 ? '#9c3d24' : '#e8dfd1';
    awCtx.fillRect(x, 0, 32, 128);
  }
  const awningStripe = configureColorTexture(awC, maxAnisotropy, 2, 1);
  allTextures.push(awningStripe);

  // 6. Soft radial contact shadow
  const [csC, csCtx] = createCanvas(128, 128);
  const grad = csCtx.createRadialGradient(64, 64, 6, 64, 64, 62);
  grad.addColorStop(0, 'rgba(0,0,0,0.62)');
  grad.addColorStop(0.55, 'rgba(0,0,0,0.22)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  csCtx.fillStyle = grad;
  csCtx.fillRect(0, 0, 128, 128);
  const contactShadow = new THREE.CanvasTexture(csC);
  contactShadow.colorSpace = THREE.SRGBColorSpace;
  contactShadow.needsUpdate = true;
  allTextures.push(contactShadow);

  // 7. Sky dome gradient textures
  function makeSkyGrad(top: string, mid: string, horizon: string): THREE.CanvasTexture {
    const [sc, sctx] = createCanvas(32, 256);
    const g = sctx.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, top);
    g.addColorStop(0.55, mid);
    g.addColorStop(1, horizon);
    sctx.fillStyle = g;
    sctx.fillRect(0, 0, 32, 256);
    const t = new THREE.CanvasTexture(sc);
    t.colorSpace = THREE.SRGBColorSpace;
    t.needsUpdate = true;
    allTextures.push(t);
    return t;
  }

  const skyGradSunset = makeSkyGrad('#253b6e', '#9b6b63', '#e5a468');
  const skyGradMorning = makeSkyGrad('#3a7bc2', '#82b3de', '#dce7ef');
  const skyGradNight = makeSkyGrad('#0a0f1c', '#131d33', '#222f4d');

  // 7b. Egyptian 5-a-side synthetic turf pitch ("الملعب الخماسي")
  const [ftC, ftCtx] = createCanvas(512, 384);
  for (let i = 0; i < 8; i++) {
    ftCtx.fillStyle = i % 2 === 0 ? '#2f7a44' : '#35884c';
    ftCtx.fillRect(i * 64, 0, 64, 384);
  }
  ftCtx.strokeStyle = 'rgba(248, 250, 245, 0.92)';
  ftCtx.lineWidth = 5;
  // Touchlines
  ftCtx.strokeRect(18, 18, 476, 348);
  // Halfway line
  ftCtx.beginPath();
  ftCtx.moveTo(256, 18);
  ftCtx.lineTo(256, 366);
  ftCtx.stroke();
  // Center circle & spot
  ftCtx.beginPath();
  ftCtx.arc(256, 192, 46, 0, Math.PI * 2);
  ftCtx.stroke();
  ftCtx.fillStyle = '#f8faf5';
  ftCtx.beginPath();
  ftCtx.arc(256, 192, 5, 0, Math.PI * 2);
  ftCtx.fill();
  // Left & Right penalty boxes
  ftCtx.strokeRect(18, 108, 66, 168);
  ftCtx.strokeRect(428, 108, 66, 168);
  const footballTurf = configureColorTexture(ftC, maxAnisotropy, 1, 1);
  footballTurf.wrapS = THREE.ClampToEdgeWrapping;
  footballTurf.wrapT = THREE.ClampToEdgeWrapping;
  allTextures.push(footballTurf);

  // 8. Cairo apartment facade generator with lit night window emissive map
  function getFacadeTextures(wallColor: string, trimColor: string, variant: string) {
    const key = `${wallColor}|${trimColor}|${variant}`;
    const cached = facadeCache.get(key);
    if (cached) return cached;

    const [fc, fctx] = createCanvas(256, 256);
    const [ec, ectx] = createCanvas(256, 256);

    fctx.fillStyle = wallColor;
    fctx.fillRect(0, 0, 256, 256);

    ectx.fillStyle = '#000000';
    ectx.fillRect(0, 0, 256, 256);

    // Subtle plaster noise texture
    for (let i = 0; i < 650; i++) {
      const px = Math.abs(Math.sin(i * 19.31 + variant.length)) * 256;
      const py = Math.abs(Math.cos(i * 41.17)) * 256;
      fctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.05)';
      fctx.fillRect(px, py, 6, 4);
    }

    // Horizontal floor string courses
    const floors = 4;
    const floorH = 256 / floors;
    const cols = 4;
    const colW = 256 / cols;

    for (let r = 0; r < floors; r++) {
      const fy = r * floorH;
      fctx.fillStyle = trimColor;
      fctx.globalAlpha = 0.45;
      fctx.fillRect(0, fy, 256, 4);
      fctx.globalAlpha = 1;

      for (let c = 0; c < cols; c++) {
        const cx = c * colW + 14;
        const cy = fy + 16;
        const ww = 34;
        const wh = 36;

        // Window frame
        fctx.fillStyle = trimColor;
        fctx.fillRect(cx - 3, cy - 3, ww + 6, wh + 6);

        // Shutter / dark interior glass
        const litSeed = Math.sin((r * 7 + c * 13 + wallColor.charCodeAt(1)) * 12.3);
        const isLit = litSeed > 0.12;
        fctx.fillStyle = '#252d38';
        fctx.fillRect(cx, cy, ww, wh);

        // Louvered Egyptian wooden shutters (شيش) flanking window
        fctx.fillStyle = '#4e5d52';
        fctx.fillRect(cx - 8, cy, 6, wh);
        fctx.fillRect(cx + ww + 2, cy, 6, wh);

        // Mullion cross
        fctx.fillStyle = '#6f7782';
        fctx.fillRect(cx + ww / 2 - 1, cy, 2, wh);
        fctx.fillRect(cx, cy + wh * 0.48, ww, 2);

        if (isLit) {
          ectx.fillStyle = litSeed > 0.6 ? '#ffcf86' : '#ffe0ad';
          ectx.fillRect(cx + 2, cy + 2, ww - 4, wh - 4);
          ectx.fillStyle = '#000000';
          ectx.fillRect(cx + ww / 2 - 1, cy, 2, wh);
          ectx.fillRect(cx, cy + wh * 0.48, ww, 2);
        }
      }
    }

    const map = configureColorTexture(fc, maxAnisotropy, 1, 1);
    const emissiveMap = configureColorTexture(ec, maxAnisotropy, 1, 1);
    allTextures.push(map, emissiveMap);
    const entry = { map, emissiveMap };
    facadeCache.set(key, entry);
    return entry;
  }

  return {
    asphalt,
    sidewalk,
    plazaTile,
    woodLoft,
    awningStripe,
    contactShadow,
    skyGradSunset,
    skyGradMorning,
    skyGradNight,
    footballTurf,
    facadeCache,
    getFacadeTextures,
    dispose: () => {
      allTextures.forEach((t) => t.dispose());
    },
  };
}
