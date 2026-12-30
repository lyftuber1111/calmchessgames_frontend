import { LevelPoolManager, POOL_PARK_Y, setEnemyOpacity } from './pool_base.js';

export { POOL_PARK_Y, setEnemyOpacity };

export const POOL_CONFIG = {
  "levelNumber": 1,
  "levelName": "level1",
  "deviceType": "mobile",
  "poolFile": "pools/pool_level1_mobile.js",
  "imagesDir": "images_level1_mobile",
  "separatePools": true,
  "fovCullingEnabled": true,
  "sfxCycleOnPool": true,
  "vfxCycleOnPool": true,
  "enemySpeedScale": 0.92,
  "characterCounts": {
    "sentinel": 12,
    "torpedo": 10,
    "stealth": 8,
    "interceptor": 6,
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
