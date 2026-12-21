import * as THREE from 'three';

const _rayOrigin = new THREE.Vector3();
const _rayDir = new THREE.Vector3();
const _holdPos = new THREE.Vector3();
const _throwVel = new THREE.Vector3();
const _ndc = new THREE.Vector2();
const _raycaster = new THREE.Raycaster();

export class DesktopInput {
  constructor(domElement, camera, catchSystem, audioPool) {
    this.domElement = domElement;
    this.camera = camera;
    this.catchSystem = catchSystem;
    this.audioPool = audioPool;
    this.enabled = true;
    this.keys = { a: false, d: false, w: false, s: false };
    this.holding = false;
    this.pointerX = 0;
    this.pointerY = 0;
    this.screenX = window.innerWidth * 0.5;
    this.screenY = window.innerHeight * 0.5;
    this.holdStartTime = 0;

    this._onKeyDown = (e) => this._setKey(e.code, true);
    this._onKeyUp = (e) => this._setKey(e.code, false);
    this._onPointerMove = (e) => this._updatePointer(e);
    this._onPointerDown = (e) => {
      if (!this.enabled || e.button !== 0) return;
      this.audioPool.unlock();
      this._updatePointer(e);
      this.holding = true;
      this.holdStartTime = performance.now();
      this._computeRay();
      this.catchSystem.tryCatchByRay('desktop', _rayOrigin, _rayDir, 9.0);
    };
    this._onPointerUp = (e) => {
      if (!this.enabled || !this.holding) return;
      this._updatePointer(e);
      this.holding = false;
      this._computeRay();
      const charge = Math.min(1.5, 0.85 + (performance.now() - this.holdStartTime) / 900);
      _throwVel.copy(_rayDir).multiplyScalar(15.5 * charge);
      this.catchSystem.releaseThrow('desktop', _throwVel);
    };

    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    domElement.addEventListener('pointermove', this._onPointerMove);
    domElement.addEventListener('pointerdown', this._onPointerDown);
    window.addEventListener('pointerup', this._onPointerUp);
  }

  _setKey(code, down) {
    if (code === 'KeyA' || code === 'ArrowLeft') this.keys.a = down;
    if (code === 'KeyD' || code === 'ArrowRight') this.keys.d = down;
    if (code === 'KeyW' || code === 'ArrowUp') this.keys.w = down;
    if (code === 'KeyS' || code === 'ArrowDown') this.keys.s = down;
  }

  _updatePointer(e) {
    this.screenX = e.clientX;
    this.screenY = e.clientY;
    this.pointerX = (e.clientX / window.innerWidth) * 2 - 1;
    this.pointerY = -(e.clientY / window.innerHeight) * 2 + 1;
  }

  _computeRay() {
    _ndc.set(this.pointerX, this.pointerY);
    _raycaster.setFromCamera(_ndc, this.camera);
    _rayOrigin.copy(_raycaster.ray.origin);
    _rayDir.copy(_raycaster.ray.direction);
  }

  getReticleState(out) {
    out.visible = this.enabled;
    out.x = this.screenX;
    out.y = this.screenY;
    out.holding = this.catchSystem.isHolding('desktop');
  }

  update(dt) {
    if (!this.enabled) return;
    const strafe = (this.keys.d ? 1 : 0) - (this.keys.a ? 1 : 0);
    const depth = (this.keys.s ? 1 : 0) - (this.keys.w ? 1 : 0);
    this.camera.position.x = THREE.MathUtils.clamp(this.camera.position.x + strafe * 3.8 * dt, -2.4, 2.4);
    this.camera.position.z = THREE.MathUtils.clamp(this.camera.position.z + depth * 3.2 * dt, -1.0, 2.2);

    const targetYaw = -this.pointerX * 0.42;
    const targetPitch = this.pointerY * 0.28;
    this.camera.rotation.order = 'YXZ';
    this.camera.rotation.y += (targetYaw - this.camera.rotation.y) * Math.min(1, dt * 8);
    this.camera.rotation.x += (targetPitch - this.camera.rotation.x) * Math.min(1, dt * 8);

    if (this.holding) {
      this._computeRay();
      if (!this.catchSystem.isHolding('desktop')) {
        this.catchSystem.tryCatchByRay('desktop', _rayOrigin, _rayDir, 9.0);
      }
      _holdPos.copy(_rayOrigin).addScaledVector(_rayDir, 1.5);
      this.catchSystem.updateHoldPosition('desktop', _holdPos);
    }
  }

  dispose() {
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('keyup', this._onKeyUp);
    this.domElement.removeEventListener('pointermove', this._onPointerMove);
    this.domElement.removeEventListener('pointerdown', this._onPointerDown);
    window.removeEventListener('pointerup', this._onPointerUp);
  }
}
