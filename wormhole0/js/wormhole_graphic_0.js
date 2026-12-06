/**
 * Procedural WebXR Sci-Fi Wormhole Singularity Graphic: wormhole_graphic_0.js
 *
 * Standalone procedural replacement for the inline wormhole graphic in wormhole0.js,
 * upgraded with relativistic special effects and strict anti-sunlight-washout engineering.
 *
 * Special Effects Included:
 *  1. Pitch-Black Relativistic Event Horizon Core (unlit pure void sphere + dark
 *     gravitational absorption boundary for crisp silhouette contrast).
 *  2. Primary & Secondary Counter-Rotating Accretion Disks (multi-octave 2D simplex-FBM
 *     logarithmic spiral plasma, Doppler beaming, bright inner photon ring, and
 *     anti-washout color-preserving soft-knee HDR output).
 *  3. View-Aligned Gravitational Lensing Einstein Ring Halo (bent light arcs wrapping
 *     above and below the black singularity sphere).
 *  4. Pulsing Fresnel Photon Sphere Corona Shell hugging the event horizon.
 *  5. Twin Collimated Relativistic Polar Plasma Jets with flowing helical GLSL plasma.
 *  6. Expanding Gravitational Plasma Shockwave Rings.
 *  7. GPU-Driven Swirling Particle Vortex dropping into the gravity well (dynamically
 *     tinted to match every stage theme).
 *  8. Balanced Distant Singularity Corona Beacon sprite.
 *
 * Anti-Sunlight-Washout Architecture:
 *  - Every mesh uses 100% unlit ShaderMaterial / MeshBasicMaterial / SpriteMaterial
 *    (`fog: false`, zero directional/point/hemisphere light or PMREM `scene.environment`
 *    contribution).
 *  - Every mesh and ancestor is tagged `isWormholeGraphic: true` & `ignoreSunLight: true`
 *    so `sun_0.js` reflectance boosts never touch wormhole materials.
 *  - Shaders apply saturation-preserving soft-knee HDR compression so vivid stage hues
 *    (Cyan, Amber, Violet, Magenta, Crimson, Emerald) stay punchy and deep instead of
 *    clipping or washing out to flat white under ACESFilmicToneMapping + bloom.
 *
 * Compatible with Three.js r160+, Desktop, Mobile, WebXR VR, and ARCore.
 * Calm Chess Games / Wormhole XR (c) 2026.
 */

import * as THREE from 'three';

export const duration = 10.0;
export const preserveScale = true;

export const metadata = {
  id: 'wormhole_graphic_0',
  name: 'Procedural Relativistic Wormhole Singularity (wormhole_graphic_0)',
  version: '1.0.0',
  author: 'Calm Chess Games',
  category: 'celestial_wormhole_environment'
};

const BASE_EVENT_HORIZON_RADIUS = 7.2;
const BASE_ACCRETION_DISK_RADIUS = 36.0;
const DEFAULT_ROTATION_SPEED = 0.85;

const _scratchCamPos = new THREE.Vector3();
const _scratchColorEdge = new THREE.Color();
const _scratchColorCore = new THREE.Color();
const _scratchColorHot = new THREE.Color();
const _scratchColorHalo = new THREE.Color();

function applyColorToTarget(targetColor, val) {
  if (!targetColor || val === undefined || val === null) return;
  if (val && val.isColor) {
    targetColor.copy(val);
  } else if (typeof val === 'number') {
    targetColor.setHex(val);
  } else if (typeof val === 'string') {
    try { targetColor.setStyle(val); } catch (_) {}
  }
}

function tagWormholePermanent(obj) {
  if (!obj) return;
  const applyTags = (node) => {
    node.userData = node.userData || {};
    node.userData.isPermanentEnvironment = true;
    node.userData.isWormholeGraphic = true;
    node.userData.isWormholeGroup = true;
    node.userData.isWormholeMesh = true;
    node.userData.isWormholeRing = true;
    node.userData.ignoreSunLight = true;
  };
  applyTags(obj);
  if (typeof obj.traverse === 'function') {
    obj.traverse(applyTags);
  }
}

function getDeviceQualityProfile(deviceType = 'desktop', requestedParticles = 5500) {
  const dev = String(deviceType || 'desktop').toLowerCase();
  if (dev === 'mobile' || dev === 'arcore') {
    return {
      device: dev,
      diskSegments: 72,
      diskRings: 12,
      sphereSegs: 44,
      particleCount: Math.min(3400, Math.max(1200, requestedParticles || 3400))
    };
  }
  if (dev === 'vr') {
    return {
      device: dev,
      diskSegments: 80,
      diskRings: 14,
      sphereSegs: 52,
      particleCount: Math.min(4200, Math.max(1600, requestedParticles || 4200))
    };
  }
  return {
    device: 'desktop',
    diskSegments: 96,
    diskRings: 16,
    sphereSegs: 64,
    particleCount: Math.min(6000, Math.max(2000, requestedParticles || 5500))
  };
}

// =============================================================================
// CUSTOM GLSL SHADERS (100% UNLIT — ZERO SUNLIGHT INTERACTION / ZERO WASHOUT)
// =============================================================================

