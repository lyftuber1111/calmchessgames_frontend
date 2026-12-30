import * as THREE from 'three';
import { GameAssets } from './assets';
import { TrenchCurve } from './trenchCurve';

export const TRENCH_HALF_W = 8.2;
export const TRENCH_HALF_H = 5.4;
export const SEG_LEN = 24;
export const SEG_SLICES = 10;

export type SegmentType =
  | 'hex_vault'
  | 'open_canyon'
  | 'split_bridge'
  | 'cyber_ribs'
  | 'monolith_pillars'
  | 'data_trench'
  | 'neon_spire_canyon'
  | 'core_reactor_conduit'
  | 'shattered_void_bridge';

export const ALL_SEGMENT_TYPES: SegmentType[] = [
  'hex_vault',
  'open_canyon',
  'split_bridge',
  'cyber_ribs',
  'monolith_pillars',
  'data_trench',
  'neon_spire_canyon',
  'core_reactor_conduit',
  'shattered_void_bridge',
];

export type VisualSectorId = 1 | 2 | 3 | 4;

export const SECTOR_META: Record<VisualSectorId, { name: string; primaryType: SegmentType; secondaryType: SegmentType }> = {
  1: { name: 'DATA TRENCH', primaryType: 'data_trench', secondaryType: 'open_canyon' },
  2: { name: 'NEON SPIRE CANYON', primaryType: 'neon_spire_canyon', secondaryType: 'monolith_pillars' },
  3: { name: 'CORE REACTOR CONDUIT', primaryType: 'core_reactor_conduit', secondaryType: 'hex_vault' },
  4: { name: 'SHATTERED VOID BRIDGE', primaryType: 'shattered_void_bridge', secondaryType: 'split_bridge' },
};

export interface EmpWaveUniforms {
  uEmpWaveDist: { value: number };
  uEmpWaveStrength: { value: number };
  uEmpWaveWidth: { value: number };
  uEmpTime: { value: number };
  uBeatPulse: { value: number };
}

export interface SharedTrenchMaterials {
  floorMat: THREE.MeshStandardMaterial;
  wallMat: THREE.MeshStandardMaterial;
  wallDoubleMat: THREE.MeshStandardMaterial;
  darkArmorMat: THREE.MeshStandardMaterial;
  monolithMat: THREE.MeshStandardMaterial;
  cyanNeonMat: THREE.MeshStandardMaterial;
  magentaNeonMat: THREE.MeshStandardMaterial;
  amberNeonMat: THREE.MeshStandardMaterial;
  empUniforms: EmpWaveUniforms;
  mobileFastMode: boolean;
}

function injectEmpTunnelShader(
  mat: THREE.MeshStandardMaterial,
  empUniforms: EmpWaveUniforms,
  mode: 'surface' | 'floor' | 'neon',
  cacheKey: string
): void {
  mat.customProgramCacheKey = () => cacheKey;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uEmpWaveDist = empUniforms.uEmpWaveDist;
    shader.uniforms.uEmpWaveStrength = empUniforms.uEmpWaveStrength;
    shader.uniforms.uEmpWaveWidth = empUniforms.uEmpWaveWidth;
    shader.uniforms.uEmpTime = empUniforms.uEmpTime;
    shader.uniforms.uBeatPulse = empUniforms.uBeatPulse;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
varying vec3 vEmpWorldPos;
varying vec2 vEmpUv;`
      )
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
vEmpUv = uv;
vEmpWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`
      );

    // For floor: modulate roughness/metalness so matte dark carbon panels contrast sharply with
    // wet glossy glass & chrome circuit channels that catch overhead cyan/magenta highlights
    if (mode === 'floor') {
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <roughnessmap_fragment>',
          `#include <roughnessmap_fragment>
  vec2 fGrid1 = abs(fract(vEmpUv * 2.0) - 0.5);
  float fChannelMain = 1.0 - smoothstep(0.022, 0.068, min(fGrid1.x, fGrid1.y));
  vec2 fGrid2 = abs(fract(vEmpUv * 6.0 + 0.25) - 0.5);
  float fChannelFine = (1.0 - smoothstep(0.015, 0.048, min(fGrid2.x, fGrid2.y))) * 0.65;
  float fGlossMask = clamp(fChannelMain + fChannelFine, 0.0, 1.0);
  // Matte dark carbon tiles (0.76 roughness) vs glossy wet glass/chrome channels (0.07 roughness)
  roughnessFactor = mix(0.76, 0.07, fGlossMask);`
        )
        .replace(
          '#include <metalnessmap_fragment>',
          `#include <metalnessmap_fragment>
  vec2 mGrid = abs(fract(vEmpUv * 2.0) - 0.5);
  float mChannel = 1.0 - smoothstep(0.022, 0.068, min(mGrid.x, mGrid.y));
  metalnessFactor = mix(0.28, 0.94, mChannel);`
        );
    }

    const floorSpecularGlow =
      mode === 'floor'
        ? `
  // Subtle wet-channel neon shimmer + audio-reactive floor circuit grid pulse
  vec2 fc1 = abs(fract(vEmpUv * 2.0) - 0.5);
  float fTrace = 1.0 - smoothstep(0.014, 0.046, min(fc1.x, fc1.y));
  float ribRefl = pow(0.5 + 0.5 * sin(vEmpWorldPos.z * 0.65 - uEmpTime * 2.2), 4.0);
  vec3 reflTint = mix(vec3(0.0, 0.72, 1.0), vec3(1.0, 0.14, 0.58), ribRefl * 0.55);
  totalEmissiveRadiance += reflTint * fTrace * (0.14 + uBeatPulse * 0.52 + ribRefl * 0.18);`
        : mode === 'neon'
          ? `
  totalEmissiveRadiance *= (1.0 + uBeatPulse * 0.55);`
          : '';

    const fragLogic =
      mode === 'surface' || mode === 'floor'
        ? `${floorSpecularGlow}
  if (uEmpWaveStrength > 0.001) {
    float empD = mix(max(0.0, -vEmpWorldPos.z), length(vEmpWorldPos), 0.22);
    float empDelta = empD - uEmpWaveDist;
    float frontBand = exp(-pow(empDelta / max(1.0, uEmpWaveWidth), 2.0));
    float trailBand = smoothstep(2.5, -5.0, empDelta) * smoothstep(-32.0, -4.0, empDelta) * 0.52;
    float empPulse = (frontBand + trailBand) * uEmpWaveStrength;

    vec2 cg1 = abs(fract(vEmpUv * 2.0) - 0.5);
    float circuitMain = 1.0 - smoothstep(0.012, 0.045, min(cg1.x, cg1.y));
    vec2 cg2 = abs(fract(vEmpUv * 6.0 + 0.25) - 0.5);
    float circuitFine = (1.0 - smoothstep(0.008, 0.032, min(cg2.x, cg2.y))) * 0.52;
    float ribScan = pow(0.5 + 0.5 * sin(empD * 2.4 - uEmpTime * 16.0), 6.0);
    float traceMask = clamp(circuitMain * 1.25 + circuitFine + ribScan * 0.42 + 0.08, 0.0, 1.55);

    vec3 empCol = mix(vec3(0.0, 0.82, 1.0), vec3(0.38, 0.98, 1.0), frontBand * 0.55);
    totalEmissiveRadiance += empCol * empPulse * traceMask * 1.35;
  }`
        : `${floorSpecularGlow}
  if (uEmpWaveStrength > 0.001) {
    float empD = mix(max(0.0, -vEmpWorldPos.z), length(vEmpWorldPos), 0.22);
    float empDelta = empD - uEmpWaveDist;
    float frontBand = exp(-pow(empDelta / max(1.0, uEmpWaveWidth * 1.15), 2.0));
    float trailBand = smoothstep(3.0, -6.0, empDelta) * smoothstep(-34.0, -4.0, empDelta) * 0.42;
    vec3 neonSurge = mix(vec3(0.0, 0.92, 1.0), vec3(0.55, 1.0, 1.0), frontBand * 0.6);
    totalEmissiveRadiance += neonSurge * (frontBand * 2.1 + trailBand * 0.85) * uEmpWaveStrength;
  }`;

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
uniform float uEmpWaveDist;
uniform float uEmpWaveStrength;
uniform float uEmpWaveWidth;
uniform float uEmpTime;
uniform float uBeatPulse;
varying vec3 vEmpWorldPos;
varying vec2 vEmpUv;`
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
${fragLogic}`
      );
  };
}

