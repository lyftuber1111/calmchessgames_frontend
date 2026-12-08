/**
 * Calm Chess Grand Cinema — WebXR Theater Universal Object Pool (js/theater_pool.js)
 * Modeled after wormhole0/js/object_pool.js & wormhole0/js/warp_origin_pool.js.
 *
 * Loads and manages EVERY graphical object in the WebXR Theater through dedicated pools:
 *  - MeshPool: Pre-allocated, hibernating Object3D pools for procedural modules & hero GLBs
 *  - InstancedAssetPool: GPU-instanced Three.js InstancedMesh pools with spatial Z-zone
 *    frustum culling so off-camera seats/pilasters/sconces are culled on CPU before GPU draw
 *  - TheaterObjectPool: Central registry coordinating GLTFLoader + DRACOLoader + dynamic
 *    procedural graphic modules stored in theater/images/, with adaptive device-tier LODs
 *    (mobile / tablet / desktop), material simplification, worker limits, and main-thread
 *    yielding (scheduler.yield fallback) to eliminate startup stutters on mobile devices.
 */

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';

export const DRACO_DECODER_PATH = 'https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/libs/draco/gltf/';

export const THEATER_GLB_CATALOG = {
  art_deco_cinema_armchair: {
    asset_name: 'art_deco_cinema_armchair',
    file: 'art_deco_cinema_armchair_qa.glb',
    mobile_file: 'art_deco_cinema_armchair_mobile.glb',
    raw_fallback_file: 'art_deco_cinema_armchair.glb',
    tablet_use_mobile_lod: true,
    category: 'structural',
    target_dimensions_meters: [0.92, 1.18, 0.86],
    max_triangles: 5500,
    instanced: true,
    spatial_zones: true,
    pool_capacity: 84,
    castShadow: false,
    receiveShadow: true
  },
  art_deco_wall_pilaster: {
    asset_name: 'art_deco_wall_pilaster',
    file: 'art_deco_wall_pilaster_qa.glb',
    mobile_file: 'art_deco_wall_pilaster_mobile.glb',
    raw_fallback_file: 'art_deco_wall_pilaster.glb',
    tablet_use_mobile_lod: true,
    category: 'structural',
    target_dimensions_meters: [0.9, 8.6, 0.45],
    max_triangles: 6800,
    instanced: true,
    spatial_zones: true,
    pool_capacity: 12,
    castShadow: false,
    receiveShadow: true
  },
  art_deco_wall_sconce: {
    asset_name: 'art_deco_wall_sconce',
    file: 'art_deco_wall_sconce_qa.glb',
    mobile_file: 'art_deco_wall_sconce_mobile.glb',
    raw_fallback_file: 'art_deco_wall_sconce.glb',
    tablet_use_mobile_lod: false,
    category: 'scatter',
    target_dimensions_meters: [0.34, 0.82, 0.22],
    max_triangles: 3200,
    instanced: true,
    spatial_zones: true,
    pool_capacity: 12,
    castShadow: false,
    receiveShadow: false
  },
  art_deco_velvet_stanchion: {
    asset_name: 'art_deco_velvet_stanchion',
    file: 'art_deco_velvet_stanchion_qa.glb',
    mobile_file: 'art_deco_velvet_stanchion_mobile.glb',
    raw_fallback_file: 'art_deco_velvet_stanchion.glb',
    tablet_use_mobile_lod: false,
    category: 'scatter',
    target_dimensions_meters: [0.36, 0.98, 0.36],
    max_triangles: 2400,
    instanced: true,
    spatial_zones: false,
    pool_capacity: 12,
    castShadow: false,
    receiveShadow: true
  },
  art_deco_stage_speaker_cabinet: {
    asset_name: 'art_deco_stage_speaker_cabinet',
    file: 'art_deco_stage_speaker_cabinet_qa.glb',
    mobile_file: 'art_deco_stage_speaker_cabinet_mobile.glb',
    raw_fallback_file: 'art_deco_stage_speaker_cabinet.glb',
    tablet_use_mobile_lod: false,
    category: 'scatter',
    target_dimensions_meters: [0.96, 1.68, 0.68],
    max_triangles: 4400,
    instanced: true,
    spatial_zones: false,
    pool_capacity: 6,
    castShadow: false,
    receiveShadow: true
  },
  vintage_35mm_cinema_projector: {
    asset_name: 'vintage_35mm_cinema_projector',
    file: 'vintage_35mm_cinema_projector_qa.glb',
    mobile_file: 'vintage_35mm_cinema_projector_mobile.glb',
    raw_fallback_file: 'vintage_35mm_cinema_projector.glb',
    tablet_use_mobile_lod: false,
    category: 'hero',
    target_dimensions_meters: [0.78, 1.82, 1.28],
    max_triangles: 18500,
    instanced: false,
    spatial_zones: false,
    pool_capacity: 1,
    castShadow: true,
    receiveShadow: true
  }
};

