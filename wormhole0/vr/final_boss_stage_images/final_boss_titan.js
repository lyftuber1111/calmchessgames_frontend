/**
 * Procedural Sci-Fi Enemy: Singularity Overlord Titan (Stage 5 - Final Boss Stage)
 * Standalone procedural graphic module stored in mobile/desktop/vr/arcore final_boss_stage_images/.
 */
import * as THREE from 'three';

export const duration = 6.0;
export const preserveScale = true;

export const metadata = {
  id: 'final_boss_titan',
  name: 'Singularity Overlord Titan',
  stage: 5,
  stageSlug: 'final_boss_stage',
  classification: 'Stage 5 Boss Dreadnought Titan',
  dimensions: { width: 9.0, height: 4.8, depth: 9.0 },
  circumference: 25.0
};

export function createFinalBossTitanMesh(config = {}, api = {}) {
  const T = (api && api.THREE) ? api.THREE : THREE;
  const rawColor = (config && (config.color_hex || config.color)) || '#ef4444';
  const colorHex = parseInt(String(rawColor).replace('#', '0x'), 16) || 0xef4444;
  const weaponBoltColor = (config && (config.weapon_color || config.weaponColor)) || '#ef4444';
  const weaponBoltHex = parseInt(String(weaponBoltColor).replace('#', '0x'), 16) || 0xef4444;

  const userScale = Math.max(0.05, Math.min(20.0, parseFloat(config && config.scale !== undefined && config.scale !== null ? config.scale : 2.2) || 2.2));
  const userLength = Math.max(0.2, Math.min(100.0, parseFloat(config && config.length !== undefined && config.length !== null ? config.length : 9.0) || 9.0));
  const userHeight = Math.max(0.2, Math.min(100.0, parseFloat(config && config.height !== undefined && config.height !== null ? config.height : 4.8) || 4.8));
  const userDepth = Math.max(0.2, Math.min(100.0, parseFloat(config && config.depth !== undefined && config.depth !== null ? config.depth : 9.0) || 9.0));
  const userCircumference = Math.max(0.5, Math.min(200.0, parseFloat(config && config.circumference !== undefined && config.circumference !== null ? config.circumference : 25.0) || 25.0));
  const userRadius = Math.max(0.1, userCircumference / (2 * Math.PI));

  const hullMat = new T.MeshStandardMaterial({
    color: colorHex,
    metalness: 0.88,
    roughness: 0.25,
    emissive: colorHex,
    emissiveIntensity: 0.42
  });

  const glowMat = new T.MeshBasicMaterial({
    color: colorHex,
    transparent: true,
    opacity: 0.9,
    blending: T.AdditiveBlending
  });

  const weaponGlowMat = new T.MeshBasicMaterial({
    color: weaponBoltHex,
    transparent: true,
    opacity: 0.95,
    blending: T.AdditiveBlending
  });

  const group = new T.Group();
  group.name = 'FinalBossTitan_Enemy';

  const citGeom = new T.DodecahedronGeometry(Math.max(0.8, userRadius * 0.72));
  group.add(new T.Mesh(citGeom, hullMat));

  const wingGeom = new T.BoxGeometry(userLength, Math.max(0.12, userHeight * 0.14), Math.max(1.0, userDepth * 0.45));
  group.add(new T.Mesh(wingGeom, hullMat));

  const orbGeom = new T.SphereGeometry(Math.max(0.5, userRadius * 0.42), 16, 16);
  group.add(new T.Mesh(orbGeom, glowMat));

  const ringGeom = new T.TorusGeometry(userRadius * 0.95, Math.max(0.06, userRadius * 0.05), 8, 28);
  const ring = new T.Mesh(ringGeom, glowMat);
  group.add(ring);

  const turretGeom = new T.ConeGeometry(Math.max(0.2, userRadius * 0.14), Math.max(0.7, userDepth * 0.26), 6);
  turretGeom.rotateX(-Math.PI / 2);
  const turret1 = new T.Mesh(turretGeom, weaponGlowMat);
  turret1.position.set(-userLength * 0.34, userHeight * 0.12, -userDepth * 0.22);
  const turret2 = new T.Mesh(turretGeom, weaponGlowMat);
  turret2.position.set(userLength * 0.34, userHeight * 0.12, -userDepth * 0.22);
  group.add(turret1, turret2);

  group.userData = group.userData || {};
  group.userData.spinRing = ring;
  group.userData.isProceduralEnemyGraphic = true;
  group.userData.proceduralEnemyKind = 'final_boss_titan';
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

export function createFinalBossTitan(api = {}) {
  const object = createFinalBossTitanMesh((api && api.config) || {}, api);
  const ring = object.userData.spinRing;
  function update(dt = 0, elapsed = 0) {
    if (ring) {
      ring.rotation.x = elapsed * 0.8;
      ring.rotation.y = elapsed * 1.1;
    }
  }
  function reset() {
    object.rotation.set(0, 0, 0);
    if (ring) ring.rotation.set(0, 0, 0);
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
  return createFinalBossTitan(api);
}
