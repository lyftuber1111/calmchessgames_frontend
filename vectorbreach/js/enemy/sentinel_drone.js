import {
  ENEMY_SPEED_MULTIPLIER,
  applyOrientationAndFeedback,
  createSpikedSentinelRig,
  setEnemyOpacity,
  updateDroneManeuver,
} from './enemy_shared.js';

export const SENTINEL_DRONE_CONFIG = {
  kind: 'sentinel',
  poolSize: 18,
  radius: 1.55,
  basePoints: 120,
};

export function createSentinelDroneRig(assets) {
  return createSpikedSentinelRig(assets, false, SENTINEL_DRONE_CONFIG.radius);
}

export function resetSentinelDroneState(enemy, id, wave, spawnX, spawnY, spawnDist) {
  const hp = wave === 1 ? 1 : 2;
  const speed = (16 + wave * 1.1) * ENEMY_SPEED_MULTIPLIER;

  enemy.id = id;
  enemy.kind = SENTINEL_DRONE_CONFIG.kind;
  enemy.hp = hp;
  enemy.maxHp = hp;
  enemy.radius = SENTINEL_DRONE_CONFIG.radius;
  enemy.speed = speed;
  enemy.localX = spawnX;
  enemy.localY = spawnY;
  enemy.dist = spawnDist;
  enemy.baseX = spawnX;
  enemy.baseY = spawnY;
  enemy.phase = Math.random() * Math.PI * 2;
  enemy.ampX = 2.1 + Math.random() * 2.0;
  enemy.ampY = 1.2 + Math.random() * 1.3;
  enemy.fireTimer = 0.75 + Math.random() * 0.85;
  enemy.chargeGlow = 0;
  enemy.stunTimer = 0;
  enemy.cloakTimer = 0;
  enemy.cloaked = false;
  enemy.hoverZ = -11.5 - Math.random() * 6.5;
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

export function updateSentinelDrone(enemy, dt, ctx) {
  const { prevLocalX, targetPitchRad, mainThrustGlow, retroThrustGlow } = updateDroneManeuver(
    enemy,
    dt,
    ctx
  );

  // Enemies can only fire at the player once close up in engagement range
  if (enemy.dist <= ctx.engagementDist && !enemy.cloaked) {
    enemy.fireTimer -= dt;
    enemy.chargeGlow = enemy.fireTimer < 0.4 ? 1 - enemy.fireTimer / 0.4 : 0;
    if (enemy.fireTimer <= 0) {
      ctx.syncCurveTransform(enemy);
      ctx.fireEnemyLaser(enemy);
      enemy.chargeGlow = 0;
      enemy.fireTimer = Math.max(1.3, 2.5 - ctx.wave * 0.1);
    }
  } else {
    enemy.chargeGlow = 0;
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

  return 'alive';
}
