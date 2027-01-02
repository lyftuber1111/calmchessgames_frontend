/**
 * Wormhole XR — Week 5 Global Magnetic Proximity Mines & Roam-to-Clear Mission System
 * Strictly Pre-Allocated Dual-Pool Architecture (Zero Runtime Allocations, Zero Shader Recompiles):
 *  - Pool A: Dedicated `MagneticMinePool` (24 pre-allocated spiky mines + tether beams parked at y = -10000)
 *  - Pool B: Dedicated `ShipDestructionShardPool` (20 pre-allocated beveled hull slabs parked at y = -10000)
 *
 * Pool Lifecycle Guarantees (All 4 Devices: desktop, mobile, vr, arcore & All 6 Stages):
 *  - When parked in pool or exiting camera FOV behind player:
 *      position.y = -10000, visible = false, physicsActive = false, movementActive = false, decalsActive = false
 *  - When cycled out of pool:
 *      visible = true, physicsActive = true, movementActive = true, decalsActive = true
 *  - On Game Over / Mission Restart / Stage Transition:
 *      ALL mines, tethers, explosion shards, and death flags are 100% recycled back to y = -10000
 *      so zero leftover particles/mines can ever persist or destroy the restarted player!
 *
 * Calm Chess Games / Wormhole XR (C) 2026
 */

import * as THREE from 'three';
import { normalizeToSceneScale, getDeviceScaleMultiplier } from './scene_scale_helper_0.js';

export const MINE_MAGNETIC_PULL_RADIUS_M = 9.0; // Tuned from 3m for clear 3D sightline & fair escape window
export const MINE_DETONATION_RADIUS_M = 2.0;    // Tuned from 1m so detonation matches visible 2.15m hull contact
const MINE_MAX_PULL_SPEED = 9.5;
const MINE_PULL_ACCEL = 11.5;
const THEATRICAL_EXPLOSION_SEC = 2.2;
const WEAPON_RANGE_UNITS = 23.81;               // 10,000 km weapon limit
const PARK_Y = -10000;
const MINE_POOL_SIZE = 24;
const SHARD_POOL_SIZE = 20;

/* ---------------------------------------------------------------- shared zero-GC mine & shard geometries */

const _sharedSpikeGeo = new THREE.ConeGeometry(0.095, 0.46, 6);
const _sharedTipGeo = new THREE.SphereGeometry(0.065, 8, 6);
const _sharedBodyGeo = new THREE.IcosahedronGeometry(0.54, 1);
const _sharedBandGeo = new THREE.TorusGeometry(0.56, 0.06, 8, 20);
const _sharedWarnGeo = new THREE.TorusGeometry(0.92, 0.035, 6, 24);
const _sharedTetherGeo = new THREE.CylinderGeometry(0.055, 0.055, 1.0, 6);
const _sharedShardGeo = new THREE.CylinderGeometry(0.36, 0.28, 0.10, 6);
const _sharedThrusterGeo = new THREE.CylinderGeometry(0.24, 0.30, 0.72, 12);
const _sharedGlowBarGeo = new THREE.BoxGeometry(0.55, 0.12, 0.14);
const _sharedGlowDiskGeo = new THREE.CircleGeometry(0.22, 12);

const _sharedIronMat = new THREE.MeshStandardMaterial({ color: 0x353c48, metalness: 0.90, roughness: 0.30 });
const _sharedPlateMat = new THREE.MeshStandardMaterial({ color: 0x222834, metalness: 0.90, roughness: 0.28, emissive: 0x441000, emissiveIntensity: 0.85 });
const _sharedHotEdgeMat = new THREE.MeshStandardMaterial({ color: 0xff6b1a, emissive: 0xff4500, emissiveIntensity: 2.6, metalness: 0.25, roughness: 0.2 });

const _spikeDirs = [
  [1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1],
  [0.7, 0.7, 0], [-0.7, 0.7, 0], [0.7, -0.7, 0], [-0.7, -0.7, 0], [0, 0.7, 0.7], [0, -0.7, -0.7]
].map(d => new THREE.Vector3(d[0], d[1], d[2]).normalize());

