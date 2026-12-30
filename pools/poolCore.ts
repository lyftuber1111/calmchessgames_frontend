import * as THREE from 'three';
import { extractGunshipParts, type GunshipRippleController } from '../src/gunship';
import { mergeStaticMeshesByMaterial } from '../src/meshMerge';
import { cloneAssetModel, type LoadedAssets } from '../src/models';
import type {
  DeviceType,
  EnemyKind,
  HazardKind,
  LevelPoolCapacities,
  LevelPoolStats,
  PoolCategoryStats,
  RusherPhase,
} from '../src/types';

/**
 * All parked pool objects (characters, projectiles, environment) rest at y = -10000
 * with physics, collision checks, and movement/animation updates suspended until pulled.
 */
export const POOL_PARK_Y = -10000;

export interface PoolableRecord {
  active: boolean;
  physicsSuspended: boolean;
  movementEnabled?: boolean;
  sfxEnabled?: boolean;
  vfxEnabled?: boolean;
  readonly object3d: THREE.Object3D;
}

export class ObjectPool<T extends PoolableRecord> {
  private readonly all: T[] = [];
  private readonly free: T[] = [];
  private readonly factory: () => T;
  private readonly onPark?: (item: T) => void;
  private readonly onAcquire?: (item: T) => void;

  constructor(
    initialSize: number,
    factory: () => T,
    onPark?: (item: T) => void,
    onAcquire?: (item: T) => void,
  ) {
    this.factory = factory;
    this.onPark = onPark;
    this.onAcquire = onAcquire;
    for (let i = 0; i < initialSize; i++) {
      const item = this.factory();
      this.parkItem(item);
      this.all.push(item);
      this.free.push(item);
    }
  }

  private parkItem(item: T): void {
    item.active = false;
    item.physicsSuspended = true;
    item.movementEnabled = false;
    item.sfxEnabled = false;
    item.vfxEnabled = false;
    item.object3d.position.set(0, POOL_PARK_Y, 0);
    item.object3d.visible = false;
    this.onPark?.(item);
  }

  public acquire(): T {
    let item = this.free.pop();
    if (!item) {
      item = this.factory();
      this.all.push(item);
    }
    item.active = true;
    item.physicsSuspended = false;
    item.movementEnabled = true;
    item.sfxEnabled = true;
    item.vfxEnabled = true;
    item.object3d.visible = true;
    this.onAcquire?.(item);
    return item;
  }

  public release(item: T): void {
    if (!item.active && item.physicsSuspended && item.object3d.position.y === POOL_PARK_Y) {
      return;
    }
    this.parkItem(item);
    this.free.push(item);
  }

  public releaseAll(): void {
    this.free.length = 0;
    for (const item of this.all) {
      this.parkItem(item);
      this.free.push(item);
    }
  }

  public getStats(): PoolCategoryStats {
    let active = 0;
    let parked = 0;
    let parkedAtYMinus10000 = 0;
    for (const item of this.all) {
      if (item.active) {
        active++;
      } else {
        parked++;
        if (item.physicsSuspended && item.object3d.position.y === POOL_PARK_Y) {
          parkedAtYMinus10000++;
        }
      }
    }
    return { total: this.all.length, active, parked, parkedAtYMinus10000 };
  }
}

export interface PooledPlayerBolt extends PoolableRecord {
  kind: 'blaster' | 'spread' | 'lance';
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  damage: number;
  isSpread?: boolean;
  isDeflectedLance?: boolean;
  homingRate?: number;
  targetEnemyId?: number;
  targetBossPortIdx?: number;
}

export interface PooledEnemyBolt extends PoolableRecord {
  group: THREE.Group;
  ring: THREE.Mesh;
  vel: THREE.Vector3;
  speed: number;
  turnRate: number;
  homingActive: boolean;
  trailTimer: number;
  life: number;
  radius: number;
}

export interface PooledEnemyEntity extends PoolableRecord {
  id: number;
  kind: EnemyKind;
  group: THREE.Group;
  hp: number;
  maxHp: number;
  shieldHp: number;
  vel: THREE.Vector3;
  sepVel: THREE.Vector3;
  baseY: number;
  targetZ: number;
  fireTimer: number;
  age: number;
  phase: number;
  scoreValue: number;
  radius: number;
  hitFlash: number;
  homingActive?: boolean;
  pitchRad?: number;
  firingLevelTimer?: number;
  muzzleFlashTimer?: number;
  vulnerableTimer?: number;
  invulnerable?: boolean;
  rusherPhase?: RusherPhase;
  rusherHoverTimer?: number;
  thrusterFlames?: THREE.Mesh[];
  muzzleFlash?: THREE.Mesh | null;
  ventralCore?: THREE.Mesh | null;
  chargeIndicators?: THREE.Mesh[];
  hullRipple?: GunshipRippleController;
}

export interface PooledBossPort {
  index: number;
  group: THREE.Group;
  coreMesh: THREE.Mesh;
  ringMesh: THREE.Mesh;
  localOffset: THREE.Vector3;
  hp: number;
  maxHp: number;
  destroyed: boolean;
  hitFlash: number;
}

