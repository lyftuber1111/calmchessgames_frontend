import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { GameAssets } from './assets';
import { MegastructureSkyline } from './megastructures';
import {
  createPortalHazeMaterial,
  createVolumetricShaftMaterial,
  createWormholeMaterial,
} from './shaders';
import { createCurveFrame, CurveFrame, TrenchCurve } from './trenchCurve';
import {
  ALL_SEGMENT_TYPES,
  createSharedTrenchMaterials,
  ModularTrenchSegment,
  SECTOR_META,
  SEG_LEN,
  SegmentType,
  SharedTrenchMaterials,
  TRENCH_HALF_H,
  TRENCH_HALF_W,
  VisualSectorId,
} from './trenchSegments';

export { TRENCH_HALF_H, TRENCH_HALF_W, SEG_LEN, SECTOR_META };
export type { CurveFrame, SegmentType, VisualSectorId };

import { EnvironmentPoolLike, LevelAtmosphere } from './types';

export const TRENCH_LENGTH = 176;
export const WORMHOLE_DIST = 152;
export const WORMHOLE_Z = -WORMHOLE_DIST;
const POOL_PARK_Y = -10000;

interface PooledTrenchSegment extends ModularTrenchSegment {
  active?: boolean;
  inPool?: boolean;
  physicsEnabled?: boolean;
  movementEnabled?: boolean;
}

export class TrenchEnvironment {
  readonly group = new THREE.Group();
  readonly curve = new TrenchCurve();
  readonly wormholeMat: THREE.ShaderMaterial;

  private readonly worldGroup = new THREE.Group();
  private readonly wormholeGroup = new THREE.Group();
  private readonly megastructures: MegastructureSkyline;
  private readonly starField: THREE.Points;
  private readonly wormholeRings: THREE.Mesh[] = [];
  private readonly wormholeLight: THREE.PointLight;
  private readonly volumetricShafts: THREE.Mesh[] = [];
  private readonly volumetricMat: THREE.ShaderMaterial;
  private readonly hazePlanes: THREE.Mesh[] = [];
  private readonly hazeMat: THREE.ShaderMaterial;
  private readonly planarReflector: Reflector | null = null;
  private readonly warpStreaksGroup = new THREE.Group();
  private readonly warpStreaksMat: THREE.MeshBasicMaterial;
  private readonly isDesktopQuality: boolean;
  private readonly mats: SharedTrenchMaterials;

  private envPool: EnvironmentPoolLike | null = null;
  private readonly registeredPools = new WeakSet<EnvironmentPoolLike>();
  private readonly activeSegments: PooledTrenchSegment[] = [];
  private activeSegmentCount: number;
  private poolPerType: number;
  private speedScale: number;

  private travelS = 0;
  private nextSpawnS = -SEG_LEN;
  private seqIndex = 0;
  private lastPickedType: SegmentType = 'data_trench';
  private sameTypeRun = 0;
  private surgeIntensity = 0;
  private currentSector: VisualSectorId = 1;
  private warpIntensity = 0;

  // Curated opening showcase so players immediately see all 5 modular segment types
  private readonly openingSequence: SegmentType[] = [
    'open_canyon',
    'cyber_ribs',
    'hex_vault',
    'split_bridge',
    'monolith_pillars',
    'open_canyon',
    'hex_vault',
    'cyber_ribs',
    'monolith_pillars',
    'split_bridge',
  ];

  // Scratch objects for zero-allocation per-frame updates
  private readonly tmpPos = new THREE.Vector3();
  private readonly tmpQuat = new THREE.Quaternion();
  private readonly wormholeFrame = createCurveFrame();
  private readonly wormholeQuat = new THREE.Quaternion();