const accretionDiskVertexShader = `
  varying vec2 vUv;
  varying vec3 vWorldPosition;
  varying vec3 vNormal;

  void main() {
    vUv = uv;
    vNormal = normalize(normalMatrix * normal);
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorldPosition = worldPos.xyz;
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const accretionDiskFragmentShader = `
  uniform float uTime;
  uniform vec3 uColorCore;
  uniform vec3 uColorEdge;
  uniform vec3 uColorHot;
  uniform float uNoiseScale;
  uniform float uSpeed;
  uniform float uIntensity;

  varying vec2 vUv;
  varying vec3 vWorldPosition;
  varying vec3 vNormal;

  vec3 permute(vec3 x) { return mod(((x * 34.0) + 1.0) * x, 289.0); }

  float snoise(vec2 v) {
    const vec4 C = vec4(
      0.211324865405187, 0.366025403784439,
      -0.577350269189626, 0.024390243902439
    );
    vec2 i  = floor(v + dot(v, C.yy));
    vec2 x0 = v - i + dot(i, C.xx);
    vec2 i1 = (x0.x > x0.y) ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
    vec4 x12 = x0.xyxy + C.xxzz;
    x12.xy -= i1;
    i = mod(i, 289.0);
    vec3 p = permute(permute(i.y + vec3(0.0, i1.y, 1.0)) + i.x + vec3(0.0, i1.x, 1.0));
    vec3 m = max(0.5 - vec3(dot(x0, x0), dot(x12.xy, x12.xy), dot(x12.zw, x12.zw)), 0.0);
    m = m * m;
    m = m * m;
    vec3 x = 2.0 * fract(p * C.www) - 1.0;
    vec3 h = abs(x) - 0.5;
    vec3 ox = floor(x + 0.5);
    vec3 a0 = x - ox;
    m *= 1.79284291400159 - 0.85373472095314 * (a0 * a0 + h * h);
    vec3 g;
    g.x  = a0.x  * x0.x  + h.x  * x0.y;
    g.yz = a0.yz * x12.xz + h.yz * x12.yw;
    return 130.0 * dot(m, g);
  }

  float fbm(vec2 p) {
    float f = 0.0;
    float w = 0.5;
    for (int i = 0; i < 4; i++) {
      f += w * snoise(p);
      p *= 2.05;
      w *= 0.5;
    }
    return f;
  }

  // Color-preserving soft-knee HDR compression: prevents white washout under ACES + bloom
  vec3 softKneePreserveHue(vec3 c, float knee) {
    float peak = max(max(c.r, c.g), max(c.b, 0.0001));
    float compressed = peak / (1.0 + peak / knee);
    return c * (compressed / peak);
  }

  void main() {
    vec2 p = vUv * 2.0 - 1.0;
    float r = length(p);
    float angle = atan(p.y, p.x);

    if (r < 0.21 || r > 0.98) {
      discard;
    }

    // Relativistic logarithmic plasma spiral with multi-octave filament turbulence
    float spiral = angle * 2.0 + 8.5 * log(r + 0.001) - uTime * uSpeed;
    vec2 uvSwirl = vec2(cos(spiral) * r, sin(spiral) * r) * uNoiseScale;

    float n1 = fbm(uvSwirl + vec2(uTime * 0.16, -uTime * 0.24));
    float n2 = fbm(uvSwirl * 2.15 - vec2(-uTime * 0.22, uTime * 0.13));
    float filament = smoothstep(0.15, 0.85, 0.5 + 0.5 * sin(spiral * 3.0 + n1 * 4.2));
    float plasma = clamp(n1 * 0.52 + n2 * 0.34 + filament * 0.26 + 0.42, 0.0, 1.0);

    // Subtle relativistic Doppler beaming (brighter on approaching limb)
    float doppler = 0.88 + 0.34 * sin(angle + 0.8);
    float innerEdge = smoothstep(0.21, 0.31, r);
    float outerEdge = smoothstep(0.98, 0.56, r);
    float radialIntensity = innerEdge * outerEdge;

    // Crisp inner photon ring & fine swirling plasma veins (balanced so bloom never bleaches texture)
    float photonRing = exp(-pow((r - 0.245) * 26.0, 2.0)) * 1.45;
    float resonantRing = exp(-pow((r - 0.52) * 12.0, 2.0)) * (0.22 + 0.48 * filament);

    vec3 baseColor = mix(uColorEdge, uColorCore, pow(plasma, 1.75));
    baseColor = mix(baseColor, uColorHot, clamp(photonRing * 0.42 + resonantRing * 0.18, 0.0, 0.65));

    vec3 rawColor = baseColor * (radialIntensity * (0.85 + 0.95 * plasma) + photonRing * 1.35 + resonantRing * 0.72) * doppler * uIntensity;
    vec3 finalColor = softKneePreserveHue(rawColor, 1.32);

    float alpha = clamp(radialIntensity * (0.42 + plasma * 0.46) + photonRing * 0.28, 0.0, 0.92);
    gl_FragColor = vec4(finalColor, alpha);
  }
`;

const photonRingVertexShader = `
  varying vec3 vNormal;
  varying vec3 vViewPosition;

  void main() {
    vNormal = normalize(normalMatrix * normal);
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    vViewPosition = -mvPosition.xyz;
    gl_Position = projectionMatrix * mvPosition;
  }
