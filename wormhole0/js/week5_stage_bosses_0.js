/**
 * Wormhole XR — Week 5 Prompt e (Sleek Machined Rebuild from Final Approved GLBs):
 * Monumental Multi-Phase Stage Bosses (18 to 30 meters wide) for Stages 1-4 and Stage 6.
 * Sculpted with beveled ExtrudeGeometry hulls/blades/wings, LatheGeometry nacelles/keels,
 * brushed-titanium PBR panel bump maps, lightweight PointLight edge rim lights (zero excess SpotLights),
 * smooth physical forward (armored attack) / backward (weak-point exposed) hull tilts, and
 * destructible glowing amber subsystems.
 *
 * Modeled directly from the final approved GLBs in week_5_wormhole_approved_0/:
 *  - Stage 1: WARP GATE WARDEN              (warp_gate_warden_model_desktop_1.glb — 18m, 2 phases)
 *  - Stage 2: EVENT HORIZON LEVIATHAN       (event_horizon_leviathan_model_desktop_2.glb + solar_lance_pods_desktop_2.glb — 26m, 3 phases)
 *  - Stage 3: SINGULARITY CORE ARCHITECT    (singularity_core_architect_model_desktop_1.glb — 22m, 3 phases)
 *  - Stage 4: QUANTUM OMEGA DREADNOUGHT     (quantum_omega_dreadnought_model_desktop_1.glb — 30m, 3 phases)
 *  - Stage 6: NEBULA OUTPOST DREAD-CITADEL  (nebula_outpost_dread_citadel_model_desktop_2.glb — 28m, 3 phases, non-pointy + sculpted lower emerald keel)
 *
 * Honors both user gameplay constraints:
 *  - Positioned within <= 10,000 km weapon range (20.6 units <= 23.81 units)
 *  - Increments stageRequiredKills while active so the wormhole stays locked until the boss is destroyed
 *
 * Calm Chess Games / Wormhole XR (C) 2026
 */

import * as THREE from 'three';
import { normalizeToSceneScale } from './scene_scale_helper_0.js';

export const STAGE_BOSS_DEFS = [
  { id: 'warp_gate_warden',             stage: 1, name: 'WARP GATE WARDEN',             phases: 2, width: 18, targetMaxMeters: 14.0, rim: 0x00f5d4, accent: '#00f5d4', hpPerSub: 4 },
  { id: 'event_horizon_leviathan',      stage: 2, name: 'EVENT HORIZON LEVIATHAN',      phases: 3, width: 26, targetMaxMeters: 16.5, rim: 0xff9436, accent: '#ff9436', hpPerSub: 5 },
  { id: 'singularity_core_architect',   stage: 3, name: 'SINGULARITY CORE ARCHITECT',   phases: 3, width: 22, targetMaxMeters: 15.0, rim: 0xb86bff, accent: '#b86bff', hpPerSub: 5 },
  { id: 'quantum_omega_dreadnought',    stage: 4, name: 'QUANTUM OMEGA DREADNOUGHT',    phases: 3, width: 30, targetMaxMeters: 18.0, rim: 0x38e0ff, accent: '#ff42a6', hpPerSub: 6 },
  { id: 'nebula_outpost_dread_citadel', stage: 6, name: 'NEBULA OUTPOST DREAD-CITADEL', phases: 3, width: 28, targetMaxMeters: 17.0, rim: 0x22ff88, accent: '#22ff88', hpPerSub: 6 }
];

const BOSS_ANCHOR_DIST = 23.0; // <= 23.81 units (10,000 km) for clean heroic framing of 18-30m bosses
const ARMORED_SEC = 3.2;
const EXPOSED_SEC = 4.0;
const PITCH_ARMORED = 0.28;    // Physical forward hull tilt = armored attack stance
const PITCH_EXPOSED = -0.32;   // Physical backward hull tilt = exposed weak-point window

/* ---------------------------------------------------------------- shared sculpted PBR helpers */

let bossBumpTex = null;
function getBossBumpTexture() {
  if (bossBumpTex || typeof document === 'undefined') return bossBumpTex;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = '#303030';
  ctx.lineWidth = 3;
  for (let i = 32; i < 256; i += 64) {
    ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(256, i); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, 256); ctx.stroke();
  }
  ctx.strokeStyle = '#bcbcbc';
  ctx.lineWidth = 1;
  for (let i = 35; i < 256; i += 64) {
    ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(256, i); ctx.stroke();
  }
  bossBumpTex = new THREE.CanvasTexture(c);
  bossBumpTex.wrapS = THREE.RepeatWrapping;
  bossBumpTex.wrapT = THREE.RepeatWrapping;
  bossBumpTex.repeat.set(3, 3);
  return bossBumpTex;
}

function makeBossMaterials() {
  const bump = getBossBumpTexture();
  return {
    hull: new THREE.MeshStandardMaterial({ color: 0x252c38, metalness: 0.88, roughness: 0.30, bumpMap: bump, bumpScale: 0.04 }),
    plate: new THREE.MeshStandardMaterial({ color: 0x394354, metalness: 0.84, roughness: 0.32, bumpMap: bump, bumpScale: 0.03 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x131822, metalness: 0.92, roughness: 0.26 }),
    bronze: new THREE.MeshStandardMaterial({ color: 0x8f6646, metalness: 0.90, roughness: 0.28, bumpMap: bump, bumpScale: 0.03 }),
    citadelTeal: new THREE.MeshStandardMaterial({ color: 0x274044, metalness: 0.86, roughness: 0.32, bumpMap: bump, bumpScale: 0.035 }),
    violetArmor: new THREE.MeshStandardMaterial({ color: 0x4b2a88, metalness: 0.64, roughness: 0.28, flatShading: true }),
    violetDeep: new THREE.MeshStandardMaterial({ color: 0x26144c, metalness: 0.78, roughness: 0.34, flatShading: true }),
    gold: new THREE.MeshStandardMaterial({ color: 0xc99432, metalness: 0.95, roughness: 0.24 }),
    amber: new THREE.MeshStandardMaterial({ color: 0xffa61a, emissive: 0xff8c00, emissiveIntensity: 2.1, metalness: 0.25, roughness: 0.2 })
  };
}

function glowMat(color, intensity = 1.8) {
  return new THREE.MeshStandardMaterial({
    color, emissive: color, emissiveIntensity: intensity, metalness: 0.2, roughness: 0.22
  });
}

