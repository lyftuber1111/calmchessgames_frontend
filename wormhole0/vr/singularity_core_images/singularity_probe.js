/**
 * Procedural Sci-Fi Enemy: Gravitational Singularity Probe (Stage 3 - Singularity Core)
 * Moved out of wormhole0.js into a standalone procedural graphic module.
 * Compatible with Wormhole XR Stage Object Pools and Three.js r160+ ES Modules.
 */
import * as THREE from 'three';

export const duration = 6.0;
export const preserveScale = true;

export const metadata = {
  id: 'singularity_probe',
  name: 'Gravitational Singularity Probe',
  stage: 3,
  stageSlug: 'singularity_core',
  classification: 'Spherical Stabilizer Probe',
  dimensions: { width: 3.2, height: 3.2, depth: 3.2 },
  circumference: 10.05
};

export function createSingularityProbeMesh(config = {}, api = {}) {
  const T = (api && api.THREE) ? api.THREE : THREE;
  const rawColor = (config && (config.color_hex || config.color)) || '#a855f7';
  const colorHex = parseInt(String(rawColor).replace('#', '0x'), 16) || 0xa855f7;
  const weaponBoltColor = (config && (config.weapon_color || config.weaponColor)) || '#ff2255';
  const weaponBoltHex = parseInt(String(weaponBoltColor).replace('#', '0x'), 16) || 0xff2255;

  const userScale = Math.max(0.05, Math.min(20.0, parseFloat(config && config.scale !== undefined && config.scale !== null ? config.scale : 1.0) || 1.0));
  const userLength = Math.max(0.2, Math.min(100.0, parseFloat(config && config.length !== undefined && config.length !== null ? config.length : 3.2) || 3.2));
  const userHeight = Math.max(0.2, Math.min(100.0, parseFloat(config && config.height !== undefined && config.height !== null ? config.height : 3.2) || 3.2));
  const userDepth = Math.max(0.2, Math.min(100.0, parseFloat(config && config.depth !== undefined && config.depth !== null ? config.depth : 3.2) || 3.2));
  const userCircumference = Math.max(0.5, Math.min(200.0, parseFloat(config && config.circumference !== undefined && config.circumference !== null ? config.circumference : 10.05) || 10.05));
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
  group.name = 'SingularityProbe_Enemy';

  const sphereGeom = new T.SphereGeometry(userRadius, 16, 16);
  const sphere = new T.Mesh(sphereGeom, hullMat);
  sphere.name = 'SingularityProbe_Sphere';
  group.add(sphere);

  const eyeGeom = new T.SphereGeometry(Math.max(0.2, userRadius * 0.5), 12, 12);
  const eye = new T.Mesh(eyeGeom, glowMat);
  eye.name = 'SingularityProbe_Eye';
  eye.position.set(0, 0, -userRadius * 0.75);
  group.add(eye);

  const ringGeom = new T.TorusGeometry(userRadius * 1.45, Math.max(0.04, userRadius * 0.07), 8, 24);
  const ring = new T.Mesh(ringGeom, glowMat);
  ring.name = 'SingularityProbe_StabilizerRing';
  group.add(ring);

  const probeEmitterGeom = new T.CylinderGeometry(0.08, 0.16, Math.max(0.6, userDepth * 0.55), 8);
  probeEmitterGeom.rotateX(Math.PI / 2);
  const probeEmitter = new T.Mesh(probeEmitterGeom, weaponGlowMat);
  probeEmitter.name = 'SingularityProbe_Emitter';
  probeEmitter.position.set(0, 0, -userRadius - userDepth * 0.25);
  group.add(probeEmitter);

  group.userData = group.userData || {};
  group.userData.spinRing = ring;
  group.userData.isProceduralEnemyGraphic = true;
  group.userData.proceduralEnemyKind = 'singularity_probe';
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

export function createSingularityProbe(api = {}) {
  const config = (api && api.config) ? api.config : {};
  const object = createSingularityProbeMesh(config, api);
  const ring = object.userData.spinRing;

  function update(dt = 0, elapsed = 0) {
    if (ring) {
      ring.rotation.x = elapsed * 1.5;
      ring.rotation.z = elapsed * 1.1;
    }
  }
  function reset() {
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
  return createSingularityProbe(api);
}
