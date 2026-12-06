import * as BasePool from '../js/final_boss_stage_pool.js?v=20261206_stage456_proc_v2';
import { createSingularityOverlordMesh } from './final_boss_stage_images/singularity_overlord_00.js?v=20261206_stage456_proc_v2';

export * from '../js/final_boss_stage_pool.js?v=20261206_stage456_proc_v2';

function withDeviceFactories(stageConfig = {}, options = {}) {
  return {
    mergedStageConfig: {
      device: 'desktop',
      createProceduralEnemyMeshFn: createSingularityOverlordMesh,
      createEnemyMeshFn: createSingularityOverlordMesh,
      ...(stageConfig || {})
    },
    mergedOptions: {
      device: 'desktop',
      createProceduralEnemyMeshFn: createSingularityOverlordMesh,
      ...(options || {})
    }
  };
}

export class FinalBossStageObjectPool extends BasePool.FinalBossStageObjectPool {
  constructor(scene, stageConfig = {}, options = {}) {
    const { mergedStageConfig, mergedOptions } = withDeviceFactories(stageConfig, options);
    super(scene, mergedStageConfig, mergedOptions);
  }
}

export function createSingularityOverlordProceduralEnemyPool(scene, enemyConfig = {}, options = {}) {
  return BasePool.createSingularityOverlordProceduralEnemyPool(scene, enemyConfig, {
    device: 'desktop',
    createProceduralEnemyMeshFn: createSingularityOverlordMesh,
    ...(options || {})
  });
}

export function createProceduralEnemyPool(scene, enemyConfig = {}, options = {}) {
  return createSingularityOverlordProceduralEnemyPool(scene, enemyConfig, options);
}

export function createStagePool(scene, stageConfig = {}, options = {}) {
  return new FinalBossStageObjectPool(scene, stageConfig, options);
}

export default createStagePool;
