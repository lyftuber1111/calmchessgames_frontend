import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export interface GameAssets {
  playerBlaster: THREE.Group;
  shieldProjector: THREE.Group;
  hullMetalMap: THREE.Texture;
  hullMetalNormal: THREE.Texture;
  hullMetalRoughness: THREE.Texture;
  trenchWallMap: THREE.Texture;
  trenchWallNormal: THREE.Texture;
  trenchWallRoughness: THREE.Texture;
  trenchFloorMap: THREE.Texture;
  trenchFloorNormal: THREE.Texture;
  trenchFloorRoughness: THREE.Texture;
}

function configureTexture(
  tex: THREE.Texture,
  repeatX: number,
  repeatY: number,
  isColor: boolean,
  anisotropy = 4
): THREE.Texture {
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

function normalizeModel(root: THREE.Group, targetMaxDim: number, enableShadows = true): THREE.Group {
  const box = new THREE.Box3().setFromObject(root);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  const maxDim = Math.max(size.x, size.y, size.z, 0.001);
  const scale = targetMaxDim / maxDim;

  const wrapper = new THREE.Group();
  root.position.sub(center);
  root.scale.setScalar(scale);
  root.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      const m = obj as THREE.Mesh;
      m.castShadow = enableShadows;
      m.receiveShadow = enableShadows;
    }
  });
  wrapper.add(root);
  return wrapper;
}

import type { LevelConfig } from './types';

export async function loadGameAssets(levelConfig?: LevelConfig): Promise<GameAssets> {
  const gltfLoader = new GLTFLoader();
  const texLoader = new THREE.TextureLoader();

  const models = levelConfig?.assets?.models;
  const textures = levelConfig?.assets?.textures;
  const isMobileLike = levelConfig?.deviceType === 'mobile' || levelConfig?.deviceType === 'ar';
  const aniso = isMobileLike ? 1 : 4;
  const shadows = !isMobileLike;

  const [
    blasterGltf,
    shieldGltf,
    hullMap,
    hullNormal,
    hullRough,
    wallMap,
    wallNormal,
    wallRough,
    floorMap,
    floorNormal,
    floorRough,
  ] = await Promise.all([
    gltfLoader.loadAsync(models?.playerBlaster ?? 'images_level1_desktop/models/player_blaster.glb'),
    gltfLoader.loadAsync(models?.shieldProjector ?? 'images_level1_desktop/models/shield_projector.glb'),
    texLoader.loadAsync(textures?.hullMetalMap ?? 'images_level1_desktop/textures/hull_metal.webp'),
    texLoader.loadAsync(textures?.hullMetalNormal ?? 'images_level1_desktop/textures/hull_metal_normal.webp'),
    texLoader.loadAsync(textures?.hullMetalRoughness ?? 'images_level1_desktop/textures/hull_metal_roughness.webp'),
    texLoader.loadAsync(textures?.trenchWallMap ?? 'images_level1_desktop/textures/trench_wall.webp'),
    texLoader.loadAsync(textures?.trenchWallNormal ?? 'images_level1_desktop/textures/trench_wall_normal.webp'),
    texLoader.loadAsync(textures?.trenchWallRoughness ?? 'images_level1_desktop/textures/trench_wall_roughness.webp'),
    texLoader.loadAsync(textures?.trenchFloorMap ?? 'images_level1_desktop/textures/trench_floor.webp'),
    texLoader.loadAsync(textures?.trenchFloorNormal ?? 'images_level1_desktop/textures/trench_floor_normal.webp'),
    texLoader.loadAsync(textures?.trenchFloorRoughness ?? 'images_level1_desktop/textures/trench_floor_roughness.webp'),
  ]);

  return {
    playerBlaster: normalizeModel(blasterGltf.scene, 0.85, shadows),
    shieldProjector: normalizeModel(shieldGltf.scene, 0.56, shadows),
    hullMetalMap: configureTexture(hullMap, 2, 2, true, aniso),
    hullMetalNormal: configureTexture(hullNormal, 2, 2, false, aniso),
    hullMetalRoughness: configureTexture(hullRough, 2, 2, false, aniso),
    trenchWallMap: configureTexture(wallMap, 1, 1, true, aniso),
    trenchWallNormal: configureTexture(wallNormal, 1, 1, false, aniso),
    trenchWallRoughness: configureTexture(wallRough, 1, 1, false, aniso),
    trenchFloorMap: configureTexture(floorMap, 1, 1, true, aniso),
    trenchFloorNormal: configureTexture(floorNormal, 1, 1, false, aniso),
    trenchFloorRoughness: configureTexture(floorRough, 1, 1, false, aniso),
  };
}
