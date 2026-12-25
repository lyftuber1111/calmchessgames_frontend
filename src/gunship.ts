import * as THREE from 'three';
import { mergeStaticMeshesByMaterial } from './meshMerge';

export interface GunshipRig {
  root: THREE.Group;
  thrusterFlames: THREE.Mesh[];
  muzzleFlash: THREE.Mesh;
  muzzleLocalPos: THREE.Vector3;
}

export interface GunshipRippleController {
  update(dt: number, elapsed: number, group: THREE.Group): void;
  dispose(): void;
}

interface GunshipSharedResources {
  carbonAlbedo: THREE.CanvasTexture;
  carbonRoughness: THREE.CanvasTexture;
  carbonBump: THREE.CanvasTexture;
  armorMat: THREE.MeshPhysicalMaterial;
  armorDarkMat: THREE.MeshPhysicalMaterial;
  frameMetalMat: THREE.MeshStandardMaterial;
  gunMetalMat: THREE.MeshStandardMaterial;
  intakeVentMat: THREE.MeshStandardMaterial;
  cyanNeonMat: THREE.MeshBasicMaterial;
  violetNeonMat: THREE.MeshBasicMaterial;
  redTipMat: THREE.MeshBasicMaterial;
  lensCyanMat: THREE.MeshPhysicalMaterial;
  lensDeepMat: THREE.MeshPhysicalMaterial;
  lensRimMat: THREE.MeshBasicMaterial;
  flameOuterMat: THREE.MeshBasicMaterial;
  flameInnerMat: THREE.MeshBasicMaterial;
  edgeHighlightMat: THREE.LineBasicMaterial;
}

let cachedResources: GunshipSharedResources | null = null;

function createCarbonTextures(): {
  albedo: THREE.CanvasTexture;
  roughness: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
} {
  const size = 256;

  // Albedo: dark gunmetal woven carbon-fiber with crisp diagonal sheen
  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = size;
  albedoCanvas.height = size;
  const actx = albedoCanvas.getContext('2d')!;
  actx.fillStyle = '#313a4a';
  actx.fillRect(0, 0, size, size);

  // Roughness: alternating weave facets so specular highlights shimmer across dark armor
  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rctx = roughCanvas.getContext('2d')!;
  rctx.fillStyle = '#525252';
  rctx.fillRect(0, 0, size, size);

  // Bump: subtle micro-weave + panel seam bevels
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bctx = bumpCanvas.getContext('2d')!;
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, size, size);

  const cell = 8;
  for (let y = 0; y < size; y += cell) {
    for (let x = 0; x < size; x += cell) {
      const diag = ((x / cell) + (y / cell)) % 2 === 0;
      actx.fillStyle = diag ? '#3d485c' : '#262e3d';
      actx.fillRect(x, y, cell - 1, cell - 1);
      actx.fillStyle = diag ? '#4c5970' : '#2e3748';
      actx.fillRect(x + 1, y + 1, cell - 3, 2);

      rctx.fillStyle = diag ? '#3a3a3a' : '#686868';
      rctx.fillRect(x, y, cell, cell);

      bctx.fillStyle = diag ? '#a4a4a4' : '#5e5e5e';
      bctx.fillRect(x, y, cell - 1, cell - 1);
    }
  }

  // Subtle metallic panel seam lines
  actx.strokeStyle = '#1b2230';
  actx.lineWidth = 2;
  actx.strokeRect(2, 2, size - 4, size - 4);
  actx.beginPath();
  actx.moveTo(0, size * 0.5);
  actx.lineTo(size, size * 0.5);
  actx.stroke();

  bctx.strokeStyle = '#242424';
  bctx.lineWidth = 3;
  bctx.strokeRect(2, 2, size - 4, size - 4);

  const setup = (canvas: HTMLCanvasElement, isSRGB: boolean): THREE.CanvasTexture => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(3, 3);
    if (isSRGB) tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  };

  return {
    albedo: setup(albedoCanvas, true),
    roughness: setup(roughCanvas, false),
    bump: setup(bumpCanvas, false),
  };
}

export function setGunshipEnvMap(envMap: THREE.Texture): void {
  const res = getSharedResources();
  res.armorMat.envMap = envMap;
  res.armorMat.needsUpdate = true;
  res.armorDarkMat.envMap = envMap;
  res.armorDarkMat.needsUpdate = true;
  res.frameMetalMat.envMap = envMap;
  res.frameMetalMat.needsUpdate = true;
  res.gunMetalMat.envMap = envMap;
  res.gunMetalMat.needsUpdate = true;
  res.lensCyanMat.envMap = envMap;
  res.lensCyanMat.needsUpdate = true;
  res.lensDeepMat.envMap = envMap;
  res.lensDeepMat.needsUpdate = true;
}

