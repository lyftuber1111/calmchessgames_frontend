import { POOL_CAPACITIES_SECTOR1_VR } from '../../pools/pool_sector1_vr';
import { SECTORS } from '../../src/sectors';
import type { DeviceLevelDefinition } from '../levelTypes';
import { IMAGES_SECTOR1_VR } from './images_sector1_vr/manifest';

const baseSector = SECTORS[0];

export const LEVEL_SECTOR1_VR: DeviceLevelDefinition = {
  levelName: 'sector1',
  sectorIndex: 1,
  deviceType: 'vr',
  poolFile: 'pools/pool_sector1_vr.ts',
  imagesDir: 'levels/vr/images_sector1_vr',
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
  images: IMAGES_SECTOR1_VR,
  poolCapacities: POOL_CAPACITIES_SECTOR1_VR,
};
