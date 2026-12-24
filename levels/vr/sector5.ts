import { POOL_CAPACITIES_SECTOR5_VR } from '../../pools/pool_sector5_vr';
import { SECTORS } from '../../src/sectors';
import type { DeviceLevelDefinition } from '../levelTypes';
import { IMAGES_SECTOR5_VR } from './images_sector5_vr/manifest';

const baseSector = SECTORS[4];

export const LEVEL_SECTOR5_VR: DeviceLevelDefinition = {
  levelName: 'sector5',
  sectorIndex: 5,
  deviceType: 'vr',
  poolFile: 'pools/pool_sector5_vr.ts',
  imagesDir: 'levels/vr/images_sector5_vr',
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
  },
  images: IMAGES_SECTOR5_VR,
  poolCapacities: POOL_CAPACITIES_SECTOR5_VR,
};
