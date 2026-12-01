/**
 * Procedural Sci-Fi Enemy: Quantum Omega Dreadnought (Stage 4 - Quantum Realm)
 * Moved out of wormhole0.js into a standalone procedural graphic module.
 * Stored in respective mobile, desktop, vr, arcore quantum_realm_images/ folders
 * and used directly to populate Stage 4's Quantum Realm enemy object pool.
 */
import * as THREE from 'three';

export const duration = 6.0;
export const preserveScale = true;

export const metadata = {
  id: 'quantum_dreadnought',
  name: 'Quantum Omega Dreadnought',
  stage: 4,
  stageSlug: 'quantum_realm',
  classification: 'Boss Capital Dreadnought',
  dimensions: { width: 7.0, height: 3.2, depth: 6.0 },
  circumference: 15.0
};

export function createQuantumDreadnoughtMesh(config = {}, api = {}) {
  const T = (api && api.THREE) ? api.THREE : THREE;
  const rawColor = (config && (config.color_hex || config.color)) || '#ef476f';
  const colorHex = parseInt(String(rawColor).replace('#', '0x'), 16) || 0xef476f;
  const weaponBoltColor = (config && (config.weapon_color || config.weaponColor)) || '#ef476f';
  const weaponBoltHex = parseInt(String(weaponBoltColor).replace('#', '0x'), 16) || 0xef476f;

  const userScale = Math.max(0.05, Math.min(20.0, parseFloat(config && config.scale !== undefined && config.scale !== null ? config.scale : 1.6) || 1.6));
  const userLength = Math.max(0.2, Math.min(100.0, parseFloat(config && config.length !== undefined && config.length !== null ? config.length : 7.0) || 7.0));
  const userHeight = Math.max(0.2, Math.min(100.0, parseFloat(config && config.height !== undefined && config.height !== null ? config.height : 3.2) || 3.2));
  const userDepth = Math.max(0.2, Math.min(100.0, parseFloat(config && config.depth !== undefined && config.depth !== null ? config.depth : 6.0) || 6.0));
  const userCircumference = Math.max(0.5, Math.min(200.0, parseFloat(config && config.circumference !== undefined && config.circumference !== null ? config.circumference : 15.0) || 15.0));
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
  group.name = 'QuantumDreadnought_Enemy';

  const citGeom = new T.DodecahedronGeometry(Math.max(0.7, userRadius));
  const citadel = new T.Mesh(citGeom, hullMat);
  citadel.name = 'QuantumDreadnought_Citadel';
  group.add(citadel);

  const wingGeom = new T.BoxGeometry(userLength, Math.max(0.08, userHeight * 0.12), Math.max(0.8, userDepth * 0.42));
  const wings = new T.Mesh(wingGeom, hullMat);
  wings.name = 'QuantumDreadnought_Wings';
  group.add(wings);

  const orbGeom = new T.SphereGeometry(Math.max(0.4, userRadius * 0.55), 16, 16);
  const orb = new T.Mesh(orbGeom, glowMat);
  orb.name = 'QuantumDreadnought_CoreOrb';
  group.add(orb);

  const turretGeom = new T.ConeGeometry(Math.max(0.15, userRadius * 0.18), Math.max(0.5, userDepth * 0.25), 6);
  turretGeom.rotateX(-Math.PI / 2);
  const turret1 = new T.Mesh(turretGeom, weaponGlowMat);
  turret1.name = 'QuantumDreadnought_TurretPort';
  turret1.position.set(-userLength * 0.32, userHeight * 0.12, -userDepth * 0.2);
  const turret2 = new T.Mesh(turretGeom, weaponGlowMat);
  turret2.name = 'QuantumDreadnought_TurretStarboard';
  turret2.position.set(userLength * 0.32, userHeight * 0.12, -userDepth * 0.2);
  group.add(turret1, turret2);

  group.scale.set(userScale, userScale, userScale);

  group.userData = group.userData || {};
  group.userData.isQuantumDreadnought = true;
  group.userData.isProceduralEnemyGraphic = true;
  group.userData.proceduralEnemyKind = 'dreadnought';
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

export function createQuantumDreadnought(api = {}) {
  const config = (api && api.config) ? api.config : {};
  const object = createQuantumDreadnoughtMesh(config, api);

  function update(dt = 0, elapsed = 0) {
    const orb = object.getObjectByName('QuantumDreadnought_CoreOrb');
    if (orb) {
      const pulse = 1.0 + 0.08 * Math.sin(elapsed * 4.0);
      orb.scale.setScalar(pulse);
    }
  }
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
  return createQuantumDreadnought(api);
}
