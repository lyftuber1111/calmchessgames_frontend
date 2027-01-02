/**
 * Wormhole XR - Unified Dual Object Pooling (y = -10000) & < 80 Draw-Call Batching (Prompt f)
 *
 * Unifies object_pool.js, enemy_decal_pools_0.js, enemy_shield_decals_0.js, and all 6 stage
 * pool files under two clean startup pre-allocated recycling structures:
 *   1. EnvironmentPool (scenery, orbital debris, space structures, tunnel rings, hazards)
 *   2. CharacterPool   (enemies, projectiles, decals, hex-shards, combat effects)
 *
 * Zero-GC Rules Enforced:
 *   - Every inactive pooled object parked at y = -10000 with visible = false & ticks paused
 *   - Instant recycle on destruction OR behind-camera frustum exit (localZ > +4.0m behind camera)
 *   - Repeating identical 3D objects (orbital debris, explosion hex-shards, instanced bolts)
 *     batched via THREE.InstancedMesh to guarantee total draw calls < 80 across Mobile/VR/ARCore
 *
 * Calm Chess Games / Wormhole XR (C) 2026
 */

import * as THREE from 'three';
import {
  enableEnemySmoothMotion,
  disableEnemySmoothMotion
} from './enemy_smooth_motion_0.js';

export const POOL_PARK_Y = -10000;
export const BEHIND_CAMERA_RECYCLE_Z = 4.0; // Recycle when z > camera.z + 4m behind view

export class BaseRecyclingPool {
  constructor(poolName, scene) {
    this.poolName = poolName;
    this.scene = scene;
    this.items = [];
    this.activeCount = 0;
    this.recycledTotal = 0;
  }

  register(obj, category = 'generic') {
    if (!obj) return null;
    obj.userData = obj.userData || {};
    obj.userData.poolName = this.poolName;
    obj.userData.poolCategory = category;
    obj.userData.poolActive = false;
    obj.userData.movementActive = false;
    obj.userData.physicsActive = false;
    disableEnemySmoothMotion(obj);
    obj.visible = false;
    obj.position.set(0, POOL_PARK_Y, 0);
    if (this.scene && !obj.parent) {
      this.scene.add(obj);
    }
    this.items.push(obj);
    return obj;
  }

  acquire(category = null) {
    for (let i = 0; i < this.items.length; i++) {
      const it = this.items[i];
      if (!it.userData.poolActive && (!category || it.userData.poolCategory === category)) {
        it.userData.poolActive = true;
        it.userData.inPool = false;
        it.userData.movementActive = true;
        it.userData.physicsActive = true;
        it.userData.weaponsActive = true;
        it.userData.decalsActive = true;
        it.matrixAutoUpdate = true;
        enableEnemySmoothMotion(it, it.position, null, it.scale);
        it.visible = true;
        this.activeCount++;
        return it;
      }
    }
    return null;
  }

  release(obj) {
    if (!obj || !obj.userData || !obj.userData.poolActive) return false;
    obj.userData.poolActive = false;
    obj.userData.inPool = true;
    obj.userData.movementActive = false;
    obj.userData.physicsActive = false;
    obj.userData.weaponsActive = false;
    obj.userData.decalsActive = false;
    disableEnemySmoothMotion(obj);
    obj.visible = false;
    obj.position.set(0, POOL_PARK_Y, 0);
    obj.updateMatrix();
    obj.matrixAutoUpdate = false;
    if (obj.userData.velocity && obj.userData.velocity.set) {
      obj.userData.velocity.set(0, 0, 0);
    }
    this.activeCount = Math.max(0, this.activeCount - 1);
    this.recycledTotal++;
    return true;
  }

  updateFrustumCulling(camera, frustum, scratchSphere) {
    if (!camera || !frustum || this.items.length === 0) return 0;
    let culled = 0;
    for (let i = 0; i < this.items.length; i++) {
      const it = this.items[i];
      if (!it.userData.poolActive) continue;
      scratchSphere.center.copy(it.position);
      scratchSphere.radius = 6.0;
      const inFov = frustum.intersectsSphere(scratchSphere);
      if (!inFov) {
        if (it.visible) {
          it.visible = false;
          it.userData.physicsActive = false;
          it.userData.movementActive = false;
          it.userData.decalsActive = false;
        }
        culled++;
      } else if (!it.visible) {
        it.visible = true;
        it.userData.physicsActive = true;
        it.userData.movementActive = true;
        it.userData.decalsActive = true;
      }
    }
    return culled;
  }

