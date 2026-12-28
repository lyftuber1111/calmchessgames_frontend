import * as THREE from 'three';

/**
 * Procedural cyan 3D Level Hologram:
 * Renders a volumetric, horizontally spinning cyan holographic projection
 * reading "Level 1", "Level 2", or "Level 3" in front of the player for 5 seconds
 * at the beginning of each level.
 */
export class LevelHologram {
  readonly group = new THREE.Group();

  private readonly spinGroup = new THREE.Group();
  private readonly textGroup = new THREE.Group();
  private readonly topRing: THREE.Mesh;
  private readonly bottomRing: THREE.Mesh;
  private readonly plateCanvas: HTMLCanvasElement;
  private readonly plateTexture: THREE.CanvasTexture;
  private readonly textCanvas: HTMLCanvasElement;
  private readonly textCtx: CanvasRenderingContext2D | null;
  private readonly textTexture: THREE.CanvasTexture;
  private readonly plateMat: THREE.MeshBasicMaterial;
  private readonly primaryMat: THREE.MeshBasicMaterial;
  private readonly echoMat: THREE.MeshBasicMaterial;
  private readonly frameMat: THREE.MeshBasicMaterial;
  private readonly frameWireMat: THREE.LineBasicMaterial;
  private readonly ringMat: THREE.MeshBasicMaterial;
  private readonly holoLight: THREE.PointLight;

  private _active = false;
  private _level = 1;
  private _text = 'Level 1';
  private _remaining = 0;
  private _duration = 5.0;

