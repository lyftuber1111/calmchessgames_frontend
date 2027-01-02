/**
 * Wormhole XR — Week 5 Prompt h:
 * 3D Instanced Explosion Visual Effects Overhaul Replacing Blocky Square Particles
 * & Giant Blinding Stage 6 White Spheres.
 *
 * Pre-built, recycled object-pooled THREE.InstancedMesh architecture (only 4 GPU draw calls
 * for hundreds of simultaneous 3D explosion elements; unused instances parked at y = -10000):
 *  1. Tumbling metallic 6-sided hex shards (384 pooled instances, per-instance metallic/hot tint)
 *  2. Expanding translucent plasma shockwave rings (64 pooled instances, smooth additive falloff)
 *  3. Directional flying spark ribbons aligned along velocity vectors (384 pooled instances)
 *  4. Size-limited radial core flashes (64 pooled instances, strictly clamped so never blinding)
 *
 * Also strips/blocks legacy flat square PointsMaterial explosion clouds and oversized Stage 6
 * blinding white sphere bursts.
 *
 * Calm Chess Games / Wormhole XR (C) 2026
 */

import * as THREE from 'three';

const PARK_Y = -10000;
const HEX_POOL_SIZE = 384;
const RING_POOL_SIZE = 64;
const RIBBON_POOL_SIZE = 384;
const FLASH_POOL_SIZE = 64;

const MAX_CORE_FLASH_RADIUS = 2.45; // Strictly size-limited so blasts are dramatic without blinding the screen