`;

const photonRingFragmentShader = `
  uniform float uTime;
  uniform vec3 uHaloColor;
  uniform float uIntensity;

  varying vec3 vNormal;
  varying vec3 vViewPosition;

  void main() {
    vec3 normal = normalize(vNormal);
    vec3 viewDir = normalize(vViewPosition);

    float fresnel = 1.0 - abs(dot(normal, viewDir));
    fresnel = pow(fresnel, 2.6);

    float pulse = 0.86 + 0.14 * sin(uTime * 3.4);
    vec3 glowColor = uHaloColor * fresnel * min(uIntensity, 2.2) * pulse;

    gl_FragColor = vec4(glowColor, clamp(fresnel * 0.78, 0.0, 0.84));
  }
`;

const einsteinRingVertexShader = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const einsteinRingFragmentShader = `
  uniform float uTime;
  uniform vec3 uColorCore;
  uniform vec3 uColorHot;
  uniform vec3 uColorEdge;

  varying vec2 vUv;

  void main() {
    vec2 p = vUv * 2.0 - 1.0;
    float r = length(p);
    if (r < 0.58 || r > 0.98) discard;

    float angle = atan(p.y, p.x);

    // Soft relativistic Einstein gravitational lensing crescent hugging the event horizon tightly
    float primaryArc = exp(-pow((r - 0.68) * 16.0, 2.0));
    float outerHalo = exp(-pow((r - 0.76) * 8.0, 2.0)) * 0.35;

    float shimmer = 0.80 + 0.20 * sin(angle * 5.0 - uTime * 2.4) * cos(angle * 3.0 + uTime * 1.2);
    float arcBias = 0.52 + 0.48 * abs(sin(angle));

    float intensity = (primaryArc * 0.92 + outerHalo) * shimmer * arcBias * smoothstep(0.98, 0.82, r);
    vec3 col = mix(uColorEdge, uColorCore, clamp(primaryArc * 1.05, 0.0, 1.0));
    col = mix(col, uColorHot, clamp(primaryArc * 0.34, 0.0, 0.55));

    float alpha = clamp(intensity * 0.44, 0.0, 0.58);
    gl_FragColor = vec4(col * intensity * 0.58, alpha);
  }
`;

const polarJetVertexShader = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const polarJetFragmentShader = `
  uniform float uTime;
  uniform vec3 uColorCore;
  uniform vec3 uColorHot;

  varying vec2 vUv;

  void main() {
    // vUv.y runs from singularity base (0) outward along polar jet (1)
    float radialFade = pow(sin(vUv.x * 3.14159265), 2.2);
    float baseFade = smoothstep(0.0, 0.22, vUv.y);
    float tipFade = pow(smoothstep(1.0, 0.08, vUv.y), 2.4);

    float helix1 = 0.5 + 0.5 * sin(vUv.x * 18.8495 - vUv.y * 18.0 + uTime * 4.2);
    float helix2 = 0.5 + 0.5 * sin(vUv.x * 12.5663 + vUv.y * 12.0 - uTime * 2.8);
    float stream = clamp(helix1 * 0.62 + helix2 * 0.38, 0.0, 1.0);

    vec3 col = mix(uColorCore, uColorHot, pow(stream, 2.5) * 0.38);
    float alpha = baseFade * tipFade * radialFade * (0.16 + 0.42 * stream) * 0.34;
    gl_FragColor = vec4(col * (0.72 + 0.48 * stream), alpha);
  }
`;

const shockwaveFragmentShader = `
  uniform float uProgress;
  uniform vec3 uColor;
  varying vec2 vUv;

  void main() {
    vec2 p = vUv * 2.0 - 1.0;
    float r = length(p);
    float ring = exp(-pow((r - uProgress) * 13.0, 2.0));
    float fade = (1.0 - uProgress) * smoothstep(0.20, 0.32, uProgress);
    gl_FragColor = vec4(uColor * ring * 1.85 * fade, ring * fade * 0.62);
  }
`;

const particleVertexShader = `
  attribute vec4 params;
  uniform float uTime;
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vColor = color;
    float radius = params.x;
    float baseAngle = params.y;
    float speed = params.z;
    float height = params.w;

    float currentAngle = baseAngle + uTime * speed;
    float drop = -exp(-pow((radius - 7.5) * 0.35, 2.0)) * 6.0;

    vec3 pos = vec3(
      cos(currentAngle) * radius,
      height + drop,
      sin(currentAngle) * radius
    );

    float tiltX = 1.365;
    float cosT = cos(tiltX);
    float sinT = sin(tiltX);
    vec3 tiltedPos = vec3(
      pos.x,
      pos.y * cosT - pos.z * sinT,
      pos.y * sinT + pos.z * cosT
    );

    vec4 mvPosition = modelViewMatrix * vec4(tiltedPos, 1.0);
    gl_Position = projectionMatrix * mvPosition;
    gl_PointSize = clamp((24.0 / max(1.0, -mvPosition.z)) * (1.15 + sin(uTime * 4.0 + baseAngle) * 0.35), 1.2, 9.5);
    vAlpha = smoothstep(50.0, 35.0, radius) * 0.90;
  }
`;

const particleFragmentShader = `
  uniform vec3 uTint;
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vec2 coord = gl_PointCoord - vec2(0.5);
    float dist = length(coord);
    if (dist > 0.5) discard;
    float glow = exp(-dist * 6.2);
    vec3 tinted = mix(vColor, vColor * uTint * 1.45, 0.65);
    gl_FragColor = vec4(tinted * 1.75, glow * vAlpha);
  }
