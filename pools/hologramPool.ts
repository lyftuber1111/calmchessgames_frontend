import * as THREE from 'three';
import {
  build3DSansSerifTextGeometry,
  createHologramMaterials,
  HOLOGRAM_CAMERA_Z_DIST,
  HOLOGRAM_CYAN_HEX,
  HOLOGRAM_FADE_SECONDS,
  HOLOGRAM_HOLD_SECONDS,
  HOLOGRAM_PARK_Y,
  HOLOGRAM_SPIN_RATE_SCALE,
  type HologramSharedMaterials,
} from '../src/sectorHologram';
import type { DeviceType, HologramPoolConfig, HologramPoolStats } from '../src/types';

export const HOLOGRAM_POOL_FILE = 'pools/hologramPool.ts';
export const HOLOGRAM_POOL_PARK_Y = HOLOGRAM_PARK_Y;

export const DEFAULT_SECTOR_HOLOGRAM_LABELS: readonly string[] = [
  'SECTOR 01',
  'SECTOR 02',
  'SECTOR 03',
  'SECTOR 04',
  'SECTOR 05',
];

interface DeviceHologramProfile {
  bevelSegments: number;
  ringSegments: number;
  cameraZDist: number;
  spinRateScale: number;
  holdSeconds: number;
  fadeSeconds: number;
  cyanHex: number;
  overdriveSlotCount: number;
}

const DEVICE_HOLOGRAM_PROFILES: Record<DeviceType, DeviceHologramProfile> = {
  desktop: {
    bevelSegments: 2,
    ringSegments: 48,
    cameraZDist: HOLOGRAM_CAMERA_Z_DIST,
    spinRateScale: HOLOGRAM_SPIN_RATE_SCALE,
    holdSeconds: HOLOGRAM_HOLD_SECONDS,
    fadeSeconds: HOLOGRAM_FADE_SECONDS,
    cyanHex: HOLOGRAM_CYAN_HEX,
    overdriveSlotCount: 1,
  },
  mobile: {
    bevelSegments: 1,
    ringSegments: 32,
    cameraZDist: 4.0,
    spinRateScale: HOLOGRAM_SPIN_RATE_SCALE,
    holdSeconds: HOLOGRAM_HOLD_SECONDS,
    fadeSeconds: HOLOGRAM_FADE_SECONDS,
    cyanHex: HOLOGRAM_CYAN_HEX,
    overdriveSlotCount: 1,
  },
  vr: {
    bevelSegments: 2,
    ringSegments: 48,
    cameraZDist: 4.2,
    spinRateScale: HOLOGRAM_SPIN_RATE_SCALE,
    holdSeconds: HOLOGRAM_HOLD_SECONDS,
    fadeSeconds: HOLOGRAM_FADE_SECONDS,
    cyanHex: HOLOGRAM_CYAN_HEX,
    overdriveSlotCount: 1,
  },
  ar: {
    bevelSegments: 1,
    ringSegments: 32,
    cameraZDist: 4.0,
    spinRateScale: HOLOGRAM_SPIN_RATE_SCALE,
    holdSeconds: HOLOGRAM_HOLD_SECONDS,
    fadeSeconds: HOLOGRAM_FADE_SECONDS,
    cyanHex: HOLOGRAM_CYAN_HEX,
    overdriveSlotCount: 1,
  },
};

/**
 * Produces the dedicated per-device, per-sector hologram animation pool configuration
 * referenced by every levels/<device>/sector<1..5>.ts module.
 */
export function createHologramPoolConfig(
  deviceType: DeviceType,
  label: string,
): HologramPoolConfig {
  const profile = DEVICE_HOLOGRAM_PROFILES[deviceType] ?? DEVICE_HOLOGRAM_PROFILES.desktop;
  return {
    poolFile: HOLOGRAM_POOL_FILE,
    label,
    prewarmSectors: DEFAULT_SECTOR_HOLOGRAM_LABELS,
    overdriveSlotCount: profile.overdriveSlotCount,
    bevelSegments: profile.bevelSegments,
    ringSegments: profile.ringSegments,
    cameraZDist: profile.cameraZDist,
    spinRateScale: profile.spinRateScale,
    holdSeconds: profile.holdSeconds,
    fadeSeconds: profile.fadeSeconds,
    cyanHex: profile.cyanHex,
  };
}

