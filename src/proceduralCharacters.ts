import * as THREE from 'three';

export interface RailStriderRig {
  group: THREE.Group;
  side: -1 | 1;
  legs: THREE.Group[];
  beamMesh: THREE.Mesh;
  hp: number;
  maxHp: number;
  z: number;
  fireTimer: number;
  beamActiveTimer: number;
}

export interface TwinValkyriesBossRig {
  root: THREE.Group;
  leftShip: THREE.Group;
  rightShip: THREE.Group;
  tetherMesh: THREE.Mesh;
}

export interface AegisTankRig {
  group: THREE.Group;
  turretPivot: THREE.Group;
  floatingHexPlates: THREE.Mesh[];
  shieldArcMesh: THREE.Mesh;
  hp: number;
  maxHp: number;
  shieldCharges: number; // 3/3 Shield capacity
  targetZ: number;
  laneX: number;
  lateralDir: number;
  fireTimer: number;
  age: number;
}

export interface HeliosArtilleryRig {
  group: THREE.Group;
  turretPivot: THREE.Group;
  twinBarrels: THREE.Group;
  chargeGlowMat: THREE.MeshBasicMaterial;
  hp: number; // Fragile 2-hull glass cannon!
  maxHp: number;
  z: number;
  x: number;
  chargeTimer: number; // +40% faster Rail charge rate
  recoil: number;
  age: number;
}

const obsidianArmorMat = new THREE.MeshStandardMaterial({
  color: 0x182030,
  metalness: 0.85,
  roughness: 0.28,
  emissive: 0x070d18,
  emissiveIntensity: 0.28,
});

const gunmetalMat = new THREE.MeshStandardMaterial({
  color: 0x242e40,
  metalness: 0.86,
  roughness: 0.32,
});

const treadMat = new THREE.MeshStandardMaterial({
  color: 0x10141c,
  metalness: 0.72,
  roughness: 0.55,
});

const cyanTrimHdr = new THREE.MeshBasicMaterial({
  color: new THREE.Color(0x00f0ff).multiplyScalar(1.55),
  toneMapped: false,
});

const emeraldTrimHdr = new THREE.MeshBasicMaterial({
  color: new THREE.Color(0x00ffaa).multiplyScalar(1.55),
  toneMapped: false,
});

const solarAmberHdr = new THREE.MeshBasicMaterial({
  color: new THREE.Color(0xffaa00).multiplyScalar(1.6),
  toneMapped: false,
});

const iceRimHdr = new THREE.MeshBasicMaterial({
  color: new THREE.Color(0x72eaff).multiplyScalar(1.4),
  toneMapped: false,
});

const magentaBeamHdr = new THREE.MeshBasicMaterial({
  color: new THREE.Color(0xff1e7a).multiplyScalar(1.8),
  toneMapped: false,
  transparent: true,
  opacity: 0.9,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
});

/**
 * 1. Rail-Strider-Skimmer (modeled directly from rail_strider_skimmer_0.png):
 * Spider-blade drone latched onto left/right cyan guardrails tilted ±70°,
 * firing sweeping diagonal magenta laser beams across 2 lanes.
 */
