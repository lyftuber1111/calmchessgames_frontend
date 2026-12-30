import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

import { GameAssets, loadGameAssets } from './assets';
import { AudioEngine } from './audio';
import { setEnemyOpacity } from '../pools/pool_base.js';
import createFallbackPool from '../pools/pool_level1_desktop.js';
import { ActiveLaserArray, LaserArraySystem } from './laserArrays';
import { computeGridMetrics, GridMetrics, HudController, UpgradeCardDef } from './hud';
import { LevelHologram } from './levelHologram';
import { MobileFullscreenController } from './mobileFullscreen';
import { loadHighScore, registerAutoSave, saveHighScore, setTouchGamepadControls } from './platform';
import {
  createEmpDomeMaterial,
  createEnergyShieldMaterial,
  createParryBucklerMaterial,
  VisorGlitchShader,
} from './shaders';
import { NeonTrailSystem } from './trails';
import { TwinRailgunRig } from './weapons';
import { DiegeticCockpitHud } from './cockpitHud';
import { ShatterDebrisSystem } from './shatter';
import { SECTOR_META, TRENCH_HALF_H, TRENCH_HALF_W, TrenchEnvironment, VisualSectorId, WORMHOLE_DIST } from './trench';
import { createCurveFrame } from './trenchCurve';
import {
  BoltPoolKind,
  BootConfig,
  DeviceTweaks,
  DeviceType,
  EnemyKind,
  EnemyUpdateContext,
  GameHandle,
  GameScreen,
  GameState,
  LaserGridPattern,
  LevelConfig,
  LevelPoolLike,
  MobileControlsConfig,
  ParryableAttackKind,
  PooledEnemy,
  PoolModuleLike,
} from './types';

interface ActiveBolt {
  mesh: THREE.Object3D;
  poolKind: BoltPoolKind | 'deflectedTorpedo';
  pooledEnemy: PooledEnemy | null;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  fromPlayer: boolean;
  reflected: boolean;
  isTorpedo: boolean;
  parryable: boolean;
  attackKind?: ParryableAttackKind;
  sourceEnemyId: number | null;
  initialDist: number;
  inParryWindow: boolean;
  timingRingMesh: THREE.Mesh | null;
  damage: number;
  radius: number;
  life: number;
  targetEnemyId: number | null;
  nearMissed?: boolean;
}

interface ActiveSuperBeam {
  mesh: THREE.Group;
  origin: THREE.Vector3;
  target: THREE.Vector3;
  life: number;
  maxLife: number;
}

interface ActiveParticle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
}

interface ActiveHexParticle {
  mesh: THREE.Mesh;
  origin: THREE.Vector3;
  dir: THREE.Vector3;
  startRadius: number;
  life: number;
  maxLife: number;
  spinX: number;
  spinY: number;
  spinZ: number;
}

interface ActiveEmpWave {
  mesh: THREE.Group;
  dist: number;
  prevDist: number;
  life: number;
  maxLife: number;
  hitEnemyIds: Set<number>;
}

interface PooledCombatLight {
  light: THREE.PointLight;
  active: boolean;
  life: number;
  maxLife: number;
  baseIntensity: number;
  followBolt: ActiveBolt | null;
}

export class VectorBreachGame {
  private canvas: HTMLCanvasElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private composer: EffectComposer;
  private bloomPass: UnrealBloomPass;
  private glitchPass: ShaderPass;

  private assets!: GameAssets;
  private deviceType: DeviceType = 'desktop';
  private levelConfigs: Record<number, LevelConfig> = {};
  private poolModules: Record<number, PoolModuleLike> = {};
  private levelPools: Record<number, LevelPoolLike> = {};
  private pool!: LevelPoolLike;
  private activeTweaks: DeviceTweaks = {
    fov: 68,
    maxPixelRatio: 2.0,
    bloomStrength: 0.38,
    bloomRadius: 0.35,
    bloomThreshold: 0.85,
    trenchSpeedScale: 1.0,
    enemySpeedScale: 1.0,
    aimAssistScale: 1.0,
    particleScale: 1.0,
    activeSegmentCount: 9,
    segmentPoolPerType: 3,
    laserArrayPoolPerPattern: 2,
    fogDensity: 0.0052,
    shadowMapSize: 1024,
    textureSize: 1024,
    textureQuality: 88,
    xrMode: 'none',
    passthroughAlpha: false,
  };
  private activeMobileControls: MobileControlsConfig = {
    tapLowerLeftPadTriggersParry: false,
    tapOutsidePadsTriggersEmp: false,
    tiltLeftRightMovesPlayer: false,
    tiltUpDownMovesPlayer: false,
    tiltVerticalMaxSpeed: 16.0,
    tiltVerticalResponseRate: 12.0,
    tiltVerticalDeadzoneDeg: 3.5,
    tiltVerticalFullAngleDeg: 15.0,
  };
  private trench!: TrenchEnvironment;
  private laserArraySystem!: LaserArraySystem;
  private audio = new AudioEngine();
  private hud: HudController;
  private mobileFullscreen: MobileFullscreenController;

  // Viewmodels & Built-in Diegetic 3D Cockpit HUD
  private viewModelRig = new THREE.Group();
  private railguns = new TwinRailgunRig();
  private cockpitHud = new DiegeticCockpitHud();
  private shieldGroup = new THREE.Group();
  private shieldBarrierMesh!: THREE.Mesh;
  private shieldBarrierMat!: THREE.ShaderMaterial;
  private parryBucklerMesh!: THREE.Mesh;
  private parryBucklerMat!: THREE.ShaderMaterial;
  private reticle3DGroup = new THREE.Group();
  private reticle3DRing!: THREE.Mesh;
  private reticle3DHitGroup = new THREE.Group();
  private reticle3DHitTimer = 0;
  private aimAssistEnabled = true;
  private aimSensitivity = 1.0;
  private lockedTargetId: number | null = null;

  // Game Entities (enemies, bolts, particles, and EMP waves managed by dedicated separate pools)
  private nextEntityId = 1;
  private bolts: ActiveBolt[] = [];
  private freeBoltRecords: ActiveBolt[] = [];
  private superBeams: ActiveSuperBeam[] = [];
  private laserArrays: ActiveLaserArray[] = [];
  private lastLaserPattern: LaserGridPattern | null = null;
  private particles: ActiveParticle[] = [];
  private freeParticleRecords: ActiveParticle[] = [];
  private hexParticles: ActiveHexParticle[] = [];
  private empWaves: ActiveEmpWave[] = [];
  private combatLightPool: PooledCombatLight[] = [];
  private shatter!: ShatterDebrisSystem;
  private trails!: NeonTrailSystem;
  private useDirectMobileRender = false;
  private hudSyncAccum = 0;
  private hudDirty = true;
  private readonly cameraFrustum = new THREE.Frustum();
  private readonly projScreenMatrix = new THREE.Matrix4();
  private readonly boltBounds = {
    wormholeDist: WORMHOLE_DIST,
    trenchHalfW: TRENCH_HALF_W,
    trenchHalfH: TRENCH_HALF_H,
  };
  private readonly tempTailWorld = new THREE.Vector3();
  private readonly scratchFrame = createCurveFrame();
  private readonly scratchQuat = new THREE.Quaternion();
  private readonly scratchLocalQuat = new THREE.Quaternion();
  private readonly scratchInvQuat = new THREE.Quaternion();
  private readonly scratchEuler = new THREE.Euler(0, 0, 0, 'YXZ');
  private readonly scratchPrevPos = new THREE.Vector3();
  private readonly scratchPlayerPos = new THREE.Vector3();
  private readonly scratchAb = new THREE.Vector3();
  private readonly scratchAc = new THREE.Vector3();
  private readonly scratchClosest = new THREE.Vector3();
  private readonly scratchLookTarget = new THREE.Vector3();
  private readonly scratchLocalA = new THREE.Vector3();
  private readonly scratchLocalB = new THREE.Vector3();
  private readonly scratchWorldCenter = new THREE.Vector3();
  private readonly scratchBasisRight = new THREE.Vector3();
  private readonly scratchBasisUp = new THREE.Vector3();
  private readonly scratchBasisFwd = new THREE.Vector3();
  private readonly scratchTowardCam = new THREE.Vector3();
  private readonly scratchMidpoint = new THREE.Vector3();
  private readonly scratchAimNdc = new THREE.Vector2();
  private readonly scratchTargetPoint = new THREE.Vector3();
  private readonly scratchToEnemy = new THREE.Vector3();
  private readonly scratchClosestOnRay = new THREE.Vector3();
  private readonly scratchBaseDir = new THREE.Vector3();
  private readonly scratchFireDir = new THREE.Vector3();
  private readonly scratchUpAxis = new THREE.Vector3(0, 1, 0);
  private readonly scratchStartPos = new THREE.Vector3();
  private readonly scratchPlayerTarget = new THREE.Vector3();
  private readonly scratchProjVec = new THREE.Vector3();
  private readonly scratchDesiredVel = new THREE.Vector3();
  private readonly scratchReticleDir = new THREE.Vector3();
  private readonly scratchOffsetVec = new THREE.Vector3();
  private readonly torpedoCoreColor = new THREE.Color(0xff9e1b);
  private readonly torpedoTailColor = new THREE.Color(0xff1478);
  private readonly enemyBoltCoreColor = new THREE.Color(0xff5ce6);
  private readonly enemyBoltTailColor = new THREE.Color(0xff1468);
  private readonly parryCoreColor = new THREE.Color(0x00f5ff);
  private readonly parryTailColor = new THREE.Color(0x88ffff);

  private get enemies(): PooledEnemy[] {
    return this.pool ? this.pool.activeEnemies : [];
  }

  // Player state
  private screen: GameScreen = 'title';
  private score = 0;
  private highScore = 0;
  private hull = 100;
  private maxHull = 100;
  private shieldEnergy = 100;
  private maxShieldEnergy = 100;
  private multiplier = 1;
  private maxMultiplierReached = 1;
  private hitStreak = 0;
  private kills = 0;
  private parries = 0;

  private playerX = 0;
  private playerY = 0;
  private playerVx = 0;
  private playerVy = 0;
  private rawAimNormX = 0;
  private rawAimNormY = 0;
  private aimNormX = 0;
  private aimNormY = 0;
  private snappedPxX = 0;
  private snappedPxY = 0;
  private gridCol = 0;
  private gridRow = 0;
  private gridMetrics: GridMetrics = computeGridMetrics(
    window.innerWidth || 1280,
    window.innerHeight || 720
  );
  private camYaw = 0;
  private camPitch = 0;

  private fireCooldown = 0;
  private recoilOffset = 0;
  private muzzleFlashTimer = 0;
  private shieldActive = false;
  private shieldJustPressed = false;
  private parryWindowTimer = 0;
  private shieldRaiseLerp = 0;
  private parryFlashUniform = 0;
  private hitStopTimer = 0;
  private bucklerFlashTimer = 0;
  private readonly bucklerFlashDuration = 0.42;
  private enemyShotCounter = 0;
  private empCooldown = 0;
  private readonly empMaxCooldown = 8.0;
  private dashCooldown = 0;
  private readonly dashMaxCooldown = 1.35;
  private dashTimer = 0;
  private readonly dashDuration = 0.2;
  private dashInvulnTimer = 0;
  private dashDirX = 0;
  private dashDirY = 0;
  private dashFovBoost = 0;
  private warpFovBoost = 0;
  private currentSector: VisualSectorId = 1;

  // Replayable Wave Upgrades & Overclock Draft State
  private readonly upgradeCatalog: UpgradeCardDef[] = [
    {
      id: 'prism_split',
      name: 'PRISM SPLIT-SHOT',
      desc: 'Refracts railgun plasma into a 3-way twin-arc spread for massive lane coverage.',
      tag: 'WEAPON AUGMENT',
    },
    {
      id: 'parry_nova',
      name: 'PARRY NOVA WAVE',
      desc: 'Shield Parries unleash an expanding cyan shockwave that shatters & stuns hostiles.',
      tag: 'DEFENSE OVERCLOCK',
    },
    {
      id: 'seeker_micro',
      name: 'SEEKER MICRO-BOLTS',
      desc: 'Every 3rd volley launches homing cyan micro-bolts locked onto nearby drones.',
      tag: 'AUTO-TRACKING',
    },
    {
      id: 'aegis_repair',
      name: 'AEGIS AUTO-REPAIR',
      desc: 'Nanites continuously restore Hull Integrity and boost Shield recharge speed.',
      tag: 'HULL REGEN',
    },
    {
      id: 'emp_chain',
      name: 'EMP CHAIN LIGHTNING',
      desc: 'EMP arcs chain high-voltage cyan lightning across stunned hostiles for bonus damage.',
      tag: 'ARC OVERLOAD',
    },
  ];
  private activeUpgrades = new Set<UpgradeCardDef['id']>();
  private draftActive = false;
  private draftTimer = 0;
  private readonly draftMaxDuration = 2.6;
  private draftChoices: UpgradeCardDef[] = [];
  private pendingNextWave: number | null = null;
  private readonly prevWingLeft = new THREE.Vector3();
  private readonly prevWingRight = new THREE.Vector3();
  private readonly currWingLeft = new THREE.Vector3();
  private readonly currWingRight = new THREE.Vector3();
  private wingTrailReady = false;
  private get baseFov(): number {
    return this.activeTweaks.fov;
  }
  private glitchShaderTimer = 0;
  private cameraShake = 0;
  private shakeDirX = 0;
  private shakeDirY = 0;
  private camRecoilBump = 0;
  private beatPulse = 0;

  // Wave & Level Director (3 waves per level, 3 levels total, Sector Boss at end of each level)
  private levelHologram = new LevelHologram();
  private level = 1;
  private readonly maxLevels = 3;
  private readonly wavesPerLevel = 3;
  private bossPendingForLevel = false;
  private bossActive = false;
  private wave = 1;
  private waveQueue: EnemyKind[] = [];
  private spawnTimer = 0;
  private waveDelayTimer = 0;
  private laserGridTimer = 9.0;

  // Input state
  private keys = new Set<string>();
  private pointerFiring = false;
  private pointerShield = false;
  private touchShieldHeld = false;
  private tapParryHoldTimer = 0;
  private isTouchDevice =
    typeof window !== 'undefined' &&
    (Boolean(window.matchMedia?.('(pointer: coarse)').matches) ||
      (('ontouchstart' in window || (navigator.maxTouchPoints ?? 0) > 0) &&
        !Boolean(window.matchMedia?.('(pointer: fine)').matches)));
  private aimPointerId: number | null = null;
  private aimTouchOriginX = 0;
  private aimTouchOriginY = 0;
  private aimTouchLastX = 0;
  private aimTouchLastY = 0;
  private aimTouchCurrX = 0;
  private aimTouchCurrY = 0;
  private aimTouchStartTime = 0;
  private aimTouchMaxDist = 0;
  private touchAimX = 0;
  private touchAimY = 0;
  private movePointerId: number | null = null;
  private moveTouchOriginX = 0;
  private moveTouchOriginY = 0;
  private moveTouchRawX = 0;
  private moveTouchRawY = 0;
  private moveTouchCurrX = 0;
  private moveTouchCurrY = 0;
  private moveTouchStartTime = 0;
  private moveTouchMaxDist = 0;
  private moveTouchSwiped = false;
  private touchMoveX = 0;
  private touchMoveY = 0;
  private shotsFired = 0;
  private firePointerId: number | null = null;
  private fireTouchOriginX = 0;
  private fireTouchOriginY = 0;
  private fireTouchStartTime = 0;
  private fireTouchMaxDist = 0;
  private fireTouchSwiped = false;

  // Mobile tilt left/right + up/down movement
  private tiltEnabled = false;
  private tiltUserDisabled = false;
  private tiltListenerBound = false;
  private tiltMoveX = 0;
  private tiltMoveY = 0;
  private tiltBaselinePitch: number | null = null;
  private tiltLastOrientationKey = '';

  // Close-range combat engagement threshold: enemies cannot be destroyed or hit/fire on the player until z >= ENGAGEMENT_Z
  private readonly engagementZ = -26;

  // Loop
  private timer = new THREE.Timer();
  private elapsed = 0;
  private rafId = 0;
  private disposed = false;
  private raycaster = new THREE.Raycaster();
  private unsubscribeAutoSave = () => {};

