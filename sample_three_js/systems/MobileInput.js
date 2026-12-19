import * as THREE from 'three';

const _forward = new THREE.Vector3();

export class MobileInput {
  constructor(camera, domElement, playerRig, onTapCallback = null) {
    this.camera = camera;
    this.domElement = domElement;
    this.playerRig = playerRig;
    this.onTapCallback = onTapCallback;

    this.isTouchDevice = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
    this.enabled = this.isTouchDevice;

    this.touchStart = new THREE.Vector2();
    this.moveInput = new THREE.Vector2();
    this.isDragging = false;
    this.moveSpeed = 3.5;

    this._onTouchStart = (e) => {
      if (!this.enabled || e.touches.length === 0) return;
      this.isDragging = true;
      this.touchStart.set(e.touches[0].clientX, e.touches[0].clientY);
    };

    this._onTouchMove = (e) => {
      if (!this.enabled || !this.isDragging || e.touches.length === 0) return;
      const dx = (e.touches[0].clientX - this.touchStart.x) / 80;
      const dy = (e.touches[0].clientY - this.touchStart.y) / 80;
      this.moveInput.set(
        THREE.MathUtils.clamp(dx, -1, 1),
        THREE.MathUtils.clamp(dy, -1, 1)
      );
    };

    this._onTouchEnd = (e) => {
      if (!this.enabled) return;
      if (this.moveInput.lengthSq() < 0.02 && this.onTapCallback && e.changedTouches.length > 0) {
        this.onTapCallback(e.changedTouches[0]);
      }
      this.isDragging = false;
      this.moveInput.set(0, 0);
    };

    domElement.addEventListener('touchstart', this._onTouchStart, { passive: true });
    domElement.addEventListener('touchmove', this._onTouchMove, { passive: true });
    domElement.addEventListener('touchend', this._onTouchEnd, { passive: true });
  }

  setEnabled(state) {
    this.enabled = state && this.isTouchDevice;
  }

  update(deltaTime) {
    if (!this.enabled || !this.isDragging) return;

    this.camera.getWorldDirection(_forward);
    _forward.y = 0;
    _forward.normalize();

    this.playerRig.position.addScaledVector(_forward, -this.moveInput.y * this.moveSpeed * deltaTime);
    this.playerRig.rotation.y -= this.moveInput.x * 1.8 * deltaTime;
  }

  dispose() {
    this.domElement.removeEventListener('touchstart', this._onTouchStart);
    this.domElement.removeEventListener('touchmove', this._onTouchMove);
    this.domElement.removeEventListener('touchend', this._onTouchEnd);
  }
}
