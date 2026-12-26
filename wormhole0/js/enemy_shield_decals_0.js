/**
 * Universal 5-Decal Enemy Quantum Shield System (Wormhole0 — All Stages & Devices)
 * =================================================================================
 * Replaces the legacy plain blue sphere (`enemy_wave_shield_shell`) on ALL enemies
 * with the exact 5 independently code-toggleable shield decals from Stage 4's
 * Quantum Dreadnought (`dreadnaught_ripple_hit_0.js`):
 *
 *   1. `Decal_QuantumShield_Barrier`     — Translucent cyan hex energy barrier shell
 *   2. `Decal_QuantumShield_EmitterRing` — Equatorial glowing cyan emitter ring
 *   3. `hit_decal`                       — Discrete whole-hexagon ON/OFF switching + reboot flash
 *   4. `ripple_decal`                    — 3D vertex-displaced concentric shockwave ripple
 *   5. `decimate_decal`                  — Shatters/decimates the shield into all its 3D hexagon parts
 *
 * Every decal is a distinct named THREE.Mesh with `transparent: true`, `depthWrite: false`,
 * `side: THREE.DoubleSide`, `userData.isDecal = true`, `userData.decalType = 'shield'`,
 * and can be turned ON or OFF individually or as a group programmatically by code.
 *
 * Enemies that already include native 5-decal quantum shields (such as Stage 4's
 * `dreadnaught_ripple_hit_0`) reuse their native meshes without duplication.
 */

import * as THREE from 'three';

export const SHIELD_BARRIER_DECAL_NAME = 'Decal_QuantumShield_Barrier';
export const SHIELD_EMITTER_RING_DECAL_NAME = 'Decal_QuantumShield_EmitterRing';
export const SHIELD_HIT_DECAL_NAME = 'hit_decal';
export const SHIELD_RIPPLE_DECAL_NAME = 'ripple_decal';
export const SHIELD_DECIMATE_DECAL_NAME = 'decimate_decal';

export const SHIELD_DECAL_NAMES = [
  SHIELD_BARRIER_DECAL_NAME,
  SHIELD_EMITTER_RING_DECAL_NAME,
  SHIELD_HIT_DECAL_NAME,
  SHIELD_RIPPLE_DECAL_NAME,
  SHIELD_DECIMATE_DECAL_NAME
];

const SHIELD_BASE_OPACITY = 0.68;
const RING_BASE_OPACITY = 0.72;
const HIT_BASE_OPACITY = 1.0;
const RIPPLE_BASE_OPACITY = 1.0;
const DECIMATE_BASE_OPACITY = 1.0;
const DECIMATE_RADIAL_METERS = 1.0;
const DECIMATE_ONESHOT_DURATION = 1.0;
const DECIMATE_LOOP_DURATION = 1.35;

// Shared GLSL exact discrete hexagon Voronoi lookup matching the 512x512 cyan hex canvas (sR=32, repeat=3x2)
const GLSL_CYAN_HEX_CELL_FN = `
  vec4 findCyanHexCell(vec2 tiledUv) {
    vec2 tileIdx = floor(tiledUv);
    vec2 localUv = fract(tiledUv);
    vec2 px = vec2(localUv.x * 512.0, (1.0 - localUv.y) * 512.0);
    float sDx = 48.0;
    float sDy = 55.4256258;
    float c0 = floor(px.x / sDx);
    float r0 = floor(px.y / sDy);
    float bestD2 = 1e9;
    vec2 bestCR = vec2(c0, r0);
    vec2 bestPx = px;
    for (int dc = 0; dc <= 1; dc++) {
      float c = c0 + float(dc);
      float odd = mod(abs(c), 2.0);
      for (int dr = -1; dr <= 1; dr++) {
        float r = r0 + float(dr);
        vec2 ctr = vec2(c * sDx, r * sDy + odd * sDy * 0.5);
        vec2 diff = px - ctr;
        float d2 = dot(diff, diff);
        if (d2 < bestD2) {
          bestD2 = d2;
          bestCR = vec2(c, r);
          bestPx = ctr;
        }
      }
    }
    vec2 globalCell = bestCR + tileIdx * vec2(11.0, 9.0);
    vec2 ctrUv = (tileIdx + vec2(bestPx.x / 512.0, 1.0 - bestPx.y / 512.0)) / vec2(3.0, 2.0);
    return vec4(globalCell, ctrUv);
  }

  vec3 uvToUnitSphere(vec2 uvCoord) {
    float phi = uvCoord.x * 6.2831853;
    float theta = (1.0 - clamp(uvCoord.y, 0.01, 0.99)) * 3.14159265;
    return normalize(vec3(-cos(phi) * sin(theta), cos(theta), sin(phi) * sin(theta)));
  }

  vec2 evalHexOnOffGate(vec2 cellId, vec3 cellUnitPos, vec3 hitDir, float prog, float uTime) {
    float dCell = acos(clamp(dot(cellUnitPos, hitDir), -1.0, 1.0));
    float front = prog * 3.35;
    float h = fract(sin(dot(cellId, vec2(127.1, 311.7))) * 43758.5453);
    float fade = (1.0 - smoothstep(0.75, 1.0, prog)) * smoothstep(0.0, 0.02, prog);

    float band = step(dCell, front) * step(front - 1.65, dCell) * fade;
    if (band < 0.01) return vec2(1.0, 0.0);

    float stepClock = floor(uTime * (6.0 + h * 5.0) + h * 23.0);
    float rnd = fract(sin(stepClock * 78.233 + h * 419.2) * 43758.5453);
    float distBehind = front - dCell;
    float offProb = mix(0.62, 0.18, clamp(distBehind / 1.65, 0.0, 1.0));
    float isOn = step(offProb, rnd);
    float rebootFlash = isOn * smoothstep(offProb, offProb + 0.28, rnd) * (1.0 - distBehind / 1.65);
    return vec2(isOn, rebootFlash);
  }
`;

// Cached shared GPU assets (1 texture + 4 unit geometries shared by all enemies)
const sharedAssetsByThree = new WeakMap();

function getSharedShieldAssets(T = THREE) {
  let cached = sharedAssetsByThree.get(T);
  if (cached) return cached;

  // 1. 512x512 Translucent Cyan Hexagonal Shield Texture
  let shieldHex = null;
  if (typeof document !== 'undefined' && typeof document.createElement === 'function') {
    const shCan = document.createElement('canvas');
    shCan.width = 512;
    shCan.height = 512;
    const shCtx = shCan.getContext('2d');
    if (shCtx) {
      shCtx.fillStyle = 'rgba(0, 200, 255, 0.06)';
      shCtx.fillRect(0, 0, 512, 512);
      const sR = 32;
      const sDx = sR * 1.5;
      const sDy = Math.sqrt(3) * sR;
      for (let c = -1; c < Math.ceil(512 / sDx) + 2; c++) {
        for (let r = -1; r < Math.ceil(512 / sDy) + 2; r++) {
          const cx = c * sDx;
          const cy = r * sDy + (c % 2 ? sDy * 0.5 : 0);
          shCtx.beginPath();
          for (let k = 0; k < 6; k++) {
            const ang = (Math.PI / 3) * k;
            const px = cx + sR * Math.cos(ang);
            const py = cy + sR * Math.sin(ang);
            if (k === 0) shCtx.moveTo(px, py);
            else shCtx.lineTo(px, py);
          }
          shCtx.closePath();
          if ((c + r) % 3 === 0) {
            shCtx.fillStyle = 'rgba(0, 232, 255, 0.11)';
            shCtx.fill();
          }
          shCtx.strokeStyle = 'rgba(0, 240, 255, 0.72)';
          shCtx.lineWidth = 2.6;
          shCtx.stroke();
          shCtx.strokeStyle = 'rgba(185, 253, 255, 0.90)';
          shCtx.lineWidth = 1.0;
          shCtx.stroke();
        }
      }
      shieldHex = new T.CanvasTexture(shCan);
      shieldHex.wrapS = T.RepeatWrapping;
      shieldHex.wrapT = T.RepeatWrapping;
      shieldHex.repeat.set(3, 2);
      if ('SRGBColorSpace' in T) shieldHex.colorSpace = T.SRGBColorSpace;
      shieldHex.needsUpdate = true;
    }
  }
  if (!shieldHex) {
    // Headless / non-canvas fallback 4x4 cyan data texture
    const data = new Uint8Array(4 * 4 * 4);
    for (let i = 0; i < data.length; i += 4) {
      data[i] = 0;
      data[i + 1] = 240;
      data[i + 2] = 255;
      data[i + 3] = 200;
    }
    shieldHex = new T.DataTexture(data, 4, 4);
    shieldHex.wrapS = T.RepeatWrapping;
    shieldHex.wrapT = T.RepeatWrapping;
    shieldHex.needsUpdate = true;
  }
  shieldHex.name = 'SharedEnemyShieldHexTex';
  shieldHex.userData = shieldHex.userData || {};
  shieldHex.userData._isSharedAsset = true;

  // 2. Unit geometries scaled per-enemy via Mesh.scale
  const barrierGeo = new T.SphereGeometry(1.0, 26, 16);
  barrierGeo.userData = barrierGeo.userData || {};
  barrierGeo.userData._isSharedAsset = true;

  const emitterRingGeo = new T.TorusGeometry(1.0, 0.024, 8, 36);
  emitterRingGeo.rotateX(Math.PI * 0.5);
  emitterRingGeo.userData = emitterRingGeo.userData || {};
  emitterRingGeo.userData._isSharedAsset = true;

  const hitDecalGeo = new T.SphereGeometry(1.0, 28, 16);
  hitDecalGeo.userData = hitDecalGeo.userData || {};
  hitDecalGeo.userData._isSharedAsset = true;

  const rippleDecalGeo = new T.SphereGeometry(1.0, 34, 20);
  rippleDecalGeo.userData = rippleDecalGeo.userData || {};
  rippleDecalGeo.userData._isSharedAsset = true;

  const decimateDecalGeo = buildGoldbergHexShieldGeometry(T, { rx: 1.0, ry: 1.0, rz: 1.0, subdiv: 5 });
  decimateDecalGeo.userData = decimateDecalGeo.userData || {};
  decimateDecalGeo.userData._isSharedAsset = true;

  cached = {
    shieldHex,
    barrierGeo,
    emitterRingGeo,
    hitDecalGeo,
    rippleDecalGeo,
    decimateDecalGeo
  };
  sharedAssetsByThree.set(T, cached);
  return cached;
}

