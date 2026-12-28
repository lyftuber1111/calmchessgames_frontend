// Level configuration for level1 on vr
export const LEVEL_CONFIG = {
  "levelNumber": 1,
  "levelName": "level1",
  "title": "LEVEL 1 // ORBITAL BREACH",
  "deviceType": "vr",
  "poolFile": "pools/pool_level1_vr.js",
  "imagesDir": "images_level1_vr",
  "assets": {
    "models": {
      "playerBlaster": "images_level1_vr/models/player_blaster.glb",
      "shieldProjector": "images_level1_vr/models/shield_projector.glb"
    },
    "textures": {
      "hullMetalMap": "images_level1_vr/textures/hull_metal.webp",
      "hullMetalNormal": "images_level1_vr/textures/hull_metal_normal.webp",
      "hullMetalRoughness": "images_level1_vr/textures/hull_metal_roughness.webp",
      "trenchWallMap": "images_level1_vr/textures/trench_wall.webp",
      "trenchWallNormal": "images_level1_vr/textures/trench_wall_normal.webp",
      "trenchWallRoughness": "images_level1_vr/textures/trench_wall_roughness.webp",
      "trenchFloorMap": "images_level1_vr/textures/trench_floor.webp",
      "trenchFloorNormal": "images_level1_vr/textures/trench_floor_normal.webp",
      "trenchFloorRoughness": "images_level1_vr/textures/trench_floor_roughness.webp"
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