  constructor(canvas: HTMLCanvasElement, bootConfig?: BootConfig) {
    this.canvas = canvas;
    if (bootConfig) {
      this.deviceType = bootConfig.deviceType;
      this.levelConfigs = bootConfig.levels;
      this.poolModules = bootConfig.poolModules;
      const lvl1Tweaks = bootConfig.levels[1]?.deviceTweaks;
      if (lvl1Tweaks) {
        this.activeTweaks = { ...lvl1Tweaks };
      }
      if (this.deviceType === 'mobile') {
        this.isTouchDevice = true;
      }
    }

    const isMobileLike = this.deviceType === 'mobile' || this.deviceType === 'ar';
    this.useDirectMobileRender = this.deviceType === 'mobile';
    this.audio.setDeviceProfile(this.deviceType);
    this.trails = new NeonTrailSystem(isMobileLike ? 560 : 1400);

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: !isMobileLike,
      alpha: this.activeTweaks.passthroughAlpha,
      powerPreference: 'high-performance',
    });
    this.renderer.xr.enabled = this.deviceType === 'vr' || this.deviceType === 'ar';
    this.renderer.setPixelRatio(
      Math.min(window.devicePixelRatio || 1, this.activeTweaks.maxPixelRatio)
    );
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = this.useDirectMobileRender ? 1.16 : 1.08;
    const enableShadows = !isMobileLike && this.activeTweaks.shadowMapSize > 0;
    this.renderer.shadowMap.enabled = enableShadows;
    if (enableShadows) {
      this.renderer.shadowMap.type = THREE.PCFShadowMap;
    }

    this.scene = new THREE.Scene();
    this.scene.background = this.activeTweaks.passthroughAlpha ? null : new THREE.Color(0x050817);
    this.scene.fog = new THREE.FogExp2(0x090c22, this.activeTweaks.fogDensity);

    const w = window.innerWidth || 1280;
    const h = window.innerHeight || 720;
    this.camera = new THREE.PerspectiveCamera(this.activeTweaks.fov, w / h, 0.1, 380);
    this.camera.position.set(0, 0, 0);
    this.scene.add(this.camera);
    this.scene.add(this.trails.points);

    // Post-processing pipeline (bypassed on mobile for 60 FPS unless visor glitch is active; half-res bloom on VR/AR)
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    const bloomResScale = this.deviceType === 'desktop' ? 1.0 : 0.5;
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(Math.max(1, Math.floor(w * bloomResScale)), Math.max(1, Math.floor(h * bloomResScale))),
      Math.min(this.activeTweaks.bloomStrength, 0.34),
      Math.min(this.activeTweaks.bloomRadius, 0.32),
      Math.max(this.activeTweaks.bloomThreshold, 0.90)
    );
    this.bloomPass.enabled = this.activeTweaks.bloomStrength > 0.01;
    this.composer.addPass(this.bloomPass);
    this.glitchPass = new ShaderPass(VisorGlitchShader);
    this.composer.addPass(this.glitchPass);
    this.composer.addPass(new OutputPass());

    // Lighting
    const hemi = new THREE.HemisphereLight(0x8cd8ff, 0x3a1858, 1.8);
    this.scene.add(hemi);

    const dirLight = new THREE.DirectionalLight(0xdff6ff, 2.1);
    dirLight.position.set(6, 18, 12);
    dirLight.castShadow = enableShadows;
    if (enableShadows) {
      dirLight.shadow.mapSize.set(
        this.activeTweaks.shadowMapSize,
        this.activeTweaks.shadowMapSize
      );
      dirLight.shadow.camera.near = 1;
      dirLight.shadow.camera.far = 120;
      dirLight.shadow.camera.left = -16;
      dirLight.shadow.camera.right = 16;
      dirLight.shadow.camera.top = 16;
      dirLight.shadow.camera.bottom = -16;
    }
    this.scene.add(dirLight);

    const rigLight = new THREE.PointLight(0x66eeff, 1.8, 10, 1.8);
    rigLight.position.set(0, 0.6, 0.4);
    this.camera.add(rigLight);

    this.hud = new HudController({
      onStart: () => {
        this.audio.unlock();
        this.audio.play('ui_click', 0.65);
        this.startNewRun();
      },
      onRestart: () => {
        this.audio.unlock();
        this.audio.play('ui_click', 0.65);
        this.startNewRun();
      },
      onPause: () => {
        this.audio.unlock();
        this.pause();
      },
      onResume: () => {
        this.audio.unlock();
        this.resume();
      },
      onToggleMute: () => {
        this.audio.unlock();
        this.toggleMute();
      },
      onToggleMusic: () => {
        this.audio.unlock();
        const musicBtn = document.getElementById('btn-music-toggle');
        const nextMuted = !(musicBtn?.textContent?.includes('OFF'));
        this.audio.setMusicMuted?.(nextMuted);
        if (musicBtn) musicBtn.textContent = nextMuted ? 'MUSIC: OFF' : 'MUSIC: ON';
      },
      onToggleAimAssist: () => {
        this.aimAssistEnabled = !this.aimAssistEnabled;
        const btn = document.getElementById('btn-aim-assist');
        if (btn) btn.textContent = this.aimAssistEnabled ? 'AIM ASSIST: ON' : 'AIM ASSIST: OFF';
      },
      onChangeSensitivity: (val: number) => {
        this.aimSensitivity = val;
      },
      onToggleFullscreen: () => {
        if (!document.fullscreenElement) {
          void document.documentElement.requestFullscreen?.();
        } else {
          void document.exitFullscreen?.();
        }
      },
      onToggleTilt: () => {
        this.audio.unlock();
        void this.toggleTiltDodge();
      },
      onTouchParryStart: () => {
        this.audio.unlock();
        if (this.screen !== 'playing') return;
        this.isTouchDevice = true;
        this.hud.setTouchMode(true);
        this.touchShieldHeld = true;
        this.shieldJustPressed = true;
      },
      onTouchParryEnd: () => {
        this.touchShieldHeld = false;
      },
      onTouchEmp: () => {
        this.audio.unlock();
        if (this.screen !== 'playing') return;
        this.isTouchDevice = true;
        this.hud.setTouchMode(true);
        this.triggerEmp();
      },
    });
    this.hud.setTouchMode(this.isTouchDevice);

    this.mobileFullscreen = new MobileFullscreenController({
      deviceType: this.deviceType,
      initialConfig: this.levelConfigs[1]?.mobileFullscreen,
      getScreen: () => this.screen,
      onResize: () => this.handleResize(),
      onNotify: (text, tone, duration) => this.hud.showBanner(text, tone, duration),
    });

    this.applyMobileControlsConfig(this.levelConfigs[1]?.mobileControls);

    this.bindEvents();
    this.handleResize();
    this.mobileFullscreen.activateSplashFullscreen();
  }

  async init(): Promise<void> {
    this.assets = await loadGameAssets(this.levelConfigs[1]);

    // Pre-allocate reusable bolt & particle record objects so rapid fire creates zero GC pressure
    this.preallocateRecordPools();

    // Pre-allocate dedicated per-level pools (separate characters, large projectiles, and environment pools) for levels 1, 2, 3
    for (const lvl of [1, 2, 3]) {
      const mod = this.poolModules[lvl];
      if (mod && typeof mod.createLevelPool === 'function') {
        const lvlPool = mod.createLevelPool(this.scene, this.assets, {
          createEmpDomeMaterial,
          sfxController: this.audio,
        });
        lvlPool.preload();
        lvlPool.setLevelActive?.(lvl === 1);
        this.levelPools[lvl] = lvlPool;
      }
    }

    // Fallback if bootstrap was called without poolModules
    if (!this.levelPools[1]) {
      const fallbackPool = createFallbackPool(this.scene, this.assets, {
        createEmpDomeMaterial,
        sfxController: this.audio,
      }) as unknown as LevelPoolLike;
      fallbackPool.preload();
      fallbackPool.setLevelActive?.(true);
      this.levelPools[1] = fallbackPool;
      this.levelPools[2] = fallbackPool;
      this.levelPools[3] = fallbackPool;
    }

    this.pool = this.levelPools[1];
    this.pool.setSfxController?.(this.audio);
    if (typeof window !== 'undefined') {
      window.Pool0 = this.pool;
    }

    this.trench = new TrenchEnvironment(this.assets, {
      environmentPool: this.pool.environment,
      activeSegmentCount: this.activeTweaks.activeSegmentCount,
      poolPerType: this.activeTweaks.segmentPoolPerType,
      speedScale: this.activeTweaks.trenchSpeedScale,
      deviceType: this.deviceType,
    });
    this.scene.add(this.trench.group);
    this.initCombatLightPool();
    this.shatter = new ShatterDebrisSystem(this.scene, this.deviceType === 'mobile' ? 24 : 48);
    this.laserArraySystem = new LaserArraySystem(this.scene, this.assets, {
      environmentPool: this.pool.environment,
      poolPerPattern: this.activeTweaks.laserArrayPoolPerPattern,
    });
    this.setupViewModels();

    this.highScore = await loadHighScore();
    this.unsubscribeAutoSave = registerAutoSave(() => this.highScore);

    this.exposeWindowHandle();
    this.hud.sync(this.buildStateSnapshot());

    this.timer.update();
    // Use WebXR-compatible setAnimationLoop across Desktop, Mobile, VR, and AR
    this.renderer.setAnimationLoop((now: number) => {
      if (this.disposed) return;
      this.timer.update(now);
      const dt = Math.min(this.timer.getDelta(), 0.05);
      this.step(dt);
      this.render();
    });
  }

  private preallocateRecordPools(): void {
    const isMobileLike = this.deviceType === 'mobile' || this.deviceType === 'ar';
    const boltRecordCap = isMobileLike ? 180 : 240;
    for (let i = 0; i < boltRecordCap; i++) {
      this.freeBoltRecords.push({
        mesh: null as unknown as THREE.Object3D,
        poolKind: 'playerBolt',
        pooledEnemy: null,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        fromPlayer: true,
        reflected: false,
        isTorpedo: false,
        parryable: false,
        attackKind: undefined,
        sourceEnemyId: null,
        initialDist: 0,
        inParryWindow: false,
        timingRingMesh: null,
        damage: 1,
        radius: 0.55,
        life: 0,
        targetEnemyId: null,
        nearMissed: false,
      });
    }
    const particleRecordCap = isMobileLike ? 240 : 300;
    for (let i = 0; i < particleRecordCap; i++) {
      this.freeParticleRecords.push({
        mesh: null as unknown as THREE.Mesh,
        vel: new THREE.Vector3(),
        life: 0,
        maxLife: 0.3,
      });
    }
  }

  private acquireBoltRecord(
    mesh: THREE.Object3D,
    poolKind: BoltPoolKind | 'deflectedTorpedo'
  ): ActiveBolt {
    const rec = this.freeBoltRecords.pop();
    if (rec) {
      rec.mesh = mesh;
      rec.poolKind = poolKind;
      rec.pooledEnemy = null;
      rec.fromPlayer = true;
      rec.reflected = false;
      rec.isTorpedo = false;
      rec.parryable = false;
      rec.attackKind = undefined;
      rec.sourceEnemyId = null;
      rec.initialDist = 0;
      rec.inParryWindow = false;
      rec.timingRingMesh = null;
      rec.damage = 1;
      rec.radius = 0.55;
      rec.life = 0;
      rec.targetEnemyId = null;
      rec.nearMissed = false;
      return rec;
    }
    return {
      mesh,
      poolKind,
      pooledEnemy: null,
      pos: new THREE.Vector3(),
      vel: new THREE.Vector3(),
      fromPlayer: true,
      reflected: false,
      isTorpedo: false,
      parryable: false,
      attackKind: undefined,
      sourceEnemyId: null,
      initialDist: 0,
      inParryWindow: false,
      timingRingMesh: null,
      damage: 1,
      radius: 0.55,
      life: 0,
      targetEnemyId: null,
      nearMissed: false,
    };
  }

  private acquireParticleRecord(mesh: THREE.Mesh, maxLife: number): ActiveParticle {
    const rec = this.freeParticleRecords.pop();
    if (rec) {
      rec.mesh = mesh;
      rec.life = maxLife;
      rec.maxLife = maxLife;
      return rec;
    }
    return {
      mesh,
      vel: new THREE.Vector3(),
      life: maxLife,
      maxLife,
    };
  }

  private updateCameraFrustum(): void {
    this.camera.updateMatrixWorld();
    this.projScreenMatrix.multiplyMatrices(
      this.camera.projectionMatrix,
      this.camera.matrixWorldInverse
    );
    this.cameraFrustum.setFromProjectionMatrix(this.projScreenMatrix);
  }

  private setupViewModels(): void {
    this.camera.add(this.viewModelRig);

    // Code-generated sculpted dark-titanium twin railguns on dual-gimbal swivel mounts
    this.viewModelRig.add(this.railguns.root);
    this.camera.add(this.cockpitHud.group);

    // Subtle energy shield emitter integrated cleanly without obstructing lower viewport
    this.shieldGroup.position.set(-0.64, -0.46, -0.74);
    this.viewModelRig.add(this.shieldGroup);

    this.shieldBarrierMat = createEnergyShieldMaterial();
    const barrierGeo = new THREE.CircleGeometry(0.68, 6);
    this.shieldBarrierMesh = new THREE.Mesh(barrierGeo, this.shieldBarrierMat);
    this.shieldBarrierMesh.position.set(-0.04, -0.02, -1.14);
    this.shieldBarrierMesh.scale.setScalar(0.01);
    this.shieldBarrierMesh.visible = false;
    this.viewModelRig.add(this.shieldBarrierMesh);

    this.parryBucklerMat = createParryBucklerMaterial();
    const bucklerGeo = new THREE.PlaneGeometry(2.15, 2.15);
    this.parryBucklerMesh = new THREE.Mesh(bucklerGeo, this.parryBucklerMat);
    this.parryBucklerMesh.position.set(0, 0, -0.94);
    this.parryBucklerMesh.renderOrder = 999;
    this.parryBucklerMesh.visible = false;
    this.camera.add(this.parryBucklerMesh);
    this.camera.add(this.levelHologram.group);

    // Sharp in-world 3D targeting reticle with magnetic lock ring & hit-confirmation ticks
    const retOuter = new THREE.Mesh(
      new THREE.RingGeometry(0.11, 0.125, 32),
      new THREE.MeshBasicMaterial({
        color: 0x00f0ff,
        transparent: true,
        opacity: 0.82,
        side: THREE.DoubleSide,
        depthTest: false,
      })
    );
    this.reticle3DRing = new THREE.Mesh(
      new THREE.RingGeometry(0.072, 0.084, 6),
      new THREE.MeshBasicMaterial({
        color: 0xff1e8a,
        transparent: true,
        opacity: 0.9,
        side: THREE.DoubleSide,
        depthTest: false,
      })
    );
    const retDot = new THREE.Mesh(
      new THREE.CircleGeometry(0.015, 12),
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.95,
        depthTest: false,
      })
    );
    const tickMat = new THREE.MeshBasicMaterial({
      color: 0xffb703,
      transparent: true,
      opacity: 0.98,
      depthTest: false,
    });
    const tickGeo = new THREE.PlaneGeometry(0.055, 0.012);
    for (let k = 0; k < 4; k++) {
      const ang = (k * Math.PI) / 2 + Math.PI / 4;
      const tick = new THREE.Mesh(tickGeo, tickMat);
      tick.position.set(Math.cos(ang) * 0.155, Math.sin(ang) * 0.155, 0);
      tick.rotation.z = ang;
      this.reticle3DHitGroup.add(tick);
    }
    this.reticle3DHitGroup.visible = false;
    this.reticle3DGroup.add(retOuter, this.reticle3DRing, retDot, this.reticle3DHitGroup);
    this.reticle3DGroup.renderOrder = 950;
    this.reticle3DGroup.position.set(0, 0, -4.0);
    this.reticle3DGroup.visible = false;
    this.camera.add(this.reticle3DGroup);
  }

  private bindEvents(): void {
    window.addEventListener('resize', this.handleResize);
    this.canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
    });
    this.canvas.addEventListener('contextmenu', (e) => {
      e.preventDefault();
    });

    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    this.canvas.addEventListener('pointermove', this.onPointerMove);
    this.canvas.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointerup', this.onPointerUp);
    window.addEventListener('pointercancel', this.onPointerCancel);
    window.addEventListener('blur', this.onWindowBlur);
  }

  private handleResize = (): void => {
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
    this.composer.setSize(w, h);
    const bloomResScale = this.deviceType === 'desktop' ? 1.0 : 0.5;
    this.bloomPass.resolution.set(
      Math.max(1, Math.floor(w * bloomResScale)),
      Math.max(1, Math.floor(h * bloomResScale))
    );
    this.trails.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.activeTweaks.maxPixelRatio));
    this.snapAimToGrid();
  };

  private snapAimToGrid(): void {
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);
    const m = computeGridMetrics(w, h);
    this.gridMetrics = m;

    const rawPxX = ((this.rawAimNormX + 1) * 0.5) * m.width;
    const rawPxY = ((1 - this.rawAimNormY) * 0.5) * m.height;

    if (!this.isTouchDevice) {
      // Desktop: smooth free-mouse aiming across the full viewport without grid snapping
      this.gridCol = 0;
      this.gridRow = 0;
      this.snappedPxX = Math.max(0, Math.min(m.width, rawPxX));
      this.snappedPxY = Math.max(0, Math.min(m.height, rawPxY));
      this.aimNormX = Math.max(-1, Math.min(1, this.rawAimNormX));
      this.aimNormY = Math.max(-1, Math.min(1, this.rawAimNormY));
      return;
    }

    const col = Math.max(
      -m.maxCol,
      Math.min(m.maxCol, Math.round((rawPxX - m.centerX) / m.cellSize) || 0)
    );
    const row = Math.max(
      -m.maxRow,
      Math.min(m.maxRow, Math.round((rawPxY - m.centerY) / m.cellSize) || 0)
    );

    this.gridCol = col;
    this.gridRow = row;
    this.snappedPxX = m.centerX + col * m.cellSize;
    this.snappedPxY = m.centerY + row * m.cellSize;
    this.aimNormX = (this.snappedPxX / m.width) * 2 - 1;
    this.aimNormY = 1 - (this.snappedPxY / m.height) * 2;
  }

  private setRawAimNorm(nx: number, ny: number): void {
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);
    const m = computeGridMetrics(w, h);
    this.gridMetrics = m;

    if (!this.isTouchDevice) {
      this.rawAimNormX = Math.max(-1, Math.min(1, nx));
      this.rawAimNormY = Math.max(-1, Math.min(1, ny));
      this.snapAimToGrid();
      return;
    }

    const maxDx = (m.maxCol + 0.48) * m.cellSize;
    const maxDy = (m.maxRow + 0.48) * m.cellSize;
    const rawPxX = Math.max(
      m.centerX - maxDx,
      Math.min(m.centerX + maxDx, ((nx + 1) * 0.5) * m.width)
    );
    const rawPxY = Math.max(
      m.centerY - maxDy,
      Math.min(m.centerY + maxDy, ((1 - ny) * 0.5) * m.height)
    );

    this.rawAimNormX = (rawPxX / m.width) * 2 - 1;
    this.rawAimNormY = 1 - (rawPxY / m.height) * 2;
    this.snapAimToGrid();
  }

  private setRawAimFromClient(clientX: number, clientY: number, touchOffsetPx = 0): void {
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);
    const adjY = Math.max(0, Math.min(h, clientY - touchOffsetPx));
    this.setRawAimNorm((clientX / w) * 2 - 1, -(adjY / h) * 2 + 1);
  }

  private applyMagneticAimAssist(): void {
    this.lockedTargetId = null;
    if (!this.aimAssistEnabled || this.screen !== 'playing') return;
    this.camera.updateMatrixWorld();

    let bestDist = this.isTouchDevice ? 0.19 : 0.11;
    let bestNx = this.aimNormX;
    let bestNy = this.aimNormY;
    const proj = this.scratchProjVec;

    for (const e of this.enemies) {
      if (!this.isEnemyHittable(e)) continue;
      proj.copy(e.mesh.position).project(this.camera);
      if (proj.z < -1 || proj.z > 1) continue;
      const d = Math.hypot(proj.x - this.aimNormX, proj.y - this.aimNormY);
      if (d < bestDist) {
        bestDist = d;
        bestNx = proj.x;
        bestNy = proj.y;
        this.lockedTargetId = e.id;
      }
    }

    if (this.lockedTargetId !== null) {
      // Gentle magnetic pull toward target center without fighting mouse precision
      const pull = this.isTouchDevice ? 0.48 : 0.28;
      this.aimNormX = THREE.MathUtils.lerp(this.aimNormX, bestNx, pull);
      this.aimNormY = THREE.MathUtils.lerp(this.aimNormY, bestNy, pull);
    }
  }

  private moveAimByCells(deltaCols: number, deltaRows: number): void {
    const m = this.gridMetrics;
    const dxNorm = (deltaCols * m.cellSize) / (m.width * 0.5);
    const dyNorm = -(deltaRows * m.cellSize) / (m.height * 0.5);
    this.setRawAimNorm(this.rawAimNormX + dxNorm, this.rawAimNormY + dyNorm);
  }

  private resetInputPointers(): void {
    this.pointerFiring = false;
    this.pointerShield = false;
    this.touchShieldHeld = false;
    this.tapParryHoldTimer = 0;
    this.aimPointerId = null;
    this.movePointerId = null;
    this.firePointerId = null;
    this.touchAimX = 0;
    this.touchAimY = 0;
    this.touchMoveX = 0;
    this.touchMoveY = 0;
    this.moveTouchMaxDist = 0;
    this.moveTouchSwiped = false;
    this.fireTouchMaxDist = 0;
    this.fireTouchSwiped = false;
  }

  private resolveMobileControls(cfg?: MobileControlsConfig): MobileControlsConfig {
    if (this.deviceType !== 'mobile') {
      return {
        tapLowerLeftPadTriggersParry: false,
        tapOutsidePadsTriggersEmp: false,
        tiltLeftRightMovesPlayer: false,
        tiltUpDownMovesPlayer: false,
        tiltVerticalMaxSpeed: 16.0,
        tiltVerticalResponseRate: 12.0,
        tiltVerticalDeadzoneDeg: 3.5,
        tiltVerticalFullAngleDeg: 15.0,
      };
    }
    if (!cfg) {
      return {
        tapLowerLeftPadTriggersParry: true,
        tapOutsidePadsTriggersEmp: true,
        tiltLeftRightMovesPlayer: true,
        tiltUpDownMovesPlayer: true,
        tiltVerticalMaxSpeed: 16.0,
        tiltVerticalResponseRate: 12.0,
        tiltVerticalDeadzoneDeg: 3.5,
        tiltVerticalFullAngleDeg: 15.0,
      };
    }
    return {
      tapLowerLeftPadTriggersParry: cfg.tapLowerLeftPadTriggersParry !== false,
      tapOutsidePadsTriggersEmp: cfg.tapOutsidePadsTriggersEmp !== false,
      tiltLeftRightMovesPlayer: cfg.tiltLeftRightMovesPlayer !== false,
      tiltUpDownMovesPlayer: cfg.tiltUpDownMovesPlayer !== false,
      tiltVerticalMaxSpeed: cfg.tiltVerticalMaxSpeed ?? 16.0,
      tiltVerticalResponseRate: cfg.tiltVerticalResponseRate ?? 12.0,
      tiltVerticalDeadzoneDeg: cfg.tiltVerticalDeadzoneDeg ?? 3.5,
      tiltVerticalFullAngleDeg: cfg.tiltVerticalFullAngleDeg ?? 15.0,
    };
  }

  private applyMobileControlsConfig(cfg?: MobileControlsConfig): void {
    this.activeMobileControls = this.resolveMobileControls(cfg);
    const wantsTilt =
      this.activeMobileControls.tiltLeftRightMovesPlayer ||
      this.activeMobileControls.tiltUpDownMovesPlayer;
    if (wantsTilt && !this.tiltUserDisabled) {
      this.autoEnableMobileTilt(false);
    } else if (!wantsTilt && this.tiltEnabled && this.deviceType === 'mobile') {
      this.tiltEnabled = false;
      this.tiltMoveX = 0;
      this.tiltMoveY = 0;
      this.tiltBaselinePitch = null;
      this.unbindTiltListener();
    }
  }

  private bindTiltListener(): void {
    if (this.tiltListenerBound || typeof window === 'undefined') return;
    this.tiltListenerBound = true;
    window.addEventListener('deviceorientation', this.onDeviceOrientation);
  }

  private unbindTiltListener(): void {
    if (!this.tiltListenerBound || typeof window === 'undefined') return;
    this.tiltListenerBound = false;
    window.removeEventListener('deviceorientation', this.onDeviceOrientation);
  }

  private autoEnableMobileTilt(fromUserGesture: boolean): void {
    const wantsTilt =
      this.activeMobileControls.tiltLeftRightMovesPlayer ||
      this.activeMobileControls.tiltUpDownMovesPlayer;
    if (this.deviceType !== 'mobile' || !wantsTilt) return;
    if (this.tiltUserDisabled || this.tiltEnabled) return;
    if (typeof window === 'undefined') return;

    const DevOrient = typeof DeviceOrientationEvent !== 'undefined'
      ? (DeviceOrientationEvent as unknown as {
          requestPermission?: () => Promise<'granted' | 'denied'>;
        })
      : undefined;

    if (typeof DevOrient?.requestPermission === 'function') {
      if (!fromUserGesture) return;
      void DevOrient.requestPermission()
        .then((perm) => {
          if (perm === 'granted' && !this.tiltUserDisabled) {
            this.tiltEnabled = true;
            this.bindTiltListener();
            this.hud.sync(this.buildStateSnapshot());
          }
        })
        .catch(() => {
          // ignore denied or unavailable iOS motion permission
        });
      return;
    }

    this.tiltEnabled = true;
    this.bindTiltListener();
  }

  private isPointOnThumbPad(
    padId: 'touch-move-pad' | 'touch-aim-pad',
    clientX: number,
    clientY: number,
    margin = 24
  ): boolean {
    if (typeof document !== 'undefined') {
      const el = document.getElementById(padId);
      if (el) {
        const rect = el.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
          const cx = rect.left + rect.width * 0.5;
          const cy = rect.top + rect.height * 0.5;
          const radius = Math.max(rect.width, rect.height) * 0.5 + margin;
          return Math.hypot(clientX - cx, clientY - cy) <= radius;
        }
      }
    }
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);
    return padId === 'touch-move-pad'
      ? clientX < w * 0.5 && clientY >= h * 0.5
      : clientX >= w * 0.5 && clientY < h * 0.5;
  }

  private triggerTapParry(): void {
    if (this.screen !== 'playing') return;
    this.tapParryHoldTimer = 0.32;
    this.parryWindowTimer = 0.28;
    this.shieldJustPressed = false;
    if (this.shieldEnergy >= 5 && !this.shieldActive) {
      this.shieldActive = true;
      this.audio.play('shield_deploy', 0.62);
    }
    this.tryTimedParry();
    this.hud.triggerMovePadParryPulse();
    this.triggerHaptic(14);
  }

  private triggerHaptic(pattern: number | number[]): void {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate(pattern);
      } catch {
        // ignore unsupported or blocked haptics
      }
    }
  }

  private updateLowerLeftMoveStick(): void {
    if (this.movePointerId === null) {
      this.touchMoveX = 0;
      this.touchMoveY = 0;
      return;
    }

    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);
    const maxRadius = Math.max(33, Math.min(53, Math.min(w, h) * 0.1122));
    const deadzone = 6;
    const dx = this.moveTouchRawX - this.moveTouchOriginX;
    const dy = this.moveTouchRawY - this.moveTouchOriginY;
    const dist = Math.hypot(dx, dy);
    if (dist > deadzone) {
      const mag = Math.min(1, (dist - deadzone) / (maxRadius - deadzone));
      this.touchMoveX = (dx / dist) * mag;
      this.touchMoveY = -(dy / dist) * mag;
    } else {
      this.touchMoveX = 0;
      this.touchMoveY = 0;
    }
    const clampedR = Math.min(dist, maxRadius);
    const scale = dist > 0.001 ? clampedR / dist : 0;
    this.moveTouchCurrX = this.moveTouchOriginX + dx * scale;
    this.moveTouchCurrY = this.moveTouchOriginY + dy * scale;
  }

  private onKeyDown = (e: KeyboardEvent): void => {
    this.audio.unlock();
    const code = e.code;
    this.keys.add(code);

    if (code === 'KeyM') {
      this.toggleMute();
      return;
    }

    if (code === 'Escape' || code === 'KeyP') {
      if (this.screen === 'playing') {
        this.pause();
      } else if (this.screen === 'paused') {
        this.resume();
      }
      return;
    }

    if (this.screen === 'title' && (code === 'Enter' || code === 'Space')) {
      this.startNewRun();
      return;
    }

    if (this.screen === 'playing') {
      if (this.draftActive && !e.repeat) {
        if (code === 'Digit1' || code === 'Numpad1') {
          this.selectUpgradeCard(0);
          return;
        }
        if (code === 'Digit2' || code === 'Numpad2') {
          this.selectUpgradeCard(1);
          return;
        }
        if (code === 'Digit3' || code === 'Numpad3') {
          this.selectUpgradeCard(2);
          return;
        }
      }
      if ((code === 'KeyE' || code === 'KeyQ') && !e.repeat) {
        this.triggerEmp();
      }
      if ((code === 'ShiftLeft' || code === 'ShiftRight') && !e.repeat) {
        this.triggerDash();
      }
      if (code === 'Space' && !e.repeat) {
        this.shieldJustPressed = true;
      }
    }
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  private onPointerMove = (e: PointerEvent): void => {
    if (this.screen !== 'playing') return;

    if (e.pointerType === 'touch') {
      this.isTouchDevice = true;
      this.hud.setTouchMode(true);
      const w = Math.max(1, window.innerWidth);
      const h = Math.max(1, window.innerHeight);

      if (e.pointerId === this.aimPointerId) {
        const maxRadius = Math.max(33, Math.min(53, Math.min(w, h) * 0.1122));
        const deadzone = 3.5;
        const dx = e.clientX - this.aimTouchLastX;
        const dy = e.clientY - this.aimTouchLastY;
        const offX = e.clientX - this.aimTouchOriginX;
        const offY = e.clientY - this.aimTouchOriginY;
        const dist = Math.hypot(offX, offY);
        const prevOffX = this.aimTouchLastX - this.aimTouchOriginX;
        const prevOffY = this.aimTouchLastY - this.aimTouchOriginY;
        const prevDist = Math.hypot(prevOffX, prevOffY);

        this.aimTouchLastX = e.clientX;
        this.aimTouchLastY = e.clientY;
        this.aimTouchMaxDist = Math.max(this.aimTouchMaxDist, dist);

        const clampedR = Math.min(dist, maxRadius);
        const puckScale = dist > 0.001 ? clampedR / dist : 0;
        this.aimTouchCurrX = this.aimTouchOriginX + offX * puckScale;
        this.aimTouchCurrY = this.aimTouchOriginY + offY * puckScale;

        if (dist > deadzone) {
          const mag = Math.min(1, (dist - deadzone) / (maxRadius - deadzone));
          this.touchAimX = (offX / dist) * mag;
          this.touchAimY = -(offY / dist) * mag;

          // Instant outward flick boost so quick stick pushes jump grid cells immediately,
          // while returning the thumb toward center never yanks the reticle backward.
          const radialDelta = (dx * offX + dy * offY) / dist;
          if (radialDelta > 0 && prevDist < maxRadius) {
            const m = this.gridMetrics;
            const flickCellsX = Math.max(4.5, m.maxCol * 0.42);
            const flickCellsY = Math.max(4.5, m.maxRow * 0.42);
            const invRange = 1 / (maxRadius - deadzone);
            this.moveAimByCells(dx * invRange * flickCellsX, dy * invRange * flickCellsY);
          }
        } else {
          this.touchAimX = 0;
          this.touchAimY = 0;
        }
        return;
      }

      if (e.pointerId === this.movePointerId) {
        this.moveTouchRawX = e.clientX;
        this.moveTouchRawY = e.clientY;
        const sdx = e.clientX - this.moveTouchOriginX;
        const sdy = e.clientY - this.moveTouchOriginY;
        const sdist = Math.hypot(sdx, sdy);
        this.moveTouchMaxDist = Math.max(this.moveTouchMaxDist, sdist);
        // Quick swipe-to-dodge on the lower-left move pad triggers directional dash immediately
        if (!this.moveTouchSwiped) {
          const dtSwipe = this.elapsed - this.moveTouchStartTime;
          if (sdist >= 48 && dtSwipe <= 0.22) {
            this.moveTouchSwiped = true;
            this.triggerDash(sdx / sdist, -sdy / sdist);
          }
        }
        this.updateLowerLeftMoveStick();
        return;
      }

      if (e.pointerId === this.firePointerId) {
        const sdx = e.clientX - this.fireTouchOriginX;
        const sdy = e.clientY - this.fireTouchOriginY;
        const sdist = Math.hypot(sdx, sdy);
        this.fireTouchMaxDist = Math.max(this.fireTouchMaxDist, sdist);
        // Quick swipe anywhere in the open viewport also triggers directional dash dodge,
        // except deliberate leftward horizontal swipes on mobile which toggle fullscreen.
        if (!this.fireTouchSwiped) {
          const dtSwipe = this.elapsed - this.fireTouchStartTime;
          const isMobileSwipeLeftToggle =
            this.mobileFullscreen.isSwipeLeftToggleEnabled() &&
            sdx < 0 &&
            Math.abs(sdx) >= Math.abs(sdy) * 1.45;
          if (!isMobileSwipeLeftToggle && sdist >= 58 && dtSwipe <= 0.2) {
            this.fireTouchSwiped = true;
            this.triggerDash(sdx / sdist, -sdy / sdist);
          }
        }
        if (!this.activeMobileControls.tapOutsidePadsTriggersEmp) {
          // Offset Touch-Drag Aiming: position reticle ~95px above the thumb so finger never blocks view
          this.setRawAimFromClient(e.clientX, e.clientY, 95);
        }
        return;
      }

      this.setRawAimFromClient(e.clientX, e.clientY, 95);
      return;
    }

    if (e.pointerType === 'mouse' && this.isTouchDevice) {
      this.isTouchDevice = false;
      this.hud.setTouchMode(false);
    }

    this.setRawAimFromClient(e.clientX, e.clientY);
  };

  private onPointerDown = (e: PointerEvent): void => {
    this.audio.unlock();
    if (this.screen !== 'playing') return;

    if (e.pointerType === 'touch') {
      this.isTouchDevice = true;
      this.hud.setTouchMode(true);
      try {
        this.canvas.setPointerCapture(e.pointerId);
      } catch {
        // Synthetic pointer events in automated tests may not support capture
      }

      const w = Math.max(1, window.innerWidth);
      const h = Math.max(1, window.innerHeight);
      const useExactPadHitTest =
        this.activeMobileControls.tapLowerLeftPadTriggersParry ||
        this.activeMobileControls.tapOutsidePadsTriggersEmp;
      const inLowerLeft = useExactPadHitTest
        ? this.isPointOnThumbPad('touch-move-pad', e.clientX, e.clientY, 24)
        : e.clientX < w * 0.5 && e.clientY >= h * 0.5;
      const inUpperRight = useExactPadHitTest
        ? this.isPointOnThumbPad('touch-aim-pad', e.clientX, e.clientY, 24)
        : e.clientX >= w * 0.5 && e.clientY < h * 0.5;

      if (inUpperRight && this.aimPointerId === null) {
        this.aimPointerId = e.pointerId;
        this.aimTouchOriginX = e.clientX;
        this.aimTouchOriginY = e.clientY;
        this.aimTouchLastX = e.clientX;
        this.aimTouchLastY = e.clientY;
        this.aimTouchCurrX = e.clientX;
        this.aimTouchCurrY = e.clientY;
        this.aimTouchStartTime = this.elapsed;
        this.aimTouchMaxDist = 0;
        this.touchAimX = 0;
        this.touchAimY = 0;
        // Fire immediately on touch-down; continuous rapid-fire persists in step() while held
        if (this.fireCooldown <= 0 && this.hitStopTimer <= 0) {
          this.firePlayerLaser();
        }
        return;
      }

      if (inLowerLeft && this.movePointerId === null) {
        this.movePointerId = e.pointerId;
        this.moveTouchOriginX = e.clientX;
        this.moveTouchOriginY = e.clientY;
        this.moveTouchRawX = e.clientX;
        this.moveTouchRawY = e.clientY;
        this.moveTouchCurrX = e.clientX;
        this.moveTouchCurrY = e.clientY;
        this.moveTouchStartTime = this.elapsed;
        this.moveTouchMaxDist = 0;
        this.moveTouchSwiped = false;
        this.touchMoveX = 0;
        this.touchMoveY = 0;
        return;
      }

      if (this.firePointerId === null) {
        this.firePointerId = e.pointerId;
        this.fireTouchOriginX = e.clientX;
        this.fireTouchOriginY = e.clientY;
        this.fireTouchStartTime = this.elapsed;
        this.fireTouchMaxDist = 0;
        this.fireTouchSwiped = false;
        if (!this.activeMobileControls.tapOutsidePadsTriggersEmp) {
          this.setRawAimFromClient(e.clientX, e.clientY, 95);
          this.pointerFiring = true;
        }
      }
      return;
    }

    if (e.pointerType === 'mouse' && this.isTouchDevice) {
      this.isTouchDevice = false;
      this.hud.setTouchMode(false);
    }

    this.setRawAimFromClient(e.clientX, e.clientY);

    if (e.button === 2) {
      this.pointerShield = true;
      this.shieldJustPressed = true;
    } else if (e.button === 0) {
      this.pointerFiring = true;
    }
  };

  private onPointerUp = (e: PointerEvent): void => {
    if (e.pointerId === this.aimPointerId) {
      this.aimPointerId = null;
      this.touchAimX = 0;
      this.touchAimY = 0;
      return;
    }
    if (e.pointerId === this.movePointerId) {
      const endDist = Math.hypot(
        e.clientX - this.moveTouchOriginX,
        e.clientY - this.moveTouchOriginY
      );
      const maxDist = Math.max(this.moveTouchMaxDist, endDist);
      const duration = this.elapsed - this.moveTouchStartTime;
      const wasTap = !this.moveTouchSwiped && maxDist <= 18 && duration <= 0.35;
      this.movePointerId = null;
      this.touchMoveX = 0;
      this.touchMoveY = 0;
      this.moveTouchMaxDist = 0;
      this.moveTouchSwiped = false;
      if (wasTap && this.activeMobileControls.tapLowerLeftPadTriggersParry && this.screen === 'playing') {
        this.triggerTapParry();
      }
      return;
    }
    if (e.pointerId === this.firePointerId) {
      const endDist = Math.hypot(
        e.clientX - this.fireTouchOriginX,
        e.clientY - this.fireTouchOriginY
      );
      const maxDist = Math.max(this.fireTouchMaxDist, endDist);
      const duration = this.elapsed - this.fireTouchStartTime;
      const wasTap = !this.fireTouchSwiped && maxDist <= 22 && duration <= 0.35;
      this.firePointerId = null;
      this.fireTouchMaxDist = 0;
      this.fireTouchSwiped = false;
      this.pointerFiring = false;
      if (wasTap && this.activeMobileControls.tapOutsidePadsTriggersEmp && this.screen === 'playing') {
        this.triggerEmp();
      }
      return;
    }

    if (e.button === 2) {
      this.pointerShield = false;
    } else if (e.button === 0) {
      this.pointerFiring = false;
    }
  };

  private onPointerCancel = (e: PointerEvent): void => {
    if (e.pointerId === this.aimPointerId) {
      this.aimPointerId = null;
      this.touchAimX = 0;
      this.touchAimY = 0;
      return;
    }
    if (e.pointerId === this.movePointerId) {
      this.movePointerId = null;
      this.touchMoveX = 0;
      this.touchMoveY = 0;
      this.moveTouchMaxDist = 0;
      this.moveTouchSwiped = false;
      return;
    }
    if (e.pointerId === this.firePointerId) {
      this.firePointerId = null;
      this.fireTouchMaxDist = 0;
      this.fireTouchSwiped = false;
      this.pointerFiring = false;
      return;
    }
    if (e.button === 2) {
      this.pointerShield = false;
    } else if (e.button === 0) {
      this.pointerFiring = false;
    }
  };

  private onWindowBlur = (): void => {
    this.resetInputPointers();
  };

  private onDeviceOrientation = (e: DeviceOrientationEvent): void => {
    if (!this.tiltEnabled || this.screen !== 'playing') return;
    const rawGamma = e.gamma ?? 0;
    const rawBeta = e.beta ?? 0;
    const screenAngle =
      typeof window !== 'undefined'
        ? (window.screen?.orientation?.angle ??
            (window as unknown as { orientation?: number }).orientation ??
            0)
        : 0;
    const isLandscape =
      window.innerWidth > window.innerHeight ||
      screenAngle === 90 ||
      screenAngle === 270 ||
      screenAngle === -90;
    const orientationKey = `${isLandscape ? 'L' : 'P'}:${screenAngle}`;
    if (orientationKey !== this.tiltLastOrientationKey) {
      this.tiltLastOrientationKey = orientationKey;
      this.tiltBaselinePitch = null;
    }

    // Lateral axis (left/right):
    // Portrait (0°): gamma < 0 tilts left, gamma > 0 tilts right (inverted at 180°)
    // Landscape primary (90°): beta < 0 tilts left, beta > 0 tilts right
    // Landscape secondary (270° / -90°): invert beta so left tilt stays negative
    let lateral = screenAngle === 180 ? -rawGamma : rawGamma;
    if (isLandscape) {
      lateral = screenAngle === 270 || screenAngle === -90 ? -rawBeta : rawBeta;
    }

    const deadX = 4;
    const normX =
      this.activeMobileControls.tiltLeftRightMovesPlayer && Math.abs(lateral) > deadX
        ? THREE.MathUtils.clamp((lateral - Math.sign(lateral) * deadX) / 20, -1, 1)
        : 0;
    this.tiltMoveX = normX;

    // Vertical axis (up/down) for mobile obstacle clearance (over high_gap / under low_gap / scanner):
    // Portrait (0°): +beta increases when tilting top of phone up, decreases when tilting down
    // Portrait (180°): -beta
    // Landscape primary (90°): -gamma increases when tilting top edge up, decreases when tilting down
    // Landscape secondary (270° / -90°): +gamma
    if (!this.activeMobileControls.tiltUpDownMovesPlayer) {
      this.tiltMoveY = 0;
      return;
    }

    let pitchDeg = screenAngle === 180 ? -rawBeta : rawBeta;
    if (isLandscape) {
      pitchDeg = screenAngle === 270 || screenAngle === -90 ? rawGamma : -rawGamma;
    }

    if (this.tiltBaselinePitch === null) {
      this.tiltBaselinePitch = pitchDeg;
      this.tiltMoveY = 0;
      return;
    }

    // Wrap angle difference cleanly to [-180, 180]
    let relPitch = pitchDeg - this.tiltBaselinePitch;
    if (relPitch > 180) relPitch -= 360;
    if (relPitch < -180) relPitch += 360;

    const deadY = this.activeMobileControls.tiltVerticalDeadzoneDeg ?? 3.5;
    const fullAngleY = Math.max(4, this.activeMobileControls.tiltVerticalFullAngleDeg ?? 15.0);
    if (Math.abs(relPitch) > deadY) {
      const linear = THREE.MathUtils.clamp((Math.abs(relPitch) - deadY) / fullAngleY, 0, 1);
      // Responsive slight power curve so moderate wrist tilts (~8-12°) travel swiftly over/under obstacles
      const curved = Math.pow(linear, 0.85);
      this.tiltMoveY = Math.sign(relPitch) * curved;
    } else {
      this.tiltMoveY = 0;
    }
  };

  async toggleTiltDodge(): Promise<void> {
    if (this.tiltEnabled) {
      this.tiltEnabled = false;
      this.tiltUserDisabled = true;
      this.tiltMoveX = 0;
      this.tiltMoveY = 0;
      this.tiltBaselinePitch = null;
      this.unbindTiltListener();
      this.hud.showBanner('TILT MOVE DISABLED', 'cyan', 1.2);
      this.hud.sync(this.buildStateSnapshot());
      return;
    }

    const DevOrient =
      typeof DeviceOrientationEvent !== 'undefined'
        ? (DeviceOrientationEvent as unknown as {
            requestPermission?: () => Promise<'granted' | 'denied'>;
          })
        : undefined;
    if (typeof DevOrient?.requestPermission === 'function') {
      try {
        const perm = await DevOrient.requestPermission();
        if (perm !== 'granted') {
          this.hud.showBanner('TILT PERMISSION DENIED', 'pink', 1.4);
          return;
        }
      } catch {
        this.hud.showBanner('TILT UNAVAILABLE', 'pink', 1.4);
        return;
      }
    }

    this.tiltUserDisabled = false;
    this.tiltEnabled = true;
    this.tiltBaselinePitch = null;
    this.bindTiltListener();
    this.hud.showBanner('TILT MOVE ACTIVE', 'cyan', 1.2);
    this.hud.sync(this.buildStateSnapshot());
  }

  toggleMute(): boolean {
    const muted = this.audio.toggleMute();
    this.hud.sync(this.buildStateSnapshot());
    return muted;
  }

  pause(): void {
    if (this.screen !== 'playing') return;
    this.screen = 'paused';
    this.resetInputPointers();
    setTouchGamepadControls(false);
    this.hud.updateTouchZones({
      visible: false,
      aimActive: false,
      aimX: 0,
      aimY: 0,
      moveActive: false,
      moveX: 0,
      moveY: 0,
    });
    this.audio.setCombatIntensity(0.2, false);
    this.hud.sync(this.buildStateSnapshot());
  }

  resume(): void {
    if (this.screen !== 'paused') return;
    this.screen = 'playing';
    this.tiltBaselinePitch = null;
    this.tiltMoveY = 0;
    this.syncTouchControls();
    this.hud.sync(this.buildStateSnapshot());
  }

  private syncTouchControls(): void {
    setTouchGamepadControls(this.screen === 'playing');
  }

  startNewRun(): void {
    const launchedFromSplash = this.screen === 'title';
    if (launchedFromSplash) {
      void this.mobileFullscreen.enter('splash-launch');
      this.autoEnableMobileTilt(true);
    }
    this.clearEntities();
    this.resetInputPointers();
    this.screen = 'playing';
    this.score = 0;
    this.hull = this.maxHull;
    this.shieldEnergy = this.maxShieldEnergy;
    this.multiplier = 1;
    this.maxMultiplierReached = 1;
    this.hitStreak = 0;
    this.kills = 0;
    this.parries = 0;
    this.shotsFired = 0;

    this.playerX = 0;
    this.playerY = 0;
    this.playerVx = 0;
    this.playerVy = 0;
    this.tiltBaselinePitch = null;
    this.tiltMoveX = 0;
    this.tiltMoveY = 0;
    this.rawAimNormX = 0;
    this.rawAimNormY = 0;
    this.snapAimToGrid();
    this.camYaw = 0;
    this.camPitch = 0;

    this.fireCooldown = 0;
    this.empCooldown = 0;
    this.dashCooldown = 0;
    this.dashTimer = 0;
    this.dashInvulnTimer = 0;
    this.dashFovBoost = 0;
    this.camera.fov = this.baseFov;
    this.camera.updateProjectionMatrix();
    this.shieldActive = false;
    this.parryWindowTimer = 0;
    this.hitStopTimer = 0;
    this.bucklerFlashTimer = 0;
    this.enemyShotCounter = 0;
    if (this.parryBucklerMesh) {
      this.parryBucklerMesh.visible = false;
    }
    this.laserGridTimer = 6.0;
    this.lastLaserPattern = null;

    this.level = 1;
    this.bossPendingForLevel = false;
    this.bossActive = false;
    this.wave = 1;
    this.currentSector = 1;
    this.warpFovBoost = 0;
    this.activeUpgrades.clear();
    this.draftActive = false;
    this.draftTimer = 0;
    this.pendingNextWave = null;
    this.wingTrailReady = false;
    this.hud.hideUpgradeDraft();
    this.switchToLevelPool(1);
    this.trench?.setSector(1, false);
    this.beginWave(1, true);
    this.syncTouchControls();
    this.hud.sync(this.buildStateSnapshot());
  }

  startLevel(targetLevel: number): void {
    const clamped = Math.max(1, Math.min(this.maxLevels, Math.floor(targetLevel)));
    if (this.screen !== 'playing') {
      this.startNewRun();
    }
    this.clearEntities();
    this.level = clamped;
    this.bossPendingForLevel = false;
    this.bossActive = false;
    this.waveDelayTimer = 0;
    this.playerX = 0;
    this.playerY = 0;
    this.playerVx = 0;
    this.playerVy = 0;
    this.tiltBaselinePitch = null;
    this.tiltMoveX = 0;
    this.tiltMoveY = 0;
    this.switchToLevelPool(clamped);
    const firstWaveOfLevel = (clamped - 1) * this.wavesPerLevel + 1;
    this.beginWave(firstWaveOfLevel, true);
    this.hud.sync(this.buildStateSnapshot());
  }

  /**
   * Switches the active character, projectile, and environment pools to the target level's
   * dedicated pool file (pools/pool_level<N>_<device>.js), parking previous level entities at y = -10000.
   */
  private switchToLevelPool(levelNum: number): void {
    const clamped = Math.max(1, Math.min(this.maxLevels, Math.floor(levelNum)));
    const nextPool = this.levelPools[clamped];
    const cfg = this.levelConfigs[clamped];
    if (cfg?.deviceTweaks) {
      this.activeTweaks = { ...cfg.deviceTweaks };
      this.camera.fov = this.activeTweaks.fov + this.dashFovBoost;
      this.camera.updateProjectionMatrix();
      this.bloomPass.strength = Math.min(this.activeTweaks.bloomStrength, 0.34);
      this.bloomPass.radius = Math.min(this.activeTweaks.bloomRadius, 0.32);
      this.bloomPass.threshold = Math.max(this.activeTweaks.bloomThreshold, 0.90);
      this.bloomPass.enabled = this.activeTweaks.bloomStrength > 0.01;
    }
    this.mobileFullscreen?.applyLevelConfig(cfg?.mobileFullscreen);
    this.applyMobileControlsConfig(cfg?.mobileControls);

    if (nextPool && nextPool !== this.pool) {
      // Park any remaining active objects in the outgoing level's pool at y = -10000 and shut off their SFX
      this.clearEntities();
      this.pool?.releaseAll();
      this.pool?.setLevelActive?.(false);
      this.pool = nextPool;
      this.pool.setSfxController?.(this.audio);
      this.pool.setLevelActive?.(true);
      if (typeof window !== 'undefined') {
        window.Pool0 = this.pool;
      }
      this.trench?.setEnvironmentPool(this.pool.environment, {
        activeSegmentCount: this.activeTweaks.activeSegmentCount,
        poolPerType: this.activeTweaks.segmentPoolPerType,
        speedScale: this.activeTweaks.trenchSpeedScale,
      });
      this.laserArraySystem?.setEnvironmentPool(
        this.pool.environment,
        this.activeTweaks.laserArrayPoolPerPattern
      );
    }

    this.applyLevelAtmosphere(clamped);
  }

  private releaseBolt(bolt: ActiveBolt): void {
    if (bolt.timingRingMesh) {
      this.pool.releaseTimingRingMesh(bolt.timingRingMesh);
      bolt.timingRingMesh = null;
    }
    if (bolt.pooledEnemy) {
      this.pool.releaseEnemy(bolt.pooledEnemy);
      bolt.pooledEnemy = null;
    } else if (bolt.poolKind !== 'deflectedTorpedo') {
      this.pool.releaseBoltMesh(bolt.poolKind, bolt.mesh as THREE.Object3D);
    }
    bolt.mesh = null as unknown as THREE.Object3D;
    this.freeBoltRecords.push(bolt);
  }

  private releaseParticle(p: ActiveParticle): void {
    this.pool.releaseParticleMesh(p.mesh);
    p.mesh = null as unknown as THREE.Mesh;
    this.freeParticleRecords.push(p);
  }

  private clearEntities(): void {
    if (this.pool) {
      for (const b of this.bolts) this.releaseBolt(b);
      this.bolts.length = 0;

      for (const sb of this.superBeams) this.pool.releaseSuperBeamMesh(sb.mesh);
      this.superBeams.length = 0;

      this.pool.releaseAllEnemies();

      for (const p of this.particles) this.releaseParticle(p);
      this.particles.length = 0;

      for (const hp of this.hexParticles) this.pool.releaseHexParticleMesh(hp.mesh);
      this.hexParticles.length = 0;

      for (const w of this.empWaves) this.pool.releaseEmpWaveMesh(w.mesh);
      this.empWaves.length = 0;
    }

    if (this.laserArraySystem) {
      for (const arr of this.laserArrays) this.laserArraySystem.release(arr);
    }
    this.laserArrays.length = 0;

    this.audio.stopAllPooledSfx();
    this.trench?.setEmpWaveVisual(-100, 0, this.elapsed);
    this.trails.clear();
    this.shatter?.clear();
    for (const cl of this.combatLightPool) {
      cl.active = false;
      cl.followBolt = null;
      cl.life = 0;
      cl.light.intensity = 0;
      cl.light.position.set(0, -10000, 0);
    }
    this.levelHologram.hide();
    this.hudDirty = true;
  }

  private initCombatLightPool(): void {
    // Avoid dynamic per-shot PointLights on mobile/AR where fragment shader light loops are costly
    const count = this.deviceType === 'mobile' || this.deviceType === 'ar' ? 0 : 6;
    for (let i = 0; i < count; i++) {
      const light = new THREE.PointLight(0x00f0ff, 0, 26, 1.7);
      light.position.set(0, -10000, 0);
      this.scene.add(light);
      this.combatLightPool.push({
        light,
        active: false,
        life: 0,
        maxLife: 0.35,
        baseIntensity: 0,
        followBolt: null,
      });
    }
  }

  private spawnCombatLight(
    pos: THREE.Vector3,
    colorHex: number,
    intensity: number,
    distance: number,
    duration: number,
    followBolt: ActiveBolt | null = null
  ): void {
    if (this.combatLightPool.length === 0) return;
    let slot = this.combatLightPool.find((c) => !c.active);
    if (!slot) {
      // Recycle the oldest/lowest-remaining pooled light
      slot = this.combatLightPool.reduce((a, b) => (a.life < b.life ? a : b));
    }
    slot.active = true;
    slot.life = duration;
    slot.maxLife = Math.max(0.05, duration);
    slot.baseIntensity = intensity;
    slot.followBolt = followBolt;
    slot.light.color.setHex(colorHex);
    slot.light.distance = distance;
    slot.light.intensity = intensity;
    slot.light.position.copy(pos);
  }

  private updateCombatLights(dt: number): void {
    for (const cl of this.combatLightPool) {
      if (!cl.active) continue;
      cl.life -= dt;
      if (cl.followBolt) {
        if (cl.followBolt.life <= 0) {
          cl.followBolt = null;
          cl.life = Math.min(cl.life, 0.08);
        } else {
          cl.light.position.copy(cl.followBolt.pos);
        }
      }
      if (cl.life <= 0) {
        cl.active = false;
        cl.followBolt = null;
        cl.light.intensity = 0;
        cl.light.position.set(0, -10000, 0);
        continue;
      }
      const frac = cl.life / cl.maxLife;
      cl.light.intensity = cl.baseIntensity * frac * frac;
    }
  }

  private applyLevelAtmosphere(levelNum: number): void {
    const cfg = this.levelConfigs[levelNum];
    this.trench?.setLevelTheme(levelNum, cfg?.atmosphere);
    if (this.scene.fog instanceof THREE.FogExp2) {
      if (cfg?.atmosphere) {
        this.scene.fog.color.setHex(cfg.atmosphere.fogColor);
        this.scene.fog.density = cfg.deviceTweaks.fogDensity;
      } else if (levelNum === 1) {
        this.scene.fog.color.setHex(0x090c22);
      } else if (levelNum === 2) {
        this.scene.fog.color.setHex(0x110a26);
      } else {
        this.scene.fog.color.setHex(0x18091c);
      }
    }
  }

  private beginWave(waveNum: number, forceLevelIntro = false): void {
    const prevLevel = this.level;
    const computedLevel = Math.min(
      this.maxLevels,
      Math.floor((waveNum - 1) / this.wavesPerLevel) + 1
    );
    const waveInLevel = ((waveNum - 1) % this.wavesPerLevel) + 1;
    const isNewLevel = forceLevelIntro || computedLevel !== prevLevel;

    if (computedLevel !== prevLevel) {
      this.switchToLevelPool(computedLevel);
    }

    this.level = computedLevel;
    this.wave = waveNum;
    this.waveQueue = [];
    this.bossActive = false;
    // Sector Boss spawns at the end of each level's 3rd wave (Waves 3, 6, 9)
    this.bossPendingForLevel = waveInLevel === this.wavesPerLevel;

    if (this.level === 1) {
      // Preserve Level 1's existing enemy pool & composition
      const droneCount = 3 + waveNum * 2;
      const torpedoCount = waveNum === 1 ? 2 : 2 + waveNum;
      const fighterCount = waveNum >= 3 ? waveNum - 1 : waveNum === 2 ? 1 : 0;
      const baseCount = droneCount + torpedoCount + fighterCount;
      const interceptorCount = waveNum === 1 ? 1 : Math.max(1, Math.round(baseCount * 0.18));

      for (let i = 0; i < droneCount; i++) this.waveQueue.push('sentinel');
      for (let i = 0; i < torpedoCount; i++) this.waveQueue.push('torpedo');
      for (let i = 0; i < fighterCount; i++) this.waveQueue.push('stealth');
      for (let i = 0; i < interceptorCount; i++) this.waveQueue.push('interceptor');
    } else if (this.level === 2) {
      // Level 2 (Waves 4-6): rail_striders and aegis_weavers from Level 2 pool
      const striderCount = 3 + waveInLevel;
      const weaverCount = 2 + waveInLevel;
      for (let i = 0; i < striderCount; i++) this.waveQueue.push('rail_striders');
      for (let i = 0; i < weaverCount; i++) this.waveQueue.push('aegis_weavers');
    } else {
      // Level 3 (Waves 7-9+): splitter_swarms and null_siphons from Level 3 pool
      const swarmCount = 3 + waveInLevel;
      const siphonCount = 2 + waveInLevel;
      for (let i = 0; i < swarmCount; i++) this.waveQueue.push('splitter_swarms');
      for (let i = 0; i < siphonCount; i++) this.waveQueue.push('null_siphons');
    }

    // Shuffle deterministically-ish while keeping first enemy early
    for (let i = this.waveQueue.length - 1; i > 1; i--) {
      const j = 1 + Math.floor(Math.random() * i);
      const tmp = this.waveQueue[i];
      this.waveQueue[i] = this.waveQueue[j];
      this.waveQueue[j] = tmp;
    }

    if (isNewLevel) {
      this.applyLevelAtmosphere(this.level);
      this.levelHologram.show(this.level, 5.0);
    }

    // Rotate through the 4 visual sectors as waves progress with a dramatic portal hyper-warp burst!
    const nextSector = (((waveNum - 1) % 4) + 1) as VisualSectorId;
    if (nextSector !== this.currentSector) {
      this.triggerSectorWarp(nextSector);
    } else {
      this.trench?.triggerWormholeSurge();
    }

    this.spawnTimer = isNewLevel ? 0.85 : 0.35;
    this.audio.play('wave_spawn', 0.72, 0.04, 25, 0, 1.0, this.trench?.getWormholeSfxOwnerId());
    this.audio.pulseWaveSync();
    this.hudDirty = true;
    this.hud.showBanner(
      `SECTOR 0${this.currentSector}: ${SECTOR_META[this.currentSector].name} // WAVE ${String(waveNum).padStart(2, '0')}`,
      isNewLevel ? 'cyan' : 'pink',
      2.2
    );
  }

  triggerSectorWarp(sector: VisualSectorId): void {
    this.currentSector = sector;
    this.warpFovBoost = 22.0;
    this.cameraShake = Math.max(this.cameraShake, 0.22);
    this.trench?.setSector(sector, true);
    this.audio.play('thruster_dash', 0.85, 0.04, 25, 0, 1.0, this.trench?.getWarpSfxOwnerId());
    this.audio.pulseWaveSync();
    this.hud.showBanner(`PORTAL WARP -> SECTOR 0${sector}: ${SECTOR_META[sector].name}`, 'cyan', 2.2);
  }

  private spawnEnemy(kind: EnemyKind): void {
    const id = this.nextEntityId++;
    const spawnX =
      kind === 'sector_boss'
        ? 0
        : kind === 'interceptor'
          ? (Math.random() < 0.5 ? -1 : 1) * (TRENCH_HALF_W - 2.3)
          : (Math.random() - 0.5) * 9.5;
    const spawnY =
      kind === 'sector_boss'
        ? 0.25
        : this.currentSector === 4 && Math.random() < 0.55
          ? -TRENCH_HALF_H - 3.6 // Sector 4: enemies swoop upward from the starry abyss underneath the broken bridge!
          : (Math.random() - 0.5) * 6.0;
    const spawnDist = WORMHOLE_DIST - 4;

    const enemy = this.pool.acquireEnemy(kind, id, this.wave, spawnX, spawnY, spawnDist);
    this.syncEnemyCurveTransform(enemy);
    enemy.prevTrailPos.copy(enemy.mesh.position);
  }

  spawnEnemyAt(kind: EnemyKind, dist = 18): void {
    if (this.screen !== 'playing' || !this.pool) return;
    if (kind === 'interceptor') {
      this.spawnInterceptor(dist);
      return;
    }
    const id = this.nextEntityId++;
    const spawnX = kind === 'sector_boss' ? 0 : (Math.random() - 0.5) * 4.0;
    const spawnY = kind === 'sector_boss' ? 0.25 : (Math.random() - 0.5) * 2.4;
    const enemy = this.pool.acquireEnemy(kind, id, this.wave, spawnX, spawnY, dist) as PooledEnemy;
    if (kind === 'sector_boss') {
      this.bossActive = true;
    }
    this.syncEnemyCurveTransform(enemy);
    enemy.prevTrailPos.copy(enemy.mesh.position);
  }

  spawnInterceptor(dist = 20): void {
    if (this.screen !== 'playing' || !this.pool) return;
    const id = this.nextEntityId++;
    const side = Math.random() < 0.5 ? -1 : 1;
    const spawnX = side * (TRENCH_HALF_W - 2.4);
    const spawnY = 0.5;
    const enemy = this.pool.acquireEnemy('interceptor', id, this.wave, spawnX, spawnY, dist) as PooledEnemy;
    enemy.flankSide = side;
    enemy.flankTargetDist = Math.min(20, Math.max(12, dist));
    if (dist <= Math.abs(this.engagementZ)) {
      enemy.maneuverPhase = 'flank_sweep';
      enemy.fireTimer = 0.35;
    }
    this.syncEnemyCurveTransform(enemy);
    enemy.prevTrailPos.copy(enemy.mesh.position);
  }

  private syncEnemyCurveTransform(enemy: PooledEnemy): void {
    const f = this.trench.getViewFrameAtDist(enemy.dist, this.scratchFrame);
    enemy.mesh.position
      .copy(f.pos)
      .addScaledVector(f.right, enemy.localX)
      .addScaledVector(f.up, enemy.localY);

    this.trench.curve.frameToQuaternion(f.right, f.up, f.forward, this.scratchQuat);
    this.scratchEuler.set(0, enemy.yawRad, enemy.rollRad, 'YXZ');
    this.scratchLocalQuat.setFromEuler(this.scratchEuler);
    enemy.mesh.quaternion.copy(this.scratchQuat).multiply(this.scratchLocalQuat);
  }

  private isEnemyInEngagementRange(enemy: PooledEnemy): boolean {
    return enemy.active && enemy.physicsEnabled && enemy.dist <= Math.abs(this.engagementZ);
  }

  private isEnemyStunned(enemy: PooledEnemy): boolean {
    return enemy.active && enemy.physicsEnabled && enemy.stunTimer > 0;
  }

  private isEnemyHittable(enemy: PooledEnemy): boolean {
    return this.isEnemyInEngagementRange(enemy) || this.isEnemyStunned(enemy);
  }

  private spawnLaserGrid(forcedPattern?: LaserGridPattern, spawnDist = 138): void {
    if (!this.laserArraySystem) return;
    const solidPatterns: LaserGridPattern[] = [
      'left_open',
      'right_open',
      'center_open',
      'high_gap',
      'low_gap',
    ];
    if (this.wave >= 2) {
      solidPatterns.push('sweep');
    }
    const crackedCorePatterns: LaserGridPattern[] = ['core_center', 'core_left', 'core_right'];
    const scannerPatterns: LaserGridPattern[] = ['scanner_horizontal', 'scanner_vertical'];

    let pattern = forcedPattern;
    if (!pattern) {
      const roll = Math.random();
      const pool =
        roll < 0.38 ? solidPatterns : roll < 0.7 ? crackedCorePatterns : scannerPatterns;
      const candidates = pool.filter((p) => p !== this.lastLaserPattern);
      const list = candidates.length > 0 ? candidates : pool;
      pattern = list[Math.floor(Math.random() * list.length)];
    }
    this.lastLaserPattern = pattern;

    const speed = 28 + this.wave * 2.0;
    const arr = this.laserArraySystem.acquire(pattern, spawnDist, speed);
    const f = this.trench.getViewFrameAtDist(spawnDist, this.scratchFrame);
    arr.group.position.copy(f.pos);
    this.trench.curve.frameToQuaternion(f.right, f.up, f.forward, arr.group.quaternion);
    this.laserArrays.push(arr);
  }

  triggerDash(explicitDx?: number, explicitDy?: number): boolean {
    if (this.screen !== 'playing' || this.dashCooldown > 0.01) return false;

    let dx = explicitDx ?? 0;
    let dy = explicitDy ?? 0;

    if (Math.hypot(dx, dy) < 0.05) {
      // Derive direction from current directional keys or touch/tilt stick
      if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) dx -= 1;
      if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) dx += 1;
      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) dy += 1;
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) dy -= 1;
      dx += this.touchMoveX + (this.tiltEnabled ? this.tiltMoveX : 0);
      dy += this.touchMoveY + (this.tiltEnabled ? this.tiltMoveY : 0);
    }

    if (Math.hypot(dx, dy) < 0.1) {
      // Fallback: dash toward nearest approaching laser array's open safe lane, or current velocity
      let nearestArr: ActiveLaserArray | null = null;
      let nearestDist = 72;
      for (const arr of this.laserArrays) {
        if (!arr.resolved && arr.dist > 0 && arr.dist < nearestDist) {
          nearestDist = arr.dist;
          nearestArr = arr;
        }
      }
      if (nearestArr) {
        dx = nearestArr.safeCenterX - this.playerX;
        dy = nearestArr.safeCenterY - this.playerY;
      } else if (Math.hypot(this.playerVx, this.playerVy) > 1.2) {
        dx = this.playerVx;
        dy = this.playerVy;
      } else {
        dx = this.aimNormX >= 0 ? 1 : -1;
        dy = 0;
      }
    }

    const len = Math.hypot(dx, dy) || 1;
    this.dashDirX = dx / len;
    this.dashDirY = dy / len;
    this.dashTimer = this.dashDuration;
    this.dashInvulnTimer = this.dashDuration + 0.08;
    this.dashCooldown = this.dashMaxCooldown;
    this.dashFovBoost = 7.5;
    this.cameraShake = Math.max(this.cameraShake, 0.12);

    this.audio.play('thruster_dash', 0.72, 0.05);
    this.hud.triggerDashFlash();
    this.triggerHaptic(16);
    return true;
  }

  triggerEmp(): void {
    if (this.screen !== 'playing' || this.empCooldown > 0.01) return;
    this.empCooldown = this.empMaxCooldown;
    this.hudDirty = true;
    this.cameraShake = Math.max(this.cameraShake, 0.28);
    this.hud.triggerEmpFlash();
    this.triggerHaptic([35, 25, 20]);
    this.hud.showBanner('EMP SHOCKWAVE DISCHARGED', 'cyan', 1.45);

    const mesh = this.pool.acquireEmpWaveMesh() as THREE.Group;
    const empSfxOwner = (mesh.userData?.poolState as { sfxOwnerId?: string } | undefined)?.sfxOwnerId;
    this.audio.play('emp_shockwave', 0.9, 0.03, 25, 0, 1.0, empSfxOwner);
    const f = this.trench.getViewFrameAtDist(1.5, this.scratchFrame);
    mesh.position.copy(f.pos);
    this.trench.curve.frameToQuaternion(f.right, f.up, f.forward, mesh.quaternion);
    mesh.scale.set(2.2, 1.8, 2.0);

    const maxLife = 1.48;
    const wave: ActiveEmpWave = {
      mesh,
      dist: 1.5,
      prevDist: 0,
      life: maxLife,
      maxLife,
      hitEnemyIds: new Set<number>(),
    };
    this.empWaves.push(wave);

    // Immediately illuminate the near tunnel and shatter point-blank projectiles around the player
    this.trench?.setEmpWaveVisual(wave.dist, 1.0, this.elapsed);
    this.applyEmpWavefrontHits(wave, 6.5);
  }

  private applyEmpWavefrontHits(wave: ActiveEmpWave, reachDist: number): void {
    // Shatter incoming enemy projectiles/orbs/laser rings in the wavefront's path
    for (let i = this.bolts.length - 1; i >= 0; i--) {
      const b = this.bolts[i];
      if (b.fromPlayer) continue;
      const bDist = Math.max(0, -b.pos.z);
      if (bDist <= reachDist && b.pos.z < 2.0) {
        this.spawnEmpShatter(b.pos, 9);
        this.releaseBolt(b);
        this.bolts.splice(i, 1);
      }
    }

    // Shatter torpedoes and stall enemy drones in mid-air with arcing cyan lightning
    const maxStunRange = 96;
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const enemy = this.enemies[i];
      if (!enemy.active || !enemy.physicsEnabled) continue;
      if (wave.hitEnemyIds.has(enemy.id)) continue;
      if (enemy.dist <= reachDist && enemy.dist >= -1.0 && enemy.dist <= maxStunRange) {
        wave.hitEnemyIds.add(enemy.id);
        if (enemy.kind === 'torpedo') {
          this.spawnEmpShatter(enemy.mesh.position, 14);
          this.registerHit(enemy.mesh.position, 150, false, 'EMP SHATTER');
          this.audio.play('explosion', 0.55, 0.1, 40);
          this.pool.releaseEnemy(enemy);
          this.kills++;
        } else {
          enemy.stunTimer = 4.2;
          enemy.cloaked = false;
          setEnemyOpacity(enemy, 1.0);
          enemy.stunRing.visible = true;
          this.spawnEmpShatter(enemy.mesh.position, 10);
          if (this.activeUpgrades.has('emp_chain')) {
            enemy.hp -= 2;
            const chained = this.enemies.find(
              (o) => o.active && o.id !== enemy.id && o.mesh.position.distanceTo(enemy.mesh.position) < 18
            );
            if (chained) {
              this.trails.emitSegment({
                from: enemy.mesh.position,
                to: chained.mesh.position,
                spacing: 0.55,
                coreColor: this.parryCoreColor,
                tailColor: this.parryTailColor,
                life: 0.35,
                size: 0.9,
                spread: 0.14,
                drift: 0.9,
                exhaustSpeed: 1.5,
                sparksPerSample: 1,
                intensity: 2.2,
              });
              chained.hp -= 1.5;
              chained.stunTimer = Math.max(chained.stunTimer, 3.0);
              chained.stunRing.visible = true;
            }
            if (enemy.hp <= 0) {
              this.registerHit(enemy.mesh.position, this.pool.getEnemyBasePoints(enemy.kind), true, 'EMP CHAIN!');
              this.pool.releaseEnemy(enemy);
              this.kills++;
            }
          }
        }
      }
    }
  }

  private spawnEmpShatter(pos: THREE.Vector3, count: number): void {
    const colors = [0x00f5ff, 0x88ffff, 0xffffff, 0x26e8ff];
    const scaledCount = Math.max(3, Math.round(count * this.activeTweaks.particleScale));
    for (let i = 0; i < scaledCount; i++) {
      const mesh = this.pool.acquireParticleMesh(colors[i % colors.length]);
      mesh.position.copy(pos);
      const speed = 10 + Math.random() * 18;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const maxLife = 0.28 + Math.random() * 0.28;
      const rec = this.acquireParticleRecord(mesh, maxLife);
      rec.vel.set(
        Math.sin(phi) * Math.cos(theta) * speed,
        Math.cos(phi) * speed,
        Math.sin(phi) * Math.sin(theta) * speed
      );
      this.particles.push(rec);
    }
  }

  private firePlayerLaser(): void {
    this.shotsFired++;
    const twinLinked = this.multiplier >= 4;
    const speedScale = 1 + Math.min(0.55, (this.multiplier - 1) * 0.075);
    // Responsive zero-lag rapid-fire cadence across Mobile, Desktop, VR, and AR
    this.fireCooldown = 0.095 / speedScale;
    this.recoilOffset = 0.14;
    this.camRecoilBump = Math.min(0.085, this.camRecoilBump + 0.032);
    this.muzzleFlashTimer = 0.045;

    // Fire alternating (or twin-linked at 4x+ Overclock) sculpted titanium railguns (zero allocations)
    const { muzzles, firedSide } = this.railguns.triggerFire(twinLinked, this.camera);
    const pitchBoost = 1.0 + Math.min(0.26, (this.multiplier - 1) * 0.036);
    this.audio.play('laser_fire', 0.48, 0.05, 48, firedSide * 0.25, pitchBoost);

    // Compute aim ray through reticle using pre-allocated scratch vectors (zero GC)
    this.scratchAimNdc.set(this.aimNormX, this.aimNormY);
    this.raycaster.setFromCamera(this.scratchAimNdc, this.camera);
    const ray = this.raycaster.ray;

    // Extend ray convergence and bolt lifetime when EMP-stunned enemies exist downrange
    let maxStunnedRange = 0;
    for (let i = 0; i < this.enemies.length; i++) {
      const enemy = this.enemies[i];
      if (!this.isEnemyStunned(enemy)) continue;
      const d = Math.max(enemy.dist, enemy.mesh.position.distanceTo(ray.origin));
      if (d > maxStunnedRange) {
        maxStunnedRange = d;
      }
    }

    const defaultRayDist = Math.max(Math.abs(this.engagementZ) + 4, maxStunnedRange);
    this.scratchTargetPoint.copy(ray.origin).addScaledVector(ray.direction, defaultRayDist);
    let bestDist = Infinity;
    let snappedStunnedEnemyId: number | null = null;
    for (let i = 0; i < this.enemies.length; i++) {
      const enemy = this.enemies[i];
      if (!this.isEnemyHittable(enemy)) continue;
      const stunned = this.isEnemyStunned(enemy);
      const maxProj = stunned ? WORMHOLE_DIST + 20 : Math.abs(this.engagementZ) + 8;
      this.scratchToEnemy.subVectors(enemy.mesh.position, ray.origin);
      const proj = this.scratchToEnemy.dot(ray.direction);
      if (proj < 2 || proj > maxProj) continue;
      this.scratchClosestOnRay.copy(ray.origin).addScaledVector(ray.direction, proj);
      const perp = this.scratchClosestOnRay.distanceTo(enemy.mesh.position);
      const snapRadius =
        stunned && proj > Math.abs(this.engagementZ) ? enemy.radius * 1.75 : enemy.radius * 1.35;
      if (perp <= snapRadius && proj < bestDist) {
        bestDist = proj;
        this.scratchTargetPoint.copy(enemy.mesh.position);
        snappedStunnedEnemyId = stunned && proj > Math.abs(this.engagementZ) ? enemy.id : null;
      }
    }

    let hasUnbreachedCore = false;
    for (let i = 0; i < this.laserArrays.length; i++) {
      const arr = this.laserArrays[i];
      if (arr.gateType !== 'cracked_core' || arr.breached || arr.dist <= 1.0 || arr.dist > 82) {
        continue;
      }
      hasUnbreachedCore = true;
      arr.group.updateMatrixWorld();
      this.scratchWorldCenter.set(arr.coreCenterX, arr.coreCenterY, 0.12);
      arr.group.localToWorld(this.scratchWorldCenter);
      this.scratchToEnemy.subVectors(this.scratchWorldCenter, ray.origin);
      const proj = this.scratchToEnemy.dot(ray.direction);
      if (proj < 2 || proj > 84) continue;
      this.scratchClosestOnRay.copy(ray.origin).addScaledVector(ray.direction, proj);
      const perp = this.scratchClosestOnRay.distanceTo(this.scratchWorldCenter);
      if (perp <= arr.coreHalfW * 1.25 && proj < bestDist) {
        bestDist = proj;
        this.scratchTargetPoint.copy(this.scratchWorldCenter);
        snappedStunnedEnemyId = null;
      }
    }

    const boltSpeed = 186;
    const baseLife = hasUnbreachedCore ? 0.52 : 0.35;
    const stunnedLife = maxStunnedRange > 0 ? (maxStunnedRange + 24) / boltSpeed : 0;
    const boltLife = Math.max(baseLife, stunnedLife);
    const hasPrismSplit = this.activeUpgrades.has('prism_split');
    const sparkCount = this.useDirectMobileRender ? 1 : 2;

    for (let mIdx = 0; mIdx < muzzles.length; mIdx++) {
      const muzzleWorld = muzzles[mIdx];
      this.scratchBaseDir.subVectors(this.scratchTargetPoint, muzzleWorld).normalize();

      // Lightweight pooled muzzle sparks (zero heap allocations)
      for (let s = 0; s < sparkCount; s++) {
        const sp = this.pool.acquireParticleMesh(s === 0 ? 0xffffff : 0x00f0ff);
        sp.position.copy(muzzleWorld);
        sp.scale.setScalar(0.55);
        const rec = this.acquireParticleRecord(sp, 0.11 + Math.random() * 0.05);
        const spd = 14 + Math.random() * 12;
        rec.vel.set(
          this.scratchBaseDir.x * spd + (Math.random() - 0.5) * 7,
          this.scratchBaseDir.y * spd + (Math.random() - 0.5) * 7,
          this.scratchBaseDir.z * spd + (Math.random() - 0.5) * 4
        );
        this.particles.push(rec);
      }

      const spreadCount = hasPrismSplit ? 3 : 1;
      for (let k = 0; k < spreadCount; k++) {
        const yawOff = hasPrismSplit ? (k - 1) * 0.075 : 0;
        this.scratchFireDir.copy(this.scratchBaseDir);
        if (yawOff !== 0) {
          this.scratchFireDir.applyAxisAngle(this.scratchUpAxis, yawOff).normalize();
        }
        const boltMesh = this.pool.acquireBoltMesh('playerBolt');
        boltMesh.position.copy(muzzleWorld);
        this.scratchLookTarget.copy(muzzleWorld).add(this.scratchFireDir);
        boltMesh.lookAt(this.scratchLookTarget);

        const boltObj = this.acquireBoltRecord(boltMesh, 'playerBolt');
        boltObj.pos.copy(muzzleWorld);
        boltObj.vel.copy(this.scratchFireDir).multiplyScalar(boltSpeed);
        boltObj.fromPlayer = true;
        boltObj.reflected = false;
        boltObj.damage = 1;
        boltObj.radius = 0.55;
        boltObj.life = boltLife;
        boltObj.targetEnemyId = yawOff === 0 ? snappedStunnedEnemyId : null;
        this.bolts.push(boltObj);

        if (yawOff === 0 && this.combatLightPool.length > 0 && (this.shotsFired % 2 === 0 || twinLinked)) {
          this.spawnCombatLight(muzzleWorld, 0x00f0ff, twinLinked ? 20 : 14, 22, boltLife, boltObj);
        }
      }

      // Seeker Micro-Bolts upgrade: every 3rd shot launches a homing micro-bolt toward nearest enemy
      if (this.activeUpgrades.has('seeker_micro') && this.shotsFired % 3 === 0) {
        const seekerTgt = this.findNearestEnemyInView();
        if (seekerTgt) {
          this.scratchFireDir.subVectors(seekerTgt.mesh.position, muzzleWorld).normalize();
          const sMesh = this.pool.acquireBoltMesh('parryBolt');
          sMesh.position.copy(muzzleWorld);
          sMesh.scale.setScalar(0.68);
          const sBolt = this.acquireBoltRecord(sMesh, 'parryBolt');
          sBolt.pos.copy(muzzleWorld);
          sBolt.vel.copy(this.scratchFireDir).multiplyScalar(135);
          sBolt.fromPlayer = true;
          sBolt.reflected = true;
          sBolt.damage = 2;
          sBolt.radius = 0.65;
          sBolt.life = 1.4;
          sBolt.targetEnemyId = seekerTgt.id;
          this.bolts.push(sBolt);
        }
      }
    }
  }

  private fireEnemyLaser(enemy: PooledEnemy): void {
    if (!enemy.active || enemy.inPool || !enemy.movementEnabled) return;
    this.scratchOffsetVec.set(0, 0, 0.9).applyQuaternion(enemy.mesh.quaternion);
    this.scratchStartPos.copy(enemy.mesh.position).add(this.scratchOffsetVec);
    this.scratchPlayerTarget.set(
      this.playerX + (Math.random() - 0.5) * 0.9,
      this.playerY + (Math.random() - 0.5) * 0.65,
      0
    );
    const initialDist = Math.max(8, this.scratchStartPos.distanceTo(this.scratchPlayerTarget));
    this.scratchFireDir.subVectors(this.scratchPlayerTarget, this.scratchStartPos).normalize();

    // Alternate parryable bright magenta plasma orbs and laser rings (~67% of shots)
    this.enemyShotCounter++;
    const mod = this.enemyShotCounter % 3;
    const parryable = mod !== 0;
    const attackKind: ParryableAttackKind | undefined = parryable
      ? mod === 1
        ? 'plasma_orb'
        : 'laser_ring'
      : undefined;

    const poolKind: BoltPoolKind = attackKind === 'laser_ring' ? 'enemyRing' : 'enemyBolt';
    const mesh = this.pool.acquireBoltMesh(poolKind);
    mesh.position.copy(this.scratchStartPos);
    if (attackKind === 'plasma_orb') {
      mesh.scale.setScalar(1.42);
    } else if (attackKind === 'laser_ring') {
      this.scratchLookTarget.copy(this.scratchStartPos).add(this.scratchFireDir);
      mesh.lookAt(this.scratchLookTarget);
    }

    const timingRingMesh = parryable ? this.pool.acquireTimingRingMesh() : null;
    if (timingRingMesh) {
      timingRingMesh.position.copy(this.scratchStartPos);
      timingRingMesh.quaternion.copy(this.camera.quaternion);
    }

    const baseSpeed = enemy.kind === 'stealth' ? 24 : 20 + Math.min(6, this.wave * 1.0);
    const speed = parryable ? baseSpeed * 0.88 : baseSpeed;
    const boltObj = this.acquireBoltRecord(mesh, poolKind);
    boltObj.pos.copy(this.scratchStartPos);
    boltObj.vel.copy(this.scratchFireDir).multiplyScalar(speed);
    boltObj.fromPlayer = false;
    boltObj.parryable = parryable;
    boltObj.attackKind = attackKind;
    boltObj.sourceEnemyId = enemy.id;
    boltObj.initialDist = initialDist;
    boltObj.timingRingMesh = timingRingMesh;
    boltObj.damage = parryable ? 18 : 14;
    boltObj.radius = attackKind === 'laser_ring' ? 0.92 : 0.78;
    boltObj.life = 4.5;
    this.bolts.push(boltObj);

    // Only play enemy firing SFX when enemy is active with sfxEnabled (shut off automatically when parked!)
    if (enemy.sfxEnabled !== false) {
      const panX = THREE.MathUtils.clamp((enemy.mesh.position.x - this.playerX) / TRENCH_HALF_W, -1, 1);
      this.audio.play('enemy_fire', 0.42, 0.08, 90, panX, 1.0, enemy.sfxOwnerId);
    }
  }

  private fireInterceptorBurstRound(
    enemy: PooledEnemy,
    muzzleWorld: THREE.Vector3,
    targetWorld: THREE.Vector3,
    parryable: boolean
  ): void {
    if (!enemy.active || enemy.inPool || !enemy.movementEnabled) return;
    const initialDist = Math.max(8, muzzleWorld.distanceTo(targetWorld));
    this.scratchFireDir.subVectors(targetWorld, muzzleWorld).normalize();

    const mesh = this.pool.acquireBoltMesh('enemyBolt');
    mesh.position.copy(muzzleWorld);
    mesh.scale.setScalar(parryable ? 1.38 : 1.08);

    const timingRingMesh = parryable ? this.pool.acquireTimingRingMesh() : null;
    if (timingRingMesh) {
      timingRingMesh.position.copy(muzzleWorld);
      timingRingMesh.quaternion.copy(this.camera.quaternion);
    }

    const baseSpeed = 26 + Math.min(6, this.wave * 1.1);
    const speed = parryable ? baseSpeed * 0.9 : baseSpeed;
    const boltObj = this.acquireBoltRecord(mesh, 'enemyBolt');
    boltObj.pos.copy(muzzleWorld);
    boltObj.vel.copy(this.scratchFireDir).multiplyScalar(speed);
    boltObj.fromPlayer = false;
    boltObj.parryable = parryable;
    boltObj.attackKind = parryable ? 'plasma_orb' : undefined;
    boltObj.sourceEnemyId = enemy.id;
    boltObj.initialDist = initialDist;
    boltObj.timingRingMesh = timingRingMesh;
    boltObj.damage = parryable ? 16 : 12;
    boltObj.radius = parryable ? 0.78 : 0.65;
    boltObj.life = 4.2;
    this.bolts.push(boltObj);

    if (enemy.sfxEnabled !== false) {
      const panX = THREE.MathUtils.clamp((enemy.mesh.position.x - this.playerX) / TRENCH_HALF_W, -1, 1);
      this.audio.play('enemy_fire', 0.46, 0.12, 45, panX, 1.0, enemy.sfxOwnerId);
    }
  }

  spawnParryableAttack(kind: ParryableAttackKind = 'plasma_orb', dist = 16): void {
    if (this.screen !== 'playing' || !this.pool) return;
    let attacker = this.findNearestEnemyInView();
    if (!attacker) {
      const spawned = this.pool.acquireEnemy(
        'sentinel',
        this.nextEntityId++,
        this.wave,
        this.playerX,
        this.playerY + 0.4,
        Math.min(22, Math.max(14, dist + 4))
      ) as PooledEnemy;
      this.syncEnemyCurveTransform(spawned);
      spawned.prevTrailPos.copy(spawned.mesh.position);
      attacker = spawned;
    }

    this.scratchStartPos.set(this.playerX, this.playerY + 0.2, -Math.max(4, dist));
    this.scratchPlayerTarget.set(this.playerX, this.playerY, 0);
    const initialDist = Math.max(8, this.scratchStartPos.distanceTo(this.scratchPlayerTarget));
    this.scratchFireDir.subVectors(this.scratchPlayerTarget, this.scratchStartPos).normalize();

    const poolKind: BoltPoolKind = kind === 'laser_ring' ? 'enemyRing' : 'enemyBolt';
    const mesh = this.pool.acquireBoltMesh(poolKind);
    mesh.position.copy(this.scratchStartPos);
    if (kind === 'plasma_orb') {
      mesh.scale.setScalar(1.42);
    } else {
      this.scratchLookTarget.copy(this.scratchStartPos).add(this.scratchFireDir);
      mesh.lookAt(this.scratchLookTarget);
    }

    const timingRingMesh = this.pool.acquireTimingRingMesh();
    timingRingMesh.position.copy(this.scratchStartPos);
    timingRingMesh.quaternion.copy(this.camera.quaternion);

    const boltObj = this.acquireBoltRecord(mesh, poolKind);
    boltObj.pos.copy(this.scratchStartPos);
    boltObj.vel.copy(this.scratchFireDir).multiplyScalar(18);
    boltObj.fromPlayer = false;
    boltObj.parryable = true;
    boltObj.attackKind = kind;
    boltObj.sourceEnemyId = attacker.id;
    boltObj.initialDist = initialDist;
    boltObj.inParryWindow = dist <= 10.5;
    boltObj.timingRingMesh = timingRingMesh;
    boltObj.damage = 18;
    boltObj.radius = kind === 'laser_ring' ? 0.92 : 0.78;
    boltObj.life = 4.5;
    this.bolts.push(boltObj);
  }

  private pollGamepad(dt: number): { moveX: number; moveY: number; fire: boolean; shield: boolean; emp: boolean; dash: boolean } {
    const res = { moveX: 0, moveY: 0, fire: false, shield: false, emp: false, dash: false };
    const pads = navigator.getGamepads?.();
    if (!pads) return res;
    for (const pad of pads) {
      if (!pad) continue;
      if (Math.abs(pad.axes[0] || 0) > 0.14) res.moveX = pad.axes[0];
      if (Math.abs(pad.axes[1] || 0) > 0.14) res.moveY = -pad.axes[1];
      const rx = Math.abs(pad.axes[2] || 0) > 0.14 ? pad.axes[2] : 0;
      const ry = Math.abs(pad.axes[3] || 0) > 0.14 ? pad.axes[3] : 0;
      if (rx !== 0 || ry !== 0) {
        const gpMag = Math.min(1, Math.hypot(rx, ry));
        const gpCurve = (0.45 + 0.55 * gpMag) * this.aimSensitivity;
        this.setRawAimNorm(
          this.rawAimNormX + rx * gpCurve * 1.85 * dt,
          this.rawAimNormY - ry * gpCurve * 1.85 * dt
        );
      }
      // Classic arcade gamepad triggers: RT fires, LT parries, LB/RB/X triggers EMP, A dashes
      if (pad.buttons[7]?.pressed || (pad.buttons[7]?.value ?? 0) > 0.25 || pad.buttons[0]?.pressed) res.fire = true;
      if (pad.buttons[6]?.pressed || (pad.buttons[6]?.value ?? 0) > 0.25 || pad.buttons[1]?.pressed) res.shield = true;
      if (pad.buttons[2]?.pressed || pad.buttons[4]?.pressed || pad.buttons[5]?.pressed) res.emp = true;
      if (pad.buttons[3]?.pressed || pad.buttons[10]?.pressed) res.dash = true;
      if (this.draftActive) {
        if (pad.buttons[14]?.pressed) this.selectUpgradeCard(0);
        else if (pad.buttons[12]?.pressed || pad.buttons[0]?.pressed) this.selectUpgradeCard(1);
        else if (pad.buttons[15]?.pressed) this.selectUpgradeCard(2);
      }
      break;
    }
    return res;
  }

  private step(dt: number): void {
    this.elapsed += dt;
    this.hud.tickTimers(dt);

    if (this.screen === 'title') {
      // Live animated curved trench flyby on title screen
      const curveBank = THREE.MathUtils.clamp(-(this.trench?.getCurrentCurvature() ?? 0) * 18, -0.09, 0.09);
      this.camera.position.set(
        Math.sin(this.elapsed * 0.5) * 1.1,
        Math.cos(this.elapsed * 0.4) * 0.55,
        0
      );
      this.camera.rotation.set(
        Math.sin(this.elapsed * 0.35) * 0.035,
        Math.cos(this.elapsed * 0.25) * 0.055,
        curveBank + Math.sin(this.elapsed * 0.5) * -0.02,
        'YXZ'
      );
      this.updateCameraFrustum();
      this.trench?.update(dt, this.elapsed, 0.45, 0, this.cameraFrustum);
      this.glitchPass.uniforms.uTime.value = this.elapsed;
      this.glitchPass.uniforms.uIntensity.value = 0;
      this.audio.setCombatIntensity(0.25, false);
      return;
    }

    if (this.screen !== 'playing') {
      this.glitchPass.uniforms.uTime.value = this.elapsed;
      this.glitchPass.uniforms.uIntensity.value = 0;
      return;
    }

    // Slow-motion cruise during Between-Wave Holographic Upgrade Draft
    const rawDt = dt;
    if (this.draftActive) {
      this.draftTimer -= rawDt;
      this.hud.updateUpgradeDraftTimer(this.draftTimer / this.draftMaxDuration);
      if (this.draftTimer <= 0) {
        this.selectUpgradeCard(0);
      }
      dt = rawDt * 0.24;
    }

    // Aegis Auto-Repair passive hull & shield regen upgrade
    if (this.activeUpgrades.has('aegis_repair') && !this.draftActive) {
      this.hull = Math.min(this.maxHull, this.hull + rawDt * 2.8);
      this.shieldEnergy = Math.min(this.maxShieldEnergy, this.shieldEnergy + rawDt * 12.0);
    }

    const gp = this.pollGamepad(dt);
    if (gp.emp) this.triggerEmp();
    if (gp.dash) this.triggerDash();

    // Update lower-left move/dodge stick
    this.updateLowerLeftMoveStick();

    // Movement input (keyboard + gamepad + lower-left touch thruster zone + optional tilt)
    let ix = gp.moveX + this.touchMoveX + (this.tiltEnabled ? this.tiltMoveX : 0);
    let iy = gp.moveY + this.touchMoveY + (this.tiltEnabled ? this.tiltMoveY : 0);
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) ix -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) ix += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) iy += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) iy -= 1;

    const mobileVerticalTiltActive =
      this.deviceType === 'mobile' &&
      this.tiltEnabled &&
      this.activeMobileControls.tiltUpDownMovesPlayer;

    if (mobileVerticalTiltActive) {
      // Keep full independent vertical speed while also tilting left/right on mobile
      ix = THREE.MathUtils.clamp(ix, -1, 1);
      iy = THREE.MathUtils.clamp(iy, -1, 1);
    } else {
      const mag = Math.hypot(ix, iy);
      if (mag > 1) {
        ix /= mag;
        iy /= mag;
      }
    }

    this.dashCooldown = Math.max(0, this.dashCooldown - dt);
    this.dashInvulnTimer = Math.max(0, this.dashInvulnTimer - dt);

    if (this.dashTimer > 0) {
      this.dashTimer = Math.max(0, this.dashTimer - dt);
      const dashSpeed = 27.5;
      this.playerVx = this.dashDirX * dashSpeed;
      this.playerVy = this.dashDirY * dashSpeed;
    } else {
      const accel = 62;
      const damping = Math.exp(-8.5 * dt);
      this.playerVx = (this.playerVx + ix * accel * dt) * damping;

      if (mobileVerticalTiltActive) {
        const vMaxY = this.activeMobileControls.tiltVerticalMaxSpeed ?? 16.0;
        const responseRateY = this.activeMobileControls.tiltVerticalResponseRate ?? 12.0;
        // Frame-rate-independent exponential velocity convergence for fast, precise vertical dodging
        const targetVy = iy * vMaxY;
        this.playerVy += (targetVy - this.playerVy) * (1 - Math.exp(-responseRateY * dt));
      } else {
        this.playerVy = (this.playerVy + iy * accel * dt) * damping;
      }
    }

    // Smooth dynamic FOV kick during thruster dash & between-wave portal hyper-warp burst
    if (this.warpFovBoost > 0.05) {
      this.warpFovBoost *= Math.exp(-1.9 * dt);
    } else {
      this.warpFovBoost = 0;
    }
    if (this.dashFovBoost > 0.02) {
      this.dashFovBoost *= Math.exp(-9.5 * dt);
    } else {
      this.dashFovBoost = 0;
    }
    const targetFov = this.baseFov + this.dashFovBoost + this.warpFovBoost;
    if (Math.abs(this.camera.fov - targetFov) > 0.02) {
      this.camera.fov = targetFov;
      this.camera.updateProjectionMatrix();
    }

    this.playerX = Math.max(-TRENCH_HALF_W + 1.8, Math.min(TRENCH_HALF_W - 1.8, this.playerX + this.playerVx * dt));
    this.playerY = Math.max(-TRENCH_HALF_H + 1.4, Math.min(TRENCH_HALF_H - 1.4, this.playerY + this.playerVy * dt));

    // Fast continuous upper-right stick traversal across the snap grid
    if (this.touchAimX !== 0 || this.touchAimY !== 0) {
      const aimMag = Math.min(1, Math.hypot(this.touchAimX, this.touchAimY));
      const aimCurve = 0.45 + 0.55 * aimMag;
      const m = this.gridMetrics;
      const cellsPerSecX = Math.max(28, m.maxCol * 4.0);
      const cellsPerSecY = Math.max(28, m.maxRow * 4.0);
      this.moveAimByCells(
        this.touchAimX * aimCurve * cellsPerSecX * dt,
        -this.touchAimY * aimCurve * cellsPerSecY * dt
      );
    }

    // Keep snapped aim synced to current viewport/grid + gentle magnetic aim assist
    this.snapAimToGrid();
    this.applyMagneticAimAssist();

    // Update crisp in-world 3D targeting reticle on camera aim ray
    const retDist = 4.0;
    const halfH = Math.tan(THREE.MathUtils.degToRad(this.camera.fov * 0.5)) * retDist;
    const halfW = halfH * this.camera.aspect;
    this.reticle3DGroup.visible = this.screen === 'playing';
    this.reticle3DGroup.position.set(this.aimNormX * halfW, this.aimNormY * halfH, -retDist);
    this.reticle3DRing.rotation.z = this.elapsed * (this.lockedTargetId !== null ? 4.2 : 1.4);
    const retScale = this.lockedTargetId !== null ? 0.88 : 1.0;
    this.reticle3DGroup.scale.setScalar(retScale);
    if (this.reticle3DHitTimer > 0) {
      this.reticle3DHitTimer -= dt;
      this.reticle3DHitGroup.visible = this.reticle3DHitTimer > 0;
    }

    // Snappy camera aim follow toward snapped reticle
    const targetYaw = -this.aimNormX * 0.36;
    const targetPitch = this.aimNormY * 0.26;
    const aimLerp = 1 - Math.exp(-36 * dt);
    this.camYaw += (targetYaw - this.camYaw) * aimLerp;
    this.camPitch += (targetPitch - this.camPitch) * aimLerp;

    this.cameraShake = Math.max(0, this.cameraShake - dt * 1.45);
    this.camRecoilBump *= Math.exp(-24 * dt);
    const shakeX = (Math.random() - 0.5) * this.cameraShake * 0.4 + this.shakeDirX * this.cameraShake * 0.35;
    const shakeY = (Math.random() - 0.5) * this.cameraShake * 0.4 + this.shakeDirY * this.cameraShake * 0.35;
    this.shakeDirX *= Math.exp(-10 * dt);
    this.shakeDirY *= Math.exp(-10 * dt);

    this.camera.position.set(
      this.playerX + shakeX,
      this.playerY + Math.sin(this.elapsed * 2.1) * 0.08 + shakeY,
      this.camRecoilBump * 0.9
    );
    const curveBank = THREE.MathUtils.clamp(-(this.trench?.getCurrentCurvature() ?? 0) * 14, -0.075, 0.075);
    const dashRoll = this.dashTimer > 0 ? -this.dashDirX * 0.16 : 0;
    const bankRoll = -this.playerVx * 0.022 + curveBank + dashRoll;
    this.camera.rotation.set(this.camPitch + this.camRecoilBump * 0.18, this.camYaw, bankRoll, 'YXZ');
    // Update shared camera frustum once per frame (zero allocations) for FOV pooling across Environment, Characters, and Projectiles
    this.updateCameraFrustum();

    // Shield deploy & energy
    if (this.tapParryHoldTimer > 0) {
      this.tapParryHoldTimer = Math.max(0, this.tapParryHoldTimer - dt);
    }
    const wantsShield =
      this.pointerShield ||
      this.touchShieldHeld ||
      this.tapParryHoldTimer > 0 ||
      this.keys.has('Space') ||
      gp.shield;
    if (this.shieldJustPressed) {
      this.shieldJustPressed = false;
      this.parryWindowTimer = 0.28;
      if (this.shieldEnergy >= 5) {
        if (!this.shieldActive) {
          this.shieldActive = true;
          this.audio.play('shield_deploy', 0.62);
        }
      }
      this.tryTimedParry();
    }
    if (wantsShield && (this.shieldActive ? this.shieldEnergy > 1 : this.shieldEnergy >= 10)) {
      if (!this.shieldActive) {
        this.shieldActive = true;
        this.parryWindowTimer = 0.28;
        this.audio.play('shield_deploy', 0.62);
        this.tryTimedParry();
      }
      this.shieldEnergy = Math.max(0, this.shieldEnergy - dt * 20);
      if (this.shieldEnergy <= 0.5) {
        this.shieldActive = false;
      }
    } else if (!wantsShield) {
      this.shieldActive = false;
      this.shieldEnergy = Math.min(this.maxShieldEnergy, this.shieldEnergy + dt * 28);
    }
    this.parryWindowTimer = Math.max(0, this.parryWindowTimer - dt);

    // Firing pulse lasers (desktop LMB/F, gamepad RT, mobile aim pad, or smart auto-fire when locked onto target on mobile)
    this.fireCooldown = Math.max(0, this.fireCooldown - dt);
    const aimPadFiring = this.aimPointerId !== null;
    const smartAutoFire = this.isTouchDevice && this.lockedTargetId !== null;
    const wantsFire =
      this.pointerFiring || aimPadFiring || smartAutoFire || this.keys.has('KeyF') || gp.fire;

    // Micro hit-stop freeze on timed shield parry: pauses world simulation briefly for crisp impact feel
    if (this.hitStopTimer > 0) {
      this.hitStopTimer = Math.max(0, this.hitStopTimer - dt);
      this.updateViewModels(dt, wantsFire);
      this.updateSuperBeams(dt * 0.22);
      this.glitchShaderTimer = Math.max(0, this.glitchShaderTimer - dt);
      this.glitchPass.uniforms.uTime.value = this.elapsed;
      this.glitchPass.uniforms.uIntensity.value =
        this.glitchShaderTimer > 0 ? (this.glitchShaderTimer / 0.45) * 0.95 : 0;
      this.hud.updateReticleAndGrid(
        this.gridMetrics,
        this.gridCol,
        this.gridRow,
        this.snappedPxX,
        this.snappedPxY,
        wantsFire,
        this.shieldActive || this.bucklerFlashTimer > 0
      );
      this.hud.sync(this.buildStateSnapshot());
      return;
    }

    if (wantsFire && this.fireCooldown <= 0) {
      this.firePlayerLaser();
    }

    // EMP cooldown
    this.empCooldown = Math.max(0, this.empCooldown - dt);

    // Update viewmodels & 3D Level Hologram
    this.updateViewModels(dt, wantsFire);
    this.levelHologram.update(dt, this.elapsed);

    // Update trench, music-reactive beat analyzer & layered adaptive synthwave audio
    const intensity = Math.min(1, 0.22 + this.wave * 0.1 + (this.multiplier - 1) * 0.085);
    const lowHull = this.hull / Math.max(1, this.maxHull) < 0.25;
    this.audio.setCombatIntensity(intensity, true, this.bossActive, lowHull);
    this.beatPulse = this.audio.sampleBeatEnergy(
      this.wave,
      this.enemies.length,
      this.multiplier,
      this.elapsed
    );
    this.trench?.update(dt, this.elapsed, intensity, this.beatPulse, this.cameraFrustum);

    // Wave spawning
    this.updateWaveDirector(dt);

    // Update enemies, bolts, super beams, laser grids, EMP waves, particles, pooled dynamic combat lights
    this.updateEnemies(dt);
    this.updateBolts(dt);
    this.updateSuperBeams(dt);
    this.updateLaserGrids(dt);
    this.updateEmpWaves(dt);
    this.updateParticles(dt);
    this.shatter?.update(dt, this.trails, this.currentSector !== 4);
    this.updateCombatLights(dt);
    this.updateOverclockHullTrails();
    this.trails.update(dt);

    // Visor glitch shader decay
    this.glitchShaderTimer = Math.max(0, this.glitchShaderTimer - dt);
    this.glitchPass.uniforms.uTime.value = this.elapsed;
    this.glitchPass.uniforms.uIntensity.value =
      this.glitchShaderTimer > 0 ? (this.glitchShaderTimer / 0.45) * 0.95 : 0;

    this.hud.updateReticleAndGrid(
      this.gridMetrics,
      this.gridCol,
      this.gridRow,
      this.snappedPxX,
      this.snappedPxY,
      wantsFire,
      this.shieldActive || this.bucklerFlashTimer > 0
    );
    this.hud.updateTouchZones({
      visible: this.isTouchDevice || this.aimPointerId !== null || this.movePointerId !== null,
      aimActive: this.aimPointerId !== null,
      aimFiring: aimPadFiring,
      aimX: this.aimTouchCurrX,
      aimY: this.aimTouchCurrY,
      moveActive: this.movePointerId !== null,
      moveX: this.moveTouchCurrX,
      moveY: this.moveTouchCurrY,
    });
    // Throttle HUD DOM & snapshot sync (~16 Hz on mobile/AR, ~25 Hz on desktop/VR, immediate on dirty state)
    this.hudSyncAccum += dt;
    const hudInterval = this.useDirectMobileRender ? 0.065 : 0.04;
    if (this.hudDirty || this.hudSyncAccum >= hudInterval) {
      this.hudSyncAccum = 0;
      this.hudDirty = false;
      this.hud.sync(this.buildStateSnapshot());
    }
  }

  private updateViewModels(dt: number, wantsFire: boolean): void {
    this.recoilOffset = Math.max(0, this.recoilOffset - dt * 1.4);
    this.railguns.update(
      dt,
      this.elapsed,
      this.aimNormX,
      this.aimNormY,
      wantsFire,
      this.multiplier,
      this.beatPulse
    );
    this.cockpitHud.update(
      dt,
      this.elapsed,
      this.screen === 'playing',
      this.camera.aspect,
      this.hull / Math.max(1, this.maxHull),
      this.shieldEnergy / Math.max(1, this.maxShieldEnergy),
      this.shieldActive,
      this.parryFlashUniform
    );

    const targetLerp = this.shieldActive ? 1 : 0;
    this.shieldRaiseLerp += (targetLerp - this.shieldRaiseLerp) * (1 - Math.exp(-16 * dt));
    this.shieldGroup.position.set(
      THREE.MathUtils.lerp(-0.64, -0.22, this.shieldRaiseLerp),
      THREE.MathUtils.lerp(-0.46, -0.18, this.shieldRaiseLerp),
      THREE.MathUtils.lerp(-0.74, -0.82, this.shieldRaiseLerp)
    );
    this.shieldGroup.rotation.set(0, THREE.MathUtils.lerp(0.12, -0.18, this.shieldRaiseLerp), 0);

    this.parryFlashUniform = Math.max(0, this.parryFlashUniform - dt * 3.5);
    this.shieldBarrierMesh.visible = this.shieldRaiseLerp > 0.03;
    this.shieldBarrierMesh.scale.setScalar(0.05 + this.shieldRaiseLerp * 0.95);
    this.shieldBarrierMesh.rotation.z = this.elapsed * 0.45;
    this.shieldBarrierMat.uniforms.uTime.value = this.elapsed;
    this.shieldBarrierMat.uniforms.uOpacity.value = this.shieldRaiseLerp;
    this.shieldBarrierMat.uniforms.uParryFlash.value =
      this.parryFlashUniform + (this.parryWindowTimer > 0 ? 0.35 : 0);

    // FOV-spanning hexagonal cyan energy buckler flash on timed parry
    if (this.bucklerFlashTimer > 0) {
      this.bucklerFlashTimer = Math.max(0, this.bucklerFlashTimer - dt);
      const progress = 1 - this.bucklerFlashTimer / this.bucklerFlashDuration;
      const easeOut = 1 - Math.pow(1 - progress, 3);
      const fade =
        progress < 0.18
          ? THREE.MathUtils.lerp(0.75, 1.0, progress / 0.18)
          : Math.max(0, 1 - (progress - 0.18) / 0.82);
      const aspectBoost = Math.max(1.0, Math.min(1.45, this.camera.aspect * 0.72));
      const scale = (0.72 + easeOut * 0.58) * aspectBoost;
      this.parryBucklerMesh.visible = true;
      this.parryBucklerMesh.scale.set(scale, scale * 0.92, 1);
      this.parryBucklerMesh.rotation.z = progress * 0.14;
      this.parryBucklerMat.uniforms.uTime.value = this.elapsed;
      this.parryBucklerMat.uniforms.uProgress.value = progress;
      this.parryBucklerMat.uniforms.uIntensity.value = fade;
    } else if (this.parryBucklerMesh.visible) {
      this.parryBucklerMesh.visible = false;
      this.parryBucklerMat.uniforms.uIntensity.value = 0;
    }
  }

  private updateWaveDirector(dt: number): void {
    if (this.waveQueue.length > 0) {
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        const nextKind = this.waveQueue.shift()!;
        this.spawnEnemy(nextKind);
        this.spawnTimer = Math.max(0.55, 1.45 - this.wave * 0.09);
      }
    } else if (this.enemies.length === 0) {
      if (this.bossPendingForLevel) {
        // Spawn Sector Boss at the end of every 3rd wave (end of Level 1, 2, and 3)
        this.bossPendingForLevel = false;
        this.bossActive = true;
        this.spawnEnemy('sector_boss');
        this.trench?.triggerWormholeSurge();
        this.audio.play('wave_spawn', 0.9);
        this.hud.showBanner(`LEVEL ${this.level} // SECTOR BOSS INCOMING`, 'amber', 2.4);
      } else if (this.waveDelayTimer <= 0) {
        this.waveDelayTimer = 2.0;
        if (this.bossActive) {
          this.bossActive = false;
          const bossClearedMsg =
            this.level >= this.maxLevels
              ? 'SECTOR 03 BOSS DESTROYED // OVERDRIVE'
              : `LEVEL ${this.level} CLEARED // ADVANCING`;
          this.hud.showBanner(bossClearedMsg, 'cyan', 1.8);
        } else {
          this.hud.showBanner(`WAVE ${String(this.wave).padStart(2, '0')} CLEARED`, 'cyan', 1.6);
        }
      } else {
        this.waveDelayTimer -= dt;
        if (this.waveDelayTimer <= 0) {
          this.openUpgradeDraft(this.wave + 1);
        }
      }
    }

    // Industrial Laser Grids
    this.laserGridTimer -= dt;
    if (this.laserGridTimer <= 0) {
      this.spawnLaserGrid();
      this.laserGridTimer = Math.max(4.6, 8.8 - this.wave * 0.45);
    }
  }

  openUpgradeDraft(nextWave: number | null = null): void {
    if (this.draftActive || this.screen !== 'playing') return;
    this.pendingNextWave = nextWave;
    // Shuffle upgrade catalog and deal 3 sleek holographic cards
    const shuffled = [...this.upgradeCatalog].sort(() => Math.random() - 0.5);
    this.draftChoices = shuffled.slice(0, 3);
    this.draftActive = true;
    this.draftTimer = this.draftMaxDuration;
    this.hud.showUpgradeDraft(this.draftChoices, (idx) => this.selectUpgradeCard(idx));
    this.hud.updateUpgradeDraftTimer(1.0);
    this.audio.play('glitch_tier', 0.65);
  }

  selectUpgradeCard(index: number): void {
    if (!this.draftActive) return;
    const picked = this.draftChoices[index] ?? this.draftChoices[0];
    this.draftActive = false;
    this.hud.hideUpgradeDraft();
    if (picked) {
      this.activeUpgrades.add(picked.id);
      if (picked.id === 'aegis_repair') {
        this.hull = Math.min(this.maxHull, this.hull + 20);
      }
      this.audio.play('shield_parry', 0.85, 0.04);
      this.hud.showBanner(`AUGMENT INSTALLED // ${picked.name}`, 'cyan', 2.0);
    }
    const nextW = this.pendingNextWave;
    this.pendingNextWave = null;
    if (nextW !== null) {
      this.beginWave(nextW);
    }
  }

  private updateOverclockHullTrails(): void {
    if (this.multiplier < 2) {
      this.wingTrailReady = false;
      return;
    }
    this.camera.updateMatrixWorld();
    this.currWingLeft.set(-1.35, -0.58, -1.55).applyMatrix4(this.camera.matrixWorld);
    this.currWingRight.set(1.35, -0.58, -1.55).applyMatrix4(this.camera.matrixWorld);
    if (this.wingTrailReady) {
      const tierFrac = Math.min(1, (this.multiplier - 1) / 7);
      for (const [prev, curr] of [
        [this.prevWingLeft, this.currWingLeft],
        [this.prevWingRight, this.currWingRight],
      ]) {
        this.trails.emitSegment({
          from: prev,
          to: curr,
          spacing: 0.45,
          coreColor: this.parryCoreColor,
          tailColor: this.multiplier >= 4 ? this.enemyBoltCoreColor : this.parryTailColor,
          life: 0.22 + tierFrac * 0.16,
          size: 0.36 + tierFrac * 0.42,
          spread: 0.04,
          drift: 0.4,
          exhaustSpeed: 4.5,
          sparksPerSample: 1,
          intensity: 1.4 + tierFrac * 1.1,
        });
      }
    }
    this.prevWingLeft.copy(this.currWingLeft);
    this.prevWingRight.copy(this.currWingRight);
    this.wingTrailReady = true;
  }

  private emitTorpedoTrail(enemy: PooledEnemy): void {
    enemy.mesh.updateMatrixWorld();
    this.tempTailWorld.set(0, 0, -0.95);
    enemy.rig.bodyPivot.localToWorld(this.tempTailWorld);

    const isSurging = enemy.maneuverPhase === 'tilt_forward_surge';
    this.trails.emitSegment({
      from: enemy.prevTrailPos,
      to: this.tempTailWorld,
      spacing: 0.36,
      coreColor: this.torpedoCoreColor,
      tailColor: this.torpedoTailColor,
      life: isSurging ? 0.68 : 0.5,
      size: isSurging ? 1.18 : 0.92,
      spread: 0.14,
      drift: 1.65,
      exhaustSpeed: isSurging ? 7.5 : 3.8,
      sparksPerSample: 2,
      intensity: isSurging ? 2.15 : 1.75,
      swirlRadius: 0.34,
      swirlPhase: this.elapsed * 16.0 + enemy.phase,
    });
    enemy.prevTrailPos.copy(this.tempTailWorld);
  }

  private emitInterceptorTrail(enemy: PooledEnemy): void {
    enemy.mesh.updateMatrixWorld();
    this.tempTailWorld.set(0, 0.1, -1.25);
    enemy.rig.bodyPivot.localToWorld(this.tempTailWorld);

    const isTelegraphing = enemy.maneuverPhase === 'telegraph_lock';
    this.trails.emitSegment({
      from: enemy.prevTrailPos,
      to: this.tempTailWorld,
      spacing: 0.42,
      coreColor: this.torpedoCoreColor,
      tailColor: this.parryCoreColor,
      life: isTelegraphing ? 0.34 : 0.48,
      size: isTelegraphing ? 0.65 : 0.86,
      spread: 0.16,
      drift: 1.2,
      exhaustSpeed: isTelegraphing ? 2.5 : 5.6,
      sparksPerSample: 1,
      intensity: isTelegraphing ? 1.35 : 1.85,
      swirlRadius: 0.22,
      swirlPhase: this.elapsed * 14.0 + enemy.phase,
    });
    enemy.prevTrailPos.copy(this.tempTailWorld);
  }

  private updateEnemies(dt: number): void {
    const travelS = this.trench?.getTravelDistance() ?? 0;
    const ctx: EnemyUpdateContext = {
      elapsed: this.elapsed,
      wave: this.wave,
      playerX: this.playerX,
      playerY: this.playerY,
      shieldActive: this.shieldActive,
      engagementDist: Math.abs(this.engagementZ),
      wormholeDist: WORMHOLE_DIST,
      trenchHalfW: TRENCH_HALF_W,
      trenchHalfH: TRENCH_HALF_H,
      syncCurveTransform: (e) => this.syncEnemyCurveTransform(e),
      fireEnemyLaser: (e) => this.fireEnemyLaser(e),
      fireInterceptorBurstRound: (e, muzzleWorld, targetWorld, parryable) =>
        this.fireInterceptorBurstRound(e, muzzleWorld, targetWorld, parryable),
      getCurvatureAtDist: (dist) => this.trench.curve.evalDDX(travelS + dist),
      emitTorpedoTrail: (e) => this.emitTorpedoTrail(e),
      emitInterceptorTrail: (e) => this.emitInterceptorTrail(e),
    };

    // Iterate backwards so returning enemies to the pool is safe & allocation-free
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const enemy = this.enemies[i];
      if (!enemy.active || enemy.inPool || !enemy.movementEnabled) continue;

      const outcome = this.pool.updateEnemy(enemy, dt, ctx, this.cameraFrustum);
      if (outcome === 'out_of_fov') {
        if (enemy.sfxEnabled !== false) {
          const panX = THREE.MathUtils.clamp((enemy.mesh.position.x - this.playerX) / TRENCH_HALF_W, -1, 1);
          this.audio.playFlybyWhoosh(panX, enemy.sfxOwnerId);
        }
        // Returns enemy to CharacterPool: parks at y = -10000 and immediately shuts off movement & SFX
        this.pool.releaseEnemy(enemy);
      } else if (outcome === 'impact_shield') {
        this.deflectTorpedo(enemy);
      } else if (outcome === 'impact_player') {
        this.applyPlayerDamage(22, enemy.mesh.position);
        this.spawnEnemyShatter(enemy.mesh.position, enemy.kind);
        this.spawnExplosion(enemy.mesh.position, 0xff5400, 14);
        this.pool.releaseEnemy(enemy);
      }
    }
  }

  private deflectTorpedo(enemy: PooledEnemy): void {
    this.parries++;
    this.hudDirty = true;
    this.parryFlashUniform = 1.0;
    this.audio.play('shield_parry', 0.85);
    this.hud.triggerParryFlash();
    this.cameraShake = Math.max(this.cameraShake, 0.15);
    this.triggerHaptic([18, 26, 28]);

    const targetEnemy = this.findNearestEnemyInView(enemy.id);
    if (targetEnemy) {
      this.scratchFireDir.subVectors(targetEnemy.mesh.position, enemy.mesh.position).normalize();
    } else {
      this.scratchFireDir.copy(this.getReticleDirection());
    }

    // Detach torpedo from active enemy AI/physics; its mesh returns to the pool when the deflected bolt finishes
    this.pool.detachEnemyForDeflection(enemy);

    const boltObj = this.acquireBoltRecord(enemy.mesh, 'deflectedTorpedo');
    boltObj.pooledEnemy = enemy;
    boltObj.pos.copy(enemy.mesh.position);
    boltObj.vel.copy(this.scratchFireDir).multiplyScalar(115);
    boltObj.fromPlayer = true;
    boltObj.reflected = true;
    boltObj.isTorpedo = true;
    boltObj.damage = 4;
    boltObj.radius = 1.4;
    boltObj.life = 2.2;
    boltObj.targetEnemyId = targetEnemy ? targetEnemy.id : null;
    this.bolts.push(boltObj);

    this.registerHit(enemy.mesh.position, 300, true, 'TORPEDO PARRY!');
  }

  private isParryableInTimingWindow(bolt: ActiveBolt): boolean {
    if (bolt.fromPlayer || !bolt.parryable) return false;
    this.scratchPlayerPos.set(this.playerX, this.playerY, 0);
    const distToPlayer = bolt.pos.distanceTo(this.scratchPlayerPos);
    const lateralDist = Math.hypot(bolt.pos.x - this.playerX, bolt.pos.y - this.playerY);
    return distToPlayer <= 10.5 && bolt.pos.z < 1.0 && bolt.pos.z > -11.0 && lateralDist < 6.5;
  }

  tryTimedParry(): boolean {
    if (this.screen !== 'playing') return false;
    let parriedAny = false;
    for (let i = this.bolts.length - 1; i >= 0; i--) {
      const bolt = this.bolts[i];
      if (this.isParryableInTimingWindow(bolt)) {
        this.bolts.splice(i, 1);
        this.executeTimedParry(bolt);
        parriedAny = true;
      }
    }
    return parriedAny;
  }

  private executeTimedParry(bolt: ActiveBolt): void {
    // 1. Brief micro hit-stop for crisp impact feel
    this.hitStopTimer = 0.075;

    // 2. Flash hexagonal cyan energy buckler across the field of view + dynamic combat flash light
    this.bucklerFlashTimer = this.bucklerFlashDuration;
    this.parryFlashUniform = 1.0;
    this.spawnCombatLight(
      new THREE.Vector3(this.playerX, this.playerY, -2.5),
      0x00f8ff,
      36,
      34,
      0.42
    );
    this.hud.triggerParryFlash();
    this.cameraShake = Math.max(this.cameraShake, 0.24);
    this.audio.play('shield_parry', 0.95, 0.03, 15);
    this.audio.playParryGong();
    this.triggerHaptic([18, 28, 32]);

    // 3. Reflect a supercharged cyan beam back at the attacker for massive damage
    let attacker: PooledEnemy | null = null;
    if (bolt.sourceEnemyId !== null) {
      const found = this.enemies.find((e) => e.id === bolt.sourceEnemyId && e.active);
      if (found) attacker = found;
    }
    if (!attacker) {
      attacker = this.findNearestEnemyInView();
    }

    this.camera.updateMatrixWorld();
    const beamOrigin = new THREE.Vector3(-0.34, -0.24, -1.25).applyMatrix4(this.camera.matrixWorld);

    const beamTarget = attacker
      ? attacker.mesh.position.clone()
      : beamOrigin.clone().addScaledVector(this.getReticleDirection(), 38);

    const beamMesh = this.pool.acquireSuperBeamMesh();
    const beamLen = Math.max(1.5, beamOrigin.distanceTo(beamTarget));
    this.scratchMidpoint.copy(beamOrigin).add(beamTarget).multiplyScalar(0.5);
    beamMesh.position.copy(this.scratchMidpoint);
    beamMesh.lookAt(beamTarget);
    beamMesh.scale.set(1.05, 1.05, beamLen);

    this.superBeams.push({
      mesh: beamMesh,
      origin: beamOrigin,
      target: beamTarget,
      life: 0.36,
      maxLife: 0.36,
    });

    // Dense supercharged cyan energy trail along the reflected beam path
    this.trails.emitSegment({
      from: beamOrigin,
      to: beamTarget,
      spacing: 0.7,
      coreColor: this.parryCoreColor,
      tailColor: this.parryTailColor,
      life: 0.42,
      size: 1.18,
      spread: 0.22,
      drift: 1.8,
      exhaustSpeed: 3.2,
      sparksPerSample: 2,
      intensity: 2.35,
      swirlRadius: 0.28,
      swirlPhase: this.elapsed * 24.0,
    });

    // Apply massive counter-beam damage to the attacker
    if (attacker) {
      const superBeamDamage = 12;
      attacker.hp -= superBeamDamage;
      this.spawnExplosion(beamTarget, 0x00f5ff, 22);
      if (attacker.hp <= 0) {
        const killPts = this.pool.getEnemyBasePoints(attacker.kind) + 40;
        this.addScore(killPts * this.multiplier);
        this.spawnEnemyShatter(beamTarget, attacker.kind);
        this.audio.play('explosion', 0.78, 0.06, 25);
        this.pool.releaseEnemy(attacker);
        this.kills++;
      }
    } else {
      this.spawnExplosion(beamTarget, 0x00f5ff, 12);
    }

    // 4. Boost score multiplier and recharge shield energy
    this.parries++;
    this.shieldEnergy = Math.min(this.maxShieldEnergy, this.shieldEnergy + 30);
    this.hitStreak += 4;
    // Parry Nova Wave upgrade: emit radial cyan blast damaging & stunning nearby hostiles
    if (this.activeUpgrades.has('parry_nova')) {
      for (let i = this.enemies.length - 1; i >= 0; i--) {
        const e = this.enemies[i];
        if (!e.active || e.dist > 34) continue;
        e.hp -= 3;
        e.stunTimer = Math.max(e.stunTimer, 2.6);
        e.stunRing.visible = true;
        this.spawnEmpShatter(e.mesh.position, 8);
        if (e.hp <= 0) {
          this.addScore(this.pool.getEnemyBasePoints(e.kind) * this.multiplier);
          this.pool.releaseEnemy(e);
          this.kills++;
        }
      }
    }
    this.registerHit(bolt.pos, 350, true, 'PERFECT PARRY!');
    this.hud.showBanner(`SUPERCHARGED PARRY // ${this.multiplier}x MULTIPLIER!`, 'cyan', 1.45);

    this.releaseBolt(bolt);
  }

  private updateSuperBeams(dt: number): void {
    if (this.superBeams.length === 0) return;
    const alive: ActiveSuperBeam[] = [];
    for (const sb of this.superBeams) {
      sb.life -= dt;
      if (sb.life <= 0) {
        this.pool.releaseSuperBeamMesh(sb.mesh);
        continue;
      }
      const t = sb.life / sb.maxLife;
      const pulse = 0.85 + 0.3 * Math.sin(this.elapsed * 65);
      const width = Math.max(0.15, (0.3 + t * 1.05) * pulse);
      const len = Math.max(1.5, sb.origin.distanceTo(sb.target));
      sb.mesh.scale.set(width, width, len);
      const mats = sb.mesh.userData.materials as THREE.MeshBasicMaterial[] | undefined;
      if (mats) {
        mats[0].opacity = Math.min(1, t * 1.45);
        mats[1].opacity = Math.min(0.92, t * 1.15);
        mats[2].opacity = Math.min(0.45, t * 0.65);
      }
      alive.push(sb);
    }
    this.superBeams = alive;
  }

  private findNearestEnemyInView(excludeId = -1): PooledEnemy | null {
    let best: PooledEnemy | null = null;
    let bestDist = Infinity;
    const aimDir = this.getReticleDirection();
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (e.id === excludeId) continue;
      if (!this.isEnemyHittable(e)) continue;
      this.scratchToEnemy.subVectors(e.mesh.position, this.camera.position);
      const len = this.scratchToEnemy.length();
      const align = len > 1e-4 ? this.scratchToEnemy.dot(aimDir) / len : 0;
      const score = len * (1.6 - align);
      if (score < bestDist) {
        bestDist = score;
        best = e;
      }
    }
    return best;
  }

  private getReticleDirection(): THREE.Vector3 {
    this.scratchAimNdc.set(this.aimNormX, this.aimNormY);
    this.raycaster.setFromCamera(this.scratchAimNdc, this.camera);
    return this.scratchReticleDir.copy(this.raycaster.ray.direction).normalize();
  }

  private updateBolts(dt: number): void {
    let writeIdx = 0;
    const count = this.bolts.length;
    this.scratchPlayerPos.set(this.playerX, this.playerY, 0);

    for (let idx = 0; idx < count; idx++) {
      const bolt = this.bolts[idx];
      const poolState = bolt.mesh?.userData?.poolState as
        | { active?: boolean; movementEnabled?: boolean; vfxEnabled?: boolean }
        | undefined;
      if (poolState && (!poolState.active || !poolState.movementEnabled)) {
        this.releaseBolt(bolt);
        continue;
      }

      bolt.life -= dt;
      if (
        bolt.life <= 0 ||
        this.pool.isProjectileOutOfView(bolt.pos, this.boltBounds, this.cameraFrustum, bolt.radius)
      ) {
        if (bolt.fromPlayer && !bolt.reflected) {
          this.resetStreak();
        }
        this.releaseBolt(bolt);
        continue;
      }

      // Reflected torpedoes and EMP-locked long-range pulse lasers track their target through trench curves
      if (bolt.fromPlayer && bolt.targetEnemyId !== null) {
        let tgt: PooledEnemy | undefined;
        for (let eIdx = 0; eIdx < this.enemies.length; eIdx++) {
          if (this.enemies[eIdx].id === bolt.targetEnemyId) {
            tgt = this.enemies[eIdx];
            break;
          }
        }
        if (tgt && (bolt.reflected ? this.isEnemyHittable(tgt) : this.isEnemyStunned(tgt))) {
          const speed = bolt.reflected ? 120 : 175;
          const turnRate = bolt.reflected ? 8 : 16;
          this.scratchDesiredVel
            .subVectors(tgt.mesh.position, bolt.pos)
            .normalize()
            .multiplyScalar(speed);
          bolt.vel.lerp(this.scratchDesiredVel, Math.min(1, dt * turnRate));
        }
      }

      this.scratchPrevPos.copy(bolt.pos);
      bolt.pos.addScaledVector(bolt.vel, dt);
      bolt.mesh.position.copy(bolt.pos);

      const vfxEnabled = poolState ? poolState.vfxEnabled !== false : true;
      if (bolt.isTorpedo || (bolt.fromPlayer && bolt.targetEnemyId !== null)) {
        this.scratchLookTarget.copy(bolt.pos).add(bolt.vel);
        bolt.mesh.lookAt(this.scratchLookTarget);
      } else if (bolt.attackKind === 'laser_ring') {
        bolt.mesh.quaternion.copy(this.camera.quaternion);
        if (vfxEnabled) {
          bolt.mesh.rotateZ(this.elapsed * 6.5);
        }
      } else if (!bolt.fromPlayer && vfxEnabled) {
        // Animate 3D unstable enemy energy core & orthogonal spinning wireframe rings only when active VFX enabled
        const ud = bolt.mesh.userData as { coreMesh?: THREE.Mesh; wireRings?: THREE.Mesh[] };
        if (ud.coreMesh) {
          const pulse = 0.88 + 0.24 * Math.sin(this.elapsed * 22 + bolt.initialDist);
          ud.coreMesh.scale.setScalar(pulse);
          ud.coreMesh.rotation.x += dt * 4.5;
          ud.coreMesh.rotation.y += dt * 6.2;
        }
        if (ud.wireRings) {
          if (ud.wireRings[0]) {
            ud.wireRings[0].rotation.x += dt * 7.5;
            ud.wireRings[0].rotation.y += dt * 5.0;
          }
          if (ud.wireRings[1]) {
            ud.wireRings[1].rotation.y -= dt * 8.2;
            ud.wireRings[1].rotation.z += dt * 6.4;
          }
        }
      }

      if (vfxEnabled) {
        if (!bolt.fromPlayer) {
          // Vibrant hot-pink/magenta neon trail behind incoming 3D enemy energy cores
          this.trails.emitSegment({
            from: this.scratchPrevPos,
            to: bolt.pos,
            spacing: this.useDirectMobileRender ? 0.68 : 0.36,
            coreColor: this.enemyBoltCoreColor,
            tailColor: this.enemyBoltTailColor,
            life: 0.44,
            size: bolt.parryable ? 0.94 : 0.78,
            spread: 0.1,
            drift: 1.15,
            exhaustSpeed: 2.8,
            sparksPerSample: this.useDirectMobileRender ? 1 : 2,
            intensity: bolt.parryable ? 2.15 : 1.85,
            swirlRadius: bolt.attackKind === 'laser_ring' ? 0.42 : 0.18,
            swirlPhase: this.elapsed * 22.0,
          });
        } else if (bolt.reflected) {
          // Electric cyan neon trail behind parried torpedoes and reflected bolts
          this.trails.emitSegment({
            from: this.scratchPrevPos,
            to: bolt.pos,
            spacing: bolt.isTorpedo ? 0.55 : 0.85,
            coreColor: this.parryCoreColor,
            tailColor: this.parryTailColor,
            life: bolt.isTorpedo ? 0.52 : 0.32,
            size: bolt.isTorpedo ? 1.15 : 0.68,
            spread: bolt.isTorpedo ? 0.16 : 0.06,
            drift: bolt.isTorpedo ? 1.65 : 0.85,
            exhaustSpeed: bolt.isTorpedo ? 5.5 : 2.2,
            sparksPerSample: this.useDirectMobileRender ? 1 : 2,
            intensity: 2.1,
            swirlRadius: bolt.isTorpedo ? 0.3 : 0.1,
            swirlPhase: this.elapsed * 20.0,
          });
        } else {
          // Sleek tapered cyan plasma-lance motion trail (lighter spacing on mobile rapid-fire)
          this.trails.emitSegment({
            from: this.scratchPrevPos,
            to: bolt.pos,
            spacing: this.useDirectMobileRender ? 2.2 : 1.25,
            coreColor: this.parryCoreColor,
            tailColor: this.parryTailColor,
            life: 0.15,
            size: 0.44,
            spread: 0.03,
            drift: 0.35,
            exhaustSpeed: 1.1,
            sparksPerSample: this.useDirectMobileRender ? 0 : 1,
            intensity: 1.55,
            swirlRadius: 0.04,
            swirlPhase: this.elapsed * 18.0,
          });
        }
      }

      if (bolt.fromPlayer) {
        // Active enemies inside close engagement range, or stunned by EMP at any distance, can be hit or destroyed
        let hitEnemy: PooledEnemy | null = null;
        for (let eIdx = 0; eIdx < this.enemies.length; eIdx++) {
          const enemy = this.enemies[eIdx];
          if (!this.isEnemyHittable(enemy)) continue;
          const hitR = enemy.radius + bolt.radius;
          if (this.segmentSphereDistSq(this.scratchPrevPos, bolt.pos, enemy.mesh.position) <= hitR * hitR) {
            hitEnemy = enemy;
            break;
          }
        }

        if (hitEnemy) {
          hitEnemy.hp -= bolt.damage;
          this.spawnExplosion(
            bolt.pos,
            bolt.reflected ? 0x00f5ff : 0x00f0ff,
            hitEnemy.hp <= 0 ? 16 : 5
          );
          if (hitEnemy.hp <= 0) {
            const basePts = this.pool.getEnemyBasePoints(hitEnemy.kind);
            this.registerHit(hitEnemy.mesh.position, basePts, bolt.reflected);
            this.spawnEnemyShatter(hitEnemy.mesh.position, hitEnemy.kind);
            this.audio.play('explosion', 0.65, 0.08, 45);
            this.pool.releaseEnemy(hitEnemy);
            this.kills++;
          } else {
            this.registerHit(bolt.pos, 35, bolt.reflected);
          }
          this.releaseBolt(bolt);
          continue;
        }

        // Check pulse laser intersection with approaching unbreached Cracked Cyan-Core Gates
        let hitCoreGate: ActiveLaserArray | null = null;
        let hasUnbreachedCore = false;
        for (let aIdx = 0; aIdx < this.laserArrays.length; aIdx++) {
          const arr = this.laserArrays[aIdx];
          if (arr.gateType !== 'cracked_core' || arr.breached || arr.dist <= 0.2) continue;
          hasUnbreachedCore = true;

          this.scratchInvQuat.copy(arr.group.quaternion).invert();
          this.scratchLocalA
            .copy(this.scratchPrevPos)
            .sub(arr.group.position)
            .applyQuaternion(this.scratchInvQuat);
          this.scratchLocalB
            .copy(bolt.pos)
            .sub(arr.group.position)
            .applyQuaternion(this.scratchInvQuat);

          const za = this.scratchLocalA.z;
          const zb = this.scratchLocalB.z;
          const crossesPlane = (za >= -1.1 && zb <= 1.1) || (zb >= -1.1 && za <= 1.1);
          if (!crossesPlane) continue;

          const denom = zb - za;
          const t = Math.abs(denom) > 1e-4 ? THREE.MathUtils.clamp(-za / denom, 0, 1) : 0.5;
          const hitX = THREE.MathUtils.lerp(this.scratchLocalA.x, this.scratchLocalB.x, t);
          const hitY = THREE.MathUtils.lerp(this.scratchLocalA.y, this.scratchLocalB.y, t);

          if (
            Math.abs(hitX - arr.coreCenterX) <= arr.coreHalfW + bolt.radius &&
            Math.abs(hitY - arr.coreCenterY) <= arr.coreHalfH + bolt.radius
          ) {
            hitCoreGate = arr;
            break;
          }
        }

        if (hitCoreGate) {
          const outcome = this.laserArraySystem.damageCore(hitCoreGate, bolt.damage);
          this.spawnExplosion(bolt.pos, 0x00f5ff, outcome === 'breached' ? 12 : 5);
          if (outcome === 'breached') {
            hitCoreGate.group.updateMatrixWorld();
            this.scratchWorldCenter.set(hitCoreGate.coreCenterX, hitCoreGate.coreCenterY, 0.12);
            hitCoreGate.group.localToWorld(this.scratchWorldCenter);
            this.registerHit(this.scratchWorldCenter, 250, true, 'CORE BREACHED!');
            this.hud.showBanner('CYAN CORE BREACHED // LANE OPEN', 'cyan', 1.35);
            this.audio.play('shield_parry', 0.72, 0.08);
            this.cameraShake = Math.max(this.cameraShake, 0.14);
          } else if (outcome === 'damaged') {
            this.registerHit(bolt.pos, 45, bolt.reflected);
          }
          this.releaseBolt(bolt);
          continue;
        }

        // Dissipate player shots beyond close engagement range
        let maxStunnedRangeZ = this.engagementZ - 6;
        for (let eIdx = 0; eIdx < this.enemies.length; eIdx++) {
          const enemy = this.enemies[eIdx];
          if (this.isEnemyStunned(enemy)) {
            const enemyMinZ = Math.min(enemy.mesh.position.z, -enemy.dist) - 12;
            if (enemyMinZ < maxStunnedRangeZ) {
              maxStunnedRangeZ = enemyMinZ;
            }
          }
        }
        const coreRangeZ = hasUnbreachedCore ? -84 : this.engagementZ - 6;
        const maxRangeZ = Math.min(coreRangeZ, maxStunnedRangeZ);
        if (bolt.pos.z < maxRangeZ) {
          if (!bolt.reflected) {
            this.resetStreak();
          }
          this.releaseBolt(bolt);
          continue;
        }
      } else {
        // Enemy bolt heading toward player
        const distToPlayer = bolt.pos.distanceTo(this.scratchPlayerPos);

        // Update crisp contracting white timing ring on parryable plasma orbs and laser rings
        if (bolt.parryable && bolt.timingRingMesh) {
          const startDist = Math.max(15.0, bolt.initialDist);
          const contractProgress = THREE.MathUtils.clamp(
            (startDist - distToPlayer) / Math.max(2.0, startDist - 2.6),
            0,
            1
          );
          const baseRadius = bolt.attackKind === 'laser_ring' ? 0.82 : 0.56;
          const inWindow = this.isParryableInTimingWindow(bolt);
          bolt.inParryWindow = inWindow;

          const ringScale = THREE.MathUtils.lerp(baseRadius * 3.1, baseRadius * 1.12, contractProgress);
          const windowPulse = inWindow ? 1.0 + Math.sin(this.elapsed * 34) * 0.05 : 1.0;

          this.scratchTowardCam.copy(this.camera.position).sub(bolt.pos).normalize();
          bolt.timingRingMesh.position
            .copy(bolt.pos)
            .addScaledVector(this.scratchTowardCam, 0.35);
          bolt.timingRingMesh.quaternion.copy(this.camera.quaternion);
          bolt.timingRingMesh.scale.setScalar(ringScale * windowPulse);

          const ringMat = bolt.timingRingMesh.material as THREE.MeshBasicMaterial;
          ringMat.color.setHex(0xffffff);
          ringMat.opacity = inWindow ? 1.0 : THREE.MathUtils.lerp(0.62, 0.96, contractProgress);

          if (inWindow && this.parryWindowTimer > 0 && this.shieldActive) {
            this.executeTimedParry(bolt);
            continue;
          }
        }

        // Standard passive shield deflection capture zone in front of player
        if (
          this.shieldActive &&
          bolt.pos.z > -3.4 &&
          bolt.pos.z < 1.0 &&
          Math.hypot(bolt.pos.x - this.playerX, bolt.pos.y - this.playerY) < 2.7
        ) {
          if (bolt.parryable && this.parryWindowTimer > 0) {
            this.executeTimedParry(bolt);
            continue;
          }

          this.parries++;
          this.hudDirty = true;
          this.parryFlashUniform = 1.0;
          this.hud.triggerParryFlash();
          this.audio.play('shield_parry', 0.8, 0.05);

          const isPerfect = this.parryWindowTimer > 0;
          this.triggerHaptic(isPerfect ? [18, 28, 32] : 18);
          this.scratchFireDir.copy(this.getReticleDirection());
          this.scratchStartPos.copy(bolt.pos);
          const newMesh = this.pool.acquireBoltMesh('parryBolt');
          newMesh.position.copy(this.scratchStartPos);
          this.scratchLookTarget.copy(this.scratchStartPos).add(this.scratchFireDir);
          newMesh.lookAt(this.scratchLookTarget);
          this.releaseBolt(bolt);

          const reflectedBolt = this.acquireBoltRecord(newMesh, 'parryBolt');
          reflectedBolt.pos.copy(this.scratchStartPos);
          reflectedBolt.vel.copy(this.scratchFireDir).multiplyScalar(160);
          reflectedBolt.fromPlayer = true;
          reflectedBolt.reflected = true;
          reflectedBolt.damage = isPerfect ? 3 : 2;
          reflectedBolt.radius = 0.75;
          reflectedBolt.life = 1.5;
          this.bolts[writeIdx++] = reflectedBolt;

          this.registerHit(
            this.scratchStartPos,
            isPerfect ? 250 : 180,
            true,
            isPerfect ? 'PERFECT PARRY!' : 'PARRY!'
          );
          continue;
        }

        if (distToPlayer < 15.0 && bolt.pos.z < -1.0) {
          this.triggerDirectionalThreatFromPos(bolt.pos, 0.25);
        }

        if (bolt.pos.z >= -0.4) {
          if (distToPlayer < 1.55) {
            if (this.dashInvulnTimer > 0) {
              this.hud.triggerDashFlash();
              this.hitStreak += 2;
              this.registerHit(bolt.pos, 180, true, 'PHASE NEAR-MISS!');
            } else {
              this.applyPlayerDamage(bolt.damage, bolt.pos);
              this.scratchStartPos.set(bolt.pos.x, bolt.pos.y, -1.8);
              this.spawnExplosion(this.scratchStartPos, 0xff1e8a, 7);
            }
          } else if (distToPlayer < 3.45 && !bolt.nearMissed) {
            bolt.nearMissed = true;
            this.hitStreak += 2;
            this.scratchStartPos.set(bolt.pos.x, bolt.pos.y, -2.0);
            this.registerHit(this.scratchStartPos, 150, true, 'NEAR MISS!');
          }
          this.releaseBolt(bolt);
          continue;
        }
      }

      this.bolts[writeIdx++] = bolt;
    }

    this.bolts.length = writeIdx;
  }

  private updateLaserGrids(dt: number): void {
    if (!this.laserArraySystem) return;
    let writeIdx = 0;

    for (let i = 0; i < this.laserArrays.length; i++) {
      const arr = this.laserArrays[i];
      if (!arr.active || arr.inPool || !arr.movementEnabled) {
        this.laserArraySystem.release(arr);
        continue;
      }

      arr.dist -= arr.speed * dt;

      const f = this.trench.getViewFrameAtDist(arr.dist, this.scratchFrame);
      arr.group.position.copy(f.pos);
      this.trench.curve.frameToQuaternion(f.right, f.up, f.forward, arr.group.quaternion);

      if (!arr.humPlayed && arr.dist < 54 && arr.sfxEnabled !== false) {
        arr.humPlayed = true;
        // Tag hum SFX with the laser array's EnvironmentPool sfxOwnerId so parking shuts it off cleanly
        this.audio.play('laser_grid_hum', 0.55, 0.04, 25, 0, 1.0, arr.sfxOwnerId);
      }

      if (!arr.warned && arr.dist < 62) {
        arr.warned = true;
        if (arr.gateType === 'cracked_core' && !arr.breached) {
          this.hud.showBanner('CRACKED CORE GATE // SHOOT TO BREACH', 'cyan', 1.25);
        } else if (arr.gateType === 'scanner_sweep') {
          this.hud.showBanner('SCANNER BEAM // DASH OR SHIELD PARRY', 'amber', 1.25);
        }
      }

      // Sweeping Scanner Beam: rewards timed dash or shield parry in the close approach window
      if (arr.gateType === 'scanner_sweep' && !arr.resolved && arr.dist <= 2.6 && arr.dist >= -0.6) {
        if (this.dashTimer > 0 || this.dashInvulnTimer > 0) {
          arr.resolved = true;
          this.laserArraySystem.markScannerCountered(arr);
          this.shieldEnergy = Math.min(this.maxShieldEnergy, this.shieldEnergy + 20);
          this.hitStreak += 2;
          const pts = 300 * Math.min(8, 1 + Math.floor((this.hitStreak + 1) / 4));
          this.scratchStartPos.set(this.playerX, this.playerY, -2.5);
          this.registerHit(this.scratchStartPos, 300, true, 'SCANNER DASH!');
          this.hud.triggerDashFlash();
          this.audio.play('shield_parry', 0.78, 0.08);
          this.scratchStartPos.set(this.playerX, this.playerY, -2.0);
          this.spawnExplosion(this.scratchStartPos, 0x00f5ff, 12);
          this.hud.showBanner(`SCANNER DASH +${pts}`, 'cyan', 1.3);
        } else if (this.shieldActive) {
          arr.resolved = true;
          this.laserArraySystem.markScannerCountered(arr);
          this.parries++;
          this.parryFlashUniform = 1.0;
          this.shieldEnergy = Math.min(this.maxShieldEnergy, this.shieldEnergy + 25);
          const isPerfect = this.parryWindowTimer > 0;
          this.triggerHaptic(isPerfect ? [18, 28, 32] : 18);
          this.hitStreak += isPerfect ? 2 : 1;
          const basePts = isPerfect ? 400 : 280;
          const label = isPerfect ? 'PERFECT SCANNER PARRY!' : 'SCANNER PARRY!';
          const nextMult = Math.min(8, 1 + Math.floor((this.hitStreak + 1) / 4));
          this.scratchStartPos.set(this.playerX, this.playerY, -2.5);
          this.registerHit(this.scratchStartPos, basePts, true, label);
          this.hud.triggerParryFlash();
          this.audio.play('shield_parry', 0.88, 0.05);
          this.scratchStartPos.set(this.playerX, this.playerY, -2.0);
          this.spawnExplosion(this.scratchStartPos, 0xffd166, 14);
          this.hud.showBanner(`${label} +${basePts * nextMult}`, 'amber', 1.35);
        }
      }

      if (!arr.resolved && arr.dist <= 0.6) {
        arr.resolved = true;
        const hit = this.laserArraySystem.checkCollision(arr, this.playerX, this.playerY);

        if (hit && this.dashInvulnTimer > 0) {
          const pts = 160 * this.multiplier;
          this.addScore(pts);
          this.hud.showBanner(`PHASE DODGE +${pts}`, 'cyan', 1.2);
        } else if (hit) {
          this.applyPlayerDamage(18);
        } else if (arr.gateType === 'cracked_core' && arr.breached) {
          const pts = 180 * this.multiplier;
          this.addScore(pts);
          this.hud.showBanner(`BREACH CLEARED +${pts}`, 'cyan', 1.15);
        } else if (arr.gateType === 'scanner_sweep') {
          const pts = 100 * this.multiplier;
          this.addScore(pts);
          this.hud.showBanner(`SCANNER EVADED +${pts}`, 'cyan', 1.1);
        } else {
          const pts = 120 * this.multiplier;
          this.addScore(pts);
          this.hud.showBanner(`LASER ARRAY EVADED +${pts}`, 'cyan', 1.1);
        }
      }

      // Return to EnvironmentPool (parks at y = -10000 and immediately shuts off laser_grid_hum SFX) when exited FOV
      if (this.laserArraySystem.isOutOfView(arr, this.cameraFrustum)) {
        this.laserArraySystem.release(arr);
        continue;
      }
      this.laserArrays[writeIdx++] = arr;
    }

    this.laserArrays.length = writeIdx;
    if (writeIdx > 0) {
      this.laserArraySystem.animate(this.laserArrays, this.elapsed, dt, (breachedArr) => {
        this.spawnHexBreachShatter(breachedArr);
      });
    }
  }

  /**
   * Decimates an imploded Cracked Cyan-Core hexagon grid into pooled 3D hexagon particles
   * pulling radially inward for ~1 radial meter toward the breach center cleanly.
   */
  private spawnHexBreachShatter(arr: ActiveLaserArray): void {
    arr.group.updateMatrixWorld();
    this.scratchWorldCenter.set(arr.coreCenterX, arr.coreCenterY, 0.14);
    arr.group.localToWorld(this.scratchWorldCenter);

    this.scratchBasisRight.set(1, 0, 0).applyQuaternion(arr.group.quaternion).normalize();
    this.scratchBasisUp.set(0, 1, 0).applyQuaternion(arr.group.quaternion).normalize();
    this.scratchBasisFwd.set(0, 0, 1).applyQuaternion(arr.group.quaternion).normalize();

    const colors = [0x00f5ff, 0x66ffff, 0x26e8ff, 0xd8ffff];
    const count = 32;
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.22;
      const cosA = Math.cos(angle);
      const sinA = Math.sin(angle);
      const zJitter = (Math.random() - 0.5) * 0.28;

      const dir = new THREE.Vector3()
        .addScaledVector(this.scratchBasisRight, cosA)
        .addScaledVector(this.scratchBasisUp, sinA)
        .addScaledVector(this.scratchBasisFwd, zJitter)
        .normalize();

      // Exact ~1 radial meter inward decimation pull (0.85m - 1.15m -> 0m)
      const startRadius = 0.85 + Math.random() * 0.3;
      const mesh = this.pool.acquireHexParticleMesh(colors[i % colors.length]);
      mesh.position.copy(this.scratchWorldCenter).addScaledVector(dir, startRadius);
      mesh.quaternion.copy(arr.group.quaternion);

      const maxLife = 0.42 + Math.random() * 0.16;
      this.hexParticles.push({
        mesh,
        origin: this.scratchWorldCenter.clone(),
        dir,
        startRadius,
        life: maxLife,
        maxLife,
        spinX: (Math.random() - 0.5) * 10,
        spinY: (Math.random() - 0.5) * 10,
        spinZ: (Math.random() - 0.5) * 14,
      });
    }

    this.audio.play('explosion', 0.58, 0.1, 35);
    this.cameraShake = Math.max(this.cameraShake, 0.16);
  }

  private updateEmpWaves(dt: number): void {
    const alive: ActiveEmpWave[] = [];
    let leadDist = -100;
    let leadStrength = 0;

    for (const w of this.empWaves) {
      w.life -= dt;
      if (w.life <= 0) {
        this.pool.releaseEmpWaveMesh(w.mesh);
        continue;
      }

      const progress = 1 - w.life / w.maxLife;
      const expand = 1 - Math.pow(1 - Math.min(1, progress * 3.8), 3);
      const fade =
        progress < 0.72 ? 1.0 : Math.max(0, 1 - (progress - 0.72) / 0.28);

      w.prevDist = w.dist;
      w.dist += dt * 92;

      const f = this.trench.getViewFrameAtDist(w.dist, this.scratchFrame);
      w.mesh.position.copy(f.pos);
      this.trench.curve.frameToQuaternion(f.right, f.up, f.forward, w.mesh.quaternion);

      const scaleX = THREE.MathUtils.lerp(2.4, TRENCH_HALF_W * 1.18, expand);
      const scaleY = THREE.MathUtils.lerp(1.9, TRENCH_HALF_H * 1.28, expand);
      const scaleZ = THREE.MathUtils.lerp(2.2, 9.2, expand);
      w.mesh.scale.set(scaleX, scaleY, scaleZ);

      const ud = w.mesh.userData as {
        domeMat?: THREE.ShaderMaterial;
        rimTorus?: THREE.Mesh;
        rimMat?: THREE.MeshBasicMaterial;
        trailTorus?: THREE.Mesh;
        trailMat?: THREE.MeshBasicMaterial;
        waveLight?: THREE.PointLight;
      };
      if (ud.domeMat && ud.domeMat.uniforms) {
        ud.domeMat.uniforms.uTime.value = this.elapsed;
        ud.domeMat.uniforms.uProgress.value = progress;
        ud.domeMat.uniforms.uOpacity.value = fade;
      }
      if (ud.rimMat) ud.rimMat.opacity = fade * 0.82;
      if (ud.trailMat) ud.trailMat.opacity = fade * 0.52;
      if (ud.rimTorus) ud.rimTorus.rotation.z = this.elapsed * 3.2;
      if (ud.trailTorus) ud.trailTorus.rotation.z = -this.elapsed * 2.4;
      if (ud.waveLight) ud.waveLight.intensity = fade * 36;

      // Progressive wavefront shattering & stalling as the dome sweeps downrange
      this.applyEmpWavefrontHits(w, w.dist + 5.5);

      if (fade > leadStrength) {
        leadStrength = fade;
        leadDist = w.dist;
      }

      alive.push(w);
    }

    this.empWaves = alive;
    this.trench?.setEmpWaveVisual(leadDist, leadStrength, this.elapsed);
  }

  private updateParticles(dt: number): void {
    let writeP = 0;
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.releaseParticle(p);
        continue;
      }
      p.mesh.position.addScaledVector(p.vel, dt);
      p.mesh.rotation.x += dt * 7;
      p.mesh.rotation.y += dt * 5;
      const t = p.life / p.maxLife;
      p.mesh.scale.setScalar(Math.max(0.05, t));
      this.particles[writeP++] = p;
    }
    this.particles.length = writeP;

    // Update pooled 3D hexagon breach shatter particles (1 radial meter inward decimation)
    let writeHex = 0;
    for (let i = 0; i < this.hexParticles.length; i++) {
      const hp = this.hexParticles[i];
      hp.life -= dt;
      if (hp.life <= 0) {
        this.pool.releaseHexParticleMesh(hp.mesh);
        continue;
      }
      const progress = 1 - hp.life / hp.maxLife;
      const easeIn = Math.pow(progress, 2.2);
      const dist = hp.startRadius * (1 - easeIn);
      hp.mesh.position.copy(hp.origin).addScaledVector(hp.dir, dist);
      hp.mesh.rotation.x += hp.spinX * dt;
      hp.mesh.rotation.y += hp.spinY * dt;
      hp.mesh.rotation.z += hp.spinZ * dt;

      const fade = Math.max(0.05, 1 - progress);
      hp.mesh.scale.setScalar(0.15 + fade * 1.05);
      (hp.mesh.material as THREE.MeshBasicMaterial).opacity = fade * 0.95;
      this.hexParticles[writeHex++] = hp;
    }
    this.hexParticles.length = writeHex;
  }

  private spawnExplosion(pos: THREE.Vector3, colorHex: number, count: number): void {
    // Dynamic recycled combat point light illuminates nearby tunnel ribs, side walls, and glossy floor (desktop/VR)
    if (this.combatLightPool.length > 0) {
      const lightCol = count >= 14 ? 0xff7b1c : colorHex;
      this.spawnCombatLight(
        pos,
        lightCol,
        count >= 14 ? 38 : 20,
        count >= 14 ? 32 : 20,
        count >= 14 ? 0.45 : 0.24
      );
    }
    const scaledCount = Math.max(2, Math.round(count * this.activeTweaks.particleScale));
    for (let i = 0; i < scaledCount; i++) {
      const mesh = this.pool.acquireParticleMesh(colorHex);
      mesh.position.copy(pos);
      const maxLife = 0.28 + Math.random() * 0.32;
      const rec = this.acquireParticleRecord(mesh, maxLife);
      rec.vel.set(
        (Math.random() - 0.5) * 24,
        (Math.random() - 0.5) * 24,
        (Math.random() - 0.5) * 24
      );
      this.particles.push(rec);
    }
  }

  private computeOverclockTier(streak: number): number {
    if (streak >= 16) return 8;
    if (streak >= 9) return 4;
    if (streak >= 4) return 2;
    return 1;
  }

  private registerHit(
    worldPos: THREE.Vector3,
    basePoints: number,
    isParry: boolean,
    customLabel?: string
  ): void {
    const prevMult = this.multiplier;
    this.hitStreak++;
    this.multiplier = this.computeOverclockTier(this.hitStreak);
    this.maxMultiplierReached = Math.max(this.maxMultiplierReached, this.multiplier);

    this.hudDirty = true;
    const pts = basePoints * this.multiplier;
    this.addScore(pts);

    const panX = THREE.MathUtils.clamp((worldPos.x - this.playerX) / TRENCH_HALF_W, -1, 1);
    this.audio.play('hit_confirm', 0.45, 0.05, 30, panX);
    this.audio.playStreakChime(this.hitStreak, panX);
    this.hud.triggerHitMarker();
    this.reticle3DHitTimer = 0.14;
    this.reticle3DHitGroup.visible = true;

    const screenPt = this.projectToScreen(worldPos);
    const label = customLabel ? `${customLabel} +${pts}` : `+${pts}`;
    this.hud.spawnPopup(screenPt.x, screenPt.y, label, isParry);

    if (this.multiplier > prevMult && (this.multiplier === 2 || this.multiplier === 4 || this.multiplier === 8)) {
      this.triggerVisorGlitchTierUp();
    }
  }

  private triggerVisorGlitchTierUp(): void {
    this.glitchShaderTimer = 0.45;
    this.hud.triggerGlitchFx();
    this.audio.play('glitch_tier', 0.72);
    const label =
      this.multiplier >= 8 ? 'MAX OVERDRIVE // 8x MULTIPLIER!' : `COMBO SURGE // ${this.multiplier}x TIER`;
    this.hud.showBanner(label, 'amber', 1.8);
  }

  private resetStreak(): void {
    if (this.multiplier >= 2) {
      this.hud.showBanner('STREAK RESET // 1x', 'pink', 1.0);
    }
    this.hitStreak = 0;
    this.multiplier = 1;
  }

  private addScore(points: number): void {
    this.score += Math.round(points);
    if (this.score > this.highScore) {
      this.highScore = this.score;
    }
  }

  private spawnEnemyShatter(pos: THREE.Vector3, kind: EnemyKind): void {
    const isHeavy =
      kind === 'sector_boss' ||
      kind === 'interceptor' ||
      kind === 'stealth' ||
      kind === 'rail_striders' ||
      kind === 'aegis_weavers' ||
      kind === 'null_siphons';
    const fragCount = kind === 'sector_boss' ? 8 : isHeavy ? 6 : 5;
    this.shatter?.burst(pos, fragCount);
    // Crisp two-frame hit-stop pause on boss or heavy-enemy kills + scaled directional camera shake
    if (isHeavy) {
      this.hitStopTimer = Math.max(this.hitStopTimer, kind === 'sector_boss' ? 0.055 : 0.034);
      this.cameraShake = Math.max(this.cameraShake, kind === 'sector_boss' ? 0.42 : 0.22);
    } else {
      this.cameraShake = Math.max(this.cameraShake, 0.1);
    }
  }

  private triggerDirectionalThreatFromPos(worldPos: THREE.Vector3, duration = 0.45): void {
    const dx = worldPos.x - this.playerX;
    const dy = worldPos.y - this.playerY;
    if (Math.abs(dx) >= Math.abs(dy)) {
      this.cockpitHud.triggerDirectionalThreat(dx < 0 ? 'left' : 'right', duration);
    } else {
      this.cockpitHud.triggerDirectionalThreat(dy > 0 ? 'top' : 'bottom', duration);
    }
  }

  private applyPlayerDamage(dmg: number, sourcePos?: THREE.Vector3): void {
    this.hull = Math.max(0, this.hull - dmg);
    this.hudDirty = true;
    this.resetStreak();
    const shakeScale = THREE.MathUtils.clamp(dmg / 22, 0.65, 1.5);
    this.cameraShake = Math.max(this.cameraShake, 0.36 * shakeScale);
    if (sourcePos) {
      const dx = sourcePos.x - this.playerX;
      const dy = sourcePos.y - this.playerY;
      const len = Math.hypot(dx, dy) || 1;
      // Push directional shake away from impact source & light up magenta threat edge arc
      this.shakeDirX = (-dx / len) * shakeScale;
      this.shakeDirY = (-dy / len) * shakeScale;
      this.triggerDirectionalThreatFromPos(sourcePos, 0.55);
    }
    // Brief chromatic aberration neon color-split glitch flash whenever Hull Integrity drops
    this.glitchShaderTimer = Math.max(this.glitchShaderTimer, 0.32);
    this.hud.triggerDamageFlash();
    this.audio.play('player_damage', 0.8);
    this.triggerHaptic([30, 20, 40]);

    if (this.hull <= 0) {
      this.triggerGameOver();
    }
  }

  private triggerGameOver(): void {
    this.screen = 'gameover';
    this.levelHologram.hide();
    this.resetInputPointers();
    setTouchGamepadControls(false);
    this.hud.updateTouchZones({
      visible: false,
      aimActive: false,
      aimX: 0,
      aimY: 0,
      moveActive: false,
      moveX: 0,
      moveY: 0,
    });
    this.audio.setCombatIntensity(0.15, false);
    void saveHighScore(this.highScore);
    this.hud.sync(this.buildStateSnapshot());
  }

  private projectToScreen(pos: THREE.Vector3): { x: number; y: number } {
    const v = pos.clone().project(this.camera);
    return {
      x: ((v.x + 1) * 0.5) * window.innerWidth,
      y: ((1 - v.y) * 0.5) * window.innerHeight,
    };
  }

  private segmentSphereDistSq(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3): number {
    this.scratchAb.subVectors(b, a);
    const lenSq = this.scratchAb.lengthSq();
    if (lenSq < 1e-6) return a.distanceToSquared(c);
    this.scratchAc.subVectors(c, a);
    const t = Math.max(0, Math.min(1, this.scratchAc.dot(this.scratchAb) / lenSq));
    this.scratchClosest.copy(a).addScaledVector(this.scratchAb, t);
    return this.scratchClosest.distanceToSquared(c);
  }

  private buildStateSnapshot(): GameState {
    let parryableAttackCount = 0;
    let parryableInWindow = false;
    for (const b of this.bolts) {
      if (!b.fromPlayer && b.parryable) {
        parryableAttackCount++;
        if (b.inParryWindow || this.isParryableInTimingWindow(b)) {
          parryableInWindow = true;
        }
      }
    }
    const activeCfg = this.levelConfigs[this.level];
    return {
      screen: this.screen,
      deviceType: this.deviceType,
      activeLevelConfig: activeCfg
        ? {
            levelName: activeCfg.levelName,
            poolFile: activeCfg.poolFile,
            imagesDir: activeCfg.imagesDir,
            fov: this.activeTweaks.fov,
            maxPixelRatio: this.activeTweaks.maxPixelRatio,
            trenchSpeedScale: this.activeTweaks.trenchSpeedScale,
            enemySpeedScale: this.activeTweaks.enemySpeedScale,
          }
        : undefined,
      score: this.score,
      highScore: this.highScore,
      lives: Math.ceil(this.hull / 25),
      hull: Math.round(this.hull),
      maxHull: this.maxHull,
      shieldEnergy: Math.round(this.shieldEnergy),
      maxShieldEnergy: this.maxShieldEnergy,
      multiplier: this.multiplier,
      maxMultiplierReached: this.maxMultiplierReached,
      hitStreak: this.hitStreak,
      empCooldown: Number(this.empCooldown.toFixed(2)),
      empMaxCooldown: this.empMaxCooldown,
      dashCooldown: Number(this.dashCooldown.toFixed(2)),
      dashMaxCooldown: this.dashMaxCooldown,
      tiltEnabled: this.tiltEnabled,
      level: this.level,
      maxLevels: this.maxLevels,
      wave: this.wave,
      waveInLevel: ((this.wave - 1) % this.wavesPerLevel) + 1,
      wavesPerLevel: this.wavesPerLevel,
      bossActive: this.bossActive,
      hologramActive: this.levelHologram.active,
      hologramText: this.levelHologram.text,
      hologramRemaining: Number(this.levelHologram.remaining.toFixed(2)),
      enemiesRemaining: this.enemies.length + this.waveQueue.length,
      kills: this.kills,
      parries: this.parries,
      muted: this.audio.muted,
      trenchSegment: this.trench?.getCurrentSegmentType(),
      travelDistance: Number((this.trench?.getTravelDistance() ?? 0).toFixed(1)),
      parryableInWindow,
      parryableAttackCount,
      hitStopActive: this.hitStopTimer > 0,
      bucklerFlashActive: this.bucklerFlashTimer > 0,
      activeSuperBeams: this.superBeams.length,
      activeEmpWaves: this.empWaves.length,
      stunnedEnemies: this.enemies.filter((e) => e.active && e.stunTimer > 0).length,
      player: {
        x: Number(this.playerX.toFixed(3)),
        y: Number(this.playerY.toFixed(3)),
        z: 0,
        vx: Number(this.playerVx.toFixed(3)),
        vy: Number(this.playerVy.toFixed(3)),
        yaw: Number(this.camYaw.toFixed(3)),
        pitch: Number(this.camPitch.toFixed(3)),
        shieldActive: this.shieldActive,
        parryWindow: this.parryWindowTimer > 0,
        isDashing: this.dashTimer > 0,
        invulnerable: this.dashInvulnTimer > 0,
        aimNormX: Number(this.aimNormX.toFixed(4)),
        aimNormY: Number(this.aimNormY.toFixed(4)),
        gridCol: this.gridCol,
        gridRow: this.gridRow,
        gridCellSize: this.gridMetrics.cellSize,
        isFiring: this.pointerFiring || this.aimPointerId !== null || this.keys.has('KeyF'),
        shotsFired: this.shotsFired,
      },
      activeEnemies: this.enemies.map((e) => ({
        id: e.id,
        kind: e.kind,
        x: Number(e.mesh.position.x.toFixed(2)),
        y: Number(e.mesh.position.y.toFixed(2)),
        z: Number(e.mesh.position.z.toFixed(2)),
        pitchDeg: Number(THREE.MathUtils.radToDeg(e.pitchRad).toFixed(1)),
        rollDeg: Number(THREE.MathUtils.radToDeg(e.rollRad).toFixed(1)),
        phase: e.maneuverPhase,
        inRange: this.isEnemyInEngagementRange(e),
        stunned: this.isEnemyStunned(e),
        hittable: this.isEnemyHittable(e),
        ...(e.kind === 'interceptor' ? { telegraphing: Boolean(e.telegraphActive) } : {}),
      })),
      activeLaserArrays: this.laserArrays.map((a) => ({
        pattern: a.pattern,
        gateType: a.gateType,
        dist: Number(a.dist.toFixed(1)),
        safeCenterX: Number(a.safeCenterX.toFixed(2)),
        safeCenterY: Number(a.safeCenterY.toFixed(2)),
        resolved: a.resolved,
        ...(a.gateType === 'cracked_core'
          ? {
              breached: a.breached,
              breachPhase: a.breachPhase,
              coreHp: a.coreHp,
              coreMaxHp: a.coreMaxHp,
            }
          : {}),
      })),
      pool: this.pool?.getStats(),
      mobileFullscreen: this.mobileFullscreen?.getSnapshot(),
      mobileControls: { ...this.activeMobileControls },
    };
  }

  private exposeWindowHandle(): void {
    const self = this;
    const handle: GameHandle = {
      get state() {
        return self.buildStateSnapshot();
      },
      sim(seconds: number) {
        const fixedDt = 1 / 60;
        let rem = Math.max(0, seconds);
        while (rem > 1e-6) {
          const stepDt = Math.min(fixedDt, rem);
          self.step(stepDt);
          rem -= stepDt;
        }
      },
      start() {
        self.startNewRun();
      },
      restart() {
        self.startNewRun();
      },
      pause() {
        self.pause();
      },
      resume() {
        self.resume();
      },
      toggleMute() {
        return self.toggleMute();
      },
      triggerEmp() {
        self.triggerEmp();
      },
      triggerDash(dx?: number, dy?: number) {
        return self.triggerDash(dx, dy);
      },
      spawnLaserArray(pattern?: LaserGridPattern, dist?: number) {
        self.spawnLaserGrid(pattern, dist ?? 45);
      },
      spawnParryableAttack(kind?: ParryableAttackKind, dist?: number) {
        self.spawnParryableAttack(kind ?? 'plasma_orb', dist ?? 14);
      },
      spawnInterceptor(dist?: number) {
        self.spawnInterceptor(dist ?? 20);
      },
      spawnEnemy(kind: EnemyKind, dist?: number) {
        self.spawnEnemyAt(kind, dist ?? 18);
      },
      startLevel(level: number) {
        self.startLevel(level);
      },
      triggerSectorWarp(sector: 1 | 2 | 3 | 4) {
        self.triggerSectorWarp(sector);
      },
      triggerUpgradeDraft() {
        self.openUpgradeDraft(null);
      },
      triggerParry() {
        self.shieldJustPressed = true;
        return self.tryTimedParry();
      },
      setAim(nx: number, ny: number) {
        self.setRawAimNorm(nx, ny);
      },
      activateSplashFullscreen() {
        return self.mobileFullscreen.activateSplashFullscreen();
      },
      enterMobileFullscreen(reason?: string) {
        return self.mobileFullscreen.enter(reason);
      },
      exitMobileFullscreen(reason?: string) {
        return self.mobileFullscreen.exit(reason);
      },
      toggleMobileFullscreen(reason?: string) {
        return self.mobileFullscreen.toggle(reason);
      },
      exitFullscreenAndReturnHome(reason?: string) {
        return self.mobileFullscreen.exitAndReturnHome(reason);
      },
    };
    window.game = handle;
  }

  private render(): void {
    const glitchActive = (this.glitchPass.uniforms.uIntensity.value as number) > 0.001;
    // Direct render when in WebXR session OR on mobile without active bloom/glitch (eliminates 10+ full-screen bloom passes!)
    if (
      this.renderer.xr.isPresenting ||
      (!this.bloomPass.enabled && !glitchActive)
    ) {
      this.renderer.render(this.scene, this.camera);
    } else {
      this.composer.render();
    }
  }

  dispose(): void {
    this.disposed = true;
    this.renderer.setAnimationLoop(null);
    cancelAnimationFrame(this.rafId);
    this.unsubscribeAutoSave();
    this.mobileFullscreen?.dispose();
    this.trails.dispose();
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('pointerup', this.onPointerUp);
    window.removeEventListener('pointercancel', this.onPointerCancel);
    window.removeEventListener('blur', this.onWindowBlur);
    this.unbindTiltListener();
  }
}