export interface PooledBossEntity extends PoolableRecord {
  group: THREE.Group;
  tier: number;
  name: string;
  targetZ: number;
  ports: PooledBossPort[];
  timeLeft: number;
  maxTime: number;
  attackTimer: number;
  laserTimer: number;
  missileTimer: number;
  dying: boolean;
  deathTimer: number;
  nextExplosionAt: number;
  explosionStep: number;
}

export interface PooledEnvironmentProp extends PoolableRecord {
  propType: 'flank' | 'tower' | 'barge';
  group: THREE.Group;
  slotIndex: number;
}

export interface PooledLaserHazard extends PoolableRecord {
  group: THREE.Group;
  kind: HazardKind;
  state: 'telegraph' | 'active' | 'fade';
  timer: number;
  telegraphDur: number;
  activeDur: number;
  zPos: number;
  zSpeed: number;
  movingRoot?: THREE.Group;
  laneXs: number[];
  beams: THREE.Mesh[];
  warnLines: THREE.Mesh[];
  breached?: boolean;
  breachX?: number;
  breachY?: number;
  breachRadius?: number;
  breachTimer?: number;
}

export interface PoolBuildContext {
  scene: THREE.Scene;
  assets: LoadedAssets;
  boltGeo: THREE.BoxGeometry;
  boltMat: THREE.MeshBasicMaterial;
  spreadBoltGeo: THREE.BoxGeometry;
  spreadBoltMat: THREE.MeshBasicMaterial;
  lanceGeo: THREE.BoxGeometry;
  lanceMat: THREE.MeshBasicMaterial;
  enemyBoltCoreGeo: THREE.BufferGeometry;
  enemyBoltCoreMat: THREE.MeshBasicMaterial;
  enemyBoltInnerGeo: THREE.BufferGeometry;
  enemyBoltInnerMat: THREE.MeshBasicMaterial;
  enemyBoltRingGeo: THREE.BufferGeometry;
  enemyBoltRingMat: THREE.MeshBasicMaterial;
  sectorAccentMats: THREE.MeshBasicMaterial[];
}

function createHexLatticeGateMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uColor: { value: new THREE.Color(0xff1e8e) },
      uBaseOpacity: { value: 0.42 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uBaseOpacity;
      varying vec2 vUv;
      varying vec3 vWorldPos;

      float hexDist(vec2 p) {
        p = abs(p);
        return max(dot(p, normalize(vec2(1.0, 1.73205))), p.x);
      }

      void main() {
        // Hexagonal energy lattice tiling
        vec2 uv = vec2(vUv.x * 26.0, vUv.y * 4.5);
        vec2 r = vec2(1.0, 1.73205);
        vec2 h = r * 0.5;
        vec2 a = mod(uv, r) - h;
        vec2 b = mod(uv - h, r) - h;
        vec2 gv = dot(a, a) < dot(b, b) ? a : b;
        float d = hexDist(gv);
        float hexEdge = smoothstep(0.41, 0.48, d);

        // Close-range camera-fade shader: smoothly fades completely transparent within 2.5 meters of camera!
        float camDist = length(cameraPosition - vWorldPos);
        float camFade = smoothstep(0.55, 2.5, camDist);

        float alpha = (0.14 + hexEdge * 0.86) * uBaseOpacity * camFade;
        vec3 col = uColor * (1.0 + hexEdge * 0.85);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}

function createCyanChevronBracket(dir: -1 | 1): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0x00f0ff).multiplyScalar(1.6),
    toneMapped: false,
  });
  const topArm = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.11, 0.14), mat);
  topArm.position.set(0, 0.24, 0);
  topArm.rotation.z = dir * -0.58;
  const botArm = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.11, 0.14), mat);
  botArm.position.set(0, -0.24, 0);
  botArm.rotation.z = dir * 0.58;
  g.add(topArm, botArm);
  return g;
}

function sumStats(list: PoolCategoryStats[]): PoolCategoryStats {
  return list.reduce(
    (acc, s) => ({
      total: acc.total + s.total,
      active: acc.active + s.active,
      parked: acc.parked + s.parked,
      parkedAtYMinus10000: acc.parkedAtYMinus10000 + s.parkedAtYMinus10000,
    }),
    { total: 0, active: 0, parked: 0, parkedAtYMinus10000: 0 },
  );
}

export class LevelPoolBundle {
  public levelName: string;
  public readonly deviceType: DeviceType;
  public poolFile: string;

  // 1. Separate Character Pools (Turrets, Drones, Rushers, Missiles, Boss)
  public readonly turretPool: ObjectPool<PooledEnemyEntity>;
  public readonly dronePool: ObjectPool<PooledEnemyEntity>;
  public readonly rusherPool: ObjectPool<PooledEnemyEntity>;
  public readonly missilePool: ObjectPool<PooledEnemyEntity>;
  public readonly bossPool: ObjectPool<PooledBossEntity>;

  // 2. Separate Projectile Pools (Player Blaster, Spread, Deflected Lance, Enemy Bolts)
  public readonly blasterBoltPool: ObjectPool<PooledPlayerBolt>;
  public readonly spreadBoltPool: ObjectPool<PooledPlayerBolt>;
  public readonly lanceBoltPool: ObjectPool<PooledPlayerBolt>;
  public readonly enemyBoltPool: ObjectPool<PooledEnemyBolt>;

