import * as THREE from 'three';

const bossObsidianMat = new THREE.MeshStandardMaterial({
  color: 0x161d2e,
  metalness: 0.88,
  roughness: 0.26,
  emissive: 0x060b16,
  emissiveIntensity: 0.32,
});

const bossTitaniumMat = new THREE.MeshStandardMaterial({
  color: 0x2a364d,
  metalness: 0.86,
  roughness: 0.28,
});

const rimCyanEdgeMat = new THREE.LineBasicMaterial({
  color: 0x5ceeff,
  transparent: true,
  opacity: 0.8,
});

const attackMagentaMat = new THREE.MeshBasicMaterial({
  color: new THREE.Color(0xff1e8e).multiplyScalar(1.8),
  toneMapped: false,
  transparent: true,
  opacity: 0.88,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
});

const weakAmberMat = new THREE.MeshBasicMaterial({
  color: new THREE.Color(0xff9e18).multiplyScalar(2.0),
  toneMapped: false,
});

function addRimEdges(mesh: THREE.Mesh, colorHex = 0x5ceeff): void {
  const mat = colorHex === 0x5ceeff ? rimCyanEdgeMat : new THREE.LineBasicMaterial({ color: colorHex, transparent: true, opacity: 0.85 });
  mesh.add(new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry, 26), mat));
}

export interface BossRimLightRig {
  group: THREE.Group;
  leftRim: THREE.SpotLight;
  rightRim: THREE.SpotLight;
  target: THREE.Object3D;
}

/**
 * Prompt e: Dedicated edge rim spotlights for monumental Sector Bosses (10-22m wide).
 */
export function buildBossRimLightRig(scene: THREE.Scene): BossRimLightRig {
  const group = new THREE.Group();
  const target = new THREE.Object3D();
  target.position.set(0, 4.5, -22);
  scene.add(target);

  const leftRim = new THREE.SpotLight(0x88f4ff, 6.5, 58, THREE.MathUtils.degToRad(36), 0.72, 1.1);
  leftRim.position.set(-14, 12, -12);
  leftRim.target = target;

  const rightRim = new THREE.SpotLight(0xff4da6, 5.5, 58, THREE.MathUtils.degToRad(36), 0.72, 1.1);
  rightRim.position.set(14, 11, -12);
  rightRim.target = target;

  group.add(leftRim, rightRim);
  scene.add(group);
  return { group, leftRim, rightRim, target };
}

export interface DreadnoughtMk1Rig {
  root: THREE.Group;
  leftBowPlate: THREE.Group;
  rightBowPlate: THREE.Group;
  centralCore: THREE.Mesh;
  sweepingLances: THREE.Mesh[];
  hullSlabs: Array<{ mesh: THREE.Mesh; vel: THREE.Vector3; rotVel: THREE.Vector3 }>;
  shattered: boolean;
}

/**
 * Prompt f (Sector 1): Dreadnought MK-I Assault Carrier (14m wide, 22m away, full 3-lane span).
 * Phase 1: +12° forward tilt, bow plates closed, left/right thermal wing ports + sweeping magenta lances.
 * Phase 2: Bow plates split apart, -15° tilt exposes central amber reactor core + launches Vanguard Rusher pair.
 * Phase 3: Enraged descent to 16m, low/overhead barrages, Rail Gun finisher shatters into tumbling hull slabs.
 */
