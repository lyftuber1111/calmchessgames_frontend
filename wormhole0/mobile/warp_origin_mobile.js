import * as THREE from 'three';
import { createSunGraphic, installStageSun, enhanceEnemySunlightReflectance } from '../js/sun_0.js';
import { createWormholeGraphic, installStageWormhole } from '../js/wormhole_graphic_0.js';
import {
  DESTRUCT_DECAL_NAME as STAGE_DESTRUCT_DECAL_NAME,
  DECIMATE_DECAL_NAME as STAGE_SHIELD_DECIMATE_DECAL_NAME,
  getOrCreateSceneDecalPoolsManager
} from '../js/enemy_decal_pools_0.js';
import { syncEnemyShieldDecals } from '../js/enemy_shield_decals_0.js';
import {
  disableEnemySmoothMotion,
  isEnemySmoothMotionActive,
  dampValue,
  beginEnemySmoothFrame,
  dampEnemyScale,
  updateSmoothJukeVelocity,
  updateSmoothLaserDodge,
  applySmoothProximityAvoidance,
  enforceSmoothRadialBounds,
  finalizeSmoothEnemyOrientation
} from '../js/enemy_smooth_motion_0.js';
import {
  createStagePool,
  WarpOriginObjectPool,
  WarpOriginProceduralEnemyPool,
  DronePhaseInterceptorProceduralEnemyPool,
  PhaseInterceptorProceduralEnemyPool,
  ReconDroneProceduralEnemyPool,
  createProceduralEnemyPool,
  createDronePhaseInterceptorProceduralEnemyPool,
  createPhaseInterceptorProceduralEnemyPool,
  createReconDroneProceduralEnemyPool,
  createProceduralEnemyPools,
  INTERCEPTOR_PROCEDURAL_ENEMY_POOL_NAME,
  RECON_DRONE_PROCEDURAL_ENEMY_POOL_NAME,
  PROCEDURAL_ENEMY_POOL_NAMES,
  WARP_ORIGIN_ENEMY_SCALE_INCREMENT,
  PHASE_INTERCEPTOR_ENEMY_SCALE,
  RECON_DRONE_ENEMY_SCALE,
  WARP_ORIGIN_ENEMY_SCALE,
  resolveWarpOriginEnemyKind,
  MeshPool,
  StageObjectPool,
  loadCockpitCracksGlbAsset,
  loadCockpitCracksAsset,
  COCKPIT_CRACKS_GLB_URL,
  STAGE_COCKPIT_CRACKS_ASSET_URL,
  STAGE_COCKPIT_CRACKS_ASSET_TYPE
} from './warp_origin_pool.js?v=20261207_destruct_pool_v2';
import {
  createDronePhaseInterceptor3,
  createDronePhaseInterceptor3Mesh,
  weaponDecalName as INTERCEPTOR_LOCAL_WEAPON_DECAL_NAME,
  metadata as INTERCEPTOR_METADATA
} from './warp_origin_images/drone_phase_interceptor_3.js?v=20261207_destruct_pool_v2';
import {
  createReconDrone,
  createReconDroneMesh,
  weaponDecalNames as RECON_LOCAL_WEAPON_DECAL_NAMES,
  metadata as RECON_DRONE_METADATA
} from './warp_origin_images/recon_drone_2.8m.js?v=20261207_destruct_pool_v2';

export const INTERCEPTOR_WEAPON_DECAL_NAME = INTERCEPTOR_LOCAL_WEAPON_DECAL_NAME || 'Decal_LaserBurn_Tip_Laser_Weapon';
export const INTERCEPTOR_WEAPON_FIRE_DURATION_MS = 1000;

export const RECON_DRONE_PORT_WEAPON_DECAL_NAME =
  (Array.isArray(RECON_LOCAL_WEAPON_DECAL_NAMES) && RECON_LOCAL_WEAPON_DECAL_NAMES[0])
  || 'Decal_MissileStrike_Port_Weapon';
export const RECON_DRONE_STARBOARD_WEAPON_DECAL_NAME =
  (Array.isArray(RECON_LOCAL_WEAPON_DECAL_NAMES) && RECON_LOCAL_WEAPON_DECAL_NAMES[1])
  || 'Decal_MissileStrike_Starboard_Weapon';
export const RECON_DRONE_WEAPON_DECAL_NAMES = [
  RECON_DRONE_PORT_WEAPON_DECAL_NAME,
  RECON_DRONE_STARBOARD_WEAPON_DECAL_NAME
];
export const RECON_DRONE_WEAPON_FIRE_DURATION_MS = 2000;
export const RECON_DRONE_MISSILE_DAMAGE = 0.245;
export const PHASE_INTERCEPTOR_LASER_DAMAGE = 0.98;
export const RECON_DRONE_MISSILE_SALVO_INTERVAL_SEC = 1.0;

export function getInterceptorWeaponDecal(enemyOrMesh) {
  const mesh = (enemyOrMesh && enemyOrMesh.mesh) ? enemyOrMesh.mesh : enemyOrMesh;
  if (!mesh) return null;

  if (mesh.userData && mesh.userData.weaponDecalMesh) {
    return mesh.userData.weaponDecalMesh;
  }
  if (mesh.userData && mesh.userData.dronePhaseInterceptor3) {
    const dpi = mesh.userData.dronePhaseInterceptor3;
    if (dpi.weaponDecalMesh) return dpi.weaponDecalMesh;
    if (dpi.object && dpi.object.userData && dpi.object.userData.weaponDecalMesh) {
      return dpi.object.userData.weaponDecalMesh;
    }
  }
  if (typeof mesh.getObjectByName === 'function') {
    const found = mesh.getObjectByName(INTERCEPTOR_WEAPON_DECAL_NAME);
    if (found) {
      if (mesh.userData) mesh.userData.weaponDecalMesh = found;
      return found;
    }
  }
  return null;
}

export function setInterceptorWeaponDecalEnabled(enemyOrMesh, enabled) {
  const decalMesh = getInterceptorWeaponDecal(enemyOrMesh);
  if (!decalMesh) return false;
  decalMesh.visible = Boolean(enabled);
  return true;
}

export function getReconDroneWeaponDecals(enemyOrMesh) {
  const mesh = (enemyOrMesh && enemyOrMesh.mesh) ? enemyOrMesh.mesh : enemyOrMesh;
  if (!mesh) return { port: null, starboard: null };

  if (mesh.userData && mesh.userData.reconWeaponDecals) {
    const cached = mesh.userData.reconWeaponDecals;
    if (cached.port || cached.starboard) return cached;
  }

  let port = null;
  let starboard = null;
  if (typeof mesh.getObjectByName === 'function') {
    port = mesh.getObjectByName(RECON_DRONE_PORT_WEAPON_DECAL_NAME) || null;
    starboard = mesh.getObjectByName(RECON_DRONE_STARBOARD_WEAPON_DECAL_NAME) || null;
  }
  if ((!port || !starboard) && mesh.userData && mesh.userData.reconDrone && mesh.userData.reconDrone.object) {
    const rdObj = mesh.userData.reconDrone.object;
    const dec = rdObj.userData && rdObj.userData.decals;
    if (dec) {
      if (!port && dec.portWeapon) port = dec.portWeapon;
      if (!starboard && dec.starboardWeapon) starboard = dec.starboardWeapon;
    }
  }

  const resolved = { port, starboard };
  if (mesh.userData && (port || starboard)) {
    mesh.userData.reconWeaponDecals = resolved;
  }
  return resolved;
}

export function setReconDroneWeaponDecalEnabled(enemyOrMesh, mount, enabled) {
  const decals = getReconDroneWeaponDecals(enemyOrMesh);
  const flag = Boolean(enabled);
  let changed = false;

  if ((mount === 'port' || mount === 'both') && decals.port) {
    decals.port.visible = flag;
    changed = true;
  }
  if ((mount === 'starboard' || mount === 'both') && decals.starboard) {
    decals.starboard.visible = flag;
    changed = true;
  }
  return changed;
}

export function resetWarpOriginEnemyWeaponDecals(enemyOrMesh) {
  const mesh = (enemyOrMesh && enemyOrMesh.mesh) ? enemyOrMesh.mesh : enemyOrMesh;
  if (!mesh) return;

  const kind = resolveWarpOriginEnemyKind(enemyOrMesh);
  if (kind === 'drone_phase_interceptor_3') {
    setInterceptorWeaponDecalEnabled(mesh, false);
  } else {
    setReconDroneWeaponDecalEnabled(mesh, 'both', false);
  }

  const ud = mesh.userData;
  if (ud) {
    ud._tipLaserFiring = false;
    ud._tipLaserFireRemaining = 0;
    ud._tipLaserFireEndTime = 0;
    ud._portMissileFiring = false;
    ud._portMissileFireRemaining = 0;
    ud._portMissileFireEndTime = 0;
    ud._portSecondSalvoPending = false;
    ud._starboardMissileFiring = false;
    ud._starboardMissileFireRemaining = 0;
    ud._starboardMissileFireEndTime = 0;
    ud._starboardSecondSalvoPending = false;
  }
}

export function createWarpOriginEnemyMesh(config = {}, factories = {}, sharedTexMap = null) {
  const kind = resolveWarpOriginEnemyKind(config);
  if (kind === 'drone_phase_interceptor_3') {
    const fn = (factories && typeof factories.createDronePhaseInterceptor3 === 'function')
      ? factories.createDronePhaseInterceptor3
      : createDronePhaseInterceptor3;
    return createDronePhaseInterceptor3Mesh(config, fn, sharedTexMap);
  }
  const fn = (factories && typeof factories.createReconDrone === 'function')
    ? factories.createReconDrone
    : createReconDrone;
  return createReconDroneMesh(config, fn, sharedTexMap);
}

export {
  createStagePool,
  WarpOriginObjectPool,
  WarpOriginProceduralEnemyPool,
  DronePhaseInterceptorProceduralEnemyPool,
  PhaseInterceptorProceduralEnemyPool,
  ReconDroneProceduralEnemyPool,
  createProceduralEnemyPool,
  createDronePhaseInterceptorProceduralEnemyPool,
  createPhaseInterceptorProceduralEnemyPool,
  createReconDroneProceduralEnemyPool,
  createProceduralEnemyPools,
  INTERCEPTOR_PROCEDURAL_ENEMY_POOL_NAME,
  RECON_DRONE_PROCEDURAL_ENEMY_POOL_NAME,
  PROCEDURAL_ENEMY_POOL_NAMES,
  WARP_ORIGIN_ENEMY_SCALE_INCREMENT,
  PHASE_INTERCEPTOR_ENEMY_SCALE,
  RECON_DRONE_ENEMY_SCALE,
  WARP_ORIGIN_ENEMY_SCALE,
  resolveWarpOriginEnemyKind,
  createDronePhaseInterceptor3Mesh,
  createReconDroneMesh
};

export function createPhaseInterceptorEnemyMesh(config = {}, sharedTexMap = null) {
  return createDronePhaseInterceptor3Mesh(config, createDronePhaseInterceptor3, sharedTexMap);
}

export const createPhaseInterceptorMesh = createPhaseInterceptorEnemyMesh;

export function createReconDroneEnemyMesh(config = {}, sharedTexMap = null) {
  return createReconDroneMesh(config, createReconDrone, sharedTexMap);
}

export function createEnemyMesh(config = {}, sharedTexMap = null) {
  return createWarpOriginEnemyMesh(
    config,
    {
      createDronePhaseInterceptor3,
      createReconDrone
    },
    sharedTexMap
  );
}

/**
 * Wormhole XR - Stage 1: Warp Origin [Mobile Profile]
 * Auto-generated by Calm Chess Games Game Manager Provisioner.
 * Calm Chess Games / Wormhole XR (c) 2026. All Rights Reserved.
 */

