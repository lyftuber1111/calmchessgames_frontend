import * as BasePool from '../js/nebula_outpost_pool.js';
import { createNebulaReconDroneMesh } from './nebula_outpost_images/nebula_recon_drone.js';
import { createNebulaInterceptorMesh } from './nebula_outpost_images/nebula_interceptor.js';

export * from '../js/nebula_outpost_pool.js';

function createDeviceFallbackEnemyMesh(cfg = {}) {
  const idStr = String((cfg && (cfg.enemy_id || cfg.id || cfg.name)) || '').toLowerCase();
  if (idStr.includes('interceptor')) {
    return createNebulaInterceptorMesh(cfg);
  }
  return createNebulaReconDroneMesh(cfg);
}

export class NebulaOutpostObjectPool extends BasePool.NebulaOutpostObjectPool {
  constructor(scene, stageConfig = {}, options = {}) {
    super(scene, { device: 'desktop', ...(stageConfig || {}) }, {
      createEnemyMeshFn: createDeviceFallbackEnemyMesh,
      ...(options || {})
    });
  }
}

export function createStagePool(scene, stageConfig = {}, options = {}) {
  return new NebulaOutpostObjectPool(scene, stageConfig, options);
}

export default createStagePool;
