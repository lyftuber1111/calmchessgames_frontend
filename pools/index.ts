import type { DeviceType } from '../src/types';
import type { LevelPoolBundle, PoolBuildContext } from './poolCore';
import { createPool_sector1_desktop } from './pool_sector1_desktop';
import { createPool_sector2_desktop } from './pool_sector2_desktop';
import { createPool_sector3_desktop } from './pool_sector3_desktop';
import { createPool_sector4_desktop } from './pool_sector4_desktop';
import { createPool_sector5_desktop } from './pool_sector5_desktop';
import { createPool_sector1_mobile } from './pool_sector1_mobile';
import { createPool_sector2_mobile } from './pool_sector2_mobile';
import { createPool_sector3_mobile } from './pool_sector3_mobile';
import { createPool_sector4_mobile } from './pool_sector4_mobile';
import { createPool_sector5_mobile } from './pool_sector5_mobile';
import { createPool_sector1_vr } from './pool_sector1_vr';
import { createPool_sector2_vr } from './pool_sector2_vr';
import { createPool_sector3_vr } from './pool_sector3_vr';
import { createPool_sector4_vr } from './pool_sector4_vr';
import { createPool_sector5_vr } from './pool_sector5_vr';
import { createPool_sector1_ar } from './pool_sector1_ar';
import { createPool_sector2_ar } from './pool_sector2_ar';
import { createPool_sector3_ar } from './pool_sector3_ar';
import { createPool_sector4_ar } from './pool_sector4_ar';
import { createPool_sector5_ar } from './pool_sector5_ar';

export { LevelPoolBundle, ObjectPool, POOL_PARK_Y } from './poolCore';
export {
  EnvironmentPools,
  type PooledHazardEmitter,
  type PooledOverheadArch,
  type PooledRoadSection,
} from './environmentPools';
export {
  createHologramPoolConfig,
  createHologramPoolForDevice,
  DEFAULT_SECTOR_HOLOGRAM_LABELS,
  HOLOGRAM_POOL_FILE,
  HOLOGRAM_POOL_PARK_Y,
  HologramAnimationPool,
  type PooledHologramAnimation,
} from './hologramPool';
export {
  ProceduralUnitPool,
  VfxPool,
  type PooledAegisTank,
  type PooledHeliosArtillery,
  type PooledRailStrider,
} from './vfxAndUnitsPool';
export type {
  PoolBuildContext,
  PooledBossEntity,
  PooledBossPort,
  PooledEnemyBolt,
  PooledEnemyEntity,
  PooledEnvironmentProp,
  PooledLaserHazard,
  PooledPlayerBolt,
} from './poolCore';

type PoolFactory = (ctx: PoolBuildContext) => LevelPoolBundle;

const POOL_FACTORIES: Record<string, PoolFactory> = {
  'sector1_desktop': createPool_sector1_desktop,
  'sector2_desktop': createPool_sector2_desktop,
  'sector3_desktop': createPool_sector3_desktop,
  'sector4_desktop': createPool_sector4_desktop,
  'sector5_desktop': createPool_sector5_desktop,
  'sector1_mobile': createPool_sector1_mobile,
  'sector2_mobile': createPool_sector2_mobile,
  'sector3_mobile': createPool_sector3_mobile,
  'sector4_mobile': createPool_sector4_mobile,
  'sector5_mobile': createPool_sector5_mobile,
  'sector1_vr': createPool_sector1_vr,
  'sector2_vr': createPool_sector2_vr,
  'sector3_vr': createPool_sector3_vr,
  'sector4_vr': createPool_sector4_vr,
  'sector5_vr': createPool_sector5_vr,
  'sector1_ar': createPool_sector1_ar,
  'sector2_ar': createPool_sector2_ar,
  'sector3_ar': createPool_sector3_ar,
  'sector4_ar': createPool_sector4_ar,
  'sector5_ar': createPool_sector5_ar,
};

export function createLevelPoolForDevice(
  sectorIndex: number,
  deviceType: DeviceType,
  ctx: PoolBuildContext,
): LevelPoolBundle {
  const normalizedSector = ((Math.max(1, sectorIndex) - 1) % 5) + 1;
  const key = `sector${normalizedSector}_${deviceType}`;
  const factory = POOL_FACTORIES[key] ?? createPool_sector1_desktop;
  return factory(ctx);
}
