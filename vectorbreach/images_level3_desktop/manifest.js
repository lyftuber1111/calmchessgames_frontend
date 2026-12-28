import { CHARACTER_KINDS, CHARACTER_MODEL_PATHS } from './characters.js';
import { ENVIRONMENT_ATMOSPHERE, ENVIRONMENT_TEXTURES } from './environment.js';
import { PROJECTILE_PALETTE } from './projectiles.js';

export const IMAGES_MANIFEST = {
  levelNumber: 3,
  levelName: "level3",
  deviceType: "desktop",
  imagesDir: "images_level3_desktop",
  models: CHARACTER_MODEL_PATHS,
  textures: ENVIRONMENT_TEXTURES,
  characterKinds: CHARACTER_KINDS,
  atmosphere: ENVIRONMENT_ATMOSPHERE,
  projectilePalette: PROJECTILE_PALETTE,
};

export default IMAGES_MANIFEST;
