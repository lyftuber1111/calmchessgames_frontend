import * as THREE from 'three';

const _toItem = new THREE.Vector3();
const _proj = new THREE.Vector3();
const _assistDir = new THREE.Vector3();

export class CatchThrowSystem {
  constructor(graphicsPool, characterPool, levelManager, audioPool) {
    this.graphicsPool = graphicsPool;
    this.characterPool = characterPool;
    this.levelManager = levelManager;
    this.audioPool = audioPool;
    this.heldMap = new Map();
    this.mineFlashTimer = 0;
  }

  isHolding(slotId) {
    const item = this.heldMap.get(slotId);
    return !!(item && item.userData.active && item.userData.state === 'held');
  }

  tryCatchByProximity(slotId, handPos, radius = 0.72) {
    if (this.isHolding(slotId)) return false;
    let best = null, bestDistSq = radius * radius;
    for (let i = 0; i < this.graphicsPool.pool.length; i++) {
      const item = this.graphicsPool.pool[i];
      if (!item.userData.active || item.userData.state !== 'incoming' || item.userData.variant === 'magneticMine') continue;
      const dSq = item.position.distanceToSquared(handPos);
      if (dSq < bestDistSq) { bestDistSq = dSq; best = item; }
    }
    if (!best) return false;
    this._lockHold(slotId, best);
    return true;
  }

  tryCatchByRay(slotId, rayOrigin, rayDir, maxDist = 7.5) {
    if (this.isHolding(slotId)) return false;
    let best = null, bestScore = Infinity;
    for (let i = 0; i < this.graphicsPool.pool.length; i++) {
      const item = this.graphicsPool.pool[i];
      if (!item.userData.active || item.userData.state !== 'incoming' || item.userData.variant === 'magneticMine') continue;
      _toItem.subVectors(item.position, rayOrigin);
      const along = _toItem.dot(rayDir);
      if (along < 0.3 || along > maxDist) continue;
      _proj.copy(rayDir).multiplyScalar(along);
      const grabR = 0.68 + along * 0.05;
      if (_toItem.sub(_proj).lengthSq() <= grabR * grabR && along < bestScore) { bestScore = along; best = item; }
    }
    if (!best) return false;
    this._lockHold(slotId, best);
    return true;
  }

  _lockHold(slotId, item) {
    item.userData.state = 'held';
    item.userData.cullOnFovExit = false;
    item.userData.velocity.set(0, 0, 0);
    this.heldMap.set(slotId, item);
    if (this.audioPool) this.audioPool.playCatchHum();
  }

  updateHoldPosition(slotId, targetPos) {
    const item = this.heldMap.get(slotId);
    if (item && item.userData.active && item.userData.state === 'held') item.position.lerp(targetPos, 0.45);
  }

  releaseThrow(slotId, velocity) {
    const item = this.heldMap.get(slotId);
    this.heldMap.delete(slotId);
    if (!item || !item.userData.active) return;
    const speed = Math.max(11.5, velocity.length());
    _assistDir.copy(velocity).normalize();
    const target = this._findAimAssistTarget(item.position, _assistDir);
    if (target) {
      _toItem.subVectors(target.position, item.position).normalize();
      _assistDir.lerp(_toItem, 0.55).normalize();
    }
    item.userData.state = 'thrown';
    item.userData.cullOnFovExit = true;
    item.userData.spawnGraceTimer = 0.4;
    item.userData.velocity.copy(_assistDir).multiplyScalar(speed);
    if (this.audioPool) this.audioPool.playThrowZip(speed);
  }

  _findAimAssistTarget(origin, dir) {
    let best = null, bestDot = 0.72;
    for (let i = 0; i < this.characterPool.pool.length; i++) {
      const c = this.characterPool.pool[i];
      if (!c.userData.active || c.userData.destroyed) continue;
      const dot = _toItem.subVectors(c.position, origin).normalize().dot(dir);
      if (dot > bestDot) { bestDot = dot; best = c; }
    }
    return best;
  }

  update(dt, cameraPos) {
    if (this.mineFlashTimer > 0) this.mineFlashTimer = Math.max(0, this.mineFlashTimer - dt);
    const projs = this.graphicsPool.pool;
    const chars = this.characterPool.pool;

    for (let i = 0; i < projs.length; i++) {
      const p = projs[i];
      if (!p.userData.active || p.userData.destroyed) continue;

      if (p.userData.state === 'incoming' && p.userData.variant === 'magneticMine') {
        if (p.position.distanceToSquared(cameraPos) < 0.48 * 0.48) {
          p.userData.destroyed = true;
          this.mineFlashTimer = 0.35;
          this.graphicsPool.triggerBurst(p.position, 0xff1e56, 18);
          if (this.audioPool) this.audioPool.playMineHit();
          this.levelManager.damageShield(25);
        }
        continue;
      }

      if (p.userData.state === 'thrown') {
        for (let j = 0; j < chars.length; j++) {
          const c = chars[j];
          if (!c.userData.active || c.userData.destroyed) continue;
          const r = p.userData.radius + c.userData.hitRadius;
          if (p.position.distanceToSquared(c.position) <= r * r) {
            c.userData.destroyed = true;
            p.userData.destroyed = true;
            const bonus = p.userData.variant === 'dataCube' ? 50 : 0;
            this.levelManager.addScore(c.userData.points + bonus);
            this.graphicsPool.triggerBurst(c.position, p.userData.variant === 'dataCube' ? 0xffb703 : 0x00f0ff, 22);
            if (this.audioPool) this.audioPool.playCoreShatter();
            break;
          }
        }
      }
    }
  }

  dispose() {
    this.heldMap.clear();
  }
}
