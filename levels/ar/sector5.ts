import { POOL_CAPACITIES_SECTOR5_AR } from '../../pools/pool_sector5_ar';
import { SECTORS } from '../../src/sectors';
import type { DeviceLevelDefinition } from '../levelTypes';
import { IMAGES_SECTOR5_AR } from './images_sector5_ar/manifest';

const baseSector = SECTORS[4];

export const LEVEL_SECTOR5_AR: DeviceLevelDefinition = {
  levelName: 'sector5',
  sectorIndex: 5,
  deviceType: 'ar',
  poolFile: 'pools/pool_sector5_ar.ts',
  imagesDir: 'levels/ar/images_sector5_ar',
  sector: {
    ...baseSector,
    fogDensity: Number((baseSector.fogDensity * 0.65).toFixed(5)),
  },
  tuning: {
    cameraFovLandscape: 64,
    cameraFovPortrait: 68,
    cameraBehindDist: 6.0,
    cameraBaseHeight: 2.2,
    dprCap: 1.35,
    bloomStrength: 0.22,
    shakeScale: 0.4,
    chromaScale: 0.3,
    fogDensityScale: 0.65,
    enemySpeedScale: 0.95,
    aimAssistScale: 1.12,
    rusherMinDist: 2.0,
    rusherRetreatDist: 3.5,
  },
  images: IMAGES_SECTOR5_AR,
  poolCapacities: POOL_CAPACITIES_SECTOR5_AR,
};
