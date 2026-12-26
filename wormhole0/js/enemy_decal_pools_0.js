/**
 * Pooled Enemy Destruct & Shield Decimate Decals System (Wormhole0 — All Stages & Devices)
 * =========================================================================================
 * Loads and manages both new procedural 3D hexagon decals SEPARATELY inside each stage's
 * StageObjectPool for maximum cross-device performance (mobile, desktop, VR, ARCore):
 *
 *   1. `destruct`       (`EnemyDestructDecalPool`)
 *      - Breaks the enemy ship model into real hull-colored 3D hexagons (0.00s - 0.28s),
 *        implodes every hexagon into a single singularity point (0.28s - 1.20s),
 *        and radially decimates them back out +1.0m over 1.0s (1.20s - 2.20s).
 *      - Hull hex BufferGeometry is sampled & baked ONCE per enemy model type during pool
 *        pre-warm (zero CPU mesh traversal, zero canvas.getImageData, zero GC during combat).
 *      - Plays independently at the enemy's exact world transform so dead enemy meshes
 *        return to their enemy pool immediately without blocking recycling.
 *
 *   2. `decimate_decal` (`EnemyDecimateDecalPool`)
 *      - Exact 1.0m radial outward 3D hexagon shield decimation over 1.0s whenever an
 *        enemy shield is broken or an enemy is destroyed while a shield is deployed.
 *      - Shares ONE single unit Goldberg polyhedron BufferGeometry across all enemies
 *        and all stages, scaled in metric shader space via `uEllipsoidScale`.
 *      - Tracks living enemies while their shield shatters and detaches cleanly if the
 *        enemy is destroyed mid-shatter.
 *
 * Every pooled decal mesh preserves the decal skill contract:
 *   - `mesh.name`: `'destruct'` or `'decimate_decal'`
 *   - `mesh.userData.isDecal = true`
 *   - `mesh.userData.decalType = 'destruct'` | `'shield'`
 *   - `transparent: true`, `depthWrite: false`, `side: THREE.DoubleSide`
 *   - Full programmatic ON/OFF, opacity, and trigger controls.
 */

import * as THREE from 'three';

export const DESTRUCT_DECAL_NAME = 'destruct';
export const DECIMATE_DECAL_NAME = 'decimate_decal';

const DESTRUCT_BREAK_DURATION = 0.28;
const DESTRUCT_IMPLODE_DURATION = 0.92;
const DESTRUCT_DECIMATE_DURATION = 1.0;
const DESTRUCT_TOTAL_DURATION = DESTRUCT_BREAK_DURATION + DESTRUCT_IMPLODE_DURATION + DESTRUCT_DECIMATE_DURATION; // 2.20s
const DESTRUCT_LOOP_CYCLE = DESTRUCT_TOTAL_DURATION + 0.40; // 2.60s
const DESTRUCT_RADIAL_METERS = 1.0;

const DECIMATE_RADIAL_METERS = 1.0;
const DECIMATE_DURATION = 1.0;
const DECIMATE_LOOP_CYCLE = 1.35;

// =============================================================================
// SHARED GPU GEOMETRY CACHES (1x BUILD PER THREE INSTANCE / ENEMY KIND)
// =============================================================================
const sharedUnitDecimateGeoByThree = new WeakMap();
const sharedFallbackDestructTemplateByThree = new WeakMap();
const sharedDestructTemplatesByKey = new Map();
const sharedShieldEllipsoidByKey = new Map();
const textureSamplerCache = new WeakMap();

const _tmpVecA = new THREE.Vector3();
const _tmpVecB = new THREE.Vector3();
const _tmpVecC = new THREE.Vector3();
const _tmpQuat = new THREE.Quaternion();
const _tmpScale = new THREE.Vector3();
const _tmpInvQuat = new THREE.Quaternion();

function hash4(seed, a, b, c) {
  const s1 = Math.sin(seed * 12.9898 + a * 78.233 + b * 37.719 + c * 93.137) * 43758.5453;
  const s2 = Math.sin(seed * 39.346 + b * 11.135 + c * 83.155 + a * 41.711) * 24634.6345;
  const s3 = Math.sin(seed * 73.156 + c * 52.235 + a * 19.731 + b * 67.311) * 19384.2731;
  const s4 = Math.sin(seed * 91.732 + a * 63.173 + b * 29.513 + c * 57.917) * 31947.5819;
  return [s1 - Math.floor(s1), s2 - Math.floor(s2), s3 - Math.floor(s3), s4 - Math.floor(s4)];
}

/**
 * Builds ONE shared unit Goldberg polyhedron (dual of N-subdivided icosahedron)
 * composed of discrete 3D hexagon tiles covering a unit sphere.
 * Shared across every `decimate_decal` slot in every stage pool.
 */
