import type { LevelImagesManifest } from '../../../src/types';

/**
 * Dedicated procedural character, environment, projectile, and .glb asset manifest
 * for sector3 (AEGIS SKY-BRIDGE) on VR.
 */
export const IMAGES_SECTOR3_VR: LevelImagesManifest = {
  folderName: 'images_sector3_vr',
  levelName: 'sector3',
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
    accentColor: 0x9e5cff,
  },
  proceduralEnvironment: {
    deckTextureRepeat: [4, 14],
    flankCount: 12,
    towerCount: 10,
    bargeCount: 4,
  },
  proceduralProjectiles: {
    playerBoltColor: 0x00f5ff,
    spreadBoltColor: 0x9e5cff,
    lanceColor: 0x9cfcff,
    enemyBoltColor: 0x00f0ff,
  },
};
