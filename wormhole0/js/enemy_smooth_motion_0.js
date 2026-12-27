/**
 * Wormhole XR - Frame-Rate-Independent Smooth Enemy Kinematics (`smooth_three_js`)
 * Calm Chess Games / Brian Berry (C) 2026. All Rights Reserved.
 *
 * Eliminates enemy flight jitter, Euler grid-snapping, proximity oscillation,
 * hard shell-depth teleports, and per-frame GC allocations across all 6 stages
 * and all 4 device profiles (desktop, mobile, vr, arcore).
 *
 * Core Techniques (no physics engine):
 *   - Frame-rate-independent exponential damping (`THREE.MathUtils.damp`)
 *   - Gimbal-lock-free quaternion slerp (`Quaternion.slerp`) with velocity-synced banking
 *   - Velocity-damped jukes, laser dodges, and tangential inter-enemy repulsion
 *   - Strict object-pool lifecycle toggling (`smoothPhysicsActive` / `smoothMovementActive`)
 *     turned ON on pool spawn and OFF + zeroed on pool despawn/parking (y = -10000).
 */

import * as THREE from 'three';

// Pre-allocated module-level scratch math objects (ZERO per-frame GC allocations)
const _SCRATCH_EULER = new THREE.Euler(0, 0, 0, 'YXZ');
const _SCRATCH_QUAT = new THREE.Quaternion();
const _SCRATCH_AXIS = new THREE.Vector3();

function _resolveMesh(meshOrEnemy) {
  if (!meshOrEnemy) return null;
  if (meshOrEnemy.isObject3D) return meshOrEnemy;
  if (meshOrEnemy.mesh && meshOrEnemy.mesh.isObject3D) return meshOrEnemy.mesh;
  return null;
}

function _createEmptySmoothState() {
  return {
    activationEpoch: 0,
    posInitialized: false,
    orientInitialized: false,
    targetInitialized: false,
    frameStartX: 0,
    frameStartY: 0,
    frameStartZ: 0,
    smoothTargetX: 0,
    smoothTargetY: 0,
    smoothTargetZ: 0,
    smoothTargetLat: 0,
    smoothTargetDepth: 0,
    rushSpeed: 0,
    firingDamp: 1.0,
    dynWeight: 1.0,
    jukeTargetVx: 0,
    jukeTargetVy: 0,
    jukeVx: 0,
    jukeVy: 0,
    dodgeVx: 0,
    dodgeVy: 0,
    dodgeVz: 0,
    avoidVx: 0,
    avoidVy: 0,
    avoidVz: 0,
    visVx: 0,
    visVy: 0,
    visVz: 0,
    smoothScale: 1.0,
    scaleInitialized: false,
    smoothSpinRate: 6.0
  };
}

function _zeroSmoothState(sm) {
  if (!sm) return;
  sm.posInitialized = false;
  sm.orientInitialized = false;
  sm.targetInitialized = false;
  sm.frameStartX = 0;
  sm.frameStartY = 0;
  sm.frameStartZ = 0;
  sm.smoothTargetX = 0;
  sm.smoothTargetY = 0;
  sm.smoothTargetZ = 0;
  sm.smoothTargetLat = 0;
  sm.smoothTargetDepth = 0;
  sm.rushSpeed = 0;
  sm.firingDamp = 1.0;
  sm.dynWeight = 1.0;
  sm.jukeTargetVx = 0;
  sm.jukeTargetVy = 0;
  sm.jukeVx = 0;
  sm.jukeVy = 0;
  sm.dodgeVx = 0;
  sm.dodgeVy = 0;
  sm.dodgeVz = 0;
  sm.avoidVx = 0;
  sm.avoidVy = 0;
  sm.avoidVz = 0;
  sm.visVx = 0;
  sm.visVy = 0;
  sm.visVz = 0;
  sm.smoothScale = 1.0;
  sm.scaleInitialized = false;
  sm.smoothSpinRate = 6.0;
}

/**
 * Ensures a pre-allocated smooth kinematics state buffer exists on the mesh's userData.
 * Called once at pool creation or lazily on first active frame (zero GC in render loop).
 */