export function getSharedUnitDecimateGeometry(T = THREE, subdiv = 5) {
  let cached = sharedUnitDecimateGeoByThree.get(T);
  if (cached) return cached;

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
  function getVertIdx(x, y, z) {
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
        row.push(getVertIdx(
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
    const v0 = verts[i0], v1 = verts[i1], v2 = verts[i2];
    const cx = v0[0] + v1[0] + v2[0];
    const cy = v0[1] + v1[1] + v2[1];
    const cz = v0[2] + v1[2] + v2[2];
    const cl = Math.hypot(cx, cy, cz) || 1.0;
    triCentroids[t] = [cx / cl, cy / cl, cz / cl];
    incident[i0].push(t);
    incident[i1].push(t);
    incident[i2].push(t);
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
      const dx = c[0] - n[0], dy = c[1] - n[1], dz = c[2] - n[2];
      return { pt: c, ang: Math.atan2(dx * t2x + dy * t2y + dz * t2z, dx * t1x + dy * t1y + dz * t1z) };
    });
    ring.sort((a, b) => a.ang - b.ang);

    const cx = n[0], cy = n[1], cz = n[2];
    const r4 = hash4(u + 1.0, cx, cy, cz);
    let ax = r4[0] * 2.0 - 1.0, ay = r4[1] * 2.0 - 1.0, az = r4[2] * 2.0 - 1.0;
    const al = Math.hypot(ax, ay, az);
    if (al < 0.05) { ax = t1x; ay = t1y; az = t1z; } else { ax /= al; ay /= al; az /= al; }

    const baseV = positions.length / 3;
    positions.push(cx, cy, cz);
    normals.push(cx, cy, cz);
    cellCenters.push(cx, cy, cz);
    cellUnitPositions.push(cx, cy, cz);
    cellNormals.push(cx, cy, cz);
    localOffsets.push(0, 0, 0);
    hexRadials.push(0.0);
    randAttrs.push(r4[0], r4[1], r4[2], r4[3]);
    rotAxes.push(ax, ay, az);

    const k = ring.length;
    for (let m = 0; m < k; m++) {
      const p = ring[m].pt;
      positions.push(p[0], p[1], p[2]);
      normals.push(cx, cy, cz);
      cellCenters.push(cx, cy, cz);
      cellUnitPositions.push(cx, cy, cz);
      cellNormals.push(cx, cy, cz);
      localOffsets.push(p[0] - cx, p[1] - cy, p[2] - cz);
      hexRadials.push(1.0);
      randAttrs.push(r4[0], r4[1], r4[2], r4[3]);
      rotAxes.push(ax, ay, az);
    }
    for (let m = 0; m < k; m++) {
      indices.push(baseV, baseV + 1 + m, baseV + 1 + ((m + 1) % k));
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
  geo.userData = geo.userData || {};
  geo.userData._isSharedAsset = true;

  cached = geo;
  sharedUnitDecimateGeoByThree.set(T, cached);
  return cached;
}

function getFallbackDestructTemplate(T = THREE) {
  let cached = sharedFallbackDestructTemplateByThree.get(T);
  if (cached) return cached;

  const targetHexCount = 192;
  const rx = 1.45, ry = 0.85, rz = 1.75;
  const hexR = 0.22;
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));
  const positions = [], normals = [], cellCenters = [], cellNormals = [];
  const localOffsets = [], hexRadials = [], tileColors = [], randAttrs = [], rotAxes = [], indices = [];

  for (let h = 0; h < targetHexCount; h++) {
    const yNorm = 1 - (h / (targetHexCount - 1)) * 2;
    const radAtY = Math.sqrt(Math.max(0, 1 - yNorm * yNorm));
    const theta = goldenAngle * h;
    const ux = Math.cos(theta) * radAtY;
    const uy = yNorm;
    const uz = Math.sin(theta) * radAtY;
    const px = ux * rx, py = uy * ry, pz = uz * rz;
    const nl = Math.hypot(ux / rx, uy / ry, uz / rz) || 1.0;
    const nx = (ux / rx) / nl, ny = (uy / ry) / nl, nz = (uz / rz) / nl;

    const upx = Math.abs(ny) < 0.9 ? 0 : 1, upy = Math.abs(ny) < 0.9 ? 1 : 0, upz = 0;
    let t1x = upy * nz - upz * ny, t1y = upz * nx - upx * nz, t1z = upx * ny - upy * nx;
    const t1l = Math.hypot(t1x, t1y, t1z) || 1.0;
    t1x /= t1l; t1y /= t1l; t1z /= t1l;
    const t2x = ny * t1z - nz * t1y, t2y = nz * t1x - nx * t1z, t2z = nx * t1y - ny * t1x;

    const r4 = hash4(h + 1.0, px, py, pz);
    let ax = r4[0] * 2.0 - 1.0, ay = r4[1] * 2.0 - 1.0, az = r4[2] * 2.0 - 1.0;
    const al = Math.hypot(ax, ay, az);
    if (al < 0.05) { ax = t1x; ay = t1y; az = t1z; } else { ax /= al; ay /= al; az /= al; }

    const rotOff = r4[3] * 1.04719755;
    const baseV = positions.length / 3;
    const colR = 0.65 + r4[0] * 0.25, colG = 0.72 + r4[1] * 0.22, colB = 0.84 + r4[2] * 0.16;

    positions.push(px, py, pz);
    normals.push(nx, ny, nz);
    cellCenters.push(px, py, pz);
    cellNormals.push(nx, ny, nz);
    localOffsets.push(0, 0, 0);
    hexRadials.push(0.0);
    tileColors.push(colR, colG, colB);
    randAttrs.push(r4[0], r4[1], r4[2], r4[3]);
    rotAxes.push(ax, ay, az);

    for (let k = 0; k < 6; k++) {
      const ang = rotOff + k * 1.0471975512;
      const ca = Math.cos(ang) * hexR;
      const sa = Math.sin(ang) * hexR;
      const ox = t1x * ca + t2x * sa;
      const oy = t1y * ca + t2y * sa;
      const oz = t1z * ca + t2z * sa;
      positions.push(px + ox, py + oy, pz + oz);
      normals.push(nx, ny, nz);
      cellCenters.push(px, py, pz);
      cellNormals.push(nx, ny, nz);
      localOffsets.push(ox, oy, oz);
      hexRadials.push(1.0);
      tileColors.push(colR, colG, colB);
      randAttrs.push(r4[0], r4[1], r4[2], r4[3]);
      rotAxes.push(ax, ay, az);
    }
    for (let k = 0; k < 6; k++) {
      indices.push(baseV, baseV + 1 + k, baseV + 1 + ((k + 1) % 6));
    }
  }

  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new T.Float32BufferAttribute(normals, 3));
  geo.setAttribute('aCellCenter', new T.Float32BufferAttribute(cellCenters, 3));
  geo.setAttribute('aCellNormal', new T.Float32BufferAttribute(cellNormals, 3));
  geo.setAttribute('aLocalOffset', new T.Float32BufferAttribute(localOffsets, 3));
  geo.setAttribute('aHexRadial', new T.Float32BufferAttribute(hexRadials, 1));
  geo.setAttribute('aTileColor', new T.Float32BufferAttribute(tileColors, 3));
  geo.setAttribute('aRand', new T.Float32BufferAttribute(randAttrs, 4));
  geo.setAttribute('aRotAxis', new T.Float32BufferAttribute(rotAxes, 3));
  geo.setIndex(indices);
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  geo.userData = geo.userData || {};
  geo.userData._isSharedAsset = true;

  cached = {
    geometry: geo,
    implodeCenter: new T.Vector3(0, 0, 0),
    isFallback: true
  };
  sharedFallbackDestructTemplateByThree.set(T, cached);
  return cached;
}

function isDecalOrFxNode(obj) {
  if (!obj) return true;
  const ud = obj.userData || {};
  if (
    ud.isDecal || ud.isEnemyShieldDecalsGroup || ud.isShieldOverlay ||
    ud.isWeaponBeam || ud.isLaserGuide || ud.isDestructDecal || ud.isDecimateDecal
  ) return true;
  const n = obj.name || '';
  if (
    n === 'destruct' || n === 'decimate_decal' || n === 'hit_decal' || n === 'ripple_decal' ||
    n.startsWith('Decal_') || n.startsWith('LaserBattery_') || n.includes('_FX_') ||
    n.includes('ShieldGroup') || n.includes('EnemyShieldDecals')
  ) return true;
  return false;
}

function isTransientPlumeOrParticle(obj) {
  if (!obj) return false;
  if (obj.isPoints || obj.isSprite) return true;
  const n = obj.name || '';
  return n.includes('Plume') || n.includes('Wake_Particles') || n.includes('GlowHalo') || n.includes('EnginePlume');
}

function getTextureSampler(tex) {
  if (!tex || !tex.image || typeof document === 'undefined') return null;
  if (textureSamplerCache.has(tex)) return textureSamplerCache.get(tex);
  let sampler = null;
  try {
    const img = tex.image;
    const w = img.width || img.naturalWidth || 0;
    const h = img.height || img.naturalHeight || 0;
    if (w > 0 && h > 0) {
      const size = 32;
      const can = document.createElement('canvas');
      can.width = size;
      can.height = size;
      const ctx = can.getContext('2d');
      if (ctx) {
        ctx.drawImage(img, 0, 0, size, size);
        const data = ctx.getImageData(0, 0, size, size).data;
        sampler = { size, data };
      }
    }
  } catch (_) {
    sampler = null;
  }
  textureSamplerCache.set(tex, sampler);
  return sampler;
}

function sampleMaterialColor(material, u = 0.5, v = 0.5) {
  const m = Array.isArray(material) ? material[0] : material;
  let r = 0.72, g = 0.78, b = 0.86;
  if (m && m.color && typeof m.color.r === 'number') {
    r = m.color.r; g = m.color.g; b = m.color.b;
  }
  const sampler = m && m.map ? getTextureSampler(m.map) : null;
  if (sampler) {
    const sz = sampler.size;
    const uu = ((u % 1.0) + 1.0) % 1.0;
    const vv = 1.0 - (((v % 1.0) + 1.0) % 1.0);
    const px = Math.min(sz - 1, Math.max(0, Math.floor(uu * sz)));
    const py = Math.min(sz - 1, Math.max(0, Math.floor(vv * sz)));
    const idx = (py * sz + px) * 4;
    r *= sampler.data[idx] / 255.0;
    g *= sampler.data[idx + 1] / 255.0;
    b *= sampler.data[idx + 2] / 255.0;
  }
  if (m && m.emissive && typeof m.emissive.r === 'number') {
    const ei = Math.min(1.0, Number.isFinite(m.emissiveIntensity) ? m.emissiveIntensity * 0.35 : 0.25);
    r = Math.min(1.0, r + m.emissive.r * ei);
    g = Math.min(1.0, g + m.emissive.g * ei);
    b = Math.min(1.0, b + m.emissive.b * ei);
  }
  const lum = r * 0.299 + g * 0.587 + b * 0.114;
  if (lum < 0.16) {
    r = Math.min(1.0, r + 0.14);
    g = Math.min(1.0, g + 0.20);
    b = Math.min(1.0, b + 0.26);
  }
  return [r, g, b];
}