export const THEATER_PROCEDURAL_CATALOG = {
  auditorium_shell: {
    id: 'auditorium_shell',
    file: 'auditorium_shell.js',
    exportFn: 'createAuditoriumShell',
    pool_capacity: 1
  },
  cinema_screen_assembly: {
    id: 'cinema_screen_assembly',
    file: 'cinema_screen_assembly.js',
    exportFn: 'createCinemaScreenAssembly',
    pool_capacity: 1
  },
  projector_beam_fx: {
    id: 'projector_beam_fx',
    file: 'projector_beam_fx.js',
    exportFn: 'createProjectorBeamFx',
    pool_capacity: 1
  },
  vr_spatial_console: {
    id: 'vr_spatial_console',
    file: 'vr_spatial_console.js',
    exportFn: 'createVrSpatialConsole',
    pool_capacity: 1
  }
};

const _hiddenMatrix = new THREE.Matrix4().makeTranslation(0, -1000, 0).scale(new THREE.Vector3(0.0001, 0.0001, 0.0001));
const _tmpPos = new THREE.Vector3();
const _tmpQuat = new THREE.Quaternion();
const _tmpScale = new THREE.Vector3(1, 1, 1);
const _tmpMat = new THREE.Matrix4();
const _yAxis = new THREE.Vector3(0, 1, 0);
const _spawnPos = new THREE.Vector3();
const _spawnQuat = new THREE.Quaternion();
const _zoneBox = new THREE.Box3();
const _instBox = new THREE.Box3();
const _cullFrustum = new THREE.Frustum();
const _cullProjScreenMatrix = new THREE.Matrix4();

/**
 * Yields control back to the browser main thread using scheduler.yield() with
 * a safe setTimeout fallback so heavy GLB decoding/pool assembly never blocks INP.
 */