function extrudeBevel(pts2D, depth, bevel = 0.22, rotX = 0) {
  const sh = new THREE.Shape();
  sh.moveTo(pts2D[0][0], pts2D[0][1]);
  for (let i = 1; i < pts2D.length; i++) sh.lineTo(pts2D[i][0], pts2D[i][1]);
  sh.closePath();
  const g = new THREE.ExtrudeGeometry(sh, {
    depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, steps: 1
  });
  g.translate(0, 0, -depth * 0.5);
  if (rotX) g.rotateX(rotX);
  g.computeVertexNormals();
  return g;
}

function latheZ(rzPairs, segs = 20) {
  const pts = rzPairs.map(([r, z]) => new THREE.Vector2(Math.max(0.01, r), z));
  const g = new THREE.LatheGeometry(pts, segs);
  g.rotateX(Math.PI * 0.5);
  g.computeVertexNormals();
  return g;
}

/** Destructible glowing amber subsystem with sleek beveled split-visor louvers & concentric gold collar */
function addAmberSubsystem(ctx, parent, x, y, z, radius, phase, label) {
  const { M, subs } = ctx;
  const g = new THREE.Group();
  g.position.set(x, y, z);

  const socketGeo = latheZ([
    [radius * 1.38, -radius * 0.42],
    [radius * 1.28, radius * 0.16],
    [radius * 1.06, radius * 0.42]
  ], 16);
  const housing = new THREE.Mesh(socketGeo, M.dark);
  const collar = new THREE.Mesh(new THREE.TorusGeometry(radius * 1.08, radius * 0.15, 10, 24), M.gold);
  collar.position.z = radius * 0.36;
  const coreMat = M.amber.clone();
  const core = new THREE.Mesh(new THREE.IcosahedronGeometry(radius * 0.86, 2), coreMat);
  core.position.z = radius * 0.32;
  // Sleek beveled split-visor louver hood (leaves a glowing amber heat slit visible even when armored,
  // and retracts cleanly upward when the boss tilts backward into its exposed weak-point window!)
  const sPts = [
    [-radius * 1.12,  radius * 0.16],
    [-radius * 0.72,  radius * 1.12],
    [ radius * 0.72,  radius * 1.12],
    [ radius * 1.12,  radius * 0.16],
    [ radius * 0.78, -radius * 0.06],
    [-radius * 0.78, -radius * 0.06]
  ];
  const cover = new THREE.Mesh(extrudeBevel(sPts, radius * 0.22, radius * 0.07, 0), M.plate);
  cover.position.z = radius * 0.84;

  g.add(housing, collar, core, cover);
  parent.add(g);
  subs.push({
    label, phase, group: g, core, coreMat, cover,
    coverBase: cover.position.clone(),
    coverSlide: new THREE.Vector3(0, radius * 1.55, 0),
    radius, hp: 0, maxHp: 0, alive: true, flash: 0
  });
  return g;
}

/* ---------------------------------------------------------------- 5 sculpted stage boss builders */

function buildWarpGateWarden(ctx) {
  // Stage 1 (18m, 2 phases) — curved beveled chassis, 3 concentric glowing cyan portal rings,
  // sweeping twin forward scythe blades, blue thruster cones, and outboard amber rotary pods
  const { M, root } = ctx;
  const g = new THREE.Group();

  const bodyGeo = extrudeBevel([
    [0, 5.2], [4.8, 3.8], [5.8, 0.2], [4.6, -3.6], [2.4, -4.6], [-2.4, -4.6], [-4.6, -3.6], [-5.8, 0.2], [-4.8, 3.8]
  ], 2.1, 0.45, -Math.PI * 0.5);
  const body = new THREE.Mesh(bodyGeo, M.hull);
  const capGeo = extrudeBevel([
    [0, 3.9], [3.6, 2.8], [4.2, -2.2], [2.2, -3.4], [-2.2, -3.4], [-4.2, -2.2], [-3.6, 2.8]
  ], 0.55, 0.18, -Math.PI * 0.5);
  const cap = new THREE.Mesh(capGeo, M.plate);
  cap.position.y = 1.25;
  g.add(body, cap);

  // 3 concentric glowing cyan wormhole-framing portal rings
  const cyan = glowMat(0x00f5d4, 2.2);
  for (const [r, t, spd] of [[3.25, 0.22, 0.6], [2.52, 0.17, -0.85], [1.82, 0.14, 1.1]]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(r, t, 12, 48), cyan);
    ring.position.set(0, 0.55, 3.85);
    g.add(ring);
    ctx.spinners.push({ mesh: ring, axis: 'z', speed: spd });
  }
  const well = new THREE.Mesh(new THREE.CircleGeometry(1.72, 36), new THREE.MeshBasicMaterial({ color: 0x021b20 }));
  well.position.set(0, 0.55, 3.80);
  g.add(well);

  // Sweeping curved forward scythe stabilizer blades (modeled directly on warp_gate_warden_model_desktop_1.glb)
  const bladeGeo = extrudeBevel([
    [0.0, 5.4], [1.15, 2.6], [1.35, -3.8], [0.55, -5.2], [-0.45, -2.8], [-0.55, 2.4]
  ], 0.42, 0.10, 0);
  const thrGeo = latheZ([[1.05, -1.2], [1.22, 0.2], [1.05, 1.2]], 16);
  for (const s of [-1, 1]) {
    const blade = new THREE.Mesh(bladeGeo, M.plate);
    blade.position.set(s * 6.5, 0.35, 0.65);
    blade.rotation.set(0.22, s * 0.28, -s * 0.36);
    const thr = new THREE.Mesh(thrGeo, M.dark);
    thr.position.set(s * 4.5, -0.25, -2.6);
    const tGlow = new THREE.Mesh(new THREE.CircleGeometry(0.95, 18), glowMat(0x2299ff, 2.3));
    tGlow.position.set(s * 4.5, -0.25, -3.82);
    tGlow.rotation.y = Math.PI;
    g.add(blade, thr, tGlow);
  }
  root.add(g);

  // Phase 1: outboard amber turbine pods; Phase 2: central gate core + keel emitters
  addAmberSubsystem(ctx, g, -7.8, 0.45, 2.2, 1.32, 1, 'PORT GATE TURBINE');
  addAmberSubsystem(ctx, g,  7.8, 0.45, 2.2, 1.32, 1, 'STARBOARD GATE TURBINE');
  addAmberSubsystem(ctx, g,  0.0, 0.55, 3.2, 0.96, 2, 'APERTURE CORE');
  addAmberSubsystem(ctx, g, -3.2, -1.45, 3.6, 0.84, 2, 'PORT KEEL CAPACITOR');
  addAmberSubsystem(ctx, g,  3.2, -1.45, 3.6, 0.84, 2, 'STARBOARD KEEL CAPACITOR');
  ctx.muzzles.push([-7.8, 0.45, 4.2], [7.8, 0.45, 4.2], [0, 0.55, 4.7]);
  ctx.dims = { length: 18, height: 8, depth: 12 };
}

