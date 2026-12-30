import type { LevelPoolCapacities } from '../src/types';
import { LevelPoolBundle, type PoolBuildContext } from './poolCore';

export const POOL_CAPACITIES_SECTOR5_DESKTOP: LevelPoolCapacities = {
  turrets: 11,
  drones: 11,
  rushers: 2,
  missiles: 10,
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

export function createPool_sector5_desktop(ctx: PoolBuildContext): LevelPoolBundle {
  return new LevelPoolBundle(
    'sector5',
    'desktop',
    'pools/pool_sector5_desktop.ts',
    POOL_CAPACITIES_SECTOR5_DESKTOP,
    ctx,
  );
}