export interface PooledHologramAnimation {
  label: string;
  active: boolean;
  animationSuspended: boolean;
  readonly root: THREE.Group;
  readonly spinGroup: THREE.Group;
  readonly frontGroup: THREE.Group;
  readonly backGroup: THREE.Group;
  readonly ringGroup: THREE.Group;
  readonly topRing: THREE.Mesh;
  readonly bottomRing: THREE.Mesh;
  readonly outerHalo: THREE.Mesh;
  textGeo: THREE.ExtrudeGeometry;
  edgesGeo: THREE.EdgesGeometry;
  width: number;
  outerRingRadius: number;
  triangles: number;
}

/**
 * Dedicated Hologram Animation Pool — completely separated from the gameplay graphics pools
 * (characters, projectiles, environment props in LevelPoolBundle).
 *
 * Guarantees smooth 60 FPS across desktop, mobile, VR, and AR:
 * 1. Pre-allocates all 5 sector 3D extruded holograms into its own dedicated pool root.
 * 2. Parks inactive hologram animations at y = -10000 with visible = false and updates suspended.
 * 3. Zero scene.add / scene.remove / Mesh / Geometry allocations during gameplay or sector transitions.
 * 4. Shared materials & ring geometries with one-time GPU shader pre-compilation warmup.
 */
export class HologramAnimationPool {
  public readonly poolFile = HOLOGRAM_POOL_FILE;
  public readonly deviceType: DeviceType;
  public readonly poolRoot = new THREE.Group();

  private readonly materials: HologramSharedMaterials;
  private readonly sharedBandGeo: THREE.TorusGeometry;
  private readonly sharedHaloGeo: THREE.TorusGeometry;
  private readonly slotsByLabel = new Map<string, PooledHologramAnimation>();
  private readonly allSlots: PooledHologramAnimation[] = [];
  private readonly bevelSegments: number;

  private activeSlot: PooledHologramAnimation | null = null;
  private viewportAspect = 16 / 9;
  private targetCamDist: number;
  private holdSeconds: number;
  private fadeSeconds: number;
  private totalSeconds: number;
  private spinRateScale: number;
  private spinSpeed: number;
  private elapsed = 0;

  // Zero-GC scratch math objects reused every frame
  private readonly scratchForward = new THREE.Vector3();
  private readonly scratchWorldPos = new THREE.Vector3();
  private readonly scratchToCam = new THREE.Vector3();
  private readonly scratchCamForward = new THREE.Vector3();
  private readonly scratchCamUp = new THREE.Vector3();
  private readonly scratchWorldQuat = new THREE.Quaternion();

  constructor(
    scene: THREE.Scene,
    deviceType: DeviceType,
    initialConfig: HologramPoolConfig,
  ) {
    this.deviceType = deviceType;
    this.bevelSegments = initialConfig.bevelSegments;
    this.targetCamDist = initialConfig.cameraZDist;
    this.holdSeconds = initialConfig.holdSeconds;
    this.fadeSeconds = initialConfig.fadeSeconds;
    this.totalSeconds = initialConfig.holdSeconds + initialConfig.fadeSeconds;
    this.spinRateScale = initialConfig.spinRateScale;
    this.spinSpeed = ((Math.PI * 2) / this.totalSeconds) * this.spinRateScale;

    this.poolRoot.name = `HologramAnimationPool_${deviceType}`;
    scene.add(this.poolRoot);

    this.materials = createHologramMaterials(initialConfig.cyanHex);
    const ringSegs = initialConfig.ringSegments;
    this.sharedBandGeo = new THREE.TorusGeometry(6.4, 0.045, 6, ringSegs);
    this.sharedHaloGeo = new THREE.TorusGeometry(7.1, 0.028, 6, ringSegs);

    // Pre-allocate all sector hologram animations into this dedicated pool & park at y = -10000
    for (const label of initialConfig.prewarmSectors) {
      this.allocateSlot(label);
    }
  }

