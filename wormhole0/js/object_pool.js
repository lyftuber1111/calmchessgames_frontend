import * as THREE from 'three';
import { POOL_PARK_Y, BEHIND_CAMERA_RECYCLE_Z, EnvironmentPool, CharacterPool } from './dual_object_pools_0.js';
export { POOL_PARK_Y, BEHIND_CAMERA_RECYCLE_Z, EnvironmentPool, CharacterPool };
import {
  DESTRUCT_DECAL_NAME,
  DECIMATE_DECAL_NAME,
  EnemyDestructDecalPool,
  EnemyDecimateDecalPool,
  EnemyDecalPoolsManager,
  prewarmEnemyDestructTemplate,
  resolveEnemyDecalTemplateKey
} from './enemy_decal_pools_0.js';
import {
  ensureEnemySmoothState,
  enableEnemySmoothMotion,
  disableEnemySmoothMotion
} from './enemy_smooth_motion_0.js';
import {
  normalizeToSceneScale,
  getDeviceScaleMultiplier,
  detectActiveDevice,
  DEVICE_SCALE_MULTIPLIERS
} from './scene_scale_helper_0.js';

export {
  normalizeToSceneScale,
  getDeviceScaleMultiplier,
  detectActiveDevice,
  DEVICE_SCALE_MULTIPLIERS
};

export {
  DESTRUCT_DECAL_NAME,
  DECIMATE_DECAL_NAME,
  EnemyDestructDecalPool,
  EnemyDecimateDecalPool,
  EnemyDecalPoolsManager,
  prewarmEnemyDestructTemplate,
  resolveEnemyDecalTemplateKey
};

/**
 * Wormhole XR - Universal Three.js Object Pool
 * Calm Chess Games / Brian Berry (C) 2026. All Rights Reserved.
 *
 * Pure graphical asset pooling module: pre-allocates and recycles enemy, weapon,
 * and cockpit overlay graphics objects loaded into it at stage load time.
 * All decal toggling logic lives in the stage .js files, and all procedural enemy
 * graphics live in their respective device <stage>_images/*.js modules.
 */

export const COCKPIT_CRACKS_GLB_URL = 'scene_images/screen_decals_spider_web_overlay_4.glb';

let sharedCockpitOverlayTemplate = null;
let sharedCockpitOverlayLoadPromise = null;
let sharedCockpitOverlayLoadPromiseKey = null;

function isMissileWeaponAsset(weaponLike = 'laser') {
  if (typeof weaponLike === 'string') {
    return /missile|strike|torpedo|rocket|warhead|ordnance|bomb/i.test(weaponLike);
  }
  if (weaponLike && typeof weaponLike === 'object') {
    const parts = [
      weaponLike.type,
      weaponLike.weaponType,
      weaponLike.weapon_type,
      weaponLike.weaponName,
      weaponLike.weapon_name,
      weaponLike.name,
      weaponLike.id,
      weaponLike.weaponId,
      weaponLike.model_url,
      weaponLike.mesh && weaponLike.mesh.name,
      weaponLike.mesh && weaponLike.mesh.userData && weaponLike.mesh.userData.weaponType,
      weaponLike.mesh && weaponLike.mesh.userData && weaponLike.mesh.userData.weaponId,
      weaponLike.userData && weaponLike.userData.weaponType,
      weaponLike.userData && weaponLike.userData.weaponId
    ].filter(v => typeof v === 'string' && v.length > 0);
    return /missile|strike|torpedo|rocket|warhead|ordnance|bomb/i.test(parts.join(' '));
  }
  return false;
}

export function getCockpitOverlayHostCamera(fallbackCamera = null) {
  if (typeof window !== 'undefined') {
    if (typeof window.getCockpitOverlayHostCamera === 'function') {
      return window.getCockpitOverlayHostCamera(fallbackCamera);
    }
    const inXrPresenting = !!(window.renderer && window.renderer.xr && window.renderer.xr.isPresenting);
    if (!inXrPresenting && window.cockpitOverlayCamera && window.cockpitOverlayRenderer) {
      return window.cockpitOverlayCamera;
    }
    return fallbackCamera || window.camera || null;
  }
  return fallbackCamera;
}

function computeOverlayLocalBounds(mesh) {
  if (!mesh) return null;
  if (mesh.userData && mesh.userData._overlayLocalBounds) {
    return mesh.userData._overlayLocalBounds;
  }

  const savedPos = mesh.position.clone();
  const savedQuat = mesh.quaternion.clone();
  const savedScale = mesh.scale.clone();

  mesh.position.set(0, 0, 0);
  mesh.quaternion.identity();
  mesh.scale.set(1, 1, 1);
  mesh.updateMatrixWorld(true);

  const invRoot = new THREE.Matrix4().copy(mesh.matrixWorld).invert();
  const localMat = new THREE.Matrix4();
  const tmpVec = new THREE.Vector3();

  const glassMeshes = [];
  const screenWebMeshes = [];
  const allMeshes = [];
  mesh.traverse((child) => {
    if (!child.isMesh || !child.geometry || !child.geometry.attributes || !child.geometry.attributes.position) return;
    const lname = (child.name || '').toLowerCase();
    if (lname.includes('solid_back') || lname.includes('solid_front') || lname.includes('solid_panel')) return;
    allMeshes.push(child);
    if (lname.includes('translucent') || lname.includes('clear_screen')) {
      glassMeshes.push(child);
    } else if (lname.includes('brokenspiderweb_screen') || (lname.includes('spiderweb') && lname.includes('screen'))) {
      screenWebMeshes.push(child);
    }
  });

  const targetMeshes = glassMeshes.length > 0 ? glassMeshes : (screenWebMeshes.length > 0 ? screenWebMeshes : allMeshes);

  let minX = Infinity, maxX = -Infinity;
  let minY = Infinity, maxY = -Infinity;
  let minZ = Infinity, maxZ = -Infinity;

  for (const child of targetMeshes) {
    localMat.multiplyMatrices(invRoot, child.matrixWorld);
    const pos = child.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      tmpVec.fromBufferAttribute(pos, i).applyMatrix4(localMat);
      if (tmpVec.x < minX) minX = tmpVec.x;
      if (tmpVec.x > maxX) maxX = tmpVec.x;
      if (tmpVec.y < minY) minY = tmpVec.y;
      if (tmpVec.y > maxY) maxY = tmpVec.y;
      if (tmpVec.z < minZ) minZ = tmpVec.z;
      if (tmpVec.z > maxZ) maxZ = tmpVec.z;
    }
  }

  mesh.position.copy(savedPos);
  mesh.quaternion.copy(savedQuat);
  mesh.scale.copy(savedScale);
  mesh.updateMatrixWorld(true);

  let bounds;
  if (!Number.isFinite(minX) || (maxX - minX) < 0.001 || (maxY - minY) < 0.001) {
    bounds = {
      halfW: 0.80,
      halfH: 0.45,
      centerX: 0.0,
      centerY: 0.0,
      minZ: -2.0,
      maxZ: -1.6984,
      minEdgeZX: -1.7776,
      minEdgeZY: -1.9332,
      isPreOffset: true
    };
  } else {
    const halfW = (maxX - minX) * 0.5;
    const halfH = (maxY - minY) * 0.5;
    const centerX = (minX + maxX) * 0.5;
    const centerY = (minY + maxY) * 0.5;
    let minEdgeZX = Infinity;
    let minEdgeZY = Infinity;

    mesh.position.set(0, 0, 0);
    mesh.quaternion.identity();
    mesh.scale.set(1, 1, 1);
    mesh.updateMatrixWorld(true);
    for (const child of targetMeshes) {
      localMat.multiplyMatrices(invRoot, child.matrixWorld);
      const pos = child.geometry.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        tmpVec.fromBufferAttribute(pos, i).applyMatrix4(localMat);
        if (Math.abs(tmpVec.x - centerX) >= halfW * 0.97 && tmpVec.z < minEdgeZX) {
          minEdgeZX = tmpVec.z;
        }
        if (Math.abs(tmpVec.y - centerY) >= halfH * 0.97 && tmpVec.z < minEdgeZY) {
          minEdgeZY = tmpVec.z;
        }
      }
    }
    mesh.position.copy(savedPos);
    mesh.quaternion.copy(savedQuat);
    mesh.scale.copy(savedScale);
    mesh.updateMatrixWorld(true);

    bounds = {
      halfW,
      halfH,
      centerX,
      centerY,
      minZ,
      maxZ,
      minEdgeZX: Number.isFinite(minEdgeZX) ? minEdgeZX : minZ,
      minEdgeZY: Number.isFinite(minEdgeZY) ? minEdgeZY : minZ,
      isPreOffset: maxZ < -0.2
    };
  }

  mesh.userData = mesh.userData || {};
  mesh.userData._overlayLocalBounds = bounds;
  return bounds;
}

