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

export const SINGULARITY_OVERLORD_ENEMY_SCALE = 1.0;
export const PROCEDURAL_ENEMY_POOL_NAME = 'final_boss_stage_procedural_enemy_singularity_overlord_00';

export {
  COCKPIT_CRACKS_GLB_URL,
  fitCockpitCracksToCamera,
  fitCockpitOverlayToCamera,
  loadCockpitCracksGlbAsset,
  loadCockpitCracksAsset
};

function resolveStage5DeviceDir(deviceLike = '') {
  const raw = String(deviceLike || '').trim().toLowerCase();
  return (raw === 'mobile' || raw === 'desktop' || raw === 'vr' || raw === 'arcore') ? raw : 'desktop';
}

export const SINGULARITY_OVERLORD_ENEMY_TEMPLATE = {
  "id": "final_boss_titan",
  "enemy_id": "final_boss_titan",
  "name": "Singularity Overlord Titan",
  "enemy_name": "Singularity Overlord Titan",
  "device_type": "all",
  "enemy_class": "Boss Dreadnought",
  "icon": "💀",
  "model_3d_type": "singularity_overlord_00",
  "model_3d_url": "",
  "procedural_model_url": "desktop/final_boss_stage_images/singularity_overlord_00.js",
  "scale": SINGULARITY_OVERLORD_ENEMY_SCALE,
  "length": 6.67,
  "height": 2.59,
  "depth": 9.03,
  "circumference": 24.66,
  "color": "#ef4444",
  "hits": 2,
  "hits_to_destroy": 2,
  "armor": 36,
  "has_force_field": 1,
  "shield": 2,
  "shield_capacity_hits": 2,
  "speed": 92,
  "attack_damage": 1,
  "weapon_name": "Overlord Annihilator & Gravitational Torpedoes",
  "weapon_damage": 1,
  "weapon_speed": 650,
  "weapon_color": "#ef4444",
  "weapon_scale": 1.2, "weapon_scale_x": 1, "weapon_scale_y": 1, "weapon_scale_z": 1,
  "weapon_size_x": 1.2, "weapon_size_y": 1.2, "weapon_size_z": 1.8,
  "weapon_dimensions": { "x": 1.2, "y": 1.2, "z": 1.8 },
  "weapon_special_fx": "cockpit_overlay_decals",
  "weapon_special_fx_file": "scene_images/screen_decals_spider_web_overlay_4.glb",
  "weapon_special_fx_type": "overlay",
  "fire_rate": 3.72, "fire_rate_seconds": 3.72, "fire_rate_ms": 3720, "fire_rate_times_per_sec": 0.269,
  "score": 10000,
  "threat": "High",
  "piercing": "tachyon_lance",
  "pool_size": 25
};

function normalizeStage5EnemyConfig(incomingConfig = {}, fallbackDevice = 'desktop') {
  const resolvedDevice = resolveStage5DeviceDir(
    (incomingConfig && incomingConfig.device_type && incomingConfig.device_type !== 'all')
      ? incomingConfig.device_type
      : fallbackDevice
  );
  const normalized = {
    ...SINGULARITY_OVERLORD_ENEMY_TEMPLATE,
    ...(incomingConfig || {})
  };
  normalized.id = 'final_boss_titan';
  normalized.enemy_id = 'final_boss_titan';
  normalized.model_3d_type = 'singularity_overlord_00';
  normalized.model_3d_url = '';
  normalized.procedural_model_url = (
    incomingConfig &&
    typeof incomingConfig.procedural_model_url === 'string' &&
    incomingConfig.procedural_model_url.trim().endsWith('final_boss_stage_images/singularity_overlord_00.js')
  )
    ? incomingConfig.procedural_model_url.trim()
    : `${resolvedDevice}/final_boss_stage_images/singularity_overlord_00.js`;
  normalized.scale = SINGULARITY_OVERLORD_ENEMY_SCALE;
  normalized.length = 6.67;
  normalized.height = 2.59;
  normalized.depth = 9.03;
  normalized.circumference = 24.66;
  normalized.pool_size = Math.max(16, Math.min(Number(normalized.pool_size) || 25, 30));
  return normalized;
}

