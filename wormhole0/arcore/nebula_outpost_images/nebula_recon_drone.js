/**
 * Procedural Sci-Fi Enemy: Sector 6 Nebula Recon Drone (Stage 6 - Nebula Outpost)
 * Standalone procedural graphic module stored in mobile/desktop/vr/arcore nebula_outpost_images/.
 */
import * as THREE from 'three';

export const duration = 6.0;
export const preserveScale = true;

export const metadata = {
  id: 'stage_6_recon_drone',
  name: 'Sector 6 Recon Drone',
  stage: 6,
  stageSlug: 'nebula_outpost',
  classification: 'Nebula Scout Drone',
  dimensions: { width: 2.8, height: 2.8, depth: 2.8 },
  circumference: 8.8
};

export function createNebulaReconDroneMesh(config = {}, api = {}) {
  const T = (api && api.THREE) ? api.THREE : THREE;
  const rawColor = (config && (config.color_hex || config.color)) || '#00f0ff';
  const colorHex = parseInt(String(rawColor).replace('#', '0x'), 16) || 0x00f0ff;
  const weaponBoltColor = (config && (config.weapon_color || config.weaponColor)) || '#00f0ff';
  const weaponBoltHex = parseInt(String(weaponBoltColor).replace('#', '0x'), 16) || 0x00f0ff;

  const userScale = Math.max(0.05, Math.min(20.0, parseFloat(config && config.scale !== undefined && config.scale !== null ? config.scale : 1.0) || 1.0));
  const userLength = Math.max(0.2, Math.min(100.0, parseFloat(config && config.length !== undefined && config.length !== null ? config.length : 2.8) || 2.8));
  const userHeight = Math.max(0.2, Math.min(100.0, parseFloat(config && config.height !== undefined && config.height !== null ? config.height : 2.8) || 2.8));
  const userDepth = Math.max(0.2, Math.min(100.0, parseFloat(config && config.depth !== undefined && config.depth !== null ? config.depth : 2.8) || 2.8));
  const userCircumference = Math.max(0.5, Math.min(200.0, parseFloat(config && config.circumference !== undefined && config.circumference !== null ? config.circumference : 8.8) || 8.8));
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
  group.name = 'NebulaReconDrone_Enemy';
  group.add(new T.Mesh(new T.OctahedronGeometry(userRadius), hullMat));
  group.add(new T.Mesh(new T.SphereGeometry(Math.max(0.2, userRadius * 0.4), 12, 12), glowMat));
  const ring = new T.Mesh(new T.TorusGeometry(userRadius * 1.4, Math.max(0.03, userRadius * 0.06), 6, 24), glowMat);
  group.add(ring);
  const gunGeom = new T.CylinderGeometry(0.1, 0.15, Math.max(0.5, userDepth * 0.45), 6);
  gunGeom.rotateX(Math.PI / 2);
  const gun = new T.Mesh(gunGeom, weaponGlowMat);
  gun.position.set(0, 0, -userRadius - 0.2);
  group.add(gun);

  group.userData = group.userData || {};
  group.userData.spinRing = ring;
  group.userData.isProceduralEnemyGraphic = true;
  group.userData.proceduralEnemyKind = 'stage_6_recon_drone';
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

export function createNebulaReconDrone(api = {}) {
  const object = createNebulaReconDroneMesh((api && api.config) || {}, api);
  const ring = object.userData.spinRing;
  function update(dt = 0, elapsed = 0) {
    if (ring) { ring.rotation.x = elapsed * 1.2; ring.rotation.y = elapsed * 1.6; }
  }
  function reset() { if (ring) ring.rotation.set(0, 0, 0); }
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
  return createNebulaReconDrone(api);
}
