/**
 * Wormhole XR — Week 5 Prompt d:
 * Procedural Modular Enemy Kitbasher & 8 Distinct Sci-Fi Archetypes
 * Modeled directly on the 8 approved Meshy/Blender .glb models:
 *  1. Warp Recon Scout
 *  2. Event Horizon Torpedo Bomber
 *  3. Aegis Orbital Interceptor
 *  4. Singularity Shield-Sphere (3 orbiting 6-sided hexagonal shield plates)
 *  5. Prism Laser Weaver
 *  6. Quantum Phase-Blink Striker (0.40s glowing wireframe teleport ghost preview)
 *  7. Grav-Mine Minelayer (deploys proximity gravity mines in space)
 *  8. Quantum Battle-Cruiser (elite multi-part flank turret weapon pods)
 *
 * Includes programmatic on/off weapon-fire decals (`setWeaponFireDecalVisible`).
 *
 * Calm Chess Games / Wormhole XR (C) 2026
 */

import * as THREE from 'three';

export const ENEMY_ARCHETYPES = [
  { id: 'warp_recon_scout',             name: 'Warp Recon Scout',             color: 0x00f0ff, accentHex: '#00f0ff', scale: 1.0, hits: 1, shields: 0 },
  { id: 'event_horizon_torpedo_bomber', name: 'Event Horizon Torpedo Bomber', color: 0xff8c1a, accentHex: '#ff8c1a', scale: 1.35, hits: 3, shields: 0 },
  { id: 'aegis_orbital_interceptor',    name: 'Aegis Orbital Interceptor',    color: 0x3b82f6, accentHex: '#3b82f6', scale: 1.15, hits: 2, shields: 1 },
  { id: 'singularity_shield_sphere',    name: 'Singularity Shield-Sphere',    color: 0x00e5ff, accentHex: '#00e5ff', scale: 1.25, hits: 2, shields: 3 },
  { id: 'prism_laser_weaver',           name: 'Prism Laser Weaver',           color: 0xc084fc, accentHex: '#c084fc', scale: 1.2, hits: 2, shields: 1 },
  { id: 'quantum_phase_blink_striker',  name: 'Quantum Phase-Blink Striker',  color: 0x38bdf8, accentHex: '#818cf8', scale: 1.2, hits: 2, shields: 1 },
  { id: 'grav_mine_minelayer',          name: 'Grav-Mine Minelayer',          color: 0xef4444, accentHex: '#f97316', scale: 1.45, hits: 4, shields: 1 },
  { id: 'quantum_battle_cruiser',       name: 'Quantum Battle-Cruiser',       color: 0xfbbf24, accentHex: '#fbbf24', scale: 2.0, hits: 6, shields: 2 }
];

// Shared reusable dark-titanium & metallic PBR materials
function makeSharedMaterials() {
  return {
    darkTitanium: new THREE.MeshStandardMaterial({
      color: 0x2a313d,
      metalness: 0.86,
      roughness: 0.30
    }),
    armorPlate: new THREE.MeshStandardMaterial({
      color: 0x3c4657,
      metalness: 0.82,
      roughness: 0.34
    }),
    cockpitGlass: new THREE.MeshStandardMaterial({
      color: 0x0b1628,
      metalness: 0.95,
      roughness: 0.12,
      emissive: 0x082f49,
      emissiveIntensity: 0.35
    }),
    gunmetal: new THREE.MeshStandardMaterial({
      color: 0x1e242e,
      metalness: 0.90,
      roughness: 0.25
    })
  };
}

const sharedFireDecalTexCache = new Map();
const sharedFireDecalGeo = new THREE.PlaneGeometry(1.4, 1.4);

