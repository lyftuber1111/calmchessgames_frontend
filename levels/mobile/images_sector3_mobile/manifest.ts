import type { LevelImagesManifest } from '../../../src/types';

/**
 * Dedicated procedural character, environment, projectile, and .glb asset manifest
 * for sector3 (AEGIS SKY-BRIDGE) on MOBILE.
 */
export const IMAGES_SECTOR3_MOBILE: LevelImagesManifest = {
  folderName: 'images_sector3_mobile',
  levelName: 'sector3',
  deviceType: 'mobile',
  glbModels: {
    mech: 'assets/models/mech_suit.glb',
    turret: 'assets/models/turret_hardpoint.glb',
    drone: 'assets/models/shield_drone.glb',
    missile: 'assets/models/homing_missile.glb',
    boss: 'assets/models/boss_dreadnought.glb',
  },
  proceduralCharacters: {
    gunshipScaleMult: 1.04,
    rimIntensity: 0.38,
    accentColor: 0x9e5cff,
  },
  proceduralEnvironment: {
    deckTextureRepeat: [4, 14],
    flankCount: 10,
    towerCount: 8,
    bargeCount: 3,
  },
  proceduralProjectiles: {
    playerBoltColor: 0x00f5ff,
    spreadBoltColor: 0x9e5cff,
    lanceColor: 0x9cfcff,
    enemyBoltColor: 0x00f0ff,
  },
};
