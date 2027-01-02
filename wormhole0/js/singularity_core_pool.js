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

export const PROCEDURAL_ENEMY_POOL_NAME = 'singularity_core_procedural_enemies';

export {
  COCKPIT_CRACKS_GLB_URL,
  fitCockpitCracksToCamera,
  fitCockpitOverlayToCamera,
  loadCockpitCracksGlbAsset,
  loadCockpitCracksAsset
};

function resolveStage3DeviceDir(deviceLike = '') {
  const raw = String(deviceLike || '').trim().toLowerCase();
  return (raw === 'mobile' || raw === 'desktop' || raw === 'vr' || raw === 'arcore') ? raw : 'desktop';
}

export const SINGULARITY_GUARDIAN_ENEMY_TEMPLATE = {
  "id": "void_guardian",
  "enemy_id": "void_guardian",
  "name": "Singularity Guardian",
  "enemy_name": "Singularity Guardian",
  "device_type": "all",
  "enemy_class": "Ancient Anomaly Automaton",
  "icon": "👾",
  "model_3d_type": "singularity_guardian",
  "model_3d_url": "",
  "procedural_model_url": "desktop/singularity_core_images/singularity_guardian.js",
  "scale": 0.75,
  "length": 3.8,
  "height": 3.8,
  "depth": 3.8,
  "circumference": 11.94,
  "color": "#a855f7",
  "hits": 2,
  "hits_to_destroy": 2,
  "armor": 25,
  "armor_strength": 25,
  "has_force_field": 1,
  "shield": 1,
  "shield_capacity_hits": 1,
  "speed": 150,
  "attack_damage": 2,
  "weapon_name": "Void Disruptor",
  "weapon_damage": 2,
  "weapon_speed": 400,
  "weapon_color": "#a855f7",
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
  "fire_rate": 3.4,
  "fire_rate_seconds": 3.4,
  "fire_rate_ms": 3400,
  "fire_rate_times_per_sec": 0.294,
  "score": 1000,
  "score_value": 1000,
  "threat": "High",
  "threat_level": "High",
  "piercing": "plasma_torpedo",
  "piercing_weapon_id": "plasma_torpedo",
  "pool_size": 20
};

/**
 * Dedicated Separate Procedural Enemy Graphics Pool for Stage 3: Singularity Core.
 * Strictly handles pooling graphical instances created by the procedural .js file loaded into it.
 */
export class SingularityProceduralEnemyPool extends MeshPool {
  constructor(scene, enemyConfig = {}, options = {}) {
    const resolvedDevice = resolveStage3DeviceDir(options.device || (enemyConfig && enemyConfig.device_type) || 'desktop');
    const normalizedEnemyConfig = {
      ...SINGULARITY_GUARDIAN_ENEMY_TEMPLATE,
      ...(enemyConfig || {})
    };
    normalizedEnemyConfig.model_3d_type = 'singularity_guardian';
    normalizedEnemyConfig.model_3d_url = '';
    if (!normalizedEnemyConfig.procedural_model_url) {
      normalizedEnemyConfig.procedural_model_url = `${resolvedDevice}/singularity_core_images/singularity_guardian.js`;
    }

    const initialSize = Math.max(
      20,
      Math.min(Number(options.initialSize || normalizedEnemyConfig.pool_size) || 20, 24)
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
        const mesh = meshBuilder
          ? meshBuilder({ ...normalizedEnemyConfig, pooledDecals: true }, sharedTextures)
          : new THREE.Group();

        if (mesh) {
          mesh.userData = mesh.userData || {};
          mesh.userData.pooledEnemyKey = 'singularity_guardian';
          mesh.userData.poolKey = 'singularity_guardian';
          mesh.userData.isEnemyGraphic = true;
          mesh.userData.isProceduralEnemyGraphic = true;
          mesh.userData.poolCategory = 'procedural_enemy';
          mesh.userData.proceduralPoolName = poolName;
          mesh.userData.fromProceduralEnemyPool = true;
          mesh.userData.usesPooledDecals = true;
          if (!prewarmedDestruct) {
            prewarmedDestruct = true;
            try { prewarmEnemyDestructTemplate('singularity_guardian', mesh); } catch (_) {}
          }
        }
        return mesh;
      },
      lifecycleHooks
    );

