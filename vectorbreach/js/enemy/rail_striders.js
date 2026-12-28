import * as THREE from 'three';
import {
  ENEMY_SPEED_MULTIPLIER,
  createStunRing,
  enableShadows,
  makeArmorMaterial,
  makeEmissiveMat,
  setEnemyOpacity,
} from './enemy_shared.js';

export const RAIL_STRIDERS_CONFIG = {
  kind: 'rail_striders',
  level: 2,
  poolSize: 12,
  radius: 1.85,
  basePoints: 260,
};

let cachedRailStriderGeos = null;

function createHullProfileGeo() {
  // Angular sloped insectoid-mech hull in YZ profile extruded along X
  const shape = new THREE.Shape();
  shape.moveTo(-1.12, -0.18);
  shape.lineTo(0.86, -0.2);
  shape.lineTo(1.22, -0.04);
  shape.lineTo(1.06, 0.16);
  shape.lineTo(0.42, 0.44);
  shape.lineTo(-0.78, 0.46);
  shape.lineTo(-1.18, 0.22);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.78,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.06,
    bevelSegments: 1,
  });
  geo.rotateY(-Math.PI / 2);
  geo.translate(0.39, 0, 0);
  return geo;
}

function getRailStriderGeometries() {
  if (cachedRailStriderGeos) return cachedRailStriderGeos;

  const railBarrel = new THREE.CylinderGeometry(0.065, 0.075, 1.38, 8);
  railBarrel.rotateX(Math.PI / 2);

  const railPlasmaCore = new THREE.CylinderGeometry(0.042, 0.042, 0.96, 8);
  railPlasmaCore.rotateX(Math.PI / 2);

  const chinBarrel = new THREE.CylinderGeometry(0.032, 0.036, 0.46, 6);
  chinBarrel.rotateX(Math.PI / 2);

  const rearThruster = new THREE.CylinderGeometry(0.15, 0.19, 0.42, 10);
  rearThruster.rotateX(Math.PI / 2);

  const thrusterCore = new THREE.ConeGeometry(0.13, 0.34, 10);
  thrusterCore.rotateX(-Math.PI / 2);

  cachedRailStriderGeos = {
    hull: createHullProfileGeo(),
    noseCowl: new THREE.BoxGeometry(0.56, 0.26, 0.68),
    visorSlit: new THREE.BoxGeometry(0.46, 0.065, 0.08),
    cheekLight: new THREE.BoxGeometry(0.045, 0.045, 0.22),
    sidePod: new THREE.BoxGeometry(0.32, 0.34, 1.24),
    reactorFrame: new THREE.BoxGeometry(0.48, 0.12, 0.62),
    reactorCore: new THREE.BoxGeometry(0.34, 0.1, 0.46),
    reactorHot: new THREE.BoxGeometry(0.2, 0.11, 0.3),
    reactorLouver: new THREE.BoxGeometry(0.4, 0.03, 0.05),
    rearThruster,
    thrusterCore,
    turretBase: new THREE.CylinderGeometry(0.26, 0.32, 0.26, 10),
    turretYoke: new THREE.BoxGeometry(0.68, 0.26, 0.56),
    cannonHousing: new THREE.BoxGeometry(0.24, 0.24, 0.72),
    railBarrel,
    railPlasmaCore,
    railShroud: new THREE.BoxGeometry(0.06, 0.18, 1.05),
    muzzleGlow: new THREE.SphereGeometry(0.095, 10, 8),
    chinBarrel,
    jointSphere: new THREE.SphereGeometry(0.12, 8, 8),
    femur: new THREE.BoxGeometry(0.16, 0.16, 0.68),
    tibia: new THREE.BoxGeometry(0.14, 0.78, 0.18),
    footSki: new THREE.BoxGeometry(0.22, 0.1, 0.62),
    footGlow: new THREE.BoxGeometry(0.06, 0.04, 0.34),
  };
  return cachedRailStriderGeos;
}

/**
 * Procedural 3D Rail Strider rig modeled after rail_striders_enemy_card_1.png:
 * - Articulated 6-legged gunmetal strider mech with ski footpads & cyan trim
 * - Sloped armored nose with cyan V-visor slit & twin chin barrels
 * - Glowing molten-orange dorsal reactor vent & twin rear thrusters
 * - Dorsal turret mounting twin purple-plasma railgun cannons
 *
 * Local axes: +Z faces the player, +Y is dorsal up, +/-X is lateral span.
 */
