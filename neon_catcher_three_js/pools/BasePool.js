import * as THREE from 'three';

const _box = new THREE.Box3();

export class BasePool {
  constructor(scene, createItemFn, initialSize = 24, maxCullDistance = 50) {
    this.scene = scene;
    this.createItemFn = createItemFn;
    this.maxCullDistanceSq = maxCullDistance * maxCullDistance;
    this.pool = [];

    for (let i = 0; i < initialSize; i++) {
      const item = this.createItemFn(i);
      this._park(item);
      this.scene.add(item);
      this.pool.push(item);
    }
  }

  _park(item) {
    item.position.set(0, -10000, 0);
    item.scale.setScalar(1);
    item.visible = false;
    item.userData.active = false;
    item.userData.destroyed = false;
    item.userData.physicsEnabled = false;
    item.userData.movementEnabled = false;
    item.userData.cullOnFovExit = false;
    item.userData.spawnGraceTimer = 0;
    if (item.userData.velocity) item.userData.velocity.set(0, 0, 0);
  }

  acquire(position, quaternion = null, config = {}) {
    let item = null;
    for (let i = 0; i < this.pool.length; i++) {
      const candidate = this.pool[i];
      if (!candidate.userData.active && (!config.variant || candidate.userData.variant === config.variant)) {
        item = candidate;
        break;
      }
    }
    if (!item) {
      item = this.createItemFn(this.pool.length, config.variant);
      this.scene.add(item);
      this.pool.push(item);
    }

    item.position.copy(position);
    if (quaternion) item.quaternion.copy(quaternion);

    item.visible = true;
    item.userData.active = true;
    item.userData.destroyed = false;
    item.userData.physicsEnabled = config.physics ?? true;
    item.userData.movementEnabled = config.movement ?? true;
    item.userData.cullOnFovExit = config.cullOnFovExit ?? false;
    item.userData.spawnGraceTimer = config.spawnGrace ?? 0.6;

    if (item.onSpawn) item.onSpawn(config);
    return item;
  }

  release(item) {
    if (!item.userData.active) return;
    if (item.onDespawn) item.onDespawn();
    this._park(item);
  }

  releaseAll() {
    for (let i = 0; i < this.pool.length; i++) {
      this.release(this.pool[i]);
    }
  }

  update(deltaTime, elapsedTime, frustum, cameraPos) {
    for (let i = 0; i < this.pool.length; i++) {
      const item = this.pool[i];
      if (!item.userData.active) continue;

      if (item.userData.destroyed) {
        this.release(item);
        continue;
      }

      if (item.userData.movementEnabled && item.updateMovement) {
        item.updateMovement(deltaTime, elapsedTime);
      }
      if (item.userData.physicsEnabled && item.updatePhysics) {
        item.updatePhysics(deltaTime);
      }

      if (item.userData.spawnGraceTimer > 0) {
        item.userData.spawnGraceTimer -= deltaTime;
        continue;
      }

      if (item.position.distanceToSquared(cameraPos) > this.maxCullDistanceSq) {
        this.release(item);
        continue;
      }

      if (item.userData.cullOnFovExit) {
        _box.setFromObject(item);
        if (!frustum.intersectsBox(_box)) {
          this.release(item);
        }
      }
    }
  }

  dispose() {
    for (let i = 0; i < this.pool.length; i++) {
      this.scene.remove(this.pool[i]);
    }
    this.pool.length = 0;
  }
}
