import type { LevelPoolCapacities } from '../src/types';
import { LevelPoolBundle, type PoolBuildContext } from './poolCore';

export const POOL_CAPACITIES_SECTOR4_MOBILE: LevelPoolCapacities = {
  turrets: 8,
  drones: 8,
  rushers: 2,
  missiles: 8,
  bosses: 1,
  playerBolts: 34,
  spreadBolts: 49,
  deflectedLances: 12,
  enemyBolts: 27,
  flankProps: 12,
  midgroundTowers: 18,
  cargoBarges: 4,
  hazardHorizontal: 2,
  hazardOverhead: 2,
  hazardVertical: 2,
};

export function createPool_sector4_mobile(ctx: PoolBuildContext): LevelPoolBundle {
  return new LevelPoolBundle(
    'sector4',
    'mobile',
    'pools/pool_sector4_mobile.ts',
    POOL_CAPACITIES_SECTOR4_MOBILE,
    ctx,
  );
}
