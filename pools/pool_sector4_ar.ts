import type { LevelPoolCapacities } from '../src/types';
import { LevelPoolBundle, type PoolBuildContext } from './poolCore';

export const POOL_CAPACITIES_SECTOR4_AR: LevelPoolCapacities = {
  turrets: 8,
  drones: 8,
  rushers: 2,
  missiles: 8,
  bosses: 1,
  playerBolts: 120,
  spreadBolts: 160,
  deflectedLances: 36,
  enemyBolts: 64,
  flankProps: 12,
  midgroundTowers: 0,
  cargoBarges: 4,
  hazardHorizontal: 2,
  hazardOverhead: 2,
  hazardVertical: 2,
};

export function createPool_sector4_ar(ctx: PoolBuildContext): LevelPoolBundle {
  return new LevelPoolBundle(
    'sector4',
    'ar',
    'pools/pool_sector4_ar.ts',
    POOL_CAPACITIES_SECTOR4_AR,
    ctx,
  );
}
