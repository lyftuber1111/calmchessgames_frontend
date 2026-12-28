import * as THREE from 'three';
import {
  ENEMY_SPEED_MULTIPLIER,
  createStunRing,
  enableShadows,
  makeArmorMaterial,
  makeEmissiveMat,
  setEnemyOpacity,
} from './enemy_shared.js';

export const SECTOR_BOSS_CONFIG = {
  kind: 'sector_boss',
  level: 0, // Shared across all 3 levels as the end-of-level boss
  poolSize: 2,
  radius: 3.65,
  basePoints: 1500,
};

let cachedSectorBossGeos = null;

function getSectorBossGeometries() {
  if (cachedSectorBossGeos) return cachedSectorBossGeos;

  const turretBarrel = new THREE.CylinderGeometry(0.055, 0.065, 0.72, 6);
  turretBarrel.rotateX(Math.PI / 2);

  const clawArm = new THREE.CylinderGeometry(0.24, 0.28, 0.92, 10);
  clawArm.rotateZ(Math.PI / 2);

  cachedSectorBossGeos = {
    centralHull: new THREE.BoxGeometry(2.55, 1.38, 2.5),
    upperBridge: new THREE.BoxGeometry(1.52, 0.56, 1.72),
    wingDeck: new THREE.BoxGeometry(1.75, 0.72, 1.88),
    forwardSponson: new THREE.BoxGeometry(0.98, 0.82, 1.76),
    rearSpine: new THREE.BoxGeometry(0.68, 0.64, 1.2),
    coreBezel: new THREE.TorusGeometry(0.62, 0.14, 10, 24),
    coreOuter: new THREE.SphereGeometry(0.52, 16, 12),
    coreInner: new THREE.SphereGeometry(0.32, 14, 10),
    turretBase: new THREE.CylinderGeometry(0.24, 0.3, 0.18, 8),
    turretHead: new THREE.BoxGeometry(0.38, 0.24, 0.44),
    turretBarrel,
    clawArm,
    clawMandible: new THREE.BoxGeometry(0.14, 0.18, 0.78),
    plasmaOrb: new THREE.IcosahedronGeometry(0.32, 1),
    ventStrip: new THREE.BoxGeometry(0.08, 0.26, 0.12),
    bridgeLight: new THREE.BoxGeometry(0.34, 0.08, 0.08),
  };
  return cachedSectorBossGeos;
}

function buildDualTurret(g, hullMat, darkMat, scale = 1.0) {
  const turret = new THREE.Group();
  const base = new THREE.Mesh(g.turretBase, darkMat);
  turret.add(base);

  const head = new THREE.Mesh(g.turretHead, hullMat);
  head.position.set(0, 0.18, 0);
  turret.add(head);

  for (const s of [-1, 1]) {
    const barrel = new THREE.Mesh(g.turretBarrel, darkMat);
    barrel.position.set(s * 0.1, 0.2, 0.46);
    turret.add(barrel);
  }
  turret.scale.setScalar(scale);
  return turret;
}

/**
 * Procedural 3D Sector Boss dreadnought modeled after sector_boss_enemy_card_4.png:
 * - Massive wide armored gunmetal dreadnought platform
 * - Central recessed molten-orange reactor core with ribbed armor bezel
 * - Twin massive forward armored sponsons with purple radiator vents & nose guns
 * - Twin lateral claw-mounted glowing purple plasma emitters
 * - Multiple dual-barrel gunmetal deck turrets
 *
 * Local axes: +Z faces the player, +Y is dorsal up, +/-X is beam width.
 */
