import desktopLevel1 from '../levels/desktop/level1.js';
import desktopLevel2 from '../levels/desktop/level2.js';
import desktopLevel3 from '../levels/desktop/level3.js';
import mobileLevel1 from '../levels/mobile/level1.js';
import mobileLevel2 from '../levels/mobile/level2.js';
import mobileLevel3 from '../levels/mobile/level3.js';
import vrLevel1 from '../levels/vr/level1.js';
import vrLevel2 from '../levels/vr/level2.js';
import vrLevel3 from '../levels/vr/level3.js';
import arLevel1 from '../levels/ar/level1.js';
import arLevel2 from '../levels/ar/level2.js';
import arLevel3 from '../levels/ar/level3.js';

import * as poolLevel1Desktop from '../pools/pool_level1_desktop.js';
import * as poolLevel2Desktop from '../pools/pool_level2_desktop.js';
import * as poolLevel3Desktop from '../pools/pool_level3_desktop.js';
import * as poolLevel1Mobile from '../pools/pool_level1_mobile.js';
import * as poolLevel2Mobile from '../pools/pool_level2_mobile.js';
import * as poolLevel3Mobile from '../pools/pool_level3_mobile.js';
import * as poolLevel1Vr from '../pools/pool_level1_vr.js';
import * as poolLevel2Vr from '../pools/pool_level2_vr.js';
import * as poolLevel3Vr from '../pools/pool_level3_vr.js';
import * as poolLevel1Ar from '../pools/pool_level1_ar.js';
import * as poolLevel2Ar from '../pools/pool_level2_ar.js';
import * as poolLevel3Ar from '../pools/pool_level3_ar.js';

import type { DeviceType, LevelConfig, PoolModuleLike } from './types';

const VALID_DEVICES = new Set<DeviceType>(['desktop', 'mobile', 'vr', 'ar']);

export const LEVELS_BY_DEVICE: Record<DeviceType, Record<number, LevelConfig>> = {
  desktop: {
    1: desktopLevel1 as unknown as LevelConfig,
    2: desktopLevel2 as unknown as LevelConfig,
    3: desktopLevel3 as unknown as LevelConfig,
  },
  mobile: {
    1: mobileLevel1 as unknown as LevelConfig,
    2: mobileLevel2 as unknown as LevelConfig,
    3: mobileLevel3 as unknown as LevelConfig,
  },
  vr: {
    1: vrLevel1 as unknown as LevelConfig,
    2: vrLevel2 as unknown as LevelConfig,
    3: vrLevel3 as unknown as LevelConfig,
  },
  ar: {
    1: arLevel1 as unknown as LevelConfig,
    2: arLevel2 as unknown as LevelConfig,
    3: arLevel3 as unknown as LevelConfig,
  },
};

export const POOLS_BY_DEVICE: Record<DeviceType, Record<number, PoolModuleLike>> = {
  desktop: {
    1: poolLevel1Desktop as unknown as PoolModuleLike,
    2: poolLevel2Desktop as unknown as PoolModuleLike,
    3: poolLevel3Desktop as unknown as PoolModuleLike,
  },
  mobile: {
    1: poolLevel1Mobile as unknown as PoolModuleLike,
    2: poolLevel2Mobile as unknown as PoolModuleLike,
    3: poolLevel3Mobile as unknown as PoolModuleLike,
  },
  vr: {
    1: poolLevel1Vr as unknown as PoolModuleLike,
    2: poolLevel2Vr as unknown as PoolModuleLike,
    3: poolLevel3Vr as unknown as PoolModuleLike,
  },
  ar: {
    1: poolLevel1Ar as unknown as PoolModuleLike,
    2: poolLevel2Ar as unknown as PoolModuleLike,
    3: poolLevel3Ar as unknown as PoolModuleLike,
  },
};

async function checkXrSupport(mode: 'immersive-vr' | 'immersive-ar', timeoutMs = 150): Promise<boolean> {
  if (typeof navigator === 'undefined') return false;
  const xr = navigator.xr;
  if (!xr || typeof xr.isSessionSupported !== 'function') {
    return false;
  }
  try {
    const result = await Promise.race([
      xr.isSessionSupported(mode),
      new Promise<boolean>((resolve) => setTimeout(() => resolve(false), timeoutMs)),
    ]);
    return Boolean(result);
  } catch {
    return false;
  }
}

export async function detectDeviceType(): Promise<DeviceType> {
  if (typeof window !== 'undefined') {
    const params = new URLSearchParams(window.location.search);
    const override = params.get('device')?.toLowerCase() as DeviceType | undefined;
    if (override && VALID_DEVICES.has(override)) {
      return override;
    }
  }

  const ua = typeof navigator !== 'undefined' ? navigator.userAgent || '' : '';

  // 1. Check WebXR / AR / VR headsets
  const arSupported = await checkXrSupport('immersive-ar');
  if (arSupported || /HoloLens|MagicLeap|VisionOS|XREAL/i.test(ua)) {
    return 'ar';
  }
  const vrSupported = await checkXrSupport('immersive-vr');
  if (vrSupported || /OculusBrowser|Quest|Pico|Vive|VR\b/i.test(ua)) {
    return 'vr';
  }

  // 2. Check mobile / touch-first devices
  const coarsePointer =
    typeof window !== 'undefined' && Boolean(window.matchMedia?.('(pointer: coarse)').matches);
  const finePointer =
    typeof window !== 'undefined' && Boolean(window.matchMedia?.('(pointer: fine)').matches);
  const hasTouch =
    typeof window !== 'undefined' &&
    ('ontouchstart' in window || (typeof navigator !== 'undefined' && (navigator.maxTouchPoints ?? 0) > 0));
  const mobileUa = /Android|iPhone|iPad|iPod|Mobile|IEMobile|Opera Mini/i.test(ua);

  if (mobileUa || coarsePointer || (hasTouch && !finePointer)) {
    return 'mobile';
  }

  // 3. Fallback to desktop
  return 'desktop';
}
