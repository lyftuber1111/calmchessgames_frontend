import { LevelPoolManager, POOL_PARK_Y, setEnemyOpacity } from './pool_base.js';

export { POOL_PARK_Y, setEnemyOpacity };

export const POOL_CONFIG = {
  "levelNumber": 2,
  "levelName": "level2",
  "deviceType": "desktop",
  "poolFile": "pools/pool_level2_desktop.js",
  "imagesDir": "images_level2_desktop",
  "enemySpeedScale": 1.0,
  "characterCounts": {
    "rail_striders": 10,
    "aegis_weavers": 8,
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