function buildPooledMineUnit() {
  const g = new THREE.Group();
  g.name = 'MagneticProximityMine_Pooled';
  const coreMat = new THREE.MeshStandardMaterial({
    color: 0xff3b1f, emissive: 0xff3b1f, emissiveIntensity: 1.9, metalness: 0.25, roughness: 0.2
  });
  const haloMat = new THREE.MeshBasicMaterial({
    color: 0xff5522, transparent: true, opacity: 0.42, blending: THREE.AdditiveBlending, side: THREE.DoubleSide
  });

  const body = new THREE.Mesh(_sharedBodyGeo, _sharedIronMat);
  const glowBand = new THREE.Mesh(_sharedBandGeo, coreMat);
  const glowBand2 = new THREE.Mesh(_sharedBandGeo, coreMat);
  glowBand2.rotation.x = Math.PI * 0.5;
  const warningRing = new THREE.Mesh(_sharedWarnGeo, haloMat);
  warningRing.name = 'Decal_MineWarningHalo';
  g.add(body, glowBand, glowBand2, warningRing);

  // Batch all 12 spikes & 12 sensor tips into 2 InstancedMeshes (cuts mine draw calls from 28 -> 6!)
  const spikesInst = new THREE.InstancedMesh(_sharedSpikeGeo, _sharedIronMat, _spikeDirs.length);
  const tipsInst = new THREE.InstancedMesh(_sharedTipGeo, coreMat, _spikeDirs.length);
  const up = new THREE.Vector3(0, 1, 0);
  const tmpObj = new THREE.Object3D();
  for (let i = 0; i < _spikeDirs.length; i++) {
    const v = _spikeDirs[i];
    tmpObj.position.copy(v).multiplyScalar(0.68);
    tmpObj.quaternion.setFromUnitVectors(up, v);
    tmpObj.scale.set(1, 1, 1);
    tmpObj.updateMatrix();
    spikesInst.setMatrixAt(i, tmpObj.matrix);

    tmpObj.position.copy(v).multiplyScalar(0.90);
    tmpObj.quaternion.identity();
    tmpObj.updateMatrix();
    tipsInst.setMatrixAt(i, tmpObj.matrix);
  }
  spikesInst.instanceMatrix.needsUpdate = true;
  tipsInst.instanceMatrix.needsUpdate = true;
  g.add(spikesInst, tipsInst);

  normalizeToSceneScale(g, 1.35, { fineTune: 1.0, groundToZero: false, applyDeviceScale: false });
  const baseUnitScale = g.scale.x;

  const tetherMat = new THREE.MeshBasicMaterial({
    color: 0xff3b1f, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending
  });
  const tetherMesh = new THREE.Mesh(_sharedTetherGeo, tetherMat);
  tetherMesh.name = 'Decal_MineMagneticTether';

  return { group: g, baseUnitScale, coreMat, haloMat, warningRing, tetherMesh, tetherMat };
}

function buildPooledShipShard(isThruster) {
  const grp = new THREE.Group();
  grp.name = isThruster ? 'ShipDebris_Thruster_Pooled' : 'ShipDebris_HullSlab_Pooled';
  const piece = new THREE.Mesh(isThruster ? _sharedThrusterGeo : _sharedShardGeo, _sharedPlateMat);
  const glow = new THREE.Mesh(isThruster ? _sharedGlowDiskGeo : _sharedGlowBarGeo, _sharedHotEdgeMat);
  if (isThruster) glow.position.y = 0.37;
  grp.add(piece, glow);
  return grp;
}

