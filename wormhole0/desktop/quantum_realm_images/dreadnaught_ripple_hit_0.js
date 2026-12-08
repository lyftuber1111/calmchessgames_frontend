/**
 * Procedural WebXR & SVG Sci-Fi Boss Flagship: Quantum Omega Dreadnought — Hex On/Off Hit & Ripple Decals
 * File: meshy_test_0/models/stage_4/dreadnaught_ripple_hit_0.js
 *
 * Based on dreadnaught_hit_0.js (cyan hexagonal energy shield + 6 x 28m rapid-fire laser batteries),
 * splitting shield hit effects into TWO independently toggleable decals:
 *  - `hit_decal`: Turns discrete whole shield hexagons ON and OFF across the shield as impact waves
 *    sweep over the hexagonal lattice (toggling `hit_decal` OFF restores a steady, unbroken shield!)
 *  - `ripple_decal`: Dedicated 3D vertex-displaced concentric shockwave ripple effect sweeping
 *    across the hexagons independently of `hit_decal`!
 *  - `decimate_decal`: Shatters/decimates the energy shield into all 362 discrete 3D hexagon parts
 *    flying, tumbling, and dissolving outward when turned ON!
 */
import * as THREE from 'three';

// =============================================================================
// MAIN MODEL HULL DESTRUCT DECAL (`destruct`)
// Breaks the main 3D ship model into real hull-colored 3D hexagons, implodes
// them into a single singularity point, then radially decimates them back out
// (+1.0m radial decimation over 1.0s, matching `decimate_decal`).
// =============================================================================
export const destructDecalName = 'destruct';

