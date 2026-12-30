import * as THREE from 'three';
import { createCurveFrame, TrenchCurve } from './trenchCurve';
import { EnvironmentPoolLike } from './types';

interface BoxPart {
  w: number;
  h: number;
  d: number;
  x: number;
  y: number;
  z: number;
}

interface TowerInstance {
  archetype: 0 | 1;
  instanceIndex: number;
  side: -1 | 1;
  layer: 0 | 1; // 0 = mid-distance spires, 1 = far megacity colossi
  parallax: number;
  z: number;
  lateralOffset: number;
  baseY: number;
  width: number;
  height: number;
  depth: number;
  rotY: number;
  active: boolean;
  inPool: boolean;
  movementEnabled: boolean;
  sfxEnabled: boolean;
  sfxOwnerId: string;
}

interface BeaconAttachment {
  towerIndex: number;
  /** Local offset relative to tower center/base in normalized tower fractions */
  localX: number; // in multiples of tower width
  localY: number; // in multiples of tower height (0..1)
  localZ: number; // in multiples of tower depth
  scaleX: number;
  scaleY: number;
  scaleZ: number;
  /** World-facing orientation yaw offset relative to tower */
  rotY: number;
  /** 0 = cyan, 1 = magenta */
  hueMix: number;
  phase: number;
  pulseSpeed: number;
  brightness: number;
  /** 0 = vertical data strip, 1 = horizontal collar strip, 2 = pinnacle beacon */
  kind: number;
}

const Z_NEAR = 28;
const Z_FAR = -242;
const Z_SPAN = Z_NEAR - Z_FAR; // 270m seamless recycle span
const CURVE_KNOTS = 17;
const CURVE_MAX_DIST = 240;

function createSeededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Merges a list of axis-aligned box sub-parts into a single indexed BufferGeometry
 * normalized so base sits at y = 0 and footprint fits within [-0.5..0.5] in X/Z.
 */
