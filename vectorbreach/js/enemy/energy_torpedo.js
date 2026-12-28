import * as THREE from 'three';
import {
  ENEMY_SPEED_MULTIPLIER,
  PITCH_BACKWARD_RAD,
  PITCH_FORWARD_RAD,
  applyOrientationAndFeedback,
  createStunRing,
  enableShadows,
  getSharedGeometries,
  makeArmorMaterial,
  makeEmissiveMat,
  setEnemyOpacity,
} from './enemy_shared.js';

export const ENERGY_TORPEDO_CONFIG = {
  kind: 'torpedo',
  poolSize: 12,
  radius: 1.25,
  basePoints: 150,
};

export function createEnergyTorpedoRig(assets) {
  const g = getSharedGeometries();
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  const clawPivot = new THREE.Group();
  root.add(bodyPivot);
  bodyPivot.add(clawPivot);

  const armorMat = makeArmorMaterial(assets, 0x9aa9c4, 0.44, 0.34, 0x261a2e, 0.5);
  const darkMat = makeArmorMaterial(assets, 0x56627a, 0.42, 0.42, 0x161d30, 0.4);
  const coreMat = makeEmissiveMat(0xff6b1a, 2.8);
  const tipMat = makeEmissiveMat(0xffc857, 3.4);
  const thrusterMat = makeEmissiveMat(0x00e5ff, 2.8);
  const retroMat = makeEmissiveMat(0xff9f1c, 0.6);

  const thrusterMats = [thrusterMat];
  const reverseThrusterMats = [retroMat];
  const allMaterials = [armorMat, darkMat, coreMat, tipMat, thrusterMat, retroMat];

  // Main faceted torpedo hull
  const body = new THREE.Mesh(g.torpedoBody, armorMat);
  bodyPivot.add(body);

  // Armored warhead nose facing +Z
  const nose = new THREE.Mesh(g.torpedoNose, darkMat);
  nose.position.set(0, 0, 0.98);
  bodyPivot.add(nose);

  const noseTip = new THREE.Mesh(g.eyePupil, tipMat);
  noseTip.position.set(0, 0, 1.24);
  noseTip.scale.set(0.85, 0.85, 1.35);
  bodyPivot.add(noseTip);

  // Glowing plasma containment rings
  for (const zOff of [-0.24, 0.34]) {
    const ring = new THREE.Mesh(g.torpedoRing, coreMat);
    ring.position.set(0, 0, zOff);
    bodyPivot.add(ring);
  }

  // 4 cruciform swept stabilizer fins
  const finAngles = [0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2];
  for (let i = 0; i < finAngles.length; i++) {
    const fin = new THREE.Mesh(g.torpedoFin, i % 2 === 1 ? armorMat : darkMat);
    const isVertical = i === 1 || i === 3;
    fin.rotation.z = finAngles[i];
    fin.rotation.y = Math.PI / 2;
    fin.position.set(0, 0, -0.25);
    fin.scale.set(1, isVertical ? 1.35 : 1.05, 1);
    bodyPivot.add(fin);
  }

  // Rear thruster cone
  const tail = new THREE.Mesh(g.torpedoTail, thrusterMat);
  tail.position.set(0, 0, -0.92);
  bodyPivot.add(tail);

  // Front retro vents
  for (const sx of [-1, 1]) {
    const rv = new THREE.Mesh(g.retroVent, retroMat);
    rv.position.set(sx * 0.24, -0.18, 0.56);
    bodyPivot.add(rv);
  }

  bodyPivot.scale.setScalar(1.0);

  const stunRing = createStunRing(ENERGY_TORPEDO_CONFIG.radius);
  bodyPivot.add(stunRing);

  enableShadows(root);

  return {
    root,
    bodyPivot,
    clawPivot,
    stunRing,
    thrusterMats,
    reverseThrusterMats,
    eyeCoreMat: tipMat,
    allMaterials,
  };
}

