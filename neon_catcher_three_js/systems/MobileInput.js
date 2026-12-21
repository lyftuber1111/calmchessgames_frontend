import * as THREE from 'three';

const _rayOrigin = new THREE.Vector3();
const _rayDir = new THREE.Vector3();
const _holdPos = new THREE.Vector3();
const _throwVel = new THREE.Vector3();
const _ndc = new THREE.Vector2();
const _raycaster = new THREE.Raycaster();

export class MobileInput {
  constructor(domElement, camera, catchSystem, audioPool) {
    this.domElement = domElement;
    this.camera = camera;
    this.catchSystem = catchSystem;
    this.audioPool = audioPool;
    this.enabled = false;
    this.touchActive = false;
    this.activePointerId = null;
    this.curX = 0;
    this.curY = 0;
    this.lastX = 0;
    this.lastY = 0;
    this.screenX = window.innerWidth * 0.5;
    this.screenY = window.innerHeight * 0.5;
    this.swipeVx = 0;
    this.swipeVy = 0;

    this._onPointerDown = (e) => {
      if (!this.enabled || this.touchActive) return;
      this.audioPool.unlock();
      this.activePointerId = e.pointerId;
      this._setPointer(e.clientX, e.clientY, true);
      this.touchActive = true;
      this._computeRay();
      this.catchSystem.tryCatchByRay('mobile', _rayOrigin, _rayDir, 8.0);
    };

    this._onPointerMove = (e) => {
      if (!this.enabled || !this.touchActive || e.pointerId !== this.activePointerId) return;
      this._setPointer(e.clientX, e.clientY, false);
    };

    this._onPointerUp = (e) => {
      if (!this.enabled || !this.touchActive || e.pointerId !== this.activePointerId) return;
      this._setPointer(e.clientX, e.clientY, false);
      this.touchActive = false;
      this.activePointerId = null;
      this._computeRay();
      const swipeBoost = THREE.MathUtils.clamp(Math.hypot(this.swipeVx, this.swipeVy) * 14, 0.95, 1.8);
      _throwVel.copy(_rayDir);
      _throwVel.x += this.swipeVx * 1.4;
      _throwVel.y += this.swipeVy * 1.4 + 0.08;
      _throwVel.normalize().multiplyScalar(14.5 * swipeBoost);
      this.catchSystem.releaseThrow('mobile', _throwVel);
    };

    domElement.addEventListener('pointerdown', this._onPointerDown);
    window.addEventListener('pointermove', this._onPointerMove);
    window.addEventListener('pointerup', this._onPointerUp);
    window.addEventListener('pointercancel', this._onPointerUp);
  }

  _setPointer(clientX, clientY, reset) {
    this.screenX = clientX;
    this.screenY = clientY;
    const nx = (clientX / window.innerWidth) * 2 - 1;
    const ny = -(clientY / window.innerHeight) * 2 + 1;
    if (reset) {
      this.lastX = nx;
      this.lastY = ny;
      this.swipeVx = 0;
      this.swipeVy = 0;
    } else {
      this.swipeVx = nx - this.lastX;
      this.swipeVy = ny - this.lastY;
      this.lastX = nx;
      this.lastY = ny;
    }
    this.curX = nx;
    this.curY = ny;
  }

  _computeRay() {
    _ndc.set(this.curX, this.curY);
    _raycaster.setFromCamera(_ndc, this.camera);
    _rayOrigin.copy(_raycaster.ray.origin);
    _rayDir.copy(_raycaster.ray.direction);
  }

  getReticleState(out) {
    out.visible = this.enabled;
    out.x = this.touchActive ? this.screenX : window.innerWidth * 0.5;
    out.y = this.touchActive ? this.screenY : window.innerHeight * 0.46;
    out.holding = this.catchSystem.isHolding('mobile');
  }

  update(dt) {
    if (!this.enabled) return;
    this.camera.rotation.order = 'YXZ';
    const targetYaw = this.touchActive ? -this.curX * 0.28 : 0;
    const targetPitch = this.touchActive ? this.curY * 0.18 : 0;
    this.camera.rotation.y += (targetYaw - this.camera.rotation.y) * Math.min(1, dt * 6);
    this.camera.rotation.x += (targetPitch - this.camera.rotation.x) * Math.min(1, dt * 6);

    if (this.touchActive) {
      this._computeRay();
      if (!this.catchSystem.isHolding('mobile')) {
        this.catchSystem.tryCatchByRay('mobile', _rayOrigin, _rayDir, 8.0);
      }
      _holdPos.copy(_rayOrigin).addScaledVector(_rayDir, 1.35);
      this.catchSystem.updateHoldPosition('mobile', _holdPos);
      this.camera.position.x = THREE.MathUtils.lerp(this.camera.position.x, -this.curX * 1.1, Math.min(1, dt * 5));
    }
  }

  dispose() {
    this.domElement.removeEventListener('pointerdown', this._onPointerDown);
    window.removeEventListener('pointermove', this._onPointerMove);
    window.removeEventListener('pointerup', this._onPointerUp);
    window.removeEventListener('pointercancel', this._onPointerUp);
  }
}
