import { LevelPoolManager, POOL_PARK_Y, setEnemyOpacity } from './pool_base.js';

export { POOL_PARK_Y, setEnemyOpacity };

export const POOL_CONFIG = {
  "levelNumber": 1,
  "levelName": "level1",
  "deviceType": "mobile",
  "poolFile": "pools/pool_level1_mobile.js",
  "imagesDir": "images_level1_mobile",
  "enemySpeedScale": 0.92,
  "characterCounts": {
    "sentinel": 12,
    "torpedo": 10,
    "stealth": 8,
    "interceptor": 6,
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
    "playerBolt": 61695,
    "parryBolt": 62975,
    "enemyBolt": 16719615,
    "enemyRingOuter": 16719615,
    "enemyRingInner": 16765183
  }
};

export function createLevelPool(scene, assets, options = {}) {
  return new LevelPoolManager(scene, assets, POOL_CONFIG, options);
}

export default createLevelPool;
