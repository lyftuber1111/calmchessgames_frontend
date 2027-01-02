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

// Dedicated separate procedural enemy pool names (isolated from UI, weapons, environment,
// and strictly separate for each of Stage 6's two enemy types)
export const SECTOR6_INTERCEPTOR_PROCEDURAL_ENEMY_POOL_NAME = 'nebula_outpost_procedural_enemy_sector6_interceptor';
export const SECTOR6_RECON_DRONE_PROCEDURAL_ENEMY_POOL_NAME = 'nebula_outpost_procedural_enemy_sector6_recon_drone';
export const PROCEDURAL_ENEMY_POOL_NAMES = {
  'sector6_interceptor': SECTOR6_INTERCEPTOR_PROCEDURAL_ENEMY_POOL_NAME,
  'sector6_recon_drone': SECTOR6_RECON_DRONE_PROCEDURAL_ENEMY_POOL_NAME
};

export const SECTOR6_INTERCEPTOR_ENEMY_SCALE = 0.90;
export const SECTOR6_RECON_DRONE_ENEMY_SCALE = 1.0;

export {
  COCKPIT_CRACKS_GLB_URL,
  fitCockpitCracksToCamera,
  fitCockpitOverlayToCamera,
  loadCockpitCracksGlbAsset,
  loadCockpitCracksAsset
};

/**
 * Classifies a Stage 6 Nebula Outpost enemy instance, mesh, string key, or config object
 * into one of Stage 6's two separate procedural enemy pool keys:
 *   - 'sector6_interceptor'
 *   - 'sector6_recon_drone'
 */
