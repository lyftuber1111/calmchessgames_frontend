import * as THREE from 'three';
import {
  MeshPool,
  StageObjectPool,
  COCKPIT_CRACKS_GLB_URL,
  fitCockpitCracksToCamera,
  fitCockpitOverlayToCamera,
  loadCockpitCracksGlbAsset,
  loadCockpitCracksAsset
} from './object_pool.js';

export const STAGE_COCKPIT_CRACKS_GLB_URL = "scene_images/screen_decals_spider_web_overlay_4.glb";
export const STAGE_COCKPIT_CRACKS_ASSET_URL = "scene_images/screen_decals_spider_web_overlay_4.glb";
export const STAGE_COCKPIT_CRACKS_ASSET_TYPE = "3d_model";
export const PROCEDURAL_ENEMY_POOL_NAME = 'quantum_realm_procedural_enemy_quantum_dreadnought';

export {
  COCKPIT_CRACKS_GLB_URL,
  fitCockpitCracksToCamera,
  fitCockpitOverlayToCamera,
  loadCockpitCracksGlbAsset,
  loadCockpitCracksAsset
};

function resolveStage4DeviceDir(deviceLike = '') {
  const raw = String(deviceLike || '').trim().toLowerCase();
  return (raw === 'mobile' || raw === 'desktop' || raw === 'vr' || raw === 'arcore') ? raw : 'desktop';
}

export const QUANTUM_DREADNOUGHT_ENEMY_TEMPLATE = {
  "id": "quantum_dreadnought",
  "enemy_id": "quantum_dreadnought",
  "name": "Quantum Omega Dreadnought (Universal)",
  "device_type": "all",
  "enemy_class": "Boss Dreadnought",
  "icon": "💀",
  "model_3d_type": "dreadnought",
  "model_3d_url": "",
  "procedural_model_url": "desktop/quantum_realm_images/quantum_dreadnought.js",
  "scale": 1.6,
  "length": 7,
  "height": 3.2,
  "depth": 6,
  "circumference": 15,
  "color": "#ef476f",
  "hits": 35,
  "armor": 90,
  "has_force_field": 1,
  "shield": 15,
  "speed": 90,
  "attack_damage": 60,
  "weapon_name": "Quantum Annihilator",
  "weapon_damage": 60,
  "weapon_speed": 650,
  "weapon_color": "#ef476f",
  "weapon_scale": 1, "weapon_scale_x": 1, "weapon_scale_y": 1, "weapon_scale_z": 1,
  "weapon_size_x": 1, "weapon_size_y": 1, "weapon_size_z": 1,
  "weapon_dimensions": { "x": 1, "y": 1, "z": 1 },
  "weapon_special_fx": "cockpit_overlay_decals",
  "weapon_special_fx_file": "scene_images/screen_decals_spider_web_overlay_4.glb",
  "weapon_special_fx_type": "overlay",
  "fire_rate": 1.2, "fire_rate_seconds": 1.2, "fire_rate_ms": 1200, "fire_rate_times_per_sec": 0.833,
  "score": 5000,
  "threat": "Extreme",
  "piercing": "quantum_phaser",
  "pool_size": 16
};

/**
 * Dedicated Procedural Enemy Pool for Stage 4: Quantum Realm.
 * Strictly handles pooling graphical instances created by quantum_dreadnought.js loaded into it.
 */
