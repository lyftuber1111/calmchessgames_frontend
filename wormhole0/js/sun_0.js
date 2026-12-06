/**
 * Procedural WebXR Sci-Fi Solar Graphic & Sunlight Reflection Rig: sun_0.js
 *
 * Features:
 *  - High-detail procedural 3D Sun graphic positioned BEHIND the player along the
 *    deep-space celestial sky dome (+Z hemisphere behind the approach corridor) so
 *    it never clips the player, stays rock-steady in VR/ARCore/Mobile/Desktop, and
 *    is visible in full glory whenever the player turns around or glances back.
 *  - Special Effects:
 *      1. Boiling convective photosphere (3D Simplex/FBM granulation, magnetic sunspots
 *         with dark umbra/penumbra, solar faculae, and Eddington limb darkening).
 *      2. Volumetric Fresnel chromosphere & turbulent radial coronal halo shell.
 *      3. Sculpted 3D magnetic solar prominence flare loops with flowing plasma shaders.
 *      4. Localized animated volumetric coronal god-rays & subtle warm diffraction glint.
 *      5. GPU-driven Coronal Mass Ejection (CME) / solar wind spark stream particles.
 *  - Behind-the-Player Sunlight Reflection System (Black-Enemy Visibility on Black Space):
 *      1. Primary Solar Key DirectionalLight shining from the exact sun direction behind
 *         the player straight onto the forward-facing surfaces of all oncoming enemies.
 *      2. Dual Solar Specular Rim & Lower Bounce DirectionalLights from the rear hemisphere
 *         to carve crisp golden-white sunlit edges and bevel highlights on dark hulls.
 *      3. Procedural HDR Solar PMREM Reflection Map (`scene.environment`) generated via
 *         THREE.PMREMGenerator so metallic, glossy, and obsidian/black enemies catch
 *         vivid sunlit reflections against the pure black space backdrop.
 *      4. Non-destructive dark/black enemy PBR reflectance calibration that guarantees
 *         even literal #000000 black enemies read unmistakably against deep black space
 *         while strictly skipping all wormhole & sun graphics so the wormhole is NEVER
 *         washed out by sunlight.
 *
 * Compatible with Three.js r160+, Desktop, Mobile, WebXR VR, and ARCore passthrough.
 * Calm Chess Games / Wormhole XR (c) 2026.
 */

import * as THREE from 'three';

export const duration = 12.0;
export const preserveScale = true;

export const metadata = {
  id: 'sun_0',
  name: 'Procedural Solar Star & Sunlight Reflection Rig (sun_0)',
  version: '1.0.0',
  author: 'Calm Chess Games',
  category: 'celestial_lighting_environment'
};

// Default celestial direction BEHIND the player when facing the wormhole at (0,0,0) from +Z.
// Slightly elevated (+Y) and angled off-axis (+X) so sunlight models 3D form cleanly on both
// dark and white hulls without flat head-on glare.
const DEFAULT_SUN_DIRECTION = new THREE.Vector3(0.28, 0.28, 0.918).normalize();
const DEFAULT_SUN_DISTANCE = 1080;
const DEFAULT_SUN_RADIUS = 104;

// Cache average texture luminance per Texture.uuid to avoid repeated canvas sampling
const _textureLumaCache = new Map();
let _probeCanvas = null;
let _probeCtx = null;

function sampleTextureAverageLuminance(tex) {
  if (!tex) return null;
  if (tex.uuid && _textureLumaCache.has(tex.uuid)) {
    return _textureLumaCache.get(tex.uuid);
  }
  const img = tex.image;
  if (!img || typeof document === 'undefined') return null;
  const w = img.width || img.naturalWidth || 0;
  const h = img.height || img.naturalHeight || 0;
  if (w <= 0 || h <= 0) return null;

  try {
    if (!_probeCanvas) {
      _probeCanvas = document.createElement('canvas');
      _probeCanvas.width = 8;
      _probeCanvas.height = 8;
      _probeCtx = _probeCanvas.getContext('2d', { willReadFrequently: true });
    }
    if (!_probeCtx) return null;
    _probeCtx.clearRect(0, 0, 8, 8);
    _probeCtx.drawImage(img, 0, 0, 8, 8);
    const data = _probeCtx.getImageData(0, 0, 8, 8).data;
    let sum = 0;
    let count = 0;
    for (let i = 0; i < data.length; i += 4) {
      const a = data[i + 3] / 255;
      if (a < 0.05) continue;
      const r = data[i] / 255;
      const g = data[i + 1] / 255;
      const b = data[i + 2] / 255;
      // Approximate linear luminance from sRGB texel
      const lr = r * r;
      const lg = g * g;
      const lb = b * b;
      sum += 0.2126 * lr + 0.7152 * lg + 0.0722 * lb;
      count++;
    }
    const avg = count > 0 ? (sum / count) : null;
    if (tex.uuid && avg !== null) {
      _textureLumaCache.set(tex.uuid, avg);
    }
    return avg;
  } catch (_) {
    // Cross-origin image or unreadable source
    return null;
  }
}

// Reusable scratch vectors to guarantee zero per-frame GC allocations
const _scratchPlayerPos = new THREE.Vector3();
const _scratchSunDir = new THREE.Vector3();
const _scratchLightPos = new THREE.Vector3();
const _scratchTargetPos = new THREE.Vector3();
const _scratchRimDir = new THREE.Vector3();
const _scratchBounceDir = new THREE.Vector3();
const _scratchColor = new THREE.Color();

function tagSunPermanent(obj) {
  if (!obj) return;
  obj.userData = obj.userData || {};
  obj.userData.isPermanentEnvironment = true;
  obj.userData.isSunGraphic = true;
  obj.userData.ignoreSunLight = true;
  if (typeof obj.traverse === 'function') {
    obj.traverse((child) => {
      child.userData = child.userData || {};
      child.userData.isPermanentEnvironment = true;
      child.userData.isSunGraphic = true;
      child.userData.ignoreSunLight = true;
    });
  }
}

function getDeviceQualityProfile(deviceType = 'desktop') {
  const dev = String(deviceType || 'desktop').toLowerCase();
  if (dev === 'mobile' || dev === 'arcore') {
    return {
      device: dev,
      sphereSegs: 40,
      coronaSegs: 32,
      prominenceCount: 5,
      prominenceTubeSegs: 28,
      particleCount: 420,
      pmremResolution: 128
    };
  }
  if (dev === 'vr') {
    return {
      device: dev,
      sphereSegs: 48,
      coronaSegs: 36,
      prominenceCount: 6,
      prominenceTubeSegs: 32,
      particleCount: 560,
      pmremResolution: 128
    };
  }
  return {
    device: 'desktop',
    sphereSegs: 64,
    coronaSegs: 48,
    prominenceCount: 7,
    prominenceTubeSegs: 40,
    particleCount: 820,
    pmremResolution: 256
  };
}

