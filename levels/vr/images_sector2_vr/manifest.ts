import type { LevelImagesManifest } from '../../../src/types';

/**
 * Dedicated procedural character, environment, projectile, and .glb asset manifest
 * for sector2 (ORBITAL RAIL-YARD) on VR.
 */
export const IMAGES_SECTOR2_VR: LevelImagesManifest = {
  folderName: 'images_sector2_vr',
  levelName: 'sector2',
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
    accentColor: 0xff9e00,
  },
  proceduralEnvironment: {
    deckTextureRepeat: [4, 14],
    flankCount: 12,
    towerCount: 10,
    bargeCount: 4,
  },
  proceduralProjectiles: {
    playerBoltColor: 0x00f5ff,
    spreadBoltColor: 0xff9e00,
    lanceColor: 0x9cfcff,
    enemyBoltColor: 0x00e5ff,
  },
};
