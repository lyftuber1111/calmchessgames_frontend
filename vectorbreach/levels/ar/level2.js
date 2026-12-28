// Level configuration for level2 on ar
export const LEVEL_CONFIG = {
  "levelNumber": 2,
  "levelName": "level2",
  "title": "LEVEL 2 // PLASMA CONDUIT",
  "deviceType": "ar",
  "poolFile": "pools/pool_level2_ar.js",
  "imagesDir": "images_level2_ar",
  "assets": {
    "models": {
      "playerBlaster": "images_level2_ar/models/player_blaster.glb",
      "shieldProjector": "images_level2_ar/models/shield_projector.glb"
    },
    "textures": {
      "hullMetalMap": "images_level2_ar/textures/hull_metal.webp",
      "hullMetalNormal": "images_level2_ar/textures/hull_metal_normal.webp",
      "hullMetalRoughness": "images_level2_ar/textures/hull_metal_roughness.webp",
      "trenchWallMap": "images_level2_ar/textures/trench_wall.webp",
      "trenchWallNormal": "images_level2_ar/textures/trench_wall_normal.webp",
      "trenchWallRoughness": "images_level2_ar/textures/trench_wall_roughness.webp",
      "trenchFloorMap": "images_level2_ar/textures/trench_floor.webp",
      "trenchFloorNormal": "images_level2_ar/textures/trench_floor_normal.webp",
      "trenchFloorRoughness": "images_level2_ar/textures/trench_floor_roughness.webp"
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
    "fogColor": 1116710,
    "cyanNeon": 2946559,
    "magentaNeon": 12865023,
    "amberNeon": 16747546,
    "wormholeLight": 12865023,
    "wormholeRingPrimary": 12865023,
    "wormholeRingSecondary": 16747546
  },
  "enemies": {
    "regular": [
      "rail_striders",
      "aegis_weavers"
    ],
    "boss": "sector_boss"
  }
};

export default LEVEL_CONFIG;
