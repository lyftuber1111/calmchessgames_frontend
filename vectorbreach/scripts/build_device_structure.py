#!/usr/bin/env python3
"""
Generates the per-device, per-level folder structure for Vector Breach:
- levels/<device>/level<1-3>.js
- pools/pool_level<1-3>_<device>.js
- images_level<1-3>_<device>/ (models, WebP PBR textures, procedural characters/environment/projectiles manifests)
"""

import json
import os
import shutil
from pathlib import Path
from PIL import Image

ROOT = Path("/workspace")
SRC_MODELS = ROOT / "assets" / "models"
SRC_TEXTURES = ROOT / "assets" / "textures"

DEVICES = ["desktop", "mobile", "vr", "ar"]
LEVELS = [1, 2, 3]

DEVICE_TWEAKS = {
    "desktop": {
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
        "passthroughAlpha": False,
    },
    "mobile": {
        "fov": 72,
        "maxPixelRatio": 1.5,
        "bloomStrength": 0.28,
        "bloomRadius": 0.30,
        "bloomThreshold": 0.90,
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
        "passthroughAlpha": False,
    },
    "vr": {
        "fov": 90,
        "maxPixelRatio": 1.75,
        "bloomStrength": 0.30,
        "bloomRadius": 0.32,
        "bloomThreshold": 0.88,
        "trenchSpeedScale": 0.88,
        "enemySpeedScale": 0.90,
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
        "passthroughAlpha": False,
    },
    "ar": {
        "fov": 76,
        "maxPixelRatio": 1.5,
        "bloomStrength": 0.24,
        "bloomRadius": 0.28,
        "bloomThreshold": 0.92,
        "trenchSpeedScale": 0.86,
        "enemySpeedScale": 0.88,
        "aimAssistScale": 1.20,
        "particleScale": 0.75,
        "activeSegmentCount": 7,
        "segmentPoolPerType": 3,
        "laserArrayPoolPerPattern": 2,
        "fogDensity": 0.0042,
        "shadowMapSize": 512,
        "textureSize": 512,
        "textureQuality": 84,
        "xrMode": "immersive-ar",
        "passthroughAlpha": True,
    },
}

LEVEL_SPECS = {
    1: {
        "name": "level1",
        "title": "LEVEL 1 // ORBITAL BREACH",
        "regularEnemies": ["sentinel", "torpedo", "stealth", "interceptor"],
        "boss": "sector_boss",
        "models": [
            "player_blaster.glb",
            "shield_projector.glb",
            "sentinel_drone.glb",
            "energy_torpedo.glb",
            "stealth_fighter.glb",
        ],
        "characterCounts": {
            "sentinel": 12,
            "torpedo": 10,
            "stealth": 8,
            "interceptor": 6,
            "sector_boss": 2,
        },
        "atmosphere": {
            "fogColor": 0x090C22,
            "cyanNeon": 0x00F0FF,
            "magentaNeon": 0xFF1E8A,
            "amberNeon": 0xFFB703,
            "wormholeLight": 0x9D4EDD,
            "wormholeRingPrimary": 0x00F0FF,
            "wormholeRingSecondary": 0xFF1E8A,
        },
        "projectilePalette": {
            "playerBolt": 0x00F0FF,
            "parryBolt": 0x00F5FF,
            "enemyBolt": 0xFF1EFF,
            "enemyRingOuter": 0xFF1EFF,
            "enemyRingInner": 0xFFD0FF,
        },
    },
    2: {
        "name": "level2",
        "title": "LEVEL 2 // PLASMA CONDUIT",
        "regularEnemies": ["rail_striders", "aegis_weavers"],
        "boss": "sector_boss",
        "models": [
            "player_blaster.glb",
            "shield_projector.glb",
        ],
        "characterCounts": {
            "rail_striders": 10,
            "aegis_weavers": 8,
            "sector_boss": 2,
        },
        "atmosphere": {
            "fogColor": 0x110A26,
            "cyanNeon": 0x2CF5FF,
            "magentaNeon": 0xC44DFF,
            "amberNeon": 0xFF8C1A,
            "wormholeLight": 0xC44DFF,
            "wormholeRingPrimary": 0xC44DFF,
            "wormholeRingSecondary": 0xFF8C1A,
        },
        "projectilePalette": {
            "playerBolt": 0x2CF5FF,
            "parryBolt": 0x00F5FF,
            "enemyBolt": 0xD946EF,
            "enemyRingOuter": 0xC44DFF,
            "enemyRingInner": 0xF5D0FE,
        },
    },
    3: {
        "name": "level3",
        "title": "LEVEL 3 // SINGULARITY CORE",
        "regularEnemies": ["splitter_swarms", "null_siphons"],
        "boss": "sector_boss",
        "models": [
            "player_blaster.glb",
            "shield_projector.glb",
        ],
        "characterCounts": {
            "splitter_swarms": 12,
            "null_siphons": 8,
            "sector_boss": 2,
        },
        "atmosphere": {
            "fogColor": 0x18091C,
            "cyanNeon": 0x00FFD5,
            "magentaNeon": 0xFF2A6D,
            "amberNeon": 0xFF9E1B,
            "wormholeLight": 0xFF2A6D,
            "wormholeRingPrimary": 0xFF2A6D,
            "wormholeRingSecondary": 0x00FFD5,
        },
        "projectilePalette": {
            "playerBolt": 0x00FFD5,
            "parryBolt": 0x54F6FF,
            "enemyBolt": 0xFF2A6D,
            "enemyRingOuter": 0xFF2A6D,
            "enemyRingInner": 0xFFC2D4,
        },
    },
}