  constructor(
    assets: GameAssets,
    options?: {
      environmentPool?: EnvironmentPoolLike;
      activeSegmentCount?: number;
      poolPerType?: number;
      speedScale?: number;
      deviceType?: string;
    }
  ) {
    this.mats = createSharedTrenchMaterials(assets);
    this.group.add(this.worldGroup);
    this.activeSegmentCount = options?.activeSegmentCount ?? 9;
    this.poolPerType = options?.poolPerType ?? 3;
    this.speedScale = options?.speedScale ?? 1.0;
    this.isDesktopQuality = (options?.deviceType ?? 'desktop') === 'desktop';

    // Full spherical starfield dome (including deep starry abyss below the track for Sector 4)
    const starCount = 1200;
    const starPos = new Float32Array(starCount * 3);
    const starCols = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(THREE.MathUtils.clamp(Math.random() * 2.0 - 1.0, -1, 1));
      const r = 255 + Math.random() * 70;
      starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      starPos[i * 3 + 1] = r * Math.cos(phi);
      starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);

      const c = Math.random();
      if (c < 0.45) {
        starCols[i * 3] = 0.4;
        starCols[i * 3 + 1] = 0.95;
        starCols[i * 3 + 2] = 1.0;
      } else if (c < 0.8) {
        starCols[i * 3] = 1.0;
        starCols[i * 3 + 1] = 0.42;
        starCols[i * 3 + 2] = 0.88;
      } else {
        starCols[i * 3] = 0.95;
        starCols[i * 3 + 1] = 0.97;
        starCols[i * 3 + 2] = 1.0;
      }
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    starGeo.setAttribute('color', new THREE.BufferAttribute(starCols, 3));
    const starMat = new THREE.PointsMaterial({
      size: 1.15,
      vertexColors: true,
      transparent: true,
      opacity: 0.92,
      fog: false,
    });
    this.starField = new THREE.Points(starGeo, starMat);
    this.starField.frustumCulled = false;
    this.group.add(this.starField);

    // Distant parallax obsidian megastructure skyline under the starfield
    this.megastructures = new MegastructureSkyline();
    this.group.add(this.megastructures.group);

    // Distant Swirling Wormhole Portal positioned at the far end of the visible 3D curve
    this.wormholeMat = createWormholeMaterial();
    const portalGeo = new THREE.PlaneGeometry(26, 26);
    const portal = new THREE.Mesh(portalGeo, this.wormholeMat);
    portal.position.set(0, 0.3, 0);
    this.wormholeGroup.add(portal);

    for (let i = 0; i < 3; i++) {
      const ringGeo = new THREE.TorusGeometry(6.8 + i * 2.2, 0.14, 12, 48);
      const ringMat = new THREE.MeshBasicMaterial({
        color: i === 1 ? 0xff1e8a : 0x00f0ff,
        transparent: true,
        opacity: 0.74 - i * 0.15,
      });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.position.set(0, 0.3, 1.5 - i * 1.4);
      this.wormholeRings.push(ring);
      this.wormholeGroup.add(ring);
    }

    this.wormholeLight = new THREE.PointLight(0x9d4edd, 28, 120, 1.5);
    this.wormholeLight.position.set(0, 1.0, 12);
    this.wormholeGroup.add(this.wormholeLight);

    // Volumetric light shafts streaming out of the distant portal so enemies emerge as backlit silhouettes
    this.volumetricMat = createVolumetricShaftMaterial();
    const shaftSpecs = [
      { rTop: 5.5, rBot: 17.5, len: 68, z: 34, rotZ: 0 },
      { rTop: 3.4, rBot: 12.0, len: 54, z: 27, rotZ: 0.9 },
    ];
    for (const spec of shaftSpecs) {
      const coneGeo = new THREE.CylinderGeometry(spec.rTop, spec.rBot, spec.len, 24, 1, true);
      coneGeo.rotateX(Math.PI * 0.5);
      const shaft = new THREE.Mesh(coneGeo, this.volumetricMat);
      shaft.position.set(0, 0.3, spec.z);
      shaft.rotation.z = spec.rotZ;
      shaft.frustumCulled = false;
      this.volumetricShafts.push(shaft);
      this.wormholeGroup.add(shaft);
    }

