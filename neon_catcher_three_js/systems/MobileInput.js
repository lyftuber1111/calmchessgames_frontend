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
    this.curX = 0;
    this.curY = 0;
    this.lastX = 0;
    this.lastY = 0;
    this.swipeVx = 0;
    this.swipeVy = 0;

    this._onTouchStart = (e) => {
      if (!this.enabled || e.touches.length === 0) return;
      this.audioPool.unlock();
      const t = e.touches[0];
      this._setTouch(t.clientX, t.clientY, true);
      this.touchActive = true;
      this._computeRay();
      this.catchSystem.tryCatchByRay('mobile', _rayOrigin, _rayDir, 6.5);
    };

    this._onTouchMove = (e) => {
      if (!this.enabled || !this.touchActive || e.touches.length === 0) return;
      const t = e.touches[0];
      this._setTouch(t.clientX, t.clientY, false);
    };

    this._onTouchEnd = () => {
      if (!this.enabled || !this.touchActive) return;
      this.touchActive = false;
      this._computeRay();
      const swipeBoost = THREE.MathUtils.clamp(Math.hypot(this.swipeVx, this.swipeVy) * 14, 0.9, 1.8);
      _throwVel.copy(_rayDir);
      _throwVel.x += this.swipeVx * 1.4;
      _throwVel.y += this.swipeVy * 1.4 + 0.08;
      _throwVel.normalize().multiplyScalar(14.0 * swipeBoost);
      this.catchSystem.releaseThrow('mobile', _throwVel);
    };

    domElement.addEventListener('touchstart', this._onTouchStart, { passive: true });
    domElement.addEventListener('touchmove', this._onTouchMove, { passive: true });
    window.addEventListener('touchend', this._onTouchEnd, { passive: true });
  }

  _setTouch(clientX, clientY, reset) {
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

  update(dt) {
    if (!this.enabled) return;
    if (this.touchActive) {
      this._computeRay();
      if (!this.catchSystem.isHolding('mobile')) {
        this.catchSystem.tryCatchByRay('mobile', _rayOrigin, _rayDir, 6.5);
      }
      _holdPos.copy(_rayOrigin).addScaledVector(_rayDir, 1.3);
      this.catchSystem.updateHoldPosition('mobile', _holdPos);
      this.camera.position.x = THREE.MathUtils.lerp(this.camera.position.x, -this.curX * 0.9, Math.min(1, dt * 4));
    }
  }

  dispose() {
    this.domElement.removeEventListener('touchstart', this._onTouchStart);
    this.domElement.removeEventListener('touchmove', this._onTouchMove);
    window.removeEventListener('touchend', this._onTouchEnd);
  }
}
