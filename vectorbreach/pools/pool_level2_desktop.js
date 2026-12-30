import { LevelPoolManager, POOL_PARK_Y, setEnemyOpacity } from './pool_base.js';

export { POOL_PARK_Y, setEnemyOpacity };

export const POOL_CONFIG = {
  "levelNumber": 2,
  "levelName": "level2",
  "deviceType": "desktop",
  "poolFile": "pools/pool_level2_desktop.js",
  "imagesDir": "images_level2_desktop",
  "separatePools": true,
  "fovCullingEnabled": true,
  "sfxCycleOnPool": true,
  "vfxCycleOnPool": true,
  "enemySpeedScale": 1.0,
  "characterCounts": {
    "rail_striders": 10,
    "aegis_weavers": 8,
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
    "activeSegmentCount": 9,
    "segmentPoolPerType": 3,
    "laserArrayPoolPerPattern": 2,
    "environmentProps": 6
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