export function resetEnergyTorpedoState(enemy, id, wave, spawnX, spawnY, spawnDist) {
  const hp = 1;
  const speed = (32 + wave * 1.8) * ENEMY_SPEED_MULTIPLIER;

  enemy.id = id;
  enemy.kind = ENERGY_TORPEDO_CONFIG.kind;
  enemy.hp = hp;
  enemy.maxHp = hp;
  enemy.radius = ENERGY_TORPEDO_CONFIG.radius;
  enemy.speed = speed;
  enemy.localX = spawnX;
  enemy.localY = spawnY;
  enemy.dist = spawnDist;
  enemy.baseX = spawnX;
  enemy.baseY = spawnY;
  enemy.phase = Math.random() * Math.PI * 2;
  enemy.ampX = 0.65;
  enemy.ampY = 0.45;
  enemy.fireTimer = 0.75 + Math.random() * 0.85;
  enemy.chargeGlow = 0;
  enemy.stunTimer = 0;
  enemy.cloakTimer = 0;
  enemy.cloaked = false;
  enemy.hoverZ = -9.5 - Math.random() * 6.0;
  enemy.maneuverPhase = 'vertical_pre_surge';
  enemy.maneuverTimer = 0;
  enemy.maneuverDuration = 0.25 + Math.random() * 0.18;
  enemy.pitchRad = 0;
  enemy.rollRad = 0;
  enemy.yawRad = 0;
  enemy.pullbackDist = 3.6 + Math.random() * 2.2;
  enemy.evadeShiftX = 0;
  enemy.evadeShiftY = 0;
  enemy.hasEnteredEngagement = false;
  enemy.torpedoPulledBack = false;

  enemy.stunRing.visible = false;
  enemy.rig.bodyPivot.rotation.set(0, 0, 0);
  enemy.rig.clawPivot.rotation.set(0, 0, 0);
  setEnemyOpacity(enemy, 1.0);
}

