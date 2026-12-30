import { LevelPoolManager, POOL_PARK_Y, setEnemyOpacity } from './pool_base.js';

export { POOL_PARK_Y, setEnemyOpacity };

export const POOL_CONFIG = {
  "levelNumber": 3,
  "levelName": "level3",
  "deviceType": "mobile",
  "poolFile": "pools/pool_level3_mobile.js",
  "imagesDir": "images_level3_mobile",
  "separatePools": true,
  "fovCullingEnabled": true,
  "sfxCycleOnPool": true,
  "vfxCycleOnPool": true,
  "enemySpeedScale": 0.92,
  "characterCounts": {
    "splitter_swarms": 12,
    "null_siphons": 8,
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