    this._disposed = false;
    this.poolName = poolName;
    this.poolCategory = 'procedural_enemy';
    this.isProceduralEnemyPool = true;
    this.isSeparateFromAssetPools = true;
    this.device = (options && options.device) || null;
    this.enemyConfig = normalizedEnemyConfig;
    this._sharedProceduralTextures = sharedTextures;
    this._ownsSharedTextures = ownsSharedTextures;

    console.log(
      `[SingularityProceduralEnemyPool] Pre-allocated separate procedural enemy pool (${this.pool.length} instances): ${this.poolName}`
    );
  }

  spawn(position = null, quaternion = null, scale = null) {
    const mesh = super.spawn(position, quaternion, scale);
    if (mesh) {
      mesh.userData = mesh.userData || {};
      mesh.userData.fromPool = true;
      mesh.userData.fromProceduralEnemyPool = true;
      mesh.userData.isProceduralEnemyGraphic = true;
      mesh.userData.poolCategory = 'procedural_enemy';
      mesh.userData.proceduralPoolName = this.poolName;
      mesh.userData.pooledEnemyKey = mesh.userData.pooledEnemyKey || 'singularity_guardian';
      mesh.userData.poolKey = mesh.userData.pooledEnemyKey;
      const sg = mesh.userData.singularityGuardian || mesh.userData.proceduralController;
      if (sg && typeof sg.update === 'function') {
        sg.update(0, mesh.userData.proceduralElapsed || 0);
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
      const sg = mesh.userData && (mesh.userData.singularityGuardian || mesh.userData.proceduralController);
      if (sg && typeof sg.dispose === 'function') {
        try { sg.dispose(); } catch (_) {}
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

export const ProceduralEnemyPool = SingularityProceduralEnemyPool;

export function createProceduralEnemyPool(scene, enemyConfig = {}, options = {}) {
  return new SingularityProceduralEnemyPool(scene, enemyConfig, options);
}

/**
 * Wormhole XR - Stage 3: Singularity Core Object Pool (Pure Graphical Asset Pooling)
 */
export class SingularityCoreObjectPool extends StageObjectPool {
  constructor(scene, stageConfig = {}, options = {}) {
    const stageDevice = resolveStage3DeviceDir(
      (stageConfig && (stageConfig.device || (stageConfig.meta && stageConfig.meta.device))) || options.device || 'desktop'
    );
    const primaryStageEnemy = (
      stageConfig &&
      Array.isArray(stageConfig.enemies) &&
      stageConfig.enemies.length > 0
    )
      ? { ...SINGULARITY_GUARDIAN_ENEMY_TEMPLATE, ...stageConfig.enemies[0] }
      : { ...SINGULARITY_GUARDIAN_ENEMY_TEMPLATE };

    primaryStageEnemy.model_3d_type = 'singularity_guardian';
    primaryStageEnemy.model_3d_url = '';
    primaryStageEnemy.procedural_model_url = primaryStageEnemy.procedural_model_url || `${stageDevice}/singularity_core_images/singularity_guardian.js`;
    primaryStageEnemy.pool_size = Math.max(20, Math.min(Number(primaryStageEnemy.pool_size) || 20, 24));

    const configWithDefaults = {
      stage_level: 3,
      stage_name: "Singularity Core",
      stage_slug: "singularity_core",
      environment_theme: "Singularity Void Violet",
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
      initial_enemy_pool_size: 20,
      required_enemy_kills: 16,
      warp_target_distance: 35000,
      required_waves: 0,
      waves: [
        { "wave_number": 1, "enemy_count": 3, "interval_seconds": 0, "delay_ms": 0, "enemy_shield_hits": 1, "enemy_hits_to_destroy": 2, "description": "Wave 1: Perimeter Guardians (3 Enemies | Shield 1 | 2 Hits)" },
        { "wave_number": 2, "enemy_count": 4, "interval_seconds": 14, "delay_ms": 14000, "enemy_shield_hits": 1, "enemy_hits_to_destroy": 2, "description": "Wave 2: Tidal Probe Wing (4 Enemies | Shield 1 | 2 Hits)" },
        { "wave_number": 3, "enemy_count": 4, "interval_seconds": 14, "delay_ms": 28000, "enemy_shield_hits": 1, "enemy_hits_to_destroy": 2, "description": "Wave 3: Singularity Escort (4 Enemies | Shield 1 | 2 Hits)" },
        { "wave_number": 4, "enemy_count": 4, "interval_seconds": 15, "delay_ms": 43000, "enemy_shield_hits": 2, "enemy_hits_to_destroy": 2, "description": "Wave 4: Collapse Vanguard (4 Enemies | Shield 2 | 2 Hits)" },
        { "wave_number": 5, "enemy_count": 5, "interval_seconds": 15, "delay_ms": 58000, "enemy_shield_hits": 2, "enemy_hits_to_destroy": 2, "description": "Wave 5: Core Guardian Finale (5 Enemies | Shield 2 | 2 Hits)" }
      ],
      total_waves: 5,
      wave_interval_seconds: 14,
      weapons: {
        "initial": {
          "id": "plasma_torpedo", "name": "Plasma Torpedo", "icon": "💣", "color": "#f59e0b",
          "damage": 5, "bullet_speed": 680, "energy_drain_pct": 6, "can_overheat": 0, "cooldown_seconds": 0,
          "scale": 1, "scale_x": 1, "scale_y": 1, "scale_z": 1,
          "size_x": 1, "size_y": 1, "size_z": 1, "dimensions": { "x": 1, "y": 1, "z": 1 },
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

    const guardianMeshBuilder = (options && typeof options.createProceduralEnemyMeshFn === 'function')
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
      initialSize: proceduralPoolCfg.initialSize || primaryStageEnemy.pool_size || 20,
      createProceduralEnemyMeshFn: guardianMeshBuilder
        ? (cfg, sharedTexMap) => guardianMeshBuilder({ ...primaryStageEnemy, ...(cfg || {}) }, sharedTexMap)
        : null,
      sharedTextures: this._sharedProceduralTextures,
      ...enemyLifecycle
    });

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
      `[SingularityCoreObjectPool] Initialized Stage 3 pools (separate procedural enemy pool: ${this.proceduralEnemyPool.poolName}, size=${this.proceduralEnemyPool.pool.length}) for:`,
      configWithDefaults.stage_name
    );
  }

  initEnemyPools() {
    this.enemyPools = new Map();
  }

  initProceduralEnemyPool(enemyConfig = SINGULARITY_GUARDIAN_ENEMY_TEMPLATE, poolOptions = {}) {
    const procPool = new SingularityProceduralEnemyPool(this.scene, enemyConfig, poolOptions);
    this.proceduralEnemyPools.set('singularity_guardian', procPool);
    this.proceduralEnemyPools.set('void_guardian', procPool);
    this.proceduralEnemyPools.set('singularity_probe', procPool);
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

  getProceduralEnemyPool(enemyConfig = null) {
    if (this.proceduralEnemyPools && enemyConfig) {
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
      || (this.proceduralEnemyPools && (
        this.proceduralEnemyPools.get('singularity_guardian')
        || this.proceduralEnemyPools.get('void_guardian')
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
      mesh.userData.poolCategory = 'procedural_enemy';
      mesh.userData.proceduralPoolName = procPool.poolName || PROCEDURAL_ENEMY_POOL_NAME;
      mesh.userData.poolKey = mesh.userData.pooledEnemyKey || 'singularity_guardian';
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
      ...(this.proceduralEnemyPools ? this.proceduralEnemyPools.values() : [])
    ].filter(Boolean));
    for (const pool of uniqueProcPools) {
      if (pool.active && pool.active.has(mesh)) {
        pool.despawn(mesh);
        return true;
      }
    }

    if (targetPool && mesh.userData && (mesh.userData.fromProceduralEnemyPool || mesh.userData.isSingularityGuardian)) {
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
      ...(this.proceduralEnemyPools ? this.proceduralEnemyPools.values() : [])
    ].filter(Boolean));

    if (typeof window !== 'undefined' && window.stageProceduralEnemyPool && uniqueProcPools.has(window.stageProceduralEnemyPool)) {
      window.stageProceduralEnemyPool = null;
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
  return new SingularityCoreObjectPool(scene, stageConfig, options);
}

export default createStagePool;
export { MeshPool, StageObjectPool };

export const UNIFIED_POOL_PARK_Y = -10000;
export const UNIFIED_POOL_GROUP = "CharacterPool";