// =============================================================================
// CUSTOM GLSL SHADERS — PHOTOSPHERE, CHROMOSPHERE CORONA, PROMINENCES, RAYS, CME
// =============================================================================

const NOISE_GLSL = `
  vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
  vec4 mod289(vec4 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
  vec4 permute(vec4 x) { return mod289(((x * 34.0) + 1.0) * x); }
  vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }

  float snoise3(vec3 v) {
    const vec2 C = vec2(1.0 / 6.0, 1.0 / 3.0);
    const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
    vec3 i  = floor(v + dot(v, C.yyy));
    vec3 x0 = v - i + dot(i, C.xxx);
    vec3 g = step(x0.yzx, x0.xyz);
    vec3 l = 1.0 - g;
    vec3 i1 = min(g.xyz, l.zxy);
    vec3 i2 = max(g.xyz, l.zxy);
    vec3 x1 = x0 - i1 + C.xxx;
    vec3 x2 = x0 - i2 + C.yyy;
    vec3 x3 = x0 - D.yyy;
    i = mod289(i);
    vec4 p = permute(permute(permute(
              i.z + vec4(0.0, i1.z, i2.z, 1.0))
            + i.y + vec4(0.0, i1.y, i2.y, 1.0))
            + i.x + vec4(0.0, i1.x, i2.x, 1.0));
    float n_ = 0.142857142857;
    vec3 ns = n_ * D.wyz - D.xzx;
    vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
    vec4 x_ = floor(j * ns.z);
    vec4 y_ = floor(j - 7.0 * x_);
    vec4 x = x_ * ns.x + ns.yyyy;
    vec4 y = y_ * ns.x + ns.yyyy;
    vec4 h = 1.0 - abs(x) - abs(y);
    vec4 b0 = vec4(x.xy, y.xy);
    vec4 b1 = vec4(x.zw, y.zw);
    vec4 s0 = floor(b0) * 2.0 + 1.0;
    vec4 s1 = floor(b1) * 2.0 + 1.0;
    vec4 sh = -step(h, vec4(0.0));
    vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy;
    vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;
    vec3 p0 = vec3(a0.xy, h.x);
    vec3 p1 = vec3(a0.zw, h.y);
    vec3 p2 = vec3(a1.xy, h.z);
    vec3 p3 = vec3(a1.zw, h.w);
    vec4 norm = taylorInvSqrt(vec4(dot(p0, p0), dot(p1, p1), dot(p2, p2), dot(p3, p3)));
    p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;
    vec4 m = max(0.6 - vec4(dot(x0, x0), dot(x1, x1), dot(x2, x2), dot(x3, x3)), 0.0);
    m = m * m;
    return 42.0 * dot(m * m, vec4(dot(p0, x0), dot(p1, x1), dot(p2, x2), dot(p3, x3)));
  }

  float fbm3(vec3 p) {
    float val = 0.0;
    float amp = 0.5;
    for (int i = 0; i < 4; i++) {
      val += amp * snoise3(p);
      p = p * 2.06 + vec3(13.7, -9.2, 5.4);
      amp *= 0.5;
    }
    return val;
  }
`;

const sunPhotosphereVertexShader = `
  varying vec3 vLocalPos;
  varying vec3 vNormal;
  varying vec3 vViewDir;

  void main() {
    vLocalPos = normalize(position);
    vNormal = normalize(normalMatrix * normal);
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    vViewDir = normalize(-mvPos.xyz);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const sunPhotosphereFragmentShader = `
  uniform float uTime;
  uniform vec3 uColorCore;
  uniform vec3 uColorMid;
  uniform vec3 uColorRim;
  uniform vec3 uColorSpot;
  uniform float uIntensity;

  varying vec3 vLocalPos;
  varying vec3 vNormal;
  varying vec3 vViewDir;

  ${NOISE_GLSL}

  void main() {
    vec3 p = vLocalPos;
    float t = uTime * 0.12;

    // Domain-warped 3D solar convective plasma granulation
    vec3 warp = vec3(
      fbm3(p * 2.6 + vec3(t, -t * 0.7, t * 0.5)),
      fbm3(p * 2.6 + vec3(-t * 0.8, t * 0.6, -t * 0.4) + vec3(4.1)),
      fbm3(p * 2.6 + vec3(t * 0.5, t * 0.9, -t * 0.6) + vec3(8.3))
    );

    float granules = fbm3(p * 5.4 + warp * 0.72 + vec3(t * 1.4, -t * 0.9, t * 0.6));
    float fineCells = snoise3(p * 14.5 + warp * 1.15 - vec3(t * 2.2));
    float plasma = clamp(0.54 + granules * 0.48 + fineCells * 0.16, 0.0, 1.0);

    // Active magnetic sunspot groups (dark umbra + glowing faculae rings)
    float spotField = fbm3(p * 2.2 - vec3(t * 0.35, 0.0, t * 0.25));
    float sunspot = smoothstep(-0.28, -0.58, spotField);
    float faculae = smoothstep(-0.26, -0.10, spotField) * smoothstep(0.06, -0.10, spotField);

    // Eddington-style limb darkening + incandescent chromospheric rim edge
    float ndv = clamp(dot(normalize(vNormal), normalize(vViewDir)), 0.0, 1.0);
    float limb = pow(ndv, 0.55);
    float rimGlow = pow(1.0 - ndv, 3.2);

    vec3 col = mix(uColorRim, uColorMid, smoothstep(0.18, 0.68, plasma));
    col = mix(col, uColorCore, smoothstep(0.58, 0.96, plasma) * (0.45 + 0.55 * limb));
    col = mix(col, uColorSpot, sunspot * 0.72);
    col += uColorCore * (faculae * 0.48 + rimGlow * 0.52);

    // Soft-knee HDR clamp so photosphere detail stays rich under bloom instead of flat white
    vec3 hdr = col * uIntensity * (0.72 + 0.38 * limb);
    hdr = hdr / (vec3(1.0) + hdr * 0.42) * 1.25;

    gl_FragColor = vec4(hdr, 1.0);
  }