export function updateEnergyTorpedo(enemy, dt, ctx) {
  const inRange = enemy.dist <= ctx.engagementDist;
  if (inRange) {
    enemy.hasEnteredEngagement = true;
  }

  const prevLocalX = enemy.localX;
  let targetPitchRad = 0;
  let mainThrustGlow = 1.6;
  let retroThrustGlow = 0.25;

  enemy.maneuverTimer += dt;
  const u = Math.min(1, enemy.maneuverTimer / Math.max(0.05, enemy.maneuverDuration));

  // Homing torpedo moving in curve-local (localX, localY, dist) toward player (playerX, playerY, 0)
  const dx = ctx.playerX - enemy.localX;
  const dy = ctx.playerY - enemy.localY;
  const dd = -enemy.dist;
  const dist = Math.hypot(dx, dy, dd);
  const invDist = dist > 1e-4 ? 1 / dist : 0;
  const dirX = dx * invDist;
  const dirY = dy * invDist;
  const dirD = dd * invDist;
  const torpedoSpeed = inRange ? enemy.speed * 0.68 : enemy.speed * 1.45;

  if (enemy.maneuverPhase === 'vertical_pre_surge') {
    targetPitchRad = 0;
    enemy.localX += dirX * torpedoSpeed * 0.25 * dt;
    enemy.localY += dirY * torpedoSpeed * 0.25 * dt;
    enemy.dist = Math.max(0, enemy.dist + dirD * torpedoSpeed * 0.25 * dt);
    if (enemy.maneuverTimer >= enemy.maneuverDuration) {
      enemy.maneuverPhase = 'tilt_forward_surge';
      enemy.maneuverTimer = 0;
      enemy.maneuverDuration = 1.1;
    }
  } else if (enemy.maneuverPhase === 'tilt_forward_surge') {
    targetPitchRad = PITCH_FORWARD_RAD;
    mainThrustGlow = 3.4;
    enemy.localX += dirX * torpedoSpeed * dt;
    enemy.localY += dirY * torpedoSpeed * dt;
    enemy.dist = Math.max(0, enemy.dist + dirD * torpedoSpeed * dt);
    // Trigger one evasive pullback jink as torpedo enters close-range corridor
    if (!enemy.torpedoPulledBack && enemy.dist <= 20 && dist > 11) {
      enemy.torpedoPulledBack = true;
      enemy.maneuverPhase = 'return_vertical_fwd';
      enemy.maneuverTimer = 0;
      enemy.maneuverDuration = 0.24;
    }
  } else if (enemy.maneuverPhase === 'return_vertical_fwd') {
    targetPitchRad = 0;
    mainThrustGlow = 1.1;
    const coast = torpedoSpeed * (1 - u) * 0.4 * dt;
    enemy.localX += dirX * coast;
    enemy.localY += dirY * coast;
    enemy.dist = Math.max(0, enemy.dist + dirD * coast);
    if (enemy.maneuverTimer >= enemy.maneuverDuration) {
      enemy.maneuverPhase = 'tilt_back_pullback';
      enemy.maneuverTimer = 0;
      enemy.maneuverDuration = 0.65;
      enemy.pullbackDist = 3.4 + Math.random() * 1.2;
      enemy.evadeShiftX = (Math.random() < 0.5 ? -1 : 1) * (1.4 + Math.random() * 0.8);
      enemy.evadeShiftY = (Math.random() - 0.5) * 1.2;
    }
  } else if (enemy.maneuverPhase === 'tilt_back_pullback') {
    targetPitchRad = PITCH_BACKWARD_RAD;
    mainThrustGlow = 0.55;
    retroThrustGlow = 3.2;
    const bell = 1 - Math.cos(u * Math.PI * 2);
    const backSpeed =
      (enemy.pullbackDist / enemy.maneuverDuration) * bell * ENEMY_SPEED_MULTIPLIER;
    const maxDist = enemy.hasEnteredEngagement ? ctx.engagementDist - 1.5 : ctx.wormholeDist - 4;
    enemy.dist = Math.min(maxDist, enemy.dist + backSpeed * dt);
    enemy.localX = Math.max(
      -ctx.trenchHalfW + 1.6,
      Math.min(
        ctx.trenchHalfW - 1.6,
        enemy.localX + enemy.evadeShiftX * ENEMY_SPEED_MULTIPLIER * bell * dt
      )
    );
    enemy.localY = Math.max(
      -ctx.trenchHalfH + 1.3,
      Math.min(
        ctx.trenchHalfH - 1.3,
        enemy.localY + enemy.evadeShiftY * ENEMY_SPEED_MULTIPLIER * bell * dt
      )
    );
    if (enemy.maneuverTimer >= enemy.maneuverDuration) {
      enemy.maneuverPhase = 'return_vertical_back';
      enemy.maneuverTimer = 0;
      enemy.maneuverDuration = 0.24;
    }
  } else {
    targetPitchRad = 0;
    mainThrustGlow = 1.4;
    if (enemy.maneuverTimer >= enemy.maneuverDuration) {
      enemy.maneuverPhase = 'tilt_forward_surge';
      enemy.maneuverTimer = 0;
      enemy.maneuverDuration = 4.0;
    }
  }

  enemy.localX = Math.max(-ctx.trenchHalfW + 1.4, Math.min(ctx.trenchHalfW - 1.4, enemy.localX));
  enemy.localY = Math.max(-ctx.trenchHalfH + 1.2, Math.min(ctx.trenchHalfH - 1.2, enemy.localY));
  ctx.syncCurveTransform(enemy);

  const worldDistToPlayer = Math.hypot(
    enemy.localX - ctx.playerX,
    enemy.localY - ctx.playerY,
    enemy.dist
  );
  if (inRange && worldDistToPlayer < 2.5) {
    return ctx.shieldActive ? 'impact_shield' : 'impact_player';
  }

  applyOrientationAndFeedback(
    enemy,
    dt,
    ctx,
    prevLocalX,
    targetPitchRad,
    mainThrustGlow,
    retroThrustGlow
  );

  // Emit glowing synthwave neon particle trail behind incoming homing torpedoes
  if (ctx.emitTorpedoTrail) {
    ctx.emitTorpedoTrail(enemy);
  }

  return 'alive';
}
