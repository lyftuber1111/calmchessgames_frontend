import type { LevelPoolCapacities } from '../src/types';
import { LevelPoolBundle, type PoolBuildContext } from './poolCore';

export const POOL_CAPACITIES_SECTOR4_DESKTOP: LevelPoolCapacities = {
  turrets: 10,
  drones: 10,
  rushers: 2,
  missiles: 9,
  bosses: 1,
  playerBolts: 120,
  spreadBolts: 160,
  deflectedLances: 36,
  enemyBolts: 64,
  flankProps: 14,
  midgroundTowers: 0,
  cargoBarges: 5,
  hazardHorizontal: 2,
  hazardOverhead: 2,
  hazardVertical: 2,
};

export function createPool_sector4_desktop(ctx: PoolBuildContext): LevelPoolBundle {
  return new LevelPoolBundle(
    'sector4',
    'desktop',
    'pools/pool_sector4_desktop.ts',
    POOL_CAPACITIES_SECTOR4_DESKTOP,
    ctx,
  );
}
