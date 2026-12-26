/**
 * Wormhole XR - True 3D Relativistic Accretion Torus Ring & Curving Fly-Through Warp Tunnel
 * Modeled from approved Nano Banana 3 concept renders:
 *  - relativistic_wormhole_ring_0.png (thick glowing 3D accretion torus + 4 brushed titanium containment clamps)
 *  - curving_warp_tunnel_0.png (sweeping CatmullRomCurve3 3D energy corridor with hex-grid facets & glowing containment rings)
 *
 * Seamless < 5,000 KM Fly-Through:
 *  - Triggers automatically when ship crosses < 5,000 KM from the wormhole (or engages Warp Jump)
 *  - Flies player seamlessly INSIDE and THROUGH the curving CatmullRomCurve3 tunnel into the next stage
 *  - VR Comfort Protection: clamps lateral roll/twist along tunnel curve strictly to ±4° (0.0698 rad)
 *
 * Calm Chess Games / Wormhole XR (C) 2026
 */

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { STAGE_PALETTES } from './deep_space_scenery_0.js';

const MAX_VR_ROLL_RAD = THREE.MathUtils.degToRad(4.0); // Strict ±4° VR comfort roll clamp

const accretionTorusVertexShader = `
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vViewPos;
  void main() {
    vUv = uv;
    vNormal = normalize(normalMatrix * normal);
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    vViewPos = -mvPos.xyz;
    gl_Position = projectionMatrix * mvPos;
  }
`;

const accretionTorusFragmentShader = `
  uniform float uTime;
  uniform vec3 uPrimary;
  uniform vec3 uSecondary;
  uniform vec3 uHot;
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vViewPos;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
  }
  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
      f.y
    );
  }

  void main() {
    // Swirling helical relativistic plasma bands wrapping tightly around the 3D torus
    float helical = vUv.x * 12.0 + vUv.y * 4.0 - uTime * 2.1;
    float streak1 = pow(0.5 + 0.5 * sin(helical * 3.14159 + noise(vUv * 10.0 + uTime * 0.4) * 2.2), 2.4);
    float streak2 = pow(0.5 + 0.5 * sin((vUv.x * 18.0 - vUv.y * 6.0 + uTime * 2.8) * 3.14159), 3.6);
    float fresnel = pow(1.0 - abs(dot(normalize(vNormal), normalize(vViewPos))), 1.7);

    vec3 col = mix(uSecondary, uPrimary, clamp(streak1 * 0.85 + 0.25, 0.0, 1.0));
    col = mix(col, uHot, clamp(streak2 * 0.65 + fresnel * 0.5, 0.0, 0.88));

    // Soft-knee HDR clamp to prevent white washout under bloom
    float peak = max(max(col.r, col.g), max(col.b, 0.001));
    col *= (peak / (1.0 + peak / 1.45)) / peak;

    float alpha = clamp(0.68 + streak1 * 0.22 + fresnel * 0.18, 0.0, 0.96);
    gl_FragColor = vec4(col * 1.25, alpha);
  }
`;

const tunnelTubeVertexShader = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const tunnelTubeFragmentShader = `
  uniform float uTime;
  uniform vec3 uPrimary;
  uniform vec3 uSecondary;
  uniform float uProgress;
  varying vec2 vUv;

  // Crisp procedural hex-grid energy cell distance
  float hexGrid(vec2 p) {
    p *= vec2(1.0, 1.73205);
    vec2 g1 = mod(p, vec2(1.0, 1.0)) - 0.5;
    vec2 g2 = mod(p + 0.5, vec2(1.0, 1.0)) - 0.5;
    vec2 gv = dot(g1, g1) < dot(g2, g2) ? g1 : g2;
    float d = max(abs(gv.x) * 0.866025 + abs(gv.y) * 0.5, abs(gv.y));
    return smoothstep(0.41, 0.48, d);
  }

  void main() {
    // vUv.x runs along the CatmullRomCurve3 length; vUv.y wraps around tunnel circumference
    float flow = vUv.x * 16.0 - uTime * 3.8;
    float rings = pow(0.5 + 0.5 * sin(flow * 6.28318), 5.0);
    float ribs = pow(0.5 + 0.5 * sin(vUv.y * 8.0 * 6.28318), 8.0);
    float hex = hexGrid(vec2(vUv.x * 26.0 - uTime * 1.4, vUv.y * 10.0));
    float swirl = 0.5 + 0.5 * sin(vUv.x * 22.0 + vUv.y * 12.0 - uTime * 5.2);

    vec3 col = mix(uSecondary * 0.45, uPrimary, clamp(rings * 0.7 + hex * 0.45 + swirl * 0.25, 0.0, 1.0));
    col += vec3(0.75, 0.95, 1.0) * (rings * 0.45 + ribs * 0.55);

    // Fade gently at far exit into bright portal flare
    float exitFlare = smoothstep(0.82, 1.0, vUv.x);
    col = mix(col, vec3(0.92, 0.98, 1.0), exitFlare * 0.7);

    float entryFade = smoothstep(0.0, 0.04, vUv.x);
    float alpha = clamp((0.34 + rings * 0.48 + ribs * 0.38 + hex * 0.28 + exitFlare * 0.5) * entryFade, 0.0, 0.95);
    gl_FragColor = vec4(col * 1.15, alpha);
  }
`;