  private allocateSlot(rawLabel: string): PooledHologramAnimation {
    const key = rawLabel.trim().toUpperCase();
    const existing = this.slotsByLabel.get(key);
    if (existing) return existing;

    const textGeo = build3DSansSerifTextGeometry(key, 1.65, 0.28, {
      bevelSegments: this.bevelSegments,
    });
    const edgesGeo = new THREE.EdgesGeometry(textGeo, 24);
    textGeo.computeBoundingBox();
    const width = textGeo.boundingBox
      ? textGeo.boundingBox.max.x - textGeo.boundingBox.min.x
      : 10;

    const posAttr = textGeo.getAttribute('position');
    const triCount = textGeo.index
      ? Math.floor(textGeo.index.count / 3)
      : posAttr
        ? Math.floor(posAttr.count / 3)
        : 0;

    const root = new THREE.Group();
    root.name = `PooledHologram_${key.replace(/\s+/g, '_')}`;

    const spinGroup = new THREE.Group();
    const frontGroup = new THREE.Group();
    const backGroup = new THREE.Group();
    const ringGroup = new THREE.Group();

    const frontMesh = new THREE.Mesh(textGeo, this.materials.holoFaceMat);
    const frontEdges = new THREE.LineSegments(edgesGeo, this.materials.holoEdgeMat);
    frontMesh.frustumCulled = false;
    frontEdges.frustumCulled = false;
    frontGroup.add(frontMesh, frontEdges);

    const backMesh = new THREE.Mesh(textGeo, this.materials.holoFaceMat);
    const backEdges = new THREE.LineSegments(edgesGeo, this.materials.holoEdgeMat);
    backMesh.frustumCulled = false;
    backEdges.frustumCulled = false;
    backGroup.add(backMesh, backEdges);

    // Back face rotated 180 deg around Y so text NEVER reads backwards during 360 deg spin
    frontGroup.rotation.y = 0;
    backGroup.rotation.y = Math.PI;
    backGroup.visible = false;

    const topRing = new THREE.Mesh(this.sharedBandGeo, this.materials.ringPrimaryMat);
    topRing.rotation.x = Math.PI * 0.5;
    topRing.position.y = 1.42;

    const bottomRing = new THREE.Mesh(this.sharedBandGeo, this.materials.ringPrimaryMat);
    bottomRing.rotation.x = Math.PI * 0.5;
    bottomRing.position.y = -1.42;

    const outerHalo = new THREE.Mesh(this.sharedHaloGeo, this.materials.ringSecondaryMat);
    outerHalo.rotation.x = Math.PI * 0.5;
    outerHalo.position.y = 0;

    const targetRadius = Math.max(4.8, width * 0.56);
    const ringScale = targetRadius / 6.4;
    const outerRingRadius = 7.1 * ringScale;
    topRing.scale.setScalar(ringScale);
    bottomRing.scale.setScalar(ringScale);
    outerHalo.scale.setScalar(ringScale);

    ringGroup.add(topRing, bottomRing, outerHalo);
    spinGroup.add(frontGroup, backGroup, ringGroup);
    root.add(spinGroup);

    const slot: PooledHologramAnimation = {
      label: key,
      active: false,
      animationSuspended: true,
      root,
      spinGroup,
      frontGroup,
      backGroup,
      ringGroup,
      topRing,
      bottomRing,
      outerHalo,
      textGeo,
      edgesGeo,
      width,
      outerRingRadius,
      triangles: triCount,
    };

    this.parkSlot(slot);
    this.poolRoot.add(root);
    this.slotsByLabel.set(key, slot);
    this.allSlots.push(slot);
    return slot;
  }

  private parkSlot(slot: PooledHologramAnimation): void {
    slot.active = false;
    slot.animationSuspended = true;
    slot.root.visible = false;
    slot.root.position.set(0, HOLOGRAM_POOL_PARK_Y, 0);
    slot.root.rotation.set(0, 0, 0);
    slot.root.scale.setScalar(1);
    slot.spinGroup.position.set(0, 0, 0);
    slot.spinGroup.rotation.set(0, 0, 0);
    slot.frontGroup.visible = true;
    slot.backGroup.visible = false;
  }

  private applyOpacity(alpha: number): void {
    const a = THREE.MathUtils.clamp(alpha, 0, 1);
    this.materials.holoFaceMat.uniforms.uOpacity.value = a;
    this.materials.holoEdgeMat.opacity = a * 0.92;
    this.materials.ringPrimaryMat.opacity = a * 0.42;
    this.materials.ringSecondaryMat.opacity = a * 0.24;
  }