`;

const sunCoronaShellVertexShader = `
  varying vec3 vNormal;
  varying vec3 vViewDir;
  varying vec3 vLocalDir;

  void main() {
    vLocalDir = normalize(position);
    vNormal = normalize(normalMatrix * normal);
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    vViewDir = normalize(-mvPos.xyz);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const sunCoronaShellFragmentShader = `
  uniform float uTime;
  uniform vec3 uColorInner;
  uniform vec3 uColorOuter;
  uniform float uOpacity;

  varying vec3 vNormal;
  varying vec3 vViewDir;
  varying vec3 vLocalDir;

  ${NOISE_GLSL}

  void main() {
    float ndv = abs(dot(normalize(vNormal), normalize(vViewDir)));
    float fresnel = pow(1.0 - ndv, 2.8);
    float innerEdge = smoothstep(0.0, 0.35, 1.0 - ndv);

    float t = uTime * 0.25;
    float turb = fbm3(vLocalDir * 4.2 + vec3(t, -t * 0.8, t * 0.6)) * 0.5 + 0.5;
    float pulse = 0.88 + 0.12 * sin(uTime * 2.4 + turb * 5.0);

    vec3 col = mix(uColorOuter, uColorInner, pow(turb, 1.2) * (0.6 + 0.4 * fresnel));
    float alpha = fresnel * innerEdge * (0.45 + 0.55 * turb) * pulse * uOpacity;
    gl_FragColor = vec4(col * (1.35 * pulse), alpha);
  }
`;

const sunProminenceVertexShader = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const sunProminenceFragmentShader = `
  uniform float uTime;
  uniform float uPhase;
  uniform vec3 uColorHot;
  uniform vec3 uColorEdge;

  varying vec2 vUv;

  void main() {
    // vUv.x runs along the magnetic arch from footpoint 0 -> apex 0.5 -> footpoint 1
    float archMask = sin(vUv.x * 3.14159265);
    float coreMask = sin(vUv.y * 3.14159265);

    float flow1 = sin(vUv.x * 22.0 - uTime * 3.2 + uPhase) * 0.5 + 0.5;
    float flow2 = sin(vUv.x * 37.0 + uTime * 2.1 - uPhase * 1.7) * 0.5 + 0.5;
    float plasma = clamp(flow1 * 0.65 + flow2 * 0.35, 0.0, 1.0);

    float pulse = 0.72 + 0.28 * sin(uTime * 1.8 + uPhase);
    vec3 col = mix(uColorEdge, uColorHot, pow(plasma * coreMask, 1.3));
    float alpha = pow(archMask, 0.75) * pow(coreMask, 1.2) * (0.45 + 0.55 * plasma) * pulse * 0.88;
    gl_FragColor = vec4(col * 1.55, alpha);
  }
`;

const sunRaysVertexShader = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const sunRaysFragmentShader = `
  uniform float uTime;
  uniform vec3 uColorCore;
  uniform vec3 uColorRay;
  uniform float uOpacity;

  varying vec2 vUv;

  void main() {
    vec2 p = vUv * 2.0 - 1.0;
    float r = length(p);
    if (r > 1.0) discard;

    float angle = atan(p.y, p.x);

    // Sweeping coronal streamer rays
    float raysA = pow(0.5 + 0.5 * sin(angle * 12.0 + uTime * 0.22), 3.0);
    float raysB = pow(0.5 + 0.5 * sin(angle * 19.0 - uTime * 0.16 + 1.4), 4.0);
    float raysC = pow(0.5 + 0.5 * cos(angle * 7.0 + uTime * 0.11 - 0.8), 2.5);
    float streamers = raysA * 0.45 + raysB * 0.35 + raysC * 0.30;

    // Subtle crisp 6-point optical diffraction glint
    float starSpikes = pow(max(0.0, cos(angle * 3.0 + 0.2)), 18.0) * exp(-r * 3.2) * 0.55;
    // Subtle horizontal anamorphic solar flare bar (strictly localized around the Sun)
    float anamorphic = exp(-abs(p.y) * 28.0) * exp(-abs(p.x) * 2.8) * 0.36;

    // Smooth radial falloff that cleanly reaches 0 before edge r=1 so there is zero clipping quad
    float radialCore = exp(-r * 4.4);
    float radialHalo = exp(-r * 2.4) * smoothstep(1.0, 0.28, r);
    float radialEdgeMask = smoothstep(1.0, 0.65, r);

    float glow = (radialCore * 0.85 + radialHalo * (0.28 + streamers * 0.62) + starSpikes + anamorphic) * radialEdgeMask;
    vec3 col = mix(uColorRay, uColorCore, clamp(radialCore * 1.4 + starSpikes + anamorphic * 0.8, 0.0, 1.0));

    gl_FragColor = vec4(col * glow * 1.25, clamp(glow * uOpacity, 0.0, 1.0));
  }
`;

const sunParticleVertexShader = `
  attribute vec4 aParams;
  uniform float uTime;
  uniform float uSunRadius;

  varying float vAlpha;
  varying float vHeat;

  void main() {
    float theta = aParams.x;
    float phi = aParams.y;
    float speed = aParams.z;
    float phase = aParams.w;

    float life = fract(phase + uTime * speed);
    float r = uSunRadius * (1.04 + life * 1.75);
    float swirl = theta + life * 0.85 + uTime * 0.08;

    vec3 pos = vec3(
      r * sin(phi) * cos(swirl),
      r * cos(phi),
      r * sin(phi) * sin(swirl)
    );

    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPos;
    float fadeIn = smoothstep(0.0, 0.14, life);
    float fadeOut = smoothstep(1.0, 0.35, life);
    vAlpha = fadeIn * fadeOut * 0.82;
    vHeat = 1.0 - life;
    gl_PointSize = clamp((1650.0 / max(1.0, -mvPos.z)) * (0.65 + 0.55 * vHeat), 1.5, 11.0);
  }
`;

const sunParticleFragmentShader = `
  uniform vec3 uColorHot;
  uniform vec3 uColorTail;
  varying float vAlpha;
  varying float vHeat;

  void main() {
    vec2 c = gl_PointCoord - vec2(0.5);
    float d = length(c);
    if (d > 0.5) discard;
    float soft = exp(-d * 6.5);
    vec3 col = mix(uColorTail, uColorHot, vHeat);
    gl_FragColor = vec4(col * 1.35, soft * vAlpha);
  }
`;

// =============================================================================
// PROCEDURAL SOLAR PMREM ENVIRONMENT MAP (REFLECTS SUNLIGHT ONTO BLACK ENEMIES)
// =============================================================================

function createSolarReflectionEnvMap(renderer, sunDirection, resolution = 256) {
  if (!renderer || typeof THREE.PMREMGenerator !== 'function') return null;

  try {
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    pmremGenerator.compileEquirectangularShader();

    const envScene = new THREE.Scene();
    envScene.background = new THREE.Color(0x0c1320);

    // Custom spherical dome shader that places:
    //  - A blazing warm solar reflection disk right along +sunDirection (behind the player)
    //  - Broad warm golden coronal glow bands around the solar hemisphere
    //  - Crisp grazing studio-like specular softbox arcs along the sides so black/obsidian
    //    stealth ships always catch sharp bright rim highlights against the black sky
    //  - Subtle cool deep-space fill on the far side so dark recesses still show 3D structure
    const envDomeMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        uSunDir: { value: sunDirection.clone().normalize() }
      },
      vertexShader: `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uSunDir;
        varying vec3 vDir;

        void main() {
          vec3 d = normalize(vDir);
          float sunDot = dot(d, normalize(uSunDir));

          // 1. Smooth warm solar disc reflection (creates sleek sunlit highlights on black ships without harsh white dot)
          float sunDisc = smoothstep(0.86, 0.995, sunDot) * 3.8;

          // 2. Broad warm solar corona reflection lobe behind player (lights front & angled bevels of dark hulls)
          float sunCorona = pow(max(0.0, sunDot), 2.6) * 2.1;
          float sunHemi = smoothstep(-0.25, 0.85, sunDot) * 0.92;

          // 3. Side & upper grazing reflection ribbons (catches silhouette rims of black enemies on black bg)
          float horizonBand = exp(-pow(d.y * 2.6, 2.0)) * (0.45 + 0.55 * max(0.0, sunDot + 0.35));
          float upperArc = smoothstep(0.25, 0.88, d.y) * 0.65;
          float lowerBounce = smoothstep(-0.88, -0.25, d.y) * 0.34;

          vec3 col = vec3(0.07, 0.11, 0.17);
          col += vec3(1.00, 0.91, 0.74) * sunDisc;
          col += vec3(1.00, 0.82, 0.54) * sunCorona;
          col += vec3(0.92, 0.87, 0.79) * sunHemi;
          col += vec3(0.72, 0.84, 1.00) * horizonBand * 0.50;
          col += vec3(0.95, 0.89, 0.78) * upperArc * 0.58;
          col += vec3(0.55, 0.72, 0.95) * lowerBounce * 0.50;

          gl_FragColor = vec4(col, 1.0);
        }
      `
    });

    const envDome = new THREE.Mesh(new THREE.SphereGeometry(20, 32, 20), envDomeMat);
    envScene.add(envDome);

    const renderTarget = pmremGenerator.fromScene(envScene, 0.02, 0.1, 100);
    envDome.geometry.dispose();
    envDomeMat.dispose();
    pmremGenerator.dispose();

    return {
      renderTarget,
      texture: renderTarget.texture
    };
  } catch (err) {
    console.warn('[sun_0] PMREM solar reflection environment map fallback:', err);
    return null;
  }
}