function buildEventHorizonLeviathan(ctx) {
  // Stage 2 (26m, 3 phases) — heavy armored industrial carrier spine + 4 octagonal bronze-and-gunmetal
  // solar turbine lance pods + twin copper energy-lance barrels + sculpted ventral keel
  const { M, root } = ctx;
  const g = new THREE.Group();

  const hullGeo = extrudeBevel([
    [3.8, 7.6], [4.4, 5.4], [4.4, -5.8], [3.2, -7.8], [-3.2, -7.8], [-4.4, -5.8], [-4.4, 5.4], [-3.8, 7.6]
  ], 3.4, 0.42, -Math.PI * 0.5);
  const hull = new THREE.Mesh(hullGeo, M.hull);
  const spineGeo = extrudeBevel([
    [1.6, 6.8], [2.1, 4.5], [2.1, -5.5], [1.4, -7.2], [-1.4, -7.2], [-2.1, -5.5], [-2.1, 4.5], [-1.6, 6.8]
  ], 1.25, 0.25, -Math.PI * 0.5);
  const spine = new THREE.Mesh(spineGeo, M.plate);
  spine.position.y = 2.15;
  // Sculpted armored ventral keel (no flat bottom!)
  const keel = new THREE.Mesh(spineGeo, M.dark);
  keel.scale.set(0.85, 0.9, 0.88);
  keel.position.y = -2.1;
  g.add(hull, spine, keel);

  // Sculpted octagonal solar turbine lance pods (matching cleaned solar_lance_pods_desktop_2.glb)
  const podGeo = latheZ([
    [2.15, -3.8], [2.45, -3.1], [2.42, 2.9], [2.05, 3.8]
  ], 8);
  const lanceGeo = latheZ([[0.22, -4.4], [0.18, 3.8], [0.06, 4.6]], 10);
  const wingGeo = extrudeBevel([
    [0, 3.4], [5.8, 1.8], [6.2, -3.4], [0.4, -4.2]
  ], 0.85, 0.16, -Math.PI * 0.5);

  for (const sx of [-1, 1]) {
    const pylon = new THREE.Mesh(wingGeo, M.plate);
    pylon.position.set(sx * 4.6, 0, -0.5);
    if (sx < 0) pylon.scale.x = -1;
    g.add(pylon);
    for (const sy of [1, -1]) {
      const pod = new THREE.Mesh(podGeo, M.bronze);
      pod.position.set(sx * 8.2, sy * 2.55, 0.45);
      const collar = new THREE.Mesh(new THREE.TorusGeometry(2.38, 0.22, 8, 8), M.gold);
      collar.position.set(sx * 8.2, sy * 2.55, 2.4);
      const l1 = new THREE.Mesh(lanceGeo, glowMat(0xff9436, 1.9));
      l1.position.set(sx * 9.0, sy * 2.55 + 0.52, 6.2);
      const l2 = l1.clone();
      l2.position.x = sx * 7.4;
      g.add(pod, collar, l1, l2);
    }
  }
  root.add(g);

  addAmberSubsystem(ctx, g, -8.2,  2.55, 4.35, 1.50, 1, 'UPPER PORT SOLAR POD');
  addAmberSubsystem(ctx, g,  8.2,  2.55, 4.35, 1.50, 1, 'UPPER STARBOARD SOLAR POD');
  addAmberSubsystem(ctx, g, -8.2, -2.55, 4.35, 1.50, 2, 'LOWER PORT SOLAR POD');
  addAmberSubsystem(ctx, g,  8.2, -2.55, 4.35, 1.50, 2, 'LOWER STARBOARD SOLAR POD');
  addAmberSubsystem(ctx, g,  0.0,  0.25, 7.85, 1.85, 3, 'SOLAR LANCE CORE');
  addAmberSubsystem(ctx, g,  0.0,  2.25, 6.15, 1.05, 3, 'DORSAL REACTOR NODE');
  ctx.muzzles.push([-8.2, 2.55, 8.2], [8.2, 2.55, 8.2], [-8.2, -2.55, 8.2], [8.2, -2.55, 8.2], [0, 0.25, 9.2]);
  ctx.dims = { length: 26, height: 9, depth: 16 };
}

function buildSingularityCoreArchitect(ctx) {
  // Stage 3 (22m, 3 phases) — radiant violet crystal polyhedron encircled by 6 beveled diamond-dagger armor petals
  const { M, root } = ctx;
  const g = new THREE.Group();

  const core = new THREE.Mesh(new THREE.IcosahedronGeometry(2.15, 1), glowMat(0xb86bff, 2.7));
  const lattice = new THREE.Mesh(
    new THREE.IcosahedronGeometry(2.85, 1),
    new THREE.MeshBasicMaterial({ color: 0xe9c8ff, wireframe: true, transparent: true, opacity: 0.78 })
  );
  g.add(core, lattice);
  ctx.spinners.push({ mesh: lattice, axis: 'y', speed: 0.95 }, { mesh: core, axis: 'x', speed: 0.65 });

  // Sculpted beveled dagger petal geometry
  const petalOuterGeo = extrudeBevel([
    [0, 8.8], [2.15, 4.2], [1.45, 0.4], [0, -0.4], [-1.45, 0.4], [-2.15, 4.2]
  ], 1.15, 0.24, 0);
  const petalInlayGeo = extrudeBevel([
    [0, 7.6], [1.28, 4.0], [0.82, 0.9], [-0.82, 0.9], [-1.28, 4.0]
  ], 1.32, 0.14, 0);
  const pylonGeo = latheZ([[0.28, -1.6], [0.22, 1.6]], 10);

  ctx.petals = [];
  for (let k = 0; k < 6; k++) {
    const pivot = new THREE.Group();
    pivot.rotation.z = (k / 6) * Math.PI * 2;
    const outer = new THREE.Mesh(petalOuterGeo, M.violetArmor);
    outer.position.y = 2.35;
    const inlay = new THREE.Mesh(petalInlayGeo, M.violetDeep);
    inlay.position.y = 2.35;
    const strut = new THREE.Mesh(pylonGeo, M.dark);
    strut.rotation.x = Math.PI * 0.5;
    strut.position.set(0, 2.2, -0.65);
    pivot.add(outer, inlay, strut);
    g.add(pivot);
    ctx.petals.push({ pivot, outer });
    addAmberSubsystem(ctx, pivot, 0, 9.85, 0.82, 0.68, (k % 3) + 1, `ARCHITECT PETAL ${k + 1}`);
  }
  root.add(g);
  ctx.muzzles.push([0, 0, 3.0], [0, 7.8, 1.6], [6.8, -3.8, 1.6], [-6.8, -3.8, 1.6]);
  ctx.dims = { length: 22, height: 22, depth: 6 };
}