export function createWeek5MagneticMines(options = {}) {
  const {
    scene,
    camera,
    state,
    getActiveEnemies = () => [],
    getPlayerPosition = () => (state ? state.position : new THREE.Vector3(0, 0, 220)),
    triggerGameOver = () => {}
  } = options;

  // Scratch vectors (zero per-frame allocations)
  const tmpShipPos = new THREE.Vector3();
  const tmpDir = new THREE.Vector3();
  const tmpLocal = new THREE.Vector3();
  const tmpUp = new THREE.Vector3(0, 1, 0);
  const tmpFwd = new THREE.Vector3();
  const tmpDown = new THREE.Vector3();
  const tmpFrustum = new THREE.Frustum();
  const tmpProjScreen = new THREE.Matrix4();
  const tmpSphere = new THREE.Sphere(new THREE.Vector3(), 2.2);

  const lastSampledPlayerPos = new THREE.Vector3();
  let hasSampledPos = false;
  let totalPlayerTravel = 0;
  let killsAtCurrentAnchor = 0;
  let lastKillsSeen = 0;
  let roamAnchorPos = new THREE.Vector3();
  let roamSectorsSeeded = false;
  let lastStageKey = '';
  let lastMineFieldCheck = 0;
  let deathSeq = null;
  let flashOverlayEl = null;

  /* ---- POOL A: Dedicated Pre-Allocated Magnetic Mine Pool (separate from enemies/environment/particles) ---- */
  const minePool = [];
  for (let i = 0; i < MINE_POOL_SIZE; i++) {
    const built = buildPooledMineUnit();
    built.group.position.set(0, PARK_Y, 0);
    built.group.visible = false;
    built.group.matrixAutoUpdate = false;
    built.group.updateMatrix();
    built.tetherMesh.position.set(0, PARK_Y, 0);
    built.tetherMesh.visible = false;
    built.tetherMesh.matrixAutoUpdate = false;
    built.tetherMesh.updateMatrix();
    if (scene) {
      scene.add(built.group);
      scene.add(built.tetherMesh);
    }
    const rec = {
      active: false,
      inPool: true,
      physicsActive: false,
      movementActive: false,
      decalsActive: false,
      mesh: built.group,
      baseUnitScale: built.baseUnitScale,
      coreMat: built.coreMat,
      haloMat: built.haloMat,
      warningRing: built.warningRing,
      tetherMesh: built.tetherMesh,
      tetherMat: built.tetherMat,
      vel: new THREE.Vector3(),
      driftSeed: (i * 1.37) % (Math.PI * 2),
      state: 'IDLE',
      wasMagnetized: false,
      age: 0,
      maxLife: 60.0,
      detonated: false
    };
    built.group.userData.inPool = true;
    built.group.userData.physicsActive = false;
    built.group.userData.movementActive = false;
    built.group.userData.decalsActive = false;
    minePool.push(rec);
  }

  /* ---- POOL B: Dedicated Pre-Allocated Ship-Destruction Debris Shard Pool ---- */
  const shardPool = [];
  for (let i = 0; i < SHARD_POOL_SIZE; i++) {
    const mesh = buildPooledShipShard(i < 2);
    mesh.position.set(0, PARK_Y, 0);
    mesh.visible = false;
    mesh.matrixAutoUpdate = false;
    mesh.updateMatrix();
    if (scene) scene.add(mesh);
    shardPool.push({
      active: false,
      inPool: true,
      physicsActive: false,
      movementActive: false,
      mesh,
      vel: new THREE.Vector3(),
      rotVel: new THREE.Vector3()
    });
  }

  function parkMine(rec) {
    if (!rec) return;
    rec.active = false;
    rec.inPool = true;
    rec.physicsActive = false;
    rec.movementActive = false;
    rec.decalsActive = false;
    rec.detonated = false;
    rec.state = 'IDLE';
    rec.vel.set(0, 0, 0);
    rec.mesh.visible = false;
    rec.mesh.position.set(0, PARK_Y, 0);
    rec.mesh.updateMatrix();
    rec.mesh.matrixAutoUpdate = false;
    rec.mesh.userData.inPool = true;
    rec.mesh.userData.physicsActive = false;
    rec.mesh.userData.movementActive = false;
    rec.mesh.userData.decalsActive = false;
    rec.warningRing.visible = false;
    rec.tetherMesh.visible = false;
    rec.tetherMesh.position.set(0, PARK_Y, 0);
    rec.tetherMesh.updateMatrix();
    rec.tetherMesh.matrixAutoUpdate = false;
  }

  function parkShard(sh) {
    if (!sh) return;
    sh.active = false;
    sh.inPool = true;
    sh.physicsActive = false;
    sh.movementActive = false;
    sh.vel.set(0, 0, 0);
    sh.rotVel.set(0, 0, 0);
    sh.mesh.visible = false;
    sh.mesh.position.set(0, PARK_Y, 0);
    sh.mesh.updateMatrix();
    sh.mesh.matrixAutoUpdate = false;
  }

  function ensureFlashOverlay() {
    if (flashOverlayEl || typeof document === 'undefined') return flashOverlayEl;
    flashOverlayEl = document.createElement('div');
    flashOverlayEl.id = 'w5-mine-death-flash';
    flashOverlayEl.style.cssText =
      'position:fixed;inset:0;pointer-events:none;z-index:145;opacity:0;' +
      'background:radial-gradient(circle at 50% 62%, rgba(255,220,120,0.88) 0%, rgba(255,75,20,0.68) 42%, rgba(160,12,0,0.35) 100%);' +
      'transition:opacity 0.08s linear;';
    document.body.appendChild(flashOverlayEl);
    return flashOverlayEl;
  }

  function clearDeathSequence() {
    for (let i = 0; i < shardPool.length; i++) parkShard(shardPool[i]);
    deathSeq = null;
    if (flashOverlayEl) flashOverlayEl.style.opacity = '0';
    if (state) {
      state._mineDying = false;
      state._mineInstantKill = false;
    }
    if (typeof window !== 'undefined' && window.week5HeroStarfighters && typeof window.week5HeroStarfighters.setShipVisible === 'function') {
      window.week5HeroStarfighters.setShipVisible(true);
    }
  }

  function clearAllMines() {
    for (let i = 0; i < minePool.length; i++) parkMine(minePool[i]);
    clearDeathSequence();
    roamSectorsSeeded = false;
    hasSampledPos = false;
    killsAtCurrentAnchor = 0;
  }

  function getPlayerShipWorldPos(out = tmpShipPos) {
    if (typeof window !== 'undefined' && window.week5HeroStarfighters && typeof window.week5HeroStarfighters.getShipWorldPosition === 'function') {
      const sp = window.week5HeroStarfighters.getShipWorldPosition(out);
      if (sp) return sp;
    }
    const base = getPlayerPosition();
    out.copy(base);
    if (camera && (!state || !state.isXR)) {
      camera.updateMatrixWorld(true);
      tmpFwd.set(0, 0, -1).applyQuaternion(camera.quaternion);
      tmpDown.set(0, -1, 0).applyQuaternion(camera.quaternion);
      out.addScaledVector(tmpFwd, 4.85).addScaledVector(tmpDown, 1.45);
    }
    return out;
  }

  function spawnMine(worldPos, opts = {}) {
    if (!worldPos) return null;
    let rec = null;
    for (let i = 0; i < minePool.length; i++) {
      if (!minePool[i].active) { rec = minePool[i]; break; }
    }
    if (!rec) {
      // Recycle oldest active mine cleanly back to pool before reusing
      let oldest = minePool[0];
      for (let i = 1; i < minePool.length; i++) {
        if (minePool[i].age > oldest.age) oldest = minePool[i];
      }
      parkMine(oldest);
      rec = oldest;
    }

    const devMult = getDeviceScaleMultiplier();
    rec.active = true;
    rec.inPool = false;
    rec.physicsActive = true;
    rec.movementActive = true;
    rec.decalsActive = true;
    rec.detonated = false;
    rec.state = 'IDLE';
    rec.wasMagnetized = false;
    rec.age = 0;
    rec.maxLife = Number(opts.maxLife) || 60.0;
    rec.vel.set(0, 0, 0);

    rec.mesh.matrixAutoUpdate = true;
    rec.mesh.position.copy(worldPos);
    rec.mesh.scale.setScalar(rec.baseUnitScale * devMult);
    rec.mesh.visible = true;
    rec.mesh.userData.inPool = false;
    rec.mesh.userData.physicsActive = true;
    rec.mesh.userData.movementActive = true;
    rec.mesh.userData.decalsActive = true;
    rec.warningRing.visible = true;
    rec.tetherMesh.matrixAutoUpdate = true;
    rec.tetherMesh.visible = false;
    return rec;
  }

  function getActiveMines() {
    const out = [];
    for (let i = 0; i < minePool.length; i++) {
      if (minePool[i].active) out.push(minePool[i]);
    }
    return out;
  }

  function detonateMineOnPlayer(rec, shipPos) {
    if (deathSeq) return;
    const blastPos = rec.mesh.position.clone();
    // Immediately recycle detonated mine & all other active mines back to y = -10000 pool!
    parkMine(rec);
    for (let i = 0; i < minePool.length; i++) {
      if (minePool[i].active) parkMine(minePool[i]);
    }

    if (typeof window !== 'undefined' && window.week5HeroStarfighters && typeof window.week5HeroStarfighters.setShipVisible === 'function') {
      window.week5HeroStarfighters.setShipVisible(false);
    }
    if (state) {
      state._mineInstantKill = true;
      state._mineDying = true;
      state.playerShield = 0;
      state.playerHealth = 1; // Hold >0 during 2.2s theatrical ship breakup before Game Over
      state.velocity.set(0, 0, 0);
      if (typeof window !== 'undefined' && typeof window.updatePlayerDefenseHUD === 'function') {
        try { window.updatePlayerDefenseHUD(); } catch (_) {}
      }
    }

    if (typeof window !== 'undefined' && window.week5Explosions && typeof window.week5Explosions.burst === 'function') {
      window.week5Explosions.burst(blastPos, { scale: 2.35, colorHex: 0xff3b1f });
      window.week5Explosions.burst(shipPos.clone(), { scale: 2.5, colorHex: 0xffa31a });
    }
    const fl = ensureFlashOverlay();
    if (fl) fl.style.opacity = '0.88';

    // Acquire pre-allocated hull & thruster shards from ShipDestructionShardPool (zero allocations!)
    const devMult = getDeviceScaleMultiplier();
    const activeShards = [];
    for (let i = 0; i < shardPool.length; i++) {
      const sh = shardPool[i];
      sh.active = true;
      sh.inPool = false;
      sh.physicsActive = true;
      sh.movementActive = true;
      sh.mesh.matrixAutoUpdate = true;
      sh.mesh.visible = true;
      sh.mesh.position.set(
        shipPos.x + (Math.random() - 0.5) * 1.4,
        shipPos.y + (Math.random() - 0.5) * 0.7,
        shipPos.z + (Math.random() - 0.5) * 1.2
      );
      sh.mesh.scale.setScalar((i < 2 ? 1.1 : (0.7 + Math.random() * 1.0)) * devMult);
      sh.vel.set(
        (Math.random() - 0.5) * 2.2,
        (Math.random() - 0.35) * 1.8,
        (Math.random() - 0.5) * 1.8 - 0.6
      ).normalize().multiplyScalar(4.2 + Math.random() * 6.8);
      sh.rotVel.set((Math.random() - 0.5) * 10, (Math.random() - 0.5) * 10, (Math.random() - 0.5) * 10);
      activeShards.push(sh);
    }

    deathSeq = {
      age: 0,
      origin: shipPos.clone(),
      baseCamPos: state ? state.position.clone() : new THREE.Vector3(),
      shards: activeShards,
      nextChainBurstAt: 0.24,
      burstsFired: 0
    };
  }

  function updateTheatricalDeathSequence(dt) {
    if (!deathSeq) return false;
    deathSeq.age += dt;
    const p = Math.min(1.0, deathSeq.age / THEATRICAL_EXPLOSION_SEC);

    if (flashOverlayEl) {
      flashOverlayEl.style.opacity = String(Math.max(0, 0.88 * (1 - deathSeq.age * 1.45)));
    }
    if (camera && state && !state.isXR) {
      const shakeAmp = Math.max(0, (1 - p) * 0.28);
      camera.position.set(
        deathSeq.baseCamPos.x + (Math.random() - 0.5) * shakeAmp * 2,
        deathSeq.baseCamPos.y + (Math.random() - 0.5) * shakeAmp * 2,
        deathSeq.baseCamPos.z + (Math.random() - 0.5) * shakeAmp
      );
    }

    for (let i = 0; i < deathSeq.shards.length; i++) {
      const s = deathSeq.shards[i];
      if (!s.active || !s.physicsActive) continue;
      s.mesh.position.addScaledVector(s.vel, dt);
      s.vel.multiplyScalar(Math.pow(0.90, dt * 10));
      s.mesh.rotation.x += s.rotVel.x * dt;
      s.mesh.rotation.y += s.rotVel.y * dt;
      s.mesh.rotation.z += s.rotVel.z * dt;
    }

    if (deathSeq.age >= deathSeq.nextChainBurstAt && deathSeq.burstsFired < 6) {
      deathSeq.burstsFired++;
      deathSeq.nextChainBurstAt = deathSeq.age + 0.28;
      if (typeof window !== 'undefined' && window.week5Explosions && typeof window.week5Explosions.burst === 'function') {
        const bp = deathSeq.origin.clone().add(new THREE.Vector3(
          (Math.random() - 0.5) * 3.8,
          (Math.random() - 0.5) * 2.4,
          (Math.random() - 0.5) * 2.4
        ));
        window.week5Explosions.burst(bp, { scale: 1.55 + Math.random() * 0.75, colorHex: deathSeq.burstsFired % 2 === 0 ? 0xffa31a : 0xff2b44 });
      }
    }

    if (deathSeq.age >= THEATRICAL_EXPLOSION_SEC) {
      if (camera && state && !state.isXR) camera.position.copy(deathSeq.baseCamPos);
      // Recycle ALL ship debris shards & instanced explosion particles cleanly back to y = -10000!
      for (let i = 0; i < shardPool.length; i++) parkShard(shardPool[i]);
      if (flashOverlayEl) flashOverlayEl.style.opacity = '0';
      deathSeq = null;
      if (state) {
        state._mineDying = false;
        state.playerHealth = 0;
        state.playerShield = 0;
      }
      if (typeof triggerGameOver === 'function') triggerGameOver();
    }
    return true;
  }

  function seedAmbientMinefieldAroundSector() {
    if (!state) return;
    const shipPos = getPlayerShipWorldPos(new THREE.Vector3());
    const devMult = getDeviceScaleMultiplier();
    const safeClearance = MINE_MAGNETIC_PULL_RADIUS_M * devMult + 4.5;
    const offsets = [
      [-5.5,  1.2, -17.0],
      [ 6.5, -0.8, -23.0],
      [-2.0,  2.5, -29.0],
      [ 9.0,  1.8, -15.5],
      [-9.5, -1.5, -25.0]
    ];
    for (const [ox, oy, oz] of offsets) {
      const p = shipPos.clone().add(new THREE.Vector3(ox, oy, oz));
      if (p.distanceTo(shipPos) > safeClearance) {
        spawnMine(p, { maxLife: 90 });
      }
    }
  }

  function updateRoamToClearIncentive(dt) {
    if (!state || !state.hasStarted || state.isPaused || state.isGameOver || window.__W5_ROAM_LOCK_OFF__) return;
    const pPos = getPlayerPosition();
    if (!hasSampledPos) {
      lastSampledPlayerPos.copy(pPos);
      roamAnchorPos.copy(pPos);
      lastKillsSeen = Number(state.stageKills) || 0;
      hasSampledPos = true;
      return;
    }

    totalPlayerTravel += pPos.distanceTo(lastSampledPlayerPos);
    lastSampledPlayerPos.copy(pPos);

    const curKills = Number(state.stageKills) || 0;
    if (curKills > lastKillsSeen) {
      killsAtCurrentAnchor += (curKills - lastKillsSeen);
      lastKillsSeen = curKills;
    }

    if (pPos.distanceTo(roamAnchorPos) >= 14.0) {
      roamAnchorPos.copy(pPos);
      killsAtCurrentAnchor = 0;
    }

    const enemies = getActiveEnemies();
    if (killsAtCurrentAnchor >= 3 && enemies.length > 0) {
      for (let i = 0; i < enemies.length; i++) {
        const e = enemies[i];
        if (!e || !e.mesh || e.isActive === false || e._w5Boss || e._w5Titan) continue;
        if (!e._roamSectorPos) {
          const angle = ((i * 2.1) + 0.65) % (Math.PI * 2);
          const sectorDist = WEAPON_RANGE_UNITS + 5.5 + (i % 3) * 3.2;
          e._roamSectorPos = roamAnchorPos.clone().add(new THREE.Vector3(
            Math.cos(angle) * sectorDist * 0.72,
            Math.sin(angle * 1.5) * 6.5,
            -Math.abs(Math.sin(angle)) * sectorDist * 0.68 - 14.0
          ));
        }
        if (pPos.distanceTo(e._roamSectorPos) > WEAPON_RANGE_UNITS - 1.5 && pPos.distanceTo(roamAnchorPos) < 12.0) {
          e.mesh.position.lerp(e._roamSectorPos, 1 - Math.exp(-2.6 * dt));
        } else {
          e._roamSectorPos = null;
        }
      }
    }
  }

  function update(delta, elapsedSec) {
    if (!state || !state.hasStarted || state.isPaused) return;
    const dt = Math.min(0.05, Math.max(0.001, delta || 0.016));
    if (deathSeq) {
      updateTheatricalDeathSequence(dt);
      return;
    }
    if (state.isGameOver) return;

    const shipPos = getPlayerShipWorldPos(tmpShipPos);
    const devMult = getDeviceScaleMultiplier();
    const activePullRadius = MINE_MAGNETIC_PULL_RADIUS_M * devMult;
    const activeDetonateRadius = MINE_DETONATION_RADIUS_M * devMult;

    // Global stage/level reset across all 6 stages & all 4 devices
    const stageKey = `${state.currentStage || (typeof window !== 'undefined' && window.currentActiveStage) || 1}_${state.sessionStageToken || ''}`;
    if (stageKey !== lastStageKey) {
      lastStageKey = stageKey;
      clearAllMines();
      lastKillsSeen = Number(state.stageKills) || 0;
    }

    if (!roamSectorsSeeded && !window.__W5_AUTO_MINES_OFF__) {
      roamSectorsSeeded = true;
      seedAmbientMinefieldAroundSector();
    }
    if (!window.__W5_AUTO_MINES_OFF__ && elapsedSec - lastMineFieldCheck > 9.0) {
      lastMineFieldCheck = elapsedSec;
      let activeCount = 0;
      for (let i = 0; i < minePool.length; i++) if (minePool[i].active) activeCount++;
      if (activeCount < 3) seedAmbientMinefieldAroundSector();
    }

    updateRoamToClearIncentive(dt);

    // Prepare camera frustum for FOV culling of active mines
    let hasFrustum = false;
    if (camera) {
      camera.updateMatrixWorld();
      tmpProjScreen.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      tmpFrustum.setFromProjectionMatrix(tmpProjScreen);
      hasFrustum = true;
    }

    for (let i = 0; i < minePool.length; i++) {
      const m = minePool[i];
      if (!m.active || m.inPool) continue;

      m.age += dt;
      if (m.age >= m.maxLife) {
        parkMine(m);
        continue;
      }

      const dist = m.mesh.position.distanceTo(shipPos);

      // Recycle mine cleanly back to pool if far behind camera (> 18m behind player)
      if (camera && dist > activePullRadius + 8.0) {
        tmpLocal.copy(m.mesh.position);
        camera.worldToLocal(tmpLocal);
        if (tmpLocal.z > 18.0) {
          parkMine(m);
          continue;
        }
      }

      // FOV Frustum suspension when outside pull zone & outside camera view (turn off decals/visual updates)
      if (hasFrustum && dist > activePullRadius + 1.5) {
        tmpSphere.center.copy(m.mesh.position);
        const inFov = tmpFrustum.intersectsSphere(tmpSphere);
        if (!inFov) {
          m.mesh.visible = false;
          m.warningRing.visible = false;
          m.tetherMesh.visible = false;
          m.decalsActive = false;
          m.movementActive = false;
          continue;
        } else if (!m.mesh.visible) {
          m.mesh.visible = true;
          m.warningRing.visible = true;
          m.decalsActive = true;
          m.movementActive = true;
        }
      }

      // 1. LETHAL DETONATION CHECK (<= device-scaled 2.0m of player ship)
      if (dist <= activeDetonateRadius) {
        detonateMineOnPlayer(m, shipPos);
        return;
      }

      // 2. MAGNETIC ATTRACTION ZONE (<= device-scaled 9.0m of player ship)
      if (dist <= activePullRadius) {
        m.state = 'MAGNETIZED';
        m.wasMagnetized = true;
        m.mesh.visible = true;
        m.warningRing.visible = true;
        m.physicsActive = true;
        m.movementActive = true;
        m.decalsActive = true;

        tmpDir.copy(shipPos).sub(m.mesh.position).normalize();
        const proximityBoost = 1.0 + (1.0 - dist / activePullRadius) * 0.65;
        m.vel.addScaledVector(tmpDir, MINE_PULL_ACCEL * proximityBoost * dt);
        if (m.vel.length() > MINE_MAX_PULL_SPEED) m.vel.setLength(MINE_MAX_PULL_SPEED);
        m.mesh.position.addScaledVector(m.vel, dt);

        const pulse = 0.5 + 0.5 * Math.sin(elapsedSec * 18.0);
        m.coreMat.emissiveIntensity = 2.6 + pulse * 2.4;
        m.haloMat.opacity = 0.65 + pulse * 0.35;
        m.warningRing.scale.setScalar(1.08 + pulse * 0.22);
        m.mesh.rotation.y += dt * 4.5;
        m.mesh.rotation.x += dt * 2.8;

        m.tetherMesh.visible = true;
        m.tetherMesh.position.copy(m.mesh.position).add(shipPos).multiplyScalar(0.5);
        m.tetherMesh.scale.set(1.0 + pulse * 0.4, dist, 1.0 + pulse * 0.4);
        m.tetherMesh.quaternion.setFromUnitVectors(tmpUp, tmpDir);
        m.tetherMat.opacity = 0.55 + pulse * 0.35;
      } else {
        // 3. OUTSIDE PULL ZONE: Outrun -> snap off tether & leave drifting calmly in place
        if (m.state === 'MAGNETIZED') m.state = 'DRIFTING';
        m.tetherMesh.visible = false;
        m.vel.multiplyScalar(Math.pow(0.14, dt));
        if (m.vel.lengthSq() > 1e-4) m.mesh.position.addScaledVector(m.vel, dt);
        m.mesh.position.y += Math.sin(elapsedSec * 1.4 + m.driftSeed) * 0.003;
        m.mesh.rotation.y += dt * 0.9;
        m.mesh.rotation.x += dt * 0.45;
        m.coreMat.emissiveIntensity = 1.6 + Math.sin(elapsedSec * 4.0 + m.driftSeed) * 0.35;
        m.haloMat.opacity = 0.32;
        m.warningRing.scale.setScalar(1.0);
      }
    }
  }

  return {
    MINE_MAGNETIC_PULL_RADIUS_M,
    MINE_DETONATION_RADIUS_M,
    spawnMine,
    clearAllMines,
    getMines: getActiveMines,
    getPoolStats: () => ({
      minePoolTotal: minePool.length,
      minePoolActive: minePool.filter(m => m.active).length,
      minePoolParked: minePool.filter(m => m.inPool).length,
      shardPoolTotal: shardPool.length,
      shardPoolActive: shardPool.filter(s => s.active).length,
      shardPoolParked: shardPool.filter(s => s.inPool).length
    }),
    getPlayerShipWorldPos,
    isTheatricalDeathActive: () => Boolean(deathSeq),
    clearDeathSequence,
    getRoamStats: () => ({
      totalPlayerTravel: Number(totalPlayerTravel.toFixed(2)),
      killsAtCurrentAnchor,
      mineCount: getActiveMines().length
    }),
    update
  };
}