export function resolveEnemyDecalTemplateKey(enemyMesh, enemyConfig = null) {
  const ud = (enemyMesh && enemyMesh.userData) ? enemyMesh.userData : {};
  const cfg = enemyConfig || ud.config || {};
  const key = (
    ud.proceduralEnemyKind ||
    ud.pooledEnemyKey ||
    ud.poolKey ||
    cfg.model_3d_type ||
    cfg.enemy_id ||
    cfg.id ||
    (enemyMesh && enemyMesh.name) ||
    'generic_enemy'
  );
  return String(key).trim().toLowerCase() || 'generic_enemy';
}

/**
 * Samples an enemy mesh's real hull triangles & material/texture colors ONCE in mesh-local
 * space (position=0, quat=identity, scale=1) and caches the resulting 3D hexagon BufferGeometry
 * under `enemyKey`. Subsequent enemy deaths reuse this shared GPU buffer with zero CPU work.
 */
export function prewarmEnemyDestructTemplate(enemyKey, enemyMesh, options = {}) {
  const T = (options && options.THREE) ? options.THREE : THREE;
  const resolvedKey = enemyKey ? String(enemyKey).trim().toLowerCase() : resolveEnemyDecalTemplateKey(enemyMesh);
  if (!enemyMesh || typeof enemyMesh.traverse !== 'function') {
    return sharedDestructTemplatesByKey.get(resolvedKey) || getFallbackDestructTemplate(T);
  }
  if (sharedDestructTemplatesByKey.has(resolvedKey) && !(options && options.force)) {
    return sharedDestructTemplatesByKey.get(resolvedKey);
  }

  const targetHexCount = Math.max(96, Math.floor((options && options.hexCount) || 320));

  // Temporarily neutralize root transform so hex tiles are baked in exact enemyMesh local space
  const origPos = enemyMesh.position.clone();
  const origQuat = enemyMesh.quaternion.clone();
  const origScale = enemyMesh.scale.clone();

  let template = null;
  try {
    enemyMesh.position.set(0, 0, 0);
    enemyMesh.quaternion.identity();
    enemyMesh.scale.set(1, 1, 1);
    enemyMesh.updateMatrixWorld(true);

    const invRoot = enemyMesh.matrixWorld.clone().invert();
    const localMat = new T.Matrix4();
    const vA = new T.Vector3();
    const vB = new T.Vector3();
    const vC = new T.Vector3();
    const e1 = new T.Vector3();
    const e2 = new T.Vector3();
    const fn = new T.Vector3();

    const hullMeshes = [];
    enemyMesh.traverse((child) => {
      if (!child || !child.isMesh || !child.geometry) return;
      let p = child;
      while (p && p !== enemyMesh) {
        if (isDecalOrFxNode(p)) return;
        p = p.parent;
      }
      if (isDecalOrFxNode(child) || isTransientPlumeOrParticle(child)) return;
      const posAttr = child.geometry.getAttribute && child.geometry.getAttribute('position');
      if (!posAttr || posAttr.count < 3) return;
      hullMeshes.push(child);
    });

    const triPool = [];
    const cumAreas = [];
    let totalArea = 0.0;
    let minX = Infinity, minY = Infinity, minZ = Infinity;
    let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;

    for (let mi = 0; mi < hullMeshes.length; mi++) {
      const m = hullMeshes[mi];
      const geo = m.geometry;
      const posAttr = geo.getAttribute('position');
      const uvAttr = geo.getAttribute('uv');
      const idxAttr = geo.index;
      const triCount = idxAttr ? Math.floor(idxAttr.count / 3) : Math.floor(posAttr.count / 3);
      if (triCount <= 0) continue;

      localMat.multiplyMatrices(invRoot, m.matrixWorld);
      const step = Math.max(1, Math.floor(triCount / 2200));

      for (let t = 0; t < triCount; t += step) {
        const i0 = idxAttr ? idxAttr.getX(t * 3) : t * 3;
        const i1 = idxAttr ? idxAttr.getX(t * 3 + 1) : t * 3 + 1;
        const i2 = idxAttr ? idxAttr.getX(t * 3 + 2) : t * 3 + 2;
        vA.fromBufferAttribute(posAttr, i0).applyMatrix4(localMat);
        vB.fromBufferAttribute(posAttr, i1).applyMatrix4(localMat);
        vC.fromBufferAttribute(posAttr, i2).applyMatrix4(localMat);

        if (!Number.isFinite(vA.x) || !Number.isFinite(vB.x) || !Number.isFinite(vC.x)) continue;

        e1.subVectors(vB, vA);
        e2.subVectors(vC, vA);
        fn.crossVectors(e1, e2);
        const area = 0.5 * fn.length() * step;
        if (area < 1e-6) continue;
        fn.normalize();

        let uMid = 0.5, vMid = 0.5;
        if (uvAttr) {
          uMid = (uvAttr.getX(i0) + uvAttr.getX(i1) + uvAttr.getX(i2)) / 3.0;
          vMid = (uvAttr.getY(i0) + uvAttr.getY(i1) + uvAttr.getY(i2)) / 3.0;
        }
        const rgb = sampleMaterialColor(m.material, uMid, vMid);

        if (vA.x < minX) minX = vA.x; if (vA.x > maxX) maxX = vA.x;
        if (vA.y < minY) minY = vA.y; if (vA.y > maxY) maxY = vA.y;
        if (vA.z < minZ) minZ = vA.z; if (vA.z > maxZ) maxZ = vA.z;
        if (vB.x < minX) minX = vB.x; if (vB.x > maxX) maxX = vB.x;
        if (vB.y < minY) minY = vB.y; if (vB.y > maxY) maxY = vB.y;
        if (vB.z < minZ) minZ = vB.z; if (vB.z > maxZ) maxZ = vB.z;
        if (vC.x < minX) minX = vC.x; if (vC.x > maxX) maxX = vC.x;
        if (vC.y < minY) minY = vC.y; if (vC.y > maxY) maxY = vC.y;
        if (vC.z < minZ) minZ = vC.z; if (vC.z > maxZ) maxZ = vC.z;

        totalArea += area;
        cumAreas.push(totalArea);
        triPool.push([
          vA.x, vA.y, vA.z,
          vB.x, vB.y, vB.z,
          vC.x, vC.y, vC.z,
          fn.x, fn.y, fn.z,
          rgb[0], rgb[1], rgb[2]
        ]);
      }
    }

    if (triPool.length > 0 && totalArea > 1e-5) {
      const icx = Number.isFinite(minX) ? (minX + maxX) * 0.5 : 0.0;
      const icy = Number.isFinite(minY) ? (minY + maxY) * 0.5 : 0.0;
      const icz = Number.isFinite(minZ) ? (minZ + maxZ) * 0.5 : 0.0;

      // Also cache exact shield ellipsoid bounds for decimate_decal from the same pass!
      const sx = Math.max(0.01, maxX - minX);
      const sy = Math.max(0.01, maxY - minY);
      const sz = Math.max(0.01, maxZ - minZ);
      if (Math.hypot(sx, sy, sz) > 0.08 && Math.hypot(sx, sy, sz) < 80.0 && !sharedShieldEllipsoidByKey.has(resolvedKey)) {
        const isStage4Dread = resolvedKey.includes('dreadnaught') || resolvedKey.includes('dreadnought');
        sharedShieldEllipsoidByKey.set(resolvedKey, {
          center: new T.Vector3(icx, icy, icz),
          rx: isStage4Dread ? 2.89 : Math.max(0.85, Math.min(5.8, sx * 0.5 * 1.24)),
          ry: isStage4Dread ? 1.07 : Math.max(0.68, Math.min(4.2, sy * 0.5 * 1.32)),
          rz: isStage4Dread ? 4.13 : Math.max(0.95, Math.min(6.8, sz * 0.5 * 1.24))
        });
      }

      const positions = [], normals = [], cellCenters = [], cellNormals = [];
      const localOffsets = [], hexRadials = [], tileColors = [], randAttrs = [], rotAxes = [], indices = [];
      const hexR = Math.max(0.085, Math.min(0.40, Math.sqrt(totalArea / (targetHexCount * 2.1)) * 1.12));

      for (let h = 0; h < targetHexCount; h++) {
        const uArea = ((h + 0.5) / targetHexCount) * totalArea;
        let lo = 0, hi = cumAreas.length - 1;
        while (lo < hi) {
          const mid = (lo + hi) >> 1;
          if (cumAreas[mid] < uArea) lo = mid + 1;
          else hi = mid;
        }
        const tr = triPool[lo];
        const r4 = hash4(h + 1.0, tr[0], tr[1], tr[2]);
        const su = Math.sqrt(r4[0]);
        const b0 = 1.0 - su;
        const b1 = r4[1] * su;
        const b2 = 1.0 - b0 - b1;

        const px = tr[0] * b0 + tr[3] * b1 + tr[6] * b2;
        const py = tr[1] * b0 + tr[4] * b1 + tr[7] * b2;
        const pz = tr[2] * b0 + tr[5] * b1 + tr[8] * b2;

        let nx = tr[9], ny = tr[10], nz = tr[11];
        const dxC = px - icx, dyC = py - icy, dzC = pz - icz;
        if (nx * dxC + ny * dyC + nz * dzC < 0.0) {
          nx = -nx; ny = -ny; nz = -nz;
        }
        const nl = Math.hypot(nx, ny, nz) || 1.0;
        nx /= nl; ny /= nl; nz /= nl;

        const ux = Math.abs(ny) < 0.9 ? 0 : 1, uy = Math.abs(ny) < 0.9 ? 1 : 0, uz = 0;
        let t1x = uy * nz - uz * ny, t1y = uz * nx - ux * nz, t1z = ux * ny - uy * nx;
        const t1l = Math.hypot(t1x, t1y, t1z) || 1.0;
        t1x /= t1l; t1y /= t1l; t1z /= t1l;
        const t2x = ny * t1z - nz * t1y, t2y = nz * t1x - nx * t1z, t2z = nx * t1y - ny * t1x;

        let ax = r4[0] * 2.0 - 1.0, ay = r4[1] * 2.0 - 1.0, az = r4[2] * 2.0 - 1.0;
        const al = Math.hypot(ax, ay, az);
        if (al < 0.05) { ax = t1x; ay = t1y; az = t1z; } else { ax /= al; ay /= al; az /= al; }

        const rotOff = r4[3] * 1.04719755;
        const baseV = positions.length / 3;

        positions.push(px, py, pz);
        normals.push(nx, ny, nz);
        cellCenters.push(px, py, pz);
        cellNormals.push(nx, ny, nz);
        localOffsets.push(0, 0, 0);
        hexRadials.push(0.0);
        tileColors.push(tr[12], tr[13], tr[14]);
        randAttrs.push(r4[0], r4[1], r4[2], r4[3]);
        rotAxes.push(ax, ay, az);

        for (let k = 0; k < 6; k++) {
          const ang = rotOff + k * 1.0471975512;
          const ca = Math.cos(ang) * hexR;
          const sa = Math.sin(ang) * hexR;
          const ox = t1x * ca + t2x * sa;
          const oy = t1y * ca + t2y * sa;
          const oz = t1z * ca + t2z * sa;
          positions.push(px + ox, py + oy, pz + oz);
          normals.push(nx, ny, nz);
          cellCenters.push(px, py, pz);
          cellNormals.push(nx, ny, nz);
          localOffsets.push(ox, oy, oz);
          hexRadials.push(1.0);
          tileColors.push(tr[12], tr[13], tr[14]);
          randAttrs.push(r4[0], r4[1], r4[2], r4[3]);
          rotAxes.push(ax, ay, az);
        }
        for (let k = 0; k < 6; k++) {
          indices.push(baseV, baseV + 1 + k, baseV + 1 + ((k + 1) % 6));
        }
      }

      const geo = new T.BufferGeometry();
      geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
      geo.setAttribute('normal', new T.Float32BufferAttribute(normals, 3));
      geo.setAttribute('aCellCenter', new T.Float32BufferAttribute(cellCenters, 3));
      geo.setAttribute('aCellNormal', new T.Float32BufferAttribute(cellNormals, 3));
      geo.setAttribute('aLocalOffset', new T.Float32BufferAttribute(localOffsets, 3));
      geo.setAttribute('aHexRadial', new T.Float32BufferAttribute(hexRadials, 1));
      geo.setAttribute('aTileColor', new T.Float32BufferAttribute(tileColors, 3));
      geo.setAttribute('aRand', new T.Float32BufferAttribute(randAttrs, 4));
      geo.setAttribute('aRotAxis', new T.Float32BufferAttribute(rotAxes, 3));
      geo.setIndex(indices);
      geo.computeBoundingBox();
      geo.computeBoundingSphere();
      geo.userData = geo.userData || {};
      geo.userData._isSharedAsset = true;

      template = {
        key: resolvedKey,
        geometry: geo,
        implodeCenter: new T.Vector3(icx, icy, icz),
        isFallback: false
      };
      sharedDestructTemplatesByKey.set(resolvedKey, template);
    }
  } catch (err) {
    console.warn(`[EnemyDecalPools] Prewarm destruct template fallback for '${resolvedKey}':`, err);
  } finally {
    enemyMesh.position.copy(origPos);
    enemyMesh.quaternion.copy(origQuat);
    enemyMesh.scale.copy(origScale);
    enemyMesh.updateMatrixWorld(true);
  }

  return template || getFallbackDestructTemplate(T);
}

