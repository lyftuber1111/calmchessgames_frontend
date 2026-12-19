import * as THREE from 'three';

const _box = new THREE.Box3();

export class BasePool {
  constructor(scene, createItemFn, initialSize = 20, maxCullDistance = 60) {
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
    item.visible = false;
    item.userData.active = false;
    item.userData.destroyed = false;
    item.userData.physicsEnabled = false;
    item.userData.movementEnabled = false;
    item.userData.cullOnFovExit = false;
    if (item.userData.velocity) item.userData.velocity.set(0, 0, 0);
  }

  acquire(position, quaternion = null, config = {}) {
    let item = this.pool.find((obj) => !obj.userData.active);

    if (!item) {
      item = this.createItemFn(this.pool.length);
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
    item.userData.spawnGraceTimer = config.spawnGrace ?? 0.5;

    if (item.onSpawn) item.onSpawn(config);
    return item;
  }

  release(item) {
    if (!item.userData.active) return;
    if (item.onDespawn) item.onDespawn();
    this._park(item);
  }

  releaseAll() {
    for (const item of this.pool) {
      this.release(item);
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

      const distSq = item.position.distanceToSquared(cameraPos);
      if (distSq > this.maxCullDistanceSq) {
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
    for (const item of this.pool) {
      this.scene.remove(item);
    }
    this.pool.length = 0;
  }
}