export function ensureEnemySmoothState(meshOrEnemy) {
  const mesh = _resolveMesh(meshOrEnemy);
  if (!mesh) return null;
  mesh.userData = mesh.userData || {};
  if (!mesh.userData.smoothMotion) {
    mesh.userData.smoothMotion = _createEmptySmoothState();
  }
  if (meshOrEnemy && meshOrEnemy !== mesh && typeof meshOrEnemy === 'object') {
    meshOrEnemy._smoothMotion = mesh.userData.smoothMotion;
  }
  return mesh.userData.smoothMotion;
}

/**
 * Toggles smooth enemy physics and movement ON when acquired from an object pool
 * (or spawned into the scene) and snaps tracking buffers to the spawn transform so
 * recycled meshes never streak or spin from their parked y = -10000 state.
 */
export function enableEnemySmoothMotion(meshOrEnemy, initialPos = null, initialQuat = null, initialScale = null) {
  const mesh = _resolveMesh(meshOrEnemy);
  if (!mesh) return null;

  const sm = ensureEnemySmoothState(meshOrEnemy);
  _zeroSmoothState(sm);
  sm.activationEpoch = (sm.activationEpoch + 1) | 0;

  const px = (initialPos && Number.isFinite(initialPos.x)) ? initialPos.x : (Number.isFinite(mesh.position.x) ? mesh.position.x : 0);
  const py = (initialPos && Number.isFinite(initialPos.y)) ? initialPos.y : (Number.isFinite(mesh.position.y) ? mesh.position.y : 0);
  const pz = (initialPos && Number.isFinite(initialPos.z)) ? initialPos.z : (Number.isFinite(mesh.position.z) ? mesh.position.z : 0);

  sm.frameStartX = px;
  sm.frameStartY = py;
  sm.frameStartZ = pz;
  sm.smoothTargetX = px;
  sm.smoothTargetY = py;
  sm.smoothTargetZ = pz;
  sm.posInitialized = true;

  if (initialQuat && initialQuat.isQuaternion) {
    mesh.quaternion.copy(initialQuat);
    sm.orientInitialized = true;
  } else {
    sm.orientInitialized = false;
  }
  if (mesh.rotation && mesh.rotation.order !== 'YXZ') {
    mesh.rotation.order = 'YXZ';
  }

  let resolvedScale = 1.0;
  if (typeof initialScale === 'number' && Number.isFinite(initialScale) && initialScale > 0) {
    resolvedScale = initialScale;
  } else if (initialScale && typeof initialScale.x === 'number' && Number.isFinite(initialScale.x) && initialScale.x > 0) {
    resolvedScale = initialScale.x;
  } else if (mesh.scale && Number.isFinite(mesh.scale.x) && mesh.scale.x > 0) {
    resolvedScale = mesh.scale.x;
  }
  sm.smoothScale = resolvedScale;
  sm.scaleInitialized = true;

  mesh.userData.smoothMovementActive = true;
  mesh.userData.smoothPhysicsActive = true;

  if (meshOrEnemy && meshOrEnemy !== mesh && typeof meshOrEnemy === 'object') {
    meshOrEnemy.smoothMovementActive = true;
    meshOrEnemy.smoothPhysicsActive = true;
    if (meshOrEnemy.jukeVelocity && typeof meshOrEnemy.jukeVelocity.set === 'function') {
      meshOrEnemy.jukeVelocity.set(0, 0, 0);
    }
  }
  return sm;
}

/**
 * Toggles smooth enemy physics and movement OFF when returned to an object pool
 * (parked at y = -10000) or destroyed, clearing all residual velocities and targets.
 */
export function disableEnemySmoothMotion(meshOrEnemy) {
  const mesh = _resolveMesh(meshOrEnemy);
  if (mesh) {
    mesh.userData = mesh.userData || {};
    mesh.userData.smoothMovementActive = false;
    mesh.userData.smoothPhysicsActive = false;
    if (mesh.userData.smoothMotion) {
      _zeroSmoothState(mesh.userData.smoothMotion);
    }
  }
  if (meshOrEnemy && meshOrEnemy !== mesh && typeof meshOrEnemy === 'object') {
    meshOrEnemy.smoothMovementActive = false;
    meshOrEnemy.smoothPhysicsActive = false;
    if (meshOrEnemy.jukeVelocity && typeof meshOrEnemy.jukeVelocity.set === 'function') {
      meshOrEnemy.jukeVelocity.set(0, 0, 0);
    }
  }
}

/**
 * Pool-lifecycle guard: returns true ONLY when the enemy and its smooth movement/physics
 * flags are actively enabled (never updates parked y = -10000 pooled instances).
 */
