import { POOL_CAPACITIES_SECTOR3_VR } from '../../pools/pool_sector3_vr';
import { SECTORS } from '../../src/sectors';
import type { DeviceLevelDefinition } from '../levelTypes';
import { IMAGES_SECTOR3_VR } from './images_sector3_vr/manifest';

const baseSector = SECTORS[2];

export const LEVEL_SECTOR3_VR: DeviceLevelDefinition = {
  levelName: 'sector3',
  sectorIndex: 3,
  deviceType: 'vr',
  poolFile: 'pools/pool_sector3_vr.ts',
  imagesDir: 'levels/vr/images_sector3_vr',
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
  images: IMAGES_SECTOR3_VR,
  poolCapacities: POOL_CAPACITIES_SECTOR3_VR,
};
