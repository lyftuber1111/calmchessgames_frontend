import type { LevelPoolCapacities } from '../src/types';
import { LevelPoolBundle, type PoolBuildContext } from './poolCore';

export const POOL_CAPACITIES_SECTOR5_DESKTOP: LevelPoolCapacities = {
  turrets: 11,
  drones: 11,
  rushers: 2,
  missiles: 10,
  bosses: 1,
  playerBolts: 42,
  spreadBolts: 62,
  deflectedLances: 15,
  enemyBolts: 34,
  flankProps: 14,
  midgroundTowers: 22,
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
