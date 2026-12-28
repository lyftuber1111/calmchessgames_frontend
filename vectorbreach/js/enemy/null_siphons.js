import * as THREE from 'three';
import {
  ENEMY_SPEED_MULTIPLIER,
  createStunRing,
  enableShadows,
  makeArmorMaterial,
  makeEmissiveMat,
  setEnemyOpacity,
} from './enemy_shared.js';

export const NULL_SIPHONS_CONFIG = {
  kind: 'null_siphons',
  level: 3,
  poolSize: 10,
  radius: 1.85,
  basePoints: 320,
};

let cachedNullSiphonGeos = null;

function createSiphonProngGeo() {
  const shape = new THREE.Shape();
  shape.moveTo(-0.55, 0.0);
  shape.lineTo(0.88, 0.12);
  shape.lineTo(1.26, -0.14);
  shape.lineTo(0.76, -0.22);
  shape.lineTo(-0.48, -0.26);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.12,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.02,
    bevelSegments: 1,
  });
  geo.rotateY(-Math.PI / 2);
  geo.translate(0.06, 0, 0);
  return geo;
}

function getNullSiphonGeometries() {
  if (cachedNullSiphonGeos) return cachedNullSiphonGeos;

  const coreHull = new THREE.CylinderGeometry(0.46, 0.34, 1.48, 6);
  coreHull.rotateX(Math.PI / 2);

  const rearCone = new THREE.ConeGeometry(0.36, 0.72, 6);
  rearCone.rotateX(-Math.PI / 2);

  cachedNullSiphonGeos = {
    coreHull,
    rearCone,
    prong: createSiphonProngGeo(),
    outerRing: new THREE.TorusGeometry(0.92, 0.055, 10, 32),
    innerRing: new THREE.TorusGeometry(0.62, 0.04, 8, 28),
    voidCore: new THREE.IcosahedronGeometry(0.32, 1),
    voidHalo: new THREE.SphereGeometry(0.44, 14, 12),
    conduitStrip: new THREE.BoxGeometry(0.05, 0.05, 1.1),
  };
  return cachedNullSiphonGeos;
}

/**
 * Procedural 3D Null Siphon construct matching the Vector Breach synthwave aesthetic:
 * - Dark gunmetal hexagonal siphon pylon with 4 curved forward aperture prongs
 * - Pulsing cyan/magenta singularity core suspended inside the siphon array
 * - Counter-rotating cyan & magenta energy rings
 */
