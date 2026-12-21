import * as THREE from 'three';
import { XRControllerModelFactory } from 'three/addons/webxr/XRControllerModelFactory.js';
import { XRHandModelFactory } from 'three/addons/webxr/XRHandModelFactory.js';

const _currPos = new THREE.Vector3();
const _vel = new THREE.Vector3();
const _fwd = new THREE.Vector3();
const _quat = new THREE.Quaternion();

export class VRInput {
  constructor(renderer, rig, catchSystem, audioPool, onExitRequest = null) {
    this.renderer = renderer;
    this.rig = rig;
    this.catchSystem = catchSystem;
    this.audioPool = audioPool;
    this.onExitRequest = onExitRequest;
    this.enabled = false;
    this.hands = [];
    this.trackedHands = [];
    this.catchRadius = 0.82;
    this.rayCatchDist = 5.5;
    this.throwBoost = 2.6;
    this.hapticsEnabled = true;

    this._orbGeom = new THREE.SphereGeometry(0.055, 12, 12);
    this._orbMatIdle = new THREE.MeshBasicMaterial({ color: 0x00f0ff, wireframe: true });
    this._orbMatHold = new THREE.MeshBasicMaterial({ color: 0xffb703, wireframe: true });
    this._rayGeom = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(0, 0, -4.5)]);
    this._rayMat = new THREE.LineBasicMaterial({ color: 0x00f0ff, transparent: true, opacity: 0.55 });
    const ctrlFactory = new XRControllerModelFactory();
    const handFactory = new XRHandModelFactory();

    for (let i = 0; i < 2; i++) {
      const controller = renderer.xr.getController(i);
      const orb = new THREE.Mesh(this._orbGeom, this._orbMatIdle);
      const ray = new THREE.Line(this._rayGeom, this._rayMat);
      controller.add(orb, ray);
      rig.add(controller);

      const grip = renderer.xr.getControllerGrip(i);
      try { grip.add(ctrlFactory.createControllerModel(grip)); } catch {}
      rig.add(grip);

      const entry = {
        id: `vr_${i}`, controller, grip, orb, ray, inputSource: null,
        grabbing: false, prevExitBtn: false, prevPos: new THREE.Vector3(), velocity: new THREE.Vector3(),
      };
      entry.onConnected = (e) => { entry.inputSource = e.data || null; };
      entry.onDisconnected = () => { entry.inputSource = null; entry.prevExitBtn = false; };
      entry.onGrabStart = () => {
        if (!this.enabled) return;
        this.audioPool.unlock();
        entry.grabbing = true;
        if (this._tryCatchController(entry)) this._pulse(entry.inputSource, 0.45, 45);
      };
      entry.onGrabEnd = () => {
        if (!entry.grabbing) return;
        entry.grabbing = false;
        const wasHolding = this.catchSystem.isHolding(entry.id);
        this._computeThrowVel(entry.velocity, controller);
        this.catchSystem.releaseThrow(entry.id, _vel);
        if (wasHolding) this._pulse(entry.inputSource, 0.65, 55);
      };
      controller.addEventListener('connected', entry.onConnected);
      controller.addEventListener('disconnected', entry.onDisconnected);
      controller.addEventListener('selectstart', entry.onGrabStart);
      controller.addEventListener('squeezestart', entry.onGrabStart);
      controller.addEventListener('selectend', entry.onGrabEnd);
      controller.addEventListener('squeezeend', entry.onGrabEnd);
      this.hands.push(entry);

      const xrHand = renderer.xr.getHand(i);
      try { xrHand.add(handFactory.createHandModel(xrHand, 'spheres')); } catch {}
      rig.add(xrHand);

      const handEntry = {
        id: `hand_${i}`, xrHand, pinching: false, prevPos: new THREE.Vector3(), velocity: new THREE.Vector3(),
      };
      handEntry.onPinchStart = () => {
        if (!this.enabled) return;
        this.audioPool.unlock();
        handEntry.pinching = true;
        this._getHandPos(xrHand, _currPos);
        this.catchSystem.tryCatchByProximity(handEntry.id, _currPos, this.catchRadius);
      };
      handEntry.onPinchEnd = () => {
        if (!handEntry.pinching) return;
        handEntry.pinching = false;
        this._computeThrowVel(handEntry.velocity, xrHand);
        this.catchSystem.releaseThrow(handEntry.id, _vel);
      };
      xrHand.addEventListener('pinchstart', handEntry.onPinchStart);
      xrHand.addEventListener('pinchend', handEntry.onPinchEnd);
      this.trackedHands.push(handEntry);
    }
  }

  applyLevelConfig(cfg) {
    const xr = cfg && cfg.xr;
    if (!xr) return;
    if (typeof xr.catchRadius === 'number') this.catchRadius = xr.catchRadius;
    if (typeof xr.rayCatchDist === 'number') this.rayCatchDist = xr.rayCatchDist;
    if (typeof xr.throwBoost === 'number') this.throwBoost = xr.throwBoost;
    if (typeof xr.haptics === 'boolean') this.hapticsEnabled = xr.haptics;
  }

  _tryCatchController(entry) {
    entry.controller.getWorldPosition(_currPos);
    if (this.catchSystem.tryCatchByProximity(entry.id, _currPos, this.catchRadius)) return true;
    entry.controller.getWorldQuaternion(_quat);
    _fwd.set(0, 0, -1).applyQuaternion(_quat).normalize();
    return this.catchSystem.tryCatchByRay(entry.id, _currPos, _fwd, this.rayCatchDist);
  }

  _getHandPos(xrHand, out) {
    const tip = xrHand.joints && xrHand.joints['index-finger-tip'];
    if (tip && tip.visible) tip.getWorldPosition(out);
    else xrHand.getWorldPosition(out);
  }

  _computeThrowVel(handVelocity, obj3D) {
    _vel.copy(handVelocity).multiplyScalar(this.throwBoost);
    if (_vel.lengthSq() < 16) {
      obj3D.getWorldQuaternion(_quat);
      _fwd.set(0, 0, -1).applyQuaternion(_quat).normalize().multiplyScalar(13.5);
      _vel.add(_fwd);
    }
  }

  _pulse(inputSource, strength, durationMs) {
    if (!this.hapticsEnabled || !inputSource || !inputSource.gamepad) return;
    const actuators = inputSource.gamepad.hapticActuators;
    if (actuators && actuators[0] && actuators[0].pulse) {
      actuators[0].pulse(strength, durationMs).catch(() => {});
    }
  }

  update(dt) {
    if (!this.enabled || dt <= 0) return;
    const safeDt = Math.max(0.004, dt);

    for (let i = 0; i < this.hands.length; i++) {
      const h = this.hands[i];
      h.controller.getWorldPosition(_currPos);
      h.velocity.subVectors(_currPos, h.prevPos).divideScalar(safeDt);
      h.prevPos.copy(_currPos);

      const holding = this.catchSystem.isHolding(h.id);
      h.orb.material = holding ? this._orbMatHold : this._orbMatIdle;

      if (h.grabbing) {
        if (!holding && this._tryCatchController(h)) this._pulse(h.inputSource, 0.4, 35);
        this.catchSystem.updateHoldPosition(h.id, _currPos);
      }

      // Meta Quest Touch B / Y button (index 5) cleanly exits VR session
      const gp = h.inputSource && h.inputSource.gamepad;
      const exitPressed = !!(gp && gp.buttons && gp.buttons[5] && gp.buttons[5].pressed);
      if (exitPressed && !h.prevExitBtn && this.onExitRequest) this.onExitRequest();
      h.prevExitBtn = exitPressed;
    }

    for (let i = 0; i < this.trackedHands.length; i++) {
      const th = this.trackedHands[i];
      this._getHandPos(th.xrHand, _currPos);
      th.velocity.subVectors(_currPos, th.prevPos).divideScalar(safeDt);
      th.prevPos.copy(_currPos);
      if (th.pinching) {
        if (!this.catchSystem.isHolding(th.id)) {
          this.catchSystem.tryCatchByProximity(th.id, _currPos, this.catchRadius);
        }
        this.catchSystem.updateHoldPosition(th.id, _currPos);
      }
    }
  }

  dispose() {
    for (let i = 0; i < this.hands.length; i++) {
      const h = this.hands[i];
      h.controller.removeEventListener('connected', h.onConnected);
      h.controller.removeEventListener('disconnected', h.onDisconnected);
      h.controller.removeEventListener('selectstart', h.onGrabStart);
      h.controller.removeEventListener('squeezestart', h.onGrabStart);
      h.controller.removeEventListener('selectend', h.onGrabEnd);
      h.controller.removeEventListener('squeezeend', h.onGrabEnd);
      this.rig.remove(h.controller, h.grip);
    }
    for (let i = 0; i < this.trackedHands.length; i++) {
      const th = this.trackedHands[i];
      th.xrHand.removeEventListener('pinchstart', th.onPinchStart);
      th.xrHand.removeEventListener('pinchend', th.onPinchEnd);
      this.rig.remove(th.xrHand);
    }
    this._orbGeom.dispose(); this._orbMatIdle.dispose(); this._orbMatHold.dispose();
    this._rayGeom.dispose(); this._rayMat.dispose();
  }
}
