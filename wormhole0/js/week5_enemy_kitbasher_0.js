/**
 * Wormhole XR — Week 5 Prompt d (Sleek Machined Rebuild from Final Approved GLBs):
 * Procedural Modular Enemy Kitbasher & 8 Distinct Sci-Fi Archetypes
 * Built with beveled ExtrudeGeometry wings/hulls, LatheGeometry nacelles/torpedoes,
 * brushed-titanium PBR micro-detail maps, and cached shared geometries/materials
 * (zero blocky box bricks, zero per-spawn GC stutter).
 *
 * Modeled directly from the final approved GLB assets in week_5_wormhole_approved_0/:
 *  1. Warp Recon Scout                (warp_recon_scout_model_desktop_1.glb)
 *  2. Event Horizon Torpedo Bomber    (event_horizon_torpedo_bomber_model_desktop_1.glb)
 *  3. Aegis Orbital Interceptor       (aegis_orbital_interceptor_model_desktop_1.glb)
 *  4. Singularity Shield-Sphere       (singularity_shield_sphere_model_desktop_1.glb)
 *  5. Prism Laser Weaver              (prism_laser_weaver_model_desktop_2.glb)
 *  6. Quantum Phase-Blink Striker     (quantum_phase_blink_striker_model_desktop_1.glb)
 *  7. Grav-Mine Minelayer             (grav_mine_minelayer_model_desktop_6.glb + grav_mine_standalone_model_desktop_0.glb)
 *  8. Quantum Battle-Cruiser          (quantum_battle_cruiser_model_desktop_1.glb)
 *
 * Includes programmatic ON/OFF weapon-fire surface decals (`setWeaponFireDecalVisible`).
 * Calm Chess Games / Wormhole XR (C) 2026
 */

import * as THREE from 'three';
import { normalizeToSceneScale } from './scene_scale_helper_0.js';

export const ENEMY_ARCHETYPES = [
  { id: 'warp_recon_scout',             name: 'Warp Recon Scout',             color: 0x00f0ff, accentHex: '#00f0ff', targetMaxMeters: 1.65, fineTune: 1.0, scale: 1.0,  hits: 1, shields: 0 },
  { id: 'event_horizon_torpedo_bomber', name: 'Event Horizon Torpedo Bomber', color: 0xff8c1a, accentHex: '#ff8c1a', targetMaxMeters: 2.75, fineTune: 1.0, scale: 1.0,  hits: 3, shields: 0 },
  { id: 'aegis_orbital_interceptor',    name: 'Aegis Orbital Interceptor',    color: 0x3b82f6, accentHex: '#3b82f6', targetMaxMeters: 2.05, fineTune: 1.0, scale: 1.0,  hits: 2, shields: 1 },
  { id: 'singularity_shield_sphere',    name: 'Singularity Shield-Sphere',    color: 0x00e5ff, accentHex: '#00e5ff', targetMaxMeters: 2.30, fineTune: 1.0, scale: 1.0,  hits: 2, shields: 3 },
  { id: 'prism_laser_weaver',           name: 'Prism Laser Weaver',           color: 0xc084fc, accentHex: '#c084fc', targetMaxMeters: 2.25, fineTune: 1.0, scale: 1.0,  hits: 2, shields: 1 },
  { id: 'quantum_phase_blink_striker',  name: 'Quantum Phase-Blink Striker',  color: 0x38bdf8, accentHex: '#818cf8', targetMaxMeters: 2.15, fineTune: 1.0, scale: 1.0,  hits: 2, shields: 1 },
  { id: 'grav_mine_minelayer',          name: 'Grav-Mine Minelayer',          color: 0xef4444, accentHex: '#f97316', targetMaxMeters: 2.95, fineTune: 1.0, scale: 1.0,  hits: 4, shields: 1 },
  { id: 'quantum_battle_cruiser',       name: 'Quantum Battle-Cruiser',       color: 0xfbbf24, accentHex: '#fbbf24', targetMaxMeters: 3.65, fineTune: 1.0, scale: 1.0,  hits: 6, shields: 2 }
];

/* ---------------------------------------------------------------- shared PBR & sculpted geometry helpers */

let sharedHullBumpTex = null;
function getHullPanelBumpTexture() {
  if (sharedHullBumpTex || typeof document === 'undefined') return sharedHullBumpTex;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 256, 256);
  // Subtle machined panel seams & rivets
  ctx.strokeStyle = '#383838';
  ctx.lineWidth = 2;
  for (let i = 32; i < 256; i += 64) {
    ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(256, i); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, 256); ctx.stroke();
  }
  ctx.strokeStyle = '#b4b4b4';
  ctx.lineWidth = 1;
  for (let i = 34; i < 256; i += 64) {
    ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(256, i); ctx.stroke();
  }
  ctx.fillStyle = '#525252';
  for (let y = 16; y < 256; y += 64) {
    for (let x = 16; x < 256; x += 64) {
      ctx.fillRect(x, y, 4, 4);
      ctx.fillRect(x + 32, y, 4, 4);
    }
  }
  sharedHullBumpTex = new THREE.CanvasTexture(c);
  sharedHullBumpTex.wrapS = THREE.RepeatWrapping;
  sharedHullBumpTex.wrapT = THREE.RepeatWrapping;
  sharedHullBumpTex.repeat.set(2, 2);
  return sharedHullBumpTex;
}

function makeSharedMaterials() {
  const bump = getHullPanelBumpTexture();
  return {
    darkTitanium: new THREE.MeshStandardMaterial({
      color: 0x2b3240, metalness: 0.88, roughness: 0.28, bumpMap: bump, bumpScale: 0.035
    }),
    armorPlate: new THREE.MeshStandardMaterial({
      color: 0x414c5f, metalness: 0.84, roughness: 0.30, bumpMap: bump, bumpScale: 0.028
    }),
    gunmetal: new THREE.MeshStandardMaterial({
      color: 0x1a202a, metalness: 0.92, roughness: 0.24, bumpMap: bump, bumpScale: 0.02
    }),
    copperTrim: new THREE.MeshStandardMaterial({
      color: 0xb87333, metalness: 0.92, roughness: 0.26
    }),
    cockpitGlass: new THREE.MeshStandardMaterial({
      color: 0x0a1c36, metalness: 0.96, roughness: 0.08, emissive: 0x0d3d66, emissiveIntensity: 0.45
    }),
    amberGlass: new THREE.MeshStandardMaterial({
      color: 0x3b240b, metalness: 0.94, roughness: 0.12, emissive: 0xd97706, emissiveIntensity: 0.45
    }),
    mineIron: new THREE.MeshStandardMaterial({
      color: 0x3c434d, metalness: 0.90, roughness: 0.34, bumpMap: bump, bumpScale: 0.04
    })
  };
}

