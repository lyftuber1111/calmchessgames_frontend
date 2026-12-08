/**
 * Procedural WebXR & SVG Sci-Fi Final Boss Flagship: Singularity Overlord Titan (Stage 5)
 * File: meshy_test_0/models/stage5/singularity_overlord_00.js
 *
 * Faithful high-visibility black-space procedural + SVG Three.js recreation of:
 *   - meshy_test_0/models/stage5/singularity_overlord_0/singularity_overlord_0.glb
 *
 * Architectural & Visual Highlights:
 *  - Exact 1:1 physical footprint matching singularity_overlord_0.glb (+Z forward, +Y up, +X port / -X starboard):
 *      6.67m (W) x 2.59m (H) x 9.03m (L), elevated cleanly above y = 0 (BASE_CENTER_Y = 1.32m)
 *  - High-Visibility Black Space (#000000) PBR & Emissive Palette:
 *      * Vibrant crimson-scarlet metallic dreadnought armor (#ff2e52) with warm crimson emissive floor
 *        and clamped metalness (<= 0.62) so hull silhouettes pop vividly against pure #000000 space
 *      * Brushed platinum-silver titanium contrast plating (#e6eefc) along bow rails, wing leading edges,
 *        ribbed dorsal singularity core cage, and jagged spiked command crown spires
 *      * Satin slate-gunmetal structural ribs (#62708a) with lifted shadow albedo so recesses stay crisp
 *      * Luminous neon-magenta (#ff1688), crimson-gold (#ff3b5c / #ffcf5c), and electric cyan (#00e8ff)
 *        tactical edge conduits, running lights, dorsal singularity vortex core, and 5-bell stern thrusters
 *  - Exact 28.0-Meter Decal-Controlled Laser Weapon Systems (4 independent `Decal_LaserBurn_*` systems):
 *      1. Decal_LaserBurn_Overlord_Annihilator_Beam   (Primary Central Bow Super-Laser — 28.0m along +Z)
 *      2. Decal_LaserBurn_Flank_Port_HeavyLaser       (Port Mid-Bow Rapid-Fire Heavy Laser — 28.0m along +Z)
 *      3. Decal_LaserBurn_Flank_Starboard_HeavyLaser  (Starboard Mid-Bow Rapid-Fire Heavy Laser — 28.0m along +Z)
 *      4. Decal_LaserBurn_Dorsal_Singularity_Lance    (Dorsal Singularity Core Focusing Lance — 28.0m along +Z)
 *  - Exact 28.0-Meter Decal-Controlled Missile Weapon Systems (4 independent `Decal_MissileStrike_*` systems):
 *      5. Decal_MissileStrike_Port_Upper_GravTorpedo      (Port Wingtip Pod Upper Gravitational Torpedoes — 28.0m)
 *      6. Decal_MissileStrike_Port_Lower_GravTorpedo      (Port Wingtip Pod Lower Gravitational Torpedoes — 28.0m)
 *      7. Decal_MissileStrike_Starboard_Upper_GravTorpedo (Starboard Wingtip Pod Upper Gravitational Torpedoes — 28.0m)
 *      8. Decal_MissileStrike_Starboard_Lower_GravTorpedo (Starboard Wingtip Pod Lower Gravitational Torpedoes — 28.0m)
 *  - 100% compatible with meshy_test_0/index.html Decals Tab, window.toggleDecalMesh(name, bool),
 *    window.DECAL_CONFIG (burnsEnabled, strikesEnabled, allEnabled, opacity),
 *    window.applyDecalsVisibility(), and standalone decalController API.
 *  - Optimized WebXR geometry & shared pooled materials for Mobile, Desktop, VR, and ARCore.
 */
import * as THREE from 'three';

// =============================================================================
// HEXAGONAL RADIAL DECIMATION DECAL (`decimate_decal` — 1.0m radial over 1.0s)
// =============================================================================
export const decimateDecalName = 'decimate_decal';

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


function createHexRadialDecimateDecal(T, parentGroup, opts = {}) {
  if (opts && opts.pooledDecals) {
    let _stubOpacity = 1.0;
    const triggerPooled = (directionVec = null, triggerOpts = {}) => {
      const sp = (typeof window !== 'undefined' && window.stageObjectPool) ? window.stageObjectPool : null;
      if (sp && typeof sp.spawnDecimateDecal === 'function') {
        const host = (parentGroup && parentGroup.parent && parentGroup.parent.userData && parentGroup.parent.userData.isEnemyGraphic)
          ? parentGroup.parent
          : parentGroup;
        sp.spawnDecimateDecal(host, directionVec, triggerOpts);
      }
    };
    return {
      name: decimateDecalName,
      mesh: null,
      material: null,
      uniforms: null,
      isPooledStub: true,
      update() {},
      setEnabled(enabled) { if (enabled) triggerPooled(null, { loop: false }); },
      trigger: triggerPooled,
      setOpacity(op) { _stubOpacity = Math.max(0, Math.min(1, Number.isFinite(op) ? op : 1.0)); },
      getOpacity: () => _stubOpacity
    };
  }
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


export const duration = 6.0; // Seamless 6.0s combat loop
export const preserveScale = true; // Preserve true 1:1 physical meter footprint (6.67m W x 2.59m H x 9.03m L)

export const laserDecalNames = [
  'Decal_LaserBurn_Overlord_Annihilator_Beam',
  'Decal_LaserBurn_Flank_Port_HeavyLaser',
  'Decal_LaserBurn_Flank_Starboard_HeavyLaser',
  'Decal_LaserBurn_Dorsal_Singularity_Lance'
];

export const missileDecalNames = [
  'Decal_MissileStrike_Port_Upper_GravTorpedo',
  'Decal_MissileStrike_Port_Lower_GravTorpedo',
  'Decal_MissileStrike_Starboard_Upper_GravTorpedo',
  'Decal_MissileStrike_Starboard_Lower_GravTorpedo'
];

export const weaponDecalNames = [...laserDecalNames, ...missileDecalNames];
export const shieldDecalNames = [decimateDecalName];
export const allDecalNames = [...weaponDecalNames, decimateDecalName, destructDecalName];
export const weaponDecalName = laserDecalNames[0];

const TARGET_WIDTH = 6.67;
const TARGET_HEIGHT = 2.59;
const TARGET_LENGTH = 9.03;
const BASE_CENTER_Y = 1.32; // Clears y = 0 cleanly (GLB local Y spans -1.292m to +1.299m)

const LASER_RANGE = 28.0; // Exact 28.0m laser beam & bolt extension along +Z
const MISSILE_RANGE = 28.0; // Exact 28.0m gravitational torpedo flight distance along +Z

const LASER_BOLTS_PER_CANNON = 5; // Staggered rapid-fire bolts per heavy laser battery
const LASER_BURSTS_PER_LOOP = 6; // Exact integer cycles per 6.0s loop
const LASER_SPARKS_PER_CANNON = 20;

const MISSILES_PER_LANE = 3; // 3 staggered 3D Gravitational Torpedoes per pod lane (12 total)
const MISSILE_FLIGHTS_PER_LOOP = 2; // Exact integer cycles per 6.0s loop
const MISSILE_SPARKS_PER_LANE = 24;

// =============================================================================
// SVG VECTOR PATH PROFILES (3D Extruded Hull, Twin-Rail Bow, Wings & Crown)
// =============================================================================
const SVG_PATHS = {
  // Broad swept central dreadnought deck planform (X = half-width mirrored, Y = fore-aft Z)
  centralHullDeck:
    'M 0.00 4.46 L 0.24 4.38 L 0.48 3.60 L 0.68 2.55 L 0.94 1.35 L 1.34 0.35 L 1.50 -0.65 L 1.56 -2.15 L 1.48 -3.45 L 1.18 -4.08 L 0.00 -4.22 L -1.18 -4.08 L -1.48 -3.45 L -1.56 -2.15 L -1.50 -0.65 L -1.34 0.35 L -0.94 1.35 L -0.68 2.55 L -0.48 3.60 L -0.24 4.38 Z',

  // Single-side sculpted forward armored bow rail prong (mirrored +/-X; local Y = fore-aft Z)
  bowProngCarapace:
    'M 0.14 4.48 L 0.27 4.35 L 0.44 3.55 L 0.66 2.35 L 0.92 1.20 L 1.12 0.20 L 0.62 0.08 L 0.36 1.25 L 0.22 2.75 L 0.14 4.25 Z',

  // Raised brushed-platinum armor chevron over mid-hull (X = half-width, Y = fore-aft Z)
  midHullPlatinumCap:
    'M 0.00 0.88 L 0.82 0.36 L 1.28 -0.62 L 1.32 -2.28 L 0.96 -3.38 L 0.00 -3.65 L -0.96 -3.38 L -1.32 -2.28 L -1.28 -0.62 L -0.82 0.36 Z',

  // Swept outrigger cruiser wing planform connecting mid-aft hull to wingtip torpedo pods
  // (local X = span outward +X, local Y = fore-aft Z)
  outriggerWing:
    'M 1.18 -0.78 L 1.72 -1.04 L 2.78 -1.48 L 2.86 -2.42 L 2.24 -2.92 L 1.22 -3.02 L 1.12 -1.90 Z',

  // Raised platinum-crimson stepped carapace plate over outrigger wing
  outriggerWingArmorCap:
    'M 1.30 -1.02 L 1.84 -1.26 L 2.66 -1.62 L 2.70 -2.26 L 2.18 -2.66 L 1.32 -2.72 Z',

  // Wingtip Gravitational Torpedo Pod armored outer silhouette (local X = fore-aft Z, local Y = vertical Y)
  torpedoPodSide:
    'M -2.98 -0.92 L -1.12 -1.04 L -0.84 -0.84 L -0.84 -0.42 L -1.16 -0.24 L -2.68 -0.32 L -3.14 -0.58 Z',

  // Ventral hull cooling fin / layered side rib vane (local X = fore-aft Z, local Y = vertical Y)
  flankRibProfile:
    'M -3.55 -0.98 L -1.25 -1.12 L 0.65 -1.04 L 1.55 -0.88 L 1.32 -0.68 L -0.85 -0.78 L -3.38 -0.72 Z',

  // Jagged swept dorsal command crown spire blade (local X = fore-aft Z, local Y = vertical height)
  crownSpireCenter:
    'M -3.10 0.00 L -2.28 0.00 L -2.52 0.42 L -2.74 0.96 L -2.94 0.54 L -3.22 0.80 L -3.18 0.28 Z',

  crownSpireFlank:
    'M -3.02 0.00 L -2.36 0.00 L -2.56 0.36 L -2.78 0.72 L -2.96 0.34 L -3.14 0.54 L -3.08 0.18 Z'
};

export const metadata = {
  id: 'singularity_overlord_00',
  enemyId: 'final_boss_titan',
  proceduralFile: 'singularity_overlord_00.js',
  name: 'Singularity Overlord Titan (Stage 5 Boss)',
  stage: 5,
  stageSlug: 'singularity_overlord',
  classification: 'Final Boss Dreadnought Titan',
  sourceReferences: [
    'meshy_test_0/models/stage5/singularity_overlord_0/singularity_overlord_0.glb'
  ],
  laserDecalNames: [...laserDecalNames],
  missileDecalNames: [...missileDecalNames],
  weaponDecalNames: [...weaponDecalNames],
  allDecalNames: [...allDecalNames],
  weaponType: 'overlord_annihilator_lasers_and_gravitational_torpedoes_28m',
  armorColor: '#ff2e52',
  contrastArmorColor: '#e6eefc',
  engineColor: '#ff1688',
  laserColor: '#ff224e',
  missileColor: '#ff1890',
  accentColor: '#00e8ff',
  dimensions: {
    width: TARGET_WIDTH,
    height: TARGET_HEIGHT,
    depth: TARGET_LENGTH
  },
  circumference: Number((Math.PI * ((TARGET_WIDTH + TARGET_LENGTH) * 0.5)).toFixed(2)),
  laserCount: laserDecalNames.length,
  missileLaneCount: missileDecalNames.length,
  missilesPerLane: MISSILES_PER_LANE,
  weaponDirection: { x: 0, y: 0, z: 1 },
  laserRange: LASER_RANGE,
  missileRange: MISSILE_RANGE
};

/**
 * Deterministic PRNG for 100% reproducible textures, geometry, and particle wakes.
 */
function createSeededRandom(seed = 5052800) {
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
 * Generates high-visibility black-space PBR CanvasTextures (512x512):
 *  - Crimson-Scarlet & Brushed Platinum Nanite Armor Albedo / Bump / Roughness / Emissive
 *  - Brushed Platinum-Silver Contrast Plating Albedo
 *  - High-Energy Radial Star-Flare Sprite Texture (for muzzle flashes & 28m impacts)
 */
function createProceduralTexturePack(T) {
  const tracked = [];
  if (typeof document === 'undefined') {
    return {
      armorAlbedo: null,
      armorBump: null,
      armorRough: null,
      armorEmissive: null,
      platinumAlbedo: null,
      flareTex: null,
      tracked
    };
  }

  const rand = createSeededRandom(5192026);
  const size = 512;

  const makeCanvas = (w = size, h = size) => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  };

  const aCanvas = makeCanvas();
  const bCanvas = makeCanvas();
  const rCanvas = makeCanvas();
  const eCanvas = makeCanvas();
  const pCanvas = makeCanvas();

  const aCtx = aCanvas.getContext('2d');
  const bCtx = bCanvas.getContext('2d');
  const rCtx = rCanvas.getContext('2d');
  const eCtx = eCanvas.getContext('2d');
  const pCtx = pCanvas.getContext('2d');

  // 1. High-Visibility Crimson Dreadnought Base Armor (lifted mid-bright crimson so it pops on #000000)
  const crimsonGrad = aCtx.createLinearGradient(0, 0, size, size);
  crimsonGrad.addColorStop(0.0, '#c81738');
  crimsonGrad.addColorStop(0.45, '#f0264c');
  crimsonGrad.addColorStop(0.75, '#d61d40');
  crimsonGrad.addColorStop(1.0, '#ff3a5e');
  aCtx.fillStyle = crimsonGrad;
  aCtx.fillRect(0, 0, size, size);

  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  rCtx.fillStyle = '#5c5c5c';
  rCtx.fillRect(0, 0, size, size);

  // Subtle crimson self-illumination baseline so black-space silhouettes pop vividly from every angle
  eCtx.fillStyle = '#4c0a1c';
  eCtx.fillRect(0, 0, size, size);

  // Brushed Platinum-Silver Contrast Texture
  const platGrad = pCtx.createLinearGradient(0, 0, size, size);
  platGrad.addColorStop(0.0, '#c8d6ea');
  platGrad.addColorStop(0.5, '#eef5ff');
  platGrad.addColorStop(1.0, '#b9c9e2');
  pCtx.fillStyle = platGrad;
  pCtx.fillRect(0, 0, size, size);

  // 2. Brushed-alloy micro-grain striations on both crimson & platinum
  for (let i = 0; i < 650; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const len = 18 + rand() * 76;
    const alpha = 0.06 + rand() * 0.09;
    aCtx.strokeStyle = rand() > 0.35
      ? `rgba(255, 195, 212, ${alpha})`
      : `rgba(75, 12, 26, ${alpha * 1.15})`;
    aCtx.lineWidth = 1.2;
    aCtx.beginPath();
    aCtx.moveTo(x, y);
    aCtx.lineTo(x + len, y + (rand() - 0.5) * 2.0);
    aCtx.stroke();

    pCtx.strokeStyle = rand() > 0.45
      ? `rgba(255, 255, 255, ${alpha * 1.4})`
      : `rgba(110, 130, 165, ${alpha * 1.1})`;
    pCtx.lineWidth = 1.1;
    pCtx.beginPath();
    pCtx.moveTo(x, y);
    pCtx.lineTo(x + len, y + (rand() - 0.5) * 1.8);
    pCtx.stroke();
  }

  // 3. Sculpted Dreadnought Armor Panel Grid with Silver Chamfer Highlights & Luminous Conduits
  const panelSize = 128;
  for (let gx = 0; gx < size; gx += panelSize) {
    for (let gy = 0; gy < size; gy += panelSize) {
      const pad = 6;
      const bev = 14;
      const px = gx + pad;
      const py = gy + pad;
      const pw = panelSize - pad * 2;
      const ph = panelSize - pad * 2;

      const traceBevel = (ctx, inset = 0) => {
        const ix = px + inset;
        const iy = py + inset;
        const iw = pw - inset * 2;
        const ih = ph - inset * 2;
        const b = Math.max(4, bev - inset * 0.5);
        ctx.beginPath();
        ctx.moveTo(ix + b, iy);
        ctx.lineTo(ix + iw - b, iy);
        ctx.lineTo(ix + iw, iy + b);
        ctx.lineTo(ix + iw, iy + ih - b);
        ctx.lineTo(ix + iw - b, iy + ih);
        ctx.lineTo(ix + b, iy + ih);
        ctx.lineTo(ix, iy + ih - b);
        ctx.lineTo(ix, iy + b);
        ctx.closePath();
      };

      // Recessed gunmetal panel trench (visible slate, not black)
      traceBevel(aCtx, -2);
      aCtx.fillStyle = '#3a2230';
      aCtx.fill();

      // Raised vibrant crimson armor plate
      traceBevel(aCtx, 3);
      const toneShift = Math.floor((rand() - 0.5) * 24);
      const rC = Math.min(255, 232 + toneShift);
      const gC = Math.max(24, 34 + Math.floor(toneShift * 0.4));
      const bC = Math.max(48, 68 + Math.floor(toneShift * 0.5));
      aCtx.fillStyle = `rgb(${rC}, ${gC}, ${bC})`;
      aCtx.fill();

      // Bright silver-rose specular bevel edge for black-space readability
      aCtx.strokeStyle = 'rgba(255, 206, 222, 0.72)';
      aCtx.lineWidth = 2.2;
      aCtx.stroke();

      // Platinum plating beveled tiles
      traceBevel(pCtx, -1);
      pCtx.strokeStyle = 'rgba(72, 88, 118, 0.65)';
      pCtx.lineWidth = 3.0;
      pCtx.stroke();
      traceBevel(pCtx, 4);
      pCtx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
      pCtx.lineWidth = 1.8;
      pCtx.stroke();

      // Bump height relief
      traceBevel(bCtx, -2);
      bCtx.fillStyle = '#262626';
      bCtx.fill();
      traceBevel(bCtx, 3);
      bCtx.fillStyle = '#dadada';
      bCtx.fill();
      bCtx.strokeStyle = '#ffffff';
      bCtx.lineWidth = 2.5;
      bCtx.stroke();

      // Roughness polish on edges
      traceBevel(rCtx, 3);
      rCtx.fillStyle = '#686868';
      rCtx.fill();
      rCtx.strokeStyle = '#2c2c2c';
      rCtx.lineWidth = 3.0;
      rCtx.stroke();

      // Subtle glowing crimson-magenta energy seam conduits on alternating panels
      eCtx.strokeStyle = 'rgba(255, 86, 140, 0.45)';
      eCtx.lineWidth = 1.6;
      traceBevel(eCtx, 3);
      eCtx.stroke();

      if (((gx / panelSize) + (gy / panelSize)) % 2 === 0) {
        eCtx.strokeStyle = 'rgba(255, 62, 138, 0.85)';
        eCtx.lineWidth = 2.4;
        eCtx.beginPath();
        eCtx.moveTo(px + 18, py + ph * 0.5);
        eCtx.lineTo(px + pw - 18, py + ph * 0.5);
        eCtx.stroke();

        // Tiny bright cyan telemetry pip
        eCtx.fillStyle = 'rgba(70, 245, 255, 0.95)';
        eCtx.fillRect(px + pw * 0.5 - 4, py + 12, 8, 5);
      }

      // Corner metallic rivets
      const rOff = 14;
      const rivets = [
        [px + rOff, py + rOff],
        [px + pw - rOff, py + rOff],
        [px + rOff, py + ph - rOff],
        [px + pw - rOff, py + ph - rOff]
      ];
      for (const [rx, ry] of rivets) {
        aCtx.fillStyle = '#f3d4df';
        aCtx.beginPath();
        aCtx.arc(rx, ry, 2.6, 0, Math.PI * 2);
        aCtx.fill();
        bCtx.fillStyle = '#ffffff';
        bCtx.beginPath();
        bCtx.arc(rx, ry, 2.6, 0, Math.PI * 2);
        bCtx.fill();
      }
    }
  }

  // 4. Radial Star-Burst Flare Sprite (256x256) for Muzzle Flashes & 28m Terminal Impacts
  const fCanvas = makeCanvas(256, 256);
  const fCtx = fCanvas.getContext('2d');
  fCtx.clearRect(0, 0, 256, 256);
  const fGrad = fCtx.createRadialGradient(128, 128, 4, 128, 128, 124);
  fGrad.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
  fGrad.addColorStop(0.18, 'rgba(255, 210, 235, 0.92)');
  fGrad.addColorStop(0.45, 'rgba(255, 42, 130, 0.48)');
  fGrad.addColorStop(0.75, 'rgba(0, 232, 255, 0.16)');
  fGrad.addColorStop(1.0, 'rgba(0, 0, 0, 0.0)');
  fCtx.fillStyle = fGrad;
  fCtx.fillRect(0, 0, 256, 256);

  // Crisp cross-star lens flare rays
  fCtx.save();
  fCtx.translate(128, 128);
  for (let r = 0; r < 4; r++) {
    fCtx.rotate(Math.PI * 0.25);
    const rayLen = r % 2 === 0 ? 118 : 78;
    const rayW = r % 2 === 0 ? 6 : 3.5;
    const rg = fCtx.createLinearGradient(-rayLen, 0, rayLen, 0);
    rg.addColorStop(0.0, 'rgba(255,255,255,0)');
    rg.addColorStop(0.5, 'rgba(255,255,255,0.92)');
    rg.addColorStop(1.0, 'rgba(255,255,255,0)');
    fCtx.fillStyle = rg;
    fCtx.fillRect(-rayLen, -rayW * 0.5, rayLen * 2, rayW);
  }
  fCtx.restore();

  const makeTex = (canvas, isColor = true, repeat = 2) => {
    const tex = new T.CanvasTexture(canvas);
    tex.wrapS = T.RepeatWrapping;
    tex.wrapT = T.RepeatWrapping;
    tex.repeat.set(repeat, repeat);
    if (isColor && 'colorSpace' in tex && T.SRGBColorSpace) {
      tex.colorSpace = T.SRGBColorSpace;
    }
    tex.needsUpdate = true;
    tracked.push(tex);
    return tex;
  };

  const armorAlbedo = makeTex(aCanvas, true, 2);
  const armorBump = makeTex(bCanvas, false, 2);
  const armorRough = makeTex(rCanvas, false, 2);
  const armorEmissive = makeTex(eCanvas, true, 2);
  const platinumAlbedo = makeTex(pCanvas, true, 2);

  const flareTex = new T.CanvasTexture(fCanvas);
  if ('colorSpace' in flareTex && T.SRGBColorSpace) {
    flareTex.colorSpace = T.SRGBColorSpace;
  }
  flareTex.needsUpdate = true;
  tracked.push(flareTex);

  return {
    armorAlbedo,
    armorBump,
    armorRough,
    armorEmissive,
    platinumAlbedo,
    flareTex,
    tracked
  };
}

/**
 * Helper: Builds a clean beveled SVG extruded mesh aligned into ship XZ or ZY planes.
 */
function buildSvgExtrude(T, pathStr, opts = {}) {
  const {
    depth = 0.2,
    bevelThickness = 0.04,
    bevelSize = 0.035,
    bevelSegments = 2,
    mirrorX = false,
    plane = 'XZ', // 'XZ' (planform: shape X->X, shape Y->Z) or 'ZY' (side profile: shape X->Z, shape Y->Y)
    centerDepth = true
  } = opts;

  const shape = svgPathToShape(T, pathStr, mirrorX);
  const geo = new T.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: bevelThickness > 0 && bevelSize > 0,
    bevelThickness,
    bevelSize,
    bevelSegments,
    curveSegments: 8
  });

  if (centerDepth) {
    geo.translate(0, 0, -depth * 0.5);
  }

  if (plane === 'XZ') {
    // Rotate so shape X stays +X, shape Y maps to +Z, extrusion depth maps to +Y
    geo.rotateX(Math.PI * 0.5);
  } else if (plane === 'ZY') {
    // Rotate so shape X maps to +Z, shape Y stays +Y, extrusion depth maps to +X
    geo.rotateY(-Math.PI * 0.5);
  }

  geo.computeVertexNormals();
  return geo;
}

