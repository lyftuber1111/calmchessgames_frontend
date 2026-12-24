import { POOL_CAPACITIES_SECTOR2_DESKTOP } from '../../pools/pool_sector2_desktop';
import { SECTORS } from '../../src/sectors';
import type { DeviceLevelDefinition } from '../levelTypes';
import { IMAGES_SECTOR2_DESKTOP } from './images_sector2_desktop/manifest';

const baseSector = SECTORS[1];

export const LEVEL_SECTOR2_DESKTOP: DeviceLevelDefinition = {
  levelName: 'sector2',
  sectorIndex: 2,
  deviceType: 'desktop',
  poolFile: 'pools/pool_sector2_desktop.ts',
  imagesDir: 'levels/desktop/images_sector2_desktop',
  sector: {
    ...baseSector,
    fogDensity: Number((baseSector.fogDensity * 1.0).toFixed(5)),
  },
  tuning: {
    cameraFovLandscape: 54,
    cameraFovPortrait: 64,
    cameraBehindDist: 5.8,
    cameraBaseHeight: 2.1,
    dprCap: 1.5,
    bloomStrength: 0.3,
    shakeScale: 1.0,
    chromaScale: 1.0,
    fogDensityScale: 1.0,
    enemySpeedScale: 1.0,
    aimAssistScale: 1.0,
    rusherMinDist: 2.0,
    rusherRetreatDist: 3.5,
  },
  images: IMAGES_SECTOR2_DESKTOP,
  poolCapacities: POOL_CAPACITIES_SECTOR2_DESKTOP,
};