export function createSharedTrenchMaterials(
  assets: GameAssets,
  mobileFastMode = false
): SharedTrenchMaterials {
  const empUniforms: EmpWaveUniforms = {
    uEmpWaveDist: { value: -100 },
    uEmpWaveStrength: { value: 0 },
    uEmpWaveWidth: { value: 9.5 },
    uEmpTime: { value: 0 },
    uBeatPulse: { value: 0 },
  };

  // On mobile/AR use lightweight MeshStandardMaterial (no clearcoat multi-lobe PBR pass!)
  const floorMat: THREE.MeshStandardMaterial = mobileFastMode
    ? new THREE.MeshStandardMaterial({
        map: assets.trenchFloorMap,
        metalness: 0.52,
        roughness: 0.34,
        color: new THREE.Color(0x6d8eb8),
        emissive: new THREE.Color(0x0c1d3d),
        emissiveIntensity: 0.42,
      })
    : new THREE.MeshPhysicalMaterial({
        map: assets.trenchFloorMap,
        normalMap: assets.trenchFloorNormal,
        roughnessMap: assets.trenchFloorRoughness,
        metalness: 0.62,
        roughness: 0.36,
        clearcoat: 0.92,
        clearcoatRoughness: 0.08,
        reflectivity: 0.95,
        color: new THREE.Color(0x6d8eb8),
        emissive: new THREE.Color(0x0a1832),
        emissiveIntensity: 0.34,
      });

  const wallMat = new THREE.MeshStandardMaterial({
    map: assets.trenchWallMap,
    normalMap: mobileFastMode ? null : assets.trenchWallNormal,
    roughnessMap: mobileFastMode ? null : assets.trenchWallRoughness,
    metalness: 0.48,
    roughness: 0.42,
    color: new THREE.Color(0xa8c4e8),
    emissive: new THREE.Color(0x16264a),
    emissiveIntensity: 0.45,
  });

  const wallDoubleMat = new THREE.MeshStandardMaterial({
    map: assets.trenchWallMap,
    normalMap: mobileFastMode ? null : assets.trenchWallNormal,
    roughnessMap: mobileFastMode ? null : assets.trenchWallRoughness,
    metalness: 0.48,
    roughness: 0.42,
    color: new THREE.Color(0x9db9de),
    emissive: new THREE.Color(0x18284d),
    emissiveIntensity: 0.42,
    side: THREE.DoubleSide,
  });

  const darkArmorMat = new THREE.MeshStandardMaterial({
    map: assets.hullMetalMap,
    normalMap: mobileFastMode ? null : assets.hullMetalNormal,
    roughnessMap: mobileFastMode ? null : assets.hullMetalRoughness,
    color: new THREE.Color(0x526894),
    metalness: 0.45,
    roughness: 0.36,
    emissive: new THREE.Color(0x1c2c52),
    emissiveIntensity: 0.55,
  });

  const monolithMat = new THREE.MeshStandardMaterial({
    map: assets.hullMetalMap,
    normalMap: mobileFastMode ? null : assets.hullMetalNormal,
    roughnessMap: mobileFastMode ? null : assets.hullMetalRoughness,
    color: new THREE.Color(0x3f527c),
    metalness: 0.48,
    roughness: 0.34,
    emissive: new THREE.Color(0x1d2754),
    emissiveIntensity: 0.65,
  });

  const cyanNeonMat = new THREE.MeshStandardMaterial({
    color: 0x00e8ff,
    emissive: 0x00e8ff,
    emissiveIntensity: 1.35,
    roughness: 0.18,
    metalness: 0.1,
    side: THREE.DoubleSide,
  });

  const magentaNeonMat = new THREE.MeshStandardMaterial({
    color: 0xff2292,
    emissive: 0xff2292,
    emissiveIntensity: 1.4,
    roughness: 0.18,
    metalness: 0.1,
    side: THREE.DoubleSide,
  });

  const amberNeonMat = new THREE.MeshStandardMaterial({
    color: 0xffb703,
    emissive: 0xff9f1c,
    emissiveIntensity: 1.35,
    roughness: 0.2,
    metalness: 0.1,
    side: THREE.DoubleSide,
  });

  injectEmpTunnelShader(floorMat, empUniforms, 'floor', 'trench-emp-surface-floor');
  injectEmpTunnelShader(wallMat, empUniforms, 'surface', 'trench-emp-surface-wall');
  injectEmpTunnelShader(wallDoubleMat, empUniforms, 'surface', 'trench-emp-surface-wall2');
  injectEmpTunnelShader(darkArmorMat, empUniforms, 'surface', 'trench-emp-surface-armor');
  injectEmpTunnelShader(monolithMat, empUniforms, 'surface', 'trench-emp-surface-monolith');
  injectEmpTunnelShader(cyanNeonMat, empUniforms, 'neon', 'trench-emp-neon-cyan');
  injectEmpTunnelShader(magentaNeonMat, empUniforms, 'neon', 'trench-emp-neon-magenta');
  injectEmpTunnelShader(amberNeonMat, empUniforms, 'neon', 'trench-emp-neon-amber');

  return {
    floorMat,
    wallMat,
    wallDoubleMat,
    darkArmorMat,
    monolithMat,
    cyanNeonMat,
    magentaNeonMat,
    amberNeonMat,
    empUniforms,
    mobileFastMode,
  };
}

interface LoftedMeshEntry {
  mesh: THREE.Mesh;
  geo: THREE.BufferGeometry;
  profilePts: [number, number][]; // [lx, ly]
  slices: number;
}

interface AnchoredProp {
  obj: THREE.Object3D;
  u: number; // 0..1 along segment length
  lx: number;
  ly: number;
  baseQuat: THREE.Quaternion;
  // Optional zero-g levitation (for floating monolith pillars)
  floatAmp: number;
  floatSpeed: number;
  floatPhase: number;
  rotZSpeed?: number;
  waterfall?: boolean;
  placedBasePos: THREE.Vector3;
  placedUp: THREE.Vector3;
}

interface SliceSample {
  relPos: THREE.Vector3;
  right: THREE.Vector3;
  up: THREE.Vector3;
  forward: THREE.Vector3;
}

const IDENTITY_QUAT = new THREE.Quaternion();

/**
 * A reusable, curve-deformable modular trench segment.
 * Built once and pooled; calling `placeOnCurve` updates its lofted vertices and
 * anchored architectural props in place with zero per-frame allocations.
 */
