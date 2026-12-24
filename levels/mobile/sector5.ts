import { POOL_CAPACITIES_SECTOR5_MOBILE } from '../../pools/pool_sector5_mobile';
import { SECTORS } from '../../src/sectors';
import type { DeviceLevelDefinition } from '../levelTypes';
import { IMAGES_SECTOR5_MOBILE } from './images_sector5_mobile/manifest';

const baseSector = SECTORS[4];

export const LEVEL_SECTOR5_MOBILE: DeviceLevelDefinition = {
  levelName: 'sector5',
  sectorIndex: 5,
  deviceType: 'mobile',
  poolFile: 'pools/pool_sector5_mobile.ts',
  imagesDir: 'levels/mobile/images_sector5_mobile',
  sector: {
    ...baseSector,
    fogDensity: Number((baseSector.fogDensity * 0.96).toFixed(5)),
  },
  tuning: {
    cameraFovLandscape: 58,
    cameraFovPortrait: 68,
    cameraBehindDist: 6.6,
    cameraBaseHeight: 2.4,
    dprCap: 1.25,
    bloomStrength: 0.24,
    shakeScale: 0.85,
    chromaScale: 0.85,
    fogDensityScale: 0.96,
    enemySpeedScale: 0.96,
    aimAssistScale: 1.15,
    rusherMinDist: 2.0,
    rusherRetreatDist: 3.5,
  },
  images: IMAGES_SECTOR5_MOBILE,
  poolCapacities: POOL_CAPACITIES_SECTOR5_MOBILE,
};