export function isEnemySmoothMotionActive(e) {
  if (!e || !e.mesh || e.isActive === false) return false;
  const ud = e.mesh.userData;
  if (ud) {
    if (
      ud.inPool ||
      ud.isActive === false ||
      ud.movementActive === false ||
      ud.physicsActive === false ||
      ud.smoothMovementActive === false ||
      ud.smoothPhysicsActive === false
    ) {
      return false;
    }
  }
  if (e.smoothMovementActive === false || e.smoothPhysicsActive === false) return false;
  return true;
}

/**
 * Frame-rate-independent scalar damping wrapper around THREE.MathUtils.damp.
 */
export function dampValue(current, target, lambda, dt) {
  if (!Number.isFinite(target)) return Number.isFinite(current) ? current : 0;
  if (!Number.isFinite(current)) return target;
  if (!Number.isFinite(dt) || dt <= 0) return current;
  return THREE.MathUtils.damp(current, target, lambda, dt);
}

/**
 * Frame-rate-independent exponential smoothing factor alpha in [0, 1].
 */
export function smoothAlpha(speed, dt) {
  if (!Number.isFinite(dt) || dt <= 0) return 0;
  if (!Number.isFinite(speed) || speed <= 0) return 0;
  return 1.0 - Math.exp(-speed * dt);
}

/**
 * Begins a smooth kinematics frame for an active enemy.
 * Detects large pool-respawn jumps automatically so recycled meshes never spike velocity.
 */
export function beginEnemySmoothFrame(e, dt) {
  const sm = ensureEnemySmoothState(e);
  if (!sm || !e || !e.mesh) return null;

  const pos = e.mesh.position;
  const dx = pos.x - sm.frameStartX;
  const dy = pos.y - sm.frameStartY;
  const dz = pos.z - sm.frameStartZ;
  const jumpedFar = !sm.posInitialized || (dx * dx + dy * dy + dz * dz > 900.0);

  if (jumpedFar) {
    sm.frameStartX = pos.x;
    sm.frameStartY = pos.y;
    sm.frameStartZ = pos.z;
    sm.smoothTargetX = pos.x;
    sm.smoothTargetY = pos.y;
    sm.smoothTargetZ = pos.z;
    sm.jukeVx = 0;
    sm.jukeVy = 0;
    sm.jukeTargetVx = 0;
    sm.jukeTargetVy = 0;
    sm.dodgeVx = 0;
    sm.dodgeVy = 0;
    sm.dodgeVz = 0;
    sm.avoidVx = 0;
    sm.avoidVy = 0;
    sm.avoidVz = 0;
    sm.visVx = 0;
    sm.visVy = 0;
    sm.visVz = 0;
    sm.rushSpeed = 0;
    sm.targetInitialized = false;
    sm.posInitialized = true;
  } else {
    sm.frameStartX = pos.x;
    sm.frameStartY = pos.y;
    sm.frameStartZ = pos.z;
  }

  if (e.mesh.rotation && e.mesh.rotation.order !== 'YXZ') {
    e.mesh.rotation.order = 'YXZ';
  }
  return sm;
}

/**
 * Smoothly damps uniform mesh scale (rush-out expansion & 10k <-> 5k dive breathing).
 */
export function dampEnemyScale(mesh, sm, targetScale, dt, lambda = 7.5) {
  if (!mesh || !Number.isFinite(targetScale) || targetScale <= 0) return;
  if (!sm) {
    mesh.scale.setScalar(targetScale);
    return;
  }
  if (!sm.scaleInitialized || !Number.isFinite(sm.smoothScale) || sm.smoothScale <= 0) {
    sm.smoothScale = targetScale;
    sm.scaleInitialized = true;
  } else {
    sm.smoothScale = dampValue(sm.smoothScale, targetScale, lambda, dt);
  }
  mesh.scale.setScalar(sm.smoothScale);
}

/**
 * Smoothly ramps lateral thruster jukes up and back down (zero instantaneous velocity snaps).
 */
