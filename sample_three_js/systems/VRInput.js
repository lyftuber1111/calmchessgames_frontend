import * as THREE from 'three';
import { XRControllerModelFactory } from 'three/addons/webxr/XRControllerModelFactory.js';

const _headForward = new THREE.Vector3();
const _headRight = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);

export class VRInput {
  constructor(renderer, camera, playerRig, onSelectCallback = null) {
    this.renderer = renderer;
    this.camera = camera;
    this.playerRig = playerRig;
    this.onSelectCallback = onSelectCallback;

    this.controllers = [];
    this.controllerGrips = [];
    this.moveSpeed = 3.5;
    this.snapAngle = THREE.MathUtils.degToRad(30);
    this.snapCooldown = 0;

    const modelFactory = new XRControllerModelFactory();
    const lineGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, 0, -4)
    ]);
    const lineMat = new THREE.LineBasicMaterial({ color: 0x00ffff });

    for (let i = 0; i < 2; i++) {
      const controller = renderer.xr.getController(i);
      const rayLine = new THREE.Line(lineGeo, lineMat);
      rayLine.name = 'VRPointerRay';
      controller.add(rayLine);

      controller.addEventListener('selectstart', () => {
        if (this.onSelectCallback) this.onSelectCallback(controller, i);
      });

      this.playerRig.add(controller);
      this.controllers.push(controller);

      const grip = renderer.xr.getControllerGrip(i);
      grip.add(modelFactory.createControllerModel(grip));
      this.playerRig.add(grip);
      this.controllerGrips.push(grip);
    }
  }

  update(deltaTime) {
    if (!this.renderer.xr.isPresenting) return;
    const session = this.renderer.xr.getSession();
    if (!session) return;

    if (this.snapCooldown > 0) this.snapCooldown -= deltaTime;

    for (const source of session.inputSources) {
      if (!source.gamepad || source.gamepad.axes.length < 4) continue;

      const stickX = source.gamepad.axes[2];
      const stickY = source.gamepad.axes[3];

      // Left hand: smooth headset-oriented locomotion
      if (source.handedness === 'left') {
        if (Math.abs(stickX) > 0.15 || Math.abs(stickY) > 0.15) {
          const xrCam = this.renderer.xr.getCamera();
          xrCam.getWorldDirection(_headForward);
          _headForward.y = 0;
          if (_headForward.lengthSq() > 0.0001) {
            _headForward.normalize();
            _headRight.crossVectors(_headForward, _up).normalize();
            this.playerRig.position.addScaledVector(_headForward, -stickY * this.moveSpeed * deltaTime);
            this.playerRig.position.addScaledVector(_headRight, stickX * this.moveSpeed * deltaTime);
          }
        }
      }

      // Right hand: comfortable 30-degree snap turning
      if (source.handedness === 'right') {
        if (Math.abs(stickX) > 0.65 && this.snapCooldown <= 0) {
          this.playerRig.rotation.y -= Math.sign(stickX) * this.snapAngle;
          this.snapCooldown = 0.28;
        }
      }
    }
  }

  dispose() {
    for (const c of this.controllers) this.playerRig.remove(c);
    for (const g of this.controllerGrips) this.playerRig.remove(g);
  }
}