function buildQuantumOmegaDreadnought(ctx) {
  // Stage 4 (30m, 3 phases) — true heavy split-prong delta capital warship with glowing cyan-to-magenta
  // central plasma railgun trench and quad rear amber turbine nacelles
  const { M, root } = ctx;
  const g = new THREE.Group();

  // Left & right massive split-prong beveled delta wings forming a deep central trench!
  const halfHullGeo = extrudeBevel([
    [1.15, 14.8], [2.45, 14.2], [6.4, 3.8], [15.0, -5.8], [13.2, -8.8], [4.6, -5.8], [3.2, -9.8], [0.95, -9.8], [0.95, 13.8]
  ], 1.85, 0.34, 0);
  const deckGeo = extrudeBevel([
    [1.45, 10.5], [4.6, 2.4], [10.4, -4.6], [9.2, -6.4], [3.6, -4.4], [2.4, -7.8], [1.2, -7.8]
  ], 0.72, 0.16, 0);

  for (const s of [-1, 1]) {
    const h = new THREE.Mesh(halfHullGeo, M.hull);
    const d = new THREE.Mesh(deckGeo, M.plate);
    d.position.z = 1.05;
    if (s < 0) { h.scale.x = -1; d.scale.x = -1; }
    g.add(h, d);
  }
  // Armored aft bridge spine uniting both prongs
  const spineGeo = extrudeBevel([
    [1.8, -1.2], [2.8, -4.2], [2.4, -10.2], [-2.4, -10.2], [-2.8, -4.2], [-1.8, -1.2]
  ], 2.2, 0.28, 0);
  const spine = new THREE.Mesh(spineGeo, M.plate);
  spine.position.z = 0.65;
  const bridgeGeo = extrudeBevel([
    [1.1, -2.6], [1.5, -5.4], [1.1, -8.2], [-1.1, -8.2], [-1.5, -5.4], [-1.1, -2.6]
  ], 1.45, 0.18, 0);
  const bridge = new THREE.Mesh(bridgeGeo, M.dark);
  bridge.position.z = 2.15;
  g.add(spine, bridge);

  // Recessed glowing cyan-to-magenta central plasma trench (exact match to quantum_omega_dreadnought_model_desktop_1.glb)
  const trenchCyan = new THREE.Mesh(extrudeBevel([[-1.0, 4.5], [1.0, 4.5], [1.0, -3.5], [-1.0, -3.5]], 0.35, 0.05, 0), glowMat(0x38e0ff, 2.0));
  trenchCyan.position.z = 0.35;
  const trenchMag = new THREE.Mesh(extrudeBevel([[-0.92, 13.8], [0.92, 13.8], [0.92, 4.2], [-0.92, 4.2]], 0.38, 0.05, 0), glowMat(0xff42a6, 2.2));
  trenchMag.position.z = 0.38;
  g.add(trenchCyan, trenchMag);

  // Quad rear amber turbine nacelles
  const nacGeo = latheZ([[0.85, -1.5], [1.05, 0.2], [0.88, 1.5]], 14);
  for (const x of [-3.2, -1.2, 1.2, 3.2]) {
    const n = new THREE.Mesh(nacGeo, M.dark);
    n.rotation.x = Math.PI * 0.5;
    n.position.set(x, -10.8, 0.0);
    const ng = new THREE.Mesh(new THREE.CircleGeometry(0.80, 14), glowMat(0xffa31a, 2.5));
    ng.rotation.x = Math.PI * 0.5;
    ng.position.set(x, -12.32, 0.0);
    g.add(n, ng);
  }
  // Dramatic 3/4 menacing capital-warship prow presentation toward the player (frames full 30m wingspan cleanly)
  g.rotation.x = 0.68;
  g.scale.setScalar(0.82);
  root.add(g);

  addAmberSubsystem(ctx, g, -2.8, -5.6, 1.35, 1.05, 1, 'PORT REACTOR VENT');
  addAmberSubsystem(ctx, g,  2.8, -5.6, 1.35, 1.05, 1, 'STARBOARD REACTOR VENT');
  addAmberSubsystem(ctx, g, -9.8, -5.0, 1.05, 1.02, 2, 'PORT WING BATTERY');
  addAmberSubsystem(ctx, g,  9.8, -5.0, 1.05, 1.02, 2, 'STARBOARD WING BATTERY');
  addAmberSubsystem(ctx, g,  0.0,  5.6, 0.95, 1.22, 3, 'PLASMA TRENCH CORE');
  addAmberSubsystem(ctx, g,  0.0, -3.2, 2.85, 0.90, 3, 'CITADEL BRIDGE NODE');
  ctx.muzzles.push([-9.8, -5.0, 2.4], [9.8, -5.0, 2.4], [0, 13.5, 1.8], [0, -2.5, 3.6]);
  ctx.dims = { length: 30, height: 26, depth: 5 };
}

