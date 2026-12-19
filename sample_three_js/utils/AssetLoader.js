import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';

export class AssetLoader {
  constructor() {
    this.cache = new Map();

    this.dracoLoader = new DRACOLoader();
    this.dracoLoader.setDecoderPath(
      'https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/libs/draco/gltf/'
    );

    this.gltfLoader = new GLTFLoader();
    this.gltfLoader.setDRACOLoader(this.dracoLoader);
  }

  async loadModel(url, hasSkeleton = false) {
    if (!this.cache.has(url)) {
      const gltf = await this.gltfLoader.loadAsync(url);
      this.cache.set(url, {
        scene: gltf.scene,
        animations: gltf.animations || []
      });
    }

    const cached = this.cache.get(url);
    const clonedScene = hasSkeleton
      ? SkeletonUtils.clone(cached.scene)
      : cached.scene.clone();

    return {
      scene: clonedScene,
      animations: cached.animations
    };
  }

  dispose() {
    this.cache.clear();
    this.dracoLoader.dispose();
  }
}