TEXTURE_NAMES = [
    "hull_metal",
    "hull_metal_normal",
    "hull_metal_roughness",
    "trench_floor",
    "trench_floor_normal",
    "trench_floor_roughness",
    "trench_wall",
    "trench_wall_normal",
    "trench_wall_roughness",
]


def scale_pool_counts(base_counts, particle_scale, device):
    factor = 0.8 if device in ("mobile", "ar") else 1.0
    return {
        "playerBolt": max(16, int(round(28 * factor))),
        "parryBolt": max(8, int(round(12 * factor))),
        "enemyBolt": max(20, int(round(36 * factor))),
        "enemyRing": max(10, int(round(16 * factor))),
        "parryTimingRing": max(14, int(round(24 * factor))),
        "superCyanBeam": max(4, int(round(8 * factor))),
        "particle": max(72, int(round(160 * particle_scale))),
        "hexParticle": max(40, int(round(72 * particle_scale))),
        "empWave": 3,
    }


def prepare_textures_cache():
    """Load and resize source PNGs once in memory."""
    cache = {}
    for size in (1024, 512):
        cache[size] = {}
        for name in TEXTURE_NAMES:
            src = SRC_TEXTURES / f"{name}.png"
            im = Image.open(src).convert("RGB")
            if im.size != (size, size):
                im = im.resize((size, size), Image.Resampling.LANCZOS)
            cache[size][name] = im
    return cache