export function createWeek5InstancedExplosions(options = {}) {
  const { scene, camera } = options;

  const group = new THREE.Group();
  group.name = 'Week5InstancedExplosionsPool';
  if (scene) scene.add(group);

  const dummy = new THREE.Object3D();
  const tmpColor = new THREE.Color();
  const tmpDir = new THREE.Vector3();
  const upAxis = new THREE.Vector3(0, 1, 0);
  const tmpQuat = new THREE.Quaternion();

  function parkMatrix() {
    dummy.position.set(0, PARK_Y, 0);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(0.0001, 0.0001, 0.0001);
    dummy.updateMatrix();
    return dummy.matrix;
  }

  /* ---- 1. Pooled Tumbling Metallic 6-Sided Hex Shards (THREE.InstancedMesh) ---- */
  const hexGeo = new THREE.CylinderGeometry(0.46, 0.42, 0.14, 6);
  const hexMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    metalness: 0.88,
    roughness: 0.24,
    emissive: 0x331808,
    emissiveIntensity: 0.65
  });
  const hexMesh = new THREE.InstancedMesh(hexGeo, hexMat, HEX_POOL_SIZE);
  hexMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  hexMesh.frustumCulled = false;

  /* ---- 2. Pooled Expanding Translucent Plasma Shockwave Rings (THREE.InstancedMesh) ---- */
  const ringGeo = new THREE.TorusGeometry(1.0, 0.075, 10, 32);
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.68,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide
  });
  const ringMesh = new THREE.InstancedMesh(ringGeo, ringMat, RING_POOL_SIZE);
  ringMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  ringMesh.frustumCulled = false;

  /* ---- 3. Pooled Directional Flying Spark Ribbons (THREE.InstancedMesh) ---- */
  const ribbonGeo = new THREE.CylinderGeometry(0.025, 0.085, 1.45, 5);
  const ribbonMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.92,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const ribbonMesh = new THREE.InstancedMesh(ribbonGeo, ribbonMat, RIBBON_POOL_SIZE);
  ribbonMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  ribbonMesh.frustumCulled = false;

  /* ---- 4. Pooled Size-Limited Radial Core Flashes (THREE.InstancedMesh) ---- */
  const flashGeo = new THREE.IcosahedronGeometry(0.85, 2);
  const flashMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.72,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const flashMesh = new THREE.InstancedMesh(flashGeo, flashMat, FLASH_POOL_SIZE);
  flashMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  flashMesh.frustumCulled = false;

  group.add(hexMesh, ringMesh, ribbonMesh, flashMesh);

  // Pre-allocate pooled state records (zero per-frame heap allocations)
  const hexItems = [];
  const ringItems = [];
  const ribbonItems = [];
  const flashItems = [];

  const pm = parkMatrix();
  for (let i = 0; i < HEX_POOL_SIZE; i++) {
    hexMesh.setMatrixAt(i, pm);
    hexMesh.setColorAt(i, tmpColor.setHex(0x8899aa));
    hexItems.push({
      active: false, age: 0, life: 1,
      pos: new THREE.Vector3(0, PARK_Y, 0),
      vel: new THREE.Vector3(),
      rot: new THREE.Euler(),
      angVel: new THREE.Vector3(),
      baseScale: 1,
      baseColor: new THREE.Color(0x99aabb)
    });
  }
  for (let i = 0; i < RING_POOL_SIZE; i++) {
    ringMesh.setMatrixAt(i, pm);
    ringMesh.setColorAt(i, tmpColor.setHex(0x00f0ff));
    ringItems.push({
      active: false, age: 0, life: 0.65,
      pos: new THREE.Vector3(0, PARK_Y, 0),
      quat: new THREE.Quaternion(),
      startScale: 0.5,
      endScale: 5.5,
      baseColor: new THREE.Color(0x00f0ff)
    });
  }
  for (let i = 0; i < RIBBON_POOL_SIZE; i++) {
    ribbonMesh.setMatrixAt(i, pm);
    ribbonMesh.setColorAt(i, tmpColor.setHex(0xffb84d));
    ribbonItems.push({
      active: false, age: 0, life: 0.55,
      pos: new THREE.Vector3(0, PARK_Y, 0),
      vel: new THREE.Vector3(),
      lenScale: 1.0,
      baseColor: new THREE.Color(0xffb84d)
    });
  }
  for (let i = 0; i < FLASH_POOL_SIZE; i++) {
    flashMesh.setMatrixAt(i, pm);
    flashMesh.setColorAt(i, tmpColor.setHex(0xffc966));
    flashItems.push({
      active: false, age: 0, life: 0.22,
      pos: new THREE.Vector3(0, PARK_Y, 0),
      maxRadius: 1.6,
      baseColor: new THREE.Color(0xffc966)
    });
  }

  hexMesh.instanceMatrix.needsUpdate = true;
  ringMesh.instanceMatrix.needsUpdate = true;
  ribbonMesh.instanceMatrix.needsUpdate = true;
  flashMesh.instanceMatrix.needsUpdate = true;
  if (hexMesh.instanceColor) hexMesh.instanceColor.needsUpdate = true;
  if (ringMesh.instanceColor) ringMesh.instanceColor.needsUpdate = true;
  if (ribbonMesh.instanceColor) ribbonMesh.instanceColor.needsUpdate = true;
  if (flashMesh.instanceColor) flashMesh.instanceColor.needsUpdate = true;

  let hexCursor = 0;
  let ringCursor = 0;
  let ribbonCursor = 0;
  let flashCursor = 0;
  let totalBursts = 0;
  let strippedLegacyCount = 0;

  function randomUnitVec(out) {
    const u = Math.random();
    const v = Math.random();
    const theta = u * Math.PI * 2;
    const phi = Math.acos(2 * v - 1);
    const sp = Math.sin(phi);
    out.set(sp * Math.cos(theta), sp * Math.sin(theta), Math.cos(phi));
    return out;
  }

  function normalizeColor(c) {
    if (typeof c === 'number' && Number.isFinite(c)) return c;
    if (typeof c === 'string') {
      const parsed = parseInt(c.replace('#', ''), 16);
      if (Number.isFinite(parsed)) return parsed;
    }
    return 0xff8c2b;
  }

  /**
   * Trigger a pooled 3D instanced sci-fi blast at `position`:
   * tumbling 6-sided hex shards + expanding translucent plasma shockwave rings
   * + directional flying spark ribbons + size-limited radial core flash.
   */
  function burst(position, opts = {}) {
    if (!position) return;
    totalBursts++;
    const rawScale = Number(opts.scale) || 1.0;
    const scale = Math.max(0.4, Math.min(2.6, rawScale));
    const colHex = normalizeColor(opts.colorHex ?? opts.color ?? 0x00f0ff);
    const primaryCol = new THREE.Color(colHex);
    const hotCol = primaryCol.clone().lerp(new THREE.Color(0xffb84d), 0.48);
    const metalCol = new THREE.Color(0x5a687c).lerp(primaryCol, 0.35);

    // 1. Tumbling metallic 6-sided hex shards (14-24 shards per blast)
    const hexCount = Math.min(26, Math.max(10, Math.round(14 * Math.sqrt(scale))));
    for (let i = 0; i < hexCount; i++) {
      const idx = (hexCursor++) % HEX_POOL_SIZE;
      const it = hexItems[idx];
      it.active = true;
      it.age = 0;
      it.life = 0.72 + Math.random() * 0.55;
      it.pos.copy(position);
      randomUnitVec(it.vel).multiplyScalar((6.5 + Math.random() * 14.5) * Math.sqrt(scale));
      it.rot.set(Math.random() * 6.28, Math.random() * 6.28, Math.random() * 6.28);
      it.angVel.set((Math.random() - 0.5) * 14, (Math.random() - 0.5) * 14, (Math.random() - 0.5) * 14);
      it.baseScale = (0.48 + Math.random() * 0.72) * Math.min(1.85, scale);
      it.baseColor.copy(i % 3 === 0 ? hotCol : metalCol);
      hexMesh.setColorAt(idx, it.baseColor);
    }

    // 2. Dual expanding translucent plasma shockwave rings (camera-facing + tilted plasma halo)
    for (let r = 0; r < 2; r++) {
      const idx = (ringCursor++) % RING_POOL_SIZE;
      const it = ringItems[idx];
      it.active = true;
      it.age = 0;
      it.life = r === 0 ? 0.58 : 0.72;
      it.pos.copy(position);
      if (r === 0 && camera) {
        dummy.position.copy(position);
        dummy.lookAt(camera.position);
        it.quat.copy(dummy.quaternion);
      } else {
        it.quat.setFromEuler(new THREE.Euler(
          (Math.random() - 0.5) * Math.PI,
          (Math.random() - 0.5) * Math.PI,
          (Math.random() - 0.5) * Math.PI
        ));
      }
      it.startScale = 0.45 * scale;
      it.endScale = Math.min(11.5, (r === 0 ? 5.6 : 4.2) * scale);
      it.baseColor.copy(r === 0 ? primaryCol : hotCol);
      ringMesh.setColorAt(idx, it.baseColor);
    }

    // 3. Directional flying spark ribbons aligned along velocity vectors (16-26 per blast)
    const ribCount = Math.min(28, Math.max(12, Math.round(16 * Math.sqrt(scale))));
    for (let i = 0; i < ribCount; i++) {
      const idx = (ribbonCursor++) % RIBBON_POOL_SIZE;
      const it = ribbonItems[idx];
      it.active = true;
      it.age = 0;
      it.life = 0.42 + Math.random() * 0.36;
      it.pos.copy(position);
      randomUnitVec(it.vel).multiplyScalar((14.0 + Math.random() * 22.0) * Math.sqrt(scale));
      it.lenScale = (0.75 + Math.random() * 1.05) * Math.min(1.6, scale);
      it.baseColor.copy(i % 2 === 0 ? hotCol : primaryCol);
      ribbonMesh.setColorAt(idx, it.baseColor);
    }

    // 4. Size-limited radial core flash (strictly capped <= MAX_CORE_FLASH_RADIUS, never blinding white-out!)
    const fIdx = (flashCursor++) % FLASH_POOL_SIZE;
    const fl = flashItems[fIdx];
    fl.active = true;
    fl.age = 0;
    fl.life = 0.24;
    fl.pos.copy(position);
    fl.maxRadius = Math.min(MAX_CORE_FLASH_RADIUS, 1.15 * Math.sqrt(scale));
    fl.baseColor.copy(hotCol).lerp(new THREE.Color(0xfff0d4), 0.35);
    flashMesh.setColorAt(fIdx, fl.baseColor);

    if (hexMesh.instanceColor) hexMesh.instanceColor.needsUpdate = true;
    if (ringMesh.instanceColor) ringMesh.instanceColor.needsUpdate = true;
    if (ribbonMesh.instanceColor) ribbonMesh.instanceColor.needsUpdate = true;
    if (flashMesh.instanceColor) flashMesh.instanceColor.needsUpdate = true;
  }

  /**
   * Strip any legacy flat square PointsMaterial explosion clouds or blinding giant white Stage 6 spheres
   * if any stage script ever attempts to attach them to the scene.
   */
  let sanitizeTimer = 0;
  function sanitizeSceneLegacyBlasts() {
    if (!scene) return;
    const badNames = new Set(['plasma_points_cloud', 'quantum_points_cloud', 'sparks_burst_cloud', 'debris_cloud_group']);
    for (let i = scene.children.length - 1; i >= 0; i--) {
      const obj = scene.children[i];
      if (!obj) continue;
      if (badNames.has(obj.name)) {
        scene.remove(obj);
        strippedLegacyCount++;
        continue;
      }
      // Guard against blinding giant Stage 6 white spheres (>4.5m pure white flash spheres)
      if (obj.isMesh && obj.geometry && obj.geometry.type === 'SphereGeometry' && obj.material && obj.material.color) {
        const c = obj.material.color;
        const isPureWhite = c.r > 0.96 && c.g > 0.96 && c.b > 0.96;
        const maxS = Math.max(obj.scale.x, obj.scale.y, obj.scale.z);
        const rad = (obj.geometry.parameters && obj.geometry.parameters.radius ? obj.geometry.parameters.radius : 1) * maxS;
        if (isPureWhite && rad > 4.5 && !obj.userData?.isSun && !obj.userData?.isWormhole) {
          obj.scale.setScalar(Math.min(obj.scale.x, MAX_CORE_FLASH_RADIUS / Math.max(1, obj.geometry.parameters.radius || 1)));
          if (obj.material.opacity !== undefined) obj.material.opacity = Math.min(obj.material.opacity, 0.42);
          strippedLegacyCount++;
        }
      }
    }
  }

  function update(delta) {
    const dt = Math.min(0.05, Math.max(0.001, delta || 0.016));
    let dirtyHex = false;
    let dirtyRing = false;
    let dirtyRibbon = false;
    let dirtyFlash = false;

    sanitizeTimer += dt;
    if (sanitizeTimer >= 0.25) {
      sanitizeTimer = 0;
      sanitizeSceneLegacyBlasts();
    }

    // 1. Update tumbling metallic 6-sided hex shards
    for (let i = 0; i < HEX_POOL_SIZE; i++) {
      const it = hexItems[i];
      if (!it.active) continue;
      dirtyHex = true;
      it.age += dt;
      if (it.age >= it.life) {
        it.active = false;
        hexMesh.setMatrixAt(i, pm);
        continue;
      }
      const p = it.age / it.life;
      it.pos.addScaledVector(it.vel, dt);
      it.vel.multiplyScalar(Math.pow(0.92, dt * 15));
      it.rot.x += it.angVel.x * dt;
      it.rot.y += it.angVel.y * dt;
      it.rot.z += it.angVel.z * dt;
      const sc = it.baseScale * (1 - p * p);
      dummy.position.copy(it.pos);
      dummy.rotation.copy(it.rot);
      dummy.scale.set(sc, sc, sc);
      dummy.updateMatrix();
      hexMesh.setMatrixAt(i, dummy.matrix);
    }

    // 2. Update expanding translucent plasma shockwave rings
    for (let i = 0; i < RING_POOL_SIZE; i++) {
      const it = ringItems[i];
      if (!it.active) continue;
      dirtyRing = true;
      it.age += dt;
      if (it.age >= it.life) {
        it.active = false;
        ringMesh.setMatrixAt(i, pm);
        continue;
      }
      const p = it.age / it.life;
      const easeOut = 1 - Math.pow(1 - p, 3);
      const rScale = it.startScale + (it.endScale - it.startScale) * easeOut;
      const thicknessScale = Math.max(0.15, 1.0 - p * 0.85);
      dummy.position.copy(it.pos);
      dummy.quaternion.copy(it.quat);
      dummy.scale.set(rScale, rScale, thicknessScale);
      dummy.updateMatrix();
      ringMesh.setMatrixAt(i, dummy.matrix);
      tmpColor.copy(it.baseColor).multiplyScalar(Math.max(0.02, 1.0 - p));
      ringMesh.setColorAt(i, tmpColor);
    }

    // 3. Update directional flying spark ribbons
    for (let i = 0; i < RIBBON_POOL_SIZE; i++) {
      const it = ribbonItems[i];
      if (!it.active) continue;
      dirtyRibbon = true;
      it.age += dt;
      if (it.age >= it.life) {
        it.active = false;
        ribbonMesh.setMatrixAt(i, pm);
        continue;
      }
      const p = it.age / it.life;
      it.pos.addScaledVector(it.vel, dt);
      it.vel.multiplyScalar(Math.pow(0.94, dt * 15));
      const spd = it.vel.length();
      if (spd > 0.01) {
        tmpDir.copy(it.vel).divideScalar(spd);
        tmpQuat.setFromUnitVectors(upAxis, tmpDir);
      }
      const wScale = Math.max(0.05, (1.0 - p) * 1.15);
      const lScale = it.lenScale * (0.45 + Math.min(2.2, spd * 0.08)) * (1.0 - p * 0.65);
      dummy.position.copy(it.pos);
      dummy.quaternion.copy(tmpQuat);
      dummy.scale.set(wScale, lScale, wScale);
      dummy.updateMatrix();
      ribbonMesh.setMatrixAt(i, dummy.matrix);
      tmpColor.copy(it.baseColor).multiplyScalar(Math.max(0.05, 1.0 - p * 0.9));
      ribbonMesh.setColorAt(i, tmpColor);
    }

    // 4. Update size-limited radial core flashes
    for (let i = 0; i < FLASH_POOL_SIZE; i++) {
      const it = flashItems[i];
      if (!it.active) continue;
      dirtyFlash = true;
      it.age += dt;
      if (it.age >= it.life) {
        it.active = false;
        flashMesh.setMatrixAt(i, pm);
        continue;
      }
      const p = it.age / it.life;
      // Fast pop to size-limited peak, then smooth contraction (zero blinding white screen!)
      const env = p < 0.25 ? (p / 0.25) : Math.max(0, 1 - (p - 0.25) / 0.75);
      const r = Math.min(MAX_CORE_FLASH_RADIUS, it.maxRadius * (0.35 + 0.65 * env));
      dummy.position.copy(it.pos);
      dummy.rotation.set(p * 4, p * 3, 0);
      dummy.scale.set(r, r, r);
      dummy.updateMatrix();
      flashMesh.setMatrixAt(i, dummy.matrix);
      tmpColor.copy(it.baseColor).multiplyScalar(Math.max(0.02, env * 0.92));
      flashMesh.setColorAt(i, tmpColor);
    }

    if (dirtyHex) hexMesh.instanceMatrix.needsUpdate = true;
    if (dirtyRing) {
      ringMesh.instanceMatrix.needsUpdate = true;
      if (ringMesh.instanceColor) ringMesh.instanceColor.needsUpdate = true;
    }
    if (dirtyRibbon) {
      ribbonMesh.instanceMatrix.needsUpdate = true;
      if (ribbonMesh.instanceColor) ribbonMesh.instanceColor.needsUpdate = true;
    }
    if (dirtyFlash) {
      flashMesh.instanceMatrix.needsUpdate = true;
      if (flashMesh.instanceColor) flashMesh.instanceColor.needsUpdate = true;
    }
  }

  function clearAll() {
    for (let i = 0; i < HEX_POOL_SIZE; i++) {
      hexItems[i].active = false;
      hexItems[i].pos.set(0, PARK_Y, 0);
      hexMesh.setMatrixAt(i, pm);
    }
    for (let i = 0; i < RING_POOL_SIZE; i++) {
      ringItems[i].active = false;
      ringItems[i].pos.set(0, PARK_Y, 0);
      ringMesh.setMatrixAt(i, pm);
    }
    for (let i = 0; i < RIBBON_POOL_SIZE; i++) {
      ribbonItems[i].active = false;
      ribbonItems[i].pos.set(0, PARK_Y, 0);
      ribbonMesh.setMatrixAt(i, pm);
    }
    for (let i = 0; i < FLASH_POOL_SIZE; i++) {
      flashItems[i].active = false;
      flashItems[i].pos.set(0, PARK_Y, 0);
      flashMesh.setMatrixAt(i, pm);
    }
    hexMesh.instanceMatrix.needsUpdate = true;
    ringMesh.instanceMatrix.needsUpdate = true;
    ribbonMesh.instanceMatrix.needsUpdate = true;
    flashMesh.instanceMatrix.needsUpdate = true;
  }

  function getStats() {
    return {
      isInstancedMesh: true,
      drawCalls: 4,
      capacities: { hexShards: HEX_POOL_SIZE, shockwaveRings: RING_POOL_SIZE, sparkRibbons: RIBBON_POOL_SIZE, coreFlashes: FLASH_POOL_SIZE },
      activeCounts: {
        hexShards: hexItems.filter(x => x.active).length,
        shockwaveRings: ringItems.filter(x => x.active).length,
        sparkRibbons: ribbonItems.filter(x => x.active).length,
        coreFlashes: flashItems.filter(x => x.active).length
      },
      maxCoreFlashRadius: MAX_CORE_FLASH_RADIUS,
      totalBursts,
      strippedLegacyCount
    };
  }

  return {
    burst,
    clearAll,
    update,
    sanitizeSceneLegacyBlasts,
    getStats,
    meshes: { hexMesh, ringMesh, ribbonMesh, flashMesh }
  };
}
