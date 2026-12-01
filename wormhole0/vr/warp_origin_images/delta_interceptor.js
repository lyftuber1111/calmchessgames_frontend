/**
 * Procedural Sci-Fi Enemy: Delta-Wing Interceptor (Stage 1 - Warp Origin)
 * Moved out of wormhole0.js into a standalone procedural graphic module.
 * Compatible with Wormhole XR Stage Object Pools and Three.js r160+ ES Modules.
 */
import * as THREE from 'three';

export const duration = 6.0;
export const preserveScale = true;

export const metadata = {
  id: 'delta_interceptor',
  name: 'Delta-Wing Interceptor',
  stage: 1,
  stageSlug: 'warp_origin',
  classification: 'Fast Delta-Wing Interceptor',
  dimensions: { width: 4.2, height: 1.3, depth: 3.4 },
  circumference: 5.0
};

export function createDeltaInterceptorMesh(config = {}, api = {}) {
  const T = (api && api.THREE) ? api.THREE : THREE;
  const rawColor = (config && (config.color_hex || config.color)) || '#38bdf8';
  const colorHex = parseInt(String(rawColor).replace('#', '0x'), 16) || 0x38bdf8;
  const weaponBoltColor = (config && (config.weapon_color || config.weaponColor)) || '#ff0055';
  const weaponBoltHex = parseInt(String(weaponBoltColor).replace('#', '0x'), 16) || 0xff0055;

  const userScale = Math.max(0.05, Math.min(20.0, parseFloat(config && config.scale !== undefined && config.scale !== null ? config.scale : 1.0) || 1.0));
  const userLength = Math.max(0.2, Math.min(100.0, parseFloat(config && config.length !== undefined && config.length !== null ? config.length : 4.2) || 4.2));
  const userHeight = Math.max(0.2, Math.min(100.0, parseFloat(config && config.height !== undefined && config.height !== null ? config.height : 1.3) || 1.3));
  const userDepth = Math.max(0.2, Math.min(100.0, parseFloat(config && config.depth !== undefined && config.depth !== null ? config.depth : 3.4) || 3.4));
  const userCircumference = Math.max(0.5, Math.min(200.0, parseFloat(config && config.circumference !== undefined && config.circumference !== null ? config.circumference : 5.0) || 5.0));
  const userRadius = Math.max(0.1, userCircumference / (2 * Math.PI));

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

  const group = new T.Group();
  group.name = 'DeltaInterceptor_Enemy';

  const bodyGeom = new T.ConeGeometry(Math.max(0.25, userRadius * 0.7), userDepth, 4);
  bodyGeom.rotateX(-Math.PI / 2);
  const body = new T.Mesh(bodyGeom, hullMat);
  body.name = 'DeltaInterceptor_Fuselage';
  group.add(body);

  const wingGeom = new T.BoxGeometry(userLength, Math.max(0.04, userHeight * 0.08), Math.max(0.5, userDepth * 0.45));
  const wings = new T.Mesh(wingGeom, hullMat);
  wings.name = 'DeltaInterceptor_Wings';
  wings.position.set(0, 0, userDepth * 0.08);
  group.add(wings);

  const engRadius = Math.max(0.1, userRadius * 0.18);
  const engGeom = new T.CylinderGeometry(engRadius, engRadius * 1.6, Math.max(0.3, userDepth * 0.28), 8);
  engGeom.rotateX(Math.PI / 2);
  const engL = new T.Mesh(engGeom, glowMat);
  engL.name = 'DeltaInterceptor_EnginePort';
  engL.position.set(-userLength * 0.18, 0, userDepth * 0.42);
  const engR = new T.Mesh(engGeom, glowMat);
  engR.name = 'DeltaInterceptor_EngineStarboard';
  engR.position.set(userLength * 0.18, 0, userDepth * 0.42);
  group.add(engL, engR);

  const gunGeom = new T.CylinderGeometry(0.08, 0.12, Math.max(0.4, userDepth * 0.32), 6);
  gunGeom.rotateX(Math.PI / 2);
  const gunL = new T.Mesh(gunGeom, weaponGlowMat);
  gunL.name = 'DeltaInterceptor_WeaponPort';
  gunL.position.set(-userLength * 0.42, -0.05, -userDepth * 0.08);
  const gunR = new T.Mesh(gunGeom, weaponGlowMat);
  gunR.name = 'DeltaInterceptor_WeaponStarboard';
  gunR.position.set(userLength * 0.42, -0.05, -userDepth * 0.08);
  group.add(gunL, gunR);

  group.userData = group.userData || {};
  group.userData.isProceduralEnemyGraphic = true;
  group.userData.proceduralEnemyKind = 'interceptor';
  group.userData.config = { ...(config || {}) };
  group.userData.dimensions = {
    scale: userScale,
    length: userLength,
    height: userHeight,
    depth: userDepth,
    circumference: userCircumference,
    radius: userRadius
  };

  return group;
}

export function createDeltaInterceptor(api = {}) {
  const config = (api && api.config) ? api.config : {};
  const object = createDeltaInterceptorMesh(config, api);

  function update() {}
  function reset() {
    object.rotation.set(0, 0, 0);
  }
  function dispose() {
    object.traverse((child) => {
      if (child.geometry) { try { child.geometry.dispose(); } catch (_) {} }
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
  return createDeltaInterceptor(api);
}
