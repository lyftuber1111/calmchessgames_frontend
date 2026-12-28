import {
  ENEMY_SPEED_MULTIPLIER,
  applyOrientationAndFeedback,
  createSpikedSentinelRig,
  setEnemyOpacity,
  updateDroneManeuver,
} from './enemy_shared.js';

export const STEALTH_FIGHTER_CONFIG = {
  kind: 'stealth',
  poolSize: 10,
  radius: 1.7,
  basePoints: 250,
};

export function createStealthFighterRig(assets) {
  return createSpikedSentinelRig(assets, true, STEALTH_FIGHTER_CONFIG.radius);
}

export function resetStealthFighterState(enemy, id, wave, spawnX, spawnY, spawnDist) {
  const hp = 3;
  const speed = (24 + wave * 1.3) * ENEMY_SPEED_MULTIPLIER;

  enemy.id = id;
  enemy.kind = STEALTH_FIGHTER_CONFIG.kind;
  enemy.hp = hp;
  enemy.maxHp = hp;
  enemy.radius = STEALTH_FIGHTER_CONFIG.radius;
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
  enemy.cloakTimer = 1.5 + Math.random() * 1.5;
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

export function updateStealthFighter(enemy, dt, ctx) {
  const { prevLocalX, targetPitchRad, mainThrustGlow, retroThrustGlow } = updateDroneManeuver(
    enemy,
    dt,
    ctx
  );

  // Stealth cloak cycle
  enemy.cloakTimer -= dt;
  if (enemy.cloakTimer <= 0) {
    enemy.cloaked = !enemy.cloaked;
    enemy.cloakTimer = enemy.cloaked ? 1.35 : 2.1;
  }
  const targetOp = enemy.cloaked ? 0.16 + Math.sin(ctx.elapsed * 22) * 0.08 : 1.0;
  setEnemyOpacity(enemy, targetOp);

  // Enemies can only fire at the player once close up in engagement range
  if (enemy.dist <= ctx.engagementDist && !enemy.cloaked) {
    enemy.fireTimer -= dt;
    enemy.chargeGlow = enemy.fireTimer < 0.4 ? 1 - enemy.fireTimer / 0.4 : 0;
    if (enemy.fireTimer <= 0) {
      ctx.syncCurveTransform(enemy);
      ctx.fireEnemyLaser(enemy);
      enemy.chargeGlow = 0;
      enemy.fireTimer = Math.max(1.1, 2.0 - ctx.wave * 0.08);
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