export class ModularTrenchSegment {
  readonly type: SegmentType;
  readonly group = new THREE.Group();
  sStart = 0;
  sEnd = SEG_LEN;

  private readonly lofted: LoftedMeshEntry[] = [];
  private readonly props: AnchoredProp[] = [];
  private readonly floatingProps: AnchoredProp[] = [];

  // Reusable scratch buffers for zero-GC curve placement
  private readonly sliceSamples: SliceSample[] = [];
  private readonly originPos = new THREE.Vector3();
  private readonly tmpPos = new THREE.Vector3();
  private readonly tmpRight = new THREE.Vector3();
  private readonly tmpUp = new THREE.Vector3();
  private readonly tmpFwd = new THREE.Vector3();
  private readonly tmpQuat = new THREE.Quaternion();

  private readonly mobileFastMode: boolean;

  constructor(type: SegmentType, mats: SharedTrenchMaterials) {
    this.type = type;
    this.mobileFastMode = Boolean(mats.mobileFastMode);
    for (let i = 0; i <= SEG_SLICES; i++) {
      this.sliceSamples.push({
        relPos: new THREE.Vector3(),
        right: new THREE.Vector3(1, 0, 0),
        up: new THREE.Vector3(0, 1, 0),
        forward: new THREE.Vector3(0, 0, -1),
      });
    }

    // Every segment starts with a universal docking collar at u=0 for seamless stitching
    this.addUniversalTransitionCollar(mats);

    // Build segment-specific geometry
    switch (type) {
      case 'hex_vault':
        this.buildHexVault(mats);
        break;
      case 'open_canyon':
        this.buildOpenCanyon(mats);
        break;
      case 'split_bridge':
        this.buildSplitBridge(mats);
        break;
      case 'cyber_ribs':
        this.buildCyberRibs(mats);
        break;
      case 'monolith_pillars':
        this.buildMonolithPillars(mats);
        break;
      case 'data_trench':
        this.buildDataTrench(mats);
        break;
      case 'neon_spire_canyon':
        this.buildNeonSpireCanyon(mats);
        break;
      case 'core_reactor_conduit':
        this.buildCoreReactorConduit(mats);
        break;
      case 'shattered_void_bridge':
        this.buildShatteredVoidBridge(mats);
        break;
    }
  }

