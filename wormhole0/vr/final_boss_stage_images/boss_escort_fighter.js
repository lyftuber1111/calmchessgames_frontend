/**
 * Procedural Sci-Fi Enemy: Overlord Heavy Escort Fighter (Stage 5 - Final Boss Stage)
 * Standalone procedural graphic module stored in mobile/desktop/vr/arcore final_boss_stage_images/.
 */
import * as THREE from 'three';

export const duration = 6.0;
export const preserveScale = true;

export const metadata = {
  id: 'boss_escort_fighter',
  name: 'Overlord Heavy Escort Fighter',
  stage: 5,
  stageSlug: 'final_boss_stage',
  classification: 'Fast Heavy Escort Interceptor',
  dimensions: { width: 4.2, height: 1.5, depth: 3.5 },
  circumference: 9.0
};

export function createBossEscortFighterMesh(config = {}, api = {}) {
  const T = (api && api.THREE) ? api.THREE : THREE;
  const rawColor = (config && (config.color_hex || config.color)) || '#f87171';
  const colorHex = parseInt(String(rawColor).replace('#', '0x'), 16) || 0xf87171;
  const weaponBoltColor = (config && (config.weapon_color || config.weaponColor)) || '#f87171';
  const weaponBoltHex = parseInt(String(weaponBoltColor).replace('#', '0x'), 16) || 0xf87171;

  const userScale = Math.max(0.05, Math.min(20.0, parseFloat(config && config.scale !== undefined && config.scale !== null ? config.scale : 1.25) || 1.25));
  const userLength = Math.max(0.2, Math.min(100.0, parseFloat(config && config.length !== undefined && config.length !== null ? config.length : 4.2) || 4.2));
  const userHeight = Math.max(0.2, Math.min(100.0, parseFloat(config && config.height !== undefined && config.height !== null ? config.height : 1.5) || 1.5));
  const userDepth = Math.max(0.2, Math.min(100.0, parseFloat(config && config.depth !== undefined && config.depth !== null ? config.depth : 3.5) || 3.5));
  const userCircumference = Math.max(0.5, Math.min(200.0, parseFloat(config && config.circumference !== undefined && config.circumference !== null ? config.circumference : 9.0) || 9.0));
  const userRadius = Math.max(0.1, userCircumference / (2 * Math.PI));

  const hullMat = new T.MeshStandardMaterial({
    color: colorHex,
    metalness: 0.85,
    roughness: 0.28,
    emissive: colorHex,
    emissiveIntensity: 0.38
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
  group.name = 'BossEscortFighter_Enemy';

  const bodyGeom = new T.ConeGeometry(Math.max(0.25, userRadius * 0.65), userDepth, 4);
  bodyGeom.rotateX(-Math.PI / 2);
  group.add(new T.Mesh(bodyGeom, hullMat));

  const wingGeom = new T.BoxGeometry(userLength, Math.max(0.06, userHeight * 0.1), Math.max(0.6, userDepth * 0.48));
  const wings = new T.Mesh(wingGeom, hullMat);
  wings.position.set(0, 0, userDepth * 0.08);
  group.add(wings);

  const engGeom = new T.CylinderGeometry(Math.max(0.1, userRadius * 0.16), Math.max(0.14, userRadius * 0.24), Math.max(0.3, userDepth * 0.28), 8);
  engGeom.rotateX(Math.PI / 2);
  const engL = new T.Mesh(engGeom, glowMat);
  engL.position.set(-userLength * 0.2, 0, userDepth * 0.42);
  const engR = new T.Mesh(engGeom, glowMat);
  engR.position.set(userLength * 0.2, 0, userDepth * 0.42);
  group.add(engL, engR);

  const gunGeom = new T.CylinderGeometry(0.08, 0.12, Math.max(0.4, userDepth * 0.34), 6);
  gunGeom.rotateX(Math.PI / 2);
  const gunL = new T.Mesh(gunGeom, weaponGlowMat);
  gunL.position.set(-userLength * 0.42, -0.05, -userDepth * 0.08);
  const gunR = new T.Mesh(gunGeom, weaponGlowMat);
  gunR.position.set(userLength * 0.42, -0.05, -userDepth * 0.08);
  group.add(gunL, gunR);

  group.userData = group.userData || {};
  group.userData.isProceduralEnemyGraphic = true;
  group.userData.proceduralEnemyKind = 'boss_escort_fighter';
  group.userData.config = { ...(config || {}), scale: userScale };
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

export function createBossEscortFighter(api = {}) {
  const object = createBossEscortFighterMesh((api && api.config) || {}, api);
  function update() {}
  function reset() { object.rotation.set(0, 0, 0); }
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
  return createBossEscortFighter(api);
}
