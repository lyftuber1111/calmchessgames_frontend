import * as THREE from 'three';

export type ModularEnemyArchetype =
  | 'vanguard_rusher'
  | 'aegis_bastion'
  | 'prism_splitter'
  | 'siphon_wraith'
  | 'artillery_mortar_cruiser';

export interface ModularEnemyRig {
  archetype: ModularEnemyArchetype;
  group: THREE.Group;
  coreMesh: THREE.Mesh;
  coreMat: THREE.MeshBasicMaterial;
  thrusterFlames: THREE.Mesh[];
  // Aegis Bastion rotating see-through magenta shield wings
  shieldPivot?: THREE.Group;
  shieldWings?: THREE.Mesh[];
  // Prism Splitter outer shell plates
  shellPlates?: THREE.Mesh[];
  // Siphon Wraith phase-blink wireframe ghost & violet tether beam
  phaseGhost?: THREE.Group;
  tetherBeam?: THREE.Mesh;
  // Artillery Mortar Cruiser downward orbital plasma bays
  mortarBays?: THREE.Mesh[];
}

// Shared PBR / HDR materials modeled directly from the 5 approved FLUX.2 enemy PNGs
const obsidianArmorMat = new THREE.MeshStandardMaterial({
  color: 0x181f2e,
  metalness: 0.88,
  roughness: 0.26,
  emissive: 0x070d18,
  emissiveIntensity: 0.35,
});

const gunmetalPlateMat = new THREE.MeshStandardMaterial({
  color: 0x263147,
  metalness: 0.84,
  roughness: 0.3,
});

const violetObsidianMat = new THREE.MeshStandardMaterial({
  color: 0x2e184d,
  metalness: 0.82,
  roughness: 0.24,
  emissive: 0x1a0836,
  emissiveIntensity: 0.45,
});

const cyanThrusterMat = new THREE.MeshBasicMaterial({
  color: new THREE.Color(0x00f0ff).multiplyScalar(1.65),
  toneMapped: false,
  transparent: true,
  opacity: 0.92,
});

const blueEdgeMat = new THREE.LineBasicMaterial({
  color: 0x38bdf8,
  transparent: true,
  opacity: 0.78,
});

const cyanWireframeMat = new THREE.LineBasicMaterial({
  color: 0x00f5ff,
  transparent: true,
  opacity: 0.88,
});

const magentaShieldMat = new THREE.MeshBasicMaterial({
  color: new THREE.Color(0xff2ad4).multiplyScalar(1.45),
  toneMapped: false,
  transparent: true,
  opacity: 0.46,
  side: THREE.DoubleSide,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
});

const violetBeamMat = new THREE.MeshBasicMaterial({
  color: new THREE.Color(0xc048ff).multiplyScalar(1.75),
  toneMapped: false,
  transparent: true,
  opacity: 0.88,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
});

const yellowMortarMat = new THREE.MeshBasicMaterial({
  color: new THREE.Color(0xffc81f).multiplyScalar(1.75),
  toneMapped: false,
});

function addEdgeHighlight(mesh: THREE.Mesh, mat: THREE.LineBasicMaterial = blueEdgeMat): void {
  const edges = new THREE.EdgesGeometry(mesh.geometry, 26);
  mesh.add(new THREE.LineSegments(edges, mat));
}

function buildThrusterPod(x: number, y: number, z: number, radius = 0.26, colorHex = 0x00f0ff): { pod: THREE.Group; flame: THREE.Mesh } {
  const pod = new THREE.Group();
  pod.position.set(x, y, z);
  const housing = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.9, radius * 1.15, radius * 2.2, 6).rotateX(Math.PI / 2),
    gunmetalPlateMat,
  );
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(radius * 0.92, radius * 0.14, 6, 12),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(colorHex).multiplyScalar(1.5), toneMapped: false }),
  );
  ring.position.z = -radius * 1.05;
  const flame = new THREE.Mesh(
    new THREE.ConeGeometry(radius * 0.78, radius * 2.8, 6).rotateX(-Math.PI / 2),
    colorHex === 0x00f0ff
      ? cyanThrusterMat
      : new THREE.MeshBasicMaterial({
          color: new THREE.Color(colorHex).multiplyScalar(1.65),
          toneMapped: false,
          transparent: true,
          opacity: 0.88,
        }),
  );
  flame.position.z = -radius * 2.2;
  pod.add(housing, ring, flame);
  return { pod, flame };
}

