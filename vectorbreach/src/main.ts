import { VectorBreachGame } from './game';
import { LEVELS_BY_DEVICE, POOLS_BY_DEVICE, detectDeviceType } from './deviceRegistry';
import type { BootConfig } from './types';

let booted = false;

export async function bootstrapVectorBreach(bootConfig?: BootConfig): Promise<void> {
  if (booted) return;
  booted = true;

  const canvas = document.getElementById('game-canvas') as HTMLCanvasElement | null;
  if (!canvas) {
    throw new Error('Missing #game-canvas element');
  }

  if (document.fonts?.ready) {
    await document.fonts.ready;
  }

  const game = new VectorBreachGame(canvas, bootConfig);
  await game.init();
}

async function boot(): Promise<void> {
  const deviceType = await detectDeviceType();
  if (typeof document !== 'undefined') {
    document.documentElement.dataset.deviceType = deviceType;
    document.body?.classList.toggle('device-mobile', deviceType === 'mobile');
  }

  const levels = LEVELS_BY_DEVICE[deviceType];
  const poolModules = POOLS_BY_DEVICE[deviceType];

  if (typeof window !== 'undefined') {
    window.__VECTOR_BREACH_BOOT__ = {
      deviceType,
      levelPaths: {
        1: `./levels/${deviceType}/level1.js`,
        2: `./levels/${deviceType}/level2.js`,
        3: `./levels/${deviceType}/level3.js`,
      },
      poolPaths: {
        1: `./pools/pool_level1_${deviceType}.js`,
        2: `./pools/pool_level2_${deviceType}.js`,
        3: `./pools/pool_level3_${deviceType}.js`,
      },
      imageDirs: {
        1: levels[1].imagesDir,
        2: levels[2].imagesDir,
        3: levels[3].imagesDir,
      },
    };
  }

  await bootstrapVectorBreach({
    deviceType,
    levels,
    poolModules,
  });
}

if (typeof window !== 'undefined') {
  window.__VECTOR_BREACH_BOOTSTRAP__ = bootstrapVectorBreach;
}

void boot();