export function updateSmoothJukeVelocity(e, sm, dt, now, isFiring = false, maxVx = 30.0, maxVy = 22.0) {
  if (!sm) return;
  if (!isFiring && now >= (e.nextJukeTime || 0)) {
    e.nextJukeTime = now + 1500 + Math.random() * 2100;
    e.jukeEndTime = now + 420 + Math.random() * 380;
    sm.jukeTargetVx = (Math.random() - 0.5) * maxVx;
    sm.jukeTargetVy = (Math.random() - 0.5) * maxVy;
  }

  const jukingNow = (!isFiring && now < (e.jukeEndTime || 0));
  const tgtX = jukingNow ? sm.jukeTargetVx : 0.0;
  const tgtY = jukingNow ? sm.jukeTargetVy : 0.0;
  const rate = jukingNow ? 5.2 : (isFiring ? 7.5 : 3.8);

  sm.jukeVx = dampValue(sm.jukeVx, tgtX, rate, dt);
  sm.jukeVy = dampValue(sm.jukeVy, tgtY, rate, dt);

  if (e.jukeVelocity && typeof e.jukeVelocity.set === 'function') {
    e.jukeVelocity.set(sm.jukeVx, sm.jukeVy, 0);
  }
}

/**
 * Zero-GC damped reactive dodge away from nearby player laser bolts.
 * Optional onNearBolt(lbolt, dx, dy, dz) callback supports Stage 4 shield hit ripples.
 */
export function updateSmoothLaserDodge(
  e,
  sm,
  dt,
  laserBolts,
  dodgeRadius = 7.2,
  dodgeSpeed = 20.0,
  combatDir = null,
  onNearBolt = null
) {
  if (!sm || !e || !e.mesh) return;
  const pos = e.mesh.position;
  let tgtVx = 0.0;
  let tgtVy = 0.0;
  let tgtVz = 0.0;
  let dodging = false;

  if (Array.isArray(laserBolts) && laserBolts.length > 0 && dodgeRadius > 0) {
    const radSq = dodgeRadius * dodgeRadius;
    const hasCdir = Boolean(combatDir && Number.isFinite(combatDir.x) && Number.isFinite(combatDir.z));
    const cDirX = hasCdir ? combatDir.x : 0.0;
    const cDirZ = hasCdir ? combatDir.z : -1.0;

    for (let li = 0, len = laserBolts.length; li < len; li++) {
      const lbolt = laserBolts[li];
      if (!lbolt || !lbolt.mesh) continue;
      const bp = lbolt.mesh.position;
      const bdx = pos.x - bp.x;
      const bdy = pos.y - bp.y;
      const bdz = pos.z - bp.z;
      const distSq = bdx * bdx + bdy * bdy + bdz * bdz;
      if (distSq < radSq) {
        if (typeof onNearBolt === 'function') {
          onNearBolt(lbolt, bdx, bdy, bdz);
        }
        let lx = bdx;
        let ly = bdy;
        let lz = bdz;
        if (hasCdir) {
          const depthProj = lx * cDirX + lz * cDirZ;
          lx -= cDirX * depthProj;
          lz -= cDirZ * depthProj;
        } else {
          lz = 0.0;
        }
        const latSq = lx * lx + ly * ly + lz * lz;
        if (latSq > 0.001) {
          const invLat = 1.0 / Math.sqrt(latSq);
          // Smooth falloff near the edge of the detection sphere so dodge eases in gently
          const dist = Math.sqrt(distSq);
          const prox = THREE.MathUtils.clamp((dodgeRadius - dist) / dodgeRadius, 0.25, 1.0);
          const spd = dodgeSpeed * prox;
          tgtVx = lx * invLat * spd;
          tgtVy = ly * invLat * spd;
          tgtVz = lz * invLat * spd;
          dodging = true;
        }
        break;
      }
    }
  }

  const rate = dodging ? 9.0 : 5.2;
  sm.dodgeVx = dampValue(sm.dodgeVx, tgtVx, rate, dt);
  sm.dodgeVy = dampValue(sm.dodgeVy, tgtVy, rate, dt);
  sm.dodgeVz = dampValue(sm.dodgeVz, tgtVz, rate, dt);

  if (Math.abs(sm.dodgeVx) > 1e-4 || Math.abs(sm.dodgeVy) > 1e-4 || Math.abs(sm.dodgeVz) > 1e-4) {
    pos.x += sm.dodgeVx * dt;
    pos.y += sm.dodgeVy * dt;
    pos.z += sm.dodgeVz * dt;
  }
}

