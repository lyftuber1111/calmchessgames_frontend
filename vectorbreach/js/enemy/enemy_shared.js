import * as THREE from 'three';

export const POOL_PARK_Y = -10000;
export const PITCH_FORWARD_RAD = THREE.MathUtils.degToRad(10);
export const PITCH_BACKWARD_RAD = THREE.MathUtils.degToRad(-20);
export const ENEMY_SPEED_MULTIPLIER = 1.02;

let cachedGeos = null;
const cachedStunGeos = new Map();

function createScytheWingGeo() {
  const shape = new THREE.Shape();
  // Tall vertical-diagonal scythe blade in YZ plane (extruded along X)
  shape.moveTo(0.0, 1.08);
  shape.lineTo(0.24, 0.42);
  shape.lineTo(0.32, -0.05);
  shape.lineTo(0.18, -0.62);
  shape.lineTo(-0.08, -1.12);
  shape.lineTo(-0.22, -0.48);
  shape.lineTo(-0.14, 0.14);
  shape.lineTo(-0.24, 0.58);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.08,
    bevelEnabled: true,
    bevelThickness: 0.03,
    bevelSize: 0.028,
    bevelSegments: 2,
  });
  geo.center();
  // Rotate so shape's X becomes local Z (chord) and extrusion depth becomes X (thickness)
  geo.rotateY(Math.PI / 2);
  return geo;
}

function createOuterWingGeo() {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0.22);
  shape.lineTo(0.95, -0.22);
  shape.lineTo(1.12, -0.58);
  shape.lineTo(0.38, -0.34);
  shape.lineTo(0, -0.18);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.06,
    bevelEnabled: true,
    bevelThickness: 0.02,
    bevelSize: 0.02,
    bevelSegments: 1,
  });
  geo.translate(0, 0, -0.03);
  return geo;
}

function createStealthWingGeo() {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0.48);
  shape.lineTo(1.38, 0.14);
  shape.lineTo(1.56, -0.46);
  shape.lineTo(0.84, -0.22);
  shape.lineTo(0.46, -0.96);
  shape.lineTo(0.0, -0.42);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.07,
    bevelEnabled: true,
    bevelThickness: 0.024,
    bevelSize: 0.022,
    bevelSegments: 1,
  });
  geo.translate(0, 0, -0.035);
  return geo;
}

function createTorpedoFinGeo() {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0.08);
  shape.lineTo(0.55, -0.38);
  shape.lineTo(0.42, -0.68);
  shape.lineTo(0, -0.44);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.05,
    bevelEnabled: true,
    bevelThickness: 0.015,
    bevelSize: 0.015,
    bevelSegments: 1,
  });
  geo.translate(0, 0, -0.025);
  return geo;
}