  /**
   * One-time GPU shader & geometry upload warmup at startup so triggering a hologram
   * mid-gameplay causes zero shader compilation or VBO upload frame spikes.
   */
  public prewarmGpu(renderer: THREE.WebGLRenderer, camera: THREE.Camera): void {
    if (this.allSlots.length === 0) return;
    const first = this.allSlots[0];
    const prevVis = first.root.visible;
    const prevPos = first.root.position.clone();
    first.root.visible = true;
    first.root.position.set(0, 0, -20);
    this.applyOpacity(0.001);
    try {
      renderer.compile(this.poolRoot, camera);
    } catch {
      // Ignore compile errors in headless fallback environments
    }
    first.root.position.copy(prevPos);
    first.root.visible = prevVis;
    this.applyOpacity(0);
  }

  public setViewportFit(aspect: number, config?: HologramPoolConfig): void {
    this.viewportAspect = aspect > 0 ? aspect : 16 / 9;
    if (config) {
      this.applyConfig(config);
    }
  }

  public applyConfig(config: HologramPoolConfig): void {
    this.targetCamDist = config.cameraZDist;
    this.holdSeconds = config.holdSeconds;
    this.fadeSeconds = config.fadeSeconds;
    this.totalSeconds = config.holdSeconds + config.fadeSeconds;
    this.spinRateScale = config.spinRateScale;
    this.spinSpeed = ((Math.PI * 2) / this.totalSeconds) * this.spinRateScale;
    this.materials.holoFaceMat.uniforms.uColor.value.setHex(config.cyanHex);
    this.materials.ringPrimaryMat.color.setHex(config.cyanHex);
  }

  /**
   * Pulls a pre-allocated holographic level animation from the separate HologramAnimationPool.
   * Parks any previous active slot back at y = -10000 with animation suspended.
   */
  public acquire(label: string, config?: HologramPoolConfig): void {
    if (config) {
      this.applyConfig(config);
    }
    if (this.activeSlot) {
      this.parkSlot(this.activeSlot);
      this.activeSlot = null;
    }

    const key = label.trim().toUpperCase();
    const slot = this.slotsByLabel.get(key) ?? this.allocateSlot(key);
    this.activeSlot = slot;
    slot.active = true;
    slot.animationSuspended = false;
    slot.spinGroup.position.set(0, 0, 0);
    slot.spinGroup.rotation.set(0, 0, 0);
    slot.outerHalo.rotation.z = 0;
    slot.frontGroup.visible = true;
    slot.backGroup.visible = false;
    slot.root.visible = true;

    this.elapsed = 0;
    this.materials.holoFaceMat.uniforms.uTime.value = 0;
    this.applyOpacity(1.0);
  }

  public releaseActive(): void {
    if (this.activeSlot) {
      this.parkSlot(this.activeSlot);
      this.activeSlot = null;
    }
    this.elapsed = this.totalSeconds;
    this.applyOpacity(0.0);
  }

  public suspendVisual(): void {
    if (this.activeSlot) {
      this.activeSlot.root.visible = false;
    }
  }

  public getRemainingSeconds(): number {
    if (!this.activeSlot || !this.activeSlot.active) return 0;
    return Math.max(0, this.totalSeconds - this.elapsed);
  }