// =============================================================================
// NON-DESTRUCTIVE BLACK-ENEMY SUNLIGHT REFLECTANCE CALIBRATION
// =============================================================================

function isProtectedNonEnemyObject(obj) {
  if (!obj) return true;
  let cur = obj;
  while (cur) {
    const ud = cur.userData;
    if (ud && (
      ud.isWormholeGraphic ||
      ud.isWormholeGroup ||
      ud.isWormholeMesh ||
      ud.isWormholeRing ||
      ud.isSunGraphic ||
      ud.ignoreSunLight ||
      ud.isPermanentEnvironment ||
      ud.isCockpitOverlay
    )) {
      return true;
    }
    const name = (cur.name || '').toLowerCase();
    if (
      name.includes('wormhole') ||
      name.includes('horizon') ||
      name.includes('accretion') ||
      name.includes('photon') ||
      name.includes('sun_0') ||
      name.includes('cockpit')
    ) {
      return true;
    }
    cur = cur.parent;
  }
  return false;
}

/**
 * Calibrates enemy PBR materials for behind-the-player sunlight across the full
 * albedo spectrum:
 *  - BLACK / DARK enemies receive strong solar PMREM & specular reflectance so
 *    they stand out unmistakably against the deep black space background.
 *  - WHITE / BRIGHT enemies (including pearl-white textured hulls) are gently
 *    balanced in albedo headroom, envMapIntensity, and roughness so strong
 *    sunlight and bloom NEVER wash out their panel seams, rivets, or 3D shading.
 * Strictly skips all wormhole, sun, cockpit, and additive/shader FX meshes.
 */