export function getSharedGeometries() {
  if (cachedGeos) return cachedGeos;

  const thrusterPod = new THREE.CylinderGeometry(0.14, 0.17, 0.48, 12);
  thrusterPod.rotateX(Math.PI / 2);

  const thrusterCore = new THREE.ConeGeometry(0.12, 0.42, 10);
  thrusterCore.rotateX(-Math.PI / 2);

  const sensorHousing = new THREE.CylinderGeometry(0.075, 0.085, 0.14, 10);
  sensorHousing.rotateX(Math.PI / 2);

  const sensorGlow = new THREE.CylinderGeometry(0.052, 0.052, 0.04, 10);
  sensorGlow.rotateX(Math.PI / 2);

  const shoulderHub = new THREE.CylinderGeometry(0.18, 0.18, 0.34, 12);
  shoulderHub.rotateZ(Math.PI / 2);

  const shoulderCollar = new THREE.TorusGeometry(0.2, 0.042, 8, 16);
  shoulderCollar.rotateY(Math.PI / 2);

  const torpedoBody = new THREE.CylinderGeometry(0.32, 0.24, 1.35, 8);
  torpedoBody.rotateX(Math.PI / 2);

  const torpedoNose = new THREE.ConeGeometry(0.32, 0.65, 8);
  torpedoNose.rotateX(Math.PI / 2);

  const torpedoTail = new THREE.ConeGeometry(0.22, 0.52, 8);
  torpedoTail.rotateX(-Math.PI / 2);

  cachedGeos = {
    chassisSphere: new THREE.SphereGeometry(0.62, 18, 14),
    carapaceSphere: new THREE.SphereGeometry(0.68, 18, 14),
    rearHullSphere: new THREE.SphereGeometry(0.54, 14, 12),
    browHood: new THREE.BoxGeometry(0.72, 0.16, 0.5),
    foreheadCrest: new THREE.BoxGeometry(0.34, 0.24, 0.94),
    cheekPlate: new THREE.BoxGeometry(0.24, 0.52, 0.68),
    shoulderHub,
    shoulderCollar,
    eyeOuterBezel: new THREE.TorusGeometry(0.42, 0.075, 10, 24),
    eyeInnerBezel: new THREE.TorusGeometry(0.34, 0.04, 8, 20),
    eyeDome: new THREE.SphereGeometry(0.34, 18, 12),
    eyePupil: new THREE.SphereGeometry(0.13, 12, 10),
    eyeIrisRib: new THREE.BoxGeometry(0.026, 0.24, 0.04),
    sensorHousing,
    sensorGlow,
    dorsalSpike: new THREE.ConeGeometry(0.085, 0.86, 4),
    thrusterPod,
    thrusterRim: new THREE.TorusGeometry(0.15, 0.032, 8, 14),
    thrusterCore,
    retroVent: new THREE.BoxGeometry(0.18, 0.08, 0.06),
    scytheWing: createScytheWingGeo(),
    outerWing: createOuterWingGeo(),
    stealthWing: createStealthWingGeo(),
    clawUpper: new THREE.CylinderGeometry(0.07, 0.055, 0.52, 6),
    clawLower: new THREE.ConeGeometry(0.058, 0.68, 5),
    clawJoint: new THREE.SphereGeometry(0.082, 8, 8),
    torpedoBody,
    torpedoNose,
    torpedoRing: new THREE.TorusGeometry(0.38, 0.055, 8, 18),
    torpedoFin: createTorpedoFinGeo(),
    torpedoTail,
  };
  return cachedGeos;
}

export function makeArmorMaterial(
  assets,
  colorHex,
  metalness,
  roughness,
  emissiveHex = 0x16243d,
  emissiveIntensity = 0.45
) {
  return new THREE.MeshStandardMaterial({
    color: colorHex,
    map: assets.hullMetalMap,
    normalMap: assets.hullMetalNormal,
    roughnessMap: assets.hullMetalRoughness,
    metalness,
    roughness,
    emissive: emissiveHex,
    emissiveIntensity,
  });
}

export function makeEmissiveMat(colorHex, emissiveIntensity, roughness = 0.16) {
  return new THREE.MeshStandardMaterial({
    color: colorHex,
    emissive: colorHex,
    emissiveIntensity,
    metalness: 0.1,
    roughness,
  });
}

export function enableShadows(group) {
  group.traverse((obj) => {
    if (obj.isMesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
    }
  });
}

let sharedStunMat = null;
let sharedStunCoreMat = null;
let sharedLightningCyanMat = null;
let sharedLightningWhiteMat = null;

function regenerateLightningBolt(line, radius) {
  const posAttr = line.geometry.getAttribute('position');
  const arr = posAttr.array;
  const segs = posAttr.count - 1;

  // Pick two well-separated random points on a shell around the drone chassis
  const theta1 = Math.random() * Math.PI * 2;
  const phi1 = Math.acos(2 * Math.random() - 1);
  const theta2 = theta1 + (Math.random() * 1.4 + 0.9) * (Math.random() < 0.5 ? 1 : -1);
  const phi2 = Math.acos(THREE.MathUtils.clamp(2 * Math.random() - 1, -0.92, 0.92));

  const r1 = radius * (0.72 + Math.random() * 0.35);
  const r2 = radius * (0.78 + Math.random() * 0.42);

  const ax = r1 * Math.sin(phi1) * Math.cos(theta1);
  const ay = r1 * Math.cos(phi1);
  const az = r1 * Math.sin(phi1) * Math.sin(theta1);

  const bx = r2 * Math.sin(phi2) * Math.cos(theta2);
  const by = r2 * Math.cos(phi2);
  const bz = r2 * Math.sin(phi2) * Math.sin(theta2);

  const jitterAmp = radius * 0.36;
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    let px = ax + (bx - ax) * t;
    let py = ay + (by - ay) * t;
    let pz = az + (bz - az) * t;
    if (i > 0 && i < segs) {
      const arch = Math.sin(t * Math.PI);
      // Push slightly outward around chassis + jagged electric kink
      const len = Math.hypot(px, py, pz) || 1;
      const outPush = radius * 0.32 * arch;
      px += (px / len) * outPush + (Math.random() - 0.5) * jitterAmp * arch;
      py += (py / len) * outPush + (Math.random() - 0.5) * jitterAmp * arch;
      pz += (pz / len) * outPush + (Math.random() - 0.5) * jitterAmp * arch;
    }
    arr[i * 3] = px;
    arr[i * 3 + 1] = py;
    arr[i * 3 + 2] = pz;
  }
  posAttr.needsUpdate = true;
}

