import { getSectorConfig } from '../../src/sectors';
import type { DeviceLevelDefinition, DeviceLevelPack } from '../levelTypes';
import { LEVEL_SECTOR1_AR } from './sector1';
import { LEVEL_SECTOR2_AR } from './sector2';
import { LEVEL_SECTOR3_AR } from './sector3';
import { LEVEL_SECTOR4_AR } from './sector4';
import { LEVEL_SECTOR5_AR } from './sector5';

const LEVELS: readonly DeviceLevelDefinition[] = [
  LEVEL_SECTOR1_AR,
  LEVEL_SECTOR2_AR,
  LEVEL_SECTOR3_AR,
  LEVEL_SECTOR4_AR,
  LEVEL_SECTOR5_AR,
];

export const AR_LEVEL_PACK: DeviceLevelPack = {
  deviceType: 'ar',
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