  // 3. Separate Environment Pools (Trackside Flanks, Midground Towers, Cargo Barges, Laser Hazards)
  public readonly flankPropPool: ObjectPool<PooledEnvironmentProp>;
  public readonly towerPropPool: ObjectPool<PooledEnvironmentProp>;
  public readonly bargePropPool: ObjectPool<PooledEnvironmentProp>;
  public readonly hazardHorizontalPool: ObjectPool<PooledLaserHazard>;
  public readonly hazardOverheadPool: ObjectPool<PooledLaserHazard>;
  public readonly hazardVerticalPool: ObjectPool<PooledLaserHazard>;

  constructor(
    levelName: string,
    deviceType: DeviceType,
    poolFile: string,
    capacities: LevelPoolCapacities,
    ctx: PoolBuildContext,
  ) {
    this.levelName = levelName;
    this.deviceType = deviceType;
    this.poolFile = poolFile;

    const { scene, assets } = ctx;
    const pbr = assets.pbr;

    // --- CHARACTER POOLS (Separate from Environment & Projectile pools; cycles SFX, VFX & Movement on/off) ---
    const parkEnemy = (e: PooledEnemyEntity): void => {
      e.vel.set(0, 0, 0);
      e.sepVel.set(0, 0, 0);
      e.fireTimer = 99;
      e.hitFlash = 0;
      e.invulnerable = false;
      e.rusherPhase = undefined;
      e.rusherHoverTimer = 0;
      e.vulnerableTimer = 0;
      e.firingLevelTimer = 0;
      e.muzzleFlashTimer = 0;
      e.sfxEnabled = false;
      e.vfxEnabled = false;
      e.movementEnabled = false;
      if (e.muzzleFlash) e.muzzleFlash.visible = false;
      if (e.thrusterFlames) {
        for (const f of e.thrusterFlames) f.visible = false;
      }
    };

    const wakeEnemy = (e: PooledEnemyEntity): void => {
      e.sfxEnabled = true;
      e.vfxEnabled = true;
      e.movementEnabled = true;
      if (e.thrusterFlames) {
        for (const f of e.thrusterFlames) f.visible = true;
      }
    };

    this.turretPool = new ObjectPool<PooledEnemyEntity>(
      capacities.turrets,
      () => {
        const group = cloneAssetModel(assets, 'turret');
        scene.add(group);
        return {
          active: false,
          physicsSuspended: true,
          object3d: group,
          id: 0,
          kind: 'turret',
          group,
          hp: 4,
          maxHp: 4,
          shieldHp: 0,
          vel: new THREE.Vector3(),
          sepVel: new THREE.Vector3(),
          baseY: 0,
          targetZ: 18,
          fireTimer: 99,
          age: 0,
          phase: 0,
          scoreValue: 250,
          radius: 1.5,
          hitFlash: 0,
        };
      },
      parkEnemy,
      wakeEnemy,
    );

    const buildGunshipEnemy = (kind: 'drone' | 'rusher'): PooledEnemyEntity => {
      const group = cloneAssetModel(assets, 'drone');
      const parts = extractGunshipParts(group);
      scene.add(group);
      return {
        active: false,
        physicsSuspended: true,
        object3d: group,
        id: 0,
        kind,
        group,
        hp: 3,
        maxHp: 3,
        shieldHp: kind === 'drone' ? 4 : 0,
        vel: new THREE.Vector3(),
        sepVel: new THREE.Vector3(),
        baseY: 2.0,
        targetZ: -12,
        fireTimer: 99,
        age: 0,
        phase: 0,
        scoreValue: kind === 'rusher' ? 850 : 400,
        radius: kind === 'rusher' ? 1.35 : 1.45,
        hitFlash: 0,
        pitchRad: 0,
        firingLevelTimer: 0,
        muzzleFlashTimer: 0,
        vulnerableTimer: 0,
        invulnerable: false,
        thrusterFlames: parts.thrusterFlames,
        muzzleFlash: parts.muzzleFlash,
        ventralCore: parts.ventralCore,
        chargeIndicators: parts.chargeIndicators,
        hullRipple: parts.hullRipple,
      };
    };

    this.dronePool = new ObjectPool<PooledEnemyEntity>(
      capacities.drones,
      () => buildGunshipEnemy('drone'),
      parkEnemy,
      wakeEnemy,
    );

    this.rusherPool = new ObjectPool<PooledEnemyEntity>(
      capacities.rushers,
      () => buildGunshipEnemy('rusher'),
      parkEnemy,
      wakeEnemy,
    );

    this.missilePool = new ObjectPool<PooledEnemyEntity>(
      capacities.missiles,
      () => {
        const group = cloneAssetModel(assets, 'missile');
        const warnRing = new THREE.Mesh(
          new THREE.RingGeometry(0.85, 1.0, 4),
          new THREE.MeshBasicMaterial({ color: 0xff5522, side: THREE.DoubleSide }),
        );
        warnRing.position.set(0, 0.3, 0);
        group.add(warnRing);
        scene.add(group);
        return {
          active: false,
          physicsSuspended: true,
          object3d: group,
          id: 0,
          kind: 'missile',
          group,
          hp: 2,
          maxHp: 2,
          shieldHp: 0,
          vel: new THREE.Vector3(),
          sepVel: new THREE.Vector3(),
          baseY: 2.0,
          targetZ: 8.4,
          fireTimer: 99,
          age: 0,
          phase: 0,
          scoreValue: 200,
          radius: 1.15,
          hitFlash: 0,
          homingActive: false,
        };
      },
      (m) => {
        parkEnemy(m);
        m.homingActive = false;
      },
    );

    this.bossPool = new ObjectPool<PooledBossEntity>(
      capacities.bosses,
      () => {
        const group = cloneAssetModel(assets, 'boss');
        group.scale.setScalar(1.25);
        scene.add(group);

        const maxPortOffsets = [
          new THREE.Vector3(-6.2, 4.3, 4.4),
          new THREE.Vector3(6.2, 4.3, 4.4),
          new THREE.Vector3(-3.0, 2.8, 3.9),
          new THREE.Vector3(3.0, 2.8, 3.9),
          new THREE.Vector3(0, 7.8, 2.6),
        ];
        const ports: PooledBossPort[] = maxPortOffsets.map((offset, index) => {
          const pg = new THREE.Group();
          pg.position.copy(offset);
          const coreMesh = new THREE.Mesh(
            new THREE.OctahedronGeometry(0.95, 1),
            new THREE.MeshBasicMaterial({ color: 0xff9e00 }),
          );
          const ringMesh = new THREE.Mesh(
            new THREE.RingGeometry(1.25, 1.5, 6),
            new THREE.MeshBasicMaterial({ color: 0x7cff3b, side: THREE.DoubleSide }),
          );
          ringMesh.position.z = 0.55;
          pg.add(coreMesh, ringMesh);
          group.add(pg);
          return {
            index,
            group: pg,
            coreMesh,
            ringMesh,
            localOffset: offset,
            hp: 20,
            maxHp: 20,
            destroyed: false,
            hitFlash: 0,
          };
        });

        return {
          active: false,
          physicsSuspended: true,
          object3d: group,
          group,
          tier: 1,
          name: '',
          targetZ: -18,
          ports,
          timeLeft: 45,
          maxTime: 45,
          attackTimer: 1.4,
          laserTimer: 3.6,
          missileTimer: 4.8,
          dying: false,
          deathTimer: 0,
          nextExplosionAt: 0,
          explosionStep: 0,
        };
      },
      (b) => {
        b.dying = false;
        b.deathTimer = 0;
        b.group.rotation.set(0, 0, 0);
      },
    );

    // --- LARGE SEPARATE PROJECTILE POOLS (Cycles VFX & Movement OFF when parked, ON when used) ---
    const parkPlayerBolt = (b: PooledPlayerBolt): void => {
      b.vel.set(0, 0, 0);
      b.life = 0;
      b.movementEnabled = false;
      b.vfxEnabled = false;
      b.sfxEnabled = false;
      b.mesh.visible = false;
      b.targetEnemyId = undefined;
      b.targetBossPortIdx = undefined;
    };
    const wakePlayerBolt = (b: PooledPlayerBolt): void => {
      b.movementEnabled = true;
      b.vfxEnabled = true;
      b.sfxEnabled = true;
    };

    this.blasterBoltPool = new ObjectPool<PooledPlayerBolt>(
      capacities.playerBolts,
      () => {
        const mesh = new THREE.Mesh(ctx.boltGeo, ctx.boltMat);
        scene.add(mesh);
        return {
          active: false,
          physicsSuspended: true,
          object3d: mesh,
          kind: 'blaster',
          mesh,
          vel: new THREE.Vector3(),
          life: 0,
          damage: 1,
        };
      },
      parkPlayerBolt,
      wakePlayerBolt,
    );

    this.spreadBoltPool = new ObjectPool<PooledPlayerBolt>(
      capacities.spreadBolts,
      () => {
        const mesh = new THREE.Mesh(ctx.spreadBoltGeo, ctx.spreadBoltMat);
        scene.add(mesh);
        return {
          active: false,
          physicsSuspended: true,
          object3d: mesh,
          kind: 'spread',
          mesh,
          vel: new THREE.Vector3(),
          life: 0,
          damage: 1.15,
          isSpread: true,
        };
      },
      parkPlayerBolt,
      wakePlayerBolt,
    );

    this.lanceBoltPool = new ObjectPool<PooledPlayerBolt>(
      capacities.deflectedLances,
      () => {
        const mesh = new THREE.Mesh(ctx.lanceGeo, ctx.lanceMat);
        scene.add(mesh);
        return {
          active: false,
          physicsSuspended: true,
          object3d: mesh,
          kind: 'lance',
          mesh,
          vel: new THREE.Vector3(),
          life: 0,
          damage: 5.5,
          isDeflectedLance: true,
        };
      },
      parkPlayerBolt,
      wakePlayerBolt,
    );

    this.enemyBoltPool = new ObjectPool<PooledEnemyBolt>(
      capacities.enemyBolts,
      () => {
        const group = new THREE.Group();
        const core = new THREE.Mesh(ctx.enemyBoltCoreGeo, ctx.enemyBoltCoreMat);
        const inner = new THREE.Mesh(ctx.enemyBoltInnerGeo, ctx.enemyBoltInnerMat);
        const ring = new THREE.Mesh(ctx.enemyBoltRingGeo, ctx.enemyBoltRingMat);
        group.add(core, inner, ring);
        scene.add(group);
        return {
          active: false,
          physicsSuspended: true,
          object3d: group,
          group,
          ring,
          vel: new THREE.Vector3(),
          speed: 18,
          turnRate: 0.92,
          homingActive: false,
          trailTimer: 0.04,
          life: 0,
          radius: 0.44,
        };
      },
      (b) => {
        b.vel.set(0, 0, 0);
        b.life = 0;
        b.homingActive = false;
        b.movementEnabled = false;
        b.vfxEnabled = false;
        b.sfxEnabled = false;
        b.ring.visible = false;
      },
      (b) => {
        b.movementEnabled = true;
        b.vfxEnabled = true;
        b.sfxEnabled = true;
        b.ring.visible = true;
      },
    );

    // --- ENVIRONMENT POOLS (Trackside Flanks, Midground Towers, Cargo Barges, Laser Hazards) ---
    const pylonMat = new THREE.MeshStandardMaterial({
      color: 0x1b253a,
      map: pbr.titaniumAlbedo,
      normalMap: pbr.titaniumNormal,
      roughnessMap: pbr.titaniumRoughness,
      metalness: 0.78,
      roughness: 0.32,
    });
    const pylonEdgeMat = new THREE.LineBasicMaterial({ color: 0x00d8ff, transparent: true, opacity: 0.34 });
    const archGlowMat = new THREE.MeshBasicMaterial({ color: 0x00f0ff, transparent: true, opacity: 0.62 });
    const railMatCyan = new THREE.MeshBasicMaterial({ color: 0x00f0ff });
    const beaconMat = new THREE.MeshBasicMaterial({ color: 0xff9e00 });
    ctx.sectorAccentMats.push(archGlowMat, railMatCyan);

    let flankBuildIdx = 0;
    this.flankPropPool = new ObjectPool<PooledEnvironmentProp>(
      capacities.flankProps,
      () => {
        const i = flankBuildIdx++;
        const chunk = new THREE.Group();
        for (const side of [-1, 1]) {
          const h = 6.5 + ((i * 5 + (side > 0 ? 2 : 0)) % 4) * 1.8;
          const legGeo = new THREE.BoxGeometry(2.0, h, 2.4);
          const leg = new THREE.Mesh(legGeo, pylonMat);
          leg.position.set(side * 16.6, h * 0.5, 0);
          leg.rotation.z = side * 0.14;
          leg.add(new THREE.LineSegments(new THREE.EdgesGeometry(legGeo), pylonEdgeMat));
          chunk.add(leg);

          if (i % 2 === 0) {
            const arm = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.55, 0.8), pylonMat);
            arm.position.set(side * 14.4, h - 0.6, 0);
            chunk.add(arm);
            const tipBeacon = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.35, 0.35), beaconMat);
            tipBeacon.position.set(side * 12.4, h - 0.9, 0);
            chunk.add(tipBeacon);
          }

