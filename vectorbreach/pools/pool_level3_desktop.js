import { LevelPoolManager, POOL_PARK_Y, setEnemyOpacity } from './pool_base.js';

export { POOL_PARK_Y, setEnemyOpacity };

export const POOL_CONFIG = {
  "levelNumber": 3,
  "levelName": "level3",
  "deviceType": "desktop",
  "poolFile": "pools/pool_level3_desktop.js",
  "imagesDir": "images_level3_desktop",
  "enemySpeedScale": 1.0,
  "characterCounts": {
    "splitter_swarms": 12,
    "null_siphons": 8,
    "sector_boss": 2
  },
  "projectileCounts": {
    "playerBolt": 28,
    "parryBolt": 12,
    "enemyBolt": 36,
    "enemyRing": 16,
    "parryTimingRing": 24,
    "superCyanBeam": 8,
    "particle": 160,
    "hexParticle": 72,
    "empWave": 3
  },
  "environmentCounts": {
    "activeSegmentCount": 9,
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
