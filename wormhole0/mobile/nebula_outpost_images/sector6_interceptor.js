/**
 * Procedural WebXR & SVG Sci-Fi Heavy Starfighter Interceptor:
 *   Stage 7 Interceptor 1 (Universal) — Game-Ready WebXR Edition
 * File: gemini_3/meshy_models_0/stage7/interceptor_11.js
 *
 * Game-ready WebXR procedural + SVG Three.js recreation of:
 *   - gemini_3/meshy_models_0/stage7/interceptor_1/interceptor_1.glb
 *
 * Asset Spec:
 *   - Model ID:       interceptor_11
 *   - Enemy ID:       stage_7_interceptor_1
 *   - Classification: Heavy Strike Interceptor (Stage 7 Variant)
 *   - Device:         Universal Active (WebXR VR, ARCore, Mobile, Desktop)
 *   - Description:    Sleek weathered gunmetal-and-ochre needle-nose strike interceptor featuring
 *                     twin forward nose autocannons, twin ventral heavy chin cannons, twin wingtip
 *                     rail-cannons, twin under-wing rotary ordnance pods, glowing dual cyan wing-root
 *                     intake nacelles, dorsal tail stabilizer, copper conduit greebles, and quad rear
 *                     cyan plasma thrusters.
 *
 * Architectural & Visual Highlights:
 *  - Proportional 1:1 WebXR footprint matching interceptor_1.glb (+Z forward, +Y up, +X port / -X starboard):
 *      5.40m (W) x 1.48m (H) x 5.40m (L), elevated cleanly above y = 0 (BASE_CENTER_Y = 0.92m)
 *  - High-Visibility Black-Space (#000000) Weathered Gunmetal & Ochre-Amber Palette:
 *      * Weathered brushed gunmetal titanium armor (#4a5462) with chamfered steel highlights (#bac6d8)
 *        and lifted emissive floor so every hull crease pops clearly against #000000 WebXR space
 *      * Signature chipped industrial yellow-ochre / amber-gold (#d8a038) racing stripes on nose
 *        cheeks, dorsal hull spine, swept cranked-delta wings, and dorsal vertical tail fin
 *      * Exposed copper-bronze coolant conduits (#bd7542), recessed armored intake louvers,
 *        glowing electric-cyan cockpit visor slit (#38f4ff), red/blue tactical nav lights,
 *        dual glowing cyan forward wing-root intake cores, and quad rear plasma afterburners
 *  - Exact 28.0-Meter Decal-Controlled Laser / Cannon Weapon Systems (6 `Decal_LaserBurn_*` systems):
 *      1. Decal_LaserBurn_Port_Nose_Autocannon            (Port Forward Nose Laser Autocannon — 28.0m +Z)
 *      2. Decal_LaserBurn_Starboard_Nose_Autocannon       (Starboard Forward Nose Laser Autocannon — 28.0m +Z)
 *      3. Decal_LaserBurn_Port_Ventral_HeavyCannon        (Port Under-Fuselage Heavy Cannon — 28.0m +Z)
 *      4. Decal_LaserBurn_Starboard_Ventral_HeavyCannon   (Starboard Under-Fuselage Heavy Cannon — 28.0m +Z)
 *      5. Decal_LaserBurn_Port_Wingtip_RailCannon         (Port Wingtip Twin Rail-Cannon — 28.0m +Z)
 *      6. Decal_LaserBurn_Starboard_Wingtip_RailCannon    (Starboard Wingtip Twin Rail-Cannon — 28.0m +Z)
 *  - Exact 28.0-Meter Decal-Controlled Under-Wing Ordnance Systems (2 `Decal_MissileStrike_*` systems):
 *      7. Decal_MissileStrike_Port_Underwing_OrdnancePod      (Port Under-Wing Rotary Ordnance Pod — 28.0m +Z)
 *      8. Decal_MissileStrike_Starboard_Underwing_OrdnancePod (Starboard Under-Wing Rotary Ordnance Pod — 28.0m +Z)
 *  - 100% compatible with meshy_test_0/index.html Decals Tab, window.toggleDecalMesh(name, bool),
 *    window.DECAL_CONFIG (burnsEnabled, strikesEnabled, allEnabled, opacity),
 *    window.applyDecalsVisibility(), and standalone decalController API.
 *  - WebXR Universal optimization: shared pooled geometries & materials, zero per-frame heap
 *    allocations in update(), stereo-safe GLSL shaders, and clean initial Box3 hull framing.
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


export const duration = 6.0; // Seamless 6.0s high-speed interceptor combat loop
export const preserveScale = true; // Preserve true 1:1 physical meter footprint (5.40m W x 1.48m H x 5.40m L)

export const laserDecalNames = [
  'Decal_LaserBurn_Port_Nose_Autocannon',
  'Decal_LaserBurn_Starboard_Nose_Autocannon',
  'Decal_LaserBurn_Port_Ventral_HeavyCannon',
  'Decal_LaserBurn_Starboard_Ventral_HeavyCannon',
  'Decal_LaserBurn_Port_Wingtip_RailCannon',
  'Decal_LaserBurn_Starboard_Wingtip_RailCannon'
];

export const missileDecalNames = [
  'Decal_MissileStrike_Port_Underwing_OrdnancePod',
  'Decal_MissileStrike_Starboard_Underwing_OrdnancePod'
];

export const weaponDecalNames = [...laserDecalNames, ...missileDecalNames];
export const shieldDecalNames = [decimateDecalName];
export const allDecalNames = [...weaponDecalNames, decimateDecalName, destructDecalName];
export const weaponDecalName = laserDecalNames[0];

const TARGET_WIDTH = 5.40;
const TARGET_HEIGHT = 1.48;
const TARGET_LENGTH = 5.40;
const BASE_CENTER_Y = 0.92; // Clears y = 0 cleanly across hover + combat banking

const LASER_RANGE = 28.0;   // Exact 28.0m cannon/laser/railgun beam & bolt extension along +Z
const MISSILE_RANGE = 28.0; // Exact 28.0m under-wing ordnance salvo flight distance along +Z

const LASER_BOLTS_PER_CANNON = 5;   // Staggered hyper-velocity bolts per cannon
const LASER_BURSTS_PER_LOOP = 6;    // Exact integer cycles per 6.0s loop
const LASER_SPARKS_PER_CANNON = 16;

const MISSILES_PER_LANE = 3;        // 3 staggered 3D micro-missiles per under-wing pod (6 active total)
const MISSILE_FLIGHTS_PER_LOOP = 2; // Exact integer cycles per 6.0s loop
const MISSILE_SPARKS_PER_LANE = 20;

const PI2 = Math.PI * 2.0;
const OMEGA = PI2 / duration;

// =============================================================================
// SVG VECTOR PATH PROFILES (Sculpted Stage 7 Interceptor 1 Silhouette)
// =============================================================================
const SVG_PATHS = {
  // Sleek needle-nose central armored fuselage deck (X = half-width, Y = fore-aft Z)
  centralFuselageDeck:
    'M 0.00 2.66 L 0.22 2.48 L 0.42 1.62 L 0.66 0.66 L 0.88 -0.18 L 0.98 -1.04 L 0.86 -1.92 L 0.56 -2.26 L 0.00 -2.32 L -0.56 -2.26 L -0.86 -1.92 L -0.98 -1.04 L -0.88 -0.18 L -0.66 0.66 L -0.42 1.62 L -0.22 2.48 Z',

  // Stepped upper dorsal spine & cockpit cowling (X = half-width, Y = fore-aft Z)
  dorsalSpineArmor:
    'M 0.00 2.28 L 0.16 2.02 L 0.36 1.18 L 0.52 0.28 L 0.62 -0.68 L 0.56 -1.58 L 0.34 -2.02 L 0.00 -2.10 L -0.34 -2.02 L -0.56 -1.58 L -0.62 -0.68 L -0.52 0.28 L -0.36 1.18 L -0.16 2.02 Z',

  // Inner cranked-delta wing strake leading into the twin wing-root intake nacelles (single side +X; Y = fore-aft Z)
  innerWingStrake:
    'M 0.56 0.92 L 1.24 0.14 L 1.48 -0.36 L 1.44 -1.46 L 0.84 -1.84 L 0.56 -1.42 Z',

  // Outer swept angular interceptor wing extending to the wingtip rail-cannon pod (single side +X; Y = fore-aft Z)
  outerSweptWing:
    'M 1.38 -0.18 L 2.66 -0.22 L 2.62 -0.92 L 1.72 -1.24 L 1.34 -1.32 Z',

  // Signature ochre-amber racing stripe armor overlay on outer swept wing (single side +X; Y = fore-aft Z)
  outerWingOchreStripe:
    'M 1.46 -0.34 L 2.54 -0.38 L 2.52 -0.62 L 1.44 -0.58 Z',

  // Inner strake ochre-amber shoulder stripe (single side +X; Y = fore-aft Z)
  innerStrakeOchreStripe:
    'M 0.64 0.52 L 1.20 0.00 L 1.28 -0.22 L 0.68 0.22 Z',

  // Swept vertical dorsal stabilizer tail fin (local X = fore-aft Z, local Y = height Y)
  dorsalTailFin:
    'M -1.84 0.00 L -0.46 0.00 L -1.16 0.62 L -1.78 0.66 L -1.96 0.22 Z',

  // Dorsal tail fin ochre leading-edge accent strip (local X = fore-aft Z, local Y = height Y)
  dorsalFinOchreEdge:
    'M -0.68 0.02 L -0.48 0.02 L -1.16 0.60 L -1.34 0.60 Z',

  // Twin side air-intake cheek housings (local X = fore-aft Z, local Y = height Y)
  cheekIntakeCowl:
    'M -0.54 -0.14 L 0.72 -0.12 L 0.88 0.02 L 0.66 0.14 L -0.46 0.14 L -0.66 -0.02 Z',

  // Ventral armored chin keel supporting the twin under-fuselage cannons (local X = fore-aft Z, local Y = height Y)
  ventralChinKeel:
    'M -1.86 -0.14 L -0.42 -0.30 L 1.18 -0.26 L 2.28 -0.08 L 1.98 -0.02 L -0.36 -0.08 L -1.76 -0.02 Z'
};

export const metadata = {
  id: 'interceptor_11',
  enemyId: 'stage_7_interceptor_1',
  proceduralFile: 'interceptor_11.js',
  name: 'Stage 7 Interceptor 1 (Universal)',
  stage: 7,
  stageSlug: 'stage7_interceptor',
  classification: 'Heavy Strike Interceptor (Stage 7 Variant)',
  device: 'Universal',
  active: true,
  description:
    'Weathered gunmetal-and-ochre needle-nose strike interceptor armed with twin nose autocannons, twin ventral heavy cannons, twin wingtip rail-cannons, and twin under-wing ordnance pods — all decal-controlled and extending 28.0 meters.',
  sourceReferences: [
    'gemini_3/meshy_models_0/stage7/interceptor_1/interceptor_1.glb'
  ],
  laserDecalNames: [...laserDecalNames],
  missileDecalNames: [...missileDecalNames],
  weaponDecalNames: [...weaponDecalNames],
  allDecalNames: [...allDecalNames],
  weaponType: 'six_cannon_laser_rail_and_twin_underwing_ordnance_pods_28m',
  armorColor: '#4a5462',
  ochreAccentColor: '#d8a038',
  contrastArmorColor: '#bac6d8',
  copperPipeColor: '#bd7542',
  visorColor: '#38f4ff',
  laserColor: '#22e8ff',
  heavyCannonColor: '#ffb338',
  missileColor: '#ff7a2e',
  engineColor: '#38f2ff',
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
  missileRange: MISSILE_RANGE,
  webxrOptimized: true
};

/**
 * Deterministic PRNG for 100% reproducible weathered armor textures and particle wakes.
 */
function createSeededRandom(seed = 7072811) {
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
 * Extrudes an SVG path cleanly into ship XZ (planform) or ZY (side profile) coordinates.
 */
function buildSvgExtrude(T, pathStr, opts = {}) {
  const {
    depth = 0.18,
    bevelThickness = 0.032,
    bevelSize = 0.026,
    bevelSegments = 2,
    mirrorX = false,
    plane = 'XZ',
    centerDepth = true
  } = opts;

  const shape = svgPathToShape(T, pathStr, mirrorX);
  const geo = new T.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: bevelThickness > 0 && bevelSize > 0,
    bevelThickness,
    bevelSize,
    bevelSegments,
    curveSegments: 6
  });

  if (centerDepth) {
    geo.translate(0, 0, -depth * 0.5);
  }
  if (plane === 'XZ') {
    geo.rotateX(Math.PI * 0.5);
  } else if (plane === 'ZY') {
    geo.rotateY(-Math.PI * 0.5);
  }

  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a multi-station lofted needle-nose strike interceptor fuselage (+Z nose -> -Z stern).
 */
