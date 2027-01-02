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

export const RELATIVISTIC_ENEMY_SHIP_SCALE = 1.0;
export const PROCEDURAL_ENEMY_POOL_NAME = 'event_horizon_procedural_enemy_relativistic_ship';

export {
  COCKPIT_CRACKS_GLB_URL,
  fitCockpitCracksToCamera,
  fitCockpitOverlayToCamera,
  loadCockpitCracksGlbAsset,
  loadCockpitCracksAsset
};

export const RELATIVISTIC_ENEMY_SHIP_TEMPLATE = {
  "id": "relativistic_enemy_ship",
  "enemy_id": "relativistic_enemy_ship",
  "name": "Relativistic Enemy Ship",
  "enemy_name": "Relativistic Enemy Ship",
  "device_type": "all",
  "enemy_class": "Quad-Tachyon Stealth Gunship",
  "icon": "🛰️",
  "model_3d_type": "relativistic_enemy_ship",
  "model_3d_url": "",
  "procedural_model_url": "desktop/event_horizon_images/relativistic_enemy_ship.js",
  "scale": RELATIVISTIC_ENEMY_SHIP_SCALE,
  "length": 4.64,
  "height": 2.52,
  "depth": 6.0,
  "circumference": 16.71,
  "color": "#ffd166",
  "hits": 2,
  "hits_to_destroy": 2,
  "armor": 2,
  "armor_strength": 2,
  "has_force_field": 0,
  "shield": 0,
  "shield_capacity_hits": 0,
  "speed": 200,
  "attack_damage": 2,
  "weapon_name": "Quad Tachyon Lance Missiles",
  "weapon_damage": 2,
  "weapon_damage_pct": 2,
  "weapon_speed": 480,
  "weapon_color": "#ff1ea8",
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
  "fire_rate": 7.5,
  "fire_rate_seconds": 7.5,
  "fire_rate_ms": 7500,
  "fire_rate_times_per_sec": 0.133,
  "score": 500,
  "score_value": 500,
  "threat": "High",
  "threat_level": "High",
  "piercing": "tachyon_lance",
  "piercing_weapon_id": "tachyon_lance",
  "pool_size": 16
};

function resolveStage2DeviceDir(deviceLike = '') {
  const raw = String(deviceLike || '').trim().toLowerCase();
  return (raw === 'mobile' || raw === 'desktop' || raw === 'vr' || raw === 'arcore') ? raw : 'desktop';
}

function normalizeStage2EnemyConfig(incomingConfig = {}, fallbackDevice = 'desktop') {
  const normalized = {
    ...RELATIVISTIC_ENEMY_SHIP_TEMPLATE,
    ...(incomingConfig || {})
  };
  const resolvedDevice = resolveStage2DeviceDir(
    (incomingConfig && incomingConfig.device_type && incomingConfig.device_type !== 'all')
      ? incomingConfig.device_type
      : fallbackDevice
  );
  normalized.id = 'relativistic_enemy_ship';
  normalized.enemy_id = 'relativistic_enemy_ship';
  normalized.model_3d_type = 'relativistic_enemy_ship';
  normalized.model_3d_url = '';
  normalized.procedural_model_url = (
    incomingConfig &&
    typeof incomingConfig.procedural_model_url === 'string' &&
    incomingConfig.procedural_model_url.trim().endsWith('event_horizon_images/relativistic_enemy_ship.js')
  )
    ? incomingConfig.procedural_model_url.trim()
    : `${resolvedDevice}/event_horizon_images/relativistic_enemy_ship.js`;
  normalized.scale = RELATIVISTIC_ENEMY_SHIP_SCALE;
  normalized.length = 4.64;
  normalized.height = 2.52;
  normalized.depth = 6.0;
  normalized.circumference = 16.71;
  normalized.hits = 2;
  normalized.hits_to_destroy = 2;
  normalized.has_force_field = 0;
  normalized.shield = 0;
  normalized.shield_capacity_hits = 0;
  normalized.pool_size = Math.max(15, Math.min(Number(normalized.pool_size) || 16, 20));
  return normalized;
}

/**
 * Dedicated Separate Procedural Enemy Graphics Pool for Stage 2: Event Horizon.
 * Strictly handles pooling graphical instances created by the procedural .js file loaded into it.
 */
