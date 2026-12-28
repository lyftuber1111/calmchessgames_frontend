// Level configuration for level3 on vr
export const LEVEL_CONFIG = {
  "levelNumber": 3,
  "levelName": "level3",
  "title": "LEVEL 3 // SINGULARITY CORE",
  "deviceType": "vr",
  "poolFile": "pools/pool_level3_vr.js",
  "imagesDir": "images_level3_vr",
  "assets": {
    "models": {
      "playerBlaster": "images_level3_vr/models/player_blaster.glb",
      "shieldProjector": "images_level3_vr/models/shield_projector.glb"
    },
    "textures": {
      "hullMetalMap": "images_level3_vr/textures/hull_metal.webp",
      "hullMetalNormal": "images_level3_vr/textures/hull_metal_normal.webp",
      "hullMetalRoughness": "images_level3_vr/textures/hull_metal_roughness.webp",
      "trenchWallMap": "images_level3_vr/textures/trench_wall.webp",
      "trenchWallNormal": "images_level3_vr/textures/trench_wall_normal.webp",
      "trenchWallRoughness": "images_level3_vr/textures/trench_wall_roughness.webp",
      "trenchFloorMap": "images_level3_vr/textures/trench_floor.webp",
      "trenchFloorNormal": "images_level3_vr/textures/trench_floor_normal.webp",
      "trenchFloorRoughness": "images_level3_vr/textures/trench_floor_roughness.webp"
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
