import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import type { DeviceLevelDefinition, DeviceLevelPack } from '../levels/levelTypes';
import {
  createHologramPoolForDevice,
  createLevelPoolForDevice,
  EnvironmentPools,
  HologramAnimationPool,
  LevelPoolBundle,
  ProceduralUnitPool,
  VfxPool,
  type PoolBuildContext,
  type PooledAegisTank,
  type PooledBossEntity,
  type PooledBossPort,
  type PooledEnemyBolt,
  type PooledEnemyEntity,
  type PooledEnvironmentProp,
  type PooledHeliosArtillery,
  type PooledLaserHazard,
  type PooledPlayerBolt,
  type PooledRailStrider,
} from '../pools/index';
import { ArcadeAudio } from './audio';
import { setGunshipEnvMap } from './gunship';
import { mergeStaticMeshesByMaterial } from './meshMerge';
import { cloneAssetModel, type LoadedAssets } from './models';
import { loadSaveData, persistSaveData, registerAutoSave } from './platform';
import {
  buildObsidianTwinValkyriesBoss,
  type TwinValkyriesBossRig,
} from './proceduralCharacters';
import { ModularEnemyManager } from './modularEnemyManager';
import { FloatingOverclockCards } from './floatingOverclockCards';
import {
  buildBossRimLightRig,
  buildDreadnoughtMk1Rig,
  buildHyperionCitadelRig,
  buildLeviathanSerpentRig,
  buildSingularityOmegaRig,
  type BossRimLightRig,
  type DreadnoughtMk1Rig,
  type HyperionCitadelRig,
  type LeviathanSerpentRig,
  type SingularityOmegaRig,
} from './sectorBossRigs';
import { pickUpgradeChoices, type SectorConfig } from './sectors';
import { HOLOGRAM_TOTAL_SECONDS } from './sectorHologram';
import type {
  DeviceType,
  GameScreen,
  GameStateSnapshot,
  HazardKind,
  HologramPoolStats,
  LevelPoolStats,
  OverclockUpgradeDef,
  OverclockUpgradeId,
  TelemetrySnapshot,
} from './types';

// --- Tunable Arcade Constants (Calibrated in Meters — Zero-Clipping 1920x1080 Safe Bounds) ---
const DECK_HALF_WIDTH = 9.2;
const PLAYER_Y_MIN = 0.22;
const PLAYER_Y_MAX = 4.4;
const PLAYER_DEFAULT_Z = 8.4;
const PLAYER_Z_MIN = 1.8;
const PLAYER_Z_MAX = 12.2;
const PLAYER_HEIGHT_STANDING = 1.8;
const PLAYER_HEIGHT_DUCKING = 1.8 * 0.55; // 45% vertical hitbox reduction when ducking (+24° crouch-tuck)
const PLAYER_MOVE_SPEED = 18.5;
const PLAYER_VERTICAL_SPEED = 15.0;
const PLAYER_DEPTH_SPEED = 16.0;
const DODGE_SPEED = 36.0;
const DODGE_DURATION = 0.45;
const DODGE_COOLDOWN = 0.68;
const GRAZE_DISTANCE_METERS = 0.8;
const MAX_COMBO_MULTIPLIER = 24;
const SHIELD_RECHARGE_TIME = 5.5;
const SHIELD_BASE_MAX_CHARGES = 2;
const SHIELD_PULSE_DURATION = 0.28;
const SHIELD_PULSE_COOLDOWN = 1.15;
const RAIL_CHARGE_TIME = 0.92;
const RAIL_MIN_FIRE_CHARGE = 0.85;
const BLASTER_COOLDOWN = 0.115;
const SPREAD_COOLDOWN = 0.13;
const SPREAD_HEAT_DURATION = 5.0;
const SPREAD_COOLDOWN_DURATION = 10.0;
const SPREAD_PASSIVE_COOL_RATE = 0.35;
const SPREAD_VENT_MIN_HEAT = 0.8;
const SPREAD_VENT_MAX_HEAT = 0.99;
const SPREAD_BOLT_SPEED = 84;
const SPREAD_BOLT_DAMAGE = 1.15;
const SPREAD_BOLT_HOMING_RATE = 3.8;
const MAX_LIVES = 3;
const BOSS_TIME_LIMIT = 45.0;
const ENEMY_PROXIMITY_BUFFER = 1.45;
const ENEMY_DETECT_EXTRA = 2.0;
const ENEMY_MIN_HARD_GAP = 0.75;
const ENEMY_BOLT_TURN_RATE = 0.92;
const ENEMY_BOLT_MAX_TURN_RATE = 1.12;
const ENEMY_BOLT_HOMING_CUTOFF_Z = 5.5;
const ENEMY_BOLT_HOMING_BREAK_DIST = 7.8;
const ENEMY_MISSILE_TURN_RATE = 1.05;
const ENEMY_MISSILE_BREAK_DIST = 7.5;
const ENEMY_MISSILE_CUTOFF_Z = 5.2;
const MAX_ENEMY_BOLTS = 24;
const WAVES_PER_SECTOR = 3;

// Prompt c: Exact Forward/Backward Pitch & Left/Right Banking Lookup Tables (degrees)
const PITCH_TILT_TABLE = {
  neutral: 8,
  duck: 24,
  jumpLaunch: -14,
  apex: 0,
  diveTouchdown: 10,
  railRecoilKick: -12, // Sharp -12° pitch kickback on Rail Gun fire
} as const;

const BANK_TILT_TABLE = {
  strafeMaxDeg: 22,
  driftDeg: 24,
} as const;

const RAIL_RECOIL_DURATION = 0.25; // Smooth 0.25s spring return after -12° kickback