const geoCache = new Map();
function cachedGeo(key, factory) {
  if (!geoCache.has(key)) geoCache.set(key, factory());
  return geoCache.get(key);
}

/** Creates a centered, beveled ExtrudeGeometry from 2D [x, y] polygon coordinates. */
function extrudeBeveled(key, pts2D, depth, bevel = 0.06, rotateX = -Math.PI * 0.5) {
  return cachedGeo(key, () => {
    const sh = new THREE.Shape();
    sh.moveTo(pts2D[0][0], pts2D[0][1]);
    for (let i = 1; i < pts2D.length; i++) sh.lineTo(pts2D[i][0], pts2D[i][1]);
    sh.closePath();
    const g = new THREE.ExtrudeGeometry(sh, {
      depth,
      bevelEnabled: bevel > 0,
      bevelThickness: bevel,
      bevelSize: bevel,
      bevelSegments: 2,
      steps: 1
    });
    g.translate(0, 0, -depth * 0.5);
    if (rotateX !== 0) g.rotateX(rotateX);
    g.computeVertexNormals();
    return g;
  });
}

/** Creates a LatheGeometry oriented along Z (front = -Z) from [radius, zPos] pairs. */
function latheAlongZ(key, rzPairs, segments = 16) {
  return cachedGeo(key, () => {
    const pts = rzPairs.map(([r, z]) => new THREE.Vector2(Math.max(0.001, r), z));
    const g = new THREE.LatheGeometry(pts, segments);
    g.rotateX(Math.PI * 0.5);
    g.computeVertexNormals();
    return g;
  });
}

/* ---------------------------------------------------------------- programmatic weapon-fire decals (ON/OFF) */

const sharedFireDecalTexCache = new Map();
const sharedFireDecalGeo = new THREE.PlaneGeometry(1.45, 1.45);

function createWeaponFireDecalOverlay(colorHex) {
  let tex = sharedFireDecalTexCache.get(colorHex);
  if (!tex && typeof document !== 'undefined') {
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 64;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
    const css = '#' + colorHex.toString(16).padStart(6, '0');
    g.addColorStop(0.0, '#ffffff');
    g.addColorStop(0.32, css);
    g.addColorStop(0.70, css + '55');
    g.addColorStop(1.0, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
    // Crisp 6-point reticle star rays
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      ctx.beginPath();
      ctx.moveTo(32 + Math.cos(a) * 6, 32 + Math.sin(a) * 6);
      ctx.lineTo(32 + Math.cos(a) * 26, 32 + Math.sin(a) * 26);
      ctx.stroke();
    }
    tex = new THREE.CanvasTexture(c);
    sharedFireDecalTexCache.set(colorHex, tex);
  }
  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    opacity: 0.92,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide
  });
  const mesh = new THREE.Mesh(sharedFireDecalGeo, mat);
  mesh.name = 'Decal_EnemyWeaponFire_0';
  mesh.visible = false;
  mesh.userData.isDecal = true;
  mesh.userData.decalType = 'enemy_weapon_fire';
  return mesh;
}

/* ---------------------------------------------------------------- modular kitbasher factory */