export const stageConfig = {
  meta: {
    level: 1,
    name: "Warp Origin",
    slug: "warp_origin",
    theme: "Warp Cyan Corridor",
    device: 'mobile',
    xrMode: 'mobile-xr',
    description: "Initial entry vector into unstable hyperspace corridor. Easy 10-wave introductory sector.",
    parScore: 4500,
    requiredKills: 20,
    warpTargetDistance: 65000,
    requiredWaves: 10,
    totalWaves: 10,
    waveIntervalSeconds: 4,
    missionObjectives: "Easy Entry Mission: Survive all 10 enemy waves, destroy 20 hostile drones/interceptors, and fly within < 65,000 KM of the cyan singularity core to unlock the warp jump gate.",
    eventsWithin: "Sub-space Entry, Nav-Beacon Calibration, Asteroid Debris Belt, Anomaly Alpha Spike, Plasma Surge Alert",
    endLevelEvent: "Warp Horizon Jump Gate Initialized",
    cockpitOverlayAsset: "scene_images/screen_decals_spider_web_overlay_4.glb",
    cockpitOverlayObject: "scene_images/screen_decals_spider_web_overlay_4.glb"
  },
  stage_level: 1,
  stage_name: "Warp Origin",
  stage_slug: "warp_origin",
  environment_theme: "Warp Cyan Corridor",
  device: 'mobile',
  xr_mode: 'mobile-xr',
  mobileDamageReduced: true,
  cockpit_overlay_object: {
    model_3d_url: "scene_images/screen_decals_spider_web_overlay_4.glb",
    model_url: "scene_images/screen_decals_spider_web_overlay_4.glb",
    asset_type: "3d_model"
  },
  cockpit_overlay_asset: "scene_images/screen_decals_spider_web_overlay_4.glb",
  cockpit_overlay: {
    model_3d_url: "scene_images/screen_decals_spider_web_overlay_4.glb",
    model_url: "scene_images/screen_decals_spider_web_overlay_4.glb",
    asset_type: "3d_model"
  },
  events_within_level: "Sub-space Entry, Nav-Beacon Calibration, Asteroid Debris Belt, Anomaly Alpha Spike, Plasma Surge Alert",
  end_level_event: "Warp Horizon Jump Gate Initialized",
  mission_objectives: "Easy Entry Mission: Survive all 10 enemy waves, destroy 20 hostile drones/interceptors, and fly within < 65,000 KM of the cyan singularity core to unlock the warp jump gate.",
  required_enemy_kills: 20,
  warp_target_distance: 65000,
  required_waves: 10,
  description: "Initial entry vector into unstable hyperspace corridor. Easy 10-wave introductory sector.",
  par_score: 4500,
  waves: [
      {
          "wave_number": 1,
          "enemy_count": 3,
          "interval_seconds": 0,
          "delay_ms": 0,
          "spawn_side": "front",
          "spawnSide": "front",
          "spawnBehindPlayer": false,
          "enemy_shield_hits": 0,
          "enemy_hits_to_destroy": 1,
          "description": "Wave 1/10: Randomized 1-5 Enemies (0s | Shield 0 | 1 Hit)"
      },
      {
          "wave_number": 2,
          "enemy_count": 3,
          "interval_seconds": 4,
          "delay_ms": 4000,
          "spawn_side": "front",
          "spawnSide": "front",
          "spawnBehindPlayer": false,
          "enemy_shield_hits": 0,
          "enemy_hits_to_destroy": 1,
          "description": "Wave 2/10: Randomized 1-5 Enemies (2-6s | Shield 0 | 1 Hit)"
      },
      {
          "wave_number": 3,
          "enemy_count": 3,
          "interval_seconds": 4,
          "delay_ms": 8000,
          "spawn_side": "front",
          "spawnSide": "front",
          "spawnBehindPlayer": false,
          "enemy_shield_hits": 0,
          "enemy_hits_to_destroy": 1,
          "description": "Wave 3/10: Randomized 1-5 Enemies (2-6s | Shield 0 | 1 Hit)"
      },
      {
          "wave_number": 4,
          "enemy_count": 3,
          "interval_seconds": 4,
          "delay_ms": 12000,
          "spawn_side": "front",
          "spawnSide": "front",
          "spawnBehindPlayer": false,
          "enemy_shield_hits": 0,
          "enemy_hits_to_destroy": 1,
          "description": "Wave 4/10: Randomized 1-5 Enemies (2-6s | Shield 0 | 1 Hit)"
      },
      {
          "wave_number": 5,
          "enemy_count": 3,
          "interval_seconds": 4,
          "delay_ms": 16000,
          "spawn_side": "front",
          "spawnSide": "front",
          "spawnBehindPlayer": false,
          "enemy_shield_hits": 0,
          "enemy_hits_to_destroy": 1,
          "description": "Wave 5/10: Randomized 1-5 Enemies (2-6s | Shield 0 | 1 Hit)"
      },
      {
          "wave_number": 6,
          "enemy_count": 3,
          "interval_seconds": 4,
          "delay_ms": 20000,
          "spawn_side": "front",
          "spawnSide": "front",
          "spawnBehindPlayer": false,
          "enemy_shield_hits": 0,
          "enemy_hits_to_destroy": 1,
          "description": "Wave 6/10: Randomized 1-5 Enemies (2-6s | Shield 0 | 1 Hit)"
      },
      {
          "wave_number": 7,
          "enemy_count": 3,
          "interval_seconds": 4,
          "delay_ms": 24000,
          "spawn_side": "front",
          "spawnSide": "front",
          "spawnBehindPlayer": false,
          "enemy_shield_hits": 0,
          "enemy_hits_to_destroy": 1,
          "description": "Wave 7/10: Randomized 1-5 Enemies (2-6s | Shield 0 | 1 Hit)"
      },
      {
          "wave_number": 8,
          "enemy_count": 3,
          "interval_seconds": 4,
          "delay_ms": 28000,
          "spawn_side": "front",
          "spawnSide": "front",
          "spawnBehindPlayer": false,
          "enemy_shield_hits": 0,
          "enemy_hits_to_destroy": 1,
          "description": "Wave 8/10: Randomized 1-5 Enemies (2-6s | Shield 0 | 1 Hit)"
      },
      {
          "wave_number": 9,
          "enemy_count": 3,
          "interval_seconds": 4,
          "delay_ms": 32000,
          "spawn_side": "front",
          "spawnSide": "front",
          "spawnBehindPlayer": false,
          "enemy_shield_hits": 0,
          "enemy_hits_to_destroy": 1,
          "description": "Wave 9/10: Randomized 1-5 Enemies (2-6s | Shield 0 | 1 Hit)"
      },
      {
          "wave_number": 10,
          "enemy_count": 10,
          "interval_seconds": 4,
          "delay_ms": 36000,
          "spawn_side": "front",
          "spawnSide": "front",
          "spawnBehindPlayer": false,
          "enemy_shield_hits": 0,
          "enemy_hits_to_destroy": 1,
          "description": "Wave 10/10: Final Wave 10 Enemies (2-6s | Shield 0 | 1 Hit)"
      }
  ],
  total_waves: 10,
  wave_interval_seconds: 4,
  visual: {
    themeName: "Warp Cyan Corridor",
    colors: {
      primary: "#00f0ff",
      glow: "rgba(0, 240, 255, 0.45)",
      panelBg: "rgba(2, 14, 26, 0.88)",
      panelBorder: "rgba(0, 240, 255, 0.40)"
    },
    shaderUniforms: {
      uColorEdge: new THREE.Color("#003366"),
      uColorCore: new THREE.Color("#00f0ff"),
      uColorHot: new THREE.Color("#d6ffff"),
      uHaloColor: new THREE.Color("#00f0ff")
    },
    lighting: {
      ambient: new THREE.Color("#002233").getHex(),
      center: new THREE.Color("#00f0ff").getHex()
    },
    particles: {
    "count": 4500,
    "starCount": 1200,
    "dustCount": 300,
    "speed": 0.85
},
    flight: {
    "speed": 42,
    "boostMultiplier": 2.2,
    "pitchSpeed": 0.0022,
    "yawSpeed": 0.0022
},
    environmentParams: {
    "envCategory": "wormhole_singularity",
    "model3dType": "procedural_wormhole",
    "imageAssetType": "corona_sprite",
    "scale": 1,
    "eventHorizonRadius": 7.5,
    "accretionDiskRadius": 38,
    "length": 300,
    "height": 80,
    "depth": 300,
    "circumference": 47.12,
    "rotationSpeed": 0.65,
    "distortionIntensity": 1,
    "imageAssetUrl": "desktop/warp_origin_images/singularity_corona.png",
    "model3dUrl": "",
    "quickEffectPrimary": "plasma_aura",
    "quickEffectSecondary": "sparks_burst",
    "quickEffectColor": "#00f0ff",
    "quickEffectIntensity": 1,
    "quickEffectSpeed": 1
}
  },
  weapons: {
    "initial": {
        "id": "blue_laser",
        "name": "Blue Laser",
        "icon": "🔵",
        "color": "#00d4ff",
        "damage": 3,
        "bullet_speed": 700,
        "energy_drain_pct": 5,
        "can_overheat": 1,
        "cooldown_seconds": 10,
        "acquire_event": "default_start",
        "description": "High-impact coherent photon beam with deep penetration.",
        "scale": 1,
        "scale_x": 1,
        "scale_y": 1,
        "scale_z": 1,
        "size_x": 1,
        "size_y": 1,
        "size_z": 1,
        "dimensions": {
            "x": 1,
            "y": 1,
            "z": 1
        },
        "special_fx": "cockpit_overlay_decals",
        "special_fx_file": "scene_images/screen_decals_spider_web_overlay_4.glb",
        "special_fx_type": "overlay"
    },
    "acquirable": [
        {
            "id": "blue_laser",
            "name": "Blue Laser",
            "icon": "🔵",
            "color": "#00d4ff",
            "damage": 3,
            "bullet_speed": 700,
            "energy_drain_pct": 5,
            "can_overheat": 1,
            "cooldown_seconds": 10,
            "acquire_event": "default_start",
            "description": "High-impact coherent photon beam with deep penetration.",
            "scale": 1,
            "scale_x": 1,
            "scale_y": 1,
            "scale_z": 1,
            "size_x": 1,
            "size_y": 1,
            "size_z": 1,
            "dimensions": {
                "x": 1,
                "y": 1,
                "z": 1
            },
            "special_fx": "cockpit_overlay_decals",
            "special_fx_file": "scene_images/screen_decals_spider_web_overlay_4.glb",
            "special_fx_type": "overlay"
        },
        {
            "id": "red_laser",
            "name": "Red Laser",
            "icon": "🔴",
            "color": "#ff2244",
            "damage": 2,
            "bullet_speed": 550,
            "energy_drain_pct": 1,
            "can_overheat": 1,
            "cooldown_seconds": 5,
            "acquire_event": "default_start",
            "description": "Standard high-cadence plasma emitter with twin focus beams.",
            "scale": 1,
            "scale_x": 1,
            "scale_y": 1,
            "scale_z": 1,
            "size_x": 1,
            "size_y": 1,
            "size_z": 1,
            "dimensions": {
                "x": 1,
                "y": 1,
                "z": 1
            },
            "special_fx": "cockpit_overlay_decals",
            "special_fx_file": "scene_images/screen_decals_spider_web_overlay_4.glb",
            "special_fx_type": "overlay"
        }
    ]
},
  createEnemyMeshFn: createEnemyMesh,
  createProceduralEnemyMeshFn: createEnemyMesh,
  createInterceptorEnemyMeshFn: createPhaseInterceptorEnemyMesh,
  createReconDroneEnemyMeshFn: createReconDroneEnemyMesh,
  onEnemyCreate: resetWarpOriginEnemyWeaponDecals,
  onEnemySpawn: resetWarpOriginEnemyWeaponDecals,
  onEnemyDespawn: resetWarpOriginEnemyWeaponDecals,
  onCockpitOverlayLoaded: (root) => setupCockpitCracksHierarchy(root, false),
  proceduralEnemyPoolConfig: {
    separatePool: true,
    separatePerEnemyType: true,
    pools: {
      drone_phase_interceptor_3: {
        poolName: INTERCEPTOR_PROCEDURAL_ENEMY_POOL_NAME,
        enemyKey: 'drone_phase_interceptor_3',
        enemyId: 'phase_interceptor',
        initialSize: 12,
        maxSize: 20
      },
      'recon_drone_2.8m': {
        poolName: RECON_DRONE_PROCEDURAL_ENEMY_POOL_NAME,
        enemyKey: 'recon_drone_2.8m',
        enemyId: 'void_recon_drone',
        initialSize: 12,
        maxSize: 20
      }
    }
  },
  enemies: [
    {
        "id": "phase_interceptor",
        "enemy_id": "phase_interceptor",
        "name": "Phase Interceptor (Mk.III)",
        "enemy_name": "Phase Interceptor (Mk.III)",
        "device_type": "mobile",
        "enemy_class": "Fast Interceptor",
        "icon": "🚀",
        "model_3d_type": "drone_phase_interceptor_3",
        "model_3d_url": "",
        "procedural_model_url": "mobile/warp_origin_images/drone_phase_interceptor_3.js",
        "scale": 1.25,
        "length": 2.11,
        "height": 0.98,
        "depth": 2.63,
        "circumference": 6.63,
        "color": "#38bdf8",
        "hits": 1,
        "hits_to_destroy": 1,
        "armor": 1,
        "armor_strength": 1,
        "has_force_field": 0,
        "shield": 0,
        "speed": 220,
        "mobileDamageReduced": true,
        "attack_damage": PHASE_INTERCEPTOR_LASER_DAMAGE,
        "weapon_name": "Tip Laser Disruptor",
        "weapon_damage": PHASE_INTERCEPTOR_LASER_DAMAGE,
        "weapon_speed": 550,
        "weapon_color": "#ff1a2b",
        "weapon_decal_name": INTERCEPTOR_LOCAL_WEAPON_DECAL_NAME || INTERCEPTOR_WEAPON_DECAL_NAME,
        "weapon_fire_duration_ms": INTERCEPTOR_WEAPON_FIRE_DURATION_MS,
        "weapon_fire_duration_seconds": 1.0,
        "weapon_scale": 1,
        "weapon_scale_x": 1,
        "weapon_scale_y": 1,
        "weapon_scale_z": 1,
        "weapon_size_x": 1,
        "weapon_size_y": 1,
        "weapon_size_z": 1,
        "weapon_dimensions": {
            "x": 1,
            "y": 1,
            "z": 1
        },
        "weapon_special_fx": "cockpit_overlay_decals",
        "weapon_special_fx_file": "scene_images/screen_decals_spider_web_overlay_4.glb",
        "weapon_special_fx_type": "overlay",
        "fire_rate": 3,
        "fire_rate_seconds": 3,
        "fire_rate_ms": 3000,
        "fire_rate_times_per_sec": 0.333,
        "weapons": [
            {
                "id": "ew_phase_interceptor_0",
                "name": "Tip Laser Disruptor",
                "type": "beam",
                "mount": "center",
                "model_url": "",
                "model_type": "decal_tip_laser_weapon",
                "weapon_decal_name": INTERCEPTOR_LOCAL_WEAPON_DECAL_NAME || INTERCEPTOR_WEAPON_DECAL_NAME,
                "fire_duration_ms": INTERCEPTOR_WEAPON_FIRE_DURATION_MS,
                "fire_duration_seconds": 1.0,
                "fire_point_x": 0,
                "fire_point_y": 0,
                "fire_point_z": 1.315,
                "scale": 1,
                "scale_x": 1,
                "scale_y": 1,
                "scale_z": 1,
                "size_x": 1,
                "size_y": 1,
                "size_z": 1,
                "dimensions": {
                    "x": 1,
                    "y": 1,
                    "z": 1
                },
                "fire_rate_times_per_sec": 0.333,
                "fire_interval_ms": 3000,
                "fire_rate_seconds": 3,
                "damage": PHASE_INTERCEPTOR_LASER_DAMAGE,
                "speed": 550,
                "color": "#ff1a2b",
                "special_fx": "cockpit_overlay_decals",
                "special_fx_file": "scene_images/screen_decals_spider_web_overlay_4.glb",
                "special_fx_type": "overlay",
                "is_enabled": 1
            }
        ],
        "score": 250,
        "score_value": 250,
        "threat": "Medium",
        "threat_level": "Medium",
        "piercing": "red_laser",
        "piercing_weapon_id": "red_laser",
        "pool_size": 12,
        "quick_effect_primary": "engine_ion_thrust",
        "quick_effect_secondary": "plasma_aura",
        "quick_effect_color": "#38bdf8",
        "quick_effect_intensity": 1,
        "quick_effect_speed": 1,
        "destruction_particle_type": "destruct_decal",
        "destruction_decal": "destruct",
        "shield_decimate_decal": "decimate_decal",
        "destruction_particle_url": "",
        "destruction_particle_count": 45,
        "destruction_particle_color": "#38bdf8",
        "destruction_particle_scale": 1
    },
    {
        "id": "void_recon_drone",
        "enemy_id": "void_recon_drone",
        "name": "Void Recon Drone (2.8m)",
        "enemy_name": "Void Recon Drone (2.8m)",
        "device_type": "mobile",
        "enemy_class": "Scout Drone",
        "icon": "🛸",
        "model_3d_type": "recon_drone_2.8m",
        "model_3d_url": "",
        "procedural_model_url": "mobile/warp_origin_images/recon_drone_2.8m.js",
        "scale": 1.25,
        "length": 2.8,
        "height": 2.8,
        "depth": 2.8,
        "circumference": 8.8,
        "color": "#ef476f",
        "hits": 1,
        "hits_to_destroy": 1,
        "armor": 1,
        "armor_strength": 1,
        "has_force_field": 0,
        "shield": 0,
        "speed": 220,
        "mobileDamageReduced": true,
        "attack_damage": RECON_DRONE_MISSILE_DAMAGE,
        "weapon_name": "Twin Strike Missiles",
        "weapon_damage": RECON_DRONE_MISSILE_DAMAGE,
        "weapon_speed": 450,
        "weapon_color": "#ff1e2d",
        "weapon_decal_names": [...(Array.isArray(RECON_LOCAL_WEAPON_DECAL_NAMES) && RECON_LOCAL_WEAPON_DECAL_NAMES.length >= 2 ? RECON_LOCAL_WEAPON_DECAL_NAMES : RECON_DRONE_WEAPON_DECAL_NAMES)],
        "weapon_fire_duration_ms": RECON_DRONE_WEAPON_FIRE_DURATION_MS,
        "weapon_fire_duration_seconds": 2.0,
        "weapon_scale": 1,
        "weapon_scale_x": 1,
        "weapon_scale_y": 1,
        "weapon_scale_z": 1,
        "weapon_size_x": 1,
        "weapon_size_y": 1,
        "weapon_size_z": 1,
        "weapon_dimensions": {
            "x": 1,
            "y": 1,
            "z": 1
        },
        "weapon_special_fx": "cockpit_overlay_decals",
        "weapon_special_fx_file": "scene_images/screen_decals_spider_web_overlay_4.glb",
        "weapon_special_fx_type": "overlay",
        "fire_rate": 3,
        "fire_rate_seconds": 3,
        "fire_rate_ms": 3000,
        "fire_rate_times_per_sec": 0.333,
        "weapons": [
            {
                "id": "ew_void_recon_drone_0",
                "name": "Twin Strike Missiles",
                "type": "missile",
                "mount": "dual_forward",
                "model_url": "",
                "model_type": "decal_twin_missile_weapon",
                "weapon_decal_names": [...(Array.isArray(RECON_LOCAL_WEAPON_DECAL_NAMES) && RECON_LOCAL_WEAPON_DECAL_NAMES.length >= 2 ? RECON_LOCAL_WEAPON_DECAL_NAMES : RECON_DRONE_WEAPON_DECAL_NAMES)],
                "fire_duration_ms": RECON_DRONE_WEAPON_FIRE_DURATION_MS,
                "fire_duration_seconds": 2.0,
                "fire_point_x": 0,
                "fire_point_y": -0.08,
                "fire_point_z": 1.4,
                "scale": 1,
                "scale_x": 1,
                "scale_y": 1,
                "scale_z": 1,
                "size_x": 1,
                "size_y": 1,
                "size_z": 1,
                "dimensions": {
                    "x": 1,
                    "y": 1,
                    "z": 1
                },
                "fire_rate_times_per_sec": 0.333,
                "fire_interval_ms": 3000,
                "fire_rate_seconds": 3,
                "damage": RECON_DRONE_MISSILE_DAMAGE,
                "speed": 450,
                "color": "#ff1e2d",
                "special_fx": "cockpit_overlay_decals",
                "special_fx_file": "scene_images/screen_decals_spider_web_overlay_4.glb",
                "special_fx_type": "overlay",
                "is_enabled": 1
            }
        ],
        "score": 100,
        "score_value": 100,
        "threat": "Low",
        "threat_level": "Low",
        "piercing": "any",
        "piercing_weapon_id": "any",
        "pool_size": 12,
        "quick_effect_primary": "none",
        "quick_effect_secondary": "none",
        "quick_effect_color": "#00f0ff",
        "quick_effect_intensity": 1,
        "quick_effect_speed": 1,
        "destruction_particle_type": "destruct_decal",
        "destruction_decal": "destruct",
        "shield_decimate_decal": "decimate_decal",
        "destruction_particle_url": "",
        "destruction_particle_count": 40,
        "destruction_particle_color": "#ef476f",
        "destruction_particle_scale": 1
    }
],
  powerups: [
    {
        "id": 1,
        "powerup_id": "health_pack_s1",
        "powerup_name": "Sub-Space Nanite Repair Kit",
        "powerup_type": "health",
        "restore_both": 0,
        "icon": "💖",
        "model_3d_type": "capsule",
        "model_3d_url": "",
        "color_hex": "#00ff88",
        "scale": 1.5,
        "length": 2.5,
        "height": 2.5,
        "depth": 2.5,
        "circumference": 6,
        "stage_level": 1,
        "device_type": "all",
        "trigger_events": "Asteroid Debris Belt, Anomaly Alpha Spike",
        "drop_on_enemy_kill": 1,
        "drop_chance_pct": 10,
        "enemy_id": "void_recon_drone",
        "boost_percentage": 25,
        "description": "Rapid nano-repair canister synthesized during debris fields and scout incursions. Restores 25% hull integrity.",
        "is_enabled": 1
    },
    {
        "id": 2,
        "powerup_id": "shield_cell_s1",
        "powerup_name": "Deflector Shield Overcharger",
        "powerup_type": "shield",
        "restore_both": 0,
        "icon": "🛡️",
        "model_3d_type": "octahedron",
        "model_3d_url": "",
        "color_hex": "#00f0ff",
        "scale": 1.5,
        "length": 2.5,
        "height": 2.5,
        "depth": 2.5,
        "circumference": 6,
        "stage_level": 1,
        "device_type": "all",
        "trigger_events": "Nav-Beacon Calibration, Plasma Surge Alert",
        "drop_on_enemy_kill": 1,
        "drop_chance_pct": 10,
        "enemy_id": "all",
        "boost_percentage": 30,
        "description": "High-frequency deflector charge harmonic. Overcharges magnetic shield buffer by +30%.",
        "is_enabled": 1
    }
],
  environment: {
    "id": 5,
    "env_id": "warp_singularity_s1",
    "env_name": "Warp Cyan Singularity & Inflow Vortex",
    "env_category": "wormhole_singularity",
    "stage_level": 1,
    "device_type": "all",
    "model_3d_type": "procedural_wormhole",
    "model_3d_url": "",
    "image_asset_url": "desktop/warp_origin_images/singularity_corona.png",
    "image_asset_type": "corona_sprite",
    "scale": "1.00",
    "event_horizon_radius": "7.50",
    "accretion_disk_radius": "38.00",
    "length": "300.00",
    "height": "80.00",
    "depth": "300.00",
    "circumference": "47.12",
    "color_primary": "#00f0ff",
    "color_edge": "#003366",
    "color_core": "#00f0ff",
    "color_hot": "#d6ffff",
    "color_halo": "#00f0ff",
    "ambient_light": "#002233",
    "center_light": "#00f0ff",
    "rotation_speed": "0.650",
    "distortion_intensity": "1.00",
    "particle_count": 4500,
    "quick_effect_primary": "plasma_aura",
    "quick_effect_secondary": "sparks_burst",
    "quick_effect_color": "#00f0ff",
    "quick_effect_intensity": "1.00",
    "quick_effect_speed": "1.00",
    "description": "Initial unstable hyperspace entry vector with intense ionized neon cyan relativistic accretion disk and active plasma aura.",
    "is_enabled": 1,
    "created_at": "2026-11-23 02:51:36",
    "updated_at": "2026-11-23 02:59:00"
},
  objectives: [
    {
        "id": "kills",
        "key": "kills",
        "type": "kills",
        "target": 20,
        "current": 0,
        "title": "Destroy 20 Hostile Drones & Interceptors",
        "description": "Easy Entry Mission: Destroy 20 hostile units across the 10 incoming waves.",
        "requiredForWarp": true,
        "actionText": "🎯 Target Threat",
        "actionId": "target_enemy"
    },
    {
        "id": "distance",
        "key": "distance",
        "type": "distance",
        "target": 65000,
        "title": "Singularity Proximity < 65,000 KM",
        "description": "Pilot vessel to within < 65,000 KM of cyan singularity core",
        "requiredForWarp": true,
        "actionText": "🛰️ Lock Vector",
        "actionId": "lock_vector"
    },
    {
        "id": "waves",
        "key": "waves",
        "type": "waves",
        "target": 10,
        "current": 0,
        "title": "Survive All 10 Enemy Waves",
        "description": "Engage all 10 hostile waves (gentle shield 0–2 & 1–2 hits to destroy)",
        "requiredForWarp": true,
        "actionText": "🌊 Engage Wave",
        "actionId": "target_enemy"
    }
],
  controls: {
    "inputMode": "touch_virtual_joysticks",
    "showVirtualJoysticks": true,
    "enablePointerLock": false,
    "tapLeftStickSnapsToCenterAimGrid": true,
    "releaseLeftStickSnapsToCenterAimGrid": true,
    "autoFullscreenOnSplash": true,
    "autoFullscreenOnLaunch": true,
    "hideBrowserChromeInFullscreen": true,
    "exitFullscreenOnXButton": true,
    "xButtonExitsFullscreenAndReturnsHome": true,
    "exitFullscreenOnSwipeLeft": true,
    "swipeLeftTogglesFullscreen": true,
    "aimGridSpeedCurve": {
      "centerMultiplier": 4.0,
      "midMultiplier": 2.0,
      "edgeMultiplier": 1.0
    },
    "description": "Left virtual joystick for crosshair aim (4x speed at center tapering to 2x-1x toward edges; touch then lift finger snaps crosshair to center aim grid), Right stick for fire/flight, Speed throttle slider"
}
};

export const stageEvents = [
    "Sub-space Entry",
    "Nav-Beacon Calibration",
    "Asteroid Debris Belt",
    "Anomaly Alpha Spike",
    "Plasma Surge Alert",
    "Warp Horizon Jump Gate Initialized"
];

export const WEAPON_MAX_RANGE_KM = 10000;
export const KM_PER_WORLD_UNIT = 420;
export const WEAPON_MAX_RANGE_UNITS = WEAPON_MAX_RANGE_KM / KM_PER_WORLD_UNIT;

export function isEnemyWithinWeaponRange(enemyOrPos, playerPos) {
  if (!enemyOrPos || !playerPos) return false;
  const pos = enemyOrPos.mesh ? enemyOrPos.mesh.position : (enemyOrPos.position || enemyOrPos);
  if (!pos || typeof pos.distanceTo !== 'function') return false;
  return pos.distanceTo(playerPos) <= (WEAPON_MAX_RANGE_UNITS + 0.35);
}

export function canEnemyHitPlayer(enemyOrBolt, playerPos) {
  if (!enemyOrBolt) return false;
  if (enemyOrBolt.canHitPlayer === false || enemyOrBolt.firedWithinRange === false) return false;
  const maxRange = (typeof enemyOrBolt.maxRangeUnits === 'number' && enemyOrBolt.maxRangeUnits > 0)
    ? enemyOrBolt.maxRangeUnits
    : WEAPON_MAX_RANGE_UNITS;
  if (typeof enemyOrBolt.distanceTraveled === 'number' && enemyOrBolt.distanceTraveled > maxRange + 1e-4) {
    return false;
  }
  if (enemyOrBolt.firedWithinRange === true) return true;
  return isEnemyWithinWeaponRange(enemyOrBolt.sourceEnemy || enemyOrBolt, playerPos);
}

export function canPlayerDestroyEnemy(enemyObj, playerPos) {
  return isEnemyWithinWeaponRange(enemyObj, playerPos);
}

function resetEnemyProceduralWeaponState(e) {
  if (!e || !e.mesh) return;
  e._tipLaserFiring = false;
  e._tipLaserFireRemaining = 0;
  e._tipLaserFireEndTime = 0;
  e._portMissileFiring = false;
  e._portMissileFireRemaining = 0;
  e._portMissileFireEndTime = 0;
  e._portSecondSalvoPending = false;
  e._starboardMissileFiring = false;
  e._starboardMissileFireRemaining = 0;
  e._starboardMissileFireEndTime = 0;
  e._starboardSecondSalvoPending = false;
  e._lastReconWeaponOverride = null;
  resetWarpOriginEnemyWeaponDecals(e);
}

function computeWorldWeaponOrigin(enemyObj, localOffset) {
  if (!enemyObj || !enemyObj.mesh) return new THREE.Vector3();
  const origin = enemyObj.mesh.position.clone();
  if (!localOffset) return origin;
  try {
    enemyObj.mesh.updateMatrixWorld(false);
    const worldPt = localOffset.clone().applyMatrix4(enemyObj.mesh.matrixWorld);
    if (Number.isFinite(worldPt.x) && Number.isFinite(worldPt.y) && Number.isFinite(worldPt.z)) {
      return worldPt;
    }
  } catch (_) {}
  return origin;
}

function emitReconMissileCollisionPulse(enemyObj, mountSide, context, weaponOverride, now) {
  if (!enemyObj || !enemyObj.mesh) return false;
  const isContextObj = context && typeof context === 'object' && !context.isVector3;
  const camera = isContextObj ? context.camera : (typeof window !== 'undefined' ? window.camera : null);
  const state = isContextObj ? context.state : (typeof window !== 'undefined' ? window.state : null);
  const cameraRig = isContextObj ? context.cameraRig : null;
  const enemyBolts = isContextObj ? context.enemyBolts : (typeof weaponOverride === 'function' ? weaponOverride() : null);
  if (!enemyBolts || enemyBolts.length > 80) return false;

  const playerPos = (isContextObj && context.playerPos)
    ? context.playerPos
    : (context && context.isVector3)
      ? context
      : ((state && state.isXR && cameraRig) ? cameraRig.position : (state ? state.position : (camera ? camera.position : null)));
  if (!playerPos) return false;

  const ud = enemyObj.mesh.userData || {};
  const centerOffsetY = (typeof ud.proceduralCenterOffsetY === 'number') ? ud.proceduralCenterOffsetY : -1.40;
  const rdTips = ud.reconDrone && ud.reconDrone.object && ud.reconDrone.object.userData && ud.reconDrone.object.userData.reconDrone
    ? ud.reconDrone.object.userData.reconDrone.weaponMountTips
    : null;
  const rawTip = rdTips && rdTips[mountSide];
  const localTip = rawTip
    ? new THREE.Vector3(rawTip.x, rawTip.y + centerOffsetY, rawTip.z)
    : new THREE.Vector3(mountSide === 'port' ? -0.45 : 0.45, -0.08, 1.40);
  const spawnOrigin = computeWorldWeaponOrigin(enemyObj, localTip);

  const enemyDistAtFire = (typeof enemyObj.mesh.position.distanceTo === 'function')
    ? enemyObj.mesh.position.distanceTo(playerPos)
    : Infinity;
  const firedWithinRange = enemyDistAtFire <= WEAPON_MAX_RANGE_UNITS;

  const w = (weaponOverride && typeof weaponOverride === 'object')
    ? weaponOverride
    : (enemyObj.weapons && enemyObj.weapons[0]) || (enemyObj.config && enemyObj.config.weapons && enemyObj.config.weapons[0]) || null;
  const cfg = enemyObj.config || enemyObj || {};
  const wName = (w && w.name) || cfg.weapon_name || 'Twin Strike Missiles';
  const rawColor = (w && w.color) || enemyObj.weaponColor || cfg.weapon_color || '#ff1e2d';
  const wSpeedRaw = (w && w.speed !== undefined) ? parseFloat(w.speed) : (enemyObj.weaponSpeed || cfg.weapon_speed || 450);
  const boltSpeed = Math.max(45, Math.min(180, (Number.isFinite(wSpeedRaw) ? wSpeedRaw : 450) * 0.16));

  const wScale = Number((w && w.scale) ?? cfg.weapon_scale ?? 1.0);
  const wScaleX = Number((w && w.scale_x) ?? cfg.weapon_scale_x ?? 1.0);
  const wScaleY = Number((w && w.scale_y) ?? cfg.weapon_scale_y ?? 1.0);
  const wScaleZ = Number((w && w.scale_z) ?? cfg.weapon_scale_z ?? 1.0);
  const wSizeX = Number((w && (w.size_x ?? (w.dimensions && w.dimensions.x))) ?? cfg.weapon_size_x ?? 1.0);
  const wSizeY = Number((w && (w.size_y ?? (w.dimensions && w.dimensions.y))) ?? cfg.weapon_size_y ?? 1.0);
  const wSizeZ = Number((w && (w.size_z ?? (w.dimensions && w.dimensions.z))) ?? cfg.weapon_size_z ?? 1.0);
  const wSpecialFx = (w && w.special_fx) || cfg.weapon_special_fx || 'cockpit_overlay_decals';
  const wSpecialFxFile = (w && w.special_fx_file) || cfg.weapon_special_fx_file || 'scene_images/screen_decals_spider_web_overlay_4.glb';
  const wSpecialFxType = (w && w.special_fx_type) || cfg.weapon_special_fx_type || 'overlay';
  const wId = (w && w.id) || `ew_recon_missile_${mountSide}`;
  const decalName = mountSide === 'port' ? RECON_DRONE_PORT_WEAPON_DECAL_NAME : RECON_DRONE_STARBOARD_WEAPON_DECAL_NAME;

  const targetPoint = new THREE.Vector3(
    playerPos.x + (Math.random() - 0.5) * 2.2,
    playerPos.y + (Math.random() - 0.5) * 2.2,
    playerPos.z
  );
  const direction = new THREE.Vector3().subVectors(targetPoint, spawnOrigin).normalize();
  const boltQuat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, -1), direction);

  // Invisible collision-delivery pulse: the visible 28m 3D missiles are rendered exclusively
  // by recon_drone_2.8m.js's Decal_MissileStrike_Port_Weapon / Decal_MissileStrike_Starboard_Weapon decals.
  // Each missile hit causes 0.25 hits (0.25% shield or health damage).
  const missileTracker = new THREE.Object3D();
  missileTracker.name = `recon_missile_strike_pulse_${mountSide}`;
  missileTracker.visible = false;
  missileTracker.position.copy(spawnOrigin);
  missileTracker.quaternion.copy(boltQuat);

  enemyBolts.push({
    mesh: missileTracker,
    fromPool: false,
    isReconMissileWeaponDecalPulse: true,
    weaponDecalName: decalName,
    weaponMount: mountSide,
    fireDurationMs: RECON_DRONE_WEAPON_FIRE_DURATION_MS,
    spawnOrigin: spawnOrigin.clone(),
    prevPosition: spawnOrigin.clone(),
    distanceTraveled: 0,
    maxRangeKm: WEAPON_MAX_RANGE_KM,
    maxRangeUnits: WEAPON_MAX_RANGE_UNITS,
    sourceEnemy: enemyObj,
    enemyDistAtFireUnits: enemyDistAtFire,
    enemyDistAtFireKm: enemyDistAtFire * KM_PER_WORLD_UNIT,
    firedWithinRange,
    canHitPlayer: firedWithinRange,
    direction,
    speed: boltSpeed,
    damage: RECON_DRONE_MISSILE_DAMAGE,
    weaponId: wId,
    weaponName: wName,
    weaponColor: rawColor,
    specialFx: wSpecialFx,
    specialFxFile: wSpecialFxFile,
    specialFxType: wSpecialFxType,
    scale: wScale,
    scale_x: wScaleX,
    scale_y: wScaleY,
    scale_z: wScaleZ,
    size_x: wSizeX,
    size_y: wSizeY,
    size_z: wSizeZ,
    dimensions: { x: wSizeX, y: wSizeY, z: wSizeZ },
    type: 'missile',
    spiralTime: Math.random() * Math.PI * 2,
    spawnTime: now,
    lifetime: 2.5
  });

  return true;
}