/**
 * Velocity-damped inter-enemy proximity separation (tangential on player combat shell).
 * Replaces aggressive single-frame `overlap * 0.72` position teleports that cause
 * enemy-to-enemy jitter/oscillation while keeping ships safely separated.
 */
export function applySmoothProximityAvoidance(
  e,
  sm,
  dt,
  activeEnemies,
  enemyIndex,
  playerPos,
  options = {}
) {
  if (!e || !e.mesh || !sm) return;
  const pos = e.mesh.position;
  const px = playerPos.x;
  const py = playerPos.y;
  const pz = playerPos.z;
  const lockRadius = Number(options.lockRadius) || 0;

  if (!Array.isArray(activeEnemies) || activeEnemies.length <= 1) {
    sm.avoidVx = dampValue(sm.avoidVx, 0, 6.5, dt);
    sm.avoidVy = dampValue(sm.avoidVy, 0, 6.5, dt);
    sm.avoidVz = dampValue(sm.avoidVz, 0, 6.5, dt);
    if (lockRadius > 0) {
      const rx = pos.x - px;
      const ry = pos.y - py;
      const rz = pos.z - pz;
      const rLen = Math.hypot(rx, ry, rz);
      if (rLen > 1e-6) {
        const s = lockRadius / rLen;
        pos.set(px + rx * s, py + ry * s, pz + rz * s);
      }
    }
    return;
  }

  const rushMode = Boolean(options.rushMode);
  const defaultScale = Number(options.defaultScale) || 1.0;
  const baseMinSep = Number(options.baseMinSep) || 6.0;
  const scaleMult = Number(options.scaleMult) || 3.2;
  const detectMult = Number(options.detectMult) || 1.7;
  const isSelfCenter = Boolean(options.isSelfCenter && lockRadius > 0);
  const centerPriority = Boolean(options.centerPriority);

  const curScaleX = (e.mesh.scale && typeof e.mesh.scale.x === 'number') ? e.mesh.scale.x : defaultScale;
  const rx = pos.x - px;
  const ry = pos.y - py;
  const rz = pos.z - pz;
  const rLen = Math.hypot(rx, ry, rz) || 1.0;
  const rhx = rx / rLen;
  const rhy = ry / rLen;
  const rhz = rz / rLen;

  let accumVx = 0.0;
  let accumVy = 0.0;
  let accumVz = 0.0;
  let hasRepulsion = false;

  for (let j = 0, len = activeEnemies.length; j < len; j++) {
    if (j === enemyIndex) continue;
    const other = activeEnemies[j];
    if (!other || other === e || !other.mesh || other.isActive === false) continue;
    const oud = other.mesh.userData;
    if (oud && (oud.inPool || oud.isActive === false)) continue;

    const op = other.mesh.position;
    const sdx = pos.x - op.x;
    const sdy = pos.y - op.y;
    const sdz = pos.z - op.z;
    const otherScale = (other.mesh.scale && typeof other.mesh.scale.x === 'number') ? other.mesh.scale.x : defaultScale;
    const minSafeSep = Math.max(baseMinSep, (curScaleX + otherScale) * scaleMult);
    const detectRadius = minSafeSep * detectMult;
    const sepDistSq = sdx * sdx + sdy * sdy + sdz * sdz;
    if (sepDistSq >= detectRadius * detectRadius) continue;

    let nx, ny, nz, sepDist;
    if (sepDistSq > 1e-8) {
      sepDist = Math.sqrt(sepDistSq);
      const invD = 1.0 / sepDist;
      nx = sdx * invD;
      ny = sdy * invD;
      nz = sdz * invD;
    } else {
      sepDist = 0;
      const tieAngle = ((enemyIndex >= 0 ? enemyIndex : j) + 1) * 2.3999632;
      nx = Math.cos(tieAngle);
      ny = Math.sin(tieAngle);
      nz = 0;
    }

    const isOtherCenter = centerPriority && Boolean(other._centerScreenAttack);
    let repulseSpeed = 0;
    if (sepDist < minSafeSep) {
      const overlapFrac = THREE.MathUtils.clamp((minSafeSep - sepDist) / Math.max(0.5, minSafeSep), 0.0, 1.0);
      const baseMax = isSelfCenter ? 16.0 : (isOtherCenter ? 30.0 : 24.0);
      repulseSpeed = baseMax * (0.45 + 0.55 * overlapFrac);
    } else {
      const proxT = THREE.MathUtils.clamp((detectRadius - sepDist) / Math.max(1e-4, detectRadius - minSafeSep), 0.0, 1.0);
      // C1-continuous smoothstep ramp so repulsion glides in with zero jerk
      const smoothProx = proxT * proxT * (3.0 - 2.0 * proxT);
      const softMax = isSelfCenter ? 11.0 : (isOtherCenter ? 24.0 : 16.0);
      repulseSpeed = smoothProx * softMax;
    }

    if (rushMode) {
      const xyLen = Math.hypot(nx, ny);
      if (xyLen > 0.15) {
        accumVx += (nx / xyLen) * repulseSpeed;
        accumVy += (ny / xyLen) * repulseSpeed;
      } else {
        const veerAngle = ((enemyIndex >= 0 ? enemyIndex : j) + 1) * 2.3999632;
        accumVx += Math.cos(veerAngle) * repulseSpeed;
        accumVy += Math.sin(veerAngle) * repulseSpeed;
      }
    } else {
      const radialDot = nx * rhx + ny * rhy + nz * rhz;
      let tx = nx - rhx * radialDot;
      let ty = ny - rhy * radialDot;
      let tz = nz - rhz * radialDot;
      let tLen = Math.hypot(tx, ty, tz);
      if (tLen < 0.15) {
        const veerAngle = ((enemyIndex >= 0 ? enemyIndex : j) + 1) * 2.3999632;
        tx = Math.cos(veerAngle);
        ty = Math.sin(veerAngle);
        tz = 0;
        tLen = 1.0;
      }
      const invT = repulseSpeed / tLen;
      accumVx += tx * invT;
      accumVy += ty * invT;
      accumVz += tz * invT;
    }
    hasRepulsion = true;
  }

  // Cap combined repulsion velocity to prevent overshoot in dense waves
  const maxCombined = 30.0;
  const accumMagSq = accumVx * accumVx + accumVy * accumVy + accumVz * accumVz;
  if (accumMagSq > maxCombined * maxCombined) {
    const scaleDown = maxCombined / Math.sqrt(accumMagSq);
    accumVx *= scaleDown;
    accumVy *= scaleDown;
    accumVz *= scaleDown;
  }

  const dampLambda = hasRepulsion ? 8.5 : 6.0;
  sm.avoidVx = dampValue(sm.avoidVx, accumVx, dampLambda, dt);
  sm.avoidVy = dampValue(sm.avoidVy, accumVy, dampLambda, dt);
  sm.avoidVz = dampValue(sm.avoidVz, accumVz, dampLambda, dt);

  pos.x += sm.avoidVx * dt;
  pos.y += sm.avoidVy * dt;
  pos.z += sm.avoidVz * dt;

  if (isSelfCenter && lockRadius > 0) {
    const nrX = pos.x - px;
    const nrY = pos.y - py;
    const nrZ = pos.z - pz;
    const nrLen = Math.hypot(nrX, nrY, nrZ);
    if (nrLen > 1e-6) {
      const s = lockRadius / nrLen;
      pos.set(px + nrX * s, py + nrY * s, pz + nrZ * s);
    }
  }
}

