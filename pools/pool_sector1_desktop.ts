import type { LevelPoolCapacities } from '../src/types';
import { LevelPoolBundle, type PoolBuildContext } from './poolCore';

export const POOL_CAPACITIES_SECTOR1_DESKTOP: LevelPoolCapacities = {
  turrets: 7,
  drones: 7,
  rushers: 2,
  missiles: 6,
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

export function createPool_sector1_desktop(ctx: PoolBuildContext): LevelPoolBundle {
  return new LevelPoolBundle(
    'sector1',
    'desktop',
    'pools/pool_sector1_desktop.ts',
    POOL_CAPACITIES_SECTOR1_DESKTOP,
    ctx,
  );
}