    // Layered glowing portal haze planes (richer multi-layer depth on desktop, lightweight single layer on mobile)
    this.hazeMat = createPortalHazeMaterial();
    const hazeDepths = this.isDesktopQuality ? [12, 30, 52] : [18];
    for (const hz of hazeDepths) {
      const plane = new THREE.Mesh(new THREE.PlaneGeometry(34, 24), this.hazeMat);
      plane.position.set(0, 0.2, hz);
      plane.frustumCulled = false;
      this.hazePlanes.push(plane);
      this.wormholeGroup.add(plane);
    }

    // Real-time planar mirror floor reflection on Desktop (mobile uses fast shader glossy highlights)
    if (this.isDesktopQuality) {
      const reflGeo = new THREE.PlaneGeometry(TRENCH_HALF_W * 1.92, 54);
      const customReflectorShader = {
        name: 'VectorBreachWetFloorReflector',
        uniforms: {
          color: { value: null },
          tDiffuse: { value: null },
          textureMatrix: { value: null },
        },
        vertexShader: /* glsl */ `
          uniform mat4 textureMatrix;
          varying vec4 vUv;
          varying vec2 vPlaneUv;
          void main() {
            vPlaneUv = uv;
            vUv = textureMatrix * vec4( position, 1.0 );
            gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
          }
        `,
        fragmentShader: /* glsl */ `
          uniform vec3 color;
          uniform sampler2D tDiffuse;
          varying vec4 vUv;
          varying vec2 vPlaneUv;
          void main() {
            vec4 base = texture2DProj( tDiffuse, vUv );
            // Smooth edge feathering so the wet reflection melts invisibly into curved trench deck
            float edgeX = smoothstep(0.0, 0.14, vPlaneUv.x) * (1.0 - smoothstep(0.86, 1.0, vPlaneUv.x));
            float edgeZ = smoothstep(0.0, 0.18, vPlaneUv.y) * (1.0 - smoothstep(0.65, 1.0, vPlaneUv.y));
            // Emphasize bright overhead neon ribs, magenta gates, plasma lances, and explosions
            float luma = dot(base.rgb, vec3(0.299, 0.587, 0.114));
            float mask = edgeX * edgeZ * (0.16 + smoothstep(0.22, 0.88, luma) * 0.28);
            gl_FragColor = vec4( base.rgb * color * 0.92, clamp(mask, 0.0, 0.36) );
          }
        `,
      };
      this.planarReflector = new Reflector(reflGeo, {
        clipBias: 0.003,
        textureWidth: 512,
        textureHeight: 512,
        color: 0x7ba8dc,
        shader: customReflectorShader,
      });
      const rMat = this.planarReflector.material as THREE.ShaderMaterial;
      rMat.transparent = true;
      rMat.depthWrite = false;
      rMat.blending = THREE.AdditiveBlending;
      this.planarReflector.rotation.x = -Math.PI * 0.5;
      this.planarReflector.position.set(0, -TRENCH_HALF_H + 0.04, -30);
      this.planarReflector.renderOrder = 2;
      this.planarReflector.frustumCulled = false;
      this.group.add(this.planarReflector);
    }