export class RelativisticEnemyShipProceduralEnemyPool extends MeshPool {
  constructor(scene, enemyConfig = {}, options = {}) {
    const normalizedEnemyConfig = normalizeStage2EnemyConfig(enemyConfig, options.device || 'desktop');
    const defaultScale = RELATIVISTIC_ENEMY_SHIP_SCALE;

    const initialSize = Math.max(
      15,
      Math.min(Number(options.initialSize || normalizedEnemyConfig.pool_size) || 16, 20)
    );
    const poolName = options.poolName || PROCEDURAL_ENEMY_POOL_NAME;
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
          mesh.userData.pooledEnemyKey = 'relativistic_enemy_ship';
          mesh.userData.poolKey = 'relativistic_enemy_ship';
          mesh.userData.isEnemyGraphic = true;
          mesh.userData.isProceduralEnemyGraphic = true;
          mesh.userData.isProceduralEventHorizonEnemy = true;
          mesh.userData.isRelativisticEnemyShip = true;
          mesh.userData.proceduralEnemyKind = 'relativistic_enemy_ship';
          mesh.userData.poolCategory = 'procedural_enemy';
          mesh.userData.proceduralPoolName = poolName;
          mesh.userData.fromProceduralEnemyPool = true;
          mesh.userData.usesPooledDecals = true;
          if (!prewarmedDestruct) {
            prewarmedDestruct = true;
            try { prewarmEnemyDestructTemplate('relativistic_enemy_ship', mesh); } catch (_) {}
          }
        }
        return mesh;
      },
      lifecycleHooks
    );

    this._disposed = false;
    this.enemyKind = 'relativistic_enemy_ship';
    this.enemyType = 'relativistic_enemy_ship';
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
      `[RelativisticEnemyShipProceduralEnemyPool] Pre-allocated separate procedural enemy pool (${this.pool.length} instances, scale=${this.defaultScale}): ${this.poolName}`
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
      mesh.userData.isProceduralEventHorizonEnemy = true;
      mesh.userData.isRelativisticEnemyShip = true;
      mesh.userData.proceduralEnemyKind = 'relativistic_enemy_ship';
      mesh.userData.poolCategory = 'procedural_enemy';
      mesh.userData.proceduralPoolName = this.poolName;
      mesh.userData.pooledEnemyKey = 'relativistic_enemy_ship';
      mesh.userData.poolKey = 'relativistic_enemy_ship';
      const ctrl = mesh.userData.proceduralController || mesh.userData.relativisticEnemyShip;
      if (ctrl && typeof ctrl.update === 'function') {
        ctrl.update(0, mesh.userData.proceduralElapsed || 0);
      }
    }
    return mesh;
  }

  despawn(mesh) {
    if (!mesh) return;
    const isOwned = Boolean(
      (this.active && this.active.has(mesh)) ||
      (mesh.userData && (
        mesh.userData.isRelativisticEnemyShip ||
        mesh.userData.proceduralEnemyKind === 'relativistic_enemy_ship' ||
        mesh.userData.proceduralPoolName === this.poolName
      ))
    );
    if (!isOwned) return;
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
      const ctrl = mesh.userData && (mesh.userData.proceduralController || mesh.userData.relativisticEnemyShip);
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

export const EventHorizonProceduralEnemyPool = RelativisticEnemyShipProceduralEnemyPool;
export const ProceduralEnemyPool = RelativisticEnemyShipProceduralEnemyPool;

export function createRelativisticEnemyShipProceduralEnemyPool(scene, enemyConfig = {}, options = {}) {
  return new RelativisticEnemyShipProceduralEnemyPool(scene, enemyConfig, options);
}

export function createProceduralEnemyPool(scene, enemyConfig = {}, options = {}) {
  return new RelativisticEnemyShipProceduralEnemyPool(scene, enemyConfig, options);
}

/**
 * Wormhole XR - Stage 2: Event Horizon Object Pool (Pure Graphical Asset Pooling)
 */
export class EventHorizonObjectPool extends StageObjectPool {
  constructor(scene, stageConfig = {}, options = {}) {
    const stageDevice = resolveStage2DeviceDir(
      (stageConfig && (stageConfig.device || (stageConfig.meta && stageConfig.meta.device))) || options.device || 'desktop'
    );
    const incomingPrimary = (
      stageConfig &&
      Array.isArray(stageConfig.enemies) &&
      stageConfig.enemies.length > 0
    )
      ? stageConfig.enemies[0]
      : {};
    const primaryStageEnemy = normalizeStage2EnemyConfig(incomingPrimary, stageDevice);

    const configWithDefaults = {
      stage_level: 2,
      stage_name: "Event Horizon",
      stage_slug: "event_horizon",
      environment_theme: "Event Horizon Amber",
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
      initial_enemy_pool_size: 16,
      waves: [
        { "wave_number": 1, "enemy_count": 5, "interval_seconds": 0, "delay_ms": 0, "enemy_shield_hits": 0, "enemy_hits_to_destroy": 2, "description": "Wave 1: Recon Vanguard (5 Enemies | Shield 0 | 2 Hits)" },
        { "wave_number": 2, "enemy_count": 10, "interval_seconds": 15, "delay_ms": 15000, "enemy_shield_hits": 0, "enemy_hits_to_destroy": 2, "description": "Wave 2: Full Assault Swarm (10 Enemies | Shield 0 | 2 Hits)" }
      ],
      total_waves: 2,
      wave_interval_seconds: 15,
      weapons: {
        "initial": {
          "id": "tachyon_lance",
          "name": "Tachyon Lance",
          "icon": "⚡",
          "color": "#a855f7",
          "damage": 3,
          "bullet_speed": 850,
          "energy_drain_pct": 2,
          "can_overheat": 1,
          "cooldown_seconds": 7,
          "scale": 1, "scale_x": 1, "scale_y": 1, "scale_z": 1,
          "size_x": 1, "size_y": 1, "size_z": 1,
          "dimensions": { "x": 1, "y": 1, "z": 1 },
          "special_fx": "cockpit_overlay_decals",
          "special_fx_file": "scene_images/screen_decals_spider_web_overlay_4.glb",
          "special_fx_type": "overlay"
        },
        "acquirable": []
      },
      ...stageConfig,
      enemies: [primaryStageEnemy]
    };

    const otherAssetPoolOptions = { ...options };
    delete otherAssetPoolOptions.createEnemyMeshFn;

    super(scene, configWithDefaults, otherAssetPoolOptions);

    this.hasSeparateProceduralEnemyPool = true;
    this.proceduralEnemyPools = new Map();
    this._sharedProceduralTextures = new Map();

    const shipMeshBuilder = (options && typeof options.createProceduralEnemyMeshFn === 'function')
      ? options.createProceduralEnemyMeshFn
      : (stageConfig && typeof stageConfig.createProceduralEnemyMeshFn === 'function')
        ? stageConfig.createProceduralEnemyMeshFn
        : (stageConfig && typeof stageConfig.createEnemyMeshFn === 'function')
          ? stageConfig.createEnemyMeshFn
          : null;

    const proceduralPoolCfg = (stageConfig && stageConfig.proceduralEnemyPoolConfig && typeof stageConfig.proceduralEnemyPoolConfig === 'object')
      ? stageConfig.proceduralEnemyPoolConfig
      : {};

    const enemyLifecycle = {
      onCreate: (options && options.onEnemyCreate) || (stageConfig && stageConfig.onEnemyCreate) || null,
      onSpawn: (options && options.onEnemySpawn) || (stageConfig && stageConfig.onEnemySpawn) || null,
      onDespawn: (options && options.onEnemyDespawn) || (stageConfig && stageConfig.onEnemyDespawn) || null
    };

    this.proceduralEnemyPool = this.initProceduralEnemyPool(primaryStageEnemy, {
      device: stageDevice,
      poolName: proceduralPoolCfg.poolName || PROCEDURAL_ENEMY_POOL_NAME,
      initialSize: proceduralPoolCfg.initialSize || primaryStageEnemy.pool_size || 16,
      createProceduralEnemyMeshFn: shipMeshBuilder
        ? (cfg, sharedTexMap) => shipMeshBuilder({ ...primaryStageEnemy, ...(cfg || {}) }, sharedTexMap)
        : null,
      sharedTextures: this._sharedProceduralTextures,
      ...enemyLifecycle
    });
    this.relativisticEnemyShipPool = this.proceduralEnemyPool;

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
      `[EventHorizonObjectPool] Initialized Stage 2 pools (separate procedural enemy pool: ${this.proceduralEnemyPool.poolName}, size=${this.proceduralEnemyPool.pool.length}) for:`,
      configWithDefaults.stage_name
    );
  }

  initEnemyPools() {
    this.enemyPools = new Map();
  }

  initProceduralEnemyPool(enemyConfig = RELATIVISTIC_ENEMY_SHIP_TEMPLATE, poolOptions = {}) {
    const procPool = new RelativisticEnemyShipProceduralEnemyPool(this.scene, enemyConfig, poolOptions);
    this.proceduralEnemyPools.set('relativistic_enemy_ship', procPool);
    this.proceduralEnemyPools.set('tachyon_cruiser', procPool);
    this.proceduralEnemyPools.set('tachyon_cruiser_lego', procPool);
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

  getRelativisticEnemyShipProceduralEnemyPool() {
    return this.relativisticEnemyShipPool || this.proceduralEnemyPool || this.proceduralEnemyPools.get('relativistic_enemy_ship') || null;
  }

  getProceduralEnemyPool(enemyConfig = null) {
    if (this.proceduralEnemyPools && enemyConfig) {
      if (typeof enemyConfig === 'string' && this.proceduralEnemyPools.has(enemyConfig)) {
        return this.proceduralEnemyPools.get(enemyConfig);
      }
      if (enemyConfig.model_3d_type && this.proceduralEnemyPools.has(enemyConfig.model_3d_type)) {
        return this.proceduralEnemyPools.get(enemyConfig.model_3d_type);
      }
      if (enemyConfig.enemy_id && this.proceduralEnemyPools.has(enemyConfig.enemy_id)) {
        return this.proceduralEnemyPools.get(enemyConfig.enemy_id);
      }
      if (enemyConfig.id && this.proceduralEnemyPools.has(enemyConfig.id)) {
        return this.proceduralEnemyPools.get(enemyConfig.id);
      }
    }
    return this.proceduralEnemyPool
      || this.relativisticEnemyShipPool
      || (this.proceduralEnemyPools && (
        this.proceduralEnemyPools.get('relativistic_enemy_ship')
        || this.proceduralEnemyPools.values().next().value
      ))
      || null;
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
      mesh.userData.isProceduralEventHorizonEnemy = true;
      mesh.userData.isRelativisticEnemyShip = true;
      mesh.userData.poolCategory = 'procedural_enemy';
      mesh.userData.proceduralPoolName = procPool.poolName || PROCEDURAL_ENEMY_POOL_NAME;
      mesh.userData.pooledEnemyKey = 'relativistic_enemy_ship';
      mesh.userData.poolKey = 'relativistic_enemy_ship';
    }
    return mesh;
  }

  spawnEnemy(enemyConfig, position, quaternion = null, scale = null) {
    return this.spawnProceduralEnemy(enemyConfig, position, quaternion, scale);
  }

  despawnProceduralEnemy(mesh, enemyConfig = null) {
    if (!mesh) return false;

    const targetPool = this.getProceduralEnemyPool(enemyConfig);
    if (targetPool && targetPool.active && targetPool.active.has(mesh)) {
      targetPool.despawn(mesh);
      return true;
    }

    const uniqueProcPools = new Set([
      this.proceduralEnemyPool,
      this.relativisticEnemyShipPool,
      ...(this.proceduralEnemyPools ? this.proceduralEnemyPools.values() : [])
    ].filter(Boolean));
    for (const pool of uniqueProcPools) {
      if (pool.active && pool.active.has(mesh)) {
        pool.despawn(mesh);
        return true;
      }
    }

    const isRelativisticMesh = Boolean(
      mesh.userData && (
        mesh.userData.isRelativisticEnemyShip ||
        mesh.userData.proceduralEnemyKind === 'relativistic_enemy_ship' ||
        (targetPool && mesh.userData.proceduralPoolName === targetPool.poolName)
      )
    );
    if (targetPool && isRelativisticMesh) {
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
      this.proceduralEnemyPool,
      this.relativisticEnemyShipPool,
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
      this.proceduralEnemyPool,
      this.relativisticEnemyShipPool,
      ...(this.proceduralEnemyPools ? this.proceduralEnemyPools.values() : [])
    ].filter(Boolean));

    if (typeof window !== 'undefined') {
      if (window.stageProceduralEnemyPool && uniqueProcPools.has(window.stageProceduralEnemyPool)) window.stageProceduralEnemyPool = null;
      if (window.stageRelativisticEnemyShipPool && uniqueProcPools.has(window.stageRelativisticEnemyShipPool)) window.stageRelativisticEnemyShipPool = null;
    }

    for (const pool of uniqueProcPools) {
      if (pool && typeof pool.dispose === 'function') {
        pool.dispose();
      }
    }
    if (this.proceduralEnemyPools) {
      this.proceduralEnemyPools.clear();
    }
    this.proceduralEnemyPool = null;
    this.relativisticEnemyShipPool = null;

    if (this._sharedProceduralTextures) {
      for (const tex of this._sharedProceduralTextures.values()) {
        try { tex.dispose(); } catch (_) {}
      }
      this._sharedProceduralTextures.clear();
    }

    super.dispose();
  }

  async initCockpitCracksPool() {
    return super.initCockpitCracksPool();
  }
}

export function createStagePool(scene, stageConfig = {}, options = {}) {
  return new EventHorizonObjectPool(scene, stageConfig, options);
}

export default createStagePool;
export { MeshPool, StageObjectPool };

export const UNIFIED_POOL_PARK_Y = -10000;
export const UNIFIED_POOL_GROUP = "CharacterPool";