/**
 * Smoothly enforces radial distance bounds [minDistUnits, maxDistUnits] around playerPos
 * without harsh single-frame radial teleports, while maintaining strict safety floors.
 */
export function enforceSmoothRadialBounds(pos, playerPos, minDistUnits, maxDistUnits, dt, combatDir = null) {
  const hasCdir = Boolean(combatDir && Number.isFinite(combatDir.x) && Number.isFinite(combatDir.z));
  const rawDx = hasCdir ? combatDir.x : 0.0;
  const rawDz = hasCdir ? combatDir.z : -1.0;
  const dLen = Math.hypot(rawDx, rawDz) || 1.0;
  const cX = rawDx / dLen;
  const cZ = rawDz / dLen;

  let rx = pos.x - playerPos.x;
  const ry = pos.y - playerPos.y;
  let rz = pos.z - playerPos.z;

  const forwardProj = rx * cX + rz * cZ;
  if (forwardProj < 2.0) {
    const pushAmt = 2.0 - forwardProj;
    rx += cX * pushAmt;
    rz += cZ * pushAmt;
    pos.x = playerPos.x + rx;
    pos.z = playerPos.z + rz;
  }

  const dist = Math.hypot(rx, ry, rz);
  if (minDistUnits > 0 && dist < minDistUnits) {
    const hardFloor = minDistUnits * 0.96;
    const smoothDist = Math.max(hardFloor, dampValue(dist, minDistUnits, 16.0, dt));
    if (dist > 1e-4) {
      const s = smoothDist / dist;
      pos.set(playerPos.x + rx * s, playerPos.y + ry * s, playerPos.z + rz * s);
    } else {
      pos.set(playerPos.x + cX * minDistUnits, playerPos.y, playerPos.z + cZ * minDistUnits);
    }
  } else if (maxDistUnits > 0 && dist > maxDistUnits) {
    const hardCeil = maxDistUnits * 1.04;
    const smoothDist = Math.min(hardCeil, dampValue(dist, maxDistUnits, 14.0, dt));
    if (dist > 1e-4) {
      const s = smoothDist / dist;
      pos.set(playerPos.x + rx * s, playerPos.y + ry * s, playerPos.z + rz * s);
    }
  }
}