  /**
   * Adds a lofted curved surface along the segment length from a 2D cross-section polyline.
   * Winding `(a, d, b), (d, c, b)` faces inward for CCW cross-section profiles
   * (floor L->R, right wall B->T, ceiling R->L, left wall T->B).
   */
  private addLoft(
    profilePts: [number, number][],
    material: THREE.Material,
    uTileMeters = 6.0,
    vTileMeters = 6.0,
    receiveShadow = true
  ): void {
    const slices = SEG_SLICES;
    const nPts = profilePts.length;
    const vertCount = (slices + 1) * nPts;
    const positions = new Float32Array(vertCount * 3);
    const uvs = new Float32Array(vertCount * 2);

    // Compute cumulative arc-length along profile for distortion-free V/U mapping
    const cumProfile: number[] = [0];
    for (let j = 1; j < nPts; j++) {
      const dx = profilePts[j][0] - profilePts[j - 1][0];
      const dy = profilePts[j][1] - profilePts[j - 1][1];
      cumProfile.push(cumProfile[j - 1] + Math.hypot(dx, dy));
    }

    for (let i = 0; i <= slices; i++) {
      const uFrac = i / slices;
      const longitudinalMeters = uFrac * SEG_LEN;
      for (let j = 0; j < nPts; j++) {
        const idx = i * nPts + j;
        uvs[idx * 2] = cumProfile[j] / uTileMeters;
        uvs[idx * 2 + 1] = longitudinalMeters / vTileMeters;
      }
    }

    const indices: number[] = [];
    for (let i = 0; i < slices; i++) {
      for (let j = 0; j < nPts - 1; j++) {
        const a = i * nPts + j;
        const b = (i + 1) * nPts + j;
        const c = (i + 1) * nPts + (j + 1);
        const d = i * nPts + (j + 1);
        indices.push(a, d, b, d, c, b);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    geo.setIndex(indices);

    const mesh = new THREE.Mesh(geo, material);
    mesh.receiveShadow = receiveShadow && !this.mobileFastMode;
    mesh.frustumCulled = false;
    this.group.add(mesh);

    this.lofted.push({ mesh, geo, profilePts, slices });
  }

  /**
   * Adds a continuous neon ribbon strip along the curve at (lx, ly) with half-width hw and half-height hh.
   */
  private addNeonRail(
    lx: number,
    ly: number,
    hw: number,
    hh: number,
    material: THREE.Material
  ): void {
    const profile: [number, number][] =
      hw >= hh
        ? [
            [lx - hw, ly],
            [lx + hw, ly],
          ]
        : [
            [lx, ly - hh],
            [lx, ly + hh],
          ];
    this.addLoft(profile, material, 2.0, 2.0, false);
  }

  private addAnchoredProp(
    obj: THREE.Object3D,
    u: number,
    lx: number,
    ly: number,
    baseQuat: THREE.Quaternion = IDENTITY_QUAT,
    floatAmp = 0,
    floatSpeed = 0,
    floatPhase = 0,
    rotZSpeed = 0,
    waterfall = false
  ): void {
    obj.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        child.frustumCulled = false;
      }
    });
    this.group.add(obj);
    const entry: AnchoredProp = {
      obj,
      u,
      lx,
      ly,
      baseQuat: baseQuat.clone(),
      floatAmp,
      floatSpeed,
      floatPhase,
      rotZSpeed,
      waterfall,
      placedBasePos: new THREE.Vector3(),
      placedUp: new THREE.Vector3(0, 1, 0),
    };
    this.props.push(entry);
    if (floatAmp > 0 || rotZSpeed !== 0 || waterfall) {
      this.floatingProps.push(entry);
    }
  }

  /**
   * Universal structural docking collar at u=0 so any two adjacent segment types
   * stitch together cleanly with matching floor width, armored corner stanchions, and neon trim.
   */
  private addUniversalTransitionCollar(mats: SharedTrenchMaterials): void {
    const collar = new THREE.Group();
    const W = TRENCH_HALF_W;
    const H = TRENCH_HALF_H;

    // Floor threshold seam beam
    const floorBeam = new THREE.Mesh(
      new THREE.BoxGeometry(W * 2 + 0.9, 0.36, 0.72),
      mats.darkArmorMat
    );
    floorBeam.position.set(0, -H - 0.14, 0);
    collar.add(floorBeam);

    const floorGlow = new THREE.Mesh(
      new THREE.BoxGeometry(W * 1.92, 0.08, 0.16),
      mats.cyanNeonMat
    );
    floorGlow.position.set(0, -H + 0.05, 0);
    collar.add(floorGlow);

    // Armored left & right corner docking stanchions
    const postGeo = new THREE.BoxGeometry(0.68, 3.2, 0.85);
    const chevronGeo = new THREE.BoxGeometry(0.14, 2.4, 0.2);
    for (const s of [-1, 1]) {
      const post = new THREE.Mesh(postGeo, mats.darkArmorMat);
      post.position.set(s * (W + 0.25), -H + 1.5, 0);
      collar.add(post);

      const strip = new THREE.Mesh(chevronGeo, mats.magentaNeonMat);
      strip.position.set(s * (W - 0.06), -H + 1.5, 0.36);
      collar.add(strip);
    }

    this.addAnchoredProp(collar, 0, 0, 0);
  }

  /**
   * Shared continuous floor deck & lower guide rails that keep the trench floor unbroken across all segments.
   */
  private addStandardFloorDeck(mats: SharedTrenchMaterials): void {
    const W = TRENCH_HALF_W;
    const H = TRENCH_HALF_H;
    this.addLoft(
      [
        [-W, -H],
        [W, -H],
      ],
      mats.floorMat,
      6.4,
      6.4,
      true
    );
    for (const s of [-1, 1]) {
      this.addNeonRail(s * (W - 0.22), -H + 0.14, 0.14, 0.04, mats.cyanNeonMat);
    }
  }

  // =========================================================================
  // 1. HEXAGONAL VAULTS
  // Enclosed 6-sided metallic/neon-trimmed tunnel with angled bulkheads
  // =========================================================================
  private buildHexVault(mats: SharedTrenchMaterials): void {
    const W = TRENCH_HALF_W;
    const H = TRENCH_HALF_H;
    const midW = W + 1.85; // 10.05m hexagonal waist
    const topW = 5.6;
    const topY = H + 1.35; // 6.75m ceiling

    this.addStandardFloorDeck(mats);

    // Right angled lower + upper vault wall + right half ceiling
    this.addLoft(
      [
        [W, -H],
        [midW, 0.0],
        [topW, topY],
        [1.1, topY],
      ],
      mats.wallMat,
      6.0,
      6.0,
      true
    );

    // Left half ceiling + left upper + lower angled vault wall
    this.addLoft(
      [
        [-1.1, topY],
        [-topW, topY],
        [-midW, 0.0],
        [-W, -H],
      ],
      mats.wallMat,
      6.0,
      6.0,
      true
    );

    // Recessed glowing dorsal skylight conduit along top center
    this.addLoft(
      [
        [1.1, topY],
        [1.1, topY + 0.9],
        [-1.1, topY + 0.9],
        [-1.1, topY],
      ],
      mats.darkArmorMat,
      4.0,
      6.0,
      false
    );
    this.addNeonRail(0, topY + 0.78, 0.45, 0.04, mats.cyanNeonMat);

    // Continuous neon trim along hexagonal waist and upper bevels
    for (const s of [-1, 1]) {
      this.addNeonRail(s * (midW - 0.18), 0.0, 0.04, 0.16, mats.magentaNeonMat);
      this.addNeonRail(s * (topW - 0.12), topY - 0.12, 0.14, 0.04, mats.cyanNeonMat);
    }

    // 3 heavy 6-sided hexagonal metallic bulkhead frames along the vault
    const bulkheadU = [0.2, 0.5, 0.8];
    bulkheadU.forEach((u, idx) => {
      const frame = new THREE.Group();
      const neonMat = idx % 2 === 0 ? mats.cyanNeonMat : mats.magentaNeonMat;

      const makeStrut = (
        x1: number,
        y1: number,
        x2: number,
        y2: number,
        thickness = 0.52,
        depth = 0.78,
        addNeon = true
      ) => {
        const dx = x2 - x1;
        const dy = y2 - y1;
        const len = Math.hypot(dx, dy);
        const angle = Math.atan2(dy, dx);
        const cx = (x1 + x2) * 0.5;
        const cy = (y1 + y2) * 0.5;

        const bar = new THREE.Mesh(
          new THREE.BoxGeometry(len + 0.25, thickness, depth),
          mats.darkArmorMat
        );
        bar.position.set(cx, cy, 0);
        bar.rotation.z = angle;
        frame.add(bar);

        if (addNeon) {
          // Inner neon edge facing the corridor center
          const nx = -dy / len;
          const ny = dx / len;
          const strip = new THREE.Mesh(
            new THREE.BoxGeometry(len - 0.3, 0.09, 0.18),
            neonMat
          );
          strip.position.set(cx + nx * (thickness * 0.52), cy + ny * (thickness * 0.52), 0.26);
          strip.rotation.z = angle;
          frame.add(strip);
        }
      };

      // CCW 6-sided bulkhead ring
      makeStrut(W - 0.15, -H + 0.1, midW - 0.25, 0.0);
      makeStrut(midW - 0.25, 0.0, topW - 0.1, topY - 0.15);
      makeStrut(topW - 0.1, topY - 0.15, -topW + 0.1, topY - 0.15);
      makeStrut(-topW + 0.1, topY - 0.15, -midW + 0.25, 0.0);
      makeStrut(-midW + 0.25, 0.0, -W + 0.15, -H + 0.1);

      this.addAnchoredProp(frame, u, 0, 0);
    });
  }

  // =========================================================================
  // 2. OPEN-SKY CANYONS
  // Tall, dramatic trench walls open to the starfield above, with rim lighting
  // and recessed paneling
  // =========================================================================
  private buildOpenCanyon(mats: SharedTrenchMaterials): void {
    const W = TRENCH_HALF_W;
    const H = TRENCH_HALF_H;
    const recessW = W + 1.15;
    const topY = 12.6;

    this.addStandardFloorDeck(mats);

    // Tall stepped right canyon wall (lower armor -> recessed bay -> upper armor -> rim lip)
    this.addLoft(
      [
        [W, -H],
        [W, -1.6],
        [recessW, -1.1],
        [recessW, 4.4],
        [W + 0.25, 4.9],
        [W + 0.25, topY],
        [W + 1.6, topY + 0.5],
      ],
      mats.wallMat,
      6.2,
      6.2,
      true
    );

    // Tall stepped left canyon wall (mirror CCW: top-to-bottom)
    this.addLoft(
      [
        [-W - 1.6, topY + 0.5],
        [-W - 0.25, topY],
        [-W - 0.25, 4.9],
        [-recessW, 4.4],
        [-recessW, -1.1],
        [-W, -1.6],
        [-W, -H],
      ],
      mats.wallMat,
      6.2,
      6.2,
      true
    );

    // High rim lighting framing the open starfield sky + mid-bay magenta conduits
    for (const s of [-1, 1]) {
      this.addNeonRail(s * (W + 0.12), topY - 0.15, 0.06, 0.22, mats.cyanNeonMat);
      this.addNeonRail(s * (recessW - 0.14), 1.65, 0.05, 0.16, mats.magentaNeonMat);
      this.addNeonRail(s * (W - 0.08), 4.9, 0.05, 0.12, mats.cyanNeonMat);
    }

    // Repeating recessed architectural wall pilasters with glowing vertical light slits
    const pilasterU = [0.18, 0.5, 0.82];
    const pilasterGeo = new THREE.BoxGeometry(0.95, topY + H - 0.6, 1.35);
    const slitGeo = new THREE.BoxGeometry(0.12, 8.8, 0.22);
    const capGeo = new THREE.BoxGeometry(1.5, 0.45, 1.75);

    pilasterU.forEach((u, idx) => {
      const pair = new THREE.Group();
      const slitMat = idx % 2 === 0 ? mats.magentaNeonMat : mats.cyanNeonMat;
      for (const s of [-1, 1]) {
        const pil = new THREE.Mesh(pilasterGeo, mats.darkArmorMat);
        pil.position.set(s * (W + 0.42), (topY - H) * 0.5, 0);
        pair.add(pil);

        const slit = new THREE.Mesh(slitGeo, slitMat);
        slit.position.set(s * (W - 0.06), 2.4, 0.48);
        pair.add(slit);

        const cap = new THREE.Mesh(capGeo, mats.darkArmorMat);
        cap.position.set(s * (W + 0.55), topY + 0.15, 0);
        pair.add(cap);
      }
      this.addAnchoredProp(pair, u, 0, 0);
    });
  }

  // =========================================================================
  // 3. SPLIT-LEVEL BRIDGES
  // Multi-tiered walkways/decking with upper/lower side ledges & glowing
  // under-deck conduits
  // =========================================================================
  private buildSplitBridge(mats: SharedTrenchMaterials): void {
    const W = TRENCH_HALF_W;
    const H = TRENCH_HALF_H;

    // Stepped multi-tier floor with central recessed energy conduit trench
    this.addLoft(
      [
        [-W, -H],
        [-3.1, -H],
        [-2.7, -H - 0.72],
        [2.7, -H - 0.72],
        [3.1, -H],
        [W, -H],
      ],
      mats.floorMat,
      6.0,
      6.0,
      true
    );

    // Twin glowing energy conduits in the recessed center deck channel
    this.addNeonRail(-1.45, -H - 0.56, 0.22, 0.05, mats.cyanNeonMat);
    this.addNeonRail(1.45, -H - 0.56, 0.22, 0.05, mats.cyanNeonMat);
    this.addNeonRail(0, -H - 0.62, 0.14, 0.05, mats.magentaNeonMat);

    // Outer stepped canyon walls supporting both bridge tiers (open sky above)
    this.addLoft(
      [
        [W, -H],
        [W + 1.2, -H + 0.4],
        [W + 1.2, 7.6],
      ],
      mats.wallMat,
      6.0,
      6.0,
      true
    );
    this.addLoft(
      [
        [-W - 1.2, 7.6],
        [-W - 1.2, -H + 0.4],
        [-W, -H],
      ],
      mats.wallMat,
      6.0,
      6.0,
      true
    );

    // Lower & Upper cantilevered side bridge ledges (safe outside |x| >= 7.35)
    for (const s of [-1, 1]) {
      const innerX = s * (W - 0.85); // ±7.35 (clear of player bounds ±6.4)
      const outerX = s * (W + 1.15);

      // Lower walkway deck at y = -2.35
      const lowerProfile: [number, number][] =
        s > 0
          ? [
              [outerX, -2.65],
              [innerX, -2.65],
              [innerX, -2.2],
              [outerX, -2.2],
            ]
          : [
              [outerX, -2.2],
              [innerX, -2.2],
              [innerX, -2.65],
              [outerX, -2.65],
            ];
      this.addLoft(lowerProfile, mats.wallDoubleMat, 4.0, 5.0, true);
      this.addNeonRail(innerX - s * 0.04, -2.22, 0.05, 0.12, mats.cyanNeonMat);
      // Glowing under-deck conduit beneath lower ledge
      this.addNeonRail(s * (W + 0.15), -2.74, 0.16, 0.05, mats.magentaNeonMat);

      // Upper walkway deck at y = +2.65
      const upperProfile: [number, number][] =
        s > 0
          ? [
              [outerX, 2.35],
              [innerX, 2.35],
              [innerX, 2.82],
              [outerX, 2.82],
            ]
          : [
              [outerX, 2.82],
              [innerX, 2.82],
              [innerX, 2.35],
              [outerX, 2.35],
            ];
      this.addLoft(upperProfile, mats.wallDoubleMat, 4.0, 5.0, true);
      this.addNeonRail(innerX - s * 0.04, 2.82, 0.05, 0.14, mats.amberNeonMat);
      // Glowing under-deck conduit beneath upper ledge
      this.addNeonRail(s * (W + 0.15), 2.26, 0.18, 0.05, mats.cyanNeonMat);
    }

    // Angled under-deck support brackets at u = 0.22, 0.5, 0.78
    const strutGeo = new THREE.BoxGeometry(1.9, 0.26, 0.42);
    for (const u of [0.22, 0.5, 0.78]) {
      const struts = new THREE.Group();
      for (const s of [-1, 1]) {
        for (const deckY of [-2.65, 2.35]) {
          const st = new THREE.Mesh(strutGeo, mats.darkArmorMat);
          st.position.set(s * (W + 0.2), deckY - 0.75, 0);
          st.rotation.z = s * 0.65;
          struts.add(st);
        }
      }
      this.addAnchoredProp(struts, u, 0, 0);
    }

    // High overhead cross-bridge deck at u = 0.5 spanning above the corridor (y = +6.9)
    const skyBridge = new THREE.Group();
    const deck = new THREE.Mesh(
      new THREE.BoxGeometry(W * 2 + 2.6, 0.75, 3.8),
      mats.darkArmorMat
    );
    deck.position.set(0, 7.05, 0);
    skyBridge.add(deck);

    // Glowing under-deck conduits on the overhead cross-bridge
    for (const zOff of [-1.2, 0, 1.2]) {
      const pipe = new THREE.Mesh(
        new THREE.BoxGeometry(W * 2 + 1.4, 0.14, 0.18),
        zOff === 0 ? mats.magentaNeonMat : mats.cyanNeonMat
      );
      pipe.position.set(0, 6.62, zOff);
      skyBridge.add(pipe);
    }

    // Side guardrails atop the cross-bridge
    for (const zOff of [-1.85, 1.85]) {
      const rail = new THREE.Mesh(
        new THREE.BoxGeometry(W * 2 + 2.2, 0.55, 0.14),
        mats.darkArmorMat
      );
      rail.position.set(0, 7.65, zOff);
      skyBridge.add(rail);
    }

    this.addAnchoredProp(skyBridge, 0.5, 0, 0);
  }

  // =========================================================================
  // 4. CANTILEVERED CYBER RIBS
  // Repeating structural neon-edged ribs and overhanging brackets jutting
  // inward from the canyon walls
  // =========================================================================
  private buildCyberRibs(mats: SharedTrenchMaterials): void {
    const W = TRENCH_HALF_W;
    const H = TRENCH_HALF_H;
    const wallTopY = 5.6;

    this.addStandardFloorDeck(mats);

    // Medium armored side walls framing the ribcage
    this.addLoft(
      [
        [W, -H],
        [W + 0.35, wallTopY],
      ],
      mats.wallMat,
      6.0,
      6.0,
      true
    );
    this.addLoft(
      [
        [-W - 0.35, wallTopY],
        [-W, -H],
      ],
      mats.wallMat,
      6.0,
      6.0,
      true
    );

    // Mid-wall magenta guide rails
    for (const s of [-1, 1]) {
      this.addNeonRail(s * (W + 0.05), 0.1, 0.05, 0.14, mats.magentaNeonMat);
    }

    // 5 repeating cantilevered cyber rib pairs jutting inward from both walls
    const ribU = [0.1, 0.3, 0.5, 0.7, 0.9];
    const spineGeo = new THREE.BoxGeometry(0.75, H * 2 + 1.8, 0.88);
    const cantileverGeo = new THREE.BoxGeometry(5.1, 0.62, 0.78);
    const kneeGeo = new THREE.BoxGeometry(2.6, 0.42, 0.64);
    const edgeBladeGeo = new THREE.BoxGeometry(4.9, 0.11, 0.2);
    const tipCapGeo = new THREE.BoxGeometry(0.32, 0.9, 0.82);

    ribU.forEach((u, idx) => {
      const ribPair = new THREE.Group();
      const neonMat = idx % 2 === 0 ? mats.cyanNeonMat : mats.magentaNeonMat;

      for (const s of [-1, 1]) {
        // Heavy vertical wall spine
        const spine = new THREE.Mesh(spineGeo, mats.darkArmorMat);
        spine.position.set(s * (W + 0.15), 0.6, 0);
        ribPair.add(spine);

        // Diagonal angled knee bracket
        const knee = new THREE.Mesh(kneeGeo, mats.darkArmorMat);
        knee.position.set(s * (W - 0.72), 4.75, 0);
        knee.rotation.z = s * 0.68;
        ribPair.add(knee);

        // Overhanging cantilevered upper arm jutting inward to x = ±3.5 at y = +6.35
        const arm = new THREE.Mesh(cantileverGeo, mats.darkArmorMat);
        arm.position.set(s * (W - 2.15), 6.25, 0);
        arm.rotation.z = s * 0.14;
        ribPair.add(arm);

        // Glowing neon edge strip tracing the inner underside of the cantilevered arm
        const blade = new THREE.Mesh(edgeBladeGeo, neonMat);
        blade.position.set(s * (W - 2.18), 5.88, 0.24);
        blade.rotation.z = s * 0.14;
        ribPair.add(blade);

        // Vertical neon tip emitter at the inward-jutting end of the rib
        const tip = new THREE.Mesh(tipCapGeo, neonMat);
        tip.position.set(s * (W - 4.55), 5.95, 0);
        ribPair.add(tip);

        // Vertical neon spine strip on lower wall
        const spineGlow = new THREE.Mesh(
          new THREE.BoxGeometry(0.11, 5.2, 0.18),
          neonMat
        );
        spineGlow.position.set(s * (W - 0.24), -1.8, 0.34);
        ribPair.add(spineGlow);
      }

      this.addAnchoredProp(ribPair, u, 0, 0);
    });
  }

  // =========================================================================
  // 5. FLOATING MONOLITH PILLARS
  // Sleek open-flank causeway flanked by detached vertical neon-etched
  // obelisks/pillars hovering beside the trench path
  // =========================================================================
  private buildMonolithPillars(mats: SharedTrenchMaterials): void {
    const W = TRENCH_HALF_W;
    const H = TRENCH_HALF_H;

    this.addStandardFloorDeck(mats);

    // Low chamfered causeway curb walls so the void & floating monoliths shine
    this.addLoft(
      [
        [W, -H],
        [W + 0.55, -H + 1.55],
        [W + 1.35, -H + 1.55],
        [W + 1.65, -H - 1.2],
      ],
      mats.wallDoubleMat,
      5.0,
      5.0,
      true
    );
    this.addLoft(
      [
        [-W - 1.65, -H - 1.2],
        [-W - 1.35, -H + 1.55],
        [-W - 0.55, -H + 1.55],
        [-W, -H],
      ],
      mats.wallDoubleMat,
      5.0,
      5.0,
      true
    );

    // Bright twin neon causeway edge rails
    for (const s of [-1, 1]) {
      this.addNeonRail(s * (W + 0.52), -H + 1.62, 0.16, 0.05, mats.magentaNeonMat);
      this.addNeonRail(s * (W + 1.25), -H + 1.62, 0.1, 0.05, mats.cyanNeonMat);
    }

    // 6 detached floating monolith pillars hovering outside the causeway (3 left, 3 right)
    const configs: {
      u: number;
      side: number;
      xDist: number;
      yCenter: number;
      height: number;
      width: number;
      cyan: boolean;
      phase: number;
    }[] = [
      { u: 0.16, side: -1, xDist: 11.4, yCenter: 2.2, height: 17.5, width: 2.3, cyan: true, phase: 0.0 },
      { u: 0.24, side: 1, xDist: 12.6, yCenter: 3.4, height: 20.5, width: 2.6, cyan: false, phase: 1.4 },
      { u: 0.50, side: -1, xDist: 13.0, yCenter: 4.0, height: 22.0, width: 2.8, cyan: false, phase: 2.6 },
      { u: 0.56, side: 1, xDist: 11.2, yCenter: 1.6, height: 16.5, width: 2.2, cyan: true, phase: 3.9 },
      { u: 0.82, side: -1, xDist: 11.8, yCenter: 2.8, height: 19.0, width: 2.5, cyan: true, phase: 5.1 },
      { u: 0.88, side: 1, xDist: 12.4, yCenter: 3.2, height: 18.5, width: 2.4, cyan: false, phase: 0.8 },
    ];

    for (const cfg of configs) {
      const pillar = new THREE.Group();
      const primaryNeon = cfg.cyan ? mats.cyanNeonMat : mats.magentaNeonMat;
      const secondaryNeon = cfg.cyan ? mats.magentaNeonMat : mats.cyanNeonMat;

      // Main faceted obelisk shaft (4-sided chamfered column)
      const shaft = new THREE.Mesh(
        new THREE.CylinderGeometry(cfg.width * 0.42, cfg.width * 0.56, cfg.height, 4),
        mats.monolithMat
      );
      shaft.rotation.y = Math.PI / 4;
      pillar.add(shaft);

      // Top & bottom tapered obelisk pyramid caps
      const topCap = new THREE.Mesh(
        new THREE.ConeGeometry(cfg.width * 0.42, 2.2, 4),
        mats.darkArmorMat
      );
      topCap.rotation.y = Math.PI / 4;
      topCap.position.y = cfg.height * 0.5 + 1.1;
      pillar.add(topCap);

      const botCap = new THREE.Mesh(
        new THREE.ConeGeometry(cfg.width * 0.56, 2.0, 4),
        mats.darkArmorMat
      );
      botCap.rotation.y = Math.PI / 4;
      botCap.rotation.z = Math.PI;
      botCap.position.y = -cfg.height * 0.5 - 1.0;
      pillar.add(botCap);

      // Vertical neon-etched circuit channels facing the trench
      const innerFaceX = -cfg.side * (cfg.width * 0.38);
      const etchMain = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, cfg.height * 0.82, 0.22),
        primaryNeon
      );
      etchMain.position.set(innerFaceX, 0, 0);
      pillar.add(etchMain);

      // Horizontal glowing circuit bands wrapping the monolith
      for (const bandY of [-cfg.height * 0.28, 0, cfg.height * 0.28]) {
        const band = new THREE.Mesh(
          new THREE.BoxGeometry(cfg.width * 0.82, 0.16, cfg.width * 0.82),
          bandY === 0 ? secondaryNeon : primaryNeon
        );
        band.position.y = bandY;
        pillar.add(band);
      }

      // Floating halo ring around the upper crown
      const halo = new THREE.Mesh(
        new THREE.TorusGeometry(cfg.width * 0.72, 0.08, 8, 24),
        primaryNeon
      );
      halo.rotation.x = Math.PI / 2;
      halo.position.y = cfg.height * 0.38;
      pillar.add(halo);

      this.addAnchoredProp(
        pillar,
        cfg.u,
        cfg.side * cfg.xDist,
        cfg.yCenter,
        IDENTITY_QUAT,
        0.72,
        1.25 + (cfg.phase % 0.5),
        cfg.phase
      );
    }
  }

  // =========================================================================
  // SECTOR 1: DATA TRENCH
  // Classic open-sky starfield corridor with glowing circuit floor & rim rails
  // =========================================================================
  private buildDataTrench(mats: SharedTrenchMaterials): void {
    this.buildOpenCanyon(mats);
    const H = TRENCH_HALF_H;
    // Extra glowing center circuit channel rails along the floor
    this.addNeonRail(-2.6, -H + 0.06, 0.1, 0.03, mats.cyanNeonMat);
    this.addNeonRail(2.6, -H + 0.06, 0.1, 0.03, mats.cyanNeonMat);
    this.addNeonRail(0, -H + 0.06, 0.08, 0.03, mats.magentaNeonMat);
  }

  // =========================================================================
  // SECTOR 2: NEON SPIRE CANYON
  // Tall dark monolith walls framing a narrow strip of sky, lined with pulsing
  // magenta server stacks and vertical cyan data waterfalls
  // =========================================================================
  private buildNeonSpireCanyon(mats: SharedTrenchMaterials): void {
    const W = TRENCH_HALF_W;
    const H = TRENCH_HALF_H;
    const topY = 16.5;

    this.addStandardFloorDeck(mats);

    // Towering narrow-sky monolith walls leaning slightly inward near the top
    this.addLoft(
      [
        [W, -H],
        [W + 0.3, 3.0],
        [W - 1.4, topY],
        [W + 1.2, topY + 0.6],
      ],
      mats.monolithMat,
      5.5,
      5.5,
      true
    );
    this.addLoft(
      [
        [-W - 1.2, topY + 0.6],
        [-W + 1.4, topY],
        [-W - 0.3, 3.0],
        [-W, -H],
      ],
      mats.monolithMat,
      5.5,
      5.5,
      true
    );

    // High sky-slit rim lighting
    for (const s of [-1, 1]) {
      this.addNeonRail(s * (W - 1.35), topY - 0.15, 0.1, 0.24, mats.cyanNeonMat);
      this.addNeonRail(s * (W - 0.1), -H + 0.9, 0.08, 0.14, mats.magentaNeonMat);
    }

    // Pulsing magenta server stacks + vertical cyan data waterfalls along both walls
    const stackU = [0.16, 0.48, 0.8];
    const rackGeo = new THREE.BoxGeometry(1.1, 13.0, 2.2);
    const bladeGeo = new THREE.BoxGeometry(0.16, 0.24, 1.85);
    const fallGeo = new THREE.BoxGeometry(0.14, 14.2, 0.42);

    stackU.forEach((u, idx) => {
      const bay = new THREE.Group();
      for (const s of [-1, 1]) {
        const rack = new THREE.Mesh(rackGeo, mats.darkArmorMat);
        rack.position.set(s * (W + 0.2), 1.8, 0);
        bay.add(rack);

        // Horizontal pulsing magenta server rack LEDs
        for (let b = 0; b < 7; b++) {
          const led = new THREE.Mesh(bladeGeo, mats.magentaNeonMat);
          led.position.set(s * (W - 0.32), -3.2 + b * 1.75, 0);
          bay.add(led);
        }
      }
      this.addAnchoredProp(bay, u, 0, 0);

      // Vertical cyan data waterfall sheets flanking server bays
      const fallGroup = new THREE.Group();
      for (const s of [-1, 1]) {
        const streamA = new THREE.Mesh(fallGeo, mats.cyanNeonMat);
        streamA.position.set(s * (W - 0.18), 2.2, 1.6);
        fallGroup.add(streamA);

        const streamB = new THREE.Mesh(fallGeo, mats.cyanNeonMat);
        streamB.position.set(s * (W - 0.18), 2.2, -1.6);
        fallGroup.add(streamB);
      }
      this.addAnchoredProp(fallGroup, u, 0, 0, IDENTITY_QUAT, 0.9, 4.2, idx * 1.7, 0, true);
    });
  }

  // =========================================================================
  // SECTOR 3: CORE REACTOR CONDUIT
  // Enclosed 8-sided (octagonal) rotating tunnel rings with suspended central
  // energy pillars that the player weaves around
  // =========================================================================
  private buildCoreReactorConduit(mats: SharedTrenchMaterials): void {
    const W = TRENCH_HALF_W;
    const H = TRENCH_HALF_H;
    const R = 9.4;

    this.addStandardFloorDeck(mats);

    // Enclosed octagonal outer shell (upper 6 facets around the floor deck)
    const octoRight: [number, number][] = [
      [W, -H],
      [R, -1.8],
      [R, 2.2],
      [4.8, H + 1.8],
      [0, H + 2.4],
    ];
    const octoLeft: [number, number][] = [
      [0, H + 2.4],
      [-4.8, H + 1.8],
      [-R, 2.2],
      [-R, -1.8],
      [-W, -H],
    ];
    this.addLoft(octoRight, mats.wallMat, 5.5, 5.5, true);
    this.addLoft(octoLeft, mats.wallMat, 5.5, 5.5, true);

    this.addNeonRail(0, H + 2.25, 0.35, 0.06, mats.amberNeonMat);
    for (const s of [-1, 1]) {
      this.addNeonRail(s * (R - 0.14), 0.2, 0.06, 0.2, mats.cyanNeonMat);
    }

    // 3 enclosed eight-sided rotating reactor rings
    const ringU = [0.22, 0.54, 0.84];
    ringU.forEach((u, idx) => {
      const octRing = new THREE.Group();
      const sides = 8;
      const rad = 8.4;
      const segLen = 2 * rad * Math.sin(Math.PI / sides) + 0.35;
      const strutGeo = new THREE.BoxGeometry(segLen, 0.48, 0.65);
      const trimGeo = new THREE.BoxGeometry(segLen - 0.3, 0.1, 0.2);
      const neonMat = idx % 2 === 0 ? mats.cyanNeonMat : mats.magentaNeonMat;

      for (let k = 0; k < sides; k++) {
        const ang = (k / sides) * Math.PI * 2 + Math.PI / 8;
        const cx = Math.cos(ang) * rad;
        const cy = Math.sin(ang) * (rad * 0.72) + 0.8;
        const bar = new THREE.Mesh(strutGeo, mats.darkArmorMat);
        bar.position.set(cx, cy, 0);
        bar.rotation.z = ang + Math.PI / 2;
        octRing.add(bar);

        const trim = new THREE.Mesh(trimGeo, neonMat);
        trim.position.set(cx * 0.94, cy * 0.94, 0.28);
        trim.rotation.z = ang + Math.PI / 2;
        octRing.add(trim);
      }
      const rotSpeed = (idx % 2 === 0 ? 1 : -1) * (0.42 + idx * 0.12);
      this.addAnchoredProp(octRing, u, 0, 0, IDENTITY_QUAT, 0, 0, idx * 1.1, rotSpeed);
    });

    // Suspended central reactor energy pillars (alternating weave lanes so player threads smoothly past them)
    const pillarConfigs = [
      { u: 0.35, x: -2.4, y: 1.6, neon: mats.amberNeonMat },
      { u: 0.72, x: 2.6, y: -1.1, neon: mats.cyanNeonMat },
    ];
    for (const pc of pillarConfigs) {
      const pylon = new THREE.Group();
      const core = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 6.2, 8), mats.darkArmorMat);
      pylon.add(core);
      const energy = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 6.6, 8), pc.neon);
      pylon.add(energy);
      for (const ry of [-2.2, 0, 2.2]) {
        const collar = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.08, 8, 16), mats.magentaNeonMat);
        collar.rotation.x = Math.PI * 0.5;
        collar.position.y = ry;
        pylon.add(collar);
      }
      this.addAnchoredProp(pylon, pc.u, pc.x, pc.y, IDENTITY_QUAT, 0.45, 2.2, pc.u * 6.0);
    }
  }

  // =========================================================================
  // SECTOR 4: SHATTERED VOID BRIDGE
  // Broken floating floor slab segments suspended over an endless starry abyss
  // where enemies can swoop upward from underneath the track
  // =========================================================================
  private buildShatteredVoidBridge(mats: SharedTrenchMaterials): void {
    const W = TRENCH_HALF_W;
    const H = TRENCH_HALF_H;

    // Sparse broken glowing guide rails over the open starfield abyss (no solid continuous floor!)
    for (const s of [-1, 1]) {
      this.addNeonRail(s * (W - 0.15), -H + 0.12, 0.12, 0.05, mats.magentaNeonMat);
      this.addNeonRail(s * (W + 1.1), -H - 0.8, 0.08, 0.04, mats.cyanNeonMat);
    }

    // Broken, tilted floating bridge slabs with dramatic open abyss gaps between them
    const slabs = [
      { u: 0.16, lx: -2.4, ly: -H - 0.05, w: 6.8, len: 5.2, tiltZ: 0.05, tiltX: -0.04, ph: 0.0 },
      { u: 0.42, lx: 2.8, ly: -H - 0.15, w: 7.4, len: 5.6, tiltZ: -0.06, tiltX: 0.03, ph: 1.8 },
      { u: 0.72, lx: -0.4, ly: -H + 0.05, w: 8.6, len: 4.8, tiltZ: 0.03, tiltX: -0.02, ph: 3.4 },
    ];
    for (const sl of slabs) {
      const slabGroup = new THREE.Group();
      const deck = new THREE.Mesh(
        new THREE.BoxGeometry(sl.w, 0.42, sl.len),
        mats.floorMat
      );
      slabGroup.add(deck);

      // Glowing fractured cyan & amber edge strips along broken slab perimeter
      const frontEdge = new THREE.Mesh(
        new THREE.BoxGeometry(sl.w + 0.12, 0.12, 0.16),
        mats.cyanNeonMat
      );
      frontEdge.position.set(0, 0.18, sl.len * 0.5);
      slabGroup.add(frontEdge);

      const backEdge = new THREE.Mesh(
        new THREE.BoxGeometry(sl.w + 0.12, 0.12, 0.16),
        mats.magentaNeonMat
      );
      backEdge.position.set(0, 0.18, -sl.len * 0.5);
      slabGroup.add(backEdge);

      // Under-slab glowing amber thruster stabilizers hovering over the void
      const coreUnder = new THREE.Mesh(
        new THREE.BoxGeometry(sl.w * 0.5, 0.16, sl.len * 0.5),
        mats.amberNeonMat
      );
      coreUnder.position.y = -0.28;
      slabGroup.add(coreUnder);

      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(sl.tiltX, 0, sl.tiltZ));
      this.addAnchoredProp(slabGroup, sl.u, sl.lx, sl.ly, q, 0.34, 1.8, sl.ph);
    }

    // Broken floating side pylons hovering in the open starry abyss
    for (const [u, s, yOff] of [
      [0.25, -1, 1.5],
      [0.6, 1, -2.2],
      [0.85, -1, -1.4],
    ] as [number, number, number][]) {
      const shard = new THREE.Group();
      const col = new THREE.Mesh(new THREE.BoxGeometry(1.6, 8.5, 1.6), mats.monolithMat);
      shard.add(col);
      const glow = new THREE.Mesh(new THREE.BoxGeometry(0.18, 7.6, 0.24), mats.cyanNeonMat);
      glow.position.x = -s * 0.82;
      shard.add(glow);
      this.addAnchoredProp(shard, u, s * (W + 3.2), yOff, IDENTITY_QUAT, 0.65, 1.35, u * 5.0);
    }
  }

  /**
   * Deforms all lofted meshes and places all anchored props along `curve` from `sStart` to `sStart + SEG_LEN`.
   * Executes in-place on pre-allocated typed arrays (zero runtime allocations).
   */
  placeOnCurve(sStart: number, curve: TrenchCurve): void {
    this.sStart = sStart;
    this.sEnd = sStart + SEG_LEN;

    // Anchor segment group at global P(sStart)
    curve.evalGlobalFrame(
      sStart,
      this.originPos,
      this.tmpRight,
      this.tmpUp,
      this.tmpFwd
    );
    this.group.position.copy(this.originPos);
    this.group.quaternion.identity();

    // Sample all SEG_SLICES + 1 frames relative to originPos
    for (let i = 0; i <= SEG_SLICES; i++) {
      const s = sStart + (i / SEG_SLICES) * SEG_LEN;
      const sample = this.sliceSamples[i];
      curve.evalGlobalFrame(s, sample.relPos, sample.right, sample.up, sample.forward);
      sample.relPos.sub(this.originPos);
    }

    // Update each lofted mesh's vertex positions in place
    for (const entry of this.lofted) {
      const posAttr = entry.geo.getAttribute('position') as THREE.BufferAttribute;
      const arr = posAttr.array as Float32Array;
      const pts = entry.profilePts;
      const nPts = pts.length;

      for (let i = 0; i <= entry.slices; i++) {
        const sample = this.sliceSamples[i];
        const rx = sample.right.x;
        const ry = sample.right.y;
        const rz = sample.right.z;
        const ux = sample.up.x;
        const uy = sample.up.y;
        const uz = sample.up.z;
        const px = sample.relPos.x;
        const py = sample.relPos.y;
        const pz = sample.relPos.z;

        for (let j = 0; j < nPts; j++) {
          const lx = pts[j][0];
          const ly = pts[j][1];
          const vIdx = (i * nPts + j) * 3;
          arr[vIdx] = px + lx * rx + ly * ux;
          arr[vIdx + 1] = py + lx * ry + ly * uy;
          arr[vIdx + 2] = pz + lx * rz + ly * uz;
        }
      }

      posAttr.needsUpdate = true;
      entry.geo.computeVertexNormals();
    }

    // Place all discrete anchored props at their exact curve frame
    for (const prop of this.props) {
      const s = sStart + prop.u * SEG_LEN;
      curve.evalGlobalFrame(s, this.tmpPos, this.tmpRight, this.tmpUp, this.tmpFwd);
      this.tmpPos.sub(this.originPos);

      prop.placedBasePos
        .copy(this.tmpPos)
        .addScaledVector(this.tmpRight, prop.lx)
        .addScaledVector(this.tmpUp, prop.ly);
      prop.placedUp.copy(this.tmpUp);

      prop.obj.position.copy(prop.placedBasePos);
      curve.frameToQuaternion(this.tmpRight, this.tmpUp, this.tmpFwd, this.tmpQuat);
      prop.obj.quaternion.copy(this.tmpQuat).multiply(prop.baseQuat);
    }
  }

  /**
   * Animates floating monoliths, rotating octagonal Core Reactor rings, and cyan data waterfalls.
   */
  updateAnimatedProps(elapsed: number): void {
    for (const prop of this.floatingProps) {
      if (prop.floatAmp > 0) {
        const offset = prop.waterfall
          ? (((-elapsed * prop.floatSpeed + prop.floatPhase) % 2.0) - 1.0) * prop.floatAmp
          : Math.sin(elapsed * prop.floatSpeed + prop.floatPhase) * prop.floatAmp;
        prop.obj.position.copy(prop.placedBasePos).addScaledVector(prop.placedUp, offset);
      }
      if (prop.rotZSpeed && prop.rotZSpeed !== 0) {
        prop.obj.rotation.z = elapsed * prop.rotZSpeed;
      }
    }
  }
}
