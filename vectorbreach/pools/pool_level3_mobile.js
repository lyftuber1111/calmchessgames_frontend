import { LevelPoolManager, POOL_PARK_Y, setEnemyOpacity } from './pool_base.js';

export { POOL_PARK_Y, setEnemyOpacity };

export const POOL_CONFIG = {
  "levelNumber": 3,
  "levelName": "level3",
  "deviceType": "mobile",
  "poolFile": "pools/pool_level3_mobile.js",
  "imagesDir": "images_level3_mobile",
  "enemySpeedScale": 0.92,
  "characterCounts": {
    "splitter_swarms": 12,
    "null_siphons": 8,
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
    "playerBolt": 65493,
    "parryBolt": 5568255,
    "enemyBolt": 16722541,
    "enemyRingOuter": 16722541,
    "enemyRingInner": 16761556
  }
};

export function createLevelPool(scene, assets, options = {}) {
  return new LevelPoolManager(scene, assets, POOL_CONFIG, options);
}

export default createLevelPool;