    // Hyper-warp streaking light tunnel for between-wave portal warp transitions
    this.warpStreaksMat = new THREE.MeshBasicMaterial({
      color: 0x80f8ff,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const streakGeo = new THREE.BoxGeometry(0.08, 0.08, 16.0);
    for (let i = 0; i < 84; i++) {
      const ang = (i / 84) * Math.PI * 2 + (i % 5) * 0.14;
      const rad = 3.2 + (i % 7) * 1.35;
      const m = new THREE.Mesh(
        streakGeo,
        i % 3 === 0
          ? new THREE.MeshBasicMaterial({
              color: 0xff2eb0,
              transparent: true,
              opacity: 0,
              blending: THREE.AdditiveBlending,
              depthWrite: false,
            })
          : this.warpStreaksMat
      );
      m.position.set(Math.cos(ang) * rad, Math.sin(ang) * (rad * 0.72), -10 - (i * 1.8) % 115);
      m.frustumCulled = false;
      this.warpStreaksGroup.add(m);
    }
    this.warpStreaksGroup.visible = false;
    this.group.add(this.warpStreaksGroup);

    this.group.add(this.wormholeGroup);

    if (options?.environmentPool) {
      this.setEnvironmentPool(options.environmentPool);
    }
    this.syncWorldTransforms(0);
    this.megastructures.update(0, 0, this.travelS, 0, 0, this.curve);
  }

  /**
   * Binds a level-specific EnvironmentPool to this trench, pre-allocating its modular
   * segments (parked at y = -10000 with physics & movement suspended) and seamlessly
   * re-seeding the visible curved corridor from the active level's pool.
   */
  setEnvironmentPool(
    envPool: EnvironmentPoolLike,
    options?: { activeSegmentCount?: number; poolPerType?: number; speedScale?: number }
  ): void {
    if (options?.activeSegmentCount) this.activeSegmentCount = options.activeSegmentCount;
    if (options?.poolPerType) this.poolPerType = options.poolPerType;
    if (options?.speedScale) this.speedScale = options.speedScale;

    if (this.envPool === envPool && this.activeSegments.length > 0) {
      return;
    }

    // Release active segments back to previous level's pool (parked at y = -10000)
    if (this.envPool) {
      while (this.activeSegments.length > 0) {
        const old = this.activeSegments.pop()!;
        this.envPool.releaseTrenchSegment(old);
      }
    }

    this.envPool = envPool;

    // Pre-allocate modular segment pool for this level if not yet populated
    if (!this.registeredPools.has(envPool)) {
      for (const type of ALL_SEGMENT_TYPES) {
        for (let i = 0; i < this.poolPerType; i++) {
          const seg = new ModularTrenchSegment(type, this.mats) as PooledTrenchSegment;
          seg.group.position.set(0, POOL_PARK_Y, 0);
          seg.group.visible = false;
          this.worldGroup.add(seg.group);
          envPool.registerTrenchSegment(type, seg);
        }
      }
      this.registeredPools.add(envPool);
    }

    // Seed visible segments seamlessly starting from current travelS
    const startS = Math.floor(this.travelS / SEG_LEN) * SEG_LEN - SEG_LEN;
    this.nextSpawnS = startS;
    for (let i = 0; i < this.activeSegmentCount; i++) {
      this.spawnNextSegment();
    }
  }

  private pickNextSegmentType(): SegmentType {
    if (!this.envPool) return 'data_trench';

    const meta = SECTOR_META[this.currentSector];
    const primary = meta.primaryType;
    const secondary = meta.secondaryType;

    // Strongly favor the active visual sector's signature 3D architecture
    if (this.envPool.hasFreeTrenchSegment(primary) && (this.sameTypeRun < 3 || Math.random() < 0.75)) {
      this.lastPickedType = primary;
      this.sameTypeRun++;
      return primary;
    }
    if (this.envPool.hasFreeTrenchSegment(secondary)) {
      this.lastPickedType = secondary;
      this.sameTypeRun = 0;
      return secondary;
    }

    const candidates = ALL_SEGMENT_TYPES.filter(
      (t) => t !== this.lastPickedType && this.envPool!.hasFreeTrenchSegment(t)
    );
    const chosen =
      candidates.length > 0
        ? candidates[Math.floor(Math.random() * candidates.length)]
        : ALL_SEGMENT_TYPES.find((t) => this.envPool!.hasFreeTrenchSegment(t)) ?? 'data_trench';

    this.lastPickedType = chosen;
    this.sameTypeRun = 1;
    return chosen;
  }

  getSector(): VisualSectorId {
    return this.currentSector;
  }

  getSectorName(): string {
    return SECTOR_META[this.currentSector].name;
  }

  /**
   * Switches active visual sector (1..4) and immediately re-materializes the upcoming
   * corridor segments ahead while triggering the portal hyper-warp surge.
   */
  setSector(sector: VisualSectorId, triggerWarp = true): void {
    this.currentSector = sector;
    this.sameTypeRun = 0;

    // Disable planar floor reflection over Sector 4's open starry abyss so the abyss shines underneath!
    if (this.planarReflector) {
      this.planarReflector.visible = sector !== 4;
    }

    // Re-materialize far/mid segments ahead into the new sector immediately so warp arrival looks dramatic
    if (this.envPool && this.activeSegments.length > 2) {
      while (this.activeSegments.length > 2) {
        const tail = this.activeSegments.pop()!;
        this.envPool.releaseTrenchSegment(tail);
      }
      const lastKept = this.activeSegments[this.activeSegments.length - 1];
      this.nextSpawnS = lastKept ? lastKept.sEnd : Math.floor(this.travelS / SEG_LEN) * SEG_LEN;
      while (this.activeSegments.length < this.activeSegmentCount) {
        this.spawnNextSegment();
      }
    }

    if (triggerWarp) {
      this.warpIntensity = 1.0;
      this.triggerWormholeSurge();
    }
  }

  private spawnNextSegment(): void {
    if (!this.envPool) return;
    const type = this.pickNextSegmentType();
    const seg = this.envPool.acquireTrenchSegment<PooledTrenchSegment>(type);
    if (!seg) return;

    seg.group.position.set(0, 0, 0);
    seg.placeOnCurve(this.nextSpawnS, this.curve);
    seg.group.visible = true;
    this.activeSegments.push(seg);
    this.nextSpawnS += SEG_LEN;
  }

  triggerWormholeSurge(): void {
    this.surgeIntensity = 1.0;
  }

  setEmpWaveVisual(dist: number, strength: number, elapsed: number): void {
    this.mats.empUniforms.uEmpWaveDist.value = dist;
    this.mats.empUniforms.uEmpWaveStrength.value = strength;
    this.mats.empUniforms.uEmpTime.value = elapsed;
  }

  getTravelDistance(): number {
    return this.travelS;
  }

  /**
   * Returns instantaneous horizontal curvature X''(travelS) for subtle camera banking feel.
   */
  getCurrentCurvature(): number {
    return this.curve.evalDDX(this.travelS);
  }

  /**
   * Returns the segment type currently surrounding the player at dist = 0.
   */
  getCurrentSegmentType(): SegmentType {
    for (const seg of this.activeSegments) {
      if (this.travelS >= seg.sStart && this.travelS < seg.sEnd) {
        return seg.type;
      }
    }
    return this.activeSegments[0]?.type ?? 'open_canyon';
  }

  /**
   * Returns the ordered list of active modular segment types currently stitched ahead.
   */
  getActiveSegmentTypes(): SegmentType[] {
    return this.activeSegments.map((s) => s.type);
  }

  /**
   * Evaluates the trench's local 3D curve frame at `distAhead` meters ahead of the player,
   * expressed in player-relative view space (dist=0 is origin looking along -Z).
   */
  getViewFrameAtDist(distAhead: number, out: CurveFrame): CurveFrame {
    return this.curve.evalViewFrame(this.travelS, distAhead, out);
  }

  /**
   * Maps curve-local coordinates `(distAhead, lx, ly)` to player-relative 3D view space.
   */
  curveToViewPos(distAhead: number, lx: number, ly: number, out: THREE.Vector3): THREE.Vector3 {
    return this.curve.curveToViewPos(this.travelS, distAhead, lx, ly, out);
  }

  private syncWorldTransforms(elapsed: number): void {
    // 1. Transform the entire curved trench world into the player's local frame at `travelS`
    this.curve.getWorldToViewTransform(this.travelS, this.tmpPos, this.tmpQuat);
    this.worldGroup.position.copy(this.tmpPos);
    this.worldGroup.quaternion.copy(this.tmpQuat);

    // 2. Rotate starfield dome with inverse player heading so stars pan naturally through turns & hills
    this.curve.getViewHeadingInverseQuat(this.travelS, this.starField.quaternion);

    // 3. Position & orient the distant wormhole at the far end of the visible curve
    this.curve.evalViewFrame(this.travelS, WORMHOLE_DIST, this.wormholeFrame);
    this.wormholeGroup.position.copy(this.wormholeFrame.pos);
    this.curve.frameToQuaternion(
      this.wormholeFrame.right,
      this.wormholeFrame.up,
      this.wormholeFrame.forward,
      this.wormholeQuat
    );
    this.wormholeGroup.quaternion.copy(this.wormholeQuat);

    // 4. Animate floating monolith pillars along their local curve up vectors
    for (const seg of this.activeSegments) {
      seg.updateAnimatedProps(elapsed);
    }
  }

  update(dt: number, elapsed: number, waveIntensity: number, beatPulse = 0): void {
    this.surgeIntensity = Math.max(0, this.surgeIntensity - dt * 1.4);
    this.wormholeMat.uniforms.uTime.value = elapsed;
    this.wormholeMat.uniforms.uSurge.value = this.surgeIntensity + beatPulse * 0.45;
    this.wormholeLight.intensity =
      26 + this.surgeIntensity * 48 + beatPulse * 24 + Math.sin(elapsed * 4.5) * 6;

    // Update volumetric light shafts & backlit portal haze
    this.volumetricMat.uniforms.uTime.value = elapsed;
    this.volumetricMat.uniforms.uSurge.value = this.surgeIntensity;
    this.volumetricMat.uniforms.uBeat.value = beatPulse;
    this.volumetricShafts.forEach((s, idx) => {
      s.rotation.z += dt * (idx === 0 ? 0.14 : -0.22);
    });
    this.hazeMat.uniforms.uTime.value = elapsed;
    this.hazeMat.uniforms.uIntensity.value = 0.85 + this.surgeIntensity * 0.6 + beatPulse * 0.35;
    this.mats.empUniforms.uBeatPulse.value = beatPulse;

    // Rotate wormhole orbital rings
    this.wormholeRings.forEach((ring, idx) => {
      const dir = idx % 2 === 0 ? 1 : -1;
      ring.rotation.z += dt * (0.45 + idx * 0.25) * dir;
      ring.rotation.x = Math.sin(elapsed * 0.9 + idx) * 0.18;
      const s = 1 + this.surgeIntensity * 0.12;
      ring.scale.setScalar(s);
    });

    // Advance smoothly along the endless 3D curved trench (accelerating sharply during portal hyper-warp!)
    this.warpIntensity = Math.max(0, this.warpIntensity - dt * 0.72);
    const warpMult = 1.0 + this.warpIntensity * 2.8;
    const speed = (19 + waveIntensity * 8.5) * this.speedScale * warpMult;
    this.travelS += dt * speed;

    // Animate hyper-warp streaking light lines rushing past the camera
    if (this.warpIntensity > 0.02) {
      this.warpStreaksGroup.visible = true;
      const op = Math.min(0.88, this.warpIntensity * 1.15);
      this.warpStreaksMat.opacity = op;
      for (const child of this.warpStreaksGroup.children) {
        const m = child as THREE.Mesh;
        m.position.z += dt * (110 + this.warpIntensity * 140);
        if (m.position.z > 8) m.position.z -= 122;
        if (m.material !== this.warpStreaksMat) {
          (m.material as THREE.MeshBasicMaterial).opacity = op * 0.85;
        }
      }
    } else if (this.warpStreaksGroup.visible) {
      this.warpStreaksGroup.visible = false;
    }

    // Recycle segments that have passed cleanly behind the camera (out of FOV) back to EnvironmentPool at y = -10000
    while (
      this.activeSegments.length > 0 &&
      this.activeSegments[0].sEnd < this.travelS - SEG_LEN * 0.85
    ) {
      const old = this.activeSegments.shift()!;
      this.envPool?.releaseTrenchSegment(old);
      this.spawnNextSegment();
    }

    this.syncWorldTransforms(elapsed);
    this.megastructures.update(dt, elapsed, this.travelS, speed, this.surgeIntensity, this.curve);

    // Pulse synthwave neon strip glow to ~138 BPM (2.3 Hz)
    const beat = 0.5 + 0.5 * Math.sin(elapsed * Math.PI * 2 * 2.3);
    this.mats.cyanNeonMat.emissiveIntensity = 1.15 + beat * 0.45 + this.surgeIntensity * 0.7;
    this.mats.magentaNeonMat.emissiveIntensity =
      1.2 + (1 - beat) * 0.45 + this.surgeIntensity * 0.75;
    this.mats.amberNeonMat.emissiveIntensity = 1.15 + beat * 0.4 + this.surgeIntensity * 0.6;
  }

  /**
   * Applies distinct synthwave lighting & neon accent graphics for Levels 1, 2, and 3.
   */
  setLevelTheme(level: number, atmosphere?: LevelAtmosphere): void {
    if (atmosphere) {
      this.mats.cyanNeonMat.color.setHex(atmosphere.cyanNeon);
      this.mats.cyanNeonMat.emissive.setHex(atmosphere.cyanNeon);
      this.mats.magentaNeonMat.color.setHex(atmosphere.magentaNeon);
      this.mats.magentaNeonMat.emissive.setHex(atmosphere.magentaNeon);
      this.mats.amberNeonMat.color.setHex(atmosphere.amberNeon);
      this.mats.amberNeonMat.emissive.setHex(atmosphere.amberNeon);
      this.wormholeLight.color.setHex(atmosphere.wormholeLight);
      this.wormholeRings.forEach((ring, i) => {
        (ring.material as THREE.MeshBasicMaterial).color.setHex(
          i === 1 ? atmosphere.wormholeRingSecondary : atmosphere.wormholeRingPrimary
        );
      });
      return;
    }

    const lvl = Math.max(1, Math.min(3, Math.floor(level)));
    if (lvl === 1) {
      this.mats.cyanNeonMat.color.setHex(0x00f0ff);
      this.mats.cyanNeonMat.emissive.setHex(0x00f0ff);
      this.mats.magentaNeonMat.color.setHex(0xff1e8a);
      this.mats.magentaNeonMat.emissive.setHex(0xff1e8a);
      this.mats.amberNeonMat.color.setHex(0xffb703);
      this.mats.amberNeonMat.emissive.setHex(0xffb703);
      this.wormholeLight.color.setHex(0x9d4edd);
      this.wormholeRings.forEach((ring, i) => {
        (ring.material as THREE.MeshBasicMaterial).color.setHex(i === 1 ? 0xff1e8a : 0x00f0ff);
      });
    } else if (lvl === 2) {
      this.mats.cyanNeonMat.color.setHex(0x2cf5ff);
      this.mats.cyanNeonMat.emissive.setHex(0x2cf5ff);
      this.mats.magentaNeonMat.color.setHex(0xc44dff);
      this.mats.magentaNeonMat.emissive.setHex(0xc44dff);
      this.mats.amberNeonMat.color.setHex(0xff8c1a);
      this.mats.amberNeonMat.emissive.setHex(0xff8c1a);
      this.wormholeLight.color.setHex(0xc44dff);
      this.wormholeRings.forEach((ring, i) => {
        (ring.material as THREE.MeshBasicMaterial).color.setHex(i === 1 ? 0xff8c1a : 0xc44dff);
      });
    } else {
      this.mats.cyanNeonMat.color.setHex(0x00ffd5);
      this.mats.cyanNeonMat.emissive.setHex(0x00ffd5);
      this.mats.magentaNeonMat.color.setHex(0xff2a6d);
      this.mats.magentaNeonMat.emissive.setHex(0xff2a6d);
      this.mats.amberNeonMat.color.setHex(0xff9e1b);
      this.mats.amberNeonMat.emissive.setHex(0xff9e1b);
      this.wormholeLight.color.setHex(0xff2a6d);
      this.wormholeRings.forEach((ring, i) => {
        (ring.material as THREE.MeshBasicMaterial).color.setHex(i === 1 ? 0x00ffd5 : 0xff2a6d);
      });
    }
  }
}
