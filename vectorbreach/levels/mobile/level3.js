// Level configuration for level3 on mobile
export const LEVEL_CONFIG = {
  "levelNumber": 3,
  "levelName": "level3",
  "title": "LEVEL 3 // SINGULARITY CORE",
  "deviceType": "mobile",
  "poolFile": "pools/pool_level3_mobile.js",
  "imagesDir": "images_level3_mobile",
  "assets": {
    "models": {
      "playerBlaster": "images_level3_mobile/models/player_blaster.glb",
      "shieldProjector": "images_level3_mobile/models/shield_projector.glb"
    },
    "textures": {
      "hullMetalMap": "images_level3_mobile/textures/hull_metal.webp",
      "hullMetalNormal": "images_level3_mobile/textures/hull_metal_normal.webp",
      "hullMetalRoughness": "images_level3_mobile/textures/hull_metal_roughness.webp",
      "trenchWallMap": "images_level3_mobile/textures/trench_wall.webp",
      "trenchWallNormal": "images_level3_mobile/textures/trench_wall_normal.webp",
      "trenchWallRoughness": "images_level3_mobile/textures/trench_wall_roughness.webp",
      "trenchFloorMap": "images_level3_mobile/textures/trench_floor.webp",
      "trenchFloorNormal": "images_level3_mobile/textures/trench_floor_normal.webp",
      "trenchFloorRoughness": "images_level3_mobile/textures/trench_floor_roughness.webp"
    }
  },
  "deviceTweaks": {
    "fov": 72,
    "maxPixelRatio": 1.5,
    "bloomStrength": 0.28,
    "bloomRadius": 0.3,
    "bloomThreshold": 0.9,
    "trenchSpeedScale": 0.94,
    "enemySpeedScale": 0.92,
    "aimAssistScale": 1.25,
    "particleScale": 0.72,
    "activeSegmentCount": 8,
    "segmentPoolPerType": 3,
    "laserArrayPoolPerPattern": 2,
    "fogDensity": 0.0058,
    "shadowMapSize": 512,
    "textureSize": 512,
    "textureQuality": 84,
    "xrMode": "none",
    "passthroughAlpha": false
  },
  "mobileFullscreen": {
    "enabled": true,
    "autoFullscreenOnSplash": true,
    "autoFullscreenOnLaunch": true,
    "exitOnXButton": true,
    "xButtonReturnUrl": "https://calmchessgames.com",
    "swipeLeftTogglesFullscreen": true
  },
  "mobileControls": {
    "tapLowerLeftPadTriggersParry": true,
    "tapOutsidePadsTriggersEmp": true,
    "tiltLeftRightMovesPlayer": true,
    "tiltUpDownMovesPlayer": true,
    "tiltVerticalMaxSpeed": 19.0,
    "tiltVerticalResponseRate": 13.0,
    "tiltVerticalDeadzoneDeg": 3.5,
    "tiltVerticalFullAngleDeg": 15.0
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