/**
 * Smooth exponential angular convergence on the unit sphere (Stage 3 center-screen attack).
 * Zero allocations.
 */
export function stepSmoothSphereDirection(curDir, targetDir, dt, angLambda, maxAngSpeed, outDir) {
  const dot = THREE.MathUtils.clamp(curDir.dot(targetDir), -1.0, 1.0);
  const angle = Math.acos(dot);
  if (angle < 1e-5) {
    outDir.copy(targetDir);
    return 0;
  }

  const expStep = angle * smoothAlpha(angLambda, dt);
  const maxStep = maxAngSpeed * dt;
  const stepAngle = Math.min(angle, Math.min(expStep, maxStep));

  if (stepAngle >= angle - 1e-5) {
    outDir.copy(targetDir);
    return 0;
  }

  _SCRATCH_AXIS.crossVectors(curDir, targetDir);
  if (_SCRATCH_AXIS.lengthSq() < 1e-10) {
    _SCRATCH_AXIS.set(0, 1, 0);
    if (Math.abs(curDir.y) > 0.9) _SCRATCH_AXIS.set(1, 0, 0);
    _SCRATCH_AXIS.cross(curDir);
  }
  _SCRATCH_AXIS.normalize();

  const cosA = Math.cos(stepAngle);
  const sinA = Math.sin(stepAngle);
  const ax = _SCRATCH_AXIS.x;
  const ay = _SCRATCH_AXIS.y;
  const az = _SCRATCH_AXIS.z;
  const vx = curDir.x;
  const vy = curDir.y;
  const vz = curDir.z;
  const kDotV = ax * vx + ay * vy + az * vz;

  // Rodrigues' rotation formula
  outDir.set(
    vx * cosA + (ay * vz - az * vy) * sinA + ax * kDotV * (1.0 - cosA),
    vy * cosA + (az * vx - ax * vz) * sinA + ay * kDotV * (1.0 - cosA),
    vz * cosA + (ax * vy - ay * vx) * sinA + az * kDotV * (1.0 - cosA)
  ).normalize();

  return Math.max(0, angle - stepAngle);
}

/**
 * Computes damped actual flight velocity and smoothly slerps the enemy's quaternion
 * toward the desired look-at + forward-dive + velocity-synced bank/pitch attitude.
 * Completely removes Euler grid-snapping and abrupt frame-to-frame rotation pops.
 */
