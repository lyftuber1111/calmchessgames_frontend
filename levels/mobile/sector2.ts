import { createHologramPoolConfig, HOLOGRAM_POOL_FILE } from '../../pools/hologramPool';
import { POOL_CAPACITIES_SECTOR2_MOBILE } from '../../pools/pool_sector2_mobile';
import { SECTORS } from '../../src/sectors';
import type { DeviceLevelDefinition } from '../levelTypes';
import { IMAGES_SECTOR2_MOBILE } from './images_sector2_mobile/manifest';

const baseSector = SECTORS[1];

export const LEVEL_SECTOR2_MOBILE: DeviceLevelDefinition = {
  levelName: 'sector2',
  sectorIndex: 2,
  deviceType: 'mobile',
  poolFile: 'pools/pool_sector2_mobile.ts',
  hologramPoolFile: HOLOGRAM_POOL_FILE,
  imagesDir: 'levels/mobile/images_sector2_mobile',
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
    flightSuitCards: {
      fontFamily: 'sans-serif',
      eyebrowSize: 'clamp(0.6875rem, 0.58rem + 0.5vw, 0.875rem)',
      titleSize: 'clamp(1.125rem, 0.85rem + 1.4vw, 1.625rem)',
      tagSize: 'clamp(0.6875rem, 0.6rem + 0.4vw, 0.8125rem)',
      nameSize: 'clamp(0.95rem, 0.82rem + 0.65vw, 1.1875rem)',
      descSize: 'clamp(0.8125rem, 0.72rem + 0.45vw, 0.95rem)',
    },
  },
  images: IMAGES_SECTOR2_MOBILE,
  poolCapacities: POOL_CAPACITIES_SECTOR2_MOBILE,
  hologramPool: createHologramPoolConfig('mobile', baseSector.code),
};
