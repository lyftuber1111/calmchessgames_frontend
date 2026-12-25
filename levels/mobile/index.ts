import { getSectorConfig } from '../../src/sectors';
import type { DeviceLevelDefinition, DeviceLevelPack } from '../levelTypes';
import { LEVEL_SECTOR1_MOBILE } from './sector1';
import { LEVEL_SECTOR2_MOBILE } from './sector2';
import { LEVEL_SECTOR3_MOBILE } from './sector3';
import { LEVEL_SECTOR4_MOBILE } from './sector4';
import { LEVEL_SECTOR5_MOBILE } from './sector5';

const LEVELS: readonly DeviceLevelDefinition[] = [
  LEVEL_SECTOR1_MOBILE,
  LEVEL_SECTOR2_MOBILE,
  LEVEL_SECTOR3_MOBILE,
  LEVEL_SECTOR4_MOBILE,
  LEVEL_SECTOR5_MOBILE,
];

export const MOBILE_LEVEL_PACK: DeviceLevelPack = {
  deviceType: 'mobile',
  levels: LEVELS,
  getLevel(sectorNumber: number): DeviceLevelDefinition {
    if (sectorNumber <= LEVELS.length) {
      return LEVELS[Math.max(0, sectorNumber - 1)];
    }
    const base = LEVELS[(sectorNumber - 1) % LEVELS.length];
    const overdriveSector = getSectorConfig(sectorNumber);
    return {
      ...base,
      sectorIndex: sectorNumber,
      sector: {
        ...overdriveSector,
        fogDensity: Number((overdriveSector.fogDensity * base.tuning.fogDensityScale).toFixed(5)),
      },
      hologramPool: {
        ...base.hologramPool,
        label: overdriveSector.code,
      },
    };
  },
};
