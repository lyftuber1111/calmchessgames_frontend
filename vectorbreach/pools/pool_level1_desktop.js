import { LevelPoolManager, POOL_PARK_Y, setEnemyOpacity } from './pool_base.js';

export { POOL_PARK_Y, setEnemyOpacity };

export const POOL_CONFIG = {
  "levelNumber": 1,
  "levelName": "level1",
  "deviceType": "desktop",
  "poolFile": "pools/pool_level1_desktop.js",
  "imagesDir": "images_level1_desktop",
  "enemySpeedScale": 1.0,
  "characterCounts": {
    "sentinel": 12,
    "torpedo": 10,
    "stealth": 8,
    "interceptor": 6,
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
