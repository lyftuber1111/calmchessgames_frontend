import * as THREE from 'three';
import {
  MeshPool,
  StageObjectPool,
  COCKPIT_CRACKS_GLB_URL,
  fitCockpitCracksToCamera,
  fitCockpitOverlayToCamera,
  loadCockpitCracksGlbAsset,
  loadCockpitCracksAsset,
  prewarmEnemyDestructTemplate
} from './object_pool.js';

export const STAGE_COCKPIT_CRACKS_GLB_URL = "scene_images/screen_decals_spider_web_overlay_4.glb";
export const STAGE_COCKPIT_CRACKS_ASSET_URL = "scene_images/screen_decals_spider_web_overlay_4.glb";
export const STAGE_COCKPIT_CRACKS_ASSET_TYPE = "3d_model";

// Dedicated separate procedural enemy pool names (isolated from other graphics asset pools
// and strictly separate for each of Stage 1's two enemy types)
export const INTERCEPTOR_PROCEDURAL_ENEMY_POOL_NAME = 'warp_origin_procedural_enemy_drone_phase_interceptor_3';
export const RECON_DRONE_PROCEDURAL_ENEMY_POOL_NAME = 'warp_origin_procedural_enemy_recon_drone_2_8m';
export const PROCEDURAL_ENEMY_POOL_NAMES = {
  'drone_phase_interceptor_3': INTERCEPTOR_PROCEDURAL_ENEMY_POOL_NAME,
  'recon_drone_2.8m': RECON_DRONE_PROCEDURAL_ENEMY_POOL_NAME
};

export const WARP_ORIGIN_ENEMY_SCALE_INCREMENT = 0.25;
export const PHASE_INTERCEPTOR_ENEMY_SCALE = 1.25;
export const RECON_DRONE_ENEMY_SCALE = 1.25;
export const WARP_ORIGIN_ENEMY_SCALE = 1.25;

export {
  COCKPIT_CRACKS_GLB_URL,
  fitCockpitCracksToCamera,
  fitCockpitOverlayToCamera,
  loadCockpitCracksGlbAsset,
  loadCockpitCracksAsset
};

/**
 * Classifies a Stage 1 Warp Origin enemy instance, mesh, string key, or config object
 * into one of the two Stage 1 enemy pool keys:
 *   - 'drone_phase_interceptor_3'
 *   - 'recon_drone_2.8m'
 */
export function resolveWarpOriginEnemyKind(enemyOrConfig) {
  if (!enemyOrConfig) return 'recon_drone_2.8m';

  if (typeof enemyOrConfig === 'string') {
    const s = enemyOrConfig.toLowerCase();
    if (s.includes('interceptor') || s.includes('phase_interceptor') || s.includes('drone_phase')) {
      return 'drone_phase_interceptor_3';
    }
    return 'recon_drone_2.8m';
  }

  const mesh = enemyOrConfig.mesh ? enemyOrConfig.mesh : enemyOrConfig;
  const ud = mesh && mesh.userData ? mesh.userData : null;
  if (ud) {
    if (ud.isDronePhaseInterceptor3 || ud.proceduralEnemyKind === 'drone_phase_interceptor_3') {
      return 'drone_phase_interceptor_3';
    }
    if (ud.isReconDrone28m || ud.proceduralEnemyKind === 'recon_drone_2.8m') {
      return 'recon_drone_2.8m';
    }
  }

  const cfg = (enemyOrConfig.config && typeof enemyOrConfig.config === 'object')
    ? enemyOrConfig.config
    : (ud && ud.config && typeof ud.config === 'object')
      ? ud.config
      : enemyOrConfig;

  const combined = [
    cfg.model_3d_type,
    cfg.enemy_id,
    cfg.id,
    cfg.procedural_model_url,
    cfg.model_3d_url,
    cfg.enemy_name,
    cfg.name,
    mesh && mesh.name
  ].filter(v => typeof v === 'string' && v.length > 0).join(' ').toLowerCase();

  if (combined.includes('interceptor') || combined.includes('phase_interceptor') || combined.includes('drone_phase')) {
    return 'drone_phase_interceptor_3';
  }
  return 'recon_drone_2.8m';
}

function resolveStage1DeviceDir(deviceLike = '') {
  const raw = String(deviceLike || '').trim().toLowerCase();
  return (raw === 'mobile' || raw === 'desktop' || raw === 'vr' || raw === 'arcore') ? raw : 'desktop';
}