export function createSectorBossRig(assets) {
  const g = getSectorBossGeometries();
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  const clawPivot = new THREE.Group();
  root.add(bodyPivot);
  bodyPivot.add(clawPivot);

  const hullMat = makeArmorMaterial(assets, 0x5c6e8a, 0.5, 0.34, 0x18233a, 0.55);
  const darkMat = makeArmorMaterial(assets, 0x2f3a4f, 0.46, 0.44, 0x0f1626, 0.46);
  const trimMat = makeArmorMaterial(assets, 0x8298b8, 0.55, 0.26, 0x223456, 0.65);

  const reactorOuterMat = makeEmissiveMat(0xff7b1a, 3.4, 0.14);
  const reactorHotMat = makeEmissiveMat(0xffdc6b, 4.8, 0.12);
  const plasmaClawMat = makeEmissiveMat(0xc44dff, 3.6, 0.14);
  const plasmaGlowMat = makeEmissiveMat(0xf0a8ff, 4.4, 0.12);
  const cyanAccentMat = makeEmissiveMat(0x2cf5ff, 2.8, 0.14);

  const thrusterMats = [plasmaClawMat];
  const reverseThrusterMats = [cyanAccentMat];
  const allMaterials = [
    hullMat,
    darkMat,
    trimMat,
    reactorOuterMat,
    reactorHotMat,
    plasmaClawMat,
    plasmaGlowMat,
    cyanAccentMat,
  ];

  // 1. CENTRAL ARMORED DREADNOUGHT HULL & UPPER BRIDGE
  const centralHull = new THREE.Mesh(g.centralHull, hullMat);
  bodyPivot.add(centralHull);

  const upperBridge = new THREE.Mesh(g.upperBridge, trimMat);
  upperBridge.position.set(0, 0.88, -0.18);
  bodyPivot.add(upperBridge);

  const bridgeVisor = new THREE.Mesh(g.bridgeLight, plasmaClawMat);
  bridgeVisor.position.set(0, 0.96, 0.68);
  bodyPivot.add(bridgeVisor);

  // 2. CENTRAL GLOWING ORANGE REACTOR CORE (facing +Z toward player)
  const coreBezel = new THREE.Mesh(g.coreBezel, darkMat);
  coreBezel.position.set(0, -0.02, 1.24);
  bodyPivot.add(coreBezel);

  const coreOuter = new THREE.Mesh(g.coreOuter, reactorOuterMat);
  coreOuter.scale.set(1.0, 1.0, 0.52);
  coreOuter.position.set(0, -0.02, 1.18);
  bodyPivot.add(coreOuter);

  const coreInner = new THREE.Mesh(g.coreInner, reactorHotMat);
  coreInner.scale.set(1.0, 1.0, 0.6);
  coreInner.position.set(0, -0.02, 1.32);
  bodyPivot.add(coreInner);

  // 3. WING DECKS, FORWARD SPONSONS, REAR SPINES & CLAW PLASMA EMITTERS
  const plasmaOrbs = [];
  const deckTurrets = [];

  for (const s of [-1, 1]) {
    // Broad armored wing decks
    const wingDeck = new THREE.Mesh(g.wingDeck, hullMat);
    wingDeck.position.set(s * 2.02, 0.04, -0.22);
    bodyPivot.add(wingDeck);

    // Massive forward armored sponsons flanking the central core
    const sponson = new THREE.Mesh(g.forwardSponson, trimMat);
    sponson.position.set(s * 1.18, -0.18, 1.56);
    bodyPivot.add(sponson);

    // Purple vertical radiator vents on front of each sponson
    for (const vx of [-0.18, 0.18]) {
      const vent = new THREE.Mesh(g.ventStrip, plasmaClawMat);
      vent.position.set(s * 1.18 + vx, -0.24, 2.45);
      bodyPivot.add(vent);
    }

    // Rear dorsal engine spines
    const spine = new THREE.Mesh(g.rearSpine, darkMat);
    spine.position.set(s * 0.62, 0.42, -1.58);
    bodyPivot.add(spine);

    // Cyan wing sensor strips
    const wingLight = new THREE.Mesh(g.bridgeLight, cyanAccentMat);
    wingLight.position.set(s * 1.68, 0.42, 0.68);
    bodyPivot.add(wingLight);

    // Lateral claw-mounted purple plasma emitter
    const clawArm = new THREE.Mesh(g.clawArm, darkMat);
    clawArm.position.set(s * 2.92, -0.08, 0.24);
    bodyPivot.add(clawArm);

    const clawHub = new THREE.Group();
    clawHub.position.set(s * 3.36, -0.08, 0.34);
    bodyPivot.add(clawHub);

    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * Math.PI * 2;
      const mandible = new THREE.Mesh(g.clawMandible, trimMat);
      mandible.position.set(Math.cos(a) * 0.34, Math.sin(a) * 0.34, 0.36);
      mandible.rotation.y = Math.cos(a) * -0.25;
      mandible.rotation.x = Math.sin(a) * 0.25;
      clawHub.add(mandible);
    }

    const orb = new THREE.Mesh(g.plasmaOrb, plasmaGlowMat);
    orb.position.set(0, 0, 0.56);
    clawHub.add(orb);
    plasmaOrbs.push(orb);

    // 3 Dual-barrel deck turrets per side (6 total across wings, rear, and sponsons)
    const turretMain = buildDualTurret(g, trimMat, darkMat, 1.15);
    turretMain.position.set(s * 2.1, 0.44, 0.08);
    bodyPivot.add(turretMain);
    deckTurrets.push(turretMain);

    const turretRear = buildDualTurret(g, hullMat, darkMat, 1.0);
    turretRear.position.set(s * 1.85, 0.44, -0.82);
    bodyPivot.add(turretRear);
    deckTurrets.push(turretRear);

    const turretNose = buildDualTurret(g, hullMat, darkMat, 0.82);
    turretNose.position.set(s * 1.18, 0.26, 1.72);
    bodyPivot.add(turretNose);
    deckTurrets.push(turretNose);
  }

  bodyPivot.scale.setScalar(1.02);

  const stunRing = createStunRing(SECTOR_BOSS_CONFIG.radius);
  bodyPivot.add(stunRing);
  enableShadows(root);

  return {
    root,
    bodyPivot,
    clawPivot,
    plasmaOrbs,
    deckTurrets,
    stunRing,
    thrusterMats,
    reverseThrusterMats,
    eyeCoreMat: reactorHotMat,
    plasmaClawMat,
    allMaterials,
  };
}