function getSharedResources(): GunshipSharedResources {
  if (cachedResources) return cachedResources;

  const { albedo, roughness, bump } = createCarbonTextures();

  // Primary sleek dark gunmetal / carbon-fiber armor with crisp metallic reflections
  const armorMat = new THREE.MeshPhysicalMaterial({
    color: 0x6f7f9c,
    map: albedo,
    roughnessMap: roughness,
    bumpMap: bump,
    bumpScale: 0.02,
    metalness: 0.84,
    roughness: 0.24,
    clearcoat: 0.65,
    clearcoatRoughness: 0.16,
    envMapIntensity: 2.35,
  });

  // Slightly darker inner hull & lower chassis plating
  const armorDarkMat = new THREE.MeshPhysicalMaterial({
    color: 0x4b5870,
    map: albedo,
    roughnessMap: roughness,
    bumpMap: bump,
    bumpScale: 0.016,
    metalness: 0.8,
    roughness: 0.3,
    clearcoat: 0.45,
    clearcoatRoughness: 0.22,
    envMapIntensity: 2.0,
  });

  // Brushed titanium / gunmetal mechanical struts, bevel trim, and hydraulic tubes
  const frameMetalMat = new THREE.MeshStandardMaterial({
    color: 0x8698b8,
    metalness: 0.88,
    roughness: 0.22,
    envMapIntensity: 2.2,
  });

  // Heavy autocannon receiver & barrel steel
  const gunMetalMat = new THREE.MeshStandardMaterial({
    color: 0x64748f,
    metalness: 0.86,
    roughness: 0.24,
    envMapIntensity: 2.1,
  });

  // Recessed intake grilles
  const intakeVentMat = new THREE.MeshStandardMaterial({
    color: 0x151b26,
    metalness: 0.55,
    roughness: 0.55,
  });

  const cyanNeonMat = new THREE.MeshBasicMaterial({ color: 0x26f2ff });
  const violetNeonMat = new THREE.MeshBasicMaterial({ color: 0xc26bff });
  const redTipMat = new THREE.MeshBasicMaterial({ color: 0xff3b5c });

  const lensCyanMat = new THREE.MeshPhysicalMaterial({
    color: 0x4df0ff,
    emissive: 0x00d4ff,
    emissiveIntensity: 1.65,
    metalness: 0.2,
    roughness: 0.06,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
  });

  const lensDeepMat = new THREE.MeshPhysicalMaterial({
    color: 0x6b7cff,
    emissive: 0x384cff,
    emissiveIntensity: 1.1,
    metalness: 0.3,
    roughness: 0.1,
    clearcoat: 1.0,
  });

  const lensRimMat = new THREE.MeshBasicMaterial({ color: 0x8cfaff });

  const flameOuterMat = new THREE.MeshBasicMaterial({
    color: 0x1ce8ff,
    transparent: true,
    opacity: 0.78,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const flameInnerMat = new THREE.MeshBasicMaterial({
    color: 0xe6ffff,
    transparent: true,
    opacity: 0.95,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  // Subtle cool silver-blue edge highlight so dark beveled seams stay readable in deep space
  const edgeHighlightMat = new THREE.LineBasicMaterial({
    color: 0x9ad8ff,
    transparent: true,
    opacity: 0.32,
  });

  cachedResources = {
    carbonAlbedo: albedo,
    carbonRoughness: roughness,
    carbonBump: bump,
    armorMat,
    armorDarkMat,
    frameMetalMat,
    gunMetalMat,
    intakeVentMat,
    cyanNeonMat,
    violetNeonMat,
    redTipMat,
    lensCyanMat,
    lensDeepMat,
    lensRimMat,
    flameOuterMat,
    flameInnerMat,
    edgeHighlightMat,
  };
  return cachedResources;
}

/**
 * Helper to create a beveled extruded plate along Z (extruded along local Z, centered).
 */
function makeBeveledHull(
  points: Array<[number, number]>,
  depth: number,
  bevelThickness = 0.05,
  bevelSize = 0.04,
): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) {
    shape.lineTo(points[i][0], points[i][1]);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness,
    bevelSize,
    bevelSegments: 2,
    steps: 1,
  });
  geo.translate(0, 0, -depth * 0.5);
  geo.computeVertexNormals();
  return geo;
}

function addCrispBevelEdges(mesh: THREE.Mesh, edgeMat: THREE.LineBasicMaterial, threshold = 34): void {
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  const edges = new THREE.EdgesGeometry(mesh.geometry, threshold);
  const lines = new THREE.LineSegments(edges, edgeMat);
  mesh.add(lines);
}

/**
 * Builds a procedural 3D dark carbon-fiber VTOL gunship facing +Z (toward the player).
 * Grounded so its lowest point sits around y = 0, centered on X and Z.
 */
export function createGunshipModel(): THREE.Group {
  const res = getSharedResources();
  const root = new THREE.Group();
  root.name = 'procedural_gunship';

  // Inner assembly lifted so the gunship's fuselage & underslung autocannon clear y=0 cleanly
  const body = new THREE.Group();
  body.position.set(0, 0.72, 0);
  root.add(body);

  // =========================================================================
  // 1. CENTRAL ARMORED FUSELAGE (beveled faceted stealth hull)
  // =========================================================================
  // Core hexagonal hull cross-section extruded front-to-back
  const mainHullGeo = makeBeveledHull(
    [
      [-0.56, 0.36],
      [0.56, 0.36],
      [0.82, 0.06],
      [0.64, -0.32],
      [-0.64, -0.32],
      [-0.82, 0.06],
    ],
    2.25,
    0.09,
    0.07,
  );
  const mainHull = new THREE.Mesh(mainHullGeo, res.armorMat);
  addCrispBevelEdges(mainHull, res.edgeHighlightMat, 38);
  body.add(mainHull);

  // Sloped upper dorsal armored carapace (angled top plate tapering toward the nose)
  const dorsalGeo = makeBeveledHull(
    [
      [-0.42, 0.12],
      [0.42, 0.12],
      [0.56, -0.06],
      [-0.56, -0.06],
    ],
    1.72,
    0.06,
    0.05,
  );
  const dorsalPlate = new THREE.Mesh(dorsalGeo, res.armorMat);
  dorsalPlate.position.set(0, 0.44, -0.08);
  dorsalPlate.rotation.x = 0.09; // slopes slightly forward toward nose
  addCrispBevelEdges(dorsalPlate, res.edgeHighlightMat, 36);
  body.add(dorsalPlate);

  // Sloped armored nose brow (angles downward over the optical sensor bay)
  const noseBrowGeo = makeBeveledHull(
    [
      [-0.4, 0.14],
      [0.4, 0.14],
      [0.52, -0.14],
      [-0.52, -0.14],
    ],
    0.72,
    0.05,
    0.04,
  );
  const noseBrow = new THREE.Mesh(noseBrowGeo, res.armorMat);
  noseBrow.position.set(0, 0.24, 1.06);
  noseBrow.rotation.x = 0.36;
  addCrispBevelEdges(noseBrow, res.edgeHighlightMat, 36);
  body.add(noseBrow);

  // Rear dorsal engine deck & heat-sink louvers
  const rearDeck = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.22, 0.78), res.armorDarkMat);
  rearDeck.position.set(0, 0.34, -1.12);
  rearDeck.rotation.x = -0.14;
  addCrispBevelEdges(rearDeck, res.edgeHighlightMat, 36);
  body.add(rearDeck);

  for (let i = 0; i < 4; i++) {
    const louver = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.04, 0.08), res.intakeVentMat);
    louver.position.set(0, 0.46 - i * 0.015, -0.92 - i * 0.15);
    body.add(louver);
  }

  // Underbelly armored keel
  const keel = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.22, 1.75), res.armorDarkMat);
  keel.position.set(0, -0.34, -0.05);
  body.add(keel);

  // Symmetrical upper flank air intakes, hydraulic shoulder cables, and cheek intake vents
  for (const side of [-1, 1]) {
    // Upper dorsal shoulder intake scoop
    const scoop = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.22, 0.56), res.armorDarkMat);
    scoop.position.set(side * 0.56, 0.34, -0.22);
    scoop.rotation.z = -side * 0.22;
    addCrispBevelEdges(scoop, res.edgeHighlightMat, 36);
    body.add(scoop);

    const scoopVent = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.14, 0.06), res.intakeVentMat);
    scoopVent.position.set(side * 0.56, 0.34, 0.06);
    body.add(scoopVent);

    // Armored hydraulic conduit / cable along upper shoulder
    const tubeCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.48, 0.32, 0.75),
      new THREE.Vector3(side * 0.6, 0.37, 0.35),
      new THREE.Vector3(side * 0.58, 0.36, -0.08),
    ]);
    const tube = new THREE.Mesh(new THREE.TubeGeometry(tubeCurve, 10, 0.038, 6, false), res.frameMetalMat);
    body.add(tube);

    // Front cheek intake housing flanking the sensor bay
    const cheek = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.34, 0.44), res.armorMat);
    cheek.position.set(side * 0.58, -0.02, 1.06);
    cheek.rotation.y = side * 0.24;
    addCrispBevelEdges(cheek, res.edgeHighlightMat, 36);
    body.add(cheek);

    const cheekGrille = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.22, 0.06), res.intakeVentMat);
    cheekGrille.position.set(side * 0.61, -0.02, 1.27);
    cheekGrille.rotation.y = side * 0.24;
    body.add(cheekGrille);

    // Glowing cyan + violet neon trim wrapping cheek intake
    const cheekCyan = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.032, 0.04), res.cyanNeonMat);
    cheekCyan.position.set(side * 0.6, 0.14, 1.27);
    cheekCyan.rotation.y = side * 0.24;
    body.add(cheekCyan);

    const cheekViolet = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.28, 0.04), res.violetNeonMat);
    cheekViolet.position.set(side * 0.76, -0.01, 1.23);
    cheekViolet.rotation.y = side * 0.24;
    body.add(cheekViolet);

    // Dorsal hull seam neon strips (cyan forward, violet mid-aft)
    const seamCyan = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.032, 0.72), res.cyanNeonMat);
    seamCyan.position.set(side * 0.48, 0.43, 0.52);
    seamCyan.rotation.x = 0.16;
    body.add(seamCyan);

    const seamViolet = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.03, 0.62), res.violetNeonMat);
    seamViolet.position.set(side * 0.65, 0.26, -0.62);
    seamViolet.rotation.z = -side * 0.3;
    body.add(seamViolet);
  }

  // Transverse glowing cyan brow accent across top armor seam
  const browTrim = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.034, 0.045), res.cyanNeonMat);
  browTrim.position.set(0, 0.46, 0.74);
  body.add(browTrim);

  // =========================================================================
  // 2. FRONT NOSE MULTI-LENS OPTICAL SENSOR CLUSTER
  // =========================================================================
  const sensorBay = new THREE.Group();
  sensorBay.position.set(0, -0.02, 1.26);
  body.add(sensorBay);

  const bayHousing = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.48, 0.22), res.intakeVentMat);
  sensorBay.add(bayHousing);

  // Primary large optical lens (upper-left-center)
  const mainBezel = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.175, 0.14, 16), res.frameMetalMat);
  mainBezel.rotation.x = Math.PI / 2;
  mainBezel.position.set(-0.06, 0.06, 0.08);
  sensorBay.add(mainBezel);

  const mainLensGlass = new THREE.Mesh(new THREE.SphereGeometry(0.125, 14, 10), res.lensCyanMat);
  mainLensGlass.scale.set(1, 1, 0.45);
  mainLensGlass.position.set(-0.06, 0.06, 0.14);
  sensorBay.add(mainLensGlass);

  const mainLensRing = new THREE.Mesh(new THREE.TorusGeometry(0.132, 0.016, 8, 20), res.lensRimMat);
  mainLensRing.position.set(-0.06, 0.06, 0.155);
  sensorBay.add(mainLensRing);

  // Bright secondary cyan sensor (right of main lens)
  const secBezel = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.072, 0.12, 12), res.frameMetalMat);
  secBezel.rotation.x = Math.PI / 2;
  secBezel.position.set(0.16, 0.09, 0.07);
  sensorBay.add(secBezel);

  const secLens = new THREE.Mesh(new THREE.SphereGeometry(0.048, 10, 8), res.cyanNeonMat);
  secLens.position.set(0.16, 0.09, 0.13);
  sensorBay.add(secLens);

  // Lower secondary camera lens
  const lowBezel = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.115, 0.12, 14), res.frameMetalMat);
  lowBezel.rotation.x = Math.PI / 2;
  lowBezel.position.set(-0.02, -0.15, 0.07);
  sensorBay.add(lowBezel);

  const lowLens = new THREE.Mesh(new THREE.SphereGeometry(0.082, 12, 8), res.lensDeepMat);
  lowLens.scale.set(1, 1, 0.45);
  lowLens.position.set(-0.02, -0.15, 0.125);
  sensorBay.add(lowLens);

  // Micro violet targeting diode
  const microOptic = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 8), res.violetNeonMat);
  microOptic.position.set(0.14, -0.07, 0.12);
  sensorBay.add(microOptic);

  // =========================================================================
  // 3. UNDERSLUNG HEAVY AUTOCANNON
  // =========================================================================
  const gunGroup = new THREE.Group();
  gunGroup.position.set(0, -0.46, 0.72);
  body.add(gunGroup);

  // Articulated turret mount yoke
  const yoke = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.24, 0.36), res.frameMetalMat);
  yoke.position.set(0, 0.12, -0.12);
  gunGroup.add(yoke);

  // Main angular receiver shroud
  const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.2, 0.92), res.gunMetalMat);
  receiver.position.set(0, -0.04, 0.24);
  addCrispBevelEdges(receiver, res.edgeHighlightMat, 36);
  gunGroup.add(receiver);

  // Top picatinny/cooling rail & glowing cyan rail accents
  const topRail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.055, 0.72), res.armorDarkMat);
  topRail.position.set(0, 0.08, 0.32);
  gunGroup.add(topRail);

  for (const side of [-1, 1]) {
    const gunGlow = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.026, 0.48), res.cyanNeonMat);
    gunGlow.position.set(side * 0.115, -0.02, 0.44);
    gunGroup.add(gunGlow);
  }

  // Heavy cylindrical main barrel
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.06, 0.72, 12), res.frameMetalMat);
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, -0.01, 0.96);
  gunGroup.add(barrel);

  // Under-barrel gas tube
  const gasTube = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.036, 0.56, 10), res.armorDarkMat);
  gasTube.rotation.x = Math.PI / 2;
  gasTube.position.set(0, -0.1, 0.76);
  gunGroup.add(gasTube);

  // Ported muzzle brake
  const muzzleBrake = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.064, 0.2, 12), res.gunMetalMat);
  muzzleBrake.rotation.x = Math.PI / 2;
  muzzleBrake.position.set(0, -0.01, 1.34);
  gunGroup.add(muzzleBrake);

  // Dynamic muzzle flash mesh (hidden until firing)
  const muzzleFlash = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.24, 0),
    new THREE.MeshBasicMaterial({
      color: 0x7df9ff,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  muzzleFlash.name = 'muzzle_flash';
  muzzleFlash.position.set(0, -0.01, 1.5);
  muzzleFlash.scale.set(0.8, 0.8, 1.8);
  muzzleFlash.visible = false;
  gunGroup.add(muzzleFlash);

  // =========================================================================
  // 4. FOUR THRUSTER PODS (2 FRONT WING-MOUNTED + 2 REAR ANGLED)
  // =========================================================================
  const createThrusterNozzle = (scale = 1.0): THREE.Group => {
    const nozzleGroup = new THREE.Group();

    const bell = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18 * scale, 0.23 * scale, 0.24 * scale, 14),
      res.frameMetalMat,
    );
    nozzleGroup.add(bell);

    // Glowing cyan collar ring around thruster bell
    const ledRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.215 * scale, 0.024 * scale, 8, 18),
      res.cyanNeonMat,
    );
    ledRing.rotation.x = Math.PI / 2;
    ledRing.position.y = -0.06 * scale;
    nozzleGroup.add(ledRing);

    // Multi-layered plasma exhaust flame cone pointing downward (-Y)
    const flameOuter = new THREE.Mesh(
      new THREE.ConeGeometry(0.19 * scale, 0.92 * scale, 10, 1, true),
      res.flameOuterMat,
    );
    flameOuter.name = 'thruster_flame';
    flameOuter.rotation.x = Math.PI; // tip points -Y
    flameOuter.position.y = -0.56 * scale;
    nozzleGroup.add(flameOuter);

    const flameInner = new THREE.Mesh(
      new THREE.ConeGeometry(0.1 * scale, 0.56 * scale, 8),
      res.flameInnerMat,
    );
    flameInner.rotation.x = Math.PI;
    flameInner.position.y = -0.38 * scale;
    flameOuter.add(flameInner);

    return nozzleGroup;
  };

  for (const side of [-1, 1]) {
    // --- A. FRONT WING-MOUNTED THRUSTER POD + SWEPT WINGLET ---
    const frontPodGroup = new THREE.Group();
    frontPodGroup.position.set(side * 1.18, 0.02, 0.16);
    body.add(frontPodGroup);

    // Armored wing root bridge connecting fuselage to front pod
    const wingRoot = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.2, 0.72), res.armorMat);
    wingRoot.position.set(-side * 0.34, 0.04, -0.06);
    wingRoot.rotation.z = -side * 0.12;
    addCrispBevelEdges(wingRoot, res.edgeHighlightMat, 36);
    frontPodGroup.add(wingRoot);

    // Glowing cyan trim on wing root shoulder
    const rootGlow = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.028, 0.04), res.cyanNeonMat);
    rootGlow.position.set(-side * 0.32, 0.15, 0.24);
    frontPodGroup.add(rootGlow);

    // Chunky beveled front intake nacelle housing
    const frontNacelleGeo = makeBeveledHull(
      [
        [-0.22, 0.18],
        [0.22, 0.18],
        [0.26, -0.14],
        [-0.26, -0.14],
      ],
      0.86,
      0.05,
      0.04,
    );
    const frontNacelle = new THREE.Mesh(frontNacelleGeo, res.armorMat);
    addCrispBevelEdges(frontNacelle, res.edgeHighlightMat, 36);
    frontPodGroup.add(frontNacelle);

    // Front recessed intake grille
    const frontIntake = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.2, 0.06), res.intakeVentMat);
    frontIntake.position.set(0, 0.0, 0.46);
    frontPodGroup.add(frontIntake);

    // Neon trim on front nacelle top/side
    const podCyan = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.028, 0.04), res.cyanNeonMat);
    podCyan.position.set(0, 0.22, -0.32);
    frontPodGroup.add(podCyan);

    const podViolet = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.18, 0.04), res.violetNeonMat);
    podViolet.position.set(side * 0.24, -0.02, 0.4);
    frontPodGroup.add(podViolet);

    // Stubby swept-back outer winglet
    const wingShape = new THREE.Shape();
    wingShape.moveTo(0, 0.26);
    wingShape.lineTo(side * 0.88, -0.16);
    wingShape.lineTo(side * 0.78, -0.36);
    wingShape.lineTo(0, -0.24);
    wingShape.closePath();

    const wingGeo = new THREE.ExtrudeGeometry(wingShape, {
      depth: 0.07,
      bevelEnabled: true,
      bevelThickness: 0.015,
      bevelSize: 0.015,
      bevelSegments: 1,
    });
    wingGeo.rotateX(Math.PI / 2);
    const winglet = new THREE.Mesh(wingGeo, res.armorMat);
    winglet.position.set(side * 0.22, 0.06, -0.04);
    winglet.rotation.z = -side * 0.14; // subtle anhedral droop
    addCrispBevelEdges(winglet, res.edgeHighlightMat, 36);
    frontPodGroup.add(winglet);

    // Glowing cyan/violet leading-edge trim along swept winglet
    const wingTrim = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.028, 0.036), res.cyanNeonMat);
    wingTrim.position.set(side * 0.6, 0.02, 0.02);
    wingTrim.rotation.y = side * 0.44;
    wingTrim.rotation.z = -side * 0.14;
    frontPodGroup.add(wingTrim);

    const wingTip = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.035, 0.12), res.redTipMat);
    wingTip.position.set(side * 1.03, -0.05, -0.24);
    frontPodGroup.add(wingTip);

    // Downward/slightly-aft vectored VTOL thruster nozzle beneath front pod
    const frontNozzle = createThrusterNozzle(1.0);
    frontNozzle.position.set(0, -0.26, -0.04);
    frontNozzle.rotation.x = 0.24; // vectored slightly aft
    frontPodGroup.add(frontNozzle);

    // --- B. REAR ANGLED THRUSTER POD ---
    const rearPodGroup = new THREE.Group();
    rearPodGroup.position.set(side * 1.04, 0.22, -1.06);
    rearPodGroup.rotation.z = -side * 0.26; // angled outward
    rearPodGroup.rotation.y = -side * 0.14;
    body.add(rearPodGroup);

    // Mechanical strut arm attaching rear pod to fuselage
    const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 0.56, 8), res.frameMetalMat);
    strut.rotation.z = Math.PI / 2;
    strut.position.set(-side * 0.34, -0.04, 0.12);
    rearPodGroup.add(strut);

    // Sleek angled rear thruster pod cowling
    const rearCowlingGeo = makeBeveledHull(
      [
        [-0.21, 0.2],
        [0.21, 0.2],
        [0.25, -0.15],
        [-0.25, -0.15],
      ],
      0.96,
      0.05,
      0.04,
    );
    const rearCowling = new THREE.Mesh(rearCowlingGeo, res.armorMat);
    addCrispBevelEdges(rearCowling, res.edgeHighlightMat, 36);
    rearPodGroup.add(rearCowling);

    // Glowing cyan & violet trim strips along rear pod bevels
    const rearCyan = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.03, 0.04), res.cyanNeonMat);
    rearCyan.position.set(0, 0.22, -0.44);
    rearPodGroup.add(rearCyan);

    const rearViolet = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 0.62), res.violetNeonMat);
    rearViolet.position.set(side * 0.24, 0.06, -0.14);
    rearPodGroup.add(rearViolet);

    // Rear-downward vectored thruster nozzle with plasma flame
    const rearNozzle = createThrusterNozzle(0.95);
    rearNozzle.position.set(0, -0.16, -0.34);
    rearNozzle.rotation.x = 0.68; // angled strongly aft & down for forward thrust!
    rearPodGroup.add(rearNozzle);
  }

  // Merge ~45+ static hull/wing/sensor/cannon meshes & 14 bevel LineSegments by material -> ~4.5x fewer draw calls per gunship!
  mergeStaticMeshesByMaterial(body, {
    keepNames: new Set(['thruster_flame', 'muzzle_flash', 'ventral_core', 'charge_indicator']),
  });

  // Normalize scale so base gunship fits calibrated ~2.1m wingspan combat scale
  root.scale.setScalar(0.68);
  return root;
}

