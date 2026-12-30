import type { LevelPoolCapacities } from '../src/types';
import { LevelPoolBundle, type PoolBuildContext } from './poolCore';

export const POOL_CAPACITIES_SECTOR5_AR: LevelPoolCapacities = {
  turrets: 9,
  drones: 9,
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

export function createPool_sector5_ar(ctx: PoolBuildContext): LevelPoolBundle {
  return new LevelPoolBundle(
    'sector5',
    'ar',
    'pools/pool_sector5_ar.ts',
    POOL_CAPACITIES_SECTOR5_AR,
    ctx,
  );
}
