// Level configuration for level2 on mobile
export const LEVEL_CONFIG = {
  "levelNumber": 2,
  "levelName": "level2",
  "title": "LEVEL 2 // PLASMA CONDUIT",
  "deviceType": "mobile",
  "poolFile": "pools/pool_level2_mobile.js",
  "imagesDir": "images_level2_mobile",
  "assets": {
    "models": {
      "playerBlaster": "images_level2_mobile/models/player_blaster.glb",
      "shieldProjector": "images_level2_mobile/models/shield_projector.glb"
    },
    "textures": {
      "hullMetalMap": "images_level2_mobile/textures/hull_metal.webp",
      "hullMetalNormal": "images_level2_mobile/textures/hull_metal_normal.webp",
      "hullMetalRoughness": "images_level2_mobile/textures/hull_metal_roughness.webp",
      "trenchWallMap": "images_level2_mobile/textures/trench_wall.webp",
      "trenchWallNormal": "images_level2_mobile/textures/trench_wall_normal.webp",
      "trenchWallRoughness": "images_level2_mobile/textures/trench_wall_roughness.webp",
      "trenchFloorMap": "images_level2_mobile/textures/trench_floor.webp",
      "trenchFloorNormal": "images_level2_mobile/textures/trench_floor_normal.webp",
      "trenchFloorRoughness": "images_level2_mobile/textures/trench_floor_roughness.webp"
    }
  },
  "deviceTweaks": {
    "fov": 72,
    "maxPixelRatio": 1.0,
    "bloomStrength": 0.0,
    "bloomRadius": 0.0,
    "bloomThreshold": 1.0,
    "trenchSpeedScale": 0.94,
    "enemySpeedScale": 0.92,
    "aimAssistScale": 1.25,
    "particleScale": 0.65,
    "activeSegmentCount": 6,
    "segmentPoolPerType": 3,
    "laserArrayPoolPerPattern": 2,
    "fogDensity": 0.0064,
    "shadowMapSize": 0,
    "textureSize": 512,
    "textureQuality": 84,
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
    "tiltVerticalMaxSpeed": 17.5,
    "tiltVerticalResponseRate": 12.5,
    "tiltVerticalDeadzoneDeg": 3.5,
    "tiltVerticalFullAngleDeg": 15.0
  }
};

export default LEVEL_CONFIG;
