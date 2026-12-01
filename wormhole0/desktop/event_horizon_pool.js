import * as BasePool from '../js/event_horizon_pool.js';
import { createRelativisticEnemyShipMesh } from './event_horizon_images/relativistic_enemy_ship.js';

export * from '../js/event_horizon_pool.js';

function withDeviceFactories(stageConfig = {}, options = {}) {
  return {
    mergedStageConfig: {
      device: 'desktop',
      createProceduralEnemyMeshFn: createRelativisticEnemyShipMesh,
      createEnemyMeshFn: createRelativisticEnemyShipMesh,
      ...(stageConfig || {})
    },
    mergedOptions: {
      device: 'desktop',
      createProceduralEnemyMeshFn: createRelativisticEnemyShipMesh,
      ...(options || {})
    }
  };
}

export class EventHorizonObjectPool extends BasePool.EventHorizonObjectPool {
  constructor(scene, stageConfig = {}, options = {}) {
    const { mergedStageConfig, mergedOptions } = withDeviceFactories(stageConfig, options);
    super(scene, mergedStageConfig, mergedOptions);
  }
}

export function createRelativisticEnemyShipProceduralEnemyPool(scene, enemyConfig = {}, options = {}) {
  return BasePool.createRelativisticEnemyShipProceduralEnemyPool(scene, enemyConfig, {
    device: 'desktop',
    createProceduralEnemyMeshFn: createRelativisticEnemyShipMesh,
    ...(options || {})
  });
}

export function createProceduralEnemyPool(scene, enemyConfig = {}, options = {}) {
  return createRelativisticEnemyShipProceduralEnemyPool(scene, enemyConfig, options);
}

export function createStagePool(scene, stageConfig = {}, options = {}) {
  return new EventHorizonObjectPool(scene, stageConfig, options);
}

export default createStagePool;
