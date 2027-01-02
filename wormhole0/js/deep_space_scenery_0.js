/**
 * Wormhole XR - 3-Layer Procedural Deep-Space Background & Orbital Megastructures
 * Modeled from approved Nano Banana 3 concept renders:
 *  - fractured_warp_gate_ring_0.png
 *  - derelict_dyson_relay_pylon_0.png
 *  - metallic_asteroid_0.png
 *
 * Layer 1 (Far Background): Multi-depth twinkling starfield + volumetric 3D nebula sky-bands
 * Layer 2 (Midground): Fractured warp-gate rings, derelict Dyson relay pylons, slow-tumbling
 *                      metallic asteroid belts (InstancedMesh), and blinking nav-beacons
 * Layer 3 (Foreground Speed): Edge-framed warp-starlight streaks scaling dynamically from
 *                             92,400 KM -> 0 KM approach speed
 *
 * Calm Chess Games / Wormhole XR (C) 2026
 */

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

function bakeGroupByMaterial(sourceGroup, materialOrder) {
  sourceGroup.updateMatrixWorld(true);
  const buckets = new Map();
  materialOrder.forEach((m) => buckets.set(m, []));

  sourceGroup.traverse((obj) => {
    if (!obj.isMesh || !obj.geometry) return;
    const arr = buckets.get(obj.material);
    if (!arr) return;
    const g = obj.geometry.index ? obj.geometry.toNonIndexed() : obj.geometry.clone();
    g.applyMatrix4(obj.matrixWorld);
    if (!g.attributes.normal) g.computeVertexNormals();
    if (!g.attributes.uv) {
      const cnt = g.attributes.position.count;
      g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(cnt * 2), 2));
    }
    arr.push(g);
  });

  const baked = new THREE.Group();
  baked.name = sourceGroup.name;
  baked.userData = { ...sourceGroup.userData, isPermanentEnvironment: true };
  materialOrder.forEach((mat, idx) => {
    const geos = buckets.get(mat);
    if (!geos || geos.length === 0) return;
    const merged = mergeGeometries(geos, false);
    geos.forEach((g) => g.dispose());
    if (merged) {
      const mesh = new THREE.Mesh(merged, mat);
      mesh.name = `${sourceGroup.name}_Part_${idx}`;
      mesh.userData.isPermanentEnvironment = true;
      baked.add(mesh);
    }
  });
  return baked;
}

export const STAGE_PALETTES = {
  1: { name: 'Warp Origin',      primary: 0x00f0ff, secondary: 0x0066cc, nebulaA: 0x02294d, nebulaB: 0x00b4d8, beaconA: 0x00f0ff, beaconB: 0xffaa33 },
  2: { name: 'Event Horizon',    primary: 0xffb703, secondary: 0xfb5607, nebulaA: 0x3b1706, nebulaB: 0xe85d04, beaconA: 0xffd166, beaconB: 0xff5400 },
  3: { name: 'Singularity Core', primary: 0x9b5de5, secondary: 0x560bad, nebulaA: 0x1d093b, nebulaB: 0x7b2cbf, beaconA: 0xc77dff, beaconB: 0x00f0ff },
  4: { name: 'Quantum Realm',    primary: 0xff2e93, secondary: 0x00f5d4, nebulaA: 0x2c0726, nebulaB: 0x0096c7, beaconA: 0xff4d9e, beaconB: 0x00f5d4 },
  5: { name: 'Final Boss Stage', primary: 0xff2a4a, secondary: 0xff7b00, nebulaA: 0x38050d, nebulaB: 0xb5172a, beaconA: 0xff4d6d, beaconB: 0xffbe0b },
  6: { name: 'Nebula Outpost',   primary: 0x06d6a0, secondary: 0x008b74, nebulaA: 0x032b24, nebulaB: 0x118ab2, beaconA: 0x06d6a0, beaconB: 0xffd166 }
};

