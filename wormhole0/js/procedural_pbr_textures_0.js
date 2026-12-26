/**
 * Wormhole XR - Startup 512x512 Procedural Canvas PBR Texture Suite
 * Drawn once on off-screen 512x512 HTML canvases at startup and cached globally:
 *  1. Brushed dark titanium base color (albedoMap)
 *  2. Micro-panel seam & rivet bump/normal map (normalMap via Sobel operator)
 *  3. Shiny-vs-matte metallic/roughness plate map (roughnessMap / metalnessMap)
 *  4. Glowing hex-circuit emissive light mask (emissiveMap)
 *
 * Shared across player ships/cockpit, enemies, bosses, wormhole clamps, and orbital megastructures.
 * Zero network texture downloads, zero per-frame allocations.
 *
 * Calm Chess Games / Wormhole XR (C) 2026
 */

import * as THREE from 'three';

let _cachedPBRSuite = null;

function makeCanvas(size = 512) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  return c;
}

function drawPanelGrid(ctx, size, callback) {
  const panels = [
    [0, 0, 256, 170],
    [256, 0, 256, 170],
    [0, 170, 170, 172],
    [170, 170, 342, 172],
    [0, 342, 300, 170],
    [300, 342, 212, 170]
  ];
  panels.forEach((p, idx) => callback(p[0], p[1], p[2], p[3], idx));
}

function generateAlbedoCanvas(size = 512) {
  const c = makeCanvas(size);
  const ctx = c.getContext('2d');

  // Base brushed dark titanium gradient
  ctx.fillStyle = '#242e3b';
  ctx.fillRect(0, 0, size, size);

  // Subtle per-panel tonal variation
  const shades = ['#283342', '#202a36', '#2e3a4a', '#1e2733', '#2a3645', '#232e3c'];
  drawPanelGrid(ctx, size, (x, y, w, h, idx) => {
    ctx.fillStyle = shades[idx % shades.length];
    ctx.fillRect(x + 2, y + 2, w - 4, h - 4);
  });

  // Directional brushed titanium grain streaks
  for (let i = 0; i < 1800; i++) {
    const y = (i * 37) % size;
    const x = (i * 113) % size;
    const len = 24 + ((i * 29) % 90);
    const bright = (i % 2 === 0);
    ctx.fillStyle = bright ? 'rgba(180, 210, 235, 0.045)' : 'rgba(6, 10, 16, 0.065)';
    ctx.fillRect(x, y, len, 1);
  }

  // Dark recessed armor panel seams + beveled highlights + micro rivets
  drawPanelGrid(ctx, size, (x, y, w, h) => {
    ctx.strokeStyle = '#0c1118';
    ctx.lineWidth = 4;
    ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);

    ctx.strokeStyle = 'rgba(155, 200, 230, 0.22)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x + 4, y + 4, w - 8, h - 8);

    // Corner micro-rivets
    const offsets = [[12, 12], [w - 12, 12], [12, h - 12], [w - 12, h - 12]];
    ctx.fillStyle = '#4f637a';
    offsets.forEach(([ox, oy]) => {
      ctx.beginPath();
      ctx.arc(x + ox, y + oy, 2.5, 0, Math.PI * 2);
      ctx.fill();
    });
  });

  return c;
}