export const PHASE_INTERCEPTOR_ENEMY_TEMPLATE = {
  "id": "phase_interceptor",
  "enemy_id": "phase_interceptor",
  "name": "Phase Interceptor (Mk.III)",
  "enemy_name": "Phase Interceptor (Mk.III)",
  "device_type": "all",
  "enemy_class": "Fast Interceptor",
  "icon": "🚀",
  "model_3d_type": "drone_phase_interceptor_3",
  "model_3d_url": "",
  "procedural_model_url": "desktop/warp_origin_images/drone_phase_interceptor_3.js",
  "scale": PHASE_INTERCEPTOR_ENEMY_SCALE,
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
  "attack_damage": 1,
  "weapon_name": "Tip Laser Disruptor",
  "weapon_damage": 1,
  "weapon_speed": 550,
  "weapon_color": "#ff1a2b",
  "weapon_scale": 1,
  "weapon_scale_x": 1,
  "weapon_scale_y": 1,
  "weapon_scale_z": 1,
  "weapon_size_x": 1,
  "weapon_size_y": 1,
  "weapon_size_z": 1,
  "weapon_dimensions": { "x": 1, "y": 1, "z": 1 },
  "weapon_special_fx": "cockpit_overlay_decals",
  "weapon_special_fx_file": "scene_images/screen_decals_spider_web_overlay_4.glb",
  "weapon_special_fx_type": "overlay",
  "fire_rate": 3,
  "fire_rate_seconds": 3,
  "fire_rate_ms": 3000,
  "fire_rate_times_per_sec": 0.333,
  "score": 250,
  "score_value": 250,
  "threat": "Medium",
  "threat_level": "Medium",
  "piercing": "red_laser",
  "piercing_weapon_id": "red_laser",
  "pool_size": 12
};

export const RECON_DRONE_ENEMY_TEMPLATE = {
  "id": "void_recon_drone",
  "enemy_id": "void_recon_drone",
  "name": "Void Recon Drone (2.8m)",
  "enemy_name": "Void Recon Drone (2.8m)",
  "device_type": "all",
  "enemy_class": "Scout Drone",
  "icon": "🛸",
  "model_3d_type": "recon_drone_2.8m",
  "model_3d_url": "",
  "procedural_model_url": "desktop/warp_origin_images/recon_drone_2.8m.js",
  "scale": RECON_DRONE_ENEMY_SCALE,
  "length": 2.8,
  "height": 2.8,
  "depth": 2.8,
  "circumference": 8.8,
  "color": "#ef476f",
  "hits": 2,
  "hits_to_destroy": 2,
  "armor": 10,
  "armor_strength": 10,
  "has_force_field": 0,
  "shield": 0,
  "speed": 250,
  "attack_damage": 0.25,
  "weapon_name": "Twin Strike Missiles",
  "weapon_damage": 0.25,
  "weapon_speed": 450,
  "weapon_color": "#ff1e2d",
  "weapon_scale": 1,
  "weapon_scale_x": 1,
  "weapon_scale_y": 1,
  "weapon_scale_z": 1,
  "weapon_size_x": 1,
  "weapon_size_y": 1,
  "weapon_size_z": 1,
  "weapon_dimensions": { "x": 1, "y": 1, "z": 1 },
  "weapon_special_fx": "cockpit_overlay_decals",
  "weapon_special_fx_file": "scene_images/screen_decals_spider_web_overlay_4.glb",
  "weapon_special_fx_type": "overlay",
  "fire_rate": 3,
  "fire_rate_seconds": 3,
  "fire_rate_ms": 3000,
  "fire_rate_times_per_sec": 0.333,
  "score": 100,
  "score_value": 100,
  "threat": "Low",
  "threat_level": "Low",
  "piercing": "any",
  "piercing_weapon_id": "any",
  "pool_size": 12
};

function normalizeStage1EnemyConfig(enemyKind, incomingConfig = {}, fallbackDevice = 'desktop') {
  const isInterceptor = enemyKind === 'drone_phase_interceptor_3';
  const baseTemplate = isInterceptor ? PHASE_INTERCEPTOR_ENEMY_TEMPLATE : RECON_DRONE_ENEMY_TEMPLATE;
  const defaultScale = isInterceptor ? PHASE_INTERCEPTOR_ENEMY_SCALE : RECON_DRONE_ENEMY_SCALE;
  const resolvedDevice = resolveStage1DeviceDir(
    (incomingConfig && incomingConfig.device_type && incomingConfig.device_type !== 'all')
      ? incomingConfig.device_type
      : fallbackDevice
  );

  const normalized = {
    ...baseTemplate,
    ...(incomingConfig || {})
  };
  normalized.id = normalized.id || baseTemplate.id;
  normalized.enemy_id = normalized.enemy_id || baseTemplate.enemy_id;
  normalized.model_3d_type = isInterceptor ? 'drone_phase_interceptor_3' : 'recon_drone_2.8m';
  normalized.model_3d_url = '';
  normalized.procedural_model_url = (incomingConfig && typeof incomingConfig.procedural_model_url === 'string' && incomingConfig.procedural_model_url.trim())
    ? incomingConfig.procedural_model_url.trim()
    : `${resolvedDevice}/warp_origin_images/${isInterceptor ? 'drone_phase_interceptor_3.js' : 'recon_drone_2.8m.js'}`;
  normalized.scale = defaultScale;
  normalized.pool_size = Math.max(12, Math.min(Number(normalized.pool_size) || 12, 16));
  return normalized;
}

/**
 * Dedicated Separate Procedural Enemy Graphics Pool for a single Stage 1: Warp Origin enemy type.
 * Strictly handles pooling graphical instances created by the procedural .js file loaded into it.
 */
