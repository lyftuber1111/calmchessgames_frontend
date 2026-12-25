import { createHologramPoolConfig, HOLOGRAM_POOL_FILE } from '../../pools/hologramPool';
import { POOL_CAPACITIES_SECTOR4_VR } from '../../pools/pool_sector4_vr';
import { SECTORS } from '../../src/sectors';
import type { DeviceLevelDefinition } from '../levelTypes';
import { IMAGES_SECTOR4_VR } from './images_sector4_vr/manifest';

const baseSector = SECTORS[3];

export const LEVEL_SECTOR4_VR: DeviceLevelDefinition = {
  levelName: 'sector4',
  sectorIndex: 4,
  deviceType: 'vr',
  poolFile: 'pools/pool_sector4_vr.ts',
  hologramPoolFile: HOLOGRAM_POOL_FILE,
  imagesDir: 'levels/vr/images_sector4_vr',
  sector: {
    ...baseSector,
    fogDensity: Number((baseSector.fogDensity * 0.92).toFixed(5)),
  },
  tuning: {
    cameraFovLandscape: 72,
    cameraFovPortrait: 72,
    cameraBehindDist: 6.2,
    cameraBaseHeight: 2.25,
    dprCap: 1.5,
    bloomStrength: 0.26,
    shakeScale: 0.45,
    chromaScale: 0.35,
    fogDensityScale: 0.92,
    enemySpeedScale: 0.95,
    aimAssistScale: 1.1,
    rusherMinDist: 2.0,
    rusherRetreatDist: 3.5,
    flightSuitCards: {
      fontFamily: 'sans-serif',
      eyebrowSize: 'clamp(0.8125rem, 0.7rem + 0.4vw, 1rem)',
      titleSize: 'clamp(1.35rem, 1rem + 1.25vw, 2.125rem)',
      tagSize: 'clamp(0.8125rem, 0.72rem + 0.3vw, 0.9375rem)',
      nameSize: 'clamp(1.125rem, 0.95rem + 0.6vw, 1.45rem)',
      descSize: 'clamp(0.9375rem, 0.82rem + 0.4vw, 1.125rem)',
    },
  },
  images: IMAGES_SECTOR4_VR,
  poolCapacities: POOL_CAPACITIES_SECTOR4_VR,
  hologramPool: createHologramPoolConfig('vr', baseSector.code),
};