function generateHeightAndNormalCanvas(size = 512) {
  const hCanvas = makeCanvas(size);
  const hCtx = hCanvas.getContext('2d');
  hCtx.fillStyle = '#888888';
  hCtx.fillRect(0, 0, size, size);

  // Subtle horizontal brushed micro-grooves
  for (let y = 0; y < size; y += 2) {
    const v = 126 + ((y * 17) % 14);
    hCtx.fillStyle = `rgb(${v},${v},${v})`;
    hCtx.fillRect(0, y, size, 1);
  }

  // Deep dark panel seams & raised bevel lips
  drawPanelGrid(hCtx, size, (x, y, w, h) => {
    hCtx.fillStyle = '#a4a4a4';
    hCtx.fillRect(x + 4, y + 4, w - 8, h - 8);

    hCtx.strokeStyle = '#181818';
    hCtx.lineWidth = 5;
    hCtx.strokeRect(x + 1, y + 1, w - 2, h - 2);

    // Raised rivets
    const offsets = [[12, 12], [w - 12, 12], [12, h - 12], [w - 12, h - 12]];
    hCtx.fillStyle = '#dcdcdc';
    offsets.forEach(([ox, oy]) => {
      hCtx.beginPath();
      hCtx.arc(x + ox, y + oy, 3, 0, Math.PI * 2);
      hCtx.fill();
    });
  });

  // Sobel filter -> Tangent-space RGB Normal Map
  const hData = hCtx.getImageData(0, 0, size, size).data;
  const nCanvas = makeCanvas(size);
  const nCtx = nCanvas.getContext('2d');
  const nImg = nCtx.createImageData(size, size);
  const out = nImg.data;
  const strength = 2.4;

  const sample = (x, y) => {
    const xx = (x + size) % size;
    const yy = (y + size) % size;
    return hData[(yy * size + xx) * 4] / 255.0;
  };

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const tl = sample(x - 1, y - 1);
      const t  = sample(x,     y - 1);
      const tr = sample(x + 1, y - 1);
      const l  = sample(x - 1, y);
      const r  = sample(x + 1, y);
      const bl = sample(x - 1, y + 1);
      const b  = sample(x,     y + 1);
      const br = sample(x + 1, y + 1);

      const dx = (tr + 2 * r + br) - (tl + 2 * l + bl);
      const dy = (bl + 2 * b + br) - (tl + 2 * t + tr);
      let nx = -dx * strength;
      let ny = -dy * strength;
      let nz = 1.0;
      const invLen = 1.0 / Math.sqrt(nx * nx + ny * ny + nz * nz);
      nx *= invLen;
      ny *= invLen;
      nz *= invLen;

      const idx = (y * size + x) * 4;
      out[idx + 0] = Math.round((nx * 0.5 + 0.5) * 255);
      out[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      out[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      out[idx + 3] = 255;
    }
  }
  nCtx.putImageData(nImg, 0, 0);
  return nCanvas;
}

function generateRoughnessMetalnessCanvas(size = 512) {
  const c = makeCanvas(size);
  const ctx = c.getContext('2d');

  // Matte dark hull interior (higher roughness ~0.62)
  ctx.fillStyle = '#9c9c9c';
  ctx.fillRect(0, 0, size, size);

  drawPanelGrid(ctx, size, (x, y, w, h, idx) => {
    // Alternate matte and semi-satin titanium armor plates
    ctx.fillStyle = idx % 2 === 0 ? '#888888' : '#a8a8a8';
    ctx.fillRect(x + 6, y + 6, w - 12, h - 12);

    // Shiny polished metallic beveled edges (low roughness ~0.18 -> dark)
    ctx.strokeStyle = '#303030';
    ctx.lineWidth = 4;
    ctx.strokeRect(x + 5, y + 5, w - 10, h - 10);

    // Deep matte seams (high roughness)
    ctx.strokeStyle = '#dcdcdc';
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
  });

  return c;
}

