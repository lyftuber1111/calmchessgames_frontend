import { LevelPoolManager, POOL_PARK_Y, setEnemyOpacity } from './pool_base.js';

export { POOL_PARK_Y, setEnemyOpacity };

export const POOL_CONFIG = {
  "levelNumber": 2,
  "levelName": "level2",
  "deviceType": "mobile",
  "poolFile": "pools/pool_level2_mobile.js",
  "imagesDir": "images_level2_mobile",
  "separatePools": true,
  "fovCullingEnabled": true,
  "sfxCycleOnPool": true,
  "vfxCycleOnPool": true,
  "enemySpeedScale": 0.92,
  "characterCounts": {
    "rail_striders": 10,
    "aegis_weavers": 8,
    "sector_boss": 2
  },
  "projectileCounts": {
    "playerBolt": 96,
    "parryBolt": 32,
    "enemyBolt": 64,
    "enemyRing": 28,
    "parryTimingRing": 36,
    "superCyanBeam": 12,
    "particle": 220,
    "hexParticle": 72,
    "empWave": 6
  },
  "environmentCounts": {
    "activeSegmentCount": 6,
    "segmentPoolPerType": 3,
    "laserArrayPoolPerPattern": 2,
    "environmentProps": 4
  },
  "projectilePalette": {
    "playerBolt": 2946559,
    "parryBolt": 62975,
    "enemyBolt": 14239471,
    "enemyRingOuter": 12865023,
    "enemyRingInner": 16109822
  }
};

export function createLevelPool(scene, assets, options = {}) {
  return new LevelPoolManager(scene, assets, POOL_CONFIG, options);
}

export default createLevelPool;