function tickWarpOriginWeaponDecalTimers(e, dt, now, context) {
  if (!e || !e.mesh) return;
  const ud = e.mesh.userData;
  if ((ud && (ud.inPool || ud.isActive === false || ud.weaponsActive === false)) || e.isActive === false) {
    resetEnemyProceduralWeaponState(e);
    return;
  }

  const kind = resolveWarpOriginEnemyKind(e);
  if (kind === 'drone_phase_interceptor_3') {
    if (e._tipLaserFiring) {
      if (typeof e._tipLaserFireRemaining === 'number') {
        e._tipLaserFireRemaining -= dt;
      }
      const remainingExpired = (typeof e._tipLaserFireRemaining === 'number')
        ? (e._tipLaserFireRemaining <= 0)
        : (now >= (e._tipLaserFireEndTime || 0));

      if (remainingExpired) {
        e._tipLaserFiring = false;
        e._tipLaserFireRemaining = 0;
        e._tipLaserFireEndTime = 0;
        if (ud) {
          ud._tipLaserFiring = false;
          ud._tipLaserFireRemaining = 0;
          ud._tipLaserFireEndTime = 0;
        }
        setInterceptorWeaponDecalEnabled(e, false);
      } else {
        if (ud) {
          ud._tipLaserFiring = true;
          ud._tipLaserFireRemaining = e._tipLaserFireRemaining;
        }
        const dm = getInterceptorWeaponDecal(e);
        if (dm && !dm.visible) dm.visible = true;
      }
    } else {
      const dm = getInterceptorWeaponDecal(e);
      if (dm && dm.visible) dm.visible = false;
    }
    return;
  }

  // recon_drone_2.8m: independent 2-second timers for strike port and strike starboard weapon decals
  const decals = getReconDroneWeaponDecals(e);

  if (e._portMissileFiring) {
    if (typeof e._portMissileFireRemaining === 'number') {
      e._portMissileFireRemaining -= dt;
    }
    if (
      e._portSecondSalvoPending &&
      typeof e._portMissileFireRemaining === 'number' &&
      e._portMissileFireRemaining <= RECON_DRONE_MISSILE_SALVO_INTERVAL_SEC &&
      e._portMissileFireRemaining > 0
    ) {
      e._portSecondSalvoPending = false;
      if (ud) ud._portSecondSalvoPending = false;
      emitReconMissileCollisionPulse(e, 'port', context, e._lastReconWeaponOverride || null, now);
    }
    const portExpired = (typeof e._portMissileFireRemaining === 'number')
      ? (e._portMissileFireRemaining <= 0)
      : (now >= (e._portMissileFireEndTime || 0));
    if (portExpired) {
      e._portMissileFiring = false;
      e._portMissileFireRemaining = 0;
      e._portMissileFireEndTime = 0;
      e._portSecondSalvoPending = false;
      if (ud) {
        ud._portMissileFiring = false;
        ud._portMissileFireRemaining = 0;
        ud._portMissileFireEndTime = 0;
        ud._portSecondSalvoPending = false;
      }
      setReconDroneWeaponDecalEnabled(e, 'port', false);
    } else {
      if (ud) {
        ud._portMissileFiring = true;
        ud._portMissileFireRemaining = e._portMissileFireRemaining;
      }
      if (decals.port && !decals.port.visible) decals.port.visible = true;
    }
  } else if (decals.port && decals.port.visible) {
    decals.port.visible = false;
  }

  if (e._starboardMissileFiring) {
    if (typeof e._starboardMissileFireRemaining === 'number') {
      e._starboardMissileFireRemaining -= dt;
    }
    if (
      e._starboardSecondSalvoPending &&
      typeof e._starboardMissileFireRemaining === 'number' &&
      e._starboardMissileFireRemaining <= RECON_DRONE_MISSILE_SALVO_INTERVAL_SEC &&
      e._starboardMissileFireRemaining > 0
    ) {
      e._starboardSecondSalvoPending = false;
      if (ud) ud._starboardSecondSalvoPending = false;
      emitReconMissileCollisionPulse(e, 'starboard', context, e._lastReconWeaponOverride || null, now);
    }
    const starboardExpired = (typeof e._starboardMissileFireRemaining === 'number')
      ? (e._starboardMissileFireRemaining <= 0)
      : (now >= (e._starboardMissileFireEndTime || 0));
    if (starboardExpired) {
      e._starboardMissileFiring = false;
      e._starboardMissileFireRemaining = 0;
      e._starboardMissileFireEndTime = 0;
      e._starboardSecondSalvoPending = false;
      if (ud) {
        ud._starboardMissileFiring = false;
        ud._starboardMissileFireRemaining = 0;
        ud._starboardMissileFireEndTime = 0;
        ud._starboardSecondSalvoPending = false;
      }
      setReconDroneWeaponDecalEnabled(e, 'starboard', false);
    } else {
      if (ud) {
        ud._starboardMissileFiring = true;
        ud._starboardMissileFireRemaining = e._starboardMissileFireRemaining;
      }
      if (decals.starboard && !decals.starboard.visible) decals.starboard.visible = true;
    }
  } else if (decals.starboard && decals.starboard.visible) {
    decals.starboard.visible = false;
  }
}

function advanceWarpOriginProceduralAnimation(e, dt) {
  if (!e || !e.mesh || !e.mesh.userData) return;
  const ud = e.mesh.userData;
  const ctrl = ud.proceduralController || ud.dronePhaseInterceptor3 || ud.reconDrone;
  if (ctrl && typeof ctrl.update === 'function') {
    const nextElapsed = (ud.proceduralElapsed || 0) + dt;
    ud.proceduralElapsed = nextElapsed;
    ctrl.update(dt, nextElapsed);
  }
}

export function fireEnemyWeapon(enemyObj, context, weaponOverride = null) {
  if (!enemyObj || !enemyObj.mesh) return false;
  const ud = enemyObj.mesh.userData;
  if (ud && (ud.inPool || ud.isActive === false || ud.weaponsActive === false)) return false;

  const isContextObj = context && typeof context === 'object' && !context.isVector3;
  const scene = isContextObj ? context.scene : (typeof window !== 'undefined' ? window.scene : null);
  const camera = isContextObj ? context.camera : (typeof window !== 'undefined' ? window.camera : null);
  const state = isContextObj ? context.state : (typeof window !== 'undefined' ? window.state : null);
  const cameraRig = isContextObj ? context.cameraRig : null;
  const audioMgr = isContextObj ? context.audioMgr : null;
  const enemyBolts = isContextObj ? context.enemyBolts : (typeof weaponOverride === 'function' ? weaponOverride() : null);
  const now = (isContextObj && context.now) || performance.now();

  if (!scene || !camera || !enemyBolts) return false;

  const playerPos = (isContextObj && context.playerPos)
    ? context.playerPos
    : (context && context.isVector3)
      ? context
      : ((state && state.isXR && cameraRig) ? cameraRig.position : (state ? state.position : camera.position));

  const w = (weaponOverride && typeof weaponOverride === 'object')
    ? weaponOverride
    : (enemyObj.weapons && enemyObj.weapons[0]) || (enemyObj.config && enemyObj.config.weapons && enemyObj.config.weapons[0]) || null;
  const cfg = enemyObj.config || enemyObj || {};
  const enemyKind = resolveWarpOriginEnemyKind(enemyObj);

  // =========================================================================
  // 1. DRONE PHASE INTERCEPTOR 3:
  //    Toggle Decal_LaserBurn_Tip_Laser_Weapon ON for 1 second, then OFF.
  // =========================================================================
  if (enemyKind === 'drone_phase_interceptor_3') {
    if (enemyObj._tipLaserFiring && ((enemyObj._tipLaserFireRemaining || 0) > 0 || now < (enemyObj._tipLaserFireEndTime || 0))) {
      setInterceptorWeaponDecalEnabled(enemyObj, true);
      return true;
    }

    const fireDurationMs = INTERCEPTOR_WEAPON_FIRE_DURATION_MS;
    setInterceptorWeaponDecalEnabled(enemyObj, true);
    enemyObj._tipLaserFiring = true;
    enemyObj._tipLaserFireStartTime = now;
    enemyObj._tipLaserFireEndTime = now + fireDurationMs;
    enemyObj._tipLaserFireRemaining = fireDurationMs / 1000;
    if (ud) {
      ud._tipLaserFiring = true;
      ud._tipLaserFireEndTime = enemyObj._tipLaserFireEndTime;
      ud._tipLaserFireRemaining = enemyObj._tipLaserFireRemaining;
      const ctrl = ud.proceduralController || ud.dronePhaseInterceptor3;
      if (ctrl && typeof ctrl.update === 'function') {
        ctrl.update(0, ud.proceduralElapsed || 0);
      }
    }

    const enemyDistAtFire = (playerPos && typeof enemyObj.mesh.position.distanceTo === 'function')
      ? enemyObj.mesh.position.distanceTo(playerPos)
      : Infinity;
    const firedWithinRange = enemyDistAtFire <= WEAPON_MAX_RANGE_UNITS;

    const wName = (w && w.name) || cfg.weapon_name || 'Tip Laser Disruptor';
    const rawColor = (w && w.color) || enemyObj.weaponColor || cfg.weapon_color || '#ff1a2b';
    const rawDmg = (w && w.damage !== undefined && w.damage !== null)
      ? Number(w.damage)
      : Number(cfg.weapon_damage ?? enemyObj.weaponDmg ?? PHASE_INTERCEPTOR_LASER_DAMAGE);
    const wDamage = (Number.isFinite(rawDmg) && rawDmg > 0) ? rawDmg : PHASE_INTERCEPTOR_LASER_DAMAGE;
    const wSpeedRaw = (w && w.speed !== undefined) ? parseFloat(w.speed) : (enemyObj.weaponSpeed || cfg.weapon_speed || 550);
    const boltSpeed = Math.max(45, Math.min(180, (Number.isFinite(wSpeedRaw) ? wSpeedRaw : 550) * 0.24));

    const wScale = Number((w && w.scale) ?? cfg.weapon_scale ?? 1.0);
    const wScaleX = Number((w && w.scale_x) ?? cfg.weapon_scale_x ?? 1.0);
    const wScaleY = Number((w && w.scale_y) ?? cfg.weapon_scale_y ?? 1.0);
    const wScaleZ = Number((w && w.scale_z) ?? cfg.weapon_scale_z ?? 1.0);
    const wSizeX = Number((w && (w.size_x ?? (w.dimensions && w.dimensions.x))) ?? cfg.weapon_size_x ?? 1.0);
    const wSizeY = Number((w && (w.size_y ?? (w.dimensions && w.dimensions.y))) ?? cfg.weapon_size_y ?? 1.0);
    const wSizeZ = Number((w && (w.size_z ?? (w.dimensions && w.dimensions.z))) ?? cfg.weapon_size_z ?? 1.0);
    const wSpecialFx = (w && w.special_fx) || cfg.weapon_special_fx || 'cockpit_overlay_decals';
    const wSpecialFxFile = (w && w.special_fx_file) || cfg.weapon_special_fx_file || 'scene_images/screen_decals_spider_web_overlay_4.glb';
    const wSpecialFxType = (w && w.special_fx_type) || cfg.weapon_special_fx_type || 'overlay';
    const wId = (w && w.id) || 'ew_phase_interceptor_0';

    if (enemyBolts.length <= 80 && playerPos) {
      const centerOffsetY = (ud && typeof ud.proceduralCenterOffsetY === 'number') ? ud.proceduralCenterOffsetY : -0.49;
      const dpiOrigin = ud && ud.dronePhaseInterceptor3 && ud.dronePhaseInterceptor3.object &&
        ud.dronePhaseInterceptor3.object.userData && ud.dronePhaseInterceptor3.object.userData.dronePhaseInterceptor3
        ? ud.dronePhaseInterceptor3.object.userData.dronePhaseInterceptor3.laserOrigin
        : null;
      const localTip = dpiOrigin
        ? new THREE.Vector3(dpiOrigin.x, dpiOrigin.y + centerOffsetY, dpiOrigin.z)
        : new THREE.Vector3(0, 0, 1.315);
      const spawnOrigin = computeWorldWeaponOrigin(enemyObj, localTip);

      const targetPoint = new THREE.Vector3(
        playerPos.x + (Math.random() - 0.5) * 3.5,
        playerPos.y + (Math.random() - 0.5) * 3.5,
        playerPos.z
      );
      const direction = new THREE.Vector3().subVectors(targetPoint, spawnOrigin).normalize();
      const boltQuat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, -1), direction);

      // Invisible collision-delivery pulse: the visible 24m red tip laser beam is rendered
      // exclusively by Decal_LaserBurn_Tip_Laser_Weapon for 1 second.
      const beamTracker = new THREE.Object3D();
      beamTracker.name = 'interceptor_tip_laser_weapon_pulse';
      beamTracker.visible = false;
      beamTracker.position.copy(spawnOrigin);
      beamTracker.quaternion.copy(boltQuat);

      enemyBolts.push({
        mesh: beamTracker,
        fromPool: false,
        isTipLaserWeaponDecalBeam: true,
        weaponDecalName: INTERCEPTOR_LOCAL_WEAPON_DECAL_NAME || INTERCEPTOR_WEAPON_DECAL_NAME,
        fireDurationMs,
        spawnOrigin: spawnOrigin.clone(),
        prevPosition: spawnOrigin.clone(),
        distanceTraveled: 0,
        maxRangeKm: WEAPON_MAX_RANGE_KM,
        maxRangeUnits: WEAPON_MAX_RANGE_UNITS,
        sourceEnemy: enemyObj,
        enemyDistAtFireUnits: enemyDistAtFire,
        enemyDistAtFireKm: enemyDistAtFire * KM_PER_WORLD_UNIT,
        firedWithinRange,
        canHitPlayer: firedWithinRange,
        direction,
        speed: boltSpeed,
        damage: wDamage,
        weaponId: wId,
        weaponName: wName,
        weaponColor: rawColor,
        specialFx: wSpecialFx,
        specialFxFile: wSpecialFxFile,
        specialFxType: wSpecialFxType,
        scale: wScale,
        scale_x: wScaleX,
        scale_y: wScaleY,
        scale_z: wScaleZ,
        size_x: wSizeX,
        size_y: wSizeY,
        size_z: wSizeZ,
        dimensions: { x: wSizeX, y: wSizeY, z: wSizeZ },
        type: 'beam',
        spiralTime: 0,
        spawnTime: now,
        lifetime: fireDurationMs / 1000
      });
    }

    if (audioMgr && audioMgr.isInitialized) {
      if (typeof audioMgr.playEnemyLaser === 'function') {
        try { audioMgr.playEnemyLaser(); } catch (e) {}
      } else if (typeof audioMgr.playLaserBolt === 'function') {
        try { audioMgr.playLaserBolt(); } catch (e) {}
      }
    }
    return true;
  }

  // =========================================================================
  // 2. RECON DRONE 2.8M:
  //    Randomly turns on strike port decal (Decal_MissileStrike_Port_Weapon)
  //    and/or strike starboard weapon decal (Decal_MissileStrike_Starboard_Weapon)
  //    for 2 seconds. Each missile hit deals 0.25 damage (0.25% shield/health).
  // =========================================================================
  const portActive = Boolean(
    enemyObj._portMissileFiring &&
    ((enemyObj._portMissileFireRemaining || 0) > 0 || now < (enemyObj._portMissileFireEndTime || 0))
  );
  const starboardActive = Boolean(
    enemyObj._starboardMissileFiring &&
    ((enemyObj._starboardMissileFireRemaining || 0) > 0 || now < (enemyObj._starboardMissileFireEndTime || 0))
  );

  if (portActive || starboardActive) {
    if (portActive) setReconDroneWeaponDecalEnabled(enemyObj, 'port', true);
    if (starboardActive) setReconDroneWeaponDecalEnabled(enemyObj, 'starboard', true);
    return true;
  }

  let activatePort = false;
  let activateStarboard = false;
  const pick = Math.random();
  if (pick < (1 / 3)) {
    activatePort = true;
  } else if (pick < (2 / 3)) {
    activateStarboard = true;
  } else {
    activatePort = true;
    activateStarboard = true;
  }

  enemyObj._lastReconWeaponOverride = w || null;
  const reconFireDurationMs = RECON_DRONE_WEAPON_FIRE_DURATION_MS;
  const reconFireDurationSec = reconFireDurationMs / 1000;

  if (activatePort) {
    setReconDroneWeaponDecalEnabled(enemyObj, 'port', true);
    enemyObj._portMissileFiring = true;
    enemyObj._portMissileFireStartTime = now;
    enemyObj._portMissileFireEndTime = now + reconFireDurationMs;
    enemyObj._portMissileFireRemaining = reconFireDurationSec;
    enemyObj._portSecondSalvoPending = true;
    if (ud) {
      ud._portMissileFiring = true;
      ud._portMissileFireEndTime = enemyObj._portMissileFireEndTime;
      ud._portMissileFireRemaining = reconFireDurationSec;
      ud._portSecondSalvoPending = true;
    }
    emitReconMissileCollisionPulse(enemyObj, 'port', context, w, now);
  }

  if (activateStarboard) {
    setReconDroneWeaponDecalEnabled(enemyObj, 'starboard', true);
    enemyObj._starboardMissileFiring = true;
    enemyObj._starboardMissileFireStartTime = now;
    enemyObj._starboardMissileFireEndTime = now + reconFireDurationMs;
    enemyObj._starboardMissileFireRemaining = reconFireDurationSec;
    enemyObj._starboardSecondSalvoPending = true;
    if (ud) {
      ud._starboardMissileFiring = true;
      ud._starboardMissileFireEndTime = enemyObj._starboardMissileFireEndTime;
      ud._starboardMissileFireRemaining = reconFireDurationSec;
      ud._starboardSecondSalvoPending = true;
    }
    emitReconMissileCollisionPulse(enemyObj, 'starboard', context, w, now);
  }

  if (ud) {
    const ctrl = ud.proceduralController || ud.reconDrone;
    if (ctrl && typeof ctrl.update === 'function') {
      ctrl.update(0, ud.proceduralElapsed || 0);
    }
  }

  if (audioMgr && audioMgr.isInitialized && typeof audioMgr.playLaserBolt === 'function') {
    try { audioMgr.playLaserBolt(); } catch (e) {}
  }
  return true;
}

function _enforceStageEnemyMinDistance(pos, playerPos, minDistUnits) {
  const rx = pos.x - playerPos.x;
  const ry = pos.y - playerPos.y;
  let rz = pos.z - playerPos.z;
  if (rz > -2.0) {
    rz = -2.0;
    pos.z = playerPos.z + rz;
  }
  const dist = Math.hypot(rx, ry, rz);
  if (dist < minDistUnits) {
    if (dist > 1e-4) {
      const s = minDistUnits / dist;
      pos.set(playerPos.x + rx * s, playerPos.y + ry * s, playerPos.z + rz * s);
    } else {
      pos.set(playerPos.x, playerPos.y, playerPos.z - minDistUnits);
    }
  }
}

function _applyStageEnemyProximityAvoidance(e, dt, activeEnemies, enemyIndex, playerPos, rushMode, defaultScale) {
  if (!Array.isArray(activeEnemies) || activeEnemies.length <= 1) return;
  const pos = e.mesh.position;
  const curScaleX = (e.mesh.scale && typeof e.mesh.scale.x === 'number') ? e.mesh.scale.x : defaultScale;
  const rx = pos.x - playerPos.x;
  const ry = pos.y - playerPos.y;
  const rz = pos.z - playerPos.z;
  const rLen = Math.hypot(rx, ry, rz) || 1.0;
  const rhx = rx / rLen;
  const rhy = ry / rLen;
  const rhz = rz / rLen;

  for (let j = 0; j < activeEnemies.length; j++) {
    if (j === enemyIndex) continue;
    const other = activeEnemies[j];
    if (!other || other === e || !other.mesh || other.isActive === false) continue;
    const oud = other.mesh.userData;
    if (oud && (oud.inPool || oud.isActive === false)) continue;

    const op = other.mesh.position;
    const sdx = pos.x - op.x;
    const sdy = pos.y - op.y;
    const sdz = pos.z - op.z;
    const otherScale = (other.mesh.scale && typeof other.mesh.scale.x === 'number') ? other.mesh.scale.x : defaultScale;
    const minSafeSep = Math.max(6.0, (curScaleX + otherScale) * 3.2);
    const detectRadius = minSafeSep * 1.65;
    const sepDistSq = sdx * sdx + sdy * sdy + sdz * sdz;
    if (sepDistSq >= detectRadius * detectRadius) continue;

    let nx, ny, nz, sepDist;
    if (sepDistSq > 1e-8) {
      sepDist = Math.sqrt(sepDistSq);
      nx = sdx / sepDist;
      ny = sdy / sepDist;
      nz = sdz / sepDist;
    } else {
      sepDist = 0;
      const tieAngle = ((enemyIndex >= 0 ? enemyIndex : j) + 1) * 2.3999632;
      nx = Math.cos(tieAngle);
      ny = Math.sin(tieAngle);
      nz = 0;
    }

    let pushMag = 0;
    if (sepDist < minSafeSep) {
      const overlap = minSafeSep - sepDist;
      pushMag = Math.max(overlap * 0.72, 36.0 * dt);
    } else {
      const proxT = (detectRadius - sepDist) / Math.max(1e-4, detectRadius - minSafeSep);
      pushMag = proxT * proxT * 26.0 * dt;
    }

    if (rushMode) {
      const xyLen = Math.hypot(nx, ny);
      if (xyLen > 0.15) {
        pos.x += (nx / xyLen) * pushMag;
        pos.y += (ny / xyLen) * pushMag;
      } else {
        const veerAngle = ((enemyIndex >= 0 ? enemyIndex : j) + 1) * 2.3999632;
        pos.x += Math.cos(veerAngle) * pushMag;
        pos.y += Math.sin(veerAngle) * pushMag;
      }
    } else {
      const radialDot = nx * rhx + ny * rhy + nz * rhz;
      let tx = nx - rhx * radialDot;
      let ty = ny - rhy * radialDot;
      let tz = nz - rhz * radialDot;
      let tLen = Math.hypot(tx, ty, tz);
      if (tLen < 0.15) {
        const veerAngle = ((enemyIndex >= 0 ? enemyIndex : j) + 1) * 2.3999632;
        tx = Math.cos(veerAngle);
        ty = Math.sin(veerAngle);
        tz = 0;
        tLen = 1.0;
      }
      const invT = pushMag / tLen;
      pos.x += tx * invT;
      pos.y += ty * invT;
      pos.z += tz * invT;
    }
  }
}