/**
 * Dedicated Separate Procedural Enemy Graphics Pool for Stage 5: Final Boss Stage.
 * Strictly isolated from UI/cockpit overlay, weapon, and environment pools.
 */
export class SingularityOverlordProceduralEnemyPool extends MeshPool {
  constructor(scene, enemyConfig = {}, options = {}) {
    const resolvedDevice = resolveStage5DeviceDir(options.device || (enemyConfig && enemyConfig.device_type) || 'desktop');
    const normalizedEnemyConfig = normalizeStage5EnemyConfig(enemyConfig, resolvedDevice);
    const defaultScale = SINGULARITY_OVERLORD_ENEMY_SCALE;

    const initialSize = Math.max(16, Math.min(Number(options.initialSize || normalizedEnemyConfig.pool_size) || 25, 30));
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
          mesh.userData.pooledEnemyKey = 'singularity_overlord_00';
          mesh.userData.poolKey = 'singularity_overlord_00';
          mesh.userData.isEnemyGraphic = true;
          mesh.userData.isProceduralEnemyGraphic = true;
          mesh.userData.isProceduralFinalBossEnemy = true;
          mesh.userData.isSingularityOverlordTitan = true;
          mesh.userData.proceduralEnemyKind = 'singularity_overlord_00';
          mesh.userData.poolCategory = 'procedural_enemy';
          mesh.userData.proceduralPoolName = poolName;
          mesh.userData.fromProceduralEnemyPool = true;
          mesh.userData.usesPooledDecals = true;
          if (!prewarmedDestruct) {
            prewarmedDestruct = true;
            try { prewarmEnemyDestructTemplate('singularity_overlord_00', mesh); } catch (_) {}
          }
        }
        return mesh;
      },
      lifecycleHooks
    );

    this._disposed = false;
    this.enemyKind = 'singularity_overlord_00';
    this.enemyType = 'final_boss_titan';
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
      `[SingularityOverlordProceduralEnemyPool] Pre-allocated separate procedural enemy pool (${this.pool.length} instances, scale=${this.defaultScale}): ${this.poolName}`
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
      mesh.userData.isProceduralFinalBossEnemy = true;
      mesh.userData.isSingularityOverlordTitan = true;
      mesh.userData.proceduralEnemyKind = 'singularity_overlord_00';
      mesh.userData.poolCategory = 'procedural_enemy';
      mesh.userData.proceduralPoolName = this.poolName;
      mesh.userData.pooledEnemyKey = 'singularity_overlord_00';
      mesh.userData.poolKey = 'singularity_overlord_00';
      const ctrl = mesh.userData.proceduralController || mesh.userData.singularityOverlord;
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
        mesh.userData.isSingularityOverlordTitan ||
        mesh.userData.proceduralEnemyKind === 'singularity_overlord_00' ||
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
      const ctrl = mesh.userData && (mesh.userData.proceduralController || mesh.userData.singularityOverlord);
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

export const FinalBossStageProceduralEnemyPool = SingularityOverlordProceduralEnemyPool;
export const ProceduralEnemyPool = SingularityOverlordProceduralEnemyPool;

export function createSingularityOverlordProceduralEnemyPool(scene, enemyConfig = {}, options = {}) {
  return new SingularityOverlordProceduralEnemyPool(scene, enemyConfig, options);
}

export function createProceduralEnemyPool(scene, enemyConfig = {}, options = {}) {
  return new SingularityOverlordProceduralEnemyPool(scene, enemyConfig, options);
}

/**
 * Wormhole XR - Stage 5: Final Boss Stage Object Pool
 * Strictly separates procedural enemy pool from UI/cockpit overlay, weapons, and environment pools.
 */
