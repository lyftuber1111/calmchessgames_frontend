import * as BasePool from '../js/warp_origin_pool.js';
import { createDronePhaseInterceptor3Mesh } from './warp_origin_images/drone_phase_interceptor_3.js';
import { createReconDroneMesh } from './warp_origin_images/recon_drone_2.8m.js';

export * from '../js/warp_origin_pool.js';

function withDeviceFactories(stageConfig = {}, options = {}) {
  return {
    mergedStageConfig: {
      device: 'desktop',
      createInterceptorEnemyMeshFn: createDronePhaseInterceptor3Mesh,
      createReconDroneEnemyMeshFn: createReconDroneMesh,
      ...(stageConfig || {})
    },
    mergedOptions: {
      device: 'desktop',
      createInterceptorEnemyMeshFn: createDronePhaseInterceptor3Mesh,
      createReconDroneEnemyMeshFn: createReconDroneMesh,
      ...(options || {})
    }
  };
}

export class WarpOriginObjectPool extends BasePool.WarpOriginObjectPool {
  constructor(scene, stageConfig = {}, options = {}) {
    const { mergedStageConfig, mergedOptions } = withDeviceFactories(stageConfig, options);
    super(scene, mergedStageConfig, mergedOptions);
  }
}

export function createDronePhaseInterceptorProceduralEnemyPool(scene, enemyConfig = {}, options = {}) {
  return BasePool.createDronePhaseInterceptorProceduralEnemyPool(scene, enemyConfig, {
    device: 'desktop',
    createProceduralEnemyMeshFn: createDronePhaseInterceptor3Mesh,
    ...(options || {})
  });
}

export const createPhaseInterceptorProceduralEnemyPool = createDronePhaseInterceptorProceduralEnemyPool;

export function createReconDroneProceduralEnemyPool(scene, enemyConfig = {}, options = {}) {
  return BasePool.createReconDroneProceduralEnemyPool(scene, enemyConfig, {
    device: 'desktop',
    createProceduralEnemyMeshFn: createReconDroneMesh,
    ...(options || {})
  });
}

export function createProceduralEnemyPool(scene, enemyConfig = {}, options = {}) {
  const kind = BasePool.resolveWarpOriginEnemyKind((options && options.enemyKind) || enemyConfig);
  if (kind === 'drone_phase_interceptor_3') {
    return createDronePhaseInterceptorProceduralEnemyPool(scene, enemyConfig, options);
  }
  return createReconDroneProceduralEnemyPool(scene, enemyConfig, options);
}

export function createProceduralEnemyPools(scene, stageConfig = {}, options = {}) {
  const incomingEnemies = (stageConfig && Array.isArray(stageConfig.enemies)) ? stageConfig.enemies : [];
  const incomingInterceptor = incomingEnemies.find(e => BasePool.resolveWarpOriginEnemyKind(e) === 'drone_phase_interceptor_3') || {};
  const incomingRecon = incomingEnemies.find(e => BasePool.resolveWarpOriginEnemyKind(e) === 'recon_drone_2.8m') || {};

  const interceptorPool = createDronePhaseInterceptorProceduralEnemyPool(scene, incomingInterceptor, (options && options.interceptorOptions) || {});
  const reconDronePool = createReconDroneProceduralEnemyPool(scene, incomingRecon, (options && options.reconOptions) || {});

  return {
    interceptorPool,
    reconDronePool,
    'drone_phase_interceptor_3': interceptorPool,
    'recon_drone_2.8m': reconDronePool,
    phase_interceptor: interceptorPool,
    void_recon_drone: reconDronePool
  };
}

export function createStagePool(scene, stageConfig = {}, options = {}) {
  return new WarpOriginObjectPool(scene, stageConfig, options);
}

export default createStagePool;