function createWeaponFireDecalOverlay(colorHex) {
  let tex = sharedFireDecalTexCache.get(colorHex);
  if (!tex) {
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 64;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
    const css = '#' + colorHex.toString(16).padStart(6, '0');
    g.addColorStop(0.0, '#ffffff');
    g.addColorStop(0.35, css);
    g.addColorStop(1.0, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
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

  function getGlowMat(colorHex, intensity = 1.1) {
    const key = `${colorHex}_${intensity}`;
    if (!glowMatCache.has(key)) {
      glowMatCache.set(key, new THREE.MeshStandardMaterial({
        color: colorHex,
        emissive: colorHex,
        emissiveIntensity: intensity,
        metalness: 0.3,
        roughness: 0.2
      }));
    }
    return glowMatCache.get(key);
  }

  // Modular Kitbasher Primitives
  function addSideManifolds(parent, xOffset, yOffset, zOffset, colorHex, scale = 1.0) {
    const glow = getGlowMat(colorHex, 1.35);
    for (const side of [-1, 1]) {
      const ventHousing = new THREE.Mesh(new THREE.BoxGeometry(0.32 * scale, 0.42 * scale, 0.95 * scale), mats.gunmetal);
      ventHousing.position.set(side * xOffset, yOffset, zOffset);
      const ventCore = new THREE.Mesh(new THREE.BoxGeometry(0.36 * scale, 0.24 * scale, 0.72 * scale), glow);
      ventCore.position.set(side * (xOffset + 0.03 * scale), yOffset, zOffset);
      parent.add(ventHousing, ventCore);
    }
  }

  function addAngledWingPods(parent, spanX, zOff, tiltZ, colorHex, lengthZ = 1.9) {
    const glow = getGlowMat(colorHex, 1.1);
    for (const side of [-1, 1]) {
      const pod = new THREE.Group();
      const blade = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.20, lengthZ), mats.armorPlate);
      const strut = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.16, 0.45), mats.gunmetal);
      strut.position.x = -side * 0.55;
      const trim = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.12, lengthZ * 0.92), glow);
      trim.position.x = side * 0.56;
      pod.add(blade, strut, trim);
      pod.position.set(side * spanX, 0, zOff);
      pod.rotation.z = side * tiltZ;
      parent.add(pod);
    }
  }

  function buildArchetypeMesh(archetypeId) {
    const def = ENEMY_ARCHETYPES.find(a => a.id === archetypeId) || ENEMY_ARCHETYPES[0];
    const root = new THREE.Group();
    root.name = `Kitbash_${def.id}`;
    const glow = getGlowMat(def.color, 1.3);

    if (def.id === 'warp_recon_scout') {
      // Compact faceted dark-titanium drone core + twin angled wing pods + glowing cyan manifolds
      const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.95, 1), mats.darkTitanium);
      core.scale.set(0.95, 0.62, 1.55);
      const cockpit = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.36, 0.95), mats.cockpitGlass);
      cockpit.position.set(0, 0.32, -0.35);
      const eye = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.25, 10), glow);
      eye.rotation.x = Math.PI * 0.5;
      eye.position.set(0, 0.0, -1.4);
      root.add(core, cockpit, eye);
      addAngledWingPods(root, 1.45, 0.2, -0.18, def.color, 1.85);
      addSideManifolds(root, 0.85, 0.05, 0.55, def.color, 0.95);
    } else if (def.id === 'event_horizon_torpedo_bomber') {
      // Heavy winged bomber + underwing glowing amber-orange plasma torpedoes + orange manifolds
      const hull = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.82, 3.1), mats.darkTitanium);
      const nose = new THREE.Mesh(new THREE.ConeGeometry(0.82, 1.35, 6), mats.armorPlate);
      nose.rotation.x = -Math.PI * 0.5;
      nose.position.z = -2.1;
      const canopy = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.34, 1.05), getGlowMat(0xf59e0b, 0.55));
      canopy.position.set(0, 0.44, -0.95);
      root.add(hull, nose, canopy);
      addAngledWingPods(root, 2.05, 0.15, -0.10, 0xff8c1a, 2.35);
      addSideManifolds(root, 0.92, 0.12, 0.4, 0xff8c1a, 1.1);
      // 4 underwing plasma torpedoes
      for (const side of [-1, 1]) {
        for (const ox of [1.45, 2.15]) {
          const torp = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 1.25, 8), mats.gunmetal);
          torp.rotation.x = Math.PI * 0.5;
          torp.position.set(side * ox, -0.35, -0.2);
          const tip = new THREE.Mesh(new THREE.SphereGeometry(0.19, 8, 8), getGlowMat(0xffa500, 1.6));
          tip.position.set(side * ox, -0.35, -0.85);
          root.add(torp, tip);
        }
      }
    } else if (def.id === 'aegis_orbital_interceptor') {
      // Forward-swept razor wing blades + electric cobalt-blue trim + agile core
      const core = new THREE.Mesh(new THREE.ConeGeometry(0.78, 3.2, 6), mats.darkTitanium);
      core.rotation.x = -Math.PI * 0.5;
      const cockpit = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.32, 1.15), mats.cockpitGlass);
      cockpit.position.set(0, 0.34, -0.25);
      root.add(core, cockpit);
      for (const side of [-1, 1]) {
        const razor = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.14, 3.2), mats.armorPlate);
        razor.position.set(side * 1.45, 0, -0.35);
        razor.rotation.y = side * 0.18;
        const edge = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.16, 3.25), glow);
        edge.position.set(side * 1.72, 0, -0.35);
        edge.rotation.y = side * 0.18;
        root.add(razor, edge);
      }
      addSideManifolds(root, 0.88, 0.0, 0.65, 0x3b82f6, 1.0);
    } else if (def.id === 'singularity_shield_sphere') {
      // Armored spherical core + 3 orbiting 6-sided hexagonal shield plates!
      const sphere = new THREE.Mesh(new THREE.IcosahedronGeometry(1.15, 1), mats.darkTitanium);
      const sensorRing = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.09, 8, 18), glow);
      sensorRing.position.z = -1.12;
      const sensorCore = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 10), glow);
      sensorCore.position.z = -1.12;
      root.add(sphere, sensorRing, sensorCore);

      const orbitGroup = new THREE.Group();
      orbitGroup.name = 'HexShieldOrbitGroup';
      const hexMat = new THREE.MeshStandardMaterial({
        color: 0x00f0ff,
        emissive: 0x00d4ff,
        emissiveIntensity: 0.9,
        transparent: true,
        opacity: 0.72,
        side: THREE.DoubleSide
      });
      for (let i = 0; i < 3; i++) {
        const ang = (i / 3) * Math.PI * 2;
        const plateGroup = new THREE.Group();
        const hexFrame = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 0.14, 6), mats.armorPlate);
        hexFrame.rotation.x = Math.PI * 0.5;
        const hexEnergy = new THREE.Mesh(new THREE.CircleGeometry(0.78, 6), hexMat);
        hexEnergy.position.z = -0.09;
        plateGroup.add(hexFrame, hexEnergy);
        plateGroup.position.set(Math.cos(ang) * 2.1, Math.sin(ang) * 1.4, Math.sin(ang) * 0.7);
        plateGroup.lookAt(0, 0, -6);
        orbitGroup.add(plateGroup);
      }
      root.add(orbitGroup);
      root.userData.hexOrbitGroup = orbitGroup;
    } else if (def.id === 'prism_laser_weaver') {
      // Faceted geometric beam ship + violet-magenta crystal prism emitter nodes
      const spine = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.65, 3.0), mats.darkTitanium);
      root.add(spine);
      const crystalMat = getGlowMat(0xc084fc, 1.45);
      for (const side of [-1, 1]) {
        const prong = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.35, 2.3), mats.armorPlate);
        prong.position.set(side * 0.72, 0, -1.25);
        const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.38, 0), crystalMat);
        crystal.scale.set(0.65, 0.65, 1.8);
        crystal.position.set(side * 0.72, 0.12, -2.2);
        root.add(prong, crystal);
      }
      const dorsalCrystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.48, 0), crystalMat);
      dorsalCrystal.scale.set(0.7, 0.55, 1.7);
      dorsalCrystal.position.set(0, 0.45, -0.2);
      root.add(dorsalCrystal);
      addSideManifolds(root, 1.15, 0.0, 0.5, 0xc084fc, 1.05);
    } else if (def.id === 'quantum_phase_blink_striker') {
      // Sleek stealth delta hull + split cyan-violet phase-conduit wingtips
      const delta = new THREE.Mesh(new THREE.ConeGeometry(1.75, 3.2, 4), mats.darkTitanium);
      delta.rotation.x = -Math.PI * 0.5;
      delta.rotation.z = Math.PI * 0.25;
      delta.scale.set(1.25, 0.28, 1.0);
      const canopy = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.30, 1.2), mats.cockpitGlass);
      canopy.position.set(0, 0.28, -0.4);
      root.add(delta, canopy);
      for (const side of [-1, 1]) {
        const conduitOuter = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.22, 1.85), mats.gunmetal);
        conduitOuter.position.set(side * 1.95, 0, 0.15);
        const conduitGlow = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.16, 1.65), getGlowMat(side > 0 ? 0x00f0ff : 0xa855f7, 1.55));
        conduitGlow.position.set(side * 1.95, 0, -0.05);
        root.add(conduitOuter, conduitGlow);
      }
      addSideManifolds(root, 0.75, 0.05, 1.15, 0x38bdf8, 0.85);
      root.userData.isPhaseBlinkStriker = true;
    } else if (def.id === 'grav_mine_minelayer') {
      // Heavy armored bulkheads + twin pods + underbelly spiked gravity mine rack
      const bulk = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.15, 3.4), mats.darkTitanium);
      const bridge = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.45, 1.1), mats.armorPlate);
      bridge.position.set(0, 0.72, 0.2);
      root.add(bulk, bridge);
      addSideManifolds(root, 1.28, 0.05, 0.65, 0xf97316, 1.2);
      for (let m = -1; m <= 1; m++) {
        const mine = new THREE.Mesh(new THREE.DodecahedronGeometry(0.36, 0), mats.gunmetal);
        mine.position.set(0, -0.82, m * 0.85);
        const mineCore = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 8), getGlowMat(0xef4444, 1.5));
        mineCore.position.copy(mine.position);
        root.add(mine, mineCore);
      }
      root.userData.isMinelayer = true;
    } else {
      // Quantum Battle-Cruiser: massive elite warship with articulated flank turret weapon pods
      const mainHull = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.1, 5.2), mats.darkTitanium);
      const bow = new THREE.Mesh(new THREE.ConeGeometry(1.25, 2.2, 4), mats.armorPlate);
      bow.rotation.x = -Math.PI * 0.5;
      bow.rotation.z = Math.PI * 0.25;
      bow.scale.set(1.15, 0.55, 1.0);
      bow.position.z = -3.4;
      const commandTower = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.85, 1.4), mats.armorPlate);
      commandTower.position.set(0, 0.85, 0.8);
      root.add(mainHull, bow, commandTower);
      addSideManifolds(root, 1.25, 0.15, 1.2, 0xfbbf24, 1.35);
      addSideManifolds(root, 1.25, -0.15, -0.3, 0x00f0ff, 1.15);
      // 4 articulated flank turret weapon pods
      const turrets = [];
      for (const side of [-1, 1]) {
        for (const tz of [-1.2, 0.65]) {
          const tGroup = new THREE.Group();
          const base = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.44, 0.35, 8), mats.gunmetal);
          const barrelL = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 1.25, 6), mats.armorPlate);
          barrelL.rotation.x = Math.PI * 0.5;
          barrelL.position.set(-0.14, 0.05, -0.65);
          const barrelR = barrelL.clone();
          barrelR.position.x = 0.14;
          tGroup.add(base, barrelL, barrelR);
          tGroup.position.set(side * 1.42, 0.25, tz);
          root.add(tGroup);
          turrets.push(tGroup);
        }
      }
      root.userData.flankTurrets = turrets;
    }

    // Programmatic weapon-fire surface overlay decal (ON while firing, OFF when stopped)
    const fireDecal = createWeaponFireDecalOverlay(def.color);
    fireDecal.position.set(0, 0, -1.75);
    root.add(fireDecal);
    root.userData.weaponFireDecal = fireDecal;
    root.userData.archetypeId = def.id;
    root.userData.archetypeName = def.name;
    root.scale.setScalar(def.scale);
    return root;
  }

  function setWeaponFireDecalVisible(mesh, visible) {
    if (!mesh || !mesh.userData || !mesh.userData.weaponFireDecal) return false;
    mesh.userData.weaponFireDecal.visible = Boolean(visible);
    return mesh.userData.weaponFireDecal.visible;
  }

  function spawnPhaseGhostPreview(destPos) {
    if (!scene) return;
    const ghostGeo = new THREE.OctahedronGeometry(1.5, 1);
    const ghostMat = new THREE.MeshBasicMaterial({
      color: 0x00ffff,
      wireframe: true,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending
    });
    const ghost = new THREE.Mesh(ghostGeo, ghostMat);
    ghost.name = 'PhaseBlink_WireframeGhost_040s';
    ghost.position.copy(destPos);
    scene.add(ghost);
    activePhaseGhosts.push({ mesh: ghost, geo: ghostGeo, mat: ghostMat, life: 0.40, maxLife: 0.40 });
  }

  function deployProximityGravMine(originPos) {
    if (!scene || activeMines.length >= 10) return;
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.DodecahedronGeometry(0.7, 0), mats.gunmetal);
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.42, 10, 10), getGlowMat(0xef4444, 1.5));
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(1.3, 0.07, 6, 18),
      new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending })
    );
    g.add(body, core, ring);
    g.position.copy(originPos);
    scene.add(g);
    activeMines.push({ mesh: g, life: 12.0 });
  }

  // Upgrade any active enemy mesh in-place with its matching procedural kitbashed archetype geometry
  function applyKitbashToEnemy(enemy, forcedArchetypeId = null) {
    if (!enemy || !enemy.mesh || enemy._w5Kitbashed) return;
    const idx = Math.floor(Math.random() * ENEMY_ARCHETYPES.length);
    const def = forcedArchetypeId
      ? (ENEMY_ARCHETYPES.find(a => a.id === forcedArchetypeId) || ENEMY_ARCHETYPES[idx])
      : ENEMY_ARCHETYPES[idx];

    const kitMesh = buildArchetypeMesh(def.id);
    // Normalize relative to parent mesh scale so kitbashed ships keep crisp proportions and zero overdraw
    const parentScale = Math.max(0.5, Number(enemy.mesh.scale && enemy.mesh.scale.x) || 1.0);
    kitMesh.scale.multiplyScalar(1.0 / parentScale);
    // Hide legacy child geometry and attach crisp procedural kitbash model cleanly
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

  // Showcase helper: spawn all 8 archetypes cleanly in a crisp showcase arc within <= 10,000 km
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
    onToast('PROCEDURAL KITBASHER: ALL 8 SCI-FI ARCHETYPES DEPLOYED!', 2400);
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

      // Animate Singularity Shield-Sphere 3 orbiting hexagonal plates
      if (km.userData.hexOrbitGroup) {
        km.userData.hexOrbitGroup.rotation.z += dt * 1.9;
        km.userData.hexOrbitGroup.rotation.y += dt * 0.7;
      }
      // Animate Battle-Cruiser flank turrets tracking player
      if (km.userData.flankTurrets) {
        km.userData.flankTurrets.forEach((t, ti) => {
          t.rotation.y = Math.sin(elapsedSec * 1.5 + ti) * 0.35;
        });
      }
      // Pulse weapon-fire surface decal ON briefly during fire windows, OFF otherwise
      if (km.userData.weaponFireDecal) {
        const firingSoon = e.nextShotTime && Math.abs(e.nextShotTime - now) < 280;
        km.userData.weaponFireDecal.visible = Boolean(firingSoon);
        if (firingSoon) km.userData.weaponFireDecal.rotation.z += dt * 9.0;
      }

      // Archetype special behaviors: Phase-Blink 0.40s wireframe ghost & Grav-Mine deployment
      if (now >= (e._nextAbilityAt || 0)) {
        e._nextAbilityAt = now + 4200 + Math.random() * 2000;
        if (km.userData.isPhaseBlinkStriker && !e._pendingBlinkDest) {
          const dest = e.mesh.position.clone().add(new THREE.Vector3((Math.random() - 0.5) * 9.0, (Math.random() - 0.5) * 4.5, 0));
          e._pendingBlinkDest = dest;
          e._blinkExecuteAt = now + 400; // exact 0.40-second wireframe ghost preview!
          spawnPhaseGhostPreview(dest);
        } else if (km.userData.isMinelayer) {
          deployProximityGravMine(e.mesh.position.clone().add(new THREE.Vector3(0, -1.2, 0)));
        }
      }
      if (e._pendingBlinkDest && now >= e._blinkExecuteAt) {
        e.mesh.position.copy(e._pendingBlinkDest);
        e._pendingBlinkDest = null;
      }
    }

    // Update 0.40s Phase-Blink wireframe ghosts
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

    // Update deployed proximity gravity mines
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
    applyKitbashToEnemy,
    setWeaponFireDecalVisible,
    spawnPhaseGhostPreview,
    deployProximityGravMine,
    spawnAll8ArchetypesShowcase,
    update
  };
}