export function createStunRing(radius) {
  const key = radius.toFixed(2);
  let geo = cachedStunGeos.get(key);
  if (!geo) {
    geo = new THREE.TorusGeometry(radius * 0.96, 0.055, 8, 28);
    cachedStunGeos.set(key, geo);
  }
  if (!sharedStunMat) {
    sharedStunMat = new THREE.MeshBasicMaterial({
      color: 0x00f0ff,
      transparent: true,
      opacity: 0.88,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
  }
  if (!sharedStunCoreMat) {
    sharedStunCoreMat = new THREE.MeshBasicMaterial({
      color: 0xb8ffff,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
  }
  if (!sharedLightningCyanMat) {
    sharedLightningCyanMat = new THREE.LineBasicMaterial({
      color: 0x00f5ff,
      transparent: true,
      opacity: 0.96,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
  }
  if (!sharedLightningWhiteMat) {
    sharedLightningWhiteMat = new THREE.LineBasicMaterial({
      color: 0xd8ffff,
      transparent: true,
      opacity: 0.98,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
  }

  const group = new THREE.Group();
  const outerRing = new THREE.Mesh(geo, sharedStunMat);
  const innerRing = new THREE.Mesh(geo, sharedStunCoreMat);
  innerRing.scale.setScalar(0.84);
  innerRing.rotation.set(Math.PI * 0.35, Math.PI * 0.25, 0);
  group.add(outerRing);
  group.add(innerRing);

  // 5 jagged 3D arcing cyan/white lightning bolts crackling around the stalled drone
  const lightningLines = [];
  const boltCount = 5;
  const vertCount = 7;
  for (let i = 0; i < boltCount; i++) {
    const lineGeo = new THREE.BufferGeometry();
    const positions = new Float32Array(vertCount * 3);
    lineGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const line = new THREE.Line(
      lineGeo,
      i % 2 === 0 ? sharedLightningWhiteMat : sharedLightningCyanMat
    );
    line.frustumCulled = false;
    regenerateLightningBolt(line, radius);
    group.add(line);
    lightningLines.push(line);
  }

  group.userData.outerRing = outerRing;
  group.userData.innerRing = innerRing;
  group.userData.lightningLines = lightningLines;
  group.userData.arcTimer = 0;
  group.visible = false;
  return group;
}

export function updateStunLightning(stunGroup, radius, dt, elapsed) {
  if (!stunGroup || !stunGroup.userData) return;
  const outerRing = stunGroup.userData.outerRing;
  const innerRing = stunGroup.userData.innerRing;
  if (outerRing) {
    outerRing.rotation.z += dt * 7.5;
    outerRing.rotation.x += dt * 4.8;
  }
  if (innerRing) {
    innerRing.rotation.z -= dt * 9.2;
    innerRing.rotation.y += dt * 6.4;
  }
  const lines = stunGroup.userData.lightningLines;
  if (lines && lines.length > 0) {
    stunGroup.userData.arcTimer = (stunGroup.userData.arcTimer || 0) - dt;
    if (stunGroup.userData.arcTimer <= 0) {
      stunGroup.userData.arcTimer = 0.045;
      for (let i = 0; i < lines.length; i++) {
        regenerateLightningBolt(lines[i], radius);
      }
    }
    const pulse = 0.92 + 0.16 * Math.sin(elapsed * 42);
    stunGroup.scale.setScalar(pulse);
  }
}

export function setEnemyOpacity(enemy, opacity) {
  const isTransparent = opacity < 0.99;
  for (const mat of enemy.rig.allMaterials) {
    mat.transparent = isTransparent;
    mat.opacity = opacity;
  }
}

/**
 * Builds the procedural 3D spiked sentinel/stealth drone chassis with articulated
 * `bodyPivot` (for exact vertical / +10 deg forward / -20 deg backward pitch)
 * and `clawPivot` (for aerodynamic secondary sway).
 * Local axes: +Z faces the player, +Y is vertical up, +/-X is wing span.
 */
export function createSpikedSentinelRig(assets, isStealth, radius) {
  const g = getSharedGeometries();
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  const clawPivot = new THREE.Group();
  root.add(bodyPivot);
  bodyPivot.add(clawPivot);

  const armorMat = makeArmorMaterial(
    assets,
    isStealth ? 0x6f5ba6 : 0x9ab0cf,
    0.42,
    0.34,
    isStealth ? 0x241442 : 0x1a2844,
    0.55
  );
  const darkMat = makeArmorMaterial(
    assets,
    isStealth ? 0x3b2f60 : 0x566682,
    0.4,
    0.44,
    isStealth ? 0x140c29 : 0x10182b,
    0.42
  );
  const bladeMat = makeArmorMaterial(
    assets,
    isStealth ? 0x9c82d6 : 0xc6d8f2,
    0.48,
    0.26,
    isStealth ? 0x331c5c : 0x223659,
    0.6
  );
  const eyeGlowMat = makeEmissiveMat(isStealth ? 0xd946ef : 0xff1c2b, 2.4);
  const eyeCoreMat = makeEmissiveMat(isStealth ? 0xff70ff : 0xff5a36, 3.6);
  const portGlowMat = makeEmissiveMat(isStealth ? 0xc026d3 : 0xff2442, 2.0);
  const thrusterMat = makeEmissiveMat(isStealth ? 0x9b5de5 : 0x38e8ff, 2.8);
  const retroMat = makeEmissiveMat(isStealth ? 0x00f5d4 : 0xffa62b, 0.45);

  const thrusterMats = [thrusterMat];
  const reverseThrusterMats = [retroMat];
  const allMaterials = [
    armorMat,
    darkMat,
    bladeMat,
    eyeGlowMat,
    eyeCoreMat,
    portGlowMat,
    thrusterMat,
    retroMat,
  ];

  // 1. MAIN ARMORED CARAPACE & CHASSIS
  const innerChassis = new THREE.Mesh(g.chassisSphere, darkMat);
  innerChassis.scale.set(1.02, 0.96, 1.18);
  innerChassis.position.set(0, 0.02, -0.06);
  bodyPivot.add(innerChassis);

  const upperCarapace = new THREE.Mesh(g.carapaceSphere, armorMat);
  upperCarapace.scale.set(0.98, 0.84, 1.12);
  upperCarapace.position.set(0, 0.16, -0.04);
  bodyPivot.add(upperCarapace);

  const foreheadCrest = new THREE.Mesh(g.foreheadCrest, armorMat);
  foreheadCrest.position.set(0, 0.58, -0.02);
  foreheadCrest.rotation.x = 0.22;
  bodyPivot.add(foreheadCrest);

  const browHood = new THREE.Mesh(g.browHood, bladeMat);
  browHood.position.set(0, 0.42, 0.36);
  browHood.rotation.x = 0.44;
  bodyPivot.add(browHood);

  // Cheek & shoulder armor + hubs
  for (const s of [-1, 1]) {
    const cheek = new THREE.Mesh(g.cheekPlate, armorMat);
    cheek.position.set(s * 0.52, 0.06, 0.12);
    cheek.rotation.set(-0.08, s * 0.28, s * 0.18);
    bodyPivot.add(cheek);

    const hub = new THREE.Mesh(g.shoulderHub, darkMat);
    hub.position.set(s * 0.66, 0.12, -0.02);
    bodyPivot.add(hub);

    const collar = new THREE.Mesh(g.shoulderCollar, bladeMat);
    collar.position.set(s * 0.62, 0.12, -0.02);
    bodyPivot.add(collar);

    // Front retro-thruster braking vents (flare when tilting -20 deg backward)
    const retro = new THREE.Mesh(g.retroVent, retroMat);
    retro.position.set(s * 0.44, -0.22, 0.46);
    retro.rotation.y = s * 0.22;
    bodyPivot.add(retro);
  }

  // Rear armored hull & 4 thruster pods facing -Z
  const rearHull = new THREE.Mesh(g.rearHullSphere, darkMat);
  rearHull.scale.set(1.06, 0.88, 0.92);
  rearHull.position.set(0, 0.08, -0.46);
  bodyPivot.add(rearHull);

  const thrusterOffsets = [
    [-0.46, 0.34, -0.62],
    [0.46, 0.34, -0.62],
    [-0.44, -0.04, -0.68],
    [0.44, -0.04, -0.68],
  ];
  for (const [tx, ty, tz] of thrusterOffsets) {
    const pod = new THREE.Mesh(g.thrusterPod, armorMat);
    pod.position.set(tx, ty, tz);
    bodyPivot.add(pod);

    const rim = new THREE.Mesh(g.thrusterRim, darkMat);
    rim.position.set(tx, ty, tz - 0.22);
    bodyPivot.add(rim);

    const flame = new THREE.Mesh(g.thrusterCore, thrusterMat);
    flame.position.set(tx, ty, tz - 0.38);
    bodyPivot.add(flame);
  }

  // 2. GLOWING SUNBURST CENTRAL EYE & 5 LOWER SENSOR PORTS (facing +Z)
  const eyeZ = 0.56;
  const eyeY = 0.04;

  const outerBezel = new THREE.Mesh(g.eyeOuterBezel, armorMat);
  outerBezel.position.set(0, eyeY, eyeZ - 0.03);
  bodyPivot.add(outerBezel);

  const innerBezel = new THREE.Mesh(g.eyeInnerBezel, darkMat);
  innerBezel.position.set(0, eyeY, eyeZ + 0.02);
  bodyPivot.add(innerBezel);

  const eyeDome = new THREE.Mesh(g.eyeDome, eyeGlowMat);
  eyeDome.position.set(0, eyeY, eyeZ - 0.02);
  eyeDome.scale.set(1.0, 1.0, 0.46);
  bodyPivot.add(eyeDome);

  const eyePupil = new THREE.Mesh(g.eyePupil, eyeCoreMat);
  eyePupil.position.set(0, eyeY, eyeZ + 0.12);
  eyePupil.scale.set(1.0, isStealth ? 0.45 : 1.0, 0.55);
  bodyPivot.add(eyePupil);

  // 12 radial dark metallic sunburst iris ribs around the eye
  const ribCount = 12;
  for (let i = 0; i < ribCount; i++) {
    const ang = (i / ribCount) * Math.PI * 2;
    const rib = new THREE.Mesh(g.eyeIrisRib, darkMat);
    const r = 0.23;
    rib.position.set(Math.cos(ang) * r, eyeY + Math.sin(ang) * r, eyeZ + 0.075);
    rib.rotation.z = ang - Math.PI / 2;
    bodyPivot.add(rib);
  }

  // 5 lower sensor ports arcing underneath the eye bezel
  const portDegs = [-68, -34, 0, 34, 68];
  for (const deg of portDegs) {
    const rad = THREE.MathUtils.degToRad(deg);
    const pr = 0.48;
    const px = Math.sin(rad) * pr;
    const py = eyeY - Math.cos(rad) * pr - 0.02;
    const pz = eyeZ - 0.02 - Math.abs(Math.sin(rad)) * 0.06;

    const port = new THREE.Mesh(g.sensorHousing, armorMat);
    port.position.set(px, py, pz);
    bodyPivot.add(port);

    const glow = new THREE.Mesh(g.sensorGlow, portGlowMat);
    glow.position.set(px, py, pz + 0.07);
    bodyPivot.add(glow);
  }

  // 3. DORSAL CROWN SPIKES (tall vertical spine crest so pitch tilt reads boldly)
  const spikeScale = isStealth ? 1.18 : 1.05;
  const dorsalConfigs = [
    [0, 0.96, -0.08, -0.22, 1.05 * spikeScale],
    [0, 1.04, -0.34, -0.34, 1.18 * spikeScale],
    [-0.22, 0.88, -0.18, -0.26, 0.82 * spikeScale],
    [0.22, 0.88, -0.18, -0.26, 0.82 * spikeScale],
    [-0.34, 0.72, -0.38, -0.38, 0.68 * spikeScale],
    [0.34, 0.72, -0.38, -0.38, 0.68 * spikeScale],
  ];
  for (const [sx, sy, sz, rx, sc] of dorsalConfigs) {
    const spike = new THREE.Mesh(g.dorsalSpike, bladeMat);
    spike.position.set(sx, sy, sz);
    spike.rotation.x = rx;
    spike.rotation.z = -sx * 0.45;
    spike.scale.set(0.85, sc, 1.25);
    bodyPivot.add(spike);
  }

  // 4. BLADED SIDE WINGS / SCYTHE FINS
  const wingSpan = isStealth ? 1.12 : 1.0;
  for (const s of [-1, 1]) {
    const scythe = new THREE.Mesh(g.scytheWing, bladeMat);
    scythe.position.set(s * 0.94 * wingSpan, 0.06, -0.02);
    scythe.rotation.z = s * -0.08;
    scythe.rotation.y = s * -0.14;
    scythe.scale.set(1.0, isStealth ? 1.12 : 1.04, 1.0);
    bodyPivot.add(scythe);

    const outer = new THREE.Mesh(isStealth ? g.stealthWing : g.outerWing, armorMat);
    outer.position.set(s * 0.74 * wingSpan, 0.04, -0.18);
    outer.scale.set(s, 1, 1);
    outer.rotation.y = s * 0.28;
    bodyPivot.add(outer);

    if (isStealth) {
      const strip = new THREE.Mesh(g.retroVent, eyeGlowMat);
      strip.position.set(s * 1.42, 0.14, -0.24);
      strip.scale.set(2.4, 0.45, 0.6);
      strip.rotation.z = s * -0.24;
      bodyPivot.add(strip);
    }
  }

  // 5. ARTICULATED LOWER TALON CLAWS (hanging beneath carapace in clawPivot)
  clawPivot.position.set(0, -0.44, 0.04);
  for (const s of [-1, 1]) {
    const hipF = new THREE.Mesh(g.clawJoint, darkMat);
    hipF.position.set(s * 0.44, 0.0, 0.2);
    clawPivot.add(hipF);

    const upperF = new THREE.Mesh(g.clawUpper, armorMat);
    upperF.position.set(s * 0.5, -0.26, 0.24);
    upperF.rotation.z = s * 0.18;
    upperF.rotation.x = 0.12;
    clawPivot.add(upperF);

    const kneeF = new THREE.Mesh(g.clawJoint, darkMat);
    kneeF.position.set(s * 0.52, -0.52, 0.28);
    kneeF.scale.setScalar(0.85);
    clawPivot.add(kneeF);

    const lowerF = new THREE.Mesh(g.clawLower, bladeMat);
    lowerF.position.set(s * 0.38, -0.82, 0.24);
    lowerF.rotation.z = s * -0.34;
    lowerF.rotation.x = Math.PI + 0.14;
    clawPivot.add(lowerF);

    const hipR = new THREE.Mesh(g.clawJoint, darkMat);
    hipR.position.set(s * 0.3, -0.04, -0.14);
    clawPivot.add(hipR);

    const upperR = new THREE.Mesh(g.clawUpper, darkMat);
    upperR.position.set(s * 0.34, -0.3, -0.12);
    upperR.rotation.z = s * 0.1;
    clawPivot.add(upperR);

    const lowerR = new THREE.Mesh(g.clawLower, bladeMat);
    lowerR.position.set(s * 0.26, -0.82, -0.06);
    lowerR.rotation.z = s * -0.16;
    lowerR.rotation.x = Math.PI - 0.12;
    lowerR.scale.set(0.88, 1.18, 0.88);
    clawPivot.add(lowerR);
  }

  bodyPivot.scale.setScalar(isStealth ? 1.08 : 0.98);

  const stunRing = createStunRing(radius);
  bodyPivot.add(stunRing);

  enableShadows(root);

  return {
    root,
    bodyPivot,
    clawPivot,
    stunRing,
    thrusterMats,
    reverseThrusterMats,
    eyeCoreMat,
    allMaterials,
  };
}

/**
 * Shared cyclical evasive pitch-and-surge update for Sentinel Drone and Stealth Fighter:
 * 0 deg vertical -> +10 deg forward surge -> 0 deg vertical -> -20 deg backward pullback -> 0 deg vertical.
 */
export function updateDroneManeuver(enemy, dt, ctx) {
  const inRange = enemy.dist <= ctx.engagementDist;
  if (inRange) {
    enemy.hasEnteredEngagement = true;
  }

  const prevLocalX = enemy.localX;
  let targetPitchRad = 0;
  let mainThrustGlow = 1.6;
  let retroThrustGlow = 0.25;

  enemy.maneuverTimer += dt;
  const u = Math.min(1, enemy.maneuverTimer / Math.max(0.05, enemy.maneuverDuration));

  const maxPocketDist = ctx.engagementDist - 1.5;
  const minPocketDist = 8.5;

  if (enemy.maneuverPhase === 'vertical_pre_surge') {
    targetPitchRad = 0;
    mainThrustGlow = 1.4;
    if (enemy.maneuverTimer >= enemy.maneuverDuration) {
      enemy.maneuverPhase = 'tilt_forward_surge';
      enemy.maneuverTimer = 0;
      enemy.maneuverDuration = inRange
        ? 0.92 + Math.random() * 0.36
        : 1.15 + Math.random() * 0.35;
    }
  } else if (enemy.maneuverPhase === 'tilt_forward_surge') {
    targetPitchRad = PITCH_FORWARD_RAD;
    mainThrustGlow = 3.5;
    const surgeEase = Math.sin(Math.min(1, u * 1.15) * (Math.PI / 2));
    if (!inRange) {
      const approachSpeed = enemy.speed * 2.55 * (0.45 + 0.55 * surgeEase);
      enemy.dist = Math.max(minPocketDist, enemy.dist - approachSpeed * dt);
    } else {
      const pocketSurgeSpeed =
        (enemy.kind === 'stealth' ? 13.5 : 11.5) *
        ENEMY_SPEED_MULTIPLIER *
        (0.4 + 0.6 * surgeEase);
      enemy.dist = Math.max(minPocketDist, enemy.dist - pocketSurgeSpeed * dt);
    }

    if (
      enemy.maneuverTimer >= enemy.maneuverDuration ||
      (inRange && enemy.dist <= minPocketDist + 0.15)
    ) {
      enemy.maneuverPhase = 'return_vertical_fwd';
      enemy.maneuverTimer = 0;
      enemy.maneuverDuration = 0.34 + Math.random() * 0.08;
    }
  } else if (enemy.maneuverPhase === 'return_vertical_fwd') {
    targetPitchRad = 0;
    mainThrustGlow = 1.2;
    const coastSpeed =
      (inRange ? 3.0 * ENEMY_SPEED_MULTIPLIER : enemy.speed * 0.7) * (1 - u);
    enemy.dist = Math.max(minPocketDist, enemy.dist - coastSpeed * dt);

    if (enemy.maneuverTimer >= enemy.maneuverDuration) {
      enemy.maneuverPhase = 'tilt_back_pullback';
      enemy.maneuverTimer = 0;
      enemy.maneuverDuration = 0.8 + Math.random() * 0.24;
      enemy.pullbackDist = 3.6 + Math.random() * 2.2;
      enemy.evadeShiftX = (Math.random() < 0.5 ? -1 : 1) * (1.2 + Math.random() * 1.4);
      enemy.evadeShiftY = (Math.random() - 0.5) * 1.5;
    }
  } else if (enemy.maneuverPhase === 'tilt_back_pullback') {
    targetPitchRad = PITCH_BACKWARD_RAD;
    mainThrustGlow = 0.55;
    retroThrustGlow = 3.4;
    const bell = 1 - Math.cos(u * Math.PI * 2);
    const backSpeed =
      (enemy.pullbackDist / enemy.maneuverDuration) * bell * ENEMY_SPEED_MULTIPLIER;
    const distCeil = enemy.hasEnteredEngagement ? maxPocketDist : ctx.wormholeDist - 4;
    enemy.dist = Math.min(distCeil, enemy.dist + backSpeed * dt);

    enemy.baseX = Math.max(
      -ctx.trenchHalfW + 2.4,
      Math.min(
        ctx.trenchHalfW - 2.4,
        enemy.baseX + enemy.evadeShiftX * 0.65 * ENEMY_SPEED_MULTIPLIER * bell * dt
      )
    );
    enemy.baseY = Math.max(
      -ctx.trenchHalfH + 1.8,
      Math.min(
        ctx.trenchHalfH - 1.8,
        enemy.baseY + enemy.evadeShiftY * 0.65 * ENEMY_SPEED_MULTIPLIER * bell * dt
      )
    );

    if (enemy.maneuverTimer >= enemy.maneuverDuration) {
      enemy.maneuverPhase = 'return_vertical_back';
      enemy.maneuverTimer = 0;
      enemy.maneuverDuration = 0.34 + Math.random() * 0.08;
    }
  } else {
    targetPitchRad = 0;
    mainThrustGlow = 1.5;
    retroThrustGlow = 0.4 * (1 - u);
    if (enemy.maneuverTimer >= enemy.maneuverDuration) {
      enemy.maneuverPhase = 'tilt_forward_surge';
      enemy.maneuverTimer = 0;
      enemy.maneuverDuration = inRange
        ? 0.92 + Math.random() * 0.36
        : 1.15 + Math.random() * 0.35;
    }
  }

  // Slight continuous lateral/vertical weaving combined with maneuver shifts
  const weaveSpeed = (enemy.kind === 'stealth' ? 2.3 : 1.45) * ENEMY_SPEED_MULTIPLIER;
  const targetX = Math.max(
    -ctx.trenchHalfW + 1.8,
    Math.min(
      ctx.trenchHalfW - 1.8,
      enemy.baseX + Math.sin(ctx.elapsed * weaveSpeed + enemy.phase) * enemy.ampX
    )
  );
  const targetY = Math.max(
    -ctx.trenchHalfH + 1.4,
    Math.min(
      ctx.trenchHalfH - 1.4,
      enemy.baseY + Math.cos(ctx.elapsed * (weaveSpeed * 0.85) + enemy.phase) * enemy.ampY
    )
  );
  const strafeTrackRate = 3.6 * ENEMY_SPEED_MULTIPLIER;
  enemy.localX += (targetX - enemy.localX) * Math.min(1, dt * strafeTrackRate);
  enemy.localY += (targetY - enemy.localY) * Math.min(1, dt * strafeTrackRate);

  return { prevLocalX, targetPitchRad, mainThrustGlow, retroThrustGlow };
}

export function applyOrientationAndFeedback(
  enemy,
  dt,
  ctx,
  prevLocalX,
  targetPitchRad,
  mainThrustGlow,
  retroThrustGlow
) {
  const pitchLerp = 1 - Math.exp(-11 * dt);
  const orientLerp = 1 - Math.exp(-8 * dt);

  enemy.pitchRad += (targetPitchRad - enemy.pitchRad) * pitchLerp;

  const dxToPlayer = ctx.playerX - enemy.localX;
  const dzToPlayer = Math.max(6, 4 + enemy.dist);
  const targetYaw = THREE.MathUtils.clamp(Math.atan2(dxToPlayer, dzToPlayer), -0.35, 0.35);
  enemy.yawRad += (targetYaw - enemy.yawRad) * orientLerp;

  const vx = dt > 1e-5 ? (enemy.localX - prevLocalX) / dt : 0;
  const targetRoll = THREE.MathUtils.clamp(-vx * 0.032, -0.24, 0.24);
  enemy.rollRad += (targetRoll - enemy.rollRad) * orientLerp;

  ctx.syncCurveTransform(enemy);
  enemy.rig.bodyPivot.rotation.x = enemy.pitchRad;
  enemy.rig.clawPivot.rotation.x =
    -enemy.pitchRad * 0.55 + Math.sin(ctx.elapsed * 3.8 + enemy.phase) * 0.04;

  for (const tm of enemy.rig.thrusterMats) {
    tm.emissiveIntensity += (mainThrustGlow - tm.emissiveIntensity) * pitchLerp;
  }
  for (const rm of enemy.rig.reverseThrusterMats) {
    rm.emissiveIntensity += (retroThrustGlow - rm.emissiveIntensity) * pitchLerp;
  }
  enemy.rig.eyeCoreMat.emissiveIntensity = 3.2 + enemy.chargeGlow * 3.0;
}
