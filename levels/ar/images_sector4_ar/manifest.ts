import type { LevelImagesManifest } from '../../../src/types';

/**
 * Dedicated procedural character, environment, projectile, and .glb asset manifest
 * for sector4 (DREADNOUGHT DRYDOCK) on AR.
 */
export const IMAGES_SECTOR4_AR: LevelImagesManifest = {
  folderName: 'images_sector4_ar',
  levelName: 'sector4',
  deviceType: 'ar',
  glbModels: {
    mech: 'assets/models/mech_suit.glb',
    turret: 'assets/models/turret_hardpoint.glb',
    drone: 'assets/models/shield_drone.glb',
    missile: 'assets/models/homing_missile.glb',
    boss: 'assets/models/boss_dreadnought.glb',
  },
  proceduralCharacters: {
    gunshipScaleMult: 1.02,
    rimIntensity: 0.46,
    accentColor: 0xff2a6d,
  },
  proceduralEnvironment: {
    deckTextureRepeat: [4, 14],
    flankCount: 10,
    towerCount: 6,
    bargeCount: 3,
  },
  proceduralProjectiles: {
    playerBoltColor: 0x00f5ff,
    spreadBoltColor: 0xff2a6d,
    lanceColor: 0x9cfcff,
    enemyBoltColor: 0xff9e00,
  },
};