interface GunshipRippleUniforms {
  uRippleOrigin: { value: THREE.Vector3 };
  uRippleScale: { value: number };
  uRippleDir: { value: THREE.Vector3 };
  uRippleCenter: { value: THREE.Vector3 };
  uRippleMode: { value: number };
  uRippleProgress: { value: number };
  uRippleIntensity: { value: number };
  uRippleTime: { value: number };
}

function patchHullMaterialWithRipple(
  baseMat: THREE.MeshPhysicalMaterial,
  uniforms: GunshipRippleUniforms,
  cacheKey: string,
): THREE.MeshPhysicalMaterial {
  const mat = baseMat.clone();
  mat.customProgramCacheKey = () => cacheKey;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uRippleOrigin = uniforms.uRippleOrigin;
    shader.uniforms.uRippleScale = uniforms.uRippleScale;
    shader.uniforms.uRippleDir = uniforms.uRippleDir;
    shader.uniforms.uRippleCenter = uniforms.uRippleCenter;
    shader.uniforms.uRippleMode = uniforms.uRippleMode;
    shader.uniforms.uRippleProgress = uniforms.uRippleProgress;
    shader.uniforms.uRippleIntensity = uniforms.uRippleIntensity;
    shader.uniforms.uRippleTime = uniforms.uRippleTime;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vRippleWorldPos;
        varying vec3 vRippleWorldNormal;`,
      )
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
        vec4 rippleWorldPos = modelMatrix * vec4( transformed, 1.0 );
        vRippleWorldPos = rippleWorldPos.xyz;
        vRippleWorldNormal = normalize( mat3( modelMatrix ) * objectNormal );`,
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform vec3 uRippleOrigin;
        uniform float uRippleScale;
        uniform vec3 uRippleDir;
        uniform vec3 uRippleCenter;
        uniform float uRippleMode;
        uniform float uRippleProgress;
        uniform float uRippleIntensity;
        uniform float uRippleTime;
        varying vec3 vRippleWorldPos;
        varying vec3 vRippleWorldNormal;`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        vec3 baseN = normalize( vRippleWorldNormal );
        vec3 baseV = normalize( cameraPosition - vRippleWorldPos );
        float baseFresnel = pow( clamp( 1.0 - abs( dot( baseN, baseV ) ), 0.0, 1.0 ), 3.5 ) * 0.35;
        totalEmissiveRadiance += vec3( 0.42, 0.85, 1.0 ) * baseFresnel;
        if ( uRippleIntensity > 0.001 ) {
          vec3 hullPos = ( vRippleWorldPos - uRippleOrigin ) / max( uRippleScale, 0.001 ) - vec3( 0.0, 0.78, 0.0 );
          float sPlanar = dot( hullPos, normalize( uRippleDir ) ) * 0.23 + 0.5;
          float sRadial = length( hullPos - uRippleCenter ) * 0.28;
          float s = mix( sPlanar, sRadial, uRippleMode );

          float wavePos = mix( -0.22, 1.28, uRippleProgress );
          float dPrimary = s - wavePos;
          float dEcho = s - ( wavePos - 0.16 );

          float primaryWave = exp( -pow( dPrimary / 0.034, 2.0 ) );
          float echoWave = exp( -pow( dEcho / 0.022, 2.0 ) ) * 0.48;
          float shimmer = 0.88 + 0.12 * sin( s * 52.0 - uRippleTime * 24.0 );

          float fresnel = pow( 1.0 - abs( dot( baseN, baseV ) ), 2.5 );

          float env = uRippleIntensity * smoothstep( 0.0, 0.08, uRippleProgress ) * ( 1.0 - smoothstep( 0.88, 1.0, uRippleProgress ) );
          float waveSum = ( primaryWave + echoWave ) * shimmer;
          float rimBoost = fresnel * ( 0.22 + 0.72 * waveSum );

          vec3 neonWhite = vec3( 1.38, 1.46, 1.58 );
          vec3 rimTint = vec3( 1.15, 1.32, 1.55 );
          totalEmissiveRadiance += ( neonWhite * waveSum + rimTint * rimBoost * 0.28 ) * env;
        }`,
      );
  };
  return mat;
}

