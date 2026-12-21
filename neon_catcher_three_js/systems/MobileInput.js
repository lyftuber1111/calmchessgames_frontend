import * as THREE from 'three';

const _rayOrigin = new THREE.Vector3();
const _rayDir = new THREE.Vector3();
const _holdPos = new THREE.Vector3();
const _throwVel = new THREE.Vector3();
const _ndc = new THREE.Vector2();
const _raycaster = new THREE.Raycaster();

export class MobileInput {
  constructor(domElement, camera, catchSystem, audioPool, onTiltStateChange = null) {
    this.domElement = domElement;
    this.camera = camera;
    this.catchSystem = catchSystem;
    this.audioPool = audioPool;
    this.onTiltStateChange = onTiltStateChange;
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

    this.tiltEnabled = false;
    this.hasTiltData = false;
    this.tiltListening = false;
    this.tiltRawDeg = 0;
    this.tiltZeroDeg = 0;
    this.tiltNorm = 0;
    this._permissionRequested = false;

    this._onPointerDown = (e) => {
      if (!this.enabled || this.touchActive) return;
      this.audioPool.unlock();
      if (!this.tiltListening && !this._permissionRequested) this.requestTiltPermission();
      this.activePointerId = e.pointerId;
      this._setPointer(e.clientX, e.clientY, true);
      this.touchActive = true;
      this._computeRay();
      this.catchSystem.tryCatchByRay('mobile', _rayOrigin, _rayDir, 9.0);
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

    this._onDeviceOrientation = (e) => {
      if (e.gamma == null && e.beta == null) return;
      const angle = (screen.orientation && typeof screen.orientation.angle === 'number')
        ? screen.orientation.angle
        : (typeof window.orientation === 'number' ? window.orientation : 0);
      let raw = 0;
      if (angle === 90) raw = e.beta || 0;
      else if (angle === 270 || angle === -90) raw = -(e.beta || 0);
      else if (angle === 180) raw = -(e.gamma || 0);
      else raw = e.gamma || 0;

      this.tiltRawDeg = raw;
      if (!this.hasTiltData) {
        this.hasTiltData = true;
        this.tiltZeroDeg = THREE.MathUtils.clamp(raw, -15, 15);
        this._emitTiltState('active');
      }
      const delta = raw - this.tiltZeroDeg;
      const deadzone = 3.5;
      const adj = Math.abs(delta) <= deadzone ? 0 : (delta > 0 ? delta - deadzone : delta + deadzone);
      this.tiltNorm = THREE.MathUtils.clamp(adj / 24, -1, 1);
    };

    this._onOrientationChange = () => { this.calibrateTilt(); };

    domElement.addEventListener('pointerdown', this._onPointerDown);
    window.addEventListener('pointermove', this._onPointerMove);
    window.addEventListener('pointerup', this._onPointerUp);
    window.addEventListener('pointercancel', this._onPointerUp);
    window.addEventListener('orientationchange', this._onOrientationChange);

    if (typeof window.DeviceOrientationEvent !== 'undefined') {
      if (typeof window.DeviceOrientationEvent.requestPermission !== 'function') {
        this._startTiltListener();
      } else {
        this._emitTiltState('needs-permission');
      }
    } else {
      this._emitTiltState('unavailable');
    }
  }

  _emitTiltState(state) {
    if (this.onTiltStateChange) this.onTiltStateChange(state);
  }

  _startTiltListener() {
    if (this.tiltListening) return;
    this.tiltListening = true;
    this.tiltEnabled = true;
    window.addEventListener('deviceorientation', this._onDeviceOrientation);
    this._emitTiltState(this.hasTiltData ? 'active' : 'ready');
  }

  async requestTiltPermission() {
    if (typeof window.DeviceOrientationEvent === 'undefined') {
      this._emitTiltState('unavailable');
      return false;
    }
    this._permissionRequested = true;
    if (typeof window.DeviceOrientationEvent.requestPermission === 'function') {
      try {
        const res = await window.DeviceOrientationEvent.requestPermission();
        if (res === 'granted') {
          this._startTiltListener();
          return true;
        }
        this._emitTiltState('denied');
        return false;
      } catch {
        this._emitTiltState('needs-permission');
        return false;
      }
    }
    this._startTiltListener();
    return true;
  }

  calibrateTilt() {
    if (this.hasTiltData) {
      this.tiltZeroDeg = THREE.MathUtils.clamp(this.tiltRawDeg, -20, 20);
      this.tiltNorm = 0;
    }
  }

  _setPointer(clientX, clientY, reset) {
    this.screenX = clientX;
    this.screenY = clientY;
    const nx = (clientX / window.innerWidth) * 2 - 1;
    const ny = -(clientY / window.innerHeight) * 2 + 1;
    if (reset) { this.lastX = nx; this.lastY = ny; this.swipeVx = 0; this.swipeVy = 0; }
    else { this.swipeVx = nx - this.lastX; this.swipeVy = ny - this.lastY; this.lastX = nx; this.lastY = ny; }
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
    const smooth = 1 - Math.exp(-8.5 * dt);
    this.camera.rotation.order = 'YXZ';
    const targetYaw = this.touchActive ? -this.curX * 0.34 : 0;
    const targetPitch = this.touchActive ? this.curY * 0.22 : 0;
    this.camera.rotation.y += (targetYaw - this.camera.rotation.y) * smooth;
    this.camera.rotation.x += (targetPitch - this.camera.rotation.x) * smooth;

    if (this.tiltEnabled && this.hasTiltData) {
      const targetX = THREE.MathUtils.clamp(this.tiltNorm * 2.4, -2.4, 2.4);
      this.camera.position.x = THREE.MathUtils.lerp(this.camera.position.x, targetX, smooth);
      this.camera.rotation.z = THREE.MathUtils.lerp(this.camera.rotation.z, -this.tiltNorm * 0.06, smooth);
    } else {
      this.camera.rotation.z = THREE.MathUtils.lerp(this.camera.rotation.z, 0, smooth);
      if (this.touchActive) {
        this.camera.position.x = THREE.MathUtils.lerp(this.camera.position.x, -this.curX * 1.4, Math.min(1, dt * 5));
      }
    }

    if (this.touchActive) {
      this._computeRay();
      if (!this.catchSystem.isHolding('mobile')) {
        this.catchSystem.tryCatchByRay('mobile', _rayOrigin, _rayDir, 9.0);
      }
      _holdPos.copy(_rayOrigin).addScaledVector(_rayDir, 1.4);
      this.catchSystem.updateHoldPosition('mobile', _holdPos);
    }
  }

  dispose() {
    this.domElement.removeEventListener('pointerdown', this._onPointerDown);
    window.removeEventListener('pointermove', this._onPointerMove);
    window.removeEventListener('pointerup', this._onPointerUp);
    window.removeEventListener('pointercancel', this._onPointerUp);
    window.removeEventListener('orientationchange', this._onOrientationChange);
    if (this.tiltListening) window.removeEventListener('deviceorientation', this._onDeviceOrientation);
  }
}