export function resetSectorBossState(enemy, id, wave, spawnX, spawnY, spawnDist) {
  const levelNum = Math.min(3, Math.max(1, Math.ceil(wave / 3)));
  const hp = 16 + (levelNum - 1) * 8;
  const speed = 11.5 * ENEMY_SPEED_MULTIPLIER;

  enemy.id = id;
  enemy.kind = SECTOR_BOSS_CONFIG.kind;
  enemy.hp = hp;
  enemy.maxHp = hp;
  enemy.radius = SECTOR_BOSS_CONFIG.radius;
  enemy.speed = speed;
  enemy.localX = 0;
  enemy.localY = 0.25;
  enemy.dist = spawnDist;
  enemy.baseX = 0;
  enemy.baseY = 0.25;
  enemy.phase = 0;
  enemy.ampX = 2.4;
  enemy.ampY = 0.85;
  enemy.fireTimer = 1.6;
  enemy.chargeGlow = 0;
  enemy.stunTimer = 0;
  enemy.cloakTimer = 0;
  enemy.cloaked = false;
  enemy.hoverZ = -19.5;
  enemy.maneuverPhase = 'vertical_pre_surge';
  enemy.maneuverTimer = 0;
  enemy.maneuverDuration = 0.6;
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
  setEnemyOpacity(enemy, 1.0);
}

/**
 * Lightweight placeholder hover/approach update (detailed boss combat phases, weapons
 * & physics will be added in a subsequent pass).
 */
export function updateSectorBoss(enemy, dt, ctx) {
  const targetDist = Math.min(ctx.engagementDist - 4.5, Math.abs(enemy.hoverZ));
  if (enemy.dist > targetDist) {
    enemy.dist = Math.max(targetDist, enemy.dist - enemy.speed * 1.4 * dt);
  }
  if (enemy.dist <= ctx.engagementDist) {
    enemy.hasEnteredEngagement = true;
  }

  enemy.localX = THREE.MathUtils.clamp(
    Math.sin(ctx.elapsed * 0.55) * enemy.ampX,
    -ctx.trenchHalfW + 3.8,
    ctx.trenchHalfW - 3.8
  );
  enemy.localY = THREE.MathUtils.clamp(
    0.25 + Math.cos(ctx.elapsed * 0.72) * enemy.ampY,
    -ctx.trenchHalfH + 2.2,
    ctx.trenchHalfH - 2.2
  );

  // Animate claw plasma orbs and deck turret tracking
  if (enemy.rig.plasmaOrbs) {
    const s = 0.9 + Math.sin(ctx.elapsed * 8.0) * 0.16;
    for (const orb of enemy.rig.plasmaOrbs) {
      orb.rotation.y += dt * 3.2;
      orb.rotation.x += dt * 2.1;
      orb.scale.setScalar(s);
    }
  }
  if (enemy.rig.deckTurrets) {
    const dx = ctx.playerX - enemy.localX;
    const dz = Math.max(8, enemy.dist);
    const yaw = THREE.MathUtils.clamp(Math.atan2(dx, dz), -0.5, 0.5);
    for (const t of enemy.rig.deckTurrets) {
      t.rotation.y = yaw;
    }
  }
  enemy.rig.eyeCoreMat.emissiveIntensity = 4.4 + Math.sin(ctx.elapsed * 5.5) * 0.8;

  ctx.syncCurveTransform(enemy);
  return 'alive';
}