/**
 * Builds a single-draw-call geodesic Goldberg polyhedron (dual of an N-subdivided icosahedron)
 * composed of discrete individual 3D hexagon tiles covering the entire shield ellipsoid.
 * Each tile stores its own center, outward normal, local vertex offset, radial distance (0..1),
 * deterministic random seeds, and 3D tumble axis so the GPU vertex shader can shatter, blast,
 * spin, and vaporize every hexagon part independently when `decimate_decal` is turned ON.
 */
function buildGoldbergHexShieldGeometry(T = THREE, { rx = 1.0, ry = 1.0, rz = 1.0, subdiv = 5 } = {}) {
  const N = Math.max(2, Math.floor(subdiv));
  const phi = (1.0 + Math.sqrt(5.0)) * 0.5;
  const rawVerts = [
    [-1, phi, 0], [1, phi, 0], [-1, -phi, 0], [1, -phi, 0],
    [0, -1, phi], [0, 1, phi], [0, -1, -phi], [0, 1, -phi],
    [phi, 0, -1], [phi, 0, 1], [-phi, 0, -1], [-phi, 0, 1]
  ].map(([x, y, z]) => {
    const l = Math.hypot(x, y, z) || 1.0;
    return [x / l, y / l, z / l];
  });

  const icoFaces = [
    [0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11],
    [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8],
    [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9],
    [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]
  ];

  const verts = [];
  const vertMap = new Map();
  function getVertIndex(x, y, z) {
    const l = Math.hypot(x, y, z) || 1.0;
    const nx = x / l;
    const ny = y / l;
    const nz = z / l;
    const key = `${Math.round(nx * 1e4)},${Math.round(ny * 1e4)},${Math.round(nz * 1e4)}`;
    let idx = vertMap.get(key);
    if (idx === undefined) {
      idx = verts.length;
      verts.push([nx, ny, nz]);
      vertMap.set(key, idx);
    }
    return idx;
  }

  const tris = [];
  for (let f = 0; f < icoFaces.length; f++) {
    const va = rawVerts[icoFaces[f][0]];
    const vb = rawVerts[icoFaces[f][1]];
    const vc = rawVerts[icoFaces[f][2]];
    const grid = [];
    for (let i = 0; i <= N; i++) {
      const row = [];
      for (let j = 0; j <= N - i; j++) {
        const wA = N - i - j;
        const wB = i;
        const wC = j;
        row.push(getVertIndex(
          wA * va[0] + wB * vb[0] + wC * vc[0],
          wA * va[1] + wB * vb[1] + wC * vc[1],
          wA * va[2] + wB * vb[2] + wC * vc[2]
        ));
      }
      grid.push(row);
    }
    for (let i = 0; i < N; i++) {
      for (let j = 0; j < N - i; j++) {
        tris.push([grid[i][j], grid[i + 1][j], grid[i][j + 1]]);
        if (i + j + 1 < N) {
          tris.push([grid[i + 1][j], grid[i + 1][j + 1], grid[i][j + 1]]);
        }
      }
    }
  }

  const triCentroids = new Array(tris.length);
  const incident = Array.from({ length: verts.length }, () => []);
  for (let t = 0; t < tris.length; t++) {
    const [i0, i1, i2] = tris[t];
    const v0 = verts[i0];
    const v1 = verts[i1];
    const v2 = verts[i2];
    const cx = v0[0] + v1[0] + v2[0];
    const cy = v0[1] + v1[1] + v2[1];
    const cz = v0[2] + v1[2] + v2[2];
    const cl = Math.hypot(cx, cy, cz) || 1.0;
    triCentroids[t] = [cx / cl, cy / cl, cz / cl];
    incident[i0].push(t);
    incident[i1].push(t);
    incident[i2].push(t);
  }

  function hash4(seed, a, b, c) {
    const s1 = Math.sin(seed * 12.9898 + a * 78.233 + b * 37.719 + c * 93.137) * 43758.5453;
    const s2 = Math.sin(seed * 39.346 + b * 11.135 + c * 83.155 + a * 41.711) * 24634.6345;
    const s3 = Math.sin(seed * 73.156 + c * 52.235 + a * 19.731 + b * 67.311) * 19384.2731;
    const s4 = Math.sin(seed * 91.732 + a * 63.173 + b * 29.513 + c * 57.917) * 31947.5819;
    return [
      s1 - Math.floor(s1),
      s2 - Math.floor(s2),
      s3 - Math.floor(s3),
      s4 - Math.floor(s4)
    ];
  }

  const positions = [];
  const normals = [];
  const cellCenters = [];
  const cellUnitPositions = [];
  const cellNormals = [];
  const localOffsets = [];
  const hexRadials = [];
  const randAttrs = [];
  const rotAxes = [];
  const indices = [];

  for (let u = 0; u < verts.length; u++) {
    const inc = incident[u];
    if (!inc || inc.length < 3) continue;
    const n = verts[u];
    const ux = Math.abs(n[1]) < 0.9 ? 0 : 1;
    const uy = Math.abs(n[1]) < 0.9 ? 1 : 0;
    const uz = 0;
    let t1x = uy * n[2] - uz * n[1];
    let t1y = uz * n[0] - ux * n[2];
    let t1z = ux * n[1] - uy * n[0];
    const t1l = Math.hypot(t1x, t1y, t1z) || 1.0;
    t1x /= t1l; t1y /= t1l; t1z /= t1l;
    const t2x = n[1] * t1z - n[2] * t1y;
    const t2y = n[2] * t1x - n[0] * t1z;
    const t2z = n[0] * t1y - n[1] * t1x;

    const ring = inc.map((ti) => {
      const c = triCentroids[ti];
      const dx = c[0] - n[0];
      const dy = c[1] - n[1];
      const dz = c[2] - n[2];
      const ang = Math.atan2(dx * t2x + dy * t2y + dz * t2z, dx * t1x + dy * t1y + dz * t1z);
      return { pt: c, ang };
    });
    ring.sort((a, b) => a.ang - b.ang);

    const cx = n[0] * rx;
    const cy = n[1] * ry;
    const cz = n[2] * rz;
    const enx = n[0] / (rx || 1.0);
    const eny = n[1] / (ry || 1.0);
    const enz = n[2] / (rz || 1.0);
    const enl = Math.hypot(enx, eny, enz) || 1.0;
    const cnx = enx / enl;
    const cny = eny / enl;
    const cnz = enz / enl;

    const r4 = hash4(u + 1.0, n[0], n[1], n[2]);
    let ax = r4[0] * 2.0 - 1.0;
    let ay = r4[1] * 2.0 - 1.0;
    let az = r4[2] * 2.0 - 1.0;
    const al = Math.hypot(ax, ay, az);
    if (al < 0.05) { ax = t1x; ay = t1y; az = t1z; }
    else { ax /= al; ay /= al; az /= al; }

    const baseVertexIndex = positions.length / 3;

    // Center vertex of hexagon tile (radial = 0.0)
    positions.push(cx, cy, cz);
    normals.push(cnx, cny, cnz);
    cellCenters.push(cx, cy, cz);
    cellUnitPositions.push(n[0], n[1], n[2]);
    cellNormals.push(cnx, cny, cnz);
    localOffsets.push(0, 0, 0);
    hexRadials.push(0.0);
    randAttrs.push(r4[0], r4[1], r4[2], r4[3]);
    rotAxes.push(ax, ay, az);

    // Rim vertices of hexagon tile (radial = 1.0)
    const k = ring.length;
    for (let m = 0; m < k; m++) {
      const p = ring[m].pt;
      const qx = p[0] * rx;
      const qy = p[1] * ry;
      const qz = p[2] * rz;
      positions.push(qx, qy, qz);
      normals.push(cnx, cny, cnz);
      cellCenters.push(cx, cy, cz);
      cellUnitPositions.push(n[0], n[1], n[2]);
      cellNormals.push(cnx, cny, cnz);
      localOffsets.push(qx - cx, qy - cy, qz - cz);
      hexRadials.push(1.0);
      randAttrs.push(r4[0], r4[1], r4[2], r4[3]);
      rotAxes.push(ax, ay, az);
    }

    for (let m = 0; m < k; m++) {
      indices.push(baseVertexIndex, baseVertexIndex + 1 + m, baseVertexIndex + 1 + ((m + 1) % k));
    }
  }

  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new T.Float32BufferAttribute(normals, 3));
  geo.setAttribute('aCellCenter', new T.Float32BufferAttribute(cellCenters, 3));
  geo.setAttribute('aCellUnitPos', new T.Float32BufferAttribute(cellUnitPositions, 3));
  geo.setAttribute('aCellNormal', new T.Float32BufferAttribute(cellNormals, 3));
  geo.setAttribute('aLocalOffset', new T.Float32BufferAttribute(localOffsets, 3));
  geo.setAttribute('aHexRadial', new T.Float32BufferAttribute(hexRadials, 1));
  geo.setAttribute('aRand', new T.Float32BufferAttribute(randAttrs, 4));
  geo.setAttribute('aRotAxis', new T.Float32BufferAttribute(rotAxes, 3));
  geo.setIndex(indices);
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  return geo;
}