export class QuantumRealmProceduralEnemyPool extends MeshPool {
  constructor(scene, enemyConfig = {}, options = {}) {
    const resolvedDevice = resolveStage4DeviceDir(options.device || (enemyConfig && enemyConfig.device_type) || 'desktop');
    const normalizedEnemyConfig = {
      ...QUANTUM_DREADNOUGHT_ENEMY_TEMPLATE,
      ...(enemyConfig || {})
    };
    normalizedEnemyConfig.model_3d_type = 'dreadnought';
    normalizedEnemyConfig.model_3d_url = '';
    if (!normalizedEnemyConfig.procedural_model_url) {
      normalizedEnemyConfig.procedural_model_url = `${resolvedDevice}/quantum_realm_images/quantum_dreadnought.js`;
    }

    const initialSize = Math.max(12, Math.min(Number(options.initialSize || normalizedEnemyConfig.pool_size) || 16, 20));
    const poolName = options.poolName || PROCEDURAL_ENEMY_POOL_NAME;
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

    super(
      scene,
      null,
      null,
      initialSize,
      () => {
        const mesh = meshBuilder ? meshBuilder({ ...normalizedEnemyConfig }) : new THREE.Group();
        if (mesh) {
          mesh.userData = mesh.userData || {};
          mesh.userData.pooledEnemyKey = 'quantum_dreadnought';
          mesh.userData.poolKey = 'quantum_dreadnought';
          mesh.userData.isEnemyGraphic = true;
          mesh.userData.isProceduralEnemyGraphic = true;
          mesh.userData.poolCategory = 'procedural_enemy';
          mesh.userData.proceduralPoolName = poolName;
          mesh.userData.fromProceduralEnemyPool = true;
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
    this.enemyConfig = normalizedEnemyConfig;
  }
}

export function createProceduralEnemyPool(scene, enemyConfig = {}, options = {}) {
  return new QuantumRealmProceduralEnemyPool(scene, enemyConfig, options);
}

/**
 * Wormhole XR - Stage 4: Quantum Realm Object Pool (Pure Graphical Asset Pooling)
 */
export class QuantumRealmObjectPool extends StageObjectPool {
  constructor(scene, stageConfig = {}, options = {}) {
    const stageDevice = resolveStage4DeviceDir(
      (stageConfig && (stageConfig.device || (stageConfig.meta && stageConfig.meta.device))) || options.device || 'desktop'
    );
    const primaryStageEnemy = (
      stageConfig && Array.isArray(stageConfig.enemies) && stageConfig.enemies.length > 0
    )
      ? { ...QUANTUM_DREADNOUGHT_ENEMY_TEMPLATE, ...stageConfig.enemies[0] }
      : { ...QUANTUM_DREADNOUGHT_ENEMY_TEMPLATE };
    primaryStageEnemy.procedural_model_url = primaryStageEnemy.procedural_model_url || `${stageDevice}/quantum_realm_images/quantum_dreadnought.js`;

    const configWithDefaults = {
      stage_level: 4,
      stage_name: "Quantum Realm",
      stage_slug: "quantum_realm",
      environment_theme: "Quantum Phasor Magenta",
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
        { "wave_number": 1, "enemy_count": 6, "interval_seconds": 0, "delay_ms": 0, "description": "Wave 1: Sector Assault (6 Enemies)" },
        { "wave_number": 2, "enemy_count": 10, "interval_seconds": 15, "delay_ms": 15000, "description": "Wave 2: Sector Assault (10 Enemies)" },
        { "wave_number": 3, "enemy_count": 9, "interval_seconds": 15, "delay_ms": 30000, "description": "Wave 3: Sector Assault (9 Enemies)" }
      ],
      total_waves: 3,
      wave_interval_seconds: 15,
      weapons: {
        "initial": {
          "id": "quantum_phaser", "name": "Quantum Phaser", "icon": "✨", "color": "#10b981",
          "damage": 4, "bullet_speed": 950, "energy_drain_pct": 15, "can_overheat": 1, "cooldown_seconds": 6,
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

    const dreadnoughtBuilder = (options && typeof options.createProceduralEnemyMeshFn === 'function')
      ? options.createProceduralEnemyMeshFn
      : (stageConfig && typeof stageConfig.createProceduralEnemyMeshFn === 'function')
        ? stageConfig.createProceduralEnemyMeshFn
        : (stageConfig && typeof stageConfig.createEnemyMeshFn === 'function')
          ? stageConfig.createEnemyMeshFn
          : (options && typeof options.createEnemyMeshFn === 'function')
            ? options.createEnemyMeshFn
            : null;

    const enemyLifecycle = {
      onCreate: (options && options.onEnemyCreate) || (stageConfig && stageConfig.onEnemyCreate) || null,
      onSpawn: (options && options.onEnemySpawn) || (stageConfig && stageConfig.onEnemySpawn) || null,
      onDespawn: (options && options.onEnemyDespawn) || (stageConfig && stageConfig.onEnemyDespawn) || null
    };

    this.proceduralEnemyPool = new QuantumRealmProceduralEnemyPool(this.scene, primaryStageEnemy, {
      device: stageDevice,
      poolName: PROCEDURAL_ENEMY_POOL_NAME,
      initialSize: Math.min(Number(primaryStageEnemy.pool_size) || 16, 20),
      createProceduralEnemyMeshFn: dreadnoughtBuilder
        ? (cfg) => dreadnoughtBuilder({ ...primaryStageEnemy, ...(cfg || {}) })
        : null,
      ...enemyLifecycle
    });
    this.proceduralEnemyPools.set('quantum_dreadnought', this.proceduralEnemyPool);
    this.proceduralEnemyPools.set('dreadnought', this.proceduralEnemyPool);

    console.log(`[QuantumRealmObjectPool] Pre-allocated graphics object pool for Stage 4 (procedural pool: ${this.proceduralEnemyPool.poolName}, size=${this.proceduralEnemyPool.pool.length}):`, configWithDefaults.stage_name);
  }

  initEnemyPools() {
    this.enemyPools = new Map();
  }

  getProceduralEnemyPool() {
    return this.proceduralEnemyPool || null;
  }

  getEnemyPool() {
    return this.getProceduralEnemyPool();
  }

  spawnProceduralEnemy(enemyConfig = null, position = null, quaternion = null, scale = null) {
    if (!this.proceduralEnemyPool) return null;
    const mesh = this.proceduralEnemyPool.spawn(position, quaternion, scale);
    if (mesh) {
      mesh.userData = mesh.userData || {};
      mesh.userData.fromPool = true;
      mesh.userData.fromProceduralEnemyPool = true;
      mesh.userData.poolKey = 'quantum_dreadnought';
    }
    return mesh;
  }

  spawnEnemy(enemyConfig, position, quaternion = null, scale = null) {
    return this.spawnProceduralEnemy(enemyConfig, position, quaternion, scale);
  }

  despawnProceduralEnemy(mesh) {
    if (!mesh || !this.proceduralEnemyPool) return false;
    if (this.proceduralEnemyPool.active.has(mesh) || (mesh.userData && mesh.userData.fromProceduralEnemyPool)) {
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

  despawnAllEnemies() {
    if (this.proceduralEnemyPool) this.proceduralEnemyPool.despawnAll();
    super.despawnAllEnemies();
  }

  dispose() {
    if (this.proceduralEnemyPool) {
      this.proceduralEnemyPool.dispose();
      this.proceduralEnemyPool = null;
    }
    if (this.proceduralEnemyPools) this.proceduralEnemyPools.clear();
    super.dispose();
  }

  async initCockpitCracksPool() {
    return super.initCockpitCracksPool();
  }
}

export function createStagePool(scene, stageConfig = {}, options = {}) {
  return new QuantumRealmObjectPool(scene, stageConfig, options);
}

export default createStagePool;
export { MeshPool, StageObjectPool };