/**
 * Clones the gunship's hull armor materials with a shared-program neon white
 * ripple shader and randomized per-instance wave timing, axis, and mode.
 */
export function attachGunshipHullRipple(group: THREE.Group): GunshipRippleController {
  const res = getSharedResources();
  const uniforms: GunshipRippleUniforms = {
    uRippleOrigin: { value: group.position.clone() },
    uRippleScale: { value: Math.max(group.scale.x, 0.001) },
    uRippleDir: { value: new THREE.Vector3(0, 0, 1) },
    uRippleCenter: { value: new THREE.Vector3(0, 0, 0) },
    uRippleMode: { value: 0 },
    uRippleProgress: { value: 0 },
    uRippleIntensity: { value: 0 },
    uRippleTime: { value: 0 },
  };

  const clonedArmorMat = patchHullMaterialWithRipple(res.armorMat, uniforms, 'gunship-hull-ripple-armor-v2');
  const clonedArmorDarkMat = patchHullMaterialWithRipple(res.armorDarkMat, uniforms, 'gunship-hull-ripple-dark-v2');

  group.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      const mesh = child as THREE.Mesh;
      if (mesh.material === res.armorMat) {
        mesh.material = clonedArmorMat;
      } else if (mesh.material === res.armorDarkMat) {
        mesh.material = clonedArmorDarkMat;
      }
    }
  });

  const randomizeWave = (): void => {
    if (Math.random() < 0.38) {
      uniforms.uRippleMode.value = 1.0;
      uniforms.uRippleCenter.value.set(
        (Math.random() - 0.5) * 2.2,
        (Math.random() - 0.5) * 0.6,
        (Math.random() - 0.5) * 1.6,
      );
    } else {
      uniforms.uRippleMode.value = 0.0;
      const angle = Math.random() * Math.PI * 2;
      const pitch = (Math.random() - 0.5) * 0.7;
      uniforms.uRippleDir.value
        .set(Math.cos(angle), pitch, Math.sin(angle))
        .normalize();
    }
  };

  let active = Math.random() < 0.68;
  let duration = 0.76 + Math.random() * 0.36;
  let progress = active ? Math.random() * 0.65 : 0;
  let waitTimer = active ? 0 : 0.14 + Math.random() * 0.58;
  randomizeWave();

  if (active) {
    uniforms.uRippleProgress.value = progress;
    uniforms.uRippleIntensity.value = 1.0;
  }

  return {
    update(dt: number, elapsed: number, targetGroup: THREE.Group): void {
      uniforms.uRippleOrigin.value.copy(targetGroup.position);
      uniforms.uRippleScale.value = Math.max(targetGroup.scale.x, 0.001);
      uniforms.uRippleTime.value = elapsed;

      if (active) {
        progress += dt / duration;
        if (progress >= 1.0) {
          active = false;
          progress = 0;
          uniforms.uRippleProgress.value = 0;
          uniforms.uRippleIntensity.value = 0;
          waitTimer = 0.24 + Math.random() * 0.54;
        } else {
          uniforms.uRippleProgress.value = progress;
          uniforms.uRippleIntensity.value = 1.0;
        }
      } else {
        waitTimer -= dt;
        if (waitTimer <= 0) {
          active = true;
          progress = 0;
          duration = 0.76 + Math.random() * 0.38;
          randomizeWave();
          uniforms.uRippleProgress.value = 0;
          uniforms.uRippleIntensity.value = 1.0;
        } else {
          uniforms.uRippleIntensity.value = 0;
        }
      }
    },
    dispose(): void {
      clonedArmorMat.dispose();
      clonedArmorDarkMat.dispose();
    },
  };
}