export function buildRailStriderSkimmer(side: -1 | 1): RailStriderRig {
  const group = new THREE.Group();

  const hullGeo = new THREE.ConeGeometry(0.92, 2.7, 5);
  hullGeo.rotateX(Math.PI / 2);
  const hull = new THREE.Mesh(hullGeo, obsidianArmorMat);
  hull.add(new THREE.LineSegments(new THREE.EdgesGeometry(hullGeo), new THREE.LineBasicMaterial({ color: 0x00f0ff, transparent: true, opacity: 0.72 })));
  group.add(hull);

  const tail = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.56, 1.0), gunmetalMat);
  tail.position.set(0, 0.08, -1.05);
  const tailTrim = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.07, 0.7), cyanTrimHdr);
  tailTrim.position.set(0, 0.29, 0);
  tail.add(tailTrim);
  group.add(tail);

  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.23, 1.3, 6).rotateX(Math.PI / 2), gunmetalMat);
  barrel.position.set(0, -0.04, 1.3);
  const barrelGlow = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.13, 1.0), magentaBeamHdr);
  barrelGlow.position.set(0, 0.04, 0.05);
  barrel.add(barrelGlow);
  group.add(barrel);

  const legs: THREE.Group[] = [];
  const legPositions: Array<[number, number, number]> = [
    [-0.72, -0.08, 0.52],
    [0.72, -0.08, 0.52],
    [-0.78, -0.08, -0.62],
    [0.78, -0.08, -0.62],
  ];
  for (const [lx, ly, lz] of legPositions) {
    const legPivot = new THREE.Group();
    legPivot.position.set(lx, ly, lz);
    const s = Math.sign(lx);
    const upper = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.14, 0.17), gunmetalMat);
    upper.position.set(s * 0.4, 0.1, 0);
    upper.rotation.z = s * 0.35;
    const blade = new THREE.Mesh(new THREE.ConeGeometry(0.13, 1.15, 4), obsidianArmorMat);
    blade.position.set(s * 0.8, -0.42, 0);
    blade.rotation.z = s * -0.25;
    const trim = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.05, 0.05), cyanTrimHdr);
    trim.position.set(s * 0.38, 0.18, 0.08);
    legPivot.add(upper, blade, trim);
    group.add(legPivot);
    legs.push(legPivot);
  }

  const beamGeo = new THREE.CylinderGeometry(0.13, 0.17, 13.5, 8);
  beamGeo.rotateZ(Math.PI / 2);
  const beamMesh = new THREE.Mesh(beamGeo, magentaBeamHdr.clone());
  beamMesh.position.set(-side * 6.8, 0.1, 2.0);
  beamMesh.rotation.y = side * 0.3;
  beamMesh.visible = false;
  group.add(beamMesh);

  group.rotation.z = side * THREE.MathUtils.degToRad(70);

  return {
    group,
    side,
    legs,
    beamMesh,
    hp: 6,
    maxHp: 6,
    z: -48,
    fireTimer: 1.35,
    beamActiveTimer: 0,
  };
}

/**
 * 2. OBSIDIAN TWIN-VALKYRIES (modeled directly from obsidian_twin_valkyries_0.png):
 * Sector 3 Boss — mirrored swept-wing obsidian fighters with ice-blue leading edges,
 * amber intakes, twin vertical tail fins, and crackling hot-magenta tether.
 * Strictly framed inside 1920x1080 bounds with zero edge/ground/sky clipping.
 */
