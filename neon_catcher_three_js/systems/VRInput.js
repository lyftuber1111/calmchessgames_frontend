import * as THREE from 'three';

const _currPos = new THREE.Vector3();
const _vel = new THREE.Vector3();
const _fwd = new THREE.Vector3();

export class VRInput {
  constructor(renderer, scene, catchSystem, audioPool) {
    this.renderer = renderer;
    this.scene = scene;
    this.catchSystem = catchSystem;
    this.audioPool = audioPool;
    this.enabled = false;
    this.hands = [];

    this._orbGeom = new THREE.SphereGeometry(0.06, 12, 12);
    this._orbMat = new THREE.MeshBasicMaterial({ color: 0x00f0ff, wireframe: true });

    for (let i = 0; i < 2; i++) {
      const controller = renderer.xr.getController(i);
      const orb = new THREE.Mesh(this._orbGeom, this._orbMat);
      controller.add(orb);
      scene.add(controller);

      const hand = {
        id: `vr_${i}`,
        controller,
        grabbing: false,
        prevPos: new THREE.Vector3(),
        velocity: new THREE.Vector3(),
      };

      const onGrabStart = () => {
        if (!this.enabled) return;
        this.audioPool.unlock();
        hand.grabbing = true;
        controller.getWorldPosition(_currPos);
        this.catchSystem.tryCatchByProximity(hand.id, _currPos, 0.72);
      };

      const onGrabEnd = () => {
        if (!hand.grabbing) return;
        hand.grabbing = false;
        _vel.copy(hand.velocity).multiplyScalar(2.6);
        if (_vel.lengthSq() < 16) {
          _fwd.set(0, 0, -1).applyQuaternion(controller.quaternion).normalize().multiplyScalar(13.5);
          _vel.add(_fwd);
        }
        this.catchSystem.releaseThrow(hand.id, _vel);
      };

      controller.addEventListener('selectstart', onGrabStart);
      controller.addEventListener('squeezestart', onGrabStart);
      controller.addEventListener('selectend', onGrabEnd);
      controller.addEventListener('squeezeend', onGrabEnd);
      hand.onGrabStart = onGrabStart;
      hand.onGrabEnd = onGrabEnd;
      this.hands.push(hand);
    }
  }

  update(dt) {
    if (!this.enabled || dt <= 0) return;
    for (let i = 0; i < this.hands.length; i++) {
      const h = this.hands[i];
      h.controller.getWorldPosition(_currPos);
      h.velocity.subVectors(_currPos, h.prevPos).divideScalar(Math.max(0.004, dt));
      h.prevPos.copy(_currPos);

      if (h.grabbing) {
        if (!this.catchSystem.isHolding(h.id)) {
          this.catchSystem.tryCatchByProximity(h.id, _currPos, 0.72);
        }
        this.catchSystem.updateHoldPosition(h.id, _currPos);
      }
    }
  }

  dispose() {
    for (let i = 0; i < this.hands.length; i++) {
      const h = this.hands[i];
      h.controller.removeEventListener('selectstart', h.onGrabStart);
      h.controller.removeEventListener('squeezestart', h.onGrabStart);
      h.controller.removeEventListener('selectend', h.onGrabEnd);
      h.controller.removeEventListener('squeezeend', h.onGrabEnd);
      this.scene.remove(h.controller);
    }
    this._orbGeom.dispose();
    this._orbMat.dispose();
  }
}