export function enhanceEnemySunlightReflectance(enemyOrMesh) {
  const root = (enemyOrMesh && enemyOrMesh.mesh) ? enemyOrMesh.mesh : enemyOrMesh;
  if (!root || typeof root.traverse !== 'function') return;
  if (root.userData && root.userData._sunReflectanceEnhanced) return;
  if (isProtectedNonEnemyObject(root)) return;

  root.traverse((child) => {
    if (!child || !child.isMesh || !child.material) return;
    if (child.userData && (child.userData.ignoreSunLight || child.userData.isWormholeGraphic || child.userData.isSunGraphic)) return;

    const mats = Array.isArray(child.material) ? child.material : [child.material];
    for (let i = 0; i < mats.length; i++) {
      const m = mats[i];
      if (!m || m.userData?._sunMaterialTuned) continue;
      if (m.isShaderMaterial || m.isMeshBasicMaterial || m.blending === THREE.AdditiveBlending) continue;

      if (m.isMeshStandardMaterial || m.isMeshPhysicalMaterial) {
        const baseLum = m.color ? (0.2126 * m.color.r + 0.7152 * m.color.g + 0.0722 * m.color.b) : 0.5;
        const mapLum = m.map ? sampleTextureAverageLuminance(m.map) : null;
        const effectiveLum = (mapLum !== null) ? (baseLum * mapLum) : baseLum;
        const emLum = m.emissive
          ? (0.2126 * m.emissive.r + 0.7152 * m.emissive.g + 0.0722 * m.emissive.b) * (m.emissiveIntensity ?? 1.0)
          : 0;

        // Skip brightly self-emissive glow parts (thrusters, sensor eyes, weapon cores)
        const isBrightEmitter = emLum > 0.45 && effectiveLum > 0.35;
        if (isBrightEmitter) {
          m.userData = m.userData || {};
          m.userData._sunMaterialTuned = true;
          continue;
        }

        const isDarkOrBlack = effectiveLum < 0.22;
        const isWhiteOrBright = effectiveLum >= 0.48;

        if (isDarkOrBlack) {
          // BLACK / DARK ENEMIES: Maximize sunlit reflection readability against black space
          if (typeof m.envMapIntensity === 'number') {
            m.envMapIntensity = Math.max(m.envMapIntensity, 2.75);
          }
          if (!m.map && baseLum < 0.05) {
            m.color.setRGB(
              Math.max(m.color.r, 0.062),
              Math.max(m.color.g, 0.068),
              Math.max(m.color.b, 0.082)
            );
          }
          if (typeof m.roughness === 'number' && m.roughness > 0.42) {
            m.roughness = 0.38;
          }
          if (typeof m.metalness === 'number' && m.metalness > 0.78 && effectiveLum < 0.12) {
            m.metalness = 0.60;
          }
          if (m.isMeshPhysicalMaterial) {
            m.clearcoat = Math.max(m.clearcoat || 0, 0.60);
            m.clearcoatRoughness = Math.min(m.clearcoatRoughness ?? 0.28, 0.22);
          }
          if (m.emissive && emLum < 0.035) {
            m.emissive.setHex(0x2a2620);
            m.emissiveIntensity = Math.max(m.emissiveIntensity || 0, 0.34);
          }
        } else if (isWhiteOrBright) {
          // WHITE / BRIGHT ENEMIES: Prevent sunlight & bloom washout so panel seams,
          // rivets, contours, and 3D shading remain crisp and richly modeled while
          // preserving a bright, clean aerospace pearl-white appearance.
          const targetHeadroom = 0.36; // Bright pearl-white right below bloom washout knee
          if (m.color && effectiveLum > targetHeadroom) {
            const scaleFactor = Math.max(0.62, Math.min(0.78, Math.sqrt(targetHeadroom / Math.max(effectiveLum, 0.001))));
            m.color.multiplyScalar(scaleFactor);
          }
          if (typeof m.envMapIntensity === 'number') {
            m.envMapIntensity = Math.min(m.envMapIntensity, 0.24);
          }
          if (typeof m.roughness === 'number' && m.roughness < 0.54) {
            m.roughness = 0.56;
          }
          // Keep non-glow bright/ceramic hulls from self-washing out via flat ambient emissive
          if (m.emissive && m.emissiveMap && m.emissiveMap === m.map && m.emissiveIntensity > 0.10) {
            m.emissiveIntensity = 0.08;
          } else if (m.emissive && !m.emissiveMap && m.emissiveIntensity > 0.14) {
            m.emissiveIntensity = 0.08;
          }
        } else {
          // MID-TONE ENEMIES: Balanced solar reflections without glare or flat-emissive washout
          if (typeof m.envMapIntensity === 'number') {
            m.envMapIntensity = Math.max(0.65, Math.min(m.envMapIntensity, 0.90));
          }
          if (m.emissive && !m.emissiveMap && m.emissiveIntensity > 0.25) {
            m.emissiveIntensity = 0.14;
          }
        }

        m.userData = m.userData || {};
        m.userData._sunMaterialTuned = true;
        m.needsUpdate = true;
      } else if (m.isMeshPhongMaterial) {
        const lum = m.color ? (0.2126 * m.color.r + 0.7152 * m.color.g + 0.0722 * m.color.b) : 0.5;
        if (lum < 0.22) {
          if (m.specular) m.specular.setHex(0xffe8c2);
          m.shininess = Math.max(m.shininess || 30, 68);
        } else if (lum >= 0.48) {
          if (m.color) m.color.multiplyScalar(0.66);
          if (m.specular) m.specular.multiplyScalar(0.45);
        }
        m.userData = m.userData || {};
        m.userData._sunMaterialTuned = true;
        m.needsUpdate = true;
      }
    }
  });

  root.userData = root.userData || {};
  root.userData._sunReflectanceEnhanced = true;
}

// =============================================================================
// MAIN PROCEDURAL SUN BUILDER
// =============================================================================

