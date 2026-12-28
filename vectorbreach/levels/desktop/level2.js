// Level configuration for level2 on desktop
export const LEVEL_CONFIG = {
  "levelNumber": 2,
  "levelName": "level2",
  "title": "LEVEL 2 // PLASMA CONDUIT",
  "deviceType": "desktop",
  "poolFile": "pools/pool_level2_desktop.js",
  "imagesDir": "images_level2_desktop",
  "assets": {
    "models": {
      "playerBlaster": "images_level2_desktop/models/player_blaster.glb",
      "shieldProjector": "images_level2_desktop/models/shield_projector.glb"
    },
    "textures": {
      "hullMetalMap": "images_level2_desktop/textures/hull_metal.webp",
      "hullMetalNormal": "images_level2_desktop/textures/hull_metal_normal.webp",
      "hullMetalRoughness": "images_level2_desktop/textures/hull_metal_roughness.webp",
      "trenchWallMap": "images_level2_desktop/textures/trench_wall.webp",
      "trenchWallNormal": "images_level2_desktop/textures/trench_wall_normal.webp",
      "trenchWallRoughness": "images_level2_desktop/textures/trench_wall_roughness.webp",
      "trenchFloorMap": "images_level2_desktop/textures/trench_floor.webp",
      "trenchFloorNormal": "images_level2_desktop/textures/trench_floor_normal.webp",
      "trenchFloorRoughness": "images_level2_desktop/textures/trench_floor_roughness.webp"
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
