import * as THREE from 'three';

export class ARPlacement {
  constructor(renderer, scene, onPlaceCallback = null) {
    this.renderer = renderer;
    this.scene = scene;
    this.onPlaceCallback = onPlaceCallback;

    this.hitTestSource = null;
    this.hitTestSourceRequested = false;

    this.reticle = new THREE.Mesh(
      new THREE.RingGeometry(0.12, 0.16, 32).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0x00ff88 })
    );
    this.reticle.matrixAutoUpdate = false;
    this.reticle.visible = false;
    this.scene.add(this.reticle);

    this.controller = renderer.xr.getController(0);
    this.controller.addEventListener('select', () => {
      if (this.reticle.visible && this.onPlaceCallback) {
        this.onPlaceCallback(this.reticle.matrix);
      }
    });
    this.scene.add(this.controller);
  }

  update(frame) {
    if (!this.renderer.xr.isPresenting || !frame) {
      this.reticle.visible = false;
      return;
    }

    const session = this.renderer.xr.getSession();
    if (!session || session.environmentBlendMode === 'opaque') {
      this.reticle.visible = false;
      return;
    }

    if (!this.hitTestSourceRequested) {
      session.requestReferenceSpace('viewer').then((refSpace) => {
        session.requestHitTestSource({ space: refSpace }).then((source) => {
          this.hitTestSource = source;
        });
      });
      session.addEventListener('end', () => {
        this.hitTestSourceRequested = false;
        this.hitTestSource = null;
        this.reticle.visible = false;
      });
      this.hitTestSourceRequested = true;
    }

    if (this.hitTestSource) {
      const refSpace = this.renderer.xr.getReferenceSpace();
      const hitResults = frame.getHitTestResults(this.hitTestSource);
      if (hitResults.length > 0) {
        const pose = hitResults[0].getPose(refSpace);
        this.reticle.visible = true;
        this.reticle.matrix.fromArray(pose.transform.matrix);
      } else {
        this.reticle.visible = false;
      }
    }
  }

  dispose() {
    this.scene.remove(this.reticle);
    this.scene.remove(this.controller);
  }
}