export class WarpOriginProceduralEnemyPool extends MeshPool {
  constructor(scene, enemyKind = 'recon_drone_2.8m', enemyConfig = {}, options = {}) {
    const resolvedKind = (enemyKind === 'drone_phase_interceptor_3' || resolveWarpOriginEnemyKind(enemyKind) === 'drone_phase_interceptor_3')
      ? 'drone_phase_interceptor_3'
      : 'recon_drone_2.8m';
    const isInterceptor = resolvedKind === 'drone_phase_interceptor_3';
    const normalizedEnemyConfig = normalizeStage1EnemyConfig(resolvedKind, enemyConfig, options.device || 'desktop');
    const defaultScale = isInterceptor ? PHASE_INTERCEPTOR_ENEMY_SCALE : RECON_DRONE_ENEMY_SCALE;

    const initialSize = Math.max(
      12,
      Math.min(Number(options.initialSize || normalizedEnemyConfig.pool_size) || 12, 16)
    );
    const poolName = options.poolName || (isInterceptor
      ? INTERCEPTOR_PROCEDURAL_ENEMY_POOL_NAME
      : RECON_DRONE_PROCEDURAL_ENEMY_POOL_NAME);
    const ownsSharedTextures = !options.sharedTextures;
    const sharedTextures = options.sharedTextures || new Map();

    const meshBuilder = (typeof options.createProceduralEnemyMeshFn === 'function')
      ? options.createProceduralEnemyMeshFn
      : (typeof options.createEnemyMeshFn === 'function')
        ? options.createEnemyMeshFn
        : null;

    const lifecycleHooks = {
      onCreate: (typeof options.onCreate === 'function') ? options.onCreate : null,
      onSpawn: (typeof options.onSpawn === 'function') ? options.onSpawn : null,
      onDespawn: (typeof options.onDespawn === 'function') ? options.onDespawn : null
    };

    let prewarmedDestruct = false;
    super(
      scene,
      null,
      null,
      initialSize,
      () => {
        const cfgCopy = { ...normalizedEnemyConfig, pooledDecals: true };
        const mesh = meshBuilder ? meshBuilder(cfgCopy, sharedTextures) : new THREE.Group();

        if (mesh) {
          mesh.userData = mesh.userData || {};
          mesh.userData.pooledEnemyKey = resolvedKind;
          mesh.userData.poolKey = resolvedKind;
          mesh.userData.isEnemyGraphic = true;
          mesh.userData.isProceduralEnemyGraphic = true;
          mesh.userData.isProceduralWarpOriginEnemy = true;
          mesh.userData.proceduralEnemyKind = resolvedKind;
          mesh.userData.poolCategory = 'procedural_enemy';
          mesh.userData.proceduralPoolName = poolName;
          mesh.userData.fromProceduralEnemyPool = true;
          mesh.userData.usesPooledDecals = true;
          if (!prewarmedDestruct) {
            prewarmedDestruct = true;
            try { prewarmEnemyDestructTemplate(resolvedKind, mesh); } catch (_) {}
          }
        }
        return mesh;
      },
      lifecycleHooks
    );

    this._disposed = false;
    this.enemyKind = resolvedKind;
    this.enemyType = normalizedEnemyConfig.enemy_id || (isInterceptor ? 'phase_interceptor' : 'void_recon_drone');
    this.defaultScale = defaultScale;
    this.device = (options && options.device) || null;
    this.poolName = poolName;
    this.poolCategory = 'procedural_enemy';
    this.isProceduralEnemyPool = true;
    this.isSeparateFromAssetPools = true;
    this.isDedicatedEnemyTypePool = true;
    this.enemyConfig = normalizedEnemyConfig;
    this._sharedProceduralTextures = sharedTextures;
    this._ownsSharedTextures = ownsSharedTextures;

    console.log(
      `[WarpOriginProceduralEnemyPool] Pre-allocated separate procedural enemy pool for ${this.enemyKind} (${this.pool.length} instances, scale=${this.defaultScale}): ${this.poolName}`
    );
  }

  spawn(position = null, quaternion = null, scale = null) {
    const resolvedScale = (scale !== null && scale !== undefined) ? scale : this.defaultScale;
    const mesh = super.spawn(position, quaternion, resolvedScale);
    if (mesh) {
      mesh.userData = mesh.userData || {};
      mesh.userData.fromPool = true;
      mesh.userData.fromProceduralEnemyPool = true;
      mesh.userData.isProceduralEnemyGraphic = true;
      mesh.userData.isProceduralWarpOriginEnemy = true;
      mesh.userData.proceduralEnemyKind = this.enemyKind;
      mesh.userData.poolCategory = 'procedural_enemy';
      mesh.userData.proceduralPoolName = this.poolName;
      mesh.userData.pooledEnemyKey = this.enemyKind;
      mesh.userData.poolKey = this.enemyKind;
      const ctrl = mesh.userData.proceduralController || mesh.userData.dronePhaseInterceptor3 || mesh.userData.reconDrone;
      if (ctrl && typeof ctrl.update === 'function') {
        ctrl.update(0, mesh.userData.proceduralElapsed || 0);
      }
    }
    return mesh;
  }

  despawn(mesh) {
    if (!mesh) return;
    super.despawn(mesh);
  }

  despawnAll() {
    super.despawnAll();
  }

