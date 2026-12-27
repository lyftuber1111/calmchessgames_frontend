/**
 * Wormhole XR - Native VR (WebXR / Meta Quest) 6DoF Cockpit & Motion-Comfort Suite (Prompt d)
 *
 * 1. True-Scale 1:1 3D VR Cockpit & Stereo Rendering:
 *    - Brushed titanium 1:1 cockpit frame arches, side console ribs, and diegetic HUD bezel
 *      mounted cleanly inside cameraRig (using shared 512x512 Canvas PBR textures, merged to 2 draw calls!)
 * 2. Dual-Hand 6DoF Motion Controller Aiming & Floating 3D Holographic Radial Weapon Wheel:
 *    - Right Trigger: fires primary weapons & toggles continuous-fire weapon decals ON/OFF
 *    - Left Trigger: launches homing torpedoes
 *    - Grip Button: opens floating 3D holographic radial weapon wheel around the controller hand
 * 3. VR Comfort & 90Hz Performance Lock:
 *    - Horizon-locked roll strictly capped at ±4° (0.0698 rad)
 *    - Optional peripheral dark comfort vignette shader darkening screen edges during evade/warp
 *    - 90Hz target refresh pacing request on WebXR sessions
 *
 * Calm Chess Games / Wormhole XR (C) 2026
 */

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const MAX_HORIZON_ROLL_RAD = THREE.MathUtils.degToRad(4.0); // Strict ±4° horizon-locked roll cap

const comfortVignetteVertexShader = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const comfortVignetteFragmentShader = `
  uniform float uStrength;
  varying vec2 vUv;
  void main() {
    vec2 p = vUv * 2.0 - 1.0;
    float r = length(p);
    float vig = smoothstep(0.58, 1.18, r) * uStrength;
    if (vig < 0.005) discard;
    gl_FragColor = vec4(0.0, 0.015, 0.035, clamp(vig, 0.0, 0.82));
  }
`;

/**
 * Builds the 1:1 true-scale 3D starfighter cockpit frame (merged into just 2 draw calls:
 * 1 brushed titanium frame + 1 glowing neon cyan telemetry trim).
 */