`;

function createDistantCoronaTexture() {
  if (typeof document === 'undefined') return null;
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const cx = size * 0.5;
  const cy = size * 0.5;

  // Balanced radial gradient (rich color, avoids whiteout washout in bloom)
  const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, cx);
  grad.addColorStop(0.0, 'rgba(220, 250, 255, 0.78)');
  grad.addColorStop(0.16, 'rgba(130, 235, 255, 0.68)');
  grad.addColorStop(0.40, 'rgba(60, 175, 255, 0.36)');
  grad.addColorStop(0.70, 'rgba(20, 100, 220, 0.12)');
  grad.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Subtle 4-point celestial diffraction cross
  ctx.save();
  ctx.translate(cx, cy);
  for (let i = 0; i < 2; i++) {
    ctx.rotate(i * (Math.PI * 0.5));
    const spike = ctx.createLinearGradient(-cx, 0, cx, 0);
    spike.addColorStop(0.0, 'rgba(0,0,0,0)');
    spike.addColorStop(0.38, 'rgba(150, 240, 255, 0.14)');
    spike.addColorStop(0.50, 'rgba(255, 255, 255, 0.42)');
    spike.addColorStop(0.62, 'rgba(150, 240, 255, 0.14)');
    spike.addColorStop(1.0, 'rgba(0,0,0,0)');
    ctx.fillStyle = spike;
    ctx.fillRect(-cx, -2.5, size, 5);
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

// =============================================================================
// MAIN PROCEDURAL WORMHOLE GRAPHIC BUILDER
// =============================================================================

export function createWormholeGraphic(options = {}) {
  const eventHorizonRadius = typeof options.eventHorizonRadius === 'number'
    ? options.eventHorizonRadius
    : BASE_EVENT_HORIZON_RADIUS;
  const accretionDiskRadius = typeof options.accretionDiskRadius === 'number'
    ? options.accretionDiskRadius
    : BASE_ACCRETION_DISK_RADIUS;
  const rotationSpeed = typeof options.rotationSpeed === 'number'
    ? options.rotationSpeed
    : DEFAULT_ROTATION_SPEED;
  const quality = getDeviceQualityProfile(options.device || 'desktop', options.particleCount || 5500);

  const rootGroup = new THREE.Group();
  rootGroup.name = 'wormhole_graphic_0_root';

  const disposables = [];

  // 1. PRIMARY ACCRETION DISK
  const accretionUniforms = {
    uTime: { value: 0 },
    uSpeed: { value: rotationSpeed },
    uNoiseScale: { value: 3.4 },
    uIntensity: { value: 0.76 },
    uColorEdge: { value: new THREE.Color(0x003366) },
    uColorCore: { value: new THREE.Color(0x00f0ff) },
    uColorHot: { value: new THREE.Color(0xd6ffff) }
  };

  const accretionDiskMaterial = new THREE.ShaderMaterial({
    vertexShader: accretionDiskVertexShader,
    fragmentShader: accretionDiskFragmentShader,
    uniforms: accretionUniforms,
    transparent: true,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false
  });

  const diskGeom = new THREE.RingGeometry(
    eventHorizonRadius * 0.85,
    accretionDiskRadius,
    quality.diskSegments,
    quality.diskRings
  );
  const accretionDiskMesh = new THREE.Mesh(diskGeom, accretionDiskMaterial);
  accretionDiskMesh.name = 'wormhole_graphic_0_accretion_disk_primary';
  accretionDiskMesh.rotation.x = Math.PI / 3.4;
  rootGroup.add(accretionDiskMesh);
  disposables.push(diskGeom, accretionDiskMaterial);

  // 2. SECONDARY COUNTER-ROTATING ACCRETION DISK
  const secondaryDiskMaterial = new THREE.ShaderMaterial({
    vertexShader: accretionDiskVertexShader,
    fragmentShader: accretionDiskFragmentShader,
    uniforms: {
      uTime: { value: 0 },
      uSpeed: { value: -rotationSpeed * 0.6 },
      uNoiseScale: { value: 3.8 },
      uIntensity: { value: 0.54 },
      uColorEdge: { value: new THREE.Color(0x001f3f) },
      uColorCore: { value: new THREE.Color(0x00f0ff) },
      uColorHot: { value: new THREE.Color(0xd6ffff) }
    },
    transparent: true,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false
  });

  const diskGeomSecondary = new THREE.RingGeometry(
    eventHorizonRadius * 0.90,
    accretionDiskRadius * 0.85,
    Math.max(48, quality.diskSegments - 16),
    Math.max(8, quality.diskRings - 4)
  );
  const accretionDiskMesh2 = new THREE.Mesh(diskGeomSecondary, secondaryDiskMaterial);
  accretionDiskMesh2.name = 'wormhole_graphic_0_accretion_disk_secondary';
  accretionDiskMesh2.rotation.x = -Math.PI / 3.8;
  accretionDiskMesh2.rotation.y = Math.PI / 6;
  rootGroup.add(accretionDiskMesh2);
  disposables.push(diskGeomSecondary, secondaryDiskMaterial);

  // 3. PITCH-BLACK RELATIVISTIC EVENT HORIZON CORE (100% Unlit Pure Void)
  const horizonGeom = new THREE.SphereGeometry(eventHorizonRadius, quality.sphereSegs, quality.sphereSegs);
  const horizonMat = new THREE.MeshBasicMaterial({
    color: 0x000000,
    fog: false,
    toneMapped: false
  });
  const horizonMesh = new THREE.Mesh(horizonGeom, horizonMat);
  horizonMesh.name = 'wormhole_graphic_0_event_horizon';
  horizonMesh.renderOrder = 2;
  rootGroup.add(horizonMesh);
  disposables.push(horizonGeom, horizonMat);

  // 4. PHOTON RING FRESNEL CORONA SHELL
  const photonRingUniforms = {
    uTime: { value: 0 },
    uHaloColor: { value: new THREE.Color(0x00f0ff) },
    uIntensity: { value: 2.15 }
  };

  const photonRingMaterial = new THREE.ShaderMaterial({
    vertexShader: photonRingVertexShader,
    fragmentShader: photonRingFragmentShader,
    uniforms: photonRingUniforms,
    transparent: true,
    blending: THREE.AdditiveBlending,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false
  });

  const photonGeom = new THREE.SphereGeometry(eventHorizonRadius * 1.07, quality.sphereSegs, quality.sphereSegs);
  const photonSphere = new THREE.Mesh(photonGeom, photonRingMaterial);
  photonSphere.name = 'wormhole_graphic_0_photon_sphere';
  photonSphere.renderOrder = 3;
  rootGroup.add(photonSphere);
  disposables.push(photonGeom, photonRingMaterial);

  // 5. GRAVITATIONAL LENSING EINSTEIN RING HALO (Billboarded toward camera)
  const einsteinUniforms = {
    uTime: { value: 0 },
    uColorEdge: { value: new THREE.Color(0x003366) },
    uColorCore: { value: new THREE.Color(0x00f0ff) },
    uColorHot: { value: new THREE.Color(0xd6ffff) }
  };
  const einsteinMat = new THREE.ShaderMaterial({
    vertexShader: einsteinRingVertexShader,
    fragmentShader: einsteinRingFragmentShader,
    uniforms: einsteinUniforms,
    transparent: true,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false,
    fog: false
  });
  const einsteinGeom = new THREE.PlaneGeometry(eventHorizonRadius * 3.15, eventHorizonRadius * 3.15);
  const einsteinRingMesh = new THREE.Mesh(einsteinGeom, einsteinMat);
  einsteinRingMesh.name = 'wormhole_graphic_0_einstein_lensing_ring';
  einsteinRingMesh.renderOrder = 4;
  rootGroup.add(einsteinRingMesh);
  disposables.push(einsteinGeom, einsteinMat);

  // 6. TWIN RELATIVISTIC POLAR PLASMA JETS (Aligned to Singularity Spin Axis)
  const polarJetsGroup = new THREE.Group();
  polarJetsGroup.name = 'wormhole_graphic_0_polar_jets';
  polarJetsGroup.rotation.x = Math.PI / 3.4 - Math.PI / 2;

  const polarJetUniforms = {
    uTime: { value: 0 },
    uColorCore: { value: new THREE.Color(0x00f0ff) },
    uColorHot: { value: new THREE.Color(0xd6ffff) }
  };
  const polarJetMat = new THREE.ShaderMaterial({
    vertexShader: polarJetVertexShader,
    fragmentShader: polarJetFragmentShader,
    uniforms: polarJetUniforms,
    transparent: true,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false,
    fog: false
  });
  const jetLength = accretionDiskRadius * 1.25;
  const jetGeomNorth = new THREE.CylinderGeometry(eventHorizonRadius * 0.72, eventHorizonRadius * 0.18, jetLength, 24, 1, true);
  jetGeomNorth.translate(0, eventHorizonRadius * 0.95 + jetLength * 0.5, 0);
  const jetNorth = new THREE.Mesh(jetGeomNorth, polarJetMat);
  jetNorth.name = 'wormhole_graphic_0_polar_jet_north';

  const jetGeomSouth = new THREE.CylinderGeometry(eventHorizonRadius * 0.18, eventHorizonRadius * 0.72, jetLength, 24, 1, true);
  jetGeomSouth.translate(0, -(eventHorizonRadius * 0.95 + jetLength * 0.5), 0);
  const jetSouth = new THREE.Mesh(jetGeomSouth, polarJetMat);
  jetSouth.name = 'wormhole_graphic_0_polar_jet_south';

  polarJetsGroup.add(jetNorth, jetSouth);
  rootGroup.add(polarJetsGroup);
  disposables.push(jetGeomNorth, jetGeomSouth, polarJetMat);

  // 7. GRAVITATIONAL EXPANDING SHOCKWAVES
  const shockwaveCount = 3;
  const shockwaves = [];
  for (let i = 0; i < shockwaveCount; i++) {
    const swGeom = new THREE.RingGeometry(eventHorizonRadius, accretionDiskRadius * 1.3, 64);
    const swMat = new THREE.ShaderMaterial({
      vertexShader: accretionDiskVertexShader,
      fragmentShader: shockwaveFragmentShader,
      uniforms: {
        uProgress: { value: i / shockwaveCount },
        uColor: { value: new THREE.Color(0x00e5ff) }
      },
      transparent: true,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
      fog: false
    });
    const swMesh = new THREE.Mesh(swGeom, swMat);
    swMesh.name = `wormhole_graphic_0_ring_wave_${i}`;
    swMesh.rotation.x = Math.PI / 2.3;
    rootGroup.add(swMesh);
    shockwaves.push({ mesh: swMesh, speed: 0.15 + i * 0.05 });
    disposables.push(swGeom, swMat);
  }

  // 8. GPU SWIRLING PARTICLE VORTEX
  const pCount = quality.particleCount;
  const particleGeometry = new THREE.BufferGeometry();
  const particlePositions = new Float32Array(pCount * 3);
  const particleColors = new Float32Array(pCount * 3);
  const particleParams = new Float32Array(pCount * 4);

  const baseTone = new THREE.Color(0xd8f8ff);
  const midTone = new THREE.Color(0x8fdfff);
  const hotTone = new THREE.Color(0xffffff);
  const tempCol = new THREE.Color();

  for (let i = 0; i < pCount; i++) {
    const rNorm = Math.pow(Math.random(), 1.7);
    const radius = eventHorizonRadius * 1.05 + rNorm * (accretionDiskRadius * 1.4);
    const angle = Math.random() * Math.PI * 2;
    const speed = (0.4 + (1.0 - rNorm) * 1.8) * rotationSpeed;
    const heightOffset = (Math.random() - 0.5) * (radius * 0.15);

    particleParams[i * 4 + 0] = radius;
    particleParams[i * 4 + 1] = angle;
    particleParams[i * 4 + 2] = speed;
    particleParams[i * 4 + 3] = heightOffset;

    particlePositions[i * 3 + 0] = Math.cos(angle) * radius;
    particlePositions[i * 3 + 1] = heightOffset;
    particlePositions[i * 3 + 2] = Math.sin(angle) * radius;

    if (rNorm < 0.25) {
      tempCol.lerpColors(baseTone, hotTone, Math.random());
    } else {
      tempCol.lerpColors(midTone, baseTone, Math.random());
    }
    particleColors[i * 3 + 0] = tempCol.r;
    particleColors[i * 3 + 1] = tempCol.g;
    particleColors[i * 3 + 2] = tempCol.b;
  }

  particleGeometry.setAttribute('position', new THREE.BufferAttribute(particlePositions, 3));
  particleGeometry.setAttribute('color', new THREE.BufferAttribute(particleColors, 3));
  particleGeometry.setAttribute('params', new THREE.BufferAttribute(particleParams, 4));

  const particleMaterial = new THREE.ShaderMaterial({
    vertexShader: particleVertexShader,
    fragmentShader: particleFragmentShader,
    uniforms: {
      uTime: { value: 0 },
      uTint: { value: new THREE.Color(0x00f0ff) }
    },
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    vertexColors: true,
    fog: false
  });
  const particleSystem = new THREE.Points(particleGeometry, particleMaterial);
  particleSystem.name = 'wormhole_particle_system';
  rootGroup.add(particleSystem);
  disposables.push(particleGeometry, particleMaterial);

  // 9. DISTANT SINGULARITY CORONA BEACON SPRITE (Balanced so it never washes out)
  const coronaTex = createDistantCoronaTexture();
  const coronaSpriteMat = new THREE.SpriteMaterial({
    map: coronaTex,
    color: 0x00f0ff,
    transparent: true,
    opacity: 0.42,
    blending: THREE.AdditiveBlending,
    fog: false,
    depthWrite: false
  });
  const wormholeCorona = new THREE.Sprite(coronaSpriteMat);
  wormholeCorona.name = 'wormhole_graphic_0_distant_corona';
  wormholeCorona.scale.set(82, 82, 1);
  wormholeCorona.position.set(0, 0, 0);
  rootGroup.add(wormholeCorona);
  if (coronaTex) disposables.push(coronaTex);
  disposables.push(coronaSpriteMat);

  tagWormholePermanent(rootGroup);

  let elapsedAccum = 0;

  function applyTheme(visual) {
    if (!visual) return;
    const uniforms = visual.uniforms || visual.shaderUniforms || null;
    const primary = visual.primaryColor || (visual.colors && visual.colors.primary) || null;

    if (uniforms) {
      if (uniforms.uColorEdge) {
        applyColorToTarget(accretionUniforms.uColorEdge.value, uniforms.uColorEdge);
        applyColorToTarget(secondaryDiskMaterial.uniforms.uColorEdge.value, uniforms.uColorEdge);
        applyColorToTarget(einsteinUniforms.uColorEdge.value, uniforms.uColorEdge);
      }
      if (uniforms.uColorCore) {
        applyColorToTarget(accretionUniforms.uColorCore.value, uniforms.uColorCore);
        applyColorToTarget(secondaryDiskMaterial.uniforms.uColorCore.value, uniforms.uColorCore);
        applyColorToTarget(einsteinUniforms.uColorCore.value, uniforms.uColorCore);
        applyColorToTarget(polarJetUniforms.uColorCore.value, uniforms.uColorCore);
        applyColorToTarget(particleMaterial.uniforms.uTint.value, uniforms.uColorCore);
      }
      if (uniforms.uColorHot) {
        applyColorToTarget(accretionUniforms.uColorHot.value, uniforms.uColorHot);
        applyColorToTarget(secondaryDiskMaterial.uniforms.uColorHot.value, uniforms.uColorHot);
        applyColorToTarget(einsteinUniforms.uColorHot.value, uniforms.uColorHot);
        applyColorToTarget(polarJetUniforms.uColorHot.value, uniforms.uColorHot);
      }
      if (uniforms.uHaloColor) {
        applyColorToTarget(photonRingUniforms.uHaloColor.value, uniforms.uHaloColor);
        applyColorToTarget(wormholeCorona.material.color, uniforms.uHaloColor);
        for (let i = 0; i < shockwaves.length; i++) {
          applyColorToTarget(shockwaves[i].mesh.material.uniforms.uColor.value, uniforms.uHaloColor);
        }
      }
    } else if (primary) {
      applyColorToTarget(accretionUniforms.uColorCore.value, primary);
      applyColorToTarget(secondaryDiskMaterial.uniforms.uColorCore.value, primary);
      applyColorToTarget(photonRingUniforms.uHaloColor.value, primary);
      applyColorToTarget(einsteinUniforms.uColorCore.value, primary);
      applyColorToTarget(polarJetUniforms.uColorCore.value, primary);
      applyColorToTarget(particleMaterial.uniforms.uTint.value, primary);
      applyColorToTarget(wormholeCorona.material.color, primary);
      for (let i = 0; i < shockwaves.length; i++) {
        applyColorToTarget(shockwaves[i].mesh.material.uniforms.uColor.value, primary);
      }
    }
  }

  function applyEnvironmentConfig(envCfg = null) {
    if (!envCfg) return;
    const parseNum = (v, def) => (v !== undefined && v !== null && v !== '' && !Number.isNaN(parseFloat(v))) ? parseFloat(v) : def;
    const envScale = Math.max(0.1, Math.min(10.0, parseNum(envCfg.scale, 1.0)));
    const hRad = Math.max(1.0, Math.min(100.0, parseNum(envCfg.eventHorizonRadius ?? envCfg.event_horizon_radius, BASE_EVENT_HORIZON_RADIUS)));
    const dRad = Math.max(5.0, Math.min(300.0, parseNum(envCfg.accretionDiskRadius ?? envCfg.accretion_disk_radius, BASE_ACCRETION_DISK_RADIUS)));
    const rotSpd = Math.max(0.0, Math.min(5.0, parseNum(envCfg.rotationSpeed ?? envCfg.rotation_speed, DEFAULT_ROTATION_SPEED)));

    const hScale = (hRad / BASE_EVENT_HORIZON_RADIUS) * envScale;
    const dScale = (dRad / BASE_ACCRETION_DISK_RADIUS) * envScale;

    horizonMesh.scale.set(hScale, hScale, hScale);
    photonSphere.scale.set(hScale, hScale, hScale);
    einsteinRingMesh.scale.set(hScale, hScale, hScale);
    accretionDiskMesh.scale.set(dScale, dScale, dScale);
    accretionDiskMesh2.scale.set(dScale, dScale, dScale);
    polarJetsGroup.scale.set(hScale, dScale, hScale);

    accretionUniforms.uSpeed.value = rotSpd;
    secondaryDiskMaterial.uniforms.uSpeed.value = -rotSpd * 0.6;

    // Apply optional database color overrides
    if (envCfg.color_edge) {
      applyColorToTarget(accretionUniforms.uColorEdge.value, envCfg.color_edge);
      applyColorToTarget(secondaryDiskMaterial.uniforms.uColorEdge.value, envCfg.color_edge);
      applyColorToTarget(einsteinUniforms.uColorEdge.value, envCfg.color_edge);
    }
    if (envCfg.color_core) {
      applyColorToTarget(accretionUniforms.uColorCore.value, envCfg.color_core);
      applyColorToTarget(secondaryDiskMaterial.uniforms.uColorCore.value, envCfg.color_core);
      applyColorToTarget(einsteinUniforms.uColorCore.value, envCfg.color_core);
      applyColorToTarget(polarJetUniforms.uColorCore.value, envCfg.color_core);
      applyColorToTarget(particleMaterial.uniforms.uTint.value, envCfg.color_core);
    }
    if (envCfg.color_hot) {
      applyColorToTarget(accretionUniforms.uColorHot.value, envCfg.color_hot);
      applyColorToTarget(secondaryDiskMaterial.uniforms.uColorHot.value, envCfg.color_hot);
      applyColorToTarget(einsteinUniforms.uColorHot.value, envCfg.color_hot);
      applyColorToTarget(polarJetUniforms.uColorHot.value, envCfg.color_hot);
    }
    if (envCfg.color_halo) {
      applyColorToTarget(photonRingUniforms.uHaloColor.value, envCfg.color_halo);
      applyColorToTarget(wormholeCorona.material.color, envCfg.color_halo);
      for (let i = 0; i < shockwaves.length; i++) {
        applyColorToTarget(shockwaves[i].mesh.material.uniforms.uColor.value, envCfg.color_halo);
      }
    }
  }

  function resetScale() {
    horizonMesh.scale.set(1, 1, 1);
    photonSphere.scale.set(1, 1, 1);
    einsteinRingMesh.scale.set(1, 1, 1);
    accretionDiskMesh.scale.set(1, 1, 1);
    accretionDiskMesh2.scale.set(1, 1, 1);
    polarJetsGroup.scale.set(1, 1, 1);
    accretionUniforms.uSpeed.value = DEFAULT_ROTATION_SPEED;
    secondaryDiskMaterial.uniforms.uSpeed.value = -DEFAULT_ROTATION_SPEED * 0.6;
  }

  function update(delta = 0.016, elapsed = null, camera = null) {
    const dt = Math.min(0.1, Math.max(0, Number(delta) || 0));
    elapsedAccum = (typeof elapsed === 'number' && !Number.isNaN(elapsed)) ? elapsed : (elapsedAccum + dt);

    accretionUniforms.uTime.value = elapsedAccum;
    secondaryDiskMaterial.uniforms.uTime.value = elapsedAccum;
    photonRingUniforms.uTime.value = elapsedAccum;
    einsteinUniforms.uTime.value = elapsedAccum;
    polarJetUniforms.uTime.value = elapsedAccum;
    particleMaterial.uniforms.uTime.value = elapsedAccum;

    for (let i = 0; i < shockwaves.length; i++) {
      const sw = shockwaves[i];
      let prog = sw.mesh.material.uniforms.uProgress.value + dt * sw.speed;
      if (prog > 1.0) prog = 0.22;
      sw.mesh.material.uniforms.uProgress.value = prog;
    }

    // Billboard Einstein gravitational lensing ring toward the viewer
    if (camera) {
      if (typeof camera.getWorldPosition === 'function') {
        camera.getWorldPosition(_scratchCamPos);
        einsteinRingMesh.lookAt(_scratchCamPos);
      } else if (camera.position) {
        einsteinRingMesh.lookAt(camera.position);
      }
    }

    // Gentle distant corona breathing pulse
    const pulseScale = 78.0 + Math.sin(elapsedAccum * 2.2) * 5.5;
    wormholeCorona.scale.set(pulseScale, pulseScale, 1.0);
  }

  function reset() {
    elapsedAccum = 0;
    resetScale();
    update(0, 0, null);
  }

  function dispose() {
    if (rootGroup.parent) {
      rootGroup.parent.remove(rootGroup);
    }
    for (let i = 0; i < disposables.length; i++) {
      try { disposables[i].dispose(); } catch (_) {}
    }
  }

  const controller = {
    object: rootGroup,
    rootGroup,
    accretionDiskMesh,
    accretionDiskMesh2,
    accretionDiskMaterial,
    accretionUniforms,
    secondaryDiskMaterial,
    horizonMesh,
    photonSphere,
    photonRingMaterial,
    photonRingUniforms,
    einsteinRingMesh,
    polarJetsGroup,
    shockwaves,
    particleSystem,
    particleMaterial,
    wormholeCorona,
    duration,
    preserveScale,
    metadata,
    applyTheme,
    applyEnvironmentConfig,
    resetScale,
    update,
    reset,
    dispose
  };

  rootGroup.userData.wormholeController = controller;
  return controller;
}

/**
 * Installs (or updates the existing singleton) procedural Wormhole Graphic
 * inside the Wormhole XR scene for Desktop, Mobile, VR, or ARCore stages.
 */
export function installStageWormhole(engineApi, stageConfig = null, options = {}) {
  const api = engineApi || {};
  const scene = api.scene || (typeof window !== 'undefined' && window.scene) || null;
  const camera = api.camera || (typeof window !== 'undefined' && window.camera) || null;
  const state = api.state || (typeof window !== 'undefined' && window.state) || null;
  const device = options.device || (stageConfig && stageConfig.device) || api.device || 'desktop';

  if (!scene) return null;

  let wh = (typeof api.getWormholeGraphic === 'function' ? api.getWormholeGraphic() : null)
    || api.activeWormholeGraphic
    || (scene.userData && scene.userData.activeWormholeGraphic)
    || (typeof window !== 'undefined' && window.activeWormholeGraphic)
    || null;

  if (!wh || !wh.rootGroup) {
    wh = createWormholeGraphic({
      device,
      eventHorizonRadius: (stageConfig && stageConfig.visual && stageConfig.visual.environmentParams && stageConfig.visual.environmentParams.eventHorizonRadius) || BASE_EVENT_HORIZON_RADIUS,
      accretionDiskRadius: (stageConfig && stageConfig.visual && stageConfig.visual.environmentParams && stageConfig.visual.environmentParams.accretionDiskRadius) || BASE_ACCRETION_DISK_RADIUS,
      rotationSpeed: (stageConfig && stageConfig.visual && stageConfig.visual.environmentParams && stageConfig.visual.environmentParams.rotationSpeed) || DEFAULT_ROTATION_SPEED,
      particleCount: (stageConfig && stageConfig.visual && stageConfig.visual.particles && stageConfig.visual.particles.count) || 5500
    });
    scene.add(wh.rootGroup);
  } else if (wh.rootGroup.parent !== scene) {
    scene.add(wh.rootGroup);
  }

  // Apply stage theme & environment scale/speed cleanly
  if (stageConfig && stageConfig.visual) {
    wh.applyTheme(stageConfig.visual);
    if (stageConfig.visual.environmentParams) {
      wh.applyEnvironmentConfig(stageConfig.visual.environmentParams);
    }
  } else if (stageConfig && stageConfig.environment) {
    wh.applyEnvironmentConfig(stageConfig.environment);
  }

  wh.update(0, (state && state.time) || 0, camera);

  scene.userData = scene.userData || {};
  scene.userData.activeWormholeGraphic = wh;
  if (typeof api.setWormholeGraphic === 'function') {
    api.setWormholeGraphic(wh);
  }
  if (typeof window !== 'undefined') {
    window.activeWormholeGraphic = wh;
  }

  return wh;
}

export default function createProcedural(api = {}) {
  return createWormholeGraphic(api);
}