/**
 * Extracts per-instance animatable parts from a cloned gunship model.
 */
export function extractGunshipParts(group: THREE.Group): {
  thrusterFlames: THREE.Mesh[];
  muzzleFlash: THREE.Mesh | null;
  ventralCore: THREE.Mesh | null;
  chargeIndicators: THREE.Mesh[];
  hullRipple: GunshipRippleController;
} {
  const thrusterFlames: THREE.Mesh[] = [];
  const chargeIndicators: THREE.Mesh[] = [];
  let muzzleFlash: THREE.Mesh | null = null;
  let ventralCore: THREE.Mesh | null = null;
  group.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      const m = child as THREE.Mesh;
      if (m.name === 'thruster_flame') {
        thrusterFlames.push(m);
      } else if (m.name === 'muzzle_flash') {
        muzzleFlash = m;
      } else if (m.name === 'ventral_core') {
        m.material = (m.material as THREE.Material).clone();
        ventralCore = m;
      } else if (m.name === 'charge_indicator') {
        m.material = (m.material as THREE.Material).clone();
        chargeIndicators.push(m);
      }
    }
  });
  const hullRipple = attachGunshipHullRipple(group);
  return { thrusterFlames, muzzleFlash, ventralCore, chargeIndicators, hullRipple };
}