const ChromaticAberrationShader = {
  uniforms: {
    tDiffuse: { value: null },
    uAmount: { value: 0.0 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uAmount;
    varying vec2 vUv;
    void main() {
      if (uAmount <= 0.0001) {
        gl_FragColor = texture2D(tDiffuse, vUv);
        return;
      }
      vec2 dir = vUv - vec2(0.5);
      vec2 off = dir * uAmount;
      float r = texture2D(tDiffuse, vUv + off).r;
      float g = texture2D(tDiffuse, vUv).g;
      float b = texture2D(tDiffuse, vUv - off).b;
      gl_FragColor = vec4(r, g, b, 1.0);
    }
  `,
};

type PlayerBolt = PooledPlayerBolt;
type EnemyBolt = PooledEnemyBolt;
type EnemyEntity = PooledEnemyEntity;
type LaserGridHazard = PooledLaserHazard;
type BossThermalPort = PooledBossPort;
type BossEntity = PooledBossEntity;

interface Particle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  scaleStart: number;
  scaleEnd: number;
}

interface RailBeamVfx {
  group: THREE.Group;
  life: number;
  maxLife: number;
}

interface DodgeGhost {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
}

interface ExpandingVfx {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
  scaleStart: number;
  scaleEnd: number;
  moveZ?: number;
}

export class TitanDriftGame {
  private canvas: HTMLCanvasElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private composer: EffectComposer;
  private bloomPass: UnrealBloomPass;
  private chromaPass: ShaderPass;
  private chromaTimer = 0;
  private timer = new THREE.Timer();
  private assets: LoadedAssets;
  public audio: ArcadeAudio;
  private onStateChange: (snapshot: GameStateSnapshot) => void;
  private deviceLevelPack: DeviceLevelPack;
  private activeLevelDef: DeviceLevelDefinition;
  private levelPools!: LevelPoolBundle;
  private environmentPools!: EnvironmentPools;
  private vfxPool!: VfxPool;
  private unitPool!: ProceduralUnitPool;
  private modularEnemies!: ModularEnemyManager;
  private floatingOverclockCards!: FloatingOverclockCards;
  private modularSpawnTimer = 2.6;
  private modularCycleIdx = 0;

  // World environment
  private deckMesh!: THREE.Mesh;
  private deckColorTex: THREE.Texture;
  private deckNormalTex: THREE.Texture;
  private deckRoughTex: THREE.Texture;
  private hexCircuitTex: THREE.Texture;
  private flankProps: PooledEnvironmentProp[] = [];
  private midgroundTowers: PooledEnvironmentProp[] = [];
  private cargoBarges: PooledEnvironmentProp[] = [];
  private dysonRings: THREE.Mesh[] = [];
  private sectorAccentMats: THREE.MeshBasicMaterial[] = [];
  private hologramPool!: HologramAnimationPool;
  private skyDomeMat!: THREE.ShaderMaterial;
  private starfield!: THREE.Points;
  private ionStreaks!: THREE.LineSegments;
  private ionStreakData: Float32Array = new Float32Array(0);
  private dirLight!: THREE.DirectionalLight;
  private playerSpotLight!: THREE.SpotLight;
  private playerSpotTarget!: THREE.Object3D;
  private hoverBounceLight!: THREE.PointLight;
  private closeRangeRimLight!: THREE.PointLight;
  private bossRimLights!: BossRimLightRig;
  private bossRecoilTilt = 0;

  // Player rig & visual FX
  private playerGroup!: THREE.Group;
  private playerModel!: THREE.Group;
  private shieldBubble!: THREE.Mesh;
  private shieldMaterial!: THREE.ShaderMaterial;
  private shieldRippleTimer = 0;
  private readonly shieldRippleDuration = 0.85;
  private railChargeRing!: THREE.Mesh;
  private altitudeRing!: THREE.Mesh;
  private altitudeTether!: THREE.Line;
  private aimReticleGroup!: THREE.Group;
  private aimReticleOuter!: THREE.Mesh;
  private aimLine!: THREE.Line;
  private thrusterFlames: THREE.Mesh[] = [];
  private lateralThrusterFlares: THREE.Mesh[] = [];
  private dorsalHeatVents: THREE.Mesh[] = [];
  private wingmanGroups: THREE.Group[] = [];
  private wingmanFireTimer = 0;

  // Shared geometries & materials for projectiles/VFX
  private boltGeo = new THREE.BoxGeometry(0.18, 0.18, 1.55);
  private boltMat = new THREE.MeshBasicMaterial({ color: 0x00f5ff });
  private lanceGeo = new THREE.BoxGeometry(0.28, 0.28, 2.8);
  private lanceMat = new THREE.MeshBasicMaterial({ color: 0x9cfcff });
  private spreadBoltGeo = new THREE.BoxGeometry(0.22, 0.18, 1.85);
  private spreadBoltMat = new THREE.MeshBasicMaterial({ color: 0x00f5ff });
  private enemyBoltCoreGeo = new THREE.ConeGeometry(0.28, 1.18, 4).rotateX(Math.PI / 2);
  private enemyBoltCoreMat = new THREE.MeshBasicMaterial({ color: 0xff1e7a });
  private enemyBoltInnerGeo = new THREE.OctahedronGeometry(0.2, 0);
  private enemyBoltInnerMat = new THREE.MeshBasicMaterial({ color: 0xfff0fa });
  private enemyBoltRingGeo = new THREE.RingGeometry(0.42, 0.54, 4);
  private enemyBoltRingMat = new THREE.MeshBasicMaterial({ color: 0xffc824, side: THREE.DoubleSide });
  private sparkGeo = new THREE.OctahedronGeometry(0.26, 0);
  private shockGeo = new THREE.SphereGeometry(1, 14, 10);
  private hexRingGeo = new THREE.RingGeometry(0.65, 1.0, 6);

  // Simulation & 5-Sector progression state
  private screen: GameScreen = 'title';
  private score = 0;
  private highScore = 0;
  private bestWave = 1;
  private lives = MAX_LIVES;
  private wave = 1;
  private sector = 1;
  private waveInSector = 1;
  private sectorBannerTimer = 0;
  private currentSectorCfg!: SectorConfig;
  private rusherSpawnedThisWave = false;
  private waveElapsed = 0;
  private activeUpgrades = new Set<OverclockUpgradeId>();
  private pendingUpgrades: OverclockUpgradeDef[] = [];
  private combo = 1;
  private comboTimer = 0;
  private waveKillsRequired = 10;
  private waveKills = 0;
  private spawnTimer = 0.25;
  private laserHazardTimer = 4.2;
  private lastHazardKind: HazardKind | null = null;
  private nextEntityId = 1;

  // Player state
  private playerPos = new THREE.Vector3(0, 0, PLAYER_DEFAULT_Z);
  private playerVel = new THREE.Vector3();
  private playerPitchRad = -THREE.MathUtils.degToRad(8);
  private railRecoilTimer = 0;
  private playerTargetQuat = new THREE.Quaternion();
  private playerTargetEuler = new THREE.Euler(0, 0, 0, 'YXZ');
  private ducking = false;
  private dodgeTimer = 0;
  private dodgeCooldown = 0;
  private grazeWindowTimer = 0;
  private grazedObjects = new WeakSet<object>();
  private railCapacitor = 0;
  private driftLeftEmitterWorld = new THREE.Vector3();
  private driftRightEmitterWorld = new THREE.Vector3();
  private dodgeVec = new THREE.Vector3(1, 0, 0);

  // Zero-GC scratch objects for FOV frustum culling & rapid-fire weapon spread
  private cameraFrustum = new THREE.Frustum();
  private projScreenMatrix = new THREE.Matrix4();
  private spreadOrigin = new THREE.Vector3();
  private spreadDir = new THREE.Vector3();
  private spreadWorldUp = new THREE.Vector3(0, 1, 0);
  private spreadRight = new THREE.Vector3();
  private spreadUp = new THREE.Vector3();
  private spreadFanDir = new THREE.Vector3();
  private spreadToTarget = new THREE.Vector3();
  private spreadConeTargets: Array<{ x: number; y: number; z: number; enemyId?: number; bossPortIdx?: number; score: number }> = [];
  private invulnTimer = 0;
  private shieldReady = true;
  private shieldMaxCharges = SHIELD_BASE_MAX_CHARGES;
  private shieldCharges = SHIELD_BASE_MAX_CHARGES;
  private shieldRechargeTimer = 0;
  private shieldPulseTimer = 0;
  private shieldPulseCooldown = 0;
  private blasterTimer = 0;
  private spreadHeat = 0;
  private spreadOverheated = false;
  private spreadCooldownTimer = 0;
  private railCharging = false;
  private railCharge = 0;
  private autoFire = true;
  private aimWorld = new THREE.Vector3(0, 1.5, -24);
  private aimNdc = new THREE.Vector2(0, 0.08);
  private pointerActive = false;
  private projectilesDestroyed = 0;
  private deflectedBoltsCount = 0;
  private thermalVentsTriggered = 0;
  private isMobileViewport = false;

  // Juice: hitstop, shake
  private hitstopTimer = 0;
  private shakeIntensity = 0;
  private gameOverReason = '';
  private elapsed = 0;

  // Active entities (all backed by LevelPoolBundle / VfxPool / ProceduralUnitPool and parked at y = -10000 when inactive)
  private playerBolts: PlayerBolt[] = [];
  private enemyBolts: EnemyBolt[] = [];
  private enemies: EnemyEntity[] = [];
  private laserHazards: LaserGridHazard[] = [];
  private boss: BossEntity | null = null;

  // Prompt d: Pooled procedural units modeled directly from Nano Banana 3 concept PNGs (zero clipping, zero runtime allocs)
  private railStriders: PooledRailStrider[] = [];
  private aegisTanks: PooledAegisTank[] = [];
  private heliosArtilleries: PooledHeliosArtillery[] = [];
  private twinValkyriesRig: TwinValkyriesBossRig | null = null;
  private dreadnoughtMk1Rig: DreadnoughtMk1Rig | null = null;
  private leviathanRig: LeviathanSerpentRig | null = null;
  private hyperionRig: HyperionCitadelRig | null = null;
  private omegaRig: SingularityOmegaRig | null = null;
  private dreadnoughtPhase = 1;
  private bossHiddenChildren: THREE.Object3D[] = [];
  private unitShowcaseTimer = 1.2;
  private unitCycleIdx = 0;
  private valkyrieSweepZ = -14;
  private valkyrieSweepY = 1.3;
  private dopplerPlayedHazards = new WeakSet<object>();

  // Input state
  private keys = new Set<string>();
  private mouseLeftDown = false;
  private mouseRightDown = false;
  private touchMoveVec = new THREE.Vector2(0, 0);
  private touchAimInput = new THREE.Vector2(0, 0);
  private touchAimActive = false;
  private aimFineOffset = new THREE.Vector2(0, 0);
  private gamepadMoveVec = new THREE.Vector2(0, 0);
  private gamepadMoveZ = 0;
  private touchRailHeld = false;
  private touchFireHeld = false;
  private gamepadPrevDodge = false;
  private gamepadPrevPulse = false;

  // Lifecycle
  private disposed = false;
  private unsubAutoSave: () => void = () => {};
  private hudEmitAccum = 0;
  private resizeHandler: () => void;

  // Reusable scratch math objects (zero per-frame GC allocations)
  private raycaster = new THREE.Raycaster();
  private aimPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 24);
  private tmpVec = new THREE.Vector3();
  private tmpVec2 = new THREE.Vector3();
  private tmpVec3 = new THREE.Vector3();
  private tmpVec4 = new THREE.Vector3();
  private tmpVec5 = new THREE.Vector3();
  private tmpVec6 = new THREE.Vector3();
  private tmpVec7 = new THREE.Vector3();
  private tmpWorldUp = new THREE.Vector3(0, 1, 0);
  private tmpQuatInv = new THREE.Quaternion();
  private sepTargetsPool: THREE.Vector3[] = Array.from({ length: 24 }, () => new THREE.Vector3());

  constructor(
    canvas: HTMLCanvasElement,
    assets: LoadedAssets,
    audio: ArcadeAudio,
    onStateChange: (snapshot: GameStateSnapshot) => void,
    deviceLevelPack: DeviceLevelPack,
  ) {
    this.canvas = canvas;
    this.assets = assets;
    this.audio = audio;
    this.onStateChange = onStateChange;
    this.deviceLevelPack = deviceLevelPack;
    this.activeLevelDef = deviceLevelPack.getLevel(1);
    this.currentSectorCfg = this.activeLevelDef.sector;

    this.deckColorTex = assets.deckColor;
    this.deckNormalTex = assets.deckNormal;
    this.deckRoughTex = assets.deckRoughness;
    this.hexCircuitTex = assets.pbr.hexCircuitEmissive;

    // Renderer setup using device-tuned DPR cap
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.activeLevelDef.tuning.dprCap));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.14;
    const enableShadows = this.deviceLevelPack.deviceType === 'desktop';
    this.renderer.shadowMap.enabled = enableShadows;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;

    // Scene & Exponential Horizon Fog (#040714 midnight-indigo)
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(this.currentSectorCfg.bgColor);
    this.scene.fog = new THREE.FogExp2(this.currentSectorCfg.fogColor, this.currentSectorCfg.fogDensity);

    this.camera = new THREE.PerspectiveCamera(this.activeLevelDef.tuning.cameraFovLandscape, 16 / 9, 0.4, 280);
    this.camera.position.set(
      0,
      this.activeLevelDef.tuning.cameraBaseHeight,
      PLAYER_DEFAULT_Z + this.activeLevelDef.tuning.cameraBehindDist,
    );
    this.camera.lookAt(0, 0.2, -14);

    // Prompt b: Selective Bloom (luminance threshold > 1.15) at half resolution for 4x lower fill-rate cost
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(960, 540),
      Math.min(0.68, this.activeLevelDef.tuning.bloomStrength),
      0.28,
      1.18, // Strict luminance threshold > 1.15 keeps PBR surfaces, HUD, and starfield razor-sharp!
    );
    this.composer.addPass(this.bloomPass);
    this.chromaPass = new ShaderPass(ChromaticAberrationShader);
    this.chromaPass.enabled = false;
    this.composer.addPass(this.chromaPass);
    this.composer.addPass(new OutputPass());

    this.buildLights();
    this.bossRimLights = buildBossRimLightRig(this.scene);
    this.bossRimLights.leftRim.intensity = 0;
    this.bossRimLights.rightRim.intensity = 0;
    this.buildEnvironment();
    this.activateLevelPool(1);
    this.vfxPool = new VfxPool(this.scene);
    this.unitPool = new ProceduralUnitPool(this.scene);
    this.modularEnemies = new ModularEnemyManager(this.scene, this.audio, {
      spawnBurst: (x, y, z, color, count, speed) => this.vfxPool.spawnBurst(x, y, z, color, count, speed),
      spawnExplosion: (x, y, z, color, radius) => this.vfxPool.spawnExplosion(x, y, z, color, radius),
      spawnHexDisintegration: (x, y, z, color) => this.vfxPool.spawnHexDisintegration(x, y, z, color),
      addScore: (base) => this.addScore(base),
      onKill: () => {
        this.waveKills++;
        this.incrementCombo();
      },
      damagePlayer: (pos, source) => this.hitPlayer(pos, source),
      addSpreadHeat: (amount) => {
        if (!this.spreadOverheated) {
          this.spreadHeat = Math.min(0.98, this.spreadHeat + amount);
        }
      },
      fireEnemyBolt: (origin, speed, turnRate) => this.fireEnemyBolt(origin, speed, turnRate),
    });
    this.floatingOverclockCards = new FloatingOverclockCards(this.scene);
    this.buildHologramPool();
    this.buildPlayer();

    // One-time startup GPU shader pre-compilation eliminates mid-combat shader compile stutters
    try {
      this.renderer.compile(this.scene, this.camera);
    } catch {
      // Ignore compile warnings in software WebGL environments
    }

    this.resizeHandler = () => this.handleResize();
    window.addEventListener('resize', this.resizeHandler);
    this.canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
    });

    this.handleResize();
    this.hydrateSave();
    this.emitState();
    this.startLoop();
  }

  private createPoolBuildContext(): PoolBuildContext {
    return {
      scene: this.scene,
      assets: this.assets,
      boltGeo: this.boltGeo,
      boltMat: this.boltMat,
      spreadBoltGeo: this.spreadBoltGeo,
      spreadBoltMat: this.spreadBoltMat,
      lanceGeo: this.lanceGeo,
      lanceMat: this.lanceMat,
      enemyBoltCoreGeo: this.enemyBoltCoreGeo,
      enemyBoltCoreMat: this.enemyBoltCoreMat,
      enemyBoltInnerGeo: this.enemyBoltInnerGeo,
      enemyBoltInnerMat: this.enemyBoltInnerMat,
      enemyBoltRingGeo: this.enemyBoltRingGeo,
      enemyBoltRingMat: this.enemyBoltRingMat,
      sectorAccentMats: this.sectorAccentMats,
    };
  }

  private activateLevelPool(sectorNumber: number): void {
    const levelDef = this.deviceLevelPack.getLevel(Math.max(1, sectorNumber));
    if (!this.levelPools) {
      // Allocate ONE max-capacity device pool (Sector 5 covers max capacities for Sectors 1..5)
      // and reuse it across sector transitions so sector switches take < 1ms with 5x fewer scene nodes!
      this.levelPools = createLevelPoolForDevice(
        5,
        this.deviceLevelPack.deviceType,
        this.createPoolBuildContext(),
      );
    } else {
      // Park all entities in the shared device pool at y = -10000 with physics suspended
      this.clearEntities();
      this.levelPools.parkAll();
      this.flankProps = [];
      this.midgroundTowers = [];
      this.cargoBarges = [];
    }
    this.levelPools.setActiveSector(levelDef.levelName, levelDef.poolFile);

    // Pull lightweight trackside props from device pool (skyline spires, arches, curbs, emitters & lane dividers are batched in EnvironmentPools InstancedMesh -> strictly <80 draw calls!)
    const envCfg = levelDef.images.proceduralEnvironment;
    const flankCap = this.deviceLevelPack.deviceType === 'desktop' ? Math.min(envCfg.flankCount, 2) : 0;
    for (let i = 0; i < flankCap; i++) {
      const prop = this.levelPools.flankPropPool.acquire();
      prop.group.position.set(0, 0, 14 - i * 48);
      this.flankProps.push(prop);
    }

    const bargeCap = this.deviceLevelPack.deviceType === 'mobile' ? 1 : Math.min(envCfg.bargeCount, 2);
    for (let i = 0; i < bargeCap; i++) {
      const barge = this.levelPools.bargePropPool.acquire();
      const side = i % 2 === 0 ? -1 : 1;
      barge.group.position.set(side * (23 + i * 3.5), 11 + i * 3.2, -25 - i * 32);
      this.cargoBarges.push(barge);
    }
  }

  /**
   * Instantiates the dedicated HologramAnimationPool completely separately from the
   * gameplay graphics pools (characters, projectiles, environment) and pre-warms its GPU shaders.
   */
  private buildHologramPool(): void {
    this.hologramPool = createHologramPoolForDevice(
      this.scene,
      this.deviceLevelPack.deviceType,
      this.activeLevelDef.hologramPool,
    );
    this.hologramPool.prewarmGpu(this.renderer, this.camera);
  }

  private async hydrateSave(): Promise<void> {
    const data = await loadSaveData();
    this.highScore = Math.max(this.highScore, data.highScore);
    this.bestWave = Math.max(this.bestWave, data.bestWave);
    if (data.muted) {
      this.audio.setMuted(true);
    }
    this.unsubAutoSave = registerAutoSave(() => ({
      schemaVersion: 1,
      highScore: this.highScore,
      bestWave: this.bestWave,
      muted: this.audio.isMuted(),
    }));
    this.emitState();
  }

  private saveProgress(): void {
    persistSaveData({
      schemaVersion: 1,
      highScore: this.highScore,
      bestWave: this.bestWave,
      muted: this.audio.isMuted(),
    });
  }

  private buildLights(): void {
    // Procedural studio-space reflection environment so dark metallic armor catches crisp highlights
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const envScene = new THREE.Scene();
    envScene.background = new THREE.Color(0x0c162b);

    const overheadStripMat = new THREE.MeshBasicMaterial({ color: 0xe6f6ff });
    const cyanRimMat = new THREE.MeshBasicMaterial({ color: 0x52e8ff });
    const violetRimMat = new THREE.MeshBasicMaterial({ color: 0xa66cff });
    const deckBounceMat = new THREE.MeshBasicMaterial({ color: 0x264b78 });

    // Overhead bright cool-white reflection panels (reflect off top beveled armor plates)
    const topStrip1 = new THREE.Mesh(new THREE.PlaneGeometry(24, 6), overheadStripMat);
    topStrip1.position.set(0, 14, 4);
    topStrip1.rotation.x = Math.PI / 2;
    envScene.add(topStrip1);

    const topStrip2 = new THREE.Mesh(new THREE.PlaneGeometry(18, 4), cyanRimMat);
    topStrip2.position.set(-12, 10, 10);
    topStrip2.lookAt(0, 0, 0);
    envScene.add(topStrip2);

    const sideStripR = new THREE.Mesh(new THREE.PlaneGeometry(18, 4.5), overheadStripMat);
    sideStripR.position.set(14, 7, 8);
    sideStripR.lookAt(0, 0, 0);
    envScene.add(sideStripR);

    const sideStripL = new THREE.Mesh(new THREE.PlaneGeometry(16, 4), violetRimMat);
    sideStripL.position.set(-15, 5, -6);
    sideStripL.lookAt(0, 0, 0);
    envScene.add(sideStripL);

    const frontFill = new THREE.Mesh(new THREE.PlaneGeometry(20, 8), cyanRimMat);
    frontFill.position.set(0, 5, 16);
    frontFill.lookAt(0, 0, 0);
    envScene.add(frontFill);

    const floorBounce = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), deckBounceMat);
    floorBounce.position.set(0, -10, 0);
    floorBounce.rotation.x = -Math.PI / 2;
    envScene.add(floorBounce);

    const envRT = pmrem.fromScene(envScene, 0.035);
    setGunshipEnvMap(envRT.texture);
    pmrem.dispose();

    const hemi = new THREE.HemisphereLight(0x8ed6ff, 0x16223d, 1.85);
    this.scene.add(hemi);

    this.dirLight = new THREE.DirectionalLight(0xeef6ff, 2.35);
    this.dirLight.position.set(12, 28, 18);
    this.dirLight.castShadow = this.deviceLevelPack.deviceType === 'desktop';
    this.dirLight.shadow.mapSize.set(512, 512);
    this.dirLight.shadow.camera.near = 2;
    this.dirLight.shadow.camera.far = 90;
    this.dirLight.shadow.camera.left = -22;
    this.dirLight.shadow.camera.right = 22;
    this.dirLight.shadow.camera.top = 24;
    this.dirLight.shadow.camera.bottom = -24;
    this.scene.add(this.dirLight);

    // Subtle cool front-left rim light for crisp metallic silhouette highlights without deck glare
    const rimLight = new THREE.DirectionalLight(0x7fd8ff, 0.72);
    rimLight.position.set(-14, 22, 16);
    this.scene.add(rimLight);

    // Prompt a: Subtle Character Follow-Spotlight Rig (28° narrow cone, penumbra 0.75, #D8F3FF, intensity 1.5)
    this.playerSpotTarget = new THREE.Object3D();
    this.playerSpotTarget.position.set(0, 1.05, PLAYER_DEFAULT_Z);
    this.scene.add(this.playerSpotTarget);

    this.playerSpotLight = new THREE.SpotLight(0xd8f3ff, 1.5, 22, THREE.MathUtils.degToRad(28), 0.75, 0.35);
    this.playerSpotLight.position.set(1.5, 2.2, PLAYER_DEFAULT_Z + 1.8);
    this.playerSpotLight.target = this.playerSpotTarget;
    this.scene.add(this.playerSpotLight);

    // 2. Hover-Pad Underside Bounce Light (#00D8FF, intensity 0.45, distance 4.0m)
    this.hoverBounceLight = new THREE.PointLight(0x00d8ff, 0.45, 4.0, 1.2);
    this.hoverBounceLight.position.set(0, 0.14, PLAYER_DEFAULT_Z);
    this.scene.add(this.hoverBounceLight);

    // 4. Enemy & Boss Close-Range Rim Light (#EEF6FF, intensity 0.8 fading in within 30m)
    this.closeRangeRimLight = new THREE.PointLight(0xeef6ff, 0.0, 34, 0.6);
    this.closeRangeRimLight.position.set(0, 6.5, PLAYER_DEFAULT_Z - 12);
    this.scene.add(this.closeRangeRimLight);
  }

  private buildEnvironment(): void {
    const pbr = this.assets.pbr;

    // Atmospheric Cosmic Nebula Gradient Sky Dome
    this.skyDomeMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        uZenith: { value: new THREE.Color(0x040714) },
        uHorizon: { value: new THREE.Color(0x0c1b3a) },
        uAccent: { value: new THREE.Color(0x00f0ff) },
        uTime: { value: 0 },
      },
      vertexShader: /* glsl */ `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uZenith;
        uniform vec3 uHorizon;
        uniform vec3 uAccent;
        uniform float uTime;
        varying vec3 vDir;
        void main() {
          float h = clamp(vDir.y, 0.0, 1.0);
          vec3 col = mix(uHorizon, uZenith, pow(h, 0.55));
          // Subtle cosmic nebula band sweeping across upper horizon
          float band = exp(-pow((vDir.y - 0.16 - 0.07 * sin(vDir.x * 3.2 + uTime * 0.08)) / 0.14, 2.0));
          float wisps = 0.55 + 0.45 * sin(vDir.x * 9.0 + vDir.z * 5.0 + uTime * 0.12);
          col += uAccent * band * wisps * 0.14;
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    const skyDome = new THREE.Mesh(new THREE.SphereGeometry(235, 24, 16), this.skyDomeMat);
    this.scene.add(skyDome);

    // Dreadnought main scrolling deck with procedural brushed titanium + emissive hex-circuit mask
    const deckGeo = new THREE.PlaneGeometry(28, 170);
    const deckMat = new THREE.MeshStandardMaterial({
      map: this.deckColorTex,
      normalMap: this.deckNormalTex,
      roughnessMap: this.deckRoughTex,
      emissive: new THREE.Color(0x00d8ff),
      emissiveMap: this.hexCircuitTex,
      emissiveIntensity: 0.36,
      color: 0x9ab8d8,
      metalness: 0.62,
      roughness: 0.38,
    });
    this.deckMesh = new THREE.Mesh(deckGeo, deckMat);
    this.deckMesh.rotation.x = -Math.PI / 2;
    this.deckMesh.position.set(0, 0, -56);
    this.deckMesh.receiveShadow = true;
    this.scene.add(this.deckMesh);

    // Crisp neon lane guide rails on deck edges and lanes
    const railMatCyan = new THREE.MeshBasicMaterial({ color: 0x00f0ff });
    const railMatAccent = new THREE.MeshBasicMaterial({ color: 0xff1f8e });
    this.sectorAccentMats.push(railMatCyan);

    const guardMat = new THREE.MeshStandardMaterial({
      color: 0x161c28,
      map: pbr.titaniumAlbedo,
      normalMap: pbr.titaniumNormal,
      roughnessMap: pbr.titaniumRoughness,
      metalness: 0.78,
      roughness: 0.32,
    });

    const staticTrackGroup = new THREE.Group();
    for (const side of [-1, 1]) {
      const outerRail = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.3, 170), railMatCyan);
      outerRail.position.set(side * 13.6, 0.16, -56);
      staticTrackGroup.add(outerRail);

      const guardWall = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.15, 170), guardMat);
      guardWall.position.set(side * 14.4, 0.58, -56);
      staticTrackGroup.add(guardWall);

      const innerStrip = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.04, 170), railMatAccent);
      innerStrip.position.set(side * 6.2, 0.03, -56);
      staticTrackGroup.add(innerStrip);
    }

    const centerStrip = new THREE.Mesh(
      new THREE.BoxGeometry(0.09, 0.03, 170),
      new THREE.MeshBasicMaterial({ color: 0x00c8ff, transparent: true, opacity: 0.45 }),
    );
    centerStrip.position.set(0, 0.025, -56);
    staticTrackGroup.add(centerStrip);
    mergeStaticMeshesByMaterial(staticTrackGroup);
    this.scene.add(staticTrackGroup);

    // LAYER 1 & 2 (FOREGROUND TRACKSIDE PYLONS, MIDGROUND ARCOLOGY TOWERS, CARGO BARGES)
    // are instantiated and pooled inside each level's dedicated Environment Pool (y = -10000 when parked)
    // and activated via activateLevelPool().

    // LAYER 3 (FAR HORIZON): Massive orbiting Dyson rings + rotating holographic 3D Sector Sky-Ring
    const dysonMat1 = new THREE.MeshBasicMaterial({ color: 0x00e5ff, transparent: true, opacity: 0.42 });
    const dysonMat2 = new THREE.MeshBasicMaterial({ color: 0xff9e00, transparent: true, opacity: 0.28 });
    this.sectorAccentMats.push(dysonMat1);

    const dyson1 = new THREE.Mesh(new THREE.TorusGeometry(88, 0.65, 8, 72), dysonMat1);
    dyson1.position.set(0, 4, -148);
    dyson1.rotation.set(0.32, 0.18, 0);
    this.scene.add(dyson1);
    this.dysonRings.push(dyson1);

    const dyson2 = new THREE.Mesh(new THREE.TorusGeometry(112, 0.42, 8, 72), dysonMat2);
    dyson2.position.set(8, -8, -168);
    dyson2.rotation.set(-0.24, -0.28, 0.12);
    this.scene.add(dyson2);
    this.dysonRings.push(dyson2);

    // 3D Horizontally Spinning Cyan Holographic Sector/Level Title is loaded from its own
    // dedicated HologramAnimationPool (pools/hologramPool.ts), separate from the rest of the graphics.

    // Deep multi-depth starfield
    const starCount = 720;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      starPos[i * 3] = (Math.random() - 0.5) * 240;
      starPos[i * 3 + 1] = 4 + Math.random() * 95;
      starPos[i * 3 + 2] = -25 - Math.random() * 195;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    const starMat = new THREE.PointsMaterial({ color: 0xd4f0ff, size: 0.55, transparent: true, opacity: 0.85 });
    this.starfield = new THREE.Points(starGeo, starMat);
    this.scene.add(this.starfield);

    // Speed-reactive peripheral ion-starlight streaks
    const streakCount = 48;
    this.ionStreakData = new Float32Array(streakCount * 6);
    for (let i = 0; i < streakCount; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const sx = side * (9.5 + Math.random() * 14);
      const sy = 1.2 + Math.random() * 11;
      const sz = -Math.random() * 85;
      this.ionStreakData[i * 6] = sx;
      this.ionStreakData[i * 6 + 1] = sy;
      this.ionStreakData[i * 6 + 2] = sz;
      this.ionStreakData[i * 6 + 3] = sx;
      this.ionStreakData[i * 6 + 4] = sy;
      this.ionStreakData[i * 6 + 5] = sz - 3.8;
    }
    const streakGeo = new THREE.BufferGeometry();
    streakGeo.setAttribute('position', new THREE.BufferAttribute(this.ionStreakData, 3));
    const streakMat = new THREE.LineBasicMaterial({
      color: 0x72f6ff,
      transparent: true,
      opacity: 0.34,
    });
    this.ionStreaks = new THREE.LineSegments(streakGeo, streakMat);
    this.scene.add(this.ionStreaks);
    // Pre-build separate EnvironmentPools (curved road sections, overhead arches, hazard emitters,
    // plus THREE.InstancedMesh skyline spires & highway lane dividers keeping draw calls < 80)
    this.environmentPools = new EnvironmentPools(this.scene, pbr, this.sectorAccentMats);
  }

  private buildPlayer(): void {
    this.playerGroup = new THREE.Group();
    this.playerGroup.position.copy(this.playerPos);

    this.playerModel = cloneAssetModel(this.assets, 'mech');
    this.playerGroup.add(this.playerModel);

    // Intentional HDR-boosted neon wing trims (> 1.15 luminance threshold) for crisp selective bloom
    const cyanTrimMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0x00f0ff).multiplyScalar(1.65),
      toneMapped: false,
    });
    for (const side of [-1, 1]) {
      // Outer wing leading-edge neon trim (~2.1m wingspan framing)
      const wingEdge = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.045, 0.1), cyanTrimMat);
      wingEdge.position.set(side * 0.78, 1.18, 0.08);
      wingEdge.rotation.y = side * 0.28;
      wingEdge.rotation.z = -side * 0.14;
      this.playerGroup.add(wingEdge);

      // Shoulder blade neon accent
      const shoulderAccent = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.24, 0.28), cyanTrimMat);
      shoulderAccent.position.set(side * 0.44, 1.38, 0.12);
      this.playerGroup.add(shoulderAccent);

      // Outer-turn lateral thruster flares (ignite hot white-cyan during lateral drift/strafe)
      const latFlareGeo = new THREE.ConeGeometry(0.11, 0.75, 6);
      latFlareGeo.rotateZ(side * (Math.PI / 2));
      const latFlareMat = new THREE.MeshBasicMaterial({
        color: 0xd8ffff,
        transparent: true,
        opacity: 0.0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const latFlare = new THREE.Mesh(latFlareGeo, latFlareMat);
      latFlare.position.set(side * 1.15, 1.12, 0.22);
      this.playerGroup.add(latFlare);
      this.lateralThrusterFlares.push(latFlare);

      // Subtle amber dorsal heat-vents along lower dorsal fins (glows progressively 60% -> 100% Spread heat)
      const ventMat = new THREE.MeshBasicMaterial({
        color: 0xff9e00,
        transparent: true,
        opacity: 0.08,
      });
      const vent = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.22, 0.08), ventMat);
      vent.position.set(side * 0.26, 0.92, 0.34);
      vent.rotation.z = side * 0.18;
      this.playerGroup.add(vent);
      this.dorsalHeatVents.push(vent);
    }

    // 3. Controlled Rear Thruster Glow: 60% bloom spillover reduction so Flight Suit PBR plates stay crisp!
    this.playerModel.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh || !mesh.material) return;
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const m of mats) {
        const std = m as THREE.MeshStandardMaterial;
        if (std.emissiveIntensity !== undefined && std.emissiveIntensity > 0.4) {
          std.emissiveIntensity *= 0.4; // 60% glow spillover reduction
        }
      }
    });
    const flameGeo = new THREE.ConeGeometry(0.11, 0.78, 6);
    flameGeo.rotateX(Math.PI / 2);
    const flameMat = new THREE.MeshBasicMaterial({ color: 0x00b4d8, transparent: true, opacity: 0.34 });
    for (const side of [-1, 1]) {
      const f = new THREE.Mesh(flameGeo, flameMat);
      f.position.set(side * 0.18, 1.06, 0.88);
      this.playerGroup.add(f);
      this.thrusterFlames.push(f);
    }

    // Hexagonal Energy Shield bubble (hidden by default; flashes in with surface ripple on hit or Shield Pulse)
    const shieldGeo = new THREE.SphereGeometry(1.65, 40, 28);
    this.shieldMaterial = this.createHexShieldMaterial();
    this.shieldBubble = new THREE.Mesh(shieldGeo, this.shieldMaterial);
    this.shieldBubble.position.y = 0.95;
    this.shieldBubble.renderOrder = 3;
    this.shieldBubble.visible = false;
    this.playerGroup.add(this.shieldBubble);

    // Rail gun charge gathering ring around the mech
    const ringGeo = new THREE.TorusGeometry(1.18, 0.05, 8, 24);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xffd426,
      transparent: true,
      opacity: 0.0,
    });
    this.railChargeRing = new THREE.Mesh(ringGeo, ringMat);
    this.railChargeRing.position.set(0, 1.05, -0.82);
    this.playerGroup.add(this.railChargeRing);

    this.scene.add(this.playerGroup);

    // Neon deck altitude shadow ring & tether for crisp 3D height perception over/under obstacles
    const altRingGeo = new THREE.RingGeometry(0.62, 0.8, 6);
    altRingGeo.rotateX(-Math.PI / 2);
    const altRingMat = new THREE.MeshBasicMaterial({
      color: 0x00f0ff,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.45,
    });
    this.altitudeRing = new THREE.Mesh(altRingGeo, altRingMat);
    this.altitudeRing.position.set(0, 0.05, PLAYER_DEFAULT_Z);
    this.scene.add(this.altitudeRing);

    const tetherGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, 0.05, PLAYER_DEFAULT_Z),
      new THREE.Vector3(0, 0.05, PLAYER_DEFAULT_Z),
    ]);
    this.altitudeTether = new THREE.Line(
      tetherGeo,
      new THREE.LineBasicMaterial({ color: 0x00f0ff, transparent: true, opacity: 0.32 }),
    );
    this.altitudeTether.visible = false;
    this.scene.add(this.altitudeTether);

    // 3D Vector Aim Reticle downrange (always rendered crisp on top of enemies/hazards!)
    this.aimReticleGroup = new THREE.Group();
    this.aimReticleGroup.renderOrder = 999;
    this.aimReticleOuter = new THREE.Mesh(
      new THREE.RingGeometry(1.08, 1.32, 6),
      new THREE.MeshBasicMaterial({
        color: 0x00f5ff,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.96,
        depthTest: false,
        depthWrite: false,
      }),
    );
    this.aimReticleOuter.renderOrder = 999;
    const innerR = new THREE.Mesh(
      new THREE.RingGeometry(0.24, 0.38, 4),
      new THREE.MeshBasicMaterial({
        color: 0xffd426,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.98,
        depthTest: false,
        depthWrite: false,
      }),
    );
    innerR.renderOrder = 1000;
    const tickMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.92,
      depthTest: false,
      depthWrite: false,
    });
    const tickH = new THREE.Mesh(new THREE.PlaneGeometry(2.9, 0.08), tickMat);
    const tickV = new THREE.Mesh(new THREE.PlaneGeometry(0.08, 2.9), tickMat);
    tickH.renderOrder = 999;
    tickV.renderOrder = 999;
    this.aimReticleGroup.add(this.aimReticleOuter, innerR, tickH, tickV);
    this.aimReticleGroup.position.copy(this.aimWorld);
    this.scene.add(this.aimReticleGroup);

    // Crisp laser sightline from flight suit to aim reticle (always visible on mobile & desktop)
    const lineGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, 1.1, PLAYER_DEFAULT_Z),
      new THREE.Vector3(0, 1.5, -24),
    ]);
    this.aimLine = new THREE.Line(
      lineGeo,
      new THREE.LineBasicMaterial({
        color: 0x00f5ff,
        transparent: true,
        opacity: 0.42,
        depthTest: false,
        depthWrite: false,
      }),
    );
    this.aimLine.renderOrder = 998;
    this.scene.add(this.aimLine);
  }

  private createHexShieldMaterial(): THREE.ShaderMaterial {
    return new THREE.ShaderMaterial({
      uniforms: {
        uProgress: { value: 0 },
        uTime: { value: 0 },
        uHitDir: { value: new THREE.Vector3(0, 0.25, -1).normalize() },
      },
      vertexShader: /* glsl */ `
        uniform float uProgress;
        uniform vec3 uHitDir;

        varying vec3 vLocalDir;
        varying vec3 vWorldNormal;
        varying vec3 vViewDir;

        void main() {
          vec3 localDir = normalize(position);
          vLocalDir = localDir;

          float cosA = clamp(dot(localDir, normalize(uHitDir)), -1.0, 1.0);
          float arc = acos(cosA) / 3.14159265;
          float wavePos = mix(-0.12, 1.25, pow(clamp(uProgress, 0.0, 1.0), 0.78));
          float primaryWave = exp(-pow((arc - wavePos) / 0.14, 2.0));
          float swell = primaryWave * 0.12 * (1.0 - uProgress);

          vec3 displaced = position + normal * swell;
          vec4 worldPos = modelMatrix * vec4(displaced, 1.0);
          vWorldNormal = normalize(mat3(modelMatrix) * normal);
          vViewDir = normalize(cameraPosition - worldPos.xyz);

          gl_Position = projectionMatrix * viewMatrix * worldPos;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uProgress;
        uniform float uTime;
        uniform vec3 uHitDir;

        varying vec3 vLocalDir;
        varying vec3 vWorldNormal;
        varying vec3 vViewDir;

        // Returns vec3(edgeDist, cellHash, centerDist) for a crisp flat-top hexagon tiling
        vec3 hexCell(vec2 uv) {
          vec2 r = vec2(1.0, 1.7320508);
          vec2 h = r * 0.5;
          vec2 a = mod(uv, r) - h;
          vec2 b = mod(uv - h, r) - h;
          vec2 gv = dot(a, a) < dot(b, b) ? a : b;
          vec2 id = uv - gv;
          vec2 p = abs(gv);
          float edgeDist = 0.5 - max(dot(p, normalize(r)), p.x);
          float hash = fract(sin(dot(id, vec2(127.1, 311.7))) * 43758.5453);
          return vec3(edgeDist, hash, length(gv));
        }

        void main() {
          float p = clamp(uProgress, 0.0, 1.0);
          vec3 n = normalize(vLocalDir);

          // Triplanar hex grid projection for distortion-free hexagons across the full 3D sphere
          vec3 w = pow(abs(n), vec3(7.0));
          w /= max(w.x + w.y + w.z, 0.0001);

          float hexScale = 5.4;
          vec3 hx = hexCell(n.yz * hexScale);
          vec3 hy = hexCell(n.xz * hexScale);
          vec3 hz = hexCell(n.xy * hexScale);

          float edgeX = 1.0 - smoothstep(0.022, 0.075, hx.x);
          float edgeY = 1.0 - smoothstep(0.022, 0.075, hy.x);
          float edgeZ = 1.0 - smoothstep(0.022, 0.075, hz.x);
          float hexEdge = edgeX * w.x + edgeY * w.y + edgeZ * w.z;

          float cellHash = hx.y * w.x + hy.y * w.y + hz.y * w.z;

          // Angular surface distance (0 at hit point -> 1 at opposite pole)
          float cosA = clamp(dot(n, normalize(uHitDir)), -1.0, 1.0);
          float arc = acos(cosA) / 3.14159265;

          // Propagating primary & secondary energy field ripples across the hex surface
          float wavePos = mix(-0.12, 1.25, pow(p, 0.78));
          float primaryWave = exp(-pow((arc - wavePos) / 0.13, 2.0));
          float secondaryWave = exp(-pow((arc - (wavePos - 0.25)) / 0.11, 2.0)) * 0.65;

          // Harmonic energy shimmer inside the swept wake
          float sweptWake = smoothstep(wavePos + 0.06, wavePos - 0.04, arc);
          float harmonic = 0.5 + 0.5 * sin(arc * 26.0 - p * 24.0 + cellHash * 6.2831);

          // Initial bright impact flash at hit site
          float impactFlash = exp(-arc * 3.4) * exp(-p * 5.8);

          // Per-hexagon cell illumination pulsing as the ripple sweeps across it
          float cellPulse = (0.35 + 0.65 * sin(cellHash * 6.2831 + uTime * 12.0 - arc * 10.0)) * 0.5 + 0.5;
          float cellFill = (primaryWave * 0.85 + secondaryWave * 0.45 + impactFlash * 0.9) * cellPulse;

          // Fresnel silhouette rim for crisp neon vector clarity
          float fresnel = pow(1.0 - abs(dot(normalize(vWorldNormal), normalize(vViewDir))), 2.1);

          // Snappy flash-in, smooth fade-out after ripple sweeps across surface
          float fadeIn = smoothstep(0.0, 0.045, p);
          float fadeOut = 1.0 - smoothstep(0.60, 1.0, p);
          float envelope = fadeIn * fadeOut;

          // Color palette: electric cyan hex lattice, crisp white-cyan wave crest, violet-blue trailing harmonic
          vec3 cyan = vec3(0.0, 0.88, 1.0);
          vec3 deepBlue = vec3(0.04, 0.34, 0.85);
          vec3 crestWhite = vec3(0.75, 0.97, 1.0);
          vec3 trailAccent = vec3(0.32, 0.25, 1.0);

          float faceWeight = gl_FrontFacing ? 1.0 : 0.28;
          float latticeGlow = hexEdge * (0.26 + 0.95 * primaryWave + 0.52 * secondaryWave + 0.38 * fresnel + 0.24 * sweptWake * harmonic);
          vec3 color =
            deepBlue * (fresnel * 0.42 + sweptWake * 0.14) +
            cyan * latticeGlow +
            crestWhite * (primaryWave * (0.28 + hexEdge * 0.72) + impactFlash * 0.68) +
            trailAccent * (secondaryWave * (0.26 + hexEdge * 0.45)) +
            cyan * cellFill * 0.24;

          float alpha = envelope * faceWeight * clamp(
            latticeGlow * 0.72 +
            fresnel * 0.34 +
            primaryWave * 0.38 +
            secondaryWave * 0.22 +
            impactFlash * 0.55 +
            cellFill * 0.18,
            0.0,
            0.88
          );

          if (alpha < 0.005) discard;
          gl_FragColor = vec4(color * envelope * faceWeight, alpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    });
  }

  public handleResize(): void {
    if (this.disposed) return;
    const parent = this.canvas.parentElement;
    const w = Math.max(parent ? parent.clientWidth : window.innerWidth, 1);
    const h = Math.max(parent ? parent.clientHeight : window.innerHeight, 1);
    const aspect = w / h;
    this.isMobileViewport =
      this.deviceLevelPack.deviceType === 'mobile' ||
      w <= 900 ||
      aspect < 1.0 ||
      (window.matchMedia?.('(pointer: coarse)').matches ?? false);

    const tuning = this.activeLevelDef.tuning;
    this.camera.aspect = aspect;
    // Device-tuned FOV with portrait/narrow widening so full deck stays clearly visible
    this.camera.fov = aspect < 1.0 ? tuning.cameraFovPortrait : aspect < 1.35 ? Math.max(60, tuning.cameraFovLandscape) : tuning.cameraFovLandscape;
    this.camera.updateProjectionMatrix();

    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, tuning.dprCap));
    this.renderer.setSize(w, h, false);
    this.composer.setSize(w, h);
    this.bloomPass.setSize(Math.max(1, Math.floor(w * 0.5)), Math.max(1, Math.floor(h * 0.5)));
    this.hologramPool?.setViewportFit(aspect, this.activeLevelDef.hologramPool);
  }

  private applySectorAtmosphere(sectorNum: number): void {
    const levelDef = this.deviceLevelPack.getLevel(sectorNum);
    this.activeLevelDef = levelDef;
    const cfg = levelDef.sector;
    this.currentSectorCfg = cfg;
    this.activateLevelPool(sectorNum);
    this.bloomPass.strength = levelDef.tuning.bloomStrength;
    this.scene.background = new THREE.Color(cfg.bgColor);
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.setHex(cfg.fogColor);
      this.scene.fog.density = cfg.fogDensity;
    }
    this.skyDomeMat.uniforms.uZenith.value.setHex(cfg.bgColor);
    this.skyDomeMat.uniforms.uHorizon.value.setHex(cfg.fogColor).lerp(new THREE.Color(cfg.accentColor), 0.16);
    this.skyDomeMat.uniforms.uAccent.value.setHex(cfg.accentColor);

    for (const m of this.sectorAccentMats) {
      m.color.setHex(cfg.accentColor);
    }
    (this.deckMesh.material as THREE.MeshStandardMaterial).emissive.setHex(cfg.accentColor);
    const holoCfg = levelDef.hologramPool;
    this.sectorBannerTimer = holoCfg.holdSeconds + holoCfg.fadeSeconds || HOLOGRAM_TOTAL_SECONDS;
    this.hologramPool.acquire(holoCfg.label || cfg.code, holoCfg);
    this.handleResize();
  }

  private rebuildWingmen(): void {
    for (const wg of this.wingmanGroups) {
      this.playerGroup.remove(wg);
    }
    this.wingmanGroups = [];
    if (!this.activeUpgrades.has('twin_wingman')) return;

    const hullMat = new THREE.MeshStandardMaterial({
      color: 0x1a253a,
      metalness: 0.8,
      roughness: 0.25,
    });
    const glowMat = new THREE.MeshBasicMaterial({ color: 0x00f5ff });

    for (const side of [-1, 1]) {
      const wg = new THREE.Group();
      const body = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), hullMat);
      body.scale.set(0.85, 0.55, 1.45);
      wg.add(body);
      const wing = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.05, 0.28), glowMat);
      wg.add(wing);
      wg.position.set(side * 2.05, 1.25, 0.25);
      this.playerGroup.add(wg);
      this.wingmanGroups.push(wg);
    }
  }

  // --- Public Control Hooks ---
  public startGame(): void {
    this.audio.unlock();
    this.audio.playUiClick();
    this.audio.setBossIntensity(false);
    this.audio.startBgm();
    this.clearEntities();

    this.screen = 'playing';
    this.score = 0;
    this.lives = MAX_LIVES;
    this.wave = 1;
    this.sector = 1;
    this.waveInSector = 1;
    this.rusherSpawnedThisWave = false;
    this.waveElapsed = 0;
    this.activeUpgrades.clear();
    this.pendingUpgrades = [];
    this.rebuildWingmen();
    this.applySectorAtmosphere(1);

    this.combo = 1;
    this.comboTimer = 0;
    this.waveKills = 0;
    this.waveKillsRequired = 10;
    this.spawnTimer = 0.25;
    this.laserHazardTimer = 3.2;
    this.lastHazardKind = null;

    this.playerPos.set(0, 0, PLAYER_DEFAULT_Z);
    this.playerVel.set(0, 0, 0);
    this.playerPitchRad = -THREE.MathUtils.degToRad(8);
    this.ducking = false;
    this.dodgeTimer = 0;
    this.dodgeCooldown = 0;
    this.grazeWindowTimer = 0;
    this.grazedObjects = new WeakSet<object>();
    this.railCapacitor = 0;
    this.invulnTimer = 0.8;
    this.shieldMaxCharges = SHIELD_BASE_MAX_CHARGES;
    this.shieldReady = true;
    this.shieldCharges = this.shieldMaxCharges;
    this.shieldRechargeTimer = 0;
    this.shieldPulseTimer = 0;
    this.shieldPulseCooldown = 0;
    this.shieldRippleTimer = 0;
    this.shieldBubble.visible = false;
    this.blasterTimer = 0;
    this.spreadHeat = 0;
    this.spreadOverheated = false;
    this.spreadCooldownTimer = 0;
    this.railCharging = false;
    this.railCharge = 0;
    this.hitstopTimer = 0;
    this.shakeIntensity = 0;
    this.chromaTimer = 0;
    this.projectilesDestroyed = 0;
    this.deflectedBoltsCount = 0;
    this.thermalVentsTriggered = 0;
    this.touchAimInput.set(0, 0);
    this.touchAimActive = false;
    this.mouseLeftDown = false;
    this.mouseRightDown = false;
    this.aimFineOffset.set(0, 0);
    this.audio.stopRailCharge();

    this.gameOverReason = '';
    this.emitState();
  }

  public selectUpgrade(id: OverclockUpgradeId): void {
    if (this.screen !== 'upgrade' && !this.floatingOverclockCards?.isActive() && this.pendingUpgrades.length === 0) return;
    this.floatingOverclockCards?.clear();
    this.activeUpgrades.add(id);
    if (id === 'ricochet_buckler') {
      this.shieldMaxCharges = SHIELD_BASE_MAX_CHARGES + 1;
      this.shieldCharges = this.shieldMaxCharges;
      this.shieldReady = true;
    } else if (id === 'twin_wingman') {
      this.rebuildWingmen();
    }
    this.pendingUpgrades = [];
    this.audio.playUpgradeSelect();

    // Advance into the next sector
    this.sector++;
    this.waveInSector = 1;
    this.wave++;
    if (this.wave > this.bestWave) {
      this.bestWave = this.wave;
      this.saveProgress();
    }
    this.waveKills = 0;
    this.waveKillsRequired = 10 + this.wave * 2;
    this.rusherSpawnedThisWave = false;
    this.waveElapsed = 0;
    this.spawnTimer = 0.35;
    this.applySectorAtmosphere(this.sector);
    this.screen = 'playing';
    this.emitState();
  }

  public pause(): void {
    if (this.screen === 'playing') {
      this.screen = 'paused';
      this.mouseLeftDown = false;
      this.mouseRightDown = false;
      this.audio.stopRailCharge();
      this.audio.pauseBgm();
      this.emitState();
    }
  }

  public resume(): void {
    if (this.screen === 'paused') {
      this.screen = 'playing';
      this.audio.unlock();
      this.audio.resumeBgm();
      this.emitState();
    }
  }

  public skipToBoss(targetSector?: number): void {
    if (this.screen !== 'playing') {
      this.startGame();
    }
    if (targetSector !== undefined && targetSector >= 1) {
      this.sector = Math.floor(targetSector);
      this.applySectorAtmosphere(this.sector);
    }
    this.clearEntities();
    this.waveInSector = WAVES_PER_SECTOR;
    this.wave = this.sector * WAVES_PER_SECTOR;
    this.spawnBoss(this.sector);
    this.emitState();
  }

  public triggerShieldHit(source: 'projectile' | 'obstacle' = 'obstacle'): void {
    if (this.screen !== 'playing') return;
    this.invulnTimer = 0;
    this.dodgeTimer = 0;
    if (this.shieldCharges <= 0) {
      this.shieldCharges = this.shieldMaxCharges;
      this.shieldReady = true;
      this.shieldRechargeTimer = 0;
    }
    this.hitPlayer(
      new THREE.Vector3(this.playerPos.x + 1.3, this.playerPos.y + 1.4, this.playerPos.z - 2.4),
      source,
    );
  }

  public triggerShieldPulse(): void {
    if (this.screen !== 'playing' || this.shieldPulseCooldown > 0 || !this.shieldReady) return;
    this.shieldPulseTimer = SHIELD_PULSE_DURATION;
    this.shieldPulseCooldown = SHIELD_PULSE_COOLDOWN;

    // Flash the hexagonal energy shield in crisp deflect posture
    this.shieldMaterial.uniforms.uHitDir.value.set(0, 0.1, -1).normalize();
    this.shieldMaterial.uniforms.uProgress.value = 0.08;
    this.shieldMaterial.uniforms.uTime.value = this.elapsed;
    this.shieldRippleTimer = 0.42;
    this.shieldBubble.visible = true;
    this.shieldBubble.scale.setScalar(1.08);
    this.audio.playShieldDeflect();
    this.emitState();
  }

  public triggerThermalVent(): boolean {
    if (this.screen !== 'playing' || this.spreadOverheated) return false;
    if (this.spreadHeat < SPREAD_VENT_MIN_HEAT || this.spreadHeat > SPREAD_VENT_MAX_HEAT) return false;

    this.spreadHeat = 0;
    this.thermalVentsTriggered++;
    this.audio.playThermalVent();
    this.shakeIntensity = Math.max(this.shakeIntensity, 0.35);

    // Visual forward Thermal Shock Cone (from VfxPool — zero allocations/VRAM leaks)
    this.vfxPool.spawnVentCone(this.playerPos.x, this.playerPos.y + 1.0, this.playerPos.z - 4.4);

    // Clear nearby enemy plasma orbs & missiles in front of the player
    let cleared = 0;
    for (let i = this.enemyBolts.length - 1; i >= 0; i--) {
      const b = this.enemyBolts[i];
      const dz = this.playerPos.z - b.group.position.z;
      const dx = Math.abs(b.group.position.x - this.playerPos.x);
      if (dz >= -1.5 && dz <= 16 && dx <= 6.5) {
        this.spawnBurst(b.group.position.clone(), 0xffb326, 5, 9);
        this.levelPools.enemyBoltPool.release(b);
        this.enemyBolts.splice(i, 1);
        this.projectilesDestroyed++;
        cleared++;
      }
    }
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (e.kind !== 'missile') continue;
      const dz = this.playerPos.z - e.group.position.z;
      const dx = Math.abs(e.group.position.x - this.playerPos.x);
      if (dz >= -1.5 && dz <= 16 && dx <= 6.5) {
        this.destroyEnemy(i, true);
        cleared++;
      }
    }
    if (cleared > 0) {
      this.addScore(cleared * 150);
    }
    this.spawnBurst(this.playerPos.clone().add(new THREE.Vector3(0, 1.0, -1.6)), 0xffaa18, 12, 12);
    if (navigator.vibrate) navigator.vibrate(20);
    this.emitState();
    return true;
  }

  public spawnHazard(kind: HazardKind): void {
    if (this.screen !== 'playing') return;
    this.spawnLaserGrid(kind);
    this.emitState();
  }

  public toggleAutoFire(): boolean {
    this.autoFire = !this.autoFire;
    this.audio.playUiClick();
    this.emitState();
    return this.autoFire;
  }

  public toggleMute(): boolean {
    const m = this.audio.toggleMute();
    this.saveProgress();
    this.emitState();
    return m;
  }

  public setKey(code: string, down: boolean): void {
    if (down) {
      this.keys.add(code);
      if (this.screen === 'playing') {
        if (code === 'ShiftLeft' || code === 'ShiftRight' || code === 'Space') {
          this.triggerDodge();
        }
        if (code === 'KeyV' || code === 'KeyR') {
          this.triggerThermalVent();
        }
        if (code === 'KeyC' || code === 'KeyG') {
          this.triggerShieldPulse();
        }
        if (code === 'KeyP' || code === 'Escape') {
          this.pause();
        }
      } else if (this.screen === 'paused' && (code === 'KeyP' || code === 'Escape')) {
        this.resume();
      }
    } else {
      this.keys.delete(code);
    }
  }

  public setPointerAim(clientX: number, clientY: number): void {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    this.aimNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.aimNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.pointerActive = true;
  }

  public setMouseButton(button: number, down: boolean): void {
    if (button === 0) this.mouseLeftDown = down;
    if (button === 2) this.mouseRightDown = down;
  }

  public setTouchMove(nx: number, ny: number): void {
    this.touchMoveVec.set(THREE.MathUtils.clamp(nx, -1, 1), THREE.MathUtils.clamp(ny, -1, 1));
  }

  public setTouchAimOffset(nx: number, ny: number, active: boolean): void {
    this.touchAimInput.set(THREE.MathUtils.clamp(nx, -1, 1), THREE.MathUtils.clamp(ny, -1, 1));
    this.touchAimActive = active;
    if (active) {
      this.pointerActive = false;
    }
  }

  public setTouchRail(held: boolean): void {
    this.touchRailHeld = held;
  }

  public cancelTouchRailCharge(): void {
    this.touchRailHeld = false;
    this.railCharging = false;
    this.railCharge = this.railCapacitor;
    this.audio.stopRailCharge();
    (this.railChargeRing.material as THREE.MeshBasicMaterial).opacity = 0;
  }

  public setTouchFire(held: boolean): void {
    this.touchFireHeld = held;
  }

  public triggerDodge(explicitDir?: number): void {
    if (this.screen !== 'playing') return;

    // Active Heat-Vent / Perfect Reload if Spread is in 80-99% sweet spot!
    if (!this.spreadOverheated && this.spreadHeat >= SPREAD_VENT_MIN_HEAT && this.spreadHeat <= SPREAD_VENT_MAX_HEAT) {
      this.triggerThermalVent();
    }

    if (this.dodgeCooldown > 0 || this.dodgeTimer > 0) return;
    if (explicitDir !== undefined && explicitDir !== 0) {
      this.dodgeVec.set(Math.sign(explicitDir), 0, 0);
    } else {
      const ix = this.getMoveInputX();
      const iy = this.getMoveInputY();
      const iz = this.getMoveInputZ();
      if (ix * ix + iy * iy + iz * iz > 0.02) {
        this.dodgeVec.set(ix, iy, iz).normalize();
      } else {
        this.dodgeVec.set(this.playerPos.x > 0 ? -1 : 1, 0, 0);
      }
    }
    this.dodgeTimer = DODGE_DURATION;
    this.dodgeCooldown = DODGE_COOLDOWN;
    this.grazeWindowTimer = DODGE_DURATION + 0.16;
    this.invulnTimer = Math.max(this.invulnTimer, DODGE_DURATION + 0.08);

    // Cryo-Drift Vents overclock: dodging cools 75% of Spread heat
    if (this.activeUpgrades.has('cryo_drift') && !this.spreadOverheated && this.spreadHeat > 0) {
      this.spreadHeat = Math.max(0, this.spreadHeat * 0.25);
    }

    this.audio.playDodge();
    this.audio.playKineticDriftWhoosh(this.dodgeVec.x);
    this.modularEnemies?.onPlayerPlasmaDrift();
    this.spawnBurst(this.playerPos.clone().add(new THREE.Vector3(0, 1.0, 0)), 0x00f5ff, 8, 9);
    if (navigator.vibrate) navigator.vibrate(15);
  }

  private getMoveInputX(): number {
    let x = this.touchMoveVec.x + this.gamepadMoveVec.x;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) x -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) x += 1;
    return THREE.MathUtils.clamp(x, -1, 1);
  }

  private getMoveInputY(): number {
    let y = this.touchMoveVec.y + this.gamepadMoveVec.y;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) y += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) y -= 1;
    return THREE.MathUtils.clamp(y, -1, 1);
  }

  private getMoveInputZ(): number {
    let z = this.gamepadMoveZ;
    if (this.keys.has('KeyQ') || this.keys.has('PageUp')) z -= 1;
    if (this.keys.has('KeyX') || this.keys.has('PageDown')) z += 1;
    return THREE.MathUtils.clamp(z, -1, 1);
  }

  // --- Deterministic Simulation Step ---
  public sim(seconds: number): void {
    const step = 1 / 60;
    let remaining = Math.max(0, seconds);
    while (remaining > 1e-6) {
      const dt = Math.min(step, remaining);
      this.update(dt);
      remaining -= dt;
    }
  }

  private startLoop(): void {
    this.renderer.setAnimationLoop((time: number) => {
      if (this.disposed) return;
      this.timer.update(time);
      const dt = Math.min(this.timer.getDelta(), 0.05);
      this.update(dt);
      // Mobile GPU optimization: render directly without 6-pass offscreen UnrealBloomPass unless chromatic pulse active
      if (this.deviceLevelPack.deviceType === 'mobile' && this.chromaTimer <= 0) {
        this.renderer.render(this.scene, this.camera);
      } else {
        this.composer.render();
      }
    });
  }

  private update(dt: number): void {
    this.elapsed += dt;
    this.skyDomeMat.uniforms.uTime.value = this.elapsed;

    // Chromatic aberration pulse decay (0.08s pulse on Rail Gun blasts or hull impacts)
    // Skip full-screen ShaderPass completely when inactive for higher steady-state FPS
    if (this.chromaTimer > 0) {
      this.chromaTimer = Math.max(0, this.chromaTimer - dt);
      const amt = (this.chromaTimer / 0.08) * 0.007 * this.activeLevelDef.tuning.chromaScale;
      this.chromaPass.uniforms.uAmount.value = amt;
      this.chromaPass.enabled = amt > 0.0001;
    } else if (this.chromaPass.enabled) {
      this.chromaPass.uniforms.uAmount.value = 0;
      this.chromaPass.enabled = false;
    }

    // Scroll dreadnought deck & 3-layer parallax sci-fi megacity (pooled environment objects)
    const speedMult = this.screen === 'playing' ? this.currentSectorCfg.speedMult : 0.5;
    const scrollSpeed = 32 * speedMult * (this.dodgeTimer > 0 ? 1.32 : 1.0);
    if (this.screen !== 'paused' && this.screen !== 'upgrade') {
      this.deckColorTex.offset.y += (scrollSpeed * dt) / 14;
      this.deckNormalTex.offset.y = this.deckColorTex.offset.y;
      this.deckRoughTex.offset.y = this.deckColorTex.offset.y;
      this.hexCircuitTex.offset.y = this.deckColorTex.offset.y;

      // Prompt c: Separate EnvironmentPools update with FOV frustum + strict >4m behind-camera culling
      const camCullZ = this.camera.position.z + 4.0;
      this.camera.updateMatrixWorld();
      this.projScreenMatrix.multiplyMatrices(this.camera.projectionMatrix, this.camera.matrixWorldInverse);
      this.cameraFrustum.setFromProjectionMatrix(this.projScreenMatrix);
      this.environmentPools.update(dt, scrollSpeed, this.camera.position.z, this.cameraFrustum);

      // Layer 1: Foreground trackside pylons & energy arches (recycle >4m behind camera to y=-10000)
      const flankSpan = Math.max(1, this.flankProps.length) * 24;
      for (let i = 0; i < this.flankProps.length; i++) {
        const prop = this.flankProps[i];
        if (!prop.active || prop.physicsSuspended) continue;
        prop.group.position.z += scrollSpeed * dt;
        if (prop.group.position.z > camCullZ) {
          const nextZ = prop.group.position.z - flankSpan;
          this.levelPools.flankPropPool.release(prop);
          const fresh = this.levelPools.flankPropPool.acquire();
          fresh.group.position.set(0, 0, nextZ);
          this.flankProps[i] = fresh;
        }
      }

      for (let i = 0; i < this.cargoBarges.length; i++) {
        const barge = this.cargoBarges[i];
        if (!barge.active || barge.physicsSuspended) continue;
        barge.group.position.z += scrollSpeed * (0.22 + (i % 2) * 0.08) * dt;
        barge.group.position.y += Math.sin(this.elapsed * 0.8 + i) * dt * 0.25;
        if (barge.group.position.z > camCullZ) {
          const nextX = barge.group.position.x;
          const nextY = 11 + i * 3.2;
          this.levelPools.bargePropPool.release(barge);
          const fresh = this.levelPools.bargePropPool.acquire();
          fresh.group.position.set(nextX, nextY, -145 - Math.random() * 25);
          this.cargoBarges[i] = fresh;
        }
      }

      // Layer 3: Orbiting Dyson rings slow rotation
      if (this.dysonRings[0]) this.dysonRings[0].rotation.z += dt * 0.035;
      if (this.dysonRings[1]) this.dysonRings[1].rotation.z -= dt * 0.022;

      // Speed-reactive peripheral ion-starlight streaks
      const streakAttr = this.ionStreaks.geometry.getAttribute('position') as THREE.BufferAttribute;
      const streakSpeed = scrollSpeed * 2.1;
      const streakLen = 2.8 + speedMult * 2.2 + (this.dodgeTimer > 0 ? 3.5 : 0);
      for (let i = 0; i < this.ionStreakData.length; i += 6) {
        let z = this.ionStreakData[i + 2] + streakSpeed * dt;
        if (z > 18) z -= 105;
        this.ionStreakData[i + 2] = z;
        this.ionStreakData[i + 5] = z - streakLen;
      }
      streakAttr.needsUpdate = true;
    }

    // Hide hologram whenever not in active gameplay; during gameplay it updates right after updateCamera(dt)
    if (this.screen !== 'playing') {
      this.hologramPool.suspendVisual();
    }

    // Title screen showcase animation
    if (this.screen === 'title') {
      this.playerPos.x = Math.sin(this.elapsed * 0.9) * 3.2;
      this.playerPos.y = 0.65 + Math.sin(this.elapsed * 1.1) * 0.45;
      this.playerPos.z = PLAYER_DEFAULT_Z + Math.cos(this.elapsed * 0.6) * 0.6;
      this.playerGroup.position.copy(this.playerPos);
      this.playerGroup.rotation.z = -Math.cos(this.elapsed * 0.9) * 0.16;
      this.playerGroup.rotation.x = -THREE.MathUtils.degToRad(8) + Math.cos(this.elapsed * 1.1) * 0.06;
      this.playerSpotTarget.position.set(this.playerPos.x, this.playerPos.y + 0.9, this.playerPos.z);
      this.playerSpotLight.position.set(this.playerPos.x, this.playerPos.y + 4.8, this.playerPos.z + 4.0);
      this.shieldBubble.visible = false;
      this.aimReticleGroup.visible = false;
      this.aimLine.visible = false;
      this.altitudeRing.visible = false;
      this.altitudeTether.visible = false;
      this.camera.position.set(Math.sin(this.elapsed * 0.35) * 1.8, 3.2, PLAYER_DEFAULT_Z + 7.2);
      this.camera.lookAt(0, 1.3, -10);
      return;
    }

    if (this.screen === 'paused' || this.screen === 'upgrade' || this.screen === 'gameover') {
      this.audio.stopHoverTurbine();
      this.vfxPool.update(dt * 0.4);
      return;
    }

    // Freeze-frame hitstop for full-charged rail gun impact!
    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      this.updateCamera(dt);
      this.hologramPool.update(0, this.camera, Boolean(this.boss));
      return;
    }

    // Timers
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.combo = 1;
    }

    this.pollGamepad(dt);
    this.updatePlayer(dt);
    this.updateAiming(dt);
    this.updateWeapons(dt);
    this.updateWaveSpawner(dt);
    this.updateEnemies(dt);
    this.updateProceduralUnits(dt);
    this.modularEnemies?.update(dt, this.elapsed, this.playerPos, this.camera.position.z, this.dodgeTimer > 0);
    // Prompt h: Floating 3D holographic Overclock Cards hovering directly over the 3 highway lanes!
    const pickedCard = this.floatingOverclockCards?.update(dt, this.playerPos.x, this.playerPos.z);
    if (pickedCard) {
      const fxPos = new THREE.Vector3(pickedCard.laneX, 2.2, this.playerPos.z);
      this.spawnBurst(fxPos, 0x00f5ff, 18, 16);
      this.spawnHexDisintegration(fxPos, 0xffd426);
      this.shakeIntensity = Math.max(this.shakeIntensity, 0.35);
      this.selectUpgrade(pickedCard.pickedId);
    }
    this.updateLaserHazards(dt);
    this.updateBoss(dt);
    this.updateProjectiles(dt);
    this.vfxPool.update(dt);
    this.updateCamera(dt);
    // Cyan horizontally spinning 3D Sector/Level hologram loaded from separate HologramAnimationPool (post-camera for zero lag)
    this.hologramPool.update(dt, this.camera, Boolean(this.boss));
    this.sectorBannerTimer = this.hologramPool.getRemainingSeconds();

    // Throttled HUD snapshot push (~30Hz or immediate on discrete events)
    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.033) {
      this.hudEmitAccum = 0;
      this.emitState();
    }
  }

  private pollGamepad(dt: number): void {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    const pad = pads[0];
    if (!pad) {
      this.gamepadMoveVec.set(0, 0);
      this.gamepadMoveZ = 0;
      return;
    }

    const lx = Math.abs(pad.axes[0] || 0) > 0.16 ? pad.axes[0] : 0;
    const ly = Math.abs(pad.axes[1] || 0) > 0.16 ? pad.axes[1] : 0;
    this.gamepadMoveVec.set(lx, -ly);
    this.gamepadMoveZ = (pad.buttons[13]?.pressed ? 1 : 0) - (pad.buttons[12]?.pressed ? 1 : 0);

    const rx = Math.abs(pad.axes[2] || 0) > 0.16 ? pad.axes[2] : 0;
    const ry = Math.abs(pad.axes[3] || 0) > 0.16 ? pad.axes[3] : 0;
    if (rx !== 0 || ry !== 0) {
      this.pointerActive = true;
      this.aimNdc.x = THREE.MathUtils.clamp(this.aimNdc.x + rx * dt * 2.2, -0.92, 0.92);
      this.aimNdc.y = THREE.MathUtils.clamp(this.aimNdc.y - ry * dt * 2.2, -0.75, 0.85);
    }

    const dodgeBtn = Boolean(pad.buttons[0]?.pressed || pad.buttons[4]?.pressed);
    if (dodgeBtn && !this.gamepadPrevDodge) {
      this.triggerDodge();
    }
    this.gamepadPrevDodge = dodgeBtn;

    const pulseBtn = Boolean(pad.buttons[1]?.pressed || pad.buttons[3]?.pressed);
    if (pulseBtn && !this.gamepadPrevPulse) {
      this.triggerShieldPulse();
    }
    this.gamepadPrevPulse = pulseBtn;

    this.touchFireHeld = Boolean(pad.buttons[5]?.pressed || pad.buttons[7]?.pressed);
    this.touchRailHeld = Boolean(pad.buttons[6]?.pressed || pad.buttons[2]?.pressed);
  }

  private updatePlayer(dt: number): void {
    if (this.dodgeCooldown > 0) this.dodgeCooldown = Math.max(0, this.dodgeCooldown - dt);
    if (this.grazeWindowTimer > 0) this.grazeWindowTimer = Math.max(0, this.grazeWindowTimer - dt);
    if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    if (this.shieldPulseTimer > 0) this.shieldPulseTimer = Math.max(0, this.shieldPulseTimer - dt);
    if (this.shieldPulseCooldown > 0) this.shieldPulseCooldown = Math.max(0, this.shieldPulseCooldown - dt);

    // Shield recharge
    if (!this.shieldReady) {
      this.shieldRechargeTimer -= dt;
      if (this.shieldRechargeTimer <= 0) {
        this.shieldReady = true;
        this.shieldCharges = this.shieldMaxCharges;
        this.shieldRechargeTimer = 0;
        this.audio.playShieldRecharge();
        this.spawnBurst(this.playerPos.clone().add(new THREE.Vector3(0, 1.0, 0)), 0x00f5ff, 10, 7);
      }
    }

    const ix = this.getMoveInputX();
    const iy = this.getMoveInputY();
    const iz = this.getMoveInputZ();

    // 6-Way Flight or Omnidirectional Thruster Dodge
    if (this.dodgeTimer > 0) {
      this.dodgeTimer -= dt;
      this.playerVel.x = this.dodgeVec.x * DODGE_SPEED;
      this.playerVel.y = this.dodgeVec.y * (DODGE_SPEED * 0.72);
      this.playerVel.z = this.dodgeVec.z * (DODGE_SPEED * 0.78);
      this.playerPos.addScaledVector(this.playerVel, dt);

      if (Math.random() < 0.72) {
        this.spawnDodgeGhost();
      }
    } else {
      const targetVx = ix * PLAYER_MOVE_SPEED;
      const targetVy = iy * PLAYER_VERTICAL_SPEED;
      const targetVz = iz * PLAYER_DEPTH_SPEED;
      this.playerVel.x = THREE.MathUtils.lerp(this.playerVel.x, targetVx, Math.min(1, dt * 16));
      this.playerVel.y = THREE.MathUtils.lerp(this.playerVel.y, targetVy, Math.min(1, dt * 15));
      this.playerVel.z = THREE.MathUtils.lerp(this.playerVel.z, targetVz, Math.min(1, dt * 15));
      this.playerPos.addScaledVector(this.playerVel, dt);
    }

    this.playerPos.x = THREE.MathUtils.clamp(this.playerPos.x, -DECK_HALF_WIDTH, DECK_HALF_WIDTH);
    this.playerPos.y = THREE.MathUtils.clamp(this.playerPos.y, PLAYER_Y_MIN, PLAYER_Y_MAX);
    this.playerPos.z = THREE.MathUtils.clamp(this.playerPos.z, PLAYER_Z_MIN, PLAYER_Z_MAX);

    // Duck / Low Slide state (holding down near deck or Left Ctrl): +24° forward crouch-tuck, -45% vertical hitbox
    this.ducking =
      this.playerPos.y <= 0.35 &&
      (iy < -0.35 || this.keys.has('ControlLeft') || this.keys.has('ControlRight'));

    // Prompt c: Frame-rate-independent damped Slerp using Pitch & Banking Tilt Lookup Tables + -12° Rail Gun Recoil
    if (this.railRecoilTimer > 0) {
      this.railRecoilTimer = Math.max(0, this.railRecoilTimer - dt);
    }
    const recoilT = this.railRecoilTimer / RAIL_RECOIL_DURATION;
    // Crisp snap to -12° on fire, smoothly springing back over 0.25s
    const recoilKickDeg = recoilT > 0 ? PITCH_TILT_TABLE.railRecoilKick * (recoilT * recoilT) : 0;

    let desiredForwardTiltDeg: number = PITCH_TILT_TABLE.neutral;
    if (this.ducking) {
      desiredForwardTiltDeg = PITCH_TILT_TABLE.duck;
    } else if (this.playerVel.y > 1.2) {
      desiredForwardTiltDeg = PITCH_TILT_TABLE.jumpLaunch;
    } else if (this.playerPos.y > 0.6 && Math.abs(this.playerVel.y) <= 1.2) {
      desiredForwardTiltDeg = PITCH_TILT_TABLE.apex;
    } else if (this.playerVel.y < -1.2) {
      desiredForwardTiltDeg = PITCH_TILT_TABLE.diveTouchdown;
    }
    const totalPitchRad = -THREE.MathUtils.degToRad(desiredForwardTiltDeg + recoilKickDeg);
    this.playerPitchRad = totalPitchRad;

    const duckSink = this.ducking ? -0.18 : 0;
    const hoverBob = Math.sin(this.elapsed * 9) * 0.04;
    this.playerGroup.position.set(
      this.playerPos.x,
      Math.max(PLAYER_Y_MIN, this.playerPos.y + hoverBob + duckSink),
      this.playerPos.z,
    );

    const bankDeg =
      this.dodgeTimer > 0
        ? -Math.sign(this.dodgeVec.x || this.playerVel.x || 1) * BANK_TILT_TABLE.driftDeg
        : THREE.MathUtils.clamp((-this.playerVel.x / PLAYER_MOVE_SPEED) * BANK_TILT_TABLE.strafeMaxDeg, -BANK_TILT_TABLE.strafeMaxDeg, BANK_TILT_TABLE.strafeMaxDeg);
    const targetRollRad = THREE.MathUtils.degToRad(bankDeg);
    this.playerTargetEuler.set(totalPitchRad, 0, targetRollRad, 'YXZ');
    this.playerTargetQuat.setFromEuler(this.playerTargetEuler);
    // Frame-rate-independent damped spherical interpolation (Slerp): identical feel at 30 / 60 / 144 FPS
    const slerpAlpha = 1 - Math.exp(-(recoilT > 0.72 ? 28 : 14) * dt);
    this.playerGroup.quaternion.slerp(this.playerTargetQuat, slerpAlpha);

    // Prompt a: Twin glowing cyan ion-ribbon trails with subtle ~2px neon-white electricity arcs during 0.45s Plasma Drift
    this.driftLeftEmitterWorld.set(-1.12, 0.72, 0.55).applyQuaternion(this.playerGroup.quaternion).add(this.playerGroup.position);
    this.driftRightEmitterWorld.set(1.12, 0.72, 0.55).applyQuaternion(this.playerGroup.quaternion).add(this.playerGroup.position);
    this.vfxPool.updatePlasmaDriftRibbons(
      dt,
      this.dodgeTimer > 0,
      this.driftLeftEmitterWorld,
      this.driftRightEmitterWorld,
      36.0,
    );

    // Outer-turn lateral thruster flares ignite hot white-cyan during lateral drift/strafe
    const latSpeed = this.playerVel.x;
    if (this.lateralThrusterFlares.length === 2) {
      const leftMat = this.lateralThrusterFlares[0].material as THREE.MeshBasicMaterial;
      const rightMat = this.lateralThrusterFlares[1].material as THREE.MeshBasicMaterial;
      // Turning right (+vx) fires left thruster (index 0); turning left (-vx) fires right thruster (index 1)
      const leftIntensity = THREE.MathUtils.clamp(latSpeed / 14, 0, 1) * (this.dodgeTimer > 0 ? 1.4 : 0.95);
      const rightIntensity = THREE.MathUtils.clamp(-latSpeed / 14, 0, 1) * (this.dodgeTimer > 0 ? 1.4 : 0.95);
      leftMat.opacity = Math.min(1, leftIntensity);
      rightMat.opacity = Math.min(1, rightIntensity);
      this.lateralThrusterFlares[0].scale.setScalar(0.6 + leftIntensity * 0.9);
      this.lateralThrusterFlares[1].scale.setScalar(0.6 + rightIntensity * 0.9);
    }

    // Diegetic Amber Dorsal Heat-Vents glowing progressively from 60% -> 100% Spread heat
    const heatGlowT = this.spreadOverheated
      ? 1.0
      : THREE.MathUtils.clamp((this.spreadHeat - 0.6) / 0.4, 0, 1);
    const ventBlink = this.spreadHeat >= SPREAD_VENT_MIN_HEAT && !this.spreadOverheated
      ? 0.7 + 0.3 * Math.sin(this.elapsed * 26)
      : 1.0;
    for (const v of this.dorsalHeatVents) {
      const vm = v.material as THREE.MeshBasicMaterial;
      vm.opacity = 0.08 + heatGlowT * 0.92 * ventBlink;
      vm.color.setHex(this.spreadOverheated ? 0xff2248 : heatGlowT > 0.5 ? 0xff9e00 : 0xffaa22);
      v.scale.set(1 + heatGlowT * 0.35, 1 + heatGlowT * 0.45, 1);
    }

    // Twin Wingman Protocol autonomous escort drones
    if (this.wingmanGroups.length > 0) {
      for (let i = 0; i < this.wingmanGroups.length; i++) {
        const side = i === 0 ? -1 : 1;
        this.wingmanGroups[i].position.y = 1.2 + Math.sin(this.elapsed * 6 + i * Math.PI) * 0.14;
        this.wingmanGroups[i].position.x = side * 2.05;
        this.wingmanGroups[i].rotation.z = Math.sin(this.elapsed * 4 + i) * 0.12;
      }
      this.wingmanFireTimer -= dt;
      if (this.wingmanFireTimer <= 0 && (this.enemies.length > 0 || (this.boss && !this.boss.dying))) {
        this.wingmanFireTimer = 0.44;
        for (const wg of this.wingmanGroups) {
          const origin = wg.getWorldPosition(new THREE.Vector3());
          const dir = this.aimWorld.clone().sub(origin).normalize();
          const bolt = this.levelPools.blasterBoltPool.acquire();
          bolt.mesh.position.copy(origin);
          bolt.mesh.lookAt(origin.clone().add(dir));
          bolt.vel.copy(dir).multiplyScalar(88);
          bolt.life = 1.35;
          bolt.damage = 1.0;
          bolt.isSpread = false;
          bolt.isDeflectedLance = false;
          this.playerBolts.push(bolt);
        }
      }
    }

    // Ground altitude ring & vertical tether for crisp 3D spatial clarity
    this.altitudeRing.visible = true;
    this.altitudeRing.position.set(this.playerPos.x, 0.05, this.playerPos.z);
    const altNorm = this.playerPos.y / PLAYER_Y_MAX;
    this.altitudeRing.scale.setScalar(1.0 - altNorm * 0.32);
    (this.altitudeRing.material as THREE.MeshBasicMaterial).opacity = 0.55 - altNorm * 0.25;
    if (this.playerPos.y > 0.28) {
      this.altitudeTether.visible = true;
      const tetherPos = this.altitudeTether.geometry.getAttribute('position') as THREE.BufferAttribute;
      tetherPos.setXYZ(0, this.playerPos.x, 0.05, this.playerPos.z);
      tetherPos.setXYZ(1, this.playerPos.x, this.playerPos.y + 0.15, this.playerPos.z);
      tetherPos.needsUpdate = true;
    } else {
      this.altitudeTether.visible = false;
    }

    // Flicker during invuln frames after hull damage
    if (this.invulnTimer > 0 && this.dodgeTimer <= 0) {
      this.playerModel.visible = Math.floor(this.elapsed * 24) % 2 === 0;
    } else {
      this.playerModel.visible = true;
    }

    // Hexagon energy shield visual: hidden by default, only appears on hit or active Shield Pulse
    if (this.shieldRippleTimer > 0) {
      this.shieldRippleTimer = Math.max(0, this.shieldRippleTimer - dt);
      const progress = 1 - this.shieldRippleTimer / this.shieldRippleDuration;
      this.shieldBubble.visible = this.shieldRippleTimer > 0;
      this.shieldMaterial.uniforms.uProgress.value = progress;
      this.shieldMaterial.uniforms.uTime.value = this.elapsed;
      const pop = 1 + Math.sin(progress * Math.PI) * 0.055;
      this.shieldBubble.scale.setScalar(pop);
    } else {
      this.shieldBubble.visible = false;
    }

    // Prompt b: Continuous harmonic hover-turbine hum scaling smoothly with movement speed & Kinetic Drift
    const speedNorm = Math.hypot(this.playerVel.x, this.playerVel.y, this.playerVel.z) / PLAYER_MOVE_SPEED;
    this.audio.updateHoverTurbine(speedNorm, this.dodgeTimer > 0);
    // Prompt g: Real-time 4-layer adaptive dark sci-fi soundtrack (Reese base -> x4+ combat -> Boss drop-out/horn -> 1-hull/overheat tension)
    this.audio.updateMusicState(this.combo, Boolean(this.boss && !this.boss.dying), this.lives <= 1 || this.spreadOverheated);

    // Thruster flame animation (boosts when dodging or climbing)
    const climbBoost = this.playerVel.y > 1.5 ? 0.55 : this.playerPos.y > 0.6 ? 0.25 : 0;
    const flameScale = (this.dodgeTimer > 0 ? 2.2 : 1.0 + climbBoost) + Math.sin(this.elapsed * 32) * 0.18;
    for (const f of this.thrusterFlames) {
      f.scale.set(1, 1, flameScale);
    }

    // Prompt a: Main Player Follow-Spotlight (+2.2m above, +1.5m right, -1.8m behind -> +1.8m Z) + Hover-Pad Bounce Light
    this.playerSpotTarget.position.set(this.playerPos.x, this.playerPos.y + 1.05, this.playerPos.z);
    this.playerSpotLight.position.set(this.playerPos.x + 1.5, this.playerPos.y + 2.2, this.playerPos.z + 1.8);
    this.hoverBounceLight.position.set(this.playerPos.x, Math.max(0.12, this.playerPos.y + 0.08), this.playerPos.z);

    // Enemy & Boss Close-Range Rim Light (#EEF6FF, intensity 0.8 fading in within 30m of player)
    let closestTargetPos: THREE.Vector3 | null = null;
    let closestDist = 30.0;
    if (this.boss && !this.boss.dying) {
      const bd = Math.abs(this.playerPos.z - this.boss.group.position.z);
      if (bd < closestDist) {
        closestDist = bd;
        closestTargetPos = this.boss.group.position.clone().add(new THREE.Vector3(0, 5.2, 4.5));
      }
    }
    for (const e of this.enemies) {
      const ed = this.playerPos.distanceTo(e.group.position);
      if (ed < closestDist) {
        closestDist = ed;
        closestTargetPos = e.group.position.clone().add(new THREE.Vector3(0, 2.4, 2.8));
      }
    }
    if (closestTargetPos) {
      const fade = THREE.MathUtils.clamp((30.0 - closestDist) / 14.0, 0, 1);
      this.closeRangeRimLight.intensity = 0.8 * fade;
      this.closeRangeRimLight.position.lerp(closestTargetPos, Math.min(1, dt * 8));
    } else {
      this.closeRangeRimLight.intensity = THREE.MathUtils.lerp(this.closeRangeRimLight.intensity, 0, Math.min(1, dt * 6));
    }
  }

  private getSpreadHeatColorHex(heat: number): number {
    const t = THREE.MathUtils.clamp(heat, 0, 1);
    let r: number;
    let g: number;
    let b: number;
    if (t < 0.5) {
      const u = t / 0.5;
      r = Math.round(0 + 255 * u);
      g = Math.round(245 + (154 - 245) * u);
      b = Math.round(255 + (31 - 255) * u);
    } else {
      const u = (t - 0.5) / 0.5;
      r = 255;
      g = Math.round(154 + (34 - 154) * u);
      b = Math.round(31 + (72 - 31) * u);
    }
    return (r << 16) | (g << 8) | b;
  }

  private updateAiming(dt: number): void {
    this.aimReticleGroup.visible = true;
    this.aimLine.visible = true;

    // Smoothly track or release the fine-tune aim offset from the upper-right thumb pad
    // While overheated, revert to normal auto-aim until the 10s cooldown finishes
    const aimPadActive = this.touchAimActive && !this.spreadOverheated;
    const mouseSpreadActive = this.mouseLeftDown && !this.spreadOverheated && !this.railCharging;
    const maxOffsetX = 4.2;
    const maxOffsetY = 2.4;
    const curvedX = Math.sign(this.touchAimInput.x) * Math.pow(Math.abs(this.touchAimInput.x), 1.35);
    const curvedY = Math.sign(this.touchAimInput.y) * Math.pow(Math.abs(this.touchAimInput.y), 1.35);
    const targetOffsetX = aimPadActive ? curvedX * maxOffsetX : 0;
    const targetOffsetY = aimPadActive ? curvedY * maxOffsetY : 0;
    const offsetLerp = Math.min(1, dt * (aimPadActive ? 16 : 9));
    this.aimFineOffset.x = THREE.MathUtils.lerp(this.aimFineOffset.x, targetOffsetX, offsetLerp);
    this.aimFineOffset.y = THREE.MathUtils.lerp(this.aimFineOffset.y, targetOffsetY, offsetLerp);
    if (!aimPadActive && this.aimFineOffset.lengthSq() < 1e-4) {
      this.aimFineOffset.set(0, 0);
    }

    if (this.isMobileViewport) {
      this.pointerActive = false;
    }

    if (this.pointerActive && !mouseSpreadActive) {
      this.raycaster.setFromCamera(this.aimNdc, this.camera);
      if (this.raycaster.ray.intersectPlane(this.aimPlane, this.tmpVec3)) {
        this.tmpVec3.x = THREE.MathUtils.clamp(this.tmpVec3.x, -15, 15);
        this.tmpVec3.y = THREE.MathUtils.clamp(this.tmpVec3.y, 0.8, 11.5);
        this.aimWorld.lerp(this.tmpVec3, 0.42);
      }
    } else {
      // Smart forward auto-aim lock across ALL enemy archetypes, bosses, and procedural units!
      let hasBestTarget = false;
      let bestDist = Infinity;
      const searchX = this.playerPos.x + this.aimFineOffset.x * 1.65;
      const searchY = this.playerPos.y + 1.5 + this.aimFineOffset.y * 0.9;
      const maxSearchDx = aimPadActive || mouseSpreadActive ? 18.0 : 14.5;

      if (this.boss && !this.boss.dying) {
        for (const p of this.boss.ports) {
          if (p.destroyed) continue;
          const wp = p.group.getWorldPosition(this.tmpVec);
          const dx = Math.abs(wp.x - searchX);
          const dy = Math.abs(wp.y - searchY) * 0.55;
          const score = dx + dy;
          if (score < bestDist) {
            bestDist = score;
            this.tmpVec3.copy(wp);
            hasBestTarget = true;
          }
        }
      }
      if (!hasBestTarget) {
        const considerTarget = (tx: number, ty: number, tz: number): void => {
          if (tz >= this.playerPos.z - 2.5) return;
          const dx = Math.abs(tx - searchX);
          if (dx >= maxSearchDx) return;
          const dy = Math.abs(ty - searchY) * 0.45;
          const score = dx + dy + Math.abs(tz - this.playerPos.z) * 0.12;
          if (score < bestDist) {
            bestDist = score;
            this.tmpVec3.set(tx, ty, tz);
            hasBestTarget = true;
          }
        };

        for (const e of this.enemies) {
          if (e.kind === 'missile' || !e.active || e.physicsSuspended) continue;
          considerTarget(e.group.position.x, e.group.position.y + 1.1, e.group.position.z);
        }
        if (this.modularEnemies) {
          for (const m of this.modularEnemies.getActiveTargets()) {
            considerTarget(m.x, m.y, m.z);
          }
        }
        for (const rs of this.railStriders) {
          considerTarget(rs.group.position.x, rs.group.position.y, rs.group.position.z);
        }
        for (const tk of this.aegisTanks) {
          considerTarget(tk.group.position.x, tk.group.position.y + 1.35, tk.group.position.z);
        }
        for (const ha of this.heliosArtilleries) {
          considerTarget(ha.group.position.x, ha.group.position.y + 1.55, ha.group.position.z);
        }
      }

      if (!hasBestTarget) {
        this.tmpVec3.set(this.playerPos.x, this.playerPos.y + 1.9, -22);
      }
      // When locked onto an enemy/port, keep auto-aim strongly magnetized with subtle pad fine-tuning
      const offsetScale = hasBestTarget ? 0.42 : 1.0;
      this.tmpVec3.x = THREE.MathUtils.clamp(this.tmpVec3.x + this.aimFineOffset.x * offsetScale, -15.5, 15.5);
      this.tmpVec3.y = THREE.MathUtils.clamp(this.tmpVec3.y + this.aimFineOffset.y * offsetScale, 0.7, 11.5);

      const aimBlend = Math.min(1, dt * (aimPadActive || mouseSpreadActive ? 18 : 14));
      this.aimWorld.lerp(this.tmpVec3, aimBlend);
    }

    const spreadActiveVis = (aimPadActive || mouseSpreadActive) && !this.railCharging;
    const fineTuningVis = aimPadActive || this.aimFineOffset.lengthSq() > 0.04;
    this.aimReticleGroup.position.copy(this.aimWorld);
    this.aimReticleGroup.rotation.z = this.elapsed * (this.railCharging ? 5.5 : spreadActiveVis ? 3.2 : 1.4);
    const reticleScale = this.railCharging
      ? 1.15 - this.railCharge * 0.45
      : spreadActiveVis
        ? 1.42 + Math.sin(this.elapsed * 14) * 0.06
        : fineTuningVis
          ? 0.92 + Math.sin(this.elapsed * 12) * 0.04
          : 1.0;
    this.aimReticleGroup.scale.setScalar(reticleScale);

    const heatColor = this.getSpreadHeatColorHex(this.spreadHeat);
    const outerMat = this.aimReticleOuter.material as THREE.MeshBasicMaterial;
    outerMat.color.setHex(
      this.railCharge >= RAIL_MIN_FIRE_CHARGE
        ? 0xffd426
        : spreadActiveVis
          ? heatColor
          : 0x00f5ff,
    );
    outerMat.opacity = spreadActiveVis ? 0.96 : fineTuningVis ? 0.92 : 0.85;

    // Update laser sightline
    const posAttr = this.aimLine.geometry.getAttribute('position') as THREE.BufferAttribute;
    posAttr.setXYZ(0, this.playerPos.x, this.playerPos.y + 1.38, this.playerPos.z - 0.8);
    posAttr.setXYZ(1, this.aimWorld.x, this.aimWorld.y, this.aimWorld.z);
    posAttr.needsUpdate = true;
    const lineMat = this.aimLine.material as THREE.LineBasicMaterial;
    lineMat.color.setHex(
      this.railCharge >= RAIL_MIN_FIRE_CHARGE
        ? 0xffd426
        : spreadActiveVis
          ? heatColor
          : 0x00f0ff,
    );
    lineMat.opacity = this.railCharging ? 0.55 : spreadActiveVis ? 0.42 : 0.22;
  }

  private updateWeapons(dt: number): void {
    // Rail Gun Charge (Right-click, E, F, touch Rail button, OR holding the upper-right thumb pad!)
    const fromTouchAimPad = this.touchAimActive;
    const wantRail =
      this.mouseRightDown ||
      this.keys.has('KeyE') ||
      this.keys.has('KeyF') ||
      this.touchRailHeld ||
      fromTouchAimPad;

    if (wantRail) {
      this.railCharging = true;
      this.railCharge = Math.min(1, Math.max(this.railCharge, this.railCapacitor) + dt / RAIL_CHARGE_TIME);
      this.audio.updateRailCharge(this.railCharge);

      const mat = this.railChargeRing.material as THREE.MeshBasicMaterial;
      mat.opacity = 0.25 + this.railCharge * 0.75;
      mat.color.setHex(this.railCharge >= RAIL_MIN_FIRE_CHARGE ? 0xffd426 : 0x00f5ff);
      this.railChargeRing.scale.setScalar(1.45 - this.railCharge * 0.75);
      this.railChargeRing.rotation.z += dt * (4 + this.railCharge * 10);
    } else if (this.railCharging) {
      // Released! Fire piercing rail beam if charged (responsive 0.35 threshold on release!)
      if (this.railCharge >= 0.35) {
        this.fireRailGun();
        this.railCapacitor = 0;
      } else {
        this.audio.stopRailCharge();
      }
      this.railCharging = false;
      this.railCharge = this.railCapacitor;
      (this.railChargeRing.material as THREE.MeshBasicMaterial).opacity = 0;
    } else {
      this.railCharge = this.railCapacitor;
    }

    // Wide-spread heat buildup (5s continuous use -> overheat) & 10s lockout cooldown
    // Pressing the upper-right thumb pad activates Spreader Shot AND charges the Rail Gun simultaneously!
    const spreadInputHeld = this.touchAimActive || this.mouseLeftDown;
    const pureDesktopRailHold = this.railCharging && !this.touchAimActive;
    if (this.spreadOverheated) {
      this.spreadCooldownTimer = Math.max(0, this.spreadCooldownTimer - dt);
      this.spreadHeat = THREE.MathUtils.clamp(this.spreadCooldownTimer / SPREAD_COOLDOWN_DURATION, 0, 1);
      if (this.spreadCooldownTimer <= 0) {
        this.spreadOverheated = false;
        this.spreadCooldownTimer = 0;
        this.spreadHeat = 0;
        this.audio.playSpreadReady();
        this.emitState();
      }
    } else if (spreadInputHeld && !pureDesktopRailHold) {
      this.spreadHeat = Math.min(1, this.spreadHeat + dt / SPREAD_HEAT_DURATION);
      if (this.spreadHeat >= 1) {
        this.spreadHeat = 1;
        this.spreadOverheated = true;
        this.spreadCooldownTimer = SPREAD_COOLDOWN_DURATION;
        this.audio.playSpreadOverheat();
        this.spawnBurst(this.playerPos.clone().add(new THREE.Vector3(0, 1.4, -0.4)), 0xff4422, 10, 9);
        if (navigator.vibrate) navigator.vibrate([30, 20, 40]);
        this.emitState();
      }
    } else if (this.spreadHeat > 0) {
      const coolMult = this.activeUpgrades.has('cryo_drift') ? 1.35 : 1.0;
      this.spreadHeat = Math.max(0, this.spreadHeat - dt * SPREAD_PASSIVE_COOL_RATE * coolMult);
    }

    // Primary Blaster or Wide-Spread Field (upper-right thumb pad fires Spread even while charging Rail Gun!)
    const spreadActive = spreadInputHeld && !this.spreadOverheated && !pureDesktopRailHold;
    if (this.blasterTimer > 0) this.blasterTimer -= dt;
    const wantFire =
      spreadActive ||
      (!pureDesktopRailHold &&
        (this.mouseLeftDown ||
          this.keys.has('KeyJ') ||
          this.keys.has('KeyZ') ||
          this.touchFireHeld ||
          this.autoFire));

    if (wantFire && this.blasterTimer <= 0) {
      if (spreadActive) {
        this.fireWideSpread();
        this.blasterTimer = SPREAD_COOLDOWN;
      } else {
        this.fireBlaster();
        this.blasterTimer = BLASTER_COOLDOWN;
      }
    }
  }

  private fireBlaster(): void {
    // Spawn twin glowing laser bolts cleanly outside wingtip cannons so they streak boldly into view!
    const origin = this.tmpVec3.set(this.playerPos.x, this.playerPos.y + 1.25, this.playerPos.z - 1.35);
    const dir = this.tmpVec4.subVectors(this.aimWorld, origin).normalize();

    for (const side of [-1, 1]) {
      const bolt = this.levelPools.blasterBoltPool.acquire();
      const mx = origin.x + side * 1.12;
      const my = origin.y;
      const mz = origin.z;
      bolt.mesh.position.set(mx, my, mz);
      bolt.mesh.lookAt(mx + dir.x, my + dir.y, mz + dir.z);
      bolt.vel.copy(dir).multiplyScalar(68);
      bolt.life = 1.65;
      bolt.damage = 1;
      bolt.isSpread = false;
      bolt.isDeflectedLance = false;
      this.playerBolts.push(bolt);
      this.vfxPool.spawnSpark(mx, my, mz - 0.3, 0x70ffff, 0.08, 3.0);
    }
    this.audio.playBlaster();
  }

  private fireWideSpread(): void {
    // Zero-GC rapid-fire wide spread: reuses pre-allocated scratch vectors & target array (no per-shot allocations!)
    const origin = this.spreadOrigin.set(this.playerPos.x, this.playerPos.y + 1.28, this.playerPos.z - 1.35);
    const dir = this.spreadDir.subVectors(this.aimWorld, origin).normalize();

    const right = this.spreadRight.crossVectors(dir, this.spreadWorldUp);
    if (right.lengthSq() < 1e-5) {
      right.set(1, 0, 0);
    } else {
      right.normalize();
    }
    const up = this.spreadUp.crossVectors(right, dir).normalize();

    const coneTargets = this.spreadConeTargets;
    coneTargets.length = 0;

    if (this.boss && !this.boss.dying) {
      for (const port of this.boss.ports) {
        if (port.destroyed) continue;
        port.group.getWorldPosition(this.tmpVec);
        if (this.tmpVec.z >= this.playerPos.z - 1.5) continue;
        this.spreadToTarget.subVectors(this.tmpVec, origin);
        const dist = this.spreadToTarget.length();
        if (dist < 0.5) continue;
        const dot = this.spreadToTarget.dot(dir) / dist;
        if (dot > 0.52) {
          coneTargets.push({
            x: this.tmpVec.x,
            y: this.tmpVec.y,
            z: this.tmpVec.z,
            bossPortIdx: port.index,
            score: (1 - dot) * 40 + dist * 0.12,
          });
        }
      }
    }

    for (const e of this.enemies) {
      if (e.kind === 'missile' || !e.active || e.physicsSuspended) continue;
      if (e.group.position.z >= this.playerPos.z - 0.5) continue;
      const ex = e.group.position.x;
      const ey = e.group.position.y + 0.95;
      const ez = e.group.position.z;
      this.spreadToTarget.set(ex - origin.x, ey - origin.y, ez - origin.z);
      const dist = this.spreadToTarget.length();
      if (dist < 0.5) continue;
      const dot = this.spreadToTarget.dot(dir) / dist;
      if (dot > 0.52) {
        coneTargets.push({ x: ex, y: ey, z: ez, enemyId: e.id, score: (1 - dot) * 40 + dist * 0.14 });
      }
    }
    if (this.modularEnemies) {
      for (const m of this.modularEnemies.getActiveTargets()) {
        if (m.z >= this.playerPos.z - 0.5) continue;
        this.spreadToTarget.set(m.x - origin.x, m.y - origin.y, m.z - origin.z);
        const dist = this.spreadToTarget.length();
        if (dist < 0.5) continue;
        const dot = this.spreadToTarget.dot(dir) / dist;
        if (dot > 0.45) {
          coneTargets.push({ x: m.x, y: m.y, z: m.z, score: (1 - dot) * 40 + dist * 0.14 });
        }
      }
    }

    if (coneTargets.length > 1) {
      coneTargets.sort((a, b) => a.score - b.score);
    }

    this.spreadBoltMat.color.setHex(this.getSpreadHeatColorHex(this.spreadHeat));

    const spreadPattern: ReadonlyArray<[number, number]> = [
      [0, 0],
      [-0.08, 0],
      [0.08, 0],
      [-0.2, 0],
      [0.2, 0],
      [-0.12, 0.08],
      [0.12, 0.08],
      [-0.12, -0.07],
      [0.12, -0.07],
    ];

    for (let k = 0; k < spreadPattern.length; k++) {
      const [yawOff, pitchOff] = spreadPattern[k];
      const boltDir = this.spreadFanDir
        .copy(dir)
        .addScaledVector(right, yawOff)
        .addScaledVector(up, pitchOff)
        .normalize();

      const assigned = coneTargets.length > 0 ? coneTargets[k % coneTargets.length] : null;
      if (assigned) {
        this.spreadToTarget.set(assigned.x - origin.x, assigned.y - origin.y, assigned.z - origin.z).normalize();
        boltDir.lerp(this.spreadToTarget, k === 0 ? 0.65 : 0.32).normalize();
      }

      const bolt = this.levelPools.spreadBoltPool.acquire();
      bolt.mesh.position
        .copy(origin)
        .addScaledVector(right, yawOff * 2.0)
        .addScaledVector(up, pitchOff * 1.4);
      bolt.mesh.lookAt(
        bolt.mesh.position.x + boltDir.x,
        bolt.mesh.position.y + boltDir.y,
        bolt.mesh.position.z + boltDir.z,
      );
      bolt.vel.copy(boltDir).multiplyScalar(68);
      bolt.life = 1.6;
      bolt.damage = SPREAD_BOLT_DAMAGE;
      bolt.isSpread = true;
      bolt.isDeflectedLance = false;
      bolt.homingRate = SPREAD_BOLT_HOMING_RATE * this.activeLevelDef.tuning.aimAssistScale;
      bolt.targetEnemyId = assigned?.enemyId;
      bolt.targetBossPortIdx = assigned?.bossPortIdx;
      this.playerBolts.push(bolt);
    }
    this.audio.playSpreadBlaster(this.spreadHeat);
  }

  private fireRailGun(): void {
    const origin = this.tmpVec3.set(this.playerPos.x, this.playerPos.y + 1.1, this.playerPos.z - 1.0);
    const dir = this.tmpVec4.subVectors(this.aimWorld, origin).normalize();
    const beamLen = 115;
    const end = this.tmpVec5.copy(origin).addScaledVector(dir, beamLen);
    const hasTriBeam = this.activeUpgrades.has('tri_beam');

    // Prompt b: Ultra-fast piercing cyan-white tungsten energy beam from VfxPool (zero allocations)
    this.vfxPool.spawnRailBeam(origin, end, dir, hasTriBeam);

    let hitCount = 0;
    const beamRadius = hasTriBeam ? 4.2 : 2.65;
    const railDmg = hasTriBeam ? 18.0 : 14.5;

    // 1. Rip straight through entire lined-up columns of enemies (piercing armor & shields)
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (e.kind === 'missile') continue;
      const pos = e.group.position.clone().add(new THREE.Vector3(0, 0.95, 0));
      const dist = this.pointToSegmentDist(pos, origin, end);
      if (dist <= e.radius + beamRadius) {
        if (e.invulnerable) {
          // Shatter carapace flash and stagger Rusher!
          this.spawnBurst(pos.clone().add(new THREE.Vector3(0, 0, 0.9)), 0xe8ffff, 10, 12);
          this.audio.playArmorDeflect();
          continue;
        }
        hitCount++;
        e.shieldHp = 0;
        this.spawnBurst(pos, 0x00f5ff, 8, 12);
        this.damageEnemy(i, railDmg, true);
      }
    }

    // Rail Gun pierces procedural showcase units
    for (let i = this.railStriders.length - 1; i >= 0; i--) {
      const rs = this.railStriders[i];
      if (this.pointToSegmentDist(rs.group.position, origin, end) <= 2.3 + beamRadius) {
        hitCount++;
        rs.hp -= railDmg;
        if (rs.hp <= 0) this.destroyRailStrider(i, true);
      }
    }
    for (let i = this.aegisTanks.length - 1; i >= 0; i--) {
      const tk = this.aegisTanks[i];
      if (this.pointToSegmentDist(tk.group.position.clone().add(new THREE.Vector3(0, 1.3, 0)), origin, end) <= 2.9 + beamRadius) {
        hitCount++;
        tk.shieldCharges = 0;
        tk.hp -= railDmg;
        if (tk.hp <= 0) this.destroyAegisTank(i, true);
      }
    }
    for (let i = this.heliosArtilleries.length - 1; i >= 0; i--) {
      const ha = this.heliosArtilleries[i];
      if (this.pointToSegmentDist(ha.group.position.clone().add(new THREE.Vector3(0, 1.5, 0)), origin, end) <= 2.5 + beamRadius) {
        hitCount++;
        ha.hp = 0;
        this.destroyHeliosArtillery(i, true);
      }
    }
    if (this.modularEnemies) {
      hitCount += this.modularEnemies.hitWithRailSegment(origin, end, beamRadius, railDmg);
    }

    // 2. Shatter cracked boss armor plates & thermal ports with heavy tungsten bursts
    let bossArmorShattered = false;
    if (this.boss && !this.boss.dying) {
      for (const port of this.boss.ports) {
        if (port.destroyed) continue;
        const wp = port.group.getWorldPosition(this.tmpVec);
        const dist = this.pointToSegmentDist(wp, origin, end);
        if (dist <= (hasTriBeam ? 4.4 : 3.5)) {
          hitCount++;
          bossArmorShattered = true;
          this.spawnBurst(wp, 0xffaa22, 16, 15);
          this.spawnBurst(wp, 0xe8ffff, 8, 13);
          this.spawnHexDisintegration(wp, 0xffd426);
          this.damageBossPort(port, hasTriBeam ? 17 : 14);
        }
      }
      if (bossArmorShattered) {
        this.audio.playBossHullGroan(this.boss.group.position.x - this.playerPos.x);
      }
    }

    // 3. Punch temporary glowing hexagonal breach holes straight through hazard gates!
    let breachedGate = false;
    for (const h of this.laserHazards) {
      if (!h.active || h.state !== 'active') continue;
      if (h.kind === 'horizontal_sweep' || h.kind === 'overhead_gate') {
        if (Math.abs(dir.z) > 0.05) {
          const t = (h.zPos - origin.z) / dir.z;
          if (t > 0 && t < beamLen) {
            const bx = THREE.MathUtils.clamp(origin.x + dir.x * t, -DECK_HALF_WIDTH + 1.5, DECK_HALF_WIDTH - 1.5);
            const by = h.kind === 'horizontal_sweep' ? 1.25 : 2.85;
            h.breached = true;
            h.breachX = bx;
            h.breachY = by;
            h.breachRadius = 2.6;
            h.breachTimer = 2.8;
            this.vfxPool.spawnHexBreachHole(bx, by, h.zPos, h.zSpeed, false);
            breachedGate = true;
            hitCount++;
            this.addScore(400);
          }
        }
      } else if (h.kind === 'vertical_lanes') {
        for (const lx of h.laneXs) {
          const gatePt = this.tmpVec.set(lx, this.playerPos.y + 1.2, this.playerPos.z - 8);
          if (this.pointToSegmentDist(gatePt, origin, end) <= beamRadius + 1.8) {
            h.breached = true;
            h.breachX = lx;
            h.breachY = 1.45;
            h.breachRadius = 2.8;
            h.breachTimer = 2.8;
            this.vfxPool.spawnHexBreachHole(lx, 1.45, this.playerPos.z - 6, 0, true);
            breachedGate = true;
            hitCount++;
            this.addScore(400);
            break;
          }
        }
      }
    }

    this.audio.playRailFire();
    if (hitCount > 0) this.audio.playRailOverdrivePierce(hitCount);
    if (breachedGate) this.audio.playHexBreachShatter();
    // Snap Flight Suit backward with -12° pitch kick, springing back smoothly over 0.25s
    this.railRecoilTimer = RAIL_RECOIL_DURATION;
    this.chromaTimer = 0.08;
    this.shakeIntensity = Math.max(this.shakeIntensity, hitCount > 0 ? 0.92 : 0.52);
    // Prompt b: Crisp 40-millisecond micro hit-stop so every Rail Gun shot feels weighty and decisive
    this.hitstopTimer = 0.04;
    if (hitCount >= 2) {
      this.addScore(hitCount * 400);
    }
    if (navigator.vibrate) navigator.vibrate([25, 20, 35]);
    this.emitState();
  }

  public chargeRailFull(): void {
    this.railCapacitor = 1.0;
    this.railCharge = 1.0;
    this.emitState();
  }

  private pointToSegmentDist(p: THREE.Vector3, a: THREE.Vector3, b: THREE.Vector3): number {
    const ab = this.tmpVec2.subVectors(b, a);
    const lenSq = ab.lengthSq();
    if (lenSq < 1e-6) return p.distanceTo(a);
    const t = THREE.MathUtils.clamp(this.tmpVec6.subVectors(p, a).dot(ab) / lenSq, 0, 1);
    const proj = this.tmpVec6.copy(a).addScaledVector(ab, t);
    return p.distanceTo(proj);
  }

  // --- 5-Sector Wave & Enemy Spawner ---
  private updateWaveSpawner(dt: number): void {
    if (this.boss) return;

    this.waveElapsed += dt;

    // Spawn Vanguard Rusher once per wave (scales up to staggered pairs in Sector 3+!)
    if (!this.rusherSpawnedThisWave && (this.waveElapsed >= 2.2 || this.waveKills >= 2)) {
      this.rusherSpawnedThisWave = true;
      this.modularEnemies?.spawn('vanguard_rusher', 1, -38, this.sector);
      if (this.sector >= 3) {
        this.modularEnemies?.spawn('vanguard_rusher', 0, -48, this.sector);
      }
    }

    // Spawn Prompt d FLUX.2-modeled modular archetypes across waves (Aegis Bastion, Prism Splitter, Siphon Wraith, Artillery Mortar Cruiser)
    this.modularSpawnTimer -= dt;
    if (this.modularSpawnTimer <= 0 && this.modularEnemies) {
      const roster = ['aegis_bastion', 'prism_splitter', 'siphon_wraith', 'artillery_mortar_cruiser'] as const;
      const pick = roster[this.modularCycleIdx % roster.length];
      this.modularCycleIdx++;
      this.modularEnemies.spawn(pick, this.modularCycleIdx % 3, -46, this.sector);
      this.modularSpawnTimer = 3.2;
    }

    // Spawn Prompt d procedural Nano Banana 3 units: Rail-Strider-Skimmer, AEGIS-04 Ground Tank, HELIOS-09 Stationary Artillery
    this.unitShowcaseTimer -= dt;
    if (this.unitShowcaseTimer <= 0 && (this.railStriders.length + this.aegisTanks.length + this.heliosArtilleries.length) < 4) {
      const slot = this.unitCycleIdx % 3;
      this.unitCycleIdx++;
      if (slot === 0 && this.railStriders.length < 2) {
        this.spawnRailStrider(this.unitCycleIdx % 2 === 0 ? -1 : 1);
      } else if (slot === 1 && this.aegisTanks.length < 2) {
        this.spawnAegisGroundTank();
      } else if (this.heliosArtilleries.length < 2) {
        this.spawnHeliosArtillery();
      }
      this.unitShowcaseTimer = 2.4;
    }

    // Check wave completion
    if (this.waveKills >= this.waveKillsRequired && this.enemies.length === 0) {
      if (this.waveInSector >= WAVES_PER_SECTOR) {
        // 3 Choreographed Waves cleared -> spawn the Multi-Phase Sector Boss!
        this.spawnBoss(this.sector);
        return;
      }

      this.waveInSector++;
      this.wave++;
      if (this.wave > this.bestWave) {
        this.bestWave = this.wave;
        this.saveProgress();
      }
      this.waveKills = 0;
      this.waveKillsRequired = 10 + this.wave * 2;
      this.rusherSpawnedThisWave = false;
      this.waveElapsed = 0;
      this.spawnTimer = 0.25;
      this.audio.playWaveClear();
      this.addScore(600 * this.wave);
      this.emitState();
      return;
    }

    // Spawn lively enemy formations up to wave quota
    this.spawnTimer -= dt;
    const maxConcurrent = Math.min(11, 5 + Math.floor(this.wave * 0.9));
    const remainingQuota = this.waveKillsRequired - (this.waveKills + this.enemies.length);
    if (this.spawnTimer <= 0 && this.enemies.length < maxConcurrent && remainingQuota > 0) {
      const slots = Math.min(maxConcurrent - this.enemies.length, remainingQuota);
      let burstCount = 1;
      if (this.enemies.length === 0 && slots >= 3) {
        burstCount = 3;
      } else if (slots >= 2 && (this.enemies.length <= 3 || Math.random() < 0.58)) {
        burstCount = 2;
      }

      for (let s = 0; s < burstCount; s++) {
        const roll = Math.random();
        if (roll < 0.4) {
          this.spawnTurret();
        } else if (roll < 0.8) {
          this.spawnShieldDrone();
        } else {
          const pos = this.findClearSpawnPos(1.15, -9.8, 9.8, 1.8, 4.2, -54, -44);
          this.spawnHomingMissile(pos.x, pos.y, pos.z);
        }
      }
      this.spawnTimer = Math.max(0.45, (1.02 - this.wave * 0.045) / this.currentSectorCfg.speedMult);
    }

    // Geometric laser grid & overhead gantry hazards
    this.laserHazardTimer -= dt;
    if (this.laserHazardTimer <= 0) {
      this.spawnLaserGrid(this.pickNextHazardKind());
      this.laserHazardTimer = Math.max(3.0, (5.2 - this.wave * 0.14) / this.currentSectorCfg.speedMult);
    }
  }

  private findClearSpawnPos(
    radius: number,
    minX: number,
    maxX: number,
    minY: number,
    maxY: number,
    minZ: number,
    maxZ: number,
  ): THREE.Vector3 {
    let bestPos = new THREE.Vector3(
      THREE.MathUtils.lerp(minX, maxX, Math.random()),
      THREE.MathUtils.lerp(minY, maxY, Math.random()),
      THREE.MathUtils.lerp(minZ, maxZ, Math.random()),
    );
    let bestClearance = -Infinity;

    for (let attempt = 0; attempt < 14; attempt++) {
      const cx = THREE.MathUtils.lerp(minX, maxX, Math.random());
      const cy = THREE.MathUtils.lerp(minY, maxY, Math.random());
      const cz = THREE.MathUtils.lerp(minZ, maxZ, Math.random());

      let minClearance = Infinity;
      for (const other of this.enemies) {
        const dx = cx - other.group.position.x;
        const dy = cy - other.group.position.y;
        const dz = cz - other.group.position.z;
        const dist = Math.hypot(dx, dy, dz);
        const clearance = dist - (radius + other.radius + ENEMY_PROXIMITY_BUFFER);
        if (clearance < minClearance) minClearance = clearance;
      }

      if (minClearance >= 0.4) {
        return new THREE.Vector3(cx, cy, cz);
      }
      if (minClearance > bestClearance) {
        bestClearance = minClearance;
        bestPos.set(cx, cy, cz);
      }
    }
    return bestPos;
  }

  private pickNextHazardKind(): HazardKind {
    const all: HazardKind[] = ['horizontal_sweep', 'overhead_gate', 'vertical_lanes'];
    const candidates = this.lastHazardKind ? all.filter((k) => k !== this.lastHazardKind) : all;
    const roll = Math.random();
    let chosen: HazardKind;
    if (candidates.length === 3) {
      chosen = roll < 0.42 ? 'overhead_gate' : roll < 0.82 ? 'horizontal_sweep' : 'vertical_lanes';
    } else if (candidates.includes('overhead_gate') && candidates.includes('horizontal_sweep')) {
      chosen = roll < 0.5 ? 'overhead_gate' : 'horizontal_sweep';
    } else {
      chosen = roll < 0.65 ? candidates[0] : candidates[1];
    }
    this.lastHazardKind = chosen;
    return chosen;
  }

  private spawnTurret(): void {
    const e = this.levelPools.turretPool.acquire();
    const radius = 1.5;
    const pos = this.findClearSpawnPos(radius, -10.0, 10.0, 0, 0, -64, -52);
    const maxHp = 4 + Math.floor(this.wave * 0.4);
    e.id = this.nextEntityId++;
    e.group.position.set(pos.x, 0, pos.z);
    e.group.rotation.set(0, 0, 0);
    e.hp = maxHp;
    e.maxHp = maxHp;
    e.shieldHp = 0;
    e.vel.set(0, 0, 12.2 * this.currentSectorCfg.speedMult * this.activeLevelDef.tuning.enemySpeedScale);
    e.sepVel.set(0, 0, 0);
    e.baseY = 0;
    e.targetZ = 18;
    e.fireTimer = 1.15 + Math.random() * 0.9;
    e.age = 0;
    e.phase = Math.random() * Math.PI * 2;
    e.scoreValue = 250;
    e.radius = radius;
    e.hitFlash = 0;
    this.enemies.push(e);
  }

  private spawnShieldDrone(): void {
    const e = this.levelPools.dronePool.acquire();
    const id = this.nextEntityId++;
    const radius = 1.45;
    const baseY = 1.75 + (id % 3) * 0.95;
    // Calibrated combat band: 12m - 28m ahead of player (player default Z = 8.4 -> targetZ in -4..-20)
    const targetZ = PLAYER_DEFAULT_Z - (12.5 + (id % 4) * 3.8);
    const pos = this.findClearSpawnPos(radius, -9.4, 9.4, baseY, baseY, -54, -44);
    e.group.position.set(pos.x, baseY, pos.z);
    e.group.rotation.order = 'YXZ';
    const initialPitch = THREE.MathUtils.degToRad(12);
    e.group.rotation.set(initialPitch, 0, 0);

    const initDistToCam = Math.max(8, this.camera.position.z - pos.z);
    const initApproachT = THREE.MathUtils.clamp((66 - initDistToCam) / (66 - 18), 0, 1);
    const scaleMult = this.activeLevelDef.images.proceduralCharacters.gunshipScaleMult;
    e.group.scale.setScalar(THREE.MathUtils.lerp(0.68, 1.18, initApproachT) * scaleMult);
    e.hullRipple?.update(0, this.elapsed, e.group);

    const maxHp = 3 + Math.floor(this.wave * 0.3);
    e.id = id;
    e.hp = maxHp;
    e.maxHp = maxHp;
    e.shieldHp = 4;
    e.vel.set(0, 0, 8.5 * this.currentSectorCfg.speedMult * this.activeLevelDef.tuning.enemySpeedScale);
    e.sepVel.set(0, 0, 0);
    e.baseY = baseY;
    e.targetZ = targetZ;
    e.fireTimer = 1.35 + Math.random() * 0.95;
    e.age = 0;
    e.phase = Math.random() * Math.PI * 2;
    e.scoreValue = 400;
    e.radius = radius;
    e.hitFlash = 0;
    e.pitchRad = initialPitch;
    e.firingLevelTimer = 0;
    e.muzzleFlashTimer = 0;
    e.vulnerableTimer = 0;
    e.invulnerable = false;
    this.enemies.push(e);
  }

  /**
   * Spawns the Special Vanguard Rusher enemy (once per wave):
   * 1. Rushes rapidly toward player to 2.0m away (closest approach), scaling larger, tilted forward +10°, INVULNERABLE.
   * 2. Hovers at 2.0m for 1.0 second, still tilted forward +10° and INVULNERABLE.
   * 3. Levels off (0°) -> tilts backward -18° (exposing glowing amber/lime ventral core) and retreats backward beyond 2.0m (to 3.5m away), becoming VULNERABLE (2x critical damage).
   */
  public spawnRusher(): void {
    if (this.screen !== 'playing') return;
    const e = this.levelPools.rusherPool.acquire();
    const id = this.nextEntityId++;
    const startX = THREE.MathUtils.clamp(this.playerPos.x + (Math.random() - 0.5) * 4.5, -7.5, 7.5);
    const startY = THREE.MathUtils.clamp(this.playerPos.y + 1.15, 1.3, 3.2);
    const startZ = -44;
    const minDist = Math.max(2.0, this.activeLevelDef.tuning.rusherMinDist);
    e.group.position.set(startX, startY, startZ);
    e.group.rotation.order = 'YXZ';
    const rushPitch = THREE.MathUtils.degToRad(10);
    e.group.rotation.set(rushPitch, 0, 0);
    e.group.scale.setScalar(0.68 * this.activeLevelDef.images.proceduralCharacters.gunshipScaleMult);
    e.hullRipple?.update(0, this.elapsed, e.group);

    const maxHp = 6 + Math.floor(this.sector * 1.5);
    e.id = id;
    e.hp = maxHp;
    e.maxHp = maxHp;
    e.shieldHp = 0;
    e.vel.set(0, 0, 42);
    e.sepVel.set(0, 0, 0);
    e.baseY = startY;
    e.targetZ = this.playerPos.z - minDist;
    e.fireTimer = 99;
    e.age = 0;
    e.phase = Math.random() * Math.PI * 2;
    e.scoreValue = 850;
    e.radius = 1.35;
    e.hitFlash = 0;
    e.pitchRad = rushPitch;
    e.invulnerable = true;
    e.rusherPhase = 'rush';
    e.rusherHoverTimer = 1.0;
    e.vulnerableTimer = 0;
    this.enemies.push(e);
    this.audio.playMissileWarn();
    this.emitState();
  }

  private spawnHomingMissile(x: number, y: number, z: number): void {
    const e = this.levelPools.missilePool.acquire();
    e.id = this.nextEntityId++;
    e.group.position.set(x, y, z);
    e.group.rotation.set(0, 0, 0);
    e.hp = 2;
    e.maxHp = 2;
    e.shieldHp = 0;
    e.vel.set(0, 0, 15.5 * this.activeLevelDef.tuning.enemySpeedScale);
    e.sepVel.set(0, 0, 0);
    e.baseY = y;
    e.targetZ = PLAYER_DEFAULT_Z;
    e.fireTimer = 99;
    e.age = 0;
    e.phase = Math.random() * Math.PI * 2;
    e.scoreValue = 200;
    e.radius = 1.15;
    e.hitFlash = 0;
    e.homingActive = true;
    this.enemies.push(e);
    this.audio.playMissileWarn();
  }

  private spawnLaserGrid(kind: HazardKind): void {
    if (kind === 'horizontal_sweep') {
      const h = this.levelPools.hazardHorizontalPool.acquire();
      const zStart = -48;
      h.group.position.set(0, 0, 0);
      h.state = 'telegraph';
      h.timer = 0;
      h.telegraphDur = 0.65;
      h.activeDur = 3.1;
      h.zPos = zStart;
      h.zSpeed = 25 * this.currentSectorCfg.speedMult * this.activeLevelDef.tuning.enemySpeedScale;
      for (const w of h.warnLines) {
        w.visible = true;
        w.position.set(0, 1.25, zStart);
      }
      if (h.movingRoot) {
        h.movingRoot.position.set(0, 0, zStart);
        h.movingRoot.visible = false;
      }
      this.laserHazards.push(h);
    } else if (kind === 'overhead_gate') {
      const h = this.levelPools.hazardOverheadPool.acquire();
      const zStart = -50;
      h.group.position.set(0, 0, 0);
      h.state = 'telegraph';
      h.timer = 0;
      h.telegraphDur = 0.72;
      h.activeDur = 3.1;
      h.zPos = zStart;
      h.zSpeed = 24 * this.currentSectorCfg.speedMult * this.activeLevelDef.tuning.enemySpeedScale;
      for (const w of h.warnLines) {
        w.visible = true;
        w.position.set(0, 2.35, zStart);
      }
      if (h.movingRoot) {
        h.movingRoot.position.set(0, 0, zStart);
        h.movingRoot.visible = false;
      }
      this.laserHazards.push(h);
    } else {
      const h = this.levelPools.hazardVerticalPool.acquire();
      h.group.position.set(0, 0, 0);
      h.state = 'telegraph';
      h.timer = 0;
      h.telegraphDur = 1.05;
      h.activeDur = 1.45;
      h.zPos = 0;
      h.zSpeed = 0;
      h.laneXs.length = 0;
      for (let i = 0; i < h.beams.length; i++) {
        const lx = -8.2 + i * 8.2 + (Math.random() - 0.5) * 2.2;
        h.laneXs.push(lx);
        h.warnLines[i].position.set(lx, 0.08, -24);
        h.warnLines[i].visible = true;
        h.beams[i].position.set(lx, 1.35, -24);
        h.beams[i].visible = false;
      }
      this.audio.playArtilleryHum(THREE.MathUtils.clamp((h.laneXs[1] ?? 0) - this.playerPos.x, -8, 8));
      this.laserHazards.push(h);
    }
  }

  private clearTwinValkyriesBoss(): void {
    if (this.twinValkyriesRig) {
      this.twinValkyriesRig.root.parent?.remove(this.twinValkyriesRig.root);
      this.twinValkyriesRig = null;
    }
    if (this.dreadnoughtMk1Rig) {
      this.dreadnoughtMk1Rig.root.parent?.remove(this.dreadnoughtMk1Rig.root);
      this.dreadnoughtMk1Rig = null;
    }
    if (this.leviathanRig) {
      this.leviathanRig.root.parent?.remove(this.leviathanRig.root);
      this.leviathanRig = null;
    }
    if (this.hyperionRig) {
      this.hyperionRig.root.parent?.remove(this.hyperionRig.root);
      this.hyperionRig = null;
    }
    if (this.omegaRig) {
      this.omegaRig.root.parent?.remove(this.omegaRig.root);
      this.omegaRig = null;
    }
    this.dreadnoughtPhase = 1;
    this.environmentPools?.setSplineCurve(0.00055, 0);
    for (const ch of this.bossHiddenChildren) ch.visible = true;
    this.bossHiddenChildren = [];
  }

  private spawnBoss(tier: number): void {
    this.audio.setBossIntensity(true);
    this.clearTwinValkyriesBoss();
    const b = this.levelPools.bossPool.acquire();
    b.group.position.set(0, 0.4, -68);
    b.group.rotation.set(0, 0, 0);
    const sectorMod = ((Math.max(1, tier) - 1) % 5) + 1;
    // Prompt e: Monumental 10-22m wide boss scale spanning 2-3 lanes (45-70% upper viewport width)
    // Fighting distance 18-32m, showcase 18-26m, diving as close as 14m during sweeps!
    b.group.scale.setScalar(sectorMod === 3 ? 1.15 : 1.48);

    const activePortCount = tier >= 2 ? 5 : 4;
    const portHp = 22 + tier * 6;
    for (let idx = 0; idx < b.ports.length; idx++) {
      const port = b.ports[idx];
      const enabled = idx < activePortCount;
      port.hp = enabled ? portHp : 0;
      port.maxHp = portHp;
      port.destroyed = !enabled;
      port.hitFlash = 0;
      port.group.visible = enabled;
      port.group.position.copy(port.localOffset);
    }

    const cfg = this.deviceLevelPack.getLevel(tier).sector;
    b.tier = tier;
    b.name =
      sectorMod === 1
        ? 'DREADNOUGHT MK-I ASSAULT CARRIER'
        : sectorMod === 2
          ? 'LEVIATHAN RAIL-SERPENT'
          : sectorMod === 3
            ? 'OBSIDIAN TWIN-VALKYRIES'
            : sectorMod === 4
              ? 'HYPERION CITADEL MK-2 ORBITAL FORTRESS'
              : 'SINGULARITY CORE OMEGA';
    b.targetZ = sectorMod === 3 ? -18.0 : sectorMod === 4 ? -28.0 : sectorMod === 5 ? -24.0 : -22.0;
    // Prompt g: Sector 4 Hyperion Citadel MK-2 has a 60-second orbital cannon countdown!
    const bossTime = sectorMod === 4 ? 60.0 : BOSS_TIME_LIMIT;
    b.timeLeft = bossTime;
    b.maxTime = bossTime;
    b.attackTimer = 1.4;
    b.laserTimer = 3.6;
    b.missileTimer = 4.8;
    b.dying = false;
    b.deathTimer = 0;
    b.nextExplosionAt = 0;
    b.explosionStep = 0;

    const hideDefaultBossHull = (): void => {
      const portSet = new Set<THREE.Object3D>(b.ports.map((p) => p.group));
      for (const ch of b.group.children) {
        if (!portSet.has(ch)) {
          ch.visible = false;
          this.bossHiddenChildren.push(ch);
        }
      }
    };

    if (sectorMod === 1) {
      // Prompt f: Sector 1 Dreadnought MK-I Assault Carrier (14m wide, 22m away, 3 phases)
      hideDefaultBossHull();
      b.group.scale.setScalar(1.0);
      this.dreadnoughtMk1Rig = buildDreadnoughtMk1Rig();
      this.dreadnoughtPhase = 1;
      b.group.add(this.dreadnoughtMk1Rig.root);
    } else if (sectorMod === 2) {
      // Prompt f: Sector 2 Leviathan Rail-Serpent (30m-long, 12 linked hex segments coiling highway arches)
      hideDefaultBossHull();
      b.group.scale.setScalar(1.0);
      this.leviathanRig = buildLeviathanSerpentRig();
      b.group.add(this.leviathanRig.root);
    } else if (sectorMod === 3) {
      // Prompt f: Sector 3 Obsidian Twin-Valkyries banking ±35° off highway walls with sweeping magenta tether
      hideDefaultBossHull();
      b.group.scale.setScalar(1.0);
      this.twinValkyriesRig = buildObsidianTwinValkyriesBoss();
      b.group.add(this.twinValkyriesRig.root);
      this.valkyrieSweepZ = -12;
      this.valkyrieSweepY = 1.3;
    } else if (sectorMod === 4) {
      // Prompt g: Sector 4 Hyperion Citadel MK-2 (22m diameter multi-ring rotating fortress + 5 ports + canyon trench + 60s countdown)
      hideDefaultBossHull();
      b.group.scale.setScalar(1.0);
      this.hyperionRig = buildHyperionCitadelRig();
      b.group.add(this.hyperionRig.root);
    } else if (sectorMod === 5) {
      // Prompt g: Sector 5 Final Boss Singularity Core Omega (3-form shape-shifting Dyson polyhedron)
      hideDefaultBossHull();
      b.group.scale.setScalar(1.0);
      this.omegaRig = buildSingularityOmegaRig();
      b.group.add(this.omegaRig.root);
      this.audio.playBossFormMorph();
    }

    this.boss = b;
    this.emitState();
  }

  // --- Update Entities ---
  private updateEnemies(dt: number): void {
    const count = this.enemies.length;
    while (this.sepTargetsPool.length < count) {
      this.sepTargetsPool.push(new THREE.Vector3());
    }
    const sepTargets = this.sepTargetsPool;
    for (let i = 0; i < count; i++) {
      sepTargets[i].set(0, 0, 0);
    }

    // 1. Pairwise proximity detection & smooth separation steering
    for (let i = 0; i < count; i++) {
      const a = this.enemies[i];
      for (let j = i + 1; j < count; j++) {
        const b = this.enemies[j];
        let dx = a.group.position.x - b.group.position.x;
        let dy = a.group.position.y - b.group.position.y;
        let dz = a.group.position.z - b.group.position.z;
        if (a.kind === 'turret' && b.kind === 'turret') {
          dy = 0;
        }

        const distSq = dx * dx + dy * dy + dz * dz;
        const minSep = a.radius + b.radius + ENEMY_PROXIMITY_BUFFER;
        const detectDist = minSep + ENEMY_DETECT_EXTRA;
        if (distSq >= detectDist * detectDist) continue;

        let dist = Math.sqrt(distSq);
        if (dist < 0.001) {
          const angle = ((a.id * 7 + b.id * 13) % 360) * (Math.PI / 180);
          dx = Math.cos(angle);
          dy = a.kind === 'turret' && b.kind === 'turret' ? 0 : 0.15;
          dz = Math.sin(angle);
          dist = Math.hypot(dx, dy, dz);
        }

        const invDist = 1 / dist;
        const nx = dx * invDist;
        const ny = dy * invDist;
        const nz = dz * invDist;

        const proxT = 1 - dist / detectDist;
        let push = proxT * 9.0;
        if (dist < minSep) {
          const urgentT = 1 - dist / minSep;
          push += urgentT * urgentT * 20.0;
        }

        sepTargets[i].x += nx * push;
        sepTargets[i].y += ny * push;
        sepTargets[i].z += nz * push;
        sepTargets[j].x -= nx * push;
        sepTargets[j].y -= ny * push;
        sepTargets[j].z -= nz * push;
      }
    }

    // 2. Integrate movement + smoothed separation steering per enemy
    for (let i = 0; i < count; i++) {
      const e = this.enemies[i];
      e.age += dt;
      if (e.hitFlash > 0) e.hitFlash -= dt;

      const steer = sepTargets[i];
      if (steer.lengthSq() > 16 * 16) {
        steer.setLength(16);
      }
      e.sepVel.lerp(steer, Math.min(1, dt * 9.5));

      if (e.kind === 'turret') {
        const forwardZ = THREE.MathUtils.clamp(e.vel.z + e.sepVel.z * 0.55, 6.8, 17.5);
        // Stop turrets cleanly at safe combat distance instead of sliding into the player's face!
        const maxTurretZ = this.playerPos.z - 12.5;
        if (e.group.position.z < maxTurretZ) {
          e.group.position.z = Math.min(maxTurretZ, e.group.position.z + forwardZ * dt);
        }
        e.group.position.x += e.sepVel.x * dt;
        e.group.position.x = THREE.MathUtils.clamp(e.group.position.x, -DECK_HALF_WIDTH + 1.3, DECK_HALF_WIDTH - 1.3);
        e.group.position.y = 0.22; // Elevated cleanly above highway surface (zero floor clipping!)

        // Aim towards player
        const dx = this.playerPos.x - e.group.position.x;
        const dz = this.playerPos.z - e.group.position.z;
        e.group.rotation.y = Math.atan2(dx, dz) + Math.PI;

        e.fireTimer -= dt;
        if (e.fireTimer <= 0 && e.group.position.z > -48 && e.group.position.z < this.playerPos.z - 7) {
          this.fireEnemyBolt(e.group.position.clone().add(new THREE.Vector3(0, 1.35, 0)), 18.0, ENEMY_BOLT_TURN_RATE);
          e.fireTimer = Math.max(1.2, 2.1 - this.wave * 0.06);
        }
      } else if (e.kind === 'drone') {
        if (e.vulnerableTimer && e.vulnerableTimer > 0) {
          e.vulnerableTimer = Math.max(0, e.vulnerableTimer - dt);
        }
        const isVulnerable = (e.vulnerableTimer ?? 0) > 0;

        // Hover & strafe cleanly in calibrated 14m-32m combat band (never too close, never clips floor!)
        if (e.group.position.z < e.targetZ) {
          e.group.position.z += Math.min(e.targetZ - e.group.position.z, 15 * dt);
        }
        e.group.position.z = THREE.MathUtils.clamp(e.group.position.z + e.sepVel.z * 0.65 * dt, -48, this.playerPos.z - 13.0);
        const strafeVx = Math.sin(e.age * 1.9 + e.phase) * (isVulnerable ? 2.4 : 6.4);
        e.group.position.x += (strafeVx + e.sepVel.x) * dt;
        e.group.position.x = THREE.MathUtils.clamp(e.group.position.x, -DECK_HALF_WIDTH + 1.5, DECK_HALF_WIDTH - 1.5);

        const targetY = Math.max(2.6, e.baseY + 0.5) + Math.sin(e.age * 3.0 + e.phase) * 0.42;
        e.group.position.y = THREE.MathUtils.lerp(e.group.position.y, targetY, Math.min(1, dt * 6));
        e.group.position.y = THREE.MathUtils.clamp(e.group.position.y + e.sepVel.y * 0.42 * dt, 2.4, 5.6);

        // Dynamic scale boost as gunships approach
        const distToCam = Math.max(8, this.camera.position.z - e.group.position.z);
        const approachT = THREE.MathUtils.clamp((66 - distToCam) / (66 - 18), 0, 1);
        const targetScale = THREE.MathUtils.lerp(0.68, 1.18, approachT);
        const curScale = THREE.MathUtils.lerp(e.group.scale.x, targetScale, Math.min(1, dt * 8));
        e.group.scale.setScalar(curScale);

        // Telegraphed Combat Posture:
        // +12° forward armored lean while advancing/charging, 0° when firing, -18° backward recoil when stunned/vulnerable!
        if (e.firingLevelTimer && e.firingLevelTimer > 0) {
          e.firingLevelTimer = Math.max(0, e.firingLevelTimer - dt);
        }
        e.fireTimer -= dt;
        const canFireRange = e.group.position.z > -44 && !isVulnerable;
        const chargingAttack = canFireRange && e.fireTimer <= 0.45 && e.fireTimer > 0;
        const levelingToFire = (e.firingLevelTimer ?? 0) > 0;
        const targetPitchDeg = isVulnerable ? -18 : levelingToFire ? 0 : chargingAttack ? 15 : 12;
        e.pitchRad = THREE.MathUtils.lerp(
          e.pitchRad ?? THREE.MathUtils.degToRad(12),
          THREE.MathUtils.degToRad(targetPitchDeg),
          Math.min(1, dt * 13),
        );

        // Flanking Curve Dive bank (±25° to ±35°) so trajectory is readable before projectiles fire
        const dxToPlayer = this.playerPos.x - e.group.position.x;
        const dzToPlayer = Math.max(4, this.playerPos.z - e.group.position.z);
        const targetYaw = THREE.MathUtils.clamp(Math.atan2(dxToPlayer, dzToPlayer) * 0.16, -0.22, 0.22);
        const targetRoll = THREE.MathUtils.clamp(-strafeVx * 0.082, -0.58, 0.58);

        e.group.rotation.order = 'YXZ';
        e.group.rotation.y = THREE.MathUtils.lerp(e.group.rotation.y, targetYaw, Math.min(1, dt * 6));
        e.group.rotation.x = e.pitchRad;
        e.group.rotation.z = THREE.MathUtils.lerp(e.group.rotation.z, targetRoll, Math.min(1, dt * 7));

        // Side-specific glow indicators: magenta charge strips when about to fire; amber/lime ventral core when exposed
        if (e.chargeIndicators) {
          const chargeOp = chargingAttack ? 0.55 + 0.45 * Math.sin(this.elapsed * 28) : 0.12;
          for (const ci of e.chargeIndicators) {
            (ci.material as THREE.MeshBasicMaterial).opacity = chargeOp;
          }
        }
        if (e.ventralCore) {
          const corePulse = isVulnerable ? 1.35 + 0.25 * Math.sin(this.elapsed * 20) : 0.9;
          e.ventralCore.scale.set(1.2 * corePulse, 0.72 * corePulse, 1.35 * corePulse);
          (e.ventralCore.material as THREE.MeshBasicMaterial).color.setHex(isVulnerable ? 0x7cff3b : 0xff9e00);
        }

        if (e.thrusterFlames) {
          for (let fIdx = 0; fIdx < e.thrusterFlames.length; fIdx++) {
            const flame = e.thrusterFlames[fIdx];
            const flicker = 0.86 + 0.28 * Math.sin(this.elapsed * 32 + e.phase + fIdx * 1.7);
            flame.scale.set(1, flicker, 1);
          }
        }

        if (e.muzzleFlash) {
          if (e.muzzleFlashTimer && e.muzzleFlashTimer > 0) {
            e.muzzleFlashTimer = Math.max(0, e.muzzleFlashTimer - dt);
            e.muzzleFlash.visible = e.muzzleFlashTimer > 0;
            const flashScale = 0.6 + (e.muzzleFlashTimer / 0.12) * 0.9;
            e.muzzleFlash.scale.set(flashScale, flashScale, flashScale * 1.8);
          } else {
            e.muzzleFlash.visible = false;
          }
        }

        e.hullRipple?.update(dt, this.elapsed, e.group);

        if (e.fireTimer <= 0 && canFireRange) {
          e.firingLevelTimer = 0.42;
          e.muzzleFlashTimer = 0.12;
          let muzzleOrigin: THREE.Vector3;
          if (e.muzzleFlash) {
            e.group.updateMatrixWorld(true);
            muzzleOrigin = e.muzzleFlash.getWorldPosition(new THREE.Vector3());
          } else {
            muzzleOrigin = e.group.position.clone().add(new THREE.Vector3(0, 0.25, 1.5));
          }
          this.fireEnemyBolt(
            muzzleOrigin,
            19.0,
            Math.min(ENEMY_BOLT_TURN_RATE + 0.1, ENEMY_BOLT_MAX_TURN_RATE),
          );
          e.fireTimer = Math.max(1.3, 2.25 - this.wave * 0.06);
        }
      } else if (e.kind === 'rusher') {
        // SPECIAL VANGUARD RUSHER (Once per Wave):
        // Phase 1 ('rush'): Flies rapidly toward player to 2.0m away (closest approach), scaling larger, tilted +10° forward, INVULNERABLE
        // Phase 2 ('hover'): Hovers at 2.0m away for 1.0 second, tilted +10° forward, INVULNERABLE
        // Phase 3 ('retreat'): Levels off (0°) -> tilts backward -18° exposing glowing amber/lime ventral core, retreats beyond 2.0m to 3.5m away
        // Phase 4 ('vulnerable'): At 3.5m+ away, becomes VULNERABLE (2x critical damage) and can be destroyed!
        const minDist = Math.max(2.0, this.activeLevelDef.tuning.rusherMinDist);
        const retreatDist = Math.max(minDist + 1.0, this.activeLevelDef.tuning.rusherRetreatDist);
        const hoverZ = this.playerPos.z - minDist;
        const retreatZ = this.playerPos.z - retreatDist;
        const targetX = THREE.MathUtils.clamp(this.playerPos.x + Math.sin(e.age * 2.2) * 1.1, -9.5, 9.5);
        const targetY = THREE.MathUtils.clamp(this.playerPos.y + 1.15, 1.25, 3.8);

        let targetPitchDeg = 10;
        if (e.rusherPhase === 'rush') {
          e.invulnerable = true;
          targetPitchDeg = 10;
          const dz = hoverZ - e.group.position.z;
          const stepZ = Math.min(dz, 44 * dt);
          e.group.position.z = Math.min(hoverZ, e.group.position.z + Math.max(0, stepZ));
          e.group.position.x = THREE.MathUtils.lerp(e.group.position.x, targetX, Math.min(1, dt * 4.5));
          e.group.position.y = THREE.MathUtils.lerp(e.group.position.y, targetY, Math.min(1, dt * 4.5));
          if (e.group.position.z >= hoverZ - 0.08) {
            e.group.position.z = hoverZ;
            e.rusherPhase = 'hover';
            e.rusherHoverTimer = 1.0;
          }
        } else if (e.rusherPhase === 'hover') {
          e.invulnerable = true;
          targetPitchDeg = 10;
          e.group.position.z = Math.min(hoverZ, THREE.MathUtils.lerp(e.group.position.z, hoverZ, Math.min(1, dt * 14)));
          e.group.position.x = THREE.MathUtils.lerp(e.group.position.x, targetX, Math.min(1, dt * 3.5));
          e.group.position.y = THREE.MathUtils.lerp(e.group.position.y, targetY + Math.sin(e.age * 10) * 0.08, Math.min(1, dt * 8));
          e.rusherHoverTimer = Math.max(0, (e.rusherHoverTimer ?? 1.0) - dt);
          if (e.rusherHoverTimer <= 0) {
            e.rusherPhase = 'retreat';
          }
        } else if (e.rusherPhase === 'retreat') {
          // Level off (0°) -> tilt backward -18° as it retreats from 2.0m to 3.5m away
          e.invulnerable = true;
          targetPitchDeg = -18;
          e.group.position.z = Math.min(hoverZ, Math.max(retreatZ, e.group.position.z - 5.2 * dt));
          e.group.position.x = THREE.MathUtils.lerp(e.group.position.x, targetX, Math.min(1, dt * 2.5));
          e.group.position.y = THREE.MathUtils.lerp(e.group.position.y, targetY + 0.35, Math.min(1, dt * 5));
          if (e.group.position.z <= retreatZ + 0.08) {
            e.group.position.z = retreatZ;
            e.rusherPhase = 'vulnerable';
            e.invulnerable = false;
            e.vulnerableTimer = 99;
          }
        } else {
          // 'vulnerable': stays tilted backward -18° at ~3.5m..3.8m away, exposing glowing core!
          e.invulnerable = false;
          targetPitchDeg = -18;
          const holdZ = this.playerPos.z - (retreatDist + 0.3);
          e.group.position.z = Math.min(hoverZ, THREE.MathUtils.lerp(e.group.position.z, holdZ, Math.min(1, dt * 3.5)));
          e.group.position.x = THREE.MathUtils.lerp(
            e.group.position.x,
            THREE.MathUtils.clamp(this.playerPos.x + Math.sin(e.age * 2.0) * 2.2, -9.5, 9.5),
            Math.min(1, dt * 2.4),
          );
          e.group.position.y = THREE.MathUtils.lerp(e.group.position.y, targetY + 0.35, Math.min(1, dt * 5));
        }

        // Scale smoothly larger as Rusher approaches from -44m to 2.0m away
        const distToPlayerZ = Math.max(minDist, this.playerPos.z - e.group.position.z);
        const approachScaleT = THREE.MathUtils.clamp((44 - distToPlayerZ) / (44 - minDist), 0, 1);
        const targetScale =
          THREE.MathUtils.lerp(0.48, 0.78, approachScaleT) *
          this.activeLevelDef.images.proceduralCharacters.gunshipScaleMult;
        e.group.scale.setScalar(THREE.MathUtils.lerp(e.group.scale.x, targetScale, Math.min(1, dt * 10)));

        e.pitchRad = THREE.MathUtils.lerp(
          e.pitchRad ?? THREE.MathUtils.degToRad(10),
          THREE.MathUtils.degToRad(targetPitchDeg),
          Math.min(1, dt * 12),
        );
        e.group.rotation.order = 'YXZ';
        e.group.rotation.x = e.pitchRad;
        e.group.rotation.y = 0;
        e.group.rotation.z = Math.sin(e.age * 4) * 0.06;

        // Visual telemetry: magenta charge strips glow hot during rush/hover; amber-lime ventral core blazes when retreating/vulnerable!
        if (e.chargeIndicators) {
          const rushGlow = e.invulnerable ? 0.65 + 0.35 * Math.sin(this.elapsed * 26) : 0.08;
          for (const ci of e.chargeIndicators) {
            (ci.material as THREE.MeshBasicMaterial).opacity = rushGlow;
          }
        }
        if (e.ventralCore) {
          const exposed = e.rusherPhase === 'retreat' || e.rusherPhase === 'vulnerable';
          const pulse = exposed ? 1.5 + 0.35 * Math.sin(this.elapsed * 22) : 0.7;
          e.ventralCore.scale.set(1.25 * pulse, 0.8 * pulse, 1.4 * pulse);
          (e.ventralCore.material as THREE.MeshBasicMaterial).color.setHex(
            e.rusherPhase === 'vulnerable' ? 0x7cff3b : 0xff9e00,
          );
        }

        if (e.thrusterFlames) {
          for (let fIdx = 0; fIdx < e.thrusterFlames.length; fIdx++) {
            const flame = e.thrusterFlames[fIdx];
            const boost = e.rusherPhase === 'rush' ? 1.55 : 0.95;
            flame.scale.set(1, boost + 0.25 * Math.sin(this.elapsed * 34 + fIdx), 1);
          }
        }
        e.hullRipple?.update(dt, this.elapsed, e.group);
      } else if (e.kind === 'missile') {
        const playerTarget = this.tmpVec.set(this.playerPos.x, this.playerPos.y + 1.0, this.playerPos.z);
        const missileSpeed = 16.0;
        if (e.homingActive) {
          const distToTarget = e.group.position.distanceTo(playerTarget);
          if (
            e.group.position.z >= this.playerPos.z - ENEMY_MISSILE_CUTOFF_Z ||
            distToTarget <= ENEMY_MISSILE_BREAK_DIST
          ) {
            e.homingActive = false;
          } else {
            const curDir = this.tmpVec2.copy(e.vel).normalize();
            const desiredDir = new THREE.Vector3().subVectors(playerTarget, e.group.position).normalize();
            const dot = THREE.MathUtils.clamp(curDir.dot(desiredDir), -1, 1);
            if (dot < 0.42) {
              e.homingActive = false;
            } else {
              const angle = Math.acos(dot);
              const maxTurn = ENEMY_MISSILE_TURN_RATE * dt;
              if (angle > 0.0005) {
                if (angle <= maxTurn) {
                  curDir.copy(desiredDir);
                } else {
                  const axis = new THREE.Vector3().crossVectors(curDir, desiredDir);
                  if (axis.lengthSq() > 1e-8) {
                    axis.normalize();
                    curDir.applyAxisAngle(axis, maxTurn).normalize();
                  }
                }
              }
              if (curDir.z < 0.52) {
                curDir.z = 0.52;
                curDir.normalize();
              }
              e.vel.copy(curDir).multiplyScalar(missileSpeed);
              e.vel.addScaledVector(e.sepVel, 0.35 * dt * 8);
              e.vel.setLength(missileSpeed);
            }
          }
        }
        e.vel.z = Math.max(e.vel.z, 9.5);
        e.group.position.addScaledVector(e.vel, dt);
        e.group.position.x = THREE.MathUtils.clamp(e.group.position.x, -DECK_HALF_WIDTH + 1.0, DECK_HALF_WIDTH - 1.0);
        e.group.position.y = THREE.MathUtils.clamp(e.group.position.y, 0.9, 6.2);
        e.group.lookAt(e.group.position.clone().add(e.vel));
        e.group.rotateY(Math.PI);

        if (Math.random() < (e.homingActive ? 0.45 : 0.22)) {
          this.spawnSpark(e.group.position.clone(), 0xff5522, 0.25, 0.35);
        }
      }
    }

    // 3. Hard non-overlap safety projection so enemies never clip or collide with each other
    for (let iter = 0; iter < 2; iter++) {
      for (let i = 0; i < count; i++) {
        const a = this.enemies[i];
        if (a.kind === 'rusher') continue;
        for (let j = i + 1; j < count; j++) {
          const b = this.enemies[j];
          if (b.kind === 'rusher') continue;
          let dx = a.group.position.x - b.group.position.x;
          let dy = a.group.position.y - b.group.position.y;
          let dz = a.group.position.z - b.group.position.z;
          if (a.kind === 'turret' && b.kind === 'turret') {
            dy = 0;
          }
          const minAllowed = a.radius + b.radius + ENEMY_MIN_HARD_GAP;
          const distSq = dx * dx + dy * dy + dz * dz;
          if (distSq >= minAllowed * minAllowed) continue;

          let dist = Math.sqrt(distSq);
          if (dist < 0.001) {
            const angle = ((a.id * 11 + b.id * 17) % 360) * (Math.PI / 180);
            dx = Math.cos(angle);
            dy = 0;
            dz = Math.sin(angle);
            dist = 1;
          }
          const overlap = (minAllowed - dist) * 0.5;
          const inv = 1 / dist;
          const px = dx * inv * overlap;
          const py = dy * inv * overlap;
          const pz = dz * inv * overlap;

          a.group.position.x = THREE.MathUtils.clamp(a.group.position.x + px, -DECK_HALF_WIDTH + 1.2, DECK_HALF_WIDTH - 1.2);
          a.group.position.z += pz;
          if (a.kind !== 'turret') {
            a.group.position.y = THREE.MathUtils.clamp(a.group.position.y + py, 1.35, 5.4);
          }

          b.group.position.x = THREE.MathUtils.clamp(b.group.position.x - px, -DECK_HALF_WIDTH + 1.2, DECK_HALF_WIDTH - 1.2);
          b.group.position.z -= pz;
          if (b.kind !== 'turret') {
            b.group.position.y = THREE.MathUtils.clamp(b.group.position.y - py, 1.35, 5.4);
          }
        }
      }
    }

    // 4. Player collision & camera culling (Rusher hovers safely at 2.0m -> 3.5m without contact insta-kill)
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (e.kind !== 'rusher') {
        const distToPlayer = e.group.position.distanceTo(
          this.tmpVec.set(this.playerPos.x, this.playerPos.y + 1.0, this.playerPos.z),
        );
        if (distToPlayer < e.radius + 0.78 && this.dodgeTimer <= 0) {
          const isProjectile = e.kind === 'missile';
          const shielded = this.shieldCharges > 0 && this.invulnTimer <= 0;
          this.hitPlayer(e.group.position, isProjectile ? 'projectile' : 'obstacle');
          if (isProjectile && shielded) {
            this.levelPools.releaseEnemy(e);
            this.enemies.splice(i, 1);
          } else {
            this.destroyEnemy(i, false);
          }
          continue;
        }
      }

      // Cull > 4 meters behind camera -> park in character pool at y = -10000 with physics/AI paused
      if (e.group.position.z > this.camera.position.z + 4.0) {
        this.levelPools.releaseEnemy(e);
        this.enemies.splice(i, 1);
      }
    }
  }

  private fireEnemyBolt(origin: THREE.Vector3, speed: number, turnRate = ENEMY_BOLT_TURN_RATE): void {
    if (this.enemyBolts.length >= MAX_ENEMY_BOLTS) return;
    const dir = this.tmpVec6
      .set(this.playerPos.x - origin.x, this.playerPos.y + 1.05 - origin.y, this.playerPos.z - origin.z)
      .normalize();

    const b = this.levelPools.enemyBoltPool.acquire();
    b.group.position.copy(origin);
    b.group.lookAt(origin.x + dir.x, origin.y + dir.y, origin.z + dir.z);
    b.vel.copy(dir).multiplyScalar(speed);
    b.speed = speed;
    b.turnRate = Math.min(turnRate, ENEMY_BOLT_MAX_TURN_RATE);
    b.homingActive = true;
    b.trailTimer = 0.04;
    b.life = 4.5;
    b.radius = 0.44;
    b.ring.visible = b.vfxEnabled !== false;
    this.enemyBolts.push(b);
  }

  private updateLaserHazards(dt: number): void {
    for (let i = this.laserHazards.length - 1; i >= 0; i--) {
      const h = this.laserHazards[i];
      h.timer += dt;

      if (h.state === 'telegraph') {
        const blink = 0.25 + 0.55 * Math.abs(Math.sin(h.timer * 18));
        for (const w of h.warnLines) {
          (w.material as THREE.MeshBasicMaterial).opacity = blink;
        }
        if (h.timer >= h.telegraphDur) {
          h.state = 'active';
          h.timer = 0;
          for (const w of h.warnLines) w.visible = false;
          if (h.movingRoot) {
            h.movingRoot.visible = true;
          } else {
            for (const b of h.beams) b.visible = true;
          }
        }
      } else if (h.state === 'active') {
        if (h.kind === 'horizontal_sweep') {
          h.zPos += h.zSpeed * dt;
          if (h.movingRoot) {
            h.movingRoot.position.z = h.zPos;
          }
          // Subtle animated laser energy crackle
          const crackle = 0.8 + 0.2 * Math.sin(this.elapsed * 42);
          for (const b of h.beams) {
            b.scale.set(crackle, 1, crackle);
          }
          // Prompt h: 3D spatial Doppler "zzzhwoom" fly-by as laser hurdle whips past player (only when hazard SFX is active in FOV)
          if (h.sfxEnabled !== false && Math.abs(h.zPos - this.playerPos.z) < 4.5 && !this.dopplerPlayedHazards.has(h)) {
            this.dopplerPlayedHazards.add(h);
            this.audio.playDopplerFlyBy(-this.playerPos.x * 0.45);
          }
          // Low laser hurdle blocks y = 0..2.0; fly UP over it, pass through a Rail Gun hex breach hole, or Thruster Dodge!
          const dzHurdle = Math.abs(h.zPos - this.playerPos.z);
          const inBreachHurdle = Boolean(h.breached && Math.abs(this.playerPos.x - (h.breachX ?? 0)) < (h.breachRadius ?? 2.6));
          if (dzHurdle < 0.76 && this.playerPos.y < 2.0 && !inBreachHurdle) {
            if (this.dodgeTimer > 0) {
              this.tryTriggerNearMissGraze(h, this.playerPos.x, this.playerPos.y + 1.0, h.zPos);
            } else {
              this.hitPlayer(new THREE.Vector3(this.playerPos.x, 1.25, h.zPos - 0.8), 'obstacle');
            }
          } else if (
            this.grazeWindowTimer > 0 &&
            dzHurdle < 0.76 + GRAZE_DISTANCE_METERS &&
            this.playerPos.y < 2.0 + GRAZE_DISTANCE_METERS
          ) {
            this.tryTriggerNearMissGraze(h, this.playerPos.x, this.playerPos.y + 1.0, h.zPos);
          }
          if (h.zPos > 16 || h.timer >= h.activeDur) {
            this.levelPools.releaseLaserHazard(h);
            this.laserHazards.splice(i, 1);
          }
        } else if (h.kind === 'overhead_gate') {
          h.zPos += h.zSpeed * dt;
          if (h.movingRoot) {
            h.movingRoot.position.z = h.zPos;
          }
          if (h.sfxEnabled !== false && Math.abs(h.zPos - this.playerPos.z) < 4.8 && !this.dopplerPlayedHazards.has(h)) {
            this.dopplerPlayedHazards.add(h);
            this.audio.playDopplerFlyBy(-this.playerPos.x * 0.45);
          }
          // Overhead amber beam blocks y >= 2.15 unless ducking or flying through a Rail Gun hexagonal breach hole!
          const playerTop = this.playerPos.y + (this.ducking ? PLAYER_HEIGHT_DUCKING : PLAYER_HEIGHT_STANDING);
          const dzGate = Math.abs(h.zPos - this.playerPos.z);
          const inBreachGate = Boolean(h.breached && Math.abs(this.playerPos.x - (h.breachX ?? 0)) < (h.breachRadius ?? 2.6));
          if (dzGate < 0.9 && playerTop > 2.15 && !inBreachGate) {
            if (this.dodgeTimer > 0) {
              this.tryTriggerNearMissGraze(h, this.playerPos.x, this.playerPos.y + 1.2, h.zPos);
            } else {
              this.hitPlayer(new THREE.Vector3(this.playerPos.x, this.playerPos.y + 1.4, h.zPos - 0.8), 'obstacle');
            }
          } else if (
            this.grazeWindowTimer > 0 &&
            dzGate < 0.9 + GRAZE_DISTANCE_METERS &&
            playerTop > 2.15 - GRAZE_DISTANCE_METERS
          ) {
            this.tryTriggerNearMissGraze(h, this.playerPos.x, this.playerPos.y + 1.2, h.zPos);
          }
          if (h.zPos > 16 || h.timer >= h.activeDur) {
            this.levelPools.releaseLaserHazard(h);
            this.laserHazards.splice(i, 1);
          }
        } else {
          for (const lx of h.laneXs) {
            const dxLane = Math.abs(lx - this.playerPos.x);
            const inBreachLane = Boolean(h.breached && Math.abs(lx - (h.breachX ?? 999)) < 1.5);
            if (dxLane < 0.88 && !inBreachLane) {
              if (this.dodgeTimer > 0) {
                this.tryTriggerNearMissGraze(h, lx, this.playerPos.y + 1.1, this.playerPos.z - 0.4);
              } else {
                this.hitPlayer(new THREE.Vector3(lx, this.playerPos.y + 1.1, this.playerPos.z - 0.6), 'obstacle');
              }
              break;
            } else if (this.grazeWindowTimer > 0 && dxLane < 0.88 + GRAZE_DISTANCE_METERS) {
              this.tryTriggerNearMissGraze(h, lx, this.playerPos.y + 1.1, this.playerPos.z - 0.4);
              break;
            }
          }
          if (h.timer >= h.activeDur) {
            this.levelPools.releaseLaserHazard(h);
            this.laserHazards.splice(i, 1);
          }
        }
      }
    }
  }

  private updateBoss(dt: number): void {
    const b = this.boss;
    if (!b || !b.active || b.physicsSuspended) return;

    // Cinematic chain-reaction death sequence!
    if (b.dying) {
      b.deathTimer += dt;
      // Prompt f: Shatter Dreadnought MK-I into tumbling code-generated hull slabs on finisher!
      if (this.dreadnoughtMk1Rig) {
        if (!this.dreadnoughtMk1Rig.shattered) {
          this.dreadnoughtMk1Rig.shattered = true;
          this.audio.playBossHullGroan(0);
          for (const sl of this.dreadnoughtMk1Rig.hullSlabs) {
            sl.mesh.visible = true;
            sl.mesh.position.set((Math.random() - 0.5) * 8, 4.2 + (Math.random() - 0.5) * 2, 0);
          }
        }
        for (const sl of this.dreadnoughtMk1Rig.hullSlabs) {
          sl.mesh.position.addScaledVector(sl.vel, dt);
          sl.vel.y -= 9.8 * dt;
          sl.mesh.rotation.x += sl.rotVel.x * dt;
          sl.mesh.rotation.y += sl.rotVel.y * dt;
          sl.mesh.rotation.z += sl.rotVel.z * dt;
        }
      }
      b.group.position.y -= dt * 1.4;
      b.group.rotation.z = Math.sin(b.deathTimer * 18) * 0.04;

      if (b.deathTimer >= b.nextExplosionAt) {
        b.nextExplosionAt += 0.21;
        b.explosionStep++;
        const exPos = b.group.position.clone().add(
          new THREE.Vector3(
            (Math.random() - 0.5) * 16,
            1.5 + Math.random() * 7.5,
            (Math.random() - 0.5) * 6,
          ),
        );
        const colors = [0xffd426, 0xff2288, 0x00f5ff, 0xff6622];
        const col = colors[b.explosionStep % colors.length];
        this.spawnExplosion(exPos, col, 3.8 + Math.random() * 2.2);
        this.audio.playBossChainExplosion(b.explosionStep);
        this.shakeIntensity = Math.max(this.shakeIntensity, 0.75);
      }

      if (b.deathTimer >= 2.35) {
        // Final massive detonation & Between-Sector Overclock Upgrade Selection!
        this.spawnExplosion(b.group.position.clone().add(new THREE.Vector3(0, 4.5, 0)), 0xffffff, 9.5);
        const bonus = 5000 * b.tier + Math.floor(b.timeLeft * 120);
        this.levelPools.bossPool.release(b);
        this.addScore(bonus);
        this.boss = null;
        this.audio.setBossIntensity(false);
        this.audio.playWaveClear();

        // Pause gameplay cleanly and display the 3 Overclock upgrade cards 3-across in crisp sans-serif!
        this.hologramPool.releaseActive();
        this.floatingOverclockCards?.clear();
        this.sectorBannerTimer = 0;
        this.pendingUpgrades = pickUpgradeChoices(this.activeUpgrades, 3);
        this.screen = 'upgrade';
        this.audio.playOverclockCardDeploy();
        this.emitState();
      }
      return;
    }

    // Animate Sector 1 Dreadnought MK-I, Sector 2 Leviathan Rail-Serpent, Sector 3 Obsidian Twin-Valkyries!
    if (this.dreadnoughtMk1Rig) {
      const dr = this.dreadnoughtMk1Rig;
      const alivePorts = b.ports.filter((p) => !p.destroyed).length;
      const nextPhase = alivePorts <= 1 ? 3 : alivePorts <= 2 ? 2 : 1;
      if (nextPhase > this.dreadnoughtPhase) {
        this.dreadnoughtPhase = nextPhase;
        this.audio.playBossHullGroan(0);
        this.audio.playBossFormMorph();
        if (nextPhase === 2) {
          // Phase 2: launch a pair of Vanguard Rushers when bow plates split apart!
          this.modularEnemies?.spawn('vanguard_rusher', 0, -24, 3);
          this.modularEnemies?.spawn('vanguard_rusher', 2, -28, 3);
        }
      }
      const desiredZ = this.dreadnoughtPhase === 3 ? -16.0 : -22.0;
      b.group.position.z = THREE.MathUtils.lerp(b.group.position.z, desiredZ, Math.min(1, dt * 3.0));
      b.group.position.x = Math.sin(this.elapsed * (this.dreadnoughtPhase === 3 ? 1.1 : 0.65)) * 2.6;

      // Phase 1: +12° forward bow closed; Phase 2: armor splits, -15° tilt exposes central amber reactor core; Phase 3: enraged!
      const targetPitchDeg = this.dreadnoughtPhase === 1 ? 12 : this.dreadnoughtPhase === 2 ? -15 : 8 * Math.sin(this.elapsed * 2.4);
      b.group.rotation.x = THREE.MathUtils.lerp(b.group.rotation.x, THREE.MathUtils.degToRad(targetPitchDeg), Math.min(1, dt * 5));
      b.group.rotation.z = THREE.MathUtils.lerp(b.group.rotation.z, -b.group.position.x * 0.03, Math.min(1, dt * 5));

      const splitX = this.dreadnoughtPhase >= 2 ? 2.65 : 0.0;
      dr.leftBowPlate.position.x = THREE.MathUtils.lerp(dr.leftBowPlate.position.x, -splitX, Math.min(1, dt * 4.5));
      dr.rightBowPlate.position.x = THREE.MathUtils.lerp(dr.rightBowPlate.position.x, splitX, Math.min(1, dt * 4.5));
      dr.centralCore.visible = this.dreadnoughtPhase >= 2;
      dr.centralCore.rotation.y += dt * 3.2;
      dr.centralCore.scale.setScalar(1.0 + 0.16 * Math.sin(this.elapsed * 14));

      // Sweeping magenta lance beams
      const lanceActive = Math.sin(this.elapsed * 1.4) > 0.15;
      for (let li = 0; li < dr.sweepingLances.length; li++) {
        dr.sweepingLances[li].visible = lanceActive;
        dr.sweepingLances[li].rotation.y = Math.sin(this.elapsed * 2.1 + li * Math.PI) * 0.32;
      }

      // Map thermal ports to left/right wings (Phase 1) & central amber reactor core (Phase 2/3)
      const pOffsets = [
        new THREE.Vector3(-6.2, 4.1, 1.8),
        new THREE.Vector3(6.2, 4.1, 1.8),
        new THREE.Vector3(0, 4.4, 2.9),
        new THREE.Vector3(0, 5.2, 2.6),
      ];
      for (let pi = 0; pi < Math.min(4, b.ports.length); pi++) {
        if (!b.ports[pi].destroyed) b.ports[pi].group.position.copy(pOffsets[pi]);
      }
    } else if (this.leviathanRig) {
      // Prompt f (Sector 2): 30m-long 12-segment Leviathan Rail-Serpent coiling around highway tunnel arches!
      const lev = this.leviathanRig;
      b.group.position.set(0, 0, THREE.MathUtils.lerp(b.group.position.z, -20.0, Math.min(1, dt * 2.6)));
      b.group.rotation.set(0, 0, 0);
      const t = this.elapsed * 1.35;
      const activeInnerNode = Math.floor(this.elapsed * 1.8) % 10 + 1;
      for (let si = 0; si < lev.segments.length; si++) {
        const phase = t - si * 0.38;
        const sx = Math.sin(phase) * 9.5;
        const sy = 5.4 + Math.cos(phase * 1.5) * 2.2 + si * 0.14; // Keeps every segment >= 3.2m clear above floor!
        const sz = -2.0 - si * 2.5; // 30m serpent kept safely ahead of player!
        const seg = lev.segments[si];
        seg.position.set(sx, sy, sz);
        seg.rotation.z = -Math.cos(phase) * 0.45;
        seg.rotation.y = Math.cos(phase) * 0.35;

        // Open glowing orange dorsal weak-point nodes sequentially along inner side of turns!
        const innerTurn = Math.abs(Math.sin(phase)) > 0.45;
        const isOpen = innerTurn && Math.abs(si - activeInnerNode) <= 2;
        lev.dorsalNodes[si].scale.setScalar(isOpen ? 1.45 : 0.45);
        lev.dorsalMats[si].opacity = isOpen ? 0.96 : 0.18;
      }
      // Attach hit ports to the coiling inner-turn dorsal segments
      const portSegs = [1, 3, 5, 7, 9];
      for (let pi = 0; pi < b.ports.length; pi++) {
        if (!b.ports[pi].destroyed) {
          const seg = lev.segments[portSegs[pi % portSegs.length]];
          b.ports[pi].group.position.set(seg.position.x, seg.position.y + 1.55, seg.position.z);
        }
      }
    } else if (this.twinValkyriesRig) {
      b.group.position.set(0, 0, THREE.MathUtils.lerp(b.group.position.z, b.targetZ, Math.min(1, dt * 2.8)));
      this.valkyrieSweepZ += dt * 11.5;
      if (this.valkyrieSweepZ > 16) {
        this.valkyrieSweepZ = -10;
        this.valkyrieSweepY = this.valkyrieSweepY < 2.0 ? 2.85 : 1.25;
      }
      const xSpan = 8.4 + Math.sin(this.elapsed * 1.8) * 1.1; // Banking right off the highway walls!
      const yPos = THREE.MathUtils.clamp(this.valkyrieSweepY + 1.1, 1.35, 4.4);
      const zOff = this.valkyrieSweepZ * 0.38;
      this.twinValkyriesRig.leftShip.position.set(-xSpan, yPos, zOff);
      this.twinValkyriesRig.rightShip.position.set(xSpan, yPos, zOff);
      // Prompt f: Exact ±35° wall banking tolerance while linking sweeping magenta laser tether!
      this.twinValkyriesRig.leftShip.rotation.z = -THREE.MathUtils.degToRad(35);
      this.twinValkyriesRig.rightShip.rotation.z = THREE.MathUtils.degToRad(35);

      const tetherSpan = Math.max(2, (xSpan - 2.4) * 2);
      this.twinValkyriesRig.tetherMesh.position.set(0, yPos - 0.1, zOff + 0.72);
      this.twinValkyriesRig.tetherMesh.scale.set(tetherSpan, 1 + 0.25 * Math.sin(this.elapsed * 30), 1);

      const portPos = [
        new THREE.Vector3(-xSpan + 0.8, yPos + 0.4, zOff + 1.2),
        new THREE.Vector3(xSpan - 0.8, yPos + 0.4, zOff + 1.2),
        new THREE.Vector3(-xSpan - 0.6, yPos - 0.4, zOff + 0.5),
        new THREE.Vector3(xSpan + 0.6, yPos - 0.4, zOff + 0.5),
        new THREE.Vector3(0, yPos + 0.6, zOff + 0.72),
      ];
      for (let pi = 0; pi < b.ports.length; pi++) {
        if (!b.ports[pi].destroyed) b.ports[pi].group.position.copy(portPos[pi]);
      }
    } else if (this.hyperionRig) {
      // Prompt g (Sector 4): Hyperion Citadel MK-2 Orbital Fortress (22m diameter, 5 rotating ports behind shifting shutters, outer ring locks -> canyon trench dive!)
      const hyp = this.hyperionRig;
      b.group.position.set(0, 0, THREE.MathUtils.lerp(b.group.position.z, b.targetZ, Math.min(1, dt * 2.2)));
      b.group.rotation.set(0, 0, 0);

      const destroyedCount = b.ports.filter((p) => p.destroyed).length;
      const shouldHalt = destroyedCount >= 3;
      if (shouldHalt && !hyp.rotationHalted) {
        hyp.rotationHalted = true;
        this.audio.playBossHullGroan(0);
        this.audio.playBossFormMorph();
      }
      if (!hyp.rotationHalted) {
        hyp.outerRing.rotation.z += dt * 0.55;
        hyp.midRing.rotation.z -= dt * 0.95;
      }
      // Shifting blast shutters oscillate open/closed
      for (let si = 0; si < hyp.shutters.length; si++) {
        const openSlide = hyp.rotationHalted ? 1.65 : 0.75 + 0.65 * Math.sin(this.elapsed * 2.4 + si * 1.25);
        const ang = (si / 5) * Math.PI * 2;
        hyp.shutters[si].position.set(Math.cos(ang) * (6.8 + openSlide), Math.sin(ang) * (6.8 + openSlide), 1.1);
      }
      hyp.coreMesh.rotation.y += dt * 2.2;
      hyp.coreMesh.scale.setScalar(hyp.rotationHalted ? 1.25 + 0.2 * Math.sin(this.elapsed * 16) : 0.92);

      // Map 5 concentric thermal ports around the rotating fortress rings & central canyon core
      for (let pi = 0; pi < b.ports.length; pi++) {
        if (b.ports[pi].destroyed) continue;
        if (pi < 3) {
          const ang = (pi / 3) * Math.PI * 2 + hyp.outerRing.rotation.z;
          b.ports[pi].group.position.set(Math.cos(ang) * 9.5, 8.2 + Math.sin(ang) * 6.0, 1.8);
        } else if (pi === 3) {
          const ang = hyp.midRing.rotation.z;
          b.ports[pi].group.position.set(Math.cos(ang) * 6.0, 7.6 + Math.sin(ang) * 4.5, 1.5);
        } else {
          b.ports[pi].group.position.set(0, 7.4, 1.2);
        }
      }
    } else if (this.omegaRig) {
      // Prompt g (Sector 5 Final Boss): Singularity Core Omega — 3-form real-time shape-shifting Dyson polyhedron!
      const om = this.omegaRig;
      b.group.position.set(0, 0, THREE.MathUtils.lerp(b.group.position.z, b.targetZ, Math.min(1, dt * 2.5)));
      b.group.rotation.set(0, 0, 0);

      om.formTimer -= dt;
      if (om.formTimer <= 0) {
        om.formTimer = 5.2;
        om.currentForm =
          om.currentForm === 'cube_fortress'
            ? 'helix_spire'
            : om.currentForm === 'helix_spire'
              ? 'star_core'
              : 'cube_fortress';
        this.audio.playBossFormMorph();
      }

      const t = this.elapsed;
      // Smoothly morph all 12 Dyson polyhedron facets into the active combat form!
      for (let fi = 0; fi < om.facets.length; fi++) {
        const m = om.facets[fi];
        let tx = 0;
        let ty = 6.5;
        let tz = 0;
        if (om.currentForm === 'cube_fortress') {
          const col = (fi % 4) - 1.5;
          const row = Math.floor(fi / 4) - 1;
          tx = col * 3.6;
          ty = 6.5 + row * 3.0;
          tz = Math.cos(fi * 1.1 + t) * 1.2;
        } else if (om.currentForm === 'helix_spire') {
          const ang = t * 2.6 + fi * 0.72;
          const rad = 4.6 + Math.sin(t * 2 + fi) * 0.8;
          tx = Math.cos(ang) * rad;
          ty = 2.4 + fi * 0.85;
          tz = Math.sin(ang) * rad;
        } else {
          // Exposed Star Core bloom!
          const ang = (fi / om.facets.length) * Math.PI * 2 + t * 0.9;
          tx = Math.cos(ang) * 8.6;
          ty = 6.5 + Math.sin(ang) * 5.2;
          tz = -1.8;
        }
        m.position.x = THREE.MathUtils.lerp(m.position.x, tx, Math.min(1, dt * 6));
        m.position.y = THREE.MathUtils.lerp(m.position.y, ty, Math.min(1, dt * 6));
        m.position.z = THREE.MathUtils.lerp(m.position.z, tz, Math.min(1, dt * 6));
        m.rotation.x += dt * (om.currentForm === 'helix_spire' ? 2.4 : 0.8);
        m.rotation.y += dt * 1.3;
      }

      // Form 1: Cube Fortress projects pinch-laser grid
      for (let li = 0; li < om.pinchGridLasers.length; li++) {
        om.pinchGridLasers[li].visible = om.currentForm === 'cube_fortress';
        if (om.currentForm === 'cube_fortress') {
          om.pinchGridLasers[li].position.y = 1.6 + li * 2.1 + Math.sin(t * 2.5 + li) * 0.7;
        }
      }

      // Form 2: Helix Spire triggers gravity pull + highway spline tilt!
      if (om.currentForm === 'helix_spire') {
        const tilt = Math.sin(t * 1.4) * 0.16;
        this.environmentPools?.setSplineCurve(Math.sin(t * 1.1) * 0.0022, tilt);
        this.playerPos.x = THREE.MathUtils.lerp(this.playerPos.x, 0, Math.min(1, dt * 0.55));
      } else {
        this.environmentPools?.setSplineCurve(0.00055, 0);
      }

      // Form 3: Exposed Star Core climax glow!
      om.starCore.rotation.y += dt * 2.6;
      om.starCore.rotation.x += dt * 1.4;
      om.starCore.scale.setScalar(om.currentForm === 'star_core' ? 1.45 + 0.22 * Math.sin(t * 18) : 0.88);

      for (let pi = 0; pi < b.ports.length; pi++) {
        if (!b.ports[pi].destroyed) {
          const ang = (pi / b.ports.length) * Math.PI * 2 + t * 0.8;
          const r = om.currentForm === 'star_core' ? 3.2 : 5.4;
          b.ports[pi].group.position.set(Math.cos(ang) * r, 6.5 + Math.sin(ang) * 2.8, 2.2);
        }
      }
    } else if (b.group.position.z < b.targetZ) {
      b.group.position.z = Math.min(b.targetZ, b.group.position.z + 34 * dt);
    } else {
      // Prompt e: Showcase 18-26m range + dramatic close dive to 14m during attack sweeps, with physically tilting hull!
      const sweepWave = Math.sin(this.elapsed * 0.65);
      const diveFactor = Math.max(0, Math.sin(this.elapsed * 0.42));
      const dynamicZ = THREE.MathUtils.lerp(-24.0, -14.0, diveFactor * diveFactor);
      b.group.position.x = sweepWave * 3.8;
      b.group.position.z = THREE.MathUtils.lerp(b.group.position.z, dynamicZ, Math.min(1, dt * 2.5));
      if (this.bossRecoilTilt > 0) this.bossRecoilTilt = Math.max(0, this.bossRecoilTilt - dt * 2.4);
      const targetPitch = THREE.MathUtils.degToRad(diveFactor * 12.0 - this.bossRecoilTilt * 16.0);
      const targetRoll = -sweepWave * THREE.MathUtils.degToRad(14.0);
      b.group.rotation.x = THREE.MathUtils.lerp(b.group.rotation.x, targetPitch, Math.min(1, dt * 6));
      b.group.rotation.z = THREE.MathUtils.lerp(b.group.rotation.z, targetRoll, Math.min(1, dt * 6));
    }

    // Prompt e: Dedicated edge rim spotlights tracking the active Sector Boss
    if (this.bossRimLights) {
      this.bossRimLights.leftRim.intensity = 7.2;
      this.bossRimLights.rightRim.intensity = 6.2;
      this.bossRimLights.target.position.set(b.group.position.x, b.group.position.y + 4.8, b.group.position.z);
      this.bossRimLights.leftRim.position.set(b.group.position.x - 15, 13, b.group.position.z + 9);
      this.bossRimLights.rightRim.position.set(b.group.position.x + 15, 12, b.group.position.z + 9);
    }

    // Countdown timer
    b.timeLeft = Math.max(0, b.timeLeft - dt);
    if (b.timeLeft <= 0) {
      // Dreadnought overwhelms player when time runs out
      this.lives = 0;
      this.triggerGameOver('TIME EXPIRED — DREADNOUGHT ESCAPED');
      return;
    }

    // Animate glowing thermal ports
    for (const p of b.ports) {
      if (p.destroyed) continue;
      p.ringMesh.rotation.z = this.elapsed * 2.8 + p.index;
      const pulse = 1 + Math.sin(this.elapsed * 9 + p.index) * 0.14;
      p.coreMesh.scale.setScalar(pulse);
      if (p.hitFlash > 0) {
        p.hitFlash -= dt;
        (p.coreMesh.material as THREE.MeshBasicMaterial).color.setHex(0xffffff);
      } else {
        const hpRatio = p.hp / p.maxHp;
        (p.coreMesh.material as THREE.MeshBasicMaterial).color.setHex(hpRatio < 0.35 ? 0xff2255 : 0xffaa18);
      }
    }

    // Boss attacks once locked in
    if (b.group.position.z >= b.targetZ - 2) {
      b.attackTimer -= dt;
      if (b.attackTimer <= 0) {
        for (const side of [-1, 1]) {
          const origin = b.group.position.clone().add(new THREE.Vector3(side * 6.2, 4.2, 5.2));
          this.fireEnemyBolt(
            origin,
            19.5 + Math.min(b.tier, 3) * 1.0,
            Math.min(ENEMY_BOLT_TURN_RATE + 0.14, ENEMY_BOLT_MAX_TURN_RATE),
          );
        }
        b.attackTimer = Math.max(1.05, 1.8 - b.tier * 0.14);
      }

      b.laserTimer -= dt;
      if (b.laserTimer <= 0) {
        this.spawnLaserGrid(this.pickNextHazardKind());
        b.laserTimer = Math.max(3.2, 4.6 - b.tier * 0.25);
      }

      b.missileTimer -= dt;
      if (b.missileTimer <= 0) {
        const side = Math.random() < 0.5 ? -1 : 1;
        this.spawnHomingMissile(b.group.position.x + side * 6.5, 3.2, b.group.position.z + 4);
        b.missileTimer = Math.max(3.6, 5.2 - b.tier * 0.3);
      }
    }
  }

  private damageBossPort(port: BossThermalPort, amount: number): void {
    if (!this.boss || port.destroyed) return;
    port.hp -= amount;
    port.hitFlash = 0.08;
    const wp = port.group.getWorldPosition(this.tmpVec);
    this.spawnBurst(wp, 0xffd426, 8, 10);
    this.audio.playWeakPointCritical();

    if (port.hp <= 0) {
      port.destroyed = true;
      port.group.visible = false;
      this.bossRecoilTilt = 1.0;
      this.spawnExplosion(wp, 0xffaa18, 4.2);
      this.spawnHexDisintegration(wp, 0xff9e18);
      this.audio.playBossSubsystemBreak(wp.x - this.playerPos.x);
      this.audio.playEnemyDestroy(true);
      this.shakeIntensity = Math.max(this.shakeIntensity, 0.55);
      this.incrementCombo();
      this.addScore(1200);

      const remaining = this.boss.ports.filter((p) => !p.destroyed).length;
      if (remaining === 0) {
        // Trigger cinematic chain-reaction explosions!
        this.boss.dying = true;
        this.boss.deathTimer = 0;
        this.boss.nextExplosionAt = 0.05;
        this.boss.explosionStep = 0;
        this.clearHazardsAndProjectiles();
      }
      this.emitState();
    }
  }

  private updateProjectiles(dt: number): void {
    // Player blaster & wide-spread bolts (reuses scratch vectors — zero per-frame allocations)
    const boltCurDir = this.tmpVec3;
    const boltDesiredDir = this.tmpVec4;
    const boltAxis = this.tmpVec5;
    const boltTargetPos = this.tmpVec6;

    for (let i = this.playerBolts.length - 1; i >= 0; i--) {
      const b = this.playerBolts[i];

      // Gentle forward-cone homing for wide-spread bolts so the 5s burst reliably clears crowds
      if (b.isSpread && b.homingRate) {
        let foundTarget = false;

        if (b.targetEnemyId !== undefined) {
          for (const e of this.enemies) {
            if (e.id === b.targetEnemyId && e.group.position.z < b.mesh.position.z + 1.5) {
              boltTargetPos.set(e.group.position.x, e.group.position.y + 0.95, e.group.position.z);
              foundTarget = true;
              break;
            }
          }
          if (!foundTarget) b.targetEnemyId = undefined;
        }

        if (!foundTarget && b.targetBossPortIdx !== undefined && this.boss && !this.boss.dying) {
          const port = this.boss.ports[b.targetBossPortIdx];
          if (port && !port.destroyed) {
            port.group.getWorldPosition(boltTargetPos);
            if (boltTargetPos.z < b.mesh.position.z + 1.5) {
              foundTarget = true;
            }
          }
          if (!foundTarget) b.targetBossPortIdx = undefined;
        }

        // Dynamic retargeting if the original target was already destroyed mid-flight
        if (!foundTarget) {
          const speed = b.vel.length();
          if (speed > 0.01) {
            boltCurDir.copy(b.vel).divideScalar(speed);
            let bestScore = Infinity;

            for (const e of this.enemies) {
              if (e.kind === 'missile') continue;
              if (e.group.position.z >= b.mesh.position.z - 0.5) continue;
              this.tmpVec.set(e.group.position.x, e.group.position.y + 0.95, e.group.position.z);
              boltDesiredDir.subVectors(this.tmpVec, b.mesh.position);
              const dist = boltDesiredDir.length();
              if (dist < 0.2 || dist > 44) continue;
              const dot = boltDesiredDir.dot(boltCurDir) / dist;
              if (dot > 0.52) {
                const score = dist * (1.25 - dot);
                if (score < bestScore) {
                  bestScore = score;
                  boltTargetPos.copy(this.tmpVec);
                  b.targetEnemyId = e.id;
                  b.targetBossPortIdx = undefined;
                  foundTarget = true;
                }
              }
            }

            if (!foundTarget && this.boss && !this.boss.dying) {
              for (const port of this.boss.ports) {
                if (port.destroyed) continue;
                port.group.getWorldPosition(this.tmpVec);
                if (this.tmpVec.z >= b.mesh.position.z - 0.5) continue;
                boltDesiredDir.subVectors(this.tmpVec, b.mesh.position);
                const dist = boltDesiredDir.length();
                if (dist < 0.2 || dist > 48) continue;
                const dot = boltDesiredDir.dot(boltCurDir) / dist;
                if (dot > 0.52) {
                  const score = dist * (1.25 - dot);
                  if (score < bestScore) {
                    bestScore = score;
                    boltTargetPos.copy(this.tmpVec);
                    b.targetBossPortIdx = port.index;
                    b.targetEnemyId = undefined;
                    foundTarget = true;
                  }
                }
              }
            }
          }
        }

        if (foundTarget) {
          const speed = b.vel.length();
          if (speed > 0.01) {
            boltCurDir.copy(b.vel).divideScalar(speed);
            boltDesiredDir.subVectors(boltTargetPos, b.mesh.position);
            const dist = boltDesiredDir.length();
            if (dist > 0.05) {
              boltDesiredDir.divideScalar(dist);
              const dot = THREE.MathUtils.clamp(boltCurDir.dot(boltDesiredDir), -1, 1);
              if (dot > 0.35) {
                const angle = Math.acos(dot);
                const maxTurn = b.homingRate * dt;
                if (angle <= maxTurn) {
                  boltCurDir.copy(boltDesiredDir);
                } else {
                  boltAxis.crossVectors(boltCurDir, boltDesiredDir);
                  if (boltAxis.lengthSq() > 1e-8) {
                    boltAxis.normalize();
                    boltCurDir.applyAxisAngle(boltAxis, maxTurn).normalize();
                  }
                }
                b.vel.copy(boltCurDir).multiplyScalar(speed);
              }
            }
          }
        }
      }

      b.mesh.position.addScaledVector(b.vel, dt);
      if (b.isSpread) {
        b.mesh.lookAt(
          b.mesh.position.x + b.vel.x,
          b.mesh.position.y + b.vel.y,
          b.mesh.position.z + b.vel.z,
        );
      }
      b.life -= dt;
      let hit = false;

      // Check enemies (missiles are enemy projectiles and ignore player fire)
      const hitMargin = b.isDeflectedLance ? 1.35 : b.isSpread ? 1.0 : 0.65;
      for (let j = this.enemies.length - 1; j >= 0; j--) {
        const e = this.enemies[j];
        if (e.kind === 'missile') continue;
        const center = this.tmpVec.set(e.group.position.x, e.group.position.y + 0.9, e.group.position.z);
        if (b.mesh.position.distanceTo(center) <= e.radius + hitMargin) {
          if (e.invulnerable) {
            // Deflect off forward-tilted invulnerable Rusher armor!
            this.spawnBurst(b.mesh.position.clone(), 0x8ae8ff, 5, 9);
            this.audio.playArmorDeflect();
            hit = true;
            break;
          }
          if (b.isDeflectedLance) {
            // Supercharged deflected cyan lance stuns enemy into -18° backward-tilted vulnerable state!
            e.vulnerableTimer = Math.max(e.vulnerableTimer ?? 0, 2.6);
            e.shieldHp = 0;
            this.spawnBurst(center, 0x7cff3b, 10, 12);
            if (this.activeUpgrades.has('ricochet_buckler')) {
              this.chainRicochetLance(center, e.id);
            }
          }
          this.damageEnemy(j, b.damage, Boolean(b.isDeflectedLance));
          hit = true;
          break;
        }
      }

      // Check boss thermal ports
      if (!hit && this.boss && !this.boss.dying) {
        const portHitRadius = b.isSpread || b.isDeflectedLance ? 2.45 : 2.1;
        for (const port of this.boss.ports) {
          if (port.destroyed) continue;
          const wp = port.group.getWorldPosition(this.tmpVec);
          if (b.mesh.position.distanceTo(wp) <= portHitRadius) {
            this.damageBossPort(port, b.damage);
            hit = true;
            break;
          }
        }
      }

      // Check Prompt d procedural units (Rail-Strider-Skimmers, AEGIS-04 Ground Tanks, HELIOS-09 Stationary Artillery)
      if (!hit) {
        for (let j = this.railStriders.length - 1; j >= 0; j--) {
          const rs = this.railStriders[j];
          if (b.mesh.position.distanceTo(rs.group.position) <= 2.1 + hitMargin) {
            rs.hp -= b.damage;
            this.spawnBurst(b.mesh.position.clone(), 0x00f0ff, 6, 8);
            if (rs.hp <= 0) this.destroyRailStrider(j, true);
            else this.audio.playEnemyHit(false);
            hit = true;
            break;
          }
        }
      }
      if (!hit) {
        for (let j = this.aegisTanks.length - 1; j >= 0; j--) {
          const tk = this.aegisTanks[j];
          const tc = tk.group.position.clone().add(new THREE.Vector3(0, 1.35, 0));
          if (b.mesh.position.distanceTo(tc) <= 2.6 + hitMargin) {
            if (tk.shieldCharges > 0 && !b.isDeflectedLance) {
              tk.shieldCharges--;
              this.spawnBurst(b.mesh.position.clone(), 0x00ffaa, 9, 10);
              this.audio.playArmorDeflect();
              tk.shieldArcMesh.visible = tk.shieldCharges > 0;
            } else {
              tk.hp -= b.damage;
              this.spawnBurst(b.mesh.position.clone(), 0x00ffaa, 7, 9);
              if (tk.hp <= 0) this.destroyAegisTank(j, true);
              else this.audio.playEnemyHit(false);
            }
            hit = true;
            break;
          }
        }
      }
      if (!hit) {
        for (let j = this.heliosArtilleries.length - 1; j >= 0; j--) {
          const ha = this.heliosArtilleries[j];
          const hc = ha.group.position.clone().add(new THREE.Vector3(0, 1.65, 0));
          if (b.mesh.position.distanceTo(hc) <= 2.3 + hitMargin) {
            ha.hp -= b.damage;
            this.spawnBurst(b.mesh.position.clone(), 0xffaa00, 10, 12);
            if (ha.hp <= 0) this.destroyHeliosArtillery(j, true);
            else this.audio.playEnemyHit(false);
            hit = true;
            break;
          }
        }
      }

      if (!hit && this.modularEnemies) {
        if (this.modularEnemies.hitWithBolt(b.mesh.position, b.damage, this.playerPos.x, Boolean(b.isDeflectedLance))) {
          hit = true;
        }
      }

      if (hit || b.life <= 0 || b.mesh.position.z < -120 || b.mesh.position.z > this.camera.position.z + 4.0) {
        this.levelPools.releasePlayerBolt(b);
        this.playerBolts.splice(i, 1);
      }
    }
    // Prompt c: Batch all active player projectile bolts into ONE THREE.InstancedMesh draw call!
    this.vfxPool.syncInstancedBolts(this.playerBolts, this.getSpreadHeatColorHex(this.spreadHeat));

    // Enemy homing seeker bolts
    const playerTarget = this.tmpVec.set(this.playerPos.x, this.playerPos.y + 1.0, this.playerPos.z);
    for (let i = this.enemyBolts.length - 1; i >= 0; i--) {
      const b = this.enemyBolts[i];
      if (!b.active || b.physicsSuspended) continue;

      if (b.homingActive) {
        const distToPlayer = b.group.position.distanceTo(playerTarget);
        if (
          b.group.position.z >= this.playerPos.z - ENEMY_BOLT_HOMING_CUTOFF_Z ||
          distToPlayer <= ENEMY_BOLT_HOMING_BREAK_DIST
        ) {
          b.homingActive = false;
        } else {
          const curDir = this.tmpVec2.copy(b.vel).normalize();
          const desiredDir = new THREE.Vector3().subVectors(playerTarget, b.group.position).normalize();
          const dot = THREE.MathUtils.clamp(curDir.dot(desiredDir), -1, 1);
          if (dot < 0.42) {
            b.homingActive = false;
          } else {
            const angle = Math.acos(dot);
            const maxTurn = Math.min(b.turnRate, ENEMY_BOLT_MAX_TURN_RATE) * dt;

            if (angle > 0.0005) {
              if (angle <= maxTurn) {
                curDir.copy(desiredDir);
              } else {
                const axis = new THREE.Vector3().crossVectors(curDir, desiredDir);
                if (axis.lengthSq() > 1e-8) {
                  axis.normalize();
                  curDir.applyAxisAngle(axis, maxTurn).normalize();
                }
              }
            }

            if (curDir.z < 0.52) {
              curDir.z = 0.52;
              curDir.normalize();
            }
            b.vel.copy(curDir).multiplyScalar(b.speed);
          }
        }
      }

      b.group.position.addScaledVector(b.vel, dt);
      b.group.lookAt(
        b.group.position.x + b.vel.x,
        b.group.position.y + b.vel.y,
        b.group.position.z + b.vel.z,
      );
      b.ring.visible = b.homingActive;
      b.ring.rotation.z += dt * 7.5;
      b.life -= dt;

      if (b.homingActive && b.vfxEnabled !== false) {
        b.trailTimer -= dt;
        if (b.trailTimer <= 0) {
          b.trailTimer = 0.085;
          this.vfxPool.spawnSpark(b.group.position.x, b.group.position.y, b.group.position.z, 0xff1e7a, 0.18, 0.45);
        }
      }

      const dist = b.group.position.distanceTo(playerTarget);

      // ACTIVE AEGIS SHIELD DEFLECT: reflect magenta plasma bolts back as supercharged cyan lances!
      if (this.shieldPulseTimer > 0 && dist <= b.radius + 2.7) {
        this.reflectBoltAsCyanLance(b.group.position.clone());
        this.levelPools.enemyBoltPool.release(b);
        this.enemyBolts.splice(i, 1);
        continue;
      }

      if (dist <= b.radius + 0.65 && this.dodgeTimer <= 0) {
        this.hitPlayer(b.group.position, 'projectile');
        this.levelPools.enemyBoltPool.release(b);
        this.enemyBolts.splice(i, 1);
        continue;
      } else if (this.grazeWindowTimer > 0 && dist <= b.radius + 0.65 + GRAZE_DISTANCE_METERS) {
        this.tryTriggerNearMissGraze(b, b.group.position.x, b.group.position.y, b.group.position.z);
      }

      if (b.life <= 0 || b.group.position.z > this.camera.position.z + 4.0) {
        this.levelPools.enemyBoltPool.release(b);
        this.enemyBolts.splice(i, 1);
      }
    }
    // Prompt c: Batch all active enemy projectile bolts into ONE InstancedMesh pair!
    this.vfxPool.syncInstancedEnemyBolts(this.enemyBolts);
  }

  private reflectBoltAsCyanLance(origin: THREE.Vector3): void {
    this.deflectedBoltsCount++;
    this.projectilesDestroyed++;
    this.audio.playShieldDeflect();
    this.addScore(250);
    this.spawnBurst(origin, 0x00f5ff, 10, 12);

    // Aim reflected cyan lance at nearest live enemy or boss port
    let targetPos = this.aimWorld.clone();
    let bestDist = Infinity;
    for (const e of this.enemies) {
      if (e.kind === 'missile') continue;
      const d = e.group.position.distanceTo(origin);
      if (d < bestDist) {
        bestDist = d;
        targetPos = e.group.position.clone().add(new THREE.Vector3(0, 0.9, 0));
      }
    }
    if (bestDist === Infinity && this.boss && !this.boss.dying) {
      for (const p of this.boss.ports) {
        if (!p.destroyed) {
          targetPos = p.group.getWorldPosition(new THREE.Vector3());
          break;
        }
      }
    }

    const dir = targetPos.sub(origin).normalize();
    const lance = this.levelPools.lanceBoltPool.acquire();
    lance.mesh.position.copy(origin);
    lance.mesh.lookAt(origin.clone().add(dir));
    lance.vel.copy(dir).multiplyScalar(96);
    lance.life = 1.5;
    lance.damage = 5.5;
    lance.isSpread = false;
    lance.isDeflectedLance = true;
    this.playerBolts.push(lance);
  }

  private chainRicochetLance(fromPos: THREE.Vector3, excludeEnemyId: number): void {
    let chained = 0;
    for (const e of this.enemies) {
      if (chained >= 2) break;
      if (e.id === excludeEnemyId || e.kind === 'missile' || e.invulnerable) continue;
      const targetPos = e.group.position.clone().add(new THREE.Vector3(0, 0.9, 0));
      if (targetPos.distanceTo(fromPos) > 22) continue;
      const dir = targetPos.sub(fromPos).normalize();
      const lance = this.levelPools.lanceBoltPool.acquire();
      lance.mesh.position.copy(fromPos);
      lance.mesh.lookAt(fromPos.clone().add(dir));
      lance.vel.copy(dir).multiplyScalar(92);
      lance.life = 0.9;
      lance.damage = 4.0;
      lance.isSpread = false;
      lance.isDeflectedLance = true;
      this.playerBolts.push(lance);
      chained++;
    }
  }

  private damageEnemy(index: number, amount: number, pierceShield: boolean): void {
    const e = this.enemies[index];
    if (!e) return;
    if (e.invulnerable) {
      this.audio.playArmorDeflect();
      return;
    }
    const pos = e.group.position.clone().add(new THREE.Vector3(0, 0.95, 0));

    if (!pierceShield && e.shieldHp > 0) {
      e.shieldHp -= amount;
      this.spawnBurst(pos.clone().add(new THREE.Vector3(0, 0, 1.0)), 0xffd426, 4, 6);
      this.audio.playEnemyHit(true);
      if (e.shieldHp <= 0) {
        this.spawnBurst(pos, 0xffd426, 12, 11);
      }
      return;
    }

    // 2x Critical Damage when hitting exposed vulnerable enemies (Rusher retreated beyond 2.0m or stunned -18° recoil)!
    const isCritical = (e.vulnerableTimer ?? 0) > 0 || e.rusherPhase === 'vulnerable';
    const finalDamage = isCritical ? amount * 2.0 : amount;

    e.hp -= finalDamage;
    e.hitFlash = 0.08;
    this.spawnBurst(pos, isCritical ? 0x7cff3b : 0xff2a8a, isCritical ? 8 : 4, isCritical ? 10 : 7);

    if (e.hp <= 0) {
      if (isCritical) this.audio.playWeakPointCritical();
      this.destroyEnemy(index, true);
    } else if (isCritical) {
      this.audio.playWeakPointCritical();
    } else {
      this.audio.playEnemyHit(false);
    }
  }

  private destroyEnemy(index: number, awardScore: boolean): void {
    const e = this.enemies[index];
    if (!e) return;
    const pos = e.group.position.clone().add(new THREE.Vector3(0, 0.95, 0));
    const kind = e.kind;
    const scoreValue = e.scoreValue;
    this.levelPools.releaseEnemy(e);
    this.enemies.splice(index, 1);

    const col =
      kind === 'rusher'
        ? 0x7cff3b
        : kind === 'drone'
          ? 0xff9e00
          : kind === 'missile'
            ? 0xff5522
            : 0xff1e7a;
    this.spawnExplosion(pos, col, kind === 'missile' ? 1.8 : 2.6);
    this.spawnHexDisintegration(pos, col);
    this.audio.playEnemyDestroy(kind !== 'missile');

    if (awardScore) {
      this.waveKills++;
      this.incrementCombo();
      this.addScore(scoreValue);
    }
  }

  private spawnHexDisintegration(pos: THREE.Vector3, color: number): void {
    this.vfxPool.spawnHexDisintegration(pos.x, pos.y, pos.z, color);
  }

  private hitPlayer(impactWorldPos?: THREE.Vector3, source: 'projectile' | 'obstacle' = 'obstacle'): void {
    if (this.invulnTimer > 0 || this.dodgeTimer > 0 || this.screen !== 'playing') return;

    if (this.shieldCharges > 0) {
      if (source === 'projectile') {
        this.shieldCharges = Math.max(0, this.shieldCharges - 1);
      } else {
        this.shieldCharges = 0;
      }

      if (this.shieldCharges <= 0) {
        this.shieldReady = false;
        this.shieldRechargeTimer = SHIELD_RECHARGE_TIME;
        this.invulnTimer = 0.72;
        this.shakeIntensity = Math.max(this.shakeIntensity, 0.45);
      } else {
        this.shieldReady = true;
        this.shieldRechargeTimer = 0;
        this.invulnTimer = 0.35;
        this.shakeIntensity = Math.max(this.shakeIntensity, 0.32);
      }
      this.audio.playShieldHit();

      const shieldCenter = new THREE.Vector3(this.playerPos.x, this.playerPos.y + 0.95, this.playerPos.z);
      const worldDir = new THREE.Vector3(0, 0.25, -1).normalize();
      if (impactWorldPos) {
        const delta = impactWorldPos.clone().sub(shieldCenter);
        if (delta.lengthSq() > 0.001) {
          worldDir.copy(delta.normalize());
        }
      }
      const localDir = worldDir
        .clone()
        .applyQuaternion(this.playerGroup.quaternion.clone().invert())
        .normalize();

      this.shieldMaterial.uniforms.uHitDir.value.copy(localDir);
      this.shieldMaterial.uniforms.uProgress.value = 0;
      this.shieldMaterial.uniforms.uTime.value = this.elapsed;
      this.shieldRippleTimer = this.shieldRippleDuration;
      this.shieldBubble.visible = true;
      this.shieldBubble.scale.setScalar(1);

      const impactPoint = shieldCenter.clone().addScaledVector(worldDir, 1.65);
      this.spawnBurst(impactPoint, 0x00f5ff, 14, 11);
      if (navigator.vibrate) navigator.vibrate(25);
      this.emitState();
      return;
    }

    // Hull hit + 0.08s directional chromatic aberration pulse
    this.lives = Math.max(0, this.lives - 1);
    this.combo = 1;
    this.comboTimer = 0;
    this.invulnTimer = 1.15;
    this.shakeIntensity = Math.max(this.shakeIntensity, 0.85);
    this.chromaTimer = 0.08;
    this.audio.playHullDamage();
    this.spawnExplosion(this.playerPos.clone().add(new THREE.Vector3(0, 1.0, 0)), 0xff2266, 3.0);
    if (navigator.vibrate) navigator.vibrate([40, 30, 60]);

    if (this.lives <= 0) {
      this.triggerGameOver('FLIGHT SUIT CRITICAL — HULL BREACHED');
    } else {
      this.emitState();
    }
  }

  private triggerGameOver(reason: string): void {
    this.screen = 'gameover';
    this.hologramPool.releaseActive();
    this.sectorBannerTimer = 0;
    this.audio.stopRailCharge();
    this.audio.stopBgm();
    this.gameOverReason = reason;
    this.saveProgress();
    this.emitState();
  }

  private tryTriggerNearMissGraze(sourceObj: object, x: number, y: number, z: number): void {
    if (this.screen !== 'playing' || this.grazedObjects.has(sourceObj)) return;
    this.grazedObjects.add(sourceObj);

    // 1. Crisp cyan spark flash on every Near-Miss Graze
    this.vfxPool.spawnGrazeFlash(x, y, z);

    // 2. Instantly cool Spread weapon heat by 45%
    if (this.spreadOverheated) {
      this.spreadCooldownTimer = Math.max(0, this.spreadCooldownTimer - SPREAD_COOLDOWN_DURATION * 0.45);
      if (this.spreadCooldownTimer <= 0) {
        this.spreadOverheated = false;
        this.spreadHeat = 0;
        this.audio.playSpreadReady();
      } else {
        this.spreadHeat = THREE.MathUtils.clamp(this.spreadCooldownTimer / SPREAD_COOLDOWN_DURATION, 0, 1);
      }
    } else {
      this.spreadHeat = Math.max(0, this.spreadHeat - 0.45);
    }

    // 3. Add 25% charge to the Rail Gun capacitor
    this.railCapacitor = Math.min(1, this.railCapacitor + 0.25);
    this.railCharge = Math.max(this.railCharge, this.railCapacitor);

    // 4. Extend score multiplier from 2x up to 24x
    this.combo = this.combo < 2 ? 2 : Math.min(MAX_COMBO_MULTIPLIER, this.combo + 2);
    this.comboTimer = 5.5;
    this.addScore(350);

    this.audio.playNearMissGraze(this.combo);
    this.shakeIntensity = Math.max(this.shakeIntensity, 0.24);
    this.chromaTimer = Math.max(this.chromaTimer, 0.045);
    if (navigator.vibrate) navigator.vibrate(14);
    this.emitState();
  }

  private incrementCombo(): void {
    this.combo = Math.min(MAX_COMBO_MULTIPLIER, this.combo + 1);
    this.comboTimer = 4.6;
  }

  private addScore(base: number): void {
    this.score += Math.floor(base * this.combo);
    if (this.score > this.highScore) {
      this.highScore = this.score;
    }
  }

  // --- VFX Helpers (Backed by Zero-Allocation Instanced/Pooled VfxPool) ---
  private spawnBurst(pos: THREE.Vector3, color: number, count: number, speed: number): void {
    this.vfxPool.spawnBurst(pos.x, pos.y, pos.z, color, count, speed);
  }

  private spawnSpark(pos: THREE.Vector3, color: number, life: number, speed: number): void {
    this.vfxPool.spawnSpark(pos.x, pos.y, pos.z, color, life, speed);
  }

  private spawnExplosion(pos: THREE.Vector3, color: number, radius: number): void {
    this.vfxPool.spawnExplosion(pos.x, pos.y, pos.z, color, radius);
  }

  private spawnDodgeGhost(): void {
    this.vfxPool.spawnDodgeGhost(this.playerPos.x, this.playerPos.y + 1.0, this.playerPos.z);
  }

  private updateCamera(dt: number): void {
    // Device-tuned Scale & Camera-Distance Matrix (desktop / mobile / vr / ar)
    const tuning = this.activeLevelDef.tuning;
    const behindDist = this.isMobileViewport ? Math.max(tuning.cameraBehindDist, 6.6) : tuning.cameraBehindDist;
    const baseHeight = this.isMobileViewport ? Math.max(tuning.cameraBaseHeight, 2.4) : tuning.cameraBaseHeight;

    const targetX = this.playerPos.x * 0.72;
    const targetY = baseHeight + this.playerPos.y * 0.4 + (this.boss ? 0.65 : 0);
    const targetZ = this.playerPos.z + behindDist - (this.railCharging ? this.railCharge * 0.65 : 0);

    this.camera.position.x = THREE.MathUtils.lerp(this.camera.position.x, targetX, Math.min(1, dt * 10));
    this.camera.position.y = THREE.MathUtils.lerp(this.camera.position.y, targetY, Math.min(1, dt * 8));
    this.camera.position.z = THREE.MathUtils.lerp(this.camera.position.z, targetZ, Math.min(1, dt * 10));

    if (this.shakeIntensity > 0.01) {
      const shakeMult = tuning.shakeScale;
      this.camera.position.x += (Math.random() - 0.5) * this.shakeIntensity * 0.85 * shakeMult;
      this.camera.position.y += (Math.random() - 0.5) * this.shakeIntensity * 0.65 * shakeMult;
      this.shakeIntensity = Math.max(0, this.shakeIntensity - dt * 3.4);
    }

    // Look downrange at a crisp ~-10° pitch so the 1.8m Flight Suit frames cleanly in the lower 20-26% of the viewport
    const lookDist = 20;
    const pitchDrop = Math.tan(THREE.MathUtils.degToRad(10)) * lookDist;
    const lookY = Math.max(0.8, this.camera.position.y - pitchDrop * 0.42 + (this.boss ? 1.4 : 0.45));
    this.camera.lookAt(this.playerPos.x * 0.58, lookY, this.camera.position.z - lookDist);
  }

  private clearHazardsAndProjectiles(): void {
    for (const b of this.enemyBolts) this.levelPools.enemyBoltPool.release(b);
    this.enemyBolts = [];
    for (const h of this.laserHazards) this.levelPools.releaseLaserHazard(h);
    this.laserHazards = [];
  }

  // --- Prompt d: Pooled Procedural Nano Banana 3 Units (Zero-Clipping, Zero Runtime Allocations) ---
  private spawnRailStrider(side: -1 | 1): void {
    const rs = this.unitPool.acquireRailStrider(side);
    if (!rs) return;
    // Clamped flush against inner guardrail (|x| = 12.2, y = 1.65) — zero clipping below ground or outside 1920x1080!
    rs.group.position.set(rs.side * 12.2, 1.65, -46);
    rs.z = -46;
    this.railStriders.push(rs);
  }

  private spawnAegisGroundTank(): void {
    const tk = this.unitPool.acquireAegisTank();
    if (!tk) return;
    const laneX = [-5.8, 0, 5.8][Math.floor(Math.random() * 3)];
    tk.laneX = laneX;
    tk.targetZ = -18.5;
    tk.group.position.set(laneX, 0.0, -52); // Ground tank vehicle rests strictly at y = 0.0!
    this.aegisTanks.push(tk);
  }

  private spawnHeliosArtillery(): void {
    const ha = this.unitPool.acquireHeliosArtillery();
    if (!ha) return;
    const laneX = [-6.2, 0, 6.2][Math.floor(Math.random() * 3)];
    ha.x = laneX;
    ha.z = -44;
    ha.group.position.set(laneX, 0.0, ha.z); // Stationary artillery pedestal bolted strictly at y = 0.0!
    this.heliosArtilleries.push(ha);
  }

  private destroyRailStrider(idx: number, award: boolean): void {
    const rs = this.railStriders[idx];
    if (!rs) return;
    const px = rs.group.position.x;
    const py = rs.group.position.y;
    const pz = rs.group.position.z;
    this.unitPool.releaseRailStrider(rs);
    this.railStriders.splice(idx, 1);
    if (award) {
      this.vfxPool.spawnExplosion(px, py, pz, 0xff1e7a, 2.6);
      this.audio.playEnemyDestroy(true);
      this.waveKills++;
      this.incrementCombo();
      this.addScore(750);
    }
  }

  private destroyAegisTank(idx: number, award: boolean): void {
    const tk = this.aegisTanks[idx];
    if (!tk) return;
    const px = tk.group.position.x;
    const py = tk.group.position.y + 1.3;
    const pz = tk.group.position.z;
    this.unitPool.releaseAegisTank(tk);
    this.aegisTanks.splice(idx, 1);
    if (award) {
      this.vfxPool.spawnExplosion(px, py, pz, 0x00ffaa, 3.2);
      this.audio.playEnemyDestroy(true);
      this.waveKills++;
      this.incrementCombo();
      this.addScore(950);
    }
  }

  private destroyHeliosArtillery(idx: number, award: boolean): void {
    const ha = this.heliosArtilleries[idx];
    if (!ha) return;
    const px = ha.group.position.x;
    const py = ha.group.position.y + 1.6;
    const pz = ha.group.position.z;
    this.unitPool.releaseHeliosArtillery(ha);
    this.heliosArtilleries.splice(idx, 1);
    if (award) {
      this.vfxPool.spawnExplosion(px, py, pz, 0xffaa00, 3.0);
      this.audio.playEnemyDestroy(true);
      this.waveKills++;
      this.incrementCombo();
      this.addScore(850);
    }
  }

  private updateProceduralUnits(dt: number): void {
    // 1. Rail-Strider-Skimmers latched flush to guardrails at ±70° (high clearance above floor, never too close)
    for (let i = this.railStriders.length - 1; i >= 0; i--) {
      const rs = this.railStriders[i];
      const targetZ = this.playerPos.z - 16.5;
      rs.z = THREE.MathUtils.lerp(rs.z, targetZ, Math.min(1, dt * 1.9));
      rs.group.position.set(rs.side * 12.2, 2.55 + Math.sin(this.elapsed * 5 + i) * 0.12, rs.z);
      for (let li = 0; li < rs.legs.length; li++) {
        rs.legs[li].rotation.x = Math.sin(this.elapsed * 18 + li * Math.PI * 0.5) * 0.25;
      }
      rs.fireTimer -= dt;
      if (rs.fireTimer <= 0) {
        rs.fireTimer = 2.6;
        rs.beamActiveTimer = 0.72;
      }
      if (rs.beamActiveTimer > 0) {
        rs.beamActiveTimer -= dt;
        rs.beamMesh.visible = true;
        rs.beamMesh.rotation.y = rs.side * (0.18 + Math.sin(this.elapsed * 7) * 0.26);
      } else {
        rs.beamMesh.visible = false;
      }
    }

    // 2. AEGIS-04 Vanguard Heavy Tank (Ground Tank Vehicle: 3/3 shield, wide deflect arc, slower heavy lateral movement)
    for (let i = this.aegisTanks.length - 1; i >= 0; i--) {
      const tk = this.aegisTanks[i];
      tk.age += dt;
      if (tk.group.position.z < tk.targetZ) {
        tk.group.position.z = Math.min(tk.targetZ, tk.group.position.z + 18 * dt);
      } else {
        // Slower, heavy armored lateral movement strictly clamped within ±7.4m (zero clipping!)
        tk.laneX += tk.lateralDir * 2.4 * dt;
        if (tk.laneX > 7.2) tk.lateralDir = -1;
        if (tk.laneX < -7.2) tk.lateralDir = 1;
        tk.group.position.x = tk.laneX;
      }
      tk.group.position.y = 0.18; // Elevated cleanly above highway deck (zero tread floor clipping!)
      const dx = this.playerPos.x - tk.group.position.x;
      const dz = this.playerPos.z - tk.group.position.z;
      tk.turretPivot.rotation.y = THREE.MathUtils.clamp(Math.atan2(dx, Math.max(2, dz)), -0.75, 0.75);
      for (let pi = 0; pi < tk.floatingHexPlates.length; pi++) {
        tk.floatingHexPlates[pi].position.y += Math.sin(this.elapsed * 4.5 + pi) * dt * 0.14;
      }
      tk.fireTimer -= dt;
      if (tk.fireTimer <= 0 && tk.group.position.z >= tk.targetZ - 2) {
        tk.fireTimer = 2.1;
        this.fireEnemyBolt(tk.group.position.clone().add(new THREE.Vector3(0, 1.9, 3.2)), 24, 0.7);
      }
    }

    // 3. HELIOS-09_glass_cannon (Stationary Artillery Piece: bolted to highway, +40% faster charge, twin-beam overdrive, 2 Hull)
    const deckScroll = 14 * this.currentSectorCfg.speedMult;
    for (let i = this.heliosArtilleries.length - 1; i >= 0; i--) {
      const ha = this.heliosArtilleries[i];
      ha.age += dt;
      // Stationary relative to highway deck (glides smoothly into mid-range firing position then holds)
      if (ha.z < -21.0) {
        ha.z = Math.min(-21.0, ha.z + deckScroll * dt);
      }
      ha.group.position.set(ha.x, 0.18, ha.z); // Pedestal elevated cleanly above highway deck (zero floor clipping!)
      const dx = this.playerPos.x - ha.x;
      const dz = this.playerPos.z - ha.z;
      ha.turretPivot.rotation.y = THREE.MathUtils.clamp(Math.atan2(dx, Math.max(2, dz)), -0.85, 0.85);

      if (ha.recoil > 0) {
        ha.recoil = Math.max(0, ha.recoil - dt * 4.5);
        ha.twinBarrels.position.z = 0.75 - ha.recoil * 0.55;
      }
      // +40% faster Rail charge rate -> fires twin-beam overdrive parallel plasma rails!
      ha.chargeTimer -= dt * 1.4;
      const chargeGlow = 1.2 + 0.9 * Math.abs(Math.sin(this.elapsed * 16));
      ha.chargeGlowMat.color.setHex(0xffaa00).multiplyScalar(chargeGlow);
      if (ha.chargeTimer <= 0 && ha.z >= -23.0) {
        ha.chargeTimer = 1.65;
        ha.recoil = 1.0;
        for (const yOff of [1.95, 2.55]) {
          this.fireEnemyBolt(new THREE.Vector3(ha.x, yOff, ha.z + 3.2), 34, 0.45);
        }
      }
    }
  }

  private clearEntities(): void {
    for (const b of this.playerBolts) this.levelPools.releasePlayerBolt(b);
    this.playerBolts = [];
    this.clearHazardsAndProjectiles();
    for (const e of this.enemies) {
      this.levelPools.releaseEnemy(e);
    }
    this.enemies = [];
    if (this.boss) {
      this.clearTwinValkyriesBoss();
      this.levelPools.bossPool.release(this.boss);
      this.boss = null;
    }
    for (let i = this.railStriders.length - 1; i >= 0; i--) this.destroyRailStrider(i, false);
    for (let i = this.aegisTanks.length - 1; i >= 0; i--) this.destroyAegisTank(i, false);
    for (let i = this.heliosArtilleries.length - 1; i >= 0; i--) this.destroyHeliosArtillery(i, false);
    this.modularEnemies?.clearAll();
    this.floatingOverclockCards?.clear();
    this.vfxPool?.clearAll();
  }

  public triggerFloatingOverclockDemo(): void {
    if (this.screen !== 'playing') this.startGame();
    const choices = pickUpgradeChoices(this.activeUpgrades, 3);
    this.pendingUpgrades = choices;
    this.floatingOverclockCards?.deploy(choices);
    this.audio.playOverclockCardDeploy();
    this.emitState();
  }

  public spawnArchetypeShowcase(): void {
    if (this.screen !== 'playing') this.startGame();
    this.modularEnemies?.spawnShowcase(Math.max(3, this.sector));
  }

  public getPoolStats(): LevelPoolStats {
    const base = this.levelPools.getStats();
    if (this.environmentPools) {
      const ep = this.environmentPools.getStats();
      base.environment.total += ep.total;
      base.environment.active += ep.active;
      base.environment.parked += ep.parked;
      base.environment.parkedAtYMinus10000 += ep.parkedAtYMinus10000;
    }
    return base;
  }

  public getDrawCalls(): number {
    return this.renderer.info.render.calls;
  }

  public getVisibleRenderablesCount(): { meshes: number; lines: number; instanced: number; points: number } {
    let meshes = 0;
    let lines = 0;
    let instanced = 0;
    let points = 0;
    const isVis = (o: THREE.Object3D): boolean => {
      let cur: THREE.Object3D | null = o;
      while (cur) {
        if (!cur.visible) return false;
        cur = cur.parent;
      }
      return true;
    };
    this.scene.traverse((obj) => {
      if (!isVis(obj)) return;
      if ((obj as THREE.InstancedMesh).isInstancedMesh) instanced++;
      else if ((obj as THREE.Mesh).isMesh) meshes++;
      else if ((obj as THREE.LineSegments).isLineSegments || (obj as THREE.Line).isLine) lines++;
      else if ((obj as THREE.Points).isPoints) points++;
    });
    return { meshes, lines, instanced, points };
  }

  public getHologramPoolStats(): HologramPoolStats {
    return this.hologramPool.getStats();
  }

  public getDeviceType(): DeviceType {
    return this.deviceLevelPack.deviceType;
  }

  public getTelemetry(): TelemetrySnapshot {
    let minGap: number | null = null;
    for (let i = 0; i < this.enemies.length; i++) {
      const a = this.enemies[i];
      for (let j = i + 1; j < this.enemies.length; j++) {
        const b = this.enemies[j];
        const dist = a.group.position.distanceTo(b.group.position);
        const gap = dist - (a.radius + b.radius);
        if (minGap === null || gap < minGap) {
          minGap = gap;
        }
      }
    }
    return {
      enemies: this.enemies.map((e) => ({
        id: e.id,
        kind: e.kind,
        x: Math.round(e.group.position.x * 100) / 100,
        y: Math.round(e.group.position.y * 100) / 100,
        z: Math.round(e.group.position.z * 100) / 100,
        radius: e.radius,
        pitchDeg: Math.round(THREE.MathUtils.radToDeg(e.group.rotation.x) * 10) / 10,
        scale: Math.round(e.group.scale.x * 100) / 100,
        firingLevel: Boolean(
          (e.firingLevelTimer ?? 0) > 0 || (e.kind === 'drone' && e.group.position.z > -44 && e.fireTimer <= 0.34),
        ),
        rusherPhase: e.rusherPhase,
        invulnerable: Boolean(e.invulnerable),
        vulnerable: Boolean((e.vulnerableTimer ?? 0) > 0 || e.rusherPhase === 'vulnerable'),
      })),
      minEnemyPairGap: minGap === null ? null : Math.round(minGap * 100) / 100,
      enemyBolts: this.enemyBolts.map((b) => ({
        x: Math.round(b.group.position.x * 100) / 100,
        y: Math.round(b.group.position.y * 100) / 100,
        z: Math.round(b.group.position.z * 100) / 100,
        vx: Math.round(b.vel.x * 100) / 100,
        vy: Math.round(b.vel.y * 100) / 100,
        vz: Math.round(b.vel.z * 100) / 100,
        homingActive: b.homingActive,
      })),
      playerBoltsCount: this.playerBolts.length,
      projectilesDestroyed: this.projectilesDestroyed,
      deflectedBoltsCount: this.deflectedBoltsCount,
      thermalVentsTriggered: this.thermalVentsTriggered,
    };
  }

  public getSnapshot(): GameStateSnapshot {
    const shieldCooldownPct = this.shieldReady
      ? this.shieldCharges / Math.max(1, this.shieldMaxCharges)
      : THREE.MathUtils.clamp(1 - this.shieldRechargeTimer / SHIELD_RECHARGE_TIME, 0, 1);

    const spreadVentReady =
      !this.spreadOverheated && this.spreadHeat >= SPREAD_VENT_MIN_HEAT && this.spreadHeat <= SPREAD_VENT_MAX_HEAT;

    return {
      screen: this.screen,
      deviceType: this.deviceLevelPack.deviceType,
      levelName: this.activeLevelDef.levelName,
      poolFile: this.activeLevelDef.poolFile,
      hologramPoolFile: this.activeLevelDef.hologramPoolFile,
      imagesDir: this.activeLevelDef.imagesDir,
      score: this.score,
      highScore: this.highScore,
      lives: this.lives,
      maxLives: MAX_LIVES,
      wave: this.wave,
      sector: this.sector,
      sectorCode: this.currentSectorCfg.code,
      sectorName: this.currentSectorCfg.name,
      waveInSector: this.waveInSector,
      endlessOverdrive: this.sector > 5,
      sectorBannerTimer: Math.round(this.sectorBannerTimer * 100) / 100,
      bestWave: this.bestWave,
      combo: this.combo,
      comboTimer: this.comboTimer,
      enemiesAlive: this.enemies.length,
      bossActive: Boolean(this.boss),
      bossName: this.boss?.name ?? '',
      bossTimeLeft: this.boss?.timeLeft ?? 0,
      bossMaxTime: this.boss?.maxTime ?? BOSS_TIME_LIMIT,
      bossPortsRemaining: this.boss ? this.boss.ports.filter((p) => !p.destroyed).length : 0,
      bossPortsTotal: this.boss ? this.boss.ports.length : 0,
      bossDying: Boolean(this.boss?.dying),
      autoFire: this.autoFire,
      muted: this.audio.isMuted(),
      gameOverReason: this.gameOverReason,
      activeUpgrades: [...this.activeUpgrades],
      pendingUpgrades: this.pendingUpgrades,
      player: {
        x: Math.round(this.playerPos.x * 100) / 100,
        y: Math.round(this.playerPos.y * 100) / 100,
        z: Math.round(this.playerPos.z * 100) / 100,
        dodging: this.dodgeTimer > 0,
        ducking: this.ducking,
        pitchDeg: Math.round(-THREE.MathUtils.radToDeg(this.playerPitchRad) * 10) / 10,
        shieldReady: this.shieldReady,
        shieldCharges: this.shieldCharges,
        shieldMaxCharges: this.shieldMaxCharges,
        shieldCooldownPct,
        shieldPulseActive: this.shieldPulseTimer > 0,
        shieldPulseReady: this.shieldPulseCooldown <= 0 && this.shieldReady,
        railCharge: this.railCharge,
        dodgeReady: this.dodgeCooldown <= 0,
        aimX: Math.round(this.aimWorld.x * 100) / 100,
        aimY: Math.round(this.aimWorld.y * 100) / 100,
        aimOffsetX: Math.round(this.aimFineOffset.x * 100) / 100,
        aimOffsetY: Math.round(this.aimFineOffset.y * 100) / 100,
        aimFineTuning: this.touchAimActive && !this.spreadOverheated,
        spreadHeat: Math.round(this.spreadHeat * 1000) / 1000,
        spreadOverheated: this.spreadOverheated,
        spreadVentReady,
        spreadCooldownLeft: Math.round(this.spreadCooldownTimer * 100) / 100,
        spreadCooldownMax: SPREAD_COOLDOWN_DURATION,
        spreadActive: !this.spreadOverheated && (this.touchAimActive || (this.mouseLeftDown && !this.railCharging)),
      },
    };
  }

  private emitState(): void {
    this.onStateChange(this.getSnapshot());
  }

  public dispose(): void {
    this.disposed = true;
    this.renderer.setAnimationLoop(null);
    window.removeEventListener('resize', this.resizeHandler);
    this.unsubAutoSave();
    this.hologramPool?.dispose();
    this.audio.stopRailCharge();
    this.audio.stopBgm();
  }
}