export function updateEnemyMovement(e, delta, context) {
  if (!isEnemySmoothMotionActive(e)) {
    if (e && e.mesh) {
      disableEnemySmoothMotion(e);
      resetEnemyProceduralWeaponState(e);
    }
    return false;
  }
  const safeDt = (Number.isFinite(delta) && delta > 0) ? Math.min(delta, 0.1) : 0;
  const sm = beginEnemySmoothFrame(e, safeDt);
  if (!sm) return false;
  const isContextObj = context && typeof context === 'object' && !context.isVector3;
  const now = (isContextObj && context.now) || performance.now();
  tickWarpOriginWeaponDecalTimers(e, safeDt, now, context);

  const playerPos = (isContextObj && context.playerPos)
    ? context.playerPos
    : (context && context.isVector3)
      ? context
      : { x: 0, y: 0, z: 220 };
  const laserBolts = (isContextObj && context.laserBolts) || [];
  const activeEnemies = (isContextObj && context.activeEnemies) || [];
  const enemyIndex = (isContextObj && context.enemyIndex !== undefined) ? context.enemyIndex : -1;

  // Exact distance definitions: at 420 KM per Three.js unit
  const dist10k = WEAPON_MAX_RANGE_UNITS; // 10,000 KM (~23.8095 units)
  const dist5k = 5000 / KM_PER_WORLD_UNIT; // 5,000 KM (~11.9048 units)
  const weaponRangeEps = 0.35;
  const forwardTilt10Deg = 10 * (Math.PI / 180);
  const hold5kDurationMs = 1000;
  const targetZ10k = playerPos.z - dist10k;
  const spawnZ = (e.spawnPos && typeof e.spawnPos.z === 'number') ? e.spawnPos.z : -6.5;
  const baseScale = (resolveWarpOriginEnemyKind(e) === 'drone_phase_interceptor_3') ? PHASE_INTERCEPTOR_ENEMY_SCALE : RECON_DRONE_ENEMY_SCALE;
  e.baseScale = baseScale;

  if (!e.maneuverState) {
    e.maneuverState = (e.phase === 'RUSH_OUT') ? 'RUSH_OUT' : 'CRUISE_10K';
    e.forwardTiltProgress = 0.0;
    e.levelPitchProgress = 1.0;
    e.isLevel = true;
    e.hasFiredThisLevel = false;
    e.nextLevelTime = now + 1500 + Math.random() * 3500;
    e.nextDive5kTime = now + 2800 + Math.random() * 5200;
  }

  if (e.phase === 'RUSH_OUT' || e.maneuverState === 'RUSH_OUT') {
    const preDist = e.mesh.position.distanceTo(playerPos);
    const brakeT = THREE.MathUtils.clamp((preDist - dist10k) / 8.0, 0.25, 1.0);
    const desiredRushSpeed = (e.speed || 45) * brakeT;
    sm.rushSpeed = dampValue(sm.rushSpeed || desiredRushSpeed, desiredRushSpeed, 5.5, safeDt);
    e.mesh.position.z += sm.rushSpeed * safeDt;
    e.mesh.position.x = dampValue(e.mesh.position.x, playerPos.x + (e.targetScatterX || 0) * 0.25, 0.75, safeDt);
    e.mesh.position.y = dampValue(e.mesh.position.y, playerPos.y + (e.targetScatterY || 0) * 0.25, 0.75, safeDt);

    const totalDist = Math.max(10, targetZ10k - spawnZ);
    const distTraveled = e.mesh.position.z - spawnZ;
    const rushProgress = THREE.MathUtils.clamp(distTraveled / totalDist, 0.0, 1.0);
    const curScale = THREE.MathUtils.lerp(0.12, baseScale, rushProgress);
    dampEnemyScale(e.mesh, sm, curScale, safeDt, 7.5);

    applySmoothProximityAvoidance(e, sm, safeDt, activeEnemies, enemyIndex, playerPos, {
      rushMode: true,
      defaultScale: baseScale,
      baseMinSep: 6.0,
      scaleMult: 3.2
    });

    const preClampRushDist = e.mesh.position.distanceTo(playerPos);
    if (preClampRushDist <= dist10k + 0.25 || e.mesh.position.z >= playerPos.z - 2.0) {
      enforceSmoothRadialBounds(e.mesh.position, playerPos, dist10k, 0, safeDt);
      e.phase = 'SCATTER_AND_EVADE';
      e.maneuverState = 'CRUISE_10K';
      e.stoppedTime = now;
      e.forwardTiltProgress = 0.0;
      e.levelPitchProgress = 1.0;
      e.isLevel = true;
      e.nextLevelTime = now + 1500 + Math.random() * 3000;
      e.nextDive5kTime = now + 2800 + Math.random() * 5200;
    }

    const rushDx = playerPos.x - e.mesh.position.x;
    const rushDy = playerPos.y - e.mesh.position.y;
    const rushDz = Math.max(5.0, playerPos.z - e.mesh.position.z);
    const rushLookYaw = THREE.MathUtils.clamp(Math.atan2(rushDx, rushDz), -0.35, 0.35);
    const rushLookPitch = THREE.MathUtils.clamp(-Math.atan2(rushDy, rushDz), -0.20, 0.20);
    finalizeSmoothEnemyOrientation(e, sm, safeDt, {
      lookYaw: rushLookYaw,
      lookPitch: rushLookPitch,
      dynWeight: 0.35,
      turnSpeed: 6.5
    });

    const postRushDist = e.mesh.position.distanceTo(playerPos);
    e.distanceToPlayerUnits = postRushDist;
    e.distanceToPlayerKm = postRushDist * KM_PER_WORLD_UNIT;
    e.inWeaponRange = postRushDist <= (dist10k + weaponRangeEps);

    advanceWarpOriginProceduralAnimation(e, safeDt);
    return true;
  }

  const grid = (isContextObj && context.snapGrid) || (typeof window !== 'undefined' && window.snapGrid);
  const cols = (grid && grid.cols) ? grid.cols : 15;
  const rows = (grid && grid.rows) ? grid.rows : 7;
  const cellW = 48.8 / cols;
  const cellH = 27.5 / rows;

  if (now > (e.scatterRetargetTime || 0)) {
    e.scatterRetargetTime = now + 3500 + Math.random() * 4000;
    const maxCol = Math.max(2, Math.floor(cols / 2) - 1);
    const maxRow = Math.max(1, Math.floor(rows / 2) - 1);
    const signX = Math.random() > 0.5 ? 1 : -1;
    const colSlot = signX * (1 + Math.floor(Math.random() * maxCol));
    const rowSlot = Math.floor((Math.random() * 2 - 1) * maxRow);
    e.targetScatterX = colSlot * cellW;
    e.targetScatterY = rowSlot * cellH;
  }

  const rawScatterX = e.targetScatterX || 0;
  const rawScatterY = e.targetScatterY || 0;
  const scatterDirLen = Math.hypot(rawScatterX, rawScatterY, dist10k) || dist10k;
  const shellRadius10k = dist10k;
  const isAt5kPhase = (
    e.maneuverState === 'ADVANCE_5K' ||
    e.maneuverState === 'LEVELING_OFF_5K' ||
    e.maneuverState === 'LEVEL_FIRING_5K' ||
    e.maneuverState === 'HOLD_5K'
  );
  const activeShellRadius = isAt5kPhase ? dist5k : shellRadius10k;
  const screenTargetX = playerPos.x + (rawScatterX / scatterDirLen) * activeShellRadius;
  const screenTargetY = playerPos.y + (rawScatterY / scatterDirLen) * activeShellRadius;
  const shellTargetZ10k = playerPos.z - (dist10k / scatterDirLen) * shellRadius10k;
  const shellTargetZ5k = playerPos.z - (dist10k / scatterDirLen) * dist5k;

  if (!sm.targetInitialized) {
    sm.smoothTargetX = e.mesh.position.x;
    sm.smoothTargetY = e.mesh.position.y;
    sm.smoothTargetZ = e.mesh.position.z;
    sm.targetInitialized = true;
  } else {
    sm.smoothTargetX = dampValue(sm.smoothTargetX, screenTargetX, 3.0, safeDt);
    sm.smoothTargetY = dampValue(sm.smoothTargetY, screenTargetY, 3.0, safeDt);
  }

  const t = (now - (e.stoppedTime || now)) * 0.001;
  const evaVx = Math.sin(t * (e.evaFreqX || 1.8) + (e.evaPhaseX || 0)) * (e.evaAmpX || 3.0);
  const evaVy = Math.cos(t * (e.evaFreqY || 1.6) + (e.evaPhaseY || 0)) * (e.evaAmpY || 2.4);

  updateSmoothJukeVelocity(e, sm, safeDt, now, false, 28.0, 20.0);

  e.mesh.position.x = dampValue(e.mesh.position.x, sm.smoothTargetX, 2.3, safeDt) + (evaVx + sm.jukeVx) * safeDt;
  e.mesh.position.y = dampValue(e.mesh.position.y, sm.smoothTargetY, 2.3, safeDt) + (evaVy + sm.jukeVy) * safeDt;

  updateSmoothLaserDodge(e, sm, safeDt, laserBolts, 7.2, 18.0);

  let desiredScale = baseScale;

  switch (e.maneuverState) {
    case 'CRUISE_10K': {
      sm.smoothTargetZ = dampValue(sm.smoothTargetZ, shellTargetZ10k, 4.0, safeDt);
      e.mesh.position.z = dampValue(e.mesh.position.z, sm.smoothTargetZ, 3.4, safeDt);
      e.forwardTiltProgress = dampValue(e.forwardTiltProgress || 0.0, 0.0, 4.5, safeDt);
      e.levelPitchProgress = 1.0 - e.forwardTiltProgress;
      e.isLevel = e.forwardTiltProgress <= 0.05;
      desiredScale = baseScale;

      if (now >= (e.nextDive5kTime || 0)) {
        if (Math.random() < 0.55) {
          e.maneuverState = 'TILTING_FORWARD';
          e.hasFiredThisLevel = false;
        } else {
          e.nextDive5kTime = now + 2200 + Math.random() * 3500;
        }
      } else if (now >= (e.nextLevelTime || 0)) {
        e.maneuverState = 'LEVEL_FIRING';
        e.levelFireEndTime = now + ((resolveWarpOriginEnemyKind(e) === 'recon_drone_2.8m') ? RECON_DRONE_WEAPON_FIRE_DURATION_MS : INTERCEPTOR_WEAPON_FIRE_DURATION_MS);
        e.hasFiredThisLevel = false;
      }
      break;
    }
    case 'LEVELING_OFF':
    case 'LEVEL_FIRING': {
      sm.smoothTargetZ = dampValue(sm.smoothTargetZ, shellTargetZ10k, 4.0, safeDt);
      e.mesh.position.z = dampValue(e.mesh.position.z, sm.smoothTargetZ, 3.4, safeDt);
      e.forwardTiltProgress = dampValue(e.forwardTiltProgress || 0.0, 0.0, 5.5, safeDt);
      e.levelPitchProgress = 1.0 - e.forwardTiltProgress;
      e.isLevel = true;
      desiredScale = baseScale;
      if (!e.hasFiredThisLevel) {
        e.hasFiredThisLevel = true;
        fireEnemyWeapon(e, context);
      }
      if (now >= (e.levelFireEndTime || 0)) {
        e.maneuverState = 'CRUISE_10K';
        e.nextLevelTime = now + 2200 + Math.random() * 3500;
      }
      break;
    }
    case 'TILTING_FORWARD': {
      sm.smoothTargetZ = dampValue(sm.smoothTargetZ, shellTargetZ10k, 4.0, safeDt);
      e.mesh.position.z = dampValue(e.mesh.position.z, sm.smoothTargetZ, 3.4, safeDt);
      e.forwardTiltProgress = dampValue(e.forwardTiltProgress || 0.0, 1.0, 5.2, safeDt);
      e.levelPitchProgress = 1.0 - e.forwardTiltProgress;
      e.isLevel = false;
      desiredScale = baseScale;
      if (e.forwardTiltProgress >= 0.94) {
        e.forwardTiltProgress = 1.0;
        e.levelPitchProgress = 0.0;
        e.maneuverState = 'ADVANCE_5K';
      }
      break;
    }
    case 'ADVANCE_5K': {
      e.forwardTiltProgress = dampValue(e.forwardTiltProgress || 1.0, 1.0, 6.0, safeDt);
      e.levelPitchProgress = 1.0 - e.forwardTiltProgress;
      e.isLevel = false;
      sm.smoothTargetZ = dampValue(sm.smoothTargetZ, shellTargetZ5k, 4.2, safeDt);
      e.mesh.position.z = dampValue(e.mesh.position.z, sm.smoothTargetZ, 3.5, safeDt);
      const zSpan5k = Math.max(0.5, shellTargetZ5k - shellTargetZ10k);
      const advanceProgress = THREE.MathUtils.clamp((e.mesh.position.z - shellTargetZ10k) / zSpan5k, 0.0, 1.0);
      desiredScale = baseScale * (1.0 + 0.02 * advanceProgress);
      const curDist5kCheck = e.mesh.position.distanceTo(playerPos);
      if (curDist5kCheck <= dist5k + 0.22 || Math.abs(shellTargetZ5k - e.mesh.position.z) < 0.22) {
        e.maneuverState = 'LEVELING_OFF_5K';
        e.hasFiredThisLevel = false;
      }
      break;
    }
    case 'LEVELING_OFF_5K': {
      sm.smoothTargetZ = dampValue(sm.smoothTargetZ, shellTargetZ5k, 4.2, safeDt);
      e.mesh.position.z = dampValue(e.mesh.position.z, sm.smoothTargetZ, 3.6, safeDt);
      e.forwardTiltProgress = dampValue(e.forwardTiltProgress || 1.0, 0.0, 5.5, safeDt);
      e.levelPitchProgress = 1.0 - e.forwardTiltProgress;
      desiredScale = baseScale * 1.02;
      if (e.forwardTiltProgress <= 0.06) {
        e.forwardTiltProgress = 0.0;
        e.levelPitchProgress = 1.0;
        e.isLevel = true;
        e.maneuverState = 'HOLD_5K';
        e.hold5kEndTime = now + hold5kDurationMs;
        if (!e.hasFiredThisLevel) {
          e.hasFiredThisLevel = true;
          fireEnemyWeapon(e, context);
        }
      }
      break;
    }
    case 'LEVEL_FIRING_5K':
    case 'HOLD_5K': {
      e.forwardTiltProgress = dampValue(e.forwardTiltProgress || 0.0, 0.0, 6.0, safeDt);
      e.levelPitchProgress = 1.0 - e.forwardTiltProgress;
      e.isLevel = true;
      sm.smoothTargetZ = dampValue(sm.smoothTargetZ, shellTargetZ5k, 4.2, safeDt);
      e.mesh.position.z = dampValue(e.mesh.position.z, sm.smoothTargetZ, 3.6, safeDt);
      desiredScale = baseScale * 1.02;
      if (now >= (e.hold5kEndTime || 0)) {
        e.maneuverState = 'RETREAT_10K';
      }
      break;
    }
    case 'RETREAT_10K': {
      e.forwardTiltProgress = dampValue(e.forwardTiltProgress || 0.0, 0.0, 6.0, safeDt);
      e.levelPitchProgress = 1.0 - e.forwardTiltProgress;
      e.isLevel = true;
      sm.smoothTargetZ = dampValue(sm.smoothTargetZ, shellTargetZ10k, 3.6, safeDt);
      e.mesh.position.z = dampValue(e.mesh.position.z, sm.smoothTargetZ, 3.0, safeDt);
      const zSpanRetreat = Math.max(0.5, shellTargetZ5k - shellTargetZ10k);
      const retreatProgress = THREE.MathUtils.clamp((shellTargetZ5k - e.mesh.position.z) / zSpanRetreat, 0.0, 1.0);
      desiredScale = baseScale * (1.02 - 0.02 * retreatProgress);
      const curRetreatDist = e.mesh.position.distanceTo(playerPos);
      if (curRetreatDist >= dist10k - 0.22 || Math.abs(shellTargetZ10k - e.mesh.position.z) < 0.22) {
        e.maneuverState = 'CRUISE_10K';
        e.nextDive5kTime = now + 3500 + Math.random() * 6000;
        e.nextLevelTime = now + 1800 + Math.random() * 3200;
      }
      break;
    }
    default: {
      e.maneuverState = 'CRUISE_10K';
      e.forwardTiltProgress = 0.0;
      e.levelPitchProgress = 1.0;
      e.isLevel = true;
      break;
    }
  }

  dampEnemyScale(e.mesh, sm, desiredScale, safeDt, 7.0);

  applySmoothProximityAvoidance(e, sm, safeDt, activeEnemies, enemyIndex, playerPos, {
    rushMode: false,
    defaultScale: baseScale,
    baseMinSep: 6.0,
    scaleMult: 3.2
  });

  const isDiveInwardAllowed = (
    e.maneuverState === 'ADVANCE_5K' ||
    e.maneuverState === 'LEVELING_OFF_5K' ||
    e.maneuverState === 'LEVEL_FIRING_5K' ||
    e.maneuverState === 'HOLD_5K' ||
    e.maneuverState === 'RETREAT_10K'
  );
  enforceSmoothRadialBounds(e.mesh.position, playerPos, isDiveInwardAllowed ? dist5k : dist10k, 0, safeDt);

  const dx = playerPos.x - e.mesh.position.x;
  const dy = playerPos.y - e.mesh.position.y;
  const dz = Math.max(5.0, playerPos.z - e.mesh.position.z);
  const lookYaw = THREE.MathUtils.clamp(Math.atan2(dx, dz), -0.45, 0.45);
  const lookPitch = THREE.MathUtils.clamp(-Math.atan2(dy, dz), -0.28, 0.28);
  const isLeveledAt5k = (e.maneuverState === 'HOLD_5K' || e.maneuverState === 'LEVEL_FIRING_5K');

  finalizeSmoothEnemyOrientation(e, sm, safeDt, {
    lookYaw,
    lookPitch,
    forwardTilt: forwardTilt10Deg * (e.forwardTiltProgress || 0.0),
    dynWeight: isLeveledAt5k ? 0.15 : 1.0,
    suppressLookPitch: isLeveledAt5k,
    turnSpeed: 7.5
  });

  const finalDistToPlayer = e.mesh.position.distanceTo(playerPos);
  e.distanceToPlayerUnits = finalDistToPlayer;
  e.distanceToPlayerKm = finalDistToPlayer * KM_PER_WORLD_UNIT;
  e.inWeaponRange = finalDistToPlayer <= (dist10k + weaponRangeEps);

  advanceWarpOriginProceduralAnimation(e, safeDt);
  return true;
}

let activeStageObjectPool = null;
let activeInterceptorProceduralEnemyPool = null;
let activeReconDroneProceduralEnemyPool = null;

function buildProceduralStageEnemiesList(sourceEnemies = stageConfig.enemies) {
  const list = Array.isArray(sourceEnemies) ? sourceEnemies : [];
  return list.map((entry) => ({
    ...entry,
    model_3d_url: '',
    scale: (resolveWarpOriginEnemyKind(entry) === 'drone_phase_interceptor_3')
      ? PHASE_INTERCEPTOR_ENEMY_SCALE
      : RECON_DRONE_ENEMY_SCALE,
    custom_from_db: true
  }));
}

function isStage1WarpOriginActive() {
  if (typeof window === 'undefined') return false;
  const cfg = window.activeStageConfig;
  if (!cfg) return false;
  const lvl = Number(cfg.stage_level ?? (cfg.meta && cfg.meta.level));
  const slug = String(cfg.stage_slug ?? (cfg.meta && cfg.meta.slug) ?? '').toLowerCase();
  return lvl === 1 || slug === 'warp_origin';
}

function installWarpOriginActiveEnemiesGuard() {
  if (typeof window === 'undefined') return;
  window.__warpOriginProceduralStageEnemies = buildProceduralStageEnemiesList(stageConfig.enemies);

  if (window.__warpOriginActiveEnemiesGuardInstalled) return;

  const prevDesc = Object.getOwnPropertyDescriptor(window, 'activeStageEnemies');
  if (prevDesc && prevDesc.configurable === false) return;

  const hasPrevAccessor = !!(prevDesc && (typeof prevDesc.get === 'function' || typeof prevDesc.set === 'function'));
  let _backingEnemies = Array.isArray(window.activeStageEnemies) ? window.activeStageEnemies : [];

  Object.defineProperty(window, 'activeStageEnemies', {
    configurable: true,
    enumerable: true,
    get() {
      return hasPrevAccessor && typeof prevDesc.get === 'function'
        ? prevDesc.get.call(window)
        : _backingEnemies;
    },
    set(val) {
      let nextVal = val;
      if (
        isStage1WarpOriginActive() &&
        Array.isArray(val) &&
        val.length > 0 &&
        Array.isArray(window.__warpOriginProceduralStageEnemies) &&
        window.__warpOriginProceduralStageEnemies.length > 0
      ) {
        const expected = window.__warpOriginProceduralStageEnemies;
        const alreadyProcedural = val.length === expected.length &&
          val.every((item, idx) =>
            item &&
            item.model_3d_type === expected[idx].model_3d_type &&
            !item.model_3d_url &&
            Number(item.scale) === Number(expected[idx].scale)
          );
        nextVal = alreadyProcedural
          ? val
          : buildProceduralStageEnemiesList(expected);
      }
      if (hasPrevAccessor && typeof prevDesc.set === 'function') {
        prevDesc.set.call(window, nextVal);
      } else {
        _backingEnemies = nextVal;
      }
    }
  });
  window.__warpOriginActiveEnemiesGuardInstalled = true;
}

function ensureWarpOriginProceduralEnemies() {
  if (typeof window === 'undefined') return;
  const activeStageLvl = window.activeStageConfig && Number(window.activeStageConfig.stage_level);
  if (activeStageLvl && activeStageLvl !== 1) return;
  const stageEnemies = Array.isArray(stageConfig.enemies) ? stageConfig.enemies : [];
  if (stageEnemies.length === 0) return;

  installWarpOriginActiveEnemiesGuard();

  const cur = window.activeStageEnemies;
  const needsOverride = !Array.isArray(cur)
    || cur.length !== stageEnemies.length
    || cur.some((item, idx) =>
      !item ||
      item.model_3d_type !== stageEnemies[idx].model_3d_type ||
      Boolean(item.model_3d_url) ||
      Number(item.scale) !== Number(stageEnemies[idx].scale)
    );

  if (needsOverride) {
    window.activeStageEnemies = buildProceduralStageEnemiesList(stageEnemies);
    window.activeStageEnemiesStageLevel = 1;
    if (window.state) {
      window.state.stageEnemies = window.activeStageEnemies;
    }
  }
}

function buildProceduralPoolsSummary(interceptorPool, reconDronePool) {
  return {
    'drone_phase_interceptor_3': interceptorPool,
    'recon_drone_2.8m': reconDronePool,
    phase_interceptor: interceptorPool,
    void_recon_drone: reconDronePool
  };
}

/**
 * Ensures Stage 1: Warp Origin has TWO dedicated separate procedural enemy pools
 * (one exclusively for Drone Phase Interceptor Mk.III and one exclusively for Void Recon Drone 2.8m),
 * strictly isolated from all other graphics asset pools (player weapons, enemy weapons,
 * cockpit overlay, and standard StageObjectPool.enemyPools).
 */