function buildNebulaOutpostDreadCitadel(ctx) {
  // Stage 6 (28m, 3 phases) — modeled directly on our new approved nebula_outpost_dread_citadel_model_desktop_2.glb:
  // Broad flat-crowned armored octagonal command bastion (NOT pointy!) + deep sculpted inverted-tiered
  // lower emerald plasma reactor keel with 4 downward armored fins (ZERO flat bottom!) +
  // dual counter-rotating armored octagonal orbital defense rings with turret emplacements!
  const { M, root } = ctx;
  const g = new THREE.Group();
  const fortress = new THREE.Group();
  const emerald = glowMat(0x22ff88, 2.2);

  // Sculpted octagonal command bastion + inverted lower emerald plasma keel via LatheGeometry (8 segments)
  const bastionGeo = new THREE.LatheGeometry([
    new THREE.Vector2(0.01, -9.2),  // Bottom emerald thruster tip (NO flat bottom!)
    new THREE.Vector2(2.2,  -8.0),  // Lower reactor chamber taper
    new THREE.Vector2(4.4,  -5.4),  // Sculpted lower keel shoulder
    new THREE.Vector2(5.4,  -2.2),  // Lower armored waist
    new THREE.Vector2(5.8,   2.8),  // Midsection citadel core
    new THREE.Vector2(6.9,   4.8),  // Broad armored command deck overhang
    new THREE.Vector2(6.4,   5.8),  // Flat-crowned sensor deck collar
    new THREE.Vector2(3.6,   6.9),  // Armored crown roof (broad, NOT pointy!)
    new THREE.Vector2(0.01,  7.0)
  ], 8);
  const bastion = new THREE.Mesh(bastionGeo, M.citadelTeal);
  fortress.add(bastion);

  // Glowing vertical emerald reactor slit windows around the octagonal tower & lower thruster core
  const slitGeo = new THREE.BoxGeometry(0.45, 3.6, 0.45);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const slit = new THREE.Mesh(slitGeo, emerald);
    slit.position.set(Math.cos(a) * 5.65, 1.4, Math.sin(a) * 5.65);
    slit.rotation.y = -a;
    fortress.add(slit);
  }
  const lowerThruster = new THREE.Mesh(new THREE.SphereGeometry(1.75, 14, 12), emerald);
  lowerThruster.position.y = -8.2;
  fortress.add(lowerThruster);

  // 4 sculpted downward-angled armored keel stabilizer fins (exact zero-G silhouette of desktop_2.glb!)
  const finGeo = extrudeBevel([
    [0.0, 2.8], [3.2, 1.4], [1.6, -4.4], [0.4, -4.8], [-0.4, -0.6]
  ], 0.85, 0.16, 0);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const fin = new THREE.Mesh(finGeo, M.hull);
    fin.position.set(Math.cos(a) * 3.8, -5.6, Math.sin(a) * 3.8);
    fin.rotation.y = -a;
    fortress.add(fin);
  }

  // Dual counter-rotating octagonal beveled orbital defense rings + turrets + internal flush radial struts
  function makeOrbitalRing(radius, tube, yPos, spinSpd) {
    const rg = new THREE.Group();
    rg.position.y = yPos;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(radius, tube, 8, 16), M.hull);
    ring.rotation.x = Math.PI * 0.5;
    const conduit = new THREE.Mesh(new THREE.TorusGeometry(radius + tube * 0.65, 0.16, 6, 32), emerald);
    conduit.rotation.x = Math.PI * 0.5;
    rg.add(ring, conduit);
    // 4 heavy armored turret batteries mounted cleanly around ring perimeter
    const tGeo = new THREE.CylinderGeometry(0.65, 0.85, 1.4, 8);
    const bGeo = new THREE.CylinderGeometry(0.16, 0.18, 2.2, 6);
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * Math.PI * 2;
      const tur = new THREE.Group();
      const base = new THREE.Mesh(tGeo, M.plate);
      const bar = new THREE.Mesh(bGeo, M.dark);
      bar.rotation.z = Math.PI * 0.5;
      bar.position.x = 1.25;
      tur.add(base, bar);
      tur.position.set(Math.cos(a) * (radius + 0.5), 0.35, Math.sin(a) * (radius + 0.5));
      tur.rotation.y = -a;
      rg.add(tur);
    }
    fortress.add(rg);
    ctx.spinners.push({ mesh: rg, axis: 'y', speed: spinSpd });
  }

  makeOrbitalRing(13.2, 0.95,  1.6,  0.22);
  makeOrbitalRing(10.6, 0.82, -2.2, -0.32);

  // 4 flush internal radial bridge struts (strictly inside outer ring wall)
  const strutGeo = new THREE.BoxGeometry(7.2, 0.95, 0.95);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const st = new THREE.Mesh(strutGeo, M.dark);
    st.position.set(Math.cos(a) * 8.2, 1.2, Math.sin(a) * 8.2);
    st.rotation.y = -a;
    fortress.add(st);
  }

  fortress.rotation.x = 0.36; // Present both the broad command crown and sculpted emerald keel clearly to the player
  fortress.scale.setScalar(0.80);
  g.add(fortress);
  root.add(g);

  addAmberSubsystem(ctx, fortress, -4.4, -2.8, 6.2, 1.32, 1, 'PORT RING GENERATOR');
  addAmberSubsystem(ctx, fortress,  4.4, -2.8, 6.2, 1.32, 1, 'STARBOARD RING GENERATOR');
  const spL = addAmberSubsystem(ctx, fortress, -7.2, 1.6, 2.4, 1.28, 2, 'PORT TURRET BATTERY'); spL.rotation.y = -1.1;
  const spR = addAmberSubsystem(ctx, fortress,  7.2, 1.6, 2.4, 1.28, 2, 'STARBOARD TURRET BATTERY'); spR.rotation.y = 1.1;
  addAmberSubsystem(ctx, fortress,  0.0,  2.4, 6.0, 1.48, 3, 'CITADEL REACTOR CORE');
  ctx.muzzles.push([-6.0, 1.6, 12.0], [6.0, 1.6, 12.0], [0, -7.5, 4.0]);
  ctx.dims = { length: 28, height: 20, depth: 28 };
}

const BUILDERS = {
  warp_gate_warden: buildWarpGateWarden,
  event_horizon_leviathan: buildEventHorizonLeviathan,
  singularity_core_architect: buildSingularityCoreArchitect,
  quantum_omega_dreadnought: buildQuantumOmegaDreadnought,
  nebula_outpost_dread_citadel: buildNebulaOutpostDreadCitadel
};

export function buildStageBossMesh(def, M = makeBossMaterials()) {
  const root = new THREE.Group();
  root.name = `Boss_${def.id}`;
  const pivot = new THREE.Group();
  root.add(pivot);
  const ctx = { M, root: pivot, subs: [], spinners: [], muzzles: [], dims: { length: 20, height: 10, depth: 10 }, petals: null };
  BUILDERS[def.id](ctx);

  // Cohesive Box3 scene & device scale normalization (desktop=1.0, mobile=0.88, vr=0.82, arcore=0.65)
  const scaleInfo = normalizeToSceneScale(pivot, def.targetMaxMeters || 16.0, {
    fineTune: 1.0,
    groundToZero: false,
    applyDeviceScale: true
  });
  root.userData.sceneScaleInfo = scaleInfo;

  // Dedicated edge rim lights using lightweight PointLights (avoids WebGL SpotLight uniform exhaustion)
  const w = def.width;
  const lights = [];
  for (const [rx, ry, rz, mult] of [[-0.64, 0.45, -0.45, 1.0], [0.64, 0.45, -0.45, 1.0], [0, -0.52, -0.48, 0.78]]) {
    const rim = new THREE.PointLight(def.rim, 3.6 * mult, w * 2.8, 1.5);
    rim.position.set(rx * w, ry * w * 0.6, rz * w);
    root.add(rim);
    lights.push(rim);
  }
  const keyFill = new THREE.PointLight(0xd2e6ff, 1.55, w * 2.4, 1.7);
  keyFill.position.set(0, w * 0.28, w * 0.88);
  root.add(keyFill);
  lights.push(keyFill);

  root.userData.pivot = pivot;
  return { root, pivot, subs: ctx.subs, spinners: ctx.spinners, muzzles: ctx.muzzles, dims: ctx.dims, petals: ctx.petals, lights };
}