/**
 * Computes local hull bounding-box ellipsoid radii for an enemy mesh,
 * ignoring lights, shield decals, and weapon beam artifacts.
 */
function computeEnemyHullEllipsoid(mesh, T = THREE) {
  const fallback = { center: new T.Vector3(0, 0, 0), rx: 1.65, ry: 1.15, rz: 2.05 };
  if (!mesh || typeof mesh.traverse !== 'function') return fallback;

  try {
    // Compute bounds in mesh-local space by temporarily neutralizing root transform
    const origPos = mesh.position.clone();
    const origQuat = mesh.quaternion.clone();
    const origScale = mesh.scale.clone();

    mesh.position.set(0, 0, 0);
    mesh.quaternion.identity();
    mesh.scale.set(1, 1, 1);
    mesh.updateMatrixWorld(true);

    const box = new T.Box3();
    const childBox = new T.Box3();
    let hasGeo = false;

    mesh.traverse((child) => {
      if (!child || !child.isMesh || !child.geometry) return;
      // Skip decals, shield overlays, and weapon beam helpers
      let p = child;
      while (p && p !== mesh) {
        if (
          p.userData && (
            p.userData.isEnemyShieldDecalsGroup ||
            p.userData.isDecal ||
            p.userData.isShieldOverlay ||
            p.userData.isWeaponBeam ||
            p.userData.isLaserGuide
          )
        ) {
          return;
        }
        if (p.name && (
          p.name === 'EnemyShieldDecals_Group' ||
          p.name === 'QuantumDreadnought_ShieldGroup' ||
          p.name.startsWith('LaserBattery_') ||
          p.name.startsWith('Decal_')
        )) {
          return;
        }
        p = p.parent;
      }
      if (child.userData && (child.userData.isDecal || child.userData.isShieldOverlay)) return;

      try {
        if (!child.geometry.boundingBox) child.geometry.computeBoundingBox();
        if (child.geometry.boundingBox && !child.geometry.boundingBox.isEmpty()) {
          childBox.copy(child.geometry.boundingBox).applyMatrix4(child.matrixWorld);
          if (Number.isFinite(childBox.min.x) && Number.isFinite(childBox.max.x)) {
            box.union(childBox);
            hasGeo = true;
          }
        }
      } catch (_) {}
    });

    mesh.position.copy(origPos);
    mesh.quaternion.copy(origQuat);
    mesh.scale.copy(origScale);
    mesh.updateMatrixWorld(true);

    if (hasGeo && !box.isEmpty()) {
      const size = new T.Vector3();
      const center = new T.Vector3();
      box.getSize(size);
      box.getCenter(center);

      if (size.length() > 0.08 && size.length() < 60.0) {
        const rx = Math.max(0.85, Math.min(5.8, size.x * 0.5 * 1.24));
        const ry = Math.max(0.68, Math.min(4.2, size.y * 0.5 * 1.32));
        const rz = Math.max(0.95, Math.min(6.8, size.z * 0.5 * 1.24));
        return { center, rx, ry, rz };
      }
    }
  } catch (_) {}

  // Fallback to declared enemy dimensions if mesh geometry is still loading
  const dims = mesh.userData && mesh.userData.dimensions;
  if (dims) {
    const rad = Number(dims.radius) || 1.4;
    const rx = Math.max(0.95, Math.min(5.2, (Number(dims.length) || rad * 2) * 0.52));
    const ry = Math.max(0.75, Math.min(3.8, (Number(dims.height) || rad * 1.4) * 0.56));
    const rz = Math.max(1.05, Math.min(6.0, (Number(dims.depth) || rad * 2.2) * 0.52));
    return { center: new T.Vector3(0, 0, 0), rx, ry, rz };
  }

  return fallback;
}

function getNativeShieldController(mesh) {
  if (!mesh || typeof mesh.getObjectByName !== 'function') return null;
  const barrier = mesh.getObjectByName(SHIELD_BARRIER_DECAL_NAME);
  const ring = mesh.getObjectByName(SHIELD_EMITTER_RING_DECAL_NAME);
  const hit = mesh.getObjectByName(SHIELD_HIT_DECAL_NAME);
  const ripple = mesh.getObjectByName(SHIELD_RIPPLE_DECAL_NAME);
  const decimate = mesh.getObjectByName(SHIELD_DECIMATE_DECAL_NAME);
  if (!barrier || !ring || !hit || !ripple) return null;

  // Already managed by our universal wrapper
  if (mesh.userData && mesh.userData.shieldDecalsController) {
    return mesh.userData.shieldDecalsController;
  }

  const nativeCtrl = (mesh.userData && (
    mesh.userData.proceduralController ||
    mesh.userData.dreadnoughtRippleHit0 ||
    mesh.userData.quantumDreadnought
  )) || null;

  const shieldMeshes = decimate ? [barrier, ring, hit, ripple, decimate] : [barrier, ring, hit, ripple];
  const byName = {
    [SHIELD_BARRIER_DECAL_NAME]: barrier,
    [SHIELD_EMITTER_RING_DECAL_NAME]: ring,
    [SHIELD_HIT_DECAL_NAME]: hit,
    [SHIELD_RIPPLE_DECAL_NAME]: ripple
  };
  if (decimate) byName[SHIELD_DECIMATE_DECAL_NAME] = decimate;

  let _manualOverrides = {};
  let _activeHitUntil = 0;

  const wrapper = {
    isNative: true,
    names: decimate ? [...SHIELD_DECAL_NAMES] : [
      SHIELD_BARRIER_DECAL_NAME,
      SHIELD_EMITTER_RING_DECAL_NAME,
      SHIELD_HIT_DECAL_NAME,
      SHIELD_RIPPLE_DECAL_NAME
    ],
    meshes: {
      barrier,
      emitterRing: ring,
      hitDecal: hit,
      rippleDecal: ripple,
      decimateDecal: decimate || null,
      all: shieldMeshes
    },
    setVisible(name, visible) {
      const target = byName[name] || (typeof mesh.getObjectByName === 'function' ? mesh.getObjectByName(name) : null);
      if (!target) return false;
      const val = Boolean(visible);
      _manualOverrides[name] = val;
      target.visible = val;
      return true;
    },
    toggle(name) {
      const target = byName[name] || (typeof mesh.getObjectByName === 'function' ? mesh.getObjectByName(name) : null);
      if (!target) return false;
      const next = !target.visible;
      _manualOverrides[name] = next;
      target.visible = next;
      return next;
    },
    setGroupVisible(prefixOrType, visible) {
      const val = Boolean(visible);
      for (const m of shieldMeshes) {
        if (m.name.startsWith(prefixOrType) || (m.userData && m.userData.decalType === prefixOrType)) {
          if (m.name === SHIELD_DECIMATE_DECAL_NAME && val) {
            _manualOverrides[m.name] = false;
            m.visible = false;
            continue;
          }
          _manualOverrides[m.name] = val;
          m.visible = val;
        }
      }
    },
    setAllVisible(visible) {
      this.setShieldEnabled(visible);
    },
    setShieldEnabled(enabled) {
      const val = Boolean(enabled);
      _manualOverrides = {};
      if (nativeCtrl && typeof nativeCtrl.setShieldEnabled === 'function') {
        nativeCtrl.setShieldEnabled(val);
      } else {
        barrier.visible = val;
        ring.visible = val;
        hit.visible = val;
        ripple.visible = val;
        if (decimate) decimate.visible = false;
      }
    },
    setBarrierEnabled(enabled) {
      this.setVisible(SHIELD_BARRIER_DECAL_NAME, enabled);
    },
    setEmitterRingEnabled(enabled) {
      this.setVisible(SHIELD_EMITTER_RING_DECAL_NAME, enabled);
    },
    setHitDecalEnabled(enabled) {
      this.setVisible(SHIELD_HIT_DECAL_NAME, enabled);
    },
    setRippleDecalEnabled(enabled) {
      this.setVisible(SHIELD_RIPPLE_DECAL_NAME, enabled);
    },
    setDecimateDecalEnabled(enabled) {
      if (nativeCtrl && typeof nativeCtrl.setDecimateDecalEnabled === 'function') {
        _manualOverrides[SHIELD_DECIMATE_DECAL_NAME] = Boolean(enabled);
        nativeCtrl.setDecimateDecalEnabled(Boolean(enabled));
        return true;
      }
      return this.setVisible(SHIELD_DECIMATE_DECAL_NAME, enabled);
    },
    triggerShieldDecimation(impactDir, options = { loop: false }) {
      if (nativeCtrl && typeof nativeCtrl.triggerShieldDecimation === 'function') {
        nativeCtrl.triggerShieldDecimation(impactDir, options);
        return true;
      }
      if (decimate) {
        decimate.visible = true;
        return true;
      }
      return false;
    },
    setOpacity(opacity) {
      const clamped = Math.max(0, Math.min(1, Number.isFinite(opacity) ? opacity : 1.0));
      if (barrier.material) barrier.material.opacity = clamped;
      if (ring.material) ring.material.opacity = clamped;
      if (hit.material) hit.material.opacity = clamped;
      if (ripple.material) ripple.material.opacity = clamped;
      if (decimate && decimate.material) decimate.material.opacity = clamped;
    },
    syncShieldState(currentShieldHits, maxShieldHits) {
      const active = Math.max(0, Number(currentShieldHits) || 0);
      const maxVal = Math.max(active, Number(maxShieldHits) || 0);
      if (active <= 0) {
        if (_manualOverrides[SHIELD_BARRIER_DECAL_NAME] === undefined) barrier.visible = false;
        if (_manualOverrides[SHIELD_EMITTER_RING_DECAL_NAME] === undefined) ring.visible = false;
        if (_manualOverrides[SHIELD_HIT_DECAL_NAME] === undefined) hit.visible = false;
        if (_manualOverrides[SHIELD_RIPPLE_DECAL_NAME] === undefined) ripple.visible = false;
        return;
      }
      const ratio = maxVal > 0 ? Math.max(0.45, active / maxVal) : 1.0;
      if (_manualOverrides[SHIELD_BARRIER_DECAL_NAME] === undefined) barrier.visible = true;
      if (_manualOverrides[SHIELD_EMITTER_RING_DECAL_NAME] === undefined) ring.visible = true;
      if (_manualOverrides[SHIELD_HIT_DECAL_NAME] === undefined) hit.visible = true;
      if (_manualOverrides[SHIELD_RIPPLE_DECAL_NAME] === undefined) ripple.visible = true;
      if (decimate && _manualOverrides[SHIELD_DECIMATE_DECAL_NAME] === undefined) decimate.visible = false;
      if (barrier.material) barrier.material.opacity = 0.58 + 0.42 * ratio;
      if (ring.material) ring.material.opacity = 0.62 + 0.38 * ratio;
    },
    triggerShieldHit(impactDir) {
      _activeHitUntil = (typeof performance !== 'undefined' ? performance.now() : Date.now()) + 1400;
      if (nativeCtrl && typeof nativeCtrl.triggerShieldHit === 'function') {
        nativeCtrl.triggerShieldHit(impactDir);
      } else {
        hit.visible = true;
        ripple.visible = true;
      }
    },
    update() {
      // Native controller's own update(dt, elapsed) drives uniforms in Stage 4 movement handler
    },
    refitBounds() {},
    list() {
      return [...SHIELD_DECAL_NAMES];
    },
    getState() {
      return shieldMeshes.map((m, idx) => ({
        index: idx,
        decalName: m.name,
        category: 'shield',
        visible: Boolean(m.visible),
        activeHit: (typeof performance !== 'undefined' ? performance.now() : Date.now()) < _activeHitUntil
      }));
    }
  };

  mesh.userData = mesh.userData || {};
  mesh.userData.shieldDecalsController = wrapper;
  return wrapper;
}