export function ensureStageProceduralEnemyPools(engineApi = null, scene = null) {
  const targetScene = scene
    || (engineApi && engineApi.scene)
    || (typeof window !== 'undefined' && window.scene)
    || null;

  let stagePool = (engineApi && typeof engineApi.getObjectPool === 'function' ? engineApi.getObjectPool() : null)
    || (typeof window !== 'undefined' && window.stageObjectPool)
    || (activeStageObjectPool && !activeStageObjectPool._disposed ? activeStageObjectPool : null)
    || null;

  if ((!stagePool || stagePool._disposed) && targetScene) {
    stagePool = createStagePool(targetScene, stageConfig);
    if (typeof window !== 'undefined' && (!window.stageObjectPool || window.stageObjectPool._disposed)) {
      window.stageObjectPool = stagePool;
    }
  }

  if (stagePool && !stagePool._disposed) {
    let interceptorPool = (typeof stagePool.getInterceptorProceduralEnemyPool === 'function')
      ? stagePool.getInterceptorProceduralEnemyPool()
      : (typeof stagePool.getPhaseInterceptorProceduralEnemyPool === 'function')
        ? stagePool.getPhaseInterceptorProceduralEnemyPool()
        : (stagePool.interceptorProceduralEnemyPool || stagePool.phaseInterceptorProceduralEnemyPool || null);

    let reconDronePool = (typeof stagePool.getReconDroneProceduralEnemyPool === 'function')
      ? stagePool.getReconDroneProceduralEnemyPool()
      : (stagePool.reconDroneProceduralEnemyPool || null);

    const needsSeparatePools = (
      !interceptorPool ||
      !interceptorPool.isProceduralEnemyPool ||
      interceptorPool._disposed ||
      !reconDronePool ||
      !reconDronePool.isProceduralEnemyPool ||
      reconDronePool._disposed ||
      interceptorPool === reconDronePool
    );

    if (needsSeparatePools) {
      const poolScene = stagePool.scene || targetScene;
      if (poolScene) {
        const interceptorCfg = (stageConfig.enemies || []).find(e => resolveWarpOriginEnemyKind(e) === 'drone_phase_interceptor_3') || {};
        const reconCfg = (stageConfig.enemies || []).find(e => resolveWarpOriginEnemyKind(e) === 'recon_drone_2.8m') || {};

        if (!interceptorPool || !interceptorPool.isProceduralEnemyPool || interceptorPool._disposed) {
          interceptorPool = createDronePhaseInterceptorProceduralEnemyPool(poolScene, interceptorCfg, {
            poolName: INTERCEPTOR_PROCEDURAL_ENEMY_POOL_NAME,
            initialSize: interceptorCfg.pool_size || 12,
            createProceduralEnemyMeshFn: createPhaseInterceptorEnemyMesh,
            onCreate: resetWarpOriginEnemyWeaponDecals,
            onSpawn: resetWarpOriginEnemyWeaponDecals,
            onDespawn: resetWarpOriginEnemyWeaponDecals
          });
        }
        if (!reconDronePool || !reconDronePool.isProceduralEnemyPool || reconDronePool._disposed || reconDronePool === interceptorPool) {
          reconDronePool = createReconDroneProceduralEnemyPool(poolScene, reconCfg, {
            poolName: RECON_DRONE_PROCEDURAL_ENEMY_POOL_NAME,
            initialSize: reconCfg.pool_size || 12,
            createProceduralEnemyMeshFn: createReconDroneEnemyMesh,
            onCreate: resetWarpOriginEnemyWeaponDecals,
            onSpawn: resetWarpOriginEnemyWeaponDecals,
            onDespawn: resetWarpOriginEnemyWeaponDecals
          });
        }

        const poolsSummary = buildProceduralPoolsSummary(interceptorPool, reconDronePool);

        // Attach strictly separate from stagePool.enemyPools / weapon pools / cockpit overlay pool
        stagePool.hasSeparateProceduralEnemyPool = true;
        stagePool.hasSeparateProceduralEnemyPools = true;
        stagePool.hasSeparateEnemyTypeProceduralPools = true;
        stagePool.interceptorProceduralEnemyPool = interceptorPool;
        stagePool.phaseInterceptorProceduralEnemyPool = interceptorPool;
        stagePool.reconDroneProceduralEnemyPool = reconDronePool;
        stagePool.proceduralEnemyPoolMap = poolsSummary;
        stagePool.proceduralEnemyPoolsByType = poolsSummary;
        stagePool.proceduralEnemyPools = new Map([
          ['drone_phase_interceptor_3', interceptorPool],
          ['phase_interceptor', interceptorPool],
          ['phase_interceptor_all', interceptorPool],
          ['interceptor', interceptorPool],
          ['recon_drone_2.8m', reconDronePool],
          ['void_recon_drone', reconDronePool],
          ['void_recon_drone_mobile', reconDronePool],
          ['recon_drone', reconDronePool],
          ['scout_drone', reconDronePool]
        ]);
        stagePool.getInterceptorProceduralEnemyPool = () => stagePool.interceptorProceduralEnemyPool;
        stagePool.getPhaseInterceptorProceduralEnemyPool = () => stagePool.interceptorProceduralEnemyPool;
        stagePool.getReconDroneProceduralEnemyPool = () => stagePool.reconDroneProceduralEnemyPool;
        stagePool.getProceduralEnemyPools = () => buildProceduralPoolsSummary(
          stagePool.interceptorProceduralEnemyPool,
          stagePool.reconDroneProceduralEnemyPool
        );
        stagePool.getProceduralEnemyPool = (enemyCfg = null) => {
          if (enemyCfg === null || enemyCfg === undefined) {
            return stagePool.interceptorProceduralEnemyPool || stagePool.reconDroneProceduralEnemyPool || null;
          }
          return (resolveWarpOriginEnemyKind(enemyCfg) === 'drone_phase_interceptor_3')
            ? stagePool.interceptorProceduralEnemyPool
            : stagePool.reconDroneProceduralEnemyPool;
        };
        stagePool.getEnemyPool = (enemyCfg = null) => stagePool.getProceduralEnemyPool(enemyCfg);
        stagePool.spawnProceduralEnemy = (enemyCfg = null, position = null, quaternion = null, scale = null) => {
          const targetPool = stagePool.getProceduralEnemyPool(enemyCfg);
          return targetPool ? targetPool.spawn(position, quaternion, scale) : null;
        };
        stagePool.spawnInterceptorProceduralEnemy = (position = null, quaternion = null, scale = null) => {
          return stagePool.interceptorProceduralEnemyPool
            ? stagePool.interceptorProceduralEnemyPool.spawn(position, quaternion, scale)
            : null;
        };
        stagePool.spawnReconDroneProceduralEnemy = (position = null, quaternion = null, scale = null) => {
          return stagePool.reconDroneProceduralEnemyPool
            ? stagePool.reconDroneProceduralEnemyPool.spawn(position, quaternion, scale)
            : null;
        };
        stagePool.spawnEnemy = (enemyCfg, position, quaternion = null, scale = null) => {
          return stagePool.spawnProceduralEnemy(enemyCfg, position, quaternion, scale);
        };
        const origDespawnEnemy = typeof stagePool.despawnEnemy === 'function' ? stagePool.despawnEnemy.bind(stagePool) : null;
        stagePool.despawnProceduralEnemy = (mesh, enemyCfg = null) => {
          if (!mesh) return false;
          resetWarpOriginEnemyWeaponDecals(mesh);
          if (stagePool.interceptorProceduralEnemyPool && stagePool.interceptorProceduralEnemyPool.active.has(mesh)) {
            stagePool.interceptorProceduralEnemyPool.despawn(mesh);
            return true;
          }
          if (stagePool.reconDroneProceduralEnemyPool && stagePool.reconDroneProceduralEnemyPool.active.has(mesh)) {
            stagePool.reconDroneProceduralEnemyPool.despawn(mesh);
            return true;
          }
          if (mesh.userData && (mesh.userData.fromProceduralEnemyPool || mesh.userData.isProceduralWarpOriginEnemy)) {
            const ownerPool = stagePool.getProceduralEnemyPool(mesh || enemyCfg);
            if (ownerPool) {
              ownerPool.despawn(mesh);
              return true;
            }
          }
          return false;
        };
        stagePool.despawnEnemy = (mesh, enemyCfg = null) => {
          if (stagePool.despawnProceduralEnemy(mesh, enemyCfg)) return;
          if (origDespawnEnemy) origDespawnEnemy(mesh, enemyCfg);
        };
        const origDespawnAllEnemies = typeof stagePool.despawnAllEnemies === 'function' ? stagePool.despawnAllEnemies.bind(stagePool) : null;
        stagePool.despawnAllProceduralEnemies = () => {
          if (stagePool.interceptorProceduralEnemyPool) stagePool.interceptorProceduralEnemyPool.despawnAll();
          if (stagePool.reconDroneProceduralEnemyPool) stagePool.reconDroneProceduralEnemyPool.despawnAll();
        };
        stagePool.despawnAllEnemies = () => {
          stagePool.despawnAllProceduralEnemies();
          if (origDespawnAllEnemies) origDespawnAllEnemies();
        };
        const origDispose = typeof stagePool.dispose === 'function' ? stagePool.dispose.bind(stagePool) : null;
        stagePool.dispose = () => {
          if (stagePool.interceptorProceduralEnemyPool && typeof stagePool.interceptorProceduralEnemyPool.dispose === 'function') {
            stagePool.interceptorProceduralEnemyPool.dispose();
          }
          if (stagePool.reconDroneProceduralEnemyPool && typeof stagePool.reconDroneProceduralEnemyPool.dispose === 'function') {
            stagePool.reconDroneProceduralEnemyPool.dispose();
          }
          if (stagePool.proceduralEnemyPools) stagePool.proceduralEnemyPools.clear();
          if (typeof window !== 'undefined') {
            if (window.stagePhaseInterceptorEnemyPool === stagePool.interceptorProceduralEnemyPool) window.stagePhaseInterceptorEnemyPool = null;
            if (window.stageInterceptorProceduralEnemyPool === stagePool.interceptorProceduralEnemyPool) window.stageInterceptorProceduralEnemyPool = null;
            if (window.stageReconDroneEnemyPool === stagePool.reconDroneProceduralEnemyPool) window.stageReconDroneEnemyPool = null;
            if (window.stageReconDroneProceduralEnemyPool === stagePool.reconDroneProceduralEnemyPool) window.stageReconDroneProceduralEnemyPool = null;
            if (window.stageProceduralEnemyPools === stagePool.proceduralEnemyPoolMap) window.stageProceduralEnemyPools = null;
            if (window.stageProceduralEnemyPool === stagePool.proceduralEnemyPoolMap) window.stageProceduralEnemyPool = null;
          }
          stagePool.interceptorProceduralEnemyPool = null;
          stagePool.phaseInterceptorProceduralEnemyPool = null;
          stagePool.reconDroneProceduralEnemyPool = null;
          stagePool.proceduralEnemyPoolMap = null;
          stagePool.proceduralEnemyPoolsByType = null;
          if (origDispose) origDispose();
        };
      }
    }

    if (interceptorPool && !interceptorPool._disposed && reconDronePool && !reconDronePool._disposed) {
      activeStageObjectPool = stagePool;
      activeInterceptorProceduralEnemyPool = interceptorPool;
      activeReconDroneProceduralEnemyPool = reconDronePool;
      const summary = buildProceduralPoolsSummary(interceptorPool, reconDronePool);
      if (typeof window !== 'undefined') {
        window.stageProceduralEnemyPools = summary;
        window.stageProceduralEnemyPool = summary;
        window.stagePhaseInterceptorEnemyPool = interceptorPool;
        window.stageInterceptorProceduralEnemyPool = interceptorPool;
        window.stageReconDroneEnemyPool = reconDronePool;
        window.stageReconDroneProceduralEnemyPool = reconDronePool;
      }
      return summary;
    }
  }

  if (
    activeInterceptorProceduralEnemyPool && !activeInterceptorProceduralEnemyPool._disposed &&
    activeReconDroneProceduralEnemyPool && !activeReconDroneProceduralEnemyPool._disposed
  ) {
    return buildProceduralPoolsSummary(activeInterceptorProceduralEnemyPool, activeReconDroneProceduralEnemyPool);
  }
  return null;
}

export const ensureStageProceduralEnemyPool = ensureStageProceduralEnemyPools;

export function getStageProceduralEnemyPools(engineApi = null, scene = null) {
  return ensureStageProceduralEnemyPools(engineApi, scene);
}

export function getStageProceduralEnemyPool(enemyConfig = null, engineApi = null, scene = null) {
  const pools = ensureStageProceduralEnemyPools(engineApi, scene);
  if (!pools) return null;
  if (enemyConfig === null || enemyConfig === undefined) {
    return pools;
  }
  const kind = resolveWarpOriginEnemyKind(enemyConfig);
  return (kind === 'drone_phase_interceptor_3')
    ? pools.drone_phase_interceptor_3
    : pools['recon_drone_2.8m'];
}

/**
 * Spawns a procedural Stage 1 enemy graphic directly from its dedicated separate enemy-type pool
 * (Drone Phase Interceptor Mk.III pool OR Void Recon Drone 2.8m pool).
 */
export function spawnProceduralEnemyFromPool(enemyConfig = null, position = null, quaternion = null, scale = null, engineApi = null, scene = null) {
  const pools = ensureStageProceduralEnemyPools(engineApi, scene);
  const cfg = enemyConfig || (stageConfig.enemies && stageConfig.enemies[0]) || null;
  if (activeStageObjectPool && !activeStageObjectPool._disposed && typeof activeStageObjectPool.spawnProceduralEnemy === 'function') {
    return activeStageObjectPool.spawnProceduralEnemy(cfg, position, quaternion, scale);
  }
  if (pools) {
    const kind = resolveWarpOriginEnemyKind(cfg);
    const targetPool = (kind === 'drone_phase_interceptor_3')
      ? pools.drone_phase_interceptor_3
      : pools['recon_drone_2.8m'];
    if (targetPool && typeof targetPool.spawn === 'function') {
      return targetPool.spawn(position, quaternion, scale);
    }
  }
  return null;
}

/**
 * Returns a procedural Stage 1 enemy graphic back to its own dedicated separate enemy-type pool.
 */
export function despawnProceduralEnemyToPool(mesh, enemyConfig = null, engineApi = null) {
  if (!mesh) return false;
  resetWarpOriginEnemyWeaponDecals(mesh);
  const stagePool = (engineApi && typeof engineApi.getObjectPool === 'function' ? engineApi.getObjectPool() : null)
    || (typeof window !== 'undefined' && window.stageObjectPool)
    || activeStageObjectPool
    || null;
  if (stagePool && !stagePool._disposed && typeof stagePool.despawnProceduralEnemy === 'function') {
    return stagePool.despawnProceduralEnemy(mesh, enemyConfig);
  }
  const kind = resolveWarpOriginEnemyKind(mesh || enemyConfig);
  const targetPool = (kind === 'drone_phase_interceptor_3')
    ? activeInterceptorProceduralEnemyPool
    : activeReconDroneProceduralEnemyPool;
  if (targetPool && !targetPool._disposed && typeof targetPool.despawn === 'function') {
    targetPool.despawn(mesh);
    return true;
  }
  return false;
}

const STAGE_LEVEL_NUM = 1;
const STAGE_TOTAL_WAVES = 10;
const STAGE_WAVE_ENEMIES_MIN = 1;
const STAGE_WAVE_ENEMIES_MAX = 5;
const STAGE_FINAL_WAVE_ENEMIES = 10;
const STAGE_WAVE_INTERVAL_MIN_SEC = 2;
const STAGE_WAVE_INTERVAL_MAX_SEC = 6;
const STAGE6_REAR_AMBUSH_INTERVAL_SEC = 2;

function _rollStageWaveInt(minVal, maxVal) {
  return minVal + Math.floor(Math.random() * (maxVal - minVal + 1));
}

function _buildRandomizedStageWaves() {
  const defenseForWave = () => ({ enemy_shield_hits: 0, enemy_hits_to_destroy: 1 });
  const waves = [];
  let cumMs = 0;
  for (let w = 1; w <= STAGE_TOTAL_WAVES; w++) {
    const enemyCount = (w === STAGE_TOTAL_WAVES)
      ? STAGE_FINAL_WAVE_ENEMIES
      : _rollStageWaveInt(STAGE_WAVE_ENEMIES_MIN, STAGE_WAVE_ENEMIES_MAX);
    const isS6W4 = (STAGE_LEVEL_NUM === 6 && w === 4);
    const isS6W5 = (STAGE_LEVEL_NUM === 6 && w === 5);
    const intervalSec = (w === 1)
      ? 0
      : (isS6W5 ? STAGE6_REAR_AMBUSH_INTERVAL_SEC : _rollStageWaveInt(STAGE_WAVE_INTERVAL_MIN_SEC, STAGE_WAVE_INTERVAL_MAX_SEC));
    cumMs += intervalSec * 1000;
    const spawnSide = isS6W5 ? 'behind' : 'front';
    const def = defenseForWave(w);
    const entry = {
      wave_number: w,
      enemy_count: enemyCount,
      interval_seconds: intervalSec,
      delay_ms: cumMs,
      spawn_side: spawnSide,
      spawnSide,
      spawnBehindPlayer: isS6W5,
      description: `Wave ${w}/${STAGE_TOTAL_WAVES}: ${enemyCount} Enem${enemyCount === 1 ? 'y' : 'ies'}${w > 1 ? ` (${intervalSec}s)` : ''}${isS6W5 ? ' | BEHIND PLAYER (ROTATE 180°)' : (isS6W4 ? ' | IN FRONT OF PLAYER' : '')}`
    };
    if (def) {
      entry.enemy_shield_hits = def.enemy_shield_hits;
      entry.enemy_hits_to_destroy = def.enemy_hits_to_destroy;
    }
    waves.push(entry);
  }
  return waves;
}

function _ensureActiveRandomizedStageWaves(api) {
  const st = api && api.state;
  if (st && Array.isArray(st.stageWaves) && st.stageWaves.length === STAGE_TOTAL_WAVES) {
    st.totalWaves = STAGE_TOTAL_WAVES;
    return st.stageWaves;
  }
  if (api && typeof api.regenerateStageWaves === 'function') {
    const generated = api.regenerateStageWaves(STAGE_LEVEL_NUM);
    if (Array.isArray(generated) && generated.length === STAGE_TOTAL_WAVES) {
      stageConfig.waves = generated;
      stageConfig.total_waves = STAGE_TOTAL_WAVES;
      return generated;
    }
  }
  const fallback = _buildRandomizedStageWaves();
  stageConfig.waves = fallback;
  stageConfig.total_waves = STAGE_TOTAL_WAVES;
  if (st) {
    st.stageWaves = fallback;
    st.totalWaves = STAGE_TOTAL_WAVES;
    st.waveIntervalSeconds = fallback[1] ? fallback[1].interval_seconds : 4;
  }
  return fallback;
}

export function pullEnemyWave(waveNumber = 1, engineApi = null, context = {}) {
  const api = engineApi || (context && context.engineApi);
  if (!api || typeof api.spawnEnemyWaveFromPool !== 'function') return [];

  ensureWarpOriginProceduralEnemies();
  const targetScene = (context && context.scene) || (api && api.scene) || (typeof window !== 'undefined' && window.scene) || null;
  ensureStageProceduralEnemyPools(api, targetScene);

  const waves = _ensureActiveRandomizedStageWaves(api);
  const wNum = Number(waveNumber) || 1;
  const baseWaveCfg = waves.find(w => Number(w.wave_number) === wNum) || waves[wNum - 1] || _buildRandomizedStageWaves()[Math.max(0, Math.min(STAGE_TOTAL_WAVES - 1, wNum - 1))];
  const isS6W4 = (STAGE_LEVEL_NUM === 6 && wNum === 4);
  const isS6W5 = (STAGE_LEVEL_NUM === 6 && wNum === 5);
  const waveCfg = {
    ...baseWaveCfg,
    wave_number: wNum,
    enemy_count: (wNum === STAGE_TOTAL_WAVES)
      ? STAGE_FINAL_WAVE_ENEMIES
      : Math.max(STAGE_WAVE_ENEMIES_MIN, Math.min(STAGE_WAVE_ENEMIES_MAX, Number(baseWaveCfg.enemy_count) || _rollStageWaveInt(STAGE_WAVE_ENEMIES_MIN, STAGE_WAVE_ENEMIES_MAX))),
    interval_seconds: (wNum === 1)
      ? 0
      : (isS6W5
          ? STAGE6_REAR_AMBUSH_INTERVAL_SEC
          : Math.max(STAGE_WAVE_INTERVAL_MIN_SEC, Math.min(STAGE_WAVE_INTERVAL_MAX_SEC, Number(baseWaveCfg.interval_seconds) || _rollStageWaveInt(STAGE_WAVE_INTERVAL_MIN_SEC, STAGE_WAVE_INTERVAL_MAX_SEC)))),
    spawn_side: isS6W5 ? 'behind' : (isS6W4 ? 'front' : (baseWaveCfg.spawn_side || 'front')),
    spawnSide: isS6W5 ? 'behind' : (isS6W4 ? 'front' : (baseWaveCfg.spawnSide || 'front')),
    spawnBehindPlayer: isS6W5 || Boolean(baseWaveCfg.spawnBehindPlayer)
  };

  return api.spawnEnemyWaveFromPool(waveCfg.enemy_count, waveCfg, stageConfig.enemies);
}

export function updateStageWaves(engineApi, context = {}) {
  const api = engineApi || (context && context.engineApi);
  if (!api || !api.state) return;
  ensureWarpOriginProceduralEnemies();
  const st = api.state;
  if (!st.isGameOver) {
    const maxS = (st.maxShield > 0) ? st.maxShield : 100;
    const maxH = (st.maxHealth > 0) ? st.maxHealth : 100;
    if ((st.playerShield || 0) >= maxS - 1e-6 && (st.playerHealth || 0) >= maxH - 1e-6) {
      clearCockpitDecalsIfFullDefense(null, 100, 100);
    }
  }
  if (!st.hasStarted || st.isPaused || st.isGameOver || st.isHyperWarping) return;

  const now = context.now || performance.now();
  const activeEnemies = context.activeEnemies || (typeof api.getActiveEnemies === 'function' ? api.getActiveEnemies() : []);
  const liveActiveEnemies = activeEnemies.filter(e =>
    e && e.isActive !== false && e.mesh &&
    !(e.mesh.userData && e.mesh.userData.inPool) &&
    !(e.mesh.userData && e.mesh.userData.isActive === false)
  );
  const activeWavesList = _ensureActiveRandomizedStageWaves(api);
  const totalWaves = STAGE_TOTAL_WAVES;
  st.totalWaves = totalWaves;
  const requiredKills = Number(
    st.stageRequiredKills !== undefined && st.stageRequiredKills !== null
      ? st.stageRequiredKills
      : (stageConfig.required_enemy_kills ?? 20)
  ) || 0;
  const killsDone = Number(st.stageKills) || 0;

  if (st.currentWave === 0) {
    pullEnemyWave(1, api, context);
  } else if (st.currentWave < totalWaves) {
    const waveElapsed = now - (st.waveStartTime || 0);
    const nextWaveNum = st.currentWave + 1;
    const nextWaveCfg = activeWavesList.find(w => Number(w.wave_number) === nextWaveNum) || activeWavesList[nextWaveNum - 1];
    const isS6W5 = (STAGE_LEVEL_NUM === 6 && nextWaveNum === 5);
    const nextIntervalSec = isS6W5
      ? STAGE6_REAR_AMBUSH_INTERVAL_SEC
      : ((nextWaveCfg && nextWaveCfg.interval_seconds !== undefined && Number(nextWaveCfg.interval_seconds) > 0)
          ? Math.max(STAGE_WAVE_INTERVAL_MIN_SEC, Math.min(STAGE_WAVE_INTERVAL_MAX_SEC, Number(nextWaveCfg.interval_seconds)))
          : _rollStageWaveInt(STAGE_WAVE_INTERVAL_MIN_SEC, STAGE_WAVE_INTERVAL_MAX_SEC));
    const waveIntervalMs = Math.max(STAGE_WAVE_INTERVAL_MIN_SEC * 1000, nextIntervalSec * 1000);
    if (waveElapsed >= waveIntervalMs) {
      pullEnemyWave(nextWaveNum, api, context);
    }
  } else if (requiredKills > 0 && killsDone + liveActiveEnemies.length < requiredKills) {
    const waveElapsed = now - (st.waveStartTime || 0);
    const deficit = Math.min(STAGE_FINAL_WAVE_ENEMIES, requiredKills - (killsDone + liveActiveEnemies.length));
    const minDelay = liveActiveEnemies.length === 0 ? 2000 : 4000;
    if (deficit > 0 && waveElapsed >= minDelay) {
      ensureWarpOriginProceduralEnemies();
      const targetScene = (context && context.scene) || (api && api.scene) || (typeof window !== 'undefined' && window.scene) || null;
      ensureStageProceduralEnemyPools(api, targetScene);
      api.spawnEnemyWaveFromPool(deficit, {
        wave_number: totalWaves,
        enemy_count: deficit,
        interval_seconds: 0,
        enemy_shield_hits: 0,
        enemy_hits_to_destroy: 1,
        isReinforcement: true,
        description: `Reinforcement Wave (${deficit} Hostile${deficit === 1 ? '' : 's'})`
      }, stageConfig.enemies);
    }
  }
}

