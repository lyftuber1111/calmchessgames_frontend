/**
 * Wormhole XR - Curving Fly-Through 3D Warp Tunnel (Integrated with Original wormhole_graphic_0.js)
 * Modeled from approved Nano Banana 3 concept render:
 *  - curving_warp_tunnel_0.png (sweeping CatmullRomCurve3 3D energy corridor with hex-grid facets & glowing containment rings)
 *
 * Preserves the original wormhole_graphic_0.js relativistic singularity graphic completely unobstructed
 * (no segmented entrance gate overlay), while seamlessly integrating the curving 3D interior warp tunnel:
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
import { STAGE_PALETTES } from './deep_space_scenery_0.js';

const MAX_VR_ROLL_RAD = THREE.MathUtils.degToRad(4.0); // Strict ±4° VR comfort roll clamp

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

export function createRelativisticWormholeTunnel(options = {}) {
  const scene = options.scene;
  const pbrSuite = options.pbrSuite || null;

  const rootGroup = new THREE.Group();
  rootGroup.name = 'Curving_Warp_Tunnel_Root';
  rootGroup.userData.isPermanentEnvironment = true;
  rootGroup.userData.isWormholeGraphic = true;
  rootGroup.userData.ignoreSunLight = true;

  const pal = STAGE_PALETTES[1];

  // ---------------------------------------------------------------------------
  // CURVING 3D FLY-THROUGH WARP TUNNEL ALONG CatmullRomCurve3
  // (Original wormhole_graphic_0.js portal remains untouched & unobstructed!)
  // ---------------------------------------------------------------------------
  const tunnelGroup = new THREE.Group();
  tunnelGroup.name = 'Curving_CatmullRom_Warp_Tunnel';
  tunnelGroup.userData.isPermanentEnvironment = true;

  const curvePoints = [
    new THREE.Vector3(0,    0,    12),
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
    side: THREE.BackSide,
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

  // Hidden in open space so the original wormhole_graphic_0.js shines unobstructed;
  // becomes visible the instant the player enters the wormhole tunnel!
  tunnelGroup.visible = false;
  rootGroup.add(tunnelGroup);

  if (scene) {
    scene.add(rootGroup);
  }

  // ---------------------------------------------------------------------------
  // SEAMLESS < 5,000 KM CENTERLINE PATH TRANSIT CONTROLLER + VR/AR GUARD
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

    tunnelUniforms.uTime.value = time;
    tunnelUniforms.uPrimary.value.lerp(targetPrimary, lerpRate);
    tunnelUniforms.uSecondary.value.lerp(targetSecondary, lerpRate);
    ringMat.emissive.lerp(targetPrimary, lerpRate);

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

      const pathT = THREE.MathUtils.clamp(t * 0.96, 0.0, 0.96);
      const lookT = THREE.MathUtils.clamp(pathT + 0.032, 0.01, 0.995);

      tunnelCurve.getPointAt(pathT, _pos);
      tunnelCurve.getPointAt(lookT, _ahead);
      tunnelCurve.getTangentAt(pathT, _tangent).normalize();
      tunnelCurve.getTangentAt(lookT, _nextTangent).normalize();

      const turnX = _nextTangent.x - _tangent.x;
      const maxRoll = (state.isXR || transitState.vrComfortMode) ? MAX_VR_ROLL_RAD : THREE.MathUtils.degToRad(10.0);
      const targetBank = THREE.MathUtils.clamp(-turnX * 1.4, -maxRoll, maxRoll);
      transitState.currentRollRad = THREE.MathUtils.lerp(transitState.currentRollRad, targetBank, Math.min(1, dt * 5.0));

      state.position.copy(_pos);

      _lookMat.lookAt(_pos, _ahead, _up);
      _targetQuat.setFromRotationMatrix(_lookMat);
      _euler.setFromQuaternion(_targetQuat, 'YXZ');
      _euler.z = transitState.currentRollRad;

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