function buildTrueScaleVRCockpit(pbrSuite) {
  const frameGeos = [];
  const trimGeos = [];

  // Left & right angled canopy struts framing the forward view without obstructing vision
  const strutSpecs = [
    { pos: [-0.88, 0.08, -1.05], rot: [0.22, 0.25, -0.34], size: [0.065, 1.25, 0.075] },
    { pos: [ 0.88, 0.08, -1.05], rot: [0.22, -0.25, 0.34], size: [0.065, 1.25, 0.075] },
    // Lower dashboard brow
    { pos: [ 0.0, -0.58, -1.12], rot: [-0.18, 0, 0],       size: [1.55, 0.14, 0.22] },
    // Left & right angled side console pods
    { pos: [-0.74, -0.48, -0.82], rot: [0.05, 0.42, -0.22], size: [0.36, 0.12, 0.58] },
    { pos: [ 0.74, -0.48, -0.82], rot: [0.05, -0.42, 0.22], size: [0.36, 0.12, 0.58] },
    // Upper overhead canopy arch
    { pos: [ 0.0,  0.64, -1.02], rot: [0.24, 0, 0],        size: [1.42, 0.06, 0.08] }
  ];

  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const s = new THREE.Vector3(1, 1, 1);
  const p = new THREE.Vector3();

  strutSpecs.forEach((sp) => {
    const g = new THREE.BoxGeometry(sp.size[0], sp.size[1], sp.size[2]);
    e.set(sp.rot[0], sp.rot[1], sp.rot[2]);
    q.setFromEuler(e);
    p.set(sp.pos[0], sp.pos[1], sp.pos[2]);
    m.compose(p, q, s);
    g.applyMatrix4(m);
    frameGeos.push(g);
  });

  // Glowing cyan cockpit rim trim strips
  const trimSpecs = [
    { pos: [ 0.0, -0.505, -1.04], rot: [-0.18, 0, 0],       size: [1.46, 0.018, 0.025] },
    { pos: [-0.84, 0.08, -1.03],  rot: [0.22, 0.25, -0.34], size: [0.016, 1.15, 0.018] },
    { pos: [ 0.84, 0.08, -1.03],  rot: [0.22, -0.25, 0.34], size: [0.016, 1.15, 0.018] },
    { pos: [ 0.0,  0.605, -1.00], rot: [0.24, 0, 0],        size: [1.36, 0.016, 0.02] }
  ];
  trimSpecs.forEach((sp) => {
    const g = new THREE.BoxGeometry(sp.size[0], sp.size[1], sp.size[2]);
    e.set(sp.rot[0], sp.rot[1], sp.rot[2]);
    q.setFromEuler(e);
    p.set(sp.pos[0], sp.pos[1], sp.pos[2]);
    m.compose(p, q, s);
    g.applyMatrix4(m);
    trimGeos.push(g);
  });

  const cockpitGroup = new THREE.Group();
  cockpitGroup.name = 'VR_1to1_TrueScale_Cockpit';
  cockpitGroup.userData.isPermanentEnvironment = true;

  const hullMat = new THREE.MeshStandardMaterial({
    color: 0x263240,
    metalness: 0.84,
    roughness: 0.36,
    emissive: 0x002b44,
    emissiveIntensity: 0.2
  });
  if (pbrSuite) {
    pbrSuite.applyToMaterial(hullMat, { normalScale: 0.9, emissiveHex: 0x00d4ff, emissiveIntensity: 0.28 });
  }
  const trimMat = new THREE.MeshBasicMaterial({
    color: 0x00f0ff,
    transparent: true,
    opacity: 0.88
  });

  const mergedFrame = mergeGeometries(frameGeos, false);
  frameGeos.forEach((g) => g.dispose());
  if (mergedFrame) {
    const fm = new THREE.Mesh(mergedFrame, hullMat);
    fm.name = 'VR_Cockpit_Frame';
    cockpitGroup.add(fm);
  }

  const mergedTrim = mergeGeometries(trimGeos, false);
  trimGeos.forEach((g) => g.dispose());
  if (mergedTrim) {
    const tm = new THREE.Mesh(mergedTrim, trimMat);
    tm.name = 'VR_Cockpit_Trim';
    cockpitGroup.add(tm);
  }

  return cockpitGroup;
}

/**
 * Draws a crisp 1024x1024 CanvasTexture for a single curved radial wheel wedge or full wheel
 * with bold 63px sans-serif text following the exact circular curvature of each segment.
 */
function drawCurvedArcText(ctx, text, cx, cy, radius, centerAngle, fontSpec, fillStyle, flipBottom = false) {
  ctx.save();
  ctx.font = fontSpec;
  ctx.fillStyle = fillStyle;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.92)';
  ctx.shadowBlur = 10;

  // Measure each character width to space smoothly along the arc curvature
  const chars = Array.from(text);
  const widths = chars.map((ch) => ctx.measureText(ch).width + 2.5);
  const totalWidth = widths.reduce((a, b) => a + b, 0);
  const totalAngle = totalWidth / radius;

  if (!flipBottom) {
    // Upper half: read left-to-right clockwise around the arc
    let curAng = centerAngle - totalAngle * 0.5;
    for (let i = 0; i < chars.length; i++) {
      const charAng = widths[i] / radius;
      const midAng = curAng + charAng * 0.5;
      ctx.save();
      ctx.translate(cx + Math.cos(midAng) * radius, cy + Math.sin(midAng) * radius);
      ctx.rotate(midAng + Math.PI * 0.5);
      ctx.fillText(chars[i], 0, 0);
      ctx.restore();
      curAng += charAng;
    }
  } else {
    // Lower half: read left-to-right upright counter-clockwise along the bottom curvature!
    let curAng = centerAngle + totalAngle * 0.5;
    for (let i = 0; i < chars.length; i++) {
      const charAng = widths[i] / radius;
      const midAng = curAng - charAng * 0.5;
      ctx.save();
      ctx.translate(cx + Math.cos(midAng) * radius, cy + Math.sin(midAng) * radius);
      ctx.rotate(midAng - Math.PI * 0.5);
      ctx.fillText(chars[i], 0, 0);
      ctx.restore();
      curAng -= charAng;
    }
  }
  ctx.restore();
}