/**
 * Main Builder: Singularity Overlord Titan (Stage 5 Final Boss)
 */
export function createSingularityOverlordTitan(api = {}) {
  const T = api.THREE || THREE;
  const sharedTexCache = (api && api.sharedTextures && typeof api.sharedTextures.get === 'function') ? api.sharedTextures : null;
  let texPack = sharedTexCache ? sharedTexCache.get('stage5::singularity_overlord_00::texPack') : null;
  if (!texPack) {
    texPack = createProceduralTexturePack(T);
    if (sharedTexCache && texPack && Array.isArray(texPack.tracked)) {
      texPack.tracked.forEach((t, idx) => {
        if (t) {
          t.name = t.name || ('stage5_overlord_tex_' + idx);
          t.userData = t.userData || {};
          t.userData._isSharedAsset = true;
        }
      });
      sharedTexCache.set('stage5::singularity_overlord_00::texPack', texPack);
    }
  }
  const trackedTextures = texPack.tracked;

  const rootGroup = new T.Group();
  rootGroup.name = 'Singularity_Overlord_Titan_Root';

  const bodyGroup = new T.Group();
  bodyGroup.name = 'Singularity_Overlord_Titan_Hull';
  bodyGroup.position.set(0, BASE_CENTER_Y, 0);
  rootGroup.add(bodyGroup);

  const decimateCtrl = createHexRadialDecimateDecal(T, bodyGroup, { rx: 3.98, ry: 1.68, rz: 5.32, subdiv: 6, radialMeters: 1.0, durationSeconds: 1.0, pooledDecals: Boolean(api && api.pooledDecals) });
  const setDecimateDecalEnabled = (enabled) => decimateCtrl.setEnabled(enabled);
  const triggerShieldDecimation = (dir = null, opts = {}) => decimateCtrl.trigger(dir, opts);
  const destructCtrl = createHullDestructDecal(T, bodyGroup, { hexCount: 400, radialMeters: 1.0, decimateDuration: 1.0, pooledDecals: Boolean(api && api.pooledDecals) });
  const setDestructDecalEnabled = (enabled) => destructCtrl.setEnabled(enabled);
  const triggerModelDestruct = (opts = {}) => destructCtrl.trigger(opts);

  // ===========================================================================
  // 1. HIGH-VISIBILITY BLACK-SPACE PBR & CUSTOM GLSL MATERIALS
  //    Calibrated satin metalness (<= 0.38) + lifted emissive floor so the Titan's
  //    crimson armor, brushed platinum plates, crown spires, and torpedo pods
  //    read vividly against pure #000000 black space from every 360-deg angle!
  // ===========================================================================
  const crimsonArmorMat = new T.MeshStandardMaterial({
    name: 'Overlord_Crimson_Armor_Mat',
    color: 0xff3b64,
    map: texPack.armorAlbedo,
    bumpMap: texPack.armorBump,
    bumpScale: 0.038,
    roughnessMap: texPack.armorRough,
    roughness: 0.34,
    metalness: 0.28,
    emissive: 0xd61d46,
    emissiveMap: texPack.armorEmissive,
    emissiveIntensity: 1.15
  });

  const deepCrimsonMat = new T.MeshStandardMaterial({
    name: 'Overlord_DeepCrimson_Armor_Mat',
    color: 0xf52852,
    map: texPack.armorAlbedo,
    bumpMap: texPack.armorBump,
    bumpScale: 0.030,
    roughness: 0.36,
    metalness: 0.26,
    emissive: 0x991232,
    emissiveIntensity: 0.80
  });

  const platinumTrimMat = new T.MeshStandardMaterial({
    name: 'Overlord_BrushedPlatinum_Mat',
    color: 0xf6f9ff,
    map: texPack.platinumAlbedo,
    bumpMap: texPack.armorBump,
    bumpScale: 0.022,
    roughness: 0.26,
    metalness: 0.32,
    emissive: 0x869cc4,
    emissiveIntensity: 0.82
  });

  const gunmetalMat = new T.MeshStandardMaterial({
    name: 'Overlord_SatinSlateFrame_Mat',
    color: 0x9aaac8,
    roughness: 0.38,
    metalness: 0.30,
    emissive: 0x4b5c7d,
    emissiveIntensity: 0.68
  });

  const goldTrimMat = new T.MeshStandardMaterial({
    name: 'Overlord_GoldAlloy_Mat',
    color: 0xffdc6e,
    roughness: 0.26,
    metalness: 0.48,
    emissive: 0x8f5b08,
    emissiveIntensity: 0.62
  });

  const magentaPlasmaMat = new T.MeshStandardMaterial({
    name: 'Overlord_HotMagenta_Plasma_Mat',
    color: 0xff66cc,
    emissive: 0xff1688,
    emissiveIntensity: 2.35,
    roughness: 0.18,
    metalness: 0.10
  });

  const crimsonEnergyMat = new T.MeshStandardMaterial({
    name: 'Overlord_Crimson_Energy_Mat',
    color: 0xff5e7a,
    emissive: 0xff1842,
    emissiveIntensity: 2.25,
    roughness: 0.18,
    metalness: 0.12
  });

  const cyanAccentMat = new T.MeshStandardMaterial({
    name: 'Overlord_ElectricCyan_Accent_Mat',
    color: 0x8af8ff,
    emissive: 0x00e8ff,
    emissiveIntensity: 2.05,
    roughness: 0.16,
    metalness: 0.10
  });

  // Custom GLSL Swirling Dorsal Singularity Core Shader
  const coreUniforms = {
    uTime: { value: 0.0 },
    uWeaponLoad: { value: 0.0 }
  };
  const singularityCoreMat = new T.ShaderMaterial({
    name: 'Overlord_DorsalSingularityCore_Shader',
    uniforms: coreUniforms,
    vertexShader: `
      varying vec3 vNormal;
      varying vec3 vViewPos;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vNormal = normalize(normalMatrix * normal);
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mvPos.xyz;
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uWeaponLoad;
      varying vec3 vNormal;
      varying vec3 vViewPos;
      varying vec2 vUv;
      void main() {
        vec3 N = normalize(vNormal);
        vec3 V = normalize(vViewPos);
        float fresnel = pow(1.0 - max(dot(N, V), 0.0), 2.2);
        float swirl = sin(vUv.x * 25.1327 + uTime * 4.5 + sin(vUv.y * 12.566 - uTime * 3.0) * 2.0);
        float band = 0.5 + 0.5 * swirl;
        vec3 abyss = vec3(0.28, 0.02, 0.14);
        vec3 crimson = vec3(1.0, 0.12, 0.34);
        vec3 magenta = vec3(1.0, 0.18, 0.72);
        vec3 whiteHot = vec3(1.0, 0.94, 0.98);
        vec3 col = mix(abyss, crimson, 0.45 + 0.55 * band);
        col = mix(col, magenta, fresnel * 0.82);
        col += whiteHot * (pow(fresnel, 3.0) * (0.65 + 0.45 * uWeaponLoad) + pow(band, 4.0) * 0.25);
        gl_FragColor = vec4(col, 1.0);
      }
    `
  });

  // Custom GLSL Swirling Hot-Magenta Rear Thruster Plasma Core Shader
  const thrusterUniforms = {
    uTime: { value: 0.0 },
    uWeaponLoad: { value: 0.0 }
  };
  const thrusterCoreMat = new T.ShaderMaterial({
    name: 'Overlord_SternThrusterPlasma_Shader',
    uniforms: thrusterUniforms,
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
      uniform float uWeaponLoad;
      varying vec2 vUv;
      void main() {
        vec2 p = (vUv - 0.5) * 2.0;
        float r = length(p);
        float ang = atan(p.y, p.x);
        float swirl = 0.5 + 0.5 * sin(ang * 5.0 - uTime * 11.0 + r * 7.0);
        float core = smoothstep(0.95, 0.0, r);
        vec3 outerMag = vec3(1.0, 0.08, 0.52);
        vec3 midPink = vec3(1.0, 0.48, 0.82);
        vec3 hotWhite = vec3(1.0, 0.95, 0.99);
        vec3 col = mix(outerMag, midPink, swirl * 0.55 + core * 0.45);
        col = mix(col, hotWhite, smoothstep(0.55, 0.0, r) * (0.85 + 0.25 * uWeaponLoad));
        float glow = smoothstep(1.02, 0.65, r);
        gl_FragColor = vec4(col * (1.15 + 0.35 * uWeaponLoad), glow);
      }
    `,
    transparent: true,
    depthWrite: false
  });

  // ===========================================================================
  // 2. SCULPTED DREADNOUGHT HULL, ELONGATED TWIN-RAIL BOW & MID-HULL CARAPACE
  // ===========================================================================
  const hullGroup = new T.Group();
  hullGroup.name = 'Overlord_MainHull_Assembly';
  bodyGroup.add(hullGroup);

  // 2A. Core sculpted central deck spine (spans Z: -4.22m to +4.46m, Y: ~-0.88m to -0.18m)
  const centralDeckGeo = buildSvgExtrude(T, SVG_PATHS.centralHullDeck, {
    depth: 0.58,
    bevelThickness: 0.08,
    bevelSize: 0.07,
    plane: 'XZ'
  });
  const centralDeckMesh = new T.Mesh(centralDeckGeo, crimsonArmorMat);
  centralDeckMesh.name = 'Overlord_CentralHull_Spine';
  centralDeckMesh.position.set(0, -0.56, 0);
  hullGroup.add(centralDeckMesh);

  // 2B. Ventral armored keel sub-hull (adds mass & crisp black-space bottom silhouette down to y = -1.26m)
  const ventralKeelGeo = buildSvgExtrude(T, SVG_PATHS.centralHullDeck, {
    depth: 0.40,
    bevelThickness: 0.07,
    bevelSize: 0.06,
    plane: 'XZ'
  });
  const ventralKeelMesh = new T.Mesh(ventralKeelGeo, gunmetalMat);
  ventralKeelMesh.name = 'Overlord_VentralKeel_Subframe';
  ventralKeelMesh.scale.set(0.76, 1.0, 0.92);
  ventralKeelMesh.position.set(0, -0.96, -0.12);
  hullGroup.add(ventralKeelMesh);

  // Lower crimson armored belly spine rib
  const bellySpineMesh = new T.Mesh(new T.BoxGeometry(0.68, 0.22, 6.20), deepCrimsonMat);
  bellySpineMesh.name = 'Overlord_BellySpine_Armor';
  bellySpineMesh.position.set(0, -1.16, -0.45);
  hullGroup.add(bellySpineMesh);

  // Platinum contrast belly edge rails so even bottom-up WebXR views read cleanly on black space
  for (const side of [-1, 1]) {
    const bellyRail = new T.Mesh(new T.BoxGeometry(0.10, 0.09, 5.80), platinumTrimMat);
    bellyRail.position.set(side * 0.42, -1.14, -0.40);
    hullGroup.add(bellyRail);
  }

  // 2C. Raised Mid-Hull Brushed Platinum-Silver Contrast Carapace
  const midCapGeo = buildSvgExtrude(T, SVG_PATHS.midHullPlatinumCap, {
    depth: 0.24,
    bevelThickness: 0.06,
    bevelSize: 0.06,
    plane: 'XZ'
  });
  const midCapMesh = new T.Mesh(midCapGeo, platinumTrimMat);
  midCapMesh.name = 'Overlord_MidHull_PlatinumCarapace';
  midCapMesh.position.set(0, -0.16, 0);
  hullGroup.add(midCapMesh);

  // Secondary crimson dorsal armor saddles flanking the platinum mid-hull cap
  for (const side of [-1, 1]) {
    const saddle = new T.Mesh(new T.BoxGeometry(0.46, 0.24, 2.75), crimsonArmorMat);
    saddle.position.set(side * 0.94, -0.22, -1.45);
    saddle.rotation.z = -side * 0.22;
    hullGroup.add(saddle);

    // High-visibility luminous crimson-cyan edge strip along dorsal flank shoulder
    const shoulderConduit = new T.Mesh(new T.BoxGeometry(0.06, 0.05, 2.55), cyanAccentMat);
    shoulderConduit.position.set(side * 1.18, -0.16, -1.42);
    hullGroup.add(shoulderConduit);
  }

  // 2D. Elongated Twin-Rail Split Forward Bow (Z = +0.10m to +4.50m)
  for (const side of [-1, 1]) {
    const prongGeo = buildSvgExtrude(T, SVG_PATHS.bowProngCarapace, {
      depth: 0.36,
      bevelThickness: 0.055,
      bevelSize: 0.045,
      mirrorX: side < 0,
      plane: 'XZ'
    });
    const prongMesh = new T.Mesh(prongGeo, crimsonArmorMat);
    prongMesh.name = side > 0 ? 'Overlord_BowRail_Port' : 'Overlord_BowRail_Starboard';
    prongMesh.position.set(0, -0.26, 0);
    hullGroup.add(prongMesh);

    // Brushed platinum upper ridge highlight running the entire length of each bow rail
    const railStripGeo = new T.BoxGeometry(0.11, 0.09, 4.18);
    const railStrip = new T.Mesh(railStripGeo, platinumTrimMat);
    railStrip.position.set(side * 0.42, -0.02, 2.28);
    railStrip.rotation.y = -side * 0.125;
    hullGroup.add(railStrip);

    // Luminous crimson accelerator rail strip facing inward along the split annihilator channel
    const innerRailGlow = new T.Mesh(new T.BoxGeometry(0.045, 0.09, 4.12), crimsonEnergyMat);
    innerRailGlow.position.set(side * 0.145, -0.26, 2.32);
    hullGroup.add(innerRailGlow);

    // Crisp cyan tactical trim piping along outer bow edge for unmistakable black-space profile
    const outerBowTrim = new T.Mesh(new T.BoxGeometry(0.04, 0.045, 3.85), cyanAccentMat);
    outerBowTrim.position.set(side * 0.56, -0.44, 2.15);
    outerBowTrim.rotation.y = -side * 0.145;
    hullGroup.add(outerBowTrim);

    // Armored forward prow jaw guard at Z = +4.25m..+4.50m framing the Annihilator muzzle
    const jawGuard = new T.Mesh(new T.BoxGeometry(0.16, 0.54, 0.48), platinumTrimMat);
    jawGuard.position.set(side * 0.18, -0.56, 4.24);
    hullGroup.add(jawGuard);

    const jawTip = new T.Mesh(new T.BoxGeometry(0.13, 0.36, 0.24), crimsonArmorMat);
    jawTip.position.set(side * 0.16, -0.56, 4.38);
    hullGroup.add(jawTip);
  }

  // Central Recessed Overlord Annihilator Accelerator Trench & Focusing Barrel (Z = +0.2m..+4.46m)
  const annihilatorChannel = new T.Mesh(new T.BoxGeometry(0.24, 0.26, 4.15), gunmetalMat);
  annihilatorChannel.position.set(0, -0.58, 2.34);
  hullGroup.add(annihilatorChannel);

  const annihilatorCoreTube = new T.Mesh(
    new T.CylinderGeometry(0.11, 0.15, 4.05, 16),
    crimsonEnergyMat
  );
  annihilatorCoreTube.rotation.x = Math.PI * 0.5;
  annihilatorCoreTube.position.set(0, -0.58, 2.40);
  hullGroup.add(annihilatorCoreTube);

  // Armored gold & platinum focusing choke rings along the central bow barrel
  for (let i = 0; i < 6; i++) {
    const zPos = 0.75 + i * 0.70;
    const chokeRing = new T.Mesh(
      new T.TorusGeometry(0.17 - i * 0.008, 0.032, 10, 20),
      i % 2 === 0 ? platinumTrimMat : goldTrimMat
    );
    chokeRing.position.set(0, -0.58, zPos);
    hullGroup.add(chokeRing);
  }

  // Forward Annihilator Muzzle Aperture Ring right at Z = +4.46m
  const bowMuzzleRing = new T.Mesh(new T.TorusGeometry(0.16, 0.04, 12, 24), goldTrimMat);
  bowMuzzleRing.position.set(0, -0.58, 4.44);
  hullGroup.add(bowMuzzleRing);

  // 2E. Layered Horizontal Side Armor Louver Ribs along Lower Mid-Hull Flanks (iconic GLB detail!)
  const ribGeo = buildSvgExtrude(T, SVG_PATHS.flankRibProfile, {
    depth: 0.14,
    bevelThickness: 0.025,
    bevelSize: 0.02,
    plane: 'ZY'
  });
  for (const side of [-1, 1]) {
    for (let r = 0; r < 3; r++) {
      const rib = new T.Mesh(ribGeo, r === 1 ? platinumTrimMat : gunmetalMat);
      rib.position.set(side * (1.28 + r * 0.08), -0.02 + r * 0.12, 0);
      rib.scale.set(1.0, 0.52, 0.96 - r * 0.05);
      hullGroup.add(rib);
    }
  }

  // ===========================================================================
  // 3. RIBBED DORSAL SINGULARITY CORE DOME & SPIKED OVERLORD CROWN BRIDGE
  // ===========================================================================
  const dorsalGroup = new T.Group();
  dorsalGroup.name = 'Overlord_DorsalSuperstructure';
  bodyGroup.add(dorsalGroup);

  // 3A. Ribbed Dorsal Singularity Core Dome at (0, +0.44, -1.44)
  const coreDomeCenter = new T.Vector3(0.0, 0.08, -1.44);
  const coreSphere = new T.Mesh(new T.SphereGeometry(0.68, 28, 20), singularityCoreMat);
  coreSphere.name = 'Overlord_DorsalSingularity_CoreOrb';
  coreSphere.scale.set(1.08, 0.72, 1.38);
  coreSphere.position.copy(coreDomeCenter);
  dorsalGroup.add(coreSphere);

  // 9 Arched Brushed-Platinum Containment Ribs curving tightly over the dorsal singularity core
  for (let i = 0; i < 9; i++) {
    const frac = (i / 8) - 0.5; // -0.5 .. +0.5
    const archGeo = new T.TorusGeometry(0.76, 0.042, 10, 22, Math.PI);
    const arch = new T.Mesh(archGeo, i % 2 === 0 ? platinumTrimMat : crimsonArmorMat);
    arch.position.set(0, coreDomeCenter.y - 0.04, coreDomeCenter.z + frac * 1.48);
    arch.scale.set(1.08 - Math.abs(frac) * 0.42, 0.76 - Math.abs(frac) * 0.25, 1.0);
    dorsalGroup.add(arch);
  }

  // Crimson-rimmed forward & aft core dome cowling collars
  const coreCollarFront = new T.Mesh(new T.TorusGeometry(0.56, 0.075, 10, 24, Math.PI), crimsonArmorMat);
  coreCollarFront.position.set(0, coreDomeCenter.y - 0.02, coreDomeCenter.z + 0.82);
  coreCollarFront.scale.set(1.05, 0.72, 1.0);
  dorsalGroup.add(coreCollarFront);

  const coreCollarAft = new T.Mesh(new T.TorusGeometry(0.62, 0.085, 10, 24, Math.PI), crimsonArmorMat);
  coreCollarAft.position.set(0, coreDomeCenter.y - 0.02, coreDomeCenter.z - 0.84);
  coreCollarAft.scale.set(1.08, 0.78, 1.0);
  dorsalGroup.add(coreCollarAft);

  // Dorsal Singularity Lance Forward Emitter Housing sitting cleanly at (0, +0.44, -0.52)
  const dorsalLanceMount = new T.Mesh(new T.CylinderGeometry(0.14, 0.20, 0.72, 14), platinumTrimMat);
  dorsalLanceMount.rotation.x = Math.PI * 0.5;
  dorsalLanceMount.position.set(0, 0.44, -0.78);
  dorsalGroup.add(dorsalLanceMount);

  const dorsalLanceCoil = new T.Mesh(new T.TorusGeometry(0.155, 0.032, 10, 20), magentaPlasmaMat);
  dorsalLanceCoil.position.set(0, 0.44, -0.46);
  dorsalGroup.add(dorsalLanceCoil);

  // 3B. Jagged Spiked Command Bridge Crown Superstructure (Z = -2.35m to -3.25m, peaking at Y = +1.29m)
  const bridgeNeck = new T.Mesh(new T.BoxGeometry(0.92, 0.34, 1.12), crimsonArmorMat);
  bridgeNeck.position.set(0, 0.22, -2.68);
  dorsalGroup.add(bridgeNeck);

  const bridgeDeck = new T.Mesh(new T.CylinderGeometry(0.54, 0.76, 0.22, 8), platinumTrimMat);
  bridgeDeck.position.set(0, 0.44, -2.72);
  bridgeDeck.scale.set(1.05, 1.0, 1.25);
  dorsalGroup.add(bridgeDeck);

  // Luminous Command Bridge Visor Slit (electric cyan + crimson glow on forward face)
  const bridgeVisor = new T.Mesh(new T.BoxGeometry(0.64, 0.075, 0.14), cyanAccentMat);
  bridgeVisor.position.set(0, 0.46, -2.14);
  dorsalGroup.add(bridgeVisor);

  // Sculpted Jagged Platinum-Obsidian Overlord Crown Spires rising to Y = +1.29m
  const centerSpireGeo = buildSvgExtrude(T, SVG_PATHS.crownSpireCenter, {
    depth: 0.14,
    bevelThickness: 0.03,
    bevelSize: 0.025,
    plane: 'ZY'
  });
  const flankSpireGeo = buildSvgExtrude(T, SVG_PATHS.crownSpireFlank, {
    depth: 0.11,
    bevelThickness: 0.025,
    bevelSize: 0.02,
    plane: 'ZY'
  });

  const centerSpire = new T.Mesh(centerSpireGeo, platinumTrimMat);
  centerSpire.name = 'Overlord_CrownSpire_Center';
  centerSpire.position.set(0, 0.34, 0);
  dorsalGroup.add(centerSpire);

  for (const side of [-1, 1]) {
    const innerSpire = new T.Mesh(flankSpireGeo, gunmetalMat);
    innerSpire.position.set(side * 0.20, 0.34, -0.04);
    innerSpire.rotation.z = -side * 0.16;
    dorsalGroup.add(innerSpire);

    const outerSpire = new T.Mesh(flankSpireGeo, platinumTrimMat);
    outerSpire.position.set(side * 0.38, 0.30, -0.08);
    outerSpire.scale.set(0.85, 0.80, 0.88);
    outerSpire.rotation.z = -side * 0.30;
    dorsalGroup.add(outerSpire);

    // Glowing crimson-gold crown ridge accents
    const crownGlow = new T.Mesh(new T.BoxGeometry(0.035, 0.34, 0.06), crimsonEnergyMat);
    crownGlow.position.set(side * 0.14, 0.72, -2.72);
    crownGlow.rotation.z = -side * 0.14;
    dorsalGroup.add(crownGlow);
  }

  // ===========================================================================
  // 4. SWEPT OUTRIGGER WINGS & TWIN WINGTIP GRAVITATIONAL TORPEDO PODS
  // ===========================================================================
  const wingsGroup = new T.Group();
  wingsGroup.name = 'Overlord_WingsAndTorpedoPods';
  bodyGroup.add(wingsGroup);

  const torpedoBayGlowMats = [];

  for (const side of [-1, 1]) {
    const sideLabel = side > 0 ? 'Port' : 'Starboard';

    // 4A. Swept Outrigger Cruiser Wing (X: ±1.18m to ±2.86m, Z: -0.78m to -3.02m)
    const wingGeo = buildSvgExtrude(T, SVG_PATHS.outriggerWing, {
      depth: 0.24,
      bevelThickness: 0.05,
      bevelSize: 0.045,
      mirrorX: side < 0,
      plane: 'XZ'
    });
    const wingMesh = new T.Mesh(wingGeo, crimsonArmorMat);
    wingMesh.name = `Overlord_OutriggerWing_${sideLabel}`;
    wingMesh.position.set(0, -0.58, 0);
    wingsGroup.add(wingMesh);

    // Raised Brushed-Platinum Wing Carapace Plate
    const wingCapGeo = buildSvgExtrude(T, SVG_PATHS.outriggerWingArmorCap, {
      depth: 0.14,
      bevelThickness: 0.035,
      bevelSize: 0.03,
      mirrorX: side < 0,
      plane: 'XZ'
    });
    const wingCapMesh = new T.Mesh(wingCapGeo, platinumTrimMat);
    wingCapMesh.position.set(0, -0.40, 0);
    wingsGroup.add(wingCapMesh);

    // High-Visibility Electric Cyan Leading-Edge Wing Conduit
    const leadEdgeStrip = new T.Mesh(new T.BoxGeometry(1.66, 0.055, 0.07), cyanAccentMat);
    leadEdgeStrip.position.set(side * 1.98, -0.52, -1.16);
    leadEdgeStrip.rotation.y = side * 0.36;
    wingsGroup.add(leadEdgeStrip);

    // Ventral wing reinforcement pylon
    const ventralStrut = new T.Mesh(new T.BoxGeometry(1.52, 0.12, 0.42), gunmetalMat);
    ventralStrut.position.set(side * 1.96, -0.78, -1.96);
    ventralStrut.rotation.y = side * 0.18;
    wingsGroup.add(ventralStrut);

    // 4B. Massive Wingtip Gravitational Torpedo / Missile Pod (X = ±2.92m, Y = -0.65m, Z = -3.15m..-0.86m)
    const podGroup = new T.Group();
    podGroup.name = `Overlord_GravTorpedoPod_${sideLabel}`;
    wingsGroup.add(podGroup);

    const podSideGeo = buildSvgExtrude(T, SVG_PATHS.torpedoPodSide, {
      depth: 0.72,
      bevelThickness: 0.06,
      bevelSize: 0.05,
      plane: 'ZY'
    });
    const podBody = new T.Mesh(podSideGeo, crimsonArmorMat);
    podBody.position.set(side * 2.92, 0, 0);
    podGroup.add(podBody);

    // Outer Platinum Armored Cheek Shield on Wingtip Pod (reaches exact X = ±3.33m)
    const podCheek = new T.Mesh(new T.BoxGeometry(0.14, 0.56, 1.88), platinumTrimMat);
    podCheek.position.set(side * 3.26, -0.65, -1.92);
    podGroup.add(podCheek);

    // Dorsal crimson-gold top cowling ridge on pod
    const podTopRidge = new T.Mesh(new T.BoxGeometry(0.46, 0.14, 1.72), platinumTrimMat);
    podTopRidge.position.set(side * 2.92, -0.22, -1.90);
    podGroup.add(podTopRidge);

    // Luminous hot-magenta outer pod outline rails for high black-space visibility
    const podGlowRailTop = new T.Mesh(new T.BoxGeometry(0.06, 0.055, 1.92), magentaPlasmaMat);
    podGlowRailTop.position.set(side * 3.31, -0.40, -1.90);
    podGroup.add(podGlowRailTop);

    const podGlowRailBot = new T.Mesh(new T.BoxGeometry(0.06, 0.055, 1.92), cyanAccentMat);
    podGlowRailBot.position.set(side * 3.31, -0.88, -1.90);
    podGroup.add(podGlowRailBot);

    // Rear tapered dark-titanium pod exhaust stinger cone (Z = -2.95m..-3.38m)
    const podStinger = new T.Mesh(new T.ConeGeometry(0.24, 0.62, 10), gunmetalMat);
    podStinger.rotation.x = -Math.PI * 0.5;
    podStinger.position.set(side * 2.92, -0.65, -3.16);
    podGroup.add(podStinger);

    const podStingerRing = new T.Mesh(new T.TorusGeometry(0.23, 0.035, 8, 18), goldTrimMat);
    podStingerRing.position.set(side * 2.92, -0.65, -2.86);
    podGroup.add(podStingerRing);

    // Front Multi-Tube Glowing Hot-Magenta Gravitational Torpedo Launch Face (Z = -0.86m)
    const bayFrame = new T.Mesh(new T.BoxGeometry(0.68, 0.64, 0.14), gunmetalMat);
    bayFrame.position.set(side * 2.92, -0.65, -0.88);
    podGroup.add(bayFrame);

    const bayGlowMat = magentaPlasmaMat.clone();
    torpedoBayGlowMats.push(bayGlowMat);

    // 2x3 Clustered Glowing Primed Warhead Cells inside the launch bay (matching GLB front 3/4 view!)
    const bayRows = [-0.50, -0.80]; // Upper & Lower missile launcher lanes
    const bayCols = [-0.19, 0.0, 0.19];
    for (let r = 0; r < bayRows.length; r++) {
      for (let c = 0; c < bayCols.length; c++) {
        const tubeRing = new T.Mesh(new T.TorusGeometry(0.085, 0.022, 8, 14), platinumTrimMat);
        tubeRing.position.set(side * 2.92 + bayCols[c], bayRows[r], -0.83);
        podGroup.add(tubeRing);

        const primedWarhead = new T.Mesh(new T.SphereGeometry(0.074, 10, 8), bayGlowMat);
        primedWarhead.scale.set(1.0, 1.0, 1.35);
        primedWarhead.position.set(side * 2.92 + bayCols[c], bayRows[r], -0.84);
        podGroup.add(primedWarhead);
      }
    }
  }

  // ===========================================================================
  // 5. QUAD + CENTER REAR CAPITAL STERN THRUSTER BANK (Z = -3.70m to -4.53m)
  // ===========================================================================
  const sternGroup = new T.Group();
  sternGroup.name = 'Overlord_SternThrusterBank';
  bodyGroup.add(sternGroup);

  const enginePlumes = [];
  const outerThrusterConfigs = [
    { x: 1.32, y: -0.44, z: -4.46, r: 0.30, phase: 0.0 },
    { x: 0.70, y: -0.42, z: -4.49, r: 0.32, phase: 1.5 },
    { x: -0.70, y: -0.42, z: -4.49, r: 0.32, phase: 3.1 },
    { x: -1.32, y: -0.44, z: -4.46, r: 0.30, phase: 4.6 }
  ];

  const enginePlumeMat = new T.MeshBasicMaterial({
    name: 'Overlord_MagentaExhaustPlume_Mat',
    color: 0xff2898,
    transparent: true,
    opacity: 0.58,
    blending: T.AdditiveBlending,
    depthWrite: false,
    side: T.DoubleSide
  });

  const enginePlumeCoreMat = new T.MeshBasicMaterial({
    name: 'Overlord_WhitePinkExhaustCore_Mat',
    color: 0xffd8f0,
    transparent: true,
    opacity: 0.78,
    blending: T.AdditiveBlending,
    depthWrite: false,
    side: T.DoubleSide
  });

  const sharedPlumeGeo = new T.ConeGeometry(0.27, 1.65, 16, 1, true);
  sharedPlumeGeo.rotateX(-Math.PI * 0.5);
  sharedPlumeGeo.translate(0, 0, -0.825);

  const sharedPlumeCoreGeo = new T.ConeGeometry(0.14, 1.05, 12, 1, true);
  sharedPlumeCoreGeo.rotateX(-Math.PI * 0.5);
  sharedPlumeCoreGeo.translate(0, 0, -0.525);

  for (let i = 0; i < outerThrusterConfigs.length; i++) {
    const tc = outerThrusterConfigs[i];

    // Armored crimson outer thruster cowling cylinder
    const cowl = new T.Mesh(
      new T.CylinderGeometry(tc.r, tc.r * 1.12, 0.86, 18),
      crimsonArmorMat
    );
    cowl.rotation.x = Math.PI * 0.5;
    cowl.position.set(tc.x, tc.y, tc.z + 0.42);
    sternGroup.add(cowl);

    // Bright platinum exhaust rim lip
    const rim = new T.Mesh(new T.TorusGeometry(tc.r, 0.042, 10, 20), platinumTrimMat);
    rim.position.set(tc.x, tc.y, tc.z);
    sternGroup.add(rim);

    // Blazing GLSL Hot-Magenta Plasma Thruster Disk
    const coreDisk = new T.Mesh(new T.CircleGeometry(tc.r * 0.90, 20), thrusterCoreMat);
    coreDisk.rotation.y = Math.PI;
    coreDisk.position.set(tc.x, tc.y, tc.z - 0.015);
    coreDisk.userData.noShadow = true;
    sternGroup.add(coreDisk);

    // Animated Volumetric Magenta-White Exhaust Plume (collapsed at init for exact hull Box3)
    const plumeGrp = new T.Group();
    plumeGrp.position.set(tc.x, tc.y, tc.z - 0.02);
    plumeGrp.scale.setScalar(0.0001);
    const outerPlume = new T.Mesh(sharedPlumeGeo, enginePlumeMat);
    outerPlume.userData.noShadow = true;
    const innerPlume = new T.Mesh(sharedPlumeCoreGeo, enginePlumeCoreMat);
    innerPlume.userData.noShadow = true;
    plumeGrp.add(outerPlume, innerPlume);
    sternGroup.add(plumeGrp);

    enginePlumes.push({ group: plumeGrp, phase: tc.phase, cfg: tc });
  }

  // Central Recessed Dark-Titanium Singularity Stabilizer Thruster Bell at (0, -0.44, -4.52)
  const centerCowl = new T.Mesh(new T.CylinderGeometry(0.32, 0.38, 0.82, 18), gunmetalMat);
  centerCowl.rotation.x = Math.PI * 0.5;
  centerCowl.position.set(0, -0.44, -4.12);
  sternGroup.add(centerCowl);

  const centerRim = new T.Mesh(new T.TorusGeometry(0.32, 0.045, 10, 20), platinumTrimMat);
  centerRim.position.set(0, -0.44, -4.52);
  sternGroup.add(centerRim);

  // Radial turbine stabilizer blades inside center bell
  for (let b = 0; b < 6; b++) {
    const blade = new T.Mesh(new T.BoxGeometry(0.04, 0.56, 0.08), platinumTrimMat);
    blade.position.set(0, -0.44, -4.48);
    blade.rotation.z = (b / 6) * Math.PI;
    sternGroup.add(blade);
  }

  const centerInnerGlow = new T.Mesh(new T.CircleGeometry(0.18, 16), crimsonEnergyMat);
  centerInnerGlow.rotation.y = Math.PI;
  centerInnerGlow.position.set(0, -0.44, -4.44);
  sternGroup.add(centerInnerGlow);

  // Streaming Hot-Magenta Ion-Wake Particles behind the 4 outer rear thrusters
  const wakeCount = 72;
  const wakeGeo = new T.BufferGeometry();
  const wakePos = new Float32Array(wakeCount * 3);
  const wakeRand = createSeededRandom(55991);
  const wakeSeeds = [];
  for (let i = 0; i < wakeCount; i++) {
    wakeSeeds.push({
      engIdx: i % outerThrusterConfigs.length,
      u: wakeRand(),
      speed: 1.4 + wakeRand() * 1.4,
      ang: wakeRand() * Math.PI * 2,
      rad: 0.05 + wakeRand() * 0.22
    });
  }
  wakeGeo.setAttribute('position', new T.BufferAttribute(wakePos, 3));
  const wakeMat = new T.PointsMaterial({
    color: 0xff46b8,
    size: 0.14,
    transparent: true,
    opacity: 0.85,
    blending: T.AdditiveBlending,
    depthWrite: false
  });
  const wakePoints = new T.Points(wakeGeo, wakeMat);
  wakePoints.userData.noShadow = true;
  wakePoints.visible = false; // Activated on first update() so initial Box3 stays strictly on hull
  sternGroup.add(wakePoints);

  // On-Ship Black-Space Sculpting Rim & Accent PointLights so 3D armor bevels gleam on pure #000000 space!
  const dorsalGlowLight = new T.PointLight(0xff4280, 3.6, 11.5, 1.4);
  dorsalGlowLight.position.set(0, 1.65, -1.44);
  bodyGroup.add(dorsalGlowLight);

  const hullRimLightFwd = new T.PointLight(0xdcebff, 2.8, 12.0, 1.3);
  hullRimLightFwd.position.set(0, 1.85, 2.65);
  bodyGroup.add(hullRimLightFwd);

  const hullRimLightAft = new T.PointLight(0xff60b8, 2.6, 10.5, 1.4);
  hullRimLightAft.position.set(0, 0.95, -4.65);
  bodyGroup.add(hullRimLightAft);

  const weaponMuzzleLight = new T.PointLight(0xff2858, 0.0, 16.0, 1.4);
  weaponMuzzleLight.position.set(0, -0.35, 5.15);
  bodyGroup.add(weaponMuzzleLight);

  const torpedoPodLight = new T.PointLight(0xff1e9a, 0.0, 14.0, 1.4);
  torpedoPodLight.position.set(0, -0.55, 0.65);
  bodyGroup.add(torpedoPodLight);

  // ===========================================================================
  // 6. MID-BOW RECESSED FLANK HEAVY LASER CANNON HOUSINGS
  // ===========================================================================
  const flankCannonPivots = {};
  for (const side of [-1, 1]) {
    const key = side > 0 ? 'port' : 'starboard';
    const mount = new T.Group();
    mount.position.set(side * 0.92, -0.54, 1.18);
    hullGroup.add(mount);

    const shroud = new T.Mesh(new T.BoxGeometry(0.32, 0.30, 0.86), gunmetalMat);
    mount.add(shroud);

    const collar = new T.Mesh(new T.TorusGeometry(0.13, 0.032, 8, 16), crimsonArmorMat);
    collar.position.set(0, 0, 0.34);
    mount.add(collar);

    const barrelPivot = new T.Group();
    barrelPivot.position.set(0, 0, 0.34);
    mount.add(barrelPivot);

    const barrelTube = new T.Mesh(new T.CylinderGeometry(0.068, 0.088, 0.62, 12), platinumTrimMat);
    barrelTube.rotation.x = Math.PI * 0.5;
    barrelTube.position.set(0, 0, 0.16);
    barrelPivot.add(barrelTube);

    const muzzleCoilMat = crimsonEnergyMat.clone();
    const muzzleCoil = new T.Mesh(new T.TorusGeometry(0.082, 0.024, 8, 14), muzzleCoilMat);
    muzzleCoil.position.set(0, 0, 0.42);
    barrelPivot.add(muzzleCoil);

    flankCannonPivots[key] = {
      barrelPivot,
      muzzleCoilMat,
      tipPos: new T.Vector3(side * 0.92, -0.54, 1.94)
    };
  }

  // ===========================================================================
  // 7. DECAL-CONTROLLED 28.0-METER LASER WEAPON SYSTEMS (4 Independent Decals)
  //    Detected by meshy_test_0/index.html as type = 'burn' (Decal_LaserBurn_*)
  // ===========================================================================
  const laserSystems = [];
  let _lastElapsed = 0.0;
  const PI2 = Math.PI * 2;
  const OMEGA = PI2 / duration;

  // Shared pooled laser geometries (exact 28.0m along +Z!)
  const sharedBeamSheathGeo = new T.CylinderGeometry(0.24, 0.24, LASER_RANGE, 16, 1, true);
  sharedBeamSheathGeo.rotateX(Math.PI * 0.5);
  sharedBeamSheathGeo.translate(0, 0, LASER_RANGE * 0.5);

  const sharedBeamCoreGeo = new T.CylinderGeometry(0.085, 0.085, LASER_RANGE, 12, 1, true);
  sharedBeamCoreGeo.rotateX(Math.PI * 0.5);
  sharedBeamCoreGeo.translate(0, 0, LASER_RANGE * 0.5);

  const sharedGuideGeo = new T.CylinderGeometry(0.075, 0.075, LASER_RANGE, 12, 1, true);
  sharedGuideGeo.rotateX(Math.PI * 0.5);
  sharedGuideGeo.translate(0, 0, LASER_RANGE * 0.5);

  const sharedBoltOuterGeo = new T.CylinderGeometry(0.088, 0.088, 2.85, 10);
  sharedBoltOuterGeo.rotateX(Math.PI * 0.5);
  const sharedBoltCoreGeo = new T.CylinderGeometry(0.036, 0.036, 2.75, 8);
  sharedBoltCoreGeo.rotateX(Math.PI * 0.5);

  const sharedFlarePlaneGeo = new T.PlaneGeometry(1.15, 1.15);
  const sharedRingGeo = new T.TorusGeometry(0.32, 0.038, 10, 24);
  const sharedImpactOrbGeo = new T.SphereGeometry(0.36, 14, 12);

  // Helical energy ribbon geometry wrapping the primary 28.0m Overlord Annihilator Super-Beam
  function createHelixTubeGeo(radius, turns, length) {
    const pts = [];
    const segs = 96;
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const a = t * turns * PI2;
      const r = radius * (0.65 + 0.35 * Math.sin(t * Math.PI));
      pts.push(new T.Vector3(Math.cos(a) * r, Math.sin(a) * r, t * length));
    }
    const curve = new T.CatmullRomCurve3(pts);
    return new T.TubeGeometry(curve, 96, 0.038, 6, false);
  }
  const sharedHelixGeo = createHelixTubeGeo(0.36, 7.0, LASER_RANGE);

  const laserConfigs = [
    {
      id: 'overlord_annihilator_beam',
      decalName: laserDecalNames[0],
      mode: 'superbeam', // Colossal continuous + pulsing Overlord Annihilator Beam (exact 28.0m)
      origin: new T.Vector3(0.0, -0.58, 4.50),
      scale: 1.55,
      stagger: 0.0,
      primaryColor: new T.Color(0xff1e46),
      accentColor: new T.Color(0xffc845),
      barrelPivot: null,
      muzzleGlowMat: crimsonEnergyMat
    },
    {
      id: 'flank_port_heavy_laser',
      decalName: laserDecalNames[1],
      mode: 'rapidfire', // Rapid-fire 28.0m heavy laser cannon salvo
      origin: flankCannonPivots.port.tipPos.clone(),
      scale: 0.92,
      stagger: 0.16,
      primaryColor: new T.Color(0xff225c),
      accentColor: new T.Color(0x00eeff),
      barrelPivot: flankCannonPivots.port.barrelPivot,
      muzzleGlowMat: flankCannonPivots.port.muzzleCoilMat
    },
    {
      id: 'flank_starboard_heavy_laser',
      decalName: laserDecalNames[2],
      mode: 'rapidfire',
      origin: flankCannonPivots.starboard.tipPos.clone(),
      scale: 0.92,
      stagger: 0.66,
      primaryColor: new T.Color(0xff225c),
      accentColor: new T.Color(0x00eeff),
      barrelPivot: flankCannonPivots.starboard.barrelPivot,
      muzzleGlowMat: flankCannonPivots.starboard.muzzleCoilMat
    },
    {
      id: 'dorsal_singularity_lance',
      decalName: laserDecalNames[3],
      mode: 'lance', // High-intensity 28.0m dorsal focusing singularity lance
      origin: new T.Vector3(0.0, 0.44, -0.44),
      scale: 1.05,
      stagger: 0.38,
      primaryColor: new T.Color(0xff1890),
      accentColor: new T.Color(0x38f6ff),
      barrelPivot: null,
      muzzleGlowMat: magentaPlasmaMat
    }
  ];

  function createLaserDecalSystem(cfg, idx) {
    // Recessed decal trigger mesh inside muzzle bore (keeps initial Box3 strictly on ship hull!)
    const decalControlMat = new T.MeshBasicMaterial({
      name: `${cfg.decalName}_Mat`,
      color: cfg.primaryColor,
      transparent: true,
      opacity: 1.0,
      blending: T.AdditiveBlending,
      depthWrite: false
    });

    const decalMesh = new T.Mesh(new T.SphereGeometry(0.04, 10, 8), decalControlMat);
    decalMesh.name = cfg.decalName;
    decalMesh.position.set(cfg.origin.x, cfg.origin.y, cfg.origin.z - 0.05);
    decalMesh.userData.noShadow = true;
    decalMesh.userData.isDecal = true;
    decalMesh.userData.decalType = 'burn';
    decalMesh.userData.weaponCategory = 'laser';
    decalMesh.userData.weaponId = cfg.id;
    decalMesh.userData.laserRange = LASER_RANGE;
    decalMesh.castShadow = false;
    decalMesh.receiveShadow = false;
    bodyGroup.add(decalMesh);

    // 28.0m Laser FX Group rooted at exact muzzle tip (+0.05m forward from recessed control mesh)
    // Parked collapsed at creation so viewer Box3 frames only the 6.67m x 2.59m x 9.03m Titan!
    const fxGroup = new T.Group();
    fxGroup.name = `${cfg.decalName}_FX_28m`;
    fxGroup.position.set(0, 0, 0.05);
    fxGroup.scale.setScalar(0.0001);
    fxGroup.visible = false;
    decalMesh.add(fxGroup);

    // 1. Custom GLSL 28.0m Traveling-Pulse Volumetric Laser Beam Shader
    const beamUniforms = {
      uTime: { value: 0.0 },
      uIntensity: { value: 0.0 },
      uColorA: { value: cfg.primaryColor.clone() },
      uColorB: { value: cfg.accentColor.clone() },
      uPhase: { value: cfg.stagger * PI2 }
    };
    const beamShaderMat = new T.ShaderMaterial({
      name: `${cfg.decalName}_BeamShader`,
      uniforms: beamUniforms,
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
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
        uniform vec3 uColorA;
        uniform vec3 uColorB;
        uniform float uPhase;
        varying vec2 vUv;
        void main() {
          float dist = 1.0 - vUv.y;
          float waveA = 0.5 + 0.5 * sin(dist * 34.0 - uTime * 28.0 + uPhase);
          float waveB = 0.5 + 0.5 * sin(dist * 72.0 - uTime * 50.0 - vUv.x * 12.566);
          float env = smoothstep(0.0, 0.02, dist) * smoothstep(1.0, 0.96, dist);
          vec3 hotCore = vec3(1.0, 0.95, 0.98);
          vec3 col = mix(uColorA, uColorB, 0.30 * waveB);
          col = mix(col, hotCore, 0.48 * pow(waveA, 2.5));
          float alpha = (0.34 + 0.54 * waveA * (0.65 + 0.35 * waveB)) * env * uIntensity;
          gl_FragColor = vec4(col, alpha);
        }
      `
    });

    const beamGeo = cfg.mode === 'superbeam' ? sharedBeamSheathGeo : sharedGuideGeo;
    const guideBeam = new T.Mesh(beamGeo, beamShaderMat);
    guideBeam.userData.noShadow = true;
    guideBeam.frustumCulled = false;
    fxGroup.add(guideBeam);

    const coreBeamMat = new T.MeshBasicMaterial({
      color: 0xfff4f8,
      transparent: true,
      opacity: 0.72,
      blending: T.AdditiveBlending,
      depthWrite: false
    });
    const coreBeam = new T.Mesh(sharedBeamCoreGeo, coreBeamMat);
    coreBeam.scale.set(
      cfg.mode === 'superbeam' ? 1.45 : 0.62,
      cfg.mode === 'superbeam' ? 1.45 : 0.62,
      1.0
    );
    coreBeam.userData.noShadow = true;
    coreBeam.frustumCulled = false;
    fxGroup.add(coreBeam);

    // Optional twin counter-spiraling plasma helices on the Primary Overlord Annihilator Super-Beam
    let helixA = null;
    let helixB = null;
    let helixMat = null;
    if (cfg.mode === 'superbeam') {
      helixMat = new T.MeshBasicMaterial({
        color: 0xffc845,
        transparent: true,
        opacity: 0.78,
        blending: T.AdditiveBlending,
        depthWrite: false
      });
      helixA = new T.Mesh(sharedHelixGeo, helixMat);
      helixB = new T.Mesh(sharedHelixGeo, helixMat);
      helixB.rotation.z = Math.PI;
      helixA.userData.noShadow = true;
      helixB.userData.noShadow = true;
      helixA.frustumCulled = false;
      helixB.frustumCulled = false;
      fxGroup.add(helixA, helixB);
    }

    // 2. Staggered High-Velocity Laser Bolts traveling 0.0m -> exact 28.0m along +Z
    const boltOuterMat = new T.MeshBasicMaterial({
      color: cfg.primaryColor,
      transparent: true,
      opacity: 0.94,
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
      color: cfg.accentColor,
      transparent: true,
      opacity: 0.50,
      blending: T.AdditiveBlending,
      depthWrite: false
    });

    const bolts = [];
    for (let b = 0; b < LASER_BOLTS_PER_CANNON; b++) {
      const boltGrp = new T.Group();
      const outer = new T.Mesh(sharedBoltOuterGeo, boltOuterMat);
      const core = new T.Mesh(sharedBoltCoreGeo, boltCoreMat);
      const aura = new T.Mesh(sharedBoltOuterGeo, boltAuraMat);
      aura.scale.set(1.60, 1.60, 1.08);
      [outer, core, aura].forEach((m) => {
        m.userData.noShadow = true;
        m.frustumCulled = false;
      });
      boltGrp.add(outer, core, aura);
      fxGroup.add(boltGrp);
      bolts.push({
        group: boltGrp,
        phaseOffset: b / LASER_BOLTS_PER_CANNON
      });
    }

    // 3. Muzzle Star-Burst Flare & Expanding Recoil Shockwave Ring at z = 0.0m
    const muzzleFlareMat = new T.MeshBasicMaterial({
      color: cfg.primaryColor,
      map: texPack.flareTex,
      transparent: true,
      opacity: 0.96,
      blending: T.AdditiveBlending,
      depthWrite: false,
      side: T.DoubleSide
    });
    const muzzleFlare = new T.Group();
    const mfA = new T.Mesh(sharedFlarePlaneGeo, muzzleFlareMat);
    const mfB = new T.Mesh(sharedFlarePlaneGeo, muzzleFlareMat);
    mfB.rotation.y = Math.PI * 0.5;
    [mfA, mfB].forEach((m) => { m.userData.noShadow = true; m.frustumCulled = false; });
    muzzleFlare.add(mfA, mfB);
    muzzleFlare.position.set(0, 0, 0.08);
    fxGroup.add(muzzleFlare);

    const launchRingMat = new T.MeshBasicMaterial({
      color: cfg.accentColor,
      transparent: true,
      opacity: 0.88,
      blending: T.AdditiveBlending,
      depthWrite: false
    });
    const launchRing = new T.Mesh(sharedRingGeo, launchRingMat);
    launchRing.position.set(0, 0, 0.10);
    launchRing.userData.noShadow = true;
    launchRing.frustumCulled = false;
    fxGroup.add(launchRing);

    // 4. Exact 28.0-Meter Terminal Impact Burn Flash & Shockwave Ring (at z = 28.0m!)
    const impactGroup = new T.Group();
    impactGroup.position.set(0, 0, LASER_RANGE);
    fxGroup.add(impactGroup);

    const impactOrbMat = new T.MeshBasicMaterial({
      color: 0xfff2f7,
      transparent: true,
      opacity: 0.92,
      blending: T.AdditiveBlending,
      depthWrite: false
    });
    const impactOrb = new T.Mesh(sharedImpactOrbGeo, impactOrbMat);
    impactOrb.userData.noShadow = true;
    impactOrb.frustumCulled = false;

    const impactFlareMat = new T.MeshBasicMaterial({
      color: cfg.primaryColor,
      map: texPack.flareTex,
      transparent: true,
      opacity: 0.94,
      blending: T.AdditiveBlending,
      depthWrite: false,
      side: T.DoubleSide
    });
    const impactFlareA = new T.Mesh(sharedFlarePlaneGeo, impactFlareMat);
    const impactFlareB = new T.Mesh(sharedFlarePlaneGeo, impactFlareMat);
    impactFlareB.rotation.x = Math.PI * 0.5;
    impactFlareA.scale.setScalar(cfg.mode === 'superbeam' ? 2.45 : 1.75);
    impactFlareB.scale.setScalar(cfg.mode === 'superbeam' ? 2.45 : 1.75);
    [impactFlareA, impactFlareB].forEach((m) => { m.userData.noShadow = true; m.frustumCulled = false; });

    const impactRingMat = new T.MeshBasicMaterial({
      color: cfg.accentColor,
      transparent: true,
      opacity: 0.90,
      blending: T.AdditiveBlending,
      depthWrite: false
    });
    const impactRing = new T.Mesh(sharedRingGeo, impactRingMat);
    impactRing.userData.noShadow = true;
    impactRing.frustumCulled = false;
    impactGroup.add(impactOrb, impactFlareA, impactFlareB, impactRing);

    // 5. Ionization Sparks streaming along the exact 0..28.0m laser lane
    const spGeo = new T.BufferGeometry();
    const spPos = new Float32Array(LASER_SPARKS_PER_CANNON * 3);
    const spRand = createSeededRandom(8200 + idx * 719);
    const spSeeds = [];
    for (let s = 0; s < LASER_SPARKS_PER_CANNON; s++) {
      spSeeds.push({
        u: spRand(),
        speed: 1.5 + spRand() * 1.5,
        rad: (cfg.mode === 'superbeam' ? 0.22 : 0.10) + spRand() * 0.28,
        ang: spRand() * PI2
      });
    }
    spGeo.setAttribute('position', new T.BufferAttribute(spPos, 3));
    const spMat = new T.PointsMaterial({
      color: cfg.accentColor,
      size: cfg.mode === 'superbeam' ? 0.18 : 0.14,
      transparent: true,
      opacity: 0.88,
      blending: T.AdditiveBlending,
      depthWrite: false
    });
    const spPoints = new T.Points(spGeo, spMat);
    spPoints.userData.noShadow = true;
    spPoints.frustumCulled = false;
    fxGroup.add(spPoints);

    const sys = {
      index: idx,
      cfg,
      decalName: cfg.decalName,
      decalMesh,
      decalControlMat,
      fxGroup,
      beamUniforms,
      coreBeamMat,
      helixA,
      helixB,
      helixMat,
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

    const origVisDesc = Object.getOwnPropertyDescriptor(T.Object3D.prototype, 'visible');
    Object.defineProperty(decalMesh, 'visible', {
      configurable: true,
      enumerable: true,
      get() { return sys.visible; },
      set(val) {
        sys.visible = Boolean(val);
        if (origVisDesc && origVisDesc.set) origVisDesc.set.call(this, sys.visible);
        syncLaserWeaponState(sys, _lastElapsed);
      }
    });

    Object.defineProperty(decalControlMat, 'opacity', {
      configurable: true,
      enumerable: true,
      get() { return sys.opacity; },
      set(val) {
        sys.opacity = Math.max(0, Math.min(1, Number.isFinite(val) ? val : 1.0));
        syncLaserWeaponState(sys, _lastElapsed);
      }
    });

    laserSystems.push(sys);
  }

  function layoutLaserSystem(sys, elapsed, fireLevel) {
    const cycleT = ((elapsed % duration) + duration) % duration;
    const baseSubPhase = (cycleT / duration) * LASER_BURSTS_PER_LOOP;
    const s = sys.cfg.scale;
    const isSuper = sys.cfg.mode === 'superbeam';

    sys.fxGroup.scale.set(1, 1, 1);
    sys.beamUniforms.uTime.value = elapsed;
    const surge = isSuper ? (0.86 + 0.22 * Math.sin(elapsed * 14.0)) : 1.0;
    sys.beamUniforms.uIntensity.value = fireLevel * surge;
    sys.coreBeamMat.opacity = (isSuper ? 0.88 : 0.62) * fireLevel;
    sys.boltOuterMat.opacity = 0.94 * fireLevel;
    sys.boltCoreMat.opacity = 0.99 * fireLevel;
    sys.boltAuraMat.opacity = 0.52 * fireLevel;

    if (sys.helixA && sys.helixB && sys.helixMat) {
      sys.helixA.rotation.z = elapsed * 6.5;
      sys.helixB.rotation.z = Math.PI + elapsed * 6.5;
      sys.helixMat.opacity = (0.58 + 0.25 * Math.sin(elapsed * 11.0)) * fireLevel;
    }

    let peakMuzzle = isSuper ? 0.65 : 0.0;
    let bestMuzzleU = isSuper ? ((elapsed * 1.8) % 1.0) : 1.0;
    let peakImpact = isSuper ? 0.72 : 0.0;
    let bestImpactP = isSuper ? ((elapsed * 2.2) % 1.0) : 0.0;

    const FLIGHT_FRAC = 0.88;
    const HALF_BOLT = 1.425;

    for (let b = 0; b < LASER_BOLTS_PER_CANNON; b++) {
      const bolt = sys.bolts[b];
      const u = (baseSubPhase + bolt.phaseOffset + sys.cfg.stagger) % 1.0;

      if (u < FLIGHT_FRAC) {
        const f = u / FLIGHT_FRAC;
        // High-velocity laser bolt traveling exact 0.0m -> 28.0m along +Z
        const tipZ = f * LASER_RANGE;
        const tailZ = Math.max(0.0, tipZ - HALF_BOLT * 2.0);
        const segLen = Math.max(0.10, tipZ - tailZ);
        const midZ = (tipZ + tailZ) * 0.5;

        bolt.group.visible = true;
        bolt.group.position.set(0, 0, midZ);
        const radPulse = s * (0.94 + 0.16 * Math.sin(elapsed * 52.0 + b * 1.9));
        bolt.group.scale.set(radPulse, radPulse, segLen / (HALF_BOLT * 2.0));

        if (u < 0.16) {
          const mp = Math.sin((u / 0.16) * Math.PI);
          if (mp > peakMuzzle) {
            peakMuzzle = mp;
            bestMuzzleU = u / 0.16;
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

    // Muzzle star-flare & expanding shockwave ring at z = 0
    const mAct = peakMuzzle * fireLevel;
    sys.muzzleFlare.visible = mAct > 0.01;
    sys.muzzleFlare.rotation.z = elapsed * 13.0 + sys.index;
    sys.muzzleFlare.scale.setScalar(s * (0.55 + 0.95 * peakMuzzle));
    sys.muzzleFlareMat.opacity = mAct * 0.98;

    sys.launchRing.visible = mAct > 0.01;
    sys.launchRing.position.z = 0.08 + bestMuzzleU * 1.75;
    sys.launchRing.scale.setScalar(s * (0.50 + bestMuzzleU * 1.85));
    sys.launchRingMat.opacity = (1.0 - bestMuzzleU) * 0.88 * fireLevel;

    // Exact 28.0m Terminal Impact Burn Detonation FX
    const iAct = peakImpact * fireLevel;
    sys.impactGroup.visible = iAct > 0.01;
    if (sys.impactGroup.visible) {
      sys.impactOrb.scale.setScalar(s * (0.65 + bestImpactP * 1.75));
      sys.impactOrbMat.opacity = (1.0 - bestImpactP * 0.72) * 0.92 * fireLevel;
      sys.impactRing.scale.setScalar(s * (0.75 + bestImpactP * 3.8));
      sys.impactRingMat.opacity = (1.0 - bestImpactP) * 0.92 * fireLevel;
      sys.impactFlareMat.opacity = iAct * 0.98;
      sys.impactGroup.rotation.z = elapsed * 9.5 + sys.index;
    }

    // Streaming Ionization Sparks across full 0..28.0m laser corridor
    sys.spMat.opacity = 0.88 * fireLevel;
    for (let i = 0; i < LASER_SPARKS_PER_CANNON; i++) {
      const sd = sys.spSeeds[i];
      const f = (sd.u + elapsed * sd.speed * 0.45) % 1.0;
      const z = f * LASER_RANGE;
      const a = sd.ang + elapsed * 5.2;
      const r = sd.rad * (0.55 + 0.85 * Math.sin(f * Math.PI));
      const p3 = i * 3;
      sys.spPosArr[p3] = Math.cos(a) * r;
      sys.spPosArr[p3 + 1] = Math.sin(a) * r;
      sys.spPosArr[p3 + 2] = z;
    }
    sys.spPosAttr.needsUpdate = true;

    // Barrel recoil & glowing coil surge
    if (sys.cfg.barrelPivot) {
      sys.cfg.barrelPivot.position.z = 0.34 - peakMuzzle * 0.14 * fireLevel;
    }
    if (sys.cfg.muzzleGlowMat && sys.cfg.mode === 'rapidfire') {
      sys.cfg.muzzleGlowMat.emissiveIntensity = 1.65 + (1.2 + 2.6 * peakMuzzle) * fireLevel;
    }
  }

  function syncLaserWeaponState(sys, elapsed) {
    const active = Boolean(sys.visible) && sys.opacity > 0.005;
    if (active) {
      sys.fxGroup.visible = true;
      layoutLaserSystem(sys, elapsed, sys.opacity);
    } else {
      sys.fxGroup.visible = false;
      sys.fxGroup.scale.setScalar(0.0001);
      sys.lastMuzzlePulse = 0.0;
      sys.beamUniforms.uIntensity.value = 0.0;
      if (sys.cfg.barrelPivot) sys.cfg.barrelPivot.position.z = 0.34;
      if (sys.cfg.muzzleGlowMat && sys.cfg.mode === 'rapidfire') {
        sys.cfg.muzzleGlowMat.emissiveIntensity = 1.1;
      }
    }
    refreshWeaponLights();
    updateWeaponFlags();
  }

  for (let i = 0; i < laserConfigs.length; i++) {
    createLaserDecalSystem(laserConfigs[i], i);
  }

  // ===========================================================================
  // 8. DECAL-CONTROLLED 28.0-METER GRAVITATIONAL TORPEDO / MISSILE SYSTEMS (4 Decals)
  //    Detected by meshy_test_0/index.html as type = 'strike' (Decal_MissileStrike_*)
  // ===========================================================================
  const missileSystems = [];

  // Shared pooled 3D Gravitational Torpedo missile geometries (high-contrast on black space!)
  const torpedoBodyGeo = new T.CylinderGeometry(0.072, 0.095, 1.05, 10);
  torpedoBodyGeo.rotateX(Math.PI * 0.5);

  const torpedoNoseGeo = new T.ConeGeometry(0.074, 0.42, 10);
  torpedoNoseGeo.rotateX(Math.PI * 0.5);
  torpedoNoseGeo.translate(0, 0, 0.72);

  const torpedoTailGeo = new T.ConeGeometry(0.095, 0.24, 10);
  torpedoTailGeo.rotateX(-Math.PI * 0.5);
  torpedoTailGeo.translate(0, 0, -0.62);

  const torpedoFinGeo = new T.BoxGeometry(0.024, 0.26, 0.34);
  const torpedoGravRingGeo = new T.TorusGeometry(0.165, 0.026, 8, 18);

  const torpedoPlumeOuterGeo = new T.ConeGeometry(0.145, 1.65, 12, 1, true);
  torpedoPlumeOuterGeo.rotateX(-Math.PI * 0.5);
  torpedoPlumeOuterGeo.translate(0, 0, -0.825);

  const torpedoPlumeCoreGeo = new T.ConeGeometry(0.068, 1.05, 10, 1, true);
  torpedoPlumeCoreGeo.rotateX(-Math.PI * 0.5);
  torpedoPlumeCoreGeo.translate(0, 0, -0.525);

  const torpedoContrailGeo = new T.CylinderGeometry(0.055, 0.145, 4.2, 12, 1, true);
  torpedoContrailGeo.rotateX(Math.PI * 0.5);
  torpedoContrailGeo.translate(0, 0, -2.1);

  const missileLaneConfigs = [
    {
      id: 'port_upper_grav_torpedo',
      decalName: missileDecalNames[0],
      origin: new T.Vector3(2.92, -0.50, -0.82),
      side: 1,
      row: 1,
      stagger: 0.00
    },
    {
      id: 'port_lower_grav_torpedo',
      decalName: missileDecalNames[1],
      origin: new T.Vector3(2.92, -0.80, -0.82),
      side: 1,
      row: -1,
      stagger: 0.50 / MISSILES_PER_LANE
    },
    {
      id: 'starboard_upper_grav_torpedo',
      decalName: missileDecalNames[2],
      origin: new T.Vector3(-2.92, -0.50, -0.82),
      side: -1,
      row: 1,
      stagger: 0.25 / MISSILES_PER_LANE
    },
    {
      id: 'starboard_lower_grav_torpedo',
      decalName: missileDecalNames[3],
      origin: new T.Vector3(-2.92, -0.80, -0.82),
      side: -1,
      row: -1,
      stagger: 0.75 / MISSILES_PER_LANE
    }
  ];

  function createGravTorpedoActor(plumeOuterMat, plumeCoreMat, contrailMat, warheadGlowMat, ringGlowMat) {
    const actor = new T.Group();
    const hull = new T.Group();
    actor.add(hull);

    // High-contrast Platinum-Silver Torpedo Body
    const body = new T.Mesh(torpedoBodyGeo, platinumTrimMat);
    // Blazing Hot-Magenta Singularity Warhead Tip
    const nose = new T.Mesh(torpedoNoseGeo, warheadGlowMat);
    // Gold-Alloy Tail Thruster Cone
    const tail = new T.Mesh(torpedoTailGeo, goldTrimMat);
    [body, nose, tail].forEach((m) => { m.userData.noShadow = true; m.frustumCulled = false; });
    hull.add(body, nose, tail);

    // 4 Swept Crimson Stabilizer Fins
    for (let f = 0; f < 4; f++) {
      const fin = new T.Mesh(torpedoFinGeo, crimsonArmorMat);
      const ang = f * Math.PI * 0.5 + Math.PI * 0.25;
      fin.position.set(Math.cos(ang) * 0.11, Math.sin(ang) * 0.11, -0.32);
      fin.rotation.z = ang + Math.PI * 0.5;
      fin.userData.noShadow = true;
      fin.frustumCulled = false;
      hull.add(fin);
    }

    // Spinning Luminous Cyan-Magenta Gravity Distortion Ring orbiting the warhead
    const gravRing = new T.Mesh(torpedoGravRingGeo, ringGlowMat);
    gravRing.position.set(0, 0, 0.26);
    gravRing.userData.noShadow = true;
    gravRing.frustumCulled = false;
    hull.add(gravRing);

    // Superluminal Magenta-Cyan Exhaust Plume & Contrail Wake
    const exhaustGroup = new T.Group();
    exhaustGroup.position.set(0, 0, -0.68);
    actor.add(exhaustGroup);

    const plumeOuter = new T.Mesh(torpedoPlumeOuterGeo, plumeOuterMat);
    const plumeCore = new T.Mesh(torpedoPlumeCoreGeo, plumeCoreMat);
    const contrail = new T.Mesh(torpedoContrailGeo, contrailMat);
    [plumeOuter, plumeCore, contrail].forEach((m) => { m.userData.noShadow = true; m.frustumCulled = false; });
    exhaustGroup.add(plumeOuter, plumeCore, contrail);

    return { actor, hull, gravRing, exhaustGroup, contrail };
  }

  function createMissileDecalSystem(cfg, idx) {
    // Recessed decal trigger mesh inside torpedo pod launch face (keeps initial Box3 strictly on ship hull!)
    const decalControlMat = new T.MeshBasicMaterial({
      name: `${cfg.decalName}_Mat`,
      color: 0xff1e98,
      transparent: true,
      opacity: 1.0,
      blending: T.AdditiveBlending,
      depthWrite: false
    });

    const decalMesh = new T.Mesh(new T.SphereGeometry(0.04, 10, 8), decalControlMat);
    decalMesh.name = cfg.decalName;
    decalMesh.position.set(cfg.origin.x, cfg.origin.y, cfg.origin.z - 0.06);
    decalMesh.userData.noShadow = true;
    decalMesh.userData.isDecal = true;
    decalMesh.userData.decalType = 'strike';
    decalMesh.userData.weaponCategory = 'missile';
    decalMesh.userData.weaponId = cfg.id;
    decalMesh.userData.missileRange = MISSILE_RANGE;
    decalMesh.castShadow = false;
    decalMesh.receiveShadow = false;
    bodyGroup.add(decalMesh);

    // 28.0m Missile Flight Assembly rooted at pod front face (+0.06m forward from recessed control mesh)
    const missileAssembly = new T.Group();
    missileAssembly.name = `${cfg.decalName}_Salvo_28m`;
    missileAssembly.position.set(0, 0, 0.06);
    missileAssembly.scale.setScalar(0.0001);
    missileAssembly.visible = false;
    decalMesh.add(missileAssembly);

    // Per-lane independent materials so each missile decal toggles & fades cleanly
    const warheadGlowMat = new T.MeshBasicMaterial({
      color: 0xff46b8,
      transparent: true,
      opacity: 0.98
    });
    const ringGlowMat = new T.MeshBasicMaterial({
      color: 0x38f6ff,
      transparent: true,
      opacity: 0.92,
      blending: T.AdditiveBlending,
      depthWrite: false
    });
    const plumeOuterMat = new T.MeshBasicMaterial({
      color: 0xff1890,
      transparent: true,
      opacity: 0.88,
      blending: T.AdditiveBlending,
      depthWrite: false,
      side: T.DoubleSide
    });
    const plumeCoreMat = new T.MeshBasicMaterial({
      color: 0xffeef8,
      transparent: true,
      opacity: 0.96,
      blending: T.AdditiveBlending,
      depthWrite: false,
      side: T.DoubleSide
    });
    const contrailUniforms = {
      uTime: { value: 0.0 },
      uOpacity: { value: 0.65 }
    };
    const contrailMat = new T.ShaderMaterial({
      name: `${cfg.decalName}_ContrailShader`,
      uniforms: contrailUniforms,
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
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
        uniform float uOpacity;
        varying vec2 vUv;
        void main() {
          // vUv.y = 1.0 at missile tail (z=0), 0.0 at far trail end (z=-4.2)
          float tailFade = smoothstep(0.0, 0.85, vUv.y);
          float headSoft = smoothstep(1.0, 0.88, vUv.y);
          float ripple = 0.65 + 0.35 * sin(vUv.y * 24.0 + uTime * 22.0 + vUv.x * 12.566);
          vec3 magenta = vec3(1.0, 0.16, 0.68);
          vec3 cyan = vec3(0.05, 0.92, 1.0);
          vec3 col = mix(cyan, magenta, smoothstep(0.25, 0.95, vUv.y));
          float alpha = pow(tailFade, 1.65) * headSoft * ripple * uOpacity;
          gl_FragColor = vec4(col, alpha);
        }
      `
    });

    // 3 Staggered 3D Gravitational Torpedoes flying 0.0m -> exact 28.0m along +Z
    const missiles = [];
    for (let k = 0; k < MISSILES_PER_LANE; k++) {
      const mActor = createGravTorpedoActor(
        plumeOuterMat,
        plumeCoreMat,
        contrailMat,
        warheadGlowMat,
        ringGlowMat
      );
      missileAssembly.add(mActor.actor);
      missiles.push({
        ...mActor,
        phaseOffset: k / MISSILES_PER_LANE
      });
    }

    // Muzzle Launch Flash & Shockwave Ring at pod launch face (z = 0)
    const muzzleFlareMat = new T.MeshBasicMaterial({
      color: 0xff3ab2,
      map: texPack.flareTex,
      transparent: true,
      opacity: 0.0,
      blending: T.AdditiveBlending,
      depthWrite: false,
      side: T.DoubleSide
    });
    const muzzleFlare = new T.Group();
    const mf1 = new T.Mesh(sharedFlarePlaneGeo, muzzleFlareMat);
    const mf2 = new T.Mesh(sharedFlarePlaneGeo, muzzleFlareMat);
    mf2.rotation.y = Math.PI * 0.5;
    [mf1, mf2].forEach((m) => { m.userData.noShadow = true; m.frustumCulled = false; });
    muzzleFlare.add(mf1, mf2);
    muzzleFlare.position.set(0, 0, 0.06);
    missileAssembly.add(muzzleFlare);

    const launchRingMat = new T.MeshBasicMaterial({
      color: 0xff28a8,
      transparent: true,
      opacity: 0.0,
      blending: T.AdditiveBlending,
      depthWrite: false
    });
    const launchRing = new T.Mesh(sharedRingGeo, launchRingMat);
    launchRing.userData.noShadow = true;
    launchRing.frustumCulled = false;
    missileAssembly.add(launchRing);

    // Exact 28.0-Meter Terminal Gravitational Implosion Detonation FX (at z = 28.0m!)
    const detGroup = new T.Group();
    detGroup.position.set(0, 0, MISSILE_RANGE);
    missileAssembly.add(detGroup);

    const detCoreMat = new T.MeshBasicMaterial({
      color: 0xff22a8,
      transparent: true,
      opacity: 0.0,
      blending: T.AdditiveBlending,
      depthWrite: false
    });
    const detCore = new T.Mesh(sharedImpactOrbGeo, detCoreMat);
    detCore.userData.noShadow = true;
    detCore.frustumCulled = false;

    const detRingMat = new T.MeshBasicMaterial({
      color: 0x00f0ff,
      transparent: true,
      opacity: 0.0,
      blending: T.AdditiveBlending,
      depthWrite: false
    });
    const detRing = new T.Mesh(sharedRingGeo, detRingMat);
    detRing.userData.noShadow = true;
    detRing.frustumCulled = false;

    const detFlareMat = new T.MeshBasicMaterial({
      color: 0xffccf2,
      map: texPack.flareTex,
      transparent: true,
      opacity: 0.0,
      blending: T.AdditiveBlending,
      depthWrite: false,
      side: T.DoubleSide
    });
    const df1 = new T.Mesh(sharedFlarePlaneGeo, detFlareMat);
    const df2 = new T.Mesh(sharedFlarePlaneGeo, detFlareMat);
    df2.rotation.y = Math.PI * 0.5;
    df1.scale.setScalar(2.1);
    df2.scale.setScalar(2.1);
    [df1, df2].forEach((m) => { m.userData.noShadow = true; m.frustumCulled = false; });
    detGroup.add(detCore, detRing, df1, df2);

    // Trailing Magenta-Cyan Ionization Spark Particles along 0..28.0m corridor
    const spGeo = new T.BufferGeometry();
    const spPos = new Float32Array(MISSILE_SPARKS_PER_LANE * 3);
    const spRand = createSeededRandom(9400 + idx * 811);
    const spSeeds = [];
    for (let s = 0; s < MISSILE_SPARKS_PER_LANE; s++) {
      spSeeds.push({
        missileIdx: s % MISSILES_PER_LANE,
        trailFrac: spRand(),
        ang: spRand() * PI2,
        rad: 0.06 + spRand() * 0.22
      });
    }
    spGeo.setAttribute('position', new T.BufferAttribute(spPos, 3));
    const spMat = new T.PointsMaterial({
      color: idx % 2 === 0 ? 0xff46c6 : 0x38f6ff,
      size: 0.16,
      transparent: true,
      opacity: 0.88,
      blending: T.AdditiveBlending,
      depthWrite: false
    });
    const spPoints = new T.Points(spGeo, spMat);
    spPoints.userData.noShadow = true;
    spPoints.frustumCulled = false;
    missileAssembly.add(spPoints);

    const sys = {
      index: idx,
      cfg,
      decalName: cfg.decalName,
      decalMesh,
      decalControlMat,
      missileAssembly,
      warheadGlowMat,
      ringGlowMat,
      plumeOuterMat,
      plumeCoreMat,
      contrailMat,
      contrailUniforms,
      missiles,
      muzzleFlare,
      muzzleFlareMat,
      launchRing,
      launchRingMat,
      detGroup,
      detCore,
      detCoreMat,
      detRing,
      detRingMat,
      detFlareMat,
      spPosAttr: spGeo.attributes.position,
      spPosArr: spPos,
      spSeeds,
      spMat,
      visible: true,
      opacity: 1.0,
      lastLaunchPulse: 0.0
    };

    const origVisDesc = Object.getOwnPropertyDescriptor(T.Object3D.prototype, 'visible');
    Object.defineProperty(decalMesh, 'visible', {
      configurable: true,
      enumerable: true,
      get() { return sys.visible; },
      set(val) {
        sys.visible = Boolean(val);
        if (origVisDesc && origVisDesc.set) origVisDesc.set.call(this, sys.visible);
        syncMissileWeaponState(sys, _lastElapsed);
      }
    });

    Object.defineProperty(decalControlMat, 'opacity', {
      configurable: true,
      enumerable: true,
      get() { return sys.opacity; },
      set(val) {
        sys.opacity = Math.max(0, Math.min(1, Number.isFinite(val) ? val : 1.0));
        syncMissileWeaponState(sys, _lastElapsed);
      }
    });

    missileSystems.push(sys);
  }

  function layoutMissileSystem(sys, elapsed, fireLevel) {
    const cycleT = ((elapsed % duration) + duration) % duration;
    const baseSubPhase = (cycleT / duration) * MISSILE_FLIGHTS_PER_LOOP;

    sys.missileAssembly.scale.set(1, 1, 1);
    sys.warheadGlowMat.opacity = 0.98 * fireLevel;
    sys.ringGlowMat.opacity = 0.92 * fireLevel;
    sys.plumeOuterMat.opacity = 0.88 * fireLevel;
    sys.plumeCoreMat.opacity = 0.96 * fireLevel;
    sys.contrailUniforms.uTime.value = elapsed;
    sys.contrailUniforms.uOpacity.value = 0.68 * fireLevel;
    sys.spMat.opacity = 0.88 * fireLevel;

    const FLIGHT_FRAC = 0.86;
    let peakLaunch = 0.0;
    let bestLaunchU = 1.0;
    let peakDet = 0.0;
    let bestDetP = 0.0;

    // Track active missile positions for trailing spark wake
    const mPositions = [];

    for (let k = 0; k < MISSILES_PER_LANE; k++) {
      const m = sys.missiles[k];
      const u = (baseSubPhase + m.phaseOffset + sys.cfg.stagger) % 1.0;

      if (u < FLIGHT_FRAC) {
        const f = u / FLIGHT_FRAC;
        // Ease-out superluminal acceleration across exact 0.0m -> 28.0m along +Z
        const z = (0.18 * f + 0.82 * Math.pow(f, 1.35)) * MISSILE_RANGE;
        // Subtle outward flare then gravitational lock-on weave converging cleanly at 28.0m
        const weaveEnv = Math.sin(f * Math.PI);
        const offsetX = sys.cfg.side * 0.22 * weaveEnv * Math.cos(f * PI2 * 1.5 + k);
        const offsetY = sys.cfg.row * 0.16 * weaveEnv * Math.sin(f * PI2 * 1.5 + k);

        m.actor.visible = true;
        m.actor.position.set(offsetX, offsetY, z);
        m.hull.rotation.z = elapsed * 8.0 * sys.cfg.side + k * 2.1;
        m.gravRing.rotation.x = elapsed * 10.0 + k;
        m.gravRing.rotation.y = elapsed * 7.5;

        const plumePulse = 0.88 + 0.24 * Math.sin(elapsed * 42.0 + k * 2.4);
        m.exhaustGroup.scale.set(1.0, 1.0, plumePulse);
        // Clamp contrail length near launch so it never pokes backward behind the torpedo pod!
        const contrailLenScale = Math.min(1.0, Math.max(0.05, z / 4.4));
        m.contrail.scale.set(1.0, 1.0, contrailLenScale);

        mPositions.push({ active: true, x: offsetX, y: offsetY, z });

        if (u < 0.14) {
          const lp = Math.sin((u / 0.14) * Math.PI);
          if (lp > peakLaunch) {
            peakLaunch = lp;
            bestLaunchU = u / 0.14;
          }
        }
      } else {
        // Exact 28.0m Terminal Gravitational Implosion Detonation Window
        m.actor.visible = false;
        mPositions.push({ active: false, x: 0, y: 0, z: MISSILE_RANGE });
        const dp = (u - FLIGHT_FRAC) / (1.0 - FLIGHT_FRAC);
        const pulse = Math.sin(dp * Math.PI);
        if (pulse > peakDet) {
          peakDet = pulse;
          bestDetP = dp;
        }
      }
    }

    sys.lastLaunchPulse = peakLaunch * fireLevel;

    // Launch Muzzle Flare & Shockwave Ring at pod face (z = 0)
    const lAct = peakLaunch * fireLevel;
    sys.muzzleFlare.visible = lAct > 0.01;
    sys.muzzleFlare.rotation.z = elapsed * 12.0 + sys.index;
    sys.muzzleFlare.scale.setScalar(0.55 + 0.95 * peakLaunch);
    sys.muzzleFlareMat.opacity = lAct * 0.98;

    sys.launchRing.visible = lAct > 0.01;
    sys.launchRing.position.z = 0.08 + bestLaunchU * 1.65;
    sys.launchRing.scale.setScalar(0.55 + bestLaunchU * 1.85);
    sys.launchRingMat.opacity = (1.0 - bestLaunchU) * 0.88 * fireLevel;

    // Exact 28.0m Terminal Gravitational Implosion Detonation
    const dAct = peakDet * fireLevel;
    sys.detGroup.visible = dAct > 0.01;
    if (sys.detGroup.visible) {
      sys.detCore.scale.setScalar(0.75 + bestDetP * 2.15);
      sys.detCoreMat.opacity = (1.0 - bestDetP * 0.78) * 0.94 * fireLevel;
      sys.detRing.scale.setScalar(0.85 + bestDetP * 4.25);
      sys.detRingMat.opacity = (1.0 - bestDetP) * 0.94 * fireLevel;
      sys.detFlareMat.opacity = dAct * 0.98;
      sys.detGroup.rotation.z = -elapsed * 10.0 + sys.index;
    }

    // Ionization Spark Wake trailing behind each active torpedo within 0..28.0m
    for (let i = 0; i < MISSILE_SPARKS_PER_LANE; i++) {
      const sd = sys.spSeeds[i];
      const mp = mPositions[sd.missileIdx];
      const p3 = i * 3;
      if (mp && mp.active && mp.z > 0.4) {
        const trailZ = Math.max(0.05, mp.z - 0.65 - sd.trailFrac * Math.min(3.8, mp.z * 0.8));
        const ang = sd.ang + elapsed * 6.5;
        const rad = sd.rad * (0.45 + 0.85 * sd.trailFrac);
        sys.spPosArr[p3] = mp.x + Math.cos(ang) * rad;
        sys.spPosArr[p3 + 1] = mp.y + Math.sin(ang) * rad;
        sys.spPosArr[p3 + 2] = trailZ;
      } else {
        sys.spPosArr[p3] = 0;
        sys.spPosArr[p3 + 1] = 0;
        sys.spPosArr[p3 + 2] = 0;
      }
    }
    sys.spPosAttr.needsUpdate = true;
  }

  function syncMissileWeaponState(sys, elapsed) {
    const active = Boolean(sys.visible) && sys.opacity > 0.005;
    if (active) {
      sys.missileAssembly.visible = true;
      layoutMissileSystem(sys, elapsed, sys.opacity);
    } else {
      sys.missileAssembly.visible = false;
      sys.missileAssembly.scale.setScalar(0.0001);
      sys.lastLaunchPulse = 0.0;
    }
    refreshWeaponLights();
    updateWeaponFlags();
  }

  for (let i = 0; i < missileLaneConfigs.length; i++) {
    createMissileDecalSystem(missileLaneConfigs[i], i);
  }

  function refreshWeaponLights() {
    let laserPeak = 0.0;
    let laserCount = 0;
    for (let i = 0; i < laserSystems.length; i++) {
      const w = laserSystems[i];
      if (w.visible && w.opacity > 0.005) {
        laserCount++;
        if (w.lastMuzzlePulse > laserPeak) laserPeak = w.lastMuzzlePulse;
      }
    }
    weaponMuzzleLight.intensity = laserCount > 0 ? (1.0 + laserCount * 0.35 + laserPeak * 4.5) : 0.0;

    let missilePeak = 0.0;
    let missileCount = 0;
    for (let i = 0; i < missileSystems.length; i++) {
      const m = missileSystems[i];
      if (m.visible && m.opacity > 0.005) {
        missileCount++;
        if (m.lastLaunchPulse > missilePeak) missilePeak = m.lastLaunchPulse;
      }
    }
    torpedoPodLight.intensity = missileCount > 0 ? (0.8 + missileCount * 0.30 + missilePeak * 3.8) : 0.0;
  }

  function updateWeaponFlags() {
    rootGroup.userData.lasersFiring = laserSystems.some((w) => w.visible && w.opacity > 0.005);
    rootGroup.userData.missilesFiring = missileSystems.some((m) => m.visible && m.opacity > 0.005);
  }

  // ===========================================================================
  // 9. SEAMLESS 6.0s BOSS COMBAT ANIMATION LOOP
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
    const totalWeapons = laserSystems.length + missileSystems.length;
    for (let i = 0; i < laserSystems.length; i++) {
      if (laserSystems[i].visible && laserSystems[i].opacity > 0.005) {
        activeLoad += laserSystems[i].opacity / totalWeapons;
      }
    }
    for (let i = 0; i < missileSystems.length; i++) {
      if (missileSystems[i].visible && missileSystems[i].opacity > 0.005) {
        activeLoad += missileSystems[i].opacity / totalWeapons;
      }
    }

    // 1. Menacing Boss Zero-G Hover, Subtle Capital Banking & Recoil Micro-Tremor
    const hoverY = Math.sin(phase) * 0.075;
    const recoilZ = -activeLoad * 0.032 + Math.sin(phase * 16.0) * activeLoad * 0.005;
    bodyGroup.position.set(0, BASE_CENTER_Y + hoverY, recoilZ);
    bodyGroup.rotation.y = Math.sin(phase) * 0.016;
    bodyGroup.rotation.z = Math.sin(phase2) * 0.020;
    bodyGroup.rotation.x = Math.sin(phase) * 0.010 - activeLoad * 0.005;

    // 2. Pulsing Dorsal Singularity Core, Luminous Conduits & Torpedo Bay Glow
    coreUniforms.uTime.value = elapsed;
    coreUniforms.uWeaponLoad.value = activeLoad;
    thrusterUniforms.uTime.value = elapsed;
    thrusterUniforms.uWeaponLoad.value = activeLoad;

    crimsonEnergyMat.emissiveIntensity = 2.05 + 0.45 * Math.sin(phase * 4.0) + activeLoad * 0.45;
    magentaPlasmaMat.emissiveIntensity = 2.15 + 0.45 * Math.sin(phase * 5.0) + activeLoad * 0.40;
    cyanAccentMat.emissiveIntensity = 1.85 + 0.35 * Math.sin(phase * 3.0);
    dorsalGlowLight.intensity = 3.4 + 0.85 * Math.sin(phase * 4.0) + activeLoad * 0.9;

    const anyMissilesActive = missileSystems.some((m) => m.visible && m.opacity > 0.005);
    for (let i = 0; i < torpedoBayGlowMats.length; i++) {
      torpedoBayGlowMats[i].emissiveIntensity = anyMissilesActive
        ? (3.1 + 0.75 * Math.sin(phase * 6.0 + i))
        : 1.95;
    }

    // 3. Quad Hot-Magenta Stern Plasma Exhaust Plumes & Ion-Wake Particles
    for (let i = 0; i < enginePlumes.length; i++) {
      const ep = enginePlumes[i];
      const lenPulse = 0.88 + 0.24 * Math.sin(phase * 6.0 + ep.phase) + activeLoad * 0.20;
      ep.group.scale.set(1.0, 1.0, lenPulse);
    }
    enginePlumeMat.opacity = 0.52 + 0.14 * Math.sin(phase * 5.0) + activeLoad * 0.14;

    wakePoints.visible = true;
    for (let i = 0; i < wakeCount; i++) {
      const s = wakeSeeds[i];
      const tc = outerThrusterConfigs[s.engIdx];
      const f = (s.u + normT * s.speed) % 1.0;
      const a = s.ang + phase * 2.0;
      const r = s.rad * (0.45 + 0.85 * f);
      const p3 = i * 3;
      wakePosArr[p3] = tc.x + Math.cos(a) * r;
      wakePosArr[p3 + 1] = tc.y + Math.sin(a) * r;
      wakePosArr[p3 + 2] = tc.z - 0.10 - f * 1.75;
    }
    wakePosAttr.needsUpdate = true;

    // 4. Update all 4 x 28.0m Laser Systems
    for (let i = 0; i < laserSystems.length; i++) {
      syncLaserWeaponState(laserSystems[i], elapsed);
    }

    // 5. Update all 4 x 28.0m Gravitational Torpedo Missile Systems
    for (let i = 0; i < missileSystems.length; i++) {
      syncMissileWeaponState(missileSystems[i], elapsed);
    }

    decimateCtrl.update(elapsed);
    destructCtrl.update(elapsed);
    rootGroup.userData.cycleProgress = normT;
  }

  function reset() {
    bodyGroup.position.set(0, BASE_CENTER_Y, 0);
    bodyGroup.rotation.set(0, 0, 0);
    update(0, 0);
  }

  // ===========================================================================
  // 10. PROGRAMMATIC DECAL & WEAPONS CONTROLLER API (decal skill compliant)
  // ===========================================================================
  function setLasersEnabled(enabled) {
    const val = Boolean(enabled);
    for (let i = 0; i < laserSystems.length; i++) {
      laserSystems[i].decalMesh.visible = val;
    }
  }

  function setMissilesEnabled(enabled) {
    const val = Boolean(enabled);
    for (let i = 0; i < missileSystems.length; i++) {
      missileSystems[i].decalMesh.visible = val;
    }
  }

  function setWeaponsEnabled(enabled) {
    const val = Boolean(enabled);
    setLasersEnabled(val);
    setMissilesEnabled(val);
  }

  function setLaserEnabled(indexOrName, enabled) {
    const val = Boolean(enabled);
    if (typeof indexOrName === 'number' && laserSystems[indexOrName]) {
      laserSystems[indexOrName].decalMesh.visible = val;
      return true;
    }
    const key = String(indexOrName || '').toLowerCase();
    const match = laserSystems.find(
      (w) => w.decalName.toLowerCase() === key || w.cfg.id.toLowerCase() === key
    );
    if (match) {
      match.decalMesh.visible = val;
      return true;
    }
    return false;
  }

  function setMissileEnabled(indexOrName, enabled) {
    const val = Boolean(enabled);
    if (typeof indexOrName === 'number' && missileSystems[indexOrName]) {
      missileSystems[indexOrName].decalMesh.visible = val;
      return true;
    }
    const key = String(indexOrName || '').toLowerCase();
    const match = missileSystems.find(
      (m) => m.decalName.toLowerCase() === key || m.cfg.id.toLowerCase() === key
    );
    if (match) {
      match.decalMesh.visible = val;
      return true;
    }
    return false;
  }

  function setDecalOpacity(opacity) {
    const clamped = Math.max(0, Math.min(1, Number.isFinite(opacity) ? opacity : 1.0));
    for (let i = 0; i < laserSystems.length; i++) {
      laserSystems[i].decalControlMat.opacity = clamped;
    }
    for (let i = 0; i < missileSystems.length; i++) {
      missileSystems[i].decalControlMat.opacity = clamped;
    }
    decimateCtrl.setOpacity(clamped);
    destructCtrl.setOpacity(clamped);
  }

  function getDecalState() {
    const lasers = laserSystems.map((w) => ({
      index: w.index,
      id: w.cfg.id,
      decalName: w.decalName,
      category: 'burn',
      weaponType: 'laser',
      visible: w.visible,
      opacity: w.opacity,
      rangeMeters: LASER_RANGE
    }));
    const missiles = missileSystems.map((m) => ({
      index: laserSystems.length + m.index,
      id: m.cfg.id,
      decalName: m.decalName,
      category: 'strike',
      weaponType: 'missile',
      visible: m.visible,
      opacity: m.opacity,
      rangeMeters: MISSILE_RANGE
    }));
    return [...lasers, ...missiles];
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
      const key = String(prefixOrType || '').toLowerCase();
      if (key === 'laser' || key === 'lasers' || key === 'burn' || key === 'burns') {
        setLasersEnabled(val);
        return;
      }
      if (key === 'missile' || key === 'missiles' || key === 'strike' || key === 'strikes') {
        setMissilesEnabled(val);
        return;
      }
      rootGroup.traverse((obj) => {
        if (obj.isMesh && (obj.name.startsWith(prefixOrType) || obj.userData.decalType === prefixOrType)) {
          obj.visible = val;
        }
      });
    },
    setAllVisible(visible) {
      setWeaponsEnabled(visible);
      if (!visible) { decimateCtrl.setEnabled(false); destructCtrl.setEnabled(false); }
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

  // Note: 28.0m laser & missile FX assemblies remain collapsed at creation so viewer Box3 auto-centering
  // frames the exact 6.67m x 2.59m x 9.03m Titan cleanly. First update() or decal toggle activates all 28.0m systems.
  rootGroup.userData.decals = {
    laserBurns: laserSystems.map((w) => w.decalMesh),
    missileStrikes: missileSystems.map((m) => m.decalMesh),
    shields: [decimateCtrl.mesh].filter(Boolean),
    decimateDecal: decimateCtrl.mesh,
    destructDecal: destructCtrl.mesh,
    all: [destructCtrl.mesh, ...laserSystems.map((w) => w.decalMesh), ...missileSystems.map((m) => m.decalMesh), decimateCtrl.mesh].filter(Boolean)
  };
  rootGroup.userData.decalController = decalController;
  rootGroup.userData.singularityOverlord00 = {
    metadata,
    laserDecalNames: [...laserDecalNames],
    missileDecalNames: [...missileDecalNames],
    weaponDecalNames: [...weaponDecalNames],
    allDecalNames: [...allDecalNames],
    decalController,
    update,
    reset,
    dispose,
    setLasersEnabled,
    setMissilesEnabled,
    setWeaponsEnabled,
    setLaserEnabled,
    setMissileEnabled,
    setDecimateDecalEnabled,
    setDestructDecalEnabled,
    triggerShieldDecimation,
    triggerModelDestruct,
    destructDecalName,
    decimateDecalName,
    setDecalOpacity,
    getDecalState,
    laserRange: LASER_RANGE,
    missileRange: MISSILE_RANGE,
    dimensions: { width: TARGET_WIDTH, height: TARGET_HEIGHT, depth: TARGET_LENGTH }
  };

  return {
    object: rootGroup,
    duration,
    preserveScale,
    metadata,
    decimateDecalName,
    decalController,
    update,
    reset,
    dispose,
    setLasersEnabled,
    setMissilesEnabled,
    setWeaponsEnabled,
    setLaserEnabled,
    setMissileEnabled,
    setDecimateDecalEnabled,
    setDestructDecalEnabled,
    triggerShieldDecimation,
    triggerModelDestruct,
    destructDecalName,
    setDecalOpacity,
    getDecalState
  };
}

export default function createProcedural(api = {}) {
  return createSingularityOverlordTitan(api);
}

// =============================================================================
// POOLED ENEMY MESH FACTORY (Stage 5: Final Boss Stage — singularity_overlord_00)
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


export const STAGE5_LASER_LOCAL_ORIGINS = [
  { id: 'overlord_annihilator_beam', x: 0.0, y: -0.58, z: 4.50 },
  { id: 'flank_port_heavy_laser', x: 1.02, y: -0.10, z: 2.35 },
  { id: 'flank_starboard_heavy_laser', x: -1.02, y: -0.10, z: 2.35 },
  { id: 'dorsal_singularity_lance', x: 0.0, y: 0.56, z: 1.20 }
];

export const STAGE5_MISSILE_LOCAL_ORIGINS = [
  { id: 'port_upper_grav_torpedo', x: 2.95, y: -0.45, z: -0.84 },
  { id: 'port_lower_grav_torpedo', x: 2.95, y: -0.80, z: -0.84 },
  { id: 'starboard_upper_grav_torpedo', x: -2.95, y: -0.45, z: -0.84 },
  { id: 'starboard_lower_grav_torpedo', x: -2.95, y: -0.80, z: -0.84 }
];

export function createSingularityOverlordMesh(config = {}, factoryOrSharedTex = null, sharedTexArg = null) {
  const buildFn = (typeof factoryOrSharedTex === 'function') ? factoryOrSharedTex : createSingularityOverlordTitan;
  const sharedTexMap = (typeof factoryOrSharedTex === 'function')
    ? sharedTexArg
    : (factoryOrSharedTex && typeof factoryOrSharedTex.get === 'function' ? factoryOrSharedTex : null);

  const ship = buildFn({ THREE, sharedTextures: sharedTexMap, pooledDecals: Boolean(!config || config.pooledDecals !== false) });
  const rootObj = ship && ship.object ? ship.object : new THREE.Group();

  const dimsMeta = (ship && ship.metadata && ship.metadata.dimensions)
    || (metadata && metadata.dimensions)
    || { width: 6.67, height: 2.59, depth: 9.03 };
  const width = Number(dimsMeta.width) || 6.67;
  const height = Number(dimsMeta.height) || 2.59;
  const depth = Number(dimsMeta.depth) || 9.03;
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
    deduplicateStaticProceduralTextures(rootObj, 'singularity_overlord_00', sharedTexMap);
  }
  calibrateSunlightMaterials(rootObj);

  // Start all 4 laser decals + 4 gravitational torpedo missile decals OFF
  if (ship && typeof ship.setWeaponsEnabled === 'function') {
    ship.setWeaponsEnabled(false);
  }

  const initialElapsed = Math.random() * ((ship && ship.duration) || 6.0);
  if (ship && typeof ship.update === 'function') {
    ship.update(0, initialElapsed);
  }

  const group = new THREE.Group();
  group.name = 'SingularityOverlordTitan_Enemy';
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

  const laserDecalMeshes = laserDecalNames.map((n) => (
    typeof rootObj.getObjectByName === 'function' ? rootObj.getObjectByName(n) : null
  ));
  const missileDecalMeshes = missileDecalNames.map((n) => (
    typeof rootObj.getObjectByName === 'function' ? rootObj.getObjectByName(n) : null
  ));

  group.userData = group.userData || {};
  group.userData.isSingularityOverlordTitan = true;
  group.userData.isProceduralEnemyGraphic = true;
  group.userData.isProceduralFinalBossEnemy = true;
  group.userData.proceduralEnemyKind = 'singularity_overlord_00';
  group.userData.singularityOverlord = ship;
  group.userData.proceduralController = ship;
  group.userData.proceduralCenterOffsetY = centerOffsetY;
  group.userData.laserDecalNames = [...laserDecalNames];
  group.userData.missileDecalNames = [...missileDecalNames];
  group.userData.weaponDecalNames = [...weaponDecalNames];
  group.userData.laserDecalMeshes = laserDecalMeshes;
  group.userData.missileDecalMeshes = missileDecalMeshes;
  group.userData.weaponDecalMeshes = [...laserDecalMeshes, ...missileDecalMeshes];
  group.userData.laserLocalOrigins = STAGE5_LASER_LOCAL_ORIGINS;
  group.userData.missileLocalOrigins = STAGE5_MISSILE_LOCAL_ORIGINS;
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

export const createFinalBossTitanMesh = createSingularityOverlordMesh;