/* ---------------------------------------------------------------- multi-phase stage boss controller */

export function createWeek5StageBosses(options = {}) {
  const {
    scene,
    camera,
    state,
    getActiveEnemies = () => [],
    getPlayerPosition = () => (state ? state.position : new THREE.Vector3(0, 0, 220)),
    getCurrentStage = () => 1,
    destroyEnemy = null,
    fireEnemyBolt = null,
    onToast = () => {}
  } = options;

  const M = makeBossMaterials();
  let demoHpScale = 1.0;
  let cycleScale = 1.0;
  let active = null;
  const spawnedStages = new Set();
  let hudEl = null;
  let lastArmoredToastAt = 0;

  function ensureHud() {
    if (hudEl || typeof document === 'undefined') return hudEl;
    hudEl = document.createElement('div');
    hudEl.id = 'w5-stage-boss-hud';
    hudEl.style.cssText =
      'position:fixed;top:92px;left:50%;transform:translateX(-50%);z-index:135;min-width:520px;max-width:80vw;' +
      'padding:10px 22px 12px;background:rgba(2,10,20,0.80);border:1px solid rgba(0,240,255,0.45);border-radius:10px;' +
      'pointer-events:none;display:none;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Arial,sans-serif;' +
      'color:#e0f9ff;text-align:center;box-shadow:0 0 24px rgba(0,240,255,0.25);';
    hudEl.innerHTML =
      '<div id="w5-sb-name" style="font-weight:800;letter-spacing:3px;font-size:21px"></div>' +
      '<div id="w5-sb-state" style="font-size:13px;letter-spacing:2px;margin:3px 0 6px"></div>' +
      '<div style="height:10px;background:rgba(255,255,255,0.12);border-radius:5px;overflow:hidden">' +
      '<div id="w5-sb-bar" style="height:100%;width:100%;background:linear-gradient(90deg,#ffa31a,#ffd166)"></div></div>' +
      '<div id="w5-sb-pips" style="margin-top:6px;font-size:13px;letter-spacing:4px"></div>';
    document.body.appendChild(hudEl);
    return hudEl;
  }

  function updateHud(b) {
    const h = ensureHud();
    if (!h) return;
    if (!b) { h.style.display = 'none'; return; }
    h.style.display = 'block';
    const alive = b.built.subs.filter(s => s.alive).length;
    const total = b.built.subs.length;
    const pSubs = b.built.subs.filter(s => s.phase === b.phase);
    const pHp = pSubs.reduce((acc, s) => acc + Math.max(0, s.hp), 0);
    const pMax = pSubs.reduce((acc, s) => acc + s.maxHp, 0) || 1;
    h.querySelector('#w5-sb-name').textContent = `STAGE ${b.def.stage} BOSS — ${b.def.name}`;
    h.querySelector('#w5-sb-name').style.color = b.def.accent;
    h.querySelector('#w5-sb-state').textContent = b.dying
      ? 'CRITICAL REACTOR BREACH'
      : (b.open ? 'WEAK-POINT WINDOW OPEN — HULL TILTED BACK — STRIKE AMBER NODES!' : 'ARMORED ATTACK STANCE — HULL TILTED FORWARD');
    h.querySelector('#w5-sb-state').style.color = b.open ? '#ffd166' : '#8ecbe0';
    h.querySelector('#w5-sb-bar').style.width = `${Math.max(0, Math.min(100, (pHp / pMax) * 100))}%`;
    let pips = '';
    for (let p = 1; p <= b.def.phases; p++) pips += (p < b.phase ? '◆' : (p === b.phase ? '◈' : '◇')) + ' ';
    h.querySelector('#w5-sb-pips').textContent = `PHASE ${Math.min(b.phase, b.def.phases)}/${b.def.phases}   ${pips}   AMBER SUBSYSTEMS ${alive}/${total}`;
  }

  function syncPhaseGlow(b, phase) {
    for (const s of b.built.subs) {
      const liveNow = s.phase === phase && s.alive;
      s.coreMat.emissiveIntensity = liveNow ? 2.1 : (s.alive ? 0.35 : 0.0);
    }
  }

  function spawnBoss(idOrStage) {
    if (active) return active.enemy;
    const def = STAGE_BOSS_DEFS.find(d => d.id === idOrStage || d.stage === idOrStage);
    if (!def || !scene) return null;
    const built = buildStageBossMesh(def, M);
    const root = built.root;
    const pPos = getPlayerPosition();
    const fwd = new THREE.Vector3(0, 0, -1);
    if (camera) {
      camera.updateMatrixWorld(true);
      fwd.set(0, 0, -1).applyQuaternion(camera.getWorldQuaternion(new THREE.Quaternion()));
    }
    fwd.y = 0;
    if (fwd.lengthSq() < 1e-4) fwd.set(0, 0, -1);
    else fwd.normalize();

    const anchor = new THREE.Vector3(pPos.x, pPos.y + 1.5, pPos.z).addScaledVector(fwd, BOSS_ANCHOR_DIST);
    root.position.copy(anchor);
    root.scale.setScalar(1.0);
    root.userData = Object.assign(root.userData || {}, {
      inPool: false, isActive: true, movementActive: false, physicsActive: false, weaponsActive: false,
      smoothMovementActive: false, smoothPhysicsActive: false, isBoss: true,
      dimensions: {
        length: built.dims.length, height: built.dims.height, depth: built.dims.depth,
        radius: Math.max(built.dims.length, built.dims.height) * 0.5, scale: 1.0
      },
      currentHits: 9999, maxHits: 9999, currentShieldHits: 0, maxShieldHits: 0
    });
    scene.add(root);

    const cfg = {
      name: def.name, enemy_name: def.name, isBoss: true, is_boss: true, model_3d_type: 'boss',
      length: built.dims.length, depth: built.dims.depth, scale: 1.0, score_value: 4500 + def.stage * 1000,
      weapon_name: 'Boss Weapon Array', weapon_color: def.accent
    };
    const enemy = {
      mesh: root, config: cfg, isActive: true, fromPool: false,
      swarmId: `w5boss_${def.id}`, swarmIndex: 0, swarmCount: 1, waveNumber: (state && state.currentWave) || 1,
      currentHits: 9999, maxHits: 9999, currentShieldHits: 0, maxShieldHits: 0, hasShield: false,
      baseScale: 1.0, speed: 0, phase: 'BOSS', isLevel: true, weapons: [], weaponDmg: 5, weaponSpeed: 520,
      weaponColor: def.accent, combatDir: new THREE.Vector3(fwd.x, 0, fwd.z), spawnPos: anchor.clone(),
      _w5Kitbashed: true, _w5KitMesh: null, _w5StageScaled: true, _w5Boss: true, _w5BossId: def.id,
      nextShotTime: performance.now() + 999999
    };
    getActiveEnemies().push(enemy);

    for (const s of built.subs) {
      s.maxHp = Math.max(1, Math.round(def.hpPerSub * demoHpScale * (s.label.includes('CORE') ? 1.4 : 1.0)));
      s.hp = s.maxHp;
    }

    active = {
      def, enemy, built, anchor, fwd, phase: 1, t: 0, open: false, coverOpen: 0, pitch: PITCH_ARMORED,
      nextVolleyAt: 1.1, nextHeavyAt: 4.5, muzzleIdx: 0, dying: false, deathT: 0, deathBursts: 0, phaseFlash: 0
    };
    syncPhaseGlow(active, 1);
    if (state) state.stageRequiredKills = (Number(state.stageRequiredKills) || 0) + 1;
    if (typeof window !== 'undefined' && typeof window.renderStageObjectivesUI === 'function') {
      try { window.renderStageObjectivesUI(); } catch (_) {}
    }
    onToast(`⚠️ STAGE ${def.stage} BOSS: ${def.name} (${def.phases} PHASES) — DESTROY ITS AMBER SUBSYSTEMS!`, 3400);
    return enemy;
  }

  function burstAt(pos, scale, colorHex) {
    if (typeof window !== 'undefined' && window.week5Explosions && typeof window.week5Explosions.burst === 'function') {
      window.week5Explosions.burst(pos, { scale, colorHex });
    }
  }

  function pickClosestActiveSub(b) {
    const live = b.built.subs.filter(s => s.alive && s.phase === b.phase);
    if (!live.length) return null;
    if (!camera || !state || !state.crosshair) return live[0];
    let best = live[0];
    let bestDist = Infinity;
    const v = new THREE.Vector3();
    const W = (typeof window !== 'undefined' && window.innerWidth) || 1920;
    const H = (typeof window !== 'undefined' && window.innerHeight) || 1080;
    for (const s of live) {
      s.group.getWorldPosition(v).project(camera);
      const sx = (v.x * 0.5 + 0.5) * W;
      const sy = (-v.y * 0.5 + 0.5) * H;
      const d = Math.hypot(sx - state.crosshair.x, sy - state.crosshair.y);
      if (d < bestDist) { bestDist = d; best = s; }
    }
    return best;
  }

  function advancePhase(b) {
    if (b.phase >= b.def.phases) {
      b.dying = true;
      b.deathT = 0;
      onToast(`💥 ${b.def.name} CRITICAL BREACH — BOSS DESTROYED!`, 3000);
      return;
    }
    b.phase += 1;
    b.t = 0;
    b.open = false;
    b.phaseFlash = 1.0;
    syncPhaseGlow(b, b.phase);
    b.nextVolleyAt = 0.85;
    onToast(`⚡ ${b.def.name}: PHASE ${b.phase}/${b.def.phases} — NEW AMBER SUBSYSTEMS EXPOSED!`, 2600);
    burstAt(b.enemy.mesh.position.clone(), 2.5, b.def.rim);
  }

  function applyHits(b, count) {
    for (let i = 0; i < count; i++) {
      if (b.dying) return;
      const sub = pickClosestActiveSub(b);
      if (!b.open || !sub) {
        const now = performance.now();
        if (now - lastArmoredToastAt > 3000) {
          lastArmoredToastAt = now;
          onToast('🛡️ BOSS ARMORED — WAIT FOR BACKWARD HULL TILT WEAK-POINT WINDOW!', 1800);
        }
        continue;
      }
      sub.hp -= 1;
      sub.flash = 1.0;
      const wp = sub.group.getWorldPosition(new THREE.Vector3());
      burstAt(wp, 0.55, 0xffb84d);
      if (sub.hp <= 0) {
        sub.alive = false;
        sub.core.visible = false;
        sub.coreMat.emissiveIntensity = 0;
        burstAt(wp, 1.7, 0xffa31a);
        onToast(`🔥 ${sub.label} DESTROYED!`, 1400);
        if (!b.built.subs.some(x => x.alive && x.phase === b.phase)) {
          advancePhase(b);
        }
      }
    }
  }

  function fireVolley(b, heavy) {
    if (!fireEnemyBolt || !b.built.muzzles.length) return;
    const n = heavy ? 2 : 1;
    for (let k = 0; k < n; k++) {
      const m = b.built.muzzles[(b.muzzleIdx++) % b.built.muzzles.length];
      try {
        fireEnemyBolt(b.enemy, {
          id: `w5_boss_${b.def.id}`,
          name: heavy ? 'Boss Solar Torpedo' : 'Boss Energy Lance',
          type: heavy ? 'missile' : 'beam',
          mount: 'turret',
          fire_point_x: m[0], fire_point_y: m[1], fire_point_z: m[2],
          damage: heavy ? 7 : 4, speed: heavy ? 420 : 520, color: b.def.accent, scale: heavy ? 1.55 : 1.9
        });
      } catch (_) {}
    }
  }

  function damp(cur, tgt, rate, dt) {
    return cur + (tgt - cur) * (1 - Math.exp(-rate * dt));
  }

  function cleanup(b) {
    for (const L of b.built.lights) {
      if (L.parent) L.parent.remove(L);
      if (L.dispose) L.dispose();
    }
    active = null;
    updateHud(null);
  }

  function update(delta, elapsedSec) {
    if (!state) return;
    const dt = Math.min(0.05, Math.max(0.001, delta || 0.016));
    const stage = Number(getCurrentStage());

    if (!active && state.hasStarted && !state.isPaused && !state.isGameOver && !state.isHyperWarping && !window.__W5_BOSS_AUTOSPAWN_OFF__) {
      const def = STAGE_BOSS_DEFS.find(d => d.stage === stage);
      const key = `${stage}_${state.sessionStageToken || ''}`;
      if (def && !spawnedStages.has(key) && (Number(state.stageRequiredKills) || 0) > 0 &&
          (Number(state.stageKills) || 0) >= Math.max(1, (Number(state.stageRequiredKills) || 1) - 1)) {
        spawnedStages.add(key);
        spawnBoss(def.id);
      }
    }

    const b = active;
    if (!b) return;
    const e = b.enemy;
    const mesh = e.mesh;
    if (e.isActive === false || mesh.userData?.inPool) {
      cleanup(b);
      return;
    }

    // Keep the boss arena sightline clean: park non-boss regular spawns outside the direct camera-to-boss duel corridor
    const pPosPre = getPlayerPosition();
    const allEnemies = getActiveEnemies();
    for (let i = allEnemies.length - 1; i >= 0; i--) {
      const other = allEnemies[i];
      if (!other || other === e || other._w5Boss || other._w5Titan || other._w5RoyalGuard || !other.mesh) continue;
      const distCam = other.mesh.position.distanceTo(pPosPre);
      if (distCam < BOSS_ANCHOR_DIST * 1.15) {
        other.mesh.position.y = -10000;
        other.isActive = false;
        allEnemies.splice(i, 1);
      }
    }

    b.t += dt;
    const dropped = Math.max(0, 9999 - e.currentHits);
    e.currentHits = 9999;
    if (mesh.userData) mesh.userData.currentHits = 9999;
    if (dropped > 0 && !b.dying) applyHits(b, Math.min(4, Math.round(dropped)));
    e.currentShieldHits = 0;

    // Frame wormhole aperture cleanly in front of player
    const pPos = getPlayerPosition();
    const right = new THREE.Vector3(-b.fwd.z, 0, b.fwd.x);
    mesh.position.copy(b.anchor).addScaledVector(right, Math.sin(elapsedSec * 0.45) * 1.7);
    mesh.position.y = b.anchor.y + Math.sin(elapsedSec * 0.72) * 0.55;
    mesh.rotation.y = Math.atan2(pPos.x - mesh.position.x, pPos.z - mesh.position.z);

    // Physical forward (armored) <-> backward (exposed weak-point) hull tilt cadence
    const armSec = ARMORED_SEC * cycleScale;
    const cycle = armSec + EXPOSED_SEC * cycleScale;
    b.open = (b.t % cycle) >= armSec && !b.dying;
    const tgtPitch = b.dying ? PITCH_EXPOSED * 1.45 : (b.open ? PITCH_EXPOSED : PITCH_ARMORED);
    b.pitch = damp(b.pitch, tgtPitch, 3.4, dt);
    b.built.pivot.rotation.x = b.pitch;
    b.coverOpen = damp(b.coverOpen, b.open ? 1 : 0, 5.2, dt);

    for (const s of b.built.subs) {
      const unlocked = s.phase === b.phase && s.alive;
      s.cover.position.copy(s.coverBase).addScaledVector(s.coverSlide, unlocked ? b.coverOpen : 0);
      s.cover.visible = s.alive;
      if (s.alive) {
        s.flash = Math.max(0, s.flash - dt * 5);
        const base = unlocked ? (1.5 + Math.sin(elapsedSec * 6.5 + s.radius) * 0.45 * (b.open ? 1 : 0.2)) : 0.35;
        s.coreMat.emissiveIntensity = base + s.flash * 3.0;
      }
    }
    for (const sp of b.built.spinners) {
      if (sp.axis === 'x') sp.mesh.rotation.x += dt * sp.speed;
      else if (sp.axis === 'y') sp.mesh.rotation.y += dt * sp.speed;
      else sp.mesh.rotation.z += dt * sp.speed;
    }
    if (b.built.petals) {
      b.built.petals.forEach((p, i) => {
        const bloom = b.phase === 1 ? 0.04 : (b.phase === 2 ? Math.sin(elapsedSec * 1.8 + i) * 0.24 : Math.sin(elapsedSec * 3.2 + i * 1.05) * 0.40);
        p.pivot.rotation.x = bloom;
      });
      b.built.pivot.rotation.z += dt * (b.phase === 3 ? 0.52 : (b.phase === 2 ? 0.22 : 0.07));
    }

    b.phaseFlash = Math.max(0, b.phaseFlash - dt * 1.4);
    b.built.lights.forEach((L, i) => {
      if (i < 3) L.intensity = (i === 2 ? 2.8 : 3.6) * (1 + b.phaseFlash * 2.2);
    });

    if (!b.dying && !b.open && b.t >= b.nextVolleyAt) {
      b.nextVolleyAt = b.t + Math.max(0.55, 1.15 - b.phase * 0.18);
      fireVolley(b, false);
    }
    if (!b.dying && b.phase >= 2 && b.t >= b.nextHeavyAt) {
      b.nextHeavyAt = b.t + Math.max(2.6, 4.6 - b.phase * 0.6);
      fireVolley(b, true);
    }

    if (b.dying) {
      b.deathT += dt;
      if (b.deathBursts < Math.floor(b.deathT / 0.16) && b.deathBursts < 14) {
        b.deathBursts++;
        const w = b.def.width * 0.5;
        burstAt(
          mesh.position.clone().add(new THREE.Vector3((Math.random() - 0.5) * w, (Math.random() - 0.5) * w * 0.5, (Math.random() - 0.2) * 4)),
          1.4 + Math.random() * 1.1,
          b.def.rim
        );
      }
      mesh.position.y -= dt * 0.85;
      if (b.deathT > 2.3) {
        const idx = getActiveEnemies().indexOf(e);
        burstAt(mesh.position.clone(), 3.8, 0xffa31a);
        for (const L of b.built.lights) L.intensity = 0;
        if (destroyEnemy) destroyEnemy(e, idx, true);
        else e.isActive = false;
        cleanup(b);
        return;
      }
    }
    updateHud(b);
  }

  function despawnBoss() {
    if (!active) return;
    const b = active;
    const arr = getActiveEnemies();
    const idx = arr.indexOf(b.enemy);
    if (idx >= 0) arr.splice(idx, 1);
    if (b.enemy.mesh.parent) b.enemy.mesh.parent.remove(b.enemy.mesh);
    b.enemy.isActive = false;
    cleanup(b);
  }

  return {
    BOSS_DEFS: STAGE_BOSS_DEFS,
    STAGE_BOSS_DEFS,
    buildStageBossMesh,
    spawnBoss,
    despawnBoss,
    update,
    getBoss: () => active,
    isBossActive: () => !!active,
    setDemoHpScale: (s) => { demoHpScale = Math.max(0.1, Number(s) || 1); },
    setDemoCycleScale: (s) => { cycleScale = Math.max(0.2, Number(s) || 1); },
    resetSpawnFlags: () => spawnedStages.clear()
  };
}