// =========================================================================
// COCKPIT OVERLAY & IMPACT DECALS MANAGEMENT
// Model: scene_images/screen_decals_spider_web_overlay_4.glb
// Full-screen overlay dynamically scaled via camera FOV for all device viewports.
// Toggleable decals: burn 01-08 for laser burns, strike 01-08 for missile strikes,
// BrokenSpiderWeb Core (on at 0% shield) and BrokenSpiderWeb Screen (on at 0% health
// for 4 seconds before the game over modal displays). Loaded via stage object pool.
// =========================================================================

let activeCockpitCracksMesh = null;
let activeCockpitCracksPool = null;

function getActiveOverlay() {
  if (typeof window !== 'undefined' && window.cockpitOverlayCamera) {
    const onOvCam = window.cockpitOverlayCamera.getObjectByName('cockpit_overlay_object') || window.cockpitOverlayCamera.getObjectByName('cockpit_cracks_overlay');
    if (onOvCam) return onOvCam;
  }
  const cam = (typeof window !== 'undefined' && window.camera) ? window.camera : null;
  if (cam) {
    const onCam = cam.getObjectByName('cockpit_overlay_object') || cam.getObjectByName('cockpit_cracks_overlay');
    if (onCam) return onCam;
  }
  if (activeCockpitCracksMesh) return activeCockpitCracksMesh;
  if (activeCockpitCracksPool && activeCockpitCracksPool.cockpitCracksMesh) {
    return activeCockpitCracksPool.cockpitCracksMesh;
  }
  return null;
}

function getOverlayHostCamera(fallbackCamera = null) {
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

let activeCockpitFlashTimer = null;
let activeCockpitFadeRaf = null;

function convertToLightweightOverlayMaterial(mat, defaultOpacity = 1.0) {
  if (!mat) {
    return new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: defaultOpacity,
      depthTest: false,
      depthWrite: false,
      side: THREE.DoubleSide
    });
  }
  const texMap = mat.map || mat.emissiveMap || null;
  if (texMap) {
    if ('channel' in texMap && texMap.channel < 0) texMap.channel = 0;
    if ('colorSpace' in texMap) texMap.colorSpace = THREE.SRGBColorSpace;
  }
  const baseColor = texMap
    ? new THREE.Color(0xffffff)
    : (mat.color ? mat.color.clone() : (mat.emissive ? mat.emissive.clone() : new THREE.Color(0xffffff)));

  return new THREE.MeshBasicMaterial({
    color: baseColor,
    map: texMap,
    transparent: true,
    opacity: defaultOpacity,
    depthTest: false,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    toneMapped: false
  });
}

export function setupCockpitCracksHierarchy(root, forceReset = false) {
  if (!root) return null;
  root.name = 'cockpit_overlay_object';
  root.visible = true;
  root.userData = root.userData || {};
  root.userData.isCockpitCracks = true;
  root.userData.isCockpitOverlay = true;
  root.userData.isOverlay = true;

  if (!forceReset && root._cockpitDecals && root.userData._cockpitHierarchyInitialized) {
    if (!root._cockpitDecalThreshold) {
      const win = typeof window !== 'undefined' ? window : null;
      root._cockpitDecalThreshold = (win && win.__cockpitDecalThreshold)
        ? win.__cockpitDecalThreshold
        : createDefaultDecalThresholdState(100, 100);
      if (win) win.__cockpitDecalThreshold = root._cockpitDecalThreshold;
    }
    if (!root.userData.decals) {
      Object.defineProperty(root.userData, 'decals', {
        value: root._cockpitDecals,
        writable: true,
        configurable: true,
        enumerable: false
      });
    }
    return root._cockpitDecals;
  }

  const decals = {
    laserBurns: [],
    missileStrikes: [],
    brokenCore: null,
    brokenScreen: null
  };

  root.traverse((child) => {
    if (child.isMesh) {
      child.castShadow = false;
      child.receiveShadow = false;
      child.frustumCulled = false;
      child.renderOrder = 9999;
      child.raycast = () => {};

      if (child.material && (!child.userData._overlayBasicMatConfigured || child.material._ownerMesh !== child)) {
        const srcMat = Array.isArray(child.material) ? child.material[0] : child.material;
        child.material = convertToLightweightOverlayMaterial(srcMat, 1.0);
        child.material._ownerMesh = child;
        child.userData._overlayBasicMatConfigured = true;
      }

      const name = (child.name || '').toLowerCase();

      if (name.includes('solid_back') || name.includes('solid_front') || name.includes('solid_panel')) {
        child.visible = false;
        if (child.material) child.material.opacity = 0.0;
        return;
      }

      if (name.includes('laserburn') || (name.includes('burn') && /\d+/.test(name))) {
        child.visible = false;
        child.renderOrder = 10000;
        if (child.material) child.material.opacity = 0.0;
        child.userData.isDecal = true;
        child.userData.decalType = 'laser';
        decals.laserBurns.push(child);
        return;
      }

      if (name.includes('missilestrike') || (name.includes('strike') && /\d+/.test(name))) {
        child.visible = false;
        child.renderOrder = 10000;
        if (child.material) child.material.opacity = 0.0;
        child.userData.isDecal = true;
        child.userData.decalType = 'missile';
        decals.missileStrikes.push(child);
        return;
      }

      if (name.includes('brokenspiderweb_core') || (name.includes('spiderweb') && name.includes('core'))) {
        child.visible = false;
        child.renderOrder = 10000;
        if (child.material) child.material.opacity = 0.0;
        child.userData.isDecal = true;
        child.userData.decalType = 'core';
        decals.brokenCore = child;
        return;
      }

      if (name.includes('brokenspiderweb_screen') || (name.includes('spiderweb') && name.includes('screen'))) {
        child.visible = false;
        child.renderOrder = 10000;
        if (child.material) child.material.opacity = 0.0;
        child.userData.isDecal = true;
        child.userData.decalType = 'screen';
        decals.brokenScreen = child;
        return;
      }

      if (name.includes('translucent') || name.includes('clear_screen') || name.includes('glass')) {
        child.visible = true;
        child.renderOrder = 9998;
        if (child.material) {
          child.material.opacity = 0.03;
          child.material.transparent = true;
          child.material.depthTest = false;
          child.material.depthWrite = false;
        }
      } else if (name.includes('cyan') || name.includes('accent')) {
        child.visible = true;
        child.renderOrder = 9999;
        if (child.material) {
          child.material.opacity = 0.85;
          child.material.transparent = true;
          child.material.depthTest = false;
          child.material.depthWrite = false;
        }
      } else if (name.includes('frame')) {
        child.visible = true;
        child.renderOrder = 9999;
        if (child.material) {
          child.material.opacity = 0.95;
          child.material.transparent = true;
          child.material.depthTest = false;
          child.material.depthWrite = false;
        }
      }
    }
  });

  decals.laserBurns.sort((a, b) => a.name.localeCompare(b.name));
  decals.missileStrikes.sort((a, b) => a.name.localeCompare(b.name));
  root._cockpitDecals = decals;
  if (forceReset || !root._cockpitDecalThreshold) {
    const win = typeof window !== 'undefined' ? window : null;
    root._cockpitDecalThreshold = (forceReset || !win || !win.__cockpitDecalThreshold)
      ? createDefaultDecalThresholdState(100, 100)
      : win.__cockpitDecalThreshold;
    if (win) win.__cockpitDecalThreshold = root._cockpitDecalThreshold;
  }
  root.userData._cockpitHierarchyInitialized = true;
  Object.defineProperty(root.userData, 'decals', {
    value: decals,
    writable: true,
    configurable: true,
    enumerable: false
  });
  return decals;
}

function getOrInitCockpitDecals(mesh) {
  if (!mesh) return null;
  let decals = mesh._cockpitDecals || (mesh.userData && mesh.userData.decals) || null;
  if (!decals) {
    setupCockpitCracksHierarchy(mesh, false);
    decals = mesh._cockpitDecals || (mesh.userData && mesh.userData.decals) || null;
  }
  return decals;
}

export function detectWeaponDecalType(weaponType = 'laser') {
  if (typeof weaponType === 'string') {
    const s = weaponType.toLowerCase();
    if (/missile|strike|torpedo|rocket|warhead|ordnance|bomb/i.test(s)) {
      return 'missile';
    }
    return 'laser';
  }
  if (weaponType && typeof weaponType === 'object') {
    const parts = [
      weaponType.type,
      weaponType.weaponType,
      weaponType.weapon_type,
      weaponType.weaponName,
      weaponType.weapon_name,
      weaponType.name,
      weaponType.id,
      weaponType.weaponId,
      weaponType.model_url,
      weaponType.mesh && weaponType.mesh.name,
      weaponType.mesh && weaponType.mesh.userData && weaponType.mesh.userData.weaponType,
      weaponType.mesh && weaponType.mesh.userData && weaponType.mesh.userData.weaponId,
      weaponType.userData && weaponType.userData.weaponType,
      weaponType.userData && weaponType.userData.weaponId
    ].filter(v => typeof v === 'string' && v.length > 0);
    if (/missile|strike|torpedo|rocket|warhead|ordnance|bomb/i.test(parts.join(' ').toLowerCase())) {
      return 'missile';
    }
  }
  return 'laser';
}

export function toggleRandomWeaponDecal(mesh, weaponType = 'laser') {
  const target = mesh || getActiveOverlay();
  if (!target) return;
  target.visible = true;
  const decals = getOrInitCockpitDecals(target);
  if (!decals) return;

  const typeStr = detectWeaponDecalType(weaponType);
  const targetList = (typeStr === 'missile') ? decals.missileStrikes : decals.laserBurns;
  if (!targetList || targetList.length === 0) return;

  const inactive = targetList.filter(d => !d.visible || (d.material && d.material.opacity <= 0.05));
  const poolList = inactive.length > 0 ? inactive : targetList;
  const chosen = poolList[Math.floor(Math.random() * poolList.length)];

  if (chosen) {
    chosen.visible = true;
    let p = chosen.parent;
    while (p && p !== target) {
      p.visible = true;
      p = p.parent;
    }
    target.visible = true;
    if (chosen.material) {
      chosen.material.opacity = 1.0;
      chosen.material.transparent = true;
      chosen.material.depthTest = false;
      chosen.material.depthWrite = false;
      chosen.material.needsUpdate = true;
    }
  }
}

export function toggleBrokenCoreDecal(mesh, visible = true) {
  const target = mesh || getActiveOverlay();
  if (!target) return;
  target.visible = true;
  const decals = getOrInitCockpitDecals(target);
  if (decals && decals.brokenCore) {
    const isOn = Boolean(visible);
    decals.brokenCore.visible = isOn;
    if (isOn) {
      let p = decals.brokenCore.parent;
      while (p && p !== target) {
        p.visible = true;
        p = p.parent;
      }
    }
    if (decals.brokenCore.material) {
      decals.brokenCore.material.opacity = isOn ? 1.0 : 0.0;
      decals.brokenCore.material.transparent = true;
      decals.brokenCore.material.depthTest = false;
      decals.brokenCore.material.depthWrite = false;
      decals.brokenCore.material.needsUpdate = true;
    }
  }
}

export function toggleGameOverDecals(mesh, durationMs = 4000) {
  const target = mesh || getActiveOverlay();
  if (!target) return;
  target.visible = true;
  const decals = getOrInitCockpitDecals(target);
  if (decals) {
    if (decals.brokenCore) {
      decals.brokenCore.visible = true;
      if (decals.brokenCore.parent && !decals.brokenCore.parent.visible) decals.brokenCore.parent.visible = true;
      if (decals.brokenCore.material) {
        decals.brokenCore.material.opacity = 1.0;
        decals.brokenCore.material.transparent = true;
        decals.brokenCore.material.depthTest = false;
        decals.brokenCore.material.depthWrite = false;
        decals.brokenCore.material.needsUpdate = true;
      }
    }
    if (decals.brokenScreen) {
      decals.brokenScreen.visible = true;
      if (decals.brokenScreen.parent && !decals.brokenScreen.parent.visible) decals.brokenScreen.parent.visible = true;
      if (decals.brokenScreen.material) {
        decals.brokenScreen.material.opacity = 1.0;
        decals.brokenScreen.material.transparent = true;
        decals.brokenScreen.material.depthTest = false;
        decals.brokenScreen.material.depthWrite = false;
        decals.brokenScreen.material.needsUpdate = true;
      }
    }
  }
}

export function resetCockpitOverlayDecals(mesh) {
  const target = mesh || getActiveOverlay();
  if (target) {
    target.visible = true;
    const decals = getOrInitCockpitDecals(target);
    if (decals) {
      (decals.laserBurns || []).forEach(d => {
        d.visible = false;
        if (d.material) {
          d.material.opacity = 0.0;
          d.material.needsUpdate = true;
        }
      });
      (decals.missileStrikes || []).forEach(d => {
        d.visible = false;
        if (d.material) {
          d.material.opacity = 0.0;
          d.material.needsUpdate = true;
        }
      });
      if (decals.brokenCore) {
        decals.brokenCore.visible = false;
        if (decals.brokenCore.material) {
          decals.brokenCore.material.opacity = 0.0;
          decals.brokenCore.material.needsUpdate = true;
        }
      }
      if (decals.brokenScreen) {
        decals.brokenScreen.visible = false;
        if (decals.brokenScreen.material) {
          decals.brokenScreen.material.opacity = 0.0;
          decals.brokenScreen.material.needsUpdate = true;
        }
      }
    }
    if (typeof target.traverse === 'function') {
      target.traverse((child) => {
        if (child && child.isMesh && child.userData && child.userData.isDecal) {
          child.visible = false;
          if (child.material) {
            child.material.opacity = 0.0;
            child.material.needsUpdate = true;
          }
        }
      });
    }
  }
  resetCockpitDecalThreshold(target);
}

export function flashCockpitCracksOverlay(mesh, durationMs = 280) {
  const target = mesh || getActiveOverlay();
  if (!target) return;
  if (activeCockpitFlashTimer) { clearTimeout(activeCockpitFlashTimer); activeCockpitFlashTimer = null; }
  if (activeCockpitFadeRaf) { cancelAnimationFrame(activeCockpitFadeRaf); activeCockpitFadeRaf = null; }
  target.visible = true;
  if (target.userData && target.userData.is2DOverlay) {
    target.traverse((child) => {
      if (child.isMesh && child.material) {
        child.material.transparent = true;
        child.material.opacity = 0.95;
        child.material.depthTest = false;
        child.material.depthWrite = false;
        child.material.needsUpdate = true;
      }
    });
    activeCockpitFlashTimer = setTimeout(() => {
      const startTime = performance.now();
      const fadeDuration = 100;
      function fade(now) {
        const progress = Math.min(1.0, (now - startTime) / fadeDuration);
        const curOpacity = 0.95 * (1.0 - progress);
        target.traverse((child) => {
          if (child.isMesh && child.material) {
            child.material.opacity = curOpacity;
            child.material.needsUpdate = true;
          }
        });
        if (progress < 1.0) {
          activeCockpitFadeRaf = requestAnimationFrame(fade);
        } else {
          target.visible = false;
        }
      }
      activeCockpitFadeRaf = requestAnimationFrame(fade);
    }, durationMs);
  } else if (typeof document !== 'undefined') {
    const redEdges = document.getElementById('cockpit-edges-red');
    if (redEdges) {
      redEdges.style.opacity = '1.0';
      setTimeout(() => { redEdges.style.opacity = '0'; }, durationMs);
    }
  }
}

export function showGameOverCockpitCracksOverlay(mesh, durationMs = 4000) {
  const target = mesh || getActiveOverlay();
  if (!target) return;
  if (activeCockpitFlashTimer) { clearTimeout(activeCockpitFlashTimer); activeCockpitFlashTimer = null; }
  if (activeCockpitFadeRaf) { cancelAnimationFrame(activeCockpitFadeRaf); activeCockpitFadeRaf = null; }
  target.visible = true;
  toggleGameOverDecals(target, durationMs);
}

function createDefaultDecalThresholdState(shieldPct = 100, healthPct = 100) {
  const s = Math.max(0, Math.min(100, Number.isFinite(shieldPct) ? shieldPct : 100));
  const h = Math.max(0, Math.min(100, Number.isFinite(healthPct) ? healthPct : 100));
  return {
    anchorShieldPct: s,
    anchorHealthPct: h,
    lastObservedShieldPct: s,
    lastObservedHealthPct: h
  };
}

function getDecalThresholdTracker(overlay = null) {
  const target = overlay || getActiveOverlay();
  const win = (typeof window !== 'undefined') ? window : null;
  if (target) {
    if (!target._cockpitDecalThreshold) {
      target._cockpitDecalThreshold = (win && win.__cockpitDecalThreshold)
        ? win.__cockpitDecalThreshold
        : createDefaultDecalThresholdState(100, 100);
    }
    if (win) {
      win.__cockpitDecalThreshold = target._cockpitDecalThreshold;
    }
    return target._cockpitDecalThreshold;
  }
  if (win) {
    if (!win.__cockpitDecalThreshold) {
      win.__cockpitDecalThreshold = createDefaultDecalThresholdState(100, 100);
    }
    return win.__cockpitDecalThreshold;
  }
  return createDefaultDecalThresholdState(100, 100);
}

export function getAvailableCockpitDecalCount(overlay = null) {
  const target = overlay || getActiveOverlay();
  if (!target) return 18;
  let decals = target._cockpitDecals || (target.userData && target.userData.decals) || null;
  if (!decals && typeof setupCockpitCracksHierarchy === 'function') {
    setupCockpitCracksHierarchy(target, false);
    decals = target._cockpitDecals || (target.userData && target.userData.decals) || null;
  }
  if (!decals) return 18;
  const count =
    (Array.isArray(decals.laserBurns) ? decals.laserBurns.length : 0) +
    (Array.isArray(decals.missileStrikes) ? decals.missileStrikes.length : 0) +
    (decals.brokenCore ? 1 : 0) +
    (decals.brokenScreen ? 1 : 0);
  return count > 0 ? count : 18;
}

export function resetCockpitDecalThreshold(overlay = null) {
  const fresh = createDefaultDecalThresholdState(100, 100);
  const target = overlay || getActiveOverlay();
  if (target) {
    target._cockpitDecalThreshold = fresh;
  }
  if (typeof window !== 'undefined') {
    window.__cockpitDecalThreshold = fresh;
  }
  return fresh;
}

export function getActiveCockpitDecalNames(overlay = null) {
  const target = overlay || getActiveOverlay();
  const activeNames = [];
  const seen = new Set();
  if (!target) return activeNames;
  const pushIfActive = (d) => {
    if (!d || !d.name) return;
    const isOn = Boolean(d.visible) && (!d.material || d.material.opacity === undefined || d.material.opacity > 0.001);
    if (isOn && !seen.has(d.name)) {
      seen.add(d.name);
      activeNames.push(d.name);
    }
  };
  const decals = target._cockpitDecals || (target.userData && target.userData.decals) || null;
  if (decals) {
    (Array.isArray(decals.laserBurns) ? decals.laserBurns : []).forEach(pushIfActive);
    (Array.isArray(decals.missileStrikes) ? decals.missileStrikes : []).forEach(pushIfActive);
    if (decals.brokenCore) pushIfActive(decals.brokenCore);
    if (decals.brokenScreen) pushIfActive(decals.brokenScreen);
  }
  if (typeof target.traverse === 'function') {
    target.traverse((child) => {
      if (child && child.isMesh && ((child.userData && child.userData.isDecal) || /decal/i.test(child.name || ''))) {
        pushIfActive(child);
      }
    });
  }
  return activeNames;
}

export function restoreCockpitOverlayDecals(mesh, activeDecalNames = [], thresholdState = null) {
  const target = mesh || getActiveOverlay();
  if (!target) return [];
  target.visible = true;
  const decals = getOrInitCockpitDecals(target);
  const exactSet = new Set();
  const lowerSet = new Set();
  if (Array.isArray(activeDecalNames)) {
    activeDecalNames.forEach((n) => {
      if (typeof n !== 'string') return;
      const trimmed = n.trim();
      if (!trimmed) return;
      exactSet.add(trimmed);
      lowerSet.add(trimmed.toLowerCase());
    });
  }
  const restored = [];
  const applyDecal = (d) => {
    if (!d || !d.isMesh) return;
    const dName = d.name || '';
    const shouldBeOn = Boolean(dName) && (exactSet.has(dName) || lowerSet.has(dName.toLowerCase()));
    d.visible = shouldBeOn;
    if (shouldBeOn) {
      let p = d.parent;
      while (p && p !== target) {
        p.visible = true;
        p = p.parent;
      }
      target.visible = true;
      if (!restored.includes(dName)) restored.push(dName);
    }
    if (d.material) {
      d.material.opacity = shouldBeOn ? 1.0 : 0.0;
      d.material.transparent = true;
      d.material.depthTest = false;
      d.material.depthWrite = false;
      d.material.needsUpdate = true;
    }
  };
  if (decals) {
    (Array.isArray(decals.laserBurns) ? decals.laserBurns : []).forEach(applyDecal);
    (Array.isArray(decals.missileStrikes) ? decals.missileStrikes : []).forEach(applyDecal);
    if (decals.brokenCore) applyDecal(decals.brokenCore);
    if (decals.brokenScreen) applyDecal(decals.brokenScreen);
  }
  if (typeof target.traverse === 'function') {
    target.traverse((child) => {
      if (child && child.isMesh && ((child.userData && child.userData.isDecal) || /decal/i.test(child.name || ''))) {
        applyDecal(child);
      }
    });
  }
  if (thresholdState && typeof thresholdState === 'object') {
    const nextTracker = {
      anchorShieldPct: Number.isFinite(Number(thresholdState.anchorShieldPct)) ? Math.max(0, Math.min(100, Number(thresholdState.anchorShieldPct))) : 100,
      anchorHealthPct: Number.isFinite(Number(thresholdState.anchorHealthPct)) ? Math.max(0, Math.min(100, Number(thresholdState.anchorHealthPct))) : 100,
      lastObservedShieldPct: Number.isFinite(Number(thresholdState.lastObservedShieldPct)) ? Math.max(0, Math.min(100, Number(thresholdState.lastObservedShieldPct))) : 100,
      lastObservedHealthPct: Number.isFinite(Number(thresholdState.lastObservedHealthPct)) ? Math.max(0, Math.min(100, Number(thresholdState.lastObservedHealthPct))) : 100
    };
    target._cockpitDecalThreshold = nextTracker;
    if (typeof window !== 'undefined') window.__cockpitDecalThreshold = nextTracker;
  }
  return restored;
}

export function hasAnyCockpitDecalActive(overlay = null) {
  const target = overlay || getActiveOverlay();
  if (!target) return false;
  const decals = target._cockpitDecals || (target.userData && target.userData.decals) || null;
  if (decals) {
    const list = [
      ...(Array.isArray(decals.laserBurns) ? decals.laserBurns : []),
      ...(Array.isArray(decals.missileStrikes) ? decals.missileStrikes : []),
      decals.brokenCore,
      decals.brokenScreen
    ];
    for (let i = 0; i < list.length; i++) {
      const d = list[i];
      if (!d) continue;
      if (d.visible || (d.material && d.material.opacity > 0.001)) {
        return true;
      }
    }
  }
  let found = false;
  if (typeof target.traverse === 'function') {
    target.traverse((child) => {
      if (found) return;
      if (child && child.isMesh && child.userData && child.userData.isDecal) {
        if (child.visible || (child.material && child.material.opacity > 0.001)) {
          found = true;
        }
      }
    });
  }
  return found;
}