export function buildDreadnoughtMk1Rig(): DreadnoughtMk1Rig {
  const root = new THREE.Group();

  // Main 14m-wide carrier superstructure
  const spine = new THREE.Mesh(new THREE.BoxGeometry(5.6, 2.8, 7.6), bossObsidianMat);
  spine.position.set(0, 4.6, 0);
  addRimEdges(spine, 0x5ceeff);
  root.add(spine);

  const bridge = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.6, 3.0), bossTitaniumMat);
  bridge.position.set(0, 6.6, -1.2);
  addRimEdges(bridge, 0x5ceeff);
  root.add(bridge);

  // Broad 14m armored wings spanning all 3 highway lanes (-7m .. +7m)
  for (const s of [-1, 1]) {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(4.8, 1.25, 4.4), bossTitaniumMat);
    wing.position.set(s * 4.9, 4.2, -0.3);
    wing.rotation.z = s * -0.08;
    addRimEdges(wing, 0x5ceeff);
    root.add(wing);

    // Hot magenta active attack wing emitters (functional directional glow!)
    const emitter = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.45, 1.6), attackMagentaMat);
    emitter.position.set(s * 6.6, 3.7, 1.5);
    root.add(emitter);
  }

  // Articulated Left & Right Armored Bow Plates that split open in Phase 2!
  const leftBowPlate = new THREE.Group();
  const lMesh = new THREE.Mesh(new THREE.BoxGeometry(3.1, 2.6, 2.2), bossObsidianMat);
  lMesh.position.set(-1.6, 4.5, 3.4);
  addRimEdges(lMesh, 0x38bdf8);
  leftBowPlate.add(lMesh);

  const rightBowPlate = new THREE.Group();
  const rMesh = new THREE.Mesh(new THREE.BoxGeometry(3.1, 2.6, 2.2), bossObsidianMat);
  rMesh.position.set(1.6, 4.5, 3.4);
  addRimEdges(rMesh, 0x38bdf8);
  rightBowPlate.add(rMesh);
  root.add(leftBowPlate, rightBowPlate);

  // Central glowing amber reactor core (exposed when bow plates split & hull tilts -15°!)
  const centralCore = new THREE.Mesh(new THREE.OctahedronGeometry(1.55, 1), weakAmberMat.clone());
  centralCore.position.set(0, 4.4, 2.45);
  centralCore.visible = false;
  root.add(centralCore);

  // Sweeping magenta lance beams
  const sweepingLances: THREE.Mesh[] = [];
  const lanceGeo = new THREE.CylinderGeometry(0.18, 0.24, 34, 8);
  lanceGeo.rotateX(Math.PI / 2);
  for (const s of [-1, 1]) {
    const beam = new THREE.Mesh(lanceGeo, attackMagentaMat.clone());
    beam.position.set(s * 6.2, 3.6, 17.5);
    beam.visible = false;
    root.add(beam);
    sweepingLances.push(beam);
  }

  // Pre-built tumbling hull slabs for Phase 3 Rail Gun finisher shatter
  const hullSlabs: Array<{ mesh: THREE.Mesh; vel: THREE.Vector3; rotVel: THREE.Vector3 }> = [];
  const slabGeo = new THREE.BoxGeometry(2.4, 0.55, 2.8);
  for (let i = 0; i < 8; i++) {
    const slab = new THREE.Mesh(slabGeo, i % 2 === 0 ? bossObsidianMat : bossTitaniumMat);
    addRimEdges(slab, 0xffaa18);
    slab.visible = false;
    root.add(slab);
    hullSlabs.push({
      mesh: slab,
      vel: new THREE.Vector3((i - 3.5) * 3.8, 3.5 + (i % 3) * 2.4, 4.5 + (i % 2) * 3.0),
      rotVel: new THREE.Vector3(2.8 + i * 0.4, 3.4 - i * 0.3, 2.1 + i * 0.2),
    });
  }

  return { root, leftBowPlate, rightBowPlate, centralCore, sweepingLances, hullSlabs, shattered: false };
}

export interface LeviathanSerpentRig {
  root: THREE.Group;
  segments: THREE.Group[];
  dorsalNodes: THREE.Mesh[];
  dorsalMats: THREE.MeshBasicMaterial[];
}

/**
 * Prompt f (Sector 2): Leviathan Rail-Serpent — 30-meter-long jointed procedural mechanical wyrm
 * made of 12 linked hexagonal armor segments that coils around highway tunnel arches,
 * opening glowing orange dorsal weak-point nodes sequentially along the inner side of its turns.
 */
