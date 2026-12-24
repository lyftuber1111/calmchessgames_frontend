import type { LevelImagesManifest } from '../../../src/types';

/**
 * Dedicated procedural character, environment, projectile, and .glb asset manifest
 * for sector5 (SINGULARITY SPIRE) on VR.
 */
export const IMAGES_SECTOR5_VR: LevelImagesManifest = {
  folderName: 'images_sector5_vr',
  levelName: 'sector5',
  deviceType: 'vr',
  glbModels: {
    mech: 'assets/models/mech_suit.glb',
    turret: 'assets/models/turret_hardpoint.glb',
    drone: 'assets/models/shield_drone.glb',
    missile: 'assets/models/homing_missile.glb',
    boss: 'assets/models/boss_dreadnought.glb',
  },
  proceduralCharacters: {
    gunshipScaleMult: 1.0,
    rimIntensity: 0.42,
    accentColor: 0x00f0ff,
  },
  proceduralEnvironment: {
    deckTextureRepeat: [4, 14],
    flankCount: 12,
    towerCount: 10,
    bargeCount: 4,
  },
  proceduralProjectiles: {
    playerBoltColor: 0x00f5ff,
    spreadBoltColor: 0x00f0ff,
    lanceColor: 0x9cfcff,
    enemyBoltColor: 0xffb700,
  },
};
