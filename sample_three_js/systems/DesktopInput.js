import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();

export class DesktopInput {
  constructor(camera, domElement, playerRig) {
    this.camera = camera;
    this.playerRig = playerRig;
    this.controls = new OrbitControls(camera, domElement);
    this.controls.enableDamping = true;
    this.controls.target.set(0, 1.4, -2);

    this.keys = {};
    this.moveSpeed = 4.0;
    this.enabled = true;

    this._onKeyDown = (e) => { this.keys[e.code] = true; };
    this._onKeyUp = (e) => { this.keys[e.code] = false; };

    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
  }

  setEnabled(state) {
    this.enabled = state;
    this.controls.enabled = state;
  }

  update(deltaTime) {
    if (!this.enabled) return;

    this.camera.getWorldDirection(_forward);
    _forward.y = 0;
    _forward.normalize();
    _right.crossVectors(_forward, this.camera.up).normalize();

    const step = this.moveSpeed * deltaTime;
    if (this.keys['KeyW'] || this.keys['ArrowUp']) {
      this.playerRig.position.addScaledVector(_forward, step);
      this.controls.target.addScaledVector(_forward, step);
    }
    if (this.keys['KeyS'] || this.keys['ArrowDown']) {
      this.playerRig.position.addScaledVector(_forward, -step);
      this.controls.target.addScaledVector(_forward, -step);
    }
    if (this.keys['KeyA'] || this.keys['ArrowLeft']) {
      this.playerRig.position.addScaledVector(_right, -step);
      this.controls.target.addScaledVector(_right, -step);
    }
    if (this.keys['KeyD'] || this.keys['ArrowRight']) {
      this.playerRig.position.addScaledVector(_right, step);
      this.controls.target.addScaledVector(_right, step);
    }

    this.controls.update();
  }

  dispose() {
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('keyup', this._onKeyUp);
    this.controls.dispose();
  }
}
