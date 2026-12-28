// Level configuration for level3 on ar
export const LEVEL_CONFIG = {
  "levelNumber": 3,
  "levelName": "level3",
  "title": "LEVEL 3 // SINGULARITY CORE",
  "deviceType": "ar",
  "poolFile": "pools/pool_level3_ar.js",
  "imagesDir": "images_level3_ar",
  "assets": {
    "models": {
      "playerBlaster": "images_level3_ar/models/player_blaster.glb",
      "shieldProjector": "images_level3_ar/models/shield_projector.glb"
    },
    "textures": {
      "hullMetalMap": "images_level3_ar/textures/hull_metal.webp",
      "hullMetalNormal": "images_level3_ar/textures/hull_metal_normal.webp",
      "hullMetalRoughness": "images_level3_ar/textures/hull_metal_roughness.webp",
      "trenchWallMap": "images_level3_ar/textures/trench_wall.webp",
      "trenchWallNormal": "images_level3_ar/textures/trench_wall_normal.webp",
      "trenchWallRoughness": "images_level3_ar/textures/trench_wall_roughness.webp",
      "trenchFloorMap": "images_level3_ar/textures/trench_floor.webp",
      "trenchFloorNormal": "images_level3_ar/textures/trench_floor_normal.webp",
      "trenchFloorRoughness": "images_level3_ar/textures/trench_floor_roughness.webp"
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
    "fogColor": 1575196,
    "cyanNeon": 65493,
    "magentaNeon": 16722541,
    "amberNeon": 16752155,
    "wormholeLight": 16722541,
    "wormholeRingPrimary": 16722541,
    "wormholeRingSecondary": 65493
  },
  "enemies": {
    "regular": [
      "splitter_swarms",
      "null_siphons"
    ],
    "boss": "sector_boss"
  }
};

export default LEVEL_CONFIG;