/**
 * Builds the 4 brushed-titanium magnetic containment clamp brackets (merged into 2 meshes
 * for minimal draw calls) around the 3D relativistic accretion torus matching relativistic_wormhole_ring_0.png.
 */
function buildContainmentClamps(radius, tubeRadius, clampMat, ventMat) {
  const hullGeos = [];
  const ventGeos = [];

  for (let i = 0; i < 4; i++) {
    const ang = (i * Math.PI) * 0.5 + Math.PI * 0.25;
    const cx = Math.cos(ang) * radius;
    const cy = Math.sin(ang) * radius;

    const m = new THREE.Matrix4();
    const rotZ = new THREE.Matrix4().makeRotationZ(ang);
    const trans = new THREE.Matrix4().makeTranslation(cx, cy, 0);
    m.multiplyMatrices(trans, rotZ);

    // Main curved armored clamp housing wrapping around torus tube
    const body = new THREE.BoxGeometry(tubeRadius * 2.55, tubeRadius * 1.55, tubeRadius * 2.65);
    body.applyMatrix4(m);
    hullGeos.push(body);

    // Flank reinforcement flanges
    const flange = new THREE.BoxGeometry(tubeRadius * 2.85, tubeRadius * 0.45, tubeRadius * 2.95);
    const fTop = flange.clone().translate(0, tubeRadius * 0.68, 0).applyMatrix4(m);
    const fBot = flange.clone().translate(0, -tubeRadius * 0.68, 0).applyMatrix4(m);
    hullGeos.push(fTop, fBot);
    flange.dispose();

    // Glowing cyan emitter vents on front & outer rim of each clamp
    const vent = new THREE.BoxGeometry(tubeRadius * 0.35, tubeRadius * 0.92, tubeRadius * 0.55);
    const vOut = vent.clone().translate(tubeRadius * 1.25, 0, 0).applyMatrix4(m);
    const vFront = vent.clone().translate(0, 0, tubeRadius * 1.32).applyMatrix4(m);
    ventGeos.push(vOut, vFront);
    vent.dispose();
  }

  const group = new THREE.Group();
  group.name = 'Wormhole_ContainmentClamps';
  group.userData.isPermanentEnvironment = true;

  const mergedHull = mergeGeometries(hullGeos, false);
  hullGeos.forEach((g) => g.dispose());
  if (mergedHull) {
    const hullMesh = new THREE.Mesh(mergedHull, clampMat);
    hullMesh.name = 'Wormhole_ContainmentClamps_Hull';
    hullMesh.userData.isPermanentEnvironment = true;
    group.add(hullMesh);
  }

  const mergedVents = mergeGeometries(ventGeos, false);
  ventGeos.forEach((g) => g.dispose());
  if (mergedVents) {
    const ventMesh = new THREE.Mesh(mergedVents, ventMat);
    ventMesh.name = 'Wormhole_ContainmentClamps_Vents';
    ventMesh.userData.isPermanentEnvironment = true;
    group.add(ventMesh);
  }

  return group;
}