def write_images_folder(level_num, device, tex_cache):
    spec = LEVEL_SPECS[level_num]
    tweaks = DEVICE_TWEAKS[device]
    level_name = spec["name"]
    folder_name = f"images_{level_name}_{device}"
    base_dir = ROOT / folder_name
    models_dir = base_dir / "models"
    textures_dir = base_dir / "textures"
    models_dir.mkdir(parents=True, exist_ok=True)
    textures_dir.mkdir(parents=True, exist_ok=True)

    # Copy .glb models
    for model_file in spec["models"]:
        shutil.copy2(SRC_MODELS / model_file, models_dir / model_file)

    # Save device-sized WebP textures
    t_size = tweaks["textureSize"]
    t_qual = tweaks["textureQuality"]
    for name in TEXTURE_NAMES:
        im = tex_cache[t_size][name]
        im.save(textures_dir / f"{name}.webp", format="WEBP", quality=t_qual, method=4)

    # Write procedural asset descriptors inside images_level<N>_<device>/
    (base_dir / "characters.js").write_text(
        f"""// Procedural character definitions & GLB references for {level_name} ({device})
export const LEVEL_NAME = {json.dumps(level_name)};
export const DEVICE_TYPE = {json.dumps(device)};
export const IMAGES_DIR = {json.dumps(folder_name)};

export const CHARACTER_KINDS = {{
  regular: {json.dumps(spec["regularEnemies"])},
  boss: {json.dumps(spec["boss"])},
}};

export const CHARACTER_MODEL_PATHS = {{
  playerBlaster: '{folder_name}/models/player_blaster.glb',
  shieldProjector: '{folder_name}/models/shield_projector.glb',
}};
""",
        encoding="utf-8",
    )

    (base_dir / "environment.js").write_text(
        f"""// Procedural environment texture & theme references for {level_name} ({device})
export const LEVEL_NAME = {json.dumps(level_name)};
export const DEVICE_TYPE = {json.dumps(device)};
export const IMAGES_DIR = {json.dumps(folder_name)};

export const ENVIRONMENT_TEXTURES = {{
  hullMetalMap: '{folder_name}/textures/hull_metal.webp',
  hullMetalNormal: '{folder_name}/textures/hull_metal_normal.webp',
  hullMetalRoughness: '{folder_name}/textures/hull_metal_roughness.webp',
  trenchWallMap: '{folder_name}/textures/trench_wall.webp',
  trenchWallNormal: '{folder_name}/textures/trench_wall_normal.webp',
  trenchWallRoughness: '{folder_name}/textures/trench_wall_roughness.webp',
  trenchFloorMap: '{folder_name}/textures/trench_floor.webp',
  trenchFloorNormal: '{folder_name}/textures/trench_floor_normal.webp',
  trenchFloorRoughness: '{folder_name}/textures/trench_floor_roughness.webp',
}};

export const ENVIRONMENT_ATMOSPHERE = {json.dumps(spec["atmosphere"], indent=2)};
""",
        encoding="utf-8",
    )

    (base_dir / "projectiles.js").write_text(
        f"""// Procedural projectile palette & sizing for {level_name} ({device})
export const LEVEL_NAME = {json.dumps(level_name)};
export const DEVICE_TYPE = {json.dumps(device)};
export const IMAGES_DIR = {json.dumps(folder_name)};

export const PROJECTILE_PALETTE = {json.dumps(spec["projectilePalette"], indent=2)};
""",
        encoding="utf-8",
    )

    (base_dir / "manifest.js").write_text(
        f"""import {{ CHARACTER_KINDS, CHARACTER_MODEL_PATHS }} from './characters.js';
import {{ ENVIRONMENT_ATMOSPHERE, ENVIRONMENT_TEXTURES }} from './environment.js';
import {{ PROJECTILE_PALETTE }} from './projectiles.js';

export const IMAGES_MANIFEST = {{
  levelNumber: {level_num},
  levelName: {json.dumps(level_name)},
  deviceType: {json.dumps(device)},
  imagesDir: {json.dumps(folder_name)},
  models: CHARACTER_MODEL_PATHS,
  textures: ENVIRONMENT_TEXTURES,
  characterKinds: CHARACTER_KINDS,
  atmosphere: ENVIRONMENT_ATMOSPHERE,
  projectilePalette: PROJECTILE_PALETTE,
}};

export default IMAGES_MANIFEST;
""",
        encoding="utf-8",
    )


def write_pool_file(level_num, device):
    spec = LEVEL_SPECS[level_num]
    tweaks = DEVICE_TWEAKS[device]
    level_name = spec["name"]
    images_dir = f"images_{level_name}_{device}"
    pool_filename = f"pool_{level_name}_{device}.js"
    pool_rel_path = f"pools/{pool_filename}"

    proj_counts = scale_pool_counts(spec["characterCounts"], tweaks["particleScale"], device)
    pool_config = {
        "levelNumber": level_num,
        "levelName": level_name,
        "deviceType": device,
        "poolFile": pool_rel_path,
        "imagesDir": images_dir,
        "enemySpeedScale": tweaks["enemySpeedScale"],
        "characterCounts": spec["characterCounts"],
        "projectileCounts": proj_counts,
        "environmentCounts": {
            "activeSegmentCount": tweaks["activeSegmentCount"],
            "segmentPoolPerType": tweaks["segmentPoolPerType"],
            "laserArrayPoolPerPattern": tweaks["laserArrayPoolPerPattern"],
        },
        "projectilePalette": spec["projectilePalette"],
    }

    pools_dir = ROOT / "pools"
    pools_dir.mkdir(parents=True, exist_ok=True)
    (pools_dir / pool_filename).write_text(
        f"""import {{ LevelPoolManager, POOL_PARK_Y, setEnemyOpacity }} from './pool_base.js';

export {{ POOL_PARK_Y, setEnemyOpacity }};

export const POOL_CONFIG = {json.dumps(pool_config, indent=2)};

export function createLevelPool(scene, assets, options = {{}}) {{
  return new LevelPoolManager(scene, assets, POOL_CONFIG, options);
}}

export default createLevelPool;
""",
        encoding="utf-8",
    )


