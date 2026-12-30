import {
  CharacterPool,
  EnvironmentPool,
  LevelPoolManager,
  POOL_PARK_Y,
  ProjectilePool,
  setEnemyOpacity,
} from '../pools/pool_base.js';

export { CharacterPool, EnvironmentPool, LevelPoolManager, POOL_PARK_Y, ProjectilePool, setEnemyOpacity };

export const LEVEL_ENEMY_POOLS = {
  1: {
    level: 1,
    regular: ['sentinel', 'torpedo', 'stealth', 'interceptor'],
    boss: 'sector_boss',
  },
  2: {
    level: 2,
    regular: ['rail_striders', 'aegis_weavers'],
    boss: 'sector_boss',
  },
  3: {
    level: 3,
    regular: ['splitter_swarms', 'null_siphons'],
    boss: 'sector_boss',
  },
};

const DEFAULT_POOL_CONFIG = {
  levelNumber: 1,
  levelName: 'level1',
  deviceType: 'desktop',
  poolFile: 'js/pool_0.js',
  imagesDir: 'images_level1_desktop',
  enemySpeedScale: 1.0,
  characterCounts: {
    sentinel: 14,
    torpedo: 12,
    stealth: 8,
    interceptor: 6,
    rail_striders: 10,
    aegis_weavers: 8,
    splitter_swarms: 12,
    null_siphons: 8,
    sector_boss: 2,
  },
  projectileCounts: {
    playerBolt: 128,
    parryBolt: 40,
    enemyBolt: 80,
    enemyRing: 36,
    parryTimingRing: 48,
    superCyanBeam: 16,
    particle: 260,
    hexParticle: 96,
    empWave: 6,
  },
  environmentCounts: {
    activeSegmentCount: 8,
    segmentPoolPerType: 3,
    laserArrayPoolPerPattern: 2,
    environmentProps: 6,
  },
  projectilePalette: {
    playerBolt: 0x00f0ff,
    parryBolt: 0x00f5ff,
    enemyBolt: 0xff1eff,
    enemyRingOuter: 0xff1eff,
    enemyRingInner: 0xffd0ff,
  },
};

/**
 * Central Object Pool Manager (pool_0.js) for Vector Breach.
 * Delegates to the three strictly separate pools in pools/pool_base.js:
 * - EnvironmentPool (scene/environment graphics, FOV load/unload, SFX on/off)
 * - CharacterPool (enemies, movement + SFX on/off)
 * - ProjectilePool (large rapid-fire projectile & VFX pool, VFX/SFX/movement on/off)
 */
export class ObjectPoolManager extends LevelPoolManager {
  constructor(scene, assets, options = {}) {
    const config = options.poolConfig || DEFAULT_POOL_CONFIG;
    super(scene, assets, config, options);
    this.freeEnemies = this.characters.freeByKind;
    this.allEnemies = this.characters.all;
    this.levelPools = {
      1: {
        regular: LEVEL_ENEMY_POOLS[1].regular,
        boss: LEVEL_ENEMY_POOLS[1].boss,
        pools: {
          sentinel: this.characters.freeByKind.sentinel,
          torpedo: this.characters.freeByKind.torpedo,
          stealth: this.characters.freeByKind.stealth,
          interceptor: this.characters.freeByKind.interceptor,
          sector_boss: this.characters.freeByKind.sector_boss,
        },
      },
      2: {
        regular: LEVEL_ENEMY_POOLS[2].regular,
        boss: LEVEL_ENEMY_POOLS[2].boss,
        pools: {
          rail_striders: this.characters.freeByKind.rail_striders,
          aegis_weavers: this.characters.freeByKind.aegis_weavers,
          sector_boss: this.characters.freeByKind.sector_boss,
        },
      },
      3: {
        regular: LEVEL_ENEMY_POOLS[3].regular,
        boss: LEVEL_ENEMY_POOLS[3].boss,
        pools: {
          splitter_swarms: this.characters.freeByKind.splitter_swarms,
          null_siphons: this.characters.freeByKind.null_siphons,
          sector_boss: this.characters.freeByKind.sector_boss,
        },
      },
    };
  }

  preload() {
    super.preload();
    if (typeof window !== 'undefined') {
      window.Pool0 = this;
    }
  }

  isEnemyOutOfView(enemy, ctx, frustum = null) {
    return this.characters.isOutOfView(enemy, ctx, frustum);
  }
}

export default ObjectPoolManager;
