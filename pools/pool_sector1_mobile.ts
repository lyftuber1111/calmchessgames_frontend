import type { LevelPoolCapacities } from '../src/types';
import { LevelPoolBundle, type PoolBuildContext } from './poolCore';

export const POOL_CAPACITIES_SECTOR1_MOBILE: LevelPoolCapacities = {
  turrets: 6,
  drones: 6,
  rushers: 2,
  missiles: 5,
  bosses: 1,
  playerBolts: 29,
  spreadBolts: 39,
  deflectedLances: 9,
  enemyBolts: 22,
  flankProps: 12,
  midgroundTowers: 18,
  cargoBarges: 4,
  hazardHorizontal: 2,
  hazardOverhead: 2,
  hazardVertical: 2,
};

export function createPool_sector1_mobile(ctx: PoolBuildContext): LevelPoolBundle {
  return new LevelPoolBundle(
    'sector1',
    'mobile',
    'pools/pool_sector1_mobile.ts',
    POOL_CAPACITIES_SECTOR1_MOBILE,
    ctx,
  );
}
