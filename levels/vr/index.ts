import { getSectorConfig } from '../../src/sectors';
import type { DeviceLevelDefinition, DeviceLevelPack } from '../levelTypes';
import { LEVEL_SECTOR1_VR } from './sector1';
import { LEVEL_SECTOR2_VR } from './sector2';
import { LEVEL_SECTOR3_VR } from './sector3';
import { LEVEL_SECTOR4_VR } from './sector4';
import { LEVEL_SECTOR5_VR } from './sector5';

const LEVELS: readonly DeviceLevelDefinition[] = [
  LEVEL_SECTOR1_VR,
  LEVEL_SECTOR2_VR,
  LEVEL_SECTOR3_VR,
  LEVEL_SECTOR4_VR,
  LEVEL_SECTOR5_VR,
];

export const VR_LEVEL_PACK: DeviceLevelPack = {
  deviceType: 'vr',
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