export function buildLeviathanSerpentRig(): LeviathanSerpentRig {
  const root = new THREE.Group();
  const segments: THREE.Group[] = [];
  const dorsalNodes: THREE.Mesh[] = [];
  const dorsalMats: THREE.MeshBasicMaterial[] = [];

  const segGeo = new THREE.CylinderGeometry(1.55, 1.72, 2.45, 6);
  segGeo.rotateX(Math.PI / 2);

  for (let i = 0; i < 12; i++) {
    const segGroup = new THREE.Group();
    const scale = i === 0 ? 1.28 : 1.08 - i * 0.035;
    const armor = new THREE.Mesh(segGeo, i % 2 === 0 ? bossObsidianMat : bossTitaniumMat);
    armor.scale.setScalar(scale);
    addRimEdges(armor, i === 0 ? 0xff1e8e : 0x5ceeff);
    segGroup.add(armor);

    // Armored jaw mandibles on head segment 0
    if (i === 0) {
      for (const s of [-1, 1]) {
        const jaw = new THREE.Mesh(new THREE.ConeGeometry(0.48, 2.8, 4).rotateX(Math.PI / 2), bossTitaniumMat);
        jaw.position.set(s * 1.15, -0.1, 2.1);
        jaw.rotation.y = s * -0.22;
        addRimEdges(jaw, 0xff1e8e);
        segGroup.add(jaw);
      }
    }

    // Glowing orange dorsal weak-point node that opens sequentially on inner turns!
    const dMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0xff9412).multiplyScalar(1.9),
      toneMapped: false,
      transparent: true,
      opacity: 0.25,
    });
    const dorsal = new THREE.Mesh(new THREE.OctahedronGeometry(0.75 * scale, 0), dMat);
    dorsal.position.set(0, 1.55 * scale, 0);
    segGroup.add(dorsal);

    root.add(segGroup);
    segments.push(segGroup);
    dorsalNodes.push(dorsal);
    dorsalMats.push(dMat);
  }

  return { root, segments, dorsalNodes, dorsalMats };
}

export interface HyperionCitadelRig {
  root: THREE.Group;
  outerRing: THREE.Group;
  midRing: THREE.Group;
  shutters: THREE.Mesh[];
  outerLocks: THREE.Mesh[];
  coreMesh: THREE.Mesh;
  canyonWalls: THREE.Group;
  rotationHalted: boolean;
}

/**
 * Prompt g (Sector 4): Hyperion Citadel MK-2 Orbital Fortress —
 * Scaled up 3x to a massive 22-meter diameter multi-ring rotating procedural space citadel
 * directly over the horizon arches, with 5 concentric thermal ports behind shifting blast shutters,
 * outer ring locks that halt rotation, and a central canyon trench dive to hit the core before 60s!
 */
export function buildHyperionCitadelRig(): HyperionCitadelRig {
  const root = new THREE.Group();

  // Outer 22-meter diameter rotating fortress ring (radius 11m = 22m diameter!)
  const outerRing = new THREE.Group();
  outerRing.position.set(0, 8.2, 0);
  const outerTorus = new THREE.Mesh(new THREE.TorusGeometry(11.0, 1.15, 6, 18), bossObsidianMat);
  addRimEdges(outerTorus, 0x5ceeff);
  outerRing.add(outerTorus);

  // 4 outer ring locks + heavy radial fortress pylons
  const outerLocks: THREE.Mesh[] = [];
  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * Math.PI * 2;
    const pylon = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.8, 3.2), bossTitaniumMat);
    pylon.position.set(Math.cos(ang) * 11.0, Math.sin(ang) * 11.0, 0);
    pylon.rotation.z = ang;
    addRimEdges(pylon, 0x5ceeff);
    outerRing.add(pylon);
    if (i < 3) {
      const lock = new THREE.Mesh(new THREE.OctahedronGeometry(1.15, 0), weakAmberMat.clone());
      lock.position.set(Math.cos(ang) * 9.5, Math.sin(ang) * 9.5, 1.4);
      outerRing.add(lock);
      outerLocks.push(lock);
    }
  }
  root.add(outerRing);

  // Middle counter-rotating fortress ring with 5 shifting blast shutters
  const midRing = new THREE.Group();
  midRing.position.set(0, 8.2, 0.8);
  const midTorus = new THREE.Mesh(new THREE.TorusGeometry(6.8, 0.85, 6, 12), bossTitaniumMat);
  addRimEdges(midTorus, 0xff1e8e);
  midRing.add(midTorus);

  const shutters: THREE.Mesh[] = [];
  for (let i = 0; i < 5; i++) {
    const ang = (i / 5) * Math.PI * 2;
    const shutter = new THREE.Mesh(new THREE.BoxGeometry(2.3, 1.4, 0.9), bossObsidianMat);
    shutter.position.set(Math.cos(ang) * 6.8, Math.sin(ang) * 6.8, 1.1);
    shutter.rotation.z = ang;
    addRimEdges(shutter, 0xffaa18);
    midRing.add(shutter);
    shutters.push(shutter);
  }
  root.add(midRing);

  // Central canyon trench flanking walls leading into the glowing orbital cannon core!
  const canyonWalls = new THREE.Group();
  canyonWalls.position.set(0, 4.6, 2.2);
  for (const s of [-1, 1]) {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(1.8, 6.2, 7.5), bossObsidianMat);
    wall.position.set(s * 3.8, 0, 0);
    addRimEdges(wall, 0xff1e8e);
    canyonWalls.add(wall);
  }
  root.add(canyonWalls);

  const coreMesh = new THREE.Mesh(new THREE.IcosahedronGeometry(2.4, 1), weakAmberMat.clone());
  coreMesh.position.set(0, 7.4, -0.5);
  root.add(coreMesh);

  return { root, outerRing, midRing, shutters, outerLocks, coreMesh, canyonWalls, rotationHalted: false };
}