function createLoftedInterceptorFuselage(T) {
  const stations = [
    { z:  2.68, wMid: 0.14, wTop: 0.09, wBot: 0.10, yTop: 0.05, ySh: 0.02, yCh: -0.02, yBot: -0.07 },
    { z:  2.14, wMid: 0.28, wTop: 0.16, wBot: 0.20, yTop: 0.12, ySh: 0.07, yCh: -0.01, yBot: -0.12 },
    { z:  1.42, wMid: 0.48, wTop: 0.28, wBot: 0.36, yTop: 0.24, ySh: 0.16, yCh:  0.02, yBot: -0.18 },
    { z:  0.66, wMid: 0.68, wTop: 0.42, wBot: 0.52, yTop: 0.36, ySh: 0.24, yCh:  0.04, yBot: -0.22 },
    { z: -0.16, wMid: 0.86, wTop: 0.52, wBot: 0.66, yTop: 0.42, ySh: 0.28, yCh:  0.04, yBot: -0.24 },
    { z: -1.04, wMid: 0.94, wTop: 0.56, wBot: 0.72, yTop: 0.38, ySh: 0.26, yCh:  0.02, yBot: -0.22 },
    { z: -1.86, wMid: 0.82, wTop: 0.48, wBot: 0.62, yTop: 0.30, ySh: 0.20, yCh:  0.00, yBot: -0.18 },
    { z: -2.26, wMid: 0.62, wTop: 0.38, wBot: 0.46, yTop: 0.22, ySh: 0.14, yCh: -0.01, yBot: -0.14 }
  ];

  const ring = (s) => [
    [ 0.0,    s.yTop ],
    [ s.wTop, s.ySh  ],
    [ s.wMid, s.yCh  ],
    [ s.wBot, s.yBot ],
    [ 0.0,    s.yBot - 0.03 ],
    [-s.wBot, s.yBot ],
    [-s.wMid, s.yCh  ],
    [-s.wTop, s.ySh  ]
  ];

  const positions = [];
  const uvs = [];
  const indices = [];
  const ringCount = 8;

  for (let i = 0; i < stations.length; i++) {
    const s = stations[i];
    const pts = ring(s);
    const v = i / (stations.length - 1);
    for (let j = 0; j < ringCount; j++) {
      positions.push(pts[j][0], pts[j][1], s.z);
      uvs.push(j / ringCount, v * 2.5);
    }
  }

  for (let i = 0; i < stations.length - 1; i++) {
    const rowA = i * ringCount;
    const rowB = (i + 1) * ringCount;
    for (let j = 0; j < ringCount; j++) {
      const nextJ = (j + 1) % ringCount;
      const a = rowA + j;
      const b = rowA + nextJ;
      const c = rowB + nextJ;
      const d = rowB + j;
      indices.push(a, d, c, a, c, b);
    }
  }

  // Cap front nose intake bezel (+Z)
  const noseCenterIdx = positions.length / 3;
  const firstS = stations[0];
  positions.push(0, (firstS.yTop + firstS.yBot) * 0.5, firstS.z);
  uvs.push(0.5, 0.0);
  for (let j = 0; j < ringCount; j++) {
    const nextJ = (j + 1) % ringCount;
    indices.push(noseCenterIdx, j, nextJ);
  }

  // Cap stern face (-Z)
  const sternCenterIdx = positions.length / 3;
  const lastS = stations[stations.length - 1];
  positions.push(0, (lastS.yTop + lastS.yBot) * 0.5, lastS.z);
  uvs.push(0.5, 1.0);
  const lastRow = (stations.length - 1) * ringCount;
  for (let j = 0; j < ringCount; j++) {
    const nextJ = (j + 1) % ringCount;
    indices.push(sternCenterIdx, lastRow + nextJ, lastRow + j);
  }

  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates high-visibility WebXR PBR CanvasTextures (512x512):
 *  - Weathered Gunmetal Titanium Armor (Albedo, Bump, Roughness, Subtle Cyan/Slate Emissive)
 *  - Chipped Industrial Yellow-Ochre / Amber Stripe Plating Albedo
 *  - Brushed Steel-Titanium Trim Plating Albedo
 *  - Additive Star-Burst Radial Flare Sprite Texture (256x256)
 */
function createProceduralTexturePack(T) {
  const tracked = [];
  if (typeof document === 'undefined') {
    return {
      armorAlbedo: null,
      armorBump: null,
      armorRough: null,
      armorEmissive: null,
      ochreAlbedo: null,
      steelAlbedo: null,
      flareTex: null,
      tracked
    };
  }

  const rand = createSeededRandom(7192026);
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
  const oCanvas = makeCanvas();
  const sCanvas = makeCanvas();

  const aCtx = aCanvas.getContext('2d');
  const bCtx = bCanvas.getContext('2d');
  const rCtx = rCanvas.getContext('2d');
  const eCtx = eCanvas.getContext('2d');
  const oCtx = oCanvas.getContext('2d');
  const sCtx = sCanvas.getContext('2d');

  // 1. Weathered Gunmetal-Slate Titanium Base (lifted so dark armor pops on #000000 space)
  const armorGrad = aCtx.createLinearGradient(0, 0, size, size);
  armorGrad.addColorStop(0.0, '#404854');
  armorGrad.addColorStop(0.45, '#545f6e');
  armorGrad.addColorStop(0.75, '#424b58');
  armorGrad.addColorStop(1.0, '#5f6b7c');
  aCtx.fillStyle = armorGrad;
  aCtx.fillRect(0, 0, size, size);

  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  rCtx.fillStyle = '#5e5e5e';
  rCtx.fillRect(0, 0, size, size);

  // Subtle dark slate-cyan self-illumination baseline for WebXR #000000 silhouette readability
  eCtx.fillStyle = '#1b222c';
  eCtx.fillRect(0, 0, size, size);

  // Signature Weathered Ochre-Amber Paint Map
  const ochreGrad = oCtx.createLinearGradient(0, 0, size, size);
  ochreGrad.addColorStop(0.0, '#b57e22');
  ochreGrad.addColorStop(0.45, '#dfa83a');
  ochreGrad.addColorStop(0.75, '#c68d2a');
  ochreGrad.addColorStop(1.0, '#e8b64c');
  oCtx.fillStyle = ochreGrad;
  oCtx.fillRect(0, 0, size, size);

  // Brushed Light Steel-Titanium Trim Map
  const steelGrad = sCtx.createLinearGradient(0, 0, size, size);
  steelGrad.addColorStop(0.0, '#8f9cac');
  steelGrad.addColorStop(0.5, '#ced8e6');
  steelGrad.addColorStop(1.0, '#7d8a9c');
  sCtx.fillStyle = steelGrad;
  sCtx.fillRect(0, 0, size, size);

  // 2. Directional brushed metal grain, combat scratches & paint chipping
  for (let i = 0; i < 680; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const len = 16 + rand() * 76;
    const alpha = 0.06 + rand() * 0.11;

    aCtx.strokeStyle = rand() > 0.36
      ? `rgba(210, 222, 238, ${alpha})`
      : `rgba(20, 24, 30, ${alpha * 1.25})`;
    aCtx.lineWidth = 1.2;
    aCtx.beginPath();
    aCtx.moveTo(x, y);
    aCtx.lineTo(x + len, y + (rand() - 0.5) * 2.4);
    aCtx.stroke();

    // Paint wear & metallic gunmetal chipping on ochre stripes
    oCtx.strokeStyle = rand() > 0.45
      ? `rgba(74, 82, 94, ${alpha * 1.85})`
      : `rgba(255, 236, 175, ${alpha * 1.15})`;
    oCtx.lineWidth = 1.6;
    oCtx.beginPath();
    oCtx.moveTo(x, y);
    oCtx.lineTo(x + len * 0.85, y + (rand() - 0.5) * 3.0);
    oCtx.stroke();

    sCtx.strokeStyle = rand() > 0.45
      ? `rgba(255, 255, 255, ${alpha * 1.3})`
      : `rgba(54, 64, 78, ${alpha * 1.1})`;
    sCtx.lineWidth = 1.1;
    sCtx.beginPath();
    sCtx.moveTo(x, y);
    sCtx.lineTo(x + len, y + (rand() - 0.5) * 1.8);
    sCtx.stroke();
  }

  // 3. Interlocking Industrial Interceptor Armor Panels, Rivets, Soot Streaks & Cyan Micro-Vents
  const tile = 128;
  for (let gx = 0; gx < size; gx += tile) {
    for (let gy = 0; gy < size; gy += tile) {
      const pad = 6;
      const bev = 14;
      const px = gx + pad;
      const py = gy + pad;
      const pw = tile - pad * 2;
      const ph = tile - pad * 2;

      const tracePlate = (ctx, inset = 0) => {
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

      // Deep armored seam trench
      tracePlate(aCtx, -2);
      aCtx.fillStyle = '#20262f';
      aCtx.fill();

      // Raised layered gunmetal steel panel
      tracePlate(aCtx, 3);
      const shift = Math.floor((rand() - 0.5) * 24);
      const rC = Math.max(54, Math.min(110, 76 + shift));
      const gC = Math.max(60, Math.min(118, 84 + shift));
      const bC = Math.max(70, Math.min(132, 96 + shift));
      aCtx.fillStyle = `rgb(${rC}, ${gC}, ${bC})`;
      aCtx.fill();

      // Sharp metallic worn-edge highlight
      aCtx.strokeStyle = 'rgba(204, 218, 236, 0.72)';
      aCtx.lineWidth = 2.0;
      aCtx.stroke();

      // Corner heavy armor bolts / rivets
      aCtx.fillStyle = 'rgba(222, 232, 244, 0.82)';
      const rOff = 14;
      [
        [px + rOff, py + rOff],
        [px + pw - rOff, py + rOff],
        [px + rOff, py + ph - rOff],
        [px + pw - rOff, py + ph - rOff]
      ].forEach(([rx, ry]) => {
        aCtx.beginPath();
        aCtx.arc(rx, ry, 2.2, 0, PI2);
        aCtx.fill();
      });

      // Ochre panel seams & edge wear
      tracePlate(oCtx, -1);
      oCtx.strokeStyle = 'rgba(42, 46, 54, 0.78)';
      oCtx.lineWidth = 3.2;
      oCtx.stroke();
      tracePlate(oCtx, 4);
      oCtx.strokeStyle = 'rgba(255, 224, 148, 0.65)';
      oCtx.lineWidth = 1.6;
      oCtx.stroke();

      // Steel contrast plate grid
      tracePlate(sCtx, -1);
      sCtx.strokeStyle = 'rgba(44, 52, 66, 0.72)';
      sCtx.lineWidth = 3.0;
      sCtx.stroke();
      tracePlate(sCtx, 4);
      sCtx.strokeStyle = 'rgba(255, 255, 255, 0.75)';
      sCtx.lineWidth = 1.6;
      sCtx.stroke();

      // Bump relief
      tracePlate(bCtx, -2);
      bCtx.fillStyle = '#242424';
      bCtx.fill();
      tracePlate(bCtx, 3);
      bCtx.fillStyle = '#d4d4d4';
      bCtx.fill();
      bCtx.strokeStyle = '#ffffff';
      bCtx.lineWidth = 2.4;
      bCtx.stroke();

      // Roughness variation (worn metallic edges, matte carbon grime)
      tracePlate(rCtx, 3);
      rCtx.fillStyle = '#707070';
      rCtx.fill();
      rCtx.strokeStyle = '#282828';
      rCtx.lineWidth = 3.0;
      rCtx.stroke();

      // Subtle electric-cyan & amber technical seam indicators
      eCtx.strokeStyle = 'rgba(98, 124, 152, 0.34)';
      eCtx.lineWidth = 1.4;
      tracePlate(eCtx, 3);
      eCtx.stroke();

      if (((gx / tile) + (gy / tile)) % 2 === 0) {
        eCtx.strokeStyle = 'rgba(56, 232, 255, 0.62)';
        eCtx.lineWidth = 2.0;
        eCtx.beginPath();
        eCtx.moveTo(px + 22, py + ph * 0.5);
        eCtx.lineTo(px + pw - 22, py + ph * 0.5);
        eCtx.stroke();
      } else {
        eCtx.strokeStyle = 'rgba(224, 168, 56, 0.42)';
        eCtx.lineWidth = 1.6;
        eCtx.beginPath();
        eCtx.moveTo(px + pw * 0.5, py + 24);
        eCtx.lineTo(px + pw * 0.5, py + ph - 24);
        eCtx.stroke();
      }
    }
  }

  // 4. Additive Radial Star-Burst Flare Texture (256x256)
  const fCanvas = makeCanvas(256, 256);
  const fCtx = fCanvas.getContext('2d');
  const cx = 128;
  const cy = 128;
  const rg = fCtx.createRadialGradient(cx, cy, 2, cx, cy, 122);
  rg.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
  rg.addColorStop(0.18, 'rgba(222, 250, 255, 0.94)');
  rg.addColorStop(0.45, 'rgba(56, 224, 255, 0.46)');
  rg.addColorStop(1.0, 'rgba(0, 0, 0, 0.0)');
  fCtx.fillStyle = rg;
  fCtx.fillRect(0, 0, 256, 256);

  // Crisp cross-star rays
  fCtx.save();
  fCtx.translate(cx, cy);
  for (let r = 0; r < 4; r++) {
    fCtx.rotate(Math.PI * 0.25);
    const rayLen = r % 2 === 0 ? 118 : 76;
    const rayW = r % 2 === 0 ? 10 : 6;
    const lg = fCtx.createLinearGradient(-rayLen, 0, rayLen, 0);
    lg.addColorStop(0.0, 'rgba(255,255,255,0)');
    lg.addColorStop(0.5, 'rgba(255,255,255,0.88)');
    lg.addColorStop(1.0, 'rgba(255,255,255,0)');
    fCtx.fillStyle = lg;
    fCtx.fillRect(-rayLen, -rayW * 0.5, rayLen * 2, rayW);
  }
  fCtx.restore();

  const wrapTex = (canvas, isSRGB = false, repeat = 2) => {
    const tex = new T.CanvasTexture(canvas);
    tex.wrapS = T.RepeatWrapping;
    tex.wrapT = T.RepeatWrapping;
    tex.repeat.set(repeat, repeat);
    if (isSRGB && 'SRGBColorSpace' in T) {
      tex.colorSpace = T.SRGBColorSpace;
    }
    tex.needsUpdate = true;
    tracked.push(tex);
    return tex;
  };

  const flareTex = new T.CanvasTexture(fCanvas);
  if ('SRGBColorSpace' in T) flareTex.colorSpace = T.SRGBColorSpace;
  flareTex.needsUpdate = true;
  tracked.push(flareTex);

  return {
    armorAlbedo: wrapTex(aCanvas, true, 2),
    armorBump: wrapTex(bCanvas, false, 2),
    armorRough: wrapTex(rCanvas, false, 2),
    armorEmissive: wrapTex(eCanvas, true, 2),
    ochreAlbedo: wrapTex(oCanvas, true, 2),
    steelAlbedo: wrapTex(sCanvas, true, 2),
    flareTex,
    tracked
  };
}

/**
 * Creates the Stage 7 Interceptor 1 (Universal) WebXR procedural model.
 */
export function createStage7Interceptor1(api = {}) {
  const T = (api && api.THREE) ? api.THREE : THREE;
  const sharedTexCache = (api && api.sharedTextures && typeof api.sharedTextures.get === 'function') ? api.sharedTextures : null;
  let texPack = sharedTexCache ? sharedTexCache.get('stage6::sector6_interceptor::texPack') : null;
  if (!texPack) {
    texPack = createProceduralTexturePack(T);
    if (sharedTexCache && texPack && Array.isArray(texPack.tracked)) {
      texPack.tracked.forEach((t, idx) => {
        if (t) {
          t.name = t.name || ('stage6_int_tex_' + idx);
          t.userData = t.userData || {};
          t.userData._isSharedAsset = true;
        }
      });
      sharedTexCache.set('stage6::sector6_interceptor::texPack', texPack);
    }
  }
  const trackedTextures = texPack.tracked;

  const rootGroup = new T.Group();
  rootGroup.name = 'Stage7Interceptor1_Root';
  rootGroup.userData.isProceduralEnemyGraphic = true;
  rootGroup.userData.proceduralEnemyKind = 'stage_7_interceptor_1';

  const bodyGroup = new T.Group();
  bodyGroup.name = 'Stage7Interceptor1_Body';
  bodyGroup.position.set(0, BASE_CENTER_Y, 0);
  rootGroup.add(bodyGroup);

  const decimateCtrl = createHexRadialDecimateDecal(T, bodyGroup, { rx: 3.28, ry: 1.04, rz: 3.28, subdiv: 6, radialMeters: 1.0, durationSeconds: 1.0, pooledDecals: Boolean(api && api.pooledDecals) });
  const setDecimateDecalEnabled = (enabled) => decimateCtrl.setEnabled(enabled);
  const triggerShieldDecimation = (dir = null, opts = {}) => decimateCtrl.trigger(dir, opts);
  const destructCtrl = createHullDestructDecal(T, bodyGroup, { hexCount: 380, radialMeters: 1.0, decimateDuration: 1.0, pooledDecals: Boolean(api && api.pooledDecals) });
  const setDestructDecalEnabled = (enabled) => destructCtrl.setEnabled(enabled);
  const triggerModelDestruct = (opts = {}) => destructCtrl.trigger(opts);

  // ===========================================================================
  // 1. SHARED HIGH-VISIBILITY GUNMETAL + OCHRE + CYAN PBR MATERIALS
  // ===========================================================================
  const gunmetalArmorMat = new T.MeshStandardMaterial({
    name: 'S7I1_WeatheredGunmetalArmor',
    color: 0x626e80,
    map: texPack.armorAlbedo,
    bumpMap: texPack.armorBump,
    bumpScale: 0.042,
    roughnessMap: texPack.armorRough,
    roughness: 0.38,
    metalness: 0.62,
    emissive: 0x222a36,
    emissiveMap: texPack.armorEmissive,
    emissiveIntensity: 0.68
  });

  const ochreArmorMat = new T.MeshStandardMaterial({
    name: 'S7I1_WeatheredOchreStripe',
    color: 0xe6ad3e,
    map: texPack.ochreAlbedo,
    bumpMap: texPack.armorBump,
    bumpScale: 0.032,
    roughnessMap: texPack.armorRough,
    roughness: 0.42,
    metalness: 0.36,
    emissive: 0x54380c,
    emissiveIntensity: 0.58
  });

  const darkSubframeMat = new T.MeshStandardMaterial({
    name: 'S7I1_DarkMechanicalChassis',
    color: 0x3b4452,
    roughness: 0.46,
    metalness: 0.70,
    emissive: 0x161c26,
    emissiveIntensity: 0.52
  });

  const steelTrimMat = new T.MeshStandardMaterial({
    name: 'S7I1_BrushedSteelBevel',
    color: 0xc2cedf,
    map: texPack.steelAlbedo,
    bumpMap: texPack.armorBump,
    bumpScale: 0.024,
    roughness: 0.28,
    metalness: 0.74,
    emissive: 0x2b3544,
    emissiveIntensity: 0.44
  });

  const copperPipeMat = new T.MeshStandardMaterial({
    name: 'S7I1_CopperCoolantPipes',
    color: 0xc97b46,
    roughness: 0.34,
    metalness: 0.78,
    emissive: 0x3d1e0c,
    emissiveIntensity: 0.46
  });

  const weaponBarrelMat = new T.MeshStandardMaterial({
    name: 'S7I1_AutocannonBarrelSteel',
    color: 0x7c8a9e,
    roughness: 0.30,
    metalness: 0.80,
    emissive: 0x1e2634,
    emissiveIntensity: 0.46
  });

  const canopyGlassMat = new T.MeshStandardMaterial({
    name: 'S7I1_ArmoredCanopyGlass',
    color: 0x162430,
    emissive: 0x12485c,
    emissiveIntensity: 0.85,
    roughness: 0.14,
    metalness: 0.86
  });

  const cyanPlasmaMat = new T.MeshStandardMaterial({
    name: 'S7I1_ElectricCyanCore',
    color: 0x6ef8ff,
    emissive: 0x00e5ff,
    emissiveIntensity: 2.35,
    roughness: 0.18,
    metalness: 0.14
  });

  const amberGlowMat = new T.MeshStandardMaterial({
    name: 'S7I1_AmberWeaponGlow',
    color: 0xffc852,
    emissive: 0xff9b1e,
    emissiveIntensity: 2.15,
    roughness: 0.22,
    metalness: 0.16
  });

  const redNavLightMat = new T.MeshStandardMaterial({
    name: 'S7I1_RedNavLight',
    color: 0xff3850,
    emissive: 0xff1634,
    emissiveIntensity: 2.40,
    roughness: 0.20,
    metalness: 0.10
  });

  const blueNavLightMat = new T.MeshStandardMaterial({
    name: 'S7I1_BlueNavLight',
    color: 0x4ca6ff,
    emissive: 0x1878ff,
    emissiveIntensity: 2.35,
    roughness: 0.20,
    metalness: 0.10
  });

  const ordnanceGlowMats = [];

  // ===========================================================================
  // 2. SLEEK NEEDLE-NOSE FUSELAGE, OCHRE STRIPES, COCKPIT, PIPING & DORSAL FIN
  // ===========================================================================
  const fuselageMesh = new T.Mesh(createLoftedInterceptorFuselage(T), gunmetalArmorMat);
  fuselageMesh.name = 'Hull_LoftedInterceptorFuselage';
  bodyGroup.add(fuselageMesh);

  // Sculpted central deck & stepped upper dorsal armor spine
  const centralDeck = new T.Mesh(
    buildSvgExtrude(T, SVG_PATHS.centralFuselageDeck, {
      depth: 0.18,
      bevelThickness: 0.036,
      bevelSize: 0.032,
      plane: 'XZ'
    }),
    gunmetalArmorMat
  );
  centralDeck.name = 'Hull_CentralArmoredDeck';
  centralDeck.position.set(0, 0.08, 0.0);
  bodyGroup.add(centralDeck);

  const dorsalSpine = new T.Mesh(
    buildSvgExtrude(T, SVG_PATHS.dorsalSpineArmor, {
      depth: 0.14,
      bevelThickness: 0.032,
      bevelSize: 0.026,
      plane: 'XZ'
    }),
    darkSubframeMat
  );
  dorsalSpine.name = 'Hull_DorsalSpineArmor';
  dorsalSpine.position.set(0, 0.26, -0.02);
  bodyGroup.add(dorsalSpine);

  // Ventral heavy chin keel beneath forward fuselage
  const ventralKeel = new T.Mesh(
    buildSvgExtrude(T, SVG_PATHS.ventralChinKeel, {
      depth: 0.36,
      bevelThickness: 0.03,
      bevelSize: 0.025,
      plane: 'ZY'
    }),
    darkSubframeMat
  );
  ventralKeel.name = 'Hull_VentralChinKeel';
  ventralKeel.position.set(0, -0.06, 0.0);
  bodyGroup.add(ventralKeel);

  // Forward recessed nose intake scoop & ochre nose cheek stripes (signature look from reference)
  const noseScoopFrame = new T.Mesh(new T.BoxGeometry(0.26, 0.11, 0.34), darkSubframeMat);
  noseScoopFrame.position.set(0, 0.00, 2.54);
  bodyGroup.add(noseScoopFrame);

  const noseStripeGeo = new T.BoxGeometry(0.14, 0.045, 1.38);
  const midCheekStripeGeo = new T.BoxGeometry(0.12, 0.04, 1.12);
  for (const side of [-1, 1]) {
    const noseStripe = new T.Mesh(noseStripeGeo, ochreArmorMat);
    noseStripe.position.set(side * 0.21, 0.10, 1.66);
    noseStripe.rotation.set(0.08, side * 0.15, side * -0.22);
    bodyGroup.add(noseStripe);

    const dorsalOchreRail = new T.Mesh(midCheekStripeGeo, ochreArmorMat);
    dorsalOchreRail.position.set(side * 0.34, 0.32, 0.20);
    dorsalOchreRail.rotation.set(0.04, side * 0.08, side * -0.18);
    bodyGroup.add(dorsalOchreRail);

    // Side fuselage armored intake cowls with dark louver grilles
    const cheekIntake = new T.Mesh(
      buildSvgExtrude(T, SVG_PATHS.cheekIntakeCowl, {
        depth: 0.18,
        bevelThickness: 0.025,
        bevelSize: 0.02,
        plane: 'ZY'
      }),
      gunmetalArmorMat
    );
    cheekIntake.position.set(side * 0.62, 0.00, 0.32);
    bodyGroup.add(cheekIntake);

    const intakeGrille = new T.Mesh(new T.BoxGeometry(0.14, 0.14, 0.22), darkSubframeMat);
    intakeGrille.position.set(side * 0.66, 0.00, 0.94);
    bodyGroup.add(intakeGrille);

    // Red & Blue tactical fuselage marker lights (matching reference flanks)
    const fwdBlueLight = new T.Mesh(new T.BoxGeometry(0.05, 0.045, 0.08), blueNavLightMat);
    fwdBlueLight.position.set(side * 0.39, 0.02, 1.34);
    bodyGroup.add(fwdBlueLight);

    const fwdRedLight = new T.Mesh(new T.BoxGeometry(0.05, 0.038, 0.14), redNavLightMat);
    fwdRedLight.position.set(side * 0.28, -0.02, 1.88);
    bodyGroup.add(fwdRedLight);

    const midRedLight = new T.Mesh(new T.BoxGeometry(0.05, 0.04, 0.12), redNavLightMat);
    midRedLight.position.set(side * 0.56, 0.18, 0.72);
    bodyGroup.add(midRedLight);

    const midBlueLight = new T.Mesh(new T.BoxGeometry(0.05, 0.04, 0.12), blueNavLightMat);
    midBlueLight.position.set(side * 0.54, 0.16, 0.92);
    bodyGroup.add(midBlueLight);
  }

  // Armored Low-Profile Cockpit Canopy & Glowing Electric-Cyan Horizontal Visor Slit
  const cockpitGroup = new T.Group();
  cockpitGroup.name = 'Cockpit_ArmoredVisor';
  cockpitGroup.position.set(0, 0.32, 0.76);
  bodyGroup.add(cockpitGroup);

  const canopyBody = new T.Mesh(new T.BoxGeometry(0.46, 0.16, 0.96), gunmetalArmorMat);
  canopyBody.position.set(0, 0.04, -0.14);
  canopyBody.rotation.x = 0.16;
  cockpitGroup.add(canopyBody);

  const canopyGlass = new T.Mesh(new T.BoxGeometry(0.42, 0.10, 0.44), canopyGlassMat);
  canopyGlass.position.set(0, 0.03, 0.26);
  canopyGlass.rotation.x = 0.26;
  cockpitGroup.add(canopyGlass);

  const cyanVisorSlit = new T.Mesh(new T.BoxGeometry(0.44, 0.036, 0.08), cyanPlasmaMat);
  cyanVisorSlit.position.set(0, 0.01, 0.44);
  cyanVisorSlit.rotation.x = 0.24;
  cockpitGroup.add(cyanVisorSlit);

  const canopyBrow = new T.Mesh(new T.BoxGeometry(0.48, 0.045, 0.54), steelTrimMat);
  canopyBrow.position.set(0, 0.10, 0.16);
  canopyBrow.rotation.x = 0.20;
  cockpitGroup.add(canopyBrow);

  // Dorsal Machinery Spine, Exposed Copper Coolant Conduits & Rear Mechanical Cylinders
  const dorsalReactorHump = new T.Mesh(new T.BoxGeometry(0.48, 0.18, 1.38), darkSubframeMat);
  dorsalReactorHump.position.set(0, 0.36, -0.68);
  bodyGroup.add(dorsalReactorHump);

  const dorsalHatch = new T.Mesh(new T.BoxGeometry(0.32, 0.08, 0.44), steelTrimMat);
  dorsalHatch.position.set(0, 0.47, -0.34);
  bodyGroup.add(dorsalHatch);

  const pipeGeo = new T.CylinderGeometry(0.034, 0.034, 1.48, 8);
  pipeGeo.rotateX(Math.PI * 0.5);
  const drumGeo = new T.CylinderGeometry(0.11, 0.11, 0.42, 12);
  drumGeo.rotateX(Math.PI * 0.5);
  for (const side of [-1, 1]) {
    // Exposed copper fuel/coolant pipes running along the upper aft spine
    const innerPipe = new T.Mesh(pipeGeo, copperPipeMat);
    innerPipe.position.set(side * 0.26, 0.39, -0.82);
    bodyGroup.add(innerPipe);

    const outerPipe = new T.Mesh(pipeGeo, copperPipeMat);
    outerPipe.scale.set(0.75, 0.75, 0.85);
    outerPipe.position.set(side * 0.38, 0.33, -0.94);
    bodyGroup.add(outerPipe);

    // Side mechanical pressure drums / turbo-compressors on aft fuselage shoulders
    const drum = new T.Mesh(drumGeo, steelTrimMat);
    drum.position.set(side * 0.54, 0.24, -0.78);
    bodyGroup.add(drum);

    const drumBand = new T.Mesh(new T.TorusGeometry(0.118, 0.022, 8, 14), darkSubframeMat);
    drumBand.position.set(side * 0.54, 0.24, -0.66);
    bodyGroup.add(drumBand);
  }

  // Swept Vertical Dorsal Tail Stabilizer Fin (center-aft, with ochre leading-edge stripe)
  const dorsalFin = new T.Mesh(
    buildSvgExtrude(T, SVG_PATHS.dorsalTailFin, {
      depth: 0.07,
      bevelThickness: 0.02,
      bevelSize: 0.016,
      plane: 'ZY'
    }),
    gunmetalArmorMat
  );
  dorsalFin.name = 'Tail_DorsalStabilizerFin';
  dorsalFin.position.set(0, 0.30, 0.0);
  bodyGroup.add(dorsalFin);

  const dorsalFinStripe = new T.Mesh(
    buildSvgExtrude(T, SVG_PATHS.dorsalFinOchreEdge, {
      depth: 0.082,
      bevelThickness: 0.01,
      bevelSize: 0.008,
      plane: 'ZY'
    }),
    ochreArmorMat
  );
  dorsalFinStripe.position.set(0, 0.30, 0.0);
  bodyGroup.add(dorsalFinStripe);

  // ===========================================================================
  // 3. SWEPT CRANKED-DELTA WINGS, OCHRE STRIPES & DUAL CYAN WING-ROOT NACELLES
  // ===========================================================================
  const nacelleBodyGeo = new T.CylinderGeometry(0.24, 0.26, 1.46, 14);
  nacelleBodyGeo.rotateX(Math.PI * 0.5);
  const nacelleCollarGeo = new T.TorusGeometry(0.25, 0.036, 8, 16);
  const intakeCoreGeo = new T.CircleGeometry(0.15, 14);
  const lowerIntakePodGeo = new T.CylinderGeometry(0.14, 0.16, 0.62, 12);
  lowerIntakePodGeo.rotateX(Math.PI * 0.5);

  const forwardIntakeCores = [];

  for (const side of [-1, 1]) {
    const mirror = side < 0;
    const tag = side > 0 ? 'Port' : 'Starboard';

    // Inner wing strake joining fuselage to nacelle
    const strake = new T.Mesh(
      buildSvgExtrude(T, SVG_PATHS.innerWingStrake, {
        depth: 0.13,
        bevelThickness: 0.028,
        bevelSize: 0.024,
        mirrorX: mirror,
        plane: 'XZ'
      }),
      gunmetalArmorMat
    );
    strake.name = `Wing_InnerStrake_${tag}`;
    strake.position.set(0, 0.00, 0.0);
    bodyGroup.add(strake);

    const strakeOchre = new T.Mesh(
      buildSvgExtrude(T, SVG_PATHS.innerStrakeOchreStripe, {
        depth: 0.148,
        bevelThickness: 0.01,
        bevelSize: 0.008,
        mirrorX: mirror,
        plane: 'XZ'
      }),
      ochreArmorMat
    );
    strakeOchre.position.set(0, 0.01, 0.0);
    bodyGroup.add(strakeOchre);

    // Outer swept wing panel
    const outerWing = new T.Mesh(
      buildSvgExtrude(T, SVG_PATHS.outerSweptWing, {
        depth: 0.10,
        bevelThickness: 0.024,
        bevelSize: 0.02,
        mirrorX: mirror,
        plane: 'XZ'
      }),
      gunmetalArmorMat
    );
    outerWing.name = `Wing_OuterSwept_${tag}`;
    outerWing.position.set(0, -0.02, 0.0);
    bodyGroup.add(outerWing);

    // Signature ochre racing stripe across the outer wing
    const wingOchre = new T.Mesh(
      buildSvgExtrude(T, SVG_PATHS.outerWingOchreStripe, {
        depth: 0.118,
        bevelThickness: 0.008,
        bevelSize: 0.008,
        mirrorX: mirror,
        plane: 'XZ'
      }),
      ochreArmorMat
    );
    wingOchre.position.set(0, -0.01, 0.0);
    bodyGroup.add(wingOchre);

    // Leading-edge brushed steel wing trim strip
    const leadingEdgeTrim = new T.Mesh(new T.BoxGeometry(1.18, 0.055, 0.08), steelTrimMat);
    leadingEdgeTrim.position.set(side * 2.02, -0.01, -0.20);
    bodyGroup.add(leadingEdgeTrim);

    // Twin Wing-Root Engine Nacelle with Signature Dual Glowing Cyan Forward Intake Cores
    const nacelle = new T.Group();
    nacelle.name = `EngineNacelle_WingRoot_${tag}`;
    nacelle.position.set(side * 1.36, -0.02, -0.84);
    bodyGroup.add(nacelle);

    const nacBody = new T.Mesh(nacelleBodyGeo, gunmetalArmorMat);
    nacelle.add(nacBody);

    const nacTopArmor = new T.Mesh(new T.BoxGeometry(0.32, 0.10, 1.12), darkSubframeMat);
    nacTopArmor.position.set(0, 0.22, -0.04);
    nacelle.add(nacTopArmor);

    // Red tactical light atop each wing-root nacelle (visible in reference image)
    const nacRedBeacon = new T.Mesh(new T.BoxGeometry(0.10, 0.045, 0.14), redNavLightMat);
    nacRedBeacon.position.set(0, 0.28, 0.18);
    nacelle.add(nacRedBeacon);

    // Forward upper glowing cyan intake ring & plasma core
    const upperCollar = new T.Mesh(nacelleCollarGeo, steelTrimMat);
    upperCollar.position.set(0, 0.03, 0.72);
    nacelle.add(upperCollar);

    const upperCore = new T.Mesh(intakeCoreGeo, cyanPlasmaMat);
    upperCore.position.set(0, 0.03, 0.74);
    nacelle.add(upperCore);
    forwardIntakeCores.push(upperCore);

    // Forward lower twin glowing cyan sub-intake pod (distinct dual-glow look on wing root!)
    const lowerPod = new T.Mesh(lowerIntakePodGeo, darkSubframeMat);
    lowerPod.position.set(0, -0.20, 0.44);
    nacelle.add(lowerPod);

    const lowerCollar = new T.Mesh(nacelleCollarGeo, steelTrimMat);
    lowerCollar.scale.setScalar(0.62);
    lowerCollar.position.set(0, -0.20, 0.74);
    nacelle.add(lowerCollar);

    const lowerCore = new T.Mesh(intakeCoreGeo, cyanPlasmaMat);
    lowerCore.scale.setScalar(0.64);
    lowerCore.position.set(0, -0.20, 0.76);
    nacelle.add(lowerCore);
    forwardIntakeCores.push(lowerCore);

    // Copper heat-exchange manifold on inboard side of nacelle
    const nacPipe = new T.Mesh(pipeGeo, copperPipeMat);
    nacPipe.scale.set(0.8, 0.8, 0.56);
    nacPipe.position.set(-side * 0.22, 0.12, -0.10);
    nacelle.add(nacPipe);
  }

  // ===========================================================================
  // 4. WEAPON HARDPOINTS (NOSE AUTOCANNONS, VENTRAL CANNONS, WINGTIP RAILS, UNDER-WING PODS)
  // ===========================================================================
  const noseBarrelGeo = new T.CylinderGeometry(0.032, 0.040, 0.96, 10);
  noseBarrelGeo.rotateX(Math.PI * 0.5);
  const ventralBarrelGeo = new T.CylinderGeometry(0.038, 0.048, 1.32, 10);
  ventralBarrelGeo.rotateX(Math.PI * 0.5);
  const wingtipBarrelGeo = new T.CylinderGeometry(0.036, 0.046, 1.18, 10);
  wingtipBarrelGeo.rotateX(Math.PI * 0.5);
  const rotaryBarrelGeo = new T.CylinderGeometry(0.022, 0.026, 0.58, 8);
  rotaryBarrelGeo.rotateX(Math.PI * 0.5);
  const muzzleCollarGeo = new T.TorusGeometry(0.048, 0.015, 6, 12);
  const muzzleCoreGeo = new T.CylinderGeometry(0.032, 0.032, 0.06, 8);
  muzzleCoreGeo.rotateX(Math.PI * 0.5);

  const animatedBarrels = [];
  const rotaryPods = [];

  for (const side of [-1, 1]) {
    const tag = side > 0 ? 'Port' : 'Starboard';

    // A) TWIN FORWARD NOSE LASER AUTOCANNONS (protruding past nose tip to z = +2.98m)
    const noseGun = new T.Group();
    noseGun.name = `Hardpoint_NoseAutocannon_${tag}`;
    noseGun.position.set(side * 0.24, -0.06, 2.38);
    bodyGroup.add(noseGun);

    const noseHousing = new T.Mesh(new T.BoxGeometry(0.14, 0.12, 0.48), darkSubframeMat);
    noseHousing.position.set(0, 0, -0.18);
    noseGun.add(noseHousing);

    const noseBarrelGrp = new T.Group();
    noseBarrelGrp.position.set(0, 0, 0.12);
    noseGun.add(noseBarrelGrp);

    const nBarrel = new T.Mesh(noseBarrelGeo, weaponBarrelMat);
    noseBarrelGrp.add(nBarrel);

    const nCollar = new T.Mesh(muzzleCollarGeo, steelTrimMat);
    nCollar.position.z = 0.44;
    noseBarrelGrp.add(nCollar);

    const nTip = new T.Mesh(muzzleCoreGeo, cyanPlasmaMat);
    nTip.position.z = 0.47;
    noseBarrelGrp.add(nTip);
    animatedBarrels.push({ group: noseBarrelGrp, baseZ: 0.12, laserIndex: side > 0 ? 0 : 1 });

    // B) TWIN UNDER-FUSELAGE HEAVY VENTRAL CHIN CANNONS (muzzle at z = +1.88m)
    const ventralGun = new T.Group();
    ventralGun.name = `Hardpoint_VentralHeavyCannon_${tag}`;
    ventralGun.position.set(side * 0.30, -0.34, 1.06);
    bodyGroup.add(ventralGun);

    const vPylon = new T.Mesh(new T.BoxGeometry(0.12, 0.18, 0.58), darkSubframeMat);
    vPylon.position.set(0, 0.12, -0.12);
    ventralGun.add(vPylon);

    const vHousing = new T.Mesh(new T.BoxGeometry(0.18, 0.16, 0.64), gunmetalArmorMat);
    vHousing.position.set(0, 0, -0.10);
    ventralGun.add(vHousing);

    const vBarrelGrp = new T.Group();
    vBarrelGrp.position.set(0, 0, 0.16);
    ventralGun.add(vBarrelGrp);

    const vBarrel = new T.Mesh(ventralBarrelGeo, weaponBarrelMat);
    vBarrelGrp.add(vBarrel);

    const vCoilA = new T.Mesh(muzzleCollarGeo, amberGlowMat);
    vCoilA.scale.setScalar(1.20);
    vCoilA.position.z = 0.32;
    vBarrelGrp.add(vCoilA);

    const vCoilB = new T.Mesh(muzzleCollarGeo, steelTrimMat);
    vCoilB.scale.setScalar(1.15);
    vCoilB.position.z = 0.62;
    vBarrelGrp.add(vCoilB);

    const vTip = new T.Mesh(muzzleCoreGeo, amberGlowMat);
    vTip.scale.setScalar(1.15);
    vTip.position.z = 0.65;
    vBarrelGrp.add(vTip);
    animatedBarrels.push({ group: vBarrelGrp, baseZ: 0.16, laserIndex: side > 0 ? 2 : 3 });

    // C) TWIN WINGTIP HEAVY RAIL-CANNON PODS (mounted on outer wingtips, muzzle at z = +0.56m)
    const tipPod = new T.Group();
    tipPod.name = `Hardpoint_WingtipRailCannon_${tag}`;
    tipPod.position.set(side * 2.62, -0.06, -0.36);
    bodyGroup.add(tipPod);

    const tipCowl = new T.Mesh(new T.BoxGeometry(0.20, 0.18, 0.94), gunmetalArmorMat);
    tipCowl.position.set(0, 0, -0.08);
    tipPod.add(tipCowl);

    const tipOchreCap = new T.Mesh(new T.BoxGeometry(0.22, 0.045, 0.42), ochreArmorMat);
    tipOchreCap.position.set(0, 0.095, -0.10);
    tipPod.add(tipOchreCap);

    const tipBarrelGrp = new T.Group();
    tipBarrelGrp.position.set(0, 0, 0.34);
    tipPod.add(tipBarrelGrp);

    // Main long outer rail barrel + shorter upper companion barrel (exact reference profile)
    const tipMainBarrel = new T.Mesh(wingtipBarrelGeo, weaponBarrelMat);
    tipMainBarrel.position.set(0, -0.02, 0.0);
    tipBarrelGrp.add(tipMainBarrel);

    const tipUpperBarrel = new T.Mesh(noseBarrelGeo, weaponBarrelMat);
    tipUpperBarrel.scale.set(0.85, 0.85, 0.72);
    tipUpperBarrel.position.set(-side * 0.06, 0.055, -0.10);
    tipBarrelGrp.add(tipUpperBarrel);

    const tipCollar = new T.Mesh(muzzleCollarGeo, steelTrimMat);
    tipCollar.scale.setScalar(1.10);
    tipCollar.position.set(0, -0.02, 0.54);
    tipBarrelGrp.add(tipCollar);

    const tipMuzzle = new T.Mesh(muzzleCoreGeo, cyanPlasmaMat);
    tipMuzzle.scale.setScalar(1.10);
    tipMuzzle.position.set(0, -0.02, 0.58);
    tipBarrelGrp.add(tipMuzzle);
    animatedBarrels.push({ group: tipBarrelGrp, baseZ: 0.34, laserIndex: side > 0 ? 4 : 5 });

    // D) TWIN UNDER-WING ROTARY / MICRO-MISSILE ORDNANCE PODS (beneath outer wings, z = +0.14m)
    const ordPod = new T.Group();
    ordPod.name = `Hardpoint_UnderwingOrdnancePod_${tag}`;
    ordPod.position.set(side * 1.74, -0.26, -0.34);
    bodyGroup.add(ordPod);

    const ordPylon = new T.Mesh(new T.BoxGeometry(0.10, 0.22, 0.48), darkSubframeMat);
    ordPylon.position.set(0, 0.14, 0.0);
    ordPod.add(ordPylon);

    const ordHousing = new T.Mesh(new T.CylinderGeometry(0.13, 0.14, 0.62, 10), gunmetalArmorMat);
    ordHousing.rotation.x = Math.PI * 0.5;
    ordPod.add(ordHousing);

    const ordCluster = new T.Group();
    ordCluster.position.set(0, 0, 0.26);
    ordPod.add(ordCluster);

    const ordGlowMat = new T.MeshStandardMaterial({
      color: 0xff9238,
      emissive: 0xff6218,
      emissiveIntensity: 2.2,
      roughness: 0.22,
      metalness: 0.18
    });
    ordnanceGlowMats.push(ordGlowMat);

    const tubeOffsets = [
      [ 0.055,  0.040],
      [-0.055,  0.040],
      [ 0.055, -0.045],
      [-0.055, -0.045]
    ];
    for (let tIdx = 0; tIdx < tubeOffsets.length; tIdx++) {
      const [tx, ty] = tubeOffsets[tIdx];
      const tube = new T.Mesh(rotaryBarrelGeo, weaponBarrelMat);
      tube.position.set(tx, ty, 0.0);
      ordCluster.add(tube);

      const tGlow = new T.Mesh(muzzleCoreGeo, ordGlowMat);
      tGlow.scale.setScalar(0.65);
      tGlow.position.set(tx, ty, 0.28);
      ordCluster.add(tGlow);
    }
    rotaryPods.push({ group: ordCluster, side, missileIndex: side > 0 ? 0 : 1 });
  }

  // ===========================================================================
  // 5. QUAD REAR CYAN PLASMA AFTERBURNER THRUSTERS & ION WAKE PARTICLES (-Z)
  // ===========================================================================
  const thrusterUniforms = {
    uTime: { value: 0.0 },
    uWeaponLoad: { value: 0.0 }
  };
  const thrusterCoreMat = new T.ShaderMaterial({
    name: 'S7I1_QuadCyanThrusterShader',
    uniforms: thrusterUniforms,
    side: T.DoubleSide,
    transparent: true,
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
        float swirl = 0.5 + 0.5 * sin(ang * 6.0 - uTime * 12.0 + r * 9.0);
        float core = exp(-r * r * 2.3);
        vec3 outerCol = vec3(0.05, 0.58, 0.95);
        vec3 midCol = vec3(0.24, 0.95, 1.0);
        vec3 hotCol = vec3(0.96, 0.99, 1.0);
        vec3 col = mix(outerCol, midCol, clamp(0.48 + 0.42 * swirl + 0.22 * uWeaponLoad, 0.0, 1.0));
        col = mix(col, hotCol, core * 0.94);
        float alpha = smoothstep(1.04, 0.70, r);
        gl_FragColor = vec4(col * (1.28 + 0.42 * uWeaponLoad), alpha);
      }
    `
  });

  const enginePlumeMat = new T.MeshBasicMaterial({
    color: 0x38efff,
    transparent: true,
    opacity: 0.54,
    blending: T.AdditiveBlending,
    depthWrite: false,
    side: T.DoubleSide
  });
  const engineInnerPlumeMat = new T.MeshBasicMaterial({
    color: 0xd8fdff,
    transparent: true,
    opacity: 0.78,
    blending: T.AdditiveBlending,
    depthWrite: false,
    side: T.DoubleSide
  });

  const thrusterBellGeo = new T.CylinderGeometry(0.25, 0.30, 0.58, 14, 1, true);
  thrusterBellGeo.rotateX(Math.PI * 0.5);
  const thrusterLipGeo = new T.TorusGeometry(0.28, 0.036, 8, 16);
  const thrusterDiskGeo = new T.CircleGeometry(0.23, 16);
  const plumeOuterGeo = new T.ConeGeometry(0.24, 1.85, 12, 1, true);
  plumeOuterGeo.rotateX(-Math.PI * 0.5);
  plumeOuterGeo.translate(0, 0, -0.925);
  const plumeInnerGeo = new T.ConeGeometry(0.13, 1.15, 10, 1, true);
  plumeInnerGeo.rotateX(-Math.PI * 0.5);
  plumeInnerGeo.translate(0, 0, -0.575);

  const thrusterConfigs = [
    { x:  0.46, y:  0.08, z: -2.18, scale: 1.04, phase: 0.0 },
    { x: -0.46, y:  0.08, z: -2.18, scale: 1.04, phase: 1.5 },
    { x:  1.36, y: -0.02, z: -1.62, scale: 0.84, phase: 3.1 },
    { x: -1.36, y: -0.02, z: -1.62, scale: 0.84, phase: 4.6 }
  ];

  const enginePlumes = [];
  for (let i = 0; i < thrusterConfigs.length; i++) {
    const tc = thrusterConfigs[i];
    const tGrp = new T.Group();
    tGrp.position.set(tc.x, tc.y, tc.z);
    tGrp.scale.setScalar(tc.scale);
    bodyGroup.add(tGrp);

    const bell = new T.Mesh(thrusterBellGeo, darkSubframeMat);
    bell.position.z = 0.20;
    tGrp.add(bell);

    const lip = new T.Mesh(thrusterLipGeo, steelTrimMat);
    lip.position.z = -0.10;
    tGrp.add(lip);

    const cyanRing = new T.Mesh(thrusterLipGeo, cyanPlasmaMat);
    cyanRing.scale.setScalar(0.84);
    cyanRing.position.z = -0.04;
    tGrp.add(cyanRing);

    const coreDisk = new T.Mesh(thrusterDiskGeo, thrusterCoreMat);
    coreDisk.rotation.y = Math.PI;
    coreDisk.position.z = -0.06;
    tGrp.add(coreDisk);

    const plumeGrp = new T.Group();
    plumeGrp.position.z = -0.10;
    const pOut = new T.Mesh(plumeOuterGeo, enginePlumeMat);
    const pIn = new T.Mesh(plumeInnerGeo, engineInnerPlumeMat);
    pOut.userData.noShadow = true;
    pIn.userData.noShadow = true;
    plumeGrp.add(pOut, pIn);
    tGrp.add(plumeGrp);

    enginePlumes.push({ group: plumeGrp, phase: tc.phase });
  }

  // Streaming Aft Cyan Ion-Wake Particles behind the quad thrusters
  const wakeCount = 56;
  const wakeGeo = new T.BufferGeometry();
  const wakePositions = new Float32Array(wakeCount * 3);
  const wakeRand = createSeededRandom(778899);
  const wakeSeeds = [];
  for (let i = 0; i < wakeCount; i++) {
    wakeSeeds.push({
      engIdx: i % thrusterConfigs.length,
      u: wakeRand(),
      speed: 2.2 + wakeRand() * 2.0,
      rad: 0.04 + wakeRand() * 0.16,
      ang: wakeRand() * PI2
    });
  }
  wakeGeo.setAttribute('position', new T.BufferAttribute(wakePositions, 3));
  const wakeMat = new T.PointsMaterial({
    color: 0x62f4ff,
    size: 0.13,
    transparent: true,
    opacity: 0.86,
    blending: T.AdditiveBlending,
    depthWrite: false
  });
  const wakePoints = new T.Points(wakeGeo, wakeMat);
  wakePoints.name = 'FX_ThrusterCyanIonWake';
  wakePoints.userData.noShadow = true;
  wakePoints.frustumCulled = false;
  bodyGroup.add(wakePoints);

  // Lightweight WebXR local tactical lighting (kept strictly to 2 PointLights)
  const hullRimLight = new T.PointLight(0x38e8ff, 2.2, 8.5, 1.8);
  hullRimLight.position.set(0, 0.95, -0.45);
  bodyGroup.add(hullRimLight);

  const weaponMuzzleLight = new T.PointLight(0x4cf0ff, 0.0, 15.0, 1.7);
  weaponMuzzleLight.position.set(0, -0.08, 2.85);
  bodyGroup.add(weaponMuzzleLight);

  // ===========================================================================
  // 6. SHARED POOLED GEOMETRIES FOR 28.0-METER WEAPON DECAL SYSTEMS
  // ===========================================================================
  const sharedDecalControlGeo = new T.PlaneGeometry(0.16, 0.16);

  const sharedBeamSheathGeo = new T.CylinderGeometry(0.085, 0.145, LASER_RANGE, 10, 1, true);
  sharedBeamSheathGeo.rotateX(Math.PI * 0.5);
  sharedBeamSheathGeo.translate(0, 0, LASER_RANGE * 0.5);

  const sharedBeamCoreGeo = new T.CylinderGeometry(0.038, 0.056, LASER_RANGE, 8, 1, true);
  sharedBeamCoreGeo.rotateX(Math.PI * 0.5);
  sharedBeamCoreGeo.translate(0, 0, LASER_RANGE * 0.5);

  const sharedBoltOuterGeo = new T.CylinderGeometry(0.068, 0.098, 1.0, 8, 1, false);
  sharedBoltOuterGeo.rotateX(Math.PI * 0.5);
  const sharedBoltCoreGeo = new T.CylinderGeometry(0.030, 0.044, 1.0, 6, 1, false);
  sharedBoltCoreGeo.rotateX(Math.PI * 0.5);

  const sharedFlarePlaneGeo = new T.PlaneGeometry(1.06, 1.06);
  const sharedRingGeo = new T.TorusGeometry(0.28, 0.032, 8, 18);
  const sharedImpactOrbGeo = new T.SphereGeometry(0.32, 12, 10);

  // Shared 3D Micro-Missile Ordnance geometry parts
  const missileBodyGeo = new T.CylinderGeometry(0.050, 0.064, 0.74, 8);
  missileBodyGeo.rotateX(Math.PI * 0.5);
  const missileNoseGeo = new T.ConeGeometry(0.050, 0.28, 8);
  missileNoseGeo.rotateX(Math.PI * 0.5);
  const missileFinGeo = new T.BoxGeometry(0.21, 0.016, 0.19);
  const missilePlumeGeo = new T.ConeGeometry(0.078, 1.15, 8, 1, true);
  missilePlumeGeo.rotateX(-Math.PI * 0.5);
  missilePlumeGeo.translate(0, 0, -0.575);

  const missileHullMat = new T.MeshStandardMaterial({
    name: 'S7I1_OrdnanceMissileHull',
    color: 0xcad6e6,
    roughness: 0.30,
    metalness: 0.72,
    emissive: 0x2d323e,
    emissiveIntensity: 0.52
  });
  const missileWarheadMat = new T.MeshStandardMaterial({
    name: 'S7I1_OrdnanceWarheadOchre',
    color: 0xffa838,
    emissive: 0xff6e1a,
    emissiveIntensity: 2.25,
    roughness: 0.24,
    metalness: 0.20
  });

  // ===========================================================================
  // 7. EXACT 28.0-METER DECAL-CONTROLLED LASER / AUTOCANNON / RAIL SYSTEMS (x6)
  // ===========================================================================
  const laserConfigs = [
    {
      id: 'port_nose_autocannon',
      decalName: laserDecalNames[0],
      pos: [0.24, -0.06, 2.98],
      primaryColor: new T.Color(0x1ceeff),
      accentColor: new T.Color(0xffc048),
      mode: 'autocannon',
      scale: 0.88,
      stagger: 0.00
    },
    {
      id: 'starboard_nose_autocannon',
      decalName: laserDecalNames[1],
      pos: [-0.24, -0.06, 2.98],
      primaryColor: new T.Color(0x1ceeff),
      accentColor: new T.Color(0xffc048),
      mode: 'autocannon',
      scale: 0.88,
      stagger: 0.50
    },
    {
      id: 'port_ventral_heavy_cannon',
      decalName: laserDecalNames[2],
      pos: [0.30, -0.34, 1.88],
      primaryColor: new T.Color(0xffad32),
      accentColor: new T.Color(0x32f0ff),
      mode: 'heavy_plasma',
      scale: 1.08,
      stagger: 0.17
    },
    {
      id: 'starboard_ventral_heavy_cannon',
      decalName: laserDecalNames[3],
      pos: [-0.30, -0.34, 1.88],
      primaryColor: new T.Color(0xffad32),
      accentColor: new T.Color(0x32f0ff),
      mode: 'heavy_plasma',
      scale: 1.08,
      stagger: 0.67
    },
    {
      id: 'port_wingtip_rail_cannon',
      decalName: laserDecalNames[4],
      pos: [2.62, -0.08, 0.56],
      primaryColor: new T.Color(0x00e5ff),
      accentColor: new T.Color(0xffaa30),
      mode: 'railgun',
      scale: 0.96,
      stagger: 0.33
    },
    {
      id: 'starboard_wingtip_rail_cannon',
      decalName: laserDecalNames[5],
      pos: [-2.62, -0.08, 0.56],
      primaryColor: new T.Color(0x00e5ff),
      accentColor: new T.Color(0xffaa30),
      mode: 'railgun',
      scale: 0.96,
      stagger: 0.83
    }
  ];

  const laserSystems = [];
  let _lastElapsed = 0.0;

  function createLaserDecalSystem(cfg, idx) {
    const decalControlMat = new T.MeshBasicMaterial({
      name: `${cfg.decalName}_ControlMat`,
      color: cfg.primaryColor,
      transparent: true,
      opacity: 1.0,
      blending: T.AdditiveBlending,
      depthWrite: false,
      side: T.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1
    });

    const decalMesh = new T.Mesh(sharedDecalControlGeo, decalControlMat);
    decalMesh.name = cfg.decalName;
    decalMesh.position.set(cfg.pos[0], cfg.pos[1], cfg.pos[2] - 0.05);
    decalMesh.userData.isDecal = true;
    decalMesh.userData.decalType = 'burn';
    decalMesh.userData.weaponCategory = 'laser';
    decalMesh.userData.weaponId = cfg.id;
    decalMesh.userData.laserRange = LASER_RANGE;
    decalMesh.castShadow = false;
    decalMesh.receiveShadow = false;
    bodyGroup.add(decalMesh);

    // 28.0m Laser/Cannon FX assembly — collapsed at creation for clean Box3 hull framing
    const fxGroup = new T.Group();
    fxGroup.name = `${cfg.decalName}_FX_28m`;
    fxGroup.position.set(0, 0, 0.05);
    fxGroup.scale.setScalar(0.0001);
    fxGroup.visible = false;
    decalMesh.add(fxGroup);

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
          float waveA = 0.5 + 0.5 * sin(dist * 38.0 - uTime * 32.0 + uPhase);
          float waveB = 0.5 + 0.5 * sin(dist * 76.0 - uTime * 56.0 - vUv.x * 12.566);
          float env = smoothstep(0.0, 0.02, dist) * smoothstep(1.0, 0.96, dist);
          vec3 hotCore = vec3(0.98, 0.99, 1.0);
          vec3 col = mix(uColorA, uColorB, 0.30 * waveB);
          col = mix(col, hotCore, 0.48 * pow(waveA, 2.3));
          float alpha = (0.30 + 0.56 * waveA * (0.65 + 0.35 * waveB)) * env * uIntensity;
          gl_FragColor = vec4(col, alpha);
        }
      `
    });

    const beamMesh = new T.Mesh(sharedBeamSheathGeo, beamShaderMat);
    beamMesh.scale.set(cfg.scale, cfg.scale, 1.0);
    beamMesh.userData.noShadow = true;
    beamMesh.frustumCulled = false;
    fxGroup.add(beamMesh);

    const coreBeamMat = new T.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.74,
      blending: T.AdditiveBlending,
      depthWrite: false
    });
    const coreBeam = new T.Mesh(sharedBeamCoreGeo, coreBeamMat);
    coreBeam.scale.set(cfg.scale * 0.85, cfg.scale * 0.85, 1.0);
    coreBeam.userData.noShadow = true;
    coreBeam.frustumCulled = false;
    fxGroup.add(coreBeam);

    // High-velocity staggered bolts traveling exact 0.0m -> 28.0m along +Z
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
    const bolts = [];
    for (let b = 0; b < LASER_BOLTS_PER_CANNON; b++) {
      const grp = new T.Group();
      const outer = new T.Mesh(sharedBoltOuterGeo, boltOuterMat);
      const core = new T.Mesh(sharedBoltCoreGeo, boltCoreMat);
      outer.userData.noShadow = true;
      core.userData.noShadow = true;
      outer.frustumCulled = false;
      core.frustumCulled = false;
      grp.add(outer, core);
      fxGroup.add(grp);
      bolts.push({ group: grp, phaseOffset: b / LASER_BOLTS_PER_CANNON });
    }

    // Muzzle flash & recoil shockwave ring at z = 0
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
    mfA.userData.noShadow = true;
    mfB.userData.noShadow = true;
    mfA.frustumCulled = false;
    mfB.frustumCulled = false;
    muzzleFlare.add(mfA, mfB);
    muzzleFlare.position.set(0, 0, 0.06);
    fxGroup.add(muzzleFlare);

    const launchRingMat = new T.MeshBasicMaterial({
      color: cfg.accentColor,
      transparent: true,
      opacity: 0.88,
      blending: T.AdditiveBlending,
      depthWrite: false
    });
    const launchRing = new T.Mesh(sharedRingGeo, launchRingMat);
    launchRing.position.set(0, 0, 0.08);
    launchRing.userData.noShadow = true;
    launchRing.frustumCulled = false;
    fxGroup.add(launchRing);

    // Exact 28.0m terminal burn impact flash & expanding ring
    const impactGroup = new T.Group();
    impactGroup.position.set(0, 0, LASER_RANGE);
    fxGroup.add(impactGroup);

    const impactOrbMat = new T.MeshBasicMaterial({
      color: 0xffffff,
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
      opacity: 0.95,
      blending: T.AdditiveBlending,
      depthWrite: false,
      side: T.DoubleSide
    });
    const ifA = new T.Mesh(sharedFlarePlaneGeo, impactFlareMat);
    const ifB = new T.Mesh(sharedFlarePlaneGeo, impactFlareMat);
    ifB.rotation.x = Math.PI * 0.5;
    ifA.scale.setScalar(1.8);
    ifB.scale.setScalar(1.8);
    ifA.userData.noShadow = true;
    ifB.userData.noShadow = true;
    ifA.frustumCulled = false;
    ifB.frustumCulled = false;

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
    impactGroup.add(impactOrb, ifA, ifB, impactRing);

    // Ionization sparks along the 0..28.0m fire lane
    const spGeo = new T.BufferGeometry();
    const spPos = new Float32Array(LASER_SPARKS_PER_CANNON * 3);
    const spRand = createSeededRandom(7100 + idx * 541);
    const spSeeds = [];
    for (let s = 0; s < LASER_SPARKS_PER_CANNON; s++) {
      spSeeds.push({
        u: spRand(),
        speed: 1.6 + spRand() * 1.4,
        rad: 0.08 + spRand() * 0.22,
        ang: spRand() * PI2
      });
    }
    spGeo.setAttribute('position', new T.BufferAttribute(spPos, 3));
    const spMat = new T.PointsMaterial({
      color: cfg.accentColor,
      size: 0.13,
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
      boltOuterMat,
      boltCoreMat,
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

    sys.fxGroup.scale.set(1, 1, 1);
    sys.beamUniforms.uTime.value = elapsed;
    sys.beamUniforms.uIntensity.value = fireLevel * (0.85 + 0.18 * Math.sin(elapsed * 16.0 + sys.index));
    sys.coreBeamMat.opacity = 0.68 * fireLevel;
    sys.boltOuterMat.opacity = 0.94 * fireLevel;
    sys.boltCoreMat.opacity = 0.99 * fireLevel;

    let peakMuzzle = 0.0;
    let bestMuzzleU = 1.0;
    let peakImpact = 0.0;
    let bestImpactP = 0.0;

    const FLIGHT_FRAC = 0.88;
    const BOLT_LEN = 2.75;

    for (let b = 0; b < LASER_BOLTS_PER_CANNON; b++) {
      const bolt = sys.bolts[b];
      const u = (baseSubPhase + bolt.phaseOffset + sys.cfg.stagger) % 1.0;
      if (u < FLIGHT_FRAC) {
        const f = u / FLIGHT_FRAC;
        const tipZ = f * LASER_RANGE;
        const tailZ = Math.max(0.0, tipZ - BOLT_LEN);
        const segLen = Math.max(0.12, tipZ - tailZ);
        const midZ = (tipZ + tailZ) * 0.5;
        bolt.group.visible = true;
        bolt.group.position.set(0, 0, midZ);
        bolt.group.scale.set(s, s, segLen);

        if (f < 0.14) {
          const mU = f / 0.14;
          const mPulse = Math.sin(mU * Math.PI);
          if (mPulse > peakMuzzle) {
            peakMuzzle = mPulse;
            bestMuzzleU = mU;
          }
        }
      } else {
        bolt.group.visible = false;
        const ip = (u - FLIGHT_FRAC) / (1.0 - FLIGHT_FRAC);
        const iPulse = Math.sin(ip * Math.PI);
        if (iPulse > peakImpact) {
          peakImpact = iPulse;
          bestImpactP = ip;
        }
      }
    }

    sys.lastMuzzlePulse = peakMuzzle * fireLevel;

    const mAct = Math.max(0.28, peakMuzzle) * fireLevel;
    sys.muzzleFlare.visible = mAct > 0.01;
    sys.muzzleFlare.rotation.z = elapsed * 14.0 + sys.index;
    sys.muzzleFlare.scale.setScalar((0.52 + 0.82 * peakMuzzle) * s);
    sys.muzzleFlareMat.opacity = mAct * 0.96;

    sys.launchRing.visible = peakMuzzle > 0.02;
    sys.launchRing.position.z = 0.06 + bestMuzzleU * 1.40;
    sys.launchRing.scale.setScalar((0.42 + bestMuzzleU * 1.55) * s);
    sys.launchRingMat.opacity = (1.0 - bestMuzzleU) * 0.86 * fireLevel;

    const iAct = Math.max(0.22, peakImpact) * fireLevel;
    sys.impactGroup.visible = iAct > 0.01;
    sys.impactOrb.scale.setScalar((0.62 + bestImpactP * 1.60) * s);
    sys.impactOrbMat.opacity = (1.0 - bestImpactP * 0.72) * 0.92 * fireLevel;
    sys.impactRing.scale.setScalar((0.72 + bestImpactP * 2.95) * s);
    sys.impactRingMat.opacity = (1.0 - bestImpactP) * 0.90 * fireLevel;
    sys.impactFlareMat.opacity = iAct * 0.94;
    sys.impactGroup.rotation.z = -elapsed * 10.0 + sys.index;

    const normT = cycleT / duration;
    for (let i = 0; i < LASER_SPARKS_PER_CANNON; i++) {
      const sd = sys.spSeeds[i];
      const f = (sd.u + normT * sd.speed * LASER_BURSTS_PER_LOOP) % 1.0;
      const z = f * LASER_RANGE;
      const ang = sd.ang + elapsed * 8.0;
      const rad = sd.rad * (0.45 + 0.75 * Math.sin(f * Math.PI));
      const p3 = i * 3;
      sys.spPosArr[p3] = Math.cos(ang) * rad;
      sys.spPosArr[p3 + 1] = Math.sin(ang) * rad;
      sys.spPosArr[p3 + 2] = z;
    }
    sys.spPosAttr.needsUpdate = true;
    sys.spMat.opacity = 0.88 * fireLevel;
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
    }
    refreshWeaponLights();
    updateWeaponFlags();
  }

  for (let i = 0; i < laserConfigs.length; i++) {
    createLaserDecalSystem(laserConfigs[i], i);
  }

  // ===========================================================================
  // 8. EXACT 28.0-METER DECAL-CONTROLLED UNDER-WING ORDNANCE POD SYSTEMS (x2)
  // ===========================================================================
  const missileLaneConfigs = [
    {
      id: 'port_underwing_ordnance_pod',
      decalName: missileDecalNames[0],
      pos: [1.74, -0.26, 0.22],
      arcX: 0.56,
      arcY: -0.34,
      primaryColor: new T.Color(0xff8c28),
      accentColor: new T.Color(0x38f0ff),
      stagger: 0.00
    },
    {
      id: 'starboard_underwing_ordnance_pod',
      decalName: missileDecalNames[1],
      pos: [-1.74, -0.26, 0.22],
      arcX: -0.56,
      arcY: -0.34,
      primaryColor: new T.Color(0xff8c28),
      accentColor: new T.Color(0x38f0ff),
      stagger: 0.50
    }
  ];

  const missileSystems = [];

  function buildOrdnanceMissileMesh(plumeMat) {
    const grp = new T.Group();
    const body = new T.Mesh(missileBodyGeo, missileHullMat);
    const nose = new T.Mesh(missileNoseGeo, missileWarheadMat);
    nose.position.z = 0.50;
    const finH = new T.Mesh(missileFinGeo, ochreArmorMat);
    finH.position.z = -0.24;
    const finV = new T.Mesh(missileFinGeo, ochreArmorMat);
    finV.rotation.z = Math.PI * 0.5;
    finV.position.z = -0.24;
    const plume = new T.Mesh(missilePlumeGeo, plumeMat);
    plume.position.z = -0.38;

    [body, nose, finH, finV, plume].forEach((m) => {
      m.userData.noShadow = true;
      m.frustumCulled = false;
    });
    grp.add(body, nose, finH, finV, plume);
    return { group: grp, plume };
  }

  function createMissileDecalSystem(cfg, idx) {
    const decalControlMat = new T.MeshBasicMaterial({
      name: `${cfg.decalName}_ControlMat`,
      color: cfg.primaryColor,
      transparent: true,
      opacity: 1.0,
      blending: T.AdditiveBlending,
      depthWrite: false,
      side: T.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1
    });

    const decalMesh = new T.Mesh(sharedDecalControlGeo, decalControlMat);
    decalMesh.name = cfg.decalName;
    decalMesh.position.set(cfg.pos[0], cfg.pos[1], cfg.pos[2] - 0.05);
    decalMesh.userData.isDecal = true;
    decalMesh.userData.decalType = 'strike';
    decalMesh.userData.weaponCategory = 'missile';
    decalMesh.userData.weaponId = cfg.id;
    decalMesh.userData.missileRange = MISSILE_RANGE;
    decalMesh.castShadow = false;
    decalMesh.receiveShadow = false;
    bodyGroup.add(decalMesh);

    const missileAssembly = new T.Group();
    missileAssembly.name = `${cfg.decalName}_FX_28m`;
    missileAssembly.position.set(0, 0, 0.05);
    missileAssembly.scale.setScalar(0.0001);
    missileAssembly.visible = false;
    decalMesh.add(missileAssembly);

    const plumeMat = new T.MeshBasicMaterial({
      color: cfg.accentColor,
      transparent: true,
      opacity: 0.86,
      blending: T.AdditiveBlending,
      depthWrite: false,
      side: T.DoubleSide
    });

    const missiles = [];
    for (let m = 0; m < MISSILES_PER_LANE; m++) {
      const built = buildOrdnanceMissileMesh(plumeMat);
      missileAssembly.add(built.group);
      missiles.push({
        group: built.group,
        plume: built.plume,
        phaseOffset: m / MISSILES_PER_LANE
      });
    }

    // Launch muzzle flare & shockwave ring at pod face (z = 0)
    const muzzleFlareMat = new T.MeshBasicMaterial({
      color: cfg.primaryColor,
      map: texPack.flareTex,
      transparent: true,
      opacity: 0.96,
      blending: T.AdditiveBlending,
      depthWrite: false,
      side: T.DoubleSide
    });
    const muzzleFlare = new T.Mesh(sharedFlarePlaneGeo, muzzleFlareMat);
    muzzleFlare.position.set(0, 0, 0.08);
    muzzleFlare.userData.noShadow = true;
    muzzleFlare.frustumCulled = false;
    missileAssembly.add(muzzleFlare);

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
    missileAssembly.add(launchRing);

    // Exact 28.0m terminal ordnance detonation
    const detGroup = new T.Group();
    detGroup.position.set(0, 0, MISSILE_RANGE);
    missileAssembly.add(detGroup);

    const detCoreMat = new T.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.95,
      blending: T.AdditiveBlending,
      depthWrite: false
    });
    const detCore = new T.Mesh(sharedImpactOrbGeo, detCoreMat);
    detCore.userData.noShadow = true;
    detCore.frustumCulled = false;

    const detRingMat = new T.MeshBasicMaterial({
      color: cfg.primaryColor,
      transparent: true,
      opacity: 0.92,
      blending: T.AdditiveBlending,
      depthWrite: false
    });
    const detRing = new T.Mesh(sharedRingGeo, detRingMat);
    detRing.userData.noShadow = true;
    detRing.frustumCulled = false;

    const detFlareMat = new T.MeshBasicMaterial({
      color: cfg.primaryColor,
      map: texPack.flareTex,
      transparent: true,
      opacity: 0.96,
      blending: T.AdditiveBlending,
      depthWrite: false,
      side: T.DoubleSide
    });
    const dfA = new T.Mesh(sharedFlarePlaneGeo, detFlareMat);
    const dfB = new T.Mesh(sharedFlarePlaneGeo, detFlareMat);
    dfB.rotation.x = Math.PI * 0.5;
    dfA.scale.setScalar(2.35);
    dfB.scale.setScalar(2.35);
    dfA.userData.noShadow = true;
    dfB.userData.noShadow = true;
    dfA.frustumCulled = false;
    dfB.frustumCulled = false;
    detGroup.add(detCore, detRing, dfA, dfB);

    // Exhaust ionization spark trail behind active ordnance (0..28.0m)
    const spGeo = new T.BufferGeometry();
    const spPos = new Float32Array(MISSILE_SPARKS_PER_LANE * 3);
    const spRand = createSeededRandom(7800 + idx * 631);
    const spSeeds = [];
    for (let s = 0; s < MISSILE_SPARKS_PER_LANE; s++) {
      spSeeds.push({
        missileIdx: s % MISSILES_PER_LANE,
        trailFrac: spRand(),
        rad: 0.05 + spRand() * 0.15,
        ang: spRand() * PI2
      });
    }
    spGeo.setAttribute('position', new T.BufferAttribute(spPos, 3));
    const spMat = new T.PointsMaterial({
      color: cfg.accentColor,
      size: 0.14,
      transparent: true,
      opacity: 0.86,
      blending: T.AdditiveBlending,
      depthWrite: false
    });
    const spPoints = new T.Points(spGeo, spMat);
    spPoints.userData.noShadow = true;
    spPoints.frustumCulled = false;
    missileAssembly.add(spPoints);

    // Pre-allocated missile tracking scratch array (zero per-frame heap allocations)
    const mScratch = [];
    for (let m = 0; m < MISSILES_PER_LANE; m++) {
      mScratch.push({ active: false, x: 0, y: 0, z: 0 });
    }

    const sys = {
      index: idx,
      cfg,
      decalName: cfg.decalName,
      decalMesh,
      decalControlMat,
      missileAssembly,
      plumeMat,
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
      mScratch,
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
    sys.plumeMat.opacity = 0.86 * fireLevel;
    sys.spMat.opacity = 0.86 * fireLevel;

    const FLIGHT_FRAC = 0.86;
    let peakLaunch = 0.0;
    let bestLaunchU = 1.0;
    let peakDet = 0.0;
    let bestDetP = 0.0;

    for (let m = 0; m < MISSILES_PER_LANE; m++) {
      const mObj = sys.missiles[m];
      const sc = sys.mScratch[m];
      const u = (baseSubPhase + mObj.phaseOffset + sys.cfg.stagger) % 1.0;

      if (u < FLIGHT_FRAC) {
        const f = u / FLIGHT_FRAC;
        // Accelerating ordnance trajectory converging cleanly on z = 28.0m
        const easedZ = MISSILE_RANGE * (0.28 * f + 0.72 * f * f);
        const arcEnv = Math.sin(f * Math.PI);
        const corkscrew = Math.sin(f * Math.PI * 4.0 + m * 2.1 + sys.index) * 0.14 * arcEnv;
        const x = sys.cfg.arcX * arcEnv + corkscrew;
        const y = sys.cfg.arcY * arcEnv + Math.cos(f * Math.PI * 4.0 + m * 1.7) * 0.10 * arcEnv;

        mObj.group.visible = true;
        mObj.group.position.set(x, y, easedZ);
        mObj.group.rotation.z = elapsed * 8.5 + m * 2.0;
        mObj.plume.scale.set(1.0, 1.0, 0.84 + 0.44 * f);

        sc.active = true;
        sc.x = x;
        sc.y = y;
        sc.z = easedZ;

        if (f < 0.14) {
          const lu = f / 0.14;
          const lp = Math.sin(lu * Math.PI);
          if (lp > peakLaunch) {
            peakLaunch = lp;
            bestLaunchU = lu;
          }
        }
      } else {
        mObj.group.visible = false;
        sc.active = false;
        const dp = (u - FLIGHT_FRAC) / (1.0 - FLIGHT_FRAC);
        const dPulse = Math.sin(dp * Math.PI);
        if (dPulse > peakDet) {
          peakDet = dPulse;
          bestDetP = dp;
        }
      }
    }

    sys.lastLaunchPulse = peakLaunch * fireLevel;

    const lAct = peakLaunch * fireLevel;
    sys.muzzleFlare.visible = lAct > 0.01;
    sys.muzzleFlare.rotation.z = elapsed * 12.0 + sys.index;
    sys.muzzleFlare.scale.setScalar(0.55 + 0.88 * peakLaunch);
    sys.muzzleFlareMat.opacity = lAct * 0.96;

    sys.launchRing.visible = lAct > 0.01;
    sys.launchRing.position.z = 0.08 + bestLaunchU * 1.50;
    sys.launchRing.scale.setScalar(0.48 + bestLaunchU * 1.70);
    sys.launchRingMat.opacity = (1.0 - bestLaunchU) * 0.88 * fireLevel;

    const dAct = peakDet * fireLevel;
    sys.detGroup.visible = dAct > 0.01;
    if (sys.detGroup.visible) {
      sys.detCore.scale.setScalar(0.68 + bestDetP * 2.00);
      sys.detCoreMat.opacity = (1.0 - bestDetP * 0.78) * 0.94 * fireLevel;
      sys.detRing.scale.setScalar(0.78 + bestDetP * 3.85);
      sys.detRingMat.opacity = (1.0 - bestDetP) * 0.94 * fireLevel;
      sys.detFlareMat.opacity = dAct * 0.98;
      sys.detGroup.rotation.z = -elapsed * 10.0 + sys.index;
    }

    for (let i = 0; i < MISSILE_SPARKS_PER_LANE; i++) {
      const sd = sys.spSeeds[i];
      const mp = sys.mScratch[sd.missileIdx];
      const p3 = i * 3;
      if (mp && mp.active && mp.z > 0.35) {
        const trailZ = Math.max(0.05, mp.z - 0.52 - sd.trailFrac * Math.min(3.5, mp.z * 0.75));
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
    let peak = 0.0;
    let activeCount = 0;
    for (let i = 0; i < laserSystems.length; i++) {
      if (laserSystems[i].visible && laserSystems[i].opacity > 0.005) {
        activeCount++;
        if (laserSystems[i].lastMuzzlePulse > peak) peak = laserSystems[i].lastMuzzlePulse;
      }
    }
    for (let i = 0; i < missileSystems.length; i++) {
      if (missileSystems[i].visible && missileSystems[i].opacity > 0.005) {
        activeCount++;
        if (missileSystems[i].lastLaunchPulse > peak) peak = missileSystems[i].lastLaunchPulse;
      }
    }
    weaponMuzzleLight.intensity = activeCount > 0 ? (0.80 + activeCount * 0.18 + peak * 3.5) : 0.0;
  }

  function updateWeaponFlags() {
    rootGroup.userData.lasersFiring = laserSystems.some((w) => w.visible && w.opacity > 0.005);
    rootGroup.userData.missilesFiring = missileSystems.some((m) => m.visible && m.opacity > 0.005);
  }

  // ===========================================================================
  // 9. SEAMLESS 6.0s HIGH-SPEED STAGE 7 INTERCEPTOR COMBAT LOOP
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

    // 1. Sleek Interceptor Zero-G Hover, Predatory Banking & Recoil Kick
    const hoverY = Math.sin(phase) * 0.088;
    const recoilZ = -activeLoad * 0.032 + Math.sin(phase * 18.0) * activeLoad * 0.005;
    bodyGroup.position.set(0, BASE_CENTER_Y + hoverY, recoilZ);
    bodyGroup.rotation.y = Math.sin(phase) * 0.022;
    bodyGroup.rotation.z = Math.sin(phase2) * 0.042;
    bodyGroup.rotation.x = Math.sin(phase) * 0.014 - activeLoad * 0.006;

    // 2. Per-Barrel Recoil & Under-Wing Rotary Ordnance Spin
    for (let i = 0; i < animatedBarrels.length; i++) {
      const ab = animatedBarrels[i];
      const sys = laserSystems[ab.laserIndex];
      if (sys && sys.visible && sys.opacity > 0.005) {
        ab.group.position.z = ab.baseZ - 0.048 * (0.5 + 0.5 * Math.sin(phase * 18.0 + ab.laserIndex * 1.1));
      } else {
        ab.group.position.z = ab.baseZ;
      }
    }

    for (let i = 0; i < rotaryPods.length; i++) {
      const rp = rotaryPods[i];
      const mSys = missileSystems[rp.missileIndex];
      if (mSys && mSys.visible && mSys.opacity > 0.005) {
        rp.group.rotation.z = elapsed * 9.0 * rp.side;
      }
    }

    // 3. Cyan Plasma Cores, Nav Lights & Thruster Shader Uniforms
    thrusterUniforms.uTime.value = elapsed;
    thrusterUniforms.uWeaponLoad.value = activeLoad;

    cyanPlasmaMat.emissiveIntensity = 2.15 + 0.45 * Math.sin(phase * 5.0) + activeLoad * 0.45;
    amberGlowMat.emissiveIntensity = 2.00 + 0.42 * Math.sin(phase * 4.0) + activeLoad * 0.40;
    redNavLightMat.emissiveIntensity = 1.90 + 0.85 * Math.pow(0.5 + 0.5 * Math.sin(phase * 3.0), 2.0);
    blueNavLightMat.emissiveIntensity = 1.90 + 0.85 * Math.pow(0.5 + 0.5 * Math.cos(phase * 3.0), 2.0);
    hullRimLight.intensity = 2.0 + 0.55 * Math.sin(phase * 4.0) + activeLoad * 0.80;

    for (let i = 0; i < forwardIntakeCores.length; i++) {
      const pulse = 0.94 + 0.08 * Math.sin(phase * 6.0 + i * 1.4);
      forwardIntakeCores[i].scale.set(pulse * (i % 2 === 0 ? 1.0 : 0.64), pulse * (i % 2 === 0 ? 1.0 : 0.64), 1.0);
    }

    for (let i = 0; i < ordnanceGlowMats.length; i++) {
      const mActive = missileSystems[i] && missileSystems[i].visible && missileSystems[i].opacity > 0.005;
      ordnanceGlowMats[i].emissiveIntensity = mActive
        ? (2.8 + 0.70 * Math.sin(phase * 6.0 + i))
        : 1.65;
    }

    // 4. Quad Rear Cyan Plasma Afterburner Plumes & Ion-Wake Particles
    for (let i = 0; i < enginePlumes.length; i++) {
      const ep = enginePlumes[i];
      const lenPulse = 0.86 + 0.28 * Math.sin(phase * 6.0 + ep.phase) + activeLoad * 0.24;
      ep.group.scale.set(1.0, 1.0, lenPulse);
    }
    enginePlumeMat.opacity = 0.48 + 0.14 * Math.sin(phase * 5.0) + activeLoad * 0.14;

    for (let i = 0; i < wakeCount; i++) {
      const s = wakeSeeds[i];
      const tc = thrusterConfigs[s.engIdx];
      const f = (s.u + normT * s.speed) % 1.0;
      const a = s.ang + phase * 2.0;
      const r = s.rad * (0.42 + 0.88 * f);
      const p3 = i * 3;
      wakePosArr[p3] = tc.x + Math.cos(a) * r;
      wakePosArr[p3 + 1] = tc.y + Math.sin(a) * r;
      wakePosArr[p3 + 2] = tc.z - 0.12 - f * 2.10;
    }
    wakePosAttr.needsUpdate = true;

    // 5. Update all 6 x 28.0m Laser / Autocannon / Heavy Cannon / Rail-Cannon Decal Systems
    for (let i = 0; i < laserSystems.length; i++) {
      syncLaserWeaponState(laserSystems[i], elapsed);
    }

    // 6. Update all 2 x 28.0m Under-Wing Ordnance Pod Decal Systems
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

  // Expose decal metadata & controller cleanly on rootGroup.userData
  rootGroup.userData.decals = {
    laserBurns: laserSystems.map((w) => w.decalMesh),
    missileStrikes: missileSystems.map((m) => m.decalMesh),
    shields: [decimateCtrl.mesh].filter(Boolean),
    decimateDecal: decimateCtrl.mesh,
    destructDecal: destructCtrl.mesh,
    all: [destructCtrl.mesh, ...laserSystems.map((w) => w.decalMesh), ...missileSystems.map((m) => m.decalMesh), decimateCtrl.mesh].filter(Boolean)
  };
  rootGroup.userData.decalController = decalController;
  rootGroup.userData.stage7Interceptor1 = {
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
  return createStage7Interceptor1(api);
}

// =============================================================================
// POOLED ENEMY MESH FACTORY (Stage 6: Nebula Outpost — sector6_interceptor)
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


export const STAGE6_INTERCEPTOR_LASER_ORIGINS = [
  { id: 'port_nose_autocannon', x: 0.24, y: -0.06, z: 2.98 },
  { id: 'starboard_nose_autocannon', x: -0.24, y: -0.06, z: 2.98 },
  { id: 'port_ventral_heavy_cannon', x: 0.30, y: -0.34, z: 1.88 },
  { id: 'starboard_ventral_heavy_cannon', x: -0.30, y: -0.34, z: 1.88 },
  { id: 'port_wingtip_rail_cannon', x: 2.68, y: -0.08, z: 0.56 },
  { id: 'starboard_wingtip_rail_cannon', x: -2.68, y: -0.08, z: 0.56 }
];

export const STAGE6_INTERCEPTOR_MISSILE_ORIGINS = [
  { id: 'port_underwing_ordnance_pod', x: 1.72, y: -0.34, z: 0.04 },
  { id: 'starboard_underwing_ordnance_pod', x: -1.72, y: -0.34, z: 0.04 }
];

export function createSector6InterceptorMesh(config = {}, factoryOrSharedTex = null, sharedTexArg = null) {
  const buildFn = (typeof factoryOrSharedTex === 'function') ? factoryOrSharedTex : createStage7Interceptor1;
  const sharedTexMap = (typeof factoryOrSharedTex === 'function')
    ? sharedTexArg
    : (factoryOrSharedTex && typeof factoryOrSharedTex.get === 'function' ? factoryOrSharedTex : null);

  const ship = buildFn({ THREE, sharedTextures: sharedTexMap, pooledDecals: Boolean(!config || config.pooledDecals !== false) });
  const rootObj = ship && ship.object ? ship.object : new THREE.Group();

  const dimsMeta = (ship && ship.metadata && ship.metadata.dimensions)
    || (metadata && metadata.dimensions)
    || { width: 5.40, height: 1.48, depth: 5.40 };
  const width = Number(dimsMeta.width) || 5.40;
  const height = Number(dimsMeta.height) || 1.48;
  const depth = Number(dimsMeta.depth) || 5.40;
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
    deduplicateStaticProceduralTextures(rootObj, 'sector6_interceptor', sharedTexMap);
  }
  calibrateSunlightMaterials(rootObj);

  if (ship && typeof ship.setWeaponsEnabled === 'function') {
    ship.setWeaponsEnabled(false);
  }

  const initialElapsed = Math.random() * ((ship && ship.duration) || 6.0);
  if (ship && typeof ship.update === 'function') {
    ship.update(0, initialElapsed);
  }

  const group = new THREE.Group();
  group.name = 'Sector6Interceptor_Enemy';
  group.add(rootObj);

  const defaultScale = 0.90;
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
  group.userData.isSector6Interceptor = true;
  group.userData.isProceduralEnemyGraphic = true;
  group.userData.isProceduralNebulaOutpostEnemy = true;
  group.userData.proceduralEnemyKind = 'sector6_interceptor';
  group.userData.sector6Interceptor = ship;
  group.userData.proceduralController = ship;
  group.userData.proceduralCenterOffsetY = centerOffsetY;
  group.userData.laserDecalNames = [...laserDecalNames];
  group.userData.missileDecalNames = [...missileDecalNames];
  group.userData.weaponDecalNames = [...weaponDecalNames];
  group.userData.laserDecalMeshes = laserDecalMeshes;
  group.userData.missileDecalMeshes = missileDecalMeshes;
  group.userData.weaponDecalMeshes = [...laserDecalMeshes, ...missileDecalMeshes];
  group.userData.laserLocalOrigins = STAGE6_INTERCEPTOR_LASER_ORIGINS;
  group.userData.missileLocalOrigins = STAGE6_INTERCEPTOR_MISSILE_ORIGINS;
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

export const createSector6Interceptor = createStage7Interceptor1;
export const createNebulaInterceptorMesh = createSector6InterceptorMesh;