export function clearCockpitDecalsIfFullDefense(overlay = null, shieldPct = null, healthPct = null) {
  const EPS = 1e-6;
  const st = (typeof window !== 'undefined' && window.state) ? window.state : null;
  if (st && st.isGameOver) return false;

  const maxS = (st && st.maxShield > 0) ? st.maxShield : 100;
  const maxH = (st && st.maxHealth > 0) ? st.maxHealth : 100;

  const sPct = (typeof shieldPct === 'number' && Number.isFinite(shieldPct))
    ? Math.max(0, Math.min(100, shieldPct))
    : ((st && typeof st.playerShield === 'number') ? Math.max(0, Math.min(100, (st.playerShield / maxS) * 100)) : null);
  const hPct = (typeof healthPct === 'number' && Number.isFinite(healthPct))
    ? Math.max(0, Math.min(100, healthPct))
    : ((st && typeof st.playerHealth === 'number') ? Math.max(0, Math.min(100, (st.playerHealth / maxH) * 100)) : null);

  if (sPct === null || hPct === null) return false;
  if (sPct < 100 - EPS || hPct < 100 - EPS) return false;

  const target = overlay || getActiveOverlay();
  let cleared = false;
  if (target && hasAnyCockpitDecalActive(target)) {
    resetCockpitOverlayDecals(target);
    resetCockpitDecalThreshold(target);
    cleared = true;
  } else if (target) {
    const tracker = getDecalThresholdTracker(target);
    tracker.anchorShieldPct = 100;
    tracker.anchorHealthPct = 100;
    tracker.lastObservedShieldPct = 100;
    tracker.lastObservedHealthPct = 100;
  }

  if (typeof document !== 'undefined') {
    const htmlOverlay = document.getElementById('cockpit-cracks-overlay');
    if (htmlOverlay && htmlOverlay.style.opacity && htmlOverlay.style.opacity !== '0') {
      htmlOverlay.style.opacity = '0';
      cleared = true;
    }
  }
  return cleared;
}

export function syncCockpitDecalThreshold(overlay = null, shieldPct = null, healthPct = null) {
  const EPS = 1e-6;
  const target = overlay || getActiveOverlay();
  const tracker = getDecalThresholdTracker(target);
  const st = (typeof window !== 'undefined' && window.state) ? window.state : null;
  const maxS = (st && st.maxShield > 0) ? st.maxShield : 100;
  const maxH = (st && st.maxHealth > 0) ? st.maxHealth : 100;

  if (typeof shieldPct === 'number' && Number.isFinite(shieldPct)) {
    const sPct = Math.max(0, Math.min(100, shieldPct));
    if (sPct > tracker.lastObservedShieldPct + EPS || sPct >= 100 - EPS) {
      tracker.anchorShieldPct = sPct;
    }
    tracker.lastObservedShieldPct = sPct;
  } else if (st && typeof st.playerShield === 'number') {
    const sPct = Math.max(0, Math.min(100, (st.playerShield / maxS) * 100));
    if (sPct > tracker.lastObservedShieldPct + EPS || sPct >= 100 - EPS) {
      tracker.anchorShieldPct = sPct;
    }
    tracker.lastObservedShieldPct = sPct;
  }

  if (typeof healthPct === 'number' && Number.isFinite(healthPct)) {
    const hPct = Math.max(0, Math.min(100, healthPct));
    if (hPct > tracker.lastObservedHealthPct + EPS || hPct >= 100 - EPS) {
      tracker.anchorHealthPct = hPct;
    }
    tracker.lastObservedHealthPct = hPct;
  } else if (st && typeof st.playerHealth === 'number') {
    const hPct = Math.max(0, Math.min(100, (st.playerHealth / maxH) * 100));
    if (hPct > tracker.lastObservedHealthPct + EPS || hPct >= 100 - EPS) {
      tracker.anchorHealthPct = hPct;
    }
    tracker.lastObservedHealthPct = hPct;
  }

  if ((!st || !st.isGameOver) && tracker.lastObservedShieldPct >= 100 - EPS && tracker.lastObservedHealthPct >= 100 - EPS) {
    clearCockpitDecalsIfFullDefense(target, tracker.lastObservedShieldPct, tracker.lastObservedHealthPct);
  }

  return tracker;
}

export function evaluateWeaponDecalThreshold(overlay = null, damageContext = null) {
  const EPS = 1e-6;
  const target = overlay || getActiveOverlay();
  const tracker = getDecalThresholdTracker(target);
  const availableDecals = getAvailableCockpitDecalCount(target);
  const stepPct = 100 / Math.max(1, availableDecals);

  const ctx = (damageContext && typeof damageContext === 'object') ? damageContext : {};
  const st = (typeof window !== 'undefined' && window.state) ? window.state : null;
  const maxShield = (typeof ctx.maxShield === 'number' && ctx.maxShield > 0)
    ? ctx.maxShield
    : ((st && st.maxShield > 0) ? st.maxShield : 100);
  const maxHealth = (typeof ctx.maxHealth === 'number' && ctx.maxHealth > 0)
    ? ctx.maxHealth
    : ((st && st.maxHealth > 0) ? st.maxHealth : 100);

  const rawShieldAfter = (typeof ctx.shieldAfter === 'number' && Number.isFinite(ctx.shieldAfter))
    ? (ctx.shieldAfter / maxShield) * 100
    : ((st && typeof st.playerShield === 'number') ? (st.playerShield / maxShield) * 100 : tracker.lastObservedShieldPct);
  const rawHealthAfter = (typeof ctx.healthAfter === 'number' && Number.isFinite(ctx.healthAfter))
    ? (ctx.healthAfter / maxHealth) * 100
    : ((st && typeof st.playerHealth === 'number') ? (st.playerHealth / maxHealth) * 100 : tracker.lastObservedHealthPct);

  const shieldAfterPct = Math.max(0, Math.min(100, rawShieldAfter));
  const healthAfterPct = Math.max(0, Math.min(100, rawHealthAfter));

  const shieldBeforePct = (typeof ctx.shieldBefore === 'number' && Number.isFinite(ctx.shieldBefore))
    ? Math.max(0, Math.min(100, (ctx.shieldBefore / maxShield) * 100))
    : tracker.lastObservedShieldPct;
  const healthBeforePct = (typeof ctx.healthBefore === 'number' && Number.isFinite(ctx.healthBefore))
    ? Math.max(0, Math.min(100, (ctx.healthBefore / maxHealth) * 100))
    : tracker.lastObservedHealthPct;

  if (shieldBeforePct > tracker.lastObservedShieldPct + EPS) {
    tracker.anchorShieldPct = shieldBeforePct;
  }
  if (healthBeforePct > tracker.lastObservedHealthPct + EPS) {
    tracker.anchorHealthPct = healthBeforePct;
  }
  if (shieldAfterPct > tracker.lastObservedShieldPct + EPS) {
    tracker.anchorShieldPct = shieldAfterPct;
  }
  if (healthAfterPct > tracker.lastObservedHealthPct + EPS) {
    tracker.anchorHealthPct = healthAfterPct;
  }

  const shieldReduced = shieldAfterPct < shieldBeforePct - EPS;
  const healthReduced = healthAfterPct < healthBeforePct - EPS;

  let shouldTrigger = false;
  if (shieldReduced) {
    const shieldDrop = tracker.anchorShieldPct - shieldAfterPct;
    if (shieldDrop >= stepPct - EPS) {
      const stepsCrossed = Math.floor((shieldDrop + EPS) / stepPct);
      tracker.anchorShieldPct = Math.max(0, tracker.anchorShieldPct - stepsCrossed * stepPct);
      shouldTrigger = true;
    }
  }
  if (healthReduced) {
    const healthDrop = tracker.anchorHealthPct - healthAfterPct;
    if (healthDrop >= stepPct - EPS) {
      const stepsCrossed = Math.floor((healthDrop + EPS) / stepPct);
      tracker.anchorHealthPct = Math.max(0, tracker.anchorHealthPct - stepsCrossed * stepPct);
      shouldTrigger = true;
    }
  }

  tracker.lastObservedShieldPct = shieldAfterPct;
  tracker.lastObservedHealthPct = healthAfterPct;

  if ((!st || !st.isGameOver) && shieldAfterPct >= 100 - EPS && healthAfterPct >= 100 - EPS) {
    shouldTrigger = false;
    clearCockpitDecalsIfFullDefense(target, shieldAfterPct, healthAfterPct);
  }

  return {
    shouldTrigger,
    availableDecals,
    stepPct,
    shieldAfterPct,
    healthAfterPct,
    anchorShieldPct: tracker.anchorShieldPct,
    anchorHealthPct: tracker.anchorHealthPct
  };
}

export async function setupCockpitCracksOverlay(camera, pool = null, scene = null) {
  const fovCam = camera || (typeof window !== 'undefined' ? window.camera : null);
  const hostCam = getOverlayHostCamera(fovCam);
  if (!pool && typeof window !== 'undefined' && window.stageObjectPool) {
    pool = window.stageObjectPool;
  }

  if (pool) {
    activeCockpitCracksPool = pool;
    if (pool.cockpitOverlayReadyPromise) {
      try { await pool.cockpitOverlayReadyPromise; } catch (_) {}
    }
    if (typeof pool.getCockpitCracksOverlay === 'function') {
      activeCockpitCracksMesh = pool.getCockpitCracksOverlay(fovCam);
      if (activeCockpitCracksMesh) {
        if (hostCam) {
          const otherCam = (typeof window !== 'undefined')
            ? ((hostCam === window.cockpitOverlayCamera) ? fovCam : window.cockpitOverlayCamera)
            : null;
          if (otherCam) {
            const stray = otherCam.getObjectByName('cockpit_overlay_object') || otherCam.getObjectByName('cockpit_cracks_overlay');
            if (stray && stray !== activeCockpitCracksMesh) otherCam.remove(stray);
          }
          if (activeCockpitCracksMesh.parent && activeCockpitCracksMesh.parent !== hostCam) {
            activeCockpitCracksMesh.parent.remove(activeCockpitCracksMesh);
          }
          if (activeCockpitCracksMesh.parent !== hostCam) {
            hostCam.add(activeCockpitCracksMesh);
          }
        }
        setupCockpitCracksHierarchy(activeCockpitCracksMesh, false);
        fitCockpitCracksToCamera(activeCockpitCracksMesh, fovCam || hostCam);
        if (typeof window !== 'undefined' && typeof window.applyPendingWormholeCarryoverDecals === 'function') {
          window.applyPendingWormholeCarryoverDecals(activeCockpitCracksMesh);
        }
        clearCockpitDecalsIfFullDefense(activeCockpitCracksMesh);
        return activeCockpitCracksMesh;
      }
    }
  }

  const existing = getActiveOverlay();
  if (existing) {
    activeCockpitCracksMesh = existing;
    if (hostCam) {
      if (existing.parent && existing.parent !== hostCam) {
        existing.parent.remove(existing);
      }
      if (existing.parent !== hostCam) {
        hostCam.add(existing);
      }
    }
    fitCockpitCracksToCamera(activeCockpitCracksMesh, fovCam || hostCam);
    if (typeof window !== 'undefined' && typeof window.applyPendingWormholeCarryoverDecals === 'function') {
      window.applyPendingWormholeCarryoverDecals(activeCockpitCracksMesh);
    }
    clearCockpitDecalsIfFullDefense(activeCockpitCracksMesh);
    return activeCockpitCracksMesh;
  }

  return activeCockpitCracksMesh;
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
export const setupCockpitOverlayHierarchy = setupCockpitCracksHierarchy;

export function triggerCockpitCracksHit(weapon = null, durationMs = 280, damageContext = null) {
  const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
  if (weapon && typeof weapon === 'object') {
    const lastEval = weapon._decalEvaluatedAt || weapon._decalTriggeredAt || 0;
    if (lastEval && (now - lastEval) < 50) return false;
    weapon._decalEvaluatedAt = now;
    weapon._decalTriggeredAt = now;
    weapon._decalTriggered = true;
  }
  let weaponType = 'laser';
  if (typeof weapon === 'string') {
    const s = weapon.toLowerCase();
    if (/missile|strike|torpedo|rocket|warhead|ordnance|bomb/i.test(s)) {
      weaponType = 'missile';
    }
  } else if (weapon && typeof weapon === 'object') {
    const s = [
      weapon.type,
      weapon.weaponType,
      weapon.weapon_type,
      weapon.weaponName,
      weapon.weapon_name,
      weapon.name,
      weapon.id,
      weapon.weaponId,
      weapon.model_url
    ].filter(Boolean).join(' ').toLowerCase();
    if (/missile|strike|torpedo|rocket|warhead|ordnance|bomb/i.test(s)) {
      weaponType = 'missile';
    }
  }

  const overlay = getActiveOverlay();
  const evalResult = evaluateWeaponDecalThreshold(overlay, damageContext);
  const st = (typeof window !== 'undefined' && window.state) ? window.state : null;
  if ((!st || !st.isGameOver) && evalResult.shieldAfterPct >= 100 - 1e-6 && evalResult.healthAfterPct >= 100 - 1e-6) {
    clearCockpitDecalsIfFullDefense(overlay, evalResult.shieldAfterPct, evalResult.healthAfterPct);
    return false;
  }
  if (evalResult.shouldTrigger) {
    if (overlay) {
      toggleRandomWeaponDecal(overlay, weaponType);
    }
  }

  if (typeof document !== 'undefined') {
    const redEdges = document.getElementById('cockpit-edges-red');
    if (redEdges) {
      redEdges.style.opacity = '1.0';
      setTimeout(() => {
        redEdges.style.opacity = '0';
      }, durationMs);
    }
  }
  return evalResult.shouldTrigger;
}

export function triggerShieldDepletedCockpitCracks(visible = true) {
  const overlay = getActiveOverlay();
  if (overlay) {
    toggleBrokenCoreDecal(overlay, visible);
  }
}

export function triggerGameOverCockpitCracks(durationMs = 4000) {
  const overlay = getActiveOverlay();
  if (overlay) {
    toggleGameOverDecals(overlay, durationMs);
  }
  if (typeof document !== 'undefined') {
    const redEdges = document.getElementById('cockpit-edges-red');
    if (redEdges) {
      redEdges.style.opacity = '1.0';
    }
  }
}

export function hideCockpitCracks() {
  const overlay = getActiveOverlay();
  if (overlay) {
    resetCockpitOverlayDecals(overlay);
  }
  resetCockpitDecalThreshold(overlay);
  if (typeof document !== 'undefined') {
    const redEdges = document.getElementById('cockpit-edges-red');
    if (redEdges) {
      redEdges.style.opacity = '0';
    }
  }
}

export function getActiveCockpitCracksOverlay() {
  return getActiveOverlay();
}

export function handleStageEvent(eventName, payload, engineApi) {
  console.log('[Stage 1: ' + "Warp Origin" + '] Event received: ' + eventName, payload);
  if (eventName === "Warp Horizon Jump Gate Initialized") {
    if (engineApi && typeof engineApi.showToast === 'function') {
      engineApi.showToast("🏆 STAGE 1 OBJECTIVE COMPLETE: Warp Horizon Jump Gate Initialized");
    }
  }
}

export function setupDesktopPointerCapture(engineApi) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false;
  const controls = (stageConfig && stageConfig.controls) ? stageConfig.controls : {};
  const pointerLockEnabled = controls.enablePointerLock === true || controls.enablePointerLock === 'true';
  if (!pointerLockEnabled) return false;

  const isMobile = (engineApi && typeof engineApi.isMobileInUse === 'function')
    ? engineApi.isMobileInUse()
    : (typeof window.isMobileInUse === 'function' ? window.isMobileInUse() : false);
  if (isMobile) return false;

  // Bind desktop click-to-capture and ESC-to-release coordinator once across all stage transitions
  if (!window._wormholeDesktopPointerCaptureBound) {
    const getTargetContainer = () => {
      if (engineApi && typeof engineApi.getCanvasContainer === 'function') {
        const c = engineApi.getCanvasContainer();
        if (c) return c;
      }
      return document.getElementById('webgl-container');
    };

    const isInteractiveTarget = (target) => {
      if (!target || typeof target.closest !== 'function') return false;
      return !!target.closest(
        '#game-over-modal, #game-countdown-overlay, .device-modal-overlay, ' +
        '#left-drawer-container, #top-drawer-container, #bottom-drawer-container, ' +
        '#mobile-touch-controls, #unsupported-device-modal, .weapon-wheel-overlay, ' +
        '#wormhole-splash-screen, .hud-weapon-pill, .hud-btn, .drawer-pause-btn, ' +
        '.hud-pause-icon-btn, .hud-exit-icon-btn, button, input, select, textarea, a, [role="button"], [role="tab"]'
      );
    };

    const canCaptureNow = () => {
      const st = window.state;
      if (!st) return false;
      if (st.isPaused || st.isGameOver || st.isCountdownActive || st.isXR) return false;
      if (st.desktopPointerLockEnabled === false) return false;
      if (typeof window.isMobileInUse === 'function' && window.isMobileInUse()) return false;
      const splash = document.getElementById('wormhole-splash-screen');
      if (splash && splash.parentNode && window.getComputedStyle(splash).display !== 'none' && !splash.classList.contains('splash-fade-out')) {
        return false;
      }
      const wheel = document.getElementById('weapon-wheel-overlay');
      if (wheel && window.getComputedStyle(wheel).display === 'flex') return false;
      return true;
    };

    const triggerCapture = () => {
      if (!canCaptureNow()) return false;
      if (typeof window.requestCrosshairCapture === 'function') {
        return window.requestCrosshairCapture(false, { fromUserGesture: true, source: 'desktop-stage' });
      }
      const targetEl = getTargetContainer();
      if (targetEl && document.pointerLockElement !== targetEl && typeof targetEl.requestPointerLock === 'function') {
        try {
          const p = targetEl.requestPointerLock();
          if (p && typeof p.catch === 'function') p.catch(() => {});
          return true;
        } catch (e) {}
      }
      return false;
    };

    const triggerRelease = (reason = 'escape') => {
      if (typeof window.releaseCrosshairCapture === 'function') {
        window.releaseCrosshairCapture(reason);
        return;
      }
      if (document.pointerLockElement && typeof document.exitPointerLock === 'function') {
        try { document.exitPointerLock(); } catch (e) {}
      }
      if (window.state) {
        window.state.isPointerLocked = false;
        window.state.isLeftMouseDown = false;
        window.state.isRightMouseDown = false;
        window.state.isMouseDown = false;
        window.state.lastPointerLockExitTime = performance.now();
      }
      if (document.body) {
        document.body.classList.remove('crosshair-captured');
      }
    };

    // Capture mouse cursor into crosshair on gameplay click
    window.addEventListener('click', (e) => {
      if (e.button !== 0) return;
      if (e.pointerType === 'touch' || (e.sourceCapabilities && e.sourceCapabilities.firesTouchEvents)) return;
      if (isInteractiveTarget(e.target)) return;
      if (!canCaptureNow()) return;
      const targetEl = getTargetContainer();
      const alreadyLocked = !!(document.pointerLockElement && targetEl && (document.pointerLockElement === targetEl || targetEl.contains(document.pointerLockElement)));
      if (!alreadyLocked || (window.state && !window.state.isPointerLocked)) {
        triggerCapture();
      }
    }, false);

    // Release captured mouse cursor immediately when Escape key is pressed
    window.addEventListener('keydown', (e) => {
      if (e.code !== 'Escape' && e.key !== 'Escape') return;
      const st = window.state;
      const targetEl = getTargetContainer();
      const lockedNow = !!(document.pointerLockElement && (!targetEl || document.pointerLockElement === targetEl || targetEl.contains(document.pointerLockElement)));
      if (lockedNow || (st && st.isPointerLocked)) {
        e.preventDefault();
        e.stopPropagation();
        triggerRelease('escape');
      }
    }, true);

    window._wormholeDesktopPointerCaptureBound = true;
    window._wormholeDesktopTriggerCapture = triggerCapture;
    window._wormholeDesktopTriggerRelease = triggerRelease;
  }

  // On every desktop stage entry, synchronize and arm pointer capture cleanly
  const stageTag = 'stage_' + (stageConfig && (stageConfig.stage_level || (stageConfig.meta && stageConfig.meta.level)) ? (stageConfig.stage_level || stageConfig.meta.level) : 1) + '_applyStage';
  if (engineApi && typeof engineApi.armDesktopPointerCapture === 'function') {
    engineApi.armDesktopPointerCapture(stageTag);
  } else if (typeof window.armDesktopPointerCaptureForStage === 'function') {
    window.armDesktopPointerCaptureForStage(stageTag);
  } else if (typeof window.requestCrosshairCapture === 'function' && window.state && window.state.hasStarted && !window.state.isPaused && !window.state.isGameOver && !window.state.isCountdownActive) {
    window.requestCrosshairCapture(false, { source: stageTag });
  }

  return true;
}

export function setupMobileLeftPadCenterSnap(engineApi) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false;
  const controls = (stageConfig && stageConfig.controls) ? stageConfig.controls : {};
  const enabled = controls.tapLeftStickSnapsToCenterAimGrid !== false && controls.tapLeftStickSnapsToCenterAimGrid !== 'false';
  if (!enabled) return false;

  if (engineApi && typeof engineApi.setMobileLeftPadTapCenterSnap === 'function') {
    engineApi.setMobileLeftPadTapCenterSnap(true);
  } else if (typeof window.setMobileLeftPadTapCenterSnap === 'function') {
    window.setMobileLeftPadTapCenterSnap(true);
  } else if (window.state) {
    window.state.mobileLeftPadTapCenterSnapEnabled = true;
  }

  const speedCurve = controls.aimGridSpeedCurve || { centerMultiplier: 4.0, midMultiplier: 2.0, edgeMultiplier: 1.0 };
  if (engineApi && typeof engineApi.setMobileAimGridSpeedCurve === 'function') {
    engineApi.setMobileAimGridSpeedCurve(speedCurve);
  } else if (typeof window.setMobileAimGridSpeedCurve === 'function') {
    window.setMobileAimGridSpeedCurve(speedCurve);
  } else if (window.state) {
    window.state.mobileAimGridSpeedCurve = speedCurve;
  }

  if (typeof window.updateMobileSnapGrid === 'function' && window.snapGrid && (!window.snapGrid.cellWidth || !window.snapGrid.cellHeight)) {
    window.updateMobileSnapGrid();
  }

  window.snapMobileCrosshairToCenterAimGrid = (opts = { source: 'mobile-stage' }) => {
    if (engineApi && typeof engineApi.snapCrosshairToCenterAimGrid === 'function') {
      return engineApi.snapCrosshairToCenterAimGrid(opts);
    }
    if (typeof window.snapCrosshairToCenterAimGrid === 'function') {
      return window.snapCrosshairToCenterAimGrid(opts);
    }
    return null;
  };

  return true;
}

