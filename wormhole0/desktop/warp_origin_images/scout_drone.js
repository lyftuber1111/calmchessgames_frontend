/**
 * Procedural Sci-Fi Enemy: Scout Drone & Proxy Placeholder (Stage 1 - Warp Origin)
 * Moved out of wormhole0.js / object_pool.js into a standalone procedural graphic module.
 * Compatible with Wormhole XR Stage Object Pools and Three.js r160+ ES Modules.
 */
import * as THREE from 'three';

export const duration = 6.0;
export const preserveScale = true;

export const metadata = {
  id: 'scout_drone',
  name: 'Void Scout Drone',
  stage: 1,
  stageSlug: 'warp_origin',
  classification: 'Procedural Recon Drone',
  dimensions: { width: 3.0, height: 1.5, depth: 3.0 },
  circumference: 6.0
};

function resolveDimensions(config = {}) {
  const userScale = Math.max(0.05, Math.min(20.0, parseFloat(config && config.scale !== undefined && config.scale !== null ? config.scale : 1.0) || 1.0));
  const userLength = Math.max(0.2, Math.min(100.0, parseFloat(config && config.length !== undefined && config.length !== null ? config.length : 3.0) || 3.0));
  const userHeight = Math.max(0.2, Math.min(100.0, parseFloat(config && config.height !== undefined && config.height !== null ? config.height : 1.5) || 1.5));
  const userDepth = Math.max(0.2, Math.min(100.0, parseFloat(config && config.depth !== undefined && config.depth !== null ? config.depth : 3.0) || 3.0));
  const userCircumference = Math.max(0.5, Math.min(200.0, parseFloat(config && config.circumference !== undefined && config.circumference !== null ? config.circumference : 6.0) || 6.0));
  const userRadius = Math.max(0.1, userCircumference / (2 * Math.PI));
  return { userScale, userLength, userHeight, userDepth, userCircumference, userRadius };
}

function createMaterials(T, config = {}) {
  const rawColor = (config && (config.color_hex || config.color)) || '#00f0ff';
  const colorHex = parseInt(String(rawColor).replace('#', '0x'), 16) || 0x00f0ff;
  const weaponBoltColor = (config && (config.weapon_color || config.weaponColor)) || '#ff0055';
  const weaponBoltHex = parseInt(String(weaponBoltColor).replace('#', '0x'), 16) || 0xff0055;

  const hullMat = new T.MeshStandardMaterial({
    color: colorHex,
    metalness: 0.85,
    roughness: 0.28,
    emissive: colorHex,
    emissiveIntensity: 0.35
  });

  const glowMat = new T.MeshBasicMaterial({
    color: colorHex,
    transparent: true,
    opacity: 0.88,
    blending: T.AdditiveBlending
  });

  const weaponGlowMat = new T.MeshBasicMaterial({
    color: weaponBoltHex,
    transparent: true,
    opacity: 0.95,
    blending: T.AdditiveBlending
  });

  return { hullMat, glowMat, weaponGlowMat };
}

/**
 * Lightweight procedural proxy placeholder used while an external GLB/OBJ/GLTF enemy asset loads asynchronously.
 */
export function createEnemyProxyPlaceholder(config = {}, api = {}) {
  const T = (api && api.THREE) ? api.THREE : THREE;
  const dims = resolveDimensions(config);
  const { hullMat, glowMat } = createMaterials(T, config);

  const group = new T.Group();
  group.name = 'enemy_proxy_group';

  const proxyHull = new T.Mesh(new T.OctahedronGeometry(dims.userRadius), hullMat);
  proxyHull.name = 'enemy_proxy_placeholder';
  group.add(proxyHull);

  const coreProxy = new T.Mesh(new T.SphereGeometry(dims.userRadius * 0.4, 12, 12), glowMat);
  coreProxy.name = 'enemy_proxy_core';
  group.add(coreProxy);

  group.userData = group.userData || {};
  group.userData.isProceduralEnemyGraphic = true;
  group.userData.isProxyPlaceholder = true;
  group.userData.proceduralEnemyKind = 'enemy_proxy';
  group.userData.config = { ...(config || {}) };
  group.userData.dimensions = {
    scale: dims.userScale,
    length: dims.userLength,
    height: dims.userHeight,
    depth: dims.userDepth,
    circumference: dims.userCircumference,
    radius: dims.userRadius
  };
  return group;
}

/**
 * Builds the procedural Scout Drone 3D enemy mesh instance ready for object pooling.
 */
export function createScoutDroneMesh(config = {}, api = {}) {
  const T = (api && api.THREE) ? api.THREE : THREE;
  const dims = resolveDimensions(config);
  const { hullMat, glowMat, weaponGlowMat } = createMaterials(T, config);

  const group = new T.Group();
  group.name = 'ScoutDrone_Enemy';

  const hullGeom = new T.OctahedronGeometry(dims.userRadius);
  const hull = new T.Mesh(hullGeom, hullMat);
  hull.name = 'ScoutDrone_Hull';
  group.add(hull);

  const coreGeom = new T.SphereGeometry(Math.max(0.2, dims.userRadius * 0.4), 12, 12);
  const core = new T.Mesh(coreGeom, glowMat);
  core.name = 'ScoutDrone_Core';
  group.add(core);

  const ringGeom = new T.TorusGeometry(dims.userRadius * 1.4, Math.max(0.03, dims.userRadius * 0.06), 6, 24);
  const ring = new T.Mesh(ringGeom, glowMat);
  ring.name = 'ScoutDrone_SpinRing';
  group.add(ring);

  const gunGeom = new T.CylinderGeometry(0.1, 0.15, Math.max(0.5, dims.userDepth * 0.45), 6);
  gunGeom.rotateX(Math.PI / 2);
  const gun = new T.Mesh(gunGeom, weaponGlowMat);
  gun.name = 'ScoutDrone_WeaponEmitter';
  gun.position.set(0, 0, -dims.userRadius - 0.2);
  group.add(gun);

  group.userData = group.userData || {};
  group.userData.spinRing = ring;
  group.userData.isProceduralEnemyGraphic = true;
  group.userData.proceduralEnemyKind = 'scout_drone';
  group.userData.config = { ...(config || {}) };
  group.userData.dimensions = {
    scale: dims.userScale,
    length: dims.userLength,
    height: dims.userHeight,
    depth: dims.userDepth,
    circumference: dims.userCircumference,
    radius: dims.userRadius
  };

  return group;
}

export function createScoutDrone(api = {}) {
  const config = (api && api.config) ? api.config : {};
  const object = createScoutDroneMesh(config, api);
  const ring = object.userData.spinRing;

  function update(dt = 0, elapsed = 0) {
    if (ring) {
      ring.rotation.x = elapsed * 1.2;
      ring.rotation.y = elapsed * 1.8;
    }
  }

  function reset() {
    if (ring) ring.rotation.set(0, 0, 0);
  }

  function dispose() {
    object.traverse((child) => {
      if (child.geometry) {
        try { child.geometry.dispose(); } catch (_) {}
      }
      if (child.material) {
        const mats = Array.isArray(child.material) ? child.material : [child.material];
        mats.forEach((m) => { try { m.dispose(); } catch (_) {} });
      }
    });
  }

  object.userData.proceduralController = { object, duration, preserveScale, metadata, update, reset, dispose };
  return object.userData.proceduralController;
}

export default function createProcedural(api = {}) {
  return createScoutDrone(api);
}