function generateHexCircuitEmissiveCanvas(size = 512) {
  const c = makeCanvas(size);
  const ctx = c.getContext('2d');

  // Black non-emissive base
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, size, size);

  // Subtle glowing hex-circuit lattice lines
  const hexR = 26;
  const dx = hexR * 1.5;
  const dy = hexR * Math.sqrt(3);

  ctx.strokeStyle = 'rgba(200, 245, 255, 0.35)';
  ctx.lineWidth = 1.5;

  for (let col = -1; col < size / dx + 2; col++) {
    for (let row = -1; row < size / dy + 2; row++) {
      // Sparse glowing hex clusters so hulls look sci-fi & high-contrast without washing out
      if (((col * 7 + row * 13) & 3) !== 0) continue;
      const cx = col * dx;
      const cy = row * dy + ((col & 1) ? dy * 0.5 : 0);
      ctx.beginPath();
      for (let k = 0; k < 6; k++) {
        const a = (k * Math.PI) / 3;
        const px = cx + Math.cos(a) * (hexR * 0.78);
        const py = cy + Math.sin(a) * (hexR * 0.78);
        if (k === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();

      // Bright node dot at select hex centers
      if (((col + row) % 3) === 0) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
        ctx.beginPath();
        ctx.arc(cx, cy, 2.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // Crisp glowing energy conduit strips along select panel seams
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)';
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.moveTo(20, 170); ctx.lineTo(240, 170);
  ctx.moveTo(276, 342); ctx.lineTo(492, 342);
  ctx.moveTo(256, 20); ctx.lineTo(256, 150);
  ctx.stroke();

  return c;
}

function wrapRepeat(tex, repeatX = 2, repeatY = 2, isSRGB = false) {
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  if (isSRGB && 'colorSpace' in tex) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates and caches the startup 512x512 procedural Canvas PBR texture suite.
 */
export function getSharedProceduralPBRTextures() {
  if (_cachedPBRSuite) return _cachedPBRSuite;

  const size = 512;
  const albedoCanvas = generateAlbedoCanvas(size);
  const normalCanvas = generateHeightAndNormalCanvas(size);
  const roughnessCanvas = generateRoughnessMetalnessCanvas(size);
  const emissiveCanvas = generateHexCircuitEmissiveCanvas(size);

  const albedoMap = wrapRepeat(new THREE.CanvasTexture(albedoCanvas), 2, 2, true);
  const normalMap = wrapRepeat(new THREE.CanvasTexture(normalCanvas), 2, 2, false);
  const roughnessMap = wrapRepeat(new THREE.CanvasTexture(roughnessCanvas), 2, 2, false);
  const emissiveMap = wrapRepeat(new THREE.CanvasTexture(emissiveCanvas), 2, 2, true);

  _cachedPBRSuite = {
    size,
    albedoMap,
    normalMap,
    roughnessMap,
    metalnessMap: roughnessMap,
    emissiveMap,
    applyToMaterial(mat, opts = {}) {
      if (!mat || !(mat.isMeshStandardMaterial || mat.isMeshPhysicalMaterial)) return mat;
      if (mat.userData && mat.userData.ignoreSharedPBR) return mat;
      if (!mat.map) mat.map = albedoMap;
      if (!mat.normalMap) {
        mat.normalMap = normalMap;
        mat.normalScale = new THREE.Vector2(opts.normalScale || 0.85, opts.normalScale || 0.85);
      }
      if (!mat.roughnessMap) mat.roughnessMap = roughnessMap;
      if (!mat.emissiveMap && opts.useEmissive !== false) {
        mat.emissiveMap = emissiveMap;
        if (!mat.emissive || mat.emissive.getHex() === 0x000000) {
          mat.emissive = new THREE.Color(opts.emissiveHex || 0x00d4ff);
        }
        mat.emissiveIntensity = Math.max(mat.emissiveIntensity || 0, opts.emissiveIntensity || 0.35);
      }
      mat.needsUpdate = true;
      return mat;
    },
    applyToObject3D(root, opts = {}) {
      if (!root || typeof root.traverse !== 'function') return;
      root.traverse((obj) => {
        if (!obj.isMesh || !obj.material) return;
        if (obj.userData && (obj.userData.isDecal || obj.userData.isWormholeGraphic || obj.userData.ignoreSunLight)) return;
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        mats.forEach((m) => _cachedPBRSuite.applyToMaterial(m, opts));
      });
    }
  };

  if (typeof window !== 'undefined') {
    window.wormholeSharedPBR = _cachedPBRSuite;
  }
  return _cachedPBRSuite;
}