/**
 * Ensures the 4 quantum shield decals (`Decal_QuantumShield_Barrier`,
 * `Decal_QuantumShield_EmitterRing`, `hit_decal`, `ripple_decal`) are attached
 * to any enemy mesh (GLB or procedural). Safe to call multiple times (idempotent).
 */
export function ensureEnemyShieldDecals(mesh, options = {}) {
  if (!mesh) return null;
  mesh.userData = mesh.userData || {};

  // Return existing controller if already attached
  if (mesh.userData.shieldDecalsController) {
    return mesh.userData.shieldDecalsController;
  }

  // Reuse native 5-decal shield system if enemy already has one (e.g. Stage 4 Dreadnought)
  const nativeWrapper = getNativeShieldController(mesh);
  if (nativeWrapper) return nativeWrapper;

  // If the standalone model .js already embedded a native `decimate_decal` without a full native barrier,
  // detach the standalone copy so EnemyShieldDecals_Group owns the single synchronized 5-decal shield cleanly.
  const standaloneDecimate = typeof mesh.getObjectByName === 'function'
    ? mesh.getObjectByName(SHIELD_DECIMATE_DECAL_NAME)
    : null;
  if (standaloneDecimate && standaloneDecimate.parent) {
    standaloneDecimate.visible = false;
    standaloneDecimate.parent.remove(standaloneDecimate);
  }

  const T = options.THREE || THREE;
  const assets = getSharedShieldAssets(T);

  const shieldGroup = new T.Group();
  shieldGroup.name = 'EnemyShieldDecals_Group';
  shieldGroup.userData.isEnemyShieldDecalsGroup = true;
  shieldGroup.userData.isShieldOverlay = true;
  mesh.add(shieldGroup);

  let _shieldOpacityScale = 1.0;
  let _ringOpacityScale = 1.0;
  let _hitOpacityScale = 1.0;
  let _rippleOpacityScale = 1.0;
  let _decimateOpacityScale = 1.0;
  let _shieldPulseFactor = 1.0;
  let _ringPulseFactor = 1.0;
  let _hitDecalVisible = false;
  let _decimateDecalVisible = false;
  let _decimateStart = -999.0;
  let _decimateLoop = true;
  let _decimateTriggeredInternally = false;
  let _manualHitStart = -999.0;
  let _elapsed = 0.0;
  let _phaseSeed = Math.random() * Math.PI * 2;
  let _manualOverrides = {};
  const _manualHitDir = new T.Vector3(0.32, 0.28, 0.90).normalize();
  const _decimateBreachDir = new T.Vector3(0.28, 0.22, 0.93).normalize();

  const hitCycleDirections = [
    new T.Vector3(0.32, 0.28, 0.90).normalize(),
    new T.Vector3(-0.72, 0.36, 0.59).normalize(),
    new T.Vector3(0.18, 0.88, -0.44).normalize()
  ];

  // --- 1. BASE SHIELD BARRIER DECAL (`Decal_QuantumShield_Barrier`) ---
  const shieldBarrierUniforms = {
    uTime: { value: 0.0 },
    uHexMap: { value: assets.shieldHex },
    uHexRepeat: { value: new T.Vector2(3.0, 2.0) },
    uHexOffset: { value: new T.Vector2(0.0, 0.0) },
    uHitDirA: { value: hitCycleDirections[0].clone() },
    uWaveProgA: { value: 0.25 },
    uHitDirB: { value: hitCycleDirections[1].clone() },
    uWaveProgB: { value: 0.72 },
    uHitToggleStrength: { value: 0.0 },
    uDecimateHide: { value: 0.0 },
    uOpacity: { value: SHIELD_BASE_OPACITY }
  };

  const shieldBarrierMat = new T.ShaderMaterial({
    uniforms: shieldBarrierUniforms,
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
    side: T.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform sampler2D uHexMap;
      uniform vec2 uHexRepeat;
      uniform vec2 uHexOffset;
      uniform vec3 uHitDirA;
      uniform float uWaveProgA;
      uniform vec3 uHitDirB;
      uniform float uWaveProgB;
      uniform float uHitToggleStrength;
      uniform float uDecimateHide;
      uniform float uOpacity;
      varying vec2 vUv;
      ${GLSL_CYAN_HEX_CELL_FN}

      void main() {
        if (uDecimateHide > 0.5) discard;
        vec2 tiledUv = vUv * uHexRepeat + uHexOffset;
        vec4 hexTex = texture2D(uHexMap, fract(tiledUv));
        float hexMask = 1.0;

        if (uHitToggleStrength > 0.01) {
          vec4 cell = findCyanHexCell(tiledUv);
          vec3 cellPos = uvToUnitSphere(fract(cell.zw - uHexOffset / uHexRepeat));
          vec2 gA = evalHexOnOffGate(cell.xy, cellPos, uHitDirA, uWaveProgA, uTime);
          vec2 gB = evalHexOnOffGate(cell.xy, cellPos, uHitDirB, uWaveProgB, uTime);
          float combinedOn = gA.x * gB.x;
          hexMask = mix(1.0, combinedOn, uHitToggleStrength);
        }

        float alpha = hexTex.a * uOpacity * hexMask;
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(hexTex.rgb * vec3(0.12, 0.96, 1.0), alpha);
      }
    `
  });

  let _rawShieldMatOpacity = SHIELD_BASE_OPACITY;
  Object.defineProperty(shieldBarrierMat, 'opacity', {
    configurable: true,
    enumerable: true,
    get() { return _rawShieldMatOpacity; },
    set(val) {
      const clamped = Math.max(0, Math.min(1, Number.isFinite(val) ? val : 1.0));
      _shieldOpacityScale = clamped;
      _rawShieldMatOpacity = SHIELD_BASE_OPACITY * _shieldOpacityScale * _shieldPulseFactor;
      shieldBarrierUniforms.uOpacity.value = _rawShieldMatOpacity;
    }
  });

  const barrierMesh = new T.Mesh(assets.barrierGeo, shieldBarrierMat);
  barrierMesh.name = SHIELD_BARRIER_DECAL_NAME;
  barrierMesh.visible = false;
  barrierMesh.userData.isDecal = true;
  barrierMesh.userData.decalType = 'shield';
  barrierMesh.userData.isShieldOverlay = true;
  shieldGroup.add(barrierMesh);

  // --- 2. EQUATORIAL EMITTER RING DECAL (`Decal_QuantumShield_EmitterRing`) ---
  const emitterRingMat = new T.MeshBasicMaterial({
    color: 0x22f6ff,
    transparent: true,
    opacity: RING_BASE_OPACITY,
    blending: T.AdditiveBlending,
    depthWrite: false,
    side: T.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1
  });

  let _rawRingMatOpacity = RING_BASE_OPACITY;
  Object.defineProperty(emitterRingMat, 'opacity', {
    configurable: true,
    enumerable: true,
    get() { return _rawRingMatOpacity; },
    set(val) {
      const clamped = Math.max(0, Math.min(1, Number.isFinite(val) ? val : 1.0));
      _ringOpacityScale = clamped;
      _rawRingMatOpacity = RING_BASE_OPACITY * _ringOpacityScale * _ringPulseFactor;
    }
  });

  const emitterRingMesh = new T.Mesh(assets.emitterRingGeo, emitterRingMat);
  emitterRingMesh.name = SHIELD_EMITTER_RING_DECAL_NAME;
  emitterRingMesh.visible = false;
  emitterRingMesh.userData.isDecal = true;
  emitterRingMesh.userData.decalType = 'shield';
  emitterRingMesh.userData.isShieldOverlay = true;
  shieldGroup.add(emitterRingMesh);

  // --- 3. DISCRETE HEXAGON ON/OFF SWITCHING DECAL (`hit_decal`) ---
  const hitUniforms = {
    uTime: { value: 0.0 },
    uHexMap: { value: assets.shieldHex },
    uHexRepeat: { value: new T.Vector2(3.0, 2.0) },
    uHexOffset: { value: new T.Vector2(0.0, 0.0) },
    uHitDirA: { value: hitCycleDirections[0].clone() },
    uWaveProgA: { value: 0.25 },
    uHitDirB: { value: hitCycleDirections[1].clone() },
    uWaveProgB: { value: 0.72 },
    uDecimateHide: { value: 0.0 },
    uOpacity: { value: HIT_BASE_OPACITY }
  };

  const hitDecalMat = new T.ShaderMaterial({
    uniforms: hitUniforms,
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
    side: T.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform sampler2D uHexMap;
      uniform vec2 uHexRepeat;
      uniform vec2 uHexOffset;
      uniform vec3 uHitDirA;
      uniform float uWaveProgA;
      uniform vec3 uHitDirB;
      uniform float uWaveProgB;
      uniform float uDecimateHide;
      uniform float uOpacity;
      varying vec2 vUv;
      ${GLSL_CYAN_HEX_CELL_FN}

      void main() {
        if (uDecimateHide > 0.5) discard;
        vec2 tiledUv = vUv * uHexRepeat + uHexOffset;
        vec4 hexTex = texture2D(uHexMap, fract(tiledUv));
        float hexEdge = smoothstep(0.16, 0.68, hexTex.a);
        if (hexEdge < 0.02) discard;

        vec4 cell = findCyanHexCell(tiledUv);
        vec3 cellPos = uvToUnitSphere(fract(cell.zw - uHexOffset / uHexRepeat));
        vec2 gA = evalHexOnOffGate(cell.xy, cellPos, uHitDirA, uWaveProgA, uTime);
        vec2 gB = evalHexOnOffGate(cell.xy, cellPos, uHitDirB, uWaveProgB, uTime);

        float rebootBoost = clamp(gA.y + gB.y, 0.0, 1.35);
        if (rebootBoost < 0.02) discard;

        vec3 col = mix(vec3(0.0, 0.94, 1.0), vec3(0.92, 1.0, 1.0), clamp(rebootBoost * 0.72, 0.0, 1.0));
        float alpha = clamp(hexEdge * rebootBoost * 0.95 * uOpacity, 0.0, 1.0);
        gl_FragColor = vec4(col * 1.35, alpha);
      }
    `
  });

  function syncHitToggleStrength() {
    shieldBarrierUniforms.uHitToggleStrength.value = _hitDecalVisible ? _hitOpacityScale : 0.0;
  }

  let _rawHitMatOpacity = HIT_BASE_OPACITY;
  Object.defineProperty(hitDecalMat, 'opacity', {
    configurable: true,
    enumerable: true,
    get() { return _rawHitMatOpacity; },
    set(val) {
      const clamped = Math.max(0, Math.min(1, Number.isFinite(val) ? val : 1.0));
      _hitOpacityScale = clamped;
      _rawHitMatOpacity = HIT_BASE_OPACITY * _hitOpacityScale;
      hitUniforms.uOpacity.value = _rawHitMatOpacity;
      syncHitToggleStrength();
    }
  });

  const hitDecalMesh = new T.Mesh(assets.hitDecalGeo, hitDecalMat);
  hitDecalMesh.name = SHIELD_HIT_DECAL_NAME;
  hitDecalMesh.visible = false;
  hitDecalMesh.userData.isDecal = true;
  hitDecalMesh.userData.decalType = 'shield';
  hitDecalMesh.userData.isHitHexToggleDecal = true;
  hitDecalMesh.userData.isShieldOverlay = true;
  shieldGroup.add(hitDecalMesh);

  const _origHitVisDesc = Object.getOwnPropertyDescriptor(T.Object3D.prototype, 'visible');
  Object.defineProperty(hitDecalMesh, 'visible', {
    configurable: true,
    enumerable: true,
    get() { return _hitDecalVisible; },
    set(val) {
      _hitDecalVisible = Boolean(val);
      if (_origHitVisDesc && _origHitVisDesc.set) {
        _origHitVisDesc.set.call(this, _hitDecalVisible);
      }
      syncHitToggleStrength();
    }
  });

  // --- 4. 3D CONCENTRIC SHOCKWAVE RIPPLE DECAL (`ripple_decal`) ---
  const rippleUniforms = {
    uTime: { value: 0.0 },
    uHexMap: { value: assets.shieldHex },
    uHexRepeat: { value: new T.Vector2(3.0, 2.0) },
    uHexOffset: { value: new T.Vector2(0.0, 0.0) },
    uHitDirA: { value: hitCycleDirections[0].clone() },
    uWaveProgA: { value: 0.25 },
    uHitDirB: { value: hitCycleDirections[1].clone() },
    uWaveProgB: { value: 0.72 },
    uDecimateHide: { value: 0.0 },
    uOpacity: { value: RIPPLE_BASE_OPACITY }
  };

  const rippleDecalMat = new T.ShaderMaterial({
    uniforms: rippleUniforms,
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
    side: T.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
    vertexShader: `
      uniform vec3 uHitDirA;
      uniform float uWaveProgA;
      uniform vec3 uHitDirB;
      uniform float uWaveProgB;
      varying vec2 vUv;
      varying vec3 vUnitPos;
      varying float vRippleDisp;

      float calcWaveDisp(vec3 uPos, vec3 hitDir, float prog) {
        float d = acos(clamp(dot(uPos, hitDir), -1.0, 1.0));
        float front = prog * 3.35;
        float delta = d - front;
        float env = exp(-delta * delta * 18.0) * (1.0 - smoothstep(0.72, 1.0, prog));
        return sin(delta * 26.0) * env;
      }

      void main() {
        vUv = uv;
        // Unit sphere geometry scaled via Mesh.scale => normalize(position) is exact unitPos for any aspect ratio!
        vec3 unitPos = normalize(position);
        vUnitPos = unitPos;
        float disp = calcWaveDisp(unitPos, uHitDirA, uWaveProgA)
                   + calcWaveDisp(unitPos, uHitDirB, uWaveProgB) * 0.75;
        vRippleDisp = disp;
        vec3 displaced = position + normal * (disp * 0.055);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(displaced, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform sampler2D uHexMap;
      uniform vec2 uHexRepeat;
      uniform vec2 uHexOffset;
      uniform vec3 uHitDirA;
      uniform float uWaveProgA;
      uniform vec3 uHitDirB;
      uniform float uWaveProgB;
      uniform float uDecimateHide;
      uniform float uOpacity;
      varying vec2 vUv;
      varying vec3 vUnitPos;
      varying float vRippleDisp;

      vec2 calcRippleIntensity(vec3 uPos, vec3 hitDir, float prog) {
        float d = acos(clamp(dot(uPos, hitDir), -1.0, 1.0));
        float front = prog * 3.35;
        float fade = (1.0 - smoothstep(0.68, 1.0, prog)) * smoothstep(0.0, 0.03, prog);
        float ring1 = exp(-pow((d - front) * 6.0, 2.0));
        float ring2 = exp(-pow((d - (front - 0.36)) * 7.5, 2.0)) * 0.65;
        float ring3 = exp(-pow((d - (front - 0.68)) * 9.0, 2.0)) * 0.35;
        float wake = step(d, front) * exp(-(front - d) * 2.6) * (0.5 + 0.5 * sin(d * 34.0 - uTime * 22.0)) * 0.45;
        float impactCore = exp(-d * d * 28.0) * (1.0 - smoothstep(0.04, 0.40, prog)) * 1.45;
        return vec2((ring1 + ring2 + ring3 + wake) * fade, impactCore);
      }

      void main() {
        if (uDecimateHide > 0.5) discard;
        vec3 uPos = normalize(vUnitPos);
        vec2 hexUv = fract(vUv * uHexRepeat + uHexOffset);
        vec4 hexTex = texture2D(uHexMap, hexUv);
        float hexEdge = smoothstep(0.18, 0.72, hexTex.a);

        vec2 rA = calcRippleIntensity(uPos, uHitDirA, uWaveProgA);
        vec2 rB = calcRippleIntensity(uPos, uHitDirB, uWaveProgB);
        float waveEnergy = clamp(rA.x + rB.x * 0.85, 0.0, 1.6);
        float coreFlash = clamp(rA.y + rB.y * 0.85, 0.0, 1.5);

        vec3 cyanWave = vec3(0.0, 0.94, 1.0);
        vec3 hotWhite = vec3(0.94, 1.0, 1.0);
        vec3 col = mix(cyanWave, hotWhite, clamp(waveEnergy * 0.70 + coreFlash * 0.65, 0.0, 1.0));

        float alpha = clamp((waveEnergy * (0.34 + hexEdge * 0.82) + coreFlash * 0.65) * uOpacity, 0.0, 1.0);
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(col * (1.15 + 0.45 * abs(vRippleDisp)), alpha);
      }
    `
  });

  let _rawRippleMatOpacity = RIPPLE_BASE_OPACITY;
  Object.defineProperty(rippleDecalMat, 'opacity', {
    configurable: true,
    enumerable: true,
    get() { return _rawRippleMatOpacity; },
    set(val) {
      const clamped = Math.max(0, Math.min(1, Number.isFinite(val) ? val : 1.0));
      _rippleOpacityScale = clamped;
      _rawRippleMatOpacity = RIPPLE_BASE_OPACITY * _rippleOpacityScale;
      rippleUniforms.uOpacity.value = _rawRippleMatOpacity;
    }
  });

  const rippleDecalMesh = new T.Mesh(assets.rippleDecalGeo, rippleDecalMat);
  rippleDecalMesh.name = SHIELD_RIPPLE_DECAL_NAME;
  rippleDecalMesh.visible = false;
  rippleDecalMesh.userData.isDecal = true;
  rippleDecalMesh.userData.decalType = 'shield';
  rippleDecalMesh.userData.isRippleDecal = true;
  rippleDecalMesh.userData.isShieldOverlay = true;
  shieldGroup.add(rippleDecalMesh);

  // --- 5. HEXAGONAL SHIELD DECIMATION DECAL (`decimate_decal`) ---
  // When turned ON, suppresses the intact barrier & moves every hexagon 1.0m radially outward over 1.0s!
  const decimateUniforms = {
    uTime: { value: 0.0 },
    uProgress: { value: 0.0 },
    uBreachDir: { value: _decimateBreachDir.clone() },
    uEllipsoidScale: { value: new T.Vector3(1.65, 1.15, 2.05) },
    uRadialDistance: { value: DECIMATE_RADIAL_METERS },
    uOpacity: { value: DECIMATE_BASE_OPACITY }
  };

  const decimateDecalMat = new T.ShaderMaterial({
    uniforms: decimateUniforms,
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
    side: T.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -4,
    vertexShader: `
      attribute vec3 aCellCenter;
      attribute vec3 aCellUnitPos;
      attribute vec3 aCellNormal;
      attribute vec3 aLocalOffset;
      attribute float aHexRadial;
      attribute vec4 aRand;
      attribute vec3 aRotAxis;

      uniform float uTime;
      uniform float uProgress;
      uniform vec3 uBreachDir;
      uniform vec3 uEllipsoidScale;
      uniform float uRadialDistance;

      varying float vHexRadial;
      varying float vTileAge;
      varying float vFractureGlow;
      varying vec4 vRand;

      vec3 rotateRodrigues(vec3 v, vec3 axis, float angle) {
        float c = cos(angle);
        float s = sin(angle);
        return v * c + cross(axis, v) * s + axis * dot(axis, v) * (1.0 - c);
      }

      void main() {
        vHexRadial = aHexRadial;
        vRand = aRand;

        // Exact 1.0-second timeline: every hexagon travels exactly uRadialDistance (1.0m) radially outward over 1.0s
        float tTile = clamp(uProgress, 0.0, 1.0);
        vTileAge = tTile;

        vec3 uDir = normalize(aCellUnitPos);
        float breachBias = 0.5 + 0.5 * dot(uDir, normalize(uBreachDir));
        float onsetFlash = exp(-tTile * 7.5) * (0.75 + 0.65 * breachBias);
        vFractureGlow = clamp(onsetFlash, 0.0, 1.6);

        // Convert to true metric space so tumbling hexagons rotate rigidly & move exactly 1.0m radially
        vec3 invScale = 1.0 / max(uEllipsoidScale, vec3(0.001));
        vec3 centerM = aCellCenter * uEllipsoidScale;
        vec3 offsetM = aLocalOffset * uEllipsoidScale;
        vec3 radialDirM = normalize(centerM);
        vec3 rotAxis = normalize(aRotAxis);

        // Crisp separation gap + smooth shrink near the end of the 1.0m radial decimation
        float baseGap = mix(0.992, 0.90, smoothstep(0.0, 0.06, tTile));
        float tileScale = baseGap * mix(1.0, 0.36, pow(tTile, 1.25)) * (1.0 - smoothstep(0.88, 1.0, tTile));

        // Rigid 3D tumbling spin per individual hexagon during the 1.0s travel
        float spinDir = aRand.w > 0.5 ? 1.0 : -1.0;
        float spinAngle = tTile * (2.8 + aRand.z * 4.4) * spinDir;
        vec3 rotatedOffsetM = rotateRodrigues(offsetM * tileScale, rotAxis, spinAngle);

        // Exact 1.0m radial outward decimation over 1.0s (0.000m at t=0s -> 1.000m at t=1s)
        float flyDist = uRadialDistance * tTile;

        vec3 finalM = centerM + rotatedOffsetM + radialDirM * flyDist;
        vec3 finalLocal = finalM * invScale;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(finalLocal, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uOpacity;
      varying float vHexRadial;
      varying float vTileAge;
      varying float vFractureGlow;
      varying vec4 vRand;

      void main() {
        if (vTileAge >= 0.995) discard;

        float outerEdge = smoothstep(0.70, 0.95, vHexRadial);
        float crispRim = smoothstep(0.84, 0.985, vHexRadial);
        float interiorFill = (1.0 - outerEdge) * 0.16;

        // Crackling plasma interior dissolve as each hexagon vaporizes
        float sparkle = 0.5 + 0.5 * sin(vHexRadial * 26.0 - uTime * 16.0 + vRand.y * 19.0);
        float interiorAlive = 1.0 - smoothstep(0.22, 0.68, vTileAge + (1.0 - vHexRadial) * 0.35 - sparkle * 0.14);
        float rimAlive = 1.0 - smoothstep(0.68, 0.99, vTileAge);

        vec3 cyanCore = vec3(0.06, 0.90, 1.0);
        vec3 hotWhite = vec3(0.95, 1.0, 1.0);
        vec3 plasmaBlue = vec3(0.18, 0.58, 1.0);

        vec3 col = mix(cyanCore, plasmaBlue, smoothstep(0.35, 0.92, vTileAge) * 0.45);
        col = mix(col, hotWhite, clamp(crispRim * 0.78 + vFractureGlow * 0.65, 0.0, 1.0));

        float energyBoost = 1.12 + vFractureGlow * 0.95 + crispRim * 0.45 * rimAlive;
        float alpha = (interiorFill * interiorAlive + outerEdge * 0.76 * rimAlive + crispRim * 0.95 * rimAlive + vFractureGlow * outerEdge * 0.65) * uOpacity;
        alpha *= (1.0 - smoothstep(0.86, 1.0, vTileAge));
        if (alpha < 0.012) discard;

        gl_FragColor = vec4(col * energyBoost, clamp(alpha, 0.0, 1.0));
      }
    `
  });

  function syncDecimateSuppression() {
    const hideVal = _decimateDecalVisible ? 1.0 : 0.0;
    shieldBarrierUniforms.uDecimateHide.value = hideVal;
    hitUniforms.uDecimateHide.value = hideVal;
    rippleUniforms.uDecimateHide.value = hideVal;
    if (_decimateDecalVisible) {
      emitterRingMat.visible = false;
    } else {
      emitterRingMat.visible = true;
    }
  }

  let _rawDecimateMatOpacity = DECIMATE_BASE_OPACITY;
  Object.defineProperty(decimateDecalMat, 'opacity', {
    configurable: true,
    enumerable: true,
    get() { return _rawDecimateMatOpacity; },
    set(val) {
      const clamped = Math.max(0, Math.min(1, Number.isFinite(val) ? val : 1.0));
      _decimateOpacityScale = clamped;
      _rawDecimateMatOpacity = DECIMATE_BASE_OPACITY * _decimateOpacityScale;
      decimateUniforms.uOpacity.value = _rawDecimateMatOpacity;
    }
  });

  const decimateDecalMesh = new T.Mesh(assets.decimateDecalGeo, decimateDecalMat);
  decimateDecalMesh.name = SHIELD_DECIMATE_DECAL_NAME;
  decimateDecalMesh.visible = false;
  decimateDecalMesh.frustumCulled = false;
  decimateDecalMesh.userData.isDecal = true;
  decimateDecalMesh.userData.decalType = 'shield';
  decimateDecalMesh.userData.isDecimateDecal = true;
  decimateDecalMesh.userData.isShieldOverlay = true;
  shieldGroup.add(decimateDecalMesh);

  const _origDecimateVisDesc = Object.getOwnPropertyDescriptor(T.Object3D.prototype, 'visible');
  Object.defineProperty(decimateDecalMesh, 'visible', {
    configurable: true,
    enumerable: true,
    get() { return _decimateDecalVisible; },
    set(val) {
      const next = Boolean(val);
      const turnedOn = next && !_decimateDecalVisible;
      _decimateDecalVisible = next;
      if (_origDecimateVisDesc && _origDecimateVisDesc.set) {
        _origDecimateVisDesc.set.call(this, _decimateDecalVisible);
      }
      if (turnedOn && !_decimateTriggeredInternally) {
        _decimateStart = _elapsed;
        _decimateLoop = true;
        decimateUniforms.uProgress.value = 0.0;
        decimateUniforms.uBreachDir.value.copy(hitCycleDirections[0]);
      }
      if (!next) {
        decimateUniforms.uProgress.value = 0.0;
      }
      syncDecimateSuppression();
    }
  });

  const shieldMeshes = [barrierMesh, emitterRingMesh, hitDecalMesh, rippleDecalMesh, decimateDecalMesh];
  const byName = {
    [SHIELD_BARRIER_DECAL_NAME]: barrierMesh,
    [SHIELD_EMITTER_RING_DECAL_NAME]: emitterRingMesh,
    [SHIELD_HIT_DECAL_NAME]: hitDecalMesh,
    [SHIELD_RIPPLE_DECAL_NAME]: rippleDecalMesh,
    [SHIELD_DECIMATE_DECAL_NAME]: decimateDecalMesh
  };

  function refitBounds() {
    const { center, rx, ry, rz } = computeEnemyHullEllipsoid(mesh, T);
    shieldGroup.position.copy(center);
    barrierMesh.scale.set(rx, ry, rz);
    emitterRingMesh.scale.set(rx * 1.01, Math.max(0.7, ry * 0.88), rz * 1.01);
    hitDecalMesh.scale.set(rx * 1.008, ry * 1.008, rz * 1.008);
    rippleDecalMesh.scale.set(rx * 1.016, ry * 1.016, rz * 1.016);
    decimateDecalMesh.scale.set(rx * 1.004, ry * 1.004, rz * 1.004);
    decimateUniforms.uEllipsoidScale.value.set(rx * 1.004, ry * 1.004, rz * 1.004);
    decimateUniforms.uRadialDistance.value = DECIMATE_RADIAL_METERS;
  }
  refitBounds();

  function setShieldEnabled(enabled) {
    const val = Boolean(enabled);
    _manualOverrides = {};
    barrierMesh.visible = val;
    emitterRingMesh.visible = val;
    hitDecalMesh.visible = val;
    rippleDecalMesh.visible = val;
    decimateDecalMesh.visible = false;
  }

  function triggerShieldDecimation(directionVec = null, options = {}) {
    if (directionVec && typeof directionVec.x === 'number') {
      _decimateBreachDir.set(directionVec.x, directionVec.y || 0, directionVec.z || 1);
      if (_decimateBreachDir.lengthSq() < 0.0001) {
        _decimateBreachDir.set(0.28, 0.22, 0.93);
      }
      _decimateBreachDir.normalize();
    } else {
      _decimateBreachDir.set(0.28, 0.22, 0.93).normalize();
    }
    _decimateStart = _elapsed;
    _decimateLoop = Boolean(options && options.loop);
    decimateUniforms.uBreachDir.value.copy(_decimateBreachDir);
    decimateUniforms.uProgress.value = 0.0;
    _decimateTriggeredInternally = true;
    decimateDecalMesh.visible = true;
    _decimateTriggeredInternally = false;
  }

  function triggerShieldHit(directionVec) {
    if (directionVec && typeof directionVec.x === 'number') {
      _manualHitDir.set(directionVec.x, directionVec.y || 0, directionVec.z || 1);
      if (_manualHitDir.lengthSq() < 0.0001) {
        _manualHitDir.set(0.25, 0.35, 0.90);
      }
      _manualHitDir.normalize();
    } else {
      _manualHitDir.set(0.25, 0.35, 0.90).normalize();
    }
    _manualHitStart = _elapsed;
    hitDecalMesh.visible = true;
    rippleDecalMesh.visible = true;
    shieldBarrierUniforms.uHitDirA.value.copy(_manualHitDir);
    shieldBarrierUniforms.uWaveProgA.value = 0.04;
    hitUniforms.uHitDirA.value.copy(_manualHitDir);
    hitUniforms.uWaveProgA.value = 0.04;
    rippleUniforms.uHitDirA.value.copy(_manualHitDir);
    rippleUniforms.uWaveProgA.value = 0.04;
  }

  function update(dt = 0.016, elapsedSec = null) {
    if (typeof elapsedSec === 'number' && Number.isFinite(elapsedSec)) {
      _elapsed = elapsedSec;
    } else {
      _elapsed += Math.min(0.1, Math.max(0.001, Number(dt) || 0.016));
    }

    if (!barrierMesh.visible && !emitterRingMesh.visible && !hitDecalMesh.visible && !rippleDecalMesh.visible && !decimateDecalMesh.visible) {
      return;
    }

    const t = _elapsed + _phaseSeed;
    const phase = (t % 6.0) / 6.0 * Math.PI * 2;
    const hexOffX = (t * 0.09) % 1.0;
    const hexOffY = (t * 0.04) % 1.0;

    // Evaluate primary hit wave A (manual combat impact takes priority for 1.6s) + secondary ambient wave B
    const manualAge = _elapsed - _manualHitStart;
    let dirA = hitCycleDirections[0];
    let progA = 0.25;
    if (manualAge >= 0 && manualAge < 1.6) {
      dirA = _manualHitDir;
      progA = Math.min(1.0, manualAge / 1.6);
    } else {
      const cycleA = t % 2.1;
      const idxA = Math.floor(t / 2.1) % hitCycleDirections.length;
      dirA = hitCycleDirections[idxA];
      progA = cycleA / 2.1;
    }

    const cycleB = (t + 1.05) % 2.1;
    const idxB = (Math.floor((t + 1.05) / 2.1) + 1) % hitCycleDirections.length;
    const dirB = hitCycleDirections[idxB];
    const progB = cycleB / 2.1;

    shieldBarrierUniforms.uTime.value = t;
    shieldBarrierUniforms.uHexOffset.value.set(hexOffX, hexOffY);
    shieldBarrierUniforms.uHitDirA.value.copy(dirA);
    shieldBarrierUniforms.uWaveProgA.value = progA;
    shieldBarrierUniforms.uHitDirB.value.copy(dirB);
    shieldBarrierUniforms.uWaveProgB.value = progB;
    syncHitToggleStrength();

    if (barrierMesh.visible) {
      _shieldPulseFactor = 0.88 + 0.14 * Math.sin(phase * 3.0);
      _rawShieldMatOpacity = SHIELD_BASE_OPACITY * _shieldOpacityScale * _shieldPulseFactor;
      shieldBarrierUniforms.uOpacity.value = _rawShieldMatOpacity;
    }
    if (emitterRingMesh.visible) {
      _ringPulseFactor = 0.78 + 0.22 * Math.sin(phase * 4.0);
      _rawRingMatOpacity = RING_BASE_OPACITY * _ringOpacityScale * _ringPulseFactor;
      emitterRingMat.opacity = _ringOpacityScale;
    }
    if (hitDecalMesh.visible) {
      hitUniforms.uTime.value = t;
      hitUniforms.uHexOffset.value.set(hexOffX, hexOffY);
      hitUniforms.uHitDirA.value.copy(dirA);
      hitUniforms.uWaveProgA.value = progA;
      hitUniforms.uHitDirB.value.copy(dirB);
      hitUniforms.uWaveProgB.value = progB;
      hitUniforms.uOpacity.value = _rawHitMatOpacity;
    }
    if (rippleDecalMesh.visible) {
      rippleUniforms.uTime.value = t;
      rippleUniforms.uHexOffset.value.set(hexOffX, hexOffY);
      rippleUniforms.uHitDirA.value.copy(dirA);
      rippleUniforms.uWaveProgA.value = progA;
      rippleUniforms.uHitDirB.value.copy(dirB);
      rippleUniforms.uWaveProgB.value = progB;
      rippleUniforms.uOpacity.value = _rawRippleMatOpacity;
    }
    if (decimateDecalMesh.visible) {
      const decAge = Math.max(0.0, _elapsed - _decimateStart);
      decimateUniforms.uTime.value = t;
      decimateUniforms.uOpacity.value = _rawDecimateMatOpacity;
      if (_decimateLoop) {
        const cycle = decAge % DECIMATE_LOOP_DURATION;
        const slot = Math.floor(decAge / DECIMATE_LOOP_DURATION) % hitCycleDirections.length;
        decimateUniforms.uBreachDir.value.copy(hitCycleDirections[slot]);
        // Exact 1.0s radial decimation (0.0m -> 1.0m), followed by brief 0.35s clear pause
        decimateUniforms.uProgress.value = Math.min(1.0, cycle / DECIMATE_ONESHOT_DURATION);
      } else {
        const prog = Math.min(1.0, decAge / DECIMATE_ONESHOT_DURATION);
        decimateUniforms.uProgress.value = prog;
        if (decAge >= DECIMATE_ONESHOT_DURATION) {
          decimateDecalMesh.visible = false;
        }
      }
    }
  }

  const controller = {
    isNative: false,
    group: shieldGroup,
    names: [...SHIELD_DECAL_NAMES],
    meshes: {
      barrier: barrierMesh,
      emitterRing: emitterRingMesh,
      hitDecal: hitDecalMesh,
      rippleDecal: rippleDecalMesh,
      decimateDecal: decimateDecalMesh,
      all: shieldMeshes
    },
    setVisible(name, visible) {
      const target = byName[name] || (typeof mesh.getObjectByName === 'function' ? mesh.getObjectByName(name) : null);
      if (!target) return false;
      const val = Boolean(visible);
      _manualOverrides[name] = val;
      target.visible = val;
      return true;
    },
    toggle(name) {
      const target = byName[name] || (typeof mesh.getObjectByName === 'function' ? mesh.getObjectByName(name) : null);
      if (!target) return false;
      const next = !target.visible;
      _manualOverrides[name] = next;
      target.visible = next;
      return next;
    },
    setGroupVisible(prefixOrType, visible) {
      const val = Boolean(visible);
      for (const m of shieldMeshes) {
        if (m.name.startsWith(prefixOrType) || (m.userData && m.userData.decalType === prefixOrType)) {
          if (m.name === SHIELD_DECIMATE_DECAL_NAME && val) {
            _manualOverrides[m.name] = false;
            m.visible = false;
            continue;
          }
          _manualOverrides[m.name] = val;
          m.visible = val;
        }
      }
    },
    setAllVisible(visible) {
      setShieldEnabled(visible);
    },
    setShieldEnabled,
    setBarrierEnabled(enabled) {
      this.setVisible(SHIELD_BARRIER_DECAL_NAME, enabled);
    },
    setEmitterRingEnabled(enabled) {
      this.setVisible(SHIELD_EMITTER_RING_DECAL_NAME, enabled);
    },
    setHitDecalEnabled(enabled) {
      this.setVisible(SHIELD_HIT_DECAL_NAME, enabled);
    },
    setRippleDecalEnabled(enabled) {
      this.setVisible(SHIELD_RIPPLE_DECAL_NAME, enabled);
    },
    setDecimateDecalEnabled(enabled) {
      return this.setVisible(SHIELD_DECIMATE_DECAL_NAME, enabled);
    },
    setOpacity(opacity) {
      const clamped = Math.max(0, Math.min(1, Number.isFinite(opacity) ? opacity : 1.0));
      shieldBarrierMat.opacity = clamped;
      emitterRingMat.opacity = clamped;
      hitDecalMat.opacity = clamped;
      rippleDecalMat.opacity = clamped;
      decimateDecalMat.opacity = clamped;
    },
    syncShieldState(currentShieldHits, maxShieldHits) {
      const active = Math.max(0, Number(currentShieldHits) || 0);
      const maxVal = Math.max(active, Number(maxShieldHits) || 0);
      if (active <= 0) {
        if (_manualOverrides[SHIELD_BARRIER_DECAL_NAME] === undefined) barrierMesh.visible = false;
        if (_manualOverrides[SHIELD_EMITTER_RING_DECAL_NAME] === undefined) emitterRingMesh.visible = false;
        if (_manualOverrides[SHIELD_HIT_DECAL_NAME] === undefined) hitDecalMesh.visible = false;
        if (_manualOverrides[SHIELD_RIPPLE_DECAL_NAME] === undefined) rippleDecalMesh.visible = false;
        return;
      }
      const ratio = maxVal > 0 ? Math.max(0.45, active / maxVal) : 1.0;
      if (_manualOverrides[SHIELD_BARRIER_DECAL_NAME] === undefined) barrierMesh.visible = true;
      if (_manualOverrides[SHIELD_EMITTER_RING_DECAL_NAME] === undefined) emitterRingMesh.visible = true;
      if (_manualOverrides[SHIELD_HIT_DECAL_NAME] === undefined) hitDecalMesh.visible = true;
      if (_manualOverrides[SHIELD_RIPPLE_DECAL_NAME] === undefined) rippleDecalMesh.visible = true;
      if (_manualOverrides[SHIELD_DECIMATE_DECAL_NAME] === undefined) decimateDecalMesh.visible = false;
      shieldBarrierMat.opacity = 0.58 + 0.42 * ratio;
      emitterRingMat.opacity = 0.62 + 0.38 * ratio;
    },
    triggerShieldHit,
    triggerShieldDecimation,
    update,
    refitBounds,
    list() {
      return [...SHIELD_DECAL_NAMES];
    },
    getState() {
      return shieldMeshes.map((m, idx) => ({
        index: idx,
        decalName: m.name,
        category: 'shield',
        visible: Boolean(m.visible)
      }));
    }
  };

  // Register on mesh.userData matching decal skill & meshy_test_0/index.html auto-discovery
  mesh.userData.shieldDecalsController = controller;
  const existingDecals = mesh.userData.decals || {};
  const existingAll = Array.isArray(existingDecals.all) ? existingDecals.all : [];
  const mergedAll = [...existingAll];
  for (const sm of shieldMeshes) {
    if (!mergedAll.includes(sm)) mergedAll.push(sm);
  }
  mesh.userData.decals = {
    ...existingDecals,
    shields: [...shieldMeshes],
    shield: barrierMesh,
    shieldRing: emitterRingMesh,
    hitDecal: hitDecalMesh,
    rippleDecal: rippleDecalMesh,
    decimateDecal: decimateDecalMesh,
    all: mergedAll
  };

  // Attach or extend mesh.userData.decalController so programmatic callers can toggle any decal by name
  if (!mesh.userData.decalController) {
    mesh.userData.decalController = {
      setVisible: (name, visible) => controller.setVisible(name, visible),
      toggle: (name) => controller.toggle(name),
      setGroupVisible: (prefixOrType, visible) => controller.setGroupVisible(prefixOrType, visible),
      setAllVisible: (visible) => controller.setAllVisible(visible),
      setOpacity: (opacity) => controller.setOpacity(opacity),
      list: () => controller.list()
    };
  }

  return controller;
}