export function setupMobileAutoFullscreen(engineApi) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false;
  const controls = (stageConfig && stageConfig.controls) ? stageConfig.controls : {};
  const enabled = controls.autoFullscreenOnLaunch !== false && controls.autoFullscreenOnLaunch !== 'false';
  const splashFs = controls.autoFullscreenOnSplash !== false && controls.autoFullscreenOnSplash !== 'false';
  const exitOnX = controls.exitFullscreenOnXButton !== false && controls.exitFullscreenOnXButton !== 'false';
  const xReturnsHome = controls.xButtonExitsFullscreenAndReturnsHome !== false && controls.xButtonExitsFullscreenAndReturnsHome !== 'false';
  const swipeToggles = (controls.swipeLeftTogglesFullscreen !== false && controls.swipeLeftTogglesFullscreen !== 'false')
    && (controls.exitFullscreenOnSwipeLeft !== false && controls.exitFullscreenOnSwipeLeft !== 'false');
  const cfg = {
    enabled,
    autoFullscreenOnLaunch: enabled,
    autoFullscreenOnSplash: splashFs,
    exitOnX,
    exitFullscreenOnXButton: exitOnX,
    xButtonReturnsHome: xReturnsHome,
    xButtonExitsFullscreenAndReturnsHome: xReturnsHome,
    exitOnSwipeLeft: swipeToggles,
    exitFullscreenOnSwipeLeft: swipeToggles,
    swipeLeftTogglesFullscreen: swipeToggles
  };

  if (engineApi && typeof engineApi.setMobileAutoFullscreenConfig === 'function') {
    engineApi.setMobileAutoFullscreenConfig(cfg);
  } else if (typeof window.setMobileAutoFullscreenConfig === 'function') {
    window.setMobileAutoFullscreenConfig(cfg);
  } else if (window.state) {
    window.state.mobileAutoFullscreenEnabled = enabled;
    window.state.mobileAutoFullscreenOnSplash = splashFs;
    window.state.mobileExitFullscreenOnX = exitOnX;
    window.state.mobileXButtonReturnsHome = xReturnsHome;
    window.state.mobileExitFullscreenOnSwipeLeft = swipeToggles;
    window.state.mobileSwipeLeftTogglesFullscreen = swipeToggles;
  }

  if (enabled && splashFs && typeof window.activateSplashMobileFullscreen === 'function') {
    window.activateSplashMobileFullscreen();
  }

  return enabled;
}

export function applyStage(engineApi) {
  if (!engineApi) return stageConfig;
  console.log('[Stage 1: ' + "Warp Origin" + '] Applying Mobile Profile configuration...');

  if (typeof engineApi.setThemeColors === 'function') {
    engineApi.setThemeColors(stageConfig.visual);
  }
  if (typeof engineApi.setHudStatus === 'function') {
    engineApi.setHudStatus("STAGE 1: WARP ORIGIN [MOBILE]");
  }
  if (typeof engineApi.setFlightConfig === 'function') {
    engineApi.setFlightConfig(stageConfig.visual.flight);
  }
  if (typeof engineApi.setWeapons === 'function') {
    engineApi.setWeapons(stageConfig.weapons);
  }
  if (typeof engineApi.setEnemies === 'function') {
    engineApi.setEnemies(stageConfig.enemies);
  }
  ensureWarpOriginProceduralEnemies();
  if (typeof engineApi.setPowerups === 'function' && stageConfig.powerups) {
    engineApi.setPowerups(stageConfig.powerups);
  }
  if (typeof engineApi.setEnvironment === 'function' && stageConfig.environment) {
    engineApi.setEnvironment(stageConfig.environment);
  }
  if (typeof engineApi.setStageObjectives === 'function') {
    engineApi.setStageObjectives(stageConfig.objectives || []);
  }
  if (typeof engineApi.setDeviceControls === 'function') {
    engineApi.setDeviceControls(stageConfig.controls);
  }
  if (typeof engineApi.setEnemyMovementHandler === 'function') {
    engineApi.setEnemyMovementHandler(updateEnemyMovement);
  }
  if (typeof engineApi.setEnemyWeaponHandler === 'function') {
    engineApi.setEnemyWeaponHandler(fireEnemyWeapon);
  }
  if (typeof engineApi.setStageWaveHandler === 'function') {
    engineApi.setStageWaveHandler(updateStageWaves);
  }
  if (typeof engineApi.showToast === 'function') {
    engineApi.showToast("🚀 STAGE 1: WARP ORIGIN [MOBILE] LOADED");
  }

  // --- Bind Stage 1's Two Separate Procedural Enemy Pools & Mount Cockpit Overlay via Pool ---
  const camera = (engineApi && engineApi.camera) || (typeof window !== 'undefined' && window.camera);
  const scene = (engineApi && engineApi.scene) || (typeof window !== 'undefined' && window.scene);
  const proceduralEnemyPools = ensureStageProceduralEnemyPools(engineApi, scene);
  const pool = (engineApi && typeof engineApi.getObjectPool === 'function' ? engineApi.getObjectPool() : null)
    || activeStageObjectPool
    || (typeof window !== 'undefined' && window.stageObjectPool)
    || null;

  setupCockpitCracksOverlay(camera, pool, scene);

  // Install procedural Sun behind player (sun_0.js) reflecting sunlight onto enemies
  // (including black enemies against black space) and procedural Wormhole Graphic
  // (wormhole_graphic_0.js) shielded from sunlight washout.
  const stageWormholeGraphic = installStageWormhole(engineApi, stageConfig, { device: stageConfig.device });
  const stageSunGraphic = installStageSun(engineApi, stageConfig, { device: stageConfig.device });
  if (typeof window !== 'undefined') {
    window.stageWormholeGraphic = stageWormholeGraphic;
    window.stageSunGraphic = stageSunGraphic;
  }

  // Resize and orientation handlers to maintain perfect cockpit fit dynamically scaling overlay with FOV
  if (typeof window !== 'undefined') {
    if (!window._cockpitCracksResizeBound) {
      const onResizeFit = () => {
        const inXr = !!(window.renderer && window.renderer.xr && window.renderer.xr.isPresenting);
        let cam = window.camera;
        if (inXr && window.renderer.xr && typeof window.renderer.xr.getCamera === 'function') {
          const xrCam = window.renderer.xr.getCamera();
          if (xrCam && Array.isArray(xrCam.cameras) && xrCam.cameras.length > 0) {
            cam = xrCam.cameras[0];
          } else if (xrCam) {
            cam = xrCam;
          }
        }
        const ov = (typeof window.getActiveCockpitCracksOverlay === 'function' ? window.getActiveCockpitCracksOverlay() : null) || getActiveOverlay();
        if (ov && cam && typeof window.fitCockpitCracksToCamera === 'function') {
          window.fitCockpitCracksToCamera(ov, cam);
        }
      };
      window.addEventListener('resize', onResizeFit);
      window.addEventListener('orientationchange', () => setTimeout(onResizeFit, 200));
      window._cockpitCracksResizeBound = true;
    }

    // Hook enemy hit detection:
    if (typeof window.applyDamageToPlayer === 'function') {
      const baseDamage = window.applyDamageToPlayer._baseApplyDamage || window.applyDamageToPlayer;
      const wrappedApplyDamage = function(dmg, ...args) {
        const weapon = args[0] || (typeof dmg === 'object' ? dmg : null);
        // Weapon Range Gate (10,000 KM): enemy weapons fired from > 10,000 KM cannot hit or damage the player
        if (weapon && typeof weapon === 'object' && (weapon.canHitPlayer === false || weapon.firedWithinRange === false)) {
          return;
        }
        const st = (typeof window.state !== 'undefined' && window.state) ? window.state : null;
        const maxShield = (st && st.maxShield > 0) ? st.maxShield : 100;
        const maxHealth = (st && st.maxHealth > 0) ? st.maxHealth : 100;
        const shieldBefore = st && typeof st.playerShield === 'number' ? st.playerShield : maxShield;
        const healthBefore = st && typeof st.playerHealth === 'number' ? st.playerHealth : maxHealth;

        wrappedApplyDamage._inStageWrapper = true;
        let ret;
        try {
          ret = baseDamage.apply(this, [dmg, ...args]);
        } finally {
          wrappedApplyDamage._inStageWrapper = false;
        }

        const shieldAfter = st && typeof st.playerShield === 'number' ? st.playerShield : 0;
        const healthAfter = st && typeof st.playerHealth === 'number' ? st.playerHealth : maxHealth;

        // Only turn on a weapon decal when shield or health (whichever is being reduced)
        // drops by 100% / availableDecals (e.g., 100 / 18 = 5.55% per decal)
        triggerCockpitCracksHit(weapon, 280, {
          shieldBefore,
          shieldAfter,
          healthBefore,
          healthAfter,
          maxShield,
          maxHealth
        });

        // When shield reaches 0%, BrokenSpiderWeb Core decal remains on unless shield % increases back above 0%
        if (shieldAfter <= 0 || healthAfter <= 0) {
          triggerShieldDepletedCockpitCracks(true);
        } else if (shieldAfter > 0 && healthAfter > 0) {
          triggerShieldDepletedCockpitCracks(false);
        }

        // When health reaches 0%, both BrokenSpiderWeb Core and BrokenSpiderWeb Screen decals turn on for 4 seconds
        if (healthAfter <= 0) {
          triggerGameOverCockpitCracks(4000);
        } else if (shieldAfter >= maxShield - 1e-6 && healthAfter >= maxHealth - 1e-6) {
          clearCockpitDecalsIfFullDefense(null, 100, 100);
        }

        return ret;
      };
      wrappedApplyDamage._cockpitCracksHooked = true;
      wrappedApplyDamage._baseApplyDamage = baseDamage;
      wrappedApplyDamage._inStageWrapper = false;
      window.applyDamageToPlayer = wrappedApplyDamage;
    }

    // Hook powerup restoration so when both health and shield reach 100%, all active decals turn off
    if (typeof window.applyPowerupEffect === 'function') {
      const basePowerupEffect = window.applyPowerupEffect._baseApplyPowerupEffect || window.applyPowerupEffect;
      const wrappedPowerupEffect = function(powerupInstance, ...args) {
        const ret = basePowerupEffect.apply(this, [powerupInstance, ...args]);
        const st = (typeof window.state !== 'undefined' && window.state) ? window.state : null;
        const maxShield = (st && st.maxShield > 0) ? st.maxShield : 100;
        const maxHealth = (st && st.maxHealth > 0) ? st.maxHealth : 100;
        const shieldPct = (st && typeof st.playerShield === 'number') ? Math.max(0, Math.min(100, (st.playerShield / maxShield) * 100)) : null;
        const healthPct = (st && typeof st.playerHealth === 'number') ? Math.max(0, Math.min(100, (st.playerHealth / maxHealth) * 100)) : null;
        if (shieldPct !== null && healthPct !== null) {
          syncCockpitDecalThreshold(null, shieldPct, healthPct);
          clearCockpitDecalsIfFullDefense(null, shieldPct, healthPct);
        }
        return ret;
      };
      wrappedPowerupEffect._cockpitDecalsHooked = true;
      wrappedPowerupEffect._baseApplyPowerupEffect = basePowerupEffect;
      window.applyPowerupEffect = wrappedPowerupEffect;
    }

    if (!window._cockpitCracksEventsBound) {
      window.addEventListener('cockpitHit', (e) => window.triggerCockpitCracksHit && window.triggerCockpitCracksHit(e.detail));
      window.addEventListener('playerDamage', (e) => window.triggerCockpitCracksHit && window.triggerCockpitCracksHit(e.detail));
      window.addEventListener('cockpitImpact', (e) => window.triggerCockpitCracksHit && window.triggerCockpitCracksHit(e.detail));
      window.addEventListener('shieldDepleted', () => window.triggerShieldDepletedCockpitCracks && window.triggerShieldDepletedCockpitCracks());
      window.addEventListener('gameOverCracks', () => window.triggerGameOverCockpitCracks && window.triggerGameOverCockpitCracks(4000));
      window._cockpitCracksEventsBound = true;
    }

    const baseCustomFx = (window.executeCustomWeaponImpactFx && window.executeCustomWeaponImpactFx._baseCustomFx) || window.executeCustomWeaponImpactFx;
    const wrappedCustomFx = function(bolt, normX, normY, canvas) {
      if (typeof baseCustomFx === 'function') {
        try { baseCustomFx(bolt, normX, normY, canvas); } catch (e) {}
      }
      triggerCockpitCracksHit(bolt);
    };
    wrappedCustomFx._baseCustomFx = baseCustomFx;
    window.executeCustomWeaponImpactFx = wrappedCustomFx;

    window.triggerCockpitCracksHit = triggerCockpitCracksHit;
    window.triggerCockpitOverlayHit = triggerCockpitCracksHit;
    window.flashCockpitCracks = triggerCockpitCracksHit;
    window.triggerShieldDepletedCockpitCracks = triggerShieldDepletedCockpitCracks;
    window.triggerGameOverCockpitCracks = triggerGameOverCockpitCracks;
    window.hideCockpitCracks = hideCockpitCracks;
    window.setupCockpitCracksHierarchy = setupCockpitCracksHierarchy;
    window.detectWeaponDecalType = detectWeaponDecalType;
    window.toggleRandomWeaponDecal = toggleRandomWeaponDecal;
    window.toggleBrokenCoreDecal = toggleBrokenCoreDecal;
    window.toggleGameOverDecals = toggleGameOverDecals;
    window.flashCockpitCracksOverlay = flashCockpitCracksOverlay;
    window.showGameOverCockpitCracksOverlay = showGameOverCockpitCracksOverlay;
    window.resetCockpitOverlayDecals = resetCockpitOverlayDecals;
    window.setupCockpitCracksOverlay = setupCockpitCracksOverlay;
    window.setupCockpitOverlayHierarchy = setupCockpitCracksHierarchy;
    window.fitCockpitCracksToCamera = fitCockpitCracksToCamera;
    window.fitCockpitOverlayToCamera = fitCockpitCracksToCamera;
    window.getActiveCockpitCracksOverlay = getActiveCockpitCracksOverlay;
    window.getAvailableCockpitDecalCount = getAvailableCockpitDecalCount;
    window.resetCockpitDecalThreshold = resetCockpitDecalThreshold;
    window.syncCockpitDecalThreshold = syncCockpitDecalThreshold;
    window.evaluateWeaponDecalThreshold = evaluateWeaponDecalThreshold;
    window.hasAnyCockpitDecalActive = hasAnyCockpitDecalActive;
    window.clearCockpitDecalsIfFullDefense = clearCockpitDecalsIfFullDefense;
    window.getActiveCockpitDecalNames = getActiveCockpitDecalNames;
    window.restoreCockpitOverlayDecals = restoreCockpitOverlayDecals;
    window.WEAPON_MAX_RANGE_KM = WEAPON_MAX_RANGE_KM;
    window.WEAPON_MAX_RANGE_UNITS = WEAPON_MAX_RANGE_UNITS;
    window.isEnemyWithinWeaponRange = isEnemyWithinWeaponRange;
    window.canEnemyHitPlayer = canEnemyHitPlayer;
    window.canPlayerDestroyEnemy = canPlayerDestroyEnemy;
    window.stageProceduralEnemyPools = proceduralEnemyPools || (pool && typeof pool.getProceduralEnemyPools === 'function' ? pool.getProceduralEnemyPools() : null);
    window.stageProceduralEnemyPool = window.stageProceduralEnemyPools;
    window.stagePhaseInterceptorEnemyPool = (proceduralEnemyPools && proceduralEnemyPools.drone_phase_interceptor_3) || (pool && pool.interceptorProceduralEnemyPool) || null;
    window.stageInterceptorProceduralEnemyPool = window.stagePhaseInterceptorEnemyPool;
    window.stageReconDroneEnemyPool = (proceduralEnemyPools && proceduralEnemyPools['recon_drone_2.8m']) || (pool && pool.reconDroneProceduralEnemyPool) || null;
    window.stageReconDroneProceduralEnemyPool = window.stageReconDroneEnemyPool;
    window.getStageProceduralEnemyPools = getStageProceduralEnemyPools;
    window.getStageProceduralEnemyPool = getStageProceduralEnemyPool;
    window.spawnProceduralEnemyFromPool = spawnProceduralEnemyFromPool;
    window.despawnProceduralEnemyToPool = despawnProceduralEnemyToPool;

    window.setupDesktopPointerCapture = setupDesktopPointerCapture;
    window.setupMobileLeftPadCenterSnap = setupMobileLeftPadCenterSnap;
    window.setupMobileAutoFullscreen = setupMobileAutoFullscreen;
    if (typeof window !== 'undefined' && typeof window.applyPendingWormholeCarryoverDecals === 'function') {
      window.applyPendingWormholeCarryoverDecals();
    }
    clearCockpitDecalsIfFullDefense();
    setupDesktopPointerCapture(engineApi);
    setupMobileLeftPadCenterSnap(engineApi);
    setupMobileAutoFullscreen(engineApi);
  }

  return stageConfig;
}


// =============================================================================
// POOLED ENEMY DESTRUCT & SHIELD DECIMATE DECAL CONTROLLERS
// Replaces legacy destruct particles with pooled `destruct` decal for all enemies
// and pooled `decimate_decal` whenever an enemy shield is deployed.
// =============================================================================
export { STAGE_DESTRUCT_DECAL_NAME, STAGE_SHIELD_DECIMATE_DECAL_NAME };

function _resolveStageDecalPool(stagePool = null) {
  if (stagePool && typeof stagePool.spawnDestructDecal === 'function') return stagePool;
  if (typeof window !== 'undefined' && window.stageObjectPool && typeof window.stageObjectPool.spawnDestructDecal === 'function') {
    return window.stageObjectPool;
  }
  return null;
}

function _hasEnemyShieldDeployed(enemyOrMesh) {
  if (!enemyOrMesh) return false;
  if (typeof enemyOrMesh.currentShieldHits === 'number' && enemyOrMesh.currentShieldHits > 0) return true;
  const mesh = enemyOrMesh.mesh ? enemyOrMesh.mesh : enemyOrMesh;
  if (!mesh) return false;
  if (mesh.userData && typeof mesh.userData.currentShieldHits === 'number' && mesh.userData.currentShieldHits > 0) return true;
  const ctrl = mesh.userData && mesh.userData.shieldDecalsController;
  if (ctrl && ctrl.meshes) {
    if ((ctrl.meshes.barrier && ctrl.meshes.barrier.visible) || (ctrl.meshes.emitterRing && ctrl.meshes.emitterRing.visible)) {
      return true;
    }
  }
  return false;
}

export function triggerStageEnemyShieldDecimateDecal(enemyOrMesh, impactDir = null, options = { loop: false }, stagePool = null) {
  const mesh = enemyOrMesh && enemyOrMesh.mesh ? enemyOrMesh.mesh : enemyOrMesh;
  if (!mesh) return null;
  const pool = _resolveStageDecalPool(stagePool);
  if (pool && typeof pool.spawnDecimateDecal === 'function') {
    return pool.spawnDecimateDecal(mesh, impactDir, options);
  }
  const sc = (mesh.parent && mesh.parent.isScene) ? mesh.parent : (typeof window !== 'undefined' && window.scene ? window.scene : null);
  if (sc) {
    const mgr = getOrCreateSceneDecalPoolsManager(sc);
    if (mgr) return mgr.spawnDecimate(mesh, impactDir, options);
  }
  return null;
}

export function triggerStageEnemyDestructDecal(enemyOrMesh, config = null, stagePool = null, options = { loop: false }) {
  const mesh = enemyOrMesh && enemyOrMesh.mesh ? enemyOrMesh.mesh : enemyOrMesh;
  const cfg = config || (enemyOrMesh && enemyOrMesh.config) || (mesh && mesh.userData && mesh.userData.config) || {};
  if (mesh && _hasEnemyShieldDeployed(enemyOrMesh)) {
    if (mesh.userData && mesh.userData.shieldDecalsController) {
      syncEnemyShieldDecals(mesh, 0, 0);
    }
    triggerStageEnemyShieldDecimateDecal(enemyOrMesh, null, { loop: false, followEnemy: false }, stagePool);
  }
  const pool = _resolveStageDecalPool(stagePool);
  if (pool && typeof pool.spawnDestructDecal === 'function') {
    return pool.spawnDestructDecal(mesh, cfg, options);
  }
  const sc = (mesh && mesh.parent && mesh.parent.isScene) ? mesh.parent : (typeof window !== 'undefined' && window.scene ? window.scene : null);
  if (sc) {
    const mgr = getOrCreateSceneDecalPoolsManager(sc);
    if (mgr) return mgr.spawnDestruct(mesh, cfg, options);
  }
  return null;
}

export default {
  stageConfig,
  createStagePool,
  WarpOriginObjectPool,
  WarpOriginProceduralEnemyPool,
  DronePhaseInterceptorProceduralEnemyPool,
  PhaseInterceptorProceduralEnemyPool,
  ReconDroneProceduralEnemyPool,
  createProceduralEnemyPool,
  createDronePhaseInterceptorProceduralEnemyPool,
  createPhaseInterceptorProceduralEnemyPool,
  createReconDroneProceduralEnemyPool,
  createProceduralEnemyPools,
  INTERCEPTOR_PROCEDURAL_ENEMY_POOL_NAME,
  RECON_DRONE_PROCEDURAL_ENEMY_POOL_NAME,
  PROCEDURAL_ENEMY_POOL_NAMES,
  WARP_ORIGIN_ENEMY_SCALE_INCREMENT,
  PHASE_INTERCEPTOR_ENEMY_SCALE,
  RECON_DRONE_ENEMY_SCALE,
  WARP_ORIGIN_ENEMY_SCALE,
  ensureStageProceduralEnemyPools,
  ensureStageProceduralEnemyPool,
  getStageProceduralEnemyPools,
  getStageProceduralEnemyPool,
  spawnProceduralEnemyFromPool,
  despawnProceduralEnemyToPool,
  createPhaseInterceptorEnemyMesh,
  createPhaseInterceptorMesh,
  createReconDroneEnemyMesh,
  createEnemyMesh,
  INTERCEPTOR_WEAPON_DECAL_NAME,
  INTERCEPTOR_WEAPON_FIRE_DURATION_MS,
  RECON_DRONE_PORT_WEAPON_DECAL_NAME,
  RECON_DRONE_STARBOARD_WEAPON_DECAL_NAME,
  RECON_DRONE_WEAPON_DECAL_NAMES,
  RECON_DRONE_WEAPON_FIRE_DURATION_MS,
  RECON_DRONE_MISSILE_DAMAGE,
  resolveWarpOriginEnemyKind,
  getInterceptorWeaponDecal,
  setInterceptorWeaponDecalEnabled,
  getReconDroneWeaponDecals,
  setReconDroneWeaponDecalEnabled,
  resetWarpOriginEnemyWeaponDecals,
  WEAPON_MAX_RANGE_KM,
  KM_PER_WORLD_UNIT,
  WEAPON_MAX_RANGE_UNITS,
  isEnemyWithinWeaponRange,
  canEnemyHitPlayer,
  canPlayerDestroyEnemy,
  applyStage,
  fireEnemyWeapon,
  updateEnemyMovement,
  pullEnemyWave,
  updateStageWaves,
  handleStageEvent,
  stageEvents,
  setupCockpitCracksOverlay,
  setupCockpitCracksHierarchy,
  setupCockpitOverlayHierarchy,
  detectWeaponDecalType,
  toggleRandomWeaponDecal,
  toggleBrokenCoreDecal,
  toggleGameOverDecals,
  resetCockpitOverlayDecals,
  flashCockpitCracksOverlay,
  showGameOverCockpitCracksOverlay,
  triggerCockpitCracksHit,
  triggerShieldDepletedCockpitCracks,
  triggerGameOverCockpitCracks,
  hideCockpitCracks,
  fitCockpitCracksToCamera,
  fitCockpitOverlayToCamera,
  getActiveCockpitCracksOverlay,
  getAvailableCockpitDecalCount,
  resetCockpitDecalThreshold,
  syncCockpitDecalThreshold,
  evaluateWeaponDecalThreshold,
  hasAnyCockpitDecalActive,
  clearCockpitDecalsIfFullDefense,
  getActiveCockpitDecalNames,
  restoreCockpitOverlayDecals,
  setupDesktopPointerCapture,
  setupMobileLeftPadCenterSnap,
  setupMobileAutoFullscreen,
  createSunGraphic,
  installStageSun,
  enhanceEnemySunlightReflectance,
  createWormholeGraphic,
  installStageWormhole,
  STAGE_DESTRUCT_DECAL_NAME,
  STAGE_SHIELD_DECIMATE_DECAL_NAME,
  triggerStageEnemyShieldDecimateDecal,
  triggerStageEnemyDestructDecal
};

export {
  createSunGraphic,
  installStageSun,
  enhanceEnemySunlightReflectance,
  createWormholeGraphic,
  installStageWormhole
};