export function getEnemyShieldEllipsoidBounds(enemyMesh, enemyKey = null, T = THREE) {
  const key = enemyKey ? String(enemyKey).trim().toLowerCase() : resolveEnemyDecalTemplateKey(enemyMesh);
  if (sharedShieldEllipsoidByKey.has(key)) {
    return sharedShieldEllipsoidByKey.get(key);
  }
  // Check if enemy already has an attached shieldDecalsController with computed bounds
  if (enemyMesh && enemyMesh.userData && enemyMesh.userData.shieldDecalsController) {
    const ctrl = enemyMesh.userData.shieldDecalsController;
    const bm = ctrl.meshes && ctrl.meshes.barrier;
    const grp = ctrl.group;
    if (bm && bm.scale && bm.scale.x > 0.1) {
      const res = {
        center: (grp && grp.position) ? grp.position.clone() : new T.Vector3(0, 0, 0),
        rx: bm.scale.x,
        ry: bm.scale.y,
        rz: bm.scale.z
      };
      sharedShieldEllipsoidByKey.set(key, res);
      return res;
    }
  }
  // Fallback from declared enemy dimensions
  const dims = enemyMesh && enemyMesh.userData && enemyMesh.userData.dimensions;
  if (dims) {
    const rad = Number(dims.radius) || 1.4;
    const res = {
      center: new T.Vector3(0, 0, 0),
      rx: Math.max(0.95, Math.min(5.8, (Number(dims.length) || rad * 2) * 0.60)),
      ry: Math.max(0.75, Math.min(4.2, (Number(dims.height) || rad * 1.4) * 0.66)),
      rz: Math.max(1.05, Math.min(6.8, (Number(dims.depth) || rad * 2.2) * 0.60))
    };
    sharedShieldEllipsoidByKey.set(key, res);
    return res;
  }
  return { center: new T.Vector3(0, 0, 0), rx: 1.65, ry: 1.15, rz: 2.05 };
}

