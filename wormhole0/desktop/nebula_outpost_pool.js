import * as BasePool from '../js/nebula_outpost_pool.js?v=20261206_stage456_proc_v2';
import { createSector6InterceptorMesh } from './nebula_outpost_images/sector6_interceptor.js?v=20261206_stage456_proc_v2';
import { createSector6ReconDroneMesh } from './nebula_outpost_images/sector6_recon_drone.js?v=20261206_stage456_proc_v2';

export * from '../js/nebula_outpost_pool.js?v=20261206_stage456_proc_v2';

function withDeviceFactories(stageConfig = {}, options = {}) {
  return {
    mergedStageConfig: {
      device: 'desktop',
      createInterceptorEnemyMeshFn: createSector6InterceptorMesh,
      createReconDroneEnemyMeshFn: createSector6ReconDroneMesh,
      ...(stageConfig || {})
    },
    mergedOptions: {
      device: 'desktop',
      createInterceptorEnemyMeshFn: createSector6InterceptorMesh,
      createReconDroneEnemyMeshFn: createSector6ReconDroneMesh,
      ...(options || {})
    }
  };
}

export class NebulaOutpostObjectPool extends BasePool.NebulaOutpostObjectPool {
  constructor(scene, stageConfig = {}, options = {}) {
    const { mergedStageConfig, mergedOptions } = withDeviceFactories(stageConfig, options);
    super(scene, mergedStageConfig, mergedOptions);
  }
}

export function createSector6InterceptorProceduralEnemyPool(scene, enemyConfig = {}, options = {}) {
  return BasePool.createSector6InterceptorProceduralEnemyPool(scene, enemyConfig, {
    device: 'desktop',
    createProceduralEnemyMeshFn: createSector6InterceptorMesh,
    ...(options || {})
  });
}

export function createSector6ReconDroneProceduralEnemyPool(scene, enemyConfig = {}, options = {}) {
  return BasePool.createSector6ReconDroneProceduralEnemyPool(scene, enemyConfig, {
    device: 'desktop',
    createProceduralEnemyMeshFn: createSector6ReconDroneMesh,
    ...(options || {})
  });
}

export function createProceduralEnemyPool(scene, enemyConfig = {}, options = {}) {
  const kind = BasePool.resolveNebulaOutpostEnemyKind((options && options.enemyKind) || enemyConfig);
  if (kind === 'sector6_interceptor') {
    return createSector6InterceptorProceduralEnemyPool(scene, enemyConfig, options);
  }
  return createSector6ReconDroneProceduralEnemyPool(scene, enemyConfig, options);
}

export function createProceduralEnemyPools(scene, stageConfig = {}, options = {}) {
  const incomingEnemies = (stageConfig && Array.isArray(stageConfig.enemies)) ? stageConfig.enemies : [];
  const incomingInterceptor = incomingEnemies.find(e => BasePool.resolveNebulaOutpostEnemyKind(e) === 'sector6_interceptor') || {};
  const incomingRecon = incomingEnemies.find(e => BasePool.resolveNebulaOutpostEnemyKind(e) === 'sector6_recon_drone') || {};

  const interceptorPool = createSector6InterceptorProceduralEnemyPool(scene, incomingInterceptor, (options && options.interceptorOptions) || {});
  const reconDronePool = createSector6ReconDroneProceduralEnemyPool(scene, incomingRecon, (options && options.reconOptions) || {});

  return {
    interceptorPool,
    reconDronePool,
    'sector6_interceptor': interceptorPool,
    'sector6_recon_drone': reconDronePool,
    stage_6_interceptor: interceptorPool,
    stage_6_recon_drone: reconDronePool
  };
}

export function createStagePool(scene, stageConfig = {}, options = {}) {
  return new NebulaOutpostObjectPool(scene, stageConfig, options);
}

export default createStagePool;
