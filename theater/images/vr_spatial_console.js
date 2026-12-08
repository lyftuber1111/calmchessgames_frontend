/**
 * Procedural WebXR Theater Graphic Module: vr_spatial_console.js
 * Stored in theater/images/ and loaded through TheaterObjectPool.
 *
 * Floating 3D interactive WebXR control panel with timeline scrubber and laser-pointer buttons.
 */

import * as THREE from 'three';

export const metadata = {
  id: 'vr_spatial_console',
  name: 'WebXR Floating Spatial Control Console',
  category: 'xr_ui',
  version: '2.0.0'
};

export const VR_SEEK_RECT = { x: 0.04, y: 0.14, w: 0.92, h: 0.18 };

export function createVrSpatialConsole(options = {}) {
  const { formatTime = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}` } = options;

  const rootGroup = new THREE.Group();
  rootGroup.name = 'VRSpatialConsole';
  rootGroup.visible = false;

  const vrHudCanvas = document.createElement('canvas');
  vrHudCanvas.width = 1024;
  vrHudCanvas.height = 200;
  const vrHudCtx = vrHudCanvas.getContext('2d');
  const vrHudTexture = new THREE.CanvasTexture(vrHudCanvas);
  vrHudTexture.colorSpace = THREE.SRGBColorSpace;

  const vrPanelGeo = new THREE.PlaneGeometry(3.2, 0.625);
  const vrPanelMat = new THREE.MeshBasicMaterial({
    map: vrHudTexture,
    transparent: true,
    side: THREE.DoubleSide,
    fog: false
  });
  const vrPanelMesh = new THREE.Mesh(vrPanelGeo, vrPanelMat);
  vrPanelMesh.name = 'VRControlPanel';
  rootGroup.add(vrPanelMesh);

  const buttons = [
    { id: 'play', x: 0.03, y: 0.44, w: 0.12, h: 0.42 },
    { id: 'rew', x: 0.16, y: 0.44, w: 0.09, h: 0.42 },
    { id: 'fwd', x: 0.26, y: 0.44, w: 0.09, h: 0.42 },
    { id: 'movie', x: 0.36, y: 0.44, w: 0.13, h: 0.42 },
    { id: 'mute', x: 0.50, y: 0.44, w: 0.11, h: 0.42 },
    { id: 'seat', x: 0.62, y: 0.44, w: 0.11, h: 0.42 },
    { id: 'lights', x: 0.74, y: 0.44, w: 0.11, h: 0.42 },
    { id: 'exit', x: 0.86, y: 0.44, w: 0.11, h: 0.42 }
  ];

  function getButtonLabel(id, state) {
    switch (id) {
      case 'play': return state.paused ? 'PLAY' : 'PAUSE';
      case 'rew': return '-10s';
      case 'fwd': return '+10s';
      case 'movie': return 'MOVIE';
      case 'mute': return state.muted ? 'UNMUTE' : 'MUTE';
      case 'seat': return 'SEAT';
      case 'lights': return 'LIGHTS';
      case 'exit': return 'EXIT XR';
      default: return id.toUpperCase();
    }
  }

  function draw(state) {
    if (!vrHudCtx || !state) return;
    const W = vrHudCanvas.width;
    const H = vrHudCanvas.height;
    vrHudCtx.clearRect(0, 0, W, H);

    vrHudCtx.fillStyle = 'rgba(15, 10, 20, 0.90)';
    vrHudCtx.strokeStyle = 'rgba(255, 215, 0, 0.55)';
    vrHudCtx.lineWidth = 4;
    vrHudCtx.beginPath();
    vrHudCtx.roundRect(6, 6, W - 12, H - 12, 26);
    vrHudCtx.fill();
    vrHudCtx.stroke();

    const sx = VR_SEEK_RECT.x * W;
    const sy = VR_SEEK_RECT.y * H;
    const sw = VR_SEEK_RECT.w * W;
    const sh = VR_SEEK_RECT.h * H;
    const dur = Number.isFinite(state.duration) && state.duration > 0 ? state.duration : 32;
    const frac = THREE.MathUtils.clamp((state.currentTime || 0) / dur, 0, 1);

    vrHudCtx.fillStyle = 'rgba(255, 255, 255, 0.16)';
    vrHudCtx.beginPath();
    vrHudCtx.roundRect(sx, sy + sh * 0.3, sw, sh * 0.4, 10);
    vrHudCtx.fill();

    vrHudCtx.fillStyle = '#ffd700';
    vrHudCtx.beginPath();
    vrHudCtx.roundRect(sx, sy + sh * 0.3, Math.max(12, sw * frac), sh * 0.4, 10);
    vrHudCtx.fill();

    vrHudCtx.fillStyle = '#f5e6c4';
    vrHudCtx.font = '700 22px "Segoe UI", system-ui, sans-serif';
    vrHudCtx.textAlign = 'left';
    vrHudCtx.fillText(state.headerText || 'GRAND CINEMA', sx, sy - 2, sw * 0.72);
    vrHudCtx.textAlign = 'right';
    vrHudCtx.fillText(`${formatTime(state.currentTime || 0)} / ${formatTime(dur)}`, sx + sw, sy - 2);

    buttons.forEach((btn) => {
      const bx = btn.x * W;
      const by = btn.y * H;
      const bw = btn.w * W;
      const bh = btn.h * H;
      const isHovered = state.hoveredButtonId === btn.id;
      const isPrimary = btn.id === 'play';

      vrHudCtx.fillStyle = isHovered
        ? '#ffd700'
        : isPrimary
          ? 'rgba(255, 215, 0, 0.85)'
          : 'rgba(92, 16, 30, 0.86)';
      vrHudCtx.strokeStyle = isHovered ? '#ffffff' : 'rgba(255, 215, 0, 0.45)';
      vrHudCtx.lineWidth = 3;
      vrHudCtx.beginPath();
      vrHudCtx.roundRect(bx, by, bw, bh, 16);
      vrHudCtx.fill();
      vrHudCtx.stroke();

      vrHudCtx.fillStyle = isHovered || isPrimary ? '#120b05' : '#fff8dc';
      vrHudCtx.font = '800 22px "Segoe UI", system-ui, sans-serif';
      vrHudCtx.textAlign = 'center';
      vrHudCtx.textBaseline = 'middle';
      vrHudCtx.fillText(getButtonLabel(btn.id, state), bx + bw * 0.5, by + bh * 0.52);
    });

    vrHudTexture.needsUpdate = true;
  }

  function hitTestUv(uv) {
    if (!uv) return null;
    const u = uv.x;
    const v = 1 - uv.y;
    if (
      u >= VR_SEEK_RECT.x &&
      u <= VR_SEEK_RECT.x + VR_SEEK_RECT.w &&
      v >= VR_SEEK_RECT.y - 0.04 &&
      v <= VR_SEEK_RECT.y + VR_SEEK_RECT.h + 0.04
    ) {
      const frac = THREE.MathUtils.clamp((u - VR_SEEK_RECT.x) / VR_SEEK_RECT.w, 0, 1);
      return { type: 'seek', frac };
    }
    for (const btn of buttons) {
      if (u >= btn.x && u <= btn.x + btn.w && v >= btn.y && v <= btn.y + btn.h) {
        return { type: 'button', id: btn.id };
      }
    }
    return null;
  }

  function dispose() {
    vrPanelGeo.dispose();
    vrPanelMat.dispose();
    vrHudTexture.dispose();
  }

  rootGroup.userData.controller = {
    panelMesh: vrPanelMesh,
    draw,
    hitTestUv,
    dispose
  };

  return rootGroup;
}
