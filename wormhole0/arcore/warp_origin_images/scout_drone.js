/**
 * Procedural Sci-Fi Enemy: Scout Drone & Proxy Placeholder (Stage 1 - Warp Origin)
 * Moved out of wormhole0.js / object_pool.js into a standalone procedural graphic module.
 * Compatible with Wormhole XR Stage Object Pools and Three.js r160+ ES Modules.
 */
import * as THREE from 'three';

// =============================================================================
// HEXAGONAL RADIAL DECIMATION DECAL (`decimate_decal` — 1.0m radial over 1.0s)
// =============================================================================
export const decimateDecalName = 'decimate_decal';

function createHexRadialDecimateDecal(T, parentGroup, opts = {}) {
  const rx = Math.max(0.5, Number(opts.rx) || 1.8);
  const ry = Math.max(0.45, Number(opts.ry) || 1.2);
  const rz = Math.max(0.5, Number(opts.rz) || 2.0);
  const subdiv = Math.max(2, Math.floor(opts.subdiv || 5));
  const radialMeters = Number.isFinite(opts.radialMeters) ? opts.radialMeters : 1.0;
  const durationSec = Math.max(0.1, Number(opts.durationSeconds) || 1.0);
  const loopDurationSec = durationSec + 0.35;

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
    const nx = x / l, ny = y / l, nz = z / l;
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
    for (let i = 0; i <= subdiv; i++) {
      const row = [];
      for (let j = 0; j <= subdiv - i; j++) {
        const wA = subdiv - i - j, wB = i, wC = j;
        row.push(getVertIdx(
          wA * va[0] + wB * vb[0] + wC * vc[0],
          wA * va[1] + wB * vb[1] + wC * vc[1],
          wA * va[2] + wB * vb[2] + wC * vc[2]
        ));
      }
      grid.push(row);
    }
    for (let i = 0; i < subdiv; i++) {
      for (let j = 0; j < subdiv - i; j++) {
        tris.push([grid[i][j], grid[i + 1][j], grid[i][j + 1]]);
        if (i + j + 1 < subdiv) tris.push([grid[i + 1][j], grid[i + 1][j + 1], grid[i][j + 1]]);
      }
    }
  }
  const triCentroids = new Array(tris.length);
  const incident = Array.from({ length: verts.length }, () => []);
  for (let t = 0; t < tris.length; t++) {
    const [i0, i1, i2] = tris[t];
    const v0 = verts[i0], v1 = verts[i1], v2 = verts[i2];
    const cx = v0[0] + v1[0] + v2[0], cy = v0[1] + v1[1] + v2[1], cz = v0[2] + v1[2] + v2[2];
    const cl = Math.hypot(cx, cy, cz) || 1.0;
    triCentroids[t] = [cx / cl, cy / cl, cz / cl];
    incident[i0].push(t); incident[i1].push(t); incident[i2].push(t);
  }
  function hash4(seed, a, b, c) {
    const s1 = Math.sin(seed * 12.9898 + a * 78.233 + b * 37.719 + c * 93.137) * 43758.5453;
    const s2 = Math.sin(seed * 39.346 + b * 11.135 + c * 83.155 + a * 41.711) * 24634.6345;
    const s3 = Math.sin(seed * 73.156 + c * 52.235 + a * 19.731 + b * 67.311) * 19384.2731;
    const s4 = Math.sin(seed * 91.732 + a * 63.173 + b * 29.513 + c * 57.917) * 31947.5819;
    return [s1 - Math.floor(s1), s2 - Math.floor(s2), s3 - Math.floor(s3), s4 - Math.floor(s4)];
  }
  const positions = [], normals = [], cellCenters = [], cellUnitPositions = [];
  const cellNormals = [], localOffsets = [], hexRadials = [], randAttrs = [], rotAxes = [], indices = [];
  for (let u = 0; u < verts.length; u++) {
    const inc = incident[u];
    if (!inc || inc.length < 3) continue;
    const n = verts[u];
    const ux = Math.abs(n[1]) < 0.9 ? 0 : 1, uy = Math.abs(n[1]) < 0.9 ? 1 : 0, uz = 0;
    let t1x = uy * n[2] - uz * n[1], t1y = uz * n[0] - ux * n[2], t1z = ux * n[1] - uy * n[0];
    const t1l = Math.hypot(t1x, t1y, t1z) || 1.0;
    t1x /= t1l; t1y /= t1l; t1z /= t1l;
    const t2x = n[1] * t1z - n[2] * t1y, t2y = n[2] * t1x - n[0] * t1z, t2z = n[0] * t1y - n[1] * t1x;
    const ring = inc.map((ti) => {
      const c = triCentroids[ti];
      const dx = c[0] - n[0], dy = c[1] - n[1], dz = c[2] - n[2];
      return { pt: c, ang: Math.atan2(dx * t2x + dy * t2y + dz * t2z, dx * t1x + dy * t1y + dz * t1z) };
    });
    ring.sort((a, b) => a.ang - b.ang);
    const cx = n[0] * rx, cy = n[1] * ry, cz = n[2] * rz;
    const enx = n[0] / rx, eny = n[1] / ry, enz = n[2] / rz;
    const enl = Math.hypot(enx, eny, enz) || 1.0;
    const cnx = enx / enl, cny = eny / enl, cnz = enz / enl;
    const r4 = hash4(u + 1.0, n[0], n[1], n[2]);
    let ax = r4[0] * 2.0 - 1.0, ay = r4[1] * 2.0 - 1.0, az = r4[2] * 2.0 - 1.0;
    const al = Math.hypot(ax, ay, az);
    if (al < 0.05) { ax = t1x; ay = t1y; az = t1z; } else { ax /= al; ay /= al; az /= al; }
    const baseV = positions.length / 3;
    positions.push(cx, cy, cz); normals.push(cnx, cny, cnz);
    cellCenters.push(cx, cy, cz); cellUnitPositions.push(n[0], n[1], n[2]); cellNormals.push(cnx, cny, cnz);
    localOffsets.push(0, 0, 0); hexRadials.push(0.0);
    randAttrs.push(r4[0], r4[1], r4[2], r4[3]); rotAxes.push(ax, ay, az);
    const k = ring.length;
    for (let m = 0; m < k; m++) {
      const p = ring[m].pt;
      const qx = p[0] * rx, qy = p[1] * ry, qz = p[2] * rz;
      positions.push(qx, qy, qz); normals.push(cnx, cny, cnz);
      cellCenters.push(cx, cy, cz); cellUnitPositions.push(n[0], n[1], n[2]); cellNormals.push(cnx, cny, cnz);
      localOffsets.push(qx - cx, qy - cy, qz - cz); hexRadials.push(1.0);
      randAttrs.push(r4[0], r4[1], r4[2], r4[3]); rotAxes.push(ax, ay, az);
    }
    for (let m = 0; m < k; m++) indices.push(baseV, baseV + 1 + m, baseV + 1 + ((m + 1) % k));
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

  const cycleDirs = [
    new T.Vector3(0.32, 0.28, 0.90).normalize(),
    new T.Vector3(-0.72, 0.36, 0.59).normalize(),
    new T.Vector3(0.18, 0.88, -0.44).normalize()
  ];
  const breachDir = cycleDirs[0].clone();
  let _visible = false;
  let _opacity = 1.0;
  let _startElapsed = 0.0;
  let _lastElapsed = 0.0;
  let _loop = true;
  let _internalTrigger = false;

  const uniforms = {
    uTime: { value: 0.0 },
    uProgress: { value: 0.0 },
    uBreachDir: { value: breachDir.clone() },
    uRadialDistance: { value: radialMeters },
    uOpacity: { value: 1.0 }
  };

  const mat = new T.ShaderMaterial({
    name: 'Mat_Decal_HexRadialDecimate',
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

        // Exact 1.0-second radial decimation: every hexagon moves 1.0m radially outward over 1.0s
        float tTile = clamp(uProgress, 0.0, 1.0);
        vTileAge = tTile;

        vec3 uDir = normalize(aCellUnitPos);
        float breachBias = 0.5 + 0.5 * dot(uDir, normalize(uBreachDir));
        vFractureGlow = clamp(exp(-tTile * 7.5) * (0.75 + 0.65 * breachBias), 0.0, 1.6);

        vec3 radialDir = normalize(aCellCenter);
        vec3 rotAxis = normalize(aRotAxis);

        float baseGap = mix(0.992, 0.90, smoothstep(0.0, 0.06, tTile));
        float tileScale = baseGap * mix(1.0, 0.36, pow(tTile, 1.25)) * (1.0 - smoothstep(0.88, 1.0, tTile));

        float spinDir = aRand.w > 0.5 ? 1.0 : -1.0;
        float spinAngle = tTile * (2.8 + aRand.z * 4.4) * spinDir;
        vec3 rotatedOffset = rotateRodrigues(aLocalOffset * tileScale, rotAxis, spinAngle);

        float flyDist = uRadialDistance * tTile;

        vec3 finalPos = aCellCenter + rotatedOffset + radialDir * flyDist;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(finalPos, 1.0);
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

  const mesh = new T.Mesh(geo, mat);
  mesh.name = decimateDecalName;
  mesh.visible = false;
  mesh.frustumCulled = false;
  mesh.userData.isDecal = true;
  mesh.userData.decalType = 'shield';
  mesh.userData.isDecimateDecal = true;
  mesh.userData.radialMeters = radialMeters;
  mesh.userData.durationSeconds = durationSec;
  if (parentGroup && typeof parentGroup.add === 'function') {
    parentGroup.add(mesh);
  }

  const origVisDesc = Object.getOwnPropertyDescriptor(T.Object3D.prototype, 'visible');
  Object.defineProperty(mesh, 'visible', {
    configurable: true,
    enumerable: true,
    get() { return _visible; },
    set(val) {
      const next = Boolean(val);
      const turnedOn = next && !_visible;
      _visible = next;
      if (origVisDesc && origVisDesc.set) origVisDesc.set.call(this, _visible);
      if (turnedOn && !_internalTrigger) {
        _startElapsed = _lastElapsed;
        _loop = true;
        uniforms.uProgress.value = 0.0;
        uniforms.uBreachDir.value.copy(cycleDirs[0]);
      }
      if (!next) {
        uniforms.uProgress.value = 0.0;
      }
    }
  });

  function update(elapsed = 0) {
    _lastElapsed = Number.isFinite(elapsed) ? elapsed : 0.0;
    if (!_visible) return;
    const decAge = Math.max(0.0, _lastElapsed - _startElapsed);
    uniforms.uTime.value = _lastElapsed;
    uniforms.uOpacity.value = _opacity;
    if (_loop) {
      const cycle = decAge % loopDurationSec;
      const slot = Math.floor(decAge / loopDurationSec) % cycleDirs.length;
      uniforms.uBreachDir.value.copy(cycleDirs[slot]);
      uniforms.uProgress.value = Math.min(1.0, cycle / durationSec);
    } else {
      const prog = Math.min(1.0, decAge / durationSec);
      uniforms.uProgress.value = prog;
      if (decAge >= durationSec) {
        mesh.visible = false;
      }
    }
  }

  function setEnabled(enabled) {
    mesh.visible = Boolean(enabled);
  }

  function trigger(directionVec = null, options = {}) {
    if (directionVec && typeof directionVec.x === 'number') {
      breachDir.set(directionVec.x, directionVec.y || 0, directionVec.z || 1);
      if (breachDir.lengthSq() < 0.0001) breachDir.set(0.32, 0.28, 0.90);
      breachDir.normalize();
    } else {
      breachDir.set(0.32, 0.28, 0.90).normalize();
    }
    _startElapsed = _lastElapsed;
    _loop = Boolean(options && options.loop);
    uniforms.uBreachDir.value.copy(breachDir);
    uniforms.uProgress.value = 0.0;
    _internalTrigger = true;
    mesh.visible = true;
    _internalTrigger = false;
  }

  function setOpacity(opacity) {
    mat.opacity = opacity;
  }

  return {
    name: decimateDecalName,
    mesh,
    material: mat,
    uniforms,
    update,
    setEnabled,
    trigger,
    setOpacity,
    getOpacity: () => _opacity
  };
}

export const shieldDecalNames = [decimateDecalName];
export const allDecalNames = [decimateDecalName];

export const duration = 6.0;
export const preserveScale = true;

export const metadata = {
  id: 'scout_drone',
  name: 'Void Scout Drone',
  stage: 1,
  stageSlug: 'warp_origin',
  classification: 'Procedural Recon Drone',
  dimensions: { width: 3.0, height: 1.5, depth: 3.0 },
  circumference: 6.0
};

function resolveDimensions(config = {}) {
  const userScale = Math.max(0.05, Math.min(20.0, parseFloat(config && config.scale !== undefined && config.scale !== null ? config.scale : 1.0) || 1.0));
  const userLength = Math.max(0.2, Math.min(100.0, parseFloat(config && config.length !== undefined && config.length !== null ? config.length : 3.0) || 3.0));
  const userHeight = Math.max(0.2, Math.min(100.0, parseFloat(config && config.height !== undefined && config.height !== null ? config.height : 1.5) || 1.5));
  const userDepth = Math.max(0.2, Math.min(100.0, parseFloat(config && config.depth !== undefined && config.depth !== null ? config.depth : 3.0) || 3.0));
  const userCircumference = Math.max(0.5, Math.min(200.0, parseFloat(config && config.circumference !== undefined && config.circumference !== null ? config.circumference : 6.0) || 6.0));
  const userRadius = Math.max(0.1, userCircumference / (2 * Math.PI));
  return { userScale, userLength, userHeight, userDepth, userCircumference, userRadius };
}

function createMaterials(T, config = {}) {
  const rawColor = (config && (config.color_hex || config.color)) || '#00f0ff';
  const colorHex = parseInt(String(rawColor).replace('#', '0x'), 16) || 0x00f0ff;
  const weaponBoltColor = (config && (config.weapon_color || config.weaponColor)) || '#ff0055';
  const weaponBoltHex = parseInt(String(weaponBoltColor).replace('#', '0x'), 16) || 0xff0055;

  const hullMat = new T.MeshStandardMaterial({
    color: colorHex,
    metalness: 0.85,
    roughness: 0.28,
    emissive: colorHex,
    emissiveIntensity: 0.35
  });

  const glowMat = new T.MeshBasicMaterial({
    color: colorHex,
    transparent: true,
    opacity: 0.88,
    blending: T.AdditiveBlending
  });

  const weaponGlowMat = new T.MeshBasicMaterial({
    color: weaponBoltHex,
    transparent: true,
    opacity: 0.95,
    blending: T.AdditiveBlending
  });

  return { hullMat, glowMat, weaponGlowMat };
}

/**
 * Lightweight procedural proxy placeholder used while an external GLB/OBJ/GLTF enemy asset loads asynchronously.
 */
export function createEnemyProxyPlaceholder(config = {}, api = {}) {
  const T = (api && api.THREE) ? api.THREE : THREE;
  const dims = resolveDimensions(config);
  const { hullMat, glowMat } = createMaterials(T, config);

  const group = new T.Group();
  group.name = 'enemy_proxy_group';

  const proxyHull = new T.Mesh(new T.OctahedronGeometry(dims.userRadius), hullMat);
  proxyHull.name = 'enemy_proxy_placeholder';
  group.add(proxyHull);

  const coreProxy = new T.Mesh(new T.SphereGeometry(dims.userRadius * 0.4, 12, 12), glowMat);
  coreProxy.name = 'enemy_proxy_core';
  group.add(coreProxy);

  group.userData = group.userData || {};
  group.userData.isProceduralEnemyGraphic = true;
  group.userData.isProxyPlaceholder = true;
  group.userData.proceduralEnemyKind = 'enemy_proxy';
  group.userData.config = { ...(config || {}) };
  group.userData.dimensions = {
    scale: dims.userScale,
    length: dims.userLength,
    height: dims.userHeight,
    depth: dims.userDepth,
    circumference: dims.userCircumference,
    radius: dims.userRadius
  };
  return group;
}

/**
 * Builds the procedural Scout Drone 3D enemy mesh instance ready for object pooling.
 */
export function createScoutDroneMesh(config = {}, api = {}) {
  const T = (api && api.THREE) ? api.THREE : THREE;
  const dims = resolveDimensions(config);
  const { hullMat, glowMat, weaponGlowMat } = createMaterials(T, config);

  const group = new T.Group();
  group.name = 'ScoutDrone_Enemy';

  const hullGeom = new T.OctahedronGeometry(dims.userRadius);
  const hull = new T.Mesh(hullGeom, hullMat);
  hull.name = 'ScoutDrone_Hull';
  group.add(hull);

  const coreGeom = new T.SphereGeometry(Math.max(0.2, dims.userRadius * 0.4), 12, 12);
  const core = new T.Mesh(coreGeom, glowMat);
  core.name = 'ScoutDrone_Core';
  group.add(core);

  const ringGeom = new T.TorusGeometry(dims.userRadius * 1.4, Math.max(0.03, dims.userRadius * 0.06), 6, 24);
  const ring = new T.Mesh(ringGeom, glowMat);
  ring.name = 'ScoutDrone_SpinRing';
  group.add(ring);

  const gunGeom = new T.CylinderGeometry(0.1, 0.15, Math.max(0.5, dims.userDepth * 0.45), 6);
  gunGeom.rotateX(Math.PI / 2);
  const gun = new T.Mesh(gunGeom, weaponGlowMat);
  gun.name = 'ScoutDrone_WeaponEmitter';
  gun.position.set(0, 0, -dims.userRadius - 0.2);
  group.add(gun);

  group.userData = group.userData || {};
  group.userData.spinRing = ring;
  group.userData.isProceduralEnemyGraphic = true;
  group.userData.proceduralEnemyKind = 'scout_drone';
  group.userData.config = { ...(config || {}) };
  group.userData.dimensions = {
    scale: dims.userScale,
    length: dims.userLength,
    height: dims.userHeight,
    depth: dims.userDepth,
    circumference: dims.userCircumference,
    radius: dims.userRadius
  };


  const decimateCtrl = createHexRadialDecimateDecal(T, group, {
    rx: Math.max(0.85, dims.userRadius * 1.55),
    ry: Math.max(0.85, dims.userRadius * 1.55),
    rz: Math.max(0.85, dims.userRadius * 1.55),
    subdiv: 5,
    radialMeters: 1.0,
    durationSeconds: 1.0
  });
  const decalController = {
    setVisible(name, visible) {
      const m = group.getObjectByName(name);
      if (m) { m.visible = Boolean(visible); return true; }
      return false;
    },
    toggle(name) {
      const m = group.getObjectByName(name);
      if (m) { m.visible = !m.visible; return m.visible; }
      return false;
    },
    setGroupVisible(prefixOrType, visible) {
      const val = Boolean(visible);
      group.traverse((obj) => {
        if (obj.isMesh && (obj.name.startsWith(prefixOrType) || obj.userData.decalType === prefixOrType)) {
          obj.visible = val;
        }
      });
    },
    setAllVisible(visible) {
      if (!visible) decimateCtrl.setEnabled(false);
    },
    setOpacity(opacity) {
      decimateCtrl.setOpacity(opacity);
    },
    list() { return [decimateDecalName]; }
  };
  group.userData.decimateCtrl = decimateCtrl;
  group.userData.decals = {
    shields: [decimateCtrl.mesh],
    decimateDecal: decimateCtrl.mesh,
    all: [decimateCtrl.mesh]
  };
  group.userData.decalController = decalController;
  group.userData.setDecimateDecalEnabled = (enabled) => decimateCtrl.setEnabled(enabled);
  group.userData.triggerShieldDecimation = (dir = null, opts = {}) => decimateCtrl.trigger(dir, opts);

  return group;
}

export function createScoutDrone(api = {}) {
  const config = (api && api.config) ? api.config : {};
  const object = createScoutDroneMesh(config, api);
  const ring = object.userData.spinRing;

  function update(dt = 0, elapsed = 0) {
    if (object.userData.decimateCtrl) object.userData.decimateCtrl.update(elapsed);
    if (ring) {
      ring.rotation.x = elapsed * 1.2;
      ring.rotation.y = elapsed * 1.8;
    }
  }

  function reset() {
    if (ring) ring.rotation.set(0, 0, 0);
  }

  function dispose() {
    object.traverse((child) => {
      if (child.geometry) {
        try { child.geometry.dispose(); } catch (_) {}
      }
      if (child.material) {
        const mats = Array.isArray(child.material) ? child.material : [child.material];
        mats.forEach((m) => { try { m.dispose(); } catch (_) {} });
      }
    });
  }

  object.userData.proceduralController = {
    object, duration, preserveScale, metadata, decimateDecalName,
    decalController: object.userData.decalController,
    setDecimateDecalEnabled: object.userData.setDecimateDecalEnabled,
    triggerShieldDecimation: object.userData.triggerShieldDecimation,
    update, reset, dispose
  };
  return object.userData.proceduralController;
}

export default function createProcedural(api = {}) {
  return createScoutDrone(api);
}
