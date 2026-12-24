import { POOL_CAPACITIES_SECTOR2_VR } from '../../pools/pool_sector2_vr';
import { SECTORS } from '../../src/sectors';
import type { DeviceLevelDefinition } from '../levelTypes';
import { IMAGES_SECTOR2_VR } from './images_sector2_vr/manifest';

const baseSector = SECTORS[1];

export const LEVEL_SECTOR2_VR: DeviceLevelDefinition = {
  levelName: 'sector2',
  sectorIndex: 2,
  deviceType: 'vr',
  poolFile: 'pools/pool_sector2_vr.ts',
  imagesDir: 'levels/vr/images_sector2_vr',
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
  images: IMAGES_SECTOR2_VR,
  poolCapacities: POOL_CAPACITIES_SECTOR2_VR,
};
