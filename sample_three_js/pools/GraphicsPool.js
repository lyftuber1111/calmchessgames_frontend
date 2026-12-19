import * as THREE from 'three';
import { BasePool } from './BasePool.js';

export class GraphicsPool extends BasePool {
  constructor(scene, initialSize = 30) {
    super(scene, (index) => GraphicsPool.buildGraphic(index), initialSize, 75);
  }

  static buildGraphic(index) {
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.5, 0.5, 0.5),
      new THREE.MeshStandardMaterial({ color: 0x4ecdc4 })
    );
    mesh.name = `PooledGraphic_${index}`;
    mesh.userData.velocity = new THREE.Vector3();

    mesh.onSpawn = (config) => {
      if (config.velocity) mesh.userData.velocity.copy(config.velocity);
      if (config.color) mesh.material.color.setHex(config.color);
    };

    mesh.updatePhysics = (dt) => {
      mesh.position.addScaledVector(mesh.userData.velocity, dt);
    };

    return mesh;
  }
}
