export type GameScreen = 'title' | 'playing' | 'paused' | 'upgrade' | 'gameover';

export type DeviceType = 'desktop' | 'mobile' | 'vr' | 'ar';

export type EnemyKind = 'turret' | 'drone' | 'missile' | 'rusher';
export type HazardKind = 'horizontal_sweep' | 'overhead_gate' | 'vertical_lanes';
export type RusherPhase = 'rush' | 'hover' | 'retreat' | 'vulnerable';

export interface PoolCategoryStats {
  total: number;
  active: number;
  parked: number;
  parkedAtYMinus10000: number;
}

export interface HologramPoolConfig {
  poolFile: string;
  label: string;
  prewarmSectors: readonly string[];
  overdriveSlotCount: number;
  bevelSegments: number;
  ringSegments: number;
  cameraZDist: number;
  spinRateScale: number;
  holdSeconds: number;
  fadeSeconds: number;
  cyanHex: number;
}

export interface HologramPoolStats {
  poolFile: string;
  deviceType: DeviceType;
  parkY: number;
  separateFromGraphicsPool: boolean;
  total: number;
  active: number;
  parked: number;
  parkedAtYMinus10000: number;
  activeLabel: string | null;
  prewarmedLabels: string[];
  totalTriangles: number;
}

export interface LevelPoolStats {
  levelName: string;
  deviceType: DeviceType;
  poolFile: string;
  hologramPoolFile: string;
  parkY: number;
  characters: PoolCategoryStats;
  projectiles: PoolCategoryStats;
  environment: PoolCategoryStats;
}

export interface LevelImagesManifest {
  folderName: string;
  levelName: string;
  deviceType: DeviceType;
  glbModels: {
    mech: string;
    turret: string;
    drone: string;
    missile: string;
    boss: string;
  };
  proceduralCharacters: {
    gunshipScaleMult: number;
    rimIntensity: number;
    accentColor: number;
  };
  proceduralEnvironment: {
    deckTextureRepeat: [number, number];
    flankCount: number;
    towerCount: number;
    bargeCount: number;
  };
  proceduralProjectiles: {
    playerBoltColor: number;
    spreadBoltColor: number;
    lanceColor: number;
    enemyBoltColor: number;
  };
}

export interface FlightSuitCardTypography {
  fontFamily: string;
  eyebrowSize: string;
  titleSize: string;
  tagSize: string;
  nameSize: string;
  descSize: string;
}

export interface DeviceLevelTuning {
  cameraFovLandscape: number;
  cameraFovPortrait: number;
  cameraBehindDist: number;
  cameraBaseHeight: number;
  dprCap: number;
  bloomStrength: number;
  shakeScale: number;
  chromaScale: number;
  fogDensityScale: number;
  enemySpeedScale: number;
  aimAssistScale: number;
  rusherMinDist: number;
  rusherRetreatDist: number;
  flightSuitCards: FlightSuitCardTypography;
}

export interface LevelPoolCapacities {
  turrets: number;
  drones: number;
  rushers: number;
  missiles: number;
  bosses: number;
  playerBolts: number;
  spreadBolts: number;
  deflectedLances: number;
  enemyBolts: number;
  flankProps: number;
  midgroundTowers: number;
  cargoBarges: number;
  hazardHorizontal: number;
  hazardOverhead: number;
  hazardVertical: number;
}

export type OverclockUpgradeId =
  | 'cryo_drift'
  | 'tri_beam'
  | 'ricochet_buckler'
  | 'twin_wingman';

export interface OverclockUpgradeDef {
  id: OverclockUpgradeId;
  name: string;
  tag: string;
  description: string;
}

export interface PlayerSnapshot {
  x: number;
  y: number;
  z: number;
  dodging: boolean;
  ducking: boolean;
  pitchDeg: number;
  shieldReady: boolean;
  shieldCharges: number;
  shieldMaxCharges: number;
  shieldCooldownPct: number; // 0..1 (1 = ready)
  shieldPulseActive: boolean;
  shieldPulseReady: boolean;
  railCharge: number;        // 0..1
  dodgeReady: boolean;
  aimX: number;
  aimY: number;
  aimOffsetX: number;
  aimOffsetY: number;
  aimFineTuning: boolean;
  spreadHeat: number;          // 0..1 (heat buildup or remaining cooldown ratio)
  spreadOverheated: boolean;   // true during 10s overheat lockout
  spreadVentReady: boolean;    // true when heat is in 80-99% active vent window
  spreadCooldownLeft: number;  // seconds remaining in 10s cooldown
  spreadCooldownMax: number;   // 10.0s
  spreadActive: boolean;       // true when wide spread is actively firing
}

export interface GameStateSnapshot {
  screen: GameScreen;
  deviceType: DeviceType;
  levelName: string;
  poolFile: string;
  hologramPoolFile: string;
  imagesDir: string;
  score: number;
  highScore: number;
  lives: number;
  maxLives: number;
  wave: number;
  sector: number;
  sectorCode: string;
  sectorName: string;
  waveInSector: number;
  endlessOverdrive: boolean;
  sectorBannerTimer: number;
  bestWave: number;
  combo: number;
  comboTimer: number;
  enemiesAlive: number;
  bossActive: boolean;
  bossName: string;
  bossTimeLeft: number;
  bossMaxTime: number;
  bossPortsRemaining: number;
  bossPortsTotal: number;
  bossDying: boolean;
  autoFire: boolean;
  muted: boolean;
  gameOverReason: string;
  activeUpgrades: OverclockUpgradeId[];
  pendingUpgrades: OverclockUpgradeDef[];
  player: PlayerSnapshot;
}

export interface SaveData {
  schemaVersion: number;
  highScore: number;
  bestWave: number;
  muted: boolean;
}

export interface TelemetrySnapshot {
  enemies: Array<{
    id: number;
    kind: EnemyKind;
    x: number;
    y: number;
    z: number;
    radius: number;
    pitchDeg?: number;
    scale?: number;
    firingLevel?: boolean;
    rusherPhase?: RusherPhase;
    invulnerable?: boolean;
    vulnerable?: boolean;
  }>;
  minEnemyPairGap: number | null;
  enemyBolts: Array<{
    x: number;
    y: number;
    z: number;
    vx: number;
    vy: number;
    vz: number;
    homingActive: boolean;
  }>;
  playerBoltsCount: number;
  projectilesDestroyed: number;
  deflectedBoltsCount: number;
  thermalVentsTriggered: number;
}

export interface GameHandle {
  state: GameStateSnapshot;
  sim(seconds: number): void;
  startGame(): void;
  pause(): void;
  resume(): void;
  skipToBoss(sector?: number): void;
  triggerShieldHit(source?: 'projectile' | 'obstacle'): void;
  triggerShieldPulse(): void;
  triggerThermalVent(): boolean;
  spawnHazard(kind: HazardKind): void;
  spawnRusher(): void;
  spawnArchetypeShowcase?(): void;
  chargeRailFull?(): void;
  triggerFloatingOverclockDemo?(): void;
  selectUpgrade(id: OverclockUpgradeId): void;
  setTouchAimOffset(nx: number, ny: number, active: boolean): void;
  getTelemetry(): TelemetrySnapshot;
  getPoolStats(): LevelPoolStats;
  getDrawCalls?(): number;
  getVisibleRenderablesCount?(): { meshes: number; lines: number; instanced: number; points: number };
  getHologramPoolStats(): HologramPoolStats;
  getDeviceType(): DeviceType;
}

declare global {
  interface Window {
    game?: GameHandle;
    __TITAN_DRIFT_DEVICE__?: DeviceType;
  }
}
