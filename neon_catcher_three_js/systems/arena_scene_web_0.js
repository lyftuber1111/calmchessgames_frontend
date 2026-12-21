import * as THREE from 'three';

const MODE_PALETTES = {
  desktop: { accent: 0x00f0ff, fog: 0x070a14, fogDensity: 0.022 },
  mobile: { accent: 0x00f0ff, fog: 0x070a14, fogDensity: 0.022 },
  vr: { accent: 0x00f5d4, fog: 0x050812, fogDensity: 0.018 },
  arcore: { accent: 0x00f5a0, fog: null, fogDensity: 0 },
};

const BASE_RING_RADIUS = 10.2;

export class ArenaScene {
  constructor(scene) {
    this.scene = scene;
    this.mode = 'desktop';
    this.isLandscape = false;
    this._geoms = [];
    this._mats = [];

    this.root = new THREE.Group();
    this.opaqueGroup = new THREE.Group();
    this.perimeterGroup = new THREE.Group();
    this.arPadGroup = new THREE.Group();
    this.opaqueGroup.add(this.perimeterGroup);
    this.root.add(this.opaqueGroup, this.arPadGroup);
    scene.add(this.root);

    this.grid = new THREE.GridHelper(32, 32, 0x00f0ff, 0x1c2541);
    this.opaqueGroup.add(this.grid);

    const floorRingGeom = new THREE.RingGeometry(1.55, 1.68, 48).rotateX(-Math.PI / 2);
    const outerRingGeom = new THREE.RingGeometry(9.6, 9.85, 64).rotateX(-Math.PI / 2);
    const haloGeom = new THREE.TorusGeometry(BASE_RING_RADIUS, 0.06, 8, 64);
    const arRingGeom = new THREE.RingGeometry(1.15, 1.28, 40).rotateX(-Math.PI / 2);
    this._geoms.push(floorRingGeom, outerRingGeom, haloGeom, arRingGeom);

    this._accentMat = new THREE.MeshBasicMaterial({ color: 0x00f0ff, side: THREE.DoubleSide, transparent: true, opacity: 0.85 });
    this._arPadMat = new THREE.MeshBasicMaterial({ color: 0x00f5a0, side: THREE.DoubleSide, transparent: true, opacity: 0.65 });
    this._mats.push(this._accentMat, this._arPadMat);

    const floorRing = new THREE.Mesh(floorRingGeom, this._accentMat);
    floorRing.position.y = 0.02;
    this.opaqueGroup.add(floorRing);

    const outerRing = new THREE.Mesh(outerRingGeom, this._accentMat);
    outerRing.position.y = 0.02;
    this.halo = new THREE.Mesh(haloGeom, this._accentMat);
    this.halo.rotation.x = Math.PI / 2;
    this.halo.position.y = 4.9;
    this.perimeterGroup.add(outerRing, this.halo);

    const arRing = new THREE.Mesh(arRingGeom, this._arPadMat);
    arRing.position.y = 0.015;
    this.arPadGroup.add(arRing);
    this.arPadGroup.visible = false;

    this._initBoard();
    this._lastBoardText = '';
    this.applyMode('desktop', null, false);
  }

  _initBoard() {
    this._boardCanvas = document.createElement('canvas');
    this._boardCanvas.width = 512;
    this._boardCanvas.height = 112;
    this._boardCtx = this._boardCanvas.getContext('2d');
    this._boardTex = new THREE.CanvasTexture(this._boardCanvas);
    this._boardTex.colorSpace = THREE.SRGBColorSpace;
    const geom = new THREE.PlaneGeometry(3.2, 0.7);
    const mat = new THREE.MeshBasicMaterial({ map: this._boardTex, transparent: true, depthWrite: false });
    this._geoms.push(geom);
    this._mats.push(mat);
    this.board = new THREE.Mesh(geom, mat);
    this.board.position.set(0, 3.45, -7.2);
    this.root.add(this.board);
  }

  applyMode(mode, levelCfg = null, isLandscape = false) {
    this.mode = mode;
    this.isLandscape = !!isLandscape;
    const pal = MODE_PALETTES[mode] || MODE_PALETTES.desktop;
    const isAR = mode === 'arcore';
    this.opaqueGroup.visible = !isAR;
    this.arPadGroup.visible = isAR;
    this._accentMat.color.setHex(pal.accent);

    if (isAR) {
      this.scene.fog = null;
      this.scene.background = null;
      this.board.position.set(0, 2.35, -4.4);
      this.board.scale.setScalar(0.72);
      return;
    }

    const pullCloser = mode === 'mobile' && this.isLandscape
      ? ((levelCfg && levelCfg.layout && levelCfg.layout.landscapeDistOffset) || 2.0)
      : 0;
    const perimeterScale = Math.max(0.68, (BASE_RING_RADIUS - pullCloser) / BASE_RING_RADIUS);
    this.perimeterGroup.scale.set(perimeterScale, 1, perimeterScale);
    this.grid.position.z = pullCloser;

    this.scene.fog = new THREE.FogExp2(pal.fog, pal.fogDensity);
    this.scene.background = null;
    this.board.position.set(0, 3.45, -7.2 + pullCloser);
    this.board.scale.setScalar(1.0);
  }

  setAnchor(pos) {
    this.root.position.copy(pos);
  }

  resetAnchor() {
    this.root.position.set(0, 0, 0);
  }

  updateBoard(mode, wave, score, shield, alertTag = '') {
    const key = `${mode}|${wave}|${score}|${shield}|${alertTag}`;
    if (key === this._lastBoardText || !this._boardCtx) return;
    this._lastBoardText = key;
    const ctx = this._boardCtx;
    ctx.clearRect(0, 0, 512, 112);
    ctx.fillStyle = 'rgba(6, 12, 26, 0.82)';
    ctx.strokeStyle = alertTag ? '#ff1e56' : '#00f0ff';
    ctx.lineWidth = 4;
    ctx.fillRect(4, 4, 504, 104);
    ctx.strokeRect(4, 4, 504, 104);
    ctx.fillStyle = '#e8fcff';
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`NEON CATCHER • ${mode.toUpperCase()} • WAVE ${wave}`, 256, 44);
    ctx.fillStyle = alertTag ? '#ff4d79' : '#00f5d4';
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillText(`SCORE ${score}   |   SHIELD ${shield}%${alertTag}`, 256, 84);
    this._boardTex.needsUpdate = true;
  }

  update(_dt, elapsed) {
    if (this.opaqueGroup.visible) {
      this.halo.rotation.z = elapsed * 0.14;
    }
  }

  dispose() {
    this.scene.remove(this.root);
    this.grid.dispose();
    this._boardTex.dispose();
    this._geoms.forEach((g) => g.dispose());
    this._mats.forEach((m) => m.dispose());
  }
}