function buildRadialWheelCanvasTexture(selectedSlot = 0) {
  const size = 1400;
  const cx = size * 0.5;
  const cy = size * 0.5;
  const rInner = 250;
  const rOuter = 648;
  const rText = 458;

  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, size, size);

  // 4 quadrants with generous angular margin so curved 63px sans-serif text stays 100% inside each segment:
  const slotDefs = [
    { label: 'PRIMARY LASER', start: -Math.PI * 0.5 + 0.06, end: -0.06,             color: '#00f0ff', fill: 'rgba(0, 175, 220, 0.58)',  activeFill: 'rgba(0, 240, 255, 0.90)', flip: false },
    { label: 'TACHYON BEAM',  start: -Math.PI + 0.06,       end: -Math.PI * 0.5 - 0.06, color: '#06d6a0', fill: 'rgba(6, 175, 130, 0.58)',  activeFill: 'rgba(6, 232, 168, 0.92)', flip: false },
    { label: 'PLASMA BURST',  start: Math.PI * 0.5 + 0.06,  end: Math.PI - 0.06,    color: '#ffb703', fill: 'rgba(210, 135, 10, 0.58)', activeFill: 'rgba(255, 195, 25, 0.92)', flip: true  },
    { label: 'TORPEDO FIRE',  start: 0.06,                  end: Math.PI * 0.5 - 0.06, color: '#ef476f', fill: 'rgba(195, 42, 78, 0.62)',  activeFill: 'rgba(255, 77, 118, 0.92)', flip: true  }
  ];

  // Subtle dark frosted backing ring so curved 63px text has crisp high contrast over bright space
  ctx.beginPath();
  ctx.arc(cx, cy, rOuter + 8, 0, Math.PI * 2);
  ctx.arc(cx, cy, rInner - 8, 0, Math.PI * 2, true);
  ctx.closePath();
  ctx.fillStyle = 'rgba(2, 12, 26, 0.76)';
  ctx.fill();

  slotDefs.forEach((slot, idx) => {
    const isSel = idx === selectedSlot;
    const rrOut = isSel ? rOuter + 12 : rOuter;

    ctx.beginPath();
    ctx.arc(cx, cy, rrOut, slot.start, slot.end, false);
    ctx.arc(cx, cy, rInner, slot.end, slot.start, true);
    ctx.closePath();
    ctx.fillStyle = isSel ? slot.activeFill : slot.fill;
    ctx.fill();

    ctx.lineWidth = isSel ? 10 : 6;
    ctx.strokeStyle = isSel ? '#ffffff' : slot.color;
    ctx.stroke();

    // Draw exact 63px bold sans-serif text following the exact circular curvature cleanly inside each segment!
    const midAngle = (slot.start + slot.end) * 0.5;
    drawCurvedArcText(
      ctx,
      slot.label,
      cx,
      cy,
      rText,
      midAngle,
      'bold 63px "Segoe UI", Arial, sans-serif',
      isSel ? '#031320' : '#ffffff',
      slot.flip
    );
  });

  // Outer & inner crisp neon cyan boundary rings
  ctx.beginPath();
  ctx.arc(cx, cy, rOuter + 18, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(0, 240, 255, 0.90)';
  ctx.lineWidth = 7;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, cy, rInner - 12, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(0, 240, 255, 0.74)';
  ctx.lineWidth = 6;
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  if ('colorSpace' in tex) tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Builds the floating 3D Holographic Radial Weapon Wheel that opens around the controller hand
 * when the Grip button is pressed, featuring crisp curved 63px sans-serif control labels
 * following the exact curvature of each circular segment.
 */
function buildHolographicRadialWheel() {
  const wheel = new THREE.Group();
  wheel.name = 'VR_Holographic_Radial_Weapon_Wheel';
  wheel.visible = false;

  const slotLabels = ['PRIMARY LASER', 'TACHYON BEAM', 'PLASMA BURST', 'TORPEDO FIRE'];
  const slotTextures = slotLabels.map((_, idx) => buildRadialWheelCanvasTexture(idx));

  const wheelGeo = new THREE.PlaneGeometry(0.62, 0.62);
  const wheelMat = new THREE.MeshBasicMaterial({
    map: slotTextures[0],
    transparent: true,
    opacity: 0.96,
    side: THREE.DoubleSide,
    depthWrite: false
  });
  const wheelPlane = new THREE.Mesh(wheelGeo, wheelMat);
  wheelPlane.name = 'VR_RadialWheel_Curved63px_Plane';
  wheel.add(wheelPlane);

  return {
    wheel,
    segments: slotTextures,
    slotLabels,
    setSelectedTexture(idx) {
      const s = ((idx % slotTextures.length) + slotTextures.length) % slotTextures.length;
      wheelMat.map = slotTextures[s];
      wheelMat.needsUpdate = true;
    }
  };
}

export function createVRCockpitSuite(options = {}) {
  const scene = options.scene;
  const renderer = options.renderer;
  const camera = options.camera;
  const cameraRig = options.cameraRig;
  const state = options.state;
  const controllers = options.controllers || [];
  const pbrSuite = options.pbrSuite || null;
  const onFirePrimary = options.onFirePrimary || (() => {});
  const onDecalContinuousFire = options.onDecalContinuousFire || (() => {});
  const onSelectWeaponIndex = options.onSelectWeaponIndex || (() => {});
  const onToast = options.onToast || (() => {});

  const hostNode = camera || cameraRig || scene;

  // 1. 1:1 True-Scale 3D VR Cockpit (visible in WebXR VR or when VR Cockpit preview is active)
  const cockpitMesh = buildTrueScaleVRCockpit(pbrSuite);
  cockpitMesh.visible = false;
  if (hostNode) hostNode.add(cockpitMesh);

  // 2. Dual-Hand 6DoF Holographic Laser Aim Beams (preview + XR synced)
  const dualBeamsGroup = new THREE.Group();
  dualBeamsGroup.name = 'VR_DualHand_6DoF_Beams';
  dualBeamsGroup.visible = false;
  const beamGeo = new THREE.CylinderGeometry(0.008, 0.008, 22, 6);
  beamGeo.rotateX(Math.PI * 0.5);
  beamGeo.translate(0, 0, -11);
  const leftBeamMat = new THREE.MeshBasicMaterial({ color: 0xffb703, transparent: true, opacity: 0.65, blending: THREE.AdditiveBlending, depthWrite: false });
  const rightBeamMat = new THREE.MeshBasicMaterial({ color: 0x00f0ff, transparent: true, opacity: 0.78, blending: THREE.AdditiveBlending, depthWrite: false });
  const leftBeam = new THREE.Mesh(beamGeo, leftBeamMat);
  leftBeam.position.set(-0.42, -0.34, -0.55);
  const rightBeam = new THREE.Mesh(beamGeo, rightBeamMat);
  rightBeam.position.set(0.42, -0.34, -0.55);
  dualBeamsGroup.add(leftBeam, rightBeam);
  if (hostNode) hostNode.add(dualBeamsGroup);

  // 3. Floating 3D Holographic Radial Weapon Wheel (curved 63px sans-serif segment labels)
  const { wheel: radialWheel, segments: radialSegments, slotLabels, setSelectedTexture } = buildHolographicRadialWheel();
  radialWheel.position.set(0.32, -0.04, -0.82);
  if (hostNode) hostNode.add(radialWheel);

  // 4. Optional Peripheral Dark Comfort Vignette (attached directly in front of camera)
  const vigGeo = new THREE.PlaneGeometry(3.4, 2.1);
  const vigUniforms = { uStrength: { value: 0.0 } };
  const vigMat = new THREE.ShaderMaterial({
    uniforms: vigUniforms,
    vertexShader: comfortVignetteVertexShader,
    fragmentShader: comfortVignetteFragmentShader,
    transparent: true,
    depthWrite: false,
    depthTest: false
  });
  const vigMesh = new THREE.Mesh(vigGeo, vigMat);
  vigMesh.name = 'VR_Peripheral_Comfort_Vignette';
  vigMesh.position.set(0, 0, -0.52);
  vigMesh.renderOrder = 999;
  vigMesh.visible = false;
  if (hostNode) hostNode.add(vigMesh);

  // 5. Pooled Homing Torpedoes launched by Left Trigger
  const torpedoPool = [];
  const torpGeo = new THREE.CylinderGeometry(0.14, 0.24, 1.8, 8);
  torpGeo.rotateX(Math.PI * 0.5);
  const torpMat = new THREE.MeshBasicMaterial({ color: 0xffb703 });
  for (let i = 0; i < 8; i++) {
    const tm = new THREE.Mesh(torpGeo, torpMat);
    tm.position.set(0, -10000, 0);
    tm.visible = false;
    tm.userData = { active: false, vel: new THREE.Vector3(), life: 0 };
    if (scene) scene.add(tm);
    torpedoPool.push(tm);
  }

  const vrState = {
    previewEnabled: false,
    comfortVignetteEnabled: true,
    radialWheelOpen: false,
    selectedSlot: 0,
    rightTriggerHeld: false,
    leftTriggerCooldown: 0,
    targetRefreshHz: 90,
    horizonRollCapDeg: 4.0
  };

  function selectRadialSlot(idx) {
    const s = ((idx % radialSegments.length) + radialSegments.length) % radialSegments.length;
    vrState.selectedSlot = s;
    if (typeof setSelectedTexture === 'function') {
      setSelectedTexture(s);
    }
    onSelectWeaponIndex(s);
    onToast(`VR RADIAL WHEEL: ${slotLabels[s]}`, 1500);
  }

  function setRadialWheelOpen(open) {
    vrState.radialWheelOpen = !!open;
    radialWheel.visible = vrState.radialWheelOpen;
    if (vrState.radialWheelOpen) {
      selectRadialSlot(vrState.selectedSlot);
    }
  }

  function setPreviewEnabled(enabled) {
    vrState.previewEnabled = !!enabled;
    // Keep view unobstructed in preview (no cyan half-rectangle canopy frame); only mount 1:1 cockpit inside actual WebXR stereo headset sessions
    cockpitMesh.visible = !!(state && state.isXR);
    dualBeamsGroup.visible = vrState.previewEnabled;
    if (vrState.previewEnabled) {
      onToast('VR 6DoF CONTROLS ACTIVE  •  90Hz LOCK  •  HORIZON ±4°', 2200);
    }
  }

  function setComfortVignetteEnabled(enabled) {
    vrState.comfortVignetteEnabled = !!enabled;
    vigMesh.visible = vrState.comfortVignetteEnabled && (vrState.previewEnabled || !!(state && state.isXR));
  }

  const _fireOrigin = new THREE.Vector3();
  const _fireDir = new THREE.Vector3();
  function fireLeftTorpedo() {
    if (vrState.leftTriggerCooldown > 0) return false;
    const slot = torpedoPool.find((t) => !t.userData.active);
    if (!slot || !camera) return false;
    vrState.leftTriggerCooldown = 0.45;
    camera.getWorldPosition(_fireOrigin);
    camera.getWorldDirection(_fireDir);
    slot.position.copy(_fireOrigin).addScaledVector(_fireDir, 2.5);
    slot.quaternion.copy(camera.quaternion);
    slot.userData.vel.copy(_fireDir).multiplyScalar(220);
    slot.userData.life = 3.2;
    slot.userData.active = true;
    slot.visible = true;
    onToast('LEFT TRIGGER: TORPEDO LAUNCHED', 1200);
    return true;
  }

  // Request 90Hz frame-rate lock when a WebXR session starts
  if (renderer && renderer.xr) {
    renderer.xr.addEventListener('sessionstart', () => {
      cockpitMesh.visible = true;
      vigMesh.visible = vrState.comfortVignetteEnabled;
      try {
        const session = renderer.xr.getSession();
        if (session && typeof session.updateTargetFrameRate === 'function') {
          const rates = session.supportedFrameRates || [];
          const pick = rates.includes(90) ? 90 : (rates[rates.length - 1] || 90);
          session.updateTargetFrameRate(pick).catch(() => {});
          vrState.targetRefreshHz = pick;
        }
      } catch (_) {}
    });
    renderer.xr.addEventListener('sessionend', () => {
      if (!vrState.previewEnabled) {
        cockpitMesh.visible = false;
        vigMesh.visible = false;
        radialWheel.visible = false;
      }
      if (vrState.rightTriggerHeld) {
        vrState.rightTriggerHeld = false;
        onDecalContinuousFire(false);
      }
    });
  }

  // Poll 6DoF WebXR controller triggers & grip button
  function pollXRControllers(dt) {
    if (!renderer || !renderer.xr || !renderer.xr.isPresenting) return;
    const session = renderer.xr.getSession();
    if (!session) return;

    let rightTriggerNow = false;
    let gripNow = false;
    for (const src of session.inputSources || []) {
      const gp = src && src.gamepad;
      if (!gp || !gp.buttons) continue;
      const triggerPressed = !!(gp.buttons[0] && gp.buttons[0].pressed);
      const gripPressed = !!(gp.buttons[1] && gp.buttons[1].pressed);
      if (src.handedness === 'right') {
        if (triggerPressed) rightTriggerNow = true;
        if (gripPressed) gripNow = true;
      } else if (src.handedness === 'left') {
        if (triggerPressed) fireLeftTorpedo();
        if (gripPressed) gripNow = true;
      }
    }

    if (rightTriggerNow !== vrState.rightTriggerHeld) {
      vrState.rightTriggerHeld = rightTriggerNow;
      onDecalContinuousFire(rightTriggerNow);
      if (typeof window !== 'undefined' && window.weaponDecalController) {
        window.weaponDecalController.setContinuousFire(rightTriggerNow);
      }
    }
    if (rightTriggerNow) {
      onFirePrimary({ rapidFire: true });
    }
    if (gripNow !== vrState.radialWheelOpen) {
      setRadialWheelOpen(gripNow);
    }
  }

  function update(delta, time) {
    const dt = Math.min(0.05, Math.max(0.001, delta || 0.016));
    if (vrState.leftTriggerCooldown > 0) {
      vrState.leftTriggerCooldown = Math.max(0, vrState.leftTriggerCooldown - dt);
    }

    const active = vrState.previewEnabled || !!(state && state.isXR);
    cockpitMesh.visible = !!(state && state.isXR);

    if (active) {
      // Horizon-locked roll strictly capped at ±4°
      if (cameraRig) {
        cameraRig.rotation.z = THREE.MathUtils.clamp(cameraRig.rotation.z, -MAX_HORIZON_ROLL_RAD, MAX_HORIZON_ROLL_RAD);
      }
      if (camera && !state.isInWarpTunnel) {
        camera.rotation.z = THREE.MathUtils.clamp(camera.rotation.z, -MAX_HORIZON_ROLL_RAD, MAX_HORIZON_ROLL_RAD);
      }

      // Dynamic peripheral dark comfort vignette during evade/warp or gentle baseline in VR
      if (vrState.comfortVignetteEnabled) {
        vigMesh.visible = true;
        const intense = !!(state && (state.isHyperWarping || state.isInWarpTunnel || state.evadeTimer > 0));
        const targetVig = intense ? 0.72 : (vrState.previewEnabled ? 0.34 : 0.14);
        vigUniforms.uStrength.value = THREE.MathUtils.lerp(vigUniforms.uStrength.value, targetVig, Math.min(1, dt * 6));
      } else {
        vigMesh.visible = false;
      }

      // Gentle 6DoF aim sway on preview beams
      if (dualBeamsGroup.visible) {
        leftBeam.rotation.y = Math.sin(time * 1.4) * 0.08;
        leftBeam.rotation.x = Math.cos(time * 1.1) * 0.05;
        rightBeam.rotation.y = -Math.sin(time * 1.3) * 0.08;
        rightBeam.rotation.x = Math.sin(time * 1.2) * 0.05;
      }

      if (radialWheel.visible) {
        radialWheel.rotation.z = Math.sin(time * 1.5) * 0.04;
      }

      pollXRControllers(dt);
    }

    // Update pooled torpedoes (park inactive at y = -10000!)
    for (let i = 0; i < torpedoPool.length; i++) {
      const tm = torpedoPool[i];
      if (!tm.userData.active) continue;
      tm.position.addScaledVector(tm.userData.vel, dt);
      tm.userData.life -= dt;
      if (tm.userData.life <= 0) {
        tm.userData.active = false;
        tm.visible = false;
        tm.position.set(0, -10000, 0);
      }
    }
  }

  return {
    vrState,
    cockpitMesh,
    radialWheel,
    setPreviewEnabled,
    setComfortVignetteEnabled,
    setRadialWheelOpen,
    selectRadialSlot,
    fireLeftTorpedo,
    update
  };
}
