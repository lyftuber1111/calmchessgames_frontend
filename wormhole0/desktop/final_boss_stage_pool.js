import * as BasePool from '../js/final_boss_stage_pool.js';
import { createBossEscortFighterMesh } from './final_boss_stage_images/boss_escort_fighter.js';
import { createFinalBossTitanMesh } from './final_boss_stage_images/final_boss_titan.js';

export * from '../js/final_boss_stage_pool.js';

function createDeviceFallbackEnemyMesh(cfg = {}) {
  const idStr = String((cfg && (cfg.enemy_id || cfg.id || cfg.name)) || '').toLowerCase();
  if (idStr.includes('titan') || idStr.includes('boss')) {
    return createFinalBossTitanMesh(cfg);
  }
  return createBossEscortFighterMesh(cfg);
}

export class FinalBossStageObjectPool extends BasePool.FinalBossStageObjectPool {
  constructor(scene, stageConfig = {}, options = {}) {
    super(scene, { device: 'desktop', ...(stageConfig || {}) }, {
      createEnemyMeshFn: createDeviceFallbackEnemyMesh,
      ...(options || {})
    });
  }
}

export function createStagePool(scene, stageConfig = {}, options = {}) {
  return new FinalBossStageObjectPool(scene, stageConfig, options);
}

export default createStagePool;