  dispose() {
    this._disposed = true;
    const allMeshes = [...(this.pool || []), ...(this.active ? Array.from(this.active) : [])];
    for (const mesh of allMeshes) {
      if (!mesh) continue;
      if (typeof this.onDespawn === 'function') {
        try { this.onDespawn(mesh); } catch (_) {}
      }
      const ctrl = mesh.userData && (mesh.userData.proceduralController || mesh.userData.dronePhaseInterceptor3 || mesh.userData.reconDrone);
      if (ctrl && typeof ctrl.dispose === 'function') {
        try { ctrl.dispose(); } catch (_) {}
      }
    }
    if (this._ownsSharedTextures && this._sharedProceduralTextures) {
      for (const tex of this._sharedProceduralTextures.values()) {
        try { tex.dispose(); } catch (_) {}
      }
      this._sharedProceduralTextures.clear();
    }
    super.dispose();
  }
}

export class DronePhaseInterceptorProceduralEnemyPool extends WarpOriginProceduralEnemyPool {
  constructor(scene, enemyConfig = {}, options = {}) {
    super(scene, 'drone_phase_interceptor_3', enemyConfig, {
      poolName: INTERCEPTOR_PROCEDURAL_ENEMY_POOL_NAME,
      ...options
    });
  }
}

export class ReconDroneProceduralEnemyPool extends WarpOriginProceduralEnemyPool {
  constructor(scene, enemyConfig = {}, options = {}) {
    super(scene, 'recon_drone_2.8m', enemyConfig, {
      poolName: RECON_DRONE_PROCEDURAL_ENEMY_POOL_NAME,
      ...options
    });
  }
}

export function createDronePhaseInterceptorProceduralEnemyPool(scene, enemyConfig = {}, options = {}) {
  return new DronePhaseInterceptorProceduralEnemyPool(scene, enemyConfig, options);
}

export const PhaseInterceptorProceduralEnemyPool = DronePhaseInterceptorProceduralEnemyPool;
export const createPhaseInterceptorProceduralEnemyPool = createDronePhaseInterceptorProceduralEnemyPool;

export function createReconDroneProceduralEnemyPool(scene, enemyConfig = {}, options = {}) {
  return new ReconDroneProceduralEnemyPool(scene, enemyConfig, options);
}

export function createProceduralEnemyPool(scene, enemyConfig = {}, options = {}) {
  const kind = resolveWarpOriginEnemyKind(options.enemyKind || enemyConfig);
  if (kind === 'drone_phase_interceptor_3') {
    return new DronePhaseInterceptorProceduralEnemyPool(scene, enemyConfig, options);
  }
  return new ReconDroneProceduralEnemyPool(scene, enemyConfig, options);
}

export function createProceduralEnemyPools(scene, stageConfig = {}, options = {}) {
  const incomingEnemies = (stageConfig && Array.isArray(stageConfig.enemies)) ? stageConfig.enemies : [];
  const incomingInterceptor = incomingEnemies.find(e => resolveWarpOriginEnemyKind(e) === 'drone_phase_interceptor_3') || {};
  const incomingRecon = incomingEnemies.find(e => resolveWarpOriginEnemyKind(e) === 'recon_drone_2.8m') || {};

  const interceptorOpts = (options && options.interceptorOptions) ? options.interceptorOptions : {};
  const reconOpts = (options && options.reconOptions) ? options.reconOptions : {};

  const interceptorPool = createDronePhaseInterceptorProceduralEnemyPool(scene, incomingInterceptor, interceptorOpts);
  const reconDronePool = createReconDroneProceduralEnemyPool(scene, incomingRecon, reconOpts);

  return {
    interceptorPool,
    reconDronePool,
    'drone_phase_interceptor_3': interceptorPool,
    'recon_drone_2.8m': reconDronePool,
    phase_interceptor: interceptorPool,
    void_recon_drone: reconDronePool
  };
}

/**
 * Wormhole XR - Stage 1: Warp Origin Object Pool (Pure Graphical Asset Pooling)
 */
