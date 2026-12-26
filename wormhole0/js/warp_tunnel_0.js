/**
 * Wormhole XR - True 3D Relativistic Accretion Torus Ring & Curving Fly-Through Warp Tunnel
 * Modeled from approved Nano Banana 3 concept renders:
 *  - relativistic_wormhole_ring_0.png (thick glowing 3D accretion torus + 4 brushed titanium containment clamps)
 *  - curving_warp_tunnel_0.png (sweeping CatmullRomCurve3 3D energy corridor with hex-grid facets & glowing containment rings)
 *
 * Strict Tunnel Path Following & VR/AR Controls Guard:
 *  - The interior curving tunnel stays hidden in open space so it never clips across combat.
 *  - Anytime the wormhole tunnel is entered (< 5,000 KM or Warp Jump), the tunnel reveals and the
 *    player strictly follows the exact CatmullRomCurve3 centerline path smoothly around every bend
 *    all the way into the next stage (zero off-path drift, zero wall clipping).
 *  - VR Comfort Protection: lateral banking roll along the tunnel curve is strictly clamped to ±4°.
 *  - VR / AR Controls Overlay Guard: whenever VR cockpit preview or ARCore spatial controls overlay
 *    is active, auto-entering the wormhole tunnel is blocked so the pilot stays in open combat
 *    destroying enemies with the controls displayed.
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
    float helical = vUv.x * 12.0 + vUv.y * 4.0 - uTime * 2.1;
    float streak1 = pow(0.5 + 0.5 * sin(helical * 3.14159 + noise(vUv * 10.0 + uTime * 0.4) * 2.2), 2.4);
    float streak2 = pow(0.5 + 0.5 * sin((vUv.x * 18.0 - vUv.y * 6.0 + uTime * 2.8) * 3.14159), 3.6);
    float fresnel = pow(1.0 - abs(dot(normalize(vNormal), normalize(vViewPos))), 1.7);

    vec3 col = mix(uSecondary, uPrimary, clamp(streak1 * 0.85 + 0.25, 0.0, 1.0));
    col = mix(col, uHot, clamp(streak2 * 0.65 + fresnel * 0.5, 0.0, 0.88));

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

  float hexGrid(vec2 p) {
    p *= vec2(1.0, 1.73205);
    vec2 g1 = mod(p, vec2(1.0, 1.0)) - 0.5;
    vec2 g2 = mod(p + 0.5, vec2(1.0, 1.0)) - 0.5;
    vec2 gv = dot(g1, g1) < dot(g2, g2) ? g1 : g2;
    float d = max(abs(gv.x) * 0.866025 + abs(gv.y) * 0.5, abs(gv.y));
    return smoothstep(0.41, 0.48, d);
  }

  void main() {
    float flow = vUv.x * 20.0 - uTime * 4.2;
    float rings = pow(0.5 + 0.5 * sin(flow * 6.28318), 5.0);
    float ribs = pow(0.5 + 0.5 * sin(vUv.y * 8.0 * 6.28318), 8.0);
    float hex = hexGrid(vec2(vUv.x * 32.0 - uTime * 1.6, vUv.y * 10.0));
    float swirl = 0.5 + 0.5 * sin(vUv.x * 26.0 + vUv.y * 12.0 - uTime * 5.6);

    vec3 col = mix(uSecondary * 0.48, uPrimary, clamp(rings * 0.7 + hex * 0.45 + swirl * 0.25, 0.0, 1.0));
    col += vec3(0.75, 0.95, 1.0) * (rings * 0.45 + ribs * 0.55);

    float exitFlare = smoothstep(0.86, 1.0, vUv.x);
    col = mix(col, vec3(0.92, 0.98, 1.0), exitFlare * 0.78);

    float entryFade = smoothstep(0.0, 0.02, vUv.x);
    float alpha = clamp((0.45 + rings * 0.45 + ribs * 0.35 + hex * 0.28 + exitFlare * 0.5) * entryFade, 0.0, 0.96);
    gl_FragColor = vec4(col * 1.15, alpha);
  }
`;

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

    const body = new THREE.BoxGeometry(tubeRadius * 2.55, tubeRadius * 1.55, tubeRadius * 2.65);
    body.applyMatrix4(m);
    hullGeos.push(body);

    const flange = new THREE.BoxGeometry(tubeRadius * 2.85, tubeRadius * 0.45, tubeRadius * 2.95);
    const fTop = flange.clone().translate(0, tubeRadius * 0.68, 0).applyMatrix4(m);
    const fBot = flange.clone().translate(0, -tubeRadius * 0.68, 0).applyMatrix4(m);
    hullGeos.push(fTop, fBot);
    flange.dispose();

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

  // Sweeping S-curve CatmullRomCurve3 starting smoothly at the portal mouth (z = +18 -> -640)
  // Wide, graceful curves ensure the ship stays dead-center inside the luminous corridor at all times
  const curvePoints = [
    new THREE.Vector3(0,    0,    18),
    new THREE.Vector3(0,    0,   -55),
    new THREE.Vector3(38,   16,  -165),
    new THREE.Vector3(12,   24,  -275),
    new THREE.Vector3(-42,  -16, -395),
    new THREE.Vector3(-18,  -8,  -510),
    new THREE.Vector3(0,    0,   -640)
  ];
  const tunnelCurve = new THREE.CatmullRomCurve3(curvePoints, false, 'catmullrom', 0.5);
  const tunnelRadius = 17.5;

  const tunnelGeo = new THREE.TubeGeometry(tunnelCurve, 140, tunnelRadius, 28, false);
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
    side: THREE.BackSide, // Crisp interior walls seen cleanly while flying down the centerline!
    blending: THREE.AdditiveBlending,
    fog: false
  });
  const tunnelMesh = new THREE.Mesh(tunnelGeo, tunnelMat);
  tunnelMesh.name = 'WarpTunnel_EnergyCorridor';
  tunnelMesh.userData.isPermanentEnvironment = true;
  tunnelMesh.userData.ignoreSunLight = true;
  tunnelGroup.add(tunnelMesh);

  // Concentric glowing containment rings perpendicular to every point along the CatmullRomCurve3
  const ringCount = 34;
  const ringGeo = new THREE.TorusGeometry(tunnelRadius * 0.98, 0.58, 10, 32);
  const ringMat = new THREE.MeshStandardMaterial({
    color: 0x3b4d63,
    metalness: 0.85,
    roughness: 0.26,
    emissive: new THREE.Color(pal.primary),
    emissiveIntensity: 1.45
  });
  if (pbrSuite) {
    pbrSuite.applyToMaterial(ringMat, { normalScale: 0.8, emissiveHex: pal.primary, emissiveIntensity: 1.25 });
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
    const flare = (i === 0 || i === ringCount - 1) ? 1.12 : 1.0;
    dummy.scale.setScalar(flare);
    dummy.updateMatrix();
    tunnelRingsMesh.setMatrixAt(i, dummy.matrix);
  }
  tunnelRingsMesh.instanceMatrix.needsUpdate = true;
  tunnelGroup.add(tunnelRingsMesh);

  // Glowing exit portal beacon at the far end of the CatmullRomCurve3
  const exitBeacon = new THREE.Mesh(
    new THREE.CircleGeometry(tunnelRadius * 0.92, 32),
    new THREE.MeshBasicMaterial({
      color: 0xe6fbff,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    })
  );
  const exitPt = tunnelCurve.getPointAt(0.995);
  const exitTan = tunnelCurve.getTangentAt(0.995).normalize();
  exitBeacon.position.copy(exitPt);
  exitBeacon.lookAt(exitPt.clone().sub(exitTan));
  tunnelGroup.add(exitBeacon);

  // Hidden in open space so it NEVER protrudes awkwardly across open combat;
  // becomes visible the instant the player enters the wormhole tunnel!
  tunnelGroup.visible = false;
  rootGroup.add(tunnelGroup);

  if (scene) {
    scene.add(rootGroup);
  }

  // ---------------------------------------------------------------------------
  // 3. SEAMLESS < 5,000 KM CENTERLINE PATH TRANSIT CONTROLLER + VR/AR GUARD
  // ---------------------------------------------------------------------------
  const transitState = {
    active: false,
    progress: 0,
    durationSec: 7.5,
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

  function isVrOrArControlsOverlayActive(state) {
    if (typeof window !== 'undefined') {
      if (window.vrCockpitSuite && window.vrCockpitSuite.vrState && window.vrCockpitSuite.vrState.previewEnabled) {
        return true;
      }
      if (window.arcoreSpatialSuite && window.arcoreSpatialSuite.arState && (window.arcoreSpatialSuite.arState.previewMode || window.arcoreSpatialSuite.arState.active)) {
        return true;
      }
    }
    if (state && state.blockWarpTunnel) return true;
    return false;
  }

  function startTunnelTransit(opts = {}) {
    if (transitState.active) return false;
    // Never enter tunnel while VR or AR controls overlay is displayed (unless explicitly forced)
    if (!opts.force && isVrOrArControlsOverlayActive(typeof window !== 'undefined' ? window.state : null)) {
      return false;
    }
    transitState.active = true;
    transitState.progress = 0;
    transitState.durationSec = Math.max(4.0, Number(opts.durationSec) || 7.5);
    transitState.targetStage = opts.targetStage || null;
    transitState.onComplete = typeof opts.onComplete === 'function' ? opts.onComplete : null;
    transitState.vrComfortMode = opts.vrComfortMode !== false;
    transitState.currentRollRad = 0;
    tunnelGroup.visible = true;
    return true;
  }

  const _pos = new THREE.Vector3();
  const _ahead = new THREE.Vector3();
  const _tangent = new THREE.Vector3();
  const _nextTangent = new THREE.Vector3();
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

    portalGroup.rotation.z = time * 0.24;

    // Guard: when VR or AR controls overlay is active, NEVER auto-enter the wormhole tunnel
    const overlayBlocksTunnel = isVrOrArControlsOverlayActive(state);
    const nowMs = performance.now();

    if (
      !transitState.active &&
      !overlayBlocksTunnel &&
      state &&
      state.hasStarted &&
      !state.isGameOver &&
      !state.isPaused &&
      Number.isFinite(distKm) &&
      distKm < 5000 &&
      (!state.suppressAutoTunnelUntil || nowMs > state.suppressAutoTunnelUntil)
    ) {
      if (typeof window !== 'undefined' && typeof window.enterCurvingWarpTunnel === 'function') {
        window.enterCurvingWarpTunnel({ durationSec: 7.5 });
      }
    }

    if (transitState.active && state) {
      tunnelGroup.visible = true;
      state.isInWarpTunnel = true;
      state.velocity.set(0, 0, 0);

      transitState.progress += dt / transitState.durationSec;
      const t = Math.min(1.0, transitState.progress);
      tunnelUniforms.uProgress.value = t;

      // Smooth constant-flow speed through the CatmullRomCurve3 centerline
      const pathT = THREE.MathUtils.clamp(t * 0.96, 0.0, 0.96);
      const lookT = THREE.MathUtils.clamp(pathT + 0.032, 0.01, 0.995);

      tunnelCurve.getPointAt(pathT, _pos);
      tunnelCurve.getPointAt(lookT, _ahead);
      tunnelCurve.getTangentAt(pathT, _tangent).normalize();
      tunnelCurve.getTangentAt(lookT, _nextTangent).normalize();

      // Compute subtle banking roll directly from curve turn rate, strictly capped at ±4° in VR comfort mode
      const turnX = _nextTangent.x - _tangent.x;
      const maxRoll = (state.isXR || transitState.vrComfortMode) ? MAX_VR_ROLL_RAD : THREE.MathUtils.degToRad(10.0);
      const targetBank = THREE.MathUtils.clamp(-turnX * 1.4, -maxRoll, maxRoll);
      transitState.currentRollRad = THREE.MathUtils.lerp(transitState.currentRollRad, targetBank, Math.min(1, dt * 5.0));

      // Lock ship position & orientation strictly onto the tunnel curve centerline!
      state.position.copy(_pos);

      _lookMat.lookAt(_pos, _ahead, _up);
      _targetQuat.setFromRotationMatrix(_lookMat);
      _euler.setFromQuaternion(_targetQuat, 'YXZ');
      _euler.z = transitState.currentRollRad;

      // Sync state.yaw / state.pitch so nothing can ever fight the tunnel trajectory
      state.yaw = _euler.y;
      state.pitch = _euler.x;

      if (state.isXR && cameraRig) {
        cameraRig.position.copy(_pos);
        cameraRig.rotation.order = 'YXZ';
        cameraRig.rotation.set(_euler.x, _euler.y, THREE.MathUtils.clamp(transitState.currentRollRad, -MAX_VR_ROLL_RAD, MAX_VR_ROLL_RAD));
      } else if (camera) {
        if (cameraRig) {
          cameraRig.position.set(0, 0, 0);
          cameraRig.rotation.set(0, 0, 0);
        }
        camera.position.copy(_pos);
        camera.quaternion.setFromEuler(_euler);
        camera.fov = THREE.MathUtils.lerp(camera.fov, 84, Math.min(1, dt * 4.0));
        camera.updateProjectionMatrix();
      }

      if (t >= 1.0) {
        transitState.active = false;
        tunnelGroup.visible = false;
        state.isInWarpTunnel = false;
        state.suppressAutoTunnelUntil = performance.now() + 6000;
        const cb = transitState.onComplete;
        const nextStage = transitState.targetStage;
        transitState.onComplete = null;
        transitState.targetStage = null;
        if (cb) {
          cb(nextStage);
        }
      }
    } else {
      tunnelGroup.visible = false;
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