export function createRailStridersRig(assets) {
  const g = getRailStriderGeometries();
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  const clawPivot = new THREE.Group();
  const turretPivot = new THREE.Group();
  root.add(bodyPivot);
  bodyPivot.add(clawPivot);

  const hullMat = makeArmorMaterial(assets, 0x61738e, 0.48, 0.34, 0x1a263e, 0.58);
  const darkMat = makeArmorMaterial(assets, 0x323d52, 0.44, 0.44, 0x101828, 0.45);
  const trimMat = makeArmorMaterial(assets, 0x869ab8, 0.54, 0.26, 0x243658, 0.65);

  const cyanVisorMat = makeEmissiveMat(0x2cf5ff, 3.0, 0.14);
  const reactorOuterMat = makeEmissiveMat(0xff7b1a, 3.2, 0.15);
  const reactorHotMat = makeEmissiveMat(0xffd25a, 4.4, 0.12);
  const thrusterMat = makeEmissiveMat(0xff8c24, 2.8, 0.16);
  const retroMat = makeEmissiveMat(0x2cf5ff, 0.5, 0.18);
  const plasmaRailMat = makeEmissiveMat(0xc04dff, 3.4, 0.14);
  const plasmaMuzzleMat = makeEmissiveMat(0xe89eff, 4.2, 0.12);

  const thrusterMats = [thrusterMat];
  const reverseThrusterMats = [retroMat];
  const allMaterials = [
    hullMat,
    darkMat,
    trimMat,
    cyanVisorMat,
    reactorOuterMat,
    reactorHotMat,
    thrusterMat,
    retroMat,
    plasmaRailMat,
    plasmaMuzzleMat,
  ];

  // 1. MAIN CHASSIS & SLOPED NOSE WITH CYAN VISOR
  const hull = new THREE.Mesh(g.hull, hullMat);
  bodyPivot.add(hull);

  const noseCowl = new THREE.Mesh(g.noseCowl, trimMat);
  noseCowl.position.set(0, 0.04, 0.94);
  noseCowl.rotation.x = 0.24;
  bodyPivot.add(noseCowl);

  const visor = new THREE.Mesh(g.visorSlit, cyanVisorMat);
  visor.position.set(0, -0.02, 1.24);
  visor.rotation.x = 0.12;
  bodyPivot.add(visor);

  for (const s of [-1, 1]) {
    const sidePod = new THREE.Mesh(g.sidePod, darkMat);
    sidePod.position.set(s * 0.54, 0.04, -0.08);
    bodyPivot.add(sidePod);

    const cheekLight = new THREE.Mesh(g.cheekLight, cyanVisorMat);
    cheekLight.position.set(s * 0.34, 0.12, 0.98);
    bodyPivot.add(cheekLight);

    // Twin chin autocannon barrels
    const chinGun = new THREE.Mesh(g.chinBarrel, darkMat);
    chinGun.position.set(s * 0.19, -0.22, 1.18);
    bodyPivot.add(chinGun);

    // Twin rear orange thrusters
    const thruster = new THREE.Mesh(g.rearThruster, darkMat);
    thruster.position.set(s * 0.36, 0.16, -1.16);
    bodyPivot.add(thruster);

    const flame = new THREE.Mesh(g.thrusterCore, thrusterMat);
    flame.position.set(s * 0.36, 0.16, -1.42);
    bodyPivot.add(flame);
  }

  // 2. GLOWING ORANGE DORSAL REACTOR VENT
  const reactorFrame = new THREE.Mesh(g.reactorFrame, darkMat);
  reactorFrame.position.set(0, 0.45, -0.28);
  bodyPivot.add(reactorFrame);

  const reactorCore = new THREE.Mesh(g.reactorCore, reactorOuterMat);
  reactorCore.position.set(0, 0.48, -0.28);
  bodyPivot.add(reactorCore);

  const reactorHot = new THREE.Mesh(g.reactorHot, reactorHotMat);
  reactorHot.position.set(0, 0.5, -0.28);
  bodyPivot.add(reactorHot);

  for (const lz of [-0.44, -0.28, -0.12]) {
    const louver = new THREE.Mesh(g.reactorLouver, darkMat);
    louver.position.set(0, 0.54, lz);
    bodyPivot.add(louver);
  }

  // 3. DORSAL TWIN PURPLE-PLASMA RAILGUN TURRET
  turretPivot.position.set(0, 0.56, 0.08);
  bodyPivot.add(turretPivot);

  const turretBase = new THREE.Mesh(g.turretBase, darkMat);
  turretBase.position.set(0, 0.08, 0);
  turretPivot.add(turretBase);

  const turretYoke = new THREE.Mesh(g.turretYoke, hullMat);
  turretYoke.position.set(0, 0.32, -0.06);
  turretPivot.add(turretYoke);

  for (const s of [-1, 1]) {
    const housing = new THREE.Mesh(g.cannonHousing, trimMat);
    housing.position.set(s * 0.36, 0.36, 0.06);
    turretPivot.add(housing);

    const barrel = new THREE.Mesh(g.railBarrel, darkMat);
    barrel.position.set(s * 0.36, 0.36, 0.86);
    turretPivot.add(barrel);

    const plasmaCore = new THREE.Mesh(g.railPlasmaCore, plasmaRailMat);
    plasmaCore.position.set(s * 0.36, 0.36, 0.96);
    turretPivot.add(plasmaCore);

    // Side rails framing the glowing purple plasma coil
    for (const rs of [-1, 1]) {
      const shroud = new THREE.Mesh(g.railShroud, hullMat);
      shroud.position.set(s * 0.36 + rs * 0.085, 0.36, 0.94);
      turretPivot.add(shroud);
    }

    const muzzle = new THREE.Mesh(g.muzzleGlow, plasmaMuzzleMat);
    muzzle.position.set(s * 0.36, 0.36, 1.56);
    turretPivot.add(muzzle);
  }

  // 4. 6 ARTICULATED STRIDER LEGS (3 per side) IN clawPivot
  const legGroups = [];
  const legSpecs = [
    { z: 0.62, yaw: 0.52 },
    { z: -0.02, yaw: 0.04 },
    { z: -0.68, yaw: -0.48 },
  ];

  for (const s of [-1, 1]) {
    for (let i = 0; i < legSpecs.length; i++) {
      const spec = legSpecs[i];
      const legRoot = new THREE.Group();
      legRoot.position.set(s * 0.66, -0.12, spec.z);
      legRoot.rotation.y = s * spec.yaw;
      clawPivot.add(legRoot);

      const hip = new THREE.Mesh(g.jointSphere, darkMat);
      legRoot.add(hip);

      const femur = new THREE.Mesh(g.femur, hullMat);
      femur.position.set(s * 0.34, 0.14, 0);
      femur.rotation.y = Math.PI / 2;
      femur.rotation.z = s * 0.36;
      legRoot.add(femur);

      const knee = new THREE.Mesh(g.jointSphere, darkMat);
      knee.position.set(s * 0.68, 0.24, 0);
      legRoot.add(knee);

      const tibia = new THREE.Mesh(g.tibia, trimMat);
      tibia.position.set(s * 0.84, -0.18, 0);
      tibia.rotation.z = s * -0.26;
      legRoot.add(tibia);

      const ankle = new THREE.Mesh(g.jointSphere, darkMat);
      ankle.scale.setScalar(0.8);
      ankle.position.set(s * 0.96, -0.56, 0);
      legRoot.add(ankle);

      const foot = new THREE.Mesh(g.footSki, darkMat);
      foot.position.set(s * 1.0, -0.66, 0.04);
      legRoot.add(foot);

      const footGlow = new THREE.Mesh(g.footGlow, cyanVisorMat);
      footGlow.position.set(s * 1.0, -0.71, 0.06);
      legRoot.add(footGlow);

      legGroups.push({ legRoot, side: s, idx: i });
    }
  }

  bodyPivot.scale.setScalar(0.95);

  const stunRing = createStunRing(RAIL_STRIDERS_CONFIG.radius);
  bodyPivot.add(stunRing);
  enableShadows(root);

  return {
    root,
    bodyPivot,
    clawPivot,
    turretPivot,
    legGroups,
    stunRing,
    thrusterMats,
    reverseThrusterMats,
    eyeCoreMat: reactorHotMat,
    plasmaRailMat,
    allMaterials,
  };
}

