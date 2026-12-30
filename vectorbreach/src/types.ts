import type * as THREE from 'three';

export type GameScreen = 'title' | 'playing' | 'paused' | 'gameover';

export type EnemyKind =
  | 'sentinel'
  | 'torpedo'
  | 'stealth'
  | 'interceptor'
  | 'rail_striders'
  | 'aegis_weavers'
  | 'splitter_swarms'
  | 'null_siphons'
  | 'sector_boss';

export type ManeuverPhase =
  | 'vertical_pre_surge'
  | 'tilt_forward_surge'
  | 'return_vertical_fwd'
  | 'tilt_back_pullback'
  | 'return_vertical_back'
  | 'flank_approach'
  | 'flank_sweep'
  | 'telegraph_lock'
  | 'burst_fire';

export type GateType = 'solid' | 'cracked_core' | 'scanner_sweep';

export type LaserGridPattern =
  | 'left_open'
  | 'right_open'
  | 'center_open'
  | 'high_gap'
  | 'low_gap'
  | 'sweep'
  | 'core_center'
  | 'core_left'
  | 'core_right'
  | 'scanner_horizontal'
  | 'scanner_vertical';

export type BoltPoolKind = 'playerBolt' | 'parryBolt' | 'enemyBolt' | 'enemyRing';
export type ParryableAttackKind = 'plasma_orb' | 'laser_ring';

export interface ProceduralEnemyRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  clawPivot: THREE.Group;
  stunRing: THREE.Object3D;
  thrusterMats: THREE.MeshStandardMaterial[];
  reverseThrusterMats: THREE.MeshStandardMaterial[];
  eyeCoreMat: THREE.MeshStandardMaterial;
  telegraphGroup?: THREE.Group;
  allMaterials: THREE.Material[];
}

export interface PooledEnemy {
  id: number;
  kind: EnemyKind;
  mesh: THREE.Group;
  rig: ProceduralEnemyRig;
  stunRing: THREE.Object3D;
  hp: number;
  maxHp: number;
  radius: number;
  speed: number;
  localX: number;
  localY: number;
  dist: number;
  baseX: number;
  baseY: number;
  phase: number;
  ampX: number;
  ampY: number;
  fireTimer: number;
  chargeGlow: number;
  stunTimer: number;
  cloakTimer: number;
  cloaked: boolean;
  hoverZ: number;
  maneuverPhase: ManeuverPhase;
  maneuverTimer: number;
  maneuverDuration: number;
  pitchRad: number;
  rollRad: number;
  yawRad: number;
  pullbackDist: number;
  evadeShiftX: number;
  evadeShiftY: number;
  hasEnteredEngagement: boolean;
  torpedoPulledBack: boolean;
  prevTrailPos: THREE.Vector3;
  flankSide?: number;
  flankTargetDist?: number;
  flankTargetY?: number;
  telegraphActive?: boolean;
  telegraphTimer?: number;
  telegraphDuration?: number;
  lockTargetX?: number;
  lockTargetY?: number;
  burstRemaining?: number;
  burstCooldown?: number;
  burstShotIndex?: number;
  active: boolean;
  inPool: boolean;
  physicsEnabled: boolean;
  movementEnabled: boolean;
  sfxEnabled?: boolean;
  vfxEnabled?: boolean;
  sfxOwnerId?: string;
  spawnGraceTimer?: number;
}

export interface EnemyUpdateContext {
  elapsed: number;
  wave: number;
  playerX: number;
  playerY: number;
  shieldActive: boolean;
  engagementDist: number;
  wormholeDist: number;
  trenchHalfW: number;
  trenchHalfH: number;
  syncCurveTransform: (enemy: PooledEnemy) => void;
  fireEnemyLaser: (enemy: PooledEnemy) => void;
  fireInterceptorBurstRound?: (
    enemy: PooledEnemy,
    muzzleWorld: THREE.Vector3,
    targetWorld: THREE.Vector3,
    parryable: boolean
  ) => void;
  getCurvatureAtDist?: (dist: number) => number;
  emitTorpedoTrail: (enemy: PooledEnemy) => void;
  emitInterceptorTrail?: (enemy: PooledEnemy) => void;
}

export interface EnemySnapshot {
  id: number;
  kind: EnemyKind;
  x: number;
  y: number;
  z: number;
  pitchDeg: number;
  rollDeg?: number;
  phase: ManeuverPhase;
  inRange: boolean;
  stunned?: boolean;
  hittable?: boolean;
  telegraphing?: boolean;
}