// =============================================================================
// SHADER MATERIAL FACTORIES (IDENTICAL VISUALS TO STANDALONE MODEL DECALS)
// =============================================================================
function createPooledDestructMaterial(T = THREE) {
  const uniforms = {
    uTime: { value: 0.0 },
    uAge: { value: 0.0 },
    uBreakDur: { value: DESTRUCT_BREAK_DURATION },
    uImplodeDur: { value: DESTRUCT_IMPLODE_DURATION },
    uDecimateDur: { value: DESTRUCT_DECIMATE_DURATION },
    uRadialDistance: { value: DESTRUCT_RADIAL_METERS },
    uImplodeCenter: { value: new T.Vector3(0, 0, 0) },
    uOpacity: { value: 1.0 }
  };

  let _opacity = 1.0;
  const mat = new T.ShaderMaterial({
    name: 'Mat_Decal_ModelDestruct_HexImplodeDecimate',
    uniforms,
    transparent: true,
    blending: T.NormalBlending,
    depthWrite: false,
    toneMapped: false,
    side: T.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -5,
    polygonOffsetUnits: -5,
    vertexShader: `
      attribute vec3 aCellCenter;
      attribute vec3 aCellNormal;
      attribute vec3 aLocalOffset;
      attribute float aHexRadial;
      attribute vec3 aTileColor;
      attribute vec4 aRand;
      attribute vec3 aRotAxis;

      uniform float uTime;
      uniform float uAge;
      uniform float uBreakDur;
      uniform float uImplodeDur;
      uniform float uDecimateDur;
      uniform float uRadialDistance;
      uniform vec3 uImplodeCenter;

      varying float vHexRadial;
      varying vec3 vTileColor;
      varying float vBreakProg;
      varying float vImplodeProg;
      varying float vDecimateProg;
      varying float vSingularityFlash;
      varying vec4 vRand;

      vec3 rotateRodrigues(vec3 v, vec3 axis, float angle) {
        float c = cos(angle);
        float s = sin(angle);
        return v * c + cross(axis, v) * s + axis * dot(axis, v) * (1.0 - c);
      }

      void main() {
        vHexRadial = aHexRadial;
        vTileColor = aTileColor;
        vRand = aRand;

        float tBreakEnd = uBreakDur;
        float tImplodeEnd = uBreakDur + uImplodeDur;

        float pBreak = clamp(uAge / max(0.001, uBreakDur), 0.0, 1.0);
        float pImplode = clamp((uAge - tBreakEnd) / max(0.001, uImplodeDur), 0.0, 1.0);
        float pDecimate = clamp((uAge - tImplodeEnd) / max(0.001, uDecimateDur), 0.0, 1.0);

        vBreakProg = pBreak;
        vImplodeProg = pImplode;
        vDecimateProg = pDecimate;

        float distFromPeak = abs(uAge - tImplodeEnd);
        vSingularityFlash = exp(-pow(distFromPeak / 0.14, 2.0));

        vec3 rotAxis = normalize(aRotAxis);
        vec3 outNorm = normalize(aCellNormal);
        vec3 fromCenter = aCellCenter - uImplodeCenter;
        float fromLen = length(fromCenter);
        vec3 radialDir = fromLen > 0.0005 ? (fromCenter / fromLen) : outNorm;
        float spinDir = aRand.w > 0.5 ? 1.0 : -1.0;

        vec3 centerPos = aCellCenter;
        float tileScale = 1.0;
        float spinAngle = 0.0;

        if (uAge < tBreakEnd) {
          float pop = sin(pBreak * 3.14159265) * (0.04 + aRand.x * 0.05);
          centerPos = aCellCenter + outNorm * pop;
          tileScale = mix(1.0, 0.90, pBreak);
          spinAngle = pBreak * 0.35 * spinDir;
        } else if (uAge < tImplodeEnd) {
          float pull = pow(pImplode, 1.85);
          vec3 curOffset = fromCenter * (1.0 - pull);
          float swirlAng = pImplode * (1.0 - pImplode) * (2.2 + aRand.y * 1.4) * spinDir;
          curOffset = rotateRodrigues(curOffset, vec3(0.0, 1.0, 0.0), swirlAng);
          centerPos = uImplodeCenter + curOffset;
          tileScale = mix(0.90, 0.14, pow(pImplode, 1.45));
          spinAngle = (0.35 + pImplode * (3.6 + aRand.z * 4.2)) * spinDir;
        } else {
          vec3 blastDir = normalize(mix(radialDir, outNorm, 0.38));
          float targetDist = fromLen + uRadialDistance;
          float flyDist = targetDist * pDecimate;
          centerPos = uImplodeCenter + blastDir * flyDist;
          float expandUp = smoothstep(0.0, 0.18, pDecimate);
          float shrinkOut = mix(0.92, 0.36, pow(pDecimate, 1.25)) * (1.0 - smoothstep(0.88, 1.0, pDecimate));
          tileScale = mix(0.14, shrinkOut, expandUp);
          spinAngle = (4.0 + pDecimate * (3.0 + aRand.z * 4.6)) * spinDir;
        }

        vec3 rotatedOffset = rotateRodrigues(aLocalOffset * tileScale, rotAxis, spinAngle);
        vec3 finalPos = centerPos + rotatedOffset;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(finalPos, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uAge;
      uniform float uBreakDur;
      uniform float uImplodeDur;
      uniform float uDecimateDur;
      uniform float uOpacity;

      varying float vHexRadial;
      varying vec3 vTileColor;
      varying float vBreakProg;
      varying float vImplodeProg;
      varying float vDecimateProg;
      varying float vSingularityFlash;
      varying vec4 vRand;

      void main() {
        if (vDecimateProg >= 0.995) discard;
        float totalActive = uBreakDur + uImplodeDur + uDecimateDur;
        if (uAge >= totalActive) discard;

        float outerEdge = smoothstep(0.68, 0.94, vHexRadial);
        float crispRim = smoothstep(0.83, 0.985, vHexRadial);

        vec3 cyanEnergy = vec3(0.08, 0.92, 1.0);
        vec3 hotWhite = vec3(0.96, 1.0, 1.0);
        vec3 plasmaAmber = vec3(1.0, 0.62, 0.20);

        vec3 col = vTileColor;
        float alpha = 0.94;

        if (uAge < uBreakDur) {
          vec3 seamCol = mix(plasmaAmber, hotWhite, vBreakProg * 0.75);
          col = mix(vTileColor, seamCol, outerEdge * (0.45 + 0.55 * vBreakProg));
          col += hotWhite * crispRim * vBreakProg * 0.85;
          alpha = mix(0.96, 0.92, vBreakProg * (1.0 - outerEdge) * 0.3);
        } else if (uAge < (uBreakDur + uImplodeDur)) {
          vec3 coreHeat = mix(cyanEnergy, hotWhite, clamp(vImplodeProg * 0.8 + vSingularityFlash * 0.6, 0.0, 1.0));
          col = mix(vTileColor, coreHeat, clamp(vImplodeProg * 0.62 + outerEdge * 0.75, 0.0, 1.0));
          col += hotWhite * (crispRim * 0.65 + vSingularityFlash * 0.85);
          alpha = 0.95;
        } else {
          float sparkle = 0.5 + 0.5 * sin(vHexRadial * 26.0 - uTime * 16.0 + vRand.y * 19.0);
          float interiorAlive = 1.0 - smoothstep(0.20, 0.68, vDecimateProg + (1.0 - vHexRadial) * 0.35 - sparkle * 0.14);
          float rimAlive = 1.0 - smoothstep(0.68, 0.99, vDecimateProg);
          vec3 decBase = mix(vTileColor * 0.60 + cyanEnergy * 0.55, cyanEnergy, smoothstep(0.0, 0.45, vDecimateProg));
          col = mix(decBase, hotWhite, clamp(crispRim * 0.80 + vSingularityFlash * 0.70, 0.0, 1.0));
          col *= (1.10 + vSingularityFlash * 0.85 + crispRim * 0.40 * rimAlive);
          float interiorFill = (1.0 - outerEdge) * 0.28;
          alpha = (interiorFill * interiorAlive + outerEdge * 0.82 * rimAlive + crispRim * 0.98 * rimAlive + vSingularityFlash * 0.45);
          alpha *= (1.0 - smoothstep(0.86, 1.0, vDecimateProg));
        }

        alpha *= uOpacity;
        if (alpha < 0.012) discard;
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 1.0));
      }
    `
  });

  Object.defineProperty(mat, 'opacity', {
    configurable: true,
    enumerable: true,
    get() { return _opacity; },
    set(val) {
      _opacity = Math.max(0, Math.min(1, Number.isFinite(val) ? val : 1.0));
      uniforms.uOpacity.value = _opacity;
    }
  });

  return { mat, uniforms };
}

