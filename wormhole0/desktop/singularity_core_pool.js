import * as BasePool from '../js/singularity_core_pool.js?v=20261207_destruct_pool_v2';
import { createSingularityGuardianMesh } from './singularity_core_images/singularity_guardian.js?v=20261207_destruct_pool_v2';

export * from '../js/singularity_core_pool.js?v=20261207_destruct_pool_v2';

function withDeviceFactories(stageConfig = {}, options = {}) {
  return {
    mergedStageConfig: {
      device: 'desktop',
      createProceduralEnemyMeshFn: createSingularityGuardianMesh,
      createEnemyMeshFn: createSingularityGuardianMesh,
      ...(stageConfig || {})
    },
    mergedOptions: {
      device: 'desktop',
      createProceduralEnemyMeshFn: createSingularityGuardianMesh,
      ...(options || {})
    }
  };
}

export class SingularityCoreObjectPool extends BasePool.SingularityCoreObjectPool {
  constructor(scene, stageConfig = {}, options = {}) {
    const { mergedStageConfig, mergedOptions } = withDeviceFactories(stageConfig, options);
    super(scene, mergedStageConfig, mergedOptions);
  }
}

export function createProceduralEnemyPool(scene, enemyConfig = {}, options = {}) {
  return BasePool.createProceduralEnemyPool(scene, enemyConfig, {
    device: 'desktop',
    createProceduralEnemyMeshFn: createSingularityGuardianMesh,
    ...(options || {})
  });
}

export function createStagePool(scene, stageConfig = {}, options = {}) {
  return new SingularityCoreObjectPool(scene, stageConfig, options);
}

export default createStagePool;