def write_level_file(level_num, device):
    spec = LEVEL_SPECS[level_num]
    tweaks = DEVICE_TWEAKS[device]
    level_name = spec["name"]
    images_dir = f"images_{level_name}_{device}"
    pool_file = f"pools/pool_{level_name}_{device}.js"

    level_config = {
        "levelNumber": level_num,
        "levelName": level_name,
        "title": spec["title"],
        "deviceType": device,
        "poolFile": pool_file,
        "imagesDir": images_dir,
        "assets": {
            "models": {
                "playerBlaster": f"{images_dir}/models/player_blaster.glb",
                "shieldProjector": f"{images_dir}/models/shield_projector.glb",
            },
            "textures": {
                "hullMetalMap": f"{images_dir}/textures/hull_metal.webp",
                "hullMetalNormal": f"{images_dir}/textures/hull_metal_normal.webp",
                "hullMetalRoughness": f"{images_dir}/textures/hull_metal_roughness.webp",
                "trenchWallMap": f"{images_dir}/textures/trench_wall.webp",
                "trenchWallNormal": f"{images_dir}/textures/trench_wall_normal.webp",
                "trenchWallRoughness": f"{images_dir}/textures/trench_wall_roughness.webp",
                "trenchFloorMap": f"{images_dir}/textures/trench_floor.webp",
                "trenchFloorNormal": f"{images_dir}/textures/trench_floor_normal.webp",
                "trenchFloorRoughness": f"{images_dir}/textures/trench_floor_roughness.webp",
            },
        },
        "deviceTweaks": tweaks,
        "atmosphere": spec["atmosphere"],
        "enemies": {
            "regular": spec["regularEnemies"],
            "boss": spec["boss"],
        },
    }
    if device == "mobile":
        level_config["mobileFullscreen"] = {
            "enabled": True,
            "autoFullscreenOnSplash": True,
            "autoFullscreenOnLaunch": True,
            "exitOnXButton": True,
            "xButtonReturnUrl": "https://calmchessgames.com",
            "swipeLeftTogglesFullscreen": True,
        }
        vertical_tilt_by_level = {
            1: {"tiltVerticalMaxSpeed": 16.0, "tiltVerticalResponseRate": 12.0},
            2: {"tiltVerticalMaxSpeed": 17.5, "tiltVerticalResponseRate": 12.5},
            3: {"tiltVerticalMaxSpeed": 19.0, "tiltVerticalResponseRate": 13.0},
        }
        v_cfg = vertical_tilt_by_level.get(level_num, vertical_tilt_by_level[1])
        level_config["mobileControls"] = {
            "tapLowerLeftPadTriggersParry": True,
            "tapOutsidePadsTriggersEmp": True,
            "tiltLeftRightMovesPlayer": True,
            "tiltUpDownMovesPlayer": True,
            "tiltVerticalMaxSpeed": v_cfg["tiltVerticalMaxSpeed"],
            "tiltVerticalResponseRate": v_cfg["tiltVerticalResponseRate"],
            "tiltVerticalDeadzoneDeg": 3.5,
            "tiltVerticalFullAngleDeg": 15.0,
        }

    level_dir = ROOT / "levels" / device
    level_dir.mkdir(parents=True, exist_ok=True)
    (level_dir / f"{level_name}.js").write_text(
        f"""// Level configuration for {level_name} on {device}
export const LEVEL_CONFIG = {json.dumps(level_config, indent=2)};

export default LEVEL_CONFIG;
""",
        encoding="utf-8",
    )


def main():
    tex_cache = prepare_textures_cache()
    for device in DEVICES:
        for level_num in LEVELS:
            write_images_folder(level_num, device, tex_cache)
            write_pool_file(level_num, device)
            write_level_file(level_num, device)
    print("Generated levels/, pools/, and images_level<1-3>_<device>/ folders successfully.")


if __name__ == "__main__":
    main()
