import * as THREE from 'three';

const BASE_RING_RADIUS = 10.2;
const ROOM_HEIGHT = 5.2;

const WAVE_ROOM_THEMES = {
  1: {
    tileBase: '#d8e6f4', tileInner: '#f4fbff', tileRim: '#b8e8ff', grout: '#06080d',
    emissive: 0xcceeff, emissiveInt: 0.24, fog: 0x0c1522, fogDensity: 0.011, curve: 0x00f0ff,
  },
  2: {
    tileBase: '#183454', tileInner: '#2b5e8f', tileRim: '#5ce1ff', grout: '#04060a',
    emissive: 0x2aa8ff, emissiveInt: 0.28, fog: 0x071324, fogDensity: 0.013, curve: 0x00e5ff,
  },
  3: {
    tileBase: '#2a1842', tileInner: '#522b7d', tileRim: '#c77dff', grout: '#050309',
    emissive: 0xa64dff, emissiveInt: 0.28, fog: 0x120820, fogDensity: 0.013, curve: 0x00f5ff,
  },
};

export class ArenaScene {
  constructor(scene) {
    this.scene = scene;
    this.mode = 'desktop';
    this.wave = 1;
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

    this._initTileTextures();
    this._initRoom();
    this._initCurvesAndAR();
    this._initBoard();
    this._lastBoardText = '';
    this.applyMode('desktop', { wave: 1 }, false);
  }

  _initTileTextures() {
    this._tileCanvas = document.createElement('canvas');
    this._tileCanvas.width = 512;
    this._tileCanvas.height = 512;
    this._tileCtx = this._tileCanvas.getContext('2d');

    const makeTex = (rx, ry) => {
      const tex = new THREE.CanvasTexture(this._tileCanvas);
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(rx, ry);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 4;
      return tex;
    };
    this._wallTex = makeTex(6, 1.5);
    this._floorCeilTex = makeTex(6, 6);
    this._arTex = makeTex(2, 2);
  }

  _paintTiles(theme) {
    const ctx = this._tileCtx, size = 512, cells = 4, step = size / cells, grout = 6;
    ctx.fillStyle = theme.grout;
    ctx.fillRect(0, 0, size, size);
    for (let y = 0; y < cells; y++) {
      for (let x = 0; x < cells; x++) {
        const px = x * step + grout * 0.5, py = y * step + grout * 0.5, s = step - grout;
        const grad = ctx.createRadialGradient(px + s * 0.5, py + s * 0.5, s * 0.08, px + s * 0.5, py + s * 0.5, s * 0.72);
        grad.addColorStop(0, theme.tileInner);
        grad.addColorStop(1, theme.tileBase);
        ctx.fillStyle = grad;
        ctx.fillRect(px, py, s, s);
        ctx.strokeStyle = theme.tileRim;
        ctx.lineWidth = 1.5;
        ctx.strokeRect(px + 2, py + 2, s - 4, s - 4);
      }
    }
    this._wallTex.needsUpdate = this._floorCeilTex.needsUpdate = this._arTex.needsUpdate = true;
  }

  _initRoom() {
    const roomGeom = new THREE.BoxGeometry(BASE_RING_RADIUS * 2, ROOM_HEIGHT, BASE_RING_RADIUS * 2);
    this._wallMat = new THREE.MeshStandardMaterial({
      map: this._wallTex, emissiveMap: this._wallTex, emissive: 0xcceeff,
      emissiveIntensity: 0.24, roughness: 0.34, metalness: 0.16, side: THREE.BackSide,
    });
    this._floorCeilMat = new THREE.MeshStandardMaterial({
      map: this._floorCeilTex, emissiveMap: this._floorCeilTex, emissive: 0xcceeff,
      emissiveIntensity: 0.24, roughness: 0.3, metalness: 0.18, side: THREE.BackSide,
    });
    this._geoms.push(roomGeom);
    this._mats.push(this._wallMat, this._floorCeilMat);

    const mats = [this._wallMat, this._wallMat, this._floorCeilMat, this._floorCeilMat, this._wallMat, this._wallMat];
    this.roomMesh = new THREE.Mesh(roomGeom, mats);
    this.roomMesh.position.y = ROOM_HEIGHT * 0.5;
    this.perimeterGroup.add(this.roomMesh);
  }