export function createNullSiphonsRig(assets) {
  const g = getNullSiphonGeometries();
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  const clawPivot = new THREE.Group();
  const outerRingPivot = new THREE.Group();
  const innerRingPivot = new THREE.Group();
  root.add(bodyPivot);
  bodyPivot.add(clawPivot);

  const hullMat = makeArmorMaterial(assets, 0x455370, 0.5, 0.32, 0x161c36, 0.55);
  const darkMat = makeArmorMaterial(assets, 0x262e44, 0.45, 0.42, 0x0e1226, 0.48);
  const trimMat = makeArmorMaterial(assets, 0x7488ad, 0.56, 0.24, 0x212c52, 0.65);

  const cyanRingMat = makeEmissiveMat(0x00f5ff, 3.2, 0.14);
  const magentaRingMat = makeEmissiveMat(0xff2ad4, 3.2, 0.14);
  const coreHotMat = makeEmissiveMat(0x9b5cff, 4.4, 0.12);
  const haloMat = new THREE.MeshBasicMaterial({
    color: 0x00f0ff,
    transparent: true,
    opacity: 0.34,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const thrusterMats = [cyanRingMat];
  const reverseThrusterMats = [magentaRingMat];
  const allMaterials = [
    hullMat,
    darkMat,
    trimMat,
    cyanRingMat,
    magentaRingMat,
    coreHotMat,
    haloMat,
  ];

  // 1. CENTRAL HEXAGONAL PYLON HULL
  const hull = new THREE.Mesh(g.coreHull, hullMat);
  hull.position.set(0, 0, -0.34);
  bodyPivot.add(hull);

  const rearCone = new THREE.Mesh(g.rearCone, darkMat);
  rearCone.position.set(0, 0, -1.36);
  bodyPivot.add(rearCone);

  // 2. FOUR RADIALLY MOUNTED FORWARD SIPHON PRONGS WITH GLOWING CONDUITS
  for (let i = 0; i < 4; i++) {
    const angle = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const arm = new THREE.Group();
    arm.rotation.z = angle;
    bodyPivot.add(arm);

    const prong = new THREE.Mesh(g.prong, i % 2 === 0 ? trimMat : hullMat);
    prong.position.set(0, 0.58, 0.16);
    arm.add(prong);

    const strip = new THREE.Mesh(g.conduitStrip, i % 2 === 0 ? cyanRingMat : magentaRingMat);
    strip.position.set(0, 0.52, 0.2);
    arm.add(strip);
  }

  // 3. CENTRAL PULSING VOID/ENERGY CORE & COUNTER-ROTATING ENERGY RINGS
  const voidCore = new THREE.Mesh(g.voidCore, coreHotMat);
  voidCore.position.set(0, 0, 0.68);
  bodyPivot.add(voidCore);

  const voidHalo = new THREE.Mesh(g.voidHalo, haloMat);
  voidHalo.position.set(0, 0, 0.68);
  bodyPivot.add(voidHalo);

  outerRingPivot.position.set(0, 0, 0.62);
  const outerRing = new THREE.Mesh(g.outerRing, cyanRingMat);
  outerRingPivot.add(outerRing);
  bodyPivot.add(outerRingPivot);

  innerRingPivot.position.set(0, 0, 0.68);
  const innerRing = new THREE.Mesh(g.innerRing, magentaRingMat);
  innerRing.rotation.x = Math.PI * 0.35;
  innerRingPivot.add(innerRing);
  bodyPivot.add(innerRingPivot);

  bodyPivot.scale.setScalar(1.0);

  const stunRing = createStunRing(NULL_SIPHONS_CONFIG.radius);
  bodyPivot.add(stunRing);
  enableShadows(root);

  return {
    root,
    bodyPivot,
    clawPivot,
    outerRingPivot,
    innerRingPivot,
    voidCore,
    haloMat,
    stunRing,
    thrusterMats,
    reverseThrusterMats,
    eyeCoreMat: coreHotMat,
    allMaterials,
  };
}

export function resetNullSiphonsState(enemy, id, wave, spawnX, spawnY, spawnDist) {
  const hp = 4 + Math.floor(Math.max(0, wave - 7) * 0.5);
  const speed = (14.5 + wave * 0.8) * ENEMY_SPEED_MULTIPLIER;

  enemy.id = id;
  enemy.kind = NULL_SIPHONS_CONFIG.kind;
  enemy.hp = hp;
  enemy.maxHp = hp;
  enemy.radius = NULL_SIPHONS_CONFIG.radius;
  enemy.speed = speed;
  enemy.localX = spawnX;
  enemy.localY = spawnY;
  enemy.dist = spawnDist;
  enemy.baseX = spawnX;
  enemy.baseY = spawnY;
  enemy.phase = Math.random() * Math.PI * 2;
  enemy.ampX = 1.8 + Math.random() * 1.1;
  enemy.ampY = 1.1 + Math.random() * 0.7;
  enemy.fireTimer = 1.6 + Math.random() * 0.9;
  enemy.chargeGlow = 0;
  enemy.stunTimer = 0;
  enemy.cloakTimer = 0;
  enemy.cloaked = false;
  enemy.hoverZ = -15.5 - Math.random() * 5.0;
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
  setEnemyOpacity(enemy, 1.0);
  if (enemy.rig.haloMat) {
    enemy.rig.haloMat.transparent = true;
    enemy.rig.haloMat.opacity = 0.34;
  }
}

/**
 * Lightweight placeholder hover/approach update (detailed movement, weapons & physics
 * will be added in a subsequent pass).
 */
export function updateNullSiphons(enemy, dt, ctx) {
  const targetDist = Math.min(ctx.engagementDist - 4.0, Math.abs(enemy.hoverZ));
  if (enemy.dist > targetDist) {
    enemy.dist = Math.max(targetDist, enemy.dist - enemy.speed * 1.45 * dt);
  }
  if (enemy.dist <= ctx.engagementDist) {
    enemy.hasEnteredEngagement = true;
  }

  enemy.localX = THREE.MathUtils.clamp(
    enemy.baseX + Math.sin(ctx.elapsed * 1.05 + enemy.phase) * enemy.ampX,
    -ctx.trenchHalfW + 2.2,
    ctx.trenchHalfW - 2.2
  );
  enemy.localY = THREE.MathUtils.clamp(
    enemy.baseY + Math.cos(ctx.elapsed * 1.15 + enemy.phase) * enemy.ampY,
    -ctx.trenchHalfH + 1.9,
    ctx.trenchHalfH - 1.9
  );

  // Counter-rotating cyan & magenta energy rings + pulsing core
  if (enemy.rig.outerRingPivot) {
    enemy.rig.outerRingPivot.rotation.z += dt * 1.8;
    enemy.rig.outerRingPivot.rotation.y = Math.sin(ctx.elapsed * 1.6 + enemy.phase) * 0.35;
  }
  if (enemy.rig.innerRingPivot) {
    enemy.rig.innerRingPivot.rotation.z -= dt * 2.6;
    enemy.rig.innerRingPivot.rotation.x += dt * 1.4;
  }
  if (enemy.rig.voidCore) {
    const s = 0.92 + Math.sin(ctx.elapsed * 6.5 + enemy.phase) * 0.12;
    enemy.rig.voidCore.scale.setScalar(s);
  }
  enemy.rig.eyeCoreMat.emissiveIntensity = 4.0 + Math.sin(ctx.elapsed * 7.0 + enemy.phase) * 0.8;

  ctx.syncCurveTransform(enemy);
  return 'alive';
}