/**
 * Syncs all 4 shield decals to the enemy's current shield hits (0 = hidden, >0 = active).
 * Guarantees every enemy has all 4 shield decals attached.
 */
export function syncEnemyShieldDecals(mesh, currentShieldHits, maxShieldHits) {
  if (!mesh) return null;
  const ctrl = ensureEnemyShieldDecals(mesh);
  if (!ctrl) return null;
  ctrl.syncShieldState(currentShieldHits, maxShieldHits);
  return ctrl;
}

/**
 * Triggers a directional shield impact shockwave on `hit_decal` & `ripple_decal`.
 * Automatically transforms world-space direction into the enemy mesh's local space.
 */
export function triggerEnemyShieldDecalHit(mesh, worldImpactDir = null) {
  if (!mesh) return false;
  const ctrl = ensureEnemyShieldDecals(mesh);
  if (!ctrl) return false;

  const localDir = new THREE.Vector3(0.25, 0.35, 0.90);
  if (worldImpactDir && typeof worldImpactDir.x === 'number') {
    localDir.set(worldImpactDir.x, worldImpactDir.y || 0, worldImpactDir.z || 1);
    if (localDir.lengthSq() > 0.0001) {
      localDir.normalize();
      try {
        if (mesh.quaternion) {
          const invQ = mesh.quaternion.clone().invert();
          localDir.applyQuaternion(invQ).normalize();
        }
      } catch (_) {}
    } else {
      localDir.set(0.25, 0.35, 0.90).normalize();
    }
  }
  ctrl.triggerShieldHit(localDir);
  return true;
}