export function resetRailStridersState(enemy, id, wave, spawnX, spawnY, spawnDist) {
  const hp = 3 + Math.floor(Math.max(0, wave - 4) * 0.5);
  const speed = (15 + wave * 0.8) * ENEMY_SPEED_MULTIPLIER;

  enemy.id = id;
  enemy.kind = RAIL_STRIDERS_CONFIG.kind;
  enemy.hp = hp;
  enemy.maxHp = hp;
  enemy.radius = RAIL_STRIDERS_CONFIG.radius;
  enemy.speed = speed;
  enemy.localX = spawnX;
  enemy.localY = spawnY;
  enemy.dist = spawnDist;
  enemy.baseX = spawnX;
  enemy.baseY = spawnY;
  enemy.phase = Math.random() * Math.PI * 2;
  enemy.ampX = 1.6 + Math.random() * 1.2;
  enemy.ampY = 0.8 + Math.random() * 0.6;
  enemy.fireTimer = 1.5 + Math.random() * 1.0;
  enemy.chargeGlow = 0;
  enemy.stunTimer = 0;
  enemy.cloakTimer = 0;
  enemy.cloaked = false;
  enemy.hoverZ = -14 - Math.random() * 6;
  enemy.maneuverPhase = 'vertical_pre_surge';
  enemy.maneuverTimer = 0;
  enemy.maneuverDuration = 0.5;
  enemy.pitchRad = 0;
  enemy.rollRad = 0;
  enemy.yawRad = 0;
  enemy.pullbackDist = 0;
  enemy.evadeShiftX = 0;
  enemy.evadeShiftY = 0;
  enemy.hasEnteredEngagement = false;
  enemy.torpedoPulledBack = false;

  enemy.stunRing.visible = false;
  enemy.rig.bodyPivot.rotation.set(0, 0, 0);
  enemy.rig.clawPivot.rotation.set(0, 0, 0);
  if (enemy.rig.turretPivot) enemy.rig.turretPivot.rotation.set(0, 0, 0);
  setEnemyOpacity(enemy, 1.0);
}