export function finalizeSmoothEnemyOrientation(e, sm, dt, opts = {}) {
  if (!e || !e.mesh || !sm) return;
  const mesh = e.mesh;
  const pos = mesh.position;

  const hasCdir = Boolean(opts.combatDir && Number.isFinite(opts.combatDir.x) && Number.isFinite(opts.combatDir.z));
  const cDirX = hasCdir ? opts.combatDir.x : 0.0;
  const cDirZ = hasCdir ? opts.combatDir.z : -1.0;
  const cRightX = hasCdir ? -cDirZ : 1.0;
  const cRightZ = hasCdir ? cDirX : 0.0;

  // Measure actual frame velocity and low-pass damp it so banking & pitch lead are silky smooth
  if (dt > 1e-4) {
    const rawWx = THREE.MathUtils.clamp((pos.x - sm.frameStartX) / dt, -50.0, 50.0);
    const rawWy = THREE.MathUtils.clamp((pos.y - sm.frameStartY) / dt, -40.0, 40.0);
    const rawWz = THREE.MathUtils.clamp((pos.z - sm.frameStartZ) / dt, -60.0, 60.0);
    const localLatV = hasCdir ? (rawWx * cRightX + rawWz * cRightZ) : rawWx;
    const localDepthV = hasCdir ? (rawWx * cDirX + rawWz * cDirZ) : rawWz;

    const velLambda = Number(opts.velLambda) || 6.5;
    sm.visVx = dampValue(sm.visVx, localLatV, velLambda, dt);
    sm.visVy = dampValue(sm.visVy, rawWy, velLambda, dt);
    sm.visVz = dampValue(sm.visVz, localDepthV, velLambda, dt);
  }

  const targetDynWeight = Number.isFinite(opts.dynWeight) ? opts.dynWeight : 1.0;
  sm.dynWeight = dampValue(sm.dynWeight, targetDynWeight, 6.0, dt);

  let targetPitch = 0;
  let targetYaw = 0;
  let targetRoll = 0;

  if (opts.explicitEuler) {
    targetPitch = Number.isFinite(opts.pitch) ? opts.pitch : 0;
    targetYaw = Number.isFinite(opts.yaw) ? opts.yaw : 0;
    targetRoll = Number.isFinite(opts.roll) ? opts.roll : 0;
  } else {
    const lookYaw = Number.isFinite(opts.lookYaw) ? opts.lookYaw : 0;
    const lookPitch = Number.isFinite(opts.lookPitch) ? opts.lookPitch : 0;
    const forwardTilt = Number.isFinite(opts.forwardTilt) ? opts.forwardTilt : 0;
    const firePitch = Number.isFinite(opts.firePitch) ? opts.firePitch : 0;
    const fireYaw = Number.isFinite(opts.fireYaw) ? opts.fireYaw : 0;
    const suppressLookPitch = Boolean(opts.suppressLookPitch);
    const bankScale = Number.isFinite(opts.bankScale) ? opts.bankScale : 0.036;
    const yawLeadScale = Number.isFinite(opts.yawLeadScale) ? opts.yawLeadScale : 0.016;
    const pitchLeadScale = Number.isFinite(opts.pitchLeadScale) ? opts.pitchLeadScale : 0.024;

    const dw = sm.dynWeight;
    targetRoll = -THREE.MathUtils.clamp(sm.visVx * bankScale, -0.58, 0.58) * dw;
    targetYaw = lookYaw + fireYaw + THREE.MathUtils.clamp(-sm.visVx * yawLeadScale, -0.20, 0.20) * dw;
    targetPitch = forwardTilt + firePitch + (
      suppressLookPitch
        ? 0.0
        : (lookPitch + THREE.MathUtils.clamp(sm.visVy * pitchLeadScale, -0.16, 0.16) * dw)
    );
  }

  _SCRATCH_EULER.set(targetPitch, targetYaw, targetRoll, 'YXZ');
  _SCRATCH_QUAT.setFromEuler(_SCRATCH_EULER);

  const turnSpeed = Number(opts.turnSpeed) || 7.5;
  if (!sm.orientInitialized) {
    mesh.quaternion.copy(_SCRATCH_QUAT);
    sm.orientInitialized = true;
  } else {
    mesh.quaternion.slerp(_SCRATCH_QUAT, smoothAlpha(turnSpeed, dt));
  }

  // Smoothly couple optional spinRing rotation rate to actual flight speed
  if (mesh.userData && mesh.userData.spinRing) {
    const speedMag = Math.hypot(sm.visVx, sm.visVy, sm.visVz);
    const desiredSpin = 6.0 + Math.min(8.0, speedMag * 0.14);
    sm.smoothSpinRate = dampValue(sm.smoothSpinRate, desiredSpin, 5.0, dt);
    mesh.userData.spinRing.rotation.z += sm.smoothSpinRate * dt;
  }
}

export default {
  ensureEnemySmoothState,
  enableEnemySmoothMotion,
  disableEnemySmoothMotion,
  isEnemySmoothMotionActive,
  dampValue,
  smoothAlpha,
  beginEnemySmoothFrame,
  dampEnemyScale,
  updateSmoothJukeVelocity,
  updateSmoothLaserDodge,
  applySmoothProximityAvoidance,
  enforceSmoothRadialBounds,
  stepSmoothSphereDirection,
  finalizeSmoothEnemyOrientation
};
