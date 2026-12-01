/**
 * Procedural Sci-Fi Enemy: Heavy Hexagonal Battlecruiser (Stage 2 - Event Horizon)
 * Moved out of wormhole0.js into a standalone procedural graphic module.
 * Compatible with Wormhole XR Stage Object Pools and Three.js r160+ ES Modules.
 */
import * as THREE from 'three';

export const duration = 6.0;
export const preserveScale = true;

export const metadata = {
  id: 'horizon_cruiser',
  name: 'Horizon Heavy Battlecruiser',
  stage: 2,
  stageSlug: 'event_horizon',
  classification: 'Heavy Hexagonal Battlecruiser',
  dimensions: { width: 4.8, height: 2.2, depth: 5.5 },
  circumference: 12.0
};

export function createHorizonCruiserMesh(config = {}, api = {}) {
  const T = (api && api.THREE) ? api.THREE : THREE;
  const rawColor = (config && (config.color_hex || config.color)) || '#ffd166';
  const colorHex = parseInt(String(rawColor).replace('#', '0x'), 16) || 0xffd166;
  const weaponBoltColor = (config && (config.weapon_color || config.weaponColor)) || '#ff0055';
  const weaponBoltHex = parseInt(String(weaponBoltColor).replace('#', '0x'), 16) || 0xff0055;

  const userScale = Math.max(0.05, Math.min(20.0, parseFloat(config && config.scale !== undefined && config.scale !== null ? config.scale : 1.0) || 1.0));
  const userLength = Math.max(0.2, Math.min(100.0, parseFloat(config && config.length !== undefined && config.length !== null ? config.length : 4.8) || 4.8));
  const userHeight = Math.max(0.2, Math.min(100.0, parseFloat(config && config.height !== undefined && config.height !== null ? config.height : 2.2) || 2.2));
  const userDepth = Math.max(0.2, Math.min(100.0, parseFloat(config && config.depth !== undefined && config.depth !== null ? config.depth : 5.5) || 5.5));
  const userCircumference = Math.max(0.5, Math.min(200.0, parseFloat(config && config.circumference !== undefined && config.circumference !== null ? config.circumference : 12.0) || 12.0));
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
  group.name = 'HorizonCruiser_Enemy';

  const hullGeom = new T.CylinderGeometry(Math.max(0.4, userRadius * 0.8), Math.max(0.6, userRadius * 1.15), userDepth, 6);
  hullGeom.rotateX(-Math.PI / 2);
  const hull = new T.Mesh(hullGeom, hullMat);
  hull.name = 'HorizonCruiser_Hull';
  group.add(hull);

  const bridgeGeom = new T.BoxGeometry(Math.max(0.4, userLength * 0.35), Math.max(0.3, userHeight * 0.4), Math.max(0.6, userDepth * 0.32));
  const bridge = new T.Mesh(bridgeGeom, hullMat);
  bridge.name = 'HorizonCruiser_Bridge';
  bridge.position.set(0, userHeight * 0.45, userDepth * 0.12);
  group.add(bridge);

  const coreGeom = new T.SphereGeometry(Math.max(0.3, userRadius * 0.5), 12, 12);
  const core = new T.Mesh(coreGeom, glowMat);
  core.name = 'HorizonCruiser_Core';
  group.add(core);

  const gunFrontGeom = new T.CylinderGeometry(0.18, 0.25, Math.max(0.8, userDepth * 0.4), 8);
  gunFrontGeom.rotateX(Math.PI / 2);
  const gunFront = new T.Mesh(gunFrontGeom, weaponGlowMat);
  gunFront.name = 'HorizonCruiser_BowCannon';
  gunFront.position.set(0, -userHeight * 0.2, -userDepth * 0.48);
  group.add(gunFront);

  group.userData = group.userData || {};
  group.userData.isProceduralEnemyGraphic = true;
  group.userData.proceduralEnemyKind = 'cruiser';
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

export function createHorizonCruiser(api = {}) {
  const config = (api && api.config) ? api.config : {};
  const object = createHorizonCruiserMesh(config, api);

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
  return createHorizonCruiser(api);
}