/**
 * Fits the pooled Cockpit Overlay 3D mesh across the camera frustum dynamically scaling with FOV.
 */
export function fitCockpitCracksToCamera(mesh, camera) {
  if (!mesh) return;
  const fovCam = camera || (typeof window !== 'undefined' ? window.camera : null);
  if (!fovCam) return;

  const aspect = (fovCam.aspect && fovCam.aspect > 0)
    ? fovCam.aspect
    : (typeof window !== 'undefined' && window.innerHeight > 0 ? window.innerWidth / window.innerHeight : 16 / 9);
  const pm = (fovCam.projectionMatrix && fovCam.projectionMatrix.elements) ? fovCam.projectionMatrix.elements : null;
  const isXrPresenting = !!(typeof window !== 'undefined' && window.renderer && window.renderer.xr && window.renderer.xr.isPresenting);

  let tanHalfV = 0;
  let tanHalfH = 0;
  let asymX = 0;
  let asymY = 0;

  if (isXrPresenting && pm && pm[5] > 0 && pm[0] > 0) {
    tanHalfV = 1.0 / pm[5];
    tanHalfH = 1.0 / pm[0];
    asymX = Math.abs(pm[8] || 0);
    asymY = Math.abs(pm[9] || 0);
  } else if (fovCam.fov && fovCam.fov > 0) {
    const vFovRad = (fovCam.fov * Math.PI) / 180;
    tanHalfV = Math.tan(vFovRad / 2);
    tanHalfH = tanHalfV * aspect;
  } else if (pm && pm[5] > 0) {
    tanHalfV = 1.0 / pm[5];
    tanHalfH = (pm[0] > 0) ? (1.0 / pm[0]) : (tanHalfV * aspect);
    asymX = Math.abs(pm[8] || 0);
    asymY = Math.abs(pm[9] || 0);
  } else {
    const vFovRad = (65 * Math.PI) / 180;
    tanHalfV = Math.tan(vFovRad / 2);
    tanHalfH = tanHalfV * aspect;
  }

  const reqHalfSlopeX = tanHalfH * (1.0 + asymX);
  const reqHalfSlopeY = tanHalfV * (1.0 + asymY);

  if (!isXrPresenting && typeof window !== 'undefined' && window.cockpitOverlayCamera) {
    const ovCam = window.cockpitOverlayCamera;
    const targetFov = (fovCam.fov && fovCam.fov > 0) ? fovCam.fov : 65;
    if (Math.abs((ovCam.fov || 0) - targetFov) > 1e-4 || Math.abs((ovCam.aspect || 0) - aspect) > 1e-4) {
      ovCam.fov = targetFov;
      ovCam.aspect = aspect;
      ovCam.updateProjectionMatrix();
    }
  }

  if (mesh.userData && mesh.userData.is2DOverlay) {
    mesh.position.set(0, 0, -1.0);
    mesh.rotation.set(0, 0, 0);
    mesh.scale.set(2 * reqHalfSlopeX * 1.02, 2 * reqHalfSlopeY * 1.02, 1.0);
  } else {
    const bounds = computeOverlayLocalBounds(mesh);
    const posZ = bounds.isPreOffset ? 0.0 : (-1.0 - bounds.maxZ);
    const scaleZ = 1.0;
    const depthEdgeX = Math.max(0.25, -(posZ + bounds.minEdgeZX * scaleZ));
    const depthEdgeY = Math.max(0.25, -(posZ + bounds.minEdgeZY * scaleZ));
    const overscan = 1.02;
    const scaleX = ((reqHalfSlopeX * depthEdgeX) / bounds.halfW) * overscan;
    const scaleY = ((reqHalfSlopeY * depthEdgeY) / bounds.halfH) * overscan;

    mesh.position.set(-bounds.centerX * scaleX, -bounds.centerY * scaleY, posZ);
    mesh.rotation.set(0, 0, 0);
    mesh.scale.set(scaleX, scaleY, scaleZ);
  }

  mesh.updateMatrixWorld(true);
  mesh.userData = mesh.userData || {};
  mesh.userData._lastFitSig = [
    (fovCam.fov || 0).toFixed(3),
    aspect.toFixed(4),
    pm ? pm[0].toFixed(4) : '',
    pm ? pm[5].toFixed(4) : '',
    pm ? pm[8].toFixed(4) : '',
    pm ? pm[9].toFixed(4) : '',
    isXrPresenting ? 'xr' : '2d'
  ].join('|');
}

export const fitCockpitOverlayToCamera = fitCockpitCracksToCamera;

function invokeOverlayPrepareHook(root, prepareFn = null) {
  if (!root) return;
  root.name = 'cockpit_overlay_object';
  root.userData = root.userData || {};
  root.userData.isCockpitCracks = true;
  root.userData.isCockpitOverlay = true;
  root.userData.isOverlay = true;
  if (typeof prepareFn === 'function') {
    try { prepareFn(root); } catch (_) {}
  }
}

/**
 * Loads the Cockpit Overlay Graphics Asset into the pool.
 * Supports: .glb, .gltf, .obj (3D meshes) and .png, .jpg, .webp, .svg (2D HUD overlays).
 */