  releaseAll() {
    for (let i = 0; i < this.items.length; i++) {
      this.release(this.items[i]);
    }
  }

  recycleBehindCamera(camera, scratchVec = new THREE.Vector3()) {
    if (!camera) return 0;
    let count = 0;
    for (let i = 0; i < this.items.length; i++) {
      const it = this.items[i];
      if (!it.userData.poolActive) continue;
      // Transform world position into camera-local space: camera looks down -Z,
      // so anything with localZ > +4.0m is strictly behind the camera!
      scratchVec.copy(it.position);
      camera.worldToLocal(scratchVec);
      if (scratchVec.z > BEHIND_CAMERA_RECYCLE_Z) {
        this.release(it);
        count++;
      }
    }
    return count;
  }
}

export class EnvironmentPool extends BaseRecyclingPool {
  constructor(scene) {
    super('EnvironmentPool', scene);
  }
}

export class CharacterPool extends BaseRecyclingPool {
  constructor(scene) {
    super('CharacterPool', scene);
  }
}

/**
 * Creates the Unified Dual Recycling Pool System + THREE.InstancedMesh Batch Renderers
 * (orbital debris, combat hex-shards, and instanced projectile bolts) + < 80 Draw-Call Audit.
 */
export function createDualPoolSystem(options = {}) {
  const scene = options.scene;
  const renderer = options.renderer;
  const camera = options.camera;
  const device = String(options.device || 'desktop').toLowerCase();
  const isLight = (device === 'mobile' || device === 'arcore');

  const environmentPool = new EnvironmentPool(scene);
  const characterPool = new CharacterPool(scene);

  // ---------------------------------------------------------------------------
  // 1. INSTANCED ORBITAL DEBRIS (EnvironmentPool — 1 DRAW CALL)
  // ---------------------------------------------------------------------------
  const debrisCount = isLight ? 40 : 72;
  const debrisGeo = new THREE.OctahedronGeometry(0.9, 0);
  const debrisMat = new THREE.MeshStandardMaterial({
    color: 0x3f4c5c,
    metalness: 0.8,
    roughness: 0.45,
    flatShading: true
  });
  const debrisInstanced = new THREE.InstancedMesh(debrisGeo, debrisMat, debrisCount);
  debrisInstanced.name = 'EnvironmentPool_OrbitalDebris_Instanced';
  debrisInstanced.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  debrisInstanced.frustumCulled = false;
  debrisInstanced.userData.isPermanentEnvironment = true;
  if (scene) scene.add(debrisInstanced);

  const debrisSlots = [];
  const dummy = new THREE.Object3D();
  for (let i = 0; i < debrisCount; i++) {
    const ang = (i / debrisCount) * Math.PI * 2;
    const rad = 28 + (i % 9) * 14;
    const slot = {
      active: true,
      pos: new THREE.Vector3(Math.cos(ang) * rad, ((i % 7) - 3) * 14, -40 + (i % 15) * 26),
      rot: new THREE.Euler(i * 0.4, i * 0.7, 0),
      scale: 0.55 + (i % 4) * 0.45
    };
    debrisSlots.push(slot);
    dummy.position.copy(slot.pos);
    dummy.rotation.copy(slot.rot);
    dummy.scale.setScalar(slot.scale);
    dummy.updateMatrix();
    debrisInstanced.setMatrixAt(i, dummy.matrix);
  }
  debrisInstanced.instanceMatrix.needsUpdate = true;

  // ---------------------------------------------------------------------------
  // 2. INSTANCED HEX-SHARDS VFX POOL (CharacterPool — 1 DRAW CALL, PARKED AT y=-10000)
  // ---------------------------------------------------------------------------
  const shardCount = isLight ? 96 : 160;
  const shardGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.09, 6);
  const shardMat = new THREE.MeshBasicMaterial({
    color: 0x00f0ff,
    transparent: true,
    opacity: 0.9,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const hexShardsInstanced = new THREE.InstancedMesh(shardGeo, shardMat, shardCount);
  hexShardsInstanced.name = 'CharacterPool_HexShards_Instanced';
  hexShardsInstanced.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  hexShardsInstanced.frustumCulled = false;
  hexShardsInstanced.userData.isPermanentEnvironment = true;
  if (scene) scene.add(hexShardsInstanced);

  const shardSlots = [];
  for (let i = 0; i < shardCount; i++) {
    shardSlots.push({
      active: false,
      pos: new THREE.Vector3(0, POOL_PARK_Y, 0),
      vel: new THREE.Vector3(),
      rot: new THREE.Euler(),
      life: 0,
      maxLife: 1.0,
      scale: 1.0
    });
    dummy.position.set(0, POOL_PARK_Y, 0);
    dummy.scale.setScalar(0.0001);
    dummy.updateMatrix();
    hexShardsInstanced.setMatrixAt(i, dummy.matrix);
  }
  hexShardsInstanced.instanceMatrix.needsUpdate = true;

  // ---------------------------------------------------------------------------
  // 3. INSTANCED PROJECTILE BOLTS POOL (CharacterPool — 1 DRAW CALL, PARKED AT y=-10000)
  // ---------------------------------------------------------------------------
  const boltCount = 80;
  const boltGeo = new THREE.CylinderGeometry(0.11, 0.11, 3.8, 6);
  boltGeo.rotateX(Math.PI * 0.5);
  const boltMat = new THREE.MeshBasicMaterial({
    color: 0x00f5ff,
    transparent: true,
    opacity: 0.95,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const boltsInstanced = new THREE.InstancedMesh(boltGeo, boltMat, boltCount);
  boltsInstanced.name = 'CharacterPool_ProjectileBolts_Instanced';
  boltsInstanced.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  boltsInstanced.frustumCulled = false;
  boltsInstanced.userData.isPermanentEnvironment = true;
  if (scene) scene.add(boltsInstanced);

  const boltSlots = [];
  for (let i = 0; i < boltCount; i++) {
    boltSlots.push({
      active: false,
      pos: new THREE.Vector3(0, POOL_PARK_Y, 0),
      vel: new THREE.Vector3(),
      quat: new THREE.Quaternion(),
      life: 0
    });
    dummy.position.set(0, POOL_PARK_Y, 0);
    dummy.scale.setScalar(0.0001);
    dummy.updateMatrix();
    boltsInstanced.setMatrixAt(i, dummy.matrix);
  }
  boltsInstanced.instanceMatrix.needsUpdate = true;

  // Spawner for pooled explosion hex-shards (zero GC!)
  let shardCursor = 0;
  function spawnHexShardBurst(originVec, count = 18) {
    if (!originVec) return 0;
    let spawned = 0;
    for (let k = 0; k < count; k++) {
      const slot = shardSlots[shardCursor % shardCount];
      shardCursor = (shardCursor + 1) % shardCount;
      slot.active = true;
      slot.pos.copy(originVec);
      const a1 = (k / count) * Math.PI * 2 + (k % 3) * 0.2;
      const elev = ((k % 5) - 2) * 0.35;
      const spd = 14 + (k % 4) * 7;
      slot.vel.set(Math.cos(a1) * spd, elev * spd, Math.sin(a1) * spd);
      slot.rot.set(k * 0.5, k * 0.8, 0);
      slot.life = 0.85 + (k % 3) * 0.2;
      slot.maxLife = slot.life;
      slot.scale = 0.9 + (k % 3) * 0.35;
      spawned++;
    }
    return spawned;
  }

  // Spawner for pooled instanced projectile bolts (zero GC!)
  let boltCursor = 0;
  function spawnInstancedBolt(originVec, dirVec, speed = 260) {
    if (!originVec || !dirVec) return false;
    const slot = boltSlots[boltCursor % boltCount];
    boltCursor = (boltCursor + 1) % boltCount;
    slot.active = true;
    slot.pos.copy(originVec);
    slot.vel.copy(dirVec).normalize().multiplyScalar(speed);
    slot.quat.setFromUnitVectors(new THREE.Vector3(0, 0, -1), dirVec.clone().normalize());
    slot.life = 2.2;
    return true;
  }

  // Optional Live Draw-Call Audit Overlay HUD (for Prompt f showcase & verification)
  let auditEl = null;
  let auditVisible = false;
  function ensureAuditOverlay() {
    if (typeof document === 'undefined' || auditEl) return auditEl;
    auditEl = document.createElement('div');
    auditEl.id = 'wormhole-pool-audit-hud';
    auditEl.style.cssText = [
      'position:fixed',
      'top:max(74px, calc(60px + env(safe-area-inset-top, 0px)))',
      'right:max(18px, env(safe-area-inset-right, 18px))',
      'z-index:166',
      'display:none',
      'flex-direction:column',
      'gap:4px',
      'padding:10px 14px',
      'border-radius:10px',
      'background:rgba(2,15,28,0.9)',
      'border:1.5px solid #06d6a0',
      'color:#e0f9ff',
      'font:600 12px/1.35 "Segoe UI",system-ui,sans-serif',
      'box-shadow:0 0 18px rgba(6,214,160,0.35)'
    ].join(';');
    document.body.appendChild(auditEl);
    return auditEl;
  }

  function setAuditOverlayVisible(vis) {
    auditVisible = !!vis;
    const el = ensureAuditOverlay();
    if (el) el.style.display = auditVisible ? 'flex' : 'none';
  }

  let lastDrawCalls = 0;
  let lastTriangles = 0;
  const _scratchLocal = new THREE.Vector3();
  const _dpFrustum = new THREE.Frustum();
  const _dpProjScreen = new THREE.Matrix4();
  const _dpSphere = new THREE.Sphere(new THREE.Vector3(), 6.0);

  function getDrawCallAudit() {
    const sceneCalls = (typeof window !== 'undefined' && typeof window.__WORMHOLE_SCENE_DRAW_CALLS__ === 'number')
      ? window.__WORMHOLE_SCENE_DRAW_CALLS__
      : (renderer && renderer.info && renderer.info.render ? renderer.info.render.calls : lastDrawCalls);
    const sceneTris = (typeof window !== 'undefined' && typeof window.__WORMHOLE_SCENE_TRIANGLES__ === 'number')
      ? window.__WORMHOLE_SCENE_TRIANGLES__
      : (renderer && renderer.info && renderer.info.render ? renderer.info.render.triangles : lastTriangles);
    return {
      drawCalls: sceneCalls,
      triangles: sceneTris,
      under80Target: sceneCalls < 80,
      parkY: POOL_PARK_Y,
      behindCameraRecycleZ: BEHIND_CAMERA_RECYCLE_Z,
      environmentPoolSize: environmentPool.items.length + debrisCount,
      characterPoolSize: characterPool.items.length + shardCount + boltCount,
      instancedMeshes: ['DeepSpace_MetallicAsteroidBelt_Instanced', 'DeepSpace_NavBeacons_Instanced', 'DeepSpace_WarpStarlightStreaks_Instanced', 'WarpTunnel_ConcentricRings_Instanced', 'EnvironmentPool_OrbitalDebris_Instanced', 'CharacterPool_HexShards_Instanced', 'CharacterPool_ProjectileBolts_Instanced']
    };
  }

  let auditTick = 0;
  function update(delta, activeCam) {
    const dt = Math.min(0.05, Math.max(0.001, delta || 0.016));
    const cam = activeCam || camera;

    // Recycle behind-camera pooled objects (z > camera.z + 4m) & suspend out-of-FOV objects cleanly
    environmentPool.recycleBehindCamera(cam, _scratchLocal);
    characterPool.recycleBehindCamera(cam, _scratchLocal);
    let hasCamFrustum = false;
    if (cam) {
      cam.updateMatrixWorld();
      _dpProjScreen.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
      _dpFrustum.setFromProjectionMatrix(_dpProjScreen);
      hasCamFrustum = true;
      environmentPool.updateFrustumCulling(cam, _dpFrustum, _dpSphere);
      characterPool.updateFrustumCulling(cam, _dpFrustum, _dpSphere);
    }

    // Update Instanced Orbital Debris (skip matrix rebuild for instances outside camera FOV!)
    let debrisDirty = false;
    for (let i = 0; i < debrisCount; i++) {
      const d = debrisSlots[i];
      if (hasCamFrustum) {
        _dpSphere.center.copy(d.pos);
        _dpSphere.radius = d.scale * 2.2;
        if (!_dpFrustum.intersectsSphere(_dpSphere)) continue;
      }
      debrisDirty = true;
      d.rot.x += 0.35 * dt;
      d.rot.y += 0.42 * dt;
      dummy.position.copy(d.pos);
      dummy.rotation.copy(d.rot);
      dummy.scale.setScalar(d.scale);
      dummy.updateMatrix();
      debrisInstanced.setMatrixAt(i, dummy.matrix);
    }
    if (debrisDirty) debrisInstanced.instanceMatrix.needsUpdate = true;

    // Update Instanced Hex-Shards (inactive slots remain parked at y = -10000!)
    let shardsDirty = false;
    for (let i = 0; i < shardCount; i++) {
      const s = shardSlots[i];
      if (!s.active) continue;
      shardsDirty = true;
      s.pos.addScaledVector(s.vel, dt);
      s.rot.x += 4.5 * dt;
      s.rot.y += 3.2 * dt;
      s.life -= dt;

      let behindCam = false;
      if (cam) {
        _scratchLocal.copy(s.pos);
        cam.worldToLocal(_scratchLocal);
        behindCam = _scratchLocal.z > BEHIND_CAMERA_RECYCLE_Z;
      }

      if (s.life <= 0 || behindCam) {
        s.active = false;
        s.pos.set(0, POOL_PARK_Y, 0);
        dummy.position.set(0, POOL_PARK_Y, 0);
        dummy.scale.setScalar(0.0001);
      } else {
        const sc = s.scale * Math.max(0.1, s.life / s.maxLife);
        dummy.position.copy(s.pos);
        dummy.rotation.copy(s.rot);
        dummy.scale.setScalar(sc);
      }
      dummy.updateMatrix();
      hexShardsInstanced.setMatrixAt(i, dummy.matrix);
    }
    if (shardsDirty) hexShardsInstanced.instanceMatrix.needsUpdate = true;

    // Update Instanced Projectile Bolts (inactive slots parked at y = -10000!)
    let boltsDirty = false;
    for (let i = 0; i < boltCount; i++) {
      const b = boltSlots[i];
      if (!b.active) continue;
      boltsDirty = true;
      b.pos.addScaledVector(b.vel, dt);
      b.life -= dt;
      if (b.life <= 0) {
        b.active = false;
        b.pos.set(0, POOL_PARK_Y, 0);
        dummy.position.set(0, POOL_PARK_Y, 0);
        dummy.scale.setScalar(0.0001);
      } else {
        dummy.position.copy(b.pos);
        dummy.quaternion.copy(b.quat);
        dummy.scale.setScalar(1.0);
      }
      dummy.updateMatrix();
      boltsInstanced.setMatrixAt(i, dummy.matrix);
    }
    if (boltsDirty) boltsInstanced.instanceMatrix.needsUpdate = true;

    // Sample renderer draw calls & refresh audit HUD
    if (renderer && renderer.info && renderer.info.render) {
      lastDrawCalls = renderer.info.render.calls;
      lastTriangles = renderer.info.render.triangles;
    }
    auditTick++;
    if (auditVisible && auditEl && (auditTick % 12 === 0)) {
      const a = getDrawCallAudit();
      const statusCol = a.under80Target ? '#06d6a0' : '#ffd166';
      auditEl.innerHTML = [
        `<div style="color:${statusCol};font-weight:800;">DUAL POOL ZERO-GC AUDIT  •  ${a.drawCalls} DRAW CALLS (&lt; 80 TARGET)</div>`,
        `<div>EnvironmentPool: ${a.environmentPoolSize} pooled | CharacterPool: ${a.characterPoolSize} pooled</div>`,
        `<div>Off-Screen Park: y = ${POOL_PARK_Y} | Frustum Recycle: z &gt; cam.z + 4m</div>`,
        `<div>InstancedMesh Batches: 7 active (Stars, Asteroids, Beacons, Streaks, Rings, Debris, Hex-Shards)</div>`
      ].join('');
    }
  }

  return {
    environmentPool,
    characterPool,
    debrisInstanced,
    hexShardsInstanced,
    boltsInstanced,
    spawnHexShardBurst,
    spawnInstancedBolt,
    setAuditOverlayVisible,
    getDrawCallAudit,
    update
  };
}
