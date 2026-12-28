// Level configuration for level1 on mobile
export const LEVEL_CONFIG = {
  "levelNumber": 1,
  "levelName": "level1",
  "title": "LEVEL 1 // ORBITAL BREACH",
  "deviceType": "mobile",
  "poolFile": "pools/pool_level1_mobile.js",
  "imagesDir": "images_level1_mobile",
  "assets": {
    "models": {
      "playerBlaster": "images_level1_mobile/models/player_blaster.glb",
      "shieldProjector": "images_level1_mobile/models/shield_projector.glb"
    },
    "textures": {
      "hullMetalMap": "images_level1_mobile/textures/hull_metal.webp",
      "hullMetalNormal": "images_level1_mobile/textures/hull_metal_normal.webp",
      "hullMetalRoughness": "images_level1_mobile/textures/hull_metal_roughness.webp",
      "trenchWallMap": "images_level1_mobile/textures/trench_wall.webp",
      "trenchWallNormal": "images_level1_mobile/textures/trench_wall_normal.webp",
      "trenchWallRoughness": "images_level1_mobile/textures/trench_wall_roughness.webp",
      "trenchFloorMap": "images_level1_mobile/textures/trench_floor.webp",
      "trenchFloorNormal": "images_level1_mobile/textures/trench_floor_normal.webp",
      "trenchFloorRoughness": "images_level1_mobile/textures/trench_floor_roughness.webp"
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
    "tiltVerticalMaxSpeed": 16.0,
    "tiltVerticalResponseRate": 12.0,
    "tiltVerticalDeadzoneDeg": 3.5,
    "tiltVerticalFullAngleDeg": 15.0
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