/**
 * Triggers the 3D hexagonal shield decimation shatter (`decimate_decal`) on an enemy mesh.
 * By default runs as a one-shot combat shatter (`loop: false`) from `worldImpactDir`.
 */
export function triggerEnemyShieldDecimation(mesh, worldImpactDir = null, options = { loop: false }) {
  if (!mesh) return false;

  // Prefer the dedicated StageObjectPool `decimate_decal` pool for zero-allocation combat performance
  const stagePool = (options && options.stageObjectPool)
    || (typeof window !== 'undefined' && window.stageObjectPool ? window.stageObjectPool : null);
  if (stagePool && typeof stagePool.spawnDecimateDecal === 'function' && !(options && options.forceInline)) {
    const existingCtrl = mesh.userData && mesh.userData.shieldDecalsController;
    if (existingCtrl && existingCtrl.meshes && existingCtrl.meshes.decimateDecal) {
      existingCtrl.meshes.decimateDecal.visible = false;
    }
    const spawned = stagePool.spawnDecimateDecal(mesh, worldImpactDir, options);
    if (spawned) return true;
  }

  const ctrl = ensureEnemyShieldDecals(mesh);
  if (!ctrl || typeof ctrl.triggerShieldDecimation !== 'function') return false;

  const localDir = new THREE.Vector3(0.28, 0.22, 0.93);
  if (worldImpactDir && typeof worldImpactDir.x === 'number') {
    localDir.set(worldImpactDir.x, worldImpactDir.y || 0, worldImpactDir.z || 1);
    if (localDir.lengthSq() > 0.0001) {
      localDir.normalize();
      try {
        if (mesh.quaternion) {
          const invQ = mesh.quaternion.clone().invert();
          localDir.applyQuaternion(invQ).normalize();
        }
      } catch (_) {}
    } else {
      localDir.set(0.28, 0.22, 0.93).normalize();
    }
  }
  ctrl.triggerShieldDecimation(localDir, options);
  return true;
}

/**
 * Advances shader uniforms (hex drift, pulse, hit blink, 3D ripple wave, hex decimation) for non-native shield decals.
 */
export function updateEnemyShieldDecals(mesh, dt = 0.016, elapsedSec = null) {
  if (!mesh || !mesh.userData || !mesh.userData.shieldDecalsController) return;
  const ctrl = mesh.userData.shieldDecalsController;
  if (!ctrl.isNative && typeof ctrl.update === 'function') {
    ctrl.update(dt, elapsedSec);
  }
}

/**
 * Refits shield decal ellipsoid bounds after an async custom GLB model finishes attaching.
 */
export function refitEnemyShieldDecals(mesh) {
  if (!mesh || !mesh.userData || !mesh.userData.shieldDecalsController) return;
  const ctrl = mesh.userData.shieldDecalsController;
  if (typeof ctrl.refitBounds === 'function') {
    ctrl.refitBounds();
  }
}

export const UNIFIED_POOL_PARK_Y = -10000;
export const UNIFIED_POOL_GROUP = "CharacterPool";
