// Level configuration for level1 on desktop
export const LEVEL_CONFIG = {
  "levelNumber": 1,
  "levelName": "level1",
  "title": "LEVEL 1 // ORBITAL BREACH",
  "deviceType": "desktop",
  "poolFile": "pools/pool_level1_desktop.js",
  "imagesDir": "images_level1_desktop",
  "assets": {
    "models": {
      "playerBlaster": "images_level1_desktop/models/player_blaster.glb",
      "shieldProjector": "images_level1_desktop/models/shield_projector.glb"
    },
    "textures": {
      "hullMetalMap": "images_level1_desktop/textures/hull_metal.webp",
      "hullMetalNormal": "images_level1_desktop/textures/hull_metal_normal.webp",
      "hullMetalRoughness": "images_level1_desktop/textures/hull_metal_roughness.webp",
      "trenchWallMap": "images_level1_desktop/textures/trench_wall.webp",
      "trenchWallNormal": "images_level1_desktop/textures/trench_wall_normal.webp",
      "trenchWallRoughness": "images_level1_desktop/textures/trench_wall_roughness.webp",
      "trenchFloorMap": "images_level1_desktop/textures/trench_floor.webp",
      "trenchFloorNormal": "images_level1_desktop/textures/trench_floor_normal.webp",
      "trenchFloorRoughness": "images_level1_desktop/textures/trench_floor_roughness.webp"
    }
  },
  "deviceTweaks": {
    "fov": 68,
    "maxPixelRatio": 2.0,
    "bloomStrength": 0.38,
    "bloomRadius": 0.35,
    "bloomThreshold": 0.85,
    "trenchSpeedScale": 1.0,
    "enemySpeedScale": 1.0,
    "aimAssistScale": 1.0,
    "particleScale": 1.0,
    "activeSegmentCount": 9,
    "segmentPoolPerType": 3,
    "laserArrayPoolPerPattern": 2,
    "fogDensity": 0.0052,
    "shadowMapSize": 1024,
    "textureSize": 1024,
    "textureQuality": 88,
    "xrMode": "none",
    "passthroughAlpha": false
  },
  "atmosphere": {
    "fogColor": 592930,
    "cyanNeon": 61695,
    "magentaNeon": 16719498,
    "amberNeon": 16758531,
    "wormholeLight": 10309341,
    "wormholeRingPrimary": 61695,
    "wormholeRingSecondary": 16719498
  },
  "enemies": {
    "regular": [
      "sentinel",
      "torpedo",
      "stealth",
      "interceptor"
    ],
    "boss": "sector_boss"
  }
};

export default LEVEL_CONFIG;