export class FinalBossStageObjectPool extends StageObjectPool {
  constructor(scene, stageConfig = {}, options = {}) {
    const stageDevice = resolveStage5DeviceDir(
      (stageConfig && (stageConfig.device || (stageConfig.meta && stageConfig.meta.device))) || options.device || 'desktop'
    );
    const incomingEnemies = (stageConfig && Array.isArray(stageConfig.enemies)) ? stageConfig.enemies : [];
    const incomingTitan = incomingEnemies.find(e => e && (e.id === 'final_boss_titan' || e.enemy_id === 'final_boss_titan' || e.model_3d_type === 'singularity_overlord_00')) || incomingEnemies[0] || {};
    const primaryStageEnemy = normalizeStage5EnemyConfig(incomingTitan, stageDevice);

    const configWithDefaults = {
      stage_level: 5,
      stage_name: "Final Boss Stage",
      stage_slug: "final_boss_stage",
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
      initial_enemy_pool_size: 25,
      waves: [
        { "wave_number": 1, "enemy_count": 3, "interval_seconds": 0, "delay_ms": 0, "enemy_shield_hits": 2, "enemy_hits_to_destroy": 2, "description": "Wave 1: Overlord Vanguard (3 Titans | Shield 2 | 2 Hits)" },
        { "wave_number": 2, "enemy_count": 4, "interval_seconds": 15, "delay_ms": 15000, "enemy_shield_hits": 2, "enemy_hits_to_destroy": 2, "description": "Wave 2: Crimson Flankers (4 Titans | Shield 2 | 2 Hits)" },
        { "wave_number": 3, "enemy_count": 4, "interval_seconds": 15, "delay_ms": 30000, "enemy_shield_hits": 2, "enemy_hits_to_destroy": 2, "description": "Wave 3: Epicenter Guard (4 Titans | Shield 2 | 2 Hits)" },
        { "wave_number": 4, "enemy_count": 4, "interval_seconds": 16, "delay_ms": 46000, "enemy_shield_hits": 2, "enemy_hits_to_destroy": 3, "description": "Wave 4: Overlord Heavy Wing (4 Titans | Shield 2 | 3 Hits)" },
        { "wave_number": 5, "enemy_count": 5, "interval_seconds": 17, "delay_ms": 63000, "enemy_shield_hits": 2, "enemy_hits_to_destroy": 3, "description": "Wave 5: Singularity Overlord Finale (5 Titans | Shield 2 | 3 Hits)" }
      ],
      total_waves: 5,
      wave_interval_seconds: 15,
      weapons: {
        "initial": {
          "id": "quantum_disruptor", "name": "Quantum Disruptor", "icon": "⚡", "color": "#ff00aa",
          "damage": 5, "bullet_speed": 1050, "energy_drain_pct": 5, "can_overheat": 1, "cooldown_seconds": 3,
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

    const overlordBuilder = (options && typeof options.createProceduralEnemyMeshFn === 'function')
      ? options.createProceduralEnemyMeshFn
      : (stageConfig && typeof stageConfig.createProceduralEnemyMeshFn === 'function')
        ? stageConfig.createProceduralEnemyMeshFn
        : (stageConfig && typeof stageConfig.createEnemyMeshFn === 'function')
          ? stageConfig.createEnemyMeshFn
          : (options && typeof options.createEnemyMeshFn === 'function')
            ? options.createEnemyMeshFn
            : null;

    const procPoolCfg = (stageConfig && stageConfig.proceduralEnemyPoolConfig && typeof stageConfig.proceduralEnemyPoolConfig === 'object')
      ? stageConfig.proceduralEnemyPoolConfig
      : {};

    const enemyLifecycle = {
      onCreate: (options && options.onEnemyCreate) || (stageConfig && stageConfig.onEnemyCreate) || null,
      onSpawn: (options && options.onEnemySpawn) || (stageConfig && stageConfig.onEnemySpawn) || null,
      onDespawn: (options && options.onEnemyDespawn) || (stageConfig && stageConfig.onEnemyDespawn) || null
    };

    this.proceduralEnemyPool = this.initProceduralEnemyPool(primaryStageEnemy, {
      device: stageDevice,
      poolName: procPoolCfg.poolName || PROCEDURAL_ENEMY_POOL_NAME,
      initialSize: procPoolCfg.initialSize || primaryStageEnemy.pool_size || 25,
      createProceduralEnemyMeshFn: overlordBuilder
        ? (cfg, sharedTexMap) => overlordBuilder({ ...primaryStageEnemy, ...(cfg || {}) }, sharedTexMap)
        : null,
      sharedTextures: this._sharedProceduralTextures,
      ...enemyLifecycle
    });
    this.singularityOverlordPool = this.proceduralEnemyPool;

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
      `[FinalBossStageObjectPool] Initialized Stage 5 pools (separate procedural enemy pool: ${this.proceduralEnemyPool.poolName}, size=${this.proceduralEnemyPool.pool.length}) for:`,
      configWithDefaults.stage_name
    );
  }

  initEnemyPools() {
    this.enemyPools = new Map();
  }

  initProceduralEnemyPool(enemyConfig = SINGULARITY_OVERLORD_ENEMY_TEMPLATE, poolOptions = {}) {
    const procPool = new SingularityOverlordProceduralEnemyPool(this.scene, enemyConfig, poolOptions);
    this.proceduralEnemyPools.set('singularity_overlord_00', procPool);
    this.proceduralEnemyPools.set('final_boss_titan', procPool);
    this.proceduralEnemyPools.set('boss_escort_fighter', procPool);
    if (enemyConfig && enemyConfig.enemy_id) this.proceduralEnemyPools.set(String(enemyConfig.enemy_id), procPool);
    if (enemyConfig && enemyConfig.id) this.proceduralEnemyPools.set(String(enemyConfig.id), procPool);
    return procPool;
  }

  getSingularityOverlordProceduralEnemyPool() {
    return this.singularityOverlordPool || this.proceduralEnemyPool || this.proceduralEnemyPools.get('singularity_overlord_00') || null;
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
    return this.proceduralEnemyPool || this.singularityOverlordPool || null;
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
      mesh.userData.isProceduralFinalBossEnemy = true;
      mesh.userData.isSingularityOverlordTitan = true;
      mesh.userData.poolKey = 'singularity_overlord_00';
    }
    return mesh;
  }

  spawnEnemy(enemyConfig, position, quaternion = null, scale = null) {
    return this.spawnProceduralEnemy(enemyConfig, position, quaternion, scale);
  }

  despawnProceduralEnemy(mesh) {
    if (!mesh || !this.proceduralEnemyPool) return false;
    if (
      (this.proceduralEnemyPool.active && this.proceduralEnemyPool.active.has(mesh)) ||
      (mesh.userData && (mesh.userData.fromProceduralEnemyPool || mesh.userData.isSingularityOverlordTitan))
    ) {
      this.proceduralEnemyPool.despawn(mesh);
      return true;
    }
    return false;
  }

  despawnEnemy(mesh, enemyConfig = null) {
    if (!mesh) return;
    if (this.despawnProceduralEnemy(mesh)) return;
    super.despawnEnemy(mesh, enemyConfig);
  }

  despawnAllProceduralEnemies() {
    if (this.proceduralEnemyPool) this.proceduralEnemyPool.despawnAll();
  }

  despawnAllEnemies() {
    this.despawnAllProceduralEnemies();
    super.despawnAllEnemies();
  }

  dispose() {
    if (typeof window !== 'undefined') {
      if (window.stageProceduralEnemyPool === this.proceduralEnemyPool) window.stageProceduralEnemyPool = null;
      if (window.stageSingularityOverlordPool === this.singularityOverlordPool) window.stageSingularityOverlordPool = null;
    }
    if (this.proceduralEnemyPool) {
      this.proceduralEnemyPool.dispose();
      this.proceduralEnemyPool = null;
      this.singularityOverlordPool = null;
    }
    if (this.proceduralEnemyPools) this.proceduralEnemyPools.clear();
    if (this._sharedProceduralTextures) {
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

  async initCockpitCracksPool() {
    return super.initCockpitCracksPool();
  }
}

export function createStagePool(scene, stageConfig = {}, options = {}) {
  return new FinalBossStageObjectPool(scene, stageConfig, options);
}

export default createStagePool;
export { MeshPool, StageObjectPool };

export const UNIFIED_POOL_PARK_Y = -10000;
export const UNIFIED_POOL_GROUP = "CharacterPool";