export async function loadCockpitCracksAsset(assetUrl = COCKPIT_CRACKS_GLB_URL, onAssetLoaded = null) {
  if (!assetUrl) {
    assetUrl = COCKPIT_CRACKS_GLB_URL;
  }
  const normalizedKey = assetUrl.replace(/^(\.\/|\/)?(wormhole0\/)?/, '');
  if (sharedCockpitOverlayTemplate && sharedCockpitOverlayTemplate.userData && sharedCockpitOverlayTemplate.userData._cachedOverlayKey === normalizedKey) {
    invokeOverlayPrepareHook(sharedCockpitOverlayTemplate, onAssetLoaded);
    return sharedCockpitOverlayTemplate;
  }
  if (sharedCockpitOverlayLoadPromise && sharedCockpitOverlayLoadPromiseKey === normalizedKey) {
    const existing = await sharedCockpitOverlayLoadPromise;
    if (existing) {
      invokeOverlayPrepareHook(existing, onAssetLoaded);
      return existing;
    }
  }

  sharedCockpitOverlayLoadPromiseKey = normalizedKey;
  sharedCockpitOverlayLoadPromise = new Promise((resolve) => {
    const cleanPath = assetUrl.replace(/[?#].*$/, '');
    const ext = (cleanPath.split('.').pop() || '').toLowerCase();

    if (['png', 'jpg', 'jpeg', 'webp', 'svg'].includes(ext)) {
      const textureLoader = new THREE.TextureLoader();
      const candidatePaths = [
        assetUrl,
        assetUrl.startsWith('/') ? assetUrl.slice(1) : ('/' + assetUrl),
        'wormhole0/' + assetUrl.replace(/^(\.\/|\/)/, ''),
        'mobile/warp_origin_images/' + assetUrl.split('/').pop()
      ];

      function tryLoadTexture(idx = 0) {
        if (idx >= candidatePaths.length) {
          console.warn(`[CockpitOverlayPool] Failed to load 2D texture from all candidate paths for: ${assetUrl}`);
          resolve(null);
          return;
        }
        const curPath = candidatePaths[idx];
        textureLoader.load(
          curPath,
          (texture) => {
            if ('colorSpace' in texture) {
              texture.colorSpace = THREE.SRGBColorSpace;
            }
            const mat = new THREE.MeshBasicMaterial({
              map: texture,
              transparent: true,
              opacity: 0.0,
              depthTest: false,
              depthWrite: false,
              side: THREE.DoubleSide
            });
            const planeMesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
            planeMesh.userData = {
              isCockpitCracks: true,
              isOverlay: true,
              is2DOverlay: true,
              assetType: 'image_overlay',
              assetUrl: curPath,
              _cachedOverlayKey: normalizedKey
            };
            invokeOverlayPrepareHook(planeMesh, onAssetLoaded);
            sharedCockpitOverlayTemplate = planeMesh;
            resolve(planeMesh);
          },
          undefined,
          () => tryLoadTexture(idx + 1)
        );
      }

      tryLoadTexture(0);
      return;
    }

    if (ext === 'obj') {
      const candidatePaths = [
        assetUrl,
        assetUrl.startsWith('/') ? assetUrl.slice(1) : ('/' + assetUrl),
        'wormhole0/' + assetUrl.replace(/^(\.\/|\/)/, '')
      ];

      function tryLoadObj(idx = 0) {
        if (idx >= candidatePaths.length) {
          console.warn(`[CockpitOverlayPool] Failed to load OBJ from all candidate paths for: ${assetUrl}`);
          resolve(null);
          return;
        }
        const curPath = candidatePaths[idx];

        const doLoadWithObjLoader = (OBJLoaderClass) => {
          try {
            const loader = new OBJLoaderClass();
            loader.load(
              curPath,
              (obj) => {
                obj.userData = obj.userData || {};
                obj.userData.isCockpitCracks = true;
                obj.userData.isOverlay = true;
                obj.userData.assetType = 'obj_model';
                obj.userData.assetUrl = curPath;
                obj.userData._cachedOverlayKey = normalizedKey;
                invokeOverlayPrepareHook(obj, onAssetLoaded);
                sharedCockpitOverlayTemplate = obj;
                resolve(obj);
              },
              undefined,
              () => tryLoadObj(idx + 1)
            );
          } catch (e) {
            tryLoadObj(idx + 1);
          }
        };

        if (typeof THREE !== 'undefined' && THREE.OBJLoader) {
          doLoadWithObjLoader(THREE.OBJLoader);
        } else {
          import('three/addons/loaders/OBJLoader.js')
            .then(({ OBJLoader }) => doLoadWithObjLoader(OBJLoader))
            .catch(() => {
              import('three/examples/jsm/loaders/OBJLoader.js')
                .then(({ OBJLoader }) => doLoadWithObjLoader(OBJLoader))
                .catch(() => tryLoadObj(idx + 1));
            });
        }
      }

      tryLoadObj(0);
      return;
    }

    const candidateUrls = [
      normalizedKey,
      assetUrl,
      'scene_images/screen_decals_spider_web_overlay_4.glb',
      assetUrl.startsWith('/') ? assetUrl.slice(1) : ('/' + assetUrl),
      'wormhole0/' + assetUrl.replace(/^(\.\/|\/)/, ''),
      'wormhole0/scene_images/screen_decals_spider_web_overlay_4.glb',
      '/wormhole0/scene_images/screen_decals_spider_web_overlay_4.glb',
      '../scene_images/screen_decals_spider_web_overlay_4.glb',
      'warp_origin_images/screen_decals_spider_web_overlay_4.glb',
      'scene_images/screen_decals_spider_web_overlay.glb',
      'wormhole0/scene_images/screen_decals_spider_web_overlay.glb',
      '/wormhole0/scene_images/screen_decals_spider_web_overlay.glb',
      '../scene_images/screen_decals_spider_web_overlay.glb',
      'warp_origin_images/screen_decals_spider_web_overlay.glb'
    ];

    if (typeof window !== 'undefined' && typeof window.load3DAssetModel === 'function') {
      window.load3DAssetModel(
        normalizedKey,
        (cloned) => {
          if (cloned) {
            cloned.userData = cloned.userData || {};
            cloned.userData._cachedOverlayKey = normalizedKey;
            invokeOverlayPrepareHook(cloned, onAssetLoaded);
            sharedCockpitOverlayTemplate = cloned;
            resolve(cloned);
            return;
          }
          fallbackLoader(0);
        },
        () => fallbackLoader(0)
      );
      return;
    }

    fallbackLoader(0);

    function fallbackLoader(index = 0) {
      if (index >= candidateUrls.length) {
        console.warn(`[CockpitOverlayPool] Failed to load GLB/GLTF from all candidate paths for: ${assetUrl}`);
        resolve(null);
        return;
      }
      const curUrl = candidateUrls[index];

      import('three/addons/loaders/GLTFLoader.js')
        .then(({ GLTFLoader }) => {
          const loader = new GLTFLoader();
          loader.load(
            curUrl,
            (gltf) => {
              const scene = gltf.scene || gltf.scenes[0] || gltf;
              scene.userData = scene.userData || {};
              scene.userData._cachedOverlayKey = normalizedKey;
              invokeOverlayPrepareHook(scene, onAssetLoaded);
              sharedCockpitOverlayTemplate = scene;
              resolve(scene);
            },
            undefined,
            () => fallbackLoader(index + 1)
          );
        })
        .catch((e) => {
          console.warn('[CockpitOverlayPool] Failed to import GLTFLoader:', e);
          resolve(null);
        });
    }
  });

  const res = await sharedCockpitOverlayLoadPromise;
  sharedCockpitOverlayLoadPromise = null;
  sharedCockpitOverlayLoadPromiseKey = null;
  return res;
}

export async function loadCockpitCracksGlbAsset(glbUrl = COCKPIT_CRACKS_GLB_URL, onAssetLoaded = null) {
  return loadCockpitCracksAsset(glbUrl, onAssetLoaded);
}

const _poolFrustum = new THREE.Frustum();
const _poolProjScreen = new THREE.Matrix4();
const _poolSphere = new THREE.Sphere(new THREE.Vector3(), 4.5);

function setMeshDecalsActive(mesh, active) {
  if (!mesh) return;
  mesh.userData = mesh.userData || {};
  mesh.userData.decalsActive = Boolean(active);
  if (mesh.userData.weaponFireDecal) {
    mesh.userData.weaponFireDecal.visible = false; // always starts OFF on wake/park
  }
  if (!active && mesh.children && mesh.children.length > 0) {
    for (let i = 0; i < mesh.children.length; i++) {
      const ch = mesh.children[i];
      if (!ch) continue;
      const n = String(ch.name || '').toLowerCase();
      if (n.includes('decal') || ch.userData?.isDecal || ch.userData?.isDestructDecal || ch.userData?.isDecimateDecal) {
        ch.visible = false;
      }
    }
  }
}

export class MeshPool {
  constructor(scene, geometry, material, initialSize = 50, createFn = null, lifecycleHooks = null) {
    this.scene = scene;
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
      this.createObject();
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

    mesh.position.set(0, -10000, 0);
    mesh.visible = false;
    mesh.frustumCulled = true;
    mesh.updateMatrix();
    mesh.matrixAutoUpdate = false;

    mesh.userData = mesh.userData || {};
    mesh.userData.inPool = true;
    mesh.userData.isActive = false;
    mesh.userData.movementActive = false;
    mesh.userData.physicsActive = false;
    mesh.userData.weaponsActive = false;
    ensureEnemySmoothState(mesh);
    disableEnemySmoothMotion(mesh);

    if (typeof this.onCreate === 'function') {
      try { this.onCreate(mesh); } catch (_) {}
    }

    if (this.scene && mesh.parent !== this.scene) {
      this.scene.add(mesh);
    }

    if (addToPool) {
      this.pool.push(mesh);
    }
    return mesh;
  }

  spawn(position, quaternion, scale = null) {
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

    mesh.matrixAutoUpdate = true;

    if (position) mesh.position.copy(position);
    if (quaternion) mesh.quaternion.copy(quaternion);

    if (scale !== null && scale !== undefined) {
      if (typeof scale === 'number') {
        mesh.scale.set(scale, scale, scale);
      } else if (scale.isVector3) {
        mesh.scale.copy(scale);
      } else if (typeof scale === 'object') {
        mesh.scale.set(
          scale.x !== undefined ? scale.x : 1,
          scale.y !== undefined ? scale.y : 1,
          scale.z !== undefined ? scale.z : 1
        );
      }
    } else {
      mesh.scale.set(1, 1, 1);
    }

    // Apply cohesive per-device scale normalization (desktop=1.0, mobile=0.88, vr=0.82, arcore=0.65)
    // across all 6 stage procedural enemy pools
    if (this.isProceduralEnemyPool) {
      const explicitDev = (this.enemyConfig && this.enemyConfig.device_type && this.enemyConfig.device_type !== 'all')
        ? this.enemyConfig.device_type
        : (this.device || null);
      const devMult = getDeviceScaleMultiplier(explicitDev);
      if (Number.isFinite(devMult) && devMult > 0 && Math.abs(devMult - 1.0) > 1e-4) {
        mesh.scale.multiplyScalar(devMult);
      }
    }

    mesh.visible = true;
    mesh.userData = mesh.userData || {};
    mesh.userData.inPool = false;
    mesh.userData.isActive = true;
    mesh.userData.movementActive = true;
    mesh.userData.physicsActive = true;
    mesh.userData.weaponsActive = true;
    setMeshDecalsActive(mesh, true);
    enableEnemySmoothMotion(mesh, position || mesh.position, quaternion, scale);

    if (typeof this.onSpawn === 'function') {
      try { this.onSpawn(mesh); } catch (_) {}
    }

    this.active.add(mesh);
    return mesh;
  }

  despawn(mesh) {
    if (!mesh) return;

    if (typeof this.onDespawn === 'function') {
      try { this.onDespawn(mesh); } catch (_) {}
    }

    setMeshDecalsActive(mesh, false);
    mesh.position.set(0, -10000, 0);
    mesh.visible = false;
    mesh.updateMatrix();
    mesh.matrixAutoUpdate = false;
    mesh.userData = mesh.userData || {};
    mesh.userData.inPool = true;
    mesh.userData.isActive = false;
    mesh.userData.movementActive = false;
    mesh.userData.physicsActive = false;
    mesh.userData.weaponsActive = false;
    mesh.userData.decalsActive = false;
    disableEnemySmoothMotion(mesh);

    this.active.delete(mesh);
    if (!this.pool.includes(mesh)) {
      this.pool.push(mesh);
    }
  }

  /**
   * Camera FOV frustum culling: suspends physics/movement/decals/rendering when an active pooled
   * object exits the player's field of view, and restores them smoothly upon re-entering FOV.
   */
  cullByCameraFrustum(camera, cullRadius = 4.5) {
    if (!camera || this.active.size === 0) return 0;
    camera.updateMatrixWorld();
    _poolProjScreen.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    _poolFrustum.setFromProjectionMatrix(_poolProjScreen);
    let culled = 0;
    for (const mesh of this.active) {
      if (!mesh || mesh.userData?.inPool) continue;
      _poolSphere.center.copy(mesh.position);
      _poolSphere.radius = Math.max(cullRadius, (mesh.scale ? mesh.scale.x : 1) * 3.5);
      const inView = _poolFrustum.intersectsSphere(_poolSphere);
      if (!inView) {
        if (mesh.visible) {
          mesh.visible = false;
          mesh.userData.movementActive = false;
          mesh.userData.physicsActive = false;
          setMeshDecalsActive(mesh, false);
        }
        culled++;
      } else if (!mesh.visible) {
        mesh.visible = true;
        mesh.userData.movementActive = true;
        mesh.userData.physicsActive = true;
        setMeshDecalsActive(mesh, true);
      }
    }
    return culled;
  }

  despawnAll() {
    for (const mesh of this.active) {
      if (typeof this.onDespawn === 'function') {
        try { this.onDespawn(mesh); } catch (_) {}
      }
      setMeshDecalsActive(mesh, false);
      mesh.position.set(0, -10000, 0);
      mesh.visible = false;
      mesh.updateMatrix();
      mesh.matrixAutoUpdate = false;
      mesh.userData = mesh.userData || {};
      mesh.userData.inPool = true;
      mesh.userData.isActive = false;
      mesh.userData.movementActive = false;
      mesh.userData.physicsActive = false;
      mesh.userData.weaponsActive = false;
      mesh.userData.decalsActive = false;
      mesh.userData.movementActive = false;
      mesh.userData.physicsActive = false;
      mesh.userData.weaponsActive = false;
      disableEnemySmoothMotion(mesh);
      if (!this.pool.includes(mesh)) {
        this.pool.push(mesh);
      }
    }
    this.active.clear();
  }

  dispose() {
    this.despawnAll();
    const geometriesToDispose = new Set();
    const materialsToDispose = new Set();

    const collectDisposables = (node) => {
      if (!node) return;
      if (node.geometry && !(node.geometry.userData && node.geometry.userData._isSharedAsset) && typeof node.geometry.dispose === 'function') {
        geometriesToDispose.add(node.geometry);
      }
      if (node.material) {
        if (Array.isArray(node.material)) {
          node.material.forEach(m => {
            if (m && !(m.userData && m.userData._isSharedAsset) && typeof m.dispose === 'function') {
              materialsToDispose.add(m);
            }
          });
        } else if (!(node.material.userData && node.material.userData._isSharedAsset) && typeof node.material.dispose === 'function') {
          materialsToDispose.add(node.material);
        }
      }
    };

    for (const mesh of this.pool) {
      if (!mesh) continue;
      if (typeof mesh.traverse === 'function') {
        mesh.traverse(collectDisposables);
      } else {
        collectDisposables(mesh);
      }
      if (mesh.parent) {
        mesh.parent.remove(mesh);
      } else if (this.scene && mesh.parent === this.scene) {
        this.scene.remove(mesh);
      }
    }

    for (const geom of geometriesToDispose) {
      try { geom.dispose(); } catch (e) {}
    }
    for (const mat of materialsToDispose) {
      try { mat.dispose(); } catch (e) {}
    }
    this.pool = [];
  }
}

/**
 * Base Stage Object Pool
 * Strictly handles pooling graphical assets (enemies, player weapons, enemy weapons,
 * and cockpit overlay asset) loaded into it for a stage.
 */
export class StageObjectPool {
  constructor(scene, stageConfig = {}, options = {}) {
    this._disposed = false;
    this.scene = scene;
    this.stageConfig = stageConfig;
    this.options = options;
    this.stageLevel = stageConfig.stage_level || 1;
    this.stageSlug = stageConfig.stage_slug || 'stage_' + this.stageLevel;

    this.enemyPools = new Map();
    this.playerWeaponPools = new Map();
    this.enemyWeaponPools = new Map();

    // Dedicated separate decal pools (`destruct` & `decimate_decal`) loaded once per stage
    // for zero-allocation combat destruction and shield decimation across all devices
    this.hasSeparateDecalPools = true;
    this.decalPoolsManager = new EnemyDecalPoolsManager(scene, {
      THREE,
      destructPoolSize: (options && options.destructPoolSize) || (stageConfig && stageConfig.destruct_decal_pool_size) || 10,
      decimatePoolSize: (options && options.decimatePoolSize) || (stageConfig && stageConfig.decimate_decal_pool_size) || 10
    });
    this.destructDecalPool = this.decalPoolsManager.destructDecalPool;
    this.decimateDecalPool = this.decalPoolsManager.decimateDecalPool;

    this.initPools();

    this.cockpitCracksOverlayPool = null;
    this.cockpitCracksMesh = null;
    this.cockpitOverlayReadyPromise = this.initCockpitCracksPool();
  }

  initPools() {
    this.initPlayerWeaponPools();
    this.initEnemyWeaponPools();
    this.initEnemyPools();
    this.initWaves();
  }

  initWaves() {
    this.waves = (this.stageConfig && Array.isArray(this.stageConfig.waves) && this.stageConfig.waves.length > 0)
      ? this.stageConfig.waves
      : [
          {
            wave_number: 1,
            enemy_count: 5,
            interval_seconds: 0,
            description: 'Wave 1: Recon Vanguard (5 Enemies)'
          },
          {
            wave_number: 2,
            enemy_count: 10,
            interval_seconds: 15,
            description: 'Wave 2: Full Assault Swarm (10 Enemies)'
          }
        ];
    this.totalWaves = (this.stageConfig && this.stageConfig.total_waves) || this.waves.length || 2;
    this.waveIntervalSeconds = (this.stageConfig && this.stageConfig.wave_interval_seconds) || 15;
    this.currentWave = 0;
  }

  getWaveConfig(waveIndex = 1) {
    if (!this.waves) this.initWaves();
    return this.waves.find(w => w.wave_number === waveIndex) || this.waves[waveIndex - 1] || null;
  }

  pullEnemiesForWave(waveNumber = 1) {
    const waveCfg = this.getWaveConfig(waveNumber);
    return waveCfg ? waveCfg.enemy_count : (waveNumber === 1 ? 5 : 10);
  }

  initPlayerWeaponPools() {
    const weaponsCfg = this.stageConfig.weapons || {};
    const weaponList = [];
    if (weaponsCfg.initial) weaponList.push(weaponsCfg.initial);
    if (Array.isArray(weaponsCfg.acquirable)) weaponList.push(...weaponsCfg.acquirable);

    if (weaponList.length === 0) {
      weaponList.push(
        { id: 'red_laser', color: '#ff2244', boltRadius: 0.14, boltLength: 7.5 },
        { id: 'blue_laser', color: '#00d4ff', boltRadius: 0.18, boltLength: 9.0 },
        { id: 'tachyon_lance', color: '#ffd166', boltRadius: 0.22, boltLength: 12.0 }
      );
    }

    for (const wpn of weaponList) {
      const wpnId = wpn.id || 'red_laser';
      if (this.playerWeaponPools.has(wpnId)) continue;

      const rawColor = wpn.color || '#ff2244';
      const colorHex = parseInt(rawColor.replace('#', '0x'), 16) || 0xff2244;
      const boltRadius = wpn.boltRadius || 0.14;
      const boltLength = wpn.boltLength || 7.5;

      const sharedGeom = new THREE.CylinderGeometry(boltRadius * 0.35, boltRadius, boltLength, 8);
      sharedGeom.rotateX(Math.PI / 2);
      const sharedMat = new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 0.95,
        blending: THREE.AdditiveBlending
      });
      const sharedCoreGeom = new THREE.CylinderGeometry(boltRadius * 0.15, boltRadius * 0.35, boltLength * 0.92, 6);
      sharedCoreGeom.rotateX(Math.PI / 2);
      const sharedCoreMat = new THREE.MeshBasicMaterial({
        color: wpnId === 'blue_laser' ? 0xe0ffff : (wpnId === 'tachyon_lance' ? 0xfff4d6 : 0xffffff),
        transparent: true,
        opacity: 0.95
      });

      const poolSize = Math.max(20, Math.min(wpn.pool_size || 45, 60));
      const pool = new MeshPool(
        this.scene,
        null,
        null,
        poolSize,
        () => {
          if (typeof this.options.createPlayerLaserMeshFn === 'function') {
            return this.options.createPlayerLaserMeshFn(wpn);
          }
          const bolt = new THREE.Mesh(sharedGeom, sharedMat);
          const coreMesh = new THREE.Mesh(sharedCoreGeom, sharedCoreMat);
          bolt.add(coreMesh);

          bolt.name = `pooled_laser_${wpnId}`;
          bolt.userData.isLaserBolt = true;
          bolt.userData.isWeapon = true;
          bolt.userData.isCombatGraphic = true;
          bolt.userData.weaponId = wpnId;
          return bolt;
        }
      );

      this.playerWeaponPools.set(wpnId, pool);
    }
  }

  initEnemyWeaponPools() {
    const sharedBeamGeom = new THREE.CylinderGeometry(0.12, 0.12, 6.0, 6);
    sharedBeamGeom.rotateX(Math.PI / 2);
    const sharedBeamMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending
    });
    const beamPool = new MeshPool(
      this.scene,
      null,
      null,
      40,
      () => {
        if (typeof this.options.createEnemyWeaponMeshFn === 'function') {
          return this.options.createEnemyWeaponMeshFn({ type: 'beam' }, {});
        }
        const mesh = new THREE.Mesh(sharedBeamGeom, sharedBeamMat);
        mesh.name = 'pooled_enemy_beam';
        mesh.userData.isEnemyBolt = true;
        mesh.userData.isWeapon = true;
        mesh.userData.isCombatGraphic = true;
        mesh.userData.weaponType = 'beam';
        mesh.userData.poolKey = 'beam';
        return mesh;
      }
    );
    this.enemyWeaponPools.set('beam', beamPool);

    const sharedMissileBodyGeom = new THREE.CylinderGeometry(0.2, 0.25, 2.8, 8);
    sharedMissileBodyGeom.rotateX(Math.PI / 2);
    const sharedMissileBodyMat = new THREE.MeshBasicMaterial({ color: 0xef476f });
    const sharedMissileNoseGeom = new THREE.ConeGeometry(0.25, 1.0, 8);
    sharedMissileNoseGeom.rotateX(-Math.PI / 2);
    sharedMissileNoseGeom.translate(0, 0, 1.9);
    const sharedMissileNoseMat = new THREE.MeshBasicMaterial({ color: 0xff0055 });
    const missilePool = new MeshPool(
      this.scene,
      null,
      null,
      25,
      () => {
        if (typeof this.options.createEnemyWeaponMeshFn === 'function') {
          return this.options.createEnemyWeaponMeshFn({ type: 'missile' }, {});
        }
        const group = new THREE.Group();
        group.add(new THREE.Mesh(sharedMissileBodyGeom, sharedMissileBodyMat));
        group.add(new THREE.Mesh(sharedMissileNoseGeom, sharedMissileNoseMat));

        group.name = 'pooled_enemy_missile';
        group.userData.isEnemyBolt = true;
        group.userData.isWeapon = true;
        group.userData.isCombatGraphic = true;
        group.userData.weaponType = 'missile';
        group.userData.poolKey = 'missile';
        return group;
      }
    );
    this.enemyWeaponPools.set('missile', missilePool);

    const enemies = Array.isArray(this.stageConfig.enemies) ? this.stageConfig.enemies : [];
    for (const enemyCfg of enemies) {
      const weaponList = Array.isArray(enemyCfg.weapons) && enemyCfg.weapons.length > 0
        ? enemyCfg.weapons
        : [{
            id: enemyCfg.weapon_name ? 'ew_' + enemyCfg.weapon_name.toLowerCase().replace(/[^a-z0-9]/g, '_') : 'ew_primary',
            name: enemyCfg.weapon_name || 'Plasma Pulse',
            type: enemyCfg.weaponType || 'beam',
            color: enemyCfg.weapon_color || enemyCfg.weaponColor || '#ff0055',
            model_url: enemyCfg.weapon_model_url || enemyCfg.weaponModelUrl || '',
            scale: enemyCfg.weapon_scale || 1.0,
            scale_x: enemyCfg.weapon_scale_x || 1.0,
            scale_y: enemyCfg.weapon_scale_y || 1.0,
            scale_z: enemyCfg.weapon_scale_z || 1.0,
            size_x: enemyCfg.weapon_size_x || 1.0,
            size_y: enemyCfg.weapon_size_y || 1.0,
            size_z: enemyCfg.weapon_size_z || 1.0,
            special_fx: enemyCfg.weapon_special_fx || 'cockpit_overlay_decals',
            special_fx_file: enemyCfg.weapon_special_fx_file || 'scene_images/screen_decals_spider_web_overlay_4.glb',
            special_fx_type: enemyCfg.weapon_special_fx_type || 'overlay'
          }];

      for (const wpn of weaponList) {
        const wpnKey = wpn.id || wpn.name || 'ew_primary';
        if (this.enemyWeaponPools.has(wpnKey)) continue;

        const isMiss = isMissileWeaponAsset(wpn);
        const rawCol = wpn.color || enemyCfg.weapon_color || '#ff0055';
        const colHex = parseInt(rawCol.replace('#', '0x'), 16) || 0xff0055;
        const wpnGeom = new THREE.CylinderGeometry(0.1 * (wpn.size_x || 1.0), 0.1 * (wpn.size_y || 1.0), 2.2 * (wpn.size_z || 1.0), 6);
        wpnGeom.rotateX(Math.PI / 2);
        const wpnMat = new THREE.MeshBasicMaterial({ color: colHex, transparent: true, opacity: 0.95 });
        const wpnPoolSize = Math.max(15, Math.min(wpn.pool_size || 30, 40));

        const wpnPool = new MeshPool(
          this.scene,
          null,
          null,
          wpnPoolSize,
          () => {
            if (typeof this.options.createEnemyWeaponMeshFn === 'function') {
              const customMesh = this.options.createEnemyWeaponMeshFn(wpn, enemyCfg);
              if (customMesh) {
                customMesh.userData.poolKey = wpnKey;
                customMesh.userData.weaponId = wpnKey;
                return customMesh;
              }
            }
            const m = new THREE.Mesh(wpnGeom, wpnMat);
            m.name = `pooled_enemy_wpn_${wpnKey}`;
            m.userData.isEnemyBolt = true;
            m.userData.isWeapon = true;
            m.userData.isCombatGraphic = true;
            m.userData.weaponType = isMiss ? 'missile' : 'beam';
            m.userData.poolKey = wpnKey;
            m.userData.weaponId = wpnKey;
            return m;
          }
        );
        this.enemyWeaponPools.set(wpnKey, wpnPool);
        if (wpn.model_url) {
          this.enemyWeaponPools.set(wpn.model_url, wpnPool);
        }
      }
    }
  }

  initEnemyPools() {
    const enemies = Array.isArray(this.stageConfig.enemies) && this.stageConfig.enemies.length > 0
      ? this.stageConfig.enemies
      : [
          {
            id: 'scout_drone',
            enemy_id: 'scout_drone',
            name: 'Void Recon Drone',
            model_3d_type: 'scout_drone',
            scale: 1.0,
            length: 2.8,
            height: 2.8,
            depth: 2.8,
            color: '#00f0ff',
            pool_size: 20
          }
        ];

    const enemyBuilderFn = (typeof this.options.createEnemyMeshFn === 'function')
      ? this.options.createEnemyMeshFn
      : (this.stageConfig && typeof this.stageConfig.createEnemyMeshFn === 'function')
        ? this.stageConfig.createEnemyMeshFn
        : (this.stageConfig && typeof this.stageConfig.createProceduralEnemyMeshFn === 'function')
          ? this.stageConfig.createProceduralEnemyMeshFn
          : null;

    const lifecycleHooks = {
      onCreate: (this.options && this.options.onEnemyCreate) || (this.stageConfig && this.stageConfig.onEnemyCreate) || null,
      onSpawn: (this.options && this.options.onEnemySpawn) || (this.stageConfig && this.stageConfig.onEnemySpawn) || null,
      onDespawn: (this.options && this.options.onEnemyDespawn) || (this.stageConfig && this.stageConfig.onEnemyDespawn) || null
    };

    for (const enemyCfg of enemies) {
      const primaryKey = (enemyCfg.enemy_id && isNaN(enemyCfg.enemy_id))
        ? enemyCfg.enemy_id
        : (enemyCfg.id && isNaN(enemyCfg.id))
          ? enemyCfg.id
          : (enemyCfg.enemy_id || enemyCfg.id || enemyCfg.model_3d_type || 'enemy_default');

      if (this.enemyPools.has(primaryKey)) continue;

      const poolSize = Math.max(12, Math.min(enemyCfg.pool_size || 16, 20));
      let prewarmedDestruct = false;
      const pool = new MeshPool(
        this.scene,
        null,
        null,
        poolSize,
        () => {
          let mesh = null;
          if (enemyBuilderFn) {
            mesh = enemyBuilderFn({ ...enemyCfg, pooledDecals: true });
          }
          if (!mesh) {
            mesh = new THREE.Group();
            mesh.name = `pooled_enemy_${primaryKey}`;
          }
          mesh.userData = mesh.userData || {};
          mesh.userData.pooledEnemyKey = primaryKey;
          mesh.userData.isEnemyGraphic = true;
          mesh.userData.usesPooledDecals = true;
          if (!prewarmedDestruct && this.decalPoolsManager) {
            prewarmedDestruct = true;
            try {
              const tplKey = resolveEnemyDecalTemplateKey(mesh, enemyCfg);
              this.decalPoolsManager.prewarmEnemyTemplate(tplKey, mesh);
            } catch (_) {}
          }
          return mesh;
        },
        lifecycleHooks
      );

      this.enemyPools.set(primaryKey, pool);
      if (enemyCfg.id !== undefined && enemyCfg.id !== null) {
        this.enemyPools.set(String(enemyCfg.id), pool);
        this.enemyPools.set(enemyCfg.id, pool);
      }
      if (enemyCfg.enemy_id !== undefined && enemyCfg.enemy_id !== null) {
        this.enemyPools.set(String(enemyCfg.enemy_id), pool);
        this.enemyPools.set(enemyCfg.enemy_id, pool);
      }
      if (typeof primaryKey === 'string') {
        const stripped = primaryKey.replace(/_(mobile|desktop|vr|arcore|all)$/i, '');
        if (!this.enemyPools.has(stripped)) {
          this.enemyPools.set(stripped, pool);
        }
      }
    }
  }

  // --- SPAWN & DESPAWN METHODS ---

  getEnemyPool(enemyConfig) {
    if (!enemyConfig) return this.enemyPools.values().next().value || null;

    if (enemyConfig.enemy_id) {
      if (this.enemyPools.has(enemyConfig.enemy_id)) return this.enemyPools.get(enemyConfig.enemy_id);
      if (this.enemyPools.has(String(enemyConfig.enemy_id))) return this.enemyPools.get(String(enemyConfig.enemy_id));
    }

    if (enemyConfig.id) {
      if (this.enemyPools.has(enemyConfig.id)) return this.enemyPools.get(enemyConfig.id);
      if (this.enemyPools.has(String(enemyConfig.id))) return this.enemyPools.get(String(enemyConfig.id));
    }

    const candidates = [enemyConfig.enemy_id, enemyConfig.id, enemyConfig.enemy_name, enemyConfig.name]
      .filter(k => typeof k === 'string' && k.trim());
    for (const cand of candidates) {
      const stripped = cand.replace(/_(mobile|desktop|vr|arcore|all)$/i, '');
      if (this.enemyPools.has(stripped)) return this.enemyPools.get(stripped);
    }

    if (enemyConfig.model_3d_url) {
      const urlLower = enemyConfig.model_3d_url.toLowerCase();
      if (urlLower.includes('interceptor') && (this.enemyPools.has('phase_interceptor') || this.enemyPools.has('phase_interceptor_all'))) {
        return this.enemyPools.get('phase_interceptor') || this.enemyPools.get('phase_interceptor_all');
      }
      if (urlLower.includes('recon') && (this.enemyPools.has('void_recon_drone') || this.enemyPools.has('void_recon_drone_mobile'))) {
        return this.enemyPools.get('void_recon_drone') || this.enemyPools.get('void_recon_drone_mobile');
      }
    }

    for (const cand of candidates) {
      const lower = cand.toLowerCase();
      for (const [key, pool] of this.enemyPools.entries()) {
        const keyLower = String(key).toLowerCase();
        if (lower.includes(keyLower) || keyLower.includes(lower)) {
          return pool;
        }
      }
    }

    if (enemyConfig.model_3d_type && this.enemyPools.has(enemyConfig.model_3d_type)) {
      return this.enemyPools.get(enemyConfig.model_3d_type);
    }

    return this.enemyPools.values().next().value || null;
  }

  spawnEnemy(enemyConfig, position, quaternion = null, scale = null) {
    const pool = this.getEnemyPool(enemyConfig);
    if (!pool) return null;

    const mesh = pool.spawn(position, quaternion, scale);
    mesh.userData.fromPool = true;
    mesh.userData.poolKey = mesh.userData.pooledEnemyKey || (enemyConfig && (enemyConfig.enemy_id || enemyConfig.id)) || 'enemy';
    return mesh;
  }

  despawnEnemy(mesh, enemyConfig = null) {
    if (!mesh) return;
    let pool = null;
    if (enemyConfig) {
      pool = this.getEnemyPool(enemyConfig);
    }
    if (!pool && mesh.userData && mesh.userData.pooledEnemyKey) {
      pool = this.enemyPools.get(mesh.userData.pooledEnemyKey);
    }
    if (!pool && mesh.userData && mesh.userData.poolKey) {
      pool = this.enemyPools.get(mesh.userData.poolKey);
    }
    if (pool && pool.active && pool.active.has(mesh)) {
      pool.despawn(mesh);
      return;
    }
    for (const p of this.enemyPools.values()) {
      if (p.active.has(mesh)) {
        p.despawn(mesh);
        return;
      }
    }
    mesh.position.set(0, -10000, 0);
    mesh.visible = false;
    mesh.userData = mesh.userData || {};
    mesh.userData.inPool = true;
    mesh.userData.isActive = false;
    mesh.userData.movementActive = false;
    mesh.userData.physicsActive = false;
    mesh.userData.weaponsActive = false;
    disableEnemySmoothMotion(mesh);
  }

  spawnPlayerLaser(weaponConfig, position, quaternion = null) {
    const wpn = weaponConfig || {};
    const wpnId = wpn.id || 'red_laser';
    let pool = this.playerWeaponPools.get(wpnId);
    if (!pool && this.playerWeaponPools.size > 0) {
      pool = this.playerWeaponPools.values().next().value;
    }
    if (!pool) return null;

    const baseScale = Number(wpn.scale ?? 1.0);
    const scaleX = Number(wpn.scale_x ?? 1.0);
    const scaleY = Number(wpn.scale_y ?? 1.0);
    const scaleZ = Number(wpn.scale_z ?? 1.0);
    const sizeX = Number(wpn.size_x ?? (wpn.dimensions && wpn.dimensions.x) ?? 1.0);
    const sizeY = Number(wpn.size_y ?? (wpn.dimensions && wpn.dimensions.y) ?? 1.0);
    const sizeZ = Number(wpn.size_z ?? (wpn.dimensions && wpn.dimensions.z) ?? 1.0);

    const finalScaleX = baseScale * scaleX * sizeX;
    const finalScaleY = baseScale * scaleY * sizeY;
    const finalScaleZ = baseScale * scaleZ * sizeZ;

    const mesh = pool.spawn(position, quaternion, { x: finalScaleX, y: finalScaleY, z: finalScaleZ });
    mesh.scale.set(finalScaleX, finalScaleY, finalScaleZ);
    mesh.userData.fromPool = true;
    mesh.userData.weaponId = wpnId;
    mesh.userData.scale = baseScale;
    mesh.userData.scale_x = scaleX;
    mesh.userData.scale_y = scaleY;
    mesh.userData.scale_z = scaleZ;
    mesh.userData.size_x = sizeX;
    mesh.userData.size_y = sizeY;
    mesh.userData.size_z = sizeZ;
    mesh.userData.dimensions = { x: sizeX, y: sizeY, z: sizeZ };
    return mesh;
  }

  despawnPlayerLaser(mesh, weaponId = null) {
    if (!mesh) return;
    const wpnId = weaponId || mesh.userData.weaponId || 'red_laser';
    const pool = this.playerWeaponPools.get(wpnId);
    if (pool) {
      pool.despawn(mesh);
    } else {
      for (const p of this.playerWeaponPools.values()) {
        if (p.active.has(mesh)) {
          p.despawn(mesh);
          return;
        }
      }
      mesh.position.set(0, -10000, 0);
      mesh.visible = false;
      mesh.userData = mesh.userData || {};
      mesh.userData.inPool = true;
      mesh.userData.isActive = false;
      mesh.userData.movementActive = false;
      mesh.userData.physicsActive = false;
      mesh.userData.weaponsActive = false;
    }
  }

  spawnEnemyWeapon(weaponConfig, enemyConfig, position, quaternion = null, typeOverride = null) {
    const wpn = weaponConfig || {};
    const combinedStr = `${typeOverride || ''} ${wpn.type || ''} ${wpn.name || ''} ${wpn.id || ''} ${wpn.model_url || ''} ${(enemyConfig && enemyConfig.weapon_name) || ''}`;
    const isMissileWpn = isMissileWeaponAsset(combinedStr);
    const poolKey = isMissileWpn ? 'missile' : 'beam';
    const wpnId = wpn.id || wpn.name || '';
    const pool = (wpn.model_url && this.enemyWeaponPools.get(wpn.model_url))
      || (wpnId && this.enemyWeaponPools.get(wpnId))
      || this.enemyWeaponPools.get(poolKey)
      || this.enemyWeaponPools.get('beam')
      || (this.enemyWeaponPools.size > 0 ? this.enemyWeaponPools.values().next().value : null);
    if (!pool) return null;

    const baseScale = Number(wpn.scale ?? (enemyConfig && enemyConfig.weapon_scale) ?? 1.0);
    const scaleX = Number(wpn.scale_x ?? (enemyConfig && enemyConfig.weapon_scale_x) ?? 1.0);
    const scaleY = Number(wpn.scale_y ?? (enemyConfig && enemyConfig.weapon_scale_y) ?? 1.0);
    const scaleZ = Number(wpn.scale_z ?? (enemyConfig && enemyConfig.weapon_scale_z) ?? 1.0);
    const sizeX = Number(wpn.size_x ?? (wpn.dimensions && wpn.dimensions.x) ?? (enemyConfig && (enemyConfig.weapon_size_x ?? (enemyConfig.weapon_dimensions && enemyConfig.weapon_dimensions.x))) ?? 1.0);
    const sizeY = Number(wpn.size_y ?? (wpn.dimensions && wpn.dimensions.y) ?? (enemyConfig && (enemyConfig.weapon_size_y ?? (enemyConfig.weapon_dimensions && enemyConfig.weapon_dimensions.y))) ?? 1.0);
    const sizeZ = Number(wpn.size_z ?? (wpn.dimensions && wpn.dimensions.z) ?? (enemyConfig && (enemyConfig.weapon_size_z ?? (enemyConfig.weapon_dimensions && enemyConfig.weapon_dimensions.z))) ?? 1.0);

    const finalScaleX = baseScale * scaleX * sizeX;
    const finalScaleY = baseScale * scaleY * sizeY;
    const finalScaleZ = baseScale * scaleZ * sizeZ;

    const mesh = pool.spawn(position, quaternion, { x: finalScaleX, y: finalScaleY, z: finalScaleZ });
    mesh.scale.set(finalScaleX, finalScaleY, finalScaleZ);
    mesh.userData.fromPool = true;
    mesh.userData.weaponType = poolKey;
    mesh.userData.weaponId = wpnId || poolKey;
    mesh.userData.poolKey = (wpn.model_url && this.enemyWeaponPools.has(wpn.model_url)) ? wpn.model_url : (wpnId && this.enemyWeaponPools.has(wpnId)) ? wpnId : poolKey;
    mesh.userData.scale = baseScale;
    mesh.userData.scale_x = scaleX;
    mesh.userData.scale_y = scaleY;
    mesh.userData.scale_z = scaleZ;
    mesh.userData.size_x = sizeX;
    mesh.userData.size_y = sizeY;
    mesh.userData.size_z = sizeZ;
    mesh.userData.dimensions = { x: sizeX, y: sizeY, z: sizeZ };
    mesh.userData.special_fx = wpn.special_fx || (enemyConfig && enemyConfig.weapon_special_fx) || 'cockpit_overlay_decals';
    mesh.userData.special_fx_file = wpn.special_fx_file || (enemyConfig && enemyConfig.weapon_special_fx_file) || 'scene_images/screen_decals_spider_web_overlay_4.glb';
    mesh.userData.special_fx_type = wpn.special_fx_type || (enemyConfig && enemyConfig.weapon_special_fx_type) || 'overlay';
    return mesh;
  }

  despawnEnemyWeapon(mesh, weaponType = null) {
    if (!mesh) return;
    const poolKey = mesh.userData.poolKey || mesh.userData.weaponId || ((weaponType === 'missile' || mesh.userData.weaponType === 'missile') ? 'missile' : 'beam');
    const pool = this.enemyWeaponPools.get(poolKey);
    if (pool && pool.active && pool.active.has(mesh)) {
      pool.despawn(mesh);
      return;
    }
    for (const p of this.enemyWeaponPools.values()) {
      if (p.active.has(mesh)) {
        p.despawn(mesh);
        return;
      }
    }
    mesh.position.set(0, -10000, 0);
    mesh.visible = false;
    mesh.userData = mesh.userData || {};
    mesh.userData.inPool = true;
    mesh.userData.isActive = false;
    mesh.userData.movementActive = false;
    mesh.userData.physicsActive = false;
    mesh.userData.weaponsActive = false;
  }

  // --- SEPARATE POOLED DECALS (`destruct` & `decimate_decal`) ---

  prewarmEnemyDestructTemplate(enemyKey, enemyMesh, options = {}) {
    if (!this.decalPoolsManager || this._disposed) return null;
    return this.decalPoolsManager.prewarmEnemyTemplate(enemyKey, enemyMesh, options);
  }

  spawnDestructDecal(enemyMesh, enemyConfig = null, options = {}) {
    if (!this.decalPoolsManager || this._disposed) return null;
    return this.decalPoolsManager.spawnDestruct(enemyMesh, enemyConfig, options);
  }

  spawnDecimateDecal(enemyMesh, worldImpactDir = null, options = {}) {
    if (!this.decalPoolsManager || this._disposed) return null;
    return this.decalPoolsManager.spawnDecimate(enemyMesh, worldImpactDir, options);
  }

  updateDecalPools(dt = 0.016, elapsedSec = null) {
    if (!this.decalPoolsManager || this._disposed) return;
    this.decalPoolsManager.update(dt, elapsedSec);
  }

  setDestructDecalsEnabled(enabled) {
    if (this.decalPoolsManager) this.decalPoolsManager.setDestructEnabled(enabled);
  }

  setDecimateDecalsEnabled(enabled) {
    if (this.decalPoolsManager) this.decalPoolsManager.setDecimateEnabled(enabled);
  }

  setDecalPoolsOpacity(opacity) {
    if (this.decalPoolsManager) this.decalPoolsManager.setOpacity(opacity);
  }

  despawnAllDecals() {
    if (this.decalPoolsManager) {
      this.decalPoolsManager.despawnAll();
    }
  }

  getDecalPoolStats() {
    return this.decalPoolsManager ? this.decalPoolsManager.getStats() : null;
  }

  // --- CLEANUP & FOV FRUSTUM CULLING METHODS ---

  cullByCameraFrustum(camera) {
    if (!camera) return 0;
    let total = 0;
    const seen = new Set();
    for (const pool of this.enemyPools.values()) {
      if (pool && !seen.has(pool) && typeof pool.cullByCameraFrustum === 'function') {
        seen.add(pool);
        total += pool.cullByCameraFrustum(camera, 5.5);
      }
    }
    for (const pool of this.playerWeaponPools.values()) {
      if (pool && !seen.has(pool) && typeof pool.cullByCameraFrustum === 'function') {
        seen.add(pool);
        total += pool.cullByCameraFrustum(camera, 3.0);
      }
    }
    for (const pool of this.enemyWeaponPools.values()) {
      if (pool && !seen.has(pool) && typeof pool.cullByCameraFrustum === 'function') {
        seen.add(pool);
        total += pool.cullByCameraFrustum(camera, 3.0);
      }
    }
    return total;
  }

  despawnAllEnemies() {
    for (const pool of this.enemyPools.values()) {
      pool.despawnAll();
    }
  }

  despawnAllWeapons() {
    for (const pool of this.playerWeaponPools.values()) {
      pool.despawnAll();
    }
    for (const pool of this.enemyWeaponPools.values()) {
      pool.despawnAll();
    }
  }

  despawnAll() {
    this.despawnAllEnemies();
    this.despawnAllWeapons();
    this.despawnAllDecals();
  }

  dispose() {
    this._disposed = true;
    if (this.decalPoolsManager && typeof this.decalPoolsManager.dispose === 'function') {
      this.decalPoolsManager.dispose();
    }
    this.decalPoolsManager = null;
    this.destructDecalPool = null;
    this.decimateDecalPool = null;
    const uniqueEnemyPools = new Set(this.enemyPools.values());
    for (const pool of uniqueEnemyPools) {
      if (pool && typeof pool.dispose === 'function') pool.dispose();
    }
    this.enemyPools.clear();

    const uniquePlayerWeaponPools = new Set(this.playerWeaponPools.values());
    for (const pool of uniquePlayerWeaponPools) {
      if (pool && typeof pool.dispose === 'function') pool.dispose();
    }
    this.playerWeaponPools.clear();

    const uniqueEnemyWeaponPools = new Set(this.enemyWeaponPools.values());
    for (const pool of uniqueEnemyWeaponPools) {
      if (pool && typeof pool.dispose === 'function') pool.dispose();
    }
    this.enemyWeaponPools.clear();

    this.cockpitCracksOverlayPool = null;
    this.cockpitCracksMesh = null;
  }

  // --- COCKPIT OVERLAY ASSET POOLING ONLY ---

  async initCockpitCracksPool() {
    try {
      const glbUrl = (this.stageConfig && (
        (this.stageConfig.cockpit_overlay_object && (this.stageConfig.cockpit_overlay_object.model_3d_url || this.stageConfig.cockpit_overlay_object.model_url || this.stageConfig.cockpit_overlay_object.url))
        || (this.stageConfig.cockpit_overlay && (this.stageConfig.cockpit_overlay.model_3d_url || this.stageConfig.cockpit_overlay.model_url))
        || this.stageConfig.cockpit_overlay_asset
        || (typeof this.stageConfig.cockpit_overlay_object === 'string' && this.stageConfig.cockpit_overlay_object)
        || this.stageConfig.cockpit_cracks_asset
      ))
      || COCKPIT_CRACKS_GLB_URL
      || 'wormhole0/scene_images/screen_decals_spider_web_overlay_4.glb';

      const prepareOverlayFn = (this.options && this.options.onCockpitOverlayLoaded)
        || (this.stageConfig && this.stageConfig.onCockpitOverlayLoaded)
        || null;

      const loadedMesh = await loadCockpitCracksAsset(glbUrl, prepareOverlayFn);
      if (this._disposed) return null;
      if (loadedMesh) {
        let usedPrimaryInstance = false;
        this.cockpitCracksOverlayPool = new MeshPool(
          this.scene,
          null,
          null,
          1,
          () => {
            if (!usedPrimaryInstance) {
              usedPrimaryInstance = true;
              return loadedMesh;
            }
            const clone = loadedMesh.clone(true);
            invokeOverlayPrepareHook(clone, prepareOverlayFn);
            return clone;
          }
        );
        console.log(`[StageObjectPool] Pre-allocated Cockpit Overlay pool from: ${glbUrl}`);
        const cam = (typeof window !== 'undefined' && window.camera) ? window.camera : null;
        if (cam && !this._disposed) {
          this.getCockpitCracksOverlay(cam);
        }
      }
    } catch (err) {
      console.warn('[StageObjectPool] Cockpit overlay pooling warning:', err);
    }
    return this.cockpitCracksMesh;
  }

  getCockpitCracksOverlay(camera = null) {
    const win = (typeof window !== 'undefined') ? window : null;
    const fovCam = camera || (win && win.camera) || null;
    const hostCam = getCockpitOverlayHostCamera(fovCam);

    if (!this.cockpitCracksMesh && this.cockpitCracksOverlayPool) {
      this.cockpitCracksMesh = this.cockpitCracksOverlayPool.spawn();
      if (this.cockpitCracksMesh) {
        this.cockpitCracksMesh.userData = this.cockpitCracksMesh.userData || {};
        this.cockpitCracksMesh.userData.fromPool = true;
        this.cockpitCracksMesh.userData.pooledByStagePool = true;
        this.cockpitCracksMesh.userData.poolKey = 'cockpit_overlay_object';
      }
    }

    const searchCams = [hostCam, fovCam, win && win.cockpitOverlayCamera, win && win.camera].filter(Boolean);
    const seenCams = new Set();
    for (const c of searchCams) {
      if (seenCams.has(c)) continue;
      seenCams.add(c);
      const existing = c.getObjectByName('cockpit_overlay_object') || c.getObjectByName('cockpit_cracks_overlay');
      if (existing) {
        if (!this.cockpitCracksMesh) {
          this.cockpitCracksMesh = existing;
        }
        if (existing !== this.cockpitCracksMesh) {
          c.remove(existing);
        } else if (c !== hostCam) {
          c.remove(existing);
        }
      }
    }

    if (this.cockpitCracksMesh && hostCam) {
      const prepareOverlayFn = (this.options && this.options.onCockpitOverlayLoaded)
        || (this.stageConfig && this.stageConfig.onCockpitOverlayLoaded)
        || null;
      if (!this.cockpitCracksMesh.userData || !this.cockpitCracksMesh.userData._cockpitHierarchyInitialized) {
        invokeOverlayPrepareHook(this.cockpitCracksMesh, prepareOverlayFn);
      }
      if (this.cockpitCracksMesh.parent && this.cockpitCracksMesh.parent !== hostCam) {
        this.cockpitCracksMesh.parent.remove(this.cockpitCracksMesh);
      }
      if (this.cockpitCracksMesh.parent !== hostCam) {
        hostCam.add(this.cockpitCracksMesh);
      }
      this.cockpitCracksMesh.userData = this.cockpitCracksMesh.userData || {};
      this.cockpitCracksMesh.userData.fromPool = true;
      this.cockpitCracksMesh.userData.pooledByStagePool = true;
      this.cockpitCracksMesh.visible = true;
      fitCockpitCracksToCamera(this.cockpitCracksMesh, fovCam || hostCam);
    }
    return this.cockpitCracksMesh;
  }

  getCockpitOverlay(camera = null) {
    return this.getCockpitCracksOverlay(camera);
  }
}
