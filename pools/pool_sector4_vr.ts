import type { LevelPoolCapacities } from '../src/types';
import { LevelPoolBundle, type PoolBuildContext } from './poolCore';

export const POOL_CAPACITIES_SECTOR4_VR: LevelPoolCapacities = {
  turrets: 10,
  drones: 10,
  rushers: 2,
  missiles: 9,
  bosses: 1,
  playerBolts: 40,
  spreadBolts: 58,
  deflectedLances: 14,
  enemyBolts: 32,
  flankProps: 14,
  midgroundTowers: 22,
  cargoBarges: 5,
  hazardHorizontal: 2,
  hazardOverhead: 2,
  hazardVertical: 2,
};

export function createPool_sector4_vr(ctx: PoolBuildContext): LevelPoolBundle {
  return new LevelPoolBundle(
    'sector4',
    'vr',
    'pools/pool_sector4_vr.ts',
    POOL_CAPACITIES_SECTOR4_VR,
    ctx,
  );
}
