/**
 * Procedural WebXR Sci-Fi Final Boss Dreadnought:
 *   Singularity Overlord Titan (Stage 5 Boss) (Universal) — Mark II Sovereign Edition
 * File: meshy_test_0/models/stage5/singularity_overlord_1.js
 *
 * Enemy Spec:
 *   - Enemy ID:       final_boss_titan
 *   - Classification: Boss Dreadnought
 *   - Device:         Universal Active (WebXR VR, ARCore, Mobile, Desktop)
 *   - Description:    Colossal multi-phase titan armed with twin Gravitational Torpedo pods
 *                     and a concentrated Overlord Annihilator beam.
 *
 * Architectural & Visual Highlights:
 *  - Original colossal multi-phase procedural + SVG Three.js Dreadnought Titan (+Z forward, +Y up):
 *      ~7.60m (W) x 3.20m (H) x 10.40m (L), elevated cleanly above y = 0 (BASE_CENTER_Y = 1.68m)
 *  - High-Visibility Pure Black-Space (#000000) Sovereign Palette:
 *      * Royal Void-Titanium & Obsidian-Violet nanite armor (#5b4b92) with brushed silver-violet
 *        bevel seams and lifted emissive floor so every hull facet pops on #000000 WebXR space
 *      * Imperial Sovereign Gold-Alloy (#f6d478) & Brushed Platinum (#edf4ff) articulated bow
 *        mandibles, wing armor ribs, astrolabe containment rings, and command crown spires
 *      * Open-cage Dorsal Singularity Event Horizon Core with custom stereo-safe GLSL gravitational
 *        lensing black-hole shader, swirling plasma accretion disk, and 3 counter-rotating gyro rings
 *      * 6-Bell Aft Capital Singularity Drive Bank with swirling GLSL plasma cores, additive
 *        exhaust plumes, and streaming WebXR ion-wake particles
 *  - True 3-Phase Boss Combat Animation (9.0s seamless loop + manual setPhase(1|2|3|'auto')):
 *      * Phase 1 (0.0s–3.0s): Singularity Awakening — balanced mandibles & steady barrage
 *      * Phase 2 (3.0s–6.0s): Event Horizon Surge — mandibles widen, gyro rings tilt & accelerate
 *      * Phase 3 (6.0s–9.0s): Overlord Cataclysm — full mandible flare, crown fins deploy, peak overdrive
 *  - 100% Decal-Controlled Weapon Systems (8 independent code-toggleable decals, exact 28.0m range):
 *      Lasers (`Decal_LaserBurn_*` -> Decals Tab "Laser Burns"):
 *        1. Decal_LaserBurn_Overlord_Annihilator_Beam   (Primary Central Bow Super-Beam — 28.0m)
 *        2. Decal_LaserBurn_Port_Mandible_Lance         (Port Bow Mandible Heavy Lance — 28.0m)
 *        3. Decal_LaserBurn_Starboard_Mandible_Lance    (Starboard Bow Mandible Heavy Lance — 28.0m)
 *        4. Decal_LaserBurn_Dorsal_EventHorizon_Beam    (Dorsal Singularity Core Focusing Beam — 28.0m)
 *      Twin Gravitational Torpedo Pods (`Decal_MissileStrike_*` -> Decals Tab "Missile Strikes"):
 *        5. Decal_MissileStrike_Port_Pod_Upper_GravTorpedo      (Port Pod Upper Torpedo Salvo — 28.0m)
 *        6. Decal_MissileStrike_Port_Pod_Lower_GravTorpedo      (Port Pod Lower Torpedo Salvo — 28.0m)
 *        7. Decal_MissileStrike_Starboard_Pod_Upper_GravTorpedo (Starboard Pod Upper Torpedo Salvo — 28.0m)
 *        8. Decal_MissileStrike_Starboard_Pod_Lower_GravTorpedo (Starboard Pod Lower Torpedo Salvo — 28.0m)
 *  - Compatible with meshy_test_0/index.html Decals Tab, window.toggleDecalMesh(name, bool),
 *    window.DECAL_CONFIG, window.applyDecalsVisibility(), and standalone decalController API.
 *  - WebXR Universal optimization: shared pooled geometries & materials, zero per-frame allocations,
 *    stereo-safe GLSL shaders, and clean initial Box3 framing.
 */
import * as THREE from 'three';

export const duration = 9.0; // Seamless 9.0s multi-phase boss loop (3.0s per phase)
export const preserveScale = true; // Preserve true 1:1 physical meter footprint

export const laserDecalNames = [
  'Decal_LaserBurn_Overlord_Annihilator_Beam',
  'Decal_LaserBurn_Port_Mandible_Lance',
  'Decal_LaserBurn_Starboard_Mandible_Lance',
  'Decal_LaserBurn_Dorsal_EventHorizon_Beam'
];

export const missileDecalNames = [
  'Decal_MissileStrike_Port_Pod_Upper_GravTorpedo',
  'Decal_MissileStrike_Port_Pod_Lower_GravTorpedo',
  'Decal_MissileStrike_Starboard_Pod_Upper_GravTorpedo',
  'Decal_MissileStrike_Starboard_Pod_Lower_GravTorpedo'
];

export const weaponDecalNames = [...laserDecalNames, ...missileDecalNames];
export const allDecalNames = [...weaponDecalNames];
export const weaponDecalName = laserDecalNames[0];

const TARGET_WIDTH = 7.60;
const TARGET_HEIGHT = 3.20;
const TARGET_LENGTH = 10.40;
const BASE_CENTER_Y = 1.68; // Clears y = 0 cleanly across hover + banking

const LASER_RANGE = 28.0;   // Exact 28.0m Annihilator beam & mandible lance range (+Z)
const MISSILE_RANGE = 28.0; // Exact 28.0m Gravitational Torpedo salvo range (+Z)

const LASER_BOLTS_PER_CANNON = 5;
const LASER_BURSTS_PER_LOOP = 9; // Exact integer cycles per 9.0s loop (1 burst/sec per barrel)
const LASER_SPARKS_PER_CANNON = 20;

const MISSILES_PER_LANE = 3;      // 3 staggered 3D Gravitational Torpedoes per lane (12 active total)
const MISSILE_FLIGHTS_PER_LOOP = 3; // Exact integer cycles per 9.0s loop
const MISSILE_SPARKS_PER_LANE = 22;

// =============================================================================
// SVG VECTOR PATH PROFILES (Sculpted Sovereign Dreadnought Silhouette)
// =============================================================================
const SVG_PATHS = {
  // Colossal central armored spine deck planform (X = half-width mirrored, Y = fore-aft Z)
  centralCitadelHull:
    'M 0.00 3.20 L 0.56 2.95 L 0.94 2.10 L 1.24 1.05 L 1.62 -0.10 L 1.84 -1.45 L 1.72 -3.10 L 1.38 -4.45 L 0.85 -4.92 L 0.00 -5.05 L -0.85 -4.92 L -1.38 -4.45 L -1.72 -3.10 L -1.84 -1.45 L -1.62 -0.10 L -1.24 1.05 L -0.94 2.10 L -0.56 2.95 Z',

  // Articulated forward twin-mandible Annihilator rail blade (one side +X; mirrored for -X)
  bowMandibleBlade:
    'M 0.24 5.18 L 0.46 5.02 L 0.68 4.10 L 0.96 2.75 L 1.26 1.28 L 1.46 0.15 L 0.78 -0.05 L 0.44 1.35 L 0.30 3.15 L 0.20 4.88 Z',

  // Gold-platinum upper armor ridge plate over each mandible
  bowMandibleCrown:
    'M 0.34 4.80 L 0.54 4.55 L 0.78 3.20 L 1.08 1.55 L 1.22 0.48 L 0.84 0.38 L 0.54 1.65 L 0.38 3.35 Z',

  // Swept Sovereign Cathedral Delta Wing connecting mid-aft hull to twin wingtip torpedo pods
  sovereignDeltaWing:
    'M 1.36 0.18 L 2.25 -0.45 L 3.36 -1.18 L 3.48 -2.35 L 2.95 -3.42 L 1.98 -3.76 L 1.32 -3.38 L 1.30 -1.55 Z',

  // Stepped gold-platinum upper wing carapace overlay
  sovereignWingArmorCap:
    'M 1.54 -0.18 L 2.34 -0.72 L 3.18 -1.36 L 3.22 -2.18 L 2.72 -3.02 L 1.88 -3.28 L 1.50 -2.62 Z',

  // Twin Wingtip Gravitational Torpedo Pod side silhouette (local X = fore-aft Z, local Y = Y)
  gravTorpedoPodSide:
    'M -3.55 -0.82 L -0.58 -0.98 L -0.18 -0.68 L -0.18 -0.06 L -0.64 0.22 L -3.12 0.12 L -3.72 -0.36 Z',

  // Swept dorsal crown blade fin (local X = fore-aft Z, local Y = height Y)
  sovereignCrownSpire:
    'M -3.95 0.00 L -2.65 0.00 L -2.98 0.56 L -3.35 1.38 L -3.65 0.78 L -4.10 1.12 L -4.06 0.38 Z',

  // Deployable phase-reactive dorsal stabilizer vane (local X = fore-aft Z, local Y = height Y)
  phaseWingVane:
    'M -3.35 0.00 L -1.55 0.00 L -2.28 0.58 L -3.25 0.96 L -3.65 0.45 Z',

  // Ventral dreadnought armored keel spine (local X = fore-aft Z, local Y = Y)
  ventralKeelProfile:
    'M -4.45 -0.65 L -1.40 -1.36 L 1.65 -1.18 L 3.75 -0.62 L 3.35 -0.34 L -1.25 -0.52 L -4.25 -0.38 Z'
};

export const metadata = {
  id: 'singularity_overlord_1',
  enemyId: 'final_boss_titan',
  proceduralFile: 'singularity_overlord_1.js',
  name: 'Singularity Overlord Titan (Stage 5 Boss) (Universal)',
  stage: 5,
  stageSlug: 'singularity_overlord',
  classification: 'Boss Dreadnought',
  device: 'Universal',
  active: true,
  description:
    'Colossal multi-phase titan armed with twin Gravitational Torpedo pods and a concentrated Overlord Annihilator beam.',
  phases: [
    { phase: 1, name: 'Singularity Awakening', range: [0.0, 0.333] },
    { phase: 2, name: 'Event Horizon Surge', range: [0.333, 0.667] },
    { phase: 3, name: 'Overlord Cataclysm', range: [0.667, 1.0] }
  ],
  laserDecalNames: [...laserDecalNames],
  missileDecalNames: [...missileDecalNames],
  weaponDecalNames: [...weaponDecalNames],
  allDecalNames: [...allDecalNames],
  weaponType: 'overlord_annihilator_beam_and_twin_gravitational_torpedo_pods_28m',
  armorColor: '#5b4b92',
  contrastArmorColor: '#f6d478',
  platinumColor: '#edf4ff',
  engineColor: '#c92bff',
  laserColor: '#ff2468',
  laserAccentColor: '#ffd25a',
  missileColor: '#d926ff',
  accentColor: '#00f2ff',
  dimensions: {
    width: TARGET_WIDTH,
    height: TARGET_HEIGHT,
    depth: TARGET_LENGTH
  },
  circumference: Number((Math.PI * ((TARGET_WIDTH + TARGET_LENGTH) * 0.5)).toFixed(2)),
  laserCount: laserDecalNames.length,
  missileLaneCount: missileDecalNames.length,
  missilesPerLane: MISSILES_PER_LANE,
  weaponDirection: { x: 0, y: 0, z: 1 },
  laserRange: LASER_RANGE,
  missileRange: MISSILE_RANGE,
  webxrOptimized: true
};

/**
 * Deterministic PRNG for 100% reproducible textures, sparks, and wake patterns.
 */