export function buildObsidianTwinValkyriesBoss(): TwinValkyriesBossRig {
  const root = new THREE.Group();

  const buildValkyrie = (side: -1 | 1): THREE.Group => {
    const g = new THREE.Group();

    const fuseGeo = new THREE.ConeGeometry(1.25, 4.8, 5);
    fuseGeo.rotateX(Math.PI / 2);
    const fuse = new THREE.Mesh(fuseGeo, obsidianArmorMat);
    fuse.scale.set(1.15, 0.56, 1.0);
    fuse.add(new THREE.LineSegments(new THREE.EdgesGeometry(fuseGeo), new THREE.LineBasicMaterial({ color: 0x72eaff, transparent: true, opacity: 0.65 })));
    g.add(fuse);

    for (const wSide of [-1, 1]) {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.15, 1.7), gunmetalMat);
      wing.position.set(wSide * 1.8, 0.0, -0.32);
      wing.rotation.y = wSide * -0.32;
      wing.rotation.z = wSide * -0.06;
      const trim = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.05, 0.08), iceRimHdr);
      trim.position.set(0, 0.08, 0.8);
      wing.add(trim);
      g.add(wing);

      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.11, 1.25, 1.0), obsidianArmorMat);
      fin.position.set(wSide * 0.88, 0.66, -1.5);
      fin.rotation.z = wSide * -0.36;
      const finTip = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.22, 0.16), iceRimHdr);
      finTip.position.set(0, 0.58, 0);
      fin.add(finTip);
      g.add(fin);

      const intake = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.24, 0.6), solarAmberHdr);
      intake.position.set(wSide * 0.66, 0.38, -0.32);
      g.add(intake);
    }

    const emitter = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.22, 1.55, 6).rotateX(Math.PI / 2), gunmetalMat);
    emitter.position.set(-side * 2.8, -0.08, 0.72);
    const tipGlow = new THREE.Mesh(new THREE.OctahedronGeometry(0.3, 0), magentaBeamHdr);
    tipGlow.position.set(0, 0, 0.78);
    emitter.add(tipGlow);
    g.add(emitter);

    return g;
  };

  const leftShip = buildValkyrie(-1);
  const rightShip = buildValkyrie(1);
  leftShip.position.set(-6.0, 3.3, 0);
  rightShip.position.set(6.0, 3.3, 0);
  root.add(leftShip, rightShip);

  const tetherGeo = new THREE.CylinderGeometry(0.2, 0.2, 1, 8);
  tetherGeo.rotateZ(Math.PI / 2);
  const tetherMesh = new THREE.Mesh(tetherGeo, magentaBeamHdr.clone());
  const core = new THREE.Mesh(
    new THREE.CylinderGeometry(0.08, 0.08, 1, 6).rotateZ(Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffffff).multiplyScalar(2.0), toneMapped: false }),
  );
  tetherMesh.add(core);
  root.add(tetherMesh);

  return { root, leftShip, rightShip, tetherMesh };
}

/**
 * 3. AEGIS-04 — Vanguard Heavy Tank (GROUND TANK VEHICLE, modeled directly from vanguard_heavy_tank_0.png):
 * Heavy tracked armored ground tank vehicle resting cleanly on y = 0 (zero ground clipping!),
 * sloped gunmetal-obsidian hull with heavy side fender pauldrons, emerald-cyan (#00FFAA) rim trims,
 * armored turret with main cannon + dual emerald-cyan shield emitters, and 6 floating hexagonal dorsal shield plates.
 * Stats & feel: 3/3 Shield capacity, wider Shield Deflect reflection arc, slower lateral speed.
 */