          const strip = new THREE.Mesh(
            new THREE.BoxGeometry(0.14, h * 0.65, 0.28),
            i % 2 === 0 ? railMatCyan : beaconMat,
          );
          strip.position.set(side * 15.4, h * 0.52, 0);
          chunk.add(strip);
        }

        if (i % 3 === 0) {
          const archFrame = new THREE.Mesh(new THREE.TorusGeometry(15.8, 0.32, 6, 20, Math.PI), pylonMat);
          archFrame.position.set(0, 0.5, 0);
          chunk.add(archFrame);

          const archNeon = new THREE.Mesh(new THREE.TorusGeometry(15.2, 0.12, 6, 24, Math.PI), archGlowMat);
          archNeon.position.set(0, 0.5, 0.28);
          chunk.add(archNeon);
        }

        // Merge 10-12 static flank sub-meshes + edge LineSegments by material -> 3-4 draw calls per flank chunk!
        mergeStaticMeshesByMaterial(chunk);

        scene.add(chunk);
        return {
          active: false,
          physicsSuspended: true,
          object3d: chunk,
          propType: 'flank',
          group: chunk,
          slotIndex: i,
        };
      },
    );

    const arcologyMat = new THREE.MeshStandardMaterial({
      color: 0x101728,
      map: pbr.arcologyWindows,
      emissive: new THREE.Color(0x55d8ff),
      emissiveMap: pbr.arcologyWindows,
      emissiveIntensity: 0.72,
      metalness: 0.65,
      roughness: 0.45,
    });
    const skybridgeMat = new THREE.MeshStandardMaterial({
      color: 0x151e34,
      metalness: 0.75,
      roughness: 0.38,
    });

    let towerBuildIdx = 0;
    this.towerPropPool = new ObjectPool<PooledEnvironmentProp>(
      capacities.midgroundTowers,
      () => {
        const idx = towerBuildIdx++;
        const i = Math.floor(idx / 2);
        const side = idx % 2 === 0 ? -1 : 1;
        const towerGroup = new THREE.Group();
        const w = 7 + ((i * 3 + (side > 0 ? 1 : 0)) % 4) * 2.2;
        const h = 24 + ((i * 7 + (side > 0 ? 3 : 0)) % 5) * 8.5;
        const d = 8 + (i % 3) * 2.5;

        const tower = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), arcologyMat);
        tower.position.y = h * 0.5 - 8;
        towerGroup.add(tower);

        const crown = new THREE.Mesh(new THREE.BoxGeometry(w * 0.55, h * 0.25, d * 0.55), pylonMat);
        crown.position.y = h - 8 + h * 0.12;
        towerGroup.add(crown);

        if (i % 2 === 1) {
          const bridge = new THREE.Mesh(new THREE.BoxGeometry(14, 0.9, 1.8), skybridgeMat);
          bridge.position.set(side * 6, h * 0.45 - 6, 0);
          bridge.rotation.z = side * 0.16;
          towerGroup.add(bridge);
        }

        mergeStaticMeshesByMaterial(towerGroup);

        scene.add(towerGroup);
        return {
          active: false,
          physicsSuspended: true,
          object3d: towerGroup,
          propType: 'tower',
          group: towerGroup,
          slotIndex: idx,
        };
      },
    );

    const bargeMat = new THREE.MeshStandardMaterial({ color: 0x182136, metalness: 0.72, roughness: 0.38 });
    let bargeBuildIdx = 0;
    this.bargePropPool = new ObjectPool<PooledEnvironmentProp>(
      capacities.cargoBarges,
      () => {
        const i = bargeBuildIdx++;
        const barge = new THREE.Group();
        const hull = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.4, 10.5), bargeMat);
        barge.add(hull);
        const navLight = new THREE.Mesh(
          new THREE.SphereGeometry(0.24, 6, 6),
          i % 2 === 0 ? beaconMat : railMatCyan,
        );
        navLight.position.set(0, 0.95, 4.8);
        barge.add(navLight);
        mergeStaticMeshesByMaterial(barge);
        scene.add(barge);
        return {
          active: false,
          physicsSuspended: true,
          object3d: barge,
          propType: 'barge',
          group: barge,
          slotIndex: i,
        };
      },
    );

    // Laser Grid Hazard Pools
    const frameMat = new THREE.MeshStandardMaterial({
      color: 0x161f34,
      map: pbr.titaniumAlbedo,
      normalMap: pbr.titaniumNormal,
      roughnessMap: pbr.titaniumRoughness,
      metalness: 0.78,
      roughness: 0.32,
    });
    const chevronMat = new THREE.MeshStandardMaterial({
      map: pbr.chevronWarning,
      emissive: new THREE.Color(0xff9e00),
      emissiveMap: pbr.chevronWarning,
      emissiveIntensity: 0.65,
      metalness: 0.65,
      roughness: 0.35,
    });

    const parkHazard = (h: PooledLaserHazard): void => {
      h.state = 'telegraph';
      h.timer = 0;
      h.zSpeed = 0;
      h.breached = false;
      h.breachTimer = 0;
      if (h.movingRoot) h.movingRoot.visible = false;
      for (const w of h.warnLines) w.visible = false;
      for (const b of h.beams) b.visible = h.movingRoot ? true : false;
    };

    this.hazardHorizontalPool = new ObjectPool<PooledLaserHazard>(
      capacities.hazardHorizontal,
      () => {
        const group = new THREE.Group();
        const beams: THREE.Mesh[] = [];
        const warnLines: THREE.Mesh[] = [];
        const warn = new THREE.Mesh(
          new THREE.BoxGeometry(26.4, 0.14, 0.16),
          new THREE.MeshBasicMaterial({ color: 0xffd426, transparent: true, opacity: 0.55 }),
        );
        warn.position.set(0, 1.25, -48);
        group.add(warn);
        warnLines.push(warn);

        const movingRoot = new THREE.Group();
        movingRoot.position.set(0, 0, -48);
        movingRoot.visible = false;

        const postGeo = new THREE.BoxGeometry(0.95, 2.35, 1.15);
        const emitterCoreMat = new THREE.MeshBasicMaterial({ color: 0xff1e7a });
        const postEdgeMat = new THREE.LineBasicMaterial({ color: 0x00f0ff, transparent: true, opacity: 0.7 });
        for (const side of [-1, 1]) {
          const post = new THREE.Mesh(postGeo, frameMat);
          post.position.set(side * 13.4, 1.18, 0);
          post.add(new THREE.LineSegments(new THREE.EdgesGeometry(postGeo), postEdgeMat));
          movingRoot.add(post);

          for (const ey of [0.55, 1.25, 1.95]) {
            const node = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.35, 8), emitterCoreMat);
            node.rotation.z = Math.PI / 2;
            node.position.set(side * 12.85, ey, 0);
            movingRoot.add(node);
          }
        }

        const groundStrip = new THREE.Mesh(
          new THREE.PlaneGeometry(26.2, 2.4),
          new THREE.MeshBasicMaterial({
            color: 0x00f0ff,
            transparent: true,
            opacity: 0.18,
            side: THREE.DoubleSide,
            depthWrite: false,
          }),
        );
        groundStrip.rotation.x = -Math.PI / 2;
        groundStrip.position.set(0, 0.04, 0);
        movingRoot.add(groundStrip);

        for (const barY of [0.55, 1.25, 1.95]) {
          const bar = new THREE.Mesh(
            new THREE.CylinderGeometry(barY === 1.95 ? 0.11 : 0.08, barY === 1.95 ? 0.11 : 0.08, 26.2, 8),
            new THREE.MeshBasicMaterial({ color: 0xff1e7a, transparent: true, opacity: 0.92 }),
          );
          bar.rotation.z = Math.PI / 2;
          bar.position.set(0, barY, 0);
          movingRoot.add(bar);
          beams.push(bar);
        }

        group.add(movingRoot);
        scene.add(group);
        return {
          active: false,
          physicsSuspended: true,
          object3d: group,
          group,
          kind: 'horizontal_sweep',
          state: 'telegraph',
          timer: 0,
          telegraphDur: 0.65,
          activeDur: 3.1,
          zPos: -48,
          zSpeed: 0,
          movingRoot,
          laneXs: [],
          beams,
          warnLines,
        };
      },
      parkHazard,
    );

    this.hazardOverheadPool = new ObjectPool<PooledLaserHazard>(
      capacities.hazardOverhead,
      () => {
        const group = new THREE.Group();
        const beams: THREE.Mesh[] = [];
        const warnLines: THREE.Mesh[] = [];
        const warn = new THREE.Mesh(
          new THREE.BoxGeometry(26.6, 0.18, 0.2),
          new THREE.MeshBasicMaterial({ color: 0xff9e00, transparent: true, opacity: 0.68 }),
        );
        warn.position.set(0, 2.35, -50);
        group.add(warn);
        warnLines.push(warn);

        const movingRoot = new THREE.Group();
        movingRoot.position.set(0, 0, -50);
        movingRoot.visible = false;

        const stanchionGeo = new THREE.BoxGeometry(1.1, 7.6, 1.45);
        const cyanEdgeMat = new THREE.LineBasicMaterial({ color: 0x00f0ff, transparent: true, opacity: 0.72 });
        const amberEdgeMat = new THREE.LineBasicMaterial({ color: 0xff9e00, transparent: true, opacity: 0.9 });
        for (const side of [-1, 1]) {
          const stanchion = new THREE.Mesh(stanchionGeo, frameMat);
          stanchion.position.set(side * 13.7, 3.8, 0);
          stanchion.add(new THREE.LineSegments(new THREE.EdgesGeometry(stanchionGeo), cyanEdgeMat));
          movingRoot.add(stanchion);

          const clearMarker = new THREE.Mesh(
            new THREE.BoxGeometry(0.22, 1.75, 0.28),
            new THREE.MeshBasicMaterial({ color: 0x00f0ff }),
          );
          clearMarker.position.set(side * 13.05, 0.9, 0.62);
          movingRoot.add(clearMarker);
        }

        const trussGeo = new THREE.BoxGeometry(27.6, 1.6, 1.55);
        const truss = new THREE.Mesh(trussGeo, chevronMat);
        truss.position.set(0, 4.15, 0);
        truss.add(new THREE.LineSegments(new THREE.EdgesGeometry(trussGeo), amberEdgeMat));
        movingRoot.add(truss);

        const cutoffBeam = new THREE.Mesh(
          new THREE.CylinderGeometry(0.14, 0.14, 26.6, 8),
          new THREE.MeshBasicMaterial({ color: 0xffb824 }),
        );
        cutoffBeam.rotation.z = Math.PI / 2;
        cutoffBeam.position.set(0, 2.25, 0);
        movingRoot.add(cutoffBeam);
        beams.push(cutoffBeam);

        const coneGeo = new THREE.ConeGeometry(1.7, 2.2, 10, 1, true);
        const coneMat = new THREE.MeshBasicMaterial({
          color: 0xff9e00,
          transparent: true,
          opacity: 0.12,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });
        for (const cx of [-8.5, -2.8, 2.8, 8.5]) {
          const lightCone = new THREE.Mesh(coneGeo, coneMat);
          lightCone.position.set(cx, 1.15, 0);
          movingRoot.add(lightCone);
        }

        group.add(movingRoot);
        scene.add(group);
        return {
          active: false,
          physicsSuspended: true,
          object3d: group,
          group,
          kind: 'overhead_gate',
          state: 'telegraph',
          timer: 0,
          telegraphDur: 0.72,
          activeDur: 3.1,
          zPos: -50,
          zSpeed: 0,
          movingRoot,
          laneXs: [],
          beams,
          warnLines,
        };
      },
      parkHazard,
    );

    const hexLatticeMat = createHexLatticeGateMaterial();
    const magentaEdgeBeamMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0xff1e8e).multiplyScalar(1.65),
      toneMapped: false,
    });

    this.hazardVerticalPool = new ObjectPool<PooledLaserHazard>(
      capacities.hazardVertical,
      () => {
        const group = new THREE.Group();
        const beams: THREE.Mesh[] = [];
        const warnLines: THREE.Mesh[] = [];
        for (let i = 0; i < 3; i++) {
          const warn = new THREE.Mesh(
            new THREE.BoxGeometry(0.24, 0.08, 72),
            new THREE.MeshBasicMaterial({ color: 0xffd426, transparent: true, opacity: 0.55 }),
          );
          warn.position.set(0, 0.08, -24);
          group.add(warn);
          warnLines.push(warn);

          // Prompt f: Sleek mechanical emitter pylons + translucent hex-lattice energy grid (opacity 0.42)
          // framed by hot-magenta (#FF1E8E) edge beams & glowing cyan safe-lane chevron brackets (< >)
          const laneGroup = new THREE.Mesh(
            new THREE.BoxGeometry(0.14, 0.16, 72),
            magentaEdgeBeamMat,
          );
          laneGroup.position.set(0, 0.16, -24);
          laneGroup.visible = false;

          const topBeam = new THREE.Mesh(
            new THREE.BoxGeometry(0.14, 0.16, 72),
            magentaEdgeBeamMat,
          );
          topBeam.position.set(0, 2.75, 0);
          laneGroup.add(topBeam);

          // Mechanical emitter pylons anchoring front & rear of each pinch gate barrier
          for (const pz of [-24, 0, 24]) {
            const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.55, 2.95, 0.72), frameMat);
            pylon.position.set(0, 1.38, pz);
            const emitRing = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.14, 0.76), magentaEdgeBeamMat);
            emitRing.position.set(0, 1.25, 0);
            pylon.add(emitRing);
            laneGroup.add(pylon);
          }

          // Semi-transparent hexagonal energy lattice with < 2.5m close-range camera-fade shader
          const hexGrid = new THREE.Mesh(
            new THREE.PlaneGeometry(72, 2.7),
            hexLatticeMat,
          );
          hexGrid.rotation.y = Math.PI / 2;
          hexGrid.position.set(0, 1.38, 0);
          laneGroup.add(hexGrid);

          // Glowing cyan chevron brackets (< >) pointing into the adjacent open safe lanes!
          for (const side of [-1, 1] as const) {
            const chev = createCyanChevronBracket(side);
            chev.position.set(side * 1.45, 1.45, 14);
            laneGroup.add(chev);
          }

          group.add(laneGroup);
          beams.push(laneGroup);
        }
        scene.add(group);
        return {
          active: false,
          physicsSuspended: true,
          object3d: group,
          group,
          kind: 'vertical_lanes',
          state: 'telegraph',
          timer: 0,
          telegraphDur: 1.05,
          activeDur: 1.45,
          zPos: 0,
          zSpeed: 0,
          laneXs: [0, 0, 0],
          beams,
          warnLines,
        };
      },
      parkHazard,
    );
  }

  public setActiveSector(levelName: string, poolFile: string): void {
    this.levelName = levelName;
    this.poolFile = poolFile;
  }

  public releaseEnemy(e: PooledEnemyEntity): void {
    if (e.kind === 'turret') this.turretPool.release(e);
    else if (e.kind === 'drone') this.dronePool.release(e);
    else if (e.kind === 'rusher') this.rusherPool.release(e);
    else this.missilePool.release(e);
  }

  public releasePlayerBolt(b: PooledPlayerBolt): void {
    if (b.kind === 'spread') this.spreadBoltPool.release(b);
    else if (b.kind === 'lance') this.lanceBoltPool.release(b);
    else this.blasterBoltPool.release(b);
  }

  public releaseLaserHazard(h: PooledLaserHazard): void {
    if (h.kind === 'horizontal_sweep') this.hazardHorizontalPool.release(h);
    else if (h.kind === 'overhead_gate') this.hazardOverheadPool.release(h);
    else this.hazardVerticalPool.release(h);
  }

  public parkAllCombatEntities(): void {
    this.turretPool.releaseAll();
    this.dronePool.releaseAll();
    this.rusherPool.releaseAll();
    this.missilePool.releaseAll();
    this.bossPool.releaseAll();
    this.blasterBoltPool.releaseAll();
    this.spreadBoltPool.releaseAll();
    this.lanceBoltPool.releaseAll();
    this.enemyBoltPool.releaseAll();
    this.hazardHorizontalPool.releaseAll();
    this.hazardOverheadPool.releaseAll();
    this.hazardVerticalPool.releaseAll();
  }

  public parkAll(): void {
    this.parkAllCombatEntities();
    this.flankPropPool.releaseAll();
    this.towerPropPool.releaseAll();
    this.bargePropPool.releaseAll();
  }

  public getStats(): LevelPoolStats {
    return {
      levelName: this.levelName,
      deviceType: this.deviceType,
      poolFile: this.poolFile,
      hologramPoolFile: 'pools/hologramPool.ts',
      parkY: POOL_PARK_Y,
      characters: sumStats([
        this.turretPool.getStats(),
        this.dronePool.getStats(),
        this.rusherPool.getStats(),
        this.missilePool.getStats(),
        this.bossPool.getStats(),
      ]),
      projectiles: sumStats([
        this.blasterBoltPool.getStats(),
        this.spreadBoltPool.getStats(),
        this.lanceBoltPool.getStats(),
        this.enemyBoltPool.getStats(),
      ]),
      environment: sumStats([
        this.flankPropPool.getStats(),
        this.towerPropPool.getStats(),
        this.bargePropPool.getStats(),
        this.hazardHorizontalPool.getStats(),
        this.hazardOverheadPool.getStats(),
        this.hazardVerticalPool.getStats(),
      ]),
    };
  }
}