export type OmegaCombatForm = 'cube_fortress' | 'helix_spire' | 'star_core';

export interface SingularityOmegaRig {
  root: THREE.Group;
  facets: THREE.Mesh[];
  starCore: THREE.Mesh;
  pinchGridLasers: THREE.Mesh[];
  currentForm: OmegaCombatForm;
  formTimer: number;
}

/**
 * Prompt g (Sector 5 Final Boss): Singularity Core Omega —
 * Shape-shifting geometric Dyson polyhedron reconfiguring in real time between 3 forms:
 *   1) Cube Fortress projecting a pinch-laser grid
 *   2) Helix Spire triggering a gravity pull and highway spline tilt
 *   3) Exposed Star Core leading into an all-out Rail Gun & shield-deflect climax
 */
export function buildSingularityOmegaRig(): SingularityOmegaRig {
  const root = new THREE.Group();
  const facets: THREE.Mesh[] = [];
  const facetGeo = new THREE.BoxGeometry(2.3, 2.3, 2.3);

  for (let i = 0; i < 12; i++) {
    const m = new THREE.Mesh(facetGeo, i % 2 === 0 ? bossObsidianMat : bossTitaniumMat);
    addRimEdges(m, i % 3 === 0 ? 0xff1e8e : 0x5ceeff);
    m.position.set(0, 6.5, 0);
    root.add(m);
    facets.push(m);
  }

  const starCore = new THREE.Mesh(new THREE.IcosahedronGeometry(2.6, 1), weakAmberMat.clone());
  starCore.position.set(0, 6.5, 0);
  const starHalo = new THREE.Mesh(
    new THREE.TorusGeometry(4.2, 0.22, 6, 24),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(0x00f5ff).multiplyScalar(1.8), toneMapped: false }),
  );
  starCore.add(starHalo);
  root.add(starCore);

  // Cube Fortress pinch-laser grid beams
  const pinchGridLasers: THREE.Mesh[] = [];
  const hBeamGeo = new THREE.CylinderGeometry(0.14, 0.14, 24, 6).rotateZ(Math.PI / 2);
  for (let i = 0; i < 3; i++) {
    const beam = new THREE.Mesh(hBeamGeo, attackMagentaMat.clone());
    beam.position.set(0, 1.4 + i * 2.2, 9.5);
    beam.visible = false;
    root.add(beam);
    pinchGridLasers.push(beam);
  }

  return {
    root,
    facets,
    starCore,
    pinchGridLasers,
    currentForm: 'cube_fortress',
    formTimer: 7.5,
  };
}
