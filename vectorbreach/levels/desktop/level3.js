// Level configuration for level3 on desktop
export const LEVEL_CONFIG = {
  "levelNumber": 3,
  "levelName": "level3",
  "title": "LEVEL 3 // SINGULARITY CORE",
  "deviceType": "desktop",
  "poolFile": "pools/pool_level3_desktop.js",
  "imagesDir": "images_level3_desktop",
  "assets": {
    "models": {
      "playerBlaster": "images_level3_desktop/models/player_blaster.glb",
      "shieldProjector": "images_level3_desktop/models/shield_projector.glb"
    },
    "textures": {
      "hullMetalMap": "images_level3_desktop/textures/hull_metal.webp",
      "hullMetalNormal": "images_level3_desktop/textures/hull_metal_normal.webp",
      "hullMetalRoughness": "images_level3_desktop/textures/hull_metal_roughness.webp",
      "trenchWallMap": "images_level3_desktop/textures/trench_wall.webp",
      "trenchWallNormal": "images_level3_desktop/textures/trench_wall_normal.webp",
      "trenchWallRoughness": "images_level3_desktop/textures/trench_wall_roughness.webp",
      "trenchFloorMap": "images_level3_desktop/textures/trench_floor.webp",
      "trenchFloorNormal": "images_level3_desktop/textures/trench_floor_normal.webp",
      "trenchFloorRoughness": "images_level3_desktop/textures/trench_floor_roughness.webp"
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