function createSeededRandom(seed = 5152026) {
  let s = seed >>> 0;
  return function rand() {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * Parses SVG `<path d="...">` strings (M/L/H/V/Z) directly into `THREE.Shape`.
 */
function svgPathToShape(T, d, mirrorX = false) {
  const shape = new T.Shape();
  const tokens = d.match(/[a-zA-Z]|[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/g);
  if (!tokens) return shape;

  let i = 0;
  let cmd = '';
  let cx = 0;
  let cy = 0;
  let sx = 0;
  let sy = 0;
  const mx = mirrorX ? -1 : 1;
  const nextNum = () => parseFloat(tokens[i++]);

  while (i < tokens.length) {
    if (/^[a-zA-Z]$/.test(tokens[i])) {
      cmd = tokens[i++];
    }
    if (cmd === 'M' || cmd === 'm') {
      const x = nextNum();
      const y = nextNum();
      cx = cmd === 'm' ? cx + x : x;
      cy = cmd === 'm' ? cy + y : y;
      sx = cx;
      sy = cy;
      shape.moveTo(cx * mx, cy);
      cmd = cmd === 'm' ? 'l' : 'L';
    } else if (cmd === 'L' || cmd === 'l') {
      const x = nextNum();
      const y = nextNum();
      cx = cmd === 'l' ? cx + x : x;
      cy = cmd === 'l' ? cy + y : y;
      shape.lineTo(cx * mx, cy);
    } else if (cmd === 'H' || cmd === 'h') {
      const x = nextNum();
      cx = cmd === 'h' ? cx + x : x;
      shape.lineTo(cx * mx, cy);
    } else if (cmd === 'V' || cmd === 'v') {
      const y = nextNum();
      cy = cmd === 'v' ? cy + y : y;
      shape.lineTo(cx * mx, cy);
    } else if (cmd === 'Z' || cmd === 'z') {
      shape.closePath();
      cx = sx;
      cy = sy;
      cmd = '';
    } else {
      i++;
    }
  }
  return shape;
}

/**
 * Builds beveled SVG ExtrudeGeometry mapped cleanly into ship XZ or ZY planes.
 */
function buildSvgExtrude(T, pathStr, opts = {}) {
  const {
    depth = 0.24,
    bevelThickness = 0.045,
    bevelSize = 0.038,
    bevelSegments = 2,
    mirrorX = false,
    plane = 'XZ',
    centerDepth = true
  } = opts;

  const shape = svgPathToShape(T, pathStr, mirrorX);
  const geo = new T.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: bevelThickness > 0 && bevelSize > 0,
    bevelThickness,
    bevelSize,
    bevelSegments,
    curveSegments: 8
  });

  if (centerDepth) {
    geo.translate(0, 0, -depth * 0.5);
  }

  if (plane === 'XZ') {
    geo.rotateX(Math.PI * 0.5);
  } else if (plane === 'ZY') {
    geo.rotateY(-Math.PI * 0.5);
  }

  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates high-visibility WebXR PBR CanvasTextures (512x512):
 *  - Sovereign Void-Violet Nanite Hull (Albedo, Bump, Roughness, Luminous Conduit Emissive)
 *  - Brushed Sovereign Gold-Platinum Armor Plate Albedo
 *  - 256x256 Additive Star-Burst Flare Sprite Texture
 */
function createProceduralTexturePack(T) {
  const tracked = [];
  if (typeof document === 'undefined') {
    return {
      hullAlbedo: null,
      hullBump: null,
      hullRough: null,
      hullEmissive: null,
      goldAlbedo: null,
      flareTex: null,
      tracked
    };
  }

  const rand = createSeededRandom(5101997);
  const size = 512;
  const makeCanvas = (w = size, h = size) => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  };

  const aCanvas = makeCanvas();
  const bCanvas = makeCanvas();
  const rCanvas = makeCanvas();
  const eCanvas = makeCanvas();
  const gCanvas = makeCanvas();

  const aCtx = aCanvas.getContext('2d');
  const bCtx = bCanvas.getContext('2d');
  const rCtx = rCanvas.getContext('2d');
  const eCtx = eCanvas.getContext('2d');
  const gCtx = gCanvas.getContext('2d');

  // 1. High-Visibility Royal Amethyst-Titanium Base (engineered to pop vividly on pure #000000 space)
  const hullGrad = aCtx.createLinearGradient(0, 0, size, size);
  hullGrad.addColorStop(0.0, '#7256cc');
  hullGrad.addColorStop(0.45, '#9676f2');
  hullGrad.addColorStop(0.75, '#7c5ed6');
  hullGrad.addColorStop(1.0, '#ae8eff');
  aCtx.fillStyle = hullGrad;
  aCtx.fillRect(0, 0, size, size);

  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  rCtx.fillStyle = '#525252';
  rCtx.fillRect(0, 0, size, size);

  // Lifted radiant royal-violet self-illumination floor so every armor facet pops in WebXR black space
  eCtx.fillStyle = '#6248b8';
  eCtx.fillRect(0, 0, size, size);

  // Brushed Sovereign Gold-Platinum Armor Map
  const goldGrad = gCtx.createLinearGradient(0, 0, size, size);
  goldGrad.addColorStop(0.0, '#f0c45c');
  goldGrad.addColorStop(0.5, '#fff0b3');
  goldGrad.addColorStop(1.0, '#e5b84e');
  gCtx.fillStyle = goldGrad;
  gCtx.fillRect(0, 0, size, size);

  // 2. Micro-alloy directional brushed striations
  for (let i = 0; i < 620; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const len = 16 + rand() * 72;
    const alpha = 0.06 + rand() * 0.09;

    aCtx.strokeStyle = rand() > 0.35
      ? `rgba(218, 206, 255, ${alpha})`
      : `rgba(34, 22, 64, ${alpha * 1.15})`;
    aCtx.lineWidth = 1.2;
    aCtx.beginPath();
    aCtx.moveTo(x, y);
    aCtx.lineTo(x + len, y + (rand() - 0.5) * 2.0);
    aCtx.stroke();

    gCtx.strokeStyle = rand() > 0.45
      ? `rgba(255, 252, 232, ${alpha * 1.35})`
      : `rgba(130, 92, 22, ${alpha})`;
    gCtx.lineWidth = 1.1;
    gCtx.beginPath();
    gCtx.moveTo(x, y);
    gCtx.lineTo(x + len, y + (rand() - 0.5) * 1.8);
    gCtx.stroke();
  }

  // 3. Interlocking Octagonal Dreadnought Armor Tiles, Gold Micro-Rivets & Singularity Conduits
  const tile = 128;
  for (let gx = 0; gx < size; gx += tile) {
    for (let gy = 0; gy < size; gy += tile) {
      const pad = 6;
      const bev = 16;
      const px = gx + pad;
      const py = gy + pad;
      const pw = tile - pad * 2;
      const ph = tile - pad * 2;

      const traceTile = (ctx, inset = 0) => {
        const ix = px + inset;
        const iy = py + inset;
        const iw = pw - inset * 2;
        const ih = ph - inset * 2;
        const b = Math.max(4, bev - inset * 0.5);
        ctx.beginPath();
        ctx.moveTo(ix + b, iy);
        ctx.lineTo(ix + iw - b, iy);
        ctx.lineTo(ix + iw, iy + b);
        ctx.lineTo(ix + iw, iy + ih - b);
        ctx.lineTo(ix + iw - b, iy + ih);
        ctx.lineTo(ix + b, iy + ih);
        ctx.lineTo(ix, iy + ih - b);
        ctx.lineTo(ix, iy + b);
        ctx.closePath();
      };

      // Recessed violet-slate seam (crisp contrast without turning pure black)
      traceTile(aCtx, -2);
      aCtx.fillStyle = '#433378';
      aCtx.fill();

      // Raised vibrant royal-amethyst titanium armor plate
      traceTile(aCtx, 3);
      const shift = Math.floor((rand() - 0.5) * 26);
      const rC = Math.min(255, Math.max(108, 146 + shift));
      const gC = Math.min(255, Math.max(88, 118 + Math.floor(shift * 0.7)));
      const bC = Math.min(255, Math.max(185, 232 + shift));
      aCtx.fillStyle = `rgb(${rC}, ${gC}, ${bC})`;
      aCtx.fill();

      // Crisp specular silver-lavender chamfer edge for black-space readability
      aCtx.strokeStyle = 'rgba(242, 236, 255, 0.88)';
      aCtx.lineWidth = 2.6;
      aCtx.stroke();

      // Gold armor bevel seams
      traceTile(gCtx, -1);
      gCtx.strokeStyle = 'rgba(98, 68, 16, 0.62)';
      gCtx.lineWidth = 3.0;
      gCtx.stroke();
      traceTile(gCtx, 4);
      gCtx.strokeStyle = 'rgba(255, 252, 228, 0.80)';
      gCtx.lineWidth = 1.8;
      gCtx.stroke();

      // Bump relief
      traceTile(bCtx, -2);
      bCtx.fillStyle = '#242424';
      bCtx.fill();
      traceTile(bCtx, 3);
      bCtx.fillStyle = '#dcdcdc';
      bCtx.fill();
      bCtx.strokeStyle = '#ffffff';
      bCtx.lineWidth = 2.4;
      bCtx.stroke();

      // Roughness polish on chamfers
      traceTile(rCtx, 3);
      rCtx.fillStyle = '#686868';
      rCtx.fill();
      rCtx.strokeStyle = '#2c2c2c';
      rCtx.lineWidth = 3.0;
      rCtx.stroke();

      // Glowing magenta-crimson & cyan singularity rune conduits
      eCtx.strokeStyle = 'rgba(210, 74, 255, 0.48)';
      eCtx.lineWidth = 1.6;
      traceTile(eCtx, 3);
      eCtx.stroke();

      if (((gx / tile) + (gy / tile)) % 2 === 0) {
        eCtx.strokeStyle = 'rgba(255, 56, 138, 0.88)';
        eCtx.lineWidth = 2.4;
        eCtx.beginPath();
        eCtx.moveTo(px + 20, py + ph * 0.5);
        eCtx.lineTo(px + pw * 0.36, py + ph * 0.5);
        eCtx.lineTo(px + pw * 0.5, py + ph * 0.34);
        eCtx.lineTo(px + pw * 0.64, py + ph * 0.5);
        eCtx.lineTo(px + pw - 20, py + ph * 0.5);
        eCtx.stroke();

        // Cyan telemetry node
        eCtx.fillStyle = 'rgba(40, 245, 255, 0.96)';
        eCtx.fillRect(px + pw * 0.5 - 4, py + ph * 0.68, 8, 5);
      }

      // Corner gold micro-rivets
      const ro = 15;
      const rivets = [
        [px + ro, py + ro],
        [px + pw - ro, py + ro],
        [px + ro, py + ph - ro],
        [px + pw - ro, py + ph - ro]
      ];
      for (const [rx, ry] of rivets) {
        aCtx.fillStyle = '#ffe59c';
        aCtx.beginPath();
        aCtx.arc(rx, ry, 2.5, 0, Math.PI * 2);
        aCtx.fill();

        bCtx.fillStyle = '#ffffff';
        bCtx.beginPath();
        bCtx.arc(rx, ry, 2.5, 0, Math.PI * 2);
        bCtx.fill();
      }
    }
  }

  // 4. Radial Star-Burst Flare Sprite (256x256)
  const fCanvas = makeCanvas(256, 256);
  const fCtx = fCanvas.getContext('2d');
  fCtx.clearRect(0, 0, 256, 256);
  const fGrad = fCtx.createRadialGradient(128, 128, 3, 128, 128, 124);
  fGrad.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
  fGrad.addColorStop(0.16, 'rgba(255, 232, 185, 0.94)');
  fGrad.addColorStop(0.42, 'rgba(255, 42, 146, 0.52)');
  fGrad.addColorStop(0.74, 'rgba(0, 240, 255, 0.18)');
  fGrad.addColorStop(1.0, 'rgba(0, 0, 0, 0.0)');
  fCtx.fillStyle = fGrad;
  fCtx.fillRect(0, 0, 256, 256);

  fCtx.save();
  fCtx.translate(128, 128);
  for (let r = 0; r < 4; r++) {
    fCtx.rotate(Math.PI * 0.25);
    const rayLen = r % 2 === 0 ? 120 : 82;
    const rayW = r % 2 === 0 ? 6.2 : 3.6;
    const rg = fCtx.createLinearGradient(-rayLen, 0, rayLen, 0);
    rg.addColorStop(0.0, 'rgba(255,255,255,0)');
    rg.addColorStop(0.5, 'rgba(255,255,255,0.95)');
    rg.addColorStop(1.0, 'rgba(255,255,255,0)');
    fCtx.fillStyle = rg;
    fCtx.fillRect(-rayLen, -rayW * 0.5, rayLen * 2, rayW);
  }
  fCtx.restore();

  const makeTex = (canvas, isColor = true, repeat = 2) => {
    const tex = new T.CanvasTexture(canvas);
    tex.wrapS = T.RepeatWrapping;
    tex.wrapT = T.RepeatWrapping;
    tex.repeat.set(repeat, repeat);
    if (isColor && 'colorSpace' in tex && T.SRGBColorSpace) {
      tex.colorSpace = T.SRGBColorSpace;
    }
    tex.needsUpdate = true;
    tracked.push(tex);
    return tex;
  };

  const hullAlbedo = makeTex(aCanvas, true, 2);
  const hullBump = makeTex(bCanvas, false, 2);
  const hullRough = makeTex(rCanvas, false, 2);
  const hullEmissive = makeTex(eCanvas, true, 2);
  const goldAlbedo = makeTex(gCanvas, true, 2);

  const flareTex = new T.CanvasTexture(fCanvas);
  if ('colorSpace' in flareTex && T.SRGBColorSpace) {
    flareTex.colorSpace = T.SRGBColorSpace;
  }
  flareTex.needsUpdate = true;
  tracked.push(flareTex);

  return {
    hullAlbedo,
    hullBump,
    hullRough,
    hullEmissive,
    goldAlbedo,
    flareTex,
    tracked
  };
}

/**
 * Main Builder: Singularity Overlord Titan (Stage 5 Boss — Mark II Sovereign WebXR Edition)
 */
export function createSingularityOverlordTitanV1(api = {}) {
  const T = api.THREE || THREE;
  const texPack = createProceduralTexturePack(T);
  const trackedTextures = texPack.tracked;

  const rootGroup = new T.Group();
  rootGroup.name = 'Singularity_Overlord_Titan_V1_Root';

  const bodyGroup = new T.Group();
  bodyGroup.name = 'Singularity_Overlord_Titan_V1_Hull';
  bodyGroup.position.set(0, BASE_CENTER_Y, 0);
  rootGroup.add(bodyGroup);

  // ===========================================================================
  // 1. HIGH-VISIBILITY WEBXR BLACK-SPACE PBR & STEREO-SAFE GLSL MATERIALS
  // ===========================================================================
  const sovereignHullMat = new T.MeshStandardMaterial({
    name: 'OverlordV1_SovereignVioletArmor_Mat',
    color: 0xb196ff,
    map: texPack.hullAlbedo,
    bumpMap: texPack.hullBump,
    bumpScale: 0.042,
    roughnessMap: texPack.hullRough,
    roughness: 0.30,
    metalness: 0.28,
    emissive: 0x7b54e8,
    emissiveMap: texPack.hullEmissive,
    emissiveIntensity: 1.45
  });

  const darkChassisMat = new T.MeshStandardMaterial({
    name: 'OverlordV1_ObsidianTitaniumFrame_Mat',
    color: 0x8ea0c8,
    roughness: 0.36,
    metalness: 0.28,
    emissive: 0x4c5e8a,
    emissiveIntensity: 0.92
  });

  const sovereignGoldMat = new T.MeshStandardMaterial({
    name: 'OverlordV1_SovereignGold_Mat',
    color: 0xffea96,
    map: texPack.goldAlbedo,
    bumpMap: texPack.hullBump,
    bumpScale: 0.025,
    roughness: 0.24,
    metalness: 0.38,
    emissive: 0xc28a1e,
    emissiveIntensity: 1.08
  });

  const platinumArmorMat = new T.MeshStandardMaterial({
    name: 'OverlordV1_BrushedPlatinum_Mat',
    color: 0xffffff,
    roughness: 0.24,
    metalness: 0.30,
    emissive: 0x9ab4e2,
    emissiveIntensity: 1.02
  });

  const crimsonOverdriveMat = new T.MeshStandardMaterial({
    name: 'OverlordV1_AnnihilatorCrimson_Mat',
    color: 0xff5a86,
    emissive: 0xff1654,
    emissiveIntensity: 2.35,
    roughness: 0.16,
    metalness: 0.12
  });

  const gravMagentaMat = new T.MeshStandardMaterial({
    name: 'OverlordV1_GravTorpedoMagenta_Mat',
    color: 0xee78ff,
    emissive: 0xd91aff,
    emissiveIntensity: 2.30,
    roughness: 0.18,
    metalness: 0.10
  });

  const cyanConduitMat = new T.MeshStandardMaterial({
    name: 'OverlordV1_QuantumCyanConduit_Mat',
    color: 0x90fbff,
    emissive: 0x00eeff,
    emissiveIntensity: 2.15,
    roughness: 0.15,
    metalness: 0.10
  });

  // Custom Stereo-Safe GLSL Event-Horizon Singularity Sphere Shader
  const coreUniforms = {
    uTime: { value: 0.0 },
    uPhaseLevel: { value: 0.0 }, // 0.0 = Phase 1, 0.5 = Phase 2, 1.0 = Phase 3
    uWeaponLoad: { value: 0.0 }
  };
  const eventHorizonCoreMat = new T.ShaderMaterial({
    name: 'OverlordV1_EventHorizonCore_Shader',
    uniforms: coreUniforms,
    vertexShader: `
      varying vec3 vNormal;
      varying vec3 vViewPos;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vNormal = normalize(normalMatrix * normal);
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mvPos.xyz;
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uPhaseLevel;
      uniform float uWeaponLoad;
      varying vec3 vNormal;
      varying vec3 vViewPos;
      varying vec2 vUv;
      void main() {
        vec3 N = normalize(vNormal);
        vec3 V = normalize(vViewPos);
        float ndv = max(dot(N, V), 0.0);
        float fresnel = pow(1.0 - ndv, 2.35);
        float swirl = sin(vUv.x * 31.4159 + uTime * (4.0 + 3.5 * uPhaseLevel) + sin(vUv.y * 15.708 - uTime * 3.0) * 2.2);
        float band = 0.5 + 0.5 * swirl;

        // Abyssal void center ringed by radiant violet -> crimson -> solar-gold lensing rim
        vec3 voidAbyss = vec3(0.05, 0.01, 0.12);
        vec3 violetRing = vec3(0.84, 0.16, 1.0);
        vec3 crimsonSurge = vec3(1.0, 0.14, 0.38);
        vec3 solarGold = vec3(1.0, 0.88, 0.52);

        vec3 horizonCol = mix(violetRing, crimsonSurge, uPhaseLevel * 0.72 + band * 0.28);
        vec3 col = mix(voidAbyss, horizonCol, smoothstep(0.18, 0.92, fresnel + band * 0.18));
        col += solarGold * (pow(fresnel, 3.2) * (0.85 + 0.65 * uPhaseLevel + 0.40 * uWeaponLoad));
        gl_FragColor = vec4(col, 1.0);
      }
    `
  });

  // Custom Stereo-Safe GLSL Swirling Plasma Accretion Disk Shader
  const accretionDiskMat = new T.ShaderMaterial({
    name: 'OverlordV1_AccretionDisk_Shader',
    uniforms: coreUniforms,
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
    side: T.DoubleSide,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uPhaseLevel;
      uniform float uWeaponLoad;
      varying vec2 vUv;
      void main() {
        vec2 p = (vUv - 0.5) * 2.0;
        float r = length(p);
        float ang = atan(p.y, p.x);
        float ringMask = smoothstep(0.36, 0.50, r) * smoothstep(1.0, 0.68, r);
        float spiral = 0.5 + 0.5 * sin(ang * 4.0 - uTime * (6.5 + 4.0 * uPhaseLevel) + r * 14.0);
        float fine = 0.5 + 0.5 * sin(ang * 9.0 + uTime * 9.0 - r * 22.0);

        vec3 colOuter = vec3(0.75, 0.12, 1.0);
        vec3 colMid = mix(vec3(0.0, 0.92, 1.0), vec3(1.0, 0.16, 0.45), uPhaseLevel);
        vec3 colInner = vec3(1.0, 0.92, 0.68);

        vec3 col = mix(colOuter, colMid, spiral * 0.72 + fine * 0.28);
        col = mix(col, colInner, smoothstep(0.68, 0.44, r) * (0.82 + 0.25 * uWeaponLoad));
        float alpha = ringMask * (0.64 + 0.36 * spiral) * (0.88 + 0.22 * uPhaseLevel);
        gl_FragColor = vec4(col * 1.65, alpha);
      }
    `
  });

  // Custom Stereo-Safe GLSL Rear Singularity Drive Thruster Plasma Shader
  const thrusterUniforms = {
    uTime: { value: 0.0 },
    uPhaseLevel: { value: 0.0 },
    uWeaponLoad: { value: 0.0 }
  };
  const thrusterCoreMat = new T.ShaderMaterial({
    name: 'OverlordV1_SternDriveCore_Shader',
    uniforms: thrusterUniforms,
    side: T.DoubleSide,
    transparent: true,
    depthWrite: false,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uPhaseLevel;
      uniform float uWeaponLoad;
      varying vec2 vUv;
      void main() {
        vec2 p = (vUv - 0.5) * 2.0;
        float r = length(p);
        float ang = atan(p.y, p.x);
        float swirl = 0.5 + 0.5 * sin(ang * 6.0 - uTime * 12.0 + r * 8.0);
        float core = smoothstep(0.95, 0.0, r);
        vec3 violet = vec3(0.84, 0.12, 1.0);
        vec3 cyan = vec3(0.05, 0.95, 1.0);
        vec3 crimson = vec3(1.0, 0.16, 0.48);
        vec3 outerCol = mix(violet, crimson, uPhaseLevel * 0.65);
        vec3 col = mix(outerCol, cyan, swirl * 0.45);
        col = mix(col, vec3(1.0, 0.96, 1.0), smoothstep(0.54, 0.0, r) * (0.88 + 0.22 * uWeaponLoad));
        float alpha = smoothstep(1.02, 0.64, r);
        gl_FragColor = vec4(col * (1.2 + 0.3 * uWeaponLoad), alpha);
      }
    `
  });

  // ===========================================================================
  // 2. COLOSSAL CENTRAL DREADNOUGHT CITADEL HULL & VENTRAL KEEL
  // ===========================================================================
  const hullGroup = new T.Group();
  hullGroup.name = 'OverlordV1_CentralHull_Assembly';
  bodyGroup.add(hullGroup);

  // 2A. Sculpted Main Dreadnought Deck Spine (Z: -5.05m to +3.20m)
  const mainDeckGeo = buildSvgExtrude(T, SVG_PATHS.centralCitadelHull, {
    depth: 0.70,
    bevelThickness: 0.09,
    bevelSize: 0.08,
    plane: 'XZ'
  });
  const mainDeckMesh = new T.Mesh(mainDeckGeo, sovereignHullMat);
  mainDeckMesh.name = 'OverlordV1_CentralDeck_Spine';
  mainDeckMesh.position.set(0, -0.34, 0);
  hullGroup.add(mainDeckMesh);

  // 2B. Ventral Armored Dreadnought Keel Blade (extends cleanly down to y = -1.48m)
  const keelGeo = buildSvgExtrude(T, SVG_PATHS.ventralKeelProfile, {
    depth: 0.54,
    bevelThickness: 0.06,
    bevelSize: 0.05,
    plane: 'ZY'
  });
  const keelMesh = new T.Mesh(keelGeo, darkChassisMat);
  keelMesh.name = 'OverlordV1_VentralKeel_Blade';
  keelMesh.position.set(0, -0.06, 0);
  hullGroup.add(keelMesh);

  // Gold & Platinum Ventral Keel Trim Ribs (guarantees dramatic silhouette from underneath in WebXR)
  for (const side of [-1, 1]) {
    const keelRail = new T.Mesh(new T.BoxGeometry(0.11, 0.10, 6.40), sovereignGoldMat);
    keelRail.position.set(side * 0.40, -1.04, -0.55);
    hullGroup.add(keelRail);

    const keelLightStrip = new T.Mesh(new T.BoxGeometry(0.055, 0.055, 5.80), cyanConduitMat);
    keelLightStrip.position.set(side * 0.48, -0.92, -0.50);
    hullGroup.add(keelLightStrip);
  }

  // 2C. Upper Armored Sovereign Dorsal Carapace & Side Armor Buttresses
  const dorsalCarapace = new T.Mesh(new T.BoxGeometry(2.08, 0.28, 3.65), platinumArmorMat);
  dorsalCarapace.position.set(0, 0.14, -1.65);
  hullGroup.add(dorsalCarapace);

  for (const side of [-1, 1]) {
    const flankButtress = new T.Mesh(new T.BoxGeometry(0.42, 0.42, 4.10), sovereignHullMat);
    flankButtress.position.set(side * 1.48, -0.22, -1.55);
    flankButtress.rotation.z = -side * 0.24;
    hullGroup.add(flankButtress);

    const flankGoldTrim = new T.Mesh(new T.BoxGeometry(0.12, 0.10, 3.90), sovereignGoldMat);
    flankGoldTrim.position.set(side * 1.66, -0.04, -1.52);
    hullGroup.add(flankGoldTrim);

    const flankCyanVein = new T.Mesh(new T.BoxGeometry(0.055, 0.055, 3.70), cyanConduitMat);
    flankCyanVein.position.set(side * 1.72, -0.20, -1.50);
    hullGroup.add(flankCyanVein);
  }

  // ===========================================================================
  // 3. ARTICULATED MULTI-PHASE TWIN-MANDIBLE ANNIHILATOR BOW (Z: +0.0m..+5.20m)
  //    Physically widens outward in Phases 2 & 3 to expose plasma accelerator rails!
  // ===========================================================================
  const mandibleGroups = [];
  const mandibleLancePivots = {};

  for (const side of [-1, 1]) {
    const sideLabel = side > 0 ? 'Port' : 'Starboard';
    const mGroup = new T.Group();
    mGroup.name = `OverlordV1_BowMandible_${sideLabel}`;
    hullGroup.add(mGroup);

    // Sculpted SVG Sovereign Mandible Blade
    const bladeGeo = buildSvgExtrude(T, SVG_PATHS.bowMandibleBlade, {
      depth: 0.46,
      bevelThickness: 0.06,
      bevelSize: 0.05,
      mirrorX: side < 0,
      plane: 'XZ'
    });
    const bladeMesh = new T.Mesh(bladeGeo, sovereignHullMat);
    bladeMesh.position.set(0, -0.28, 0);
    mGroup.add(bladeMesh);

    // Raised Sovereign Gold Mandible Crown Plate
    const crownGeo = buildSvgExtrude(T, SVG_PATHS.bowMandibleCrown, {
      depth: 0.16,
      bevelThickness: 0.035,
      bevelSize: 0.03,
      mirrorX: side < 0,
      plane: 'XZ'
    });
    const crownMesh = new T.Mesh(crownGeo, sovereignGoldMat);
    crownMesh.position.set(0, 0.02, 0);
    mGroup.add(crownMesh);

    // Inner Glowing Crimson-Gold Plasma Accelerator Rail lining the Annihilator trench
    const innerAccelRail = new T.Mesh(new T.BoxGeometry(0.065, 0.16, 4.45), crimsonOverdriveMat);
    innerAccelRail.position.set(side * 0.23, -0.28, 2.65);
    mGroup.add(innerAccelRail);

    // Outer Platinum Armored Prow Fang & Cyan Edge Trim
    const prowFang = new T.Mesh(new T.BoxGeometry(0.18, 0.56, 0.62), platinumArmorMat);
    prowFang.position.set(side * 0.34, -0.32, 4.92);
    mGroup.add(prowFang);

    const outerEdgeTrim = new T.Mesh(new T.BoxGeometry(0.055, 0.06, 4.35), cyanConduitMat);
    outerEdgeTrim.position.set(side * 0.86, -0.26, 2.45);
    outerEdgeTrim.rotation.y = -side * 0.16;
    mGroup.add(outerEdgeTrim);

    // Forward Mandible Heavy Laser Lance Barrel mounted at Z = +2.85m..+3.72m
    const lanceMount = new T.Group();
    lanceMount.position.set(side * 0.88, -0.32, 2.72);
    mGroup.add(lanceMount);

    const lanceShroud = new T.Mesh(new T.BoxGeometry(0.32, 0.30, 0.88), darkChassisMat);
    lanceMount.add(lanceShroud);

    const lancePivot = new T.Group();
    lancePivot.position.set(0, 0, 0.38);
    lanceMount.add(lancePivot);

    const lanceBarrel = new T.Mesh(new T.CylinderGeometry(0.072, 0.095, 0.76, 12), platinumArmorMat);
    lanceBarrel.rotation.x = Math.PI * 0.5;
    lanceBarrel.position.set(0, 0, 0.22);
    lancePivot.add(lanceBarrel);

    const lanceCoilMat = cyanConduitMat.clone();
    const lanceCoil = new T.Mesh(new T.TorusGeometry(0.088, 0.025, 8, 16), lanceCoilMat);
    lanceCoil.position.set(0, 0, 0.54);
    lancePivot.add(lanceCoil);

    mandibleGroups.push({ group: mGroup, side });
    mandibleLancePivots[side > 0 ? 'port' : 'starboard'] = {
      group: mGroup,
      barrelPivot: lancePivot,
      muzzleCoilMat: lanceCoilMat,
      baseOrigin: new T.Vector3(side * 0.88, -0.32, 3.68),
      side
    };
  }

  // Central Concentrated Overlord Annihilator Super-Accelerator Channel (Z = +0.20m..+5.05m)
  const annihilatorTrench = new T.Mesh(new T.BoxGeometry(0.36, 0.36, 4.65), darkChassisMat);
  annihilatorTrench.position.set(0, -0.36, 2.55);
  hullGroup.add(annihilatorTrench);

  const annihilatorPlasmaSpine = new T.Mesh(
    new T.CylinderGeometry(0.14, 0.20, 4.55, 16),
    crimsonOverdriveMat
  );
  annihilatorPlasmaSpine.rotation.x = Math.PI * 0.5;
  annihilatorPlasmaSpine.position.set(0, -0.36, 2.62);
  hullGroup.add(annihilatorPlasmaSpine);

  // 8 Interlocking Gold & Platinum Magnetic Focusing Choke Coils along the Annihilator Barrel
  const chokeRings = [];
  for (let i = 0; i < 8; i++) {
    const zPos = 0.72 + i * 0.58;
    const r = 0.23 - i * 0.008;
    const ring = new T.Mesh(
      new T.TorusGeometry(r, 0.036, 10, 22),
      i % 2 === 0 ? sovereignGoldMat : platinumArmorMat
    );
    ring.position.set(0, -0.36, zPos);
    hullGroup.add(ring);
    chokeRings.push(ring);
  }

  // Massive Final Aperture Emitter Ring at Z = +5.08m
  const bowApertureRing = new T.Mesh(new T.TorusGeometry(0.24, 0.052, 12, 24), sovereignGoldMat);
  bowApertureRing.position.set(0, -0.36, 5.06);
  hullGroup.add(bowApertureRing);

  // ===========================================================================
  // 4. OPEN-CAGE DORSAL SINGULARITY EVENT-HORIZON CORE & COMMAND CROWN CITADEL
  // ===========================================================================
  const dorsalGroup = new T.Group();
  dorsalGroup.name = 'OverlordV1_DorsalSingularity_And_Crown';
  bodyGroup.add(dorsalGroup);

  // 4A. Suspended Event Horizon Black-Hole Sphere + Swirling Accretion Disk at (0, +0.64, -1.15)
  const coreOrigin = new T.Vector3(0, 0.64, -1.15);
  const coreAssembly = new T.Group();
  coreAssembly.position.copy(coreOrigin);
  dorsalGroup.add(coreAssembly);

  const eventHorizonSphere = new T.Mesh(new T.SphereGeometry(0.58, 28, 22), eventHorizonCoreMat);
  eventHorizonSphere.name = 'OverlordV1_EventHorizon_SingularityCore';
  coreAssembly.add(eventHorizonSphere);

  const accretionDisk = new T.Mesh(new T.PlaneGeometry(2.85, 2.85), accretionDiskMat);
  accretionDisk.rotation.x = Math.PI * 0.38;
  accretionDisk.userData.noShadow = true;
  coreAssembly.add(accretionDisk);

  // 3 Counter-Rotating Gyroscopic Astrolabe Containment Rings orbiting the Singularity Core
  const gyroRingOuter = new T.Mesh(new T.TorusGeometry(0.92, 0.052, 10, 32), sovereignGoldMat);
  const gyroRingMid = new T.Mesh(new T.TorusGeometry(0.79, 0.044, 10, 28), platinumArmorMat);
  const gyroRingInner = new T.Mesh(new T.TorusGeometry(0.68, 0.032, 8, 24), cyanConduitMat);
  gyroRingOuter.rotation.set(0.35, 0.20, 0.0);
  gyroRingMid.rotation.set(-0.55, 0.40, 0.30);
  gyroRingInner.rotation.set(0.90, -0.30, 0.50);
  coreAssembly.add(gyroRingOuter, gyroRingMid, gyroRingInner);

  // 4 Armored Containment Pylon Claws cradling the Singularity Core
  for (let p = 0; p < 4; p++) {
    const ang = (p / 4) * Math.PI * 2 + Math.PI * 0.25;
    const pylon = new T.Mesh(new T.BoxGeometry(0.16, 0.82, 0.24), sovereignHullMat);
    pylon.position.set(Math.cos(ang) * 0.96, -0.18, Math.sin(ang) * 0.96);
    pylon.rotation.y = -ang;
    pylon.rotation.z = Math.cos(ang) > 0 ? 0.38 : -0.38;
    coreAssembly.add(pylon);

    const clawTip = new T.Mesh(new T.OctahedronGeometry(0.095, 0), sovereignGoldMat);
    clawTip.position.set(Math.cos(ang) * 0.84, 0.26, Math.sin(ang) * 0.84);
    coreAssembly.add(clawTip);
  }

  // Dorsal Event-Horizon Beam Forward Focusing Emitter sitting cleanly at (0, +0.72, +0.02)
  const dorsalEmitterBarrel = new T.Mesh(new T.CylinderGeometry(0.15, 0.22, 0.82, 14), platinumArmorMat);
  dorsalEmitterBarrel.rotation.x = Math.PI * 0.5;
  dorsalEmitterBarrel.position.set(0, 0.72, -0.28);
  dorsalGroup.add(dorsalEmitterBarrel);

  const dorsalEmitterRing = new T.Mesh(new T.TorusGeometry(0.175, 0.036, 10, 20), gravMagentaMat);
  dorsalEmitterRing.position.set(0, 0.72, 0.14);
  dorsalGroup.add(dorsalEmitterRing);

  // 4B. Imperial Spiked Command Crown Citadel (Z = -2.65m..-4.20m, peaking at Y = +1.52m)
  const citadelBase = new T.Mesh(new T.BoxGeometry(1.24, 0.42, 1.48), sovereignHullMat);
  citadelBase.position.set(0, 0.34, -3.28);
  dorsalGroup.add(citadelBase);

  const citadelDeck = new T.Mesh(new T.CylinderGeometry(0.68, 0.96, 0.28, 8), platinumArmorMat);
  citadelDeck.position.set(0, 0.62, -3.32);
  citadelDeck.scale.set(1.08, 1.0, 1.24);
  dorsalGroup.add(citadelDeck);

  // Luminous Command Bridge Visor (electric cyan)
  const bridgeVisor = new T.Mesh(new T.BoxGeometry(0.84, 0.09, 0.16), cyanConduitMat);
  bridgeVisor.position.set(0, 0.64, -2.56);
  dorsalGroup.add(bridgeVisor);

  // Center & Flanking Sovereign Crown Spires
  const spireGeo = buildSvgExtrude(T, SVG_PATHS.sovereignCrownSpire, {
    depth: 0.15,
    bevelThickness: 0.03,
    bevelSize: 0.025,
    plane: 'ZY'
  });
  const centerCrownSpire = new T.Mesh(spireGeo, sovereignGoldMat);
  centerCrownSpire.name = 'OverlordV1_CrownSpire_Center';
  centerCrownSpire.position.set(0, 0.16, 0);
  dorsalGroup.add(centerCrownSpire);

  // Phase-Deployable Flanking Dorsal Stabilizer Vanes
  const vaneGeo = buildSvgExtrude(T, SVG_PATHS.phaseWingVane, {
    depth: 0.10,
    bevelThickness: 0.024,
    bevelSize: 0.02,
    plane: 'ZY'
  });
  const deployableVanes = [];
  for (const side of [-1, 1]) {
    const flankSpire = new T.Mesh(spireGeo, platinumArmorMat);
    flankSpire.position.set(side * 0.34, 0.12, -0.06);
    flankSpire.scale.set(0.82, 0.78, 0.86);
    flankSpire.rotation.z = -side * 0.22;
    dorsalGroup.add(flankSpire);

    const vanePivot = new T.Group();
    vanePivot.position.set(side * 0.72, 0.36, -0.35);
    dorsalGroup.add(vanePivot);

    const vaneMesh = new T.Mesh(vaneGeo, sovereignHullMat);
    const vaneTrim = new T.Mesh(new T.BoxGeometry(0.05, 0.08, 1.65), crimsonOverdriveMat);
    vaneTrim.position.set(0, 0.42, -2.55);
    vaneTrim.rotation.x = 0.26;
    vanePivot.add(vaneMesh, vaneTrim);

    deployableVanes.push({ pivot: vanePivot, side });
  }

  // ===========================================================================
  // 5. COLOSSAL SWEPT DELTA WINGS & TWIN GRAVITATIONAL TORPEDO PODS (X = ±3.35m)
  // ===========================================================================
  const wingsGroup = new T.Group();
  wingsGroup.name = 'OverlordV1_DeltaWings_And_TwinTorpedoPods';
  bodyGroup.add(wingsGroup);

  const torpedoBayGlowMats = [];
  const podApertureRings = [];

  for (const side of [-1, 1]) {
    const sideLabel = side > 0 ? 'Port' : 'Starboard';

    // 5A. Swept Cathedral-Delta Wing (X: ±1.30m to ±3.48m)
    const wingGeo = buildSvgExtrude(T, SVG_PATHS.sovereignDeltaWing, {
      depth: 0.28,
      bevelThickness: 0.055,
      bevelSize: 0.048,
      mirrorX: side < 0,
      plane: 'XZ'
    });
    const wingMesh = new T.Mesh(wingGeo, sovereignHullMat);
    wingMesh.name = `OverlordV1_DeltaWing_${sideLabel}`;
    wingMesh.position.set(0, -0.44, 0);
    wingsGroup.add(wingMesh);

    const wingCapGeo = buildSvgExtrude(T, SVG_PATHS.sovereignWingArmorCap, {
      depth: 0.15,
      bevelThickness: 0.035,
      bevelSize: 0.03,
      mirrorX: side < 0,
      plane: 'XZ'
    });
    const wingCap = new T.Mesh(wingCapGeo, sovereignGoldMat);
    wingCap.position.set(0, -0.24, 0);
    wingsGroup.add(wingCap);

    // High-Visibility Cyan Wing Leading-Edge Conduit
    const leadEdge = new T.Mesh(new T.BoxGeometry(2.12, 0.065, 0.08), cyanConduitMat);
    leadEdge.position.set(side * 2.38, -0.38, -0.58);
    leadEdge.rotation.y = side * 0.56;
    wingsGroup.add(leadEdge);

    // Ventral Wing Structural Brace
    const ventralBrace = new T.Mesh(new T.BoxGeometry(1.95, 0.15, 0.52), darkChassisMat);
    ventralBrace.position.set(side * 2.28, -0.68, -1.96);
    ventralBrace.rotation.y = side * 0.20;
    wingsGroup.add(ventralBrace);

    // 5B. Massive Twin Wingtip Gravitational Torpedo Pod (X = ±3.35m, Y = -0.40m, Z = -3.72m..-0.18m)
    const podGroup = new T.Group();
    podGroup.name = `OverlordV1_GravTorpedoPod_${sideLabel}`;
    wingsGroup.add(podGroup);

    const podBodyGeo = buildSvgExtrude(T, SVG_PATHS.gravTorpedoPodSide, {
      depth: 0.84,
      bevelThickness: 0.065,
      bevelSize: 0.055,
      plane: 'ZY'
    });
    const podBody = new T.Mesh(podBodyGeo, sovereignHullMat);
    podBody.position.set(side * 3.35, 0, 0);
    podGroup.add(podBody);

    // Outer Platinum-Gold Armored Cheek Shield (reaches exact X = ±3.80m -> 7.60m total span!)
    const podOuterPlate = new T.Mesh(new T.BoxGeometry(0.16, 0.72, 2.55), platinumArmorMat);
    podOuterPlate.position.set(side * 3.72, -0.40, -1.88);
    podGroup.add(podOuterPlate);

    const podTopSpine = new T.Mesh(new T.BoxGeometry(0.56, 0.16, 2.32), sovereignGoldMat);
    podTopSpine.position.set(side * 3.35, 0.24, -1.85);
    podGroup.add(podTopSpine);

    // Luminous Magenta & Cyan Side Power Rails for unmistakable black-space pod silhouette
    const podRailTop = new T.Mesh(new T.BoxGeometry(0.065, 0.06, 2.65), gravMagentaMat);
    podRailTop.position.set(side * 3.78, -0.10, -1.86);
    podGroup.add(podRailTop);

    const podRailBot = new T.Mesh(new T.BoxGeometry(0.065, 0.06, 2.65), cyanConduitMat);
    podRailBot.position.set(side * 3.78, -0.70, -1.86);
    podGroup.add(podRailBot);

    // Rear Gravitational Stabilizer Tail Cone on Pod
    const podRearCone = new T.Mesh(new T.ConeGeometry(0.30, 0.78, 12), darkChassisMat);
    podRearCone.rotation.x = -Math.PI * 0.5;
    podRearCone.position.set(side * 3.35, -0.40, -3.72);
    podGroup.add(podRearCone);

    const podRearRing = new T.Mesh(new T.TorusGeometry(0.28, 0.04, 8, 18), sovereignGoldMat);
    podRearRing.position.set(side * 3.35, -0.40, -3.34);
    podGroup.add(podRearRing);

    // Forward 6-Cell Gravitational Torpedo Launch Bay Face at Z = -0.18m
    const bayHousing = new T.Mesh(new T.BoxGeometry(0.82, 0.82, 0.16), darkChassisMat);
    bayHousing.position.set(side * 3.35, -0.40, -0.22);
    podGroup.add(bayHousing);

    const podGlowRing = new T.Mesh(new T.TorusGeometry(0.46, 0.036, 10, 24), gravMagentaMat);
    podGlowRing.position.set(side * 3.35, -0.40, -0.16);
    podGroup.add(podGlowRing);
    podApertureRings.push(podGlowRing);

    const bayGlowMat = gravMagentaMat.clone();
    torpedoBayGlowMats.push(bayGlowMat);

    // 2x3 Clustered Primed Gravitational Warhead Launch Tubes
    const bayRows = [-0.20, -0.60];
    const bayCols = [-0.22, 0.0, 0.22];
    for (let r = 0; r < bayRows.length; r++) {
      for (let c = 0; c < bayCols.length; c++) {
        const tubeCollar = new T.Mesh(new T.TorusGeometry(0.095, 0.024, 8, 14), sovereignGoldMat);
        tubeCollar.position.set(side * 3.35 + bayCols[c], bayRows[r], -0.14);
        podGroup.add(tubeCollar);

        const primedCell = new T.Mesh(new T.SphereGeometry(0.082, 10, 8), bayGlowMat);
        primedCell.scale.set(1.0, 1.0, 1.35);
        primedCell.position.set(side * 3.35 + bayCols[c], bayRows[r], -0.15);
        podGroup.add(primedCell);
      }
    }
  }

  // ===========================================================================
  // 6. 6-NOZZLE AFT CAPITAL SINGULARITY THRUSTER BANK (Z = -4.55m..-5.20m)
  // ===========================================================================
  const sternGroup = new T.Group();
  sternGroup.name = 'OverlordV1_SternSingularityDriveBank';
  bodyGroup.add(sternGroup);

  const enginePlumes = [];
  const thrusterConfigs = [
    { x: 1.46, y: -0.34, z: -5.06, r: 0.34, phase: 0.0 },
    { x: 0.74, y: -0.26, z: -5.14, r: 0.36, phase: 1.1 },
    { x: 0.00, y: -0.10, z: -5.18, r: 0.38, phase: 2.1 },
    { x: 0.00, y: -0.66, z: -5.12, r: 0.30, phase: 3.1 },
    { x: -0.74, y: -0.26, z: -5.14, r: 0.36, phase: 4.2 },
    { x: -1.46, y: -0.34, z: -5.06, r: 0.34, phase: 5.2 }
  ];

  const enginePlumeMat = new T.MeshBasicMaterial({
    name: 'OverlordV1_DrivePlumeOuter_Mat',
    color: 0xc92bff,
    transparent: true,
    opacity: 0.56,
    blending: T.AdditiveBlending,
    depthWrite: false,
    side: T.DoubleSide
  });

  const enginePlumeCoreMat = new T.MeshBasicMaterial({
    name: 'OverlordV1_DrivePlumeCore_Mat',
    color: 0xdcfaff,
    transparent: true,
    opacity: 0.80,
    blending: T.AdditiveBlending,
    depthWrite: false,
    side: T.DoubleSide
  });

  const sharedPlumeGeo = new T.ConeGeometry(0.31, 1.95, 16, 1, true);
  sharedPlumeGeo.rotateX(-Math.PI * 0.5);
  sharedPlumeGeo.translate(0, 0, -0.975);

  const sharedPlumeCoreGeo = new T.ConeGeometry(0.15, 1.25, 12, 1, true);
  sharedPlumeCoreGeo.rotateX(-Math.PI * 0.5);
  sharedPlumeCoreGeo.translate(0, 0, -0.625);

  for (let i = 0; i < thrusterConfigs.length; i++) {
    const tc = thrusterConfigs[i];
    const cowl = new T.Mesh(
      new T.CylinderGeometry(tc.r, tc.r * 1.14, 0.92, 16),
      sovereignHullMat
    );
    cowl.rotation.x = Math.PI * 0.5;
    cowl.position.set(tc.x, tc.y, tc.z + 0.44);
    sternGroup.add(cowl);

    const rim = new T.Mesh(new T.TorusGeometry(tc.r, 0.045, 10, 20), sovereignGoldMat);
    rim.position.set(tc.x, tc.y, tc.z);
    sternGroup.add(rim);

    const coreDisk = new T.Mesh(new T.CircleGeometry(tc.r * 0.90, 20), thrusterCoreMat);
    coreDisk.rotation.y = Math.PI;
    coreDisk.position.set(tc.x, tc.y, tc.z - 0.015);
    coreDisk.userData.noShadow = true;
    sternGroup.add(coreDisk);

    // Exhaust plumes start collapsed at creation so Box3 measures exact hull bounds
    const plumeGrp = new T.Group();
    plumeGrp.position.set(tc.x, tc.y, tc.z - 0.02);
    plumeGrp.scale.setScalar(0.0001);
    const outerP = new T.Mesh(sharedPlumeGeo, enginePlumeMat);
    outerP.userData.noShadow = true;
    const innerP = new T.Mesh(sharedPlumeCoreGeo, enginePlumeCoreMat);
    innerP.userData.noShadow = true;
    plumeGrp.add(outerP, innerP);
    sternGroup.add(plumeGrp);

    enginePlumes.push({ group: plumeGrp, phase: tc.phase, cfg: tc });
  }

  // Streaming Ion-Wake Particles behind the 6 Stern Singularity Thrusters
  const wakeCount = 84;
  const wakeGeo = new T.BufferGeometry();
  const wakePos = new Float32Array(wakeCount * 3);
  const wakeRand = createSeededRandom(59911);
  const wakeSeeds = [];
  for (let i = 0; i < wakeCount; i++) {
    wakeSeeds.push({
      engIdx: i % thrusterConfigs.length,
      u: wakeRand(),
      speed: 1.3 + wakeRand() * 1.5,
      ang: wakeRand() * Math.PI * 2,
      rad: 0.06 + wakeRand() * 0.25
    });
  }
  wakeGeo.setAttribute('position', new T.BufferAttribute(wakePos, 3));
  const wakeMat = new T.PointsMaterial({
    color: 0xd966ff,
    size: 0.15,
    transparent: true,
    opacity: 0.85,
    blending: T.AdditiveBlending,
    depthWrite: false
  });
  const wakePoints = new T.Points(wakeGeo, wakeMat);
  wakePoints.userData.noShadow = true;
  wakePoints.visible = false; // Activated on first update()
  sternGroup.add(wakePoints);

  // On-Ship WebXR Black-Space Sculpting Rim & Accent PointLights
  const coreGlowLight = new T.PointLight(0xe55cff, 5.2, 16.0, 1.3);
  coreGlowLight.position.set(0, 2.25, -1.15);
  bodyGroup.add(coreGlowLight);

  const bowRimLight = new T.PointLight(0xfff4d6, 4.4, 16.0, 1.25);
  bowRimLight.position.set(0, 2.20, 3.60);
  bodyGroup.add(bowRimLight);

  const sternRimLight = new T.PointLight(0x88f4ff, 3.8, 14.0, 1.3);
  sternRimLight.position.set(0, 1.35, -5.65);
  bodyGroup.add(sternRimLight);

  const weaponMuzzleLight = new T.PointLight(0xff2868, 0.0, 18.0, 1.4);
  weaponMuzzleLight.position.set(0, -0.25, 5.65);
  bodyGroup.add(weaponMuzzleLight);

  const torpedoPodLight = new T.PointLight(0xd926ff, 0.0, 15.0, 1.4);
  torpedoPodLight.position.set(0, -0.35, 0.85);
  bodyGroup.add(torpedoPodLight);

  // ===========================================================================
  // 7. DECAL-CONTROLLED 28.0-METER LASER & ANNIHILATOR BEAM SYSTEMS (4 Decals)
  //    Auto-discovered by meshy_test_0/index.html as type = 'burn' (`Decal_LaserBurn_*`)
  // ===========================================================================
  const laserSystems = [];
  let _lastElapsed = 0.0;
  let _manualPhase = 'auto'; // 'auto' | 1 | 2 | 3
  let _currentPhase = 1;
  let _currentPhaseLevel = 0.0;
  const PI2 = Math.PI * 2;
  const OMEGA = PI2 / duration;

  // Shared pooled laser geometries (exact 28.0m along +Z)
  const sharedBeamSheathGeo = new T.CylinderGeometry(0.32, 0.28, LASER_RANGE, 18, 1, true);
  sharedBeamSheathGeo.rotateX(Math.PI * 0.5);
  sharedBeamSheathGeo.translate(0, 0, LASER_RANGE * 0.5);

  const sharedBeamCoreGeo = new T.CylinderGeometry(0.11, 0.11, LASER_RANGE, 12, 1, true);
  sharedBeamCoreGeo.rotateX(Math.PI * 0.5);
  sharedBeamCoreGeo.translate(0, 0, LASER_RANGE * 0.5);

  const sharedLanceGeo = new T.CylinderGeometry(0.088, 0.088, LASER_RANGE, 12, 1, true);
  sharedLanceGeo.rotateX(Math.PI * 0.5);
  sharedLanceGeo.translate(0, 0, LASER_RANGE * 0.5);

  const sharedBoltOuterGeo = new T.CylinderGeometry(0.095, 0.095, 2.95, 10);
  sharedBoltOuterGeo.rotateX(Math.PI * 0.5);
  const sharedBoltCoreGeo = new T.CylinderGeometry(0.040, 0.040, 2.85, 8);
  sharedBoltCoreGeo.rotateX(Math.PI * 0.5);

  const sharedFlarePlaneGeo = new T.PlaneGeometry(1.25, 1.25);
  const sharedRingGeo = new T.TorusGeometry(0.36, 0.042, 10, 24);
  const sharedImpactOrbGeo = new T.SphereGeometry(0.40, 14, 12);

  function createHelixTubeGeo(radius, turns, length) {
    const pts = [];
    const segs = 96;
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const a = t * turns * PI2;
      const r = radius * (0.62 + 0.38 * Math.sin(t * Math.PI));
      pts.push(new T.Vector3(Math.cos(a) * r, Math.sin(a) * r, t * length));
    }
    const curve = new T.CatmullRomCurve3(pts);
    return new T.TubeGeometry(curve, 96, 0.042, 6, false);
  }
  const sharedHelixGeo = createHelixTubeGeo(0.44, 8.0, LASER_RANGE);

  const laserConfigs = [
    {
      id: 'overlord_annihilator_beam',
      decalName: laserDecalNames[0],
      mode: 'superbeam', // Concentrated Overlord Annihilator Super-Beam (28.0m)
      origin: new T.Vector3(0.0, -0.36, 5.12),
      scale: 1.65,
      stagger: 0.0,
      primaryColor: new T.Color(0xff1c60),
      accentColor: new T.Color(0xffd252),
      mandibleKey: null,
      barrelPivot: null,
      muzzleGlowMat: crimsonOverdriveMat
    },
    {
      id: 'port_mandible_lance',
      decalName: laserDecalNames[1],
      mode: 'rapidfire',
      origin: mandibleLancePivots.port.baseOrigin.clone(),
      scale: 0.96,
      stagger: 0.18,
      primaryColor: new T.Color(0xd926ff),
      accentColor: new T.Color(0x00f2ff),
      mandibleKey: 'port',
      barrelPivot: mandibleLancePivots.port.barrelPivot,
      muzzleGlowMat: mandibleLancePivots.port.muzzleCoilMat
    },
    {
      id: 'starboard_mandible_lance',
      decalName: laserDecalNames[2],
      mode: 'rapidfire',
      origin: mandibleLancePivots.starboard.baseOrigin.clone(),
      scale: 0.96,
      stagger: 0.68,
      primaryColor: new T.Color(0xd926ff),
      accentColor: new T.Color(0x00f2ff),
      mandibleKey: 'starboard',
      barrelPivot: mandibleLancePivots.starboard.barrelPivot,
      muzzleGlowMat: mandibleLancePivots.starboard.muzzleCoilMat
    },
    {
      id: 'dorsal_event_horizon_beam',
      decalName: laserDecalNames[3],
      mode: 'lance',
      origin: new T.Vector3(0.0, 0.72, 0.18),
      scale: 1.12,
      stagger: 0.42,
      primaryColor: new T.Color(0xb824ff),
      accentColor: new T.Color(0xffd252),
      mandibleKey: null,
      barrelPivot: null,
      muzzleGlowMat: gravMagentaMat
    }
  ];

  function createLaserDecalSystem(cfg, idx) {
    const decalControlMat = new T.MeshBasicMaterial({
      name: `${cfg.decalName}_Mat`,
      color: cfg.primaryColor,
      transparent: true,
      opacity: 1.0,
      blending: T.AdditiveBlending,
      depthWrite: false,
      side: T.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1
    });

    const decalMesh = new T.Mesh(new T.SphereGeometry(0.045, 10, 8), decalControlMat);
    decalMesh.name = cfg.decalName;
    decalMesh.position.set(cfg.origin.x, cfg.origin.y, cfg.origin.z - 0.05);
    decalMesh.userData.noShadow = true;
    decalMesh.userData.isDecal = true;
    decalMesh.userData.decalType = 'burn';
    decalMesh.userData.weaponCategory = 'laser';
    decalMesh.userData.weaponId = cfg.id;
    decalMesh.userData.laserRange = LASER_RANGE;
    decalMesh.castShadow = false;
    decalMesh.receiveShadow = false;
    bodyGroup.add(decalMesh);

    // 28.0m FX group starts collapsed so viewer Box3 frames strictly the Titan hull
    const fxGroup = new T.Group();
    fxGroup.name = `${cfg.decalName}_FX_28m`;
    fxGroup.position.set(0, 0, 0.05);
    fxGroup.scale.setScalar(0.0001);
    fxGroup.visible = false;
    decalMesh.add(fxGroup);

    const beamUniforms = {
      uTime: { value: 0.0 },
      uIntensity: { value: 0.0 },
      uPhaseLevel: { value: 0.0 },
      uColorA: { value: cfg.primaryColor.clone() },
      uColorB: { value: cfg.accentColor.clone() },
      uPhase: { value: cfg.stagger * PI2 }
    };
    const beamShaderMat = new T.ShaderMaterial({
      name: `${cfg.decalName}_BeamShader`,
      uniforms: beamUniforms,
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
      side: T.DoubleSide,
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uIntensity;
        uniform float uPhaseLevel;
        uniform vec3 uColorA;
        uniform vec3 uColorB;
        uniform float uPhase;
        varying vec2 vUv;
        void main() {
          float dist = 1.0 - vUv.y;
          float speed = 28.0 + 14.0 * uPhaseLevel;
          float waveA = 0.5 + 0.5 * sin(dist * 36.0 - uTime * speed + uPhase);
          float waveB = 0.5 + 0.5 * sin(dist * 78.0 - uTime * (speed * 1.75) - vUv.x * 12.566);
          float env = smoothstep(0.0, 0.02, dist) * smoothstep(1.0, 0.96, dist);
          vec3 hotCore = vec3(1.0, 0.96, 0.92);
          vec3 col = mix(uColorA, uColorB, (0.28 + 0.24 * uPhaseLevel) * waveB);
          col = mix(col, hotCore, (0.45 + 0.20 * uPhaseLevel) * pow(waveA, 2.3));
          float alpha = (0.36 + 0.56 * waveA * (0.65 + 0.35 * waveB)) * env * uIntensity;
          gl_FragColor = vec4(col, alpha);
        }
      `
    });

    const beamGeo = cfg.mode === 'superbeam' ? sharedBeamSheathGeo : sharedLanceGeo;
    const guideBeam = new T.Mesh(beamGeo, beamShaderMat);
    guideBeam.userData.noShadow = true;
    guideBeam.frustumCulled = false;
    fxGroup.add(guideBeam);

    const coreBeamMat = new T.MeshBasicMaterial({
      color: 0xfff8f0,
      transparent: true,
      opacity: 0.78,
      blending: T.AdditiveBlending,
      depthWrite: false
    });
    const coreBeam = new T.Mesh(sharedBeamCoreGeo, coreBeamMat);
    coreBeam.scale.set(
      cfg.mode === 'superbeam' ? 1.55 : 0.65,
      cfg.mode === 'superbeam' ? 1.55 : 0.65,
      1.0
    );
    coreBeam.userData.noShadow = true;
    coreBeam.frustumCulled = false;
    fxGroup.add(coreBeam);

    // Twin counter-spiraling gold-magenta gravitational plasma helices on Overlord Annihilator Beam
    let helixA = null;
    let helixB = null;
    let helixMat = null;
    if (cfg.mode === 'superbeam') {
      helixMat = new T.MeshBasicMaterial({
        color: 0xffd252,
        transparent: true,
        opacity: 0.84,
        blending: T.AdditiveBlending,
        depthWrite: false
      });
      helixA = new T.Mesh(sharedHelixGeo, helixMat);
      helixB = new T.Mesh(sharedHelixGeo, helixMat);
      helixB.rotation.z = Math.PI;
      helixA.userData.noShadow = true;
      helixB.userData.noShadow = true;
      helixA.frustumCulled = false;
      helixB.frustumCulled = false;
      fxGroup.add(helixA, helixB);
    }

    // Staggered High-Velocity Energy Bolts traveling 0.0m -> exact 28.0m along +Z
    const boltOuterMat = new T.MeshBasicMaterial({
      color: cfg.primaryColor,
      transparent: true,
      opacity: 0.94,
      blending: T.AdditiveBlending,
      depthWrite: false
    });
    const boltCoreMat = new T.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.98,
      blending: T.AdditiveBlending,
      depthWrite: false
    });
    const boltAuraMat = new T.MeshBasicMaterial({
      color: cfg.accentColor,
      transparent: true,
      opacity: 0.54,
      blending: T.AdditiveBlending,
      depthWrite: false
    });

    const bolts = [];
    for (let b = 0; b < LASER_BOLTS_PER_CANNON; b++) {
      const boltGrp = new T.Group();
      const outer = new T.Mesh(sharedBoltOuterGeo, boltOuterMat);
      const core = new T.Mesh(sharedBoltCoreGeo, boltCoreMat);
      const aura = new T.Mesh(sharedBoltOuterGeo, boltAuraMat);
      aura.scale.set(1.62, 1.62, 1.08);
      [outer, core, aura].forEach((m) => {
        m.userData.noShadow = true;
        m.frustumCulled = false;
      });
      boltGrp.add(outer, core, aura);
      fxGroup.add(boltGrp);
      bolts.push({ group: boltGrp, phaseOffset: b / LASER_BOLTS_PER_CANNON });
    }

    // Muzzle Star-Flare & Focusing Shockwave Ring at z = 0
    const muzzleFlareMat = new T.MeshBasicMaterial({
      color: cfg.primaryColor,
      map: texPack.flareTex,
      transparent: true,
      opacity: 0.96,
      blending: T.AdditiveBlending,
      depthWrite: false,
      side: T.DoubleSide
    });
    const muzzleFlare = new T.Group();
    const mfA = new T.Mesh(sharedFlarePlaneGeo, muzzleFlareMat);
    const mfB = new T.Mesh(sharedFlarePlaneGeo, muzzleFlareMat);
    mfB.rotation.y = Math.PI * 0.5;
    [mfA, mfB].forEach((m) => { m.userData.noShadow = true; m.frustumCulled = false; });
    muzzleFlare.add(mfA, mfB);
    muzzleFlare.position.set(0, 0, 0.08);
    fxGroup.add(muzzleFlare);

    const launchRingMat = new T.MeshBasicMaterial({
      color: cfg.accentColor,
      transparent: true,
      opacity: 0.90,
      blending: T.AdditiveBlending,
      depthWrite: false
    });
    const launchRing = new T.Mesh(sharedRingGeo, launchRingMat);
    launchRing.position.set(0, 0, 0.10);
    launchRing.userData.noShadow = true;
    launchRing.frustumCulled = false;
    fxGroup.add(launchRing);

    // Exact 28.0m Terminal Impact Singularity Burn Flash
    const impactGroup = new T.Group();
    impactGroup.position.set(0, 0, LASER_RANGE);
    fxGroup.add(impactGroup);

    const impactOrbMat = new T.MeshBasicMaterial({
      color: 0xfff5e8,
      transparent: true,
      opacity: 0.94,
      blending: T.AdditiveBlending,
      depthWrite: false
    });
    const impactOrb = new T.Mesh(sharedImpactOrbGeo, impactOrbMat);
    impactOrb.userData.noShadow = true;
    impactOrb.frustumCulled = false;

    const impactFlareMat = new T.MeshBasicMaterial({
      color: cfg.primaryColor,
      map: texPack.flareTex,
      transparent: true,
      opacity: 0.96,
      blending: T.AdditiveBlending,
      depthWrite: false,
      side: T.DoubleSide
    });
    const impactFlareA = new T.Mesh(sharedFlarePlaneGeo, impactFlareMat);
    const impactFlareB = new T.Mesh(sharedFlarePlaneGeo, impactFlareMat);
    impactFlareB.rotation.x = Math.PI * 0.5;
    const ifScale = cfg.mode === 'superbeam' ? 2.65 : 1.85;
    impactFlareA.scale.setScalar(ifScale);
    impactFlareB.scale.setScalar(ifScale);
    [impactFlareA, impactFlareB].forEach((m) => { m.userData.noShadow = true; m.frustumCulled = false; });

    const impactRingMat = new T.MeshBasicMaterial({
      color: cfg.accentColor,
      transparent: true,
      opacity: 0.92,
      blending: T.AdditiveBlending,
      depthWrite: false
    });
    const impactRing = new T.Mesh(sharedRingGeo, impactRingMat);
    impactRing.userData.noShadow = true;
    impactRing.frustumCulled = false;
    impactGroup.add(impactOrb, impactFlareA, impactFlareB, impactRing);

    // Ionization Spark Stream along 0..28.0m
    const spGeo = new T.BufferGeometry();
    const spPos = new Float32Array(LASER_SPARKS_PER_CANNON * 3);
    const spRand = createSeededRandom(7300 + idx * 613);
    const spSeeds = [];
    for (let s = 0; s < LASER_SPARKS_PER_CANNON; s++) {
      spSeeds.push({
        u: spRand(),
        speed: 1.6 + spRand() * 1.5,
        rad: (cfg.mode === 'superbeam' ? 0.28 : 0.12) + spRand() * 0.30,
        ang: spRand() * PI2
      });
    }
    spGeo.setAttribute('position', new T.BufferAttribute(spPos, 3));
    const spMat = new T.PointsMaterial({
      color: cfg.accentColor,
      size: cfg.mode === 'superbeam' ? 0.19 : 0.14,
      transparent: true,
      opacity: 0.90,
      blending: T.AdditiveBlending,
      depthWrite: false
    });
    const spPoints = new T.Points(spGeo, spMat);
    spPoints.userData.noShadow = true;
    spPoints.frustumCulled = false;
    fxGroup.add(spPoints);

    const sys = {
      index: idx,
      cfg,
      decalName: cfg.decalName,
      decalMesh,
      decalControlMat,
      fxGroup,
      beamUniforms,
      guideBeam,
      coreBeam,
      coreBeamMat,
      helixA,
      helixB,
      helixMat,
      boltOuterMat,
      boltCoreMat,
      boltAuraMat,
      bolts,
      muzzleFlare,
      muzzleFlareMat,
      launchRing,
      launchRingMat,
      impactGroup,
      impactOrb,
      impactOrbMat,
      impactFlareMat,
      impactRing,
      impactRingMat,
      spPosAttr: spGeo.attributes.position,
      spPosArr: spPos,
      spSeeds,
      spMat,
      visible: true,
      opacity: 1.0,
      lastMuzzlePulse: 0.0
    };

    const origVisDesc = Object.getOwnPropertyDescriptor(T.Object3D.prototype, 'visible');
    Object.defineProperty(decalMesh, 'visible', {
      configurable: true,
      enumerable: true,
      get() { return sys.visible; },
      set(val) {
        sys.visible = Boolean(val);
        if (origVisDesc && origVisDesc.set) origVisDesc.set.call(this, sys.visible);
        syncLaserWeaponState(sys, _lastElapsed);
      }
    });

    Object.defineProperty(decalControlMat, 'opacity', {
      configurable: true,
      enumerable: true,
      get() { return sys.opacity; },
      set(val) {
        sys.opacity = Math.max(0, Math.min(1, Number.isFinite(val) ? val : 1.0));
        syncLaserWeaponState(sys, _lastElapsed);
      }
    });

    laserSystems.push(sys);
  }

  function layoutLaserSystem(sys, elapsed, fireLevel) {
    const cycleT = ((elapsed % duration) + duration) % duration;
    const baseSubPhase = (cycleT / duration) * LASER_BURSTS_PER_LOOP;
    const phaseBoost = 1.0 + _currentPhaseLevel * 0.32;
    const s = sys.cfg.scale * (sys.cfg.mode === 'superbeam' ? (1.0 + _currentPhaseLevel * 0.22) : 1.0);
    const isSuper = sys.cfg.mode === 'superbeam';

    // Track articulated mandible X offset so Port & Starboard Mandible Lances stay locked to barrels!
    if (sys.cfg.mandibleKey) {
      const mInfo = mandibleLancePivots[sys.cfg.mandibleKey];
      sys.decalMesh.position.x = mInfo.baseOrigin.x + mInfo.group.position.x;
    }

    sys.fxGroup.scale.set(1, 1, 1);
    sys.beamUniforms.uTime.value = elapsed;
    sys.beamUniforms.uPhaseLevel.value = _currentPhaseLevel;
    const surge = isSuper ? (0.88 + 0.24 * Math.sin(elapsed * 15.0)) : 1.0;
    sys.beamUniforms.uIntensity.value = fireLevel * surge * phaseBoost;

    if (isSuper) {
      const beamThick = 1.0 + _currentPhaseLevel * 0.34;
      sys.guideBeam.scale.set(beamThick, beamThick, 1.0);
      sys.coreBeam.scale.set(1.55 * beamThick, 1.55 * beamThick, 1.0);
    }

    sys.coreBeamMat.opacity = Math.min(1.0, (isSuper ? 0.90 : 0.64) * fireLevel * phaseBoost);
    sys.boltOuterMat.opacity = 0.94 * fireLevel;
    sys.boltCoreMat.opacity = 0.99 * fireLevel;
    sys.boltAuraMat.opacity = 0.54 * fireLevel;

    if (sys.helixA && sys.helixB && sys.helixMat) {
      const hSpin = elapsed * (6.5 + _currentPhaseLevel * 4.5);
      sys.helixA.rotation.z = hSpin;
      sys.helixB.rotation.z = Math.PI + hSpin;
      const hRad = 1.0 + _currentPhaseLevel * 0.26;
      sys.helixA.scale.set(hRad, hRad, 1.0);
      sys.helixB.scale.set(hRad, hRad, 1.0);
      sys.helixMat.opacity = (0.62 + 0.26 * Math.sin(elapsed * 12.0)) * fireLevel;
    }

    let peakMuzzle = isSuper ? (0.68 + 0.22 * _currentPhaseLevel) : 0.0;
    let bestMuzzleU = isSuper ? ((elapsed * 2.0) % 1.0) : 1.0;
    let peakImpact = isSuper ? (0.74 + 0.20 * _currentPhaseLevel) : 0.0;
    let bestImpactP = isSuper ? ((elapsed * 2.4) % 1.0) : 0.0;

    const FLIGHT_FRAC = 0.88;
    const HALF_BOLT = 1.475;

    for (let b = 0; b < LASER_BOLTS_PER_CANNON; b++) {
      const bolt = sys.bolts[b];
      const u = (baseSubPhase + bolt.phaseOffset + sys.cfg.stagger) % 1.0;

      if (u < FLIGHT_FRAC) {
        const f = u / FLIGHT_FRAC;
        const tipZ = f * LASER_RANGE;
        const tailZ = Math.max(0.0, tipZ - HALF_BOLT * 2.0);
        const segLen = Math.max(0.10, tipZ - tailZ);
        const midZ = (tipZ + tailZ) * 0.5;

        bolt.group.visible = true;
        bolt.group.position.set(0, 0, midZ);
        const radPulse = s * (0.94 + 0.16 * Math.sin(elapsed * 52.0 + b * 1.9));
        bolt.group.scale.set(radPulse, radPulse, segLen / (HALF_BOLT * 2.0));

        if (u < 0.16) {
          const mp = Math.sin((u / 0.16) * Math.PI);
          if (mp > peakMuzzle) {
            peakMuzzle = mp;
            bestMuzzleU = u / 0.16;
          }
        }
      } else {
        bolt.group.visible = false;
        const ip = (u - FLIGHT_FRAC) / (1.0 - FLIGHT_FRAC);
        const pulse = Math.sin(ip * Math.PI);
        if (pulse > peakImpact) {
          peakImpact = pulse;
          bestImpactP = ip;
        }
      }
    }

    sys.lastMuzzlePulse = peakMuzzle * fireLevel;

    const mAct = peakMuzzle * fireLevel;
    sys.muzzleFlare.visible = mAct > 0.01;
    sys.muzzleFlare.rotation.z = elapsed * 13.0 + sys.index;
    sys.muzzleFlare.scale.setScalar(s * (0.58 + 0.96 * peakMuzzle));
    sys.muzzleFlareMat.opacity = Math.min(1.0, mAct * 0.98);

    sys.launchRing.visible = mAct > 0.01;
    sys.launchRing.position.z = 0.08 + bestMuzzleU * 1.85;
    sys.launchRing.scale.setScalar(s * (0.52 + bestMuzzleU * 1.95));
    sys.launchRingMat.opacity = (1.0 - bestMuzzleU) * 0.90 * fireLevel;

    const iAct = peakImpact * fireLevel;
    sys.impactGroup.visible = iAct > 0.01;
    if (sys.impactGroup.visible) {
      sys.impactOrb.scale.setScalar(s * (0.68 + bestImpactP * 1.85));
      sys.impactOrbMat.opacity = (1.0 - bestImpactP * 0.70) * 0.94 * fireLevel;
      sys.impactRing.scale.setScalar(s * (0.80 + bestImpactP * 4.0));
      sys.impactRingMat.opacity = (1.0 - bestImpactP) * 0.94 * fireLevel;
      sys.impactFlareMat.opacity = Math.min(1.0, iAct * 0.98);
      sys.impactGroup.rotation.z = elapsed * 9.5 + sys.index;
    }

    sys.spMat.opacity = 0.90 * fireLevel;
    for (let i = 0; i < LASER_SPARKS_PER_CANNON; i++) {
      const sd = sys.spSeeds[i];
      const f = (sd.u + elapsed * sd.speed * 0.45) % 1.0;
      const z = f * LASER_RANGE;
      const a = sd.ang + elapsed * 5.5;
      const r = sd.rad * (0.55 + 0.85 * Math.sin(f * Math.PI));
      const p3 = i * 3;
      sys.spPosArr[p3] = Math.cos(a) * r;
      sys.spPosArr[p3 + 1] = Math.sin(a) * r;
      sys.spPosArr[p3 + 2] = z;
    }
    sys.spPosAttr.needsUpdate = true;

    if (sys.cfg.barrelPivot) {
      sys.cfg.barrelPivot.position.z = 0.38 - peakMuzzle * 0.16 * fireLevel;
    }
    if (sys.cfg.muzzleGlowMat && sys.cfg.mode === 'rapidfire') {
      sys.cfg.muzzleGlowMat.emissiveIntensity = 1.75 + (1.2 + 2.8 * peakMuzzle) * fireLevel;
    }
  }

  function syncLaserWeaponState(sys, elapsed) {
    const active = Boolean(sys.visible) && sys.opacity > 0.005;
    if (active) {
      sys.fxGroup.visible = true;
      layoutLaserSystem(sys, elapsed, sys.opacity);
    } else {
      sys.fxGroup.visible = false;
      sys.fxGroup.scale.setScalar(0.0001);
      sys.lastMuzzlePulse = 0.0;
      sys.beamUniforms.uIntensity.value = 0.0;
      if (sys.cfg.barrelPivot) sys.cfg.barrelPivot.position.z = 0.38;
      if (sys.cfg.muzzleGlowMat && sys.cfg.mode === 'rapidfire') {
        sys.cfg.muzzleGlowMat.emissiveIntensity = 1.15;
      }
    }
    refreshWeaponLights();
    updateWeaponFlags();
  }

  for (let i = 0; i < laserConfigs.length; i++) {
    createLaserDecalSystem(laserConfigs[i], i);
  }

  // ===========================================================================
  // 8. DECAL-CONTROLLED 28.0-METER TWIN GRAVITATIONAL TORPEDO POD SYSTEMS (4 Decals)
  //    Auto-discovered by meshy_test_0/index.html as type = 'strike' (`Decal_MissileStrike_*`)
  // ===========================================================================
  const missileSystems = [];

  const torpedoBodyGeo = new T.CylinderGeometry(0.080, 0.105, 1.12, 10);
  torpedoBodyGeo.rotateX(Math.PI * 0.5);

  const torpedoNoseGeo = new T.ConeGeometry(0.082, 0.45, 10);
  torpedoNoseGeo.rotateX(Math.PI * 0.5);
  torpedoNoseGeo.translate(0, 0, 0.76);

  const torpedoTailGeo = new T.ConeGeometry(0.105, 0.26, 10);
  torpedoTailGeo.rotateX(-Math.PI * 0.5);
  torpedoTailGeo.translate(0, 0, -0.66);

  const torpedoFinGeo = new T.BoxGeometry(0.026, 0.28, 0.36);
  const torpedoGravRingGeo = new T.TorusGeometry(0.185, 0.028, 8, 18);

  const torpedoPlumeOuterGeo = new T.ConeGeometry(0.16, 1.78, 12, 1, true);
  torpedoPlumeOuterGeo.rotateX(-Math.PI * 0.5);
  torpedoPlumeOuterGeo.translate(0, 0, -0.89);

  const torpedoPlumeCoreGeo = new T.ConeGeometry(0.075, 1.12, 10, 1, true);
  torpedoPlumeCoreGeo.rotateX(-Math.PI * 0.5);
  torpedoPlumeCoreGeo.translate(0, 0, -0.56);

  const torpedoContrailGeo = new T.CylinderGeometry(0.062, 0.16, 4.5, 12, 1, true);
  torpedoContrailGeo.rotateX(Math.PI * 0.5);
  torpedoContrailGeo.translate(0, 0, -2.25);

  const missileLaneConfigs = [
    {
      id: 'port_pod_upper_grav_torpedo',
      decalName: missileDecalNames[0],
      origin: new T.Vector3(3.35, -0.20, -0.14),
      side: 1,
      row: 1,
      stagger: 0.00
    },
    {
      id: 'port_pod_lower_grav_torpedo',
      decalName: missileDecalNames[1],
      origin: new T.Vector3(3.35, -0.60, -0.14),
      side: 1,
      row: -1,
      stagger: 0.50 / MISSILES_PER_LANE
    },
    {
      id: 'starboard_pod_upper_grav_torpedo',
      decalName: missileDecalNames[2],
      origin: new T.Vector3(-3.35, -0.20, -0.14),
      side: -1,
      row: 1,
      stagger: 0.25 / MISSILES_PER_LANE
    },
    {
      id: 'starboard_pod_lower_grav_torpedo',
      decalName: missileDecalNames[3],
      origin: new T.Vector3(-3.35, -0.60, -0.14),
      side: -1,
      row: -1,
      stagger: 0.75 / MISSILES_PER_LANE
    }
  ];

  function createGravTorpedoActor(plumeOuterMat, plumeCoreMat, contrailMat, warheadGlowMat, ringGlowMat) {
    const actor = new T.Group();
    const hull = new T.Group();
    actor.add(hull);

    const body = new T.Mesh(torpedoBodyGeo, platinumArmorMat);
    const nose = new T.Mesh(torpedoNoseGeo, warheadGlowMat);
    const tail = new T.Mesh(torpedoTailGeo, sovereignGoldMat);
    [body, nose, tail].forEach((m) => { m.userData.noShadow = true; m.frustumCulled = false; });
    hull.add(body, nose, tail);

    for (let f = 0; f < 4; f++) {
      const fin = new T.Mesh(torpedoFinGeo, sovereignHullMat);
      const ang = f * Math.PI * 0.5 + Math.PI * 0.25;
      fin.position.set(Math.cos(ang) * 0.12, Math.sin(ang) * 0.12, -0.34);
      fin.rotation.z = ang + Math.PI * 0.5;
      fin.userData.noShadow = true;
      fin.frustumCulled = false;
      hull.add(fin);
    }

    // Dual Orbiting Gravitational Singularity Rings around Warhead
    const gravRingA = new T.Mesh(torpedoGravRingGeo, ringGlowMat);
    gravRingA.position.set(0, 0, 0.28);
    gravRingA.userData.noShadow = true;
    gravRingA.frustumCulled = false;

    const gravRingB = new T.Mesh(torpedoGravRingGeo, warheadGlowMat);
    gravRingB.scale.setScalar(0.84);
    gravRingB.position.set(0, 0, 0.28);
    gravRingB.rotation.x = Math.PI * 0.5;
    gravRingB.userData.noShadow = true;
    gravRingB.frustumCulled = false;
    hull.add(gravRingA, gravRingB);

    const exhaustGroup = new T.Group();
    exhaustGroup.position.set(0, 0, -0.72);
    actor.add(exhaustGroup);

    const plumeOuter = new T.Mesh(torpedoPlumeOuterGeo, plumeOuterMat);
    const plumeCore = new T.Mesh(torpedoPlumeCoreGeo, plumeCoreMat);
    const contrail = new T.Mesh(torpedoContrailGeo, contrailMat);
    [plumeOuter, plumeCore, contrail].forEach((m) => { m.userData.noShadow = true; m.frustumCulled = false; });
    exhaustGroup.add(plumeOuter, plumeCore, contrail);

    return { actor, hull, gravRingA, gravRingB, exhaustGroup, contrail };
  }

  function createMissileDecalSystem(cfg, idx) {
    const decalControlMat = new T.MeshBasicMaterial({
      name: `${cfg.decalName}_Mat`,
      color: 0xd926ff,
      transparent: true,
      opacity: 1.0,
      blending: T.AdditiveBlending,
      depthWrite: false,
      side: T.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1
    });

    const decalMesh = new T.Mesh(new T.SphereGeometry(0.045, 10, 8), decalControlMat);
    decalMesh.name = cfg.decalName;
    decalMesh.position.set(cfg.origin.x, cfg.origin.y, cfg.origin.z - 0.06);
    decalMesh.userData.noShadow = true;
    decalMesh.userData.isDecal = true;
    decalMesh.userData.decalType = 'strike';
    decalMesh.userData.weaponCategory = 'missile';
    decalMesh.userData.weaponId = cfg.id;
    decalMesh.userData.missileRange = MISSILE_RANGE;
    decalMesh.castShadow = false;
    decalMesh.receiveShadow = false;
    bodyGroup.add(decalMesh);

    const missileAssembly = new T.Group();
    missileAssembly.name = `${cfg.decalName}_Salvo_28m`;
    missileAssembly.position.set(0, 0, 0.06);
    missileAssembly.scale.setScalar(0.0001);
    missileAssembly.visible = false;
    decalMesh.add(missileAssembly);

    const warheadGlowMat = new T.MeshBasicMaterial({
      color: 0xe966ff,
      transparent: true,
      opacity: 0.98
    });
    const ringGlowMat = new T.MeshBasicMaterial({
      color: 0x38f6ff,
      transparent: true,
      opacity: 0.94,
      blending: T.AdditiveBlending,
      depthWrite: false
    });
    const plumeOuterMat = new T.MeshBasicMaterial({
      color: 0xc92bff,
      transparent: true,
      opacity: 0.88,
      blending: T.AdditiveBlending,
      depthWrite: false,
      side: T.DoubleSide
    });
    const plumeCoreMat = new T.MeshBasicMaterial({
      color: 0xf4f8ff,
      transparent: true,
      opacity: 0.96,
      blending: T.AdditiveBlending,
      depthWrite: false,
      side: T.DoubleSide
    });
    const contrailUniforms = {
      uTime: { value: 0.0 },
      uOpacity: { value: 0.68 }
    };
    const contrailMat = new T.ShaderMaterial({
      name: `${cfg.decalName}_ContrailShader`,
      uniforms: contrailUniforms,
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
      side: T.DoubleSide,
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uOpacity;
        varying vec2 vUv;
        void main() {
          float tailFade = smoothstep(0.0, 0.86, vUv.y);
          float headSoft = smoothstep(1.0, 0.88, vUv.y);
          float ripple = 0.65 + 0.35 * sin(vUv.y * 26.0 + uTime * 24.0 + vUv.x * 12.566);
          vec3 violet = vec3(0.84, 0.16, 1.0);
          vec3 cyan = vec3(0.05, 0.94, 1.0);
          vec3 col = mix(cyan, violet, smoothstep(0.24, 0.95, vUv.y));
          float alpha = pow(tailFade, 1.6) * headSoft * ripple * uOpacity;
          gl_FragColor = vec4(col, alpha);
        }
      `
    });

    const missiles = [];
    for (let k = 0; k < MISSILES_PER_LANE; k++) {
      const mActor = createGravTorpedoActor(
        plumeOuterMat,
        plumeCoreMat,
        contrailMat,
        warheadGlowMat,
        ringGlowMat
      );
      missileAssembly.add(mActor.actor);
      missiles.push({ ...mActor, phaseOffset: k / MISSILES_PER_LANE });
    }

    const muzzleFlareMat = new T.MeshBasicMaterial({
      color: 0xe648ff,
      map: texPack.flareTex,
      transparent: true,
      opacity: 0.0,
      blending: T.AdditiveBlending,
      depthWrite: false,
      side: T.DoubleSide
    });
    const muzzleFlare = new T.Group();
    const mf1 = new T.Mesh(sharedFlarePlaneGeo, muzzleFlareMat);
    const mf2 = new T.Mesh(sharedFlarePlaneGeo, muzzleFlareMat);
    mf2.rotation.y = Math.PI * 0.5;
    [mf1, mf2].forEach((m) => { m.userData.noShadow = true; m.frustumCulled = false; });
    muzzleFlare.add(mf1, mf2);
    muzzleFlare.position.set(0, 0, 0.06);
    missileAssembly.add(muzzleFlare);

    const launchRingMat = new T.MeshBasicMaterial({
      color: 0xd926ff,
      transparent: true,
      opacity: 0.0,
      blending: T.AdditiveBlending,
      depthWrite: false
    });
    const launchRing = new T.Mesh(sharedRingGeo, launchRingMat);
    launchRing.userData.noShadow = true;
    launchRing.frustumCulled = false;
    missileAssembly.add(launchRing);

    // Exact 28.0m Terminal Gravitational Implosion Detonation FX
    const detGroup = new T.Group();
    detGroup.position.set(0, 0, MISSILE_RANGE);
    missileAssembly.add(detGroup);

    const detCoreMat = new T.MeshBasicMaterial({
      color: 0xd926ff,
      transparent: true,
      opacity: 0.0,
      blending: T.AdditiveBlending,
      depthWrite: false
    });
    const detCore = new T.Mesh(sharedImpactOrbGeo, detCoreMat);
    detCore.userData.noShadow = true;
    detCore.frustumCulled = false;

    const detRingMat = new T.MeshBasicMaterial({
      color: 0x00f2ff,
      transparent: true,
      opacity: 0.0,
      blending: T.AdditiveBlending,
      depthWrite: false
    });
    const detRing = new T.Mesh(sharedRingGeo, detRingMat);
    detRing.userData.noShadow = true;
    detRing.frustumCulled = false;

    const detFlareMat = new T.MeshBasicMaterial({
      color: 0xffd6ff,
      map: texPack.flareTex,
      transparent: true,
      opacity: 0.0,
      blending: T.AdditiveBlending,
      depthWrite: false,
      side: T.DoubleSide
    });
    const df1 = new T.Mesh(sharedFlarePlaneGeo, detFlareMat);
    const df2 = new T.Mesh(sharedFlarePlaneGeo, detFlareMat);
    df2.rotation.y = Math.PI * 0.5;
    df1.scale.setScalar(2.2);
    df2.scale.setScalar(2.2);
    [df1, df2].forEach((m) => { m.userData.noShadow = true; m.frustumCulled = false; });
    detGroup.add(detCore, detRing, df1, df2);

    const spGeo = new T.BufferGeometry();
    const spPos = new Float32Array(MISSILE_SPARKS_PER_LANE * 3);
    const spRand = createSeededRandom(9800 + idx * 733);
    const spSeeds = [];
    for (let s = 0; s < MISSILE_SPARKS_PER_LANE; s++) {
      spSeeds.push({
        missileIdx: s % MISSILES_PER_LANE,
        trailFrac: spRand(),
        ang: spRand() * PI2,
        rad: 0.07 + spRand() * 0.24
      });
    }
    spGeo.setAttribute('position', new T.BufferAttribute(spPos, 3));
    const spMat = new T.PointsMaterial({
      color: idx % 2 === 0 ? 0xe052ff : 0x38f6ff,
      size: 0.16,
      transparent: true,
      opacity: 0.88,
      blending: T.AdditiveBlending,
      depthWrite: false
    });
    const spPoints = new T.Points(spGeo, spMat);
    spPoints.userData.noShadow = true;
    spPoints.frustumCulled = false;
    missileAssembly.add(spPoints);

    // Pre-allocated scratch slots for zero-GC update() loop
    const mPositions = Array.from({ length: MISSILES_PER_LANE }, () => ({ active: false, x: 0, y: 0, z: 0 }));

    const sys = {
      index: idx,
      cfg,
      decalName: cfg.decalName,
      decalMesh,
      decalControlMat,
      missileAssembly,
      warheadGlowMat,
      ringGlowMat,
      plumeOuterMat,
      plumeCoreMat,
      contrailMat,
      contrailUniforms,
      missiles,
      mPositions,
      muzzleFlare,
      muzzleFlareMat,
      launchRing,
      launchRingMat,
      detGroup,
      detCore,
      detCoreMat,
      detRing,
      detRingMat,
      detFlareMat,
      spPosAttr: spGeo.attributes.position,
      spPosArr: spPos,
      spSeeds,
      spMat,
      visible: true,
      opacity: 1.0,
      lastLaunchPulse: 0.0
    };

    const origVisDesc = Object.getOwnPropertyDescriptor(T.Object3D.prototype, 'visible');
    Object.defineProperty(decalMesh, 'visible', {
      configurable: true,
      enumerable: true,
      get() { return sys.visible; },
      set(val) {
        sys.visible = Boolean(val);
        if (origVisDesc && origVisDesc.set) origVisDesc.set.call(this, sys.visible);
        syncMissileWeaponState(sys, _lastElapsed);
      }
    });

    Object.defineProperty(decalControlMat, 'opacity', {
      configurable: true,
      enumerable: true,
      get() { return sys.opacity; },
      set(val) {
        sys.opacity = Math.max(0, Math.min(1, Number.isFinite(val) ? val : 1.0));
        syncMissileWeaponState(sys, _lastElapsed);
      }
    });

    missileSystems.push(sys);
  }

  function layoutMissileSystem(sys, elapsed, fireLevel) {
    const cycleT = ((elapsed % duration) + duration) % duration;
    const baseSubPhase = (cycleT / duration) * MISSILE_FLIGHTS_PER_LOOP;

    sys.missileAssembly.scale.set(1, 1, 1);
    sys.warheadGlowMat.opacity = 0.98 * fireLevel;
    sys.ringGlowMat.opacity = 0.94 * fireLevel;
    sys.plumeOuterMat.opacity = 0.88 * fireLevel;
    sys.plumeCoreMat.opacity = 0.96 * fireLevel;
    sys.contrailUniforms.uTime.value = elapsed;
    sys.contrailUniforms.uOpacity.value = 0.70 * fireLevel;
    sys.spMat.opacity = 0.88 * fireLevel;

    const FLIGHT_FRAC = 0.86;
    let peakLaunch = 0.0;
    let bestLaunchU = 1.0;
    let peakDet = 0.0;
    let bestDetP = 0.0;

    const mPositions = sys.mPositions;
    const weaveAmp = 0.24 + _currentPhaseLevel * 0.14;

    for (let k = 0; k < MISSILES_PER_LANE; k++) {
      const m = sys.missiles[k];
      const mp = mPositions[k];
      const u = (baseSubPhase + m.phaseOffset + sys.cfg.stagger) % 1.0;

      if (u < FLIGHT_FRAC) {
        const f = u / FLIGHT_FRAC;
        const z = (0.16 * f + 0.84 * Math.pow(f, 1.32)) * MISSILE_RANGE;
        const weaveEnv = Math.sin(f * Math.PI);
        const offsetX = sys.cfg.side * weaveAmp * weaveEnv * Math.cos(f * PI2 * 1.5 + k);
        const offsetY = sys.cfg.row * 0.18 * weaveEnv * Math.sin(f * PI2 * 1.5 + k);

        m.actor.visible = true;
        m.actor.position.set(offsetX, offsetY, z);
        m.hull.rotation.z = elapsed * 8.5 * sys.cfg.side + k * 2.1;
        m.gravRingA.rotation.x = elapsed * 11.0 + k;
        m.gravRingA.rotation.y = elapsed * 8.0;
        m.gravRingB.rotation.y = -elapsed * 10.5 + k;
        m.gravRingB.rotation.z = elapsed * 7.0;

        const plumePulse = 0.90 + 0.24 * Math.sin(elapsed * 42.0 + k * 2.4);
        m.exhaustGroup.scale.set(1.0, 1.0, plumePulse);
        const contrailLenScale = Math.min(1.0, Math.max(0.05, z / 4.6));
        m.contrail.scale.set(1.0, 1.0, contrailLenScale);

        mp.active = true;
        mp.x = offsetX;
        mp.y = offsetY;
        mp.z = z;

        if (u < 0.14) {
          const lp = Math.sin((u / 0.14) * Math.PI);
          if (lp > peakLaunch) {
            peakLaunch = lp;
            bestLaunchU = u / 0.14;
          }
        }
      } else {
        m.actor.visible = false;
        mp.active = false;
        mp.x = 0;
        mp.y = 0;
        mp.z = MISSILE_RANGE;
        const dp = (u - FLIGHT_FRAC) / (1.0 - FLIGHT_FRAC);
        const pulse = Math.sin(dp * Math.PI);
        if (pulse > peakDet) {
          peakDet = pulse;
          bestDetP = dp;
        }
      }
    }

    sys.lastLaunchPulse = peakLaunch * fireLevel;

    const lAct = peakLaunch * fireLevel;
    sys.muzzleFlare.visible = lAct > 0.01;
    sys.muzzleFlare.rotation.z = elapsed * 12.0 + sys.index;
    sys.muzzleFlare.scale.setScalar(0.58 + 0.96 * peakLaunch);
    sys.muzzleFlareMat.opacity = lAct * 0.98;

    sys.launchRing.visible = lAct > 0.01;
    sys.launchRing.position.z = 0.08 + bestLaunchU * 1.75;
    sys.launchRing.scale.setScalar(0.56 + bestLaunchU * 1.90);
    sys.launchRingMat.opacity = (1.0 - bestLaunchU) * 0.90 * fireLevel;

    const dAct = peakDet * fireLevel;
    sys.detGroup.visible = dAct > 0.01;
    if (sys.detGroup.visible) {
      sys.detCore.scale.setScalar(0.78 + bestDetP * 2.25);
      sys.detCoreMat.opacity = (1.0 - bestDetP * 0.76) * 0.95 * fireLevel;
      sys.detRing.scale.setScalar(0.88 + bestDetP * 4.45);
      sys.detRingMat.opacity = (1.0 - bestDetP) * 0.95 * fireLevel;
      sys.detFlareMat.opacity = dAct * 0.98;
      sys.detGroup.rotation.z = -elapsed * 10.5 + sys.index;
    }

    for (let i = 0; i < MISSILE_SPARKS_PER_LANE; i++) {
      const sd = sys.spSeeds[i];
      const mp = mPositions[sd.missileIdx];
      const p3 = i * 3;
      if (mp && mp.active && mp.z > 0.4) {
        const trailZ = Math.max(0.05, mp.z - 0.68 - sd.trailFrac * Math.min(4.0, mp.z * 0.8));
        const ang = sd.ang + elapsed * 6.8;
        const rad = sd.rad * (0.45 + 0.88 * sd.trailFrac);
        sys.spPosArr[p3] = mp.x + Math.cos(ang) * rad;
        sys.spPosArr[p3 + 1] = mp.y + Math.sin(ang) * rad;
        sys.spPosArr[p3 + 2] = trailZ;
      } else {
        sys.spPosArr[p3] = 0;
        sys.spPosArr[p3 + 1] = 0;
        sys.spPosArr[p3 + 2] = 0;
      }
    }
    sys.spPosAttr.needsUpdate = true;
  }

  function syncMissileWeaponState(sys, elapsed) {
    const active = Boolean(sys.visible) && sys.opacity > 0.005;
    if (active) {
      sys.missileAssembly.visible = true;
      layoutMissileSystem(sys, elapsed, sys.opacity);
    } else {
      sys.missileAssembly.visible = false;
      sys.missileAssembly.scale.setScalar(0.0001);
      sys.lastLaunchPulse = 0.0;
    }
    refreshWeaponLights();
    updateWeaponFlags();
  }

  for (let i = 0; i < missileLaneConfigs.length; i++) {
    createMissileDecalSystem(missileLaneConfigs[i], i);
  }

  function refreshWeaponLights() {
    let laserPeak = 0.0;
    let laserCount = 0;
    for (let i = 0; i < laserSystems.length; i++) {
      const w = laserSystems[i];
      if (w.visible && w.opacity > 0.005) {
        laserCount++;
        if (w.lastMuzzlePulse > laserPeak) laserPeak = w.lastMuzzlePulse;
      }
    }
    weaponMuzzleLight.intensity = laserCount > 0 ? (1.1 + laserCount * 0.38 + laserPeak * 4.8) : 0.0;

    let missilePeak = 0.0;
    let missileCount = 0;
    for (let i = 0; i < missileSystems.length; i++) {
      const m = missileSystems[i];
      if (m.visible && m.opacity > 0.005) {
        missileCount++;
        if (m.lastLaunchPulse > missilePeak) missilePeak = m.lastLaunchPulse;
      }
    }
    torpedoPodLight.intensity = missileCount > 0 ? (0.85 + missileCount * 0.32 + missilePeak * 4.0) : 0.0;
  }

  function updateWeaponFlags() {
    rootGroup.userData.lasersFiring = laserSystems.some((w) => w.visible && w.opacity > 0.005);
    rootGroup.userData.missilesFiring = missileSystems.some((m) => m.visible && m.opacity > 0.005);
  }

  // ===========================================================================
  // 9. SEAMLESS 9.0s MULTI-PHASE BOSS COMBAT ANIMATION LOOP (Zero-GC WebXR)
  // ===========================================================================
  const wakePosAttr = wakeGeo.attributes.position;
  const wakePosArr = wakePosAttr.array;

  function computePhaseState(normT) {
    if (_manualPhase === 1) return { phase: 1, level: 0.0 };
    if (_manualPhase === 2) return { phase: 2, level: 0.5 };
    if (_manualPhase === 3) return { phase: 3, level: 1.0 };

    // Smooth cyclic multi-phase boss escalation & cooldown across 9.0s loop
    const smoothWave = 0.5 - 0.5 * Math.cos(normT * PI2);
    const phase = smoothWave < 0.33 ? 1 : (smoothWave < 0.72 ? 2 : 3);
    return { phase, level: smoothWave };
  }

  function update(dt, elapsed = 0) {
    _lastElapsed = elapsed;
    const cycleT = ((elapsed % duration) + duration) % duration;
    const normT = cycleT / duration;
    const phaseAngle = cycleT * OMEGA;
    const phaseAngle2 = phaseAngle * 2.0;

    const pState = computePhaseState(normT);
    _currentPhase = pState.phase;
    _currentPhaseLevel = pState.level;

    let activeLoad = 0.0;
    const totalWeapons = laserSystems.length + missileSystems.length;
    for (let i = 0; i < laserSystems.length; i++) {
      if (laserSystems[i].visible && laserSystems[i].opacity > 0.005) {
        activeLoad += laserSystems[i].opacity / totalWeapons;
      }
    }
    for (let i = 0; i < missileSystems.length; i++) {
      if (missileSystems[i].visible && missileSystems[i].opacity > 0.005) {
        activeLoad += missileSystems[i].opacity / totalWeapons;
      }
    }

    // 1. Colossal Boss Zero-G Hover, Menacing Capital Banking & Weapon Recoil Tremor
    const hoverY = Math.sin(phaseAngle) * 0.09;
    const recoilZ = -activeLoad * 0.036 + Math.sin(phaseAngle * 18.0) * activeLoad * 0.006;
    bodyGroup.position.set(0, BASE_CENTER_Y + hoverY, recoilZ);
    bodyGroup.rotation.y = Math.sin(phaseAngle) * 0.018;
    bodyGroup.rotation.z = Math.sin(phaseAngle2) * 0.022;
    bodyGroup.rotation.x = Math.sin(phaseAngle) * 0.012 - activeLoad * 0.006;

    // 2. Multi-Phase Mechanical Articulation (Mandibles flare open, dorsal crown vanes deploy!)
    const mandibleOpen = _currentPhaseLevel * 0.24;
    for (let i = 0; i < mandibleGroups.length; i++) {
      const mg = mandibleGroups[i];
      mg.group.position.x = mg.side * mandibleOpen;
    }
    for (let i = 0; i < deployableVanes.length; i++) {
      const dv = deployableVanes[i];
      dv.pivot.rotation.z = -dv.side * (0.24 + _currentPhaseLevel * 0.42);
    }

    // Pulsing magnetic focusing choke rings along the Annihilator trench
    for (let i = 0; i < chokeRings.length; i++) {
      const chPulse = 1.0 + 0.08 * _currentPhaseLevel * Math.sin(elapsed * 14.0 - i * 0.85);
      chokeRings[i].scale.set(chPulse, chPulse, 1.0);
    }

    // 3. Open-Cage Dorsal Singularity Core, Swirling Accretion Disk & 3 Gyro Rings
    coreUniforms.uTime.value = elapsed;
    coreUniforms.uPhaseLevel.value = _currentPhaseLevel;
    coreUniforms.uWeaponLoad.value = activeLoad;
    thrusterUniforms.uTime.value = elapsed;
    thrusterUniforms.uPhaseLevel.value = _currentPhaseLevel;
    thrusterUniforms.uWeaponLoad.value = activeLoad;

    const ringRate = 1.0 + _currentPhaseLevel * 1.45;
    gyroRingOuter.rotation.x = 0.35 + elapsed * 0.85 * ringRate;
    gyroRingOuter.rotation.y = 0.20 + elapsed * 1.15 * ringRate;
    gyroRingMid.rotation.y = -elapsed * 1.55 * ringRate;
    gyroRingMid.rotation.z = 0.30 + elapsed * 0.95 * ringRate;
    gyroRingInner.rotation.x = -elapsed * 2.15 * ringRate;
    gyroRingInner.rotation.z = elapsed * 1.85 * ringRate;
    accretionDisk.rotation.z = elapsed * 1.2 * ringRate;

    const corePulse = 1.0 + 0.06 * Math.sin(elapsed * 7.5) + 0.08 * _currentPhaseLevel;
    eventHorizonSphere.scale.setScalar(corePulse);

    crimsonOverdriveMat.emissiveIntensity = 2.15 + 0.55 * Math.sin(phaseAngle * 6.0) + _currentPhaseLevel * 0.85 + activeLoad * 0.45;
    gravMagentaMat.emissiveIntensity = 2.10 + 0.50 * Math.sin(phaseAngle * 5.0) + _currentPhaseLevel * 0.65 + activeLoad * 0.40;
    cyanConduitMat.emissiveIntensity = 1.95 + 0.40 * Math.sin(phaseAngle * 4.0) + _currentPhaseLevel * 0.35;
    coreGlowLight.intensity = 3.6 + 1.0 * Math.sin(phaseAngle * 6.0) + _currentPhaseLevel * 1.6 + activeLoad * 0.8;

    const anyMissilesActive = missileSystems.some((m) => m.visible && m.opacity > 0.005);
    for (let i = 0; i < torpedoBayGlowMats.length; i++) {
      torpedoBayGlowMats[i].emissiveIntensity = anyMissilesActive
        ? (3.2 + 0.85 * Math.sin(phaseAngle * 9.0 + i) + _currentPhaseLevel * 0.7)
        : (1.9 + _currentPhaseLevel * 0.4);
    }
    for (let i = 0; i < podApertureRings.length; i++) {
      podApertureRings[i].rotation.z = (i === 0 ? 1 : -1) * elapsed * (2.2 + _currentPhaseLevel * 2.4);
    }

    // 4. 6-Bell Aft Capital Singularity Thruster Plumes & Streaming Ion-Wake Particles
    for (let i = 0; i < enginePlumes.length; i++) {
      const ep = enginePlumes[i];
      const lenPulse = 0.90 + 0.24 * Math.sin(phaseAngle * 9.0 + ep.phase) + _currentPhaseLevel * 0.26 + activeLoad * 0.18;
      ep.group.scale.set(1.0, 1.0, lenPulse);
    }
    enginePlumeMat.opacity = 0.52 + 0.14 * Math.sin(phaseAngle * 6.0) + _currentPhaseLevel * 0.16;

    wakePoints.visible = true;
    for (let i = 0; i < wakeCount; i++) {
      const s = wakeSeeds[i];
      const tc = thrusterConfigs[s.engIdx];
      const f = (s.u + normT * s.speed * 1.5) % 1.0;
      const a = s.ang + phaseAngle * 3.0;
      const r = s.rad * (0.45 + 0.90 * f);
      const p3 = i * 3;
      wakePosArr[p3] = tc.x + Math.cos(a) * r;
      wakePosArr[p3 + 1] = tc.y + Math.sin(a) * r;
      wakePosArr[p3 + 2] = tc.z - 0.10 - f * 2.05;
    }
    wakePosAttr.needsUpdate = true;

    // 5. Update all 4 x 28.0m Laser / Overlord Annihilator Beam Decals
    for (let i = 0; i < laserSystems.length; i++) {
      syncLaserWeaponState(laserSystems[i], elapsed);
    }

    // 6. Update all 4 x 28.0m Twin Gravitational Torpedo Pod Decals
    for (let i = 0; i < missileSystems.length; i++) {
      syncMissileWeaponState(missileSystems[i], elapsed);
    }

    rootGroup.userData.bossPhase = _currentPhase;
    rootGroup.userData.bossPhaseLevel = _currentPhaseLevel;
    rootGroup.userData.cycleProgress = normT;
  }

  function reset() {
    _manualPhase = 'auto';
    bodyGroup.position.set(0, BASE_CENTER_Y, 0);
    bodyGroup.rotation.set(0, 0, 0);
    update(0, 0);
  }

  // ===========================================================================
  // 10. MULTI-PHASE & PROGRAMMATIC DECAL CONTROLLER API (decal skill compliant)
  // ===========================================================================
  function setPhase(phase) {
    if (phase === 'auto' || phase === null || phase === undefined) {
      _manualPhase = 'auto';
    } else {
      const n = Number(phase);
      _manualPhase = n <= 1 ? 1 : (n === 2 ? 2 : 3);
    }
    update(0, _lastElapsed);
    return _currentPhase;
  }

  function getPhase() {
    return {
      mode: _manualPhase,
      phase: _currentPhase,
      level: _currentPhaseLevel
    };
  }

  function setLasersEnabled(enabled) {
    const val = Boolean(enabled);
    for (let i = 0; i < laserSystems.length; i++) {
      laserSystems[i].decalMesh.visible = val;
    }
  }

  function setMissilesEnabled(enabled) {
    const val = Boolean(enabled);
    for (let i = 0; i < missileSystems.length; i++) {
      missileSystems[i].decalMesh.visible = val;
    }
  }

  function setWeaponsEnabled(enabled) {
    const val = Boolean(enabled);
    setLasersEnabled(val);
    setMissilesEnabled(val);
  }

  function setLaserEnabled(indexOrName, enabled) {
    const val = Boolean(enabled);
    if (typeof indexOrName === 'number' && laserSystems[indexOrName]) {
      laserSystems[indexOrName].decalMesh.visible = val;
      return true;
    }
    const key = String(indexOrName || '').toLowerCase();
    const match = laserSystems.find(
      (w) => w.decalName.toLowerCase() === key || w.cfg.id.toLowerCase() === key
    );
    if (match) {
      match.decalMesh.visible = val;
      return true;
    }
    return false;
  }

  function setMissileEnabled(indexOrName, enabled) {
    const val = Boolean(enabled);
    if (typeof indexOrName === 'number' && missileSystems[indexOrName]) {
      missileSystems[indexOrName].decalMesh.visible = val;
      return true;
    }
    const key = String(indexOrName || '').toLowerCase();
    const match = missileSystems.find(
      (m) => m.decalName.toLowerCase() === key || m.cfg.id.toLowerCase() === key
    );
    if (match) {
      match.decalMesh.visible = val;
      return true;
    }
    return false;
  }

  function setDecalOpacity(opacity) {
    const clamped = Math.max(0, Math.min(1, Number.isFinite(opacity) ? opacity : 1.0));
    for (let i = 0; i < laserSystems.length; i++) {
      laserSystems[i].decalControlMat.opacity = clamped;
    }
    for (let i = 0; i < missileSystems.length; i++) {
      missileSystems[i].decalControlMat.opacity = clamped;
    }
  }

  function getDecalState() {
    const lasers = laserSystems.map((w) => ({
      index: w.index,
      id: w.cfg.id,
      decalName: w.decalName,
      category: 'burn',
      weaponType: 'laser',
      visible: w.visible,
      opacity: w.opacity,
      rangeMeters: LASER_RANGE
    }));
    const missiles = missileSystems.map((m) => ({
      index: laserSystems.length + m.index,
      id: m.cfg.id,
      decalName: m.decalName,
      category: 'strike',
      weaponType: 'missile',
      visible: m.visible,
      opacity: m.opacity,
      rangeMeters: MISSILE_RANGE
    }));
    return [...lasers, ...missiles];
  }

  const decalController = {
    setVisible(name, visible) {
      const mesh = rootGroup.getObjectByName(name);
      if (mesh) {
        mesh.visible = Boolean(visible);
        return true;
      }
      return false;
    },
    toggle(name) {
      const mesh = rootGroup.getObjectByName(name);
      if (mesh) {
        mesh.visible = !mesh.visible;
        return mesh.visible;
      }
      return false;
    },
    setGroupVisible(prefixOrType, visible) {
      const val = Boolean(visible);
      const key = String(prefixOrType || '').toLowerCase();
      if (key === 'laser' || key === 'lasers' || key === 'burn' || key === 'burns') {
        setLasersEnabled(val);
        return;
      }
      if (key === 'missile' || key === 'missiles' || key === 'strike' || key === 'strikes') {
        setMissilesEnabled(val);
        return;
      }
      rootGroup.traverse((obj) => {
        if (obj.isMesh && (obj.name.startsWith(prefixOrType) || obj.userData.decalType === prefixOrType)) {
          obj.visible = val;
        }
      });
    },
    setAllVisible(visible) {
      setWeaponsEnabled(visible);
    },
    setOpacity(opacity) {
      setDecalOpacity(opacity);
    },
    list() {
      return [...allDecalNames];
    }
  };

  function dispose() {
    trackedTextures.forEach((tex) => {
      try { tex.dispose(); } catch (_) {}
    });
    const disposedGeos = new Set();
    const disposedMats = new Set();
    rootGroup.traverse((child) => {
      if (child.geometry && !disposedGeos.has(child.geometry)) {
        disposedGeos.add(child.geometry);
        try { child.geometry.dispose(); } catch (_) {}
      }
      if (child.material) {
        const mats = Array.isArray(child.material) ? child.material : [child.material];
        mats.forEach((m) => {
          if (m && !disposedMats.has(m)) {
            disposedMats.add(m);
            try { m.dispose(); } catch (_) {}
          }
        });
      }
    });
  }

  rootGroup.userData.decals = {
    laserBurns: laserSystems.map((w) => w.decalMesh),
    missileStrikes: missileSystems.map((m) => m.decalMesh),
    all: [...laserSystems.map((w) => w.decalMesh), ...missileSystems.map((m) => m.decalMesh)]
  };
  rootGroup.userData.decalController = decalController;
  rootGroup.userData.singularityOverlord1 = {
    metadata,
    laserDecalNames: [...laserDecalNames],
    missileDecalNames: [...missileDecalNames],
    weaponDecalNames: [...weaponDecalNames],
    allDecalNames: [...allDecalNames],
    decalController,
    update,
    reset,
    dispose,
    setPhase,
    getPhase,
    setLasersEnabled,
    setMissilesEnabled,
    setWeaponsEnabled,
    setLaserEnabled,
    setMissileEnabled,
    setDecalOpacity,
    getDecalState,
    laserRange: LASER_RANGE,
    missileRange: MISSILE_RANGE,
    dimensions: { width: TARGET_WIDTH, height: TARGET_HEIGHT, depth: TARGET_LENGTH }
  };

  return {
    object: rootGroup,
    duration,
    preserveScale,
    metadata,
    decalController,
    update,
    reset,
    dispose,
    setPhase,
    getPhase,
    setLasersEnabled,
    setMissilesEnabled,
    setWeaponsEnabled,
    setLaserEnabled,
    setMissileEnabled,
    setDecalOpacity,
    getDecalState
  };
}

export default function createProcedural(api = {}) {
  return createSingularityOverlordTitanV1(api);
}