function createPooledDecimateMaterial(T = THREE) {
  const uniforms = {
    uTime: { value: 0.0 },
    uProgress: { value: 0.0 },
    uBreachDir: { value: new T.Vector3(0.28, 0.22, 0.93).normalize() },
    uEllipsoidScale: { value: new T.Vector3(1.65, 1.15, 2.05) },
    uRadialDistance: { value: DECIMATE_RADIAL_METERS },
    uOpacity: { value: 1.0 }
  };

  let _opacity = 1.0;
  const mat = new T.ShaderMaterial({
    name: 'Mat_Decal_HexRadialDecimate_Pooled',
    uniforms,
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

        float tTile = clamp(uProgress, 0.0, 1.0);
        vTileAge = tTile;

        vec3 uDir = normalize(aCellUnitPos);
        float breachBias = 0.5 + 0.5 * dot(uDir, normalize(uBreachDir));
        vFractureGlow = clamp(exp(-tTile * 7.5) * (0.75 + 0.65 * breachBias), 0.0, 1.6);

        vec3 invScale = 1.0 / max(uEllipsoidScale, vec3(0.001));
        vec3 centerM = aCellCenter * uEllipsoidScale;
        vec3 offsetM = aLocalOffset * uEllipsoidScale;
        vec3 radialDirM = normalize(centerM);
        vec3 rotAxis = normalize(aRotAxis);

        float baseGap = mix(0.992, 0.90, smoothstep(0.0, 0.06, tTile));
        float tileScale = baseGap * mix(1.0, 0.36, pow(tTile, 1.25)) * (1.0 - smoothstep(0.88, 1.0, tTile));

        float spinDir = aRand.w > 0.5 ? 1.0 : -1.0;
        float spinAngle = tTile * (2.8 + aRand.z * 4.4) * spinDir;
        vec3 rotatedOffsetM = rotateRodrigues(offsetM * tileScale, rotAxis, spinAngle);

        // Exact 1.0m radial outward decimation over 1.0s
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

  Object.defineProperty(mat, 'opacity', {
    configurable: true,
    enumerable: true,
    get() { return _opacity; },
    set(val) {
      _opacity = Math.max(0, Math.min(1, Number.isFinite(val) ? val : 1.0));
      uniforms.uOpacity.value = _opacity;
    }
  });

  return { mat, uniforms };
}

// =============================================================================
// 1. POOLED ENEMY DESTRUCT DECAL POOL (`destruct`)
// =============================================================================
export class EnemyDestructDecalPool {
  constructor(scene, options = {}) {
    this.scene = scene;
    this.THREE = (options && options.THREE) ? options.THREE : THREE;
    this.initialSize = Math.max(4, Math.min(Number(options && options.initialSize) || 10, 24));
    this.enabled = true;
    this.opacity = 1.0;
    this._elapsed = 0.0;
    this._disposed = false;
    this.pool = [];
    this.active = new Set();

    for (let i = 0; i < this.initialSize; i++) {
      this._createSlot(true);
    }
  }

  _createSlot(addToPool = true) {
    const T = this.THREE;
    const fallback = getFallbackDestructTemplate(T);
    const { mat, uniforms } = createPooledDestructMaterial(T);
    const mesh = new T.Mesh(fallback.geometry, mat);
    mesh.name = DESTRUCT_DECAL_NAME;
    mesh.visible = false;
    mesh.frustumCulled = false;
    mesh.position.set(0, -10000, 0);
    mesh.updateMatrix();
    mesh.matrixAutoUpdate = false;
    mesh.userData = {
      isDecal: true,
      decalType: 'destruct',
      isDestructDecal: true,
      isPooledDecal: true,
      inPool: true,
      isActive: false,
      radialMeters: DESTRUCT_RADIAL_METERS,
      decimateDurationSeconds: DESTRUCT_DECIMATE_DURATION
    };

    const slot = {
      mesh,
      material: mat,
      uniforms,
      startElapsed: 0.0,
      loop: false,
      active: false,
      enemyKey: ''
    };
    mesh.userData._destructSlot = slot;

    if (this.scene && mesh.parent !== this.scene) {
      this.scene.add(mesh);
    }
    if (addToPool) {
      this.pool.push(slot);
    }
    return slot;
  }

  prewarmTemplate(enemyKey, enemyMesh, options = {}) {
    return prewarmEnemyDestructTemplate(enemyKey, enemyMesh, { THREE: this.THREE, ...options });
  }

  spawnForEnemy(enemyMesh, enemyConfig = null, options = {}) {
    if (this._disposed || !this.enabled || !this.scene) return null;

    const enemyKey = (options && options.enemyKey)
      ? String(options.enemyKey).trim().toLowerCase()
      : resolveEnemyDecalTemplateKey(enemyMesh, enemyConfig);

    let template = sharedDestructTemplatesByKey.get(enemyKey);
    if (!template && enemyMesh) {
      template = prewarmEnemyDestructTemplate(enemyKey, enemyMesh, { THREE: this.THREE });
    }
    if (!template) {
      template = getFallbackDestructTemplate(this.THREE);
    }

    let slot = this.pool.length > 0 ? this.pool.pop() : this._createSlot(false);
    const mesh = slot.mesh;

    if (mesh.geometry !== template.geometry) {
      mesh.geometry = template.geometry;
    }
    slot.uniforms.uImplodeCenter.value.copy(template.implodeCenter);
    slot.uniforms.uRadialDistance.value = Number.isFinite(options && options.radialMeters)
      ? options.radialMeters
      : DESTRUCT_RADIAL_METERS;
    slot.uniforms.uAge.value = 0.0;
    slot.uniforms.uTime.value = this._elapsed;
    slot.uniforms.uOpacity.value = this.opacity;

    mesh.matrixAutoUpdate = true;
    if (enemyMesh && typeof enemyMesh.getWorldPosition === 'function') {
      enemyMesh.updateMatrixWorld(true);
      enemyMesh.getWorldPosition(_tmpVecA);
      enemyMesh.getWorldQuaternion(_tmpQuat);
      enemyMesh.getWorldScale(_tmpScale);
      mesh.position.copy(_tmpVecA);
      mesh.quaternion.copy(_tmpQuat);
      mesh.scale.copy(_tmpScale);
    } else if (options && options.position) {
      mesh.position.copy(options.position);
      if (options.quaternion) mesh.quaternion.copy(options.quaternion);
      else mesh.quaternion.identity();
      const s = Number(options.scale) || 1.0;
      mesh.scale.set(s, s, s);
    } else {
      mesh.position.set(0, 0, -20);
      mesh.quaternion.identity();
      mesh.scale.set(1, 1, 1);
    }
    mesh.updateMatrixWorld(true);

    slot.startElapsed = this._elapsed;
    slot.loop = Boolean(options && options.loop);
    slot.active = true;
    slot.enemyKey = enemyKey;
    mesh.visible = true;
    mesh.userData.inPool = false;
    mesh.userData.isActive = true;

    if (this.scene && mesh.parent !== this.scene) {
      this.scene.add(mesh);
    }
    this.active.add(slot);
    return mesh;
  }

  despawnSlot(slot) {
    if (!slot) return;
    slot.active = false;
    slot.loop = false;
    const mesh = slot.mesh;
    mesh.visible = false;
    mesh.position.set(0, -10000, 0);
    mesh.updateMatrix();
    mesh.matrixAutoUpdate = false;
    mesh.userData.inPool = true;
    mesh.userData.isActive = false;
    slot.uniforms.uAge.value = 0.0;
    this.active.delete(slot);
    if (!this.pool.includes(slot)) {
      this.pool.push(slot);
    }
  }

  update(dt = 0.016, elapsedSec = null) {
    if (this._disposed) return;
    if (typeof elapsedSec === 'number' && Number.isFinite(elapsedSec)) {
      this._elapsed = elapsedSec;
    } else {
      this._elapsed += Math.min(0.1, Math.max(0.001, Number(dt) || 0.016));
    }
    if (this.active.size === 0) return;

    const toDespawn = [];
    for (const slot of this.active) {
      if (!slot.active || !slot.mesh.visible) {
        toDespawn.push(slot);
        continue;
      }
      const rawAge = Math.max(0.0, this._elapsed - slot.startElapsed);
      slot.uniforms.uTime.value = this._elapsed;
      slot.uniforms.uOpacity.value = this.opacity;
      if (slot.loop) {
        slot.uniforms.uAge.value = rawAge % DESTRUCT_LOOP_CYCLE;
      } else {
        slot.uniforms.uAge.value = Math.min(DESTRUCT_TOTAL_DURATION, rawAge);
        if (rawAge >= DESTRUCT_TOTAL_DURATION) {
          toDespawn.push(slot);
        }
      }
    }
    for (let i = 0; i < toDespawn.length; i++) {
      this.despawnSlot(toDespawn[i]);
    }
  }

  setEnabled(enabled) {
    this.enabled = Boolean(enabled);
    if (!this.enabled) {
      this.despawnAll();
    }
  }

  setOpacity(opacity) {
    this.opacity = Math.max(0, Math.min(1, Number.isFinite(opacity) ? opacity : 1.0));
    for (const slot of this.active) {
      slot.uniforms.uOpacity.value = this.opacity;
    }
  }

  despawnAll() {
    const activeCopy = Array.from(this.active);
    for (let i = 0; i < activeCopy.length; i++) {
      this.despawnSlot(activeCopy[i]);
    }
  }

  dispose() {
    this._disposed = true;
    this.despawnAll();
    for (let i = 0; i < this.pool.length; i++) {
      const slot = this.pool[i];
      if (slot.mesh && slot.mesh.parent) {
        slot.mesh.parent.remove(slot.mesh);
      }
      if (slot.material && typeof slot.material.dispose === 'function') {
        try { slot.material.dispose(); } catch (_) {}
      }
    }
    this.pool = [];
    this.active.clear();
  }
}

// =============================================================================
// 2. POOLED ENEMY SHIELD DECIMATE DECAL POOL (`decimate_decal`)
// =============================================================================
export class EnemyDecimateDecalPool {
  constructor(scene, options = {}) {
    this.scene = scene;
    this.THREE = (options && options.THREE) ? options.THREE : THREE;
    this.initialSize = Math.max(4, Math.min(Number(options && options.initialSize) || 10, 24));
    this.enabled = true;
    this.opacity = 1.0;
    this._elapsed = 0.0;
    this._disposed = false;
    this.pool = [];
    this.active = new Set();

    // Pre-build the ONE shared unit Goldberg hex geometry once
    this.sharedGeo = getSharedUnitDecimateGeometry(this.THREE, 5);

    for (let i = 0; i < this.initialSize; i++) {
      this._createSlot(true);
    }
  }

  _createSlot(addToPool = true) {
    const T = this.THREE;
    const { mat, uniforms } = createPooledDecimateMaterial(T);
    const mesh = new T.Mesh(this.sharedGeo, mat);
    mesh.name = DECIMATE_DECAL_NAME;
    mesh.visible = false;
    mesh.frustumCulled = false;
    mesh.position.set(0, -10000, 0);
    mesh.updateMatrix();
    mesh.matrixAutoUpdate = false;
    mesh.userData = {
      isDecal: true,
      decalType: 'shield',
      isDecimateDecal: true,
      isShieldOverlay: true,
      isPooledDecal: true,
      inPool: true,
      isActive: false,
      radialMeters: DECIMATE_RADIAL_METERS,
      durationSeconds: DECIMATE_DURATION
    };

    const slot = {
      mesh,
      material: mat,
      uniforms,
      startElapsed: 0.0,
      loop: false,
      active: false,
      followMesh: null,
      localCenter: new T.Vector3(0, 0, 0),
      ellipsoidRx: 1.65,
      ellipsoidRy: 1.15,
      ellipsoidRz: 2.05
    };
    mesh.userData._decimateSlot = slot;

    if (this.scene && mesh.parent !== this.scene) {
      this.scene.add(mesh);
    }
    if (addToPool) {
      this.pool.push(slot);
    }
    return slot;
  }

  _syncSlotTransformFromEnemy(slot, enemyMesh) {
    if (!enemyMesh || typeof enemyMesh.getWorldPosition !== 'function') return;
    enemyMesh.updateMatrixWorld(true);
    enemyMesh.getWorldPosition(_tmpVecA);
    enemyMesh.getWorldQuaternion(_tmpQuat);
    enemyMesh.getWorldScale(_tmpScale);

    // Apply local shield center offset in world space
    _tmpVecB.copy(slot.localCenter).multiply(_tmpScale).applyQuaternion(_tmpQuat);
    slot.mesh.position.copy(_tmpVecA).add(_tmpVecB);
    slot.mesh.quaternion.copy(_tmpQuat);

    const sx = Math.max(0.05, Math.abs(_tmpScale.x) || 1.0);
    const sy = Math.max(0.05, Math.abs(_tmpScale.y) || 1.0);
    const sz = Math.max(0.05, Math.abs(_tmpScale.z) || 1.0);
    const worldRx = slot.ellipsoidRx * 1.004 * sx;
    const worldRy = slot.ellipsoidRy * 1.004 * sy;
    const worldRz = slot.ellipsoidRz * 1.004 * sz;

    slot.mesh.scale.set(worldRx, worldRy, worldRz);
    slot.uniforms.uEllipsoidScale.value.set(worldRx, worldRy, worldRz);
    slot.mesh.updateMatrixWorld(true);
  }

  spawnForEnemy(enemyMesh, worldImpactDir = null, options = {}) {
    if (this._disposed || !this.enabled || !this.scene) return null;

    const enemyKey = (options && options.enemyKey)
      ? String(options.enemyKey).trim().toLowerCase()
      : resolveEnemyDecalTemplateKey(enemyMesh, options && options.config);
    const bounds = getEnemyShieldEllipsoidBounds(enemyMesh, enemyKey, this.THREE);

    let slot = this.pool.length > 0 ? this.pool.pop() : this._createSlot(false);
    const mesh = slot.mesh;

    slot.localCenter.copy(bounds.center);
    slot.ellipsoidRx = bounds.rx;
    slot.ellipsoidRy = bounds.ry;
    slot.ellipsoidRz = bounds.rz;
    slot.followMesh = (options && options.followEnemy === false) ? null : (enemyMesh || null);

    // Transform impact direction into enemy local space
    _tmpVecC.set(0.28, 0.22, 0.93).normalize();
    if (worldImpactDir && typeof worldImpactDir.x === 'number') {
      _tmpVecC.set(worldImpactDir.x, worldImpactDir.y || 0, worldImpactDir.z || 1);
      if (_tmpVecC.lengthSq() > 0.0001) {
        _tmpVecC.normalize();
        if (enemyMesh && enemyMesh.quaternion) {
          _tmpInvQuat.copy(enemyMesh.quaternion).invert();
          _tmpVecC.applyQuaternion(_tmpInvQuat).normalize();
        }
      } else {
        _tmpVecC.set(0.28, 0.22, 0.93).normalize();
      }
    }

    slot.uniforms.uBreachDir.value.copy(_tmpVecC);
    slot.uniforms.uRadialDistance.value = Number.isFinite(options && options.radialMeters)
      ? options.radialMeters
      : DECIMATE_RADIAL_METERS;
    slot.uniforms.uProgress.value = 0.0;
    slot.uniforms.uTime.value = this._elapsed;
    slot.uniforms.uOpacity.value = this.opacity;

    mesh.matrixAutoUpdate = true;
    if (enemyMesh) {
      this._syncSlotTransformFromEnemy(slot, enemyMesh);
    } else if (options && options.position) {
      mesh.position.copy(options.position);
      mesh.quaternion.identity();
      mesh.scale.set(bounds.rx, bounds.ry, bounds.rz);
      slot.uniforms.uEllipsoidScale.value.set(bounds.rx, bounds.ry, bounds.rz);
      mesh.updateMatrixWorld(true);
    }

    slot.startElapsed = this._elapsed;
    slot.loop = Boolean(options && options.loop);
    slot.active = true;
    mesh.visible = true;
    mesh.userData.inPool = false;
    mesh.userData.isActive = true;

    if (this.scene && mesh.parent !== this.scene) {
      this.scene.add(mesh);
    }
    this.active.add(slot);
    return mesh;
  }

  despawnSlot(slot) {
    if (!slot) return;
    slot.active = false;
    slot.loop = false;
    slot.followMesh = null;
    const mesh = slot.mesh;
    mesh.visible = false;
    mesh.position.set(0, -10000, 0);
    mesh.updateMatrix();
    mesh.matrixAutoUpdate = false;
    mesh.userData.inPool = true;
    mesh.userData.isActive = false;
    slot.uniforms.uProgress.value = 0.0;
    this.active.delete(slot);
    if (!this.pool.includes(slot)) {
      this.pool.push(slot);
    }
  }

  update(dt = 0.016, elapsedSec = null) {
    if (this._disposed) return;
    if (typeof elapsedSec === 'number' && Number.isFinite(elapsedSec)) {
      this._elapsed = elapsedSec;
    } else {
      this._elapsed += Math.min(0.1, Math.max(0.001, Number(dt) || 0.016));
    }
    if (this.active.size === 0) return;

    const toDespawn = [];
    for (const slot of this.active) {
      if (!slot.active || !slot.mesh.visible) {
        toDespawn.push(slot);
        continue;
      }

      // Track the enemy while it is still alive & in-scene; detach cleanly if despawned/killed
      if (slot.followMesh) {
        const fm = slot.followMesh;
        if (!fm.visible || (fm.userData && (fm.userData.inPool || fm.userData.isActive === false))) {
          slot.followMesh = null;
        } else {
          this._syncSlotTransformFromEnemy(slot, fm);
        }
      }

      const decAge = Math.max(0.0, this._elapsed - slot.startElapsed);
      slot.uniforms.uTime.value = this._elapsed;
      slot.uniforms.uOpacity.value = this.opacity;

      if (slot.loop) {
        const cycle = decAge % DECIMATE_LOOP_CYCLE;
        slot.uniforms.uProgress.value = Math.min(1.0, cycle / DECIMATE_DURATION);
      } else {
        const prog = Math.min(1.0, decAge / DECIMATE_DURATION);
        slot.uniforms.uProgress.value = prog;
        if (decAge >= DECIMATE_DURATION) {
          toDespawn.push(slot);
        }
      }
    }
    for (let i = 0; i < toDespawn.length; i++) {
      this.despawnSlot(toDespawn[i]);
    }
  }

  setEnabled(enabled) {
    this.enabled = Boolean(enabled);
    if (!this.enabled) {
      this.despawnAll();
    }
  }

  setOpacity(opacity) {
    this.opacity = Math.max(0, Math.min(1, Number.isFinite(opacity) ? opacity : 1.0));
    for (const slot of this.active) {
      slot.uniforms.uOpacity.value = this.opacity;
    }
  }

  despawnAll() {
    const activeCopy = Array.from(this.active);
    for (let i = 0; i < activeCopy.length; i++) {
      this.despawnSlot(activeCopy[i]);
    }
  }

  dispose() {
    this._disposed = true;
    this.despawnAll();
    for (let i = 0; i < this.pool.length; i++) {
      const slot = this.pool[i];
      if (slot.mesh && slot.mesh.parent) {
        slot.mesh.parent.remove(slot.mesh);
      }
      if (slot.material && typeof slot.material.dispose === 'function') {
        try { slot.material.dispose(); } catch (_) {}
      }
    }
    this.pool = [];
    this.active.clear();
  }
}

// =============================================================================
// 3. UNIFIED STAGE DECAL POOL MANAGER + FALLBACK SCENE REGISTRY
// =============================================================================
const fallbackManagersByScene = new WeakMap();

export class EnemyDecalPoolsManager {
  constructor(scene, options = {}) {
    this.scene = scene;
    this.destructDecalPool = new EnemyDestructDecalPool(scene, {
      THREE: (options && options.THREE) || THREE,
      initialSize: (options && options.destructPoolSize) || 10
    });
    this.decimateDecalPool = new EnemyDecimateDecalPool(scene, {
      THREE: (options && options.THREE) || THREE,
      initialSize: (options && options.decimatePoolSize) || 10
    });
  }

  prewarmEnemyTemplate(enemyKey, enemyMesh, options = {}) {
    return this.destructDecalPool.prewarmTemplate(enemyKey, enemyMesh, options);
  }

  spawnDestruct(enemyMesh, enemyConfig = null, options = {}) {
    return this.destructDecalPool.spawnForEnemy(enemyMesh, enemyConfig, options);
  }

  spawnDecimate(enemyMesh, worldImpactDir = null, options = {}) {
    return this.decimateDecalPool.spawnForEnemy(enemyMesh, worldImpactDir, options);
  }

  update(dt = 0.016, elapsedSec = null) {
    this.destructDecalPool.update(dt, elapsedSec);
    this.decimateDecalPool.update(dt, elapsedSec);
  }

  setDestructEnabled(enabled) {
    this.destructDecalPool.setEnabled(enabled);
  }

  setDecimateEnabled(enabled) {
    this.decimateDecalPool.setEnabled(enabled);
  }

  setOpacity(opacity) {
    this.destructDecalPool.setOpacity(opacity);
    this.decimateDecalPool.setOpacity(opacity);
  }

  despawnAll() {
    this.destructDecalPool.despawnAll();
    this.decimateDecalPool.despawnAll();
  }

  getStats() {
    return {
      destructActive: this.destructDecalPool.active.size,
      destructPooled: this.destructDecalPool.pool.length,
      decimateActive: this.decimateDecalPool.active.size,
      decimatePooled: this.decimateDecalPool.pool.length,
      cachedDestructTemplates: sharedDestructTemplatesByKey.size,
      cachedShieldBounds: sharedShieldEllipsoidByKey.size
    };
  }

  dispose() {
    this.destructDecalPool.dispose();
    this.decimateDecalPool.dispose();
  }
}

export function getOrCreateSceneDecalPoolsManager(scene, options = {}) {
  if (!scene) return null;
  let mgr = fallbackManagersByScene.get(scene);
  if (!mgr || mgr.destructDecalPool._disposed) {
    mgr = new EnemyDecalPoolsManager(scene, options);
    fallbackManagersByScene.set(scene, mgr);
  }
  return mgr;
}

export default {
  DESTRUCT_DECAL_NAME,
  DECIMATE_DECAL_NAME,
  getSharedUnitDecimateGeometry,
  prewarmEnemyDestructTemplate,
  getEnemyShieldEllipsoidBounds,
  resolveEnemyDecalTemplateKey,
  EnemyDestructDecalPool,
  EnemyDecimateDecalPool,
  EnemyDecalPoolsManager,
  getOrCreateSceneDecalPoolsManager
};