/**
 * Lightweight placeholder hover/approach update (detailed movement, weapons & physics
 * will be added in a subsequent pass).
 */
export function updateRailStriders(enemy, dt, ctx) {
  const targetDist = Math.min(ctx.engagementDist - 3.5, Math.abs(enemy.hoverZ));
  if (enemy.dist > targetDist) {
    enemy.dist = Math.max(targetDist, enemy.dist - enemy.speed * 1.5 * dt);
  }
  if (enemy.dist <= ctx.engagementDist) {
    enemy.hasEnteredEngagement = true;
  }

  enemy.localX = THREE.MathUtils.clamp(
    enemy.baseX + Math.sin(ctx.elapsed * 1.1 + enemy.phase) * enemy.ampX,
    -ctx.trenchHalfW + 2.2,
    ctx.trenchHalfW - 2.2
  );
  enemy.localY = THREE.MathUtils.clamp(
    enemy.baseY + Math.cos(ctx.elapsed * 0.9 + enemy.phase) * enemy.ampY,
    -ctx.trenchHalfH + 1.8,
    ctx.trenchHalfH - 1.8
  );

  // Subtle idle articulation on legs & dorsal railgun turret
  if (enemy.rig.legGroups) {
    for (const item of enemy.rig.legGroups) {
      item.legRoot.rotation.z =
        Math.sin(ctx.elapsed * 3.2 + enemy.phase + item.idx * 1.1) * 0.08 * item.side;
    }
  }
  if (enemy.rig.turretPivot) {
    const dx = ctx.playerX - enemy.localX;
    const dz = Math.max(6, enemy.dist);
    enemy.rig.turretPivot.rotation.y = THREE.MathUtils.clamp(Math.atan2(dx, dz), -0.45, 0.45);
  }
  if (enemy.rig.plasmaRailMat) {
    enemy.rig.plasmaRailMat.emissiveIntensity = 3.0 + Math.sin(ctx.elapsed * 7.5 + enemy.phase) * 0.7;
  }
  enemy.rig.eyeCoreMat.emissiveIntensity = 4.0 + Math.sin(ctx.elapsed * 6.0 + enemy.phase) * 0.6;

  ctx.syncCurveTransform(enemy);
  return 'alive';
}