function seededRandom(seed) {
  let s = seed >>> 0;
  return function () {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// =============================================================================
// LAYER 1: FAR BACKGROUND (MULTI-DEPTH TWINKLING STARFIELD + VOLUMETRIC NEBULA)
// =============================================================================

const twinkleStarVertexShader = `
  attribute float aSize;
  attribute float aPhase;
  attribute float aSpeed;
  attribute vec3 aColor;
  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uApproachFactor;
  varying vec3 vColor;
  varying float vTwinkle;

  void main() {
    vColor = aColor;
    float tw = 0.58 + 0.42 * sin(uTime * aSpeed + aPhase);
    vTwinkle = tw;
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mvPosition;
    float sz = aSize * (0.85 + 0.35 * tw) * (1.0 - 0.25 * uApproachFactor);
    gl_PointSize = clamp(sz * uPixelRatio, 1.2, 5.5);
  }
`;

const twinkleStarFragmentShader = `
  uniform vec3 uTint;
  varying vec3 vColor;
  varying float vTwinkle;

  void main() {
    vec2 uv = gl_PointCoord - vec2(0.5);
    float d = length(uv);
    if (d > 0.5) discard;
    float core = smoothstep(0.5, 0.05, d);
    float halo = exp(-d * d * 18.0);
    vec3 col = mix(vColor, uTint, 0.22) * (0.75 + 0.75 * halo);
    gl_FragColor = vec4(col, core * vTwinkle * 0.95);
  }
`;

const nebulaBandVertexShader = `
  varying vec2 vUv;
  varying vec3 vWorldPos;
  void main() {
    vUv = uv;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const nebulaBandFragmentShader = `
  uniform float uTime;
  uniform vec3 uColorA;
  uniform vec3 uColorB;
  uniform vec3 uAccent;
  uniform float uOpacity;
  uniform float uSeed;
  varying vec2 vUv;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash(i);
    float b = hash(i + vec2(1.0, 0.0));
    float c = hash(i + vec2(0.0, 1.0));
    float d = hash(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float amp = 0.5;
    for (int i = 0; i < 4; i++) {
      v += amp * noise(p);
      p = p * 2.03 + vec2(1.7, -1.2);
      amp *= 0.5;
    }
    return v;
  }

  void main() {
    vec2 uv = vUv;
    float verticalMask = smoothstep(0.0, 0.32, uv.y) * smoothstep(1.0, 0.68, uv.y);
    vec2 flowUv = vec2(uv.x * 5.0 + uSeed + uTime * 0.008, uv.y * 2.6 - uTime * 0.004);
    float n1 = fbm(flowUv);
    float n2 = fbm(flowUv * 2.1 + vec2(n1 * 1.4, -n1 * 0.9));
    float cloud = smoothstep(0.22, 0.84, n1 * 0.55 + n2 * 0.45);
    float wisp = pow(smoothstep(0.45, 0.92, n2), 1.6);

    vec3 col = mix(uColorA, uColorB, cloud);
    col = mix(col, uAccent, wisp * 0.52);

    float alpha = verticalMask * (cloud * 0.42 + wisp * 0.25) * uOpacity;
    if (alpha < 0.004) discard;
    gl_FragColor = vec4(col, alpha);
  }
`;

// =============================================================================
// LAYER 2: PROCEDURAL ORBITAL MEGASTRUCTURES (FROM NANO BANANA 3 PNG REFERENCES)
// =============================================================================

/**
 * Builds a smooth, continuous-arc Fractured Warp-Gate Ring matching fractured_warp_gate_ring_0.png:
 * 4 smooth curved armored titanium torus arc segments (zero jagged box segments!),
 * structural truss bulkheads at the fracture ends, subtle continuous inner rim trim,
 * and blinking outer pylon nav-beacons.
 */
function buildFracturedWarpGateRing(hullMat, trussMat, conduitMat, beaconPosCollector, scale = 1.0) {
  const group = new THREE.Group();
  group.name = 'Megastructure_FracturedWarpGateRing';
  group.userData.isPermanentEnvironment = true;

  const radius = 26 * scale;
  const arcConfigs = [
    { start: 0.14, span: 1.24, radialOffset: 0.0,   zOffset: 0.0,   tilt: 0.04 },
    { start: 1.68, span: 1.20, radialOffset: 1.4,   zOffset: -1.2,  tilt: -0.05 },
    { start: 3.22, span: 1.26, radialOffset: -1.1,  zOffset: 1.1,   tilt: 0.03 },
    { start: 4.82, span: 1.18, radialOffset: 1.6,   zOffset: -0.8,  tilt: -0.05 }
  ];

  const ribGeo = new THREE.BoxGeometry(1.1 * scale, 4.2 * scale, 4.4 * scale);
  const trussRodGeo = new THREE.BoxGeometry(2.8 * scale, 0.32 * scale, 0.32 * scale);
  const pylonMastGeo = new THREE.BoxGeometry(0.48 * scale, 3.6 * scale, 0.48 * scale);

  arcConfigs.forEach((arc, arcIdx) => {
    const segGroup = new THREE.Group();
    segGroup.rotation.z = arc.tilt;
    segGroup.position.z = arc.zOffset * scale;

    const r = radius + arc.radialOffset * scale;

    // Smooth continuous curved titanium hull arc (bold, highly visible sci-fi silhouette!)
    const hullArcGeo = new THREE.TorusGeometry(r, 2.55 * scale, 14, 36, arc.span);
    hullArcGeo.rotateZ(arc.start);
    const hullArc = new THREE.Mesh(hullArcGeo, hullMat);
    segGroup.add(hullArc);

    // Sleek continuous inner & outer sci-fi rim trim (smooth curve, highly visible, never jagged/dashed)
    const innerRimGeo = new THREE.TorusGeometry(r - 2.45 * scale, 0.34 * scale, 8, 36, arc.span);
    innerRimGeo.rotateZ(arc.start);
    const innerRim = new THREE.Mesh(innerRimGeo, conduitMat);
    segGroup.add(innerRim);

    const outerRimGeo = new THREE.TorusGeometry(r + 2.45 * scale, 0.24 * scale, 8, 36, arc.span);
    outerRimGeo.rotateZ(arc.start);
    const outerRim = new THREE.Mesh(outerRimGeo, conduitMat);
    segGroup.add(outerRim);

    // Structural reinforcement ribs & outer nav-beacon masts
    const ribSteps = 4;
    for (let i = 0; i < ribSteps; i++) {
      const t = (i + 0.5) / ribSteps;
      const ang = arc.start + t * arc.span;
      const rib = new THREE.Mesh(ribGeo, trussMat);
      rib.position.set(Math.cos(ang) * r, Math.sin(ang) * r, 0);
      rib.rotation.z = ang + Math.PI * 0.5;
      segGroup.add(rib);

      if (i === 1 || i === 2) {
        const or = r + 3.0 * scale;
        const mast = new THREE.Mesh(pylonMastGeo, trussMat);
        mast.position.set(Math.cos(ang) * or, Math.sin(ang) * or, 0);
        mast.rotation.z = ang - Math.PI * 0.5;
        segGroup.add(mast);

        const tipR = r + 4.9 * scale;
        beaconPosCollector.push({
          parent: segGroup,
          localPos: new THREE.Vector3(Math.cos(ang) * tipR, Math.sin(ang) * tipR, 0),
          colorSlot: (arcIdx + i) % 2,
          phase: arcIdx * 1.4 + i * 0.7
        });
      }
    }

    // Exposed fractured titanium truss rods protruding cleanly from broken arc ends
    [arc.start - 0.04, arc.start + arc.span + 0.04].forEach((endAng, endIdx) => {
      for (let k = -1; k <= 1; k++) {
        const rod = new THREE.Mesh(trussRodGeo, trussMat);
        const rr = r + k * 0.95 * scale;
        rod.position.set(Math.cos(endAng) * rr, Math.sin(endAng) * rr, (endIdx === 0 ? 0.45 : -0.45) * k * scale);
        rod.rotation.z = endAng + Math.PI * 0.5 + k * 0.12;
        segGroup.add(rod);
      }
    });

    group.add(segGroup);
  });

  return group;
}

/**
 * Builds a Derelict Dyson Relay Pylon matching derelict_dyson_relay_pylon_0.png:
 * Crisp brushed-titanium hexagonal armored spine, flush beveled module collars (NO floating
 * thick horizontal cyan bars!), radiating angular collector fins + truss booms, fractured
 * top/bottom antenna masts, and blinking wingtip nav-beacons.
 */
function buildDerelictDysonRelayPylon(hullMat, trussMat, conduitMat, beaconPosCollector, scale = 1.0) {
  const group = new THREE.Group();
  group.name = 'Megastructure_DerelictDysonRelayPylon';
  group.userData.isPermanentEnvironment = true;

  const spineGeo = new THREE.CylinderGeometry(3.8 * scale, 3.8 * scale, 52 * scale, 6);
  const spine = new THREE.Mesh(spineGeo, hullMat);
  group.add(spine);

  // Vertical recessed energy core channels running cleanly along the armored spine (NOT detached horizontal bars!)
  const vertCoreGeo = new THREE.BoxGeometry(0.65 * scale, 44 * scale, 0.65 * scale);
  for (let vc = 0; vc < 3; vc++) {
    const vang = (vc / 3) * Math.PI * 2;
    const vCore = new THREE.Mesh(vertCoreGeo, conduitMat);
    vCore.position.set(Math.cos(vang) * 3.7 * scale, 0, Math.sin(vang) * 3.7 * scale);
    group.add(vCore);
  }

  const moduleGeo = new THREE.CylinderGeometry(5.6 * scale, 5.6 * scale, 9.2 * scale, 6);
  const collarTrimGeo = new THREE.CylinderGeometry(5.78 * scale, 5.78 * scale, 0.45 * scale, 6);
  const boomGeo = new THREE.BoxGeometry(17.0 * scale, 2.0 * scale, 2.0 * scale);
  const finGeo = new THREE.BoxGeometry(12.2 * scale, 0.85 * scale, 4.4 * scale);
  const mastGeo = new THREE.CylinderGeometry(0.24 * scale, 0.55 * scale, 14 * scale, 5);

  [-13, 0, 13].forEach((yOff, tierIdx) => {
    const mod = new THREE.Mesh(moduleGeo, hullMat);
    mod.position.y = yOff * scale;
    group.add(mod);

    // Subtle thin recessed collar trim seated tightly around the armored module
    const collar = new THREE.Mesh(collarTrimGeo, conduitMat);
    collar.position.y = yOff * scale;
    group.add(collar);

    const arms = 4;
    for (let a = 0; a < arms; a++) {
      const ang = (a / arms) * Math.PI * 2 + (tierIdx === 1 ? Math.PI * 0.25 : 0);
      const armGroup = new THREE.Group();
      armGroup.position.y = yOff * scale;
      armGroup.rotation.y = ang;

      const boom = new THREE.Mesh(boomGeo, trussMat);
      boom.position.x = 10.2 * scale;
      armGroup.add(boom);

      if (tierIdx !== 1) {
        const finUp = new THREE.Mesh(finGeo, hullMat);
        finUp.position.set(11.2 * scale, 2.3 * scale, 0);
        finUp.rotation.z = 0.42;
        armGroup.add(finUp);

        const finDn = new THREE.Mesh(finGeo, hullMat);
        finDn.position.set(11.2 * scale, -2.3 * scale, 0);
        finDn.rotation.z = -0.42;
        armGroup.add(finDn);
      } else {
        const midFin = new THREE.Mesh(finGeo, hullMat);
        midFin.position.set(9.8 * scale, 0, 0);
        midFin.scale.set(1.1, 1.5, 1.2);
        armGroup.add(midFin);
      }

      group.add(armGroup);

      const tipR = 18.2 * scale;
      beaconPosCollector.push({
        parent: group,
        localPos: new THREE.Vector3(Math.cos(ang) * tipR, yOff * scale, -Math.sin(ang) * tipR),
        colorSlot: (tierIdx + a) % 2,
        phase: tierIdx * 1.1 + a * 0.85
      });
    }
  });

  // Fractured top & bottom antenna masts
  for (let m = 0; m < 4; m++) {
    const ang = (m / 4) * Math.PI * 2;
    const topMast = new THREE.Mesh(mastGeo, trussMat);
    topMast.position.set(Math.cos(ang) * 1.6 * scale, 29 * scale - (m % 2) * 2.5 * scale, Math.sin(ang) * 1.6 * scale);
    topMast.rotation.z = (m - 1.5) * 0.05;
    group.add(topMast);

    const botMast = new THREE.Mesh(mastGeo, trussMat);
    botMast.position.set(Math.cos(ang) * 1.5 * scale, -29 * scale + (m % 2) * 2.5 * scale, Math.sin(ang) * 1.5 * scale);
    botMast.rotation.z = (1.5 - m) * 0.08;
    group.add(botMast);
  }

  return group;
}

/**
 * Builds a faceted metallic asteroid geometry matching metallic_asteroid_0.png
 * (craggy displaced dodecahedron/icosahedron with crisp flat shading for InstancedMesh).
 */
function createMetallicAsteroidGeometry() {
  const geo = new THREE.IcosahedronGeometry(1.0, 1);
  const pos = geo.attributes.position;
  const rng = seededRandom(20260401);
  const v = new THREE.Vector3();
  const vertexHash = new Map();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const key = `${Math.round(v.x * 100)},${Math.round(v.y * 100)},${Math.round(v.z * 100)}`;
    let disp = vertexHash.get(key);
    if (disp === undefined) {
      disp = 0.72 + rng() * 0.54;
      vertexHash.set(key, disp);
    }
    v.multiplyScalar(disp);
    v.x *= 1.25;
    v.y *= 0.88;
    v.z *= 1.05;
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  return geo;
}

// =============================================================================
// MAIN FACTORY: createDeepSpaceScenery
// =============================================================================

export function createDeepSpaceScenery(options = {}) {
  const scene = options.scene;
  const device = String(options.device || 'desktop').toLowerCase();
  const isLightDevice = (device === 'mobile' || device === 'arcore');
  const rng = seededRandom(90210);

  const rootGroup = new THREE.Group();
  rootGroup.name = 'Wormhole_DeepSpace_3Layer_Scenery';
  rootGroup.userData.isPermanentEnvironment = true;

  const farGroup = new THREE.Group();
  farGroup.name = 'Layer1_FarBackground';
  farGroup.userData.isPermanentEnvironment = true;

  const midGroup = new THREE.Group();
  midGroup.name = 'Layer2_MidgroundMegastructures';
  midGroup.userData.isPermanentEnvironment = true;

  const fgGroup = new THREE.Group();
  fgGroup.name = 'Layer3_ForegroundWarpStreaks';
  fgGroup.userData.isPermanentEnvironment = true;

  rootGroup.add(farGroup);
  rootGroup.add(midGroup);
  rootGroup.add(fgGroup);

  const pal = STAGE_PALETTES[1];

  // ---------------------------------------------------------------------------
  // LAYER 1A: MULTI-DEPTH TWINKLING STARFIELD (SINGLE DRAW CALL)
  // ---------------------------------------------------------------------------
  const starCount = isLightDevice ? 2200 : 4200;
  const starGeo = new THREE.BufferGeometry();
  const starPos = new Float32Array(starCount * 3);
  const starColors = new Float32Array(starCount * 3);
  const starSizes = new Float32Array(starCount);
  const starPhases = new Float32Array(starCount);
  const starSpeeds = new Float32Array(starCount);

  const starSwatches = [
    new THREE.Color(0xffffff),
    new THREE.Color(0xbcefff),
    new THREE.Color(0x88ccff),
    new THREE.Color(0xffe6b3),
    new THREE.Color(0x00f0ff)
  ];

  for (let i = 0; i < starCount; i++) {
    const u = rng();
    const v = rng();
    const theta = u * Math.PI * 2;
    const phi = Math.acos(2 * v - 1);
    const band = i % 3;
    const r = band === 0 ? (900 + rng() * 500) : band === 1 ? (1450 + rng() * 650) : (2100 + rng() * 900);

    starPos[i * 3 + 0] = r * Math.sin(phi) * Math.cos(theta);
    starPos[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
    starPos[i * 3 + 2] = r * Math.cos(phi);

    const swatch = starSwatches[Math.floor(rng() * starSwatches.length)];
    const lum = 0.55 + rng() * 0.45;
    starColors[i * 3 + 0] = swatch.r * lum;
    starColors[i * 3 + 1] = swatch.g * lum;
    starColors[i * 3 + 2] = swatch.b * lum;

    starSizes[i] = band === 0 ? (2.2 + rng() * 2.2) : (1.3 + rng() * 1.6);
    starPhases[i] = rng() * Math.PI * 2;
    starSpeeds[i] = 1.2 + rng() * 3.8;
  }

  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  starGeo.setAttribute('aColor', new THREE.BufferAttribute(starColors, 3));
  starGeo.setAttribute('aSize', new THREE.BufferAttribute(starSizes, 1));
  starGeo.setAttribute('aPhase', new THREE.BufferAttribute(starPhases, 1));
  starGeo.setAttribute('aSpeed', new THREE.BufferAttribute(starSpeeds, 1));

  const starUniforms = {
    uTime: { value: 0 },
    uPixelRatio: { value: Math.min(typeof window !== 'undefined' ? (window.devicePixelRatio || 1) : 1, 2) },
    uApproachFactor: { value: 0 },
    uTint: { value: new THREE.Color(pal.primary) }
  };

  const twinkleStarMat = new THREE.ShaderMaterial({
    uniforms: starUniforms,
    vertexShader: twinkleStarVertexShader,
    fragmentShader: twinkleStarFragmentShader,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: false
  });
  const twinkleStars = new THREE.Points(starGeo, twinkleStarMat);
  twinkleStars.name = 'DeepSpace_TwinklingStarfield';
  twinkleStars.frustumCulled = false;
  twinkleStars.userData.isPermanentEnvironment = true;
  farGroup.add(twinkleStars);

  // ---------------------------------------------------------------------------
  // LAYER 1B: VOLUMETRIC 3D NEBULA SKY-BANDS (2 LAYERED RIBBON CYLINDERS)
  // ---------------------------------------------------------------------------
  const nebulaMaterials = [];
  const nebulaBands = [];
  const bandSpecs = [
    { radius: 1350, height: 820, tiltX: 0.28, tiltZ: 0.22, opacity: 0.85, seed: 1.3 },
    { radius: 1720, height: 1120, tiltX: -0.34, tiltZ: -0.18, opacity: 0.65, seed: 7.9 }
  ];

  bandSpecs.forEach((spec, idx) => {
    const bandGeo = new THREE.CylinderGeometry(spec.radius, spec.radius, spec.height, 48, 1, true);
    const bandMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uColorA: { value: new THREE.Color(pal.nebulaA) },
        uColorB: { value: new THREE.Color(pal.nebulaB) },
        uAccent: { value: new THREE.Color(pal.primary) },
        uOpacity: { value: spec.opacity },
        uSeed: { value: spec.seed }
      },
      vertexShader: nebulaBandVertexShader,
      fragmentShader: nebulaBandFragmentShader,
      transparent: true,
      depthWrite: false,
      side: THREE.BackSide,
      blending: THREE.AdditiveBlending,
      fog: false
    });
    const bandMesh = new THREE.Mesh(bandGeo, bandMat);
    bandMesh.name = `DeepSpace_NebulaBand_${idx + 1}`;
    bandMesh.rotation.set(spec.tiltX, idx * 1.2, spec.tiltZ);
    bandMesh.userData.isPermanentEnvironment = true;
    bandMesh.userData.ignoreSunLight = true;
    farGroup.add(bandMesh);
    nebulaMaterials.push(bandMat);
    nebulaBands.push(bandMesh);
  });

  // ---------------------------------------------------------------------------
  // LAYER 2: MIDGROUND ORBITAL MEGASTRUCTURES & METALLIC ASTEROID BELTS
  // ---------------------------------------------------------------------------
  // High-visibility lit sci-fi titanium materials (low metalness so deep space never reflects black!)
  const hullMat = new THREE.MeshStandardMaterial({
    color: 0xb6d6f2,
    metalness: 0.22,
    roughness: 0.38,
    emissive: new THREE.Color(0x2d6691),
    emissiveIntensity: 0.82
  });

  const trussMat = new THREE.MeshStandardMaterial({
    color: 0x8cb3d6,
    metalness: 0.26,
    roughness: 0.42,
    emissive: new THREE.Color(0x1f4c70),
    emissiveIntensity: 0.68
  });

  const conduitMat = new THREE.MeshStandardMaterial({
    color: pal.primary,
    emissive: new THREE.Color(pal.primary),
    emissiveIntensity: 0.95,
    metalness: 0.2,
    roughness: 0.26
  });

  const beaconEntries = [];
  const megastructures = [];

  // Place 2 Fractured Warp-Gate Rings framing the corridor to the wormhole (never obstructing center)
  const gatePlacements = [
    { pos: new THREE.Vector3(-88, 22, 165), rot: new THREE.Euler(0.18, 0.52, 0.14), scale: 1.15, spin: 0.04 },
    { pos: new THREE.Vector3(105, -28, 72), rot: new THREE.Euler(-0.15, -0.62, -0.22), scale: 1.35, spin: -0.032 }
  ];
  gatePlacements.forEach((cfg, idx) => {
    const localBeacons = [];
    const ringRaw = buildFracturedWarpGateRing(hullMat, trussMat, conduitMat, localBeacons, cfg.scale);
    const ring = bakeGroupByMaterial(ringRaw, [hullMat, trussMat, conduitMat]);
    ringRaw.updateMatrixWorld(true);
    localBeacons.forEach((b) => {
      const p = b.localPos.clone();
      b.parent.localToWorld(p);
      beaconEntries.push({ parent: ring, localPos: p, colorSlot: b.colorSlot, phase: b.phase });
    });
    ring.position.copy(cfg.pos);
    ring.rotation.copy(cfg.rot);
    ring.userData.basePos = cfg.pos.clone();
    ring.userData.spinRate = cfg.spin;
    ring.userData.parallaxDepth = 0.24 + idx * 0.08;
    midGroup.add(ring);
    megastructures.push(ring);
  });

  // Place 3 Derelict Dyson Relay Pylons along the flanks
  const pylonPlacements = [
    { pos: new THREE.Vector3(86, 36, 200),  rot: new THREE.Euler(0.12, 0.35, -0.26), scale: 0.95, spin: 0.055 },
    { pos: new THREE.Vector3(-118, -32, 96), rot: new THREE.Euler(-0.18, -0.4, 0.22), scale: 1.12, spin: -0.045 },
    { pos: new THREE.Vector3(-64, 58, -58), rot: new THREE.Euler(0.24, 0.7, 0.15),  scale: 1.25, spin: 0.038 }
  ];
  pylonPlacements.forEach((cfg, idx) => {
    const localBeacons = [];
    const pylonRaw = buildDerelictDysonRelayPylon(hullMat, trussMat, conduitMat, localBeacons, cfg.scale);
    const pylon = bakeGroupByMaterial(pylonRaw, [hullMat, trussMat, conduitMat]);
    pylonRaw.updateMatrixWorld(true);
    localBeacons.forEach((b) => {
      const p = b.localPos.clone();
      b.parent.localToWorld(p);
      beaconEntries.push({ parent: pylon, localPos: p, colorSlot: b.colorSlot, phase: b.phase });
    });
    pylon.position.copy(cfg.pos);
    pylon.rotation.copy(cfg.rot);
    pylon.userData.basePos = cfg.pos.clone();
    pylon.userData.spinRate = cfg.spin;
    pylon.userData.parallaxDepth = 0.28 + idx * 0.06;
    midGroup.add(pylon);
    megastructures.push(pylon);
  });

  // Instanced Metallic Asteroid Belt (SINGLE DRAW CALL!)
  const asteroidCount = isLightDevice ? 56 : 110;
  const asteroidGeo = createMetallicAsteroidGeometry();
  const asteroidMat = new THREE.MeshStandardMaterial({
    color: 0x45505e,
    metalness: 0.78,
    roughness: 0.52,
    emissive: new THREE.Color(pal.primary),
    emissiveIntensity: 0.18,
    flatShading: true
  });
  const asteroidMesh = new THREE.InstancedMesh(asteroidGeo, asteroidMat, asteroidCount);
  asteroidMesh.name = 'DeepSpace_MetallicAsteroidBelt_Instanced';
  asteroidMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  asteroidMesh.frustumCulled = false;
  asteroidMesh.userData.isPermanentEnvironment = true;

  const asteroidData = [];
  const dummy = new THREE.Object3D();
  for (let i = 0; i < asteroidCount; i++) {
    const ringRadius = 62 + rng() * 190;
    const angle = rng() * Math.PI * 2;
    const yBand = (rng() - 0.5) * 140;
    const zPos = -120 + rng() * 440;
    // Keep flight corridor clear near center line (x, y near 0)
    let x = Math.cos(angle) * ringRadius;
    let y = yBand;
    if (Math.hypot(x, y) < 38) {
      x += (x >= 0 ? 42 : -42);
    }
    const sc = 1.6 + rng() * 5.2;
    asteroidData.push({
      basePos: new THREE.Vector3(x, y, zPos),
      rot: new THREE.Euler(rng() * 6.28, rng() * 6.28, rng() * 6.28),
      rotVel: new THREE.Vector3((rng() - 0.5) * 0.32, (rng() - 0.5) * 0.38, (rng() - 0.5) * 0.28),
      scale: sc,
      hasBeacon: i % 5 === 0
    });
    dummy.position.set(x, y, zPos);
    dummy.rotation.copy(asteroidData[i].rot);
    dummy.scale.setScalar(sc);
    dummy.updateMatrix();
    asteroidMesh.setMatrixAt(i, dummy.matrix);
  }
  asteroidMesh.instanceMatrix.needsUpdate = true;
  midGroup.add(asteroidMesh);

  // Blinking Navigation Beacons (SINGLE InstancedMesh for all megastructure + asteroid beacons!)
  const asteroidBeaconIndices = asteroidData
    .map((a, idx) => (a.hasBeacon ? idx : -1))
    .filter((idx) => idx >= 0);
  const totalBeacons = beaconEntries.length + asteroidBeaconIndices.length;
  const beaconGeo = new THREE.SphereGeometry(0.65, 6, 6);
  const beaconMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.95,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const navBeaconsMesh = new THREE.InstancedMesh(beaconGeo, beaconMat, Math.max(1, totalBeacons));
  navBeaconsMesh.name = 'DeepSpace_NavBeacons_Instanced';
  navBeaconsMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  navBeaconsMesh.frustumCulled = false;
  navBeaconsMesh.userData.isPermanentEnvironment = true;
  midGroup.add(navBeaconsMesh);

  const colorBeaconA = new THREE.Color(pal.beaconA);
  const colorBeaconB = new THREE.Color(pal.beaconB);
  const tmpBeaconColor = new THREE.Color();
  const tmpWorldPos = new THREE.Vector3();

  // ---------------------------------------------------------------------------
  // LAYER 3: FOREGROUND SPEED LAYER (EDGE-FRAMED WARP-STARLIGHT STREAKS)
  // ---------------------------------------------------------------------------
  const streakCount = isLightDevice ? 80 : 140;
  const streakGeo = new THREE.BoxGeometry(0.024, 0.024, 1.0);
  const streakMat = new THREE.MeshBasicMaterial({
    color: 0xcceeff,
    transparent: true,
    opacity: 0.36,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false
  });
  const streakMesh = new THREE.InstancedMesh(streakGeo, streakMat, streakCount);
  streakMesh.name = 'DeepSpace_WarpStarlightStreaks_Instanced';
  streakMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  streakMesh.frustumCulled = false;
  streakMesh.userData.isPermanentEnvironment = true;
  fgGroup.add(streakMesh);

  const streakData = [];
  for (let i = 0; i < streakCount; i++) {
    const ang = rng() * Math.PI * 2;
    // Keep center clear: distribute strictly around outer periphery of viewport
    const rad = 11.5 + rng() * 18.0;
    streakData.push({
      x: Math.cos(ang) * rad,
      y: Math.sin(ang) * rad * 0.65,
      z: -rng() * 110,
      speed: 24 + rng() * 38,
      baseLen: 1.4 + rng() * 2.8
    });
  }

  if (scene) {
    scene.add(rootGroup);
  }

  // Palette color targets for smooth cross-stage color transitions
  const targetPrimary = new THREE.Color(pal.primary);
  const targetSecondary = new THREE.Color(pal.secondary);
  const targetNebulaA = new THREE.Color(pal.nebulaA);
  const targetNebulaB = new THREE.Color(pal.nebulaB);
  let activeStageLevel = 1;

  function setStagePalette(stageLevel = 1) {
    const lvl = Math.max(1, Math.min(6, parseInt(stageLevel, 10) || 1));
    activeStageLevel = lvl;
    const p = STAGE_PALETTES[lvl] || STAGE_PALETTES[1];
    targetPrimary.setHex(p.primary);
    targetSecondary.setHex(p.secondary);
    targetNebulaA.setHex(p.nebulaA);
    targetNebulaB.setHex(p.nebulaB);
    colorBeaconA.setHex(p.beaconA);
    colorBeaconB.setHex(p.beaconB);
  }

  /**
   * Applies shared startup 512x512 Canvas PBR textures (from Prompt b) to all
   * megastructures and metallic asteroids without rebuilding geometry.
   */
  function applySharedPBRTextures(pbrSet) {
    if (!pbrSet) return;
    if (pbrSet.albedoMap) {
      hullMat.map = pbrSet.albedoMap;
      trussMat.map = pbrSet.albedoMap;
      asteroidMat.map = pbrSet.albedoMap;
    }
    if (pbrSet.normalMap) {
      hullMat.normalMap = pbrSet.normalMap;
      hullMat.normalScale.set(1.15, 1.15);
      trussMat.normalMap = pbrSet.normalMap;
      asteroidMat.normalMap = pbrSet.normalMap;
      asteroidMat.normalScale.set(1.35, 1.35);
    }
    if (pbrSet.roughnessMap) {
      hullMat.roughnessMap = pbrSet.roughnessMap;
      hullMat.metalnessMap = pbrSet.roughnessMap;
      trussMat.roughnessMap = pbrSet.roughnessMap;
      asteroidMat.roughnessMap = pbrSet.roughnessMap;
    }
    if (pbrSet.emissiveMap) {
      // Keep hullMat self-illuminated across the whole brushed titanium body (don't mask it dark with sparse emissiveMap!)
      asteroidMat.emissiveMap = pbrSet.emissiveMap;
      asteroidMat.emissiveIntensity = 0.32;
    }
    hullMat.needsUpdate = true;
    trussMat.needsUpdate = true;
    asteroidMat.needsUpdate = true;
  }

  const _camQuat = new THREE.Quaternion();
  const _camPos = new THREE.Vector3();
  const _streakLocal = new THREE.Vector3();

  function update(delta, time, state, camera, distKm = 92400) {
    const dt = Math.min(0.05, Math.max(0.0, delta || 0.016));
    const clampedKm = Math.max(0, Math.min(92400, Number.isFinite(distKm) ? distKm : 92400));
    // 0 at 92,400 KM -> 1 at 0 KM
    const approachNorm = 1.0 - clampedKm / 92400;
    const isWarping = !!(state && (state.isHyperWarping || state.isInWarpTunnel));
    const isEvading = !!(state && state.evadeTimer > 0);
    const speedBoost = (isWarping ? 2.8 : 1.0) * (isEvading ? 1.65 : 1.0);

    // Smoothly lerp palette colors across stage changes
    const lerpRate = Math.min(1, dt * 2.5);
    starUniforms.uTime.value = time;
    starUniforms.uApproachFactor.value = approachNorm;
    starUniforms.uTint.value.lerp(targetPrimary, lerpRate);

    for (let i = 0; i < nebulaMaterials.length; i++) {
      const m = nebulaMaterials[i];
      m.uniforms.uTime.value = time;
      m.uniforms.uColorA.value.lerp(targetNebulaA, lerpRate);
      m.uniforms.uColorB.value.lerp(targetNebulaB, lerpRate);
      m.uniforms.uAccent.value.lerp(targetPrimary, lerpRate);
      nebulaBands[i].rotation.y = time * (0.004 + i * 0.0025);
    }

    conduitMat.color.lerp(targetPrimary, lerpRate);
    conduitMat.emissive.lerp(targetPrimary, lerpRate);
    hullMat.emissive.lerp(targetSecondary, lerpRate * 0.35);
    asteroidMat.emissive.lerp(targetPrimary, lerpRate);
    streakMat.color.lerp(targetPrimary, lerpRate * 0.4);
    streakMat.opacity = Math.min(0.52, (0.16 + approachNorm * 0.30) * (isWarping ? 1.35 : 1.0));

    // Layer 1 parallax follows ship position with deep celestial lag
    if (state && state.position) {
      farGroup.position.copy(state.position);
      twinkleStars.rotation.y = time * 0.003;
    }

    // Reusable camera FOV frustum for environment culling (skips off-screen megastructures & asteroids!)
    const _envFrustum = update._frustum || (update._frustum = new THREE.Frustum());
    const _envProj = update._proj || (update._proj = new THREE.Matrix4());
    const _envSphere = update._sphere || (update._sphere = new THREE.Sphere(new THREE.Vector3(), 45));
    let hasCamFov = false;
    if (camera) {
      camera.updateMatrixWorld();
      _envProj.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      _envFrustum.setFromProjectionMatrix(_envProj);
      hasCamFov = true;
    }

    // Layer 2 megastructures slow orbital rotation + parallax drift + FOV culling
    for (let i = 0; i < megastructures.length; i++) {
      const ms = megastructures[i];
      if (state && state.position && ms.userData.basePos) {
        const pDepth = ms.userData.parallaxDepth || 0.25;
        ms.position.x = ms.userData.basePos.x + state.position.x * (1.0 - pDepth) * 0.12;
        ms.position.y = ms.userData.basePos.y + state.position.y * (1.0 - pDepth) * 0.12;
      }
      if (hasCamFov) {
        _envSphere.center.copy(ms.position);
        _envSphere.radius = 52.0;
        const inFov = _envFrustum.intersectsSphere(_envSphere);
        ms.visible = inFov;
        if (!inFov) continue;
      }
      ms.rotation.y += (ms.userData.spinRate || 0.03) * dt;
    }

    // Layer 2 slow-tumbling instanced metallic asteroids (skip matrix updates for out-of-FOV asteroids!)
    let asteroidsDirty = false;
    for (let i = 0; i < asteroidCount; i++) {
      const a = asteroidData[i];
      if (hasCamFov) {
        _envSphere.center.copy(a.basePos);
        _envSphere.radius = a.scale * 2.4;
        if (!_envFrustum.intersectsSphere(_envSphere)) continue;
      }
      asteroidsDirty = true;
      a.rot.x += a.rotVel.x * dt;
      a.rot.y += a.rotVel.y * dt;
      a.rot.z += a.rotVel.z * dt;
      dummy.position.copy(a.basePos);
      dummy.rotation.copy(a.rot);
      dummy.scale.setScalar(a.scale);
      dummy.updateMatrix();
      asteroidMesh.setMatrixAt(i, dummy.matrix);
    }
    if (asteroidsDirty) asteroidMesh.instanceMatrix.needsUpdate = true;

    // Layer 2 blinking nav-beacons (single InstancedMesh update)
    let bIdx = 0;
    for (let i = 0; i < beaconEntries.length; i++) {
      const b = beaconEntries[i];
      tmpWorldPos.copy(b.localPos);
      b.parent.localToWorld(tmpWorldPos);
      const pulse = 0.5 + 0.5 * Math.sin(time * 4.6 + b.phase);
      const blinkScale = pulse > 0.35 ? (0.65 + pulse * 0.95) : 0.12;
      dummy.position.copy(tmpWorldPos);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(blinkScale);
      dummy.updateMatrix();
      navBeaconsMesh.setMatrixAt(bIdx, dummy.matrix);
      tmpBeaconColor.copy(b.colorSlot === 0 ? colorBeaconA : colorBeaconB).multiplyScalar(0.6 + pulse * 1.4);
      navBeaconsMesh.setColorAt(bIdx, tmpBeaconColor);
      bIdx++;
    }
    for (let j = 0; j < asteroidBeaconIndices.length; j++) {
      const a = asteroidData[asteroidBeaconIndices[j]];
      const pulse = 0.5 + 0.5 * Math.sin(time * 5.2 + j * 1.3);
      dummy.position.set(a.basePos.x, a.basePos.y + a.scale * 1.08, a.basePos.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(pulse > 0.4 ? (0.55 + pulse * 0.7) : 0.1);
      dummy.updateMatrix();
      navBeaconsMesh.setMatrixAt(bIdx, dummy.matrix);
      tmpBeaconColor.copy(colorBeaconB).multiplyScalar(0.7 + pulse * 1.3);
      navBeaconsMesh.setColorAt(bIdx, tmpBeaconColor);
      bIdx++;
    }
    navBeaconsMesh.instanceMatrix.needsUpdate = true;
    if (navBeaconsMesh.instanceColor) navBeaconsMesh.instanceColor.needsUpdate = true;

    // Layer 3 foreground warp-starlight streaks anchored around camera periphery
    if (camera) {
      camera.getWorldPosition(_camPos);
      camera.getWorldQuaternion(_camQuat);
      fgGroup.position.copy(_camPos);
      fgGroup.quaternion.copy(_camQuat);
    }
    const streakSpeedMul = (0.45 + approachNorm * 3.4) * speedBoost;
    const streakLenMul = (0.8 + approachNorm * 5.2) * (isWarping ? 2.2 : 1.0);
    for (let i = 0; i < streakCount; i++) {
      const s = streakData[i];
      s.z += s.speed * streakSpeedMul * dt;
      if (s.z > 6.0) {
        s.z = -105.0 - (i % 15);
      }
      _streakLocal.set(s.x, s.y, s.z);
      dummy.position.copy(_streakLocal);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1.0, 1.0, s.baseLen * streakLenMul);
      dummy.updateMatrix();
      streakMesh.setMatrixAt(i, dummy.matrix);
    }
    streakMesh.instanceMatrix.needsUpdate = true;
  }

  function dispose() {
    if (rootGroup.parent) rootGroup.parent.remove(rootGroup);
    starGeo.dispose();
    twinkleStarMat.dispose();
    nebulaBands.forEach((b) => b.geometry.dispose());
    nebulaMaterials.forEach((m) => m.dispose());
    asteroidGeo.dispose();
    asteroidMat.dispose();
    beaconGeo.dispose();
    beaconMat.dispose();
    streakGeo.dispose();
    streakMat.dispose();
    hullMat.dispose();
    trussMat.dispose();
    conduitMat.dispose();
  }

  return {
    rootGroup,
    farGroup,
    midGroup,
    fgGroup,
    megastructures,
    asteroidMesh,
    navBeaconsMesh,
    streakMesh,
    setStagePalette,
    applySharedPBRTextures,
    update,
    dispose,
    getActiveStageLevel: () => activeStageLevel
  };
}