function buildMergedTowerGeometry(parts: BoxPart[]): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  let vertexOffset = 0;

  for (const part of parts) {
    const box = new THREE.BoxGeometry(part.w, part.h, part.d);
    const posAttr = box.getAttribute('position');
    const normAttr = box.getAttribute('normal');
    const uvAttr = box.getAttribute('uv');
    const idxAttr = box.getIndex();

    for (let i = 0; i < posAttr.count; i++) {
      positions.push(
        posAttr.getX(i) + part.x,
        posAttr.getY(i) + part.y,
        posAttr.getZ(i) + part.z
      );
      normals.push(normAttr.getX(i), normAttr.getY(i), normAttr.getZ(i));
      uvs.push(uvAttr.getX(i), uvAttr.getY(i));
    }

    if (idxAttr) {
      for (let i = 0; i < idxAttr.count; i++) {
        indices.push(idxAttr.getX(i) + vertexOffset);
      }
    }

    vertexOffset += posAttr.count;
    box.dispose();
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

/**
 * Archetype 0: Stepped obsidian data spire with recessed upper tiers and needle mast.
 */
function createSteppedSpireGeometry(): THREE.BufferGeometry {
  return buildMergedTowerGeometry([
    // Broad lower monolith base (y: 0 .. 0.44)
    { w: 1.0, h: 0.44, d: 0.96, x: 0, y: 0.22, z: 0 },
    // Recessed mid-section server core (y: 0.44 .. 0.78)
    { w: 0.74, h: 0.34, d: 0.76, x: 0, y: 0.61, z: 0 },
    // Narrow upper crown (y: 0.78 .. 0.94)
    { w: 0.46, h: 0.16, d: 0.48, x: 0, y: 0.86, z: 0 },
    // Twin side buttress ribs on lower/mid shaft
    { w: 0.14, h: 0.62, d: 0.32, x: -0.46, y: 0.31, z: 0 },
    { w: 0.14, h: 0.62, d: 0.32, x: 0.46, y: 0.31, z: 0 },
    // Tall slender antenna mast (y: 0.94 .. 1.06)
    { w: 0.08, h: 0.12, d: 0.08, x: 0, y: 1.0, z: 0 },
  ]);
}

/**
 * Archetype 1: Colossal twin-fin cyberpunk arcology tower.
 */
function createTwinFinArcologyGeometry(): THREE.BufferGeometry {
  return buildMergedTowerGeometry([
    // Heavy podium base (y: 0 .. 0.36)
    { w: 1.0, h: 0.36, d: 0.9, x: 0, y: 0.18, z: 0 },
    // Tall central obsidian slab (y: 0.36 .. 0.86)
    { w: 0.64, h: 0.5, d: 0.68, x: 0, y: 0.61, z: 0 },
    // Flanking vertical blade fins rising above shoulder (y: 0.30 .. 0.94)
    { w: 0.14, h: 0.64, d: 0.36, x: -0.4, y: 0.62, z: 0 },
    { w: 0.14, h: 0.64, d: 0.36, x: 0.4, y: 0.62, z: 0 },
    // Offset spire pinnacle (y: 0.86 .. 1.04)
    { w: 0.22, h: 0.18, d: 0.22, x: 0.12, y: 0.95, z: 0 },
    // Secondary comms needle
    { w: 0.06, h: 0.14, d: 0.06, x: -0.14, y: 0.93, z: 0.1 },
  ]);
}

function createObsidianSpireMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uSkyColor: { value: new THREE.Color(0x050817) },
      uFogColor: { value: new THREE.Color(0x080c20) },
      uFogDensity: { value: 0.0038 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vViewPos;
      varying vec3 vWorldNormal;
      varying vec3 vLocalPos;
      varying float vDepthZ;

      void main() {
        vLocalPos = position;
        vec4 worldPos = vec4(position, 1.0);
        #ifdef USE_INSTANCING
          worldPos = instanceMatrix * worldPos;
        #endif
        vec4 mvPos = modelViewMatrix * worldPos;
        vViewPos = -mvPos.xyz;
        vDepthZ = mvPos.z;

        mat3 nMat = mat3(modelViewMatrix);
        #ifdef USE_INSTANCING
          nMat = nMat * mat3(instanceMatrix);
        #endif
        vWorldNormal = normalize(nMat * normal);

        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uSkyColor;
      uniform vec3 uFogColor;
      uniform float uFogDensity;

      varying vec3 vViewPos;
      varying vec3 vWorldNormal;
      varying vec3 vLocalPos;
      varying float vDepthZ;

      void main() {
        vec3 N = normalize(vWorldNormal);
        vec3 V = normalize(vViewPos);

        // Deep dark obsidian base with subtle cool indigo zenith gradient
        float heightGrad = clamp(vLocalPos.y, 0.0, 1.0);
        vec3 obsidianBase = mix(vec3(0.008, 0.011, 0.026), vec3(0.016, 0.024, 0.054), heightGrad);

        // Crisp subtle facet & Fresnel rim so obsidian silhouettes read cleanly against the starfield
        vec3 keyDir = normalize(vec3(0.25, 0.72, 0.64));
        float ndl = max(dot(N, keyDir), 0.0);
        float rim = pow(1.0 - clamp(abs(dot(N, V)), 0.0, 1.0), 2.8);

        // Faint procedural architectural micro-ribs & horizontal tier seams
        float vRibs = smoothstep(0.80, 0.96, abs(sin(vLocalPos.x * 26.0 + vLocalPos.z * 26.0)));
        float hSeams = smoothstep(0.92, 0.98, abs(sin(vLocalPos.y * 52.0)));
        float panelDetail = (vRibs * 0.45 + hSeams * 0.55) * (1.0 - smoothstep(0.92, 1.0, heightGrad));

        vec3 col = obsidianBase;
        col += vec3(0.015, 0.028, 0.062) * ndl;
        col += vec3(0.024, 0.068, 0.135) * rim * (0.4 + 0.6 * heightGrad);
        col += vec3(0.010, 0.024, 0.048) * panelDetail;

        // Subtle atmospheric haze blending toward deep midnight indigo
        float dist = length(vViewPos);
        float fogFactor = 1.0 - exp(-pow(dist * uFogDensity, 2.0));
        col = mix(col, uFogColor, clamp(fogFactor * 0.56, 0.0, 0.62));

        // Seamless far-horizon fade into sky color so recycling at Z_FAR never pops
        float horizonFade = smoothstep(-242.0, -195.0, vDepthZ);
        col = mix(uSkyColor, col, horizonFade);

        gl_FragColor = vec4(col, 1.0);
      }
    `,
    depthWrite: true,
    depthTest: true,
    fog: false,
  });
}

function createBeaconStripMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uSurge: { value: 0 },
    },
    vertexShader: /* glsl */ `
      attribute vec4 aBeaconData;
      // aBeaconData: x = hueMix (0=cyan, 1=magenta), y = phase, z = pulseSpeed, w = brightness

      varying vec2 vUv;
      varying vec4 vBeaconData;
      varying float vDepthZ;
      varying float vDist;

      void main() {
        vUv = uv;
        vBeaconData = aBeaconData;
        vec4 worldPos = vec4(position, 1.0);
        #ifdef USE_INSTANCING
          worldPos = instanceMatrix * worldPos;
        #endif
        vec4 mvPos = modelViewMatrix * worldPos;
        vDepthZ = mvPos.z;
        vDist = length(mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uSurge;

      varying vec2 vUv;
      varying vec4 vBeaconData;
      varying float vDepthZ;
      varying float vDist;

      void main() {
        float hueMix = vBeaconData.x;
        float phase = vBeaconData.y;
        float pulseSpeed = vBeaconData.z;
        float baseBright = vBeaconData.w;

        vec3 cyanCol = vec3(0.05, 0.90, 1.0);
        vec3 magentaCol = vec3(1.0, 0.16, 0.64);
        vec3 col = mix(cyanCol, magentaCol, hueMix);

        // Crisp core + gentle edge feathering so thin strips stay readable at 100-220m
        float edgeX = smoothstep(0.0, 0.18, vUv.x) * (1.0 - smoothstep(0.82, 1.0, vUv.x));
        float edgeY = smoothstep(0.0, 0.03, vUv.y) * (1.0 - smoothstep(0.97, 1.0, vUv.y));

        // Segmented vertical data-pulse stream with travelling light packets
        float segMask = 0.62 + 0.38 * smoothstep(0.14, 0.36, fract(vUv.y * 12.0));
        float wave1 = 0.5 + 0.5 * sin(vUv.y * 8.5 - uTime * pulseSpeed + phase);
        float packet = pow(0.5 + 0.5 * sin(vUv.y * 4.0 - uTime * (pulseSpeed * 1.45) + phase * 1.7), 5.0);
        float breath = 0.86 + 0.14 * sin(uTime * 1.6 + phase);

        // Faint but legible radiance (kept below foreground neon bloom so combat stays crisp)
        float intensity = baseBright * breath * (0.48 * segMask + 0.28 * wave1 + 0.44 * packet + uSurge * 0.24);

        // Smooth far horizon fade and near camera fade
        float farFade = smoothstep(-242.0, -184.0, vDepthZ);
        float nearFade = 1.0 - smoothstep(-18.0, -4.0, vDepthZ);
        float distAtten = 1.0 / (1.0 + vDist * 0.0022);

        float alpha = clamp(edgeX * edgeY * farFade * nearFade * distAtten * intensity, 0.0, 0.82);
        if (alpha < 0.01) discard;

        // Cap linear RGB gently under UnrealBloomPass threshold (0.85) so strips stay crisp
        vec3 finalRgb = min(col * intensity * distAtten, vec3(0.82));
        gl_FragColor = vec4(finalRgb, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    fog: false,
  });
}

/**
 * Distant parallax megastructure skyline flanking the curved Vector Breach trench.
 * Uses 3 InstancedMeshes (2 stepped obsidian tower archetypes + 1 animated data-pulse beacon strip pass)
 * for high visual density at minimal draw-call overhead.
 */
export class MegastructureSkyline {
  readonly group = new THREE.Group();

  private readonly towers: TowerInstance[] = [];
  private readonly beacons: BeaconAttachment[] = [];

  private readonly spireMeshA: THREE.InstancedMesh;
  private readonly spireMeshB: THREE.InstancedMesh;
  private readonly beaconMesh: THREE.InstancedMesh;

  private readonly spireMat: THREE.ShaderMaterial;
  private readonly beaconMat: THREE.ShaderMaterial;

  // Pre-allocated curve centerline samples (zero per-frame GC)
  private readonly knotX = new Float32Array(CURVE_KNOTS);
  private readonly knotY = new Float32Array(CURVE_KNOTS);
  private readonly scratchFrame = createCurveFrame();
  private readonly dummy = new THREE.Object3D();

  constructor(deviceType = 'desktop') {
    const rand = createSeededRandom(0x56424d47); // "VBMG" deterministic skyline seed
    const isMobileLike = deviceType === 'mobile' || deviceType === 'ar';

    const countA: number[] = [];
    const countB: number[] = [];

    const addTowerBand = (
      perSide: number,
      layer: 0 | 1,
      parallax: number,
      minLat: number,
      maxLat: number,
      minW: number,
      maxW: number,
      minH: number,
      maxH: number,
      minBaseY: number,
      maxBaseY: number
    ) => {
      for (const side of [-1, 1] as const) {
        for (let i = 0; i < perSide; i++) {
          const archetype: 0 | 1 = (i + (side > 0 ? 1 : 0)) % 2 === 0 ? 0 : 1;
          const instanceIndex = archetype === 0 ? countA.length : countB.length;
          if (archetype === 0) countA.push(this.towers.length);
          else countB.push(this.towers.length);

          // Even longitudinal distribution with gentle jitter so no awkward gaps appear
          const frac = (i + (side > 0 ? 0.5 : 0.0) + (rand() - 0.5) * 0.55) / perSide;
          const z = Z_FAR + (((frac % 1) + 1) % 1) * Z_SPAN;

          const lateralOffset = minLat + rand() * (maxLat - minLat);
          const width = minW + rand() * (maxW - minW);
          const depth = width * (0.78 + rand() * 0.42);
          const height = minH + rand() * (maxH - minH);
          const baseY = minBaseY + rand() * (maxBaseY - minBaseY);
          const rotY = (rand() - 0.5) * 0.22;

          const towerIdx = this.towers.length;
          this.towers.push({
            archetype,
            instanceIndex,
            side,
            layer,
            parallax,
            z,
            lateralOffset,
            baseY,
            width,
            height,
            depth,
            rotY,
            active: true,
            inPool: false,
            movementEnabled: true,
            sfxEnabled: true,
            sfxOwnerId: `env_megastructure_${deviceType}_${towerIdx}`,
          });

          // Attach 2-4 faint cyan/magenta beacon strips per spire
          const primaryMagenta = rand() < 0.44 ? 1.0 : 0.0;
          const secondaryMagenta = primaryMagenta > 0.5 ? 0.0 : 1.0;
          const layerBright = layer === 0 ? 1.05 : 0.78;
          const stripW = layer === 0 ? 0.78 + rand() * 0.34 : 1.35 + rand() * 0.65;

          // 1. Primary vertical data-pulse strip on the inward-facing obsidian facade
          const vHeight1 = height * (0.52 + rand() * 0.32);
          this.beacons.push({
            towerIndex: towerIdx,
            localX: -side * 0.52,
            localY: 0.46 + (rand() - 0.5) * 0.08,
            localZ: (rand() - 0.5) * 0.24,
            scaleX: stripW,
            scaleY: vHeight1,
            scaleZ: 1,
            rotY: Math.PI / 2,
            hueMix: primaryMagenta,
            phase: rand() * Math.PI * 2,
            pulseSpeed: 1.4 + rand() * 1.8,
            brightness: layerBright * (0.85 + rand() * 0.25),
            kind: 0,
          });

          // 2. Front-facing vertical data strip (faces player looking down -Z)
          if (rand() < 0.88) {
            const vHeight2 = height * (0.42 + rand() * 0.36);
            this.beacons.push({
              towerIndex: towerIdx,
              localX: -side * (0.12 + rand() * 0.22),
              localY: 0.52 + (rand() - 0.5) * 0.1,
              localZ: 0.52,
              scaleX: stripW * 0.95,
              scaleY: vHeight2,
              scaleZ: 1,
              rotY: 0,
              hueMix: rand() < 0.6 ? primaryMagenta : secondaryMagenta,
              phase: rand() * Math.PI * 2,
              pulseSpeed: 1.2 + rand() * 1.9,
              brightness: layerBright * (0.82 + rand() * 0.25),
              kind: 0,
            });
          }

          // 3. Horizontal tier collar accent on upper stepped shoulder (front + side)
          if (rand() < 0.72) {
            const tierY = archetype === 0 ? 0.78 : 0.37;
            this.beacons.push({
              towerIndex: towerIdx,
              localX: 0.0,
              localY: tierY,
              localZ: archetype === 0 ? 0.40 : 0.48,
              scaleX: width * (archetype === 0 ? 0.74 : 0.96),
              scaleY: layer === 0 ? 0.62 : 1.05,
              scaleZ: 1,
              rotY: 0,
              hueMix: secondaryMagenta,
              phase: rand() * Math.PI * 2,
              pulseSpeed: 0.9 + rand() * 1.2,
              brightness: layerBright * 0.85,
              kind: 1,
            });
          }

          // 4. Rooftop pinnacle aviation / data-spire beacon tip
          if (rand() < 0.82) {
            this.beacons.push({
              towerIndex: towerIdx,
              localX: archetype === 1 ? 0.12 : 0.0,
              localY: 1.02,
              localZ: 0.0,
              scaleX: layer === 0 ? 0.85 : 1.45,
              scaleY: layer === 0 ? 5.2 : 8.5,
              scaleZ: 1,
              rotY: 0,
              hueMix: primaryMagenta,
              phase: rand() * Math.PI * 2,
              pulseSpeed: 2.2 + rand() * 1.8,
              brightness: layerBright * 0.95,
              kind: 2,
            });
          }
        }
      }
    };

    // Band 0: Mid-distance obsidian data spires flanking the trench (0.40x parallax)
    // Strictly outside |x - cx| >= 27m so they never touch walls (±10m) or floating monoliths (±14.5m)
    addTowerBand(isMobileLike ? 10 : 20, 0, 0.4, 27, 56, 7.5, 15.5, 58, 112, -46, -28);

    // Band 1: Far-horizon colossal megacity arcologies (0.18x parallax)
    addTowerBand(isMobileLike ? 8 : 16, 1, 0.18, 62, 126, 16.0, 32.0, 108, 182, -74, -48);

    const geoA = createSteppedSpireGeometry();
    const geoB = createTwinFinArcologyGeometry();
    this.spireMat = createObsidianSpireMaterial();

    this.spireMeshA = new THREE.InstancedMesh(geoA, this.spireMat, countA.length);
    this.spireMeshA.frustumCulled = false;
    this.spireMeshB = new THREE.InstancedMesh(geoB, this.spireMat, countB.length);
    this.spireMeshB.frustumCulled = false;

    this.group.add(this.spireMeshA, this.spireMeshB);

    // Instanced beacon strips (1x1 plane scaled per strip)
    const beaconGeo = new THREE.PlaneGeometry(1, 1);
    const beaconData = new Float32Array(this.beacons.length * 4);
    for (let i = 0; i < this.beacons.length; i++) {
      const b = this.beacons[i];
      beaconData[i * 4] = b.hueMix;
      beaconData[i * 4 + 1] = b.phase;
      beaconData[i * 4 + 2] = b.pulseSpeed;
      beaconData[i * 4 + 3] = b.brightness;
    }
    beaconGeo.setAttribute('aBeaconData', new THREE.InstancedBufferAttribute(beaconData, 4));

    this.beaconMat = createBeaconStripMaterial();
    this.beaconMesh = new THREE.InstancedMesh(beaconGeo, this.beaconMat, this.beacons.length);
    this.beaconMesh.frustumCulled = false;
    this.group.add(this.beaconMesh);
  }

  private sampleCurveCenterline(travelS: number, curve: TrenchCurve): void {
    const step = CURVE_MAX_DIST / (CURVE_KNOTS - 1);
    for (let i = 0; i < CURVE_KNOTS; i++) {
      curve.evalViewFrame(travelS, i * step, this.scratchFrame);
      this.knotX[i] = this.scratchFrame.pos.x;
      this.knotY[i] = this.scratchFrame.pos.y;
    }
  }

  private evalCenterX(distAhead: number): number {
    const clamped = THREE.MathUtils.clamp(distAhead, 0, CURVE_MAX_DIST);
    const f = (clamped / CURVE_MAX_DIST) * (CURVE_KNOTS - 1);
    const idx = Math.min(Math.floor(f), CURVE_KNOTS - 2);
    const t = f - idx;
    return this.knotX[idx] + (this.knotX[idx + 1] - this.knotX[idx]) * t;
  }

  private evalCenterY(distAhead: number): number {
    const clamped = THREE.MathUtils.clamp(distAhead, 0, CURVE_MAX_DIST);
    const f = (clamped / CURVE_MAX_DIST) * (CURVE_KNOTS - 1);
    const idx = Math.min(Math.floor(f), CURVE_KNOTS - 2);
    const t = f - idx;
    return this.knotY[idx] + (this.knotY[idx + 1] - this.knotY[idx]) * t;
  }

  /**
   * Advances parallax depth recycling, culls out-of-FOV towers/beacons into the parked state (y = -10000),
   * toggles their EnvironmentPool active/SFX state, and updates all instanced matrices.
   */
  update(
    dt: number,
    elapsed: number,
    travelS: number,
    trenchSpeed: number,
    surgeIntensity: number,
    curve: TrenchCurve,
    frustum?: THREE.Frustum | null,
    envPool?: EnvironmentPoolLike | null
  ): void {
    this.beaconMat.uniforms.uTime.value = elapsed;
    this.beaconMat.uniforms.uSurge.value = surgeIntensity;

    // 1. Sample 17 knots of the curved trench centerline in view space
    this.sampleCurveCenterline(travelS, curve);

    // 2. Advance each spire at its parallax speed, check player FOV, and park out-of-FOV towers at y = -10000
    for (let i = 0; i < this.towers.length; i++) {
      const t = this.towers[i];
      if (dt > 0) {
        t.z += dt * trenchSpeed * t.parallax;
        if (t.z > Z_NEAR) {
          t.z -= Z_SPAN;
        }
      }

      const distAhead = Math.max(0, -t.z);
      const cx = this.evalCenterX(distAhead);
      const cy = this.evalCenterY(distAhead);
      const worldX = cx + t.side * t.lateralOffset;
      const worldY = cy + t.baseY + t.height * 0.5;
      const boundRadius = Math.max(t.width, t.height * 0.65, t.depth);

      const inFov = envPool?.syncInstancedEnvState
        ? envPool.syncInstancedEnvState(t, worldX, worldY, t.z, boundRadius, frustum, 260)
        : t.z < 18 && t.z > -255;

      if (!inFov) {
        this.dummy.position.set(0, -10000, 0);
        this.dummy.rotation.set(0, 0, 0);
        this.dummy.scale.set(0, 0, 0);
      } else {
        this.dummy.position.set(worldX, cy + t.baseY, t.z);
        this.dummy.rotation.set(0, t.rotY, 0);
        this.dummy.scale.set(t.width, t.height, t.depth);
      }
      this.dummy.updateMatrix();

      if (t.archetype === 0) {
        this.spireMeshA.setMatrixAt(t.instanceIndex, this.dummy.matrix);
      } else {
        this.spireMeshB.setMatrixAt(t.instanceIndex, this.dummy.matrix);
      }
    }

    // 3. Place each beacon strip locked to its parent tower facade (park at y = -10000 if parent tower is out of FOV)
    for (let i = 0; i < this.beacons.length; i++) {
      const b = this.beacons[i];
      const t = this.towers[b.towerIndex];
      if (!t.active || t.inPool) {
        this.dummy.position.set(0, -10000, 0);
        this.dummy.rotation.set(0, 0, 0);
        this.dummy.scale.set(0, 0, 0);
        this.dummy.updateMatrix();
        this.beaconMesh.setMatrixAt(i, this.dummy.matrix);
        continue;
      }

      const distAhead = Math.max(0, -t.z);
      const cx = this.evalCenterX(distAhead);
      const cy = this.evalCenterY(distAhead);

      const cosR = Math.cos(t.rotY);
      const sinR = Math.sin(t.rotY);
      const ox = b.localX * t.width;
      const oz = b.localZ * t.depth;
      const rx = ox * cosR + oz * sinR;
      const rz = -ox * sinR + oz * cosR;

      this.dummy.position.set(
        cx + t.side * t.lateralOffset + rx,
        cy + t.baseY + b.localY * t.height,
        t.z + rz
      );
      this.dummy.rotation.set(0, t.rotY + b.rotY, 0);
      this.dummy.scale.set(b.scaleX, b.scaleY, b.scaleZ);
      this.dummy.updateMatrix();

      this.beaconMesh.setMatrixAt(i, this.dummy.matrix);
    }

    this.spireMeshA.instanceMatrix.needsUpdate = true;
    this.spireMeshB.instanceMatrix.needsUpdate = true;
    this.beaconMesh.instanceMatrix.needsUpdate = true;
  }
}