export function createRelativisticWormholeTunnel(options = {}) {
  const scene = options.scene;
  const pbrSuite = options.pbrSuite || null;
  const torusRadius = options.torusRadius || 16.5;
  const torusTube = options.torusTube || 4.1;

  const rootGroup = new THREE.Group();
  rootGroup.name = 'Relativistic_3D_Wormhole_And_Tunnel';
  rootGroup.userData.isPermanentEnvironment = true;
  rootGroup.userData.isWormholeGraphic = true;
  rootGroup.userData.ignoreSunLight = true;

  const pal = STAGE_PALETTES[1];

  // ---------------------------------------------------------------------------
  // 1. TRUE 3D RELATIVISTIC ACCRETION TORUS + 4 TITANIUM CONTAINMENT CLAMPS
  // ---------------------------------------------------------------------------
  const portalGroup = new THREE.Group();
  portalGroup.name = 'Relativistic_Accretion_Torus_Portal';
  portalGroup.userData.isPermanentEnvironment = true;

  const torusGeo = new THREE.TorusGeometry(torusRadius, torusTube, 28, 72);
  const torusUniforms = {
    uTime: { value: 0 },
    uPrimary: { value: new THREE.Color(pal.primary) },
    uSecondary: { value: new THREE.Color(pal.secondary) },
    uHot: { value: new THREE.Color(0xe6fbff) }
  };
  const torusMat = new THREE.ShaderMaterial({
    uniforms: torusUniforms,
    vertexShader: accretionTorusVertexShader,
    fragmentShader: accretionTorusFragmentShader,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    fog: false
  });
  const torusMesh = new THREE.Mesh(torusGeo, torusMat);
  torusMesh.name = 'Relativistic_Accretion_Torus';
  torusMesh.userData.isPermanentEnvironment = true;
  torusMesh.userData.ignoreSunLight = true;
  portalGroup.add(torusMesh);

  const clampMat = new THREE.MeshStandardMaterial({
    color: 0x3b4858,
    metalness: 0.85,
    roughness: 0.34,
    emissive: new THREE.Color(pal.secondary),
    emissiveIntensity: 0.16
  });
  if (pbrSuite) {
    pbrSuite.applyToMaterial(clampMat, { normalScale: 1.1, emissiveHex: pal.primary, emissiveIntensity: 0.3 });
  }
  const ventMat = new THREE.MeshBasicMaterial({
    color: pal.primary,
    transparent: true,
    opacity: 0.95
  });
  const clampsGroup = buildContainmentClamps(torusRadius, torusTube, clampMat, ventMat);
  portalGroup.add(clampsGroup);
  rootGroup.add(portalGroup);

  // ---------------------------------------------------------------------------
  // 2. CURVING 3D FLY-THROUGH WARP TUNNEL ALONG CatmullRomCurve3
  // ---------------------------------------------------------------------------
  const tunnelGroup = new THREE.Group();
  tunnelGroup.name = 'Curving_CatmullRom_Warp_Tunnel';
  tunnelGroup.userData.isPermanentEnvironment = true;

  // Sweeping S-curve CatmullRomCurve3 extending behind the wormhole portal (z = 0 -> -540)
  const curvePoints = [
    new THREE.Vector3(0,    0,    4),
    new THREE.Vector3(0,    0,   -60),
    new THREE.Vector3(24,   12,  -155),
    new THREE.Vector3(-28,  -10, -270),
    new THREE.Vector3(18,   14,  -395),
    new THREE.Vector3(0,    0,   -530)
  ];
  const tunnelCurve = new THREE.CatmullRomCurve3(curvePoints, false, 'catmullrom', 0.5);
  const tunnelRadius = 15.5;

  const tunnelGeo = new THREE.TubeGeometry(tunnelCurve, 96, tunnelRadius, 24, false);
  const tunnelUniforms = {
    uTime: { value: 0 },
    uPrimary: { value: new THREE.Color(pal.primary) },
    uSecondary: { value: new THREE.Color(pal.secondary) },
    uProgress: { value: 0 }
  };
  const tunnelMat = new THREE.ShaderMaterial({
    uniforms: tunnelUniforms,
    vertexShader: tunnelTubeVertexShader,
    fragmentShader: tunnelTubeFragmentShader,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    fog: false
  });
  const tunnelMesh = new THREE.Mesh(tunnelGeo, tunnelMat);
  tunnelMesh.name = 'WarpTunnel_EnergyCorridor';
  tunnelMesh.userData.isPermanentEnvironment = true;
  tunnelMesh.userData.ignoreSunLight = true;
  tunnelGroup.add(tunnelMesh);

  // Concentric structural glowing energy rings along the CatmullRomCurve3 (SINGLE InstancedMesh!)
  const ringCount = 26;
  const ringGeo = new THREE.TorusGeometry(tunnelRadius * 1.03, 0.55, 10, 28);
  const ringMat = new THREE.MeshStandardMaterial({
    color: 0x3b4d63,
    metalness: 0.85,
    roughness: 0.28,
    emissive: new THREE.Color(pal.primary),
    emissiveIntensity: 1.35
  });
  if (pbrSuite) {
    pbrSuite.applyToMaterial(ringMat, { normalScale: 0.8, emissiveHex: pal.primary, emissiveIntensity: 1.2 });
  }
  const tunnelRingsMesh = new THREE.InstancedMesh(ringGeo, ringMat, ringCount);
  tunnelRingsMesh.name = 'WarpTunnel_ConcentricRings_Instanced';
  tunnelRingsMesh.userData.isPermanentEnvironment = true;

  const dummy = new THREE.Object3D();
  const pt = new THREE.Vector3();
  const tangent = new THREE.Vector3();
  const lookTarget = new THREE.Vector3();
  for (let i = 0; i < ringCount; i++) {
    const t = i / (ringCount - 1);
    tunnelCurve.getPointAt(t, pt);
    tunnelCurve.getTangentAt(t, tangent).normalize();
    dummy.position.copy(pt);
    lookTarget.copy(pt).add(tangent);
    dummy.lookAt(lookTarget);
    const flare = (i === 0 || i === ringCount - 1) ? 1.18 : 1.0;
    dummy.scale.setScalar(flare);
    dummy.updateMatrix();
    tunnelRingsMesh.setMatrixAt(i, dummy.matrix);
  }
  tunnelRingsMesh.instanceMatrix.needsUpdate = true;
  tunnelGroup.add(tunnelRingsMesh);

  // Tunnel is subtly visible behind the portal at distance, and fully illuminates during transit
  tunnelGroup.visible = true;
  rootGroup.add(tunnelGroup);

  if (scene) {
    scene.add(rootGroup);
  }

  // ---------------------------------------------------------------------------
  // 3. SEAMLESS < 5,000 KM FLY-THROUGH TRANSIT CONTROLLER (+ ±4° VR COMFORT CAP)
  // ---------------------------------------------------------------------------
  const transitState = {
    active: false,
    progress: 0,
    durationSec: 6.5,
    targetStage: null,
    onComplete: null,
    vrComfortMode: true,
    currentRollRad: 0
  };

  const targetPrimary = new THREE.Color(pal.primary);
  const targetSecondary = new THREE.Color(pal.secondary);

  function setStagePalette(stageLevel = 1) {
    const lvl = Math.max(1, Math.min(6, parseInt(stageLevel, 10) || 1));
    const p = STAGE_PALETTES[lvl] || STAGE_PALETTES[1];
    targetPrimary.setHex(p.primary);
    targetSecondary.setHex(p.secondary);
  }

  function startTunnelTransit(opts = {}) {
    if (transitState.active) return false;
    transitState.active = true;
    transitState.progress = 0;
    transitState.durationSec = Math.max(3.0, Number(opts.durationSec) || 6.5);
    transitState.targetStage = opts.targetStage || null;
    transitState.onComplete = typeof opts.onComplete === 'function' ? opts.onComplete : null;
    transitState.vrComfortMode = opts.vrComfortMode !== false;
    tunnelGroup.visible = true;
    return true;
  }

  const _pos = new THREE.Vector3();
  const _ahead = new THREE.Vector3();
  const _dir = new THREE.Vector3();
  const _up = new THREE.Vector3(0, 1, 0);
  const _lookMat = new THREE.Matrix4();
  const _targetQuat = new THREE.Quaternion();
  const _euler = new THREE.Euler(0, 0, 0, 'YXZ');

  function update(delta, time, state, camera, cameraRig, distKm = 92400) {
    const dt = Math.min(0.05, Math.max(0.0, delta || 0.016));
    const lerpRate = Math.min(1, dt * 2.5);

    torusUniforms.uTime.value = time;
    torusUniforms.uPrimary.value.lerp(targetPrimary, lerpRate);
    torusUniforms.uSecondary.value.lerp(targetSecondary, lerpRate);
    ventMat.color.lerp(targetPrimary, lerpRate);
    clampMat.emissive.lerp(targetSecondary, lerpRate);

    tunnelUniforms.uTime.value = time;
    tunnelUniforms.uPrimary.value.lerp(targetPrimary, lerpRate);
    tunnelUniforms.uSecondary.value.lerp(targetSecondary, lerpRate);
    ringMat.emissive.lerp(targetPrimary, lerpRate);

    // Gentle relativistic rotation of the 3D accretion torus & containment clamps
    portalGroup.rotation.z = time * 0.24;

    // Seamless trigger when player approaches < 5,000 KM during live flight
    if (
      !transitState.active &&
      state &&
      state.hasStarted &&
      !state.isGameOver &&
      !state.isPaused &&
      Number.isFinite(distKm) &&
      distKm < 5000 &&
      !state.suppressAutoTunnelUntil
    ) {
      if (typeof window !== 'undefined' && typeof window.enterCurvingWarpTunnel === 'function') {
        window.enterCurvingWarpTunnel({ durationSec: 6.2 });
      }
    }

    if (transitState.active && state) {
      state.isInWarpTunnel = true;
      transitState.progress += dt / transitState.durationSec;
      const t = Math.min(1.0, transitState.progress);
      tunnelUniforms.uProgress.value = t;

      // Smooth ease-in-out curve traversal inside the CatmullRomCurve3 tunnel
      const easedT = t < 0.5 ? (2 * t * t) : (1 - Math.pow(-2 * t + 2, 2) / 2);
      const lookT = Math.min(0.999, easedT + 0.035);

      tunnelCurve.getPointAt(easedT, _pos);
      tunnelCurve.getPointAt(lookT, _ahead);

      // Compute gentle banking roll from lateral curve curvature, strictly capped at ±4° in VR comfort mode!
      _dir.subVectors(_ahead, _pos).normalize();
      const rawBank = THREE.MathUtils.clamp(-_dir.x * 0.35, -0.22, 0.22);
      const maxRoll = (state.isXR || transitState.vrComfortMode) ? MAX_VR_ROLL_RAD : THREE.MathUtils.degToRad(14.0);
      const clampedBank = THREE.MathUtils.clamp(rawBank, -maxRoll, maxRoll);
      transitState.currentRollRad = THREE.MathUtils.lerp(transitState.currentRollRad, clampedBank, Math.min(1, dt * 6));

      state.position.copy(_pos);
      if (state.isXR && cameraRig) {
        cameraRig.position.copy(_pos);
        // Keep VR horizon locked within ±4° roll
        cameraRig.rotation.z = THREE.MathUtils.clamp(transitState.currentRollRad, -MAX_VR_ROLL_RAD, MAX_VR_ROLL_RAD);
      } else if (camera) {
        camera.position.copy(_pos);
        _lookMat.lookAt(_pos, _ahead, _up);
        _targetQuat.setFromRotationMatrix(_lookMat);
        _euler.setFromQuaternion(_targetQuat, 'YXZ');
        _euler.z = transitState.currentRollRad;
        camera.quaternion.setFromEuler(_euler);
        camera.fov = THREE.MathUtils.lerp(camera.fov, 94, Math.min(1, dt * 4.5));
        camera.updateProjectionMatrix();
      }

      if (t >= 1.0) {
        transitState.active = false;
        state.isInWarpTunnel = false;
        state.suppressAutoTunnelUntil = performance.now() + 5000;
        const cb = transitState.onComplete;
        const nextStage = transitState.targetStage;
        transitState.onComplete = null;
        transitState.targetStage = null;
        if (cb) {
          cb(nextStage);
        }
      }
    }
  }

  return {
    rootGroup,
    portalGroup,
    tunnelGroup,
    tunnelCurve,
    tunnelRingsMesh,
    transitState,
    setStagePalette,
    startTunnelTransit,
    update,
    isActive: () => transitState.active,
    getCurrentRollDeg: () => THREE.MathUtils.radToDeg(transitState.currentRollRad)
  };
}
