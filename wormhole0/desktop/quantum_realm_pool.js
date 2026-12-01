import * as BasePool from '../js/quantum_realm_pool.js';
import { createQuantumDreadnoughtMesh } from './quantum_realm_images/quantum_dreadnought.js';

export * from '../js/quantum_realm_pool.js';

function withDeviceFactories(stageConfig = {}, options = {}) {
  return {
    mergedStageConfig: {
      device: 'desktop',
      createProceduralEnemyMeshFn: createQuantumDreadnoughtMesh,
      createEnemyMeshFn: createQuantumDreadnoughtMesh,
      ...(stageConfig || {})
    },
    mergedOptions: {
      device: 'desktop',
      createProceduralEnemyMeshFn: createQuantumDreadnoughtMesh,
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

export function createProceduralEnemyPool(scene, enemyConfig = {}, options = {}) {
  return BasePool.createProceduralEnemyPool(scene, enemyConfig, {
    device: 'desktop',
    createProceduralEnemyMeshFn: createQuantumDreadnoughtMesh,
    ...(options || {})
  });
}

export function createStagePool(scene, stageConfig = {}, options = {}) {
  return new QuantumRealmObjectPool(scene, stageConfig, options);
}

export default createStagePool;
