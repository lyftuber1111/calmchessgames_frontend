import type { LevelPoolCapacities } from '../src/types';
import { LevelPoolBundle, type PoolBuildContext } from './poolCore';

export const POOL_CAPACITIES_SECTOR2_DESKTOP: LevelPoolCapacities = {
  turrets: 8,
  drones: 8,
  rushers: 2,
  missiles: 7,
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

export function createPool_sector2_desktop(ctx: PoolBuildContext): LevelPoolBundle {
  return new LevelPoolBundle(
    'sector2',
    'desktop',
    'pools/pool_sector2_desktop.ts',
    POOL_CAPACITIES_SECTOR2_DESKTOP,
    ctx,
  );
}
