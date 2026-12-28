// Level configuration for level2 on vr
export const LEVEL_CONFIG = {
  "levelNumber": 2,
  "levelName": "level2",
  "title": "LEVEL 2 // PLASMA CONDUIT",
  "deviceType": "vr",
  "poolFile": "pools/pool_level2_vr.js",
  "imagesDir": "images_level2_vr",
  "assets": {
    "models": {
      "playerBlaster": "images_level2_vr/models/player_blaster.glb",
      "shieldProjector": "images_level2_vr/models/shield_projector.glb"
    },
    "textures": {
      "hullMetalMap": "images_level2_vr/textures/hull_metal.webp",
      "hullMetalNormal": "images_level2_vr/textures/hull_metal_normal.webp",
      "hullMetalRoughness": "images_level2_vr/textures/hull_metal_roughness.webp",
      "trenchWallMap": "images_level2_vr/textures/trench_wall.webp",
      "trenchWallNormal": "images_level2_vr/textures/trench_wall_normal.webp",
      "trenchWallRoughness": "images_level2_vr/textures/trench_wall_roughness.webp",
      "trenchFloorMap": "images_level2_vr/textures/trench_floor.webp",
      "trenchFloorNormal": "images_level2_vr/textures/trench_floor_normal.webp",
      "trenchFloorRoughness": "images_level2_vr/textures/trench_floor_roughness.webp"
    }
  },
  "deviceTweaks": {
    "fov": 90,
    "maxPixelRatio": 1.75,
    "bloomStrength": 0.3,
    "bloomRadius": 0.32,
    "bloomThreshold": 0.88,
    "trenchSpeedScale": 0.88,
    "enemySpeedScale": 0.9,
    "aimAssistScale": 1.15,
    "particleScale": 0.85,
    "activeSegmentCount": 9,
    "segmentPoolPerType": 3,
    "laserArrayPoolPerPattern": 2,
    "fogDensity": 0.0048,
    "shadowMapSize": 1024,
    "textureSize": 1024,
    "textureQuality": 86,
    "xrMode": "immersive-vr",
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