  constructor() {
    this.group.visible = false;
    // Positioned cleanly in front of the player camera, clear of viewmodels & top HUD
    this.group.position.set(0, 0.32, -6.2);
    this.group.add(this.spinGroup);
    // Keep textGroup directly on the camera-aligned root group so the "Level X"
    // text always faces straight toward the player while the outer frame spins.
    this.group.add(this.textGroup);

    // Symmetric holographic backing plate (scanlines + corner brackets) rendered once
    this.plateCanvas = document.createElement('canvas');
    this.plateCanvas.width = 1024;
    this.plateCanvas.height = 288;
    this.renderBackingPlate();

    this.plateTexture = new THREE.CanvasTexture(this.plateCanvas);
    this.plateTexture.colorSpace = THREE.SRGBColorSpace;
    this.plateTexture.minFilter = THREE.LinearFilter;
    this.plateTexture.magFilter = THREE.LinearFilter;

    // Dedicated text canvas so only the message text flips within the rotating frame
    this.textCanvas = document.createElement('canvas');
    this.textCanvas.width = 1024;
    this.textCanvas.height = 288;
    this.textCtx = this.textCanvas.getContext('2d');

    this.textTexture = new THREE.CanvasTexture(this.textCanvas);
    this.textTexture.colorSpace = THREE.SRGBColorSpace;
    this.textTexture.minFilter = THREE.LinearFilter;
    this.textTexture.magFilter = THREE.LinearFilter;

    this.plateMat = new THREE.MeshBasicMaterial({
      map: this.plateTexture,
      color: 0xffffff,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    this.primaryMat = new THREE.MeshBasicMaterial({
      map: this.textTexture,
      color: 0xffffff,
      transparent: true,
      opacity: 0.96,
      depthWrite: false,
      side: THREE.FrontSide,
    });

    this.echoMat = new THREE.MeshBasicMaterial({
      map: this.textTexture,
      color: 0x00e8ff,
      transparent: true,
      opacity: 0.28,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.FrontSide,
    });

    this.frameMat = new THREE.MeshBasicMaterial({
      color: 0x00f5ff,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    this.frameWireMat = new THREE.LineBasicMaterial({
      color: 0x00f5ff,
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    this.ringMat = new THREE.MeshBasicMaterial({
      color: 0x2cf5ff,
      transparent: true,
      opacity: 0.58,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    const planeW = 3.7;
    const planeH = 1.04;
    const planeGeo = new THREE.PlaneGeometry(planeW, planeH);

    // Symmetric holographic backing plate rotates continuously with the frame
    const plateMesh = new THREE.Mesh(planeGeo, this.plateMat);
    plateMesh.renderOrder = 30;
    this.spinGroup.add(plateMesh);

    // Primary text & volumetric depth echo live inside textGroup (direct child of group,
    // both FrontSide) so they stay camera-facing and readable left-to-right at all spin angles.
    const echoMesh = new THREE.Mesh(planeGeo, this.echoMat);
    echoMesh.position.z = 0.025;
    echoMesh.scale.set(1.015, 1.02, 1);
    echoMesh.renderOrder = 31;
    this.textGroup.add(echoMesh);

    const primaryMesh = new THREE.Mesh(planeGeo, this.primaryMat);
    primaryMesh.position.z = 0.055;
    primaryMesh.renderOrder = 32;
    this.textGroup.add(primaryMesh);

    // 3D cyan holographic wireframe box framing the text
    const frameBoxGeo = new THREE.BoxGeometry(planeW + 0.24, planeH + 0.16, 0.22);
    const frameEdges = new THREE.EdgesGeometry(frameBoxGeo);
    const frameWire = new THREE.LineSegments(frameEdges, this.frameWireMat);
    frameWire.renderOrder = 30;
    this.spinGroup.add(frameWire);
    frameBoxGeo.dispose();

    // Subtle upper & lower horizontally spinning cyan holographic emitter rings
    const ringGeo = new THREE.TorusGeometry(1.45, 0.02, 8, 48);
    ringGeo.rotateX(Math.PI / 2);

    this.topRing = new THREE.Mesh(ringGeo, this.ringMat);
    this.topRing.position.y = 0.72;
    this.topRing.scale.set(1.15, 1, 0.42);
    this.topRing.renderOrder = 29;
    this.spinGroup.add(this.topRing);

    this.bottomRing = new THREE.Mesh(ringGeo, this.ringMat);
    this.bottomRing.position.y = -0.72;
    this.bottomRing.scale.set(1.15, 1, 0.42);
    this.bottomRing.renderOrder = 29;
    this.spinGroup.add(this.bottomRing);

    // Corner holo-bars flanking the 3D display
    const barGeo = new THREE.BoxGeometry(0.055, planeH + 0.24, 0.055);
    for (const sx of [-1, 1]) {
      const bar = new THREE.Mesh(barGeo, this.frameMat);
      bar.position.set(sx * (planeW * 0.5 + 0.16), 0, 0);
      bar.renderOrder = 30;
      this.spinGroup.add(bar);
    }

    this.holoLight = new THREE.PointLight(0x00f5ff, 0, 9, 1.5);
    this.holoLight.position.set(0, 0, 0.5);
    this.group.add(this.holoLight);

    this.renderLabel(1);
  }

  get active(): boolean {
    return this._active;
  }

  get level(): number {
    return this._level;
  }

  get text(): string {
    return this._text;
  }

  get remaining(): number {
    return this._remaining;
  }

  private renderBackingPlate(): void {
    const ctx = this.plateCanvas.getContext('2d');
    if (!ctx) return;

    const w = this.plateCanvas.width;
    const h = this.plateCanvas.height;
    ctx.clearRect(0, 0, w, h);

    // Translucent dark-cyan holographic backing plate so text stays razor-sharp against bright neon
    ctx.fillStyle = 'rgba(2, 22, 36, 0.64)';
    ctx.fillRect(16, 16, w - 32, h - 32);

    const bgGrad = ctx.createRadialGradient(w * 0.5, h * 0.5, 24, w * 0.5, h * 0.5, w * 0.48);
    bgGrad.addColorStop(0, 'rgba(0, 235, 255, 0.22)');
    bgGrad.addColorStop(0.7, 'rgba(0, 145, 195, 0.10)');
    bgGrad.addColorStop(1, 'rgba(0, 60, 100, 0.04)');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(16, 16, w - 32, h - 32);

    // Crisp horizontal holographic scanlines
    ctx.fillStyle = 'rgba(0, 245, 255, 0.14)';
    for (let y = 24; y < h - 24; y += 8) {
      ctx.fillRect(28, y, w - 56, 2);
    }

    // Corner brackets
    ctx.strokeStyle = 'rgba(0, 250, 255, 0.96)';
    ctx.lineWidth = 6;
    const pad = 26;
    const brk = 40;
    ctx.beginPath();
    // Top-left
    ctx.moveTo(pad, pad + brk);
    ctx.lineTo(pad, pad);
    ctx.lineTo(pad + brk, pad);
    // Top-right
    ctx.moveTo(w - pad - brk, pad);
    ctx.lineTo(w - pad, pad);
    ctx.lineTo(w - pad, pad + brk);
    // Bottom-left
    ctx.moveTo(pad, h - pad - brk);
    ctx.lineTo(pad, h - pad);
    ctx.lineTo(pad + brk, h - pad);
    // Bottom-right
    ctx.moveTo(w - pad - brk, h - pad);
    ctx.lineTo(w - pad, h - pad);
    ctx.lineTo(w - pad, h - pad - brk);
    ctx.stroke();
  }

  private renderLabel(level: number): void {
    const ctx = this.textCtx;
    if (!ctx) return;

    const w = this.textCanvas.width;
    const h = this.textCanvas.height;
    ctx.clearRect(0, 0, w, h);

    // Main holographic text: "Level 1" / "Level 2" / "Level 3"
    const label = `Level ${level}`;
    this._text = label;

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '700 136px "Audiowide", "ChakraPetch", sans-serif';

    ctx.lineWidth = 10;
    ctx.strokeStyle = 'rgba(0, 48, 72, 0.92)';
    ctx.strokeText(label, w * 0.5, h * 0.5 + 4);

    ctx.shadowColor = 'rgba(0, 245, 255, 0.95)';
    ctx.shadowBlur = 24;
    ctx.fillStyle = '#00f5ff';
    ctx.fillText(label, w * 0.5, h * 0.5 + 4);

    ctx.shadowBlur = 8;
    ctx.fillStyle = '#d8ffff';
    ctx.fillText(label, w * 0.5, h * 0.5 + 4);

    ctx.shadowBlur = 0;
    this.textTexture.needsUpdate = true;
  }

  private syncTextFacing(): void {
    // textGroup is mounted directly on the camera-facing root group, so locking its
    // rotation to (0, 0, 0) guarantees "Level 1", "Level 2", and "Level 3" always
    // face forward toward the player/camera while the outer frame spins horizontally.
    this.textGroup.rotation.set(0, 0, 0);
  }

  show(level: number, duration = 5.0): void {
    this._level = level;
    this._duration = Math.max(0.5, duration);
    this._remaining = this._duration;
    this._active = true;
    this.renderLabel(level);
    this.spinGroup.rotation.set(0, 0, 0);
    this.syncTextFacing();
    this.group.visible = true;
    this.group.scale.set(1, 0.08, 1);
    this.holoLight.intensity = 2.4;
  }

  hide(): void {
    this._active = false;
    this._remaining = 0;
    this.group.visible = false;
    this.holoLight.intensity = 0;
  }

  update(dt: number, elapsed: number): void {
    if (!this._active) return;

    this._remaining -= dt;
    if (this._remaining <= 0) {
      this.hide();
      return;
    }

    const age = this._duration - this._remaining;
    const fadeIn = Math.min(1, age / 0.32);
    const fadeOut = Math.min(1, this._remaining / 0.45);
    const envelope = fadeIn * fadeOut;

    // Subtle holographic flicker + smooth vertical materialize
    const flicker = 0.93 + Math.sin(elapsed * 38) * 0.04 + Math.sin(elapsed * 13) * 0.03;
    const scaleY = 0.08 + 0.92 * (1 - Math.pow(1 - fadeIn, 3));
    this.group.scale.set(1, scaleY, 1);
    this.group.position.y = 0.32 + Math.sin(elapsed * 2.4) * 0.06;

    // Slow horizontal spin around the Y axis (rings stay cleanly horizontal)
    this.spinGroup.rotation.y += dt * 0.72;
    this.syncTextFacing();
    this.topRing.rotation.y += dt * 1.1;
    this.bottomRing.rotation.y -= dt * 1.1;

    this.plateMat.opacity = 0.92 * envelope * flicker;
    this.primaryMat.opacity = 0.96 * envelope * flicker;
    this.echoMat.opacity = 0.28 * envelope * flicker;
    this.frameMat.opacity = 0.72 * envelope * flicker;
    this.frameWireMat.opacity = 0.78 * envelope * flicker;
    this.ringMat.opacity = 0.58 * envelope * flicker;
    this.holoLight.intensity = 2.4 * envelope * flicker;
  }
}