export interface LaserArraySnapshot {
  pattern: LaserGridPattern;
  gateType: GateType;
  dist: number;
  safeCenterX: number;
  safeCenterY: number;
  resolved: boolean;
  breached?: boolean;
  breachPhase?: 'intact' | 'imploding' | 'shattered';
  coreHp?: number;
  coreMaxHp?: number;
}

export interface PlayerSnapshot {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  yaw: number;
  pitch: number;
  shieldActive: boolean;
  parryWindow: boolean;
  isDashing: boolean;
  invulnerable: boolean;
  aimNormX: number;
  aimNormY: number;
  gridCol: number;
  gridRow: number;
  gridCellSize: number;
  isFiring?: boolean;
  shotsFired?: number;
}

export type DeviceType = 'desktop' | 'mobile' | 'vr' | 'ar';

export interface DeviceTweaks {
  fov: number;
  maxPixelRatio: number;
  bloomStrength: number;
  bloomRadius: number;
  bloomThreshold: number;
  trenchSpeedScale: number;
  enemySpeedScale: number;
  aimAssistScale: number;
  particleScale: number;
  activeSegmentCount: number;
  segmentPoolPerType: number;
  laserArrayPoolPerPattern: number;
  fogDensity: number;
  shadowMapSize: number;
  textureSize: number;
  textureQuality: number;
  xrMode: 'none' | 'immersive-vr' | 'immersive-ar';
  passthroughAlpha: boolean;
}

export interface LevelAtmosphere {
  fogColor: number;
  cyanNeon: number;
  magentaNeon: number;
  amberNeon: number;
  wormholeLight: number;
  wormholeRingPrimary: number;
  wormholeRingSecondary: number;
}

export interface MobileFullscreenConfig {
  enabled: boolean;
  autoFullscreenOnSplash: boolean;
  autoFullscreenOnLaunch: boolean;
  exitOnXButton: boolean;
  xButtonReturnUrl: string;
  swipeLeftTogglesFullscreen: boolean;
}

export interface MobileControlsConfig {
  tapLowerLeftPadTriggersParry: boolean;
  tapOutsidePadsTriggersEmp: boolean;
  tiltLeftRightMovesPlayer: boolean;
  tiltUpDownMovesPlayer: boolean;
  tiltVerticalMaxSpeed?: number;
  tiltVerticalResponseRate?: number;
  tiltVerticalDeadzoneDeg?: number;
  tiltVerticalFullAngleDeg?: number;
}

export interface MobileFullscreenStateSnapshot {
  enabled: boolean;
  active: boolean;
  nativeActive: boolean;
  fallbackActive: boolean;
  autoFullscreenOnSplash: boolean;
  autoFullscreenOnLaunch: boolean;
  exitOnXButton: boolean;
  xButtonReturnUrl: string;
  swipeLeftTogglesFullscreen: boolean;
}

export interface LevelConfig {
  levelNumber: number;
  levelName: string;
  title: string;
  deviceType: DeviceType;
  poolFile: string;
  imagesDir: string;
  assets: {
    models: {
      playerBlaster: string;
      shieldProjector: string;
    };
    textures: {
      hullMetalMap: string;
      hullMetalNormal: string;
      hullMetalRoughness: string;
      trenchWallMap: string;
      trenchWallNormal: string;
      trenchWallRoughness: string;
      trenchFloorMap: string;
      trenchFloorNormal: string;
      trenchFloorRoughness: string;
    };
  };
  deviceTweaks: DeviceTweaks;
  mobileFullscreen?: MobileFullscreenConfig;
  mobileControls?: MobileControlsConfig;
  atmosphere: LevelAtmosphere;
  enemies: {
    regular: EnemyKind[];
    boss: EnemyKind;
  };
}

export interface SfxControllerLike {
  setOwnerSfxEnabled(ownerId: string | null | undefined, enabled: boolean): void;
  stopOwnerSfx(ownerId: string | null | undefined): void;
  isOwnerSfxEnabled?(ownerId: string | null | undefined): boolean;
}

