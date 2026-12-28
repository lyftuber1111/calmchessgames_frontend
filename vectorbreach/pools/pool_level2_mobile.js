import { LevelPoolManager, POOL_PARK_Y, setEnemyOpacity } from './pool_base.js';

export { POOL_PARK_Y, setEnemyOpacity };

export const POOL_CONFIG = {
  "levelNumber": 2,
  "levelName": "level2",
  "deviceType": "mobile",
  "poolFile": "pools/pool_level2_mobile.js",
  "imagesDir": "images_level2_mobile",
  "enemySpeedScale": 0.92,
  "characterCounts": {
    "rail_striders": 10,
    "aegis_weavers": 8,
    "sector_boss": 2
  },
  "projectileCounts": {
    "playerBolt": 22,
    "parryBolt": 10,
    "enemyBolt": 29,
    "enemyRing": 13,
    "parryTimingRing": 19,
    "superCyanBeam": 6,
    "particle": 115,
    "hexParticle": 52,
    "empWave": 3
  },
  "environmentCounts": {
    "activeSegmentCount": 8,
    "segmentPoolPerType": 3,
    "laserArrayPoolPerPattern": 2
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