export function resolveNebulaOutpostEnemyKind(enemyOrConfig) {
  if (!enemyOrConfig) return 'sector6_recon_drone';

  if (typeof enemyOrConfig === 'string') {
    const s = enemyOrConfig.toLowerCase();
    if (s.includes('interceptor')) {
      return 'sector6_interceptor';
    }
    return 'sector6_recon_drone';
  }

  const mesh = enemyOrConfig.mesh ? enemyOrConfig.mesh : enemyOrConfig;
  const ud = mesh && mesh.userData ? mesh.userData : null;
  if (ud) {
    if (ud.isSector6Interceptor || ud.proceduralEnemyKind === 'sector6_interceptor') {
      return 'sector6_interceptor';
    }
    if (ud.isSector6ReconDrone || ud.proceduralEnemyKind === 'sector6_recon_drone') {
      return 'sector6_recon_drone';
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

  if (combined.includes('interceptor')) {
    return 'sector6_interceptor';
  }
  return 'sector6_recon_drone';
}

function resolveStage6DeviceDir(deviceLike = '') {
  const raw = String(deviceLike || '').trim().toLowerCase();
  return (raw === 'mobile' || raw === 'desktop' || raw === 'vr' || raw === 'arcore') ? raw : 'desktop';
}

export const SECTOR6_RECON_DRONE_ENEMY_TEMPLATE = {
  "id": "stage_6_recon_drone",
  "enemy_id": "stage_6_recon_drone",
  "name": "Sector 6 Recon Drone",
  "enemy_name": "Sector 6 Recon Drone",
  "device_type": "all",
  "enemy_class": "Scout Drone",
  "icon": "🛸",
  "model_3d_type": "sector6_recon_drone",
  "model_3d_url": "",
  "procedural_model_url": "desktop/nebula_outpost_images/sector6_recon_drone.js",
  "scale": SECTOR6_RECON_DRONE_ENEMY_SCALE,
  "length": 3.32,
  "height": 2.74,
  "depth": 3.24,
  "circumference": 10.30,
  "color": "#00dcff",
  "hits": 2,
  "armor": 10,
  "has_force_field": 0,
  "shield": 0,
  "speed": 220,
  "attack_damage": 5,
  "weapon_name": "Cyclops Targeting Beam & Seeker Pods",
  "weapon_damage": 5,
  "weapon_speed": 480,
  "weapon_color": "#ff1434",
  "weapon_scale": 1, "weapon_scale_x": 1, "weapon_scale_y": 1, "weapon_scale_z": 1,
  "weapon_size_x": 0.6, "weapon_size_y": 0.6, "weapon_size_z": 1,
  "weapon_dimensions": { "x": 0.6, "y": 0.6, "z": 1 },
  "weapon_special_fx": "cockpit_overlay_decals",
  "weapon_special_fx_file": "scene_images/screen_decals_spider_web_overlay_4.glb",
  "weapon_special_fx_type": "overlay",
  "fire_rate": 2.4, "fire_rate_seconds": 2.4, "fire_rate_ms": 2400, "fire_rate_times_per_sec": 0.417,
  "score": 150,
  "threat": "Medium",
  "piercing": "any",
  "pool_size": 14
};

export const SECTOR6_INTERCEPTOR_ENEMY_TEMPLATE = {
  "id": "stage_6_interceptor",
  "enemy_id": "stage_6_interceptor",
  "name": "Sector 6 Strike Interceptor",
  "enemy_name": "Sector 6 Strike Interceptor",
  "device_type": "all",
  "enemy_class": "Fast Interceptor",
  "icon": "🚀",
  "model_3d_type": "sector6_interceptor",
  "model_3d_url": "",
  "procedural_model_url": "desktop/nebula_outpost_images/sector6_interceptor.js",
  "scale": SECTOR6_INTERCEPTOR_ENEMY_SCALE,
  "length": 5.40,
  "height": 1.48,
  "depth": 5.40,
  "circumference": 16.96,
  "color": "#38bdf8",
  "hits": 4,
  "armor": 20,
  "has_force_field": 0,
  "shield": 0,
  "speed": 250,
  "attack_damage": 8,
  "weapon_name": "Nose Autocannons, Rail-Cannons & Ordnance Pods",
  "weapon_damage": 8,
  "weapon_speed": 560,
  "weapon_color": "#1ceeff",
  "weapon_scale": 1, "weapon_scale_x": 1, "weapon_scale_y": 1, "weapon_scale_z": 1,
  "weapon_size_x": 1, "weapon_size_y": 1, "weapon_size_z": 1,
  "weapon_dimensions": { "x": 1, "y": 1, "z": 1 },
  "weapon_special_fx": "cockpit_overlay_decals",
  "weapon_special_fx_file": "scene_images/screen_decals_spider_web_overlay_4.glb",
  "weapon_special_fx_type": "overlay",
  "fire_rate": 2.6, "fire_rate_seconds": 2.6, "fire_rate_ms": 2600, "fire_rate_times_per_sec": 0.385,
  "score": 300,
  "threat": "High",
  "piercing": "any",
  "pool_size": 14
};

function normalizeStage6EnemyConfig(enemyKind, incomingConfig = {}, fallbackDevice = 'desktop') {
  const isInterceptor = enemyKind === 'sector6_interceptor';
  const baseTemplate = isInterceptor ? SECTOR6_INTERCEPTOR_ENEMY_TEMPLATE : SECTOR6_RECON_DRONE_ENEMY_TEMPLATE;
  const defaultScale = isInterceptor ? SECTOR6_INTERCEPTOR_ENEMY_SCALE : SECTOR6_RECON_DRONE_ENEMY_SCALE;
  const resolvedDevice = resolveStage6DeviceDir(
    (incomingConfig && incomingConfig.device_type && incomingConfig.device_type !== 'all')
      ? incomingConfig.device_type
      : fallbackDevice
  );

  const normalized = {
    ...baseTemplate,
    ...(incomingConfig || {})
  };
  normalized.id = isInterceptor ? 'stage_6_interceptor' : 'stage_6_recon_drone';
  normalized.enemy_id = normalized.id;
  normalized.model_3d_type = isInterceptor ? 'sector6_interceptor' : 'sector6_recon_drone';
  normalized.model_3d_url = '';
  const targetFile = isInterceptor ? 'sector6_interceptor.js' : 'sector6_recon_drone.js';
  normalized.procedural_model_url = (
    incomingConfig &&
    typeof incomingConfig.procedural_model_url === 'string' &&
    incomingConfig.procedural_model_url.trim().endsWith(`nebula_outpost_images/${targetFile}`)
  )
    ? incomingConfig.procedural_model_url.trim()
    : `${resolvedDevice}/nebula_outpost_images/${targetFile}`;
  normalized.scale = defaultScale;
  normalized.length = baseTemplate.length;
  normalized.height = baseTemplate.height;
  normalized.depth = baseTemplate.depth;
  normalized.circumference = baseTemplate.circumference;
  normalized.pool_size = Math.max(12, Math.min(Number(normalized.pool_size) || 14, 18));
  return normalized;
}

/**
 * Dedicated Separate Procedural Enemy Graphics Pool for a single Stage 6: Nebula Outpost enemy type.
 * Strictly isolated from UI/cockpit overlay, weapon, and environment pools.
 */
export class NebulaOutpostProceduralEnemyPool extends MeshPool {
  constructor(scene, enemyKind = 'sector6_recon_drone', enemyConfig = {}, options = {}) {
    const resolvedKind = (enemyKind === 'sector6_interceptor' || resolveNebulaOutpostEnemyKind(enemyKind) === 'sector6_interceptor')
      ? 'sector6_interceptor'
      : 'sector6_recon_drone';
    const isInterceptor = resolvedKind === 'sector6_interceptor';
    const normalizedEnemyConfig = normalizeStage6EnemyConfig(resolvedKind, enemyConfig, options.device || 'desktop');
    const defaultScale = isInterceptor ? SECTOR6_INTERCEPTOR_ENEMY_SCALE : SECTOR6_RECON_DRONE_ENEMY_SCALE;

    const initialSize = Math.max(12, Math.min(Number(options.initialSize || normalizedEnemyConfig.pool_size) || 14, 18));
    const poolName = options.poolName || (isInterceptor
      ? SECTOR6_INTERCEPTOR_PROCEDURAL_ENEMY_POOL_NAME
      : SECTOR6_RECON_DRONE_PROCEDURAL_ENEMY_POOL_NAME);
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
          mesh.userData.isProceduralNebulaOutpostEnemy = true;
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
    this.enemyType = normalizedEnemyConfig.enemy_id || (isInterceptor ? 'stage_6_interceptor' : 'stage_6_recon_drone');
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
      `[NebulaOutpostProceduralEnemyPool] Pre-allocated separate procedural enemy pool for ${this.enemyKind} (${this.pool.length} instances, scale=${this.defaultScale}): ${this.poolName}`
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
      mesh.userData.isProceduralNebulaOutpostEnemy = true;
      mesh.userData.proceduralEnemyKind = this.enemyKind;
      mesh.userData.poolCategory = 'procedural_enemy';
      mesh.userData.proceduralPoolName = this.poolName;
      mesh.userData.pooledEnemyKey = this.enemyKind;
      mesh.userData.poolKey = this.enemyKind;
      const ctrl = mesh.userData.proceduralController || mesh.userData.sector6Interceptor || mesh.userData.sector6ReconDrone;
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
      const ctrl = mesh.userData && (mesh.userData.proceduralController || mesh.userData.sector6Interceptor || mesh.userData.sector6ReconDrone);
      if (ctrl && typeof ctrl.dispose === 'function') {
        try { ctrl.dispose(); } catch (_) {}
      }
    }
    if (this._ownsSharedTextures && this._sharedProceduralTextures) {
      for (const val of this._sharedProceduralTextures.values()) {
        if (val && typeof val.dispose === 'function') {
          try { val.dispose(); } catch (_) {}
        } else if (val && Array.isArray(val.tracked)) {
          val.tracked.forEach((t) => { try { if (t && typeof t.dispose === 'function') t.dispose(); } catch (_) {} });
        }
      }
      this._sharedProceduralTextures.clear();
    }
    super.dispose();
  }
}

export class Sector6InterceptorProceduralEnemyPool extends NebulaOutpostProceduralEnemyPool {
  constructor(scene, enemyConfig = {}, options = {}) {
    super(scene, 'sector6_interceptor', enemyConfig, {
      poolName: SECTOR6_INTERCEPTOR_PROCEDURAL_ENEMY_POOL_NAME,
      ...options
    });
  }
}

export class Sector6ReconDroneProceduralEnemyPool extends NebulaOutpostProceduralEnemyPool {
  constructor(scene, enemyConfig = {}, options = {}) {
    super(scene, 'sector6_recon_drone', enemyConfig, {
      poolName: SECTOR6_RECON_DRONE_PROCEDURAL_ENEMY_POOL_NAME,
      ...options
    });
  }
}

export function createSector6InterceptorProceduralEnemyPool(scene, enemyConfig = {}, options = {}) {
  return new Sector6InterceptorProceduralEnemyPool(scene, enemyConfig, options);
}

export function createSector6ReconDroneProceduralEnemyPool(scene, enemyConfig = {}, options = {}) {
  return new Sector6ReconDroneProceduralEnemyPool(scene, enemyConfig, options);
}

export function createProceduralEnemyPool(scene, enemyConfig = {}, options = {}) {
  const kind = resolveNebulaOutpostEnemyKind((options && options.enemyKind) || enemyConfig);
  if (kind === 'sector6_interceptor') {
    return new Sector6InterceptorProceduralEnemyPool(scene, enemyConfig, options);
  }
  return new Sector6ReconDroneProceduralEnemyPool(scene, enemyConfig, options);
}

export function createProceduralEnemyPools(scene, stageConfig = {}, options = {}) {
  const incomingEnemies = (stageConfig && Array.isArray(stageConfig.enemies)) ? stageConfig.enemies : [];
  const incomingInterceptor = incomingEnemies.find(e => resolveNebulaOutpostEnemyKind(e) === 'sector6_interceptor') || {};
  const incomingRecon = incomingEnemies.find(e => resolveNebulaOutpostEnemyKind(e) === 'sector6_recon_drone') || {};

  const interceptorPool = createSector6InterceptorProceduralEnemyPool(scene, incomingInterceptor, (options && options.interceptorOptions) || {});
  const reconDronePool = createSector6ReconDroneProceduralEnemyPool(scene, incomingRecon, (options && options.reconOptions) || {});

  return {
    interceptorPool,
    reconDronePool,
    'sector6_interceptor': interceptorPool,
    'sector6_recon_drone': reconDronePool,
    stage_6_interceptor: interceptorPool,
    stage_6_recon_drone: reconDronePool
  };
}

/**
 * Wormhole XR - Stage 6: Nebula Outpost Object Pool
 * Strictly separates Stage 6's TWO procedural enemy pools from UI/cockpit overlay,
 * weapon, and environment pools.
 */
export class NebulaOutpostObjectPool extends StageObjectPool {
  constructor(scene, stageConfig = {}, options = {}) {
    const stageDevice = resolveStage6DeviceDir(
      (stageConfig && (stageConfig.device || (stageConfig.meta && stageConfig.meta.device))) || options.device || 'desktop'
    );
    const incomingEnemies = (stageConfig && Array.isArray(stageConfig.enemies)) ? stageConfig.enemies : [];
    const incomingRecon = incomingEnemies.find(e => resolveNebulaOutpostEnemyKind(e) === 'sector6_recon_drone');
    const incomingInterceptor = incomingEnemies.find(e => resolveNebulaOutpostEnemyKind(e) === 'sector6_interceptor');

    const reconEnemy = normalizeStage6EnemyConfig('sector6_recon_drone', incomingRecon, stageDevice);
    const interceptorEnemy = normalizeStage6EnemyConfig('sector6_interceptor', incomingInterceptor, stageDevice);
    const normalizedStageEnemies = [reconEnemy, interceptorEnemy];

    const configWithDefaults = {
      stage_level: 6,
      stage_name: "Nebula Outpost",
      stage_slug: "nebula_outpost",
      environment_theme: "Ion Nebula Emerald",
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
      initial_enemy_pool_size: 28,
      waves: [
        { "wave_number": 1, "enemy_count": 6, "interval_seconds": 0, "delay_ms": 0, "description": "Wave 1: Sector Assault (6 Enemies)" },
        { "wave_number": 2, "enemy_count": 10, "interval_seconds": 15, "delay_ms": 15000, "description": "Wave 2: Sector Assault (10 Enemies)" },
        { "wave_number": 3, "enemy_count": 9, "interval_seconds": 15, "delay_ms": 30000, "description": "Wave 3: Sector Assault (9 Enemies)" }
      ],
      total_waves: 3,
      wave_interval_seconds: 15,
      weapons: {
        "initial": {
          "id": "stage_6_laser", "name": "Stage 6 Laser", "icon": "⚡", "color": "#00f0ff",
          "damage": 2, "bullet_speed": 600, "energy_drain_pct": 10, "can_overheat": 1, "cooldown_seconds": 5,
          "scale": 1, "scale_x": 1, "scale_y": 1, "scale_z": 1,
          "size_x": 1, "size_y": 1, "size_z": 1, "dimensions": { "x": 1, "y": 1, "z": 1 },
          "special_fx": "cockpit_overlay_decals",
          "special_fx_file": "scene_images/screen_decals_spider_web_overlay_4.glb",
          "special_fx_type": "overlay"
        },
        "acquirable": []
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
    const interceptorPoolCfg = (procPoolCfg.pools && procPoolCfg.pools.sector6_interceptor) || {};
    const reconPoolCfg = (procPoolCfg.pools && procPoolCfg.pools.sector6_recon_drone) || {};

    const interceptorMeshBuilder = (options && typeof options.createInterceptorEnemyMeshFn === 'function')
      ? options.createInterceptorEnemyMeshFn
      : (stageConfig && typeof stageConfig.createInterceptorEnemyMeshFn === 'function')
        ? stageConfig.createInterceptorEnemyMeshFn
        : (stageConfig && typeof stageConfig.createProceduralEnemyMeshFn === 'function')
          ? stageConfig.createProceduralEnemyMeshFn
          : (stageConfig && typeof stageConfig.createEnemyMeshFn === 'function')
            ? stageConfig.createEnemyMeshFn
            : null;

    const reconMeshBuilder = (options && typeof options.createReconDroneEnemyMeshFn === 'function')
      ? options.createReconDroneEnemyMeshFn
      : (stageConfig && typeof stageConfig.createReconDroneEnemyMeshFn === 'function')
        ? stageConfig.createReconDroneEnemyMeshFn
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

    this.sector6InterceptorProceduralEnemyPool = this.initInterceptorProceduralEnemyPool(interceptorEnemy, {
      device: stageDevice,
      poolName: interceptorPoolCfg.poolName || SECTOR6_INTERCEPTOR_PROCEDURAL_ENEMY_POOL_NAME,
      initialSize: interceptorPoolCfg.initialSize || interceptorEnemy.pool_size || 14,
      createProceduralEnemyMeshFn: interceptorMeshBuilder
        ? (cfg, sharedTexMap) => interceptorMeshBuilder({ ...interceptorEnemy, ...(cfg || {}) }, sharedTexMap)
        : null,
      ...enemyLifecycle
    });
    this.interceptorProceduralEnemyPool = this.sector6InterceptorProceduralEnemyPool;

    this.sector6ReconDroneProceduralEnemyPool = this.initReconDroneProceduralEnemyPool(reconEnemy, {
      device: stageDevice,
      poolName: reconPoolCfg.poolName || SECTOR6_RECON_DRONE_PROCEDURAL_ENEMY_POOL_NAME,
      initialSize: reconPoolCfg.initialSize || reconEnemy.pool_size || 14,
      createProceduralEnemyMeshFn: reconMeshBuilder
        ? (cfg, sharedTexMap) => reconMeshBuilder({ ...reconEnemy, ...(cfg || {}) }, sharedTexMap)
        : null,
      ...enemyLifecycle
    });
    this.reconDroneProceduralEnemyPool = this.sector6ReconDroneProceduralEnemyPool;

    this.proceduralEnemyPoolMap = {
      'sector6_interceptor': this.sector6InterceptorProceduralEnemyPool,
      'sector6_recon_drone': this.sector6ReconDroneProceduralEnemyPool,
      stage_6_interceptor: this.sector6InterceptorProceduralEnemyPool,
      stage_6_recon_drone: this.sector6ReconDroneProceduralEnemyPool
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
      `[NebulaOutpostObjectPool] Initialized Stage 6 separate procedural enemy pools (` +
      `interceptor=${this.sector6InterceptorProceduralEnemyPool.poolName}[${this.sector6InterceptorProceduralEnemyPool.pool.length}], ` +
      `recon=${this.sector6ReconDroneProceduralEnemyPool.poolName}[${this.sector6ReconDroneProceduralEnemyPool.pool.length}]) for:`,
      configWithDefaults.stage_name
    );
  }

  initEnemyPools() {
    this.enemyPools = new Map();
  }

  initInterceptorProceduralEnemyPool(enemyConfig = SECTOR6_INTERCEPTOR_ENEMY_TEMPLATE, poolOptions = {}) {
    const procPool = new Sector6InterceptorProceduralEnemyPool(this.scene, enemyConfig, poolOptions);
    this.proceduralEnemyPools.set('sector6_interceptor', procPool);
    this.proceduralEnemyPools.set('stage_6_interceptor', procPool);
    this.proceduralEnemyPools.set('nebula_interceptor', procPool);
    if (enemyConfig && enemyConfig.enemy_id) this.proceduralEnemyPools.set(String(enemyConfig.enemy_id), procPool);
    if (enemyConfig && enemyConfig.id) this.proceduralEnemyPools.set(String(enemyConfig.id), procPool);
    return procPool;
  }

  initReconDroneProceduralEnemyPool(enemyConfig = SECTOR6_RECON_DRONE_ENEMY_TEMPLATE, poolOptions = {}) {
    const procPool = new Sector6ReconDroneProceduralEnemyPool(this.scene, enemyConfig, poolOptions);
    this.proceduralEnemyPools.set('sector6_recon_drone', procPool);
    this.proceduralEnemyPools.set('stage_6_recon_drone', procPool);
    this.proceduralEnemyPools.set('nebula_recon_drone', procPool);
    if (enemyConfig && enemyConfig.enemy_id) this.proceduralEnemyPools.set(String(enemyConfig.enemy_id), procPool);
    if (enemyConfig && enemyConfig.id) this.proceduralEnemyPools.set(String(enemyConfig.id), procPool);
    return procPool;
  }

  getSector6InterceptorProceduralEnemyPool() {
    return this.sector6InterceptorProceduralEnemyPool || this.proceduralEnemyPools.get('sector6_interceptor') || null;
  }

  getSector6ReconDroneProceduralEnemyPool() {
    return this.sector6ReconDroneProceduralEnemyPool || this.proceduralEnemyPools.get('sector6_recon_drone') || null;
  }

  getProceduralEnemyPools() {
    return {
      'sector6_interceptor': this.getSector6InterceptorProceduralEnemyPool(),
      'sector6_recon_drone': this.getSector6ReconDroneProceduralEnemyPool(),
      stage_6_interceptor: this.getSector6InterceptorProceduralEnemyPool(),
      stage_6_recon_drone: this.getSector6ReconDroneProceduralEnemyPool()
    };
  }

  getProceduralEnemyPool(enemyConfig = null) {
    if (enemyConfig === null || enemyConfig === undefined) {
      return this.getSector6ReconDroneProceduralEnemyPool() || this.getSector6InterceptorProceduralEnemyPool() || null;
    }
    const kind = resolveNebulaOutpostEnemyKind(enemyConfig);
    if (kind === 'sector6_interceptor') {
      return this.getSector6InterceptorProceduralEnemyPool();
    }
    return this.getSector6ReconDroneProceduralEnemyPool();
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
      mesh.userData.isProceduralNebulaOutpostEnemy = true;
      mesh.userData.proceduralEnemyKind = procPool.enemyKind;
      mesh.userData.poolCategory = 'procedural_enemy';
      mesh.userData.proceduralPoolName = procPool.poolName;
      mesh.userData.pooledEnemyKey = procPool.enemyKind;
      mesh.userData.poolKey = procPool.enemyKind;
    }
    return mesh;
  }

  spawnEnemy(enemyConfig, position, quaternion = null, scale = null) {
    return this.spawnProceduralEnemy(enemyConfig, position, quaternion, scale);
  }

  despawnProceduralEnemy(mesh, enemyConfig = null) {
    if (!mesh) return false;
    const uniqueProcPools = new Set([
      this.sector6InterceptorProceduralEnemyPool,
      this.sector6ReconDroneProceduralEnemyPool,
      ...(this.proceduralEnemyPools ? this.proceduralEnemyPools.values() : [])
    ].filter(Boolean));

    for (const pool of uniqueProcPools) {
      if (pool.active && pool.active.has(mesh)) {
        pool.despawn(mesh);
        return true;
      }
    }

    const meshKind = resolveNebulaOutpostEnemyKind(mesh || enemyConfig);
    const targetPool = (meshKind === 'sector6_interceptor')
      ? this.getSector6InterceptorProceduralEnemyPool()
      : this.getSector6ReconDroneProceduralEnemyPool();

    if (targetPool && mesh.userData && (mesh.userData.fromProceduralEnemyPool || mesh.userData.isProceduralNebulaOutpostEnemy)) {
      targetPool.despawn(mesh);
      return true;
    }
    return false;
  }

  despawnEnemy(mesh, enemyConfig = null) {
    if (!mesh) return;
    if (this.despawnProceduralEnemy(mesh, enemyConfig)) return;
    super.despawnEnemy(mesh, enemyConfig);
  }

  despawnAllProceduralEnemies() {
    const uniqueProcPools = new Set([
      this.sector6InterceptorProceduralEnemyPool,
      this.sector6ReconDroneProceduralEnemyPool,
      ...(this.proceduralEnemyPools ? this.proceduralEnemyPools.values() : [])
    ].filter(Boolean));
    for (const pool of uniqueProcPools) {
      if (typeof pool.despawnAll === 'function') pool.despawnAll();
    }
  }

  despawnAllEnemies() {
    this.despawnAllProceduralEnemies();
    super.despawnAllEnemies();
  }

  dispose() {
    const uniqueProcPools = new Set([
      this.sector6InterceptorProceduralEnemyPool,
      this.sector6ReconDroneProceduralEnemyPool,
      ...(this.proceduralEnemyPools ? this.proceduralEnemyPools.values() : [])
    ].filter(Boolean));

    if (typeof window !== 'undefined') {
      if (window.stageProceduralEnemyPool && uniqueProcPools.has(window.stageProceduralEnemyPool)) window.stageProceduralEnemyPool = null;
      if (window.stageSector6InterceptorPool && uniqueProcPools.has(window.stageSector6InterceptorPool)) window.stageSector6InterceptorPool = null;
      if (window.stageSector6ReconDronePool && uniqueProcPools.has(window.stageSector6ReconDronePool)) window.stageSector6ReconDronePool = null;
      if (
        window.stageProceduralEnemyPools &&
        (uniqueProcPools.has(window.stageProceduralEnemyPools.sector6_interceptor) ||
          uniqueProcPools.has(window.stageProceduralEnemyPools.sector6_recon_drone))
      ) {
        if (window.stageProceduralEnemyPool === window.stageProceduralEnemyPools) {
          window.stageProceduralEnemyPool = null;
        }
        window.stageProceduralEnemyPools = null;
      }
    }

    for (const pool of uniqueProcPools) {
      if (pool && typeof pool.dispose === 'function') pool.dispose();
    }
    if (this.proceduralEnemyPools) this.proceduralEnemyPools.clear();
    this.sector6InterceptorProceduralEnemyPool = null;
    this.interceptorProceduralEnemyPool = null;
    this.sector6ReconDroneProceduralEnemyPool = null;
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
  return new NebulaOutpostObjectPool(scene, stageConfig, options);
}

export default createStagePool;
export { MeshPool, StageObjectPool };

export const UNIFIED_POOL_PARK_Y = -10000;
export const UNIFIED_POOL_GROUP = "CharacterPool";