  _initCurvesAndAR() {
    const floorRingGeom = new THREE.RingGeometry(1.55, 1.68, 48).rotateX(-Math.PI / 2);
    const outerRingGeom = new THREE.RingGeometry(9.6, 9.85, 64).rotateX(-Math.PI / 2);
    const haloGeom = new THREE.TorusGeometry(BASE_RING_RADIUS * 0.96, 0.06, 8, 64);
    const arDiscGeom = new THREE.CircleGeometry(1.26, 40).rotateX(-Math.PI / 2);
    const arRingGeom = new THREE.RingGeometry(1.22, 1.34, 40).rotateX(-Math.PI / 2);
    this._geoms.push(floorRingGeom, outerRingGeom, haloGeom, arDiscGeom, arRingGeom);

    this._accentMat = new THREE.MeshBasicMaterial({ color: 0x00f0ff, side: THREE.DoubleSide, transparent: true, opacity: 0.88 });
    this._arDiscMat = new THREE.MeshBasicMaterial({ map: this._arTex, transparent: true, opacity: 0.36, side: THREE.DoubleSide });
    this._arPadMat = new THREE.MeshBasicMaterial({ color: 0x00f0ff, side: THREE.DoubleSide, transparent: true, opacity: 0.72 });
    this._mats.push(this._accentMat, this._arDiscMat, this._arPadMat);

    const floorRing = new THREE.Mesh(floorRingGeom, this._accentMat);
    floorRing.position.y = 0.02;
    this.opaqueGroup.add(floorRing);

    const outerRing = new THREE.Mesh(outerRingGeom, this._accentMat);
    outerRing.position.y = 0.02;
    this.halo = new THREE.Mesh(haloGeom, this._accentMat);
    this.halo.rotation.x = Math.PI / 2;
    this.halo.position.y = ROOM_HEIGHT - 0.25;
    this.perimeterGroup.add(outerRing, this.halo);

    const arDisc = new THREE.Mesh(arDiscGeom, this._arDiscMat);
    arDisc.position.y = 0.01;
    const arRing = new THREE.Mesh(arRingGeom, this._arPadMat);
    arRing.position.y = 0.018;
    this.arPadGroup.add(arDisc, arRing);
    this.arPadGroup.visible = false;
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
    const nextWave = (levelCfg && levelCfg.wave) || this.wave || 1;
    const theme = WAVE_ROOM_THEMES[nextWave] || WAVE_ROOM_THEMES[1];
    if (nextWave !== this.wave || !this._paintedOnce) {
      this.wave = nextWave;
      this._paintedOnce = true;
      this._paintTiles(theme);
    }

    this._wallMat.emissive.setHex(theme.emissive);
    this._wallMat.emissiveIntensity = theme.emissiveInt;
    this._floorCeilMat.emissive.setHex(theme.emissive);
    this._floorCeilMat.emissiveIntensity = theme.emissiveInt;
    this._accentMat.color.setHex(theme.curve);
    this._arPadMat.color.setHex(theme.curve);

    const isAR = mode === 'arcore';
    this.opaqueGroup.visible = !isAR;
    this.arPadGroup.visible = isAR;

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
    this.scene.fog = new THREE.FogExp2(theme.fog, theme.fogDensity);
    this.scene.background = null;
    this.board.position.set(0, 3.45, -7.2 + pullCloser);
    this.board.scale.setScalar(1.0);
  }

  setAnchor(pos) { this.root.position.copy(pos); }
  resetAnchor() { this.root.position.set(0, 0, 0); }

  updateBoard(mode, wave, score, shield, alertTag = '') {
    const key = `${mode}|${wave}|${score}|${shield}|${alertTag}`;
    if (key === this._lastBoardText || !this._boardCtx) return;
    this._lastBoardText = key;
    const ctx = this._boardCtx;
    ctx.clearRect(0, 0, 512, 112);
    ctx.fillStyle = 'rgba(6, 12, 26, 0.84)';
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
    if (this.opaqueGroup.visible) this.halo.rotation.z = elapsed * 0.14;
  }

  dispose() {
    this.scene.remove(this.root);
    this._wallTex.dispose(); this._floorCeilTex.dispose(); this._arTex.dispose(); this._boardTex.dispose();
    this._geoms.forEach((g) => g.dispose());
    this._mats.forEach((m) => m.dispose());
  }
}
