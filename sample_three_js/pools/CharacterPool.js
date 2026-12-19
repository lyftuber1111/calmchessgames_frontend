import * as THREE from 'three';
import { BasePool } from './BasePool.js';

export class CharacterPool extends BasePool {
  constructor(scene, initialSize = 15) {
    super(scene, (index) => CharacterPool.buildCharacter(index), initialSize, 50);
  }

  static buildCharacter(index) {
    const group = new THREE.Group();
    group.name = `PooledCharacter_${index}`;

    const body = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.3, 1.0, 4, 8),
      new THREE.MeshStandardMaterial({ color: 0xff6b6b })
    );
    body.position.y = 0.8;
    group.add(body);

    group.userData.velocity = new THREE.Vector3();
    group.userData.health = 100;

    group.onSpawn = (config) => {
      group.userData.health = config.health ?? 100;
      if (config.velocity) group.userData.velocity.copy(config.velocity);
    };

    group.updateMovement = (dt, elapsed) => {
      group.position.addScaledVector(group.userData.velocity, dt);
      body.position.y = 0.8 + Math.sin(elapsed * 6) * 0.05;
    };

    return group;
  }
}
