import * as THREE from 'three';

const _anchorPos = new THREE.Vector3();

export class ARPlacement {
  constructor(renderer, scene, onAnchorPlaced) {
    this.renderer = renderer;
    this.scene = scene;
    this.onAnchorPlaced = onAnchorPlaced;
    this.enabled = false;
    this.hitTestSource = null;
    this.hitTestRequested = false;
    this.placed = false;

    const ringGeom = new THREE.RingGeometry(0.14, 0.2, 32).rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({ color: 0x00f5a0, side: THREE.DoubleSide });
    this.reticle = new THREE.Mesh(ringGeom, ringMat);
    this.reticle.matrixAutoUpdate = false;
    this.reticle.visible = false;
    scene.add(this.reticle);

    this.controller = renderer.xr.getController(0);
    this._onSelect = () => {
      if (!this.enabled || !this.reticle.visible || this.placed) return;
      _anchorPos.setFromMatrixPosition(this.reticle.matrix);
      this.placed = true;
      this.reticle.visible = false;
      if (this.onAnchorPlaced) this.onAnchorPlaced(_anchorPos);
    };
    this.controller.addEventListener('select', this._onSelect);
  }

  reset() {
    if (this.hitTestSource && this.hitTestSource.cancel) {
      try { this.hitTestSource.cancel(); } catch {}
    }
    this.hitTestSource = null;
    this.hitTestRequested = false;
    this.placed = false;
    this.reticle.visible = false;
  }

  update(_dt, frame) {
    if (!this.enabled || !frame || this.placed) return;
    const session = this.renderer.xr.getSession();
    if (!session) return;

    if (!this.hitTestRequested) {
      this.hitTestRequested = true;
      session.requestReferenceSpace('viewer').then((viewerSpace) => {
        if (session.requestHitTestSource) {
          session.requestHitTestSource({ space: viewerSpace }).then((src) => {
            this.hitTestSource = src;
          }).catch(() => {});
        }
      }).catch(() => {});
    }

    if (this.hitTestSource) {
      const refSpace = this.renderer.xr.getReferenceSpace();
      const results = frame.getHitTestResults(this.hitTestSource);
      if (results.length > 0 && refSpace) {
        const pose = results[0].getPose(refSpace);
        if (pose) {
          this.reticle.visible = true;
          this.reticle.matrix.fromArray(pose.transform.matrix);
          return;
        }
      }
    }
    this.reticle.visible = false;
  }

  dispose() {
    this.reset();
    this.controller.removeEventListener('select', this._onSelect);
    this.scene.remove(this.reticle);
    this.reticle.geometry.dispose();
    this.reticle.material.dispose();
  }
}
