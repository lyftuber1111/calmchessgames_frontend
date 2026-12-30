import { LevelPoolManager, POOL_PARK_Y, setEnemyOpacity } from './pool_base.js';

export { POOL_PARK_Y, setEnemyOpacity };

export const POOL_CONFIG = {
  "levelNumber": 3,
  "levelName": "level3",
  "deviceType": "vr",
  "poolFile": "pools/pool_level3_vr.js",
  "imagesDir": "images_level3_vr",
  "separatePools": true,
  "fovCullingEnabled": true,
  "sfxCycleOnPool": true,
  "vfxCycleOnPool": true,
  "enemySpeedScale": 0.9,
  "characterCounts": {
    "splitter_swarms": 12,
    "null_siphons": 8,
    "sector_boss": 2
  },
  "projectileCounts": {
    "playerBolt": 128,
    "parryBolt": 40,
    "enemyBolt": 80,
    "enemyRing": 36,
    "parryTimingRing": 48,
    "superCyanBeam": 16,
    "particle": 280,
    "hexParticle": 96,
    "empWave": 6
  },
  "environmentCounts": {
    "activeSegmentCount": 8,
    "segmentPoolPerType": 3,
    "laserArrayPoolPerPattern": 2,
    "environmentProps": 6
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