function createHullDestructDecal(T, parentGroup, opts = {}) {
  if (opts && opts.pooledDecals) {
    let _stubOpacity = 1.0;
    const triggerPooled = (triggerOpts = {}) => {
      const sp = (typeof window !== 'undefined' && window.stageObjectPool) ? window.stageObjectPool : null;
      if (sp && typeof sp.spawnDestructDecal === 'function') {
        const host = (parentGroup && parentGroup.parent && parentGroup.parent.userData && parentGroup.parent.userData.isEnemyGraphic)
          ? parentGroup.parent
          : parentGroup;
        sp.spawnDestructDecal(host, null, triggerOpts);
      }
    };
    return {
      name: destructDecalName,
      mesh: null,
      material: null,
      uniforms: null,
      isPooledStub: true,
      update() {},
      setEnabled(enabled) { if (enabled) triggerPooled({ loop: false }); },
      trigger: triggerPooled,
      rebuild() {},
      setOpacity(op) { _stubOpacity = Math.max(0, Math.min(1, Number.isFinite(op) ? op : 1.0)); },
      getOpacity: () => _stubOpacity
    };
  }
  const targetHexCount = Math.max(96, Math.floor(opts.hexCount || 360));
  const radialMeters = Number.isFinite(opts.radialMeters) ? opts.radialMeters : 1.0;
  const breakDuration = 0.28;
  const implodeDuration = 0.92;
  const decimateDuration = Math.max(0.1, Number(opts.decimateDuration) || 1.0);
  const totalActiveSec = breakDuration + implodeDuration + decimateDuration; // 2.20s
  const loopCycleSec = totalActiveSec + 0.40; // 2.60s loop with crisp reset beat

  let _visible = false;
  let _opacity = 1.0;
  let _startElapsed = 0.0;
  let _lastElapsed = 0.0;
  let _loop = true;
  let _restoreHullOnFinish = true;
  let _internalTrigger = false;
  let _built = false;
  const _savedVisibility = new Map();
  let _hullMeshes = [];
  let _extraHideObjects = [];

  const uniforms = {
    uTime: { value: 0.0 },
    uAge: { value: 0.0 },
    uBreakDur: { value: breakDuration },
    uImplodeDur: { value: implodeDuration },
    uDecimateDur: { value: decimateDuration },
    uRadialDistance: { value: radialMeters },
    uImplodeCenter: { value: new T.Vector3(0, 0, 0) },
    uOpacity: { value: 1.0 }
  };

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

        // Blinding singularity flash right when all hexagons collapse into the single point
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
          // PHASE 1: Break the main model into crisp separated 3D hexagons on its exact surface
          float pop = sin(pBreak * 3.14159265) * (0.04 + aRand.x * 0.05);
          centerPos = aCellCenter + outNorm * pop;
          tileScale = mix(1.0, 0.90, pBreak);
          spinAngle = pBreak * 0.35 * spinDir;
        } else if (uAge < tImplodeEnd) {
          // PHASE 2: Implode every hexagon from the ship hull into the exact single point uImplodeCenter
          float pull = pow(pImplode, 1.85);
          vec3 curOffset = fromCenter * (1.0 - pull);
          float swirlAng = pImplode * (1.0 - pImplode) * (2.2 + aRand.y * 1.4) * spinDir;
          curOffset = rotateRodrigues(curOffset, vec3(0.0, 1.0, 0.0), swirlAng);
          centerPos = uImplodeCenter + curOffset;
          tileScale = mix(0.90, 0.14, pow(pImplode, 1.45));
          spinAngle = (0.35 + pImplode * (3.6 + aRand.z * 4.2)) * spinDir;
        } else {
          // PHASE 3: Radially decimate hexagons back out from the single point across full hull radius + 1.0m over 1.0s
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

        float outerEdge = smoothstep(0.68, 0.94, vHexRadial);
        float crispRim = smoothstep(0.83, 0.985, vHexRadial);
        float totalActive = uBreakDur + uImplodeDur + uDecimateDur;
        if (uAge >= totalActive) discard;

        vec3 cyanEnergy = vec3(0.08, 0.92, 1.0);
        vec3 hotWhite = vec3(0.96, 1.0, 1.0);
        vec3 plasmaAmber = vec3(1.0, 0.62, 0.20);

        vec3 col = vTileColor;
        float alpha = 0.94;

        if (uAge < uBreakDur) {
          // Phase 1: Real ship hull colors with igniting glowing fracture hex seams
          vec3 seamCol = mix(plasmaAmber, hotWhite, vBreakProg * 0.75);
          col = mix(vTileColor, seamCol, outerEdge * (0.45 + 0.55 * vBreakProg));
          col += hotWhite * crispRim * vBreakProg * 0.85;
          alpha = mix(0.96, 0.92, vBreakProg * (1.0 - outerEdge) * 0.3);
        } else if (uAge < (uBreakDur + uImplodeDur)) {
          // Phase 2: Hull hexagons superheat as they implode into a single singularity point
          vec3 coreHeat = mix(cyanEnergy, hotWhite, clamp(vImplodeProg * 0.8 + vSingularityFlash * 0.6, 0.0, 1.0));
          col = mix(vTileColor, coreHeat, clamp(vImplodeProg * 0.62 + outerEdge * 0.75, 0.0, 1.0));
          col += hotWhite * (crispRim * 0.65 + vSingularityFlash * 0.85);
          alpha = 0.95;
        } else {
          // Phase 3: Radial decimation back out over 1.0s (glowing cyan-white hex rims + hull plasma core)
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

  const placeholderGeo = new T.BufferGeometry();
  placeholderGeo.setAttribute('position', new T.Float32BufferAttribute([0, 0, 0], 3));
  const mesh = new T.Mesh(placeholderGeo, mat);
  mesh.name = destructDecalName;
  mesh.visible = false;
  mesh.frustumCulled = false;
  mesh.userData.isDecal = true;
  mesh.userData.decalType = 'destruct';
  mesh.userData.isDestructDecal = true;
  mesh.userData.radialMeters = radialMeters;
  mesh.userData.decimateDurationSeconds = decimateDuration;
  if (parentGroup && typeof parentGroup.add === 'function') {
    parentGroup.add(mesh);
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
      n.startsWith('Decal_') || n.includes('_FX_') ||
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

  function collectMainModelObjects() {
    const hullList = [];
    const extraHide = [];
    if (!parentGroup || typeof parentGroup.traverse !== 'function') return { hullList, extraHide };
    parentGroup.traverse((child) => {
      if (!child || child === mesh) return;
      let p = child;
      while (p && p !== parentGroup) {
        if (isDecalOrFxNode(p)) return;
        p = p.parent;
      }
      if (isTransientPlumeOrParticle(child)) {
        extraHide.push(child);
        return;
      }
      if (!child.isMesh || !child.geometry) return;
      const posAttr = child.geometry.getAttribute && child.geometry.getAttribute('position');
      if (!posAttr || posAttr.count < 3) return;
      hullList.push(child);
    });
    return { hullList, extraHide };
  }

  const _texSampleCache = new WeakMap();
  function getTextureSampler(tex) {
    if (!tex || !tex.image || typeof document === 'undefined') return null;
    if (_texSampleCache.has(tex)) return _texSampleCache.get(tex);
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
    _texSampleCache.set(tex, sampler);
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

  function hash4(seed, a, b, c) {
    const s1 = Math.sin(seed * 12.9898 + a * 78.233 + b * 37.719 + c * 93.137) * 43758.5453;
    const s2 = Math.sin(seed * 39.346 + b * 11.135 + c * 83.155 + a * 41.711) * 24634.6345;
    const s3 = Math.sin(seed * 73.156 + c * 52.235 + a * 19.731 + b * 67.311) * 19384.2731;
    const s4 = Math.sin(seed * 91.732 + a * 63.173 + b * 29.513 + c * 57.917) * 31947.5819;
    return [s1 - Math.floor(s1), s2 - Math.floor(s2), s3 - Math.floor(s3), s4 - Math.floor(s4)];
  }

  function buildFromMainModel() {
    const collected = collectMainModelObjects();
    _hullMeshes = collected.hullList;
    _extraHideObjects = collected.extraHide;
    parentGroup.updateMatrixWorld(true);
    const invParent = parentGroup.matrixWorld.clone().invert();
    const localMat = new T.Matrix4();
    const vA = new T.Vector3();
    const vB = new T.Vector3();
    const vC = new T.Vector3();
    const e1 = new T.Vector3();
    const e2 = new T.Vector3();
    const fn = new T.Vector3();

    const triPool = [];
    const cumAreas = [];
    let totalArea = 0.0;
    let minX = Infinity, minY = Infinity, minZ = Infinity;
    let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;

    for (let mi = 0; mi < _hullMeshes.length; mi++) {
      const m = _hullMeshes[mi];
      const geo = m.geometry;
      const posAttr = geo.getAttribute('position');
      const uvAttr = geo.getAttribute('uv');
      const idxAttr = geo.index;
      const triCount = idxAttr ? Math.floor(idxAttr.count / 3) : Math.floor(posAttr.count / 3);
      if (triCount <= 0) continue;

      localMat.multiplyMatrices(invParent, m.matrixWorld);
      const step = Math.max(1, Math.floor(triCount / 2500));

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

    const icx = Number.isFinite(minX) ? (minX + maxX) * 0.5 : 0.0;
    const icy = Number.isFinite(minY) ? (minY + maxY) * 0.5 : 0.0;
    const icz = Number.isFinite(minZ) ? (minZ + maxZ) * 0.5 : 0.0;
    uniforms.uImplodeCenter.value.set(icx, icy, icz);

    const positions = [], normals = [], cellCenters = [], cellNormals = [];
    const localOffsets = [], hexRadials = [], tileColors = [], randAttrs = [], rotAxes = [], indices = [];

    if (triPool.length > 0 && totalArea > 1e-5) {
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
        let su = Math.sqrt(r4[0]);
        let b0 = 1.0 - su;
        let b1 = r4[1] * su;
        let b2 = 1.0 - b0 - b1;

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
    }

    const newGeo = new T.BufferGeometry();
    newGeo.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
    newGeo.setAttribute('normal', new T.Float32BufferAttribute(normals, 3));
    newGeo.setAttribute('aCellCenter', new T.Float32BufferAttribute(cellCenters, 3));
    newGeo.setAttribute('aCellNormal', new T.Float32BufferAttribute(cellNormals, 3));
    newGeo.setAttribute('aLocalOffset', new T.Float32BufferAttribute(localOffsets, 3));
    newGeo.setAttribute('aHexRadial', new T.Float32BufferAttribute(hexRadials, 1));
    newGeo.setAttribute('aTileColor', new T.Float32BufferAttribute(tileColors, 3));
    newGeo.setAttribute('aRand', new T.Float32BufferAttribute(randAttrs, 4));
    newGeo.setAttribute('aRotAxis', new T.Float32BufferAttribute(rotAxes, 3));
    newGeo.setIndex(indices);
    newGeo.computeBoundingBox();
    newGeo.computeBoundingSphere();

    const oldGeo = mesh.geometry;
    mesh.geometry = newGeo;
    if (oldGeo && oldGeo !== newGeo) {
      try { oldGeo.dispose(); } catch (_) {}
    }
    _built = true;
  }

  function hideMainHull() {
    if (!_built || _hullMeshes.length === 0) buildFromMainModel();
    const allHide = _hullMeshes.concat(_extraHideObjects);
    for (let i = 0; i < allHide.length; i++) {
      const m = allHide[i];
      if (!m) continue;
      if (!_savedVisibility.has(m)) {
        _savedVisibility.set(m, m.visible);
      }
      m.visible = false;
    }
  }

  function restoreMainHull() {
    _savedVisibility.forEach((origVis, m) => {
      if (m) m.visible = origVis;
    });
    _savedVisibility.clear();
  }

  const origVisDesc = Object.getOwnPropertyDescriptor(T.Object3D.prototype, 'visible');
  Object.defineProperty(mesh, 'visible', {
    configurable: true,
    enumerable: true,
    get() { return _visible; },
    set(val) {
      const next = Boolean(val);
      const turnedOn = next && !_visible;
      const turnedOff = !next && _visible;
      _visible = next;
      if (origVisDesc && origVisDesc.set) origVisDesc.set.call(this, _visible);
      if (turnedOn) {
        if (!_internalTrigger) {
          _startElapsed = _lastElapsed;
          _loop = true;
          _restoreHullOnFinish = true;
          uniforms.uAge.value = 0.0;
        }
        hideMainHull();
      } else if (turnedOff) {
        uniforms.uAge.value = 0.0;
        if (_restoreHullOnFinish) restoreMainHull();
      }
    }
  });

  function update(elapsed = 0) {
    _lastElapsed = Number.isFinite(elapsed) ? elapsed : 0.0;
    if (!_visible) return;
    const rawAge = Math.max(0.0, _lastElapsed - _startElapsed);
    uniforms.uTime.value = _lastElapsed;
    uniforms.uOpacity.value = _opacity;
    if (_loop) {
      uniforms.uAge.value = rawAge % loopCycleSec;
    } else {
      uniforms.uAge.value = Math.min(totalActiveSec, rawAge);
      if (rawAge >= totalActiveSec) {
        mesh.visible = false;
      }
    }
  }

  function setEnabled(enabled) {
    mesh.visible = Boolean(enabled);
  }

  function trigger(options = {}) {
    _startElapsed = _lastElapsed;
    _loop = Boolean(options && options.loop);
    _restoreHullOnFinish = (options && options.restoreHull !== undefined) ? Boolean(options.restoreHull) : true;
    uniforms.uAge.value = 0.0;
    _internalTrigger = true;
    mesh.visible = true;
    _internalTrigger = false;
  }

  function rebuild() {
    const wasVisible = _visible;
    if (wasVisible) restoreMainHull();
    _built = false;
    if (wasVisible) hideMainHull();
  }

  function setOpacity(opacity) {
    mat.opacity = opacity;
  }

  return {
    name: destructDecalName,
    mesh,
    material: mat,
    uniforms,
    update,
    setEnabled,
    trigger,
    rebuild,
    setOpacity,
    getOpacity: () => _opacity
  };
}


export const duration = 6.0; // Seamless 6.0s rapid-fire combat & shield hex-toggle/ripple loop
export const preserveScale = true; // Preserve true 1:1 physical meter footprint (5.03m W x 1.61m H x 7.00m L)

export const weaponDecalNames = [
  'Decal_LaserBurn_Bow_Port_Cannon',
  'Decal_LaserBurn_Bow_Starboard_Cannon',
  'Decal_LaserBurn_Dorsal_Port_Turret',
  'Decal_LaserBurn_Dorsal_Starboard_Turret',
  'Decal_LaserBurn_Wing_Port_Emitter',
  'Decal_LaserBurn_Wing_Starboard_Emitter'
];
export const hitDecalName = 'hit_decal';
export const rippleDecalName = 'ripple_decal';
export const decimateDecalName = 'decimate_decal';
export const shieldDecalNames = [
  'Decal_QuantumShield_Barrier',
  'Decal_QuantumShield_EmitterRing',
  hitDecalName,
  rippleDecalName,
  decimateDecalName
];
export const shieldDecalName = shieldDecalNames[0];
export const allDecalNames = [...weaponDecalNames, ...shieldDecalNames, destructDecalName];
export const weaponDecalName = weaponDecalNames[0];

const TARGET_WIDTH = 5.03;
const TARGET_HEIGHT = 1.61;
const TARGET_LENGTH = 7.00;
const BASE_CENTER_Y = 0.85; // Clean ground clearance above y = 0
const LASER_RANGE = 28.0; // Exact 28.0m rapid-fire laser beam & bolt extension along +Z
const CANNON_COUNT = 6;
const BOLTS_PER_CANNON = 5; // 5 staggered bolts per cannon = 30 simultaneous rapid-fire bolts
const BURSTS_PER_LOOP = 6; // Exact integer cycles per 6.0s loop (1 rapid burst/sec per barrel -> 6 shots/sec combined)
const SPARKS_PER_CANNON = 16;

// =============================================================================
// SVG VECTOR PATH PROFILES (3D Extruded Hull, Swept Battle Wings & Crest Fins)
// =============================================================================
const SVG_PATHS = {
  // Broad swept dreadnought battle wing (X = span outward, Y = fore-aft Z)
  battleWing:
    'M 0.62 1.28 L 1.18 0.92 L 2.28 -0.26 L 2.50 -0.78 L 2.34 -1.48 L 1.78 -1.86 L 1.08 -1.94 L 0.64 -1.52 Z',

  // Stepped raised crimson nanite armor carapace over wing
  wingArmorCap:
    'M 0.78 0.94 L 1.24 0.56 L 2.04 -0.34 L 2.18 -0.78 L 1.98 -1.32 L 1.48 -1.56 L 0.84 -1.44 Z',

  // Central sculpted armored spine planform (X = half-width mirrored, Y = fore-aft Z)
  hullCoreDeck:
    'M 0.00 3.46 L 0.36 3.12 L 0.68 2.48 L 0.86 1.56 L 0.98 0.42 L 1.08 -0.96 L 1.26 -2.18 L 1.04 -3.14 L 0.58 -3.38 L 0.00 -3.44 L -0.58 -3.38 L -1.04 -3.14 L -1.26 -2.18 L -1.08 -0.96 L -0.98 0.42 L -0.86 1.56 L -0.68 2.48 L -0.36 3.12 Z',

  // Forward armored twin-prow bow carapace
  bowArmorPlate:
    'M 0.00 3.36 L 0.32 2.98 L 0.60 2.15 L 0.64 1.10 L 0.46 0.46 L 0.00 0.60 L -0.46 0.46 L -0.64 1.10 L -0.60 2.15 L -0.32 2.98 Z',

  // Swept aft dorsal command crest fin (X = fore-aft Z, Y = vertical height)
  dorsalCrestFin:
    'M -2.55 0.00 L -1.25 0.00 L -1.92 0.72 L -2.38 0.84 L -2.68 0.46 Z',

  // Aft engine pod cowling silhouette (X = fore-aft Z, Y = vertical height)
  enginePodSide:
    'M -3.40 -0.18 L -1.65 -0.22 L -1.38 0.04 L -1.62 0.28 L -3.16 0.24 L -3.42 0.06 Z'
};

export const metadata = {
  id: 'quantum_dreadnought_ripple_hit_0',
  proceduralFile: 'dreadnaught_ripple_hit_0.js',
  name: 'Quantum Omega Dreadnought — Hex Toggle Hit & Ripple Decals (Stage 4)',
  stage: 4,
  stageSlug: 'quantum_realm',
  classification: 'Boss Dreadnought',
  sourceReferences: [
    'meshy_test_0/models/stage_4/dreadnaught_hit_0.js',
    'meshy_test_0/models/stage_4/dreadnaught_00.js',
    'meshy_test_0/models/stage_4/dread_naught_0/quantum_dreadnought.glb',
    'meshy_test_0/models/stage_4/dread_naught_0/quantum_dreadnought_shield.glb'
  ],
  weaponDecalNames: [...weaponDecalNames],
  shieldDecalNames: [...shieldDecalNames],
  shieldDecalName,
  hitDecalName,
  rippleDecalName,
  decimateDecalName,
  allDecalNames: [...allDecalNames],
  weaponType: 'rapid_fire_28m_laser_array',
  shieldStyle: 'cyan_hex_with_separate_hit_decal_ripple_decal_and_decimate_decal',
  armorColor: '#e01b38',
  engineColor: '#00eeff',
  laserColor: '#ff2b68',
  laserAccentColor: '#00f5ff',
  dimensions: {
    width: TARGET_WIDTH,
    height: TARGET_HEIGHT,
    depth: TARGET_LENGTH
  },
  circumference: Number((Math.PI * ((TARGET_WIDTH + TARGET_LENGTH) * 0.5)).toFixed(2)),
  cannonCount: CANNON_COUNT,
  boltsPerCannon: BOLTS_PER_CANNON,
  laserDirection: { x: 0, y: 0, z: 1 },
  laserRange: LASER_RANGE
};

/**
 * Deterministic PRNG so textures, geometry, and sparks are 100% reproducible.
 */
function createSeededRandom(seed = 4042800) {
  let s = seed >>> 0;
  return function rand() {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * Parses an SVG `<path d="...">` string (M/L/H/V/Z) directly into a `THREE.Shape`.
 */
function svgPathToShape(T, d, mirrorX = false) {
  const shape = new T.Shape();
  const tokens = d.match(/[a-zA-Z]|[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/g);
  if (!tokens) return shape;

  let i = 0;
  let cmd = '';
  let cx = 0;
  let cy = 0;
  let sx = 0;
  let sy = 0;
  const mx = mirrorX ? -1 : 1;
  const nextNum = () => parseFloat(tokens[i++]);

  while (i < tokens.length) {
    if (/^[a-zA-Z]$/.test(tokens[i])) {
      cmd = tokens[i++];
    }
    if (cmd === 'M' || cmd === 'm') {
      const x = nextNum();
      const y = nextNum();
      cx = cmd === 'm' ? cx + x : x;
      cy = cmd === 'm' ? cy + y : y;
      sx = cx;
      sy = cy;
      shape.moveTo(cx * mx, cy);
      cmd = cmd === 'm' ? 'l' : 'L';
    } else if (cmd === 'L' || cmd === 'l') {
      const x = nextNum();
      const y = nextNum();
      cx = cmd === 'l' ? cx + x : x;
      cy = cmd === 'l' ? cy + y : y;
      shape.lineTo(cx * mx, cy);
    } else if (cmd === 'H' || cmd === 'h') {
      const x = nextNum();
      cx = cmd === 'h' ? cx + x : x;
      shape.lineTo(cx * mx, cy);
    } else if (cmd === 'V' || cmd === 'v') {
      const y = nextNum();
      cy = cmd === 'v' ? cy + y : y;
      shape.lineTo(cx * mx, cy);
    } else if (cmd === 'Z' || cmd === 'z') {
      shape.closePath();
      cx = sx;
      cy = sy;
      cmd = '';
    } else {
      i++;
    }
  }
  return shape;
}

/**
 * Generates high-contrast crimson nanite armor PBR CanvasTextures (512x512) +
 * translucent cyan hexagonal shield texture + soft radial laser flare sprite.
 */
function createProceduralTexturePack(T) {
  const tracked = [];
  if (typeof document === 'undefined') {
    return {
      armorAlbedo: null,
      armorBump: null,
      armorRough: null,
      armorEmissive: null,
      shieldHex: null,
      flareTex: null,
      tracked
    };
  }

  const rand = createSeededRandom(884204);
  const S = 512;

  const makeCanvas = (w = S, h = S) => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  };

  // --- 1. Crimson Hexagonal Nanite Armor PBR Maps ---
  const aCan = makeCanvas();
  const bCan = makeCanvas();
  const rCan = makeCanvas();
  const eCan = makeCanvas();
  const aCtx = aCan.getContext('2d');
  const bCtx = bCan.getContext('2d');
  const rCtx = rCan.getContext('2d');
  const eCtx = eCan.getContext('2d');

  const bgGrad = aCtx.createLinearGradient(0, 0, S, S);
  bgGrad.addColorStop(0, '#b5142c');
  bgGrad.addColorStop(0.5, '#df1e3d');
  bgGrad.addColorStop(1, '#a01026');
  aCtx.fillStyle = bgGrad;
  aCtx.fillRect(0, 0, S, S);

  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, S, S);

  rCtx.fillStyle = '#6e6e6e';
  rCtx.fillRect(0, 0, S, S);

  // Linear-calibrated crimson self-illumination floor so red nanite armor pops sharply on #000000 space
  eCtx.fillStyle = '#b41934';
  eCtx.fillRect(0, 0, S, S);

  // Micro brushed nanite alloy weave
  for (let i = 0; i < 480; i++) {
    const x = rand() * S;
    const y = rand() * S;
    const len = 14 + rand() * 56;
    const alpha = 0.05 + rand() * 0.09;
    aCtx.strokeStyle = rand() > 0.45 ? `rgba(255, 195, 208, ${alpha})` : `rgba(55, 4, 14, ${alpha * 1.2})`;
    aCtx.lineWidth = 1.1;
    aCtx.beginPath();
    aCtx.moveTo(x, y);
    aCtx.lineTo(x + len, y + (rand() - 0.5) * 2.0);
    aCtx.stroke();
  }

  // Interlocking hexagonal nanite armor scales
  const hexR = 26;
  const dx = hexR * 1.5;
  const dy = Math.sqrt(3) * hexR;
  for (let col = -1; col < Math.ceil(S / dx) + 2; col++) {
    for (let row = -1; row < Math.ceil(S / dy) + 2; row++) {
      const cx = col * dx;
      const cy = row * dy + (col % 2 ? dy * 0.5 : 0);
      const traceHex = (ctx, rad) => {
        ctx.beginPath();
        for (let k = 0; k < 6; k++) {
          const ang = (Math.PI / 3) * k;
          const px = cx + rad * Math.cos(ang);
          const py = cy + rad * Math.sin(ang);
          if (k === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
      };

      // Deep trench seam
      traceHex(aCtx, hexR - 0.6);
      aCtx.strokeStyle = 'rgba(42, 4, 12, 0.72)';
      aCtx.lineWidth = 2.4;
      aCtx.stroke();

      // Raised metallic crimson nanite tile
      traceHex(aCtx, hexR - 2.6);
      const shade = Math.floor((rand() - 0.5) * 26);
      aCtx.fillStyle = `rgb(${Math.min(245, 206 + shade)}, ${Math.max(18, 28 + Math.floor(shade * 0.3))}, ${Math.max(36, 54 + Math.floor(shade * 0.35))})`;
      aCtx.fill();

      // Light-catching silver-red beveled trim
      aCtx.strokeStyle = 'rgba(246, 182, 194, 0.52)';
      aCtx.lineWidth = 1.4;
      aCtx.stroke();

      // Bump height
      traceHex(bCtx, hexR - 2.6);
      bCtx.fillStyle = '#cfcfcf';
      bCtx.fill();
      bCtx.strokeStyle = '#ffffff';
      bCtx.lineWidth = 1.6;
      bCtx.stroke();

      // Roughness variation
      traceHex(rCtx, hexR - 2.6);
      const rv = Math.floor(96 + rand() * 34);
      rCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
      rCtx.fill();

      // Occasional glowing cyan nanite energy vein
      if ((col * 7 + row * 13) % 11 === 0) {
        traceHex(eCtx, hexR - 3.2);
        eCtx.strokeStyle = '#00eeff';
        eCtx.lineWidth = 1.8;
        eCtx.stroke();
        traceHex(aCtx, hexR - 3.2);
        aCtx.strokeStyle = 'rgba(0, 238, 255, 0.65)';
        aCtx.lineWidth = 1.6;
        aCtx.stroke();
      }
    }
  }

  // Heavy structural crimson-silver armored panel ribs
  for (let i = 0; i < 4; i++) {
    const pos = i * (S / 4);
    aCtx.strokeStyle = 'rgba(235, 220, 228, 0.55)';
    aCtx.lineWidth = 3.0;
    aCtx.beginPath();
    aCtx.moveTo(0, pos + 4);
    aCtx.lineTo(S, pos + 4);
    aCtx.stroke();

    eCtx.strokeStyle = 'rgba(0, 238, 255, 0.45)';
    eCtx.lineWidth = 1.5;
    eCtx.beginPath();
    eCtx.moveTo(0, pos + 8);
    eCtx.lineTo(S, pos + 8);
    eCtx.stroke();
  }

  const wrapTex = (canvas, isSRGB = true, repX = 2, repY = 2) => {
    const tex = new T.CanvasTexture(canvas);
    tex.wrapS = T.RepeatWrapping;
    tex.wrapT = T.RepeatWrapping;
    tex.repeat.set(repX, repY);
    if (isSRGB && 'SRGBColorSpace' in T) tex.colorSpace = T.SRGBColorSpace;
    tex.needsUpdate = true;
    tracked.push(tex);
    return tex;
  };

  // --- 2. Translucent Cyan Hexagonal Energy Shield Texture (512x512) ---
  const shCan = makeCanvas(512, 512);
  const shCtx = shCan.getContext('2d');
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
  const shieldHex = wrapTex(shCan, true, 3, 2);

  // --- 3. Radial Star-Burst Flare Sprite (256x256) ---
  const flCan = makeCanvas(256, 256);
  const flCtx = flCan.getContext('2d');
  const radGrad = flCtx.createRadialGradient(128, 128, 4, 128, 128, 122);
  radGrad.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
  radGrad.addColorStop(0.18, 'rgba(255, 165, 200, 0.95)');
  radGrad.addColorStop(0.45, 'rgba(255, 35, 95, 0.55)');
  radGrad.addColorStop(0.75, 'rgba(0, 235, 255, 0.22)');
  radGrad.addColorStop(1.0, 'rgba(0, 0, 0, 0.0)');
  flCtx.fillStyle = radGrad;
  flCtx.fillRect(0, 0, 256, 256);

  // Crossed laser flare spikes
  flCtx.save();
  flCtx.translate(128, 128);
  for (let k = 0; k < 4; k++) {
    flCtx.rotate(Math.PI / 4);
    const spikeGrad = flCtx.createLinearGradient(-118, 0, 118, 0);
    spikeGrad.addColorStop(0, 'rgba(255, 40, 100, 0)');
    spikeGrad.addColorStop(0.42, 'rgba(255, 180, 210, 0.65)');
    spikeGrad.addColorStop(0.5, 'rgba(255, 255, 255, 0.95)');
    spikeGrad.addColorStop(0.58, 'rgba(255, 180, 210, 0.65)');
    spikeGrad.addColorStop(1, 'rgba(255, 40, 100, 0)');
    flCtx.fillStyle = spikeGrad;
    flCtx.fillRect(-118, k % 2 === 0 ? -4 : -2.2, 236, k % 2 === 0 ? 8 : 4.4);
  }
  flCtx.restore();

  const flareTex = new T.CanvasTexture(flCan);
  if ('SRGBColorSpace' in T) flareTex.colorSpace = T.SRGBColorSpace;
  flareTex.needsUpdate = true;
  tracked.push(flareTex);

  return {
    armorAlbedo: wrapTex(aCan, true, 2, 2),
    armorBump: wrapTex(bCan, false, 2, 2),
    armorRough: wrapTex(rCan, false, 2, 2),
    armorEmissive: wrapTex(eCan, true, 2, 2),
    shieldHex,
    flareTex,
    tracked
  };
}

export function createQuantumOmegaDreadnought(api = {}) {
  const T = (api && api.THREE) ? api.THREE : THREE;
  const OMEGA = (Math.PI * 2) / duration;
  const sharedTexCache = (api && api.sharedTextures && typeof api.sharedTextures.get === 'function') ? api.sharedTextures : null;
  let texPack = sharedTexCache ? sharedTexCache.get('stage4::dreadnaught_ripple_hit_0::texPack') : null;
  if (!texPack) {
    texPack = createProceduralTexturePack(T);
    if (sharedTexCache && texPack && Array.isArray(texPack.tracked)) {
      texPack.tracked.forEach((t, idx) => {
        if (t) {
          t.name = t.name || ('stage4_dread_tex_' + idx);
          t.userData = t.userData || {};
          t.userData._isSharedAsset = true;
        }
      });
      sharedTexCache.set('stage4::dreadnaught_ripple_hit_0::texPack', texPack);
    }
  }
  const trackedTextures = texPack.tracked;

  const rootGroup = new T.Group();
  rootGroup.name = 'QuantumOmegaDreadnought_Root';

  const bodyGroup = new T.Group();
  bodyGroup.name = 'QuantumOmegaDreadnought_Body';
  bodyGroup.position.set(0, BASE_CENTER_Y, 0);
  rootGroup.add(bodyGroup);

  const destructCtrl = createHullDestructDecal(T, bodyGroup, { hexCount: 380, radialMeters: 1.0, decimateDuration: 1.0, pooledDecals: Boolean(api && api.pooledDecals) });
  const setDestructDecalEnabled = (enabled) => destructCtrl.setEnabled(enabled);
  const triggerModelDestruct = (opts = {}) => destructCtrl.trigger(opts);

  // ===========================================================================
  // 1. HIGH-CONTRAST BLACK-SPACE PBR & GLSL SHADER MATERIALS
  // ===========================================================================
  const crimsonArmorMat = new T.MeshStandardMaterial({
    color: 0xff284c,
    map: texPack.armorAlbedo,
    bumpMap: texPack.armorBump,
    bumpScale: 0.055,
    roughnessMap: texPack.armorRough,
    emissive: 0xffffff,
    emissiveMap: texPack.armorEmissive,
    emissiveIntensity: 1.05,
    metalness: 0.28,
    roughness: 0.34
  });

  const rubyAccentMat = new T.MeshStandardMaterial({
    color: 0xff4062,
    map: texPack.armorAlbedo,
    metalness: 0.32,
    roughness: 0.28,
    emissive: 0xc81a38,
    emissiveIntensity: 0.85
  });

  const silverTrimMat = new T.MeshStandardMaterial({
    color: 0xeef2fa,
    metalness: 0.38,
    roughness: 0.26,
    emissive: 0x7b8298,
    emissiveIntensity: 0.72
  });

  const gunmetalFrameMat = new T.MeshStandardMaterial({
    color: 0x626b82,
    metalness: 0.45,
    roughness: 0.40,
    emissive: 0x22293a,
    emissiveIntensity: 0.55
  });

  const cyanGlowMat = new T.MeshStandardMaterial({
    color: 0x56fbff,
    emissive: 0x00f4ff,
    emissiveIntensity: 2.6,
    metalness: 0.05,
    roughness: 0.12
  });

  const cyanCanopyMat = new T.MeshStandardMaterial({
    color: 0x2ef0ff,
    emissive: 0x00dcff,
    emissiveIntensity: 1.85,
    metalness: 0.22,
    roughness: 0.12
  });

  // Custom GLSL Pulsing Cyan Plasma Engine Shader (for all 5 rear capital thruster nozzles)
  const engineUniforms = {
    uTime: { value: 0.0 },
    uWeaponLoad: { value: 1.0 }
  };
  const enginePlasmaMat = new T.ShaderMaterial({
    uniforms: engineUniforms,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uWeaponLoad;
      varying vec2 vUv;
      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float r = length(p);
        float ang = atan(p.y, p.x);
        float swirl = 0.5 + 0.5 * sin(ang * 6.0 - uTime * 8.0 + r * 9.0);
        float rings = 0.5 + 0.5 * sin(r * 16.0 - uTime * 12.0);
        float core = exp(-r * r * 2.6);
        vec3 deepCyan = vec3(0.0, 0.62, 0.96);
        vec3 electricCyan = vec3(0.05, 0.96, 1.0);
        vec3 whiteHot = vec3(0.88, 1.0, 1.0);
        vec3 col = mix(deepCyan, electricCyan, 0.45 + 0.4 * swirl + 0.15 * rings);
        col = mix(col, whiteHot, clamp(core * (0.95 + 0.25 * uWeaponLoad), 0.0, 1.0));
        gl_FragColor = vec4(col * (1.15 + 0.25 * uWeaponLoad), 1.0);
      }
    `,
    side: T.DoubleSide
  });

  // ===========================================================================
  // 2. CENTRAL ARMORED FUSELAGE, TWIN PROW BOW & BATTLE WINGS (SVG EXTRUDED)
  // ===========================================================================
  const hullGroup = new T.Group();
  hullGroup.name = 'QuantumDreadnought_Hull';
  bodyGroup.add(hullGroup);

  // Main Central Hull Core (sleek beveled capital warship profile matching quantum_dreadnought.glb)
  const coreShape = svgPathToShape(T, SVG_PATHS.hullCoreDeck, false);
  const coreGeo = new T.ExtrudeGeometry(coreShape, {
    depth: 0.28,
    bevelEnabled: true,
    bevelThickness: 0.14,
    bevelSize: 0.16,
    bevelSegments: 2
  });
  coreGeo.rotateX(Math.PI * 0.5);
  coreGeo.translate(0, 0.14, 0);
  const coreMesh = new T.Mesh(coreGeo, crimsonArmorMat);
  coreMesh.name = 'Hull_CentralSpine';
  hullGroup.add(coreMesh);

  // Forward Twin-Prow Bow Armor Carapace (sleek stepped dorsal deck)
  const bowShape = svgPathToShape(T, SVG_PATHS.bowArmorPlate, false);
  const bowGeo = new T.ExtrudeGeometry(bowShape, {
    depth: 0.16,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.10,
    bevelSegments: 2
  });
  bowGeo.rotateX(Math.PI * 0.5);
  bowGeo.translate(0, 0.34, 0.02);
  const bowMesh = new T.Mesh(bowGeo, rubyAccentMat);
  bowMesh.name = 'Hull_ForwardBowCarapace';
  hullGroup.add(bowMesh);

  // Central Silver-Red Armored Dorsal Spine Rail
  const spineRailGeo = new T.BoxGeometry(0.24, 0.14, 4.65);
  const spineRail = new T.Mesh(spineRailGeo, silverTrimMat);
  spineRail.position.set(0, 0.42, 0.55);
  hullGroup.add(spineRail);

  // Forward Twin Prow Mandible Blades & Cyan Forward Sensor Vents
  const prowBladeGeo = new T.BoxGeometry(0.16, 0.18, 1.35);
  const prowTipGeo = new T.ConeGeometry(0.11, 0.68, 4);
  prowTipGeo.rotateX(Math.PI * 0.5);
  const ventBarGeo = new T.BoxGeometry(0.08, 0.12, 1.25);

  for (const side of [-1, 1]) {
    const blade = new T.Mesh(prowBladeGeo, rubyAccentMat);
    blade.position.set(side * 0.34, 0.04, 2.75);
    hullGroup.add(blade);

    const tip = new T.Mesh(prowTipGeo, silverTrimMat);
    tip.position.set(side * 0.46, 0.02, 3.16);
    hullGroup.add(tip);

    // Side cyan conduit strips along forward hull flank
    const flankVent = new T.Mesh(ventBarGeo, cyanGlowMat);
    flankVent.position.set(side * 0.72, 0.08, 2.05);
    flankVent.rotation.y = side * -0.18;
    hullGroup.add(flankVent);
  }

  // Ventral Armored Keel Plate
  const keelGeo = new T.BoxGeometry(1.18, 0.22, 4.80);
  const keelMesh = new T.Mesh(keelGeo, gunmetalFrameMat);
  keelMesh.position.set(0, -0.44, -0.15);
  hullGroup.add(keelMesh);

  // Swept Broad Battle Wings (Port & Starboard mirrored from SVG paths)
  const wingBaseGeoR = new T.ExtrudeGeometry(svgPathToShape(T, SVG_PATHS.battleWing, false), {
    depth: 0.22,
    bevelEnabled: true,
    bevelThickness: 0.07,
    bevelSize: 0.06,
    bevelSegments: 2
  });
  wingBaseGeoR.rotateX(Math.PI * 0.5);
  wingBaseGeoR.translate(0, 0.11, 0);

  const wingBaseGeoL = new T.ExtrudeGeometry(svgPathToShape(T, SVG_PATHS.battleWing, true), {
    depth: 0.22,
    bevelEnabled: true,
    bevelThickness: 0.07,
    bevelSize: 0.06,
    bevelSegments: 2
  });
  wingBaseGeoL.rotateX(Math.PI * 0.5);
  wingBaseGeoL.translate(0, 0.11, 0);

  const wingCapGeoR = new T.ExtrudeGeometry(svgPathToShape(T, SVG_PATHS.wingArmorCap, false), {
    depth: 0.12,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.04,
    bevelSegments: 1
  });
  wingCapGeoR.rotateX(Math.PI * 0.5);
  wingCapGeoR.translate(0, 0.23, 0);

  const wingCapGeoL = new T.ExtrudeGeometry(svgPathToShape(T, SVG_PATHS.wingArmorCap, true), {
    depth: 0.12,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.04,
    bevelSegments: 1
  });
  wingCapGeoL.rotateX(Math.PI * 0.5);
  wingCapGeoL.translate(0, 0.23, 0);

  const wingR = new T.Mesh(wingBaseGeoR, crimsonArmorMat);
  wingR.name = 'Wing_Starboard';
  const wingL = new T.Mesh(wingBaseGeoL, crimsonArmorMat);
  wingL.name = 'Wing_Port';
  const wingCapR = new T.Mesh(wingCapGeoR, rubyAccentMat);
  const wingCapL = new T.Mesh(wingCapGeoL, rubyAccentMat);
  hullGroup.add(wingR, wingL, wingCapR, wingCapL);

  // Wing leading-edge cyan energy conduits & outer gun pods
  const wingEdgeConduitGeo = new T.BoxGeometry(0.10, 0.09, 1.75);
  const wingtipPodGeo = new T.BoxGeometry(0.32, 0.26, 1.24);
  for (const side of [-1, 1]) {
    const conduit = new T.Mesh(wingEdgeConduitGeo, cyanGlowMat);
    conduit.position.set(side * 1.56, 0.12, 0.18);
    conduit.rotation.y = side * -0.76;
    hullGroup.add(conduit);

    const pod = new T.Mesh(wingtipPodGeo, gunmetalFrameMat);
    pod.position.set(side * 2.34, 0.02, -0.92);
    hullGroup.add(pod);

    const podCap = new T.Mesh(new T.BoxGeometry(0.26, 0.12, 1.06), rubyAccentMat);
    podCap.position.set(side * 2.34, 0.16, -0.92);
    hullGroup.add(podCap);
  }

  // ===========================================================================
  // 3. DORSAL QUANTUM SHIELD CORES, CITADEL BRIDGE & TWIN CREST FINS
  // ===========================================================================
  const coreRingGeo = new T.TorusGeometry(0.34, 0.065, 10, 24);
  coreRingGeo.rotateX(Math.PI * 0.5);
  const coreDiskGeo = new T.CylinderGeometry(0.28, 0.28, 0.08, 20);
  const shieldCoreGlows = [];

  const coreMounts = [
    { x: 0.0, y: 0.58, z: 0.32, scale: 1.15 },
    { x: -1.32, y: 0.28, z: -0.58, scale: 0.88 },
    { x: 1.32, y: 0.28, z: -0.58, scale: 0.88 }
  ];
  coreMounts.forEach((cm, idx) => {
    const grp = new T.Group();
    grp.position.set(cm.x, cm.y, cm.z);
    grp.scale.setScalar(cm.scale);
    const ring = new T.Mesh(coreRingGeo, silverTrimMat);
    const disk = new T.Mesh(coreDiskGeo, cyanGlowMat);
    disk.name = `Quantum_ShieldCore_${idx}`;
    grp.add(ring, disk);
    hullGroup.add(grp);
    shieldCoreGlows.push(disk);
  });

  // Command Citadel Bridge & Glowing Cyan Canopy (Aft-Dorsal)
  const citadelBase = new T.Mesh(new T.BoxGeometry(0.92, 0.36, 1.55), crimsonArmorMat);
  citadelBase.position.set(0, 0.44, -1.65);
  hullGroup.add(citadelBase);

  const canopy = new T.Mesh(new T.BoxGeometry(0.66, 0.20, 0.92), cyanCanopyMat);
  canopy.position.set(0, 0.58, -1.38);
  hullGroup.add(canopy);

  // Twin Swept-Back Dorsal Command Crest Fins (extruded from SVG)
  const crestShape = svgPathToShape(T, SVG_PATHS.dorsalCrestFin, false);
  const crestGeo = new T.ExtrudeGeometry(crestShape, {
    depth: 0.07,
    bevelEnabled: true,
    bevelThickness: 0.02,
    bevelSize: 0.02,
    bevelSegments: 1
  });
  // Map shape X -> world Z, shape Y -> world Y
  crestGeo.rotateY(-Math.PI * 0.5);
  for (const side of [-1, 1]) {
    const fin = new T.Mesh(crestGeo, rubyAccentMat);
    fin.position.set(side * 0.24, 0.34, 0.0);
    fin.rotation.z = side * -0.14;
    hullGroup.add(fin);
  }

  // ===========================================================================
  // 4. MASSIVE 5-NOZZLE REAR CYAN PLASMA ENGINE BANK (-Z) + ION EXHAUST WAKE
  // ===========================================================================
  const enginePods = [
    { x: 0.00, y: 0.14, z: -3.38, rad: 0.26, len: 1.45 }, // Central Capital Engine
    { x: -0.68, y: 0.10, z: -3.26, rad: 0.21, len: 1.30 }, // Inner Port Engine
    { x: 0.68, y: 0.10, z: -3.26, rad: 0.21, len: 1.30 }, // Inner Starboard Engine
    { x: -1.16, y: -0.02, z: -2.98, rad: 0.19, len: 1.15 }, // Outer Port Engine
    { x: 1.16, y: -0.02, z: -2.98, rad: 0.19, len: 1.15 }  // Outer Starboard Engine
  ];

  const enginePlumeMat = new T.MeshBasicMaterial({
    color: 0x00f0ff,
    transparent: true,
    opacity: 0.55,
    blending: T.AdditiveBlending,
    depthWrite: false,
    side: T.DoubleSide
  });

  const enginePlumes = [];
  const enginePodCasingGeo = new T.ExtrudeGeometry(svgPathToShape(T, SVG_PATHS.enginePodSide, false), {
    depth: 0.36,
    bevelEnabled: true,
    bevelThickness: 0.05,
    bevelSize: 0.04,
    bevelSegments: 1
  });
  enginePodCasingGeo.rotateY(-Math.PI * 0.5);
  enginePodCasingGeo.translate(0.18, 0, 0);

  enginePods.forEach((ep, idx) => {
    const nacelle = new T.Group();
    nacelle.name = `Cyan_Engine_Nacelle_${idx}`;
    bodyGroup.add(nacelle);

    // Armored crimson engine housing
    const housing = new T.Mesh(
      new T.CylinderGeometry(ep.rad * 1.15, ep.rad * 1.28, ep.len, 12),
      idx === 0 ? rubyAccentMat : crimsonArmorMat
    );
    housing.rotation.x = Math.PI * 0.5;
    housing.position.set(ep.x, ep.y, ep.z + ep.len * 0.5);
    nacelle.add(housing);

    // Metallic nozzle lip
    const lip = new T.Mesh(new T.TorusGeometry(ep.rad * 1.06, 0.038, 8, 16), silverTrimMat);
    lip.position.set(ep.x, ep.y, ep.z);
    nacelle.add(lip);

    // Glowing GLSL Cyan Plasma Core Disk
    const core = new T.Mesh(new T.CircleGeometry(ep.rad * 0.98, 16), enginePlasmaMat);
    core.rotation.y = Math.PI; // Face -Z rearward
    core.position.set(ep.x, ep.y, ep.z - 0.01);
    nacelle.add(core);

    // Volumetric Cyan Ion Exhaust Plume Cone extending aft along -Z
    const plumeGeo = new T.ConeGeometry(ep.rad * 0.92, 1.35, 12, 1, true);
    plumeGeo.rotateX(-Math.PI * 0.5);
    plumeGeo.translate(0, 0, -0.68);
    const plume = new T.Mesh(plumeGeo, enginePlumeMat);
    plume.position.set(ep.x, ep.y, ep.z - 0.02);
    nacelle.add(plume);
    enginePlumes.push({ mesh: plume, phase: idx * 1.1 });
  });

  // Cyan Ion-Wake Exhaust Particles trailing behind the 5 rear thrusters
  const wakeCount = 70;
  const wakeGeo = new T.BufferGeometry();
  const wakePos = new Float32Array(wakeCount * 3);
  const wakeSeeds = [];
  const wakeRand = createSeededRandom(440912);
  for (let i = 0; i < wakeCount; i++) {
    wakeSeeds.push({
      engIdx: i % enginePods.length,
      u: wakeRand(),
      speed: 1.5 + wakeRand() * 1.5,
      ang: wakeRand() * Math.PI * 2,
      rad: 0.04 + wakeRand() * 0.16
    });
  }
  wakeGeo.setAttribute('position', new T.BufferAttribute(wakePos, 3));
  const wakeMat = new T.PointsMaterial({
    color: 0x45f8ff,
    size: 0.12,
    transparent: true,
    opacity: 0.78,
    blending: T.AdditiveBlending,
    depthWrite: false
  });
  const wakePoints = new T.Points(wakeGeo, wakeMat);
  wakePoints.name = 'Cyan_Engine_Wake_Particles';
  bodyGroup.add(wakePoints);

  // ===========================================================================
  // 5. TOGGLEABLE MASSIVE QUANTUM ENERGY SHIELD DECALS (5 independent decals)
  //    - Decal_QuantumShield_Barrier     (Translucent cyan hex barrier shell)
  //    - Decal_QuantumShield_EmitterRing (Equatorial glowing cyan emitter ring)
  //    - hit_decal                       (Turns discrete whole shield hexagons ON and OFF across hit waves)
  //    - ripple_decal                    (Dedicated 3D concentric shockwave ripple sweeping across hexes)
  //    - decimate_decal                  (Shatters/decimates the shield into all 362 discrete 3D hexagon parts)
  // ===========================================================================
  const shieldGroup = new T.Group();
  shieldGroup.name = 'QuantumDreadnought_ShieldGroup';
  bodyGroup.add(shieldGroup);

  const SHIELD_BASE_OPACITY = 0.68;
  const RING_BASE_OPACITY = 0.72;
  const HIT_BASE_OPACITY = 1.0;
  const RIPPLE_BASE_OPACITY = 1.0;
  const DECIMATE_BASE_OPACITY = 1.0;
  const DECIMATE_RADIAL_METERS = 1.0;
  const DECIMATE_ONESHOT_DURATION = 1.0;
  const DECIMATE_LOOP_DURATION = 1.35;

  let _shieldOpacityScale = 1.0;
  let _ringOpacityScale = 1.0;
  let _hitOpacityScale = 1.0;
  let _rippleOpacityScale = 1.0;
  let _decimateOpacityScale = 1.0;
  let _shieldPulseFactor = 1.0;
  let _ringPulseFactor = 1.0;
  let _hitDecalVisible = true;
  let _decimateDecalVisible = false;
  let _decimateStart = -999.0;
  let _decimateLoop = true;
  let _decimateTriggeredInternally = false;
  let _manualHitStart = -999.0;
  const _manualHitDir = new T.Vector3(0.38, 0.32, 0.86).normalize();
  const _decimateBreachDir = new T.Vector3(0.32, 0.28, 0.90).normalize();

  const hitCycleDirections = [
    new T.Vector3(0.32, 0.28, 0.90).normalize(),   // Forward Starboard Bow impact
    new T.Vector3(-0.72, 0.36, 0.59).normalize(),  // Port Flank impact
    new T.Vector3(0.18, 0.88, -0.44).normalize()   // Dorsal Citadel impact
  ];

  // Shared GLSL exact discrete hexagon Voronoi lookup matching the 512x512 cyan hex canvas (sR=32, repeat=3x2)
  const GLSL_CYAN_HEX_CELL_FN = `
    // Returns vec4(cellIdX, cellIdY, cellCenterU, cellCenterV) in tiled UV space (0..3, 0..2)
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

    // Evaluates crisp discrete per-hexagon ON (1.0) / OFF (0.0) gate + reboot flash (y)
    vec2 evalHexOnOffGate(vec2 cellId, vec3 cellUnitPos, vec3 hitDir, float prog, float uTime) {
      float dCell = acos(clamp(dot(cellUnitPos, hitDir), -1.0, 1.0));
      float front = prog * 3.35;
      float h = fract(sin(dot(cellId, vec2(127.1, 311.7))) * 43758.5453);
      float fade = (1.0 - smoothstep(0.75, 1.0, prog)) * smoothstep(0.0, 0.02, prog);

      // Disruption band sweeps across discrete hexagons from front back ~1.65 rad
      float band = step(dCell, front) * step(front - 1.65, dCell) * fade;
      if (band < 0.01) return vec2(1.0, 0.0);

      // Quantized per-hexagon clock so whole hexagons snap cleanly OFF (0.0) and ON (1.0)
      float stepClock = floor(uTime * (6.0 + h * 5.0) + h * 23.0);
      float rnd = fract(sin(stepClock * 78.233 + h * 419.2) * 43758.5453);
      float distBehind = front - dCell;
      // Near shockwave front: ~60% of hexagons snap completely OFF; recovers cleanly as wave passes
      float offProb = mix(0.62, 0.18, clamp(distBehind / 1.65, 0.0, 1.0));
      float isOn = step(offProb, rnd);
      // Bright ignition flash when a disrupted hexagon snaps back ON
      float rebootFlash = isOn * smoothstep(offProb, offProb + 0.28, rnd) * (1.0 - distBehind / 1.65);
      return vec2(isOn, rebootFlash);
    }
  `;

  // --- 5A. BASE SHIELD BARRIER DECAL (`Decal_QuantumShield_Barrier`) ---
  // Respects `hit_decal`: when hit_decal is ON, whole hexagons blink ON and OFF across the shield;
  // when hit_decal is OFF, the shield stays 100% solid & steady!
  const shieldBarrierUniforms = {
    uTime: { value: 0.0 },
    uHexMap: { value: texPack.shieldHex },
    uHexRepeat: { value: new T.Vector2(3.0, 2.0) },
    uHexOffset: { value: new T.Vector2(0.0, 0.0) },
    uHitDirA: { value: hitCycleDirections[0].clone() },
    uWaveProgA: { value: 0.25 },
    uHitDirB: { value: hitCycleDirections[1].clone() },
    uWaveProgB: { value: 0.72 },
    uHitToggleStrength: { value: 1.0 },
    uDecimateHide: { value: 0.0 },
    uOpacity: { value: SHIELD_BASE_OPACITY }
  };

  const shieldShellMat = new T.ShaderMaterial({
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
          float combinedOn = gA.x * gB.x; // Whole hexagon turns OFF if disrupted by either hit wave!
          hexMask = mix(1.0, combinedOn, uHitToggleStrength);
        }

        float alpha = hexTex.a * uOpacity * hexMask;
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(hexTex.rgb * vec3(0.12, 0.96, 1.0), alpha);
      }
    `
  });

  let _rawShieldMatOpacity = SHIELD_BASE_OPACITY;
  Object.defineProperty(shieldShellMat, 'opacity', {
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

  const shieldGeo = new T.SphereGeometry(1.0, 32, 18);
  shieldGeo.scale(2.88, 1.06, 4.12);
  const shieldDecalMesh = new T.Mesh(shieldGeo, shieldShellMat);
  shieldDecalMesh.name = shieldDecalNames[0];
  shieldDecalMesh.userData.isDecal = true;
  shieldDecalMesh.userData.decalType = 'shield';
  shieldGroup.add(shieldDecalMesh);

  // --- 5B. EQUATORIAL EMITTER RING DECAL (`Decal_QuantumShield_EmitterRing`) ---
  const shieldRingMat = new T.MeshBasicMaterial({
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
  Object.defineProperty(shieldRingMat, 'opacity', {
    configurable: true,
    enumerable: true,
    get() { return _rawRingMatOpacity; },
    set(val) {
      const clamped = Math.max(0, Math.min(1, Number.isFinite(val) ? val : 1.0));
      _ringOpacityScale = clamped;
      _rawRingMatOpacity = RING_BASE_OPACITY * _ringOpacityScale * _ringPulseFactor;
    }
  });

  const shieldRingGeo = new T.TorusGeometry(1.0, 0.022, 8, 40);
  shieldRingGeo.rotateX(Math.PI * 0.5);
  shieldRingGeo.scale(2.90, 1.0, 4.14);
  const shieldRingMesh = new T.Mesh(shieldRingGeo, shieldRingMat);
  shieldRingMesh.name = shieldDecalNames[1];
  shieldRingMesh.userData.isDecal = true;
  shieldRingMesh.userData.decalType = 'shield';
  shieldGroup.add(shieldRingMesh);

  // --- 5C. DISCRETE HEXAGON ON/OFF SWITCHING DECAL (`hit_decal`) ---
  // Controls whole-hexagon blinking ON/OFF on the shield + flashes crisp rebooting hexagon borders
  const hitUniforms = {
    uTime: { value: 0.0 },
    uHexMap: { value: texPack.shieldHex },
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

        // Crisp neon cyan-white ignition on whole discrete hexagons snapping back ON!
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

  const hitDecalGeo = new T.SphereGeometry(1.0, 36, 20);
  hitDecalGeo.scale(2.895, 1.068, 4.135);
  const hitDecalMesh = new T.Mesh(hitDecalGeo, hitDecalMat);
  hitDecalMesh.name = hitDecalName;
  hitDecalMesh.userData.isDecal = true;
  hitDecalMesh.userData.decalType = 'shield';
  hitDecalMesh.userData.isHitHexToggleDecal = true;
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

  // --- 5D. SEPARATE 3D CONCENTRIC SHOCKWAVE RIPPLE DECAL (`ripple_decal`) ---
  // Independent 3D vertex-displaced shockwave rings sweeping across the shield hexagons!
  const rippleUniforms = {
    uTime: { value: 0.0 },
    uHexMap: { value: texPack.shieldHex },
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
        vec3 unitPos = normalize(position / vec3(2.92, 1.08, 4.16));
        vUnitPos = unitPos;
        float disp = calcWaveDisp(unitPos, uHitDirA, uWaveProgA)
                   + calcWaveDisp(unitPos, uHitDirB, uWaveProgB) * 0.75;
        vRippleDisp = disp;
        vec3 displaced = position + normal * (disp * 0.105);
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

  const rippleDecalGeo = new T.SphereGeometry(1.0, 44, 26);
  rippleDecalGeo.scale(2.92, 1.08, 4.16);
  const rippleDecalMesh = new T.Mesh(rippleDecalGeo, rippleDecalMat);
  rippleDecalMesh.name = rippleDecalName;
  rippleDecalMesh.userData.isDecal = true;
  rippleDecalMesh.userData.decalType = 'shield';
  rippleDecalMesh.userData.isRippleDecal = true;
  shieldGroup.add(rippleDecalMesh);

  // --- 5E. HEXAGONAL SHIELD DECIMATION DECAL (`decimate_decal`) ---
  // Geodesic Goldberg polyhedron (subdiv=6 -> 362 discrete 3D hexagon tiles covering the entire shield ellipsoid).
  // Turning `decimate_decal` ON suppresses the intact shield shell and shatters it into all its 3D hexagon parts!
  function buildGoldbergHexDecimateGeo(rx, ry, rz, subdiv = 6) {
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
      for (let i = 0; i <= N; i++) {
        const row = [];
        for (let j = 0; j <= N - i; j++) {
          const wA = N - i - j, wB = i, wC = j;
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
          if (i + j + 1 < N) tris.push([grid[i + 1][j], grid[i + 1][j + 1], grid[i][j + 1]]);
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
    return geo;
  }

  const decimateUniforms = {
    uTime: { value: 0.0 },
    uProgress: { value: 0.0 },
    uBreachDir: { value: _decimateBreachDir.clone() },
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

  function syncDecimateSuppression() {
    const hideVal = _decimateDecalVisible ? 1.0 : 0.0;
    shieldBarrierUniforms.uDecimateHide.value = hideVal;
    hitUniforms.uDecimateHide.value = hideVal;
    rippleUniforms.uDecimateHide.value = hideVal;
    shieldRingMat.visible = !_decimateDecalVisible;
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

  const _usePooledDecimateDecal = Boolean(api && api.pooledDecals);
  const decimateDecalGeo = _usePooledDecimateDecal ? new T.BufferGeometry() : buildGoldbergHexDecimateGeo(2.89, 1.07, 4.13, 6);
  const decimateDecalMesh = new T.Mesh(decimateDecalGeo, decimateDecalMat);
  decimateDecalMesh.name = decimateDecalName;
  decimateDecalMesh.visible = false;
  decimateDecalMesh.frustumCulled = false;
  decimateDecalMesh.userData.isDecal = true;
  decimateDecalMesh.userData.decalType = 'shield';
  decimateDecalMesh.userData.isDecimateDecal = true;
  if (!_usePooledDecimateDecal) shieldGroup.add(decimateDecalMesh);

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
        _decimateStart = _lastElapsed;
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

  const shieldDecalMeshes = [shieldDecalMesh, shieldRingMesh, hitDecalMesh, rippleDecalMesh, decimateDecalMesh];

  // ===========================================================================
  // 6. ROBUST RAPIDLY FIRING 28.0-METER LASER WEAPONS SYSTEM (6 DECAL BATTERIES)
  // ===========================================================================
  const cannonConfigs = [
    { id: 'bow_port', decalName: weaponDecalNames[0], x: -0.34, y: 0.04, z: 3.42, barrelLen: 0.72, barrelRad: 0.075, stagger: 0.000, scale: 1.12 },
    { id: 'bow_starboard', decalName: weaponDecalNames[1], x: 0.34, y: 0.04, z: 3.42, barrelLen: 0.72, barrelRad: 0.075, stagger: 0.166, scale: 1.12 },
    { id: 'dorsal_port', decalName: weaponDecalNames[2], x: -0.58, y: 0.54, z: 1.25, barrelLen: 0.92, barrelRad: 0.085, stagger: 0.333, scale: 1.25 },
    { id: 'dorsal_starboard', decalName: weaponDecalNames[3], x: 0.58, y: 0.54, z: 1.25, barrelLen: 0.92, barrelRad: 0.085, stagger: 0.500, scale: 1.25 },
    { id: 'wing_port', decalName: weaponDecalNames[4], x: -2.34, y: 0.04, z: -0.26, barrelLen: 0.76, barrelRad: 0.068, stagger: 0.666, scale: 0.96 },
    { id: 'wing_starboard', decalName: weaponDecalNames[5], x: 2.34, y: 0.04, z: -0.26, barrelLen: 0.76, barrelRad: 0.068, stagger: 0.833, scale: 0.96 }
  ];

  // Shared geometries for zero-allocation WebXR rapid-fire bolts, 28m beam guide, flares & rings
  const sharedGuideGeo = new T.CylinderGeometry(0.036, 0.056, LASER_RANGE, 8, 1, true);
  sharedGuideGeo.rotateX(Math.PI * 0.5);
  sharedGuideGeo.translate(0, 0, LASER_RANGE * 0.5);

  const sharedCoreBeamGeo = new T.CylinderGeometry(0.016, 0.022, LASER_RANGE, 6, 1, true);
  sharedCoreBeamGeo.rotateX(Math.PI * 0.5);
  sharedCoreBeamGeo.translate(0, 0, LASER_RANGE * 0.5);

  const sharedBoltOuterGeo = new T.CylinderGeometry(0.068, 0.095, 2.85, 8, 1, false);
  sharedBoltOuterGeo.rotateX(Math.PI * 0.5);

  const sharedBoltCoreGeo = new T.CylinderGeometry(0.028, 0.038, 2.55, 6, 1, false);
  sharedBoltCoreGeo.rotateX(Math.PI * 0.5);

  const sharedFlarePlaneGeo = new T.PlaneGeometry(1.05, 1.05);
  const sharedRingGeo = new T.TorusGeometry(0.24, 0.026, 6, 18);
  const sharedImpactOrbGeo = new T.SphereGeometry(0.32, 10, 8);
  const sharedDecalAnchorGeo = new T.PlaneGeometry(0.001, 0.001);

  const weaponSystems = [];
  let _lastElapsed = 0.0;

  // Dynamic point light near forward weapons for crisp red/cyan muzzle illumination on the hull
  const weaponMuzzleLight = new T.PointLight(0xff2d6a, 0.0, 12.0, 1.6);
  weaponMuzzleLight.position.set(0, 0.75, 3.85);
  bodyGroup.add(weaponMuzzleLight);

  function createLaserCannonBattery(cfg, idx) {
    const mountGroup = new T.Group();
    mountGroup.name = `LaserBattery_${cfg.id}`;
    mountGroup.position.set(cfg.x, cfg.y, cfg.z);
    bodyGroup.add(mountGroup);

    // Physical turret housing & recoiling twin-ribbed laser barrel (sits behind muzzle z = 0)
    const turretBase = new T.Mesh(
      new T.BoxGeometry(cfg.barrelRad * 4.2, cfg.barrelRad * 2.8, cfg.barrelLen * 0.75),
      gunmetalFrameMat
    );
    turretBase.position.set(0, 0, -cfg.barrelLen * 0.78);
    mountGroup.add(turretBase);

    const turretCap = new T.Mesh(
      new T.BoxGeometry(cfg.barrelRad * 3.2, cfg.barrelRad * 1.1, cfg.barrelLen * 0.62),
      rubyAccentMat
    );
    turretCap.position.set(0, cfg.barrelRad * 1.4, -cfg.barrelLen * 0.78);
    mountGroup.add(turretCap);

    const barrelPivot = new T.Group();
    barrelPivot.name = `LaserBarrel_${cfg.id}`;
    mountGroup.add(barrelPivot);

    const barrelGeo = new T.CylinderGeometry(cfg.barrelRad * 0.78, cfg.barrelRad * 1.05, cfg.barrelLen, 10);
    barrelGeo.rotateX(Math.PI * 0.5);
    const barrelMesh = new T.Mesh(barrelGeo, silverTrimMat);
    barrelMesh.position.set(0, 0, -cfg.barrelLen * 0.5);
    barrelPivot.add(barrelMesh);

    const muzzleGlowMat = new T.MeshStandardMaterial({
      color: 0xff5a8a,
      emissive: 0xff1e56,
      emissiveIntensity: 1.8,
      roughness: 0.2,
      metalness: 0.1
    });
    const muzzleCollar = new T.Mesh(new T.TorusGeometry(cfg.barrelRad * 0.96, 0.022, 8, 14), muzzleGlowMat);
    muzzleCollar.position.set(0, 0, -0.02);
    barrelPivot.add(muzzleCollar);

    // --- Decal Control Anchor Mesh (discovered automatically by meshy_test_0/index.html) ---
    const decalControlMat = new T.MeshBasicMaterial({
      color: 0xff2b68,
      transparent: true,
      opacity: 1.0,
      depthWrite: false,
      side: T.DoubleSide
    });
    const decalMesh = new T.Mesh(sharedDecalAnchorGeo, decalControlMat);
    decalMesh.name = cfg.decalName;
    decalMesh.userData.isDecal = true;
    decalMesh.userData.decalType = 'burn';
    decalMesh.userData.cannonId = cfg.id;
    decalMesh.userData.laserRange = LASER_RANGE;
    mountGroup.add(decalMesh);

    // --- 28.0-Meter Laser FX Assembly (strictly driven by decalMesh visibility & opacity) ---
    // Start collapsed (0.0001) at mount time so meshy_test_0/index.html centers & frames the 7.00m flagship
    // cleanly at origin (0,0,0); expands immediately to full 28.0m on first update() or decal sync!
    const fxGroup = new T.Group();
    fxGroup.name = `Laser28m_FX_${cfg.id}`;
    fxGroup.visible = false;
    fxGroup.scale.setScalar(0.0001);
    mountGroup.add(fxGroup);

    // 1. Continuous 28.0m GLSL Rapid-Pulse Guide Beam (0.0m -> 28.0m along +Z)
    const beamUniforms = {
      uTime: { value: 0.0 },
      uIntensity: { value: 1.0 },
      uPhase: { value: cfg.stagger * Math.PI * 2 }
    };
    const beamShaderMat = new T.ShaderMaterial({
      uniforms: beamUniforms,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      side: T.DoubleSide,
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uIntensity;
        uniform float uPhase;
        varying vec2 vUv;
        void main() {
          // vUv.y travels 0 -> 1 along the full 28.0m cylinder length
          float pulseA = 0.5 + 0.5 * sin(vUv.y * 34.0 - uTime * 42.0 + uPhase);
          float pulseB = 0.5 + 0.5 * sin(vUv.y * 72.0 - uTime * 78.0 - uPhase * 1.7);
          float env = smoothstep(0.0, 0.02, vUv.y) * (1.0 - smoothstep(0.96, 1.0, vUv.y));
          vec3 crimson = vec3(1.0, 0.14, 0.42);
          vec3 cyanEdge = vec3(0.0, 0.94, 1.0);
          vec3 hotCore = vec3(1.0, 0.92, 0.96);
          vec3 col = mix(crimson, cyanEdge, 0.25 * pulseB);
          col = mix(col, hotCore, 0.45 * pow(pulseA, 3.0));
          float alpha = (0.28 + 0.48 * pulseA * (0.65 + 0.35 * pulseB)) * env * uIntensity;
          gl_FragColor = vec4(col, alpha);
        }
      `
    });
    const guideBeam = new T.Mesh(sharedGuideGeo, beamShaderMat);
    fxGroup.add(guideBeam);

    const coreBeamMat = new T.MeshBasicMaterial({
      color: 0xffeef4,
      transparent: true,
      opacity: 0.55,
      blending: T.AdditiveBlending,
      depthWrite: false
    });
    const coreBeam = new T.Mesh(sharedCoreBeamGeo, coreBeamMat);
    fxGroup.add(coreBeam);

    // 2. Rapid-Fire Staggered Laser Bolts (5 bolts zipping 0m -> 28.0m)
    const boltOuterMat = new T.MeshBasicMaterial({
      color: 0xff1e5c,
      transparent: true,
      opacity: 0.92,
      blending: T.AdditiveBlending,
      depthWrite: false
    });
    const boltCoreMat = new T.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.98,
      blending: T.AdditiveBlending,
      depthWrite: false
    });
    const boltAuraMat = new T.MeshBasicMaterial({
      color: 0x00f4ff,
      transparent: true,
      opacity: 0.46,
      blending: T.AdditiveBlending,
      depthWrite: false
    });

    const bolts = [];
    for (let b = 0; b < BOLTS_PER_CANNON; b++) {
      const boltGrp = new T.Group();
      const outer = new T.Mesh(sharedBoltOuterGeo, boltOuterMat);
      const core = new T.Mesh(sharedBoltCoreGeo, boltCoreMat);
      const aura = new T.Mesh(sharedBoltOuterGeo, boltAuraMat);
      aura.scale.set(1.55, 1.55, 1.06);
      boltGrp.add(outer, core, aura);
      fxGroup.add(boltGrp);
      bolts.push({
        group: boltGrp,
        phaseOffset: b / BOLTS_PER_CANNON
      });
    }

    // 3. Muzzle Star-Burst Flare & Expanding Recoil Shockwave Ring at z = 0.0m
    const muzzleFlareMat = new T.MeshBasicMaterial({
      color: 0xff4080,
      map: texPack.flareTex,
      transparent: true,
      opacity: 0.95,
      blending: T.AdditiveBlending,
      depthWrite: false,
      side: T.DoubleSide
    });
    const muzzleFlare = new T.Group();
    const mfA = new T.Mesh(sharedFlarePlaneGeo, muzzleFlareMat);
    const mfB = new T.Mesh(sharedFlarePlaneGeo, muzzleFlareMat);
    mfB.rotation.y = Math.PI * 0.5;
    muzzleFlare.add(mfA, mfB);
    muzzleFlare.position.set(0, 0, 0.06);
    fxGroup.add(muzzleFlare);

    const launchRingMat = new T.MeshBasicMaterial({
      color: 0x00f5ff,
      transparent: true,
      opacity: 0.85,
      blending: T.AdditiveBlending,
      depthWrite: false
    });
    const launchRing = new T.Mesh(sharedRingGeo, launchRingMat);
    launchRing.position.set(0, 0, 0.08);
    fxGroup.add(launchRing);

    // 4. Exact 28.0m Terminal Impact Burn Flash & Shockwave Ring
    const impactGroup = new T.Group();
    impactGroup.position.set(0, 0, LASER_RANGE);
    fxGroup.add(impactGroup);

    const impactOrbMat = new T.MeshBasicMaterial({
      color: 0xfff0f5,
      transparent: true,
      opacity: 0.9,
      blending: T.AdditiveBlending,
      depthWrite: false
    });
    const impactOrb = new T.Mesh(sharedImpactOrbGeo, impactOrbMat);
    const impactFlareMat = new T.MeshBasicMaterial({
      color: 0xff2868,
      map: texPack.flareTex,
      transparent: true,
      opacity: 0.92,
      blending: T.AdditiveBlending,
      depthWrite: false,
      side: T.DoubleSide
    });
    const impactFlareA = new T.Mesh(sharedFlarePlaneGeo, impactFlareMat);
    const impactFlareB = new T.Mesh(sharedFlarePlaneGeo, impactFlareMat);
    impactFlareB.rotation.x = Math.PI * 0.5;
    impactFlareA.scale.setScalar(1.65);
    impactFlareB.scale.setScalar(1.65);

    const impactRingMat = new T.MeshBasicMaterial({
      color: 0x00eeff,
      transparent: true,
      opacity: 0.88,
      blending: T.AdditiveBlending,
      depthWrite: false
    });
    const impactRing = new T.Mesh(sharedRingGeo, impactRingMat);
    impactGroup.add(impactOrb, impactFlareA, impactFlareB, impactRing);

    // 5. Ionization Laser Sparks along the 28.0m firing lane
    const spGeo = new T.BufferGeometry();
    const spPos = new Float32Array(SPARKS_PER_CANNON * 3);
    const spRand = createSeededRandom(7700 + idx * 997);
    const spSeeds = [];
    for (let s = 0; s < SPARKS_PER_CANNON; s++) {
      spSeeds.push({
        u: spRand(),
        speed: 1.6 + spRand() * 1.4,
        rad: 0.08 + spRand() * 0.24,
        ang: spRand() * Math.PI * 2
      });
    }
    spGeo.setAttribute('position', new T.BufferAttribute(spPos, 3));
    const spMat = new T.PointsMaterial({
      color: idx % 2 === 0 ? 0xff4f8b : 0x36f7ff,
      size: 0.13,
      transparent: true,
      opacity: 0.85,
      blending: T.AdditiveBlending,
      depthWrite: false
    });
    const spPoints = new T.Points(spGeo, spMat);
    fxGroup.add(spPoints);

    const sys = {
      index: idx,
      cfg,
      decalName: cfg.decalName,
      decalMesh,
      decalControlMat,
      barrelPivot,
      muzzleGlowMat,
      fxGroup,
      beamUniforms,
      coreBeamMat,
      boltOuterMat,
      boltCoreMat,
      boltAuraMat,
      bolts,
      muzzleFlare,
      muzzleFlareMat,
      launchRing,
      launchRingMat,
      impactGroup,
      impactOrb,
      impactOrbMat,
      impactFlareMat,
      impactRing,
      impactRingMat,
      spPosAttr: spGeo.attributes.position,
      spPosArr: spPos,
      spSeeds,
      spMat,
      visible: true,
      opacity: 1.0,
      lastMuzzlePulse: 0.0
    };

    // Property hooks on decalMesh.visible and decalControlMat.opacity so
    // meshy_test_0/index.html Decals Tab & window.toggleDecalMesh respond IMMEDIATELY even while paused
    const origVisDesc = Object.getOwnPropertyDescriptor(T.Object3D.prototype, 'visible');
    Object.defineProperty(decalMesh, 'visible', {
      configurable: true,
      enumerable: true,
      get() { return sys.visible; },
      set(val) {
        sys.visible = Boolean(val);
        if (origVisDesc && origVisDesc.set) origVisDesc.set.call(this, sys.visible);
        syncCannonWeaponState(sys, _lastElapsed);
      }
    });

    Object.defineProperty(decalControlMat, 'opacity', {
      configurable: true,
      enumerable: true,
      get() { return sys.opacity; },
      set(val) {
        sys.opacity = Math.max(0, Math.min(1, Number.isFinite(val) ? val : 1.0));
        syncCannonWeaponState(sys, _lastElapsed);
      }
    });

    weaponSystems.push(sys);
  }

  function layoutRapidFireSalvo(sys, elapsed, fireLevel) {
    const cycleT = ((elapsed % duration) + duration) % duration;
    const baseSubPhase = (cycleT / duration) * BURSTS_PER_LOOP;
    const s = sys.cfg.scale;

    sys.fxGroup.scale.set(1, 1, 1);
    sys.beamUniforms.uTime.value = elapsed;
    sys.beamUniforms.uIntensity.value = fireLevel;
    sys.coreBeamMat.opacity = 0.58 * fireLevel;
    sys.boltOuterMat.opacity = 0.94 * fireLevel;
    sys.boltCoreMat.opacity = 0.99 * fireLevel;
    sys.boltAuraMat.opacity = 0.48 * fireLevel;

    let peakMuzzle = 0.0;
    let bestMuzzleU = 1.0;
    let peakImpact = 0.0;
    let bestImpactP = 0.0;

    const FLIGHT_FRAC = 0.88;
    const HALF_BOLT = 1.425;

    for (let b = 0; b < BOLTS_PER_CANNON; b++) {
      const bolt = sys.bolts[b];
      const u = (baseSubPhase + bolt.phaseOffset + sys.cfg.stagger) % 1.0;

      if (u < FLIGHT_FRAC) {
        const f = u / FLIGHT_FRAC;
        // High-velocity laser bolt traveling 0.0m -> exact 28.0m along +Z
        const tipZ = f * LASER_RANGE;
        const tailZ = Math.max(0.0, tipZ - HALF_BOLT * 2.0);
        const segLen = Math.max(0.08, tipZ - tailZ);
        const midZ = (tipZ + tailZ) * 0.5;

        bolt.group.visible = true;
        bolt.group.position.set(0, 0, midZ);
        const radPulse = s * (0.92 + 0.16 * Math.sin(elapsed * 55.0 + b * 1.9));
        bolt.group.scale.set(radPulse, radPulse, segLen / (HALF_BOLT * 2.0));

        if (u < 0.14) {
          const mp = Math.sin((u / 0.14) * Math.PI);
          if (mp > peakMuzzle) {
            peakMuzzle = mp;
            bestMuzzleU = u / 0.14;
          }
        }
      } else {
        // Exact 28.0m terminal laser impact flash window
        bolt.group.visible = false;
        const ip = (u - FLIGHT_FRAC) / (1.0 - FLIGHT_FRAC);
        const pulse = Math.sin(ip * Math.PI);
        if (pulse > peakImpact) {
          peakImpact = pulse;
          bestImpactP = ip;
        }
      }
    }

    sys.lastMuzzlePulse = peakMuzzle * fireLevel;

    // Muzzle flash star-burst & expanding cyan shockwave ring at z = 0
    const mAct = peakMuzzle * fireLevel;
    sys.muzzleFlare.visible = mAct > 0.01;
    sys.muzzleFlare.rotation.z = elapsed * 14.0 + sys.index;
    sys.muzzleFlare.scale.setScalar(s * (0.45 + 0.95 * peakMuzzle));
    sys.muzzleFlareMat.opacity = mAct * 0.98;

    sys.launchRing.visible = mAct > 0.01;
    sys.launchRing.position.z = 0.06 + bestMuzzleU * 1.55;
    sys.launchRing.scale.setScalar(s * (0.45 + bestMuzzleU * 1.75));
    sys.launchRingMat.opacity = (1.0 - bestMuzzleU) * 0.86 * fireLevel;

    // Exact 28.0m Terminal Laser Burn Detonation FX
    const iAct = peakImpact * fireLevel;
    sys.impactGroup.visible = iAct > 0.01;
    if (sys.impactGroup.visible) {
      sys.impactOrb.scale.setScalar(s * (0.55 + bestImpactP * 1.55));
      sys.impactOrbMat.opacity = (1.0 - bestImpactP) * 0.88 * fireLevel;
      sys.impactRing.scale.setScalar(s * (0.65 + bestImpactP * 3.4));
      sys.impactRingMat.opacity = (1.0 - bestImpactP) * 0.92 * fireLevel;
      sys.impactFlareMat.opacity = iAct * 0.96;
      sys.impactGroup.rotation.z = elapsed * 9.0 + sys.index;
    }

    // Streaming Ionization Sparks across full 28.0m firing lane
    sys.spMat.opacity = 0.85 * fireLevel;
    for (let i = 0; i < SPARKS_PER_CANNON; i++) {
      const sd = sys.spSeeds[i];
      const f = (sd.u + elapsed * sd.speed * 0.45) % 1.0;
      const z = f * LASER_RANGE;
      const a = sd.ang + elapsed * 5.0;
      const r = sd.rad * (0.55 + 0.9 * Math.sin(f * Math.PI));
      const p3 = i * 3;
      sys.spPosArr[p3] = Math.cos(a) * r;
      sys.spPosArr[p3 + 1] = Math.sin(a) * r;
      sys.spPosArr[p3 + 2] = z;
    }
    sys.spPosAttr.needsUpdate = true;

    // Rapid physical barrel recoil kickback & glowing muzzle collar surge
    sys.barrelPivot.position.z = -peakMuzzle * 0.14 * fireLevel;
    sys.muzzleGlowMat.emissiveIntensity = 1.65 + (1.2 + 2.8 * peakMuzzle) * fireLevel;
  }

  function refreshMuzzleLight() {
    let peak = 0.0;
    let activeCount = 0;
    for (let i = 0; i < weaponSystems.length; i++) {
      const w = weaponSystems[i];
      if (w.visible && w.opacity > 0.005) {
        activeCount++;
        if (w.lastMuzzlePulse > peak) peak = w.lastMuzzlePulse;
      }
    }
    weaponMuzzleLight.intensity = activeCount > 0 ? (0.8 + activeCount * 0.25 + peak * 4.2) : 0.0;
  }

  function syncCannonWeaponState(sys, elapsed) {
    const active = Boolean(sys.visible) && sys.opacity > 0.005;
    if (active) {
      sys.fxGroup.visible = true;
      layoutRapidFireSalvo(sys, elapsed, sys.opacity);
    } else {
      sys.fxGroup.visible = false;
      sys.fxGroup.scale.setScalar(0.0001);
      sys.lastMuzzlePulse = 0.0;
      sys.beamUniforms.uIntensity.value = 0.0;
      sys.barrelPivot.position.z = 0.0;
      sys.muzzleGlowMat.emissiveIntensity = 1.1;
    }
    refreshMuzzleLight();
    rootGroup.userData.lasersFiring = weaponSystems.some((w) => w.visible && w.opacity > 0.005);
  }

  for (let i = 0; i < CANNON_COUNT; i++) {
    createLaserCannonBattery(cannonConfigs[i], i);
  }

  // ===========================================================================
  // 7. SEAMLESS 6.0s COMBAT ANIMATION LOOP
  // ===========================================================================
  const wakePosAttr = wakeGeo.attributes.position;
  const wakePosArr = wakePosAttr.array;

  function update(dt, elapsed = 0) {
    _lastElapsed = elapsed;
    const cycleT = ((elapsed % duration) + duration) % duration;
    const normT = cycleT / duration;
    const phase = cycleT * OMEGA;
    const phase2 = phase * 2.0;

    let activeLoad = 0.0;
    for (let i = 0; i < weaponSystems.length; i++) {
      const w = weaponSystems[i];
      if (w.visible && w.opacity > 0.005) activeLoad += w.opacity / CANNON_COUNT;
    }

    // 1. Flagship Zero-G Hover, Subtle Heavy Banking & Rapid-Fire Recoil Micro-Vibration
    const hoverY = Math.sin(phase) * 0.065;
    const recoilZ = -activeLoad * 0.028 + Math.sin(phase * 18.0) * activeLoad * 0.005;
    bodyGroup.position.set(0, BASE_CENTER_Y + hoverY, recoilZ);
    bodyGroup.rotation.y = Math.sin(phase) * 0.018;
    bodyGroup.rotation.z = Math.sin(phase2) * 0.022;
    bodyGroup.rotation.x = Math.sin(phase) * 0.012 - activeLoad * 0.006;

    // 2. Pulsing 5-Nozzle Cyan Plasma Engines & Dorsal Shield Cores
    engineUniforms.uTime.value = elapsed;
    engineUniforms.uWeaponLoad.value = activeLoad;
    cyanGlowMat.emissiveIntensity = 1.75 + 0.35 * Math.sin(phase * 4.0) + activeLoad * 0.25;

    for (let i = 0; i < enginePlumes.length; i++) {
      const ep = enginePlumes[i];
      const lenPulse = 0.88 + 0.22 * Math.sin(phase * 6.0 + ep.phase) + activeLoad * 0.18;
      ep.mesh.scale.set(1.0, 1.0, lenPulse);
    }
    enginePlumeMat.opacity = 0.48 + 0.14 * Math.sin(phase * 5.0) + activeLoad * 0.14;

    // 3. Cyan Engine Ion-Wake Particles behind the 5 rear nozzles (-Z)
    for (let i = 0; i < wakeCount; i++) {
      const s = wakeSeeds[i];
      const ep = enginePods[s.engIdx];
      const f = (s.u + normT * s.speed) % 1.0;
      const a = s.ang + phase * 2.0;
      const r = s.rad * (0.45 + 0.75 * f);
      const p3 = i * 3;
      wakePosArr[p3] = ep.x + Math.cos(a) * r;
      wakePosArr[p3 + 1] = ep.y + Math.sin(a) * r;
      wakePosArr[p3 + 2] = ep.z - 0.08 - f * 1.45;
    }
    wakePosAttr.needsUpdate = true;

    // 4. Quantum Energy Shield Decals + Separate `hit_decal` (Hex ON/OFF) & `ripple_decal` (3D Ripple Wave)
    const hexOffX = (elapsed * 0.06) % 1.0;
    const hexOffY = (elapsed * 0.035) % 1.0;
    if (texPack.shieldHex) {
      texPack.shieldHex.offset.x = hexOffX;
      texPack.shieldHex.offset.y = hexOffY;
    }

    // Shared impact wave clock feeding both `hit_decal` (hex toggle) and `ripple_decal` (3D ripple)
    let dirA, progA;
    const manualAge = elapsed - _manualHitStart;
    if (manualAge >= 0.0 && manualAge < 2.0) {
      dirA = _manualHitDir;
      progA = manualAge / 2.0;
    } else {
      const hitSlotA = Math.floor(cycleT / 2.0) % hitCycleDirections.length;
      dirA = hitCycleDirections[hitSlotA];
      progA = (cycleT % 2.0) / 2.0;
    }
    const cycleB = (cycleT + 1.0) % duration;
    const hitSlotB = (Math.floor(cycleB / 2.0) + 1) % hitCycleDirections.length;
    const dirB = hitCycleDirections[hitSlotB];
    const progB = (cycleB % 2.0) / 2.0;

    // Sync base shield barrier (and its discrete hex ON/OFF toggle driven strictly by hit_decal!)
    shieldBarrierUniforms.uTime.value = elapsed;
    shieldBarrierUniforms.uHexOffset.value.set(hexOffX, hexOffY);
    shieldBarrierUniforms.uHitDirA.value.copy(dirA);
    shieldBarrierUniforms.uWaveProgA.value = progA;
    shieldBarrierUniforms.uHitDirB.value.copy(dirB);
    shieldBarrierUniforms.uWaveProgB.value = progB;
    syncHitToggleStrength();
    if (shieldDecalMesh.visible) {
      _shieldPulseFactor = 0.88 + 0.14 * Math.sin(phase * 3.0);
      _rawShieldMatOpacity = SHIELD_BASE_OPACITY * _shieldOpacityScale * _shieldPulseFactor;
      shieldBarrierUniforms.uOpacity.value = _rawShieldMatOpacity;
    }
    if (shieldRingMesh.visible) {
      _ringPulseFactor = 0.78 + 0.22 * Math.sin(phase * 4.0);
      _rawRingMatOpacity = RING_BASE_OPACITY * _ringOpacityScale * _ringPulseFactor;
    }
    if (hitDecalMesh.visible) {
      hitUniforms.uTime.value = elapsed;
      hitUniforms.uHexOffset.value.set(hexOffX, hexOffY);
      hitUniforms.uHitDirA.value.copy(dirA);
      hitUniforms.uWaveProgA.value = progA;
      hitUniforms.uHitDirB.value.copy(dirB);
      hitUniforms.uWaveProgB.value = progB;
      hitUniforms.uOpacity.value = _rawHitMatOpacity;
    }
    if (rippleDecalMesh.visible) {
      rippleUniforms.uTime.value = elapsed;
      rippleUniforms.uHexOffset.value.set(hexOffX, hexOffY);
      rippleUniforms.uHitDirA.value.copy(dirA);
      rippleUniforms.uWaveProgA.value = progA;
      rippleUniforms.uHitDirB.value.copy(dirB);
      rippleUniforms.uWaveProgB.value = progB;
      rippleUniforms.uOpacity.value = _rawRippleMatOpacity;
    }
    if (decimateDecalMesh.visible) {
      const decAge = Math.max(0.0, elapsed - _decimateStart);
      decimateUniforms.uTime.value = elapsed;
      decimateUniforms.uOpacity.value = _rawDecimateMatOpacity;
      if (_decimateLoop) {
        const cycle = decAge % DECIMATE_LOOP_DURATION;
        const slot = Math.floor(decAge / DECIMATE_LOOP_DURATION) % hitCycleDirections.length;
        decimateUniforms.uBreachDir.value.copy(hitCycleDirections[slot]);
        decimateUniforms.uProgress.value = Math.min(1.0, cycle / DECIMATE_ONESHOT_DURATION);
      } else {
        const prog = Math.min(1.0, decAge / DECIMATE_ONESHOT_DURATION);
        decimateUniforms.uProgress.value = prog;
        if (decAge >= DECIMATE_ONESHOT_DURATION) {
          decimateDecalMesh.visible = false;
        }
      }
    }

    // 5. Update all 6 Rapid-Fire 28.0m Laser Weapon Batteries
    for (let i = 0; i < weaponSystems.length; i++) {
      syncCannonWeaponState(weaponSystems[i], elapsed);
    }

    destructCtrl.update(elapsed);
    rootGroup.userData.cycleProgress = normT;
  }

  function reset() {
    bodyGroup.position.set(0, BASE_CENTER_Y, 0);
    bodyGroup.rotation.set(0, 0, 0);
    update(0, 0);
  }

  // ===========================================================================
  // 8. PROGRAMMATIC DECAL & WEAPONS CONTROLLER API (decal skill compliant)
  // ===========================================================================
  function setWeaponsEnabled(enabled) {
    const val = Boolean(enabled);
    for (let i = 0; i < weaponSystems.length; i++) {
      weaponSystems[i].decalMesh.visible = val;
    }
  }

  function setCannonEnabled(indexOrName, enabled) {
    const val = Boolean(enabled);
    if (typeof indexOrName === 'number' && weaponSystems[indexOrName]) {
      weaponSystems[indexOrName].decalMesh.visible = val;
      return true;
    }
    const key = String(indexOrName || '').toLowerCase();
    const match = weaponSystems.find(
      (w) => w.decalName.toLowerCase() === key || w.cfg.id.toLowerCase() === key
    );
    if (match) {
      match.decalMesh.visible = val;
      return true;
    }
    return false;
  }

  function setShieldEnabled(enabled) {
    const val = Boolean(enabled);
    shieldDecalMesh.visible = val;
    shieldRingMesh.visible = val;
    hitDecalMesh.visible = val;
    rippleDecalMesh.visible = val;
    decimateDecalMesh.visible = false;
  }

  function setHitDecalEnabled(enabled) {
    hitDecalMesh.visible = Boolean(enabled);
  }

  function setRippleDecalEnabled(enabled) {
    rippleDecalMesh.visible = Boolean(enabled);
  }

  function setDecimateDecalEnabled(enabled) {
    decimateDecalMesh.visible = Boolean(enabled);
  }

  function triggerShieldDecimation(directionVec = null, options = {}) {
    if (_usePooledDecimateDecal) {
      const sp = (typeof window !== 'undefined' && window.stageObjectPool) ? window.stageObjectPool : null;
      if (sp && typeof sp.spawnDecimateDecal === 'function') {
        const host = (rootGroup.parent && rootGroup.parent.userData && rootGroup.parent.userData.isEnemyGraphic) ? rootGroup.parent : rootGroup;
        sp.spawnDecimateDecal(host, directionVec, options);
        return;
      }
    }
    if (directionVec && typeof directionVec.x === 'number') {
      _decimateBreachDir.set(directionVec.x, directionVec.y || 0, directionVec.z || 1);
      if (_decimateBreachDir.lengthSq() < 0.0001) _decimateBreachDir.set(0.32, 0.28, 0.90);
      _decimateBreachDir.normalize();
    } else {
      _decimateBreachDir.set(0.32, 0.28, 0.90).normalize();
    }
    _decimateStart = _lastElapsed;
    _decimateLoop = Boolean(options && options.loop);
    decimateUniforms.uBreachDir.value.copy(_decimateBreachDir);
    decimateUniforms.uProgress.value = 0.0;
    _decimateTriggeredInternally = true;
    decimateDecalMesh.visible = true;
    _decimateTriggeredInternally = false;
  }

  function triggerShieldHit(directionVec) {
    if (directionVec && typeof directionVec.x === 'number') {
      _manualHitDir.set(directionVec.x, directionVec.y || 0, directionVec.z || 1).normalize();
    } else {
      _manualHitDir.set(0.25, 0.35, 0.90).normalize();
    }
    _manualHitStart = _lastElapsed;
    hitDecalMesh.visible = true;
    rippleDecalMesh.visible = true;
    shieldBarrierUniforms.uHitDirA.value.copy(_manualHitDir);
    shieldBarrierUniforms.uWaveProgA.value = 0.04;
    hitUniforms.uHitDirA.value.copy(_manualHitDir);
    hitUniforms.uWaveProgA.value = 0.04;
    rippleUniforms.uHitDirA.value.copy(_manualHitDir);
    rippleUniforms.uWaveProgA.value = 0.04;
  }

  function setDecalOpacity(opacity) {
    const clamped = Math.max(0, Math.min(1, Number.isFinite(opacity) ? opacity : 1.0));
    for (let i = 0; i < weaponSystems.length; i++) {
      weaponSystems[i].decalControlMat.opacity = clamped;
    }
    shieldShellMat.opacity = clamped;
    shieldRingMat.opacity = clamped;
    hitDecalMat.opacity = clamped;
    rippleDecalMat.opacity = clamped;
    decimateDecalMat.opacity = clamped;
    destructCtrl.setOpacity(clamped);
  }

  function getDecalState() {
    const list = weaponSystems.map((w) => ({
      index: w.index,
      id: w.cfg.id,
      decalName: w.decalName,
      category: 'burn',
      visible: w.visible,
      opacity: w.opacity,
      laserRange: LASER_RANGE
    }));
    list.push(
      {
        index: weaponSystems.length,
        id: 'quantum_shield_barrier',
        decalName: shieldDecalNames[0],
        category: 'shield',
        visible: shieldDecalMesh.visible,
        opacity: _shieldOpacityScale
      },
      {
        index: weaponSystems.length + 1,
        id: 'quantum_shield_ring',
        decalName: shieldDecalNames[1],
        category: 'shield',
        visible: shieldRingMesh.visible,
        opacity: _ringOpacityScale
      },
      {
        index: weaponSystems.length + 2,
        id: 'hit_decal',
        decalName: hitDecalName,
        category: 'shield',
        visible: hitDecalMesh.visible,
        opacity: _hitOpacityScale
      },
      {
        index: weaponSystems.length + 3,
        id: 'ripple_decal',
        decalName: rippleDecalName,
        category: 'shield',
        visible: rippleDecalMesh.visible,
        opacity: _rippleOpacityScale
      },
      {
        index: weaponSystems.length + 4,
        id: 'decimate_decal',
        decalName: decimateDecalName,
        category: 'shield',
        visible: decimateDecalMesh.visible,
        opacity: _decimateOpacityScale
      }
    );
    return list;
  }

  const decalController = {
    setVisible(name, visible) {
      const mesh = rootGroup.getObjectByName(name);
      if (mesh) {
        mesh.visible = Boolean(visible);
        return true;
      }
      return false;
    },
    toggle(name) {
      const mesh = rootGroup.getObjectByName(name);
      if (mesh) {
        mesh.visible = !mesh.visible;
        return mesh.visible;
      }
      return false;
    },
    setGroupVisible(prefixOrType, visible) {
      const val = Boolean(visible);
      rootGroup.traverse((obj) => {
        if (obj.isMesh && (obj.name.startsWith(prefixOrType) || obj.userData.decalType === prefixOrType)) {
          if (obj.name === decimateDecalName && val) {
            obj.visible = false;
            return;
          }
          obj.visible = val;
        }
      });
    },
    setAllVisible(visible) {
      const val = Boolean(visible);
      setWeaponsEnabled(val);
      setShieldEnabled(val);
      if (!val) destructCtrl.setEnabled(false);
    },
    setOpacity(opacity) {
      setDecalOpacity(opacity);
    },
    list() {
      return [...allDecalNames];
    }
  };

  function dispose() {
    trackedTextures.forEach((tex) => {
      if (tex && tex.userData && tex.userData._isSharedAsset) return;
      try { tex.dispose(); } catch (_) {}
    });
    const disposedGeos = new Set();
    const disposedMats = new Set();
    rootGroup.traverse((child) => {
      if (child.geometry && !disposedGeos.has(child.geometry)) {
        disposedGeos.add(child.geometry);
        try { child.geometry.dispose(); } catch (_) {}
      }
      if (child.material) {
        const mats = Array.isArray(child.material) ? child.material : [child.material];
        mats.forEach((m) => {
          if (m && !disposedMats.has(m)) {
            disposedMats.add(m);
            try { m.dispose(); } catch (_) {}
          }
        });
      }
    });
  }

  // Note: Do not expand 28.0m laser FX before returning so viewer bounding-box auto-centering
  // frames the flagship cleanly at (0,0,0). First update() tick activates all 6 x 28.0m lasers.

  rootGroup.userData.decals = {
    laserBurns: weaponSystems.map((w) => w.decalMesh),
    shields: [...shieldDecalMeshes],
    shield: shieldDecalMesh,
    shieldRing: shieldRingMesh,
    hitDecal: hitDecalMesh,
    rippleDecal: rippleDecalMesh,
    decimateDecal: decimateDecalMesh,
    destructDecal: destructCtrl.mesh,
    all: [...weaponSystems.map((w) => w.decalMesh), ...shieldDecalMeshes, destructCtrl.mesh].filter(Boolean)
  };
  rootGroup.userData.decalController = decalController;
  rootGroup.userData.dreadnoughtRippleHit0 = {
    metadata,
    weaponDecalNames: [...weaponDecalNames],
    shieldDecalNames: [...shieldDecalNames],
    shieldDecalName,
    hitDecalName,
    rippleDecalName,
    decimateDecalName,
    allDecalNames: [...allDecalNames],
    decalController,
    update,
    reset,
    dispose,
    setWeaponsEnabled,
    setCannonEnabled,
    setShieldEnabled,
    setHitDecalEnabled,
    setRippleDecalEnabled,
    setDecimateDecalEnabled,
    setDestructDecalEnabled,
    triggerShieldHit,
    triggerShieldDecimation,
    triggerModelDestruct,
    destructDecalName,
    setDecalOpacity,
    getDecalState,
    laserRange: LASER_RANGE,
    dimensions: { width: TARGET_WIDTH, height: TARGET_HEIGHT, depth: TARGET_LENGTH }
  };

  return {
    object: rootGroup,
    duration,
    preserveScale,
    metadata,
    hitDecalName,
    rippleDecalName,
    decimateDecalName,
    decalController,
    update,
    reset,
    dispose,
    setWeaponsEnabled,
    setCannonEnabled,
    setShieldEnabled,
    setHitDecalEnabled,
    setRippleDecalEnabled,
    setDecimateDecalEnabled,
    setDestructDecalEnabled,
    triggerShieldHit,
    triggerShieldDecimation,
    triggerModelDestruct,
    destructDecalName,
    setDecalOpacity,
    getDecalState
  };
}

export default function createProcedural(api = {}) {
  return createQuantumOmegaDreadnought(api);
}

// =============================================================================
// POOLED ENEMY MESH FACTORY (Stage 4: Quantum Realm — dreadnaught_ripple_hit_0)
// =============================================================================

function deduplicateStaticProceduralTextures(rootObj, enemyKind, sharedTexMap) {
  if (!rootObj || !sharedTexMap || typeof rootObj.traverse !== 'function') return;
  const slots = ['map', 'bumpMap', 'roughnessMap', 'emissiveMap'];
  const redundant = new Set();

  rootObj.traverse((child) => {
    if (!child || !child.material) return;
    const mats = Array.isArray(child.material) ? child.material : [child.material];
    for (let i = 0; i < mats.length; i++) {
      const m = mats[i];
      if (!m) continue;
      const matTag = m.name || ('mat_' + i);
      for (let s = 0; s < slots.length; s++) {
        const slot = slots[s];
        const tex = m[slot];
        if (!tex || !tex.isTexture) continue;
        const texTag = tex.name || (matTag + '_' + slot);
        const key = enemyKind + '::' + texTag;
        if (sharedTexMap.has(key)) {
          const canonical = sharedTexMap.get(key);
          if (canonical && canonical !== tex) {
            m[slot] = canonical;
            redundant.add(tex);
          }
        } else {
          tex.name = texTag;
          tex.userData = tex.userData || {};
          tex.userData._isSharedAsset = true;
          sharedTexMap.set(key, tex);
        }
      }
    }
  });

  for (const dupTex of redundant) {
    try { dupTex.dispose(); } catch (_) {}
  }
}

/**
 * Calibrates PBR materials on procedural enemy meshes so they reflect sun_0.js
 * behind-player directional sunlight + solar PMREM cleanly without blooming or
 * washing out into flat white, while preserving vivid glowing engines & accents.
 */
function calibrateSunlightMaterials(rootObj) {
  if (!rootObj || typeof rootObj.traverse !== 'function') return;
  const visited = new Set();

  rootObj.traverse((child) => {
    if (!child || !child.isMesh || !child.material) return;
    const mats = Array.isArray(child.material) ? child.material : [child.material];
    for (let i = 0; i < mats.length; i++) {
      const m = mats[i];
      if (!m || visited.has(m)) continue;
      visited.add(m);
      if (m.isShaderMaterial || m.isMeshBasicMaterial || m.blending === THREE.AdditiveBlending) continue;
      if (!m.isMeshStandardMaterial && !m.isMeshPhysicalMaterial) continue;

      const cLum = m.color ? (0.2126 * m.color.r + 0.7152 * m.color.g + 0.0722 * m.color.b) : 0.4;
      const emBaseLum = m.emissive ? (0.2126 * m.emissive.r + 0.7152 * m.emissive.g + 0.0722 * m.emissive.b) : 0;
      const emInt = typeof m.emissiveIntensity === 'number' ? m.emissiveIntensity : 0;
      const isIntentionalEmitter = emInt >= 1.65 && emBaseLum >= 0.08 && !m.map;

      if (isIntentionalEmitter) {
        // Keep glowing plasma cores, thrusters, nav lights, and optical eyes crisp without halo washout
        m.emissiveIntensity = Math.min(emInt, 1.48);
        if (typeof m.envMapIntensity === 'number') m.envMapIntensity = 0.45;
      } else {
        // Structural hull / armor / trim: let sun_0.js directional sunlight & PMREM carve true 3D shading
        if (m.emissiveMap) {
          // Preserve glowing technical panel seams via emissiveMap at balanced bloom-safe level
          m.emissiveIntensity = Math.min(emInt, 0.40);
        } else if (m.emissive && emInt > 0.16) {
          // Flat ambient emissive on opaque hull surfaces kills directional shading and causes sunlight washout
          const targetEm = cLum < 0.16 ? 0.14 : (cLum > 0.45 ? 0.06 : 0.09);
          m.emissiveIntensity = Math.min(emInt, targetEm);
        }

        if (cLum >= 0.50) {
          // Bright silver / platinum / ceramic / ochre trim: keep crisp headroom under sunlight + bloom
          if (m.color) {
            const scale = Math.max(0.68, Math.min(0.82, Math.sqrt(0.38 / Math.max(cLum, 0.001))));
            m.color.multiplyScalar(scale);
          }
          m.roughness = Math.max(m.roughness ?? 0.36, 0.42);
          m.envMapIntensity = 0.56;
        } else if (cLum < 0.16) {
          // Dark obsidian / gunmetal hulls: catch golden solar rim & PMREM reflections against black space
          m.roughness = Math.max(0.34, Math.min(m.roughness ?? 0.42, 0.44));
          m.metalness = Math.min(m.metalness ?? 0.58, 0.64);
          m.envMapIntensity = 1.28;
        } else {
          // Mid-tone crimson / slate / copper / ochre armor: rich sunlit contrast without glare washout
          if (m.color && cLum > 0.28) {
            m.color.multiplyScalar(0.86);
          }
          m.roughness = Math.max(m.roughness ?? 0.38, 0.40);
          m.metalness = Math.min(m.metalness ?? 0.45, 0.62);
          m.envMapIntensity = 0.78;
        }
      }

      m.userData = m.userData || {};
      m.userData._sunMaterialTuned = true;
      m.needsUpdate = true;
    }
  });
}


export const STAGE4_CANNON_LOCAL_ORIGINS = [
  { id: 'bow_port', x: -0.34, y: 0.04, z: 3.42 },
  { id: 'bow_starboard', x: 0.34, y: 0.04, z: 3.42 },
  { id: 'dorsal_port', x: -0.58, y: 0.54, z: 1.25 },
  { id: 'dorsal_starboard', x: 0.58, y: 0.54, z: 1.25 },
  { id: 'wing_port', x: -2.34, y: 0.04, z: -0.26 },
  { id: 'wing_starboard', x: 2.34, y: 0.04, z: -0.26 }
];

export function createQuantumOmegaDreadnoughtMesh(config = {}, factoryOrSharedTex = null, sharedTexArg = null) {
  const buildFn = (typeof factoryOrSharedTex === 'function') ? factoryOrSharedTex : createQuantumOmegaDreadnought;
  const sharedTexMap = (typeof factoryOrSharedTex === 'function')
    ? sharedTexArg
    : (factoryOrSharedTex && typeof factoryOrSharedTex.get === 'function' ? factoryOrSharedTex : null);

  const ship = buildFn({ THREE, sharedTextures: sharedTexMap, pooledDecals: Boolean(!config || config.pooledDecals !== false) });
  const rootObj = ship && ship.object ? ship.object : new THREE.Group();

  const dimsMeta = (ship && ship.metadata && ship.metadata.dimensions)
    || (metadata && metadata.dimensions)
    || { width: 5.03, height: 1.61, depth: 7.00 };
  const width = Number(dimsMeta.width) || 5.03;
  const height = Number(dimsMeta.height) || 1.61;
  const depth = Number(dimsMeta.depth) || 7.00;
  const centerOffsetY = -BASE_CENTER_Y;

  rootObj.position.set(0, centerOffsetY, 0);

  rootObj.traverse((child) => {
    if (child.isLight) {
      child.visible = false;
    } else if (child.isMesh) {
      child.castShadow = false;
      child.receiveShadow = false;
    }
  });

  if (sharedTexMap) {
    deduplicateStaticProceduralTextures(rootObj, 'dreadnaught_ripple_hit_0', sharedTexMap);
  }
  calibrateSunlightMaterials(rootObj);

  // Start all 6 laser weapon decals OFF; keep steady cyan hex shield ON with hit/ripple/decimate decals OFF until triggered
  if (ship && typeof ship.setWeaponsEnabled === 'function') {
    ship.setWeaponsEnabled(false);
  }
  if (ship && typeof ship.setShieldEnabled === 'function') {
    ship.setShieldEnabled(true);
  }
  if (ship && typeof ship.setHitDecalEnabled === 'function') {
    ship.setHitDecalEnabled(false);
  }
  if (ship && typeof ship.setRippleDecalEnabled === 'function') {
    ship.setRippleDecalEnabled(false);
  }
  if (ship && typeof ship.setDecimateDecalEnabled === 'function') {
    ship.setDecimateDecalEnabled(false);
  }

  const initialElapsed = Math.random() * ((ship && ship.duration) || 6.0);
  if (ship && typeof ship.update === 'function') {
    ship.update(0, initialElapsed);
  }

  const group = new THREE.Group();
  group.name = 'QuantumOmegaDreadnought_Enemy';
  group.add(rootObj);

  const defaultScale = 1.0;
  const userScale = Math.max(
    0.05,
    Math.min(
      20.0,
      parseFloat(config && config.scale !== undefined && config.scale !== null ? config.scale : defaultScale) || defaultScale
    )
  );
  group.scale.set(userScale, userScale, userScale);

  const circumference = (ship && ship.metadata && ship.metadata.circumference)
    || Number((Math.PI * ((width + depth) * 0.5)).toFixed(2));
  const radius = Math.max(width, height, depth) * 0.5;

  const weaponDecalList = weaponDecalNames.map((n) => (
    typeof rootObj.getObjectByName === 'function' ? rootObj.getObjectByName(n) : null
  ));

  group.userData = group.userData || {};
  group.userData.isQuantumOmegaDreadnought = true;
  group.userData.isProceduralEnemyGraphic = true;
  group.userData.isProceduralQuantumRealmEnemy = true;
  group.userData.proceduralEnemyKind = 'dreadnaught_ripple_hit_0';
  group.userData.quantumDreadnought = ship;
  group.userData.proceduralController = ship;
  group.userData.proceduralCenterOffsetY = centerOffsetY;
  group.userData.weaponDecalNames = [...weaponDecalNames];
  group.userData.weaponDecalMeshes = weaponDecalList;
  group.userData.shieldDecalNames = [...shieldDecalNames];
  group.userData.cannonLocalOrigins = STAGE4_CANNON_LOCAL_ORIGINS;
  group.userData.proceduralElapsed = initialElapsed;
  group.userData._sunReflectanceEnhanced = true;
  group.userData.config = { ...(config || {}), scale: userScale };
  group.userData.dimensions = {
    scale: userScale,
    length: width,
    height,
    depth,
    circumference,
    radius
  };

  return group;
}

export const createQuantumDreadnought = createQuantumOmegaDreadnought;
export const createQuantumDreadnoughtMesh = createQuantumOmegaDreadnoughtMesh;