export function buildAegis04GroundTank(): AegisTankRig {
  const group = new THREE.Group();

  // Dual heavy armored treads resting strictly at y = 0.02..0.78 (zero ground clipping)
  for (const side of [-1, 1]) {
    const tread = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.76, 4.4), treadMat);
    tread.position.set(side * 1.52, 0.4, 0);
    group.add(tread);

    // Broad armored side fender skirts / shoulder pauldrons with emerald-cyan (#00FFAA) rim strips
    const fender = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.72, 4.55), gunmetalMat);
    fender.position.set(side * 1.58, 0.92, 0);
    const rimFront = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.54, 0.14), emeraldTrimHdr);
    rimFront.position.set(side * 0.42, -0.02, 2.24);
    const rimSide = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 3.6), emeraldTrimHdr);
    rimSide.position.set(side * 0.45, 0.24, 0);
    fender.add(rimFront, rimSide);
    group.add(fender);
  }

  // Sloped lower & upper armored chassis hull
  const hull = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.88, 4.2), obsidianArmorMat);
  hull.position.set(0, 0.95, 0);
  const glacis = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.42, 1.55), gunmetalMat);
  glacis.position.set(0, 1.12, 1.85);
  glacis.rotation.x = 0.34;
  for (const side of [-1, 1]) {
    const hullStripe = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.08, 1.25), emeraldTrimHdr);
    hullStripe.position.set(side * 0.92, 1.42, 1.3);
    group.add(hullStripe);
  }
  group.add(hull, glacis);

  // Armored Turret + Main Cannon + Dual Emerald-Cyan Forward Shield Emitters + 6 Floating Hex Dorsal Plates
  const turretPivot = new THREE.Group();
  turretPivot.position.set(0, 1.55, -0.15);

  const turretGeo = new THREE.CylinderGeometry(1.15, 1.48, 0.85, 6);
  const turretBody = new THREE.Mesh(turretGeo, gunmetalMat);
  turretBody.position.y = 0.32;
  turretBody.add(new THREE.LineSegments(new THREE.EdgesGeometry(turretGeo), new THREE.LineBasicMaterial({ color: 0x00ffaa, transparent: true, opacity: 0.55 })));
  turretPivot.add(turretBody);

  // Main heavy rail/cannon barrel pointing +Z toward player
  const mainBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 3.1, 8).rotateX(Math.PI / 2), obsidianArmorMat);
  mainBarrel.position.set(0, 0.36, 2.2);
  const muzzleBrake = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.38, 0.55), gunmetalMat);
  muzzleBrake.position.set(0, 0.36, 3.65);
  turretPivot.add(mainBarrel, muzzleBrake);

  // Dual emerald-cyan forward shield emitter prongs flanking main cannon
  for (const side of [-1, 1]) {
    const emitter = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 1.45), gunmetalMat);
    emitter.position.set(side * 0.65, 0.36, 1.55);
    const glow = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 1.2), emeraldTrimHdr);
    glow.position.set(0, 0, 0.14);
    emitter.add(glow);
    turretPivot.add(emitter);
  }

  // 6 Floating Hexagonal Dorsal Armor Plates hovering above the rear turret deck
  const floatingHexPlates: THREE.Mesh[] = [];
  const hexGeo = new THREE.CylinderGeometry(0.5, 0.5, 0.12, 6);
  hexGeo.rotateX(Math.PI / 2);
  const plateOffsets: Array<[number, number, number]> = [
    [-1.45, 1.22, -0.4],
    [-0.85, 1.65, -0.78],
    [0.0, 1.8, -0.95],
    [0.85, 1.65, -0.78],
    [1.45, 1.22, -0.4],
    [0.0, 1.3, -1.2],
  ];
  for (const [px, py, pz] of plateOffsets) {
    const plate = new THREE.Mesh(hexGeo, obsidianArmorMat);
    plate.position.set(px, py, pz);
    plate.rotation.y = -px * 0.28;
    plate.rotation.x = -0.25;
    plate.add(new THREE.LineSegments(new THREE.EdgesGeometry(hexGeo), new THREE.LineBasicMaterial({ color: 0x00ffaa })));
    turretPivot.add(plate);
    floatingHexPlates.push(plate);
  }

  // Wide emerald-cyan Shield Deflect reflection arc (3/3 Shield capacity)
  const shieldArcMesh = new THREE.Mesh(
    new THREE.RingGeometry(1.9, 2.35, 6, 1, -Math.PI * 0.38, Math.PI * 0.76),
    new THREE.MeshBasicMaterial({
      color: new THREE.Color(0x00ffaa).multiplyScalar(1.35),
      toneMapped: false,
      transparent: true,
      opacity: 0.45,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  shieldArcMesh.position.set(0, 0.45, 2.35);
  turretPivot.add(shieldArcMesh);

  group.add(turretPivot);

  return {
    group,
    turretPivot,
    floatingHexPlates,
    shieldArcMesh,
    hp: 9,
    maxHp: 9,
    shieldCharges: 3, // 3/3 Shield capacity
    targetZ: -17.5,
    laneX: 0,
    lateralDir: 1,
    fireTimer: 1.7,
    age: 0,
  };
}

/**
 * 4. HELIOS-09_glass_cannon — Rail Lancer Glass Cannon (STATIONARY ARTILLERY PIECE, modeled directly from helios_09_glass_cannon_0.png):
 * Fixed heavy ground-mounted rail-cannon artillery emplacement on a bolted circular armored base pedestal
 * resting cleanly at y = 0 (zero ground clipping!), featuring split twin parallel railgun barrels,
 * solar-amber (#FFAA00) barrel conduits/trims, and glowing cyan (#00F0FF) breech cooling vents.
 * Stats & feel: +40% faster Rail Gun charge rate, twin-beam overdrive mode, fragile 2 Hull durability.
 */
export function buildHelios09ArtilleryPiece(): HeliosArtilleryRig {
  const group = new THREE.Group();

  // Bolted circular armored ground pedestal base resting strictly at y = 0.02 (zero ground clipping!)
  const baseLower = new THREE.Mesh(new THREE.CylinderGeometry(1.85, 2.15, 0.48, 10), gunmetalMat);
  baseLower.position.y = 0.26;
  const baseUpper = new THREE.Mesh(new THREE.CylinderGeometry(1.32, 1.65, 0.42, 8), obsidianArmorMat);
  baseUpper.position.y = 0.68;
  group.add(baseLower, baseUpper);

  // Heavy anchor clamps around the circular base
  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * Math.PI * 2;
    const clamp = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.44, 0.52), obsidianArmorMat);
    clamp.position.set(Math.cos(ang) * 1.92, 0.24, Math.sin(ang) * 1.92);
    clamp.rotation.y = -ang;
    group.add(clamp);
  }

  // Articulated artillery elevation mount & swiveling turret housing
  const turretPivot = new THREE.Group();
  turretPivot.position.set(0, 1.05, 0);

  for (const side of [-1, 1]) {
    const strut = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.15, 0.9), gunmetalMat);
    strut.position.set(side * 0.68, 0.55, -0.1);
    strut.rotation.x = 0.25;
    turretPivot.add(strut);
  }

  const housing = new THREE.Mesh(new THREE.BoxGeometry(1.55, 1.15, 2.3), obsidianArmorMat);
  housing.position.set(0, 1.28, -0.35);
  turretPivot.add(housing);

  // Glowing cyan (#00F0FF) breech & rear cooling vents
  for (const side of [-1, 1]) {
    const sideVent = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.52, 0.85), cyanTrimHdr);
    sideVent.position.set(side * 0.8, 1.28, -0.15);
    const rearVent = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.46, 0.72), cyanTrimHdr);
    rearVent.position.set(side * 0.72, 1.22, -1.25);
    const amberCheek = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.62, 0.14), solarAmberHdr);
    amberCheek.position.set(side * 0.82, 1.32, 0.76);
    turretPivot.add(sideVent, rearVent, amberCheek);
  }
  const topVent = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.1, 0.75), cyanTrimHdr);
  topVent.position.set(0, 1.88, -0.55);
  turretPivot.add(topVent);

  // Split twin parallel railgun barrels with glowing solar-amber (#FFAA00) conduits & cyan breech coils
  const twinBarrels = new THREE.Group();
  twinBarrels.position.set(0, 1.38, 0.75);
  const chargeGlowMat = solarAmberHdr.clone();

  for (const yOff of [-0.3, 0.3]) {
    const barrel = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.26, 3.2), gunmetalMat);
    barrel.position.set(0, yOff, 1.55);
    const amberStrip = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.08, 2.2), chargeGlowMat);
    amberStrip.position.set(0, yOff, 1.85);
    const cyanCoil = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.58, 8).rotateX(Math.PI / 2), cyanTrimHdr);
    cyanCoil.position.set(0, yOff, 0.52);
    twinBarrels.add(barrel, amberStrip, cyanCoil);
  }
  turretPivot.add(twinBarrels);
  group.add(turretPivot);

  return {
    group,
    turretPivot,
    twinBarrels,
    chargeGlowMat,
    hp: 2, // Fragile 2 Hull segments (glass cannon!)
    maxHp: 2,
    z: -32,
    x: 0,
    chargeTimer: 1.5, // +40% faster charge rate -> fires twin-beam overdrive bursts!
    recoil: 0,
    age: 0,
  };
}
