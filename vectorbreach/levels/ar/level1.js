// Level configuration for level1 on ar
export const LEVEL_CONFIG = {
  "levelNumber": 1,
  "levelName": "level1",
  "title": "LEVEL 1 // ORBITAL BREACH",
  "deviceType": "ar",
  "poolFile": "pools/pool_level1_ar.js",
  "imagesDir": "images_level1_ar",
  "assets": {
    "models": {
      "playerBlaster": "images_level1_ar/models/player_blaster.glb",
      "shieldProjector": "images_level1_ar/models/shield_projector.glb"
    },
    "textures": {
      "hullMetalMap": "images_level1_ar/textures/hull_metal.webp",
      "hullMetalNormal": "images_level1_ar/textures/hull_metal_normal.webp",
      "hullMetalRoughness": "images_level1_ar/textures/hull_metal_roughness.webp",
      "trenchWallMap": "images_level1_ar/textures/trench_wall.webp",
      "trenchWallNormal": "images_level1_ar/textures/trench_wall_normal.webp",
      "trenchWallRoughness": "images_level1_ar/textures/trench_wall_roughness.webp",
      "trenchFloorMap": "images_level1_ar/textures/trench_floor.webp",
      "trenchFloorNormal": "images_level1_ar/textures/trench_floor_normal.webp",
      "trenchFloorRoughness": "images_level1_ar/textures/trench_floor_roughness.webp"
    }
  },
  "deviceTweaks": {
    "fov": 76,
    "maxPixelRatio": 1.5,
    "bloomStrength": 0.24,
    "bloomRadius": 0.28,
    "bloomThreshold": 0.92,
    "trenchSpeedScale": 0.86,
    "enemySpeedScale": 0.88,
    "aimAssistScale": 1.2,
    "particleScale": 0.75,
    "activeSegmentCount": 7,
    "segmentPoolPerType": 3,
    "laserArrayPoolPerPattern": 2,
    "fogDensity": 0.0042,
    "shadowMapSize": 512,
    "textureSize": 512,
    "textureQuality": 84,
    "xrMode": "immersive-ar",
    "passthroughAlpha": true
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