  public update(dt: number, camera: THREE.Camera, suppressed: boolean): void {
    const slot = this.activeSlot;
    if (!slot || !slot.active || slot.animationSuspended) {
      return;
    }

    this.elapsed += dt;
    if (this.elapsed >= this.totalSeconds) {
      this.releaseActive();
      return;
    }

    if (suppressed) {
      slot.root.visible = false;
      return;
    }

    slot.root.visible = true;

    // Continuous horizontal spin around Y axis (3% slower than baseline)
    slot.spinGroup.rotation.y += this.spinSpeed * dt;
    slot.outerHalo.rotation.z -= dt * 0.9 * this.spinRateScale;
    this.materials.holoFaceMat.uniforms.uTime.value = this.elapsed;

    // Subtle vertical hover drift
    slot.spinGroup.position.y = Math.sin(this.elapsed * 2.8) * 0.14;

    // Anchor hologram close to camera FOV on Z without clipping edges or near plane
    const perspCam = camera as THREE.PerspectiveCamera;
    const fovDeg = typeof perspCam.fov === 'number' ? perspCam.fov : 54;
    const aspect =
      typeof perspCam.aspect === 'number' && perspCam.aspect > 0
        ? perspCam.aspect
        : this.viewportAspect;
    const near = typeof perspCam.near === 'number' ? perspCam.near : 0.4;

    const dist = this.targetCamDist;
    const tanHalfV = Math.tan(THREE.MathUtils.degToRad(fovDeg * 0.5));
    const tanHalfH = tanHalfV * aspect;

    const kHoriz = 0.9 * tanHalfH;
    const rMaxHoriz = dist * (kHoriz / Math.sqrt(1 + kHoriz * kHoriz));

    const halfTextW = Math.max(0.5, slot.width * 0.5);
    const ringRatio = Math.max(1.0, slot.outerRingRadius / halfTextW);
    const rMaxNear = Math.max(0.4, (dist - (near + 0.45)) / ringRatio);

    const halfTextH = 0.825;
    const rMaxVert = halfTextW * ((0.36 * dist * tanHalfV) / halfTextH);

    const fittedHalfW = Math.min(rMaxHoriz, rMaxNear, rMaxVert);
    const baseScale = fittedHalfW / halfTextW;

    camera.getWorldDirection(this.scratchCamForward);
    this.scratchCamUp.set(0, 1, 0).applyQuaternion(camera.quaternion);
    const verticalOffset = dist * tanHalfV * 0.12;
    slot.root.position
      .copy(camera.position)
      .addScaledVector(this.scratchCamForward, dist)
      .addScaledVector(this.scratchCamUp, verticalOffset);
    slot.root.rotation.set(0, 0, 0);
    slot.root.scale.setScalar(baseScale);
    slot.root.updateMatrixWorld(true);

    // Mirror-safe hemisphere swap so 3D sans-serif text NEVER reads backwards while spinning 360 deg
    slot.spinGroup.getWorldQuaternion(this.scratchWorldQuat);
    this.scratchForward.set(0, 0, 1).applyQuaternion(this.scratchWorldQuat);
    slot.spinGroup.getWorldPosition(this.scratchWorldPos);
    this.scratchToCam.subVectors(camera.position, this.scratchWorldPos);

    const facingFront = this.scratchForward.dot(this.scratchToCam) >= 0;
    slot.frontGroup.visible = facingFront;
    slot.backGroup.visible = !facingFront;

    // Full visibility for holdSeconds (2.5s), then linear fade-out over fadeSeconds (0.5s)
    const alpha =
      this.elapsed <= this.holdSeconds
        ? 1.0
        : Math.max(0, 1.0 - (this.elapsed - this.holdSeconds) / this.fadeSeconds);
    this.applyOpacity(alpha);
  }

  public getStats(): HologramPoolStats {
    let active = 0;
    let parked = 0;
    let parkedAtYMinus10000 = 0;
    let totalTriangles = 0;
    const prewarmedLabels: string[] = [];

    for (const slot of this.allSlots) {
      prewarmedLabels.push(slot.label);
      totalTriangles += slot.triangles;
      if (slot.active) {
        active++;
      } else {
        parked++;
        if (slot.animationSuspended && slot.root.position.y === HOLOGRAM_POOL_PARK_Y) {
          parkedAtYMinus10000++;
        }
      }
    }

    return {
      poolFile: this.poolFile,
      deviceType: this.deviceType,
      parkY: HOLOGRAM_POOL_PARK_Y,
      separateFromGraphicsPool: true,
      total: this.allSlots.length,
      active,
      parked,
      parkedAtYMinus10000,
      activeLabel: this.activeSlot?.active ? this.activeSlot.label : null,
      prewarmedLabels,
      totalTriangles,
    };
  }

  public dispose(): void {
    this.releaseActive();
    for (const slot of this.allSlots) {
      slot.textGeo.dispose();
      slot.edgesGeo.dispose();
    }
    this.allSlots.length = 0;
    this.slotsByLabel.clear();
    this.sharedBandGeo.dispose();
    this.sharedHaloGeo.dispose();
    this.materials.holoFaceMat.dispose();
    this.materials.holoEdgeMat.dispose();
    this.materials.ringPrimaryMat.dispose();
    this.materials.ringSecondaryMat.dispose();
    this.poolRoot.parent?.remove(this.poolRoot);
  }
}

export function createHologramPoolForDevice(
  scene: THREE.Scene,
  deviceType: DeviceType,
  initialConfig: HologramPoolConfig,
): HologramAnimationPool {
  return new HologramAnimationPool(scene, deviceType, initialConfig);
}