export interface EnvironmentPoolLike {
  setSfxController?(sfxController: SfxControllerLike | null): void;
  isPositionInFov?(
    worldPos: THREE.Vector3,
    radius: number,
    frustum?: THREE.Frustum | null,
    maxDist?: number
  ): boolean;
  registerTrenchSegment(type: string, seg: unknown): void;
  hasFreeTrenchSegment(type: string): boolean;
  acquireTrenchSegment<T = unknown>(type: string): T | null;
  releaseTrenchSegment(seg: unknown): void;
  registerLaserArray(pattern: string, arr: unknown): void;
  acquireLaserArray<T = unknown>(pattern: string): T | null;
  releaseLaserArray(arr: unknown): void;
  registerEnvironmentProp?(kind: string, prop: unknown): void;
  acquireEnvironmentProp?<T = unknown>(kind: string): T | null;
  releaseEnvironmentProp?(prop: unknown): void;
  syncPropVisibilityWithFov?(
    prop: unknown,
    worldPos: THREE.Vector3,
    radius: number,
    frustum?: THREE.Frustum | null,
    maxDist?: number
  ): boolean;
  syncInstancedEnvState?(
    entry: unknown,
    x: number,
    y: number,
    z: number,
    radius: number,
    frustum?: THREE.Frustum | null,
    maxDist?: number
  ): boolean;
  releaseAll(): void;
  getStats(): {
    active: number;
    pooled: number;
    total: number;
    sfxActive?: number;
    sfxMuted?: number;
    parkY: number;
    trenchSegments: { active: number; pooled: number; total: number };
    laserArrays: { active: number; pooled: number; total: number };
    environmentProps?: { active: number; pooled: number; total: number };
  };
}

export interface LevelPoolLike {
  levelNumber: number;
  levelName: string;
  deviceType: DeviceType;
  poolFile: string;
  imagesDir: string;
  preloaded: boolean;
  activeEnemies: PooledEnemy[];
  environment: EnvironmentPoolLike;
  environmentRoot?: THREE.Group;
  characterRoot?: THREE.Group;
  projectileRoot?: THREE.Group;
  setSfxController?(sfxController: SfxControllerLike | null): void;
  setLevelActive?(isActive: boolean): void;
  preload(): void;
  acquireEnemy(
    kind: EnemyKind,
    id: number,
    wave: number,
    spawnX: number,
    spawnY: number,
    spawnDist: number
  ): PooledEnemy;
  releaseEnemy(enemy: PooledEnemy): void;
  detachEnemyForDeflection(enemy: PooledEnemy): void;
  updateEnemy(
    enemy: PooledEnemy,
    dt: number,
    ctx: EnemyUpdateContext,
    frustum?: THREE.Frustum | null
  ): string;
  releaseAllEnemies(): void;
  getEnemyBasePoints(kind: EnemyKind): number;
  acquireBoltMesh(kind: BoltPoolKind): THREE.Object3D;
  releaseBoltMesh(kind: BoltPoolKind, mesh: THREE.Object3D): void;
  acquireTimingRingMesh(): THREE.Mesh;
  releaseTimingRingMesh(mesh: THREE.Mesh): void;
  acquireSuperBeamMesh(): THREE.Group;
  releaseSuperBeamMesh(group: THREE.Group): void;
  acquireParticleMesh(colorHex: number): THREE.Mesh;
  releaseParticleMesh(mesh: THREE.Mesh): void;
  acquireHexParticleMesh(colorHex?: number): THREE.Mesh;
  releaseHexParticleMesh(mesh: THREE.Mesh): void;
  acquireEmpWaveMesh(): THREE.Group;
  releaseEmpWaveMesh(group: THREE.Group): void;
  isProjectileOutOfView(
    pos: THREE.Vector3,
    bounds?: { wormholeDist?: number; trenchHalfW?: number; trenchHalfH?: number },
    frustum?: THREE.Frustum | null,
    radius?: number
  ): boolean;
  releaseAll(): void;
  getStats(): PoolStatsSnapshot;
}

export interface PoolModuleLike {
  POOL_PARK_Y: number;
  POOL_CONFIG: Record<string, unknown>;
  createLevelPool: (
    scene: THREE.Scene,
    assets: unknown,
    options?: {
      createEmpDomeMaterial?: () => THREE.ShaderMaterial;
      sfxController?: SfxControllerLike;
    }
  ) => LevelPoolLike;
}

export interface BootConfig {
  deviceType: DeviceType;
  levels: Record<number, LevelConfig>;
  poolModules: Record<number, PoolModuleLike>;
}