export function createSunGraphic(options = {}) {
  const quality = getDeviceQualityProfile(options.device || 'desktop');
  const sunDirection = (options.direction && options.direction.isVector3)
    ? options.direction.clone().normalize()
    : DEFAULT_SUN_DIRECTION.clone();
  const sunDistance = typeof options.distance === 'number' ? options.distance : DEFAULT_SUN_DISTANCE;
  const sunRadius = typeof options.radius === 'number' ? options.radius : DEFAULT_SUN_RADIUS;

  const rootGroup = new THREE.Group();
  rootGroup.name = 'sun_0_root_group';

  // Visual sub-group positioned at astronomical distance behind the player
  const visualGroup = new THREE.Group();
  visualGroup.name = 'sun_0_visual_group';
  visualGroup.position.copy(sunDirection).multiplyScalar(sunDistance);
  rootGroup.add(visualGroup);

  const disposables = [];

  // 1. PHOTOSPHERE CORE (Animated convective granulation + sunspots + limb darkening)
  const photosphereUniforms = {
    uTime: { value: 0 },
    uColorCore: { value: new THREE.Color(0xfffbe6) },
    uColorMid: { value: new THREE.Color(0xffaa2b) },
    uColorRim: { value: new THREE.Color(0xff4d0a) },
    uColorSpot: { value: new THREE.Color(0x4a1204) },
    uIntensity: { value: 1.85 }
  };

  const photosphereGeom = new THREE.SphereGeometry(sunRadius, quality.sphereSegs, quality.sphereSegs);
  const photosphereMat = new THREE.ShaderMaterial({
    vertexShader: sunPhotosphereVertexShader,
    fragmentShader: sunPhotosphereFragmentShader,
    uniforms: photosphereUniforms,
    fog: false,
    depthWrite: true,
    toneMapped: true
  });
  const photosphereMesh = new THREE.Mesh(photosphereGeom, photosphereMat);
  photosphereMesh.name = 'sun_0_photosphere';
  photosphereMesh.frustumCulled = false;
  visualGroup.add(photosphereMesh);
  disposables.push(photosphereGeom, photosphereMat);

  // 2. CHROMOSPHERE & TURBULENT CORONA FRESNEL SHELL
  const coronaUniforms = {
    uTime: { value: 0 },
    uColorInner: { value: new THREE.Color(0xffd26a) },
    uColorOuter: { value: new THREE.Color(0xff5a12) },
    uOpacity: { value: 0.92 }
  };

  const coronaGeom = new THREE.SphereGeometry(sunRadius * 1.18, quality.coronaSegs, quality.coronaSegs);
  const coronaMat = new THREE.ShaderMaterial({
    vertexShader: sunCoronaShellVertexShader,
    fragmentShader: sunCoronaShellFragmentShader,
    uniforms: coronaUniforms,
    transparent: true,
    blending: THREE.AdditiveBlending,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false
  });
  const coronaMesh = new THREE.Mesh(coronaGeom, coronaMat);
  coronaMesh.name = 'sun_0_corona_shell';
  coronaMesh.frustumCulled = false;
  visualGroup.add(coronaMesh);
  disposables.push(coronaGeom, coronaMat);

  // 3. SCULPTED 3D MAGNETIC SOLAR PROMINENCE LOOPS
  const prominencesGroup = new THREE.Group();
  prominencesGroup.name = 'sun_0_prominences';
  const prominenceMaterials = [];

  for (let i = 0; i < quality.prominenceCount; i++) {
    const angle = (i / quality.prominenceCount) * Math.PI * 2 + (i % 2) * 0.28;
    const tilt = ((i % 3) - 1) * 0.55;
    const span = 0.26 + (i % 3) * 0.08;
    const archHeight = sunRadius * (1.20 + (i % 4) * 0.075);

    const p0 = new THREE.Vector3(Math.cos(angle - span), Math.sin(tilt) * 0.45, Math.sin(angle - span)).normalize().multiplyScalar(sunRadius * 0.96);
    const p1 = new THREE.Vector3(Math.cos(angle - span * 0.4), Math.sin(tilt) * 0.55 + 0.14, Math.sin(angle - span * 0.4)).normalize().multiplyScalar(archHeight * 0.96);
    const p2 = new THREE.Vector3(Math.cos(angle), Math.sin(tilt) * 0.62 + 0.22, Math.sin(angle)).normalize().multiplyScalar(archHeight);
    const p3 = new THREE.Vector3(Math.cos(angle + span * 0.4), Math.sin(tilt) * 0.55 + 0.12, Math.sin(angle + span * 0.4)).normalize().multiplyScalar(archHeight * 0.95);
    const p4 = new THREE.Vector3(Math.cos(angle + span), Math.sin(tilt) * 0.42, Math.sin(angle + span)).normalize().multiplyScalar(sunRadius * 0.96);

    const curve = new THREE.CatmullRomCurve3([p0, p1, p2, p3, p4]);
    const tubeGeom = new THREE.TubeGeometry(curve, quality.prominenceTubeSegs, sunRadius * (0.026 + (i % 2) * 0.011), 8, false);
    const promMat = new THREE.ShaderMaterial({
      vertexShader: sunProminenceVertexShader,
      fragmentShader: sunProminenceFragmentShader,
      uniforms: {
        uTime: { value: 0 },
        uPhase: { value: i * 1.37 },
        uColorHot: { value: new THREE.Color(0xfff1a8) },
        uColorEdge: { value: new THREE.Color(0xff5208) }
      },
      transparent: true,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
      fog: false
    });
    const promMesh = new THREE.Mesh(tubeGeom, promMat);
    promMesh.name = `sun_0_prominence_${i}`;
    promMesh.frustumCulled = false;
    prominencesGroup.add(promMesh);
    prominenceMaterials.push(promMat);
    disposables.push(tubeGeom, promMat);
  }
  visualGroup.add(prominencesGroup);

  // 4. VOLUMETRIC CORONAL GOD-RAYS & SUBTLE OPTICAL GLINT (Billboarded toward camera)
  const raysUniforms = {
    uTime: { value: 0 },
    uColorCore: { value: new THREE.Color(0xfff4cc) },
    uColorRay: { value: new THREE.Color(0xff9829) },
    uOpacity: { value: 0.78 }
  };

  const raysSize = sunRadius * 5.6;
  const raysGeom = new THREE.PlaneGeometry(raysSize, raysSize);
  const raysMat = new THREE.ShaderMaterial({
    vertexShader: sunRaysVertexShader,
    fragmentShader: sunRaysFragmentShader,
    uniforms: raysUniforms,
    transparent: true,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false,
    fog: false
  });
  const raysMesh = new THREE.Mesh(raysGeom, raysMat);
  raysMesh.name = 'sun_0_coronal_rays';
  raysMesh.frustumCulled = false;
  visualGroup.add(raysMesh);
  disposables.push(raysGeom, raysMat);

  // 5. GPU CORONAL MASS EJECTION (CME) / SOLAR WIND SPARK PARTICLES
  const pCount = quality.particleCount;
  const pPositions = new Float32Array(pCount * 3);
  const pParams = new Float32Array(pCount * 4);
  for (let i = 0; i < pCount; i++) {
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2.0 * Math.random() - 1.0);
    const speed = 0.055 + Math.random() * 0.11;
    const phase = Math.random();
    pParams[i * 4 + 0] = theta;
    pParams[i * 4 + 1] = phi;
    pParams[i * 4 + 2] = speed;
    pParams[i * 4 + 3] = phase;
    pPositions[i * 3 + 0] = Math.sin(phi) * Math.cos(theta) * sunRadius;
    pPositions[i * 3 + 1] = Math.cos(phi) * sunRadius;
    pPositions[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * sunRadius;
  }
  const particleGeom = new THREE.BufferGeometry();
  particleGeom.setAttribute('position', new THREE.BufferAttribute(pPositions, 3));
  particleGeom.setAttribute('aParams', new THREE.BufferAttribute(pParams, 4));

  const particleUniforms = {
    uTime: { value: 0 },
    uSunRadius: { value: sunRadius },
    uColorHot: { value: new THREE.Color(0xfff4c2) },
    uColorTail: { value: new THREE.Color(0xff6b14) }
  };
  const particleMat = new THREE.ShaderMaterial({
    vertexShader: sunParticleVertexShader,
    fragmentShader: sunParticleFragmentShader,
    uniforms: particleUniforms,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false
  });
  const solarWindPoints = new THREE.Points(particleGeom, particleMat);
  solarWindPoints.name = 'sun_0_solar_wind_particles';
  solarWindPoints.frustumCulled = false;
  visualGroup.add(solarWindPoints);
  disposables.push(particleGeom, particleMat);

  // ===========================================================================
  // 6. BEHIND-THE-PLAYER SUNLIGHT REFLECTION RIG (Illuminates Even Black Enemies)
  // ===========================================================================
  const lightsGroup = new THREE.Group();
  lightsGroup.name = 'sun_0_lights_group';
  rootGroup.add(lightsGroup);

  // Shared target positioned ahead of the player toward the enemies
  const sunLightTarget = new THREE.Object3D();
  sunLightTarget.name = 'sun_0_light_target';
  sunLightTarget.position.set(0, 0, 0);
  lightsGroup.add(sunLightTarget);

  // A) Primary Solar Key Light directly from the Sun behind the player
  // Sculptural intensity: brightly defines dark hulls without blowing out white ceramic enemies
  const sunKeyLight = new THREE.DirectionalLight(0xfff5e4, 1.50);
  sunKeyLight.name = 'sun_0_key_directional_light';
  sunKeyLight.position.copy(sunDirection).multiplyScalar(320);
  sunKeyLight.target = sunLightTarget;
  lightsGroup.add(sunKeyLight);

  // B) Behind-Left Grazing Solar Rim Light to carve sunlit edges & bevels on black ships
  const rimOffsetDir = new THREE.Vector3(-0.62, 0.44, 0.65).normalize();
  const sunRimLight = new THREE.DirectionalLight(0xffe4b8, 0.78);
  sunRimLight.name = 'sun_0_rim_directional_light';
  sunRimLight.position.copy(rimOffsetDir).multiplyScalar(280);
  sunRimLight.target = sunLightTarget;
  lightsGroup.add(sunRimLight);

  // C) Lower-Rear Cool Solar Fill Light so dark enemy undersides read clearly while white hulls keep shadow depth
  const bounceOffsetDir = new THREE.Vector3(-0.24, -0.56, 0.79).normalize();
  const sunBounceLight = new THREE.DirectionalLight(0xcbe2ff, 0.40);
  sunBounceLight.name = 'sun_0_bounce_directional_light';
  sunBounceLight.position.copy(bounceOffsetDir).multiplyScalar(260);
  sunBounceLight.target = sunLightTarget;
  lightsGroup.add(sunBounceLight);

  // D) Subtle Space Hemisphere Lift (warm solar sky zenith, deep cool space shadow floor)
  const sunHemiLight = new THREE.HemisphereLight(0xf6ead6, 0x162233, 0.34);
  sunHemiLight.name = 'sun_0_hemisphere_light';
  lightsGroup.add(sunHemiLight);

  tagSunPermanent(rootGroup);

  let pmremBundle = null;
  let boundScene = null;
  let prevSceneEnvironment = null;
  let elapsedAccum = 0;

  function ensureSolarEnvironmentMap(scene, renderer) {
    if (!scene || !renderer) return;
    if (!pmremBundle) {
      pmremBundle = createSolarReflectionEnvMap(renderer, sunDirection, quality.pmremResolution);
    }
    if (pmremBundle && pmremBundle.texture) {
      if (boundScene !== scene) {
        prevSceneEnvironment = scene.environment || null;
        boundScene = scene;
      }
      if (scene.environment !== pmremBundle.texture) {
        scene.environment = pmremBundle.texture;
      }
    }
  }

  function configureForStage(stageConfig = null, deviceType = null) {
    // Keep natural golden-white sunlight across all stages so enemies always reflect realistic
    // warm solar illumination while subtly harmonizing prominence/corona accent intensity.
    const dev = String(deviceType || (stageConfig && stageConfig.device) || quality.device || 'desktop').toLowerCase();
    const isAr = (dev === 'arcore');
    raysUniforms.uOpacity.value = isAr ? 0.62 : 0.78;
    coronaUniforms.uOpacity.value = isAr ? 0.82 : 0.92;

    // Gentle stage tint harmony on outer coronal edge while preserving crisp golden-white sunlight
    const primaryHex = stageConfig && stageConfig.visual && stageConfig.visual.colors && stageConfig.visual.colors.primary;
    if (primaryHex) {
      _scratchColor.setStyle(primaryHex);
      // Keep 88% warm solar amber + 12% subtle stage harmonic on distant corona edge only
      raysUniforms.uColorRay.value.setHex(0xff9829).lerp(_scratchColor, 0.12);
    } else {
      raysUniforms.uColorRay.value.setHex(0xff9829);
    }

    // Balanced solar key/rim/bounce intensities: illuminates black enemies clearly
    // while preserving crisp shading & panel details on white ceramic enemies without washout.
    sunKeyLight.intensity = isAr ? 1.65 : 1.50;
    sunRimLight.intensity = isAr ? 0.88 : 0.78;
    sunBounceLight.intensity = isAr ? 0.46 : 0.40;
    sunHemiLight.intensity = isAr ? 0.38 : 0.34;
  }

  function update(delta = 0.016, elapsed = null, camera = null, state = null, activeEnemies = null) {
    const dt = Math.min(0.1, Math.max(0, Number(delta) || 0));
    elapsedAccum = (typeof elapsed === 'number' && !Number.isNaN(elapsed)) ? elapsed : (elapsedAccum + dt);

    // Update animated solar shaders
    photosphereUniforms.uTime.value = elapsedAccum;
    coronaUniforms.uTime.value = elapsedAccum;
    raysUniforms.uTime.value = elapsedAccum;
    particleUniforms.uTime.value = elapsedAccum;
    for (let i = 0; i < prominenceMaterials.length; i++) {
      prominenceMaterials[i].uniforms.uTime.value = elapsedAccum;
    }

    // Gentle differential solar rotation
    photosphereMesh.rotation.y = elapsedAccum * 0.032;
    photosphereMesh.rotation.x = 0.18;
    prominencesGroup.rotation.y = elapsedAccum * 0.032;
    prominencesGroup.rotation.x = 0.18;

    // Keep the Sun anchored behind the player on the celestial dome so the player never
    // flies past it, while its world direction stays rock-steady for VR/AR/Desktop/Mobile.
    if (state && state.position && state.position.isVector3) {
      _scratchPlayerPos.copy(state.position);
    } else if (camera && typeof camera.getWorldPosition === 'function') {
      camera.getWorldPosition(_scratchPlayerPos);
    } else {
      _scratchPlayerPos.set(0, 0, 220);
    }

    _scratchSunDir.copy(sunDirection);
    visualGroup.position.copy(_scratchPlayerPos).addScaledVector(_scratchSunDir, sunDistance);

    // Orient coronal god-ray billboard toward active camera
    if (camera) {
      if (typeof camera.getWorldPosition === 'function') {
        camera.getWorldPosition(_scratchTargetPos);
        raysMesh.lookAt(_scratchTargetPos);
      } else if (camera.position) {
        raysMesh.lookAt(camera.position);
      }
    }

    // Keep solar directional lights shining from behind the player onto oncoming enemies in front
    _scratchTargetPos.copy(_scratchPlayerPos).addScaledVector(_scratchSunDir, -140);
    sunLightTarget.position.copy(_scratchTargetPos);
    sunLightTarget.updateMatrixWorld();

    _scratchLightPos.copy(_scratchPlayerPos).addScaledVector(_scratchSunDir, 320);
    sunKeyLight.position.copy(_scratchLightPos);

    _scratchRimDir.copy(rimOffsetDir);
    sunRimLight.position.copy(_scratchPlayerPos).addScaledVector(_scratchRimDir, 280);

    _scratchBounceDir.copy(bounceOffsetDir);
    sunBounceLight.position.copy(_scratchPlayerPos).addScaledVector(_scratchBounceDir, 260);

    // Ensure every active enemy (including black enemies) catches solar reflections cleanly
    if (Array.isArray(activeEnemies) && activeEnemies.length > 0) {
      for (let i = 0; i < activeEnemies.length; i++) {
        enhanceEnemySunlightReflectance(activeEnemies[i]);
      }
    }
  }

  function reset() {
    elapsedAccum = 0;
    photosphereMesh.rotation.set(0.18, 0, 0);
    prominencesGroup.rotation.set(0.18, 0, 0);
    update(0, 0, null, null, null);
  }

  function dispose() {
    if (rootGroup.parent) {
      rootGroup.parent.remove(rootGroup);
    }
    if (boundScene && pmremBundle && boundScene.environment === pmremBundle.texture) {
      boundScene.environment = prevSceneEnvironment;
    }
    if (pmremBundle && pmremBundle.renderTarget) {
      try { pmremBundle.renderTarget.dispose(); } catch (_) {}
      pmremBundle = null;
    }
    for (let i = 0; i < disposables.length; i++) {
      try { disposables[i].dispose(); } catch (_) {}
    }
  }

  const controller = {
    object: rootGroup,
    rootGroup,
    visualGroup,
    lightsGroup,
    photosphereMesh,
    coronaMesh,
    prominencesGroup,
    raysMesh,
    solarWindPoints,
    sunKeyLight,
    sunRimLight,
    sunBounceLight,
    sunHemiLight,
    sunLightTarget,
    sunDirection,
    sunDistance,
    sunRadius,
    duration,
    preserveScale,
    metadata,
    ensureSolarEnvironmentMap,
    enhanceEnemySunlightReflectance,
    configureForStage,
    update,
    reset,
    dispose
  };

  rootGroup.userData.sunController = controller;
  return controller;
}

