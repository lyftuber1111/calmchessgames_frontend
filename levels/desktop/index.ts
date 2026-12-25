import { getSectorConfig } from '../../src/sectors';
import type { DeviceLevelDefinition, DeviceLevelPack } from '../levelTypes';
import { LEVEL_SECTOR1_DESKTOP } from './sector1';
import { LEVEL_SECTOR2_DESKTOP } from './sector2';
import { LEVEL_SECTOR3_DESKTOP } from './sector3';
import { LEVEL_SECTOR4_DESKTOP } from './sector4';
import { LEVEL_SECTOR5_DESKTOP } from './sector5';

const LEVELS: readonly DeviceLevelDefinition[] = [
  LEVEL_SECTOR1_DESKTOP,
  LEVEL_SECTOR2_DESKTOP,
  LEVEL_SECTOR3_DESKTOP,
  LEVEL_SECTOR4_DESKTOP,
  LEVEL_SECTOR5_DESKTOP,
];

export const DESKTOP_LEVEL_PACK: DeviceLevelPack = {
  deviceType: 'desktop',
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