export class WarpOriginObjectPool extends StageObjectPool {
  constructor(scene, stageConfig = {}, options = {}) {
    const stageDevice = resolveStage1DeviceDir(
      (stageConfig && (stageConfig.device || (stageConfig.meta && stageConfig.meta.device))) || options.device || 'desktop'
    );
    const incomingEnemies = (stageConfig && Array.isArray(stageConfig.enemies)) ? stageConfig.enemies : [];
    const incomingInterceptor = incomingEnemies.find(e => resolveWarpOriginEnemyKind(e) === 'drone_phase_interceptor_3');
    const incomingRecon = incomingEnemies.find(e => resolveWarpOriginEnemyKind(e) === 'recon_drone_2.8m');

    const interceptorEnemy = normalizeStage1EnemyConfig('drone_phase_interceptor_3', incomingInterceptor, stageDevice);
    const reconEnemy = normalizeStage1EnemyConfig('recon_drone_2.8m', incomingRecon, stageDevice);
    const normalizedStageEnemies = [interceptorEnemy, reconEnemy];

    const configWithDefaults = {
      stage_level: 1,
      stage_name: "Warp Origin",
      stage_slug: "warp_origin",
      environment_theme: "Warp Cyan Corridor",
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
      initial_weapon_pool_size: 300,
      initial_enemy_pool_size: 36,
      required_enemy_kills: 20,
      warp_target_distance: 65000,
      required_waves: 10,
      waves: [
        { "wave_number": 1, "enemy_count": 2, "interval_seconds": 0, "delay_ms": 0, "enemy_shield_hits": 0, "enemy_hits_to_destroy": 1, "description": "Wave 1: Entry Scout Pair (2 Enemies | Shield 0 | 1 Hit)" },
        { "wave_number": 2, "enemy_count": 2, "interval_seconds": 10, "delay_ms": 10000, "enemy_shield_hits": 0, "enemy_hits_to_destroy": 1, "description": "Wave 2: Corridor Probe Wing (2 Enemies | Shield 0 | 1 Hit)" },
        { "wave_number": 3, "enemy_count": 3, "interval_seconds": 10, "delay_ms": 20000, "enemy_shield_hits": 0, "enemy_hits_to_destroy": 1, "description": "Wave 3: Perimeter Patrol (3 Enemies | Shield 0 | 1 Hit)" },
        { "wave_number": 4, "enemy_count": 3, "interval_seconds": 10, "delay_ms": 30000, "enemy_shield_hits": 0, "enemy_hits_to_destroy": 1, "description": "Wave 4: Recon Flankers (3 Enemies | Shield 0 | 1 Hit)" },
        { "wave_number": 5, "enemy_count": 3, "interval_seconds": 10, "delay_ms": 40000, "enemy_shield_hits": 0, "enemy_hits_to_destroy": 1, "description": "Wave 5: Unshielded Vanguard (3 Enemies | Shield 0 | 1 Hit)" },
        { "wave_number": 6, "enemy_count": 3, "interval_seconds": 11, "delay_ms": 51000, "enemy_shield_hits": 0, "enemy_hits_to_destroy": 1, "description": "Wave 6: Ion Skirmishers (3 Enemies | Shield 0 | 1 Hit)" },
        { "wave_number": 7, "enemy_count": 4, "interval_seconds": 11, "delay_ms": 62000, "enemy_shield_hits": 0, "enemy_hits_to_destroy": 1, "description": "Wave 7: Interceptor Flight (4 Enemies | Shield 0 | 1 Hit)" },
        { "wave_number": 8, "enemy_count": 4, "interval_seconds": 11, "delay_ms": 73000, "enemy_shield_hits": 0, "enemy_hits_to_destroy": 2, "description": "Wave 8: Armored Escort Wing (4 Enemies | Shield 0 | 2 Hits)" },
        { "wave_number": 9, "enemy_count": 4, "interval_seconds": 12, "delay_ms": 85000, "enemy_shield_hits": 0, "enemy_hits_to_destroy": 2, "description": "Wave 9: Horizon Guard Squadron (4 Enemies | Shield 0 | 2 Hits)" },
        { "wave_number": 10, "enemy_count": 5, "interval_seconds": 12, "delay_ms": 97000, "enemy_shield_hits": 0, "enemy_hits_to_destroy": 2, "description": "Wave 10: Final Entry Command Wave (5 Enemies | Shield 0 | 2 Hits)" }
      ],
      total_waves: 10,
      wave_interval_seconds: 10,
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
          "scale": 1, "scale_x": 1, "scale_y": 1, "scale_z": 1,
          "size_x": 1, "size_y": 1, "size_z": 1,
          "dimensions": { "x": 1, "y": 1, "z": 1 },
          "special_fx": "cockpit_overlay_decals",
          "special_fx_file": "scene_images/screen_decals_spider_web_overlay_4.glb",
          "special_fx_type": "overlay"
        },
        "acquirable": [
          {
            "id": "blue_laser", "name": "Blue Laser", "icon": "🔵", "color": "#00d4ff",
            "damage": 3, "bullet_speed": 700, "energy_drain_pct": 5, "can_overheat": 1, "cooldown_seconds": 10,
            "scale": 1, "scale_x": 1, "scale_y": 1, "scale_z": 1,
            "size_x": 1, "size_y": 1, "size_z": 1, "dimensions": { "x": 1, "y": 1, "z": 1 },
            "special_fx": "cockpit_overlay_decals",
            "special_fx_file": "scene_images/screen_decals_spider_web_overlay_4.glb",
            "special_fx_type": "overlay"
          },
          {
            "id": "red_laser", "name": "Red Laser", "icon": "🔴", "color": "#ff2244",
            "damage": 2, "bullet_speed": 550, "energy_drain_pct": 1, "can_overheat": 1, "cooldown_seconds": 5,
            "scale": 1, "scale_x": 1, "scale_y": 1, "scale_z": 1,
            "size_x": 1, "size_y": 1, "size_z": 1, "dimensions": { "x": 1, "y": 1, "z": 1 },
            "special_fx": "cockpit_overlay_decals",
            "special_fx_file": "scene_images/screen_decals_spider_web_overlay_4.glb",
            "special_fx_type": "overlay"
          }
        ]
      },
      ...stageConfig,
      enemies: normalizedStageEnemies
    };

    const otherAssetPoolOptions = { ...options };
    delete otherAssetPoolOptions.createEnemyMeshFn;

    super(scene, configWithDefaults, otherAssetPoolOptions);

    this.hasSeparateProceduralEnemyPool = true;
    this.hasSeparateProceduralEnemyPools = true;
    this.hasSeparateEnemyTypeProceduralPools = true;
    this.proceduralEnemyPools = new Map();

    const procPoolCfg = (stageConfig && stageConfig.proceduralEnemyPoolConfig && typeof stageConfig.proceduralEnemyPoolConfig === 'object')
      ? stageConfig.proceduralEnemyPoolConfig
      : {};
    const interceptorPoolCfg = (procPoolCfg.pools && procPoolCfg.pools.drone_phase_interceptor_3) || {};
    const reconPoolCfg = (procPoolCfg.pools && (procPoolCfg.pools['recon_drone_2.8m'] || procPoolCfg.pools.recon_drone_2_8m)) || {};

    const interceptorMeshBuilder = (options && typeof options.createInterceptorEnemyMeshFn === 'function')
      ? options.createInterceptorEnemyMeshFn
      : (stageConfig && typeof stageConfig.createInterceptorEnemyMeshFn === 'function')
        ? stageConfig.createInterceptorEnemyMeshFn
        : (stageConfig && typeof stageConfig.createPhaseInterceptorMeshFn === 'function')
          ? stageConfig.createPhaseInterceptorMeshFn
          : (stageConfig && typeof stageConfig.createProceduralEnemyMeshFn === 'function')
            ? stageConfig.createProceduralEnemyMeshFn
            : (stageConfig && typeof stageConfig.createEnemyMeshFn === 'function')
              ? stageConfig.createEnemyMeshFn
              : null;

    const reconMeshBuilder = (options && typeof options.createReconDroneEnemyMeshFn === 'function')
      ? options.createReconDroneEnemyMeshFn
      : (stageConfig && typeof stageConfig.createReconDroneEnemyMeshFn === 'function')
        ? stageConfig.createReconDroneEnemyMeshFn
        : (stageConfig && typeof stageConfig.createReconDroneMeshFn === 'function')
          ? stageConfig.createReconDroneMeshFn
          : (stageConfig && typeof stageConfig.createProceduralEnemyMeshFn === 'function')
            ? stageConfig.createProceduralEnemyMeshFn
            : (stageConfig && typeof stageConfig.createEnemyMeshFn === 'function')
              ? stageConfig.createEnemyMeshFn
              : null;

    const enemyLifecycle = {
      onCreate: (options && options.onEnemyCreate) || (stageConfig && stageConfig.onEnemyCreate) || null,
      onSpawn: (options && options.onEnemySpawn) || (stageConfig && stageConfig.onEnemySpawn) || null,
      onDespawn: (options && options.onEnemyDespawn) || (stageConfig && stageConfig.onEnemyDespawn) || null
    };

    this.interceptorProceduralEnemyPool = this.initInterceptorProceduralEnemyPool(interceptorEnemy, {
      device: stageDevice,
      poolName: interceptorPoolCfg.poolName || INTERCEPTOR_PROCEDURAL_ENEMY_POOL_NAME,
      initialSize: interceptorPoolCfg.initialSize || interceptorEnemy.pool_size || 12,
      createProceduralEnemyMeshFn: interceptorMeshBuilder
        ? (cfg, sharedTexMap) => interceptorMeshBuilder({ ...interceptorEnemy, ...(cfg || {}) }, sharedTexMap)
        : null,
      ...enemyLifecycle
    });
    this.phaseInterceptorProceduralEnemyPool = this.interceptorProceduralEnemyPool;

    this.reconDroneProceduralEnemyPool = this.initReconDroneProceduralEnemyPool(reconEnemy, {
      device: stageDevice,
      poolName: reconPoolCfg.poolName || RECON_DRONE_PROCEDURAL_ENEMY_POOL_NAME,
      initialSize: reconPoolCfg.initialSize || reconEnemy.pool_size || 12,
      createProceduralEnemyMeshFn: reconMeshBuilder
        ? (cfg, sharedTexMap) => reconMeshBuilder({ ...reconEnemy, ...(cfg || {}) }, sharedTexMap)
        : null,
      ...enemyLifecycle
    });

    this.proceduralEnemyPoolMap = {
      'drone_phase_interceptor_3': this.interceptorProceduralEnemyPool,
      'recon_drone_2.8m': this.reconDroneProceduralEnemyPool,
      phase_interceptor: this.interceptorProceduralEnemyPool,
      void_recon_drone: this.reconDroneProceduralEnemyPool
    };
    this.proceduralEnemyPoolsByType = this.proceduralEnemyPoolMap;

    this.assetPools = {
      playerWeapons: this.playerWeaponPools,
      enemyWeapons: this.enemyWeaponPools,
      standardEnemies: this.enemyPools,
      get cockpitOverlay() { return null; }
    };
    Object.defineProperty(this.assetPools, 'cockpitOverlay', {
      enumerable: true,
      configurable: true,
      get: () => this.cockpitCracksOverlayPool
    });

    console.log(
      `[WarpOriginObjectPool] Initialized Stage 1 separate procedural enemy pools (` +
      `interceptor=${this.interceptorProceduralEnemyPool.poolName}[${this.interceptorProceduralEnemyPool.pool.length}], ` +
      `recon=${this.reconDroneProceduralEnemyPool.poolName}[${this.reconDroneProceduralEnemyPool.pool.length}], ` +
      `scale=${WARP_ORIGIN_ENEMY_SCALE}) for:`,
      configWithDefaults.stage_name
    );
  }

  initEnemyPools() {
    this.enemyPools = new Map();
  }

  initInterceptorProceduralEnemyPool(enemyConfig = PHASE_INTERCEPTOR_ENEMY_TEMPLATE, poolOptions = {}) {
    const procPool = new DronePhaseInterceptorProceduralEnemyPool(this.scene, enemyConfig, poolOptions);
    this.proceduralEnemyPools.set('drone_phase_interceptor_3', procPool);
    this.proceduralEnemyPools.set('phase_interceptor', procPool);
    this.proceduralEnemyPools.set('phase_interceptor_all', procPool);
    this.proceduralEnemyPools.set('interceptor', procPool);
    if (enemyConfig && enemyConfig.enemy_id !== undefined && enemyConfig.enemy_id !== null) {
      this.proceduralEnemyPools.set(enemyConfig.enemy_id, procPool);
      this.proceduralEnemyPools.set(String(enemyConfig.enemy_id), procPool);
    }
    if (enemyConfig && enemyConfig.id !== undefined && enemyConfig.id !== null) {
      this.proceduralEnemyPools.set(enemyConfig.id, procPool);
      this.proceduralEnemyPools.set(String(enemyConfig.id), procPool);
    }
    return procPool;
  }

  initReconDroneProceduralEnemyPool(enemyConfig = RECON_DRONE_ENEMY_TEMPLATE, poolOptions = {}) {
    const procPool = new ReconDroneProceduralEnemyPool(this.scene, enemyConfig, poolOptions);
    this.proceduralEnemyPools.set('recon_drone_2.8m', procPool);
    this.proceduralEnemyPools.set('void_recon_drone', procPool);
    this.proceduralEnemyPools.set('void_recon_drone_mobile', procPool);
    this.proceduralEnemyPools.set('recon_drone', procPool);
    this.proceduralEnemyPools.set('scout_drone', procPool);
    if (enemyConfig && enemyConfig.enemy_id !== undefined && enemyConfig.enemy_id !== null) {
      this.proceduralEnemyPools.set(enemyConfig.enemy_id, procPool);
      this.proceduralEnemyPools.set(String(enemyConfig.enemy_id), procPool);
    }
    if (enemyConfig && enemyConfig.id !== undefined && enemyConfig.id !== null) {
      this.proceduralEnemyPools.set(enemyConfig.id, procPool);
      this.proceduralEnemyPools.set(String(enemyConfig.id), procPool);
    }
    return procPool;
  }

  getInterceptorProceduralEnemyPool() {
    return this.interceptorProceduralEnemyPool || this.proceduralEnemyPools.get('drone_phase_interceptor_3') || null;
  }

  getPhaseInterceptorProceduralEnemyPool() {
    return this.getInterceptorProceduralEnemyPool();
  }

  getReconDroneProceduralEnemyPool() {
    return this.reconDroneProceduralEnemyPool || this.proceduralEnemyPools.get('recon_drone_2.8m') || null;
  }

  getProceduralEnemyPools() {
    return {
      'drone_phase_interceptor_3': this.getInterceptorProceduralEnemyPool(),
      'recon_drone_2.8m': this.getReconDroneProceduralEnemyPool(),
      phase_interceptor: this.getInterceptorProceduralEnemyPool(),
      void_recon_drone: this.getReconDroneProceduralEnemyPool()
    };
  }

  getProceduralEnemyPool(enemyConfig = null) {
    if (enemyConfig === null || enemyConfig === undefined) {
      return this.getInterceptorProceduralEnemyPool() || this.getReconDroneProceduralEnemyPool() || null;
    }
    const kind = resolveWarpOriginEnemyKind(enemyConfig);
    if (kind === 'drone_phase_interceptor_3') {
      return this.getInterceptorProceduralEnemyPool();
    }
    return this.getReconDroneProceduralEnemyPool();
  }

  getEnemyPool(enemyConfig = null) {
    return this.getProceduralEnemyPool(enemyConfig);
  }

  spawnProceduralEnemy(enemyConfig = null, position = null, quaternion = null, scale = null) {
    const procPool = this.getProceduralEnemyPool(enemyConfig);
    if (!procPool) return null;

    const mesh = procPool.spawn(position, quaternion, scale);
    if (mesh) {
      mesh.userData = mesh.userData || {};
      mesh.userData.fromPool = true;
      mesh.userData.fromProceduralEnemyPool = true;
      mesh.userData.isProceduralEnemyGraphic = true;
      mesh.userData.isProceduralWarpOriginEnemy = true;
      mesh.userData.proceduralEnemyKind = procPool.enemyKind;
      mesh.userData.poolCategory = 'procedural_enemy';
      mesh.userData.proceduralPoolName = procPool.poolName;
      mesh.userData.pooledEnemyKey = procPool.enemyKind;
      mesh.userData.poolKey = procPool.enemyKind;
      const ctrl = mesh.userData.proceduralController || mesh.userData.dronePhaseInterceptor3 || mesh.userData.reconDrone;
      if (ctrl && typeof ctrl.update === 'function') {
        ctrl.update(0, mesh.userData.proceduralElapsed || 0);
      }
    }
    return mesh;
  }

  spawnInterceptorProceduralEnemy(position = null, quaternion = null, scale = null) {
    return this.spawnProceduralEnemy('drone_phase_interceptor_3', position, quaternion, scale);
  }

  spawnReconDroneProceduralEnemy(position = null, quaternion = null, scale = null) {
    return this.spawnProceduralEnemy('recon_drone_2.8m', position, quaternion, scale);
  }

  spawnEnemy(enemyConfig, position, quaternion = null, scale = null) {
    return this.spawnProceduralEnemy(enemyConfig, position, quaternion, scale);
  }

  despawnProceduralEnemy(mesh, enemyConfig = null) {
    if (!mesh) return false;

    const uniqueProcPools = new Set([
      this.interceptorProceduralEnemyPool,
      this.reconDroneProceduralEnemyPool,
      ...(this.proceduralEnemyPools ? this.proceduralEnemyPools.values() : [])
    ].filter(Boolean));

    for (const pool of uniqueProcPools) {
      if (pool.active && pool.active.has(mesh)) {
        pool.despawn(mesh);
        return true;
      }
    }

    const meshKind = resolveWarpOriginEnemyKind(mesh || enemyConfig);
    const targetPool = (meshKind === 'drone_phase_interceptor_3')
      ? this.getInterceptorProceduralEnemyPool()
      : this.getReconDroneProceduralEnemyPool();

    if (targetPool && mesh.userData && (mesh.userData.fromProceduralEnemyPool || mesh.userData.isProceduralWarpOriginEnemy)) {
      targetPool.despawn(mesh);
      return true;
    }
    return false;
  }

  despawnEnemy(mesh, enemyConfig = null) {
    if (!mesh) return;
    if (this.despawnProceduralEnemy(mesh, enemyConfig)) {
      return;
    }
    super.despawnEnemy(mesh, enemyConfig);
  }

  despawnAllProceduralEnemies() {
    const uniqueProcPools = new Set([
      this.interceptorProceduralEnemyPool,
      this.reconDroneProceduralEnemyPool,
      ...(this.proceduralEnemyPools ? this.proceduralEnemyPools.values() : [])
    ].filter(Boolean));
    for (const pool of uniqueProcPools) {
      if (typeof pool.despawnAll === 'function') {
        pool.despawnAll();
      }
    }
  }

  despawnAllEnemies() {
    this.despawnAllProceduralEnemies();
    super.despawnAllEnemies();
  }

  dispose() {
    const uniqueProcPools = new Set([
      this.interceptorProceduralEnemyPool,
      this.reconDroneProceduralEnemyPool,
      ...(this.proceduralEnemyPools ? this.proceduralEnemyPools.values() : [])
    ].filter(Boolean));

    if (typeof window !== 'undefined') {
      if (window.stageProceduralEnemyPool && uniqueProcPools.has(window.stageProceduralEnemyPool)) window.stageProceduralEnemyPool = null;
      if (window.stageInterceptorProceduralEnemyPool && uniqueProcPools.has(window.stageInterceptorProceduralEnemyPool)) window.stageInterceptorProceduralEnemyPool = null;
      if (window.stagePhaseInterceptorEnemyPool && uniqueProcPools.has(window.stagePhaseInterceptorEnemyPool)) window.stagePhaseInterceptorEnemyPool = null;
      if (window.stageReconDroneProceduralEnemyPool && uniqueProcPools.has(window.stageReconDroneProceduralEnemyPool)) window.stageReconDroneProceduralEnemyPool = null;
      if (window.stageReconDroneEnemyPool && uniqueProcPools.has(window.stageReconDroneEnemyPool)) window.stageReconDroneEnemyPool = null;
      if (
        window.stageProceduralEnemyPools &&
        (uniqueProcPools.has(window.stageProceduralEnemyPools.drone_phase_interceptor_3) ||
          uniqueProcPools.has(window.stageProceduralEnemyPools['recon_drone_2.8m']))
      ) {
        if (window.stageProceduralEnemyPool === window.stageProceduralEnemyPools) {
          window.stageProceduralEnemyPool = null;
        }
        window.stageProceduralEnemyPools = null;
      }
    }

    for (const pool of uniqueProcPools) {
      if (pool && typeof pool.dispose === 'function') {
        pool.dispose();
      }
    }
    if (this.proceduralEnemyPools) {
      this.proceduralEnemyPools.clear();
    }
    this.interceptorProceduralEnemyPool = null;
    this.phaseInterceptorProceduralEnemyPool = null;
    this.reconDroneProceduralEnemyPool = null;
    this.proceduralEnemyPoolMap = null;
    this.proceduralEnemyPoolsByType = null;

    super.dispose();
  }

  async initCockpitCracksPool() {
    return super.initCockpitCracksPool();
  }
}

export function createStagePool(scene, stageConfig = {}, options = {}) {
  return new WarpOriginObjectPool(scene, stageConfig, options);
}

export default createStagePool;
export { MeshPool, StageObjectPool };

export const UNIFIED_POOL_PARK_Y = -10000;
export const UNIFIED_POOL_GROUP = "CharacterPool";
