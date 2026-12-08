import * as BasePool from '../js/quantum_realm_pool.js?v=20261207_destruct_pool_v2';
import { createQuantumOmegaDreadnoughtMesh } from './quantum_realm_images/dreadnaught_ripple_hit_0.js?v=20261207_destruct_pool_v2';

export * from '../js/quantum_realm_pool.js?v=20261207_destruct_pool_v2';

function withDeviceFactories(stageConfig = {}, options = {}) {
  return {
    mergedStageConfig: {
      device: 'desktop',
      createProceduralEnemyMeshFn: createQuantumOmegaDreadnoughtMesh,
      createEnemyMeshFn: createQuantumOmegaDreadnoughtMesh,
      ...(stageConfig || {})
    },
    mergedOptions: {
      device: 'desktop',
      createProceduralEnemyMeshFn: createQuantumOmegaDreadnoughtMesh,
      ...(options || {})
    }
  };
}

export class QuantumRealmObjectPool extends BasePool.QuantumRealmObjectPool {
  constructor(scene, stageConfig = {}, options = {}) {
    const { mergedStageConfig, mergedOptions } = withDeviceFactories(stageConfig, options);
    super(scene, mergedStageConfig, mergedOptions);
  }
}

export function createQuantumDreadnoughtProceduralEnemyPool(scene, enemyConfig = {}, options = {}) {
  return BasePool.createQuantumDreadnoughtProceduralEnemyPool(scene, enemyConfig, {
    device: 'desktop',
    createProceduralEnemyMeshFn: createQuantumOmegaDreadnoughtMesh,
    ...(options || {})
  });
}

export function createProceduralEnemyPool(scene, enemyConfig = {}, options = {}) {
  return createQuantumDreadnoughtProceduralEnemyPool(scene, enemyConfig, options);
}

export function createStagePool(scene, stageConfig = {}, options = {}) {
  return new QuantumRealmObjectPool(scene, stageConfig, options);
}

export default createStagePool;
