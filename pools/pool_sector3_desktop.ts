import type { LevelPoolCapacities } from '../src/types';
import { LevelPoolBundle, type PoolBuildContext } from './poolCore';

export const POOL_CAPACITIES_SECTOR3_DESKTOP: LevelPoolCapacities = {
  turrets: 9,
  drones: 9,
  rushers: 2,
  missiles: 8,
  bosses: 1,
  playerBolts: 38,
  spreadBolts: 54,
  deflectedLances: 13,
  enemyBolts: 30,
  flankProps: 14,
  midgroundTowers: 22,
  cargoBarges: 5,
  hazardHorizontal: 2,
  hazardOverhead: 2,
  hazardVertical: 2,
};

export function createPool_sector3_desktop(ctx: PoolBuildContext): LevelPoolBundle {
  return new LevelPoolBundle(
    'sector3',
    'desktop',
    'pools/pool_sector3_desktop.ts',
    POOL_CAPACITIES_SECTOR3_DESKTOP,
    ctx,
  );
}