/**
 * Installs (or updates the existing singleton) procedural Sun & sunlight reflection rig
 * inside the Wormhole XR scene for Desktop, Mobile, VR, or ARCore stages.
 */
export function installStageSun(engineApi, stageConfig = null, options = {}) {
  const api = engineApi || {};
  const scene = api.scene || (typeof window !== 'undefined' && window.scene) || null;
  const renderer = api.renderer || (typeof window !== 'undefined' && window.renderer) || null;
  const camera = api.camera || (typeof window !== 'undefined' && window.camera) || null;
  const state = api.state || (typeof window !== 'undefined' && window.state) || null;
  const device = options.device || (stageConfig && stageConfig.device) || (api.device) || 'desktop';

  if (!scene) return null;

  // Reuse existing installed Sun instance to avoid duplicates across stage switches
  let sun = (typeof api.getSunGraphic === 'function' ? api.getSunGraphic() : null)
    || api.activeSunGraphic
    || (scene.userData && scene.userData.activeSunGraphic)
    || (typeof window !== 'undefined' && window.activeSunGraphic)
    || null;

  if (!sun || !sun.rootGroup || sun.rootGroup.parent !== scene) {
    if (sun && typeof sun.dispose === 'function' && sun.rootGroup && sun.rootGroup.parent !== scene) {
      // Re-attach if detached rather than rebuilding unnecessarily
      scene.add(sun.rootGroup);
    } else {
      sun = createSunGraphic({
        device,
        direction: options.direction || DEFAULT_SUN_DIRECTION,
        distance: options.distance || DEFAULT_SUN_DISTANCE,
        radius: options.radius || DEFAULT_SUN_RADIUS
      });
      scene.add(sun.rootGroup);
    }
  }

  // Temper legacy static lights in wormhole0.js so total scene irradiance stays balanced
  // (preventing white enemies from washing out while letting sun_0.js lead illumination).
  const legacyKeySun = api.keySunLight || scene.getObjectByName('stage1_sunlight');
  if (legacyKeySun && legacyKeySun.isLight) {
    legacyKeySun.intensity = 0.0;
    legacyKeySun.visible = false;
  }
  const legacyHemi = api.hemiSpaceLight || scene.getObjectByName('stage1_hemilight');
  if (legacyHemi && legacyHemi.isLight) {
    legacyHemi.intensity = 0.14;
  }
  const legacyHeadlight = api.cockpitHeadlight || (camera && camera.getObjectByName && camera.getObjectByName('stage1_headlight'));
  if (legacyHeadlight && legacyHeadlight.isLight) {
    legacyHeadlight.intensity = 0.0;
    legacyHeadlight.visible = false;
  }
  const legacyAmbient = api.ambientLight || scene.children.find(c => c && c.isAmbientLight);
  if (legacyAmbient && legacyAmbient.isLight) {
    legacyAmbient.intensity = 0.36;
  }

  sun.ensureSolarEnvironmentMap(scene, renderer);
  sun.configureForStage(stageConfig, device);
  sun.update(0, (state && state.time) || 0, camera, state, (typeof api.getActiveEnemies === 'function' ? api.getActiveEnemies() : null));

  scene.userData = scene.userData || {};
  scene.userData.activeSunGraphic = sun;
  if (typeof api.setSunGraphic === 'function') {
    api.setSunGraphic(sun);
  }
  if (typeof window !== 'undefined') {
    window.activeSunGraphic = sun;
    window.enhanceEnemySunlightReflectance = enhanceEnemySunlightReflectance;
  }

  return sun;
}

export default function createProcedural(api = {}) {
  return createSunGraphic(api);
}