/**
 * Procedural Modular Enemy Kitbasher:
 * Assembles distinct 6-archetype combat silhouettes from faceted chassis cores,
 * angled wing fins, glowing thruster pods, and weapon emitters modeled directly
 * from the 5 approved FLUX.2 reference PNGs.
 */
export function buildModularEnemyKitbash(archetype: ModularEnemyArchetype): ModularEnemyRig {
  const group = new THREE.Group();
  const thrusterFlames: THREE.Mesh[] = [];

  if (archetype === 'vanguard_rusher') {
    // Modeled from vanguard_rusher_0.png: heavy dark obsidian forward carapace with metallic blue seams,
    // glowing cyan side thruster pods, and bright amber-gold neon underside reactor core.
    const carapaceGeo = new THREE.BoxGeometry(2.15, 0.92, 3.05);
    const carapace = new THREE.Mesh(carapaceGeo, obsidianArmorMat);
    carapace.position.set(0, 0.28, 0.2);
    addEdgeHighlight(carapace, blueEdgeMat);
    group.add(carapace);

    // Sloped armored brow hood (invulnerable forward shield shell)
    const browGeo = new THREE.ConeGeometry(1.38, 1.85, 4);
    browGeo.rotateX(Math.PI / 2);
    browGeo.rotateZ(Math.PI / 4);
    const brow = new THREE.Mesh(browGeo, gunmetalPlateMat);
    brow.scale.set(1.25, 0.56, 1.0);
    brow.position.set(0, 0.34, 1.65);
    addEdgeHighlight(brow, blueEdgeMat);
    group.add(brow);

    // Angled side armor stabilizers
    for (const s of [-1, 1]) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.72, 1.85), gunmetalPlateMat);
      fin.position.set(s * 1.32, 0.08, -0.35);
      fin.rotation.z = s * -0.24;
      addEdgeHighlight(fin, blueEdgeMat);
      group.add(fin);

      const t = buildThrusterPod(s * 1.15, 0.16, -1.25, 0.32, 0x00f0ff);
      group.add(t.pod);
      thrusterFlames.push(t.flame);
    }

    // Bright amber-gold neon underside core (exposed when tilting backward -18°)
    const coreMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0xffb41f).multiplyScalar(1.9),
      toneMapped: false,
    });
    const coreMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.72, 0.42, 8), coreMat);
    coreMesh.position.set(0, -0.28, 0.42);
    const coreRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.72, 0.09, 6, 16),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffd426).multiplyScalar(1.7), toneMapped: false }),
    );
    coreRing.rotation.x = Math.PI / 2;
    coreMesh.add(coreRing);
    group.add(coreMesh);

    return { archetype, group, coreMesh, coreMat, thrusterFlames };
  }

  if (archetype === 'aegis_bastion') {
    // Modeled from aegis_bastion_0.png: heavy hexagonal armored cruiser flanked by
    // 2 rotating, see-through magenta hexagonal energy shield wings + glowing amber core & cyan flank trims.
    const hullGeo = new THREE.CylinderGeometry(1.48, 1.62, 2.8, 6);
    hullGeo.rotateX(Math.PI / 2);
    const hull = new THREE.Mesh(hullGeo, obsidianArmorMat);
    addEdgeHighlight(hull, blueEdgeMat);
    group.add(hull);

    // Glowing cyan flank weak-point vents
    for (const s of [-1, 1]) {
      const flankStrip = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.75, 1.65), cyanThrusterMat);
      flankStrip.position.set(s * 1.48, 0, 0.1);
      group.add(flankStrip);

      const t = buildThrusterPod(s * 0.72, -0.1, -1.55, 0.28, 0x00f0ff);
      group.add(t.pod);
      thrusterFlames.push(t.flame);
    }

    // Glowing warm amber central emitter core
    const coreMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0xffa61a).multiplyScalar(1.85),
      toneMapped: false,
    });
    const coreMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.75, 0.35, 8).rotateX(Math.PI / 2), coreMat);
    coreMesh.position.set(0, 0, 1.42);
    group.add(coreMesh);

    // 2 rotating translucent magenta hexagonal energy shield wings on left & right sides
    const shieldPivot = new THREE.Group();
    const shieldWings: THREE.Mesh[] = [];
    const wingGeo = new THREE.CircleGeometry(2.05, 6);
    const wingEdgeGeo = new THREE.EdgesGeometry(wingGeo);
    const wingEdgeMat = new THREE.LineBasicMaterial({ color: 0xff66f0 });

    for (const s of [-1, 1]) {
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 1.35, 6).rotateZ(Math.PI / 2), gunmetalPlateMat);
      arm.position.set(s * 2.0, 0, 0.15);
      shieldPivot.add(arm);

      const wing = new THREE.Mesh(wingGeo, magentaShieldMat.clone());
      wing.position.set(s * 2.85, 0, 0.45);
      wing.rotation.y = s * -0.45;
      wing.add(new THREE.LineSegments(wingEdgeGeo, wingEdgeMat));
      shieldPivot.add(wing);
      shieldWings.push(wing);
    }
    group.add(shieldPivot);

    return { archetype, group, coreMesh, coreMat, thrusterFlames, shieldPivot, shieldWings };
  }

  if (archetype === 'prism_splitter') {
    // Modeled from prism_splitter_0.png: faceted 8-sided diamond octahedron built from dark prism armor
    // plates with cyan seams and a pulsing warm amber glowing core visible on its center faces.
    const coreMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0xff9b19).multiplyScalar(2.0),
      toneMapped: false,
    });
    const coreMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.88, 1), coreMat);
    group.add(coreMesh);

    const shellPlates: THREE.Mesh[] = [];
    const plateGeo = new THREE.ConeGeometry(1.12, 1.25, 3);
    const dirs: Array<[number, number, number]> = [
      [1, 1, 1],
      [-1, 1, 1],
      [1, -1, 1],
      [-1, -1, 1],
      [1, 1, -1],
      [-1, 1, -1],
      [1, -1, -1],
      [-1, -1, -1],
    ];
    for (const [dx, dy, dz] of dirs) {
      const plate = new THREE.Mesh(plateGeo, obsidianArmorMat);
      const v = new THREE.Vector3(dx, dy, dz).normalize();
      plate.position.copy(v).multiplyScalar(1.12);
      plate.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v);
      addEdgeHighlight(plate, cyanWireframeMat);
      group.add(plate);
      shellPlates.push(plate);
    }

    return { archetype, group, coreMesh, coreMat, thrusterFlames, shellPlates };
  }

  if (archetype === 'siphon_wraith') {
    // Modeled from siphon_wraith_0.png: sleek violet-obsidian interceptor with swept angular wing fins,
    // cyan wireframe phase-blink trim, twin violet thrusters, and forward violet tether beam emitter.
    const noseGeo = new THREE.ConeGeometry(0.86, 3.8, 4);
    noseGeo.rotateX(Math.PI / 2);
    noseGeo.rotateZ(Math.PI / 4);
    const nose = new THREE.Mesh(noseGeo, violetObsidianMat);
    nose.scale.set(1.15, 0.54, 1.0);
    addEdgeHighlight(nose, cyanWireframeMat);
    group.add(nose);

    for (const s of [-1, 1]) {
      const wingGeo = new THREE.BoxGeometry(2.35, 0.14, 1.55);
      const wing = new THREE.Mesh(wingGeo, violetObsidianMat);
      wing.position.set(s * 1.45, 0.04, -0.55);
      wing.rotation.y = s * -0.46;
      wing.rotation.z = s * 0.12;
      addEdgeHighlight(wing, cyanWireframeMat);
      group.add(wing);

      const t = buildThrusterPod(s * 0.88, -0.02, -1.35, 0.28, 0xb84dff);
      group.add(t.pod);
      thrusterFlames.push(t.flame);
    }

    const coreMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0xd85cff).multiplyScalar(2.0),
      toneMapped: false,
    });
    const coreMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), coreMat);
    coreMesh.position.set(0, 0.08, 1.45);
    group.add(coreMesh);

    // Tethered violet siphon beam (scaled dynamically to connect Wraith -> Player)
    const beamGeo = new THREE.CylinderGeometry(0.11, 0.16, 1.0, 6);
    beamGeo.rotateX(Math.PI / 2);
    beamGeo.translate(0, 0, 0.5);
    const tetherBeam = new THREE.Mesh(beamGeo, violetBeamMat.clone());
    tetherBeam.visible = false;
    group.add(tetherBeam);

    // 0.35s Wireframe cyan phase-blink ghost
    const phaseGhost = new THREE.Group();
    const ghostGeo = new THREE.ConeGeometry(0.95, 3.8, 4);
    ghostGeo.rotateX(Math.PI / 2);
    ghostGeo.rotateZ(Math.PI / 4);
    const ghostWire = new THREE.LineSegments(new THREE.EdgesGeometry(ghostGeo), cyanWireframeMat.clone());
    ghostWire.scale.set(2.2, 0.65, 1.0);
    phaseGhost.add(ghostWire);
    phaseGhost.visible = false;

    return { archetype, group, coreMesh, coreMat, thrusterFlames, tetherBeam, phaseGhost };
  }

  // artillery_mortar_cruiser: Modeled from artillery_mortar_cruiser_0.png —
  // High-altitude hovering gunship (5m above highway) with swept obsidian X-wings,
  // glowing cyan hover thruster pods, and underside yellow-amber orbital mortar emitter bays.
  const bodyGeo = new THREE.BoxGeometry(2.35, 1.15, 3.4);
  const body = new THREE.Mesh(bodyGeo, obsidianArmorMat);
  addEdgeHighlight(body, blueEdgeMat);
  group.add(body);

  // Swept upper + lower V-wings
  for (const s of [-1, 1]) {
    const upperWing = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.16, 1.35), gunmetalPlateMat);
    upperWing.position.set(s * 2.1, 0.72, -0.35);
    upperWing.rotation.z = s * 0.42;
    upperWing.rotation.y = s * -0.22;
    addEdgeHighlight(upperWing, blueEdgeMat);
    group.add(upperWing);

    const lowerWing = new THREE.Mesh(new THREE.BoxGeometry(2.65, 0.14, 1.15), obsidianArmorMat);
    lowerWing.position.set(s * 1.9, -0.08, -0.25);
    lowerWing.rotation.z = s * -0.14;
    addEdgeHighlight(lowerWing, blueEdgeMat);
    group.add(lowerWing);

    const t = buildThrusterPod(s * 1.32, -0.38, -0.65, 0.36, 0x00f0ff);
    group.add(t.pod);
    thrusterFlames.push(t.flame);
  }

  // Forward telemetry cannon barrel
  const cannon = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 2.2, 8).rotateX(Math.PI / 2), gunmetalPlateMat);
  cannon.position.set(0, 0.1, 2.35);
  group.add(cannon);

  // Dual downward glowing yellow-amber orbital mortar bays
  const coreMat = yellowMortarMat.clone();
  const mortarBays: THREE.Mesh[] = [];
  for (const s of [-1, 1]) {
    const bay = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.56, 0.85, 8), coreMat);
    bay.position.set(s * 0.62, -0.82, 0.65);
    group.add(bay);
    mortarBays.push(bay);
  }
  const coreMesh = mortarBays[0];

  return { archetype, group, coreMesh, coreMat, thrusterFlames, mortarBays };
}

/**
 * Builds one of the 3 fast micro-shards spawned when grazing a Prism Splitter's outer shell.
 */
export function buildPrismMicroShard(): THREE.Mesh {
  const geo = new THREE.OctahedronGeometry(0.56, 0);
  const mat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    emissive: 0xff9e00,
    emissiveIntensity: 0.9,
    metalness: 0.85,
    roughness: 0.2,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo), cyanWireframeMat));
  return mesh;
}