export async function yieldToMain() {
  if (typeof window !== 'undefined' && 'scheduler' in window && typeof window.scheduler.yield === 'function') {
    await window.scheduler.yield();
  } else {
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
}

function tuneTextureForTier(tex, maxAnisotropy = 1, isMobile = false) {
  if (!tex) return;
  tex.anisotropy = Math.max(1, maxAnisotropy);
  if (isMobile) {
    tex.minFilter = THREE.LinearMipmapNearestFilter;
  }
}

/**
 * Sanitizes and adapts PBR material parameters on loaded GLB meshes for the active device tier:
 *  - 'lambert' (mobile): Converts to lightweight MeshLambertMaterial keeping baseColor map + tint,
 *    dropping normal/roughness/metalness maps to cut mobile fragment ALU & VRAM by >65%.
 *  - 'standard_lite' (tablet): Keeps MeshStandardMaterial, optionally drops normalMap on dense instanced props.
 *  - 'pbr' (desktop): Full MeshStandardMaterial with roughness clamped to [0.15, 0.95] for clean VR IBL.
 */
export function sanitizePbrMaterial(mat, options = {}) {
  if (!mat) return mat;
  if (Array.isArray(mat)) {
    return mat.map((m) => sanitizePbrMaterial(m, options));
  }

  const materialMode = options.materialMode || 'pbr';
  const maxAnisotropy = options.maxAnisotropy || 1;
  const dropNormalMap = Boolean(options.dropNormalMap);
  const isMobile = materialMode === 'lambert';

  if (mat.isMeshStandardMaterial || mat.isMeshPhysicalMaterial) {
    if (typeof mat.roughness === 'number') {
      mat.roughness = THREE.MathUtils.clamp(mat.roughness, 0.15, 0.95);
    }
    if (mat.metalness >= 0.98 && !mat.map && mat.color && (mat.color.r + mat.color.g + mat.color.b) < 0.03) {
      mat.metalness = 0.25;
      mat.color.setRGB(0.18, 0.16, 0.15);
    }

    if (materialMode === 'lambert') {
      if (mat.map) tuneTextureForTier(mat.map, maxAnisotropy, true);
      if (mat.emissiveMap) tuneTextureForTier(mat.emissiveMap, maxAnisotropy, true);

      // Dispose heavy secondary PBR textures immediately to save mobile RAM/VRAM
      if (mat.normalMap) { try { mat.normalMap.dispose(); } catch (_) {} mat.normalMap = null; }
      if (mat.roughnessMap) { try { mat.roughnessMap.dispose(); } catch (_) {} mat.roughnessMap = null; }
      if (mat.metalnessMap) { try { mat.metalnessMap.dispose(); } catch (_) {} mat.metalnessMap = null; }
      if (mat.aoMap) { try { mat.aoMap.dispose(); } catch (_) {} mat.aoMap = null; }

      const lambert = new THREE.MeshLambertMaterial({
        name: mat.name,
        color: mat.color ? mat.color.clone() : new THREE.Color(0xffffff),
        map: mat.map || null,
        emissive: mat.emissive ? mat.emissive.clone() : new THREE.Color(0x000000),
        emissiveMap: mat.emissiveMap || null,
        emissiveIntensity: mat.emissiveIntensity ?? 1,
        transparent: Boolean(mat.transparent),
        opacity: mat.opacity ?? 1,
        alphaTest: mat.alphaTest ?? 0,
        side: mat.side ?? THREE.FrontSide
      });
      // Give slightly darker metals a subtle warm lift under Lambert lighting
      if (mat.metalness > 0.5 && !lambert.map) {
        lambert.color.multiplyScalar(1.12);
      }
      try { mat.dispose(); } catch (_) {}
      return lambert;
    }

    if (materialMode === 'standard_lite' && dropNormalMap && mat.normalMap) {
      try { mat.normalMap.dispose(); } catch (_) {}
      mat.normalMap = null;
    }

    if (mat.map) tuneTextureForTier(mat.map, maxAnisotropy, isMobile);
    if (mat.normalMap) tuneTextureForTier(mat.normalMap, maxAnisotropy, isMobile);
    if (mat.roughnessMap) tuneTextureForTier(mat.roughnessMap, maxAnisotropy, isMobile);
    if (mat.metalnessMap) tuneTextureForTier(mat.metalnessMap, maxAnisotropy, isMobile);

    mat.envMapIntensity = typeof mat.envMapIntensity === 'number' ? Math.max(mat.envMapIntensity, 0.9) : 1.0;
    mat.needsUpdate = true;
  }
  return mat;
}

/**
 * Normalizes a loaded GLB root so its bounding box bottom-center sits at (0, 0, 0)
 * and computes exact local bounding box metrics for spatial grounding.
 */
function normalizeAndMeasureRoot(rootObj, targetDims = null) {
  rootObj.updateMatrixWorld(true);
  const rawBox = new THREE.Box3().setFromObject(rootObj);
  const rawSize = new THREE.Vector3();
  rawBox.getSize(rawSize);

  const maxRaw = Math.max(rawSize.x, rawSize.y, rawSize.z);
  if (targetDims && Array.isArray(targetDims) && maxRaw > 0.0001) {
    const maxTarget = Math.max(targetDims[0], targetDims[1], targetDims[2]);
    // Apply corrective uniform scale only if off by > 12%
    const ratio = maxTarget / maxRaw;
    if (Math.abs(ratio - 1.0) > 0.12) {
      rootObj.scale.multiplyScalar(ratio);
      rootObj.updateMatrixWorld(true);
    }
  }

  const scaledBox = new THREE.Box3().setFromObject(rootObj);
  const center = new THREE.Vector3();
  scaledBox.getCenter(center);

  // Shift children inside a normalized pivot so local origin is bottom-center (0, 0, 0)
  const pivot = new THREE.Group();
  pivot.name = rootObj.name || 'NormalizedAsset';
  rootObj.position.set(
    rootObj.position.x - center.x,
    rootObj.position.y - scaledBox.min.y,
    rootObj.position.z - center.z
  );
  pivot.add(rootObj);
  pivot.updateMatrixWorld(true);

  const finalBox = new THREE.Box3().setFromObject(pivot);
  return { pivot, bounds: finalBox };
}

/**
 * Universal MeshPool (reference: wormhole0/js/object_pool.js)
 * Pre-allocates graphical Object3D instances, hibernates pooled objects at y = -1000
 * with matrixAutoUpdate = false, and recycles them cleanly via spawn() / despawn().
 */
export class MeshPool {
  constructor(parentGroup, geometry, material, initialSize = 1, createFn = null, lifecycleHooks = null) {
    this.parentGroup = parentGroup;
    this.scene = parentGroup;
    this.geometry = geometry;
    this.material = material;
    this.initialSize = initialSize;
    this.createFn = createFn;
    this.onCreate = (lifecycleHooks && typeof lifecycleHooks.onCreate === 'function') ? lifecycleHooks.onCreate : null;
    this.onSpawn = (lifecycleHooks && typeof lifecycleHooks.onSpawn === 'function') ? lifecycleHooks.onSpawn : null;
    this.onDespawn = (lifecycleHooks && typeof lifecycleHooks.onDespawn === 'function') ? lifecycleHooks.onDespawn : null;
    this.pool = [];
    this.active = new Set();

    for (let i = 0; i < initialSize; i++) {
      this.createObject(true);
    }
  }

  createObject(addToPool = true) {
    let mesh;
    if (typeof this.createFn === 'function') {
      mesh = this.createFn(this.geometry, this.material);
    } else if (this.geometry && this.material) {
      mesh = new THREE.Mesh(this.geometry, this.material);
    } else {
      mesh = new THREE.Group();
    }

    mesh.position.set(0, -1000, 0);
    mesh.visible = false;
    mesh.frustumCulled = true;
    mesh.updateMatrix();
    mesh.matrixAutoUpdate = false;

    mesh.userData = mesh.userData || {};
    mesh.userData.inPool = true;
    mesh.userData.isActive = false;
    mesh.userData.fromPool = true;

    if (this.onCreate) {
      try { this.onCreate(mesh); } catch (_) {}
    }

    if (this.parentGroup && mesh.parent !== this.parentGroup) {
      this.parentGroup.add(mesh);
    }

    if (addToPool) {
      this.pool.push(mesh);
    }
    return mesh;
  }

  spawn(position = null, quaternion = null, scale = null, targetParent = null) {
    let mesh = null;
    while (this.pool.length > 0 && !mesh) {
      const candidate = this.pool.pop();
      if (candidate && !this.active.has(candidate)) {
        mesh = candidate;
      }
    }
    if (!mesh) {
      mesh = this.createObject(false);
    }

    if (targetParent && mesh.parent !== targetParent) {
      targetParent.add(mesh);
    } else if (this.parentGroup && mesh.parent !== this.parentGroup && !targetParent) {
      this.parentGroup.add(mesh);
    }

    mesh.matrixAutoUpdate = true;
    if (position) mesh.position.copy(position);
    else mesh.position.set(0, 0, 0);

    if (quaternion) mesh.quaternion.copy(quaternion);
    else mesh.quaternion.identity();

    if (scale !== null && scale !== undefined) {
      if (typeof scale === 'number') {
        mesh.scale.set(scale, scale, scale);
      } else if (scale.isVector3) {
        mesh.scale.copy(scale);
      } else if (typeof scale === 'object') {
        mesh.scale.set(scale.x ?? 1, scale.y ?? 1, scale.z ?? 1);
      }
    } else {
      mesh.scale.set(1, 1, 1);
    }

    mesh.visible = true;
    mesh.updateMatrix();
    mesh.userData = mesh.userData || {};
    mesh.userData.inPool = false;
    mesh.userData.isActive = true;

    if (this.onSpawn) {
      try { this.onSpawn(mesh); } catch (_) {}
    }

    this.active.add(mesh);
    return mesh;
  }

  despawn(mesh) {
    if (!mesh) return;
    if (this.onDespawn) {
      try { this.onDespawn(mesh); } catch (_) {}
    }
    mesh.position.set(0, -1000, 0);
    mesh.visible = false;
    mesh.updateMatrix();
    mesh.matrixAutoUpdate = false;
    mesh.userData = mesh.userData || {};
    mesh.userData.inPool = true;
    mesh.userData.isActive = false;

    this.active.delete(mesh);
    if (!this.pool.includes(mesh)) {
      this.pool.push(mesh);
    }
  }

  despawnAll() {
    for (const mesh of Array.from(this.active)) {
      this.despawn(mesh);
    }
  }

  dispose() {
    const all = [...this.pool, ...Array.from(this.active)];
    this.despawnAll();
    const geoms = new Set();
    const mats = new Set();

    for (const obj of all) {
      if (!obj) continue;
      const ctrl = obj.userData && obj.userData.controller;
      if (ctrl && typeof ctrl.dispose === 'function') {
        try { ctrl.dispose(); } catch (_) {}
      }
      obj.traverse((node) => {
        if (node.geometry && !(node.geometry.userData && node.geometry.userData._isSharedAsset)) {
          geoms.add(node.geometry);
        }
        if (node.material) {
          const list = Array.isArray(node.material) ? node.material : [node.material];
          list.forEach((m) => {
            if (m && !(m.userData && m.userData._isSharedAsset)) mats.add(m);
          });
        }
      });
      if (obj.parent) obj.parent.remove(obj);
    }
    geoms.forEach((g) => { try { g.dispose(); } catch (_) {} });
    mats.forEach((m) => { try { m.dispose(); } catch (_) {} });
    this.pool = [];
    this.active.clear();
  }
}

/**
 * GPU-Instanced Modular Asset Pool (THREE.InstancedMesh) with Spatial Z-Zone Frustum Culling.
 * Splits room-spanning repeated assets (chairs, pilasters, sconces) into front / mid / rear-balcony
 * instanced buckets with exact world-space bounding spheres so off-camera instances are culled on CPU
 * before ever touching the mobile GPU.
 */
export class InstancedAssetPool {
  constructor(parentGroup, assetName, templateRoot, capacity = 32, options = {}) {
    this.parentGroup = parentGroup;
    this.assetName = assetName;
    this.capacity = Math.max(1, capacity);
    this.castShadow = Boolean(options.castShadow);
    this.receiveShadow = options.receiveShadow !== false;
    this.useSpatialZones = Boolean(options.spatialZones);
    this.bounds = new THREE.Box3();
    this.disposables = [];

    // Spatial Z-zones: 0 = front (z < -0.5), 1 = mid (-0.5 <= z < 4.5), 2 = rear/balcony (z >= 4.5)
    this.zoneCount = this.useSpatialZones ? 3 : 1;
    this.zones = [];
    this.instancedMeshes = [];
    this.activeRecords = new Map(); // token -> { zoneIdx, slot, matrix }
    this.nextToken = 1;

    const { pivot, bounds } = normalizeAndMeasureRoot(templateRoot, options.targetDimensions);
    this.bounds.copy(bounds);

    pivot.updateMatrixWorld(true);
    const invPivot = new THREE.Matrix4().copy(pivot.matrixWorld).invert();
    const localMat = new THREE.Matrix4();

    const submeshSpecs = [];
    const sourceGeosToDispose = new Set();

    pivot.traverse((child) => {
      if (!child.isMesh || !child.geometry) return;
      const bakedGeo = child.geometry.clone();
      sourceGeosToDispose.add(child.geometry);
      localMat.multiplyMatrices(invPivot, child.matrixWorld);
      bakedGeo.applyMatrix4(localMat);
      bakedGeo.computeBoundingBox();
      bakedGeo.computeBoundingSphere();

      const rawMat = child.material
        ? (Array.isArray(child.material) ? child.material.map((m) => m.clone()) : child.material.clone())
        : new THREE.MeshStandardMaterial({ color: 0x888888, roughness: 0.7 });

      const mat = sanitizePbrMaterial(rawMat, {
        materialMode: options.materialMode || 'pbr',
        maxAnisotropy: options.maxAnisotropy || 1,
        dropNormalMap: Boolean(options.dropNormalMap)
      });

      submeshSpecs.push({ geo: bakedGeo, mat });
      this.disposables.push(bakedGeo);
      if (Array.isArray(mat)) mat.forEach((m) => this.disposables.push(m));
      else this.disposables.push(mat);
    });

    // Release temporary unbaked template geometries immediately to keep mobile RAM low
    sourceGeosToDispose.forEach((g) => { try { g.dispose(); } catch (_) {} });

    const zoneCapacity = this.useSpatialZones
      ? Math.max(4, Math.ceil(this.capacity * 0.6))
      : this.capacity;

    for (let zIdx = 0; zIdx < this.zoneCount; zIdx++) {
      const zoneMeshes = [];
      for (let mIdx = 0; mIdx < submeshSpecs.length; mIdx++) {
        const { geo, mat } = submeshSpecs[mIdx];
        const instMesh = new THREE.InstancedMesh(geo, mat, zoneCapacity);
        instMesh.name = `${assetName}_z${zIdx}_inst_${mIdx}`;
        instMesh.castShadow = this.castShadow;
        instMesh.receiveShadow = this.receiveShadow;
        instMesh.frustumCulled = true;
        instMesh.matrixAutoUpdate = false;
        instMesh.updateMatrix();

        for (let i = 0; i < zoneCapacity; i++) {
          instMesh.setMatrixAt(i, _hiddenMatrix);
        }
        instMesh.count = 0;
        instMesh.visible = false;
        instMesh.instanceMatrix.needsUpdate = true;

        this.parentGroup.add(instMesh);
        zoneMeshes.push(instMesh);
        this.instancedMeshes.push(instMesh);
      }

      const freeSlots = [];
      for (let i = zoneCapacity - 1; i >= 0; i--) {
        freeSlots.push(i);
      }

      this.zones.push({
        capacity: zoneCapacity,
        meshes: zoneMeshes,
        freeSlots,
        activeSlots: new Set(),
        matrices: new Map()
      });
    }
  }

  get activeSlots() {
    return this.activeRecords;
  }

  getZoneIndexForZ(z) {
    if (!this.useSpatialZones) return 0;
    if (z < -0.5) return 0;
    if (z < 2.2) return 1;
    return 2;
  }

  getBoundingBox(target = new THREE.Box3()) {
    return target.copy(this.bounds);
  }

  spawn(position, quaternion = null, scale = null) {
    if (position) _tmpPos.copy(position);
    else _tmpPos.set(0, 0, 0);

    const zoneIdx = this.getZoneIndexForZ(_tmpPos.z);
    const zone = this.zones[zoneIdx];
    if (!zone || zone.freeSlots.length === 0) {
      console.warn(`[InstancedAssetPool] Zone ${zoneIdx} capacity (${zone ? zone.capacity : 0}) reached for ${this.assetName}`);
      return -1;
    }

    const slot = zone.freeSlots.pop();
    zone.activeSlots.add(slot);

    if (quaternion) _tmpQuat.copy(quaternion);
    else _tmpQuat.identity();

    if (typeof scale === 'number') _tmpScale.set(scale, scale, scale);
    else if (scale && scale.isVector3) _tmpScale.copy(scale);
    else if (scale && typeof scale === 'object') _tmpScale.set(scale.x ?? 1, scale.y ?? 1, scale.z ?? 1);
    else _tmpScale.set(1, 1, 1);

    _tmpMat.compose(_tmpPos, _tmpQuat, _tmpScale);
    const matCopy = _tmpMat.clone();
    zone.matrices.set(slot, matCopy);

    for (const im of zone.meshes) {
      im.setMatrixAt(slot, _tmpMat);
    }

    const token = this.nextToken++;
    this.activeRecords.set(token, { zoneIdx, slot });
    return token;
  }

  despawn(token) {
    if (token === null || token === undefined || !this.activeRecords.has(token)) return;
    const { zoneIdx, slot } = this.activeRecords.get(token);
    this.activeRecords.delete(token);

    const zone = this.zones[zoneIdx];
    if (!zone || !zone.activeSlots.has(slot)) return;
    zone.activeSlots.delete(slot);
    zone.matrices.delete(slot);
    zone.freeSlots.push(slot);
    for (const im of zone.meshes) {
      im.setMatrixAt(slot, _hiddenMatrix);
    }
  }

  despawnAll() {
    for (const token of Array.from(this.activeRecords.keys())) {
      this.despawn(token);
    }
    this.commit();
  }

  commit() {
    for (const zone of this.zones) {
      let highWater = 0;
      _zoneBox.makeEmpty();

      for (const slot of zone.activeSlots) {
        if (slot + 1 > highWater) highWater = slot + 1;
        const m = zone.matrices.get(slot);
        if (m && !this.bounds.isEmpty()) {
          _instBox.copy(this.bounds).applyMatrix4(m);
          _zoneBox.union(_instBox);
        }
      }

      const hasInstances = zone.activeSlots.size > 0 && highWater > 0;
      const zoneSphere = new THREE.Sphere();
      zone.hasInstances = hasInstances;
      if (hasInstances && !_zoneBox.isEmpty()) {
        _zoneBox.getBoundingSphere(zoneSphere);
        zoneSphere.radius += 0.25;
        zone.worldBox = _zoneBox.clone();
      } else {
        zone.worldBox = null;
      }

      for (const im of zone.meshes) {
        im.count = highWater;
        im.visible = hasInstances;
        im.instanceMatrix.needsUpdate = true;

        if (hasInstances && !_zoneBox.isEmpty()) {
          im.boundingBox = _zoneBox.clone();
          im.boundingSphere = zoneSphere.clone();
          im.frustumCulled = false; // Handled via exact AABB zone culling in updateFrustumCulling()
        } else {
          im.frustumCulled = true;
        }
      }
    }
  }

  updateFrustumCulling(frustum) {
    for (const zone of this.zones) {
      if (!zone.hasInstances) continue;
      const visible = !zone.worldBox || frustum.intersectsBox(zone.worldBox);
      for (const im of zone.meshes) {
        im.visible = visible;
      }
    }
  }

  dispose() {
    for (const im of this.instancedMeshes) {
      if (im.parent) im.parent.remove(im);
      im.dispose();
    }
    for (const d of this.disposables) {
      try { if (d && typeof d.dispose === 'function') d.dispose(); } catch (_) {}
    }
    this.instancedMeshes = [];
    this.zones = [];
    this.activeRecords.clear();
  }
}

/**
 * Creates a clean, correctly scaled fallback geometry ONLY if a GLB fails to load over network.
 */
function createFallbackMeshForAsset(spec, materialMode = 'pbr') {
  const [w, h, d] = spec.target_dimensions_meters || [1, 1, 1];
  const geo = new THREE.BoxGeometry(w, h, d);
  geo.translate(0, h * 0.5, 0);
  const color = spec.asset_name.includes('armchair')
    ? 0x871024
    : spec.asset_name.includes('sconce') || spec.asset_name.includes('stanchion')
      ? 0xd9a83c
      : 0x3b1f1a;
  const mat = materialMode === 'lambert'
    ? new THREE.MeshLambertMaterial({ color })
    : new THREE.MeshStandardMaterial({ color, roughness: 0.65, metalness: 0.25 });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = `${spec.asset_name}_fallback`;
  return mesh;
}

/**
 * Central Theater Object Pool Manager (modeled on wormhole0 StageObjectPool / WarpOriginObjectPool).
 * Every 3D graphics object — procedural .js modules and Meshy modular .glb models — is loaded,
 * pooled, spawned, grounded, and disposed through this class.
 */
export class TheaterObjectPool {
  constructor(scene, options = {}) {
    this.scene = scene;
    this.auditoriumGroup = options.auditoriumGroup || scene;
    this.screenGroup = options.screenGroup || scene;
    this.uiGroup = options.uiGroup || scene;
    this.imagesBasePath = (options.imagesBasePath || 'theater/images/').replace(/\/?$/, '/');
    this.proceduralOptions = options.proceduralOptions || {};
    this.qualityProfile = options.qualityProfile || {
      tier: 'desktop',
      dracoWorkerLimit: 4,
      loadConcurrency: 6,
      materialMode: 'pbr',
      maxAnisotropy: 4,
      enableShadows: true,
      useMobileGlbAll: false,
      useMobileGlbHeavy: false
    };

    this.proceduralPools = new Map();
    this.instancedGlbPools = new Map();
    this.heroGlbPools = new Map();
    this.assetBounds = new Map();
    this.loadedModules = new Map();
    this.loadStatus = {};

    this.dracoLoader = new DRACOLoader();
    this.dracoLoader.setDecoderPath(DRACO_DECODER_PATH);
    if (typeof this.dracoLoader.setWorkerLimit === 'function') {
      this.dracoLoader.setWorkerLimit(this.qualityProfile.dracoWorkerLimit || 2);
    }
    this.gltfLoader = new GLTFLoader();
    this.gltfLoader.setDRACOLoader(this.dracoLoader);
  }

  resolveImageUrl(filename) {
    return `${this.imagesBasePath}${filename}`;
  }

  resolveGlbUrlForSpec(spec) {
    const qp = this.qualityProfile;
    const preferMobile =
      Boolean(spec.mobile_file) &&
      (qp.useMobileGlbAll || (qp.useMobileGlbHeavy && spec.tablet_use_mobile_lod));
    return {
      url: this.resolveImageUrl(preferMobile ? spec.mobile_file : spec.file),
      fallbackUrl: this.resolveImageUrl(
        preferMobile ? spec.file : (spec.raw_fallback_file || spec.file)
      ),
      isMobileLod: preferMobile
    };
  }

  resolveModuleImportUrl(filename) {
    // Resolve relative to current HTML page so both theater.html and theater/theater_1.html work
    return new URL(this.resolveImageUrl(filename), window.location.href).href;
  }

  async loadProceduralPools() {
    const entries = Object.values(THEATER_PROCEDURAL_CATALOG);
    for (const spec of entries) {
      const modUrl = this.resolveModuleImportUrl(spec.file);
      const mod = await import(modUrl);
      this.loadedModules.set(spec.id, mod);

      const factory = mod[spec.exportFn];
      if (typeof factory !== 'function') {
        throw new Error(`[TheaterObjectPool] Missing export ${spec.exportFn} in ${spec.file}`);
      }

      const hostGroup =
        spec.id === 'cinema_screen_assembly'
          ? this.screenGroup
          : spec.id === 'vr_spatial_console'
            ? this.uiGroup
            : this.auditoriumGroup;

      const factoryOpts = this.proceduralOptions[spec.id] || {};
      const pool = new MeshPool(
        hostGroup,
        null,
        null,
        spec.pool_capacity,
        () => {
          const baseOpts = typeof factoryOpts === 'function' ? factoryOpts() : factoryOpts;
          return factory({ ...baseOpts, qualityProfile: this.qualityProfile });
        }
      );
      this.proceduralPools.set(spec.id, pool);
      this.loadStatus[spec.id] = { type: 'procedural_js', status: 'LOADED', url: modUrl };

      // Keep UI responsive during startup on low-end mobile CPUs
      if (this.qualityProfile.tier === 'mobile') {
        await yieldToMain();
      }
    }
  }

  loadGlb(url) {
    return new Promise((resolve, reject) => {
      this.gltfLoader.load(url, resolve, undefined, reject);
    });
  }

  async _loadAndRegisterGlbSpec(spec) {
    const qp = this.qualityProfile;
    const { url: primaryUrl, fallbackUrl, isMobileLod } = this.resolveGlbUrlForSpec(spec);
    let glbUrl = primaryUrl;
    let rootObj = null;
    let usedFallback = false;
    let lodLabel = isMobileLod ? 'mobile_lod' : 'full';

    try {
      const gltf = await this.loadGlb(primaryUrl);
      rootObj = gltf.scene || (gltf.scenes && gltf.scenes[0]);
    } catch (primaryErr) {
      if (fallbackUrl) {
        try {
          const gltf = await this.loadGlb(fallbackUrl);
          rootObj = gltf.scene || (gltf.scenes && gltf.scenes[0]);
          glbUrl = fallbackUrl;
          lodLabel = 'full_fallback';
        } catch (fallbackErr) {
          console.warn(`[TheaterObjectPool] Could not load ${primaryUrl} or ${fallbackUrl}, using scaled fallback:`, fallbackErr);
          rootObj = createFallbackMeshForAsset(spec, qp.materialMode);
          usedFallback = true;
          lodLabel = 'box_fallback';
        }
      } else {
        console.warn(`[TheaterObjectPool] Could not load ${primaryUrl}, using scaled fallback:`, primaryErr);
        rootObj = createFallbackMeshForAsset(spec, qp.materialMode);
        usedFallback = true;
        lodLabel = 'box_fallback';
      }
    }

    // Yield before synchronous mesh baking/normalization to keep main-thread tasks < 50ms
    await yieldToMain();

    if (spec.instanced) {
      const instPool = new InstancedAssetPool(
        this.auditoriumGroup,
        spec.asset_name,
        rootObj,
        spec.pool_capacity,
        {
          targetDimensions: spec.target_dimensions_meters,
          castShadow: false,
          receiveShadow: Boolean(qp.enableShadows && spec.receiveShadow),
          spatialZones: Boolean(spec.spatial_zones),
          materialMode: qp.materialMode,
          maxAnisotropy: qp.maxAnisotropy,
          dropNormalMap: qp.tier === 'tablet' && Boolean(spec.tablet_use_mobile_lod)
        }
      );
      this.instancedGlbPools.set(spec.asset_name, instPool);
      this.assetBounds.set(spec.asset_name, instPool.getBoundingBox());
      this.loadStatus[spec.asset_name] = {
        type: 'instanced_glb',
        status: usedFallback ? 'FALLBACK' : 'LOADED',
        lod: lodLabel,
        url: glbUrl,
        capacity: spec.pool_capacity,
        zones: instPool.zoneCount,
        submeshes: instPool.instancedMeshes.length
      };
    } else {
      // Hero landmark MeshPool (castShadow enabled strictly for hero landmarks on tablet/desktop!)
      const { pivot, bounds } = normalizeAndMeasureRoot(rootObj, spec.target_dimensions_meters);
      pivot.traverse((node) => {
        if (node.isMesh) {
          node.material = sanitizePbrMaterial(node.material, {
            materialMode: qp.materialMode,
            maxAnisotropy: qp.maxAnisotropy,
            dropNormalMap: false
          });
          node.castShadow = Boolean(qp.enableShadows && spec.castShadow);
          node.receiveShadow = Boolean(qp.enableShadows && spec.receiveShadow);
          node.frustumCulled = true;
        }
      });
      this.assetBounds.set(spec.asset_name, bounds);

      let firstUsed = false;
      const heroPool = new MeshPool(
        this.auditoriumGroup,
        null,
        null,
        spec.pool_capacity,
        () => {
          if (!firstUsed) {
            firstUsed = true;
            return pivot;
          }
          return pivot.clone(true);
        }
      );
      this.heroGlbPools.set(spec.asset_name, heroPool);
      this.loadStatus[spec.asset_name] = {
        type: 'hero_glb',
        status: usedFallback ? 'FALLBACK' : 'LOADED',
        lod: lodLabel,
        url: glbUrl,
        capacity: spec.pool_capacity,
        castShadow: Boolean(qp.enableShadows && spec.castShadow)
      };
    }
  }

  async loadModularGlbPools() {
    const entries = Object.values(THEATER_GLB_CATALOG);
    const concurrency = Math.max(1, this.qualityProfile.loadConcurrency || 3);

    let cursor = 0;
    const workers = Array.from({ length: Math.min(concurrency, entries.length) }, async () => {
      while (cursor < entries.length) {
        const idx = cursor++;
        await this._loadAndRegisterGlbSpec(entries[idx]);
      }
    });
    await Promise.all(workers);

    // Release Draco WASM workers once initial GLB pool loading finishes to free mobile RAM
    try { this.dracoLoader.dispose(); } catch (_) {}
  }

  async loadAllGraphicsAssets() {
    await this.loadProceduralPools();
    await this.loadModularGlbPools();
    return this.loadStatus;
  }

  getModule(id) {
    return this.loadedModules.get(id) || null;
  }

  spawnProcedural(id, position = null, quaternion = null, scale = null, targetParent = null) {
    const pool = this.proceduralPools.get(id);
    if (!pool) return null;
    return pool.spawn(position, quaternion, scale, targetParent);
  }

  /**
   * Computes exact grounded world Y coordinate using the asset's measured Box3 min.y
   * so every placed asset sits flush on `surfaceY` with zero floating or z-fighting.
   */
  computeGroundedY(assetName, surfaceY = 0, scaleY = 1) {
    const box = this.assetBounds.get(assetName);
    if (!box || box.isEmpty()) return surfaceY;
    return surfaceY - box.min.y * scaleY;
  }

  spawnInstancedAsset(assetName, x, surfaceY, z, yaw = 0, scale = 1) {
    const pool = this.instancedGlbPools.get(assetName);
    if (!pool) return -1;
    const scaleY = typeof scale === 'number' ? scale : (scale && scale.y !== undefined ? scale.y : 1);
    const groundedY = this.computeGroundedY(assetName, surfaceY, scaleY);
    _spawnPos.set(x, groundedY, z);
    _spawnQuat.setFromAxisAngle(_yAxis, yaw);
    return pool.spawn(_spawnPos, _spawnQuat, scale);
  }

  spawnHeroAsset(assetName, x, surfaceY, z, yaw = 0, scale = 1, targetParent = null) {
    const pool = this.heroGlbPools.get(assetName);
    if (!pool) return null;
    const scaleY = typeof scale === 'number' ? scale : (scale && scale.y !== undefined ? scale.y : 1);
    const groundedY = this.computeGroundedY(assetName, surfaceY, scaleY);
    _spawnPos.set(x, groundedY, z);
    _spawnQuat.setFromAxisAngle(_yAxis, yaw);
    return pool.spawn(_spawnPos, _spawnQuat, scale, targetParent);
  }

  commitInstancedPools() {
    for (const pool of this.instancedGlbPools.values()) {
      pool.commit();
    }
  }

  /**
   * Exact AABB frustum culling across all spatial instanced zones so wide rows/balcony
   * behind the camera are skipped completely (eliminating bloated sphere false positives).
   */
  updateFrustumCulling(camera) {
    if (!camera) return;
    camera.updateMatrixWorld();
    _cullProjScreenMatrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    _cullFrustum.setFromProjectionMatrix(_cullProjScreenMatrix);
    for (const pool of this.instancedGlbPools.values()) {
      pool.updateFrustumCulling(_cullFrustum);
    }
  }

  resetFrustumCulling() {
    for (const pool of this.instancedGlbPools.values()) {
      for (const zone of pool.zones) {
        for (const im of zone.meshes) {
          im.visible = Boolean(zone.hasInstances);
        }
      }
    }
  }

  getStats() {
    const instanced = {};
    let totalInstancedDrawCalls = 0;
    for (const [key, pool] of this.instancedGlbPools.entries()) {
      const visibleMeshes = pool.instancedMeshes.filter((m) => m.visible).length;
      instanced[key] = {
        active: pool.activeSlots.size,
        capacity: pool.capacity,
        zones: pool.zoneCount,
        drawCalls: visibleMeshes
      };
      totalInstancedDrawCalls += visibleMeshes;
    }
    return {
      tier: this.qualityProfile.tier,
      materialMode: this.qualityProfile.materialMode,
      loadStatus: { ...this.loadStatus },
      instanced,
      totalInstancedDrawCalls,
      proceduralPoolCount: this.proceduralPools.size,
      heroPoolCount: this.heroGlbPools.size
    };
  }

  despawnAll() {
    for (const pool of this.proceduralPools.values()) pool.despawnAll();
    for (const pool of this.instancedGlbPools.values()) pool.despawnAll();
    for (const pool of this.heroGlbPools.values()) pool.despawnAll();
  }

  dispose() {
    for (const pool of this.proceduralPools.values()) pool.dispose();
    for (const pool of this.instancedGlbPools.values()) pool.dispose();
    for (const pool of this.heroGlbPools.values()) pool.dispose();
    this.proceduralPools.clear();
    this.instancedGlbPools.clear();
    this.heroGlbPools.clear();
    try { this.dracoLoader.dispose(); } catch (_) {}
  }
}