export interface PoolStatsSnapshot {
  preloaded: boolean;
  parkY: number;
  separatePools?: boolean;
  levelNumber?: number;
  levelName?: string;
  deviceType?: DeviceType;
  poolFile?: string;
  imagesDir?: string;
  characters?: {
    active: number;
    pooled: number;
    total: number;
    sfxActive?: number;
    sfxMuted?: number;
    parkY: number;
    byKind: Record<string, { active: number; pooled: number; total: number }>;
  };
  projectiles?: {
    active: number;
    pooled: number;
    total: number;
    vfxActive?: number;
    vfxDisabled?: number;
    sfxActive?: number;
    sfxMuted?: number;
    parkY: number;
    bolts: Record<string, { active: number; pooled: number; total: number }>;
    timingRings: { active: number; pooled: number; total: number };
    superBeams: { active: number; pooled: number; total: number };
    particles: { active: number; pooled: number; total: number };
    hexParticles: { active: number; pooled: number; total: number };
    empWaves: { active: number; pooled: number; total: number };
  };
  environment?: {
    active: number;
    pooled: number;
    total: number;
    sfxActive?: number;
    sfxMuted?: number;
    parkY: number;
    trenchSegments: { active: number; pooled: number; total: number };
    laserArrays: { active: number; pooled: number; total: number };
    environmentProps?: { active: number; pooled: number; total: number };
  };
  enemies: {
    active: number;
    pooled: number;
    total: number;
    sfxActive?: number;
    sfxMuted?: number;
    byKind: Record<string, { active: number; pooled: number; total: number }>;
  };
  particles: {
    active: number;
    pooled: number;
    total: number;
  };
  hexParticles?: {
    active: number;
    pooled: number;
    total: number;
  };
}

export interface GameState {
  screen: GameScreen;
  deviceType: DeviceType;
  activeLevelConfig?: {
    levelName: string;
    poolFile: string;
    imagesDir: string;
    fov: number;
    maxPixelRatio: number;
    trenchSpeedScale: number;
    enemySpeedScale: number;
  };
  score: number;
  highScore: number;
  lives: number;
  hull: number;
  maxHull: number;
  shieldEnergy: number;
  maxShieldEnergy: number;
  multiplier: number;
  maxMultiplierReached: number;
  hitStreak: number;
  empCooldown: number;
  empMaxCooldown: number;
  dashCooldown: number;
  dashMaxCooldown: number;
  tiltEnabled: boolean;
  level: number;
  maxLevels: number;
  wave: number;
  waveInLevel: number;
  wavesPerLevel: number;
  bossActive: boolean;
  hologramActive: boolean;
  hologramText: string;
  hologramRemaining: number;
  enemiesRemaining: number;
  kills: number;
  parries: number;
  muted: boolean;
  trenchSegment?: string;
  travelDistance?: number;
  parryableInWindow?: boolean;
  parryableAttackCount?: number;
  hitStopActive?: boolean;
  bucklerFlashActive?: boolean;
  activeSuperBeams?: number;
  activeEmpWaves?: number;
  stunnedEnemies?: number;
  player: PlayerSnapshot;
  activeEnemies?: EnemySnapshot[];
  activeLaserArrays?: LaserArraySnapshot[];
  pool?: PoolStatsSnapshot;
  mobileFullscreen?: MobileFullscreenStateSnapshot;
  mobileControls?: MobileControlsConfig;
}

export interface GameHandle {
  state: GameState;
  sim(seconds: number): void;
  start(): void;
  restart(): void;
  pause(): void;
  resume(): void;
  toggleMute(): boolean;
  triggerEmp(): void;
  triggerDash?(dx?: number, dy?: number): boolean;
  spawnLaserArray?(pattern?: LaserGridPattern, dist?: number): void;
  spawnParryableAttack?(kind?: ParryableAttackKind, dist?: number): void;
  spawnInterceptor?(dist?: number): void;
  spawnEnemy?(kind: EnemyKind, dist?: number): void;
  startLevel?(level: number): void;
  triggerParry?(): boolean;
  setAim?(nx: number, ny: number): void;
  activateSplashFullscreen?(): boolean;
  enterMobileFullscreen?(reason?: string): Promise<unknown>;
  exitMobileFullscreen?(reason?: string): Promise<unknown>;
  toggleMobileFullscreen?(reason?: string): Promise<unknown>;
  exitFullscreenAndReturnHome?(reason?: string): Promise<unknown>;
}

declare global {
  interface Window {
    game?: GameHandle;
    Pool0?: unknown;
    __VECTOR_BREACH_BOOT__?: Record<string, unknown>;
    __VECTOR_BREACH_BOOTSTRAP__?: (bootConfig?: BootConfig) => Promise<void>;
  }
}