export function createWeek5EnemyKitbasher(options = {}) {
  const {
    scene,
    state,
    getActiveEnemies = () => [],
    getPlayerPosition = () => (state ? state.position : new THREE.Vector3(0, 0, 220)),
    onToast = () => {}
  } = options;

  const mats = makeSharedMaterials();
  const glowMatCache = new Map();
  const activeMines = [];
  const activePhaseGhosts = [];

  function getGlowMat(colorHex, intensity = 1.45) {
    const key = `${colorHex}_${intensity}`;
    if (!glowMatCache.has(key)) {
      glowMatCache.set(key, new THREE.MeshStandardMaterial({
        color: colorHex,
        emissive: colorHex,
        emissiveIntensity: intensity,
        metalness: 0.22,
        roughness: 0.18
      }));
    }
    return glowMatCache.get(key);
  }

  /** Sculpted glowing engine nacelle with chamfered outer collar & recessed emissive nozzle */
  function createSculptedThruster(radius, length, colorHex) {
    const g = new THREE.Group();
    const housingGeo = latheAlongZ(`thr_${radius}_${length}`, [
      [radius * 0.82, -length * 0.5],
      [radius * 1.05, -length * 0.25],
      [radius * 1.02, length * 0.28],
      [radius * 0.78, length * 0.5]
    ], 12);
    const body = new THREE.Mesh(housingGeo, mats.gunmetal);
    const ringGeo = cachedGeo(`thr_ring_${radius}`, () => new THREE.TorusGeometry(radius * 0.72, radius * 0.12, 8, 16));
    const ring = new THREE.Mesh(ringGeo, getGlowMat(colorHex, 1.8));
    ring.position.z = length * 0.46;
    const coreGeo = cachedGeo(`thr_core_${radius}`, () => new THREE.CircleGeometry(radius * 0.62, 12));
    const core = new THREE.Mesh(coreGeo, getGlowMat(colorHex, 2.2));
    core.position.z = length * 0.44;
    g.add(body, ring, core);
    return g;
  }

  /** Sculpted louvered side manifold vents (replaces flat cubes) */
  function addMachinedManifolds(parent, xOffset, yOffset, zOffset, colorHex, scale = 1.0) {
    const glow = getGlowMat(colorHex, 1.65);
    const frameGeo = extrudeBeveled('manifold_frame', [
      [-0.16, -0.45], [0.16, -0.35], [0.18, 0.35], [-0.16, 0.45]
    ], 0.32, 0.03, 0);
    const slitGeo = cachedGeo('manifold_slit', () => new THREE.CylinderGeometry(0.05, 0.05, 0.26, 6));
    for (const side of [-1, 1]) {
      const m = new THREE.Group();
      const housing = new THREE.Mesh(frameGeo, mats.gunmetal);
      m.add(housing);
      for (let i = -2; i <= 2; i++) {
        const rib = new THREE.Mesh(slitGeo, glow);
        rib.position.set(side * 0.14, 0, i * 0.14);
        m.add(rib);
      }
      m.position.set(side * xOffset, yOffset, zOffset);
      m.scale.setScalar(scale);
      parent.add(m);
    }
  }

  /** Sculpted spiky proximity gravity mine modeled on grav_mine_standalone_model_desktop_0.glb */
  function buildSpikyGravityMine(radius = 0.42) {
    const g = new THREE.Group();
    const sphereGeo = cachedGeo(`mine_sph_${radius}`, () => new THREE.IcosahedronGeometry(radius, 2));
    const core = new THREE.Mesh(sphereGeo, mats.mineIron);
    g.add(core);
    // Recessed crimson sensor eye on front & rear
    const bezelGeo = cachedGeo(`mine_bez_${radius}`, () => new THREE.TorusGeometry(radius * 0.34, radius * 0.09, 8, 16));
    const eyeGeo = cachedGeo(`mine_eye_${radius}`, () => new THREE.SphereGeometry(radius * 0.25, 10, 8));
    for (const s of [-1, 1]) {
      const bez = new THREE.Mesh(bezelGeo, mats.gunmetal);
      bez.position.z = s * radius * 0.92;
      const eye = new THREE.Mesh(eyeGeo, getGlowMat(0xef4444, 2.0));
      eye.position.z = s * radius * 0.88;
      g.add(bez, eye);
    }
    // 14 conical metallic spikes batched into a single InstancedMesh (1 draw call instead of 14!)
    const spikeGeo = cachedGeo(`mine_spk_${radius}`, () => new THREE.ConeGeometry(radius * 0.14, radius * 0.48, 6));
    const dirs = [
      [1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0],
      [0.7, 0.7, 0.2], [-0.7, 0.7, 0.2], [0.7, -0.7, 0.2], [-0.7, -0.7, 0.2],
      [0.6, 0.5, -0.6], [-0.6, 0.5, -0.6], [0.6, -0.5, -0.6], [-0.6, -0.5, -0.6],
      [0.5, 0.6, 0.6], [-0.5, -0.6, 0.6]
    ];
    const spikesInst = new THREE.InstancedMesh(spikeGeo, mats.armorPlate, dirs.length);
    const up = new THREE.Vector3(0, 1, 0);
    const tmpObj = new THREE.Object3D();
    for (let i = 0; i < dirs.length; i++) {
      const [dx, dy, dz] = dirs[i];
      const d = new THREE.Vector3(dx, dy, dz).normalize();
      tmpObj.position.copy(d).multiplyScalar(radius * 1.05);
      tmpObj.quaternion.setFromUnitVectors(up, d);
      tmpObj.scale.set(1, 1, 1);
      tmpObj.updateMatrix();
      spikesInst.setMatrixAt(i, tmpObj.matrix);
    }
    spikesInst.instanceMatrix.needsUpdate = true;
    g.add(spikesInst);
    return g;
  }

  function buildArchetypeMesh(archetypeId) {
    const def = ENEMY_ARCHETYPES.find(a => a.id === archetypeId) || ENEMY_ARCHETYPES[0];
    const root = new THREE.Group();
    root.name = `Kitbash_${def.id}`;
    const glow = getGlowMat(def.color, 1.55);

    if (def.id === 'warp_recon_scout') {
      // Compact chamfered armored recon hull + recessed cyan optical nose + twin articulated swept wing pods
      const hullGeo = extrudeBeveled('scout_hull', [
        [0, 1.45], [0.62, 0.85], [0.76, -0.55], [0.46, -1.25], [-0.46, -1.25], [-0.76, -0.55], [-0.62, 0.85]
      ], 0.52, 0.09);
      const hull = new THREE.Mesh(hullGeo, mats.darkTitanium);
      const spineGeo = extrudeBeveled('scout_spine', [
        [0, 1.05], [0.42, 0.35], [0.46, -0.85], [-0.46, -0.85], [-0.42, 0.35]
      ], 0.24, 0.06);
      const spine = new THREE.Mesh(spineGeo, mats.armorPlate);
      spine.position.set(0, 0.34, 0.12);
      const canopyGeo = extrudeBeveled('scout_canopy', [
        [0, 0.72], [0.34, 0.18], [0.28, -0.42], [-0.28, -0.42], [-0.34, 0.18]
      ], 0.18, 0.05);
      const canopy = new THREE.Mesh(canopyGeo, mats.cockpitGlass);
      canopy.position.set(0, 0.42, -0.32);
      // Recessed glowing cyan optical lens on nose
      const lensRing = new THREE.Mesh(cachedGeo('scout_lens_r', () => new THREE.TorusGeometry(0.24, 0.055, 8, 16)), glow);
      lensRing.position.set(0, -0.02, -1.52);
      const lensCore = new THREE.Mesh(cachedGeo('scout_lens_c', () => new THREE.SphereGeometry(0.15, 10, 8)), getGlowMat(0xffffff, 2.0));
      lensCore.position.set(0, -0.02, -1.48);
      root.add(hull, spine, canopy, lensRing, lensCore);

      // Twin tapered rear ion thrusters
      for (const s of [-1, 1]) {
        const thr = createSculptedThruster(0.28, 0.72, 0x00f0ff);
        thr.position.set(s * 0.46, 0.06, 1.28);
        root.add(thr);
      }
      // Outboard swept wing-pod nacelles joined by articulated pylons
      const podWingGeo = extrudeBeveled('scout_wingpod', [
        [0.0, 1.45], [0.34, 0.65], [0.82, -0.95], [0.54, -1.05], [0.18, -0.35], [-0.22, -0.90], [-0.26, 0.75]
      ], 0.16, 0.04);
      const strutGeo = cachedGeo('scout_strut', () => new THREE.CylinderGeometry(0.10, 0.12, 0.72, 8));
      const barrelGeo = cachedGeo('scout_blaster', () => new THREE.CylinderGeometry(0.035, 0.045, 0.85, 6));
      for (const s of [-1, 1]) {
        const pod = new THREE.Mesh(podWingGeo, mats.armorPlate);
        pod.position.set(s * 1.45, -0.04, 0.12);
        if (s < 0) pod.scale.x = -1;
        const strut = new THREE.Mesh(strutGeo, mats.gunmetal);
        strut.rotation.z = Math.PI * 0.5;
        strut.position.set(s * 1.02, -0.02, 0.18);
        const gun = new THREE.Mesh(barrelGeo, mats.gunmetal);
        gun.rotation.x = Math.PI * 0.5;
        gun.position.set(s * 1.42, -0.08, -1.55);
        root.add(pod, strut, gun);
      }
      addMachinedManifolds(root, 0.78, 0.0, -0.15, 0x00f0ff, 0.82);

    } else if (def.id === 'event_horizon_torpedo_bomber') {
      // Sleek beveled heavy torpedo bomber modeled directly on repaired desktop_1.glb:
      // angular fuselage + twin symmetric louvered intake nacelles + canted twin tail fins + 4 forward underwing plasma torpedoes!
      const fusGeo = extrudeBeveled('bomber_fus', [
        [0, 2.25], [0.46, 1.55], [0.68, 0.40], [0.64, -1.65], [0.42, -2.05], [-0.42, -2.05], [-0.64, -1.65], [-0.68, 0.40], [-0.46, 1.55]
      ], 0.66, 0.10);
      const fus = new THREE.Mesh(fusGeo, mats.darkTitanium);
      const deckGeo = extrudeBeveled('bomber_deck', [
        [0, 1.65], [0.42, 0.85], [0.48, -1.45], [-0.48, -1.45], [-0.42, 0.85]
      ], 0.24, 0.07);
      const deck = new THREE.Mesh(deckGeo, mats.armorPlate);
      deck.position.set(0, 0.42, 0.05);
      const canopyGeo = extrudeBeveled('bomber_canopy', [
        [0, 0.68], [0.34, 0.20], [0.30, -0.35], [-0.30, -0.35], [-0.34, 0.20]
      ], 0.18, 0.04);
      const canopy = new THREE.Mesh(canopyGeo, mats.amberGlass);
      canopy.position.set(0, 0.56, -0.95);
      root.add(fus, deck, canopy);

      // Swept beveled outer wings + canted twin tail fins
      const wingGeo = extrudeBeveled('bomber_wing', [
        [0.0, 0.55], [2.15, -0.25], [2.25, -0.95], [0.15, -0.82]
      ], 0.13, 0.035);
      const tailGeo = extrudeBeveled('bomber_tail', [
        [0, 0], [0.95, 0], [1.15, 0.85], [0.62, 0.85]
      ], 0.08, 0.02, 0);
      const nacGeo = extrudeBeveled('bomber_nac', [
        [-0.36, 1.05], [0.36, 1.05], [0.40, -1.15], [-0.40, -1.15]
      ], 0.58, 0.07);
      const torpBodyGeo = latheAlongZ('bomber_torp_body', [
        [0.001, -0.78], [0.16, -0.52], [0.18, 0.48], [0.12, 0.68]
      ], 10);
      const torpGlowGeo = cachedGeo('bomber_torp_tip', () => new THREE.SphereGeometry(0.155, 10, 8));
      const louverGeo = cachedGeo('bomber_louver', () => new THREE.BoxGeometry(0.56, 0.05, 0.08));

      for (const s of [-1, 1]) {
        const wing = new THREE.Mesh(wingGeo, mats.armorPlate);
        wing.position.set(s * 0.95, 0.06, -0.10);
        if (s < 0) wing.scale.x = -1;
        root.add(wing);

        // Clean symmetric twin louvered engine nacelles (zero torpedoes inside engines!)
        const nac = new THREE.Mesh(nacGeo, mats.darkTitanium);
        nac.position.set(s * 1.02, 0.02, 0.15);
        root.add(nac);
        for (let k = -2; k <= 2; k++) {
          const lv = new THREE.Mesh(louverGeo, mats.copperTrim);
          lv.position.set(s * 1.02, 0.02 + k * 0.10, -0.94);
          root.add(lv);
        }
        const thr = createSculptedThruster(0.32, 0.65, 0xff8c1a);
        thr.position.set(s * 1.02, 0.02, 1.38);
        root.add(thr);

        // Canted twin tail fins
        const fin = new THREE.Mesh(tailGeo, mats.armorPlate);
        fin.position.set(s * 0.56, 0.34, 1.15);
        fin.rotation.y = Math.PI * 0.5;
        fin.rotation.z = s * 0.32;
        root.add(fin);

        // 2 sculpted forward plasma torpedoes under each wing (4 total!)
        for (const ox of [1.58, 2.25]) {
          const tBody = new THREE.Mesh(torpBodyGeo, mats.gunmetal);
          tBody.position.set(s * ox, -0.26, -0.28);
          const tTip = new THREE.Mesh(torpGlowGeo, getGlowMat(0xffa020, 2.0));
          tTip.position.set(s * ox, -0.26, -0.95);
          root.add(tBody, tTip);
        }
      }

    } else if (def.id === 'aegis_orbital_interceptor') {
      // Sleek arrowhead cockpit fuselage + dramatic forward-swept beveled scythe blades with cobalt edge glow
      const fusGeo = extrudeBeveled('inter_fus', [
        [0, 2.05], [0.58, 0.65], [0.76, -0.95], [0.46, -1.55], [-0.46, -1.55], [-0.76, -0.95], [-0.58, 0.65]
      ], 0.44, 0.08);
      const fus = new THREE.Mesh(fusGeo, mats.darkTitanium);
      const canopyGeo = extrudeBeveled('inter_canopy', [
        [0, 0.92], [0.34, 0.15], [0.28, -0.58], [-0.28, -0.58], [-0.34, 0.15]
      ], 0.22, 0.05);
      const canopy = new THREE.Mesh(canopyGeo, mats.cockpitGlass);
      canopy.position.set(0, 0.34, -0.35);
      root.add(fus, canopy);

      const bladeGeo = extrudeBeveled('inter_scythe', [
        [0.0, -0.45], [0.58, -1.10], [1.45, -1.65], [0.88, -0.35], [1.18, 2.35], [0.76, 1.85], [0.32, 0.45]
      ], 0.14, 0.035);
      const edgeGeo = extrudeBeveled('inter_scythe_glow', [
        [0.74, 1.85], [1.20, 2.40], [1.06, 1.65], [0.68, 1.45]
      ], 0.09, 0.015);
      for (const s of [-1, 1]) {
        const blade = new THREE.Mesh(bladeGeo, mats.armorPlate);
        blade.position.set(s * 0.68, -0.02, 0.0);
        if (s < 0) blade.scale.x = -1;
        const glowEdge = new THREE.Mesh(edgeGeo, glow);
        glowEdge.position.set(s * 0.68, -0.02, 0.0);
        if (s < 0) glowEdge.scale.x = -1;
        const intake = createSculptedThruster(0.26, 0.95, 0x3b82f6);
        intake.position.set(s * 0.92, 0.04, 0.35);
        root.add(blade, glowEdge, intake);
      }

    } else if (def.id === 'singularity_shield_sphere') {
      // Detailed multi-layered armored sphere + glowing optical iris + 3 orbiting beveled hex shield plates
      const core = new THREE.Mesh(cachedGeo('ss_core', () => new THREE.IcosahedronGeometry(1.08, 2)), mats.darkTitanium);
      const eqBand = new THREE.Mesh(cachedGeo('ss_eq', () => new THREE.TorusGeometry(1.08, 0.14, 8, 24)), mats.armorPlate);
      eqBand.rotation.x = Math.PI * 0.5;
      const lensRing = new THREE.Mesh(cachedGeo('ss_lens_r', () => new THREE.TorusGeometry(0.46, 0.09, 10, 24)), glow);
      lensRing.position.z = -1.04;
      const lensInner = new THREE.Mesh(cachedGeo('ss_lens_i', () => new THREE.SphereGeometry(0.32, 12, 10)), getGlowMat(0xffffff, 2.0));
      lensInner.position.z = -0.96;
      root.add(core, eqBand, lensRing, lensInner);

      // 4 diagonal cyan maneuvering jets
      for (const sx of [-1, 1]) {
        for (const sy of [-1, 1]) {
          const jet = createSculptedThruster(0.16, 0.42, 0x00e5ff);
          jet.position.set(sx * 0.82, sy * 0.62, 0.55);
          root.add(jet);
        }
      }

      // 3 orbiting 6-sided beveled hexagonal shield plates
      const hexOrbit = new THREE.Group();
      hexOrbit.name = 'HexShieldOrbit_0';
      const hexPts = [];
      for (let k = 0; k < 6; k++) {
        const a = (k * Math.PI) / 3;
        hexPts.push([Math.cos(a) * 0.92, Math.sin(a) * 0.92]);
      }
      const hexFrameGeo = extrudeBeveled('ss_hex_frame', hexPts, 0.12, 0.03, 0);
      const hexPaneGeo = cachedGeo('ss_hex_pane', () => new THREE.CylinderGeometry(0.76, 0.76, 0.05, 6));
      const paneMat = new THREE.MeshStandardMaterial({
        color: 0x00e5ff, emissive: 0x00e5ff, emissiveIntensity: 1.25,
        transparent: true, opacity: 0.72, metalness: 0.1, roughness: 0.1
      });
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2;
        const pGroup = new THREE.Group();
        const frame = new THREE.Mesh(hexFrameGeo, mats.gunmetal);
        const pane = new THREE.Mesh(hexPaneGeo, paneMat);
        pane.rotation.x = Math.PI * 0.5;
        pane.position.z = 0.04;
        pGroup.add(frame, pane);
        pGroup.position.set(Math.cos(a) * 2.18, Math.sin(a) * 2.18, 0);
        pGroup.lookAt(0, 0, 0);
        hexOrbit.add(pGroup);
      }
      root.add(hexOrbit);
      root.userData.hexOrbitGroup = hexOrbit;

    } else if (def.id === 'prism_laser_weaver') {
      // Sleek forward-forked twin-prong violet-crystal starfighter (modeled on regenerated prism_laser_weaver_model_desktop_2.glb)
      const hullGeo = extrudeBeveled('prism_hull', [
        [0, 1.55], [0.46, 0.65], [0.85, -0.45], [0.65, -1.65], [-0.65, -1.65], [-0.85, -0.45], [-0.46, 0.65]
      ], 0.42, 0.07);
      const hull = new THREE.Mesh(hullGeo, mats.darkTitanium);
      const dorsalCrystal = new THREE.Mesh(cachedGeo('prism_crys_top', () => new THREE.OctahedronGeometry(0.42, 0)), glow);
      dorsalCrystal.scale.set(0.65, 0.55, 1.75);
      dorsalCrystal.position.set(0, 0.34, -0.25);
      const rearCrystal = dorsalCrystal.clone();
      rearCrystal.position.set(0, 0.30, 0.78);
      root.add(hull, dorsalCrystal, rearCrystal);

      // Twin forward armored lances with inlaid violet crystal emitters + outboard engine nacelles
      const prongGeo = extrudeBeveled('prism_prong', [
        [0.0, 2.35], [0.28, 1.45], [0.42, -0.85], [0.0, -0.95], [-0.14, 1.15]
      ], 0.24, 0.05);
      const podGeo = extrudeBeveled('prism_pod', [
        [-0.28, 0.85], [0.28, 0.65], [0.34, -1.05], [-0.28, -1.15]
      ], 0.38, 0.05);
      for (const s of [-1, 1]) {
        const prong = new THREE.Mesh(prongGeo, mats.armorPlate);
        prong.position.set(s * 0.58, -0.02, -0.22);
        if (s < 0) prong.scale.x = -1;
        const pCrys = new THREE.Mesh(cachedGeo('prism_crys_nose', () => new THREE.OctahedronGeometry(0.24, 0)), glow);
        pCrys.scale.set(0.62, 0.52, 1.85);
        pCrys.position.set(s * 0.72, 0.14, -1.55);
        const pod = new THREE.Mesh(podGeo, mats.darkTitanium);
        pod.position.set(s * 1.38, 0.02, 0.52);
        const thr = createSculptedThruster(0.28, 0.65, 0xc084fc);
        thr.position.set(s * 1.38, 0.02, 1.55);
        root.add(prong, pCrys, pod, thr);
      }

    } else if (def.id === 'quantum_phase_blink_striker') {
      // Stealth swept-delta strike fighter + twin dramatic wingtip open-prong phase-conduit plasma rails
      const deltaGeo = extrudeBeveled('blink_delta', [
        [0, 2.25], [0.52, 1.05], [2.15, -0.65], [2.05, -1.25], [0.68, -1.45], [-0.68, -1.45], [-2.05, -1.25], [-2.15, -0.65], [-0.52, 1.05]
      ], 0.24, 0.05);
      const hull = new THREE.Mesh(deltaGeo, mats.darkTitanium);
      const spineGeo = extrudeBeveled('blink_spine', [
        [0, 1.85], [0.44, 0.55], [0.52, -1.35], [-0.52, -1.35], [-0.44, 0.55]
      ], 0.34, 0.06);
      const spine = new THREE.Mesh(spineGeo, mats.armorPlate);
      spine.position.y = 0.16;
      const canopyGeo = extrudeBeveled('blink_canopy', [
        [0, 0.95], [0.28, 0.18], [0.22, -0.52], [-0.22, -0.52], [-0.28, 0.18]
      ], 0.18, 0.04);
      const canopy = new THREE.Mesh(canopyGeo, mats.cockpitGlass);
      canopy.position.set(0, 0.38, -0.68);
      root.add(hull, spine, canopy);

      const tailGeo = extrudeBeveled('blink_fin', [
        [0, 0], [0.85, 0], [1.05, 0.72], [0.52, 0.72]
      ], 0.07, 0.02, 0);
      const railGeo = cachedGeo('blink_rail', () => new THREE.CylinderGeometry(0.065, 0.08, 1.55, 6));
      const arcGeo = cachedGeo('blink_arc', () => new THREE.CylinderGeometry(0.05, 0.05, 1.25, 6));
      for (const s of [-1, 1]) {
        const fin = new THREE.Mesh(tailGeo, mats.armorPlate);
        fin.position.set(s * 0.52, 0.28, 0.88);
        fin.rotation.y = Math.PI * 0.5;
        fin.rotation.z = s * 0.38;
        const thr = createSculptedThruster(0.24, 0.62, 0x818cf8);
        thr.position.set(s * 0.42, 0.08, 1.52);
        // Open-prong wingtip phase-conduit emitter
        const topRail = new THREE.Mesh(railGeo, mats.gunmetal);
        topRail.rotation.x = Math.PI * 0.5;
        topRail.position.set(s * 2.15, 0.14, 0.18);
        const botRail = topRail.clone();
        botRail.position.y = -0.14;
        const plasma = new THREE.Mesh(arcGeo, getGlowMat(0x38bdf8, 2.2));
        plasma.rotation.x = Math.PI * 0.5;
        plasma.position.set(s * 2.15, 0.0, 0.08);
        root.add(fin, thr, topRail, botRail, plasma);
      }
      root.userData.isPhaseBlinkStriker = true;

    } else if (def.id === 'grav_mine_minelayer') {
      // Heavy multi-bulkhead industrial hull + bolted 3-stanchion deployment gantry + 3 OPEN-PINCHER HEX CRADLES
      // holding 3 cleanly separated spiky metallic gravity mines (exact match to grav_mine_minelayer_model_desktop_6.glb!)
      const hullGeo = extrudeBeveled('ml_hull', [
        [0.42, 2.05], [1.05, 1.55], [1.18, -1.65], [0.78, -2.05], [-0.78, -2.05], [-1.18, -1.65], [-1.05, 1.55], [-0.42, 2.05]
      ], 0.82, 0.10);
      const hull = new THREE.Mesh(hullGeo, mats.darkTitanium);
      hull.position.y = 0.65;
      const spineGeo = extrudeBeveled('ml_spine', [
        [0.32, 1.85], [0.58, 1.25], [0.64, -1.55], [-0.64, -1.55], [-0.58, 1.25], [-0.32, 1.85]
      ], 0.36, 0.07);
      const spine = new THREE.Mesh(spineGeo, mats.armorPlate);
      spine.position.y = 1.12;
      root.add(hull, spine);

      // Quad rear crimson-orange thrusters + armored side pods
      for (const s of [-1, 1]) {
        const sidePod = new THREE.Mesh(
          extrudeBeveled('ml_sidepod', [[-0.32, 0.85], [0.32, 0.72], [0.36, -0.95], [-0.32, -1.05]], 0.56, 0.06),
          mats.armorPlate
        );
        sidePod.position.set(s * 1.48, 0.68, 0.35);
        root.add(sidePod);
        for (const ty of [0.46, 0.88]) {
          const thr = createSculptedThruster(0.24, 0.58, 0xef4444);
          thr.position.set(s * 0.62, ty, 2.15);
          root.add(thr);
        }
      }
      addMachinedManifolds(root, 1.65, 0.68, 0.25, 0xef4444, 0.92);

      // Bolted underbelly 3-bay open-pincher mine deployment apparatus (matches approved desktop_6.glb!)
      const beam = new THREE.Mesh(cachedGeo('ml_beam', () => new THREE.BoxGeometry(0.28, 0.28, 3.35)), mats.gunmetal);
      beam.position.set(0, -0.22, 0.0);
      root.add(beam);
      const stanchGeo = cachedGeo('ml_stanch', () => new THREE.BoxGeometry(0.22, 0.62, 0.24));
      const pistonGeo = cachedGeo('ml_piston', () => new THREE.CylinderGeometry(0.14, 0.14, 0.32, 10));
      // Open-bottom hexagonal claw ring (two mirrored C-halves with crisp bottom pincher opening!)
      const clawHalfGeo = extrudeBeveled('ml_claw_half', [
        [0.08, 0.48], [0.52, 0.16], [0.48, -0.32], [0.14, -0.54], [0.14, -0.40],
        [0.36, -0.24], [0.39, 0.10], [0.06, 0.36]
      ], 0.14, 0.025, 0);

      for (const zSlot of [-1.18, 0.0, 1.18]) {
        const stanch = new THREE.Mesh(stanchGeo, mats.armorPlate);
        stanch.position.set(0, 0.14, zSlot);
        const piston = new THREE.Mesh(pistonGeo, getGlowMat(0xf97316, 1.9));
        piston.position.set(0, -0.46, zSlot);
        const cradle = new THREE.Group();
        cradle.position.set(0, -0.96, zSlot);
        cradle.rotation.y = Math.PI * 0.5;
        const leftPincher = new THREE.Mesh(clawHalfGeo, mats.armorPlate);
        const rightPincher = new THREE.Mesh(clawHalfGeo, mats.armorPlate);
        rightPincher.scale.x = -1;
        cradle.add(leftPincher, rightPincher);

        const heldMine = buildSpikyGravityMine(0.36);
        heldMine.position.set(0, -1.02, zSlot);
        root.add(stanch, piston, cradle, heldMine);
      }
      root.userData.isMinelayer = true;

    } else if (def.id === 'quantum_battle_cruiser') {
      // Heavy stepped beveled capital warship + dorsal bridge + amber radiator louvers + 6 articulated twin-barrel flank turrets
      const mainHullGeo = extrudeBeveled('cruiser_hull', [
        [0.38, 3.15], [0.95, 2.35], [1.65, 0.45], [1.85, -1.65], [1.15, -2.85], [-1.15, -2.85], [-1.85, -1.65], [-1.65, 0.45], [-0.95, 2.35], [-0.38, 3.15]
      ], 0.88, 0.12);
      const mainHull = new THREE.Mesh(mainHullGeo, mats.darkTitanium);
      const upperDeckGeo = extrudeBeveled('cruiser_deck', [
        [0.24, 2.35], [0.85, 1.25], [1.05, -1.55], [0.75, -2.35], [-0.75, -2.35], [-1.05, -1.55], [-0.85, 1.25], [-0.24, 2.35]
      ], 0.36, 0.08);
      const upperDeck = new THREE.Mesh(upperDeckGeo, mats.armorPlate);
      upperDeck.position.y = 0.56;
      const bridgeGeo = extrudeBeveled('cruiser_bridge', [
        [0.22, 0.65], [0.56, 0.15], [0.52, -0.68], [-0.52, -0.68], [-0.56, 0.15], [-0.22, 0.65]
      ], 0.44, 0.06);
      const bridge = new THREE.Mesh(bridgeGeo, mats.darkTitanium);
      bridge.position.set(0, 0.96, 0.72);
      const bridgeGlass = new THREE.Mesh(cachedGeo('cruiser_bglass', () => new THREE.BoxGeometry(0.76, 0.14, 0.28)), getGlowMat(0x38bdf8, 1.4));
      bridgeGlass.position.set(0, 1.04, 0.12);
      root.add(mainHull, upperDeck, bridge, bridgeGlass);

      // Glowing amber reactor radiator banks + cyan stern engines
      addMachinedManifolds(root, 1.08, 0.64, 0.15, 0xfbbf24, 1.15);
      for (const tx of [-0.72, 0.0, 0.72]) {
        const thr = createSculptedThruster(0.30, 0.68, 0x38bdf8);
        thr.position.set(tx, 0.10, 2.95);
        root.add(thr);
      }

      // 6 articulated twin-barrel flank turret weapon pods
      const turrets = [];
      const turretBaseGeo = cachedGeo('cruiser_tbase', () => new THREE.CylinderGeometry(0.24, 0.30, 0.28, 8));
      const barrelGeo = cachedGeo('cruiser_tbar', () => new THREE.CylinderGeometry(0.04, 0.045, 0.92, 6));
      for (const side of [-1, 1]) {
        for (const zPos of [-1.25, -0.15, 1.05]) {
          const tGroup = new THREE.Group();
          const tBase = new THREE.Mesh(turretBaseGeo, mats.gunmetal);
          const b1 = new THREE.Mesh(barrelGeo, mats.armorPlate);
          b1.rotation.x = Math.PI * 0.5;
          b1.position.set(-0.08, 0.04, -0.45);
          const b2 = b1.clone();
          b2.position.x = 0.08;
          const tip = new THREE.Mesh(cachedGeo('cruiser_ttip', () => new THREE.SphereGeometry(0.06, 6, 6)), glow);
          tip.position.set(0, 0.04, -0.92);
          tGroup.add(tBase, b1, b2, tip);
          tGroup.position.set(side * (zPos < -0.5 ? 1.25 : 1.72), 0.24, zPos);
          root.add(tGroup);
          turrets.push(tGroup);
        }
      }
      root.userData.flankTurrets = turrets;
    }

    // Auto-normalize archetype to cohesive per-scene & per-device metric size via Box3 before attaching fire decal
    const normInfo = normalizeToSceneScale(root, def.targetMaxMeters, {
      fineTune: def.fineTune || 1.0,
      groundToZero: false,
      applyDeviceScale: true
    });

    // Programmatic ON/OFF Weapon-Fire Surface Decal
    const fireDecal = createWeaponFireDecalOverlay(def.color);
    fireDecal.position.set(0, 0, -2.05);
    root.add(fireDecal);
    root.userData.weaponFireDecal = fireDecal;
    root.userData.archetypeId = def.id;
    root.userData.archetypeName = def.name;
    root.userData.sceneScaleInfo = normInfo;
    return root;
  }

  function setWeaponFireDecalVisible(enemyMesh, visible) {
    if (!enemyMesh) return;
    const decal = enemyMesh.userData?.weaponFireDecal || enemyMesh.getObjectByName('Decal_EnemyWeaponFire_0');
    if (decal) decal.visible = Boolean(visible);
  }

  function spawnPhaseGhostPreview(destPos) {
    if (!scene || !destPos) return;
    const geo = new THREE.OctahedronGeometry(1.55, 1);
    const mat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8, wireframe: true, transparent: true, opacity: 0.92, blending: THREE.AdditiveBlending
    });
    const ghost = new THREE.Mesh(geo, mat);
    ghost.position.copy(destPos);
    ghost.name = 'PhaseBlinkGhost_0';
    scene.add(ghost);
    activePhaseGhosts.push({ mesh: ghost, geo, mat, life: 0.40, maxLife: 0.40 });
  }

  function deployProximityGravMine(originPos) {
    if (!originPos) return;
    if (typeof window !== 'undefined' && window.week5MagneticMines && typeof window.week5MagneticMines.spawnMine === 'function') {
      window.week5MagneticMines.spawnMine(originPos);
      return;
    }
    if (!scene || activeMines.length >= 12) return;
    const mine = buildSpikyGravityMine(0.62);
    mine.position.copy(originPos);
    mine.name = 'ProximityGravMine_0';
    scene.add(mine);
    activeMines.push({ mesh: mine, life: 12.0 });
  }

  function applyKitbashToEnemy(enemy, forcedArchetypeId = null) {
    if (!enemy || !enemy.mesh || enemy._w5Kitbashed) return;
    const idx = Math.abs((enemy.swarmIndex || 0) + (enemy.waveNumber || 1) * 3) % ENEMY_ARCHETYPES.length;
    const def = forcedArchetypeId
      ? (ENEMY_ARCHETYPES.find(a => a.id === forcedArchetypeId) || ENEMY_ARCHETYPES[idx])
      : ENEMY_ARCHETYPES[idx];

    const kitMesh = buildArchetypeMesh(def.id);
    // CRITICAL: divide by steady-state enemy.baseScale (NOT transient rush-in enemy.mesh.scale.x which starts at 0.12!)
    // so enemies grow cleanly 10% -> 100% of their exact Box3-normalized targetMaxMeters without 10x scale blowup!
    const steadyParentScale = Math.max(0.5, Number(enemy.baseScale) || 1.0);
    kitMesh.scale.multiplyScalar(1.0 / steadyParentScale);
    enemy.mesh.children.forEach(ch => {
      if (ch && ch.name && !ch.name.toLowerCase().includes('shield')) {
        ch.visible = false;
      }
    });
    enemy.mesh.add(kitMesh);
    enemy._w5Kitbashed = true;
    enemy.archetypeId = def.id;
    enemy.archetypeName = def.name;
    enemy._w5KitMesh = kitMesh;
    enemy._nextAbilityAt = performance.now() + 2600 + Math.random() * 2400;
    if (def.shields > 0 && !(enemy.currentShieldHits > 0)) {
      enemy.currentShieldHits = def.shields;
      enemy.maxShieldHits = def.shields;
    }
  }

  function spawnAll8ArchetypesShowcase(spawnWaveFn) {
    const pPos = getPlayerPosition().clone();
    const enemies = getActiveEnemies();
    if (enemies.length < 8 && typeof spawnWaveFn === 'function') {
      spawnWaveFn(8 - enemies.length, { wave_number: 1, enemy_count: 8 - enemies.length });
    }
    const live = getActiveEnemies().filter(e => e && e.isActive !== false && e.mesh);
    ENEMY_ARCHETYPES.forEach((arch, i) => {
      const e = live[i];
      if (!e) return;
      e._w5Kitbashed = false;
      if (e._w5KitMesh && e._w5KitMesh.parent) e._w5KitMesh.parent.remove(e._w5KitMesh);
      applyKitbashToEnemy(e, arch.id);
      const col = (i % 4) - 1.5;
      const row = i < 4 ? 1 : -1;
      e.mesh.position.set(pPos.x + col * 5.6, pPos.y + row * 3.4, pPos.z - 17.5 - (i % 2) * 2.0);
    });
    onToast('PROCEDURAL KITBASHER: ALL 8 SLEEK SCI-FI ARCHETYPES DEPLOYED!', 2400);
  }

  function update(delta, elapsedSec) {
    if (!state || !state.hasStarted || state.isPaused || state.isGameOver) return;
    const dt = Math.min(0.05, Math.max(0.001, delta || 0.016));
    const now = performance.now();
    const enemies = getActiveEnemies();

    for (const e of enemies) {
      if (!e || !e.mesh || e.isActive === false || e.mesh.userData?.inPool) continue;
      if (!e._w5Kitbashed) {
        applyKitbashToEnemy(e);
      }
      const km = e._w5KitMesh;
      if (!km) continue;

      if (km.userData.hexOrbitGroup) {
        km.userData.hexOrbitGroup.rotation.z += dt * 1.9;
        km.userData.hexOrbitGroup.rotation.y += dt * 0.7;
      }
      if (km.userData.flankTurrets) {
        km.userData.flankTurrets.forEach((t, ti) => {
          t.rotation.y = Math.sin(elapsedSec * 1.5 + ti) * 0.35;
        });
      }
      if (km.userData.weaponFireDecal) {
        const firingSoon = e.nextShotTime && Math.abs(e.nextShotTime - now) < 280;
        km.userData.weaponFireDecal.visible = Boolean(firingSoon);
        if (firingSoon) km.userData.weaponFireDecal.rotation.z += dt * 9.0;
      }

      if (now >= (e._nextAbilityAt || 0)) {
        e._nextAbilityAt = now + 4200 + Math.random() * 2000;
        if (km.userData.isPhaseBlinkStriker && !e._pendingBlinkDest) {
          const dest = e.mesh.position.clone().add(new THREE.Vector3((Math.random() - 0.5) * 9.0, (Math.random() - 0.5) * 4.5, 0));
          e._pendingBlinkDest = dest;
          e._blinkExecuteAt = now + 400; // exact 0.40s wireframe ghost preview
          spawnPhaseGhostPreview(dest);
        } else if (km.userData.isMinelayer) {
          deployProximityGravMine(e.mesh.position.clone().add(new THREE.Vector3(0, -1.4, 0)));
        }
      }
      if (e._pendingBlinkDest && now >= e._blinkExecuteAt) {
        e.mesh.position.copy(e._pendingBlinkDest);
        e._pendingBlinkDest = null;
      }
    }

    for (let i = activePhaseGhosts.length - 1; i >= 0; i--) {
      const g = activePhaseGhosts[i];
      g.life -= dt;
      g.mesh.rotation.y += dt * 6.5;
      g.mat.opacity = Math.max(0, g.life / g.maxLife);
      if (g.life <= 0) {
        if (scene) scene.remove(g.mesh);
        g.geo.dispose();
        g.mat.dispose();
        activePhaseGhosts.splice(i, 1);
      }
    }

    for (let i = activeMines.length - 1; i >= 0; i--) {
      const m = activeMines[i];
      m.life -= dt;
      m.mesh.rotation.y += dt * 1.4;
      m.mesh.rotation.x += dt * 0.8;
      if (m.life <= 0) {
        if (scene) scene.remove(m.mesh);
        activeMines.splice(i, 1);
      }
    }
  }

  return {
    ENEMY_ARCHETYPES,
    buildArchetypeMesh,
    buildSpikyGravityMine,
    applyKitbashToEnemy,
    setWeaponFireDecalVisible,
    spawnPhaseGhostPreview,
    deployProximityGravMine,
    spawnAll8ArchetypesShowcase,
    update
  };
}
