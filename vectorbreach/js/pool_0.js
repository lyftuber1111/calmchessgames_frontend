import * as THREE from 'three';
import {
  POOL_PARK_Y,
  getSharedGeometries,
  setEnemyOpacity,
  updateStunLightning,
} from './enemy/enemy_shared.js';
import {
  SENTINEL_DRONE_CONFIG,
  createSentinelDroneRig,
  resetSentinelDroneState,
  updateSentinelDrone,
} from './enemy/sentinel_drone.js';
import {
  ENERGY_TORPEDO_CONFIG,
  createEnergyTorpedoRig,
  resetEnergyTorpedoState,
  updateEnergyTorpedo,
} from './enemy/energy_torpedo.js';
import {
  STEALTH_FIGHTER_CONFIG,
  createStealthFighterRig,
  resetStealthFighterState,
  updateStealthFighter,
} from './enemy/stealth_fighter.js';
import {
  INTERCEPTOR_CONFIG,
  createInterceptorRig,
  resetInterceptorState,
  updateInterceptor,
} from './enemy/interceptor.js';
import {
  RAIL_STRIDERS_CONFIG,
  createRailStridersRig,
  resetRailStridersState,
  updateRailStriders,
} from './enemy/rail_striders.js';
import {
  AEGIS_WEAVERS_CONFIG,
  createAegisWeaversRig,
  resetAegisWeaversState,
  updateAegisWeavers,
} from './enemy/aegis_weavers.js';
import {
  SPLITTER_SWARMS_CONFIG,
  createSplitterSwarmsRig,
  resetSplitterSwarmsState,
  updateSplitterSwarms,
} from './enemy/splitter_swarms.js';
import {
  NULL_SIPHONS_CONFIG,
  createNullSiphonsRig,
  resetNullSiphonsState,
  updateNullSiphons,
} from './enemy/null_siphons.js';
import {
  SECTOR_BOSS_CONFIG,
  createSectorBossRig,
  resetSectorBossState,
  updateSectorBoss,
} from './enemy/sector_boss.js';

export { POOL_PARK_Y, setEnemyOpacity };

export const LEVEL_ENEMY_POOLS = {
  1: {
    level: 1,
    regular: ['sentinel', 'torpedo', 'stealth', 'interceptor'],
    boss: 'sector_boss',
  },
  2: {
    level: 2,
    regular: ['rail_striders', 'aegis_weavers'],
    boss: 'sector_boss',
  },
  3: {
    level: 3,
    regular: ['splitter_swarms', 'null_siphons'],
    boss: 'sector_boss',
  },
};

const ENEMY_REGISTRY = {
  sentinel: {
    config: SENTINEL_DRONE_CONFIG,
    createRig: createSentinelDroneRig,
    resetState: resetSentinelDroneState,
    update: updateSentinelDrone,
  },
  torpedo: {
    config: ENERGY_TORPEDO_CONFIG,
    createRig: createEnergyTorpedoRig,
    resetState: resetEnergyTorpedoState,
    update: updateEnergyTorpedo,
  },
  stealth: {
    config: STEALTH_FIGHTER_CONFIG,
    createRig: createStealthFighterRig,
    resetState: resetStealthFighterState,
    update: updateStealthFighter,
  },
  interceptor: {
    config: INTERCEPTOR_CONFIG,
    createRig: createInterceptorRig,
    resetState: resetInterceptorState,
    update: updateInterceptor,
  },
  rail_striders: {
    config: RAIL_STRIDERS_CONFIG,
    createRig: createRailStridersRig,
    resetState: resetRailStridersState,
    update: updateRailStriders,
  },
  aegis_weavers: {
    config: AEGIS_WEAVERS_CONFIG,
    createRig: createAegisWeaversRig,
    resetState: resetAegisWeaversState,
    update: updateAegisWeavers,
  },
  splitter_swarms: {
    config: SPLITTER_SWARMS_CONFIG,
    createRig: createSplitterSwarmsRig,
    resetState: resetSplitterSwarmsState,
    update: updateSplitterSwarms,
  },
  null_siphons: {
    config: NULL_SIPHONS_CONFIG,
    createRig: createNullSiphonsRig,
    resetState: resetNullSiphonsState,
    update: updateNullSiphons,
  },
  sector_boss: {
    config: SECTOR_BOSS_CONFIG,
    createRig: createSectorBossRig,
    resetState: resetSectorBossState,
    update: updateSectorBoss,
  },
};

const DEFAULT_PROJECTILE_COUNTS = {
  playerBolt: 28,
  parryBolt: 12,
  enemyBolt: 36,
  enemyRing: 16,
  parryTimingRing: 24,
  superCyanBeam: 8,
  particle: 160,
  hexParticle: 72,
  empWave: 3,
};

/**
 * Central Object Pool Manager (pool_0.js) for Vector Breach.
 * Pre-allocates enemy 3D graphics, projectiles, particles, and EMP shockwave domes at startup,
 * organized into per-level enemy pools (Levels 1, 2, 3 + Sector Boss),
 * parking inactive instances at y = -10000 with physics & movement disabled so
 * gameplay runs smoothly at 60 FPS on mobile and desktop with zero spawn hitching.
 */
export class ObjectPoolManager {
  constructor(scene, assets, options = {}) {
    this.scene = scene;
    this.assets = assets;
    this.createEmpDomeMaterial = options.createEmpDomeMaterial || null;
    this.preloaded = false;

    // Enemy pools by kind
    this.freeEnemies = {
      sentinel: [],
      torpedo: [],
      stealth: [],
      interceptor: [],
      rail_striders: [],
      aegis_weavers: [],
      splitter_swarms: [],
      null_siphons: [],
      sector_boss: [],
    };

    // Dedicated per-level enemy pool views (each level owns its own enemy kinds + sector_boss)
    this.levelPools = {
      1: {
        regular: ['sentinel', 'torpedo', 'stealth', 'interceptor'],
        boss: 'sector_boss',
        pools: {
          sentinel: this.freeEnemies.sentinel,
          torpedo: this.freeEnemies.torpedo,
          stealth: this.freeEnemies.stealth,
          interceptor: this.freeEnemies.interceptor,
          sector_boss: this.freeEnemies.sector_boss,
        },
      },
      2: {
        regular: ['rail_striders', 'aegis_weavers'],
        boss: 'sector_boss',
        pools: {
          rail_striders: this.freeEnemies.rail_striders,
          aegis_weavers: this.freeEnemies.aegis_weavers,
          sector_boss: this.freeEnemies.sector_boss,
        },
      },
      3: {
        regular: ['splitter_swarms', 'null_siphons'],
        boss: 'sector_boss',
        pools: {
          splitter_swarms: this.freeEnemies.splitter_swarms,
          null_siphons: this.freeEnemies.null_siphons,
          sector_boss: this.freeEnemies.sector_boss,
        },
      },
    };

    this.allEnemies = [];
    this.activeEnemies = [];

    // Shared projectile / VFX geometries & materials
    this.playerBoltGeo = new THREE.CylinderGeometry(0.08, 0.08, 2.2, 8);
    this.playerBoltGeo.rotateX(Math.PI / 2);
    this.playerBoltMat = new THREE.MeshBasicMaterial({ color: 0x00f0ff });
    this.parryBoltMat = new THREE.MeshBasicMaterial({ color: 0x00f5ff });
    this.enemyBoltGeo = new THREE.SphereGeometry(0.3, 12, 12);
    this.enemyBoltMat = new THREE.MeshBasicMaterial({ color: 0xff1eff });
    this.enemyRingOuterGeo = new THREE.TorusGeometry(0.62, 0.11, 10, 28);
    this.enemyRingInnerGeo = new THREE.TorusGeometry(0.62, 0.045, 8, 24);
    this.enemyRingOuterMat = new THREE.MeshBasicMaterial({ color: 0xff1eff });
    this.enemyRingInnerMat = new THREE.MeshBasicMaterial({ color: 0xffd0ff });
    this.timingRingGeo = new THREE.RingGeometry(0.935, 1.0, 48);
    this.superBeamCoreGeo = new THREE.CylinderGeometry(0.055, 0.055, 1.0, 10);
    this.superBeamCoreGeo.rotateX(Math.PI / 2);
    this.superBeamMidGeo = new THREE.CylinderGeometry(0.16, 0.16, 1.0, 12);
    this.superBeamMidGeo.rotateX(Math.PI / 2);
    this.superBeamHaloGeo = new THREE.CylinderGeometry(0.32, 0.32, 1.0, 12);
    this.superBeamHaloGeo.rotateX(Math.PI / 2);
    this.particleGeo = new THREE.BoxGeometry(0.1, 0.1, 0.1);
    this.hexParticleGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.045, 6);
    this.hexParticleGeo.rotateX(Math.PI / 2);
    // 3D Shockwave Dome geometries (bulges forward along -Z down the tunnel)
    this.empDomeGeo = new THREE.SphereGeometry(1.0, 32, 18, 0, Math.PI * 2, 0, Math.PI * 0.58);
    this.empDomeGeo.rotateX(-Math.PI / 2);
    this.empRimTorusGeo = new THREE.TorusGeometry(0.98, 0.046, 10, 48);
    this.empTrailTorusGeo = new THREE.TorusGeometry(0.92, 0.026, 8, 40);

    // Auxiliary pools
    this.freeBolts = {
      playerBolt: [],
      parryBolt: [],
      enemyBolt: [],
      enemyRing: [],
    };
    this.allBolts = {
      playerBolt: [],
      parryBolt: [],
      enemyBolt: [],
      enemyRing: [],
    };
    this.freeTimingRings = [];
    this.allTimingRings = [];
    this.freeSuperBeams = [];
    this.allSuperBeams = [];
    this.freeParticles = [];
    this.allParticles = [];
    this.freeHexParticles = [];
    this.allHexParticles = [];
    this.freeEmpWaves = [];
    this.allEmpWaves = [];
  }

  /**
   * Pre-loads all shared geometries and pre-allocates enemy & VFX meshes at startup,
   * parking every inactive instance at y = -10000 with physics and movement turned off.
   */
  preload() {
    if (this.preloaded) return;
    getSharedGeometries();

    for (const kind of Object.keys(ENEMY_REGISTRY)) {
      const def = ENEMY_REGISTRY[kind];
      for (let i = 0; i < def.config.poolSize; i++) {
        const entry = this._allocateEnemy(kind);
        this.freeEnemies[kind].push(entry);
      }
    }

    for (let i = 0; i < DEFAULT_PROJECTILE_COUNTS.playerBolt; i++) {
      this.freeBolts.playerBolt.push(this._allocateBoltMesh('playerBolt'));
    }
    for (let i = 0; i < DEFAULT_PROJECTILE_COUNTS.parryBolt; i++) {
      this.freeBolts.parryBolt.push(this._allocateBoltMesh('parryBolt'));
    }
    for (let i = 0; i < DEFAULT_PROJECTILE_COUNTS.enemyBolt; i++) {
      this.freeBolts.enemyBolt.push(this._allocateBoltMesh('enemyBolt'));
    }
    for (let i = 0; i < DEFAULT_PROJECTILE_COUNTS.enemyRing; i++) {
      this.freeBolts.enemyRing.push(this._allocateBoltMesh('enemyRing'));
    }
    for (let i = 0; i < DEFAULT_PROJECTILE_COUNTS.parryTimingRing; i++) {
      this.freeTimingRings.push(this._allocateTimingRingMesh());
    }
    for (let i = 0; i < DEFAULT_PROJECTILE_COUNTS.superCyanBeam; i++) {
      this.freeSuperBeams.push(this._allocateSuperBeamMesh());
    }
    for (let i = 0; i < DEFAULT_PROJECTILE_COUNTS.particle; i++) {
      this.freeParticles.push(this._allocateParticleMesh());
    }
    for (let i = 0; i < DEFAULT_PROJECTILE_COUNTS.hexParticle; i++) {
      this.freeHexParticles.push(this._allocateHexParticleMesh());
    }
    for (let i = 0; i < DEFAULT_PROJECTILE_COUNTS.empWave; i++) {
      this.freeEmpWaves.push(this._allocateEmpWaveMesh());
    }

    this.preloaded = true;
    if (typeof window !== 'undefined') {
      window.Pool0 = this;
    }
  }

  _allocateEnemy(kind) {
    const def = ENEMY_REGISTRY[kind];
    const rig = def.createRig(this.assets);
    const mesh = rig.root;

    const enemy = {
      id: 0,
      kind,
      mesh,
      rig,
      stunRing: rig.stunRing,
      hp: 0,
      maxHp: 1,
      radius: def.config.radius,
      speed: 0,
      localX: 0,
      localY: POOL_PARK_Y,
      dist: 0,
      baseX: 0,
      baseY: 0,
      phase: 0,
      ampX: 0,
      ampY: 0,
      fireTimer: 0,
      chargeGlow: 0,
      stunTimer: 0,
      cloakTimer: 0,
      cloaked: false,
      hoverZ: -12,
      maneuverPhase: 'vertical_pre_surge',
      maneuverTimer: 0,
      maneuverDuration: 0.3,
      pitchRad: 0,
      rollRad: 0,
      yawRad: 0,
      pullbackDist: 4.0,
      evadeShiftX: 0,
      evadeShiftY: 0,
      hasEnteredEngagement: false,
      torpedoPulledBack: false,
      prevTrailPos: new THREE.Vector3(0, POOL_PARK_Y, 0),
      flankSide: 1,
      flankTargetDist: 16,
      flankTargetY: 0,
      telegraphActive: false,
      telegraphTimer: 0,
      telegraphDuration: 0.8,
      lockTargetX: 0,
      lockTargetY: 0,
      burstRemaining: 0,
      burstCooldown: 0,
      burstShotIndex: 0,
      // Pool lifecycle & simulation gating flags
      active: false,
      inPool: true,
      physicsEnabled: false,
      movementEnabled: false,
    };

    this._parkEnemyVisuals(enemy);
    this.scene.add(mesh);
    this.allEnemies.push(enemy);
    return enemy;
  }

  _parkEnemyVisuals(enemy) {
    enemy.active = false;
    enemy.inPool = true;
    enemy.physicsEnabled = false;
    enemy.movementEnabled = false;
    enemy.hp = 0;
    enemy.stunTimer = 0;
    enemy.cloaked = false;
    enemy.chargeGlow = 0;
    enemy.telegraphActive = false;
    enemy.telegraphTimer = 0;
    enemy.burstRemaining = 0;
    enemy.localX = 0;
    enemy.localY = POOL_PARK_Y;
    enemy.dist = 0;
    enemy.mesh.visible = false;
    enemy.mesh.position.set(0, POOL_PARK_Y, 0);
    enemy.mesh.quaternion.identity();
    enemy.mesh.scale.setScalar(1);
    enemy.rig.bodyPivot.rotation.set(0, 0, 0);
    enemy.rig.clawPivot.rotation.set(0, 0, 0);
    if (enemy.rig.telegraphGroup) {
      enemy.rig.telegraphGroup.visible = false;
    }
    enemy.stunRing.visible = false;
    enemy.prevTrailPos.set(0, POOL_PARK_Y, 0);
    setEnemyOpacity(enemy, 1.0);
  }

  /**
   * Acquires a pre-allocated enemy from the pool, resets its state/HP/timers/transforms,
   * and enables its physics and movement.
   */
  acquireEnemy(kind, id, wave, spawnX, spawnY, spawnDist) {
    const def = ENEMY_REGISTRY[kind];
    if (!def) {
      throw new Error(`Unknown enemy kind: ${kind}`);
    }

    let enemy = this.freeEnemies[kind].pop();
    if (!enemy) {
      // Safe fallback expansion on extreme late waves
      enemy = this._allocateEnemy(kind);
    }

    def.resetState(enemy, id, wave, spawnX, spawnY, spawnDist);
    enemy.active = true;
    enemy.inPool = false;
    enemy.physicsEnabled = true;
    enemy.movementEnabled = true;
    enemy.mesh.visible = true;
    this.activeEnemies.push(enemy);
    return enemy;
  }

  /**
   * Returns an enemy to the pool: parks it at y = -10000, hides it, and turns off
   * physics, collision checks, and movement/AI updates without disposing geometry/materials.
   */
  releaseEnemy(enemy) {
    if (!enemy || enemy.inPool) return;
    const idx = this.activeEnemies.indexOf(enemy);
    if (idx !== -1) {
      this.activeEnemies.splice(idx, 1);
    }
    this._parkEnemyVisuals(enemy);
    this.freeEnemies[enemy.kind].push(enemy);
  }

  /**
   * Detaches a torpedo from active enemy AI/physics so its mesh can fly back downrange
   * as a shield-parried projectile, then returns to the pool via releaseEnemy() when done.
   */
  detachEnemyForDeflection(enemy) {
    if (!enemy || enemy.inPool) return;
    const idx = this.activeEnemies.indexOf(enemy);
    if (idx !== -1) {
      this.activeEnemies.splice(idx, 1);
    }
    enemy.active = false;
    enemy.physicsEnabled = false;
    enemy.movementEnabled = false;
    enemy.stunRing.visible = false;
  }

  /**
   * Checks whether an active enemy has left the field of view / active trench corridor
   * (e.g., passed behind the player or exited active range).
   */
  isEnemyOutOfView(enemy, ctx) {
    if (enemy.dist < -2.0) return true;
    if (enemy.dist > ctx.wormholeDist + 10) return true;
    if (
      Math.abs(enemy.localX) > ctx.trenchHalfW + 6 ||
      Math.abs(enemy.localY) > ctx.trenchHalfH + 6
    ) {
      return true;
    }
    return false;
  }

  /**
   * Steps a single enemy's movement/AI if and only if it is active and movementEnabled.
   * Returns: 'alive' | 'pooled' | 'out_of_fov' | 'impact_shield' | 'impact_player'.
   */
  updateEnemy(enemy, dt, ctx) {
    if (!enemy.active || enemy.inPool || !enemy.movementEnabled) {
      return 'pooled';
    }

    if (enemy.stunTimer > 0) {
      enemy.stunTimer -= dt;
      enemy.stunRing.visible = true;
      if (enemy.telegraphActive || (enemy.rig.telegraphGroup && enemy.rig.telegraphGroup.visible)) {
        enemy.telegraphActive = false;
        enemy.burstRemaining = 0;
        enemy.chargeGlow = 0;
        if (enemy.rig.telegraphGroup) {
          enemy.rig.telegraphGroup.visible = false;
        }
        if (enemy.kind === 'interceptor') {
          enemy.maneuverPhase = 'flank_sweep';
          enemy.fireTimer = 1.25;
        }
      }
      updateStunLightning(enemy.stunRing, enemy.radius, dt, ctx.elapsed);
      enemy.rig.bodyPivot.rotation.x =
        enemy.pitchRad + Math.sin(ctx.elapsed * 32 + enemy.phase) * 0.11;
      enemy.rig.bodyPivot.rotation.z =
        Math.cos(ctx.elapsed * 27 + enemy.phase * 1.7) * 0.09;
      const flicker = Math.sin(ctx.elapsed * 55 + enemy.phase) > 0.2 ? 0.9 : 0.18;
      for (const tm of enemy.rig.thrusterMats) tm.emissiveIntensity = flicker * 0.45;
      for (const rm of enemy.rig.reverseThrusterMats) rm.emissiveIntensity = flicker * 0.25;
      if (enemy.stunTimer <= 0) {
        enemy.stunRing.visible = false;
        enemy.rig.bodyPivot.rotation.z = 0;
      }
      ctx.syncCurveTransform(enemy);
      return this.isEnemyOutOfView(enemy, ctx) ? 'out_of_fov' : 'alive';
    }

    const def = ENEMY_REGISTRY[enemy.kind];
    const result = def.update(enemy, dt, ctx);
    if (result !== 'alive') {
      return result;
    }

    if (this.isEnemyOutOfView(enemy, ctx)) {
      return 'out_of_fov';
    }
    return 'alive';
  }

  _allocateBoltMesh(kind) {
    if (kind === 'enemyRing') {
      const group = new THREE.Group();
      const outer = new THREE.Mesh(this.enemyRingOuterGeo, this.enemyRingOuterMat);
      const inner = new THREE.Mesh(this.enemyRingInnerGeo, this.enemyRingInnerMat);
      group.add(outer);
      group.add(inner);
      group.position.set(0, POOL_PARK_Y, 0);
      group.visible = false;
      this.scene.add(group);
      this.allBolts[kind].push(group);
      return group;
    }

    let geo = this.playerBoltGeo;
    let mat = this.playerBoltMat;
    if (kind === 'parryBolt') {
      geo = this.playerBoltGeo;
      mat = this.parryBoltMat;
    } else if (kind === 'enemyBolt') {
      geo = this.enemyBoltGeo;
      mat = this.enemyBoltMat;
    }
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(0, POOL_PARK_Y, 0);
    mesh.visible = false;
    this.scene.add(mesh);
    this.allBolts[kind].push(mesh);
    return mesh;
  }

  acquireBoltMesh(kind) {
    let mesh = this.freeBolts[kind].pop();
    if (!mesh) {
      mesh = this._allocateBoltMesh(kind);
    }
    mesh.visible = true;
    mesh.scale.setScalar(1);
    mesh.rotation.set(0, 0, 0);
    return mesh;
  }

  releaseBoltMesh(kind, mesh) {
    if (!mesh) return;
    mesh.visible = false;
    mesh.position.set(0, POOL_PARK_Y, 0);
    mesh.quaternion.identity();
    mesh.scale.setScalar(1);
    if (this.freeBolts[kind]) {
      this.freeBolts[kind].push(mesh);
    }
  }

  _allocateTimingRingMesh() {
    const mat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.96,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(this.timingRingGeo, mat);
    mesh.renderOrder = 22;
    mesh.position.set(0, POOL_PARK_Y, 0);
    mesh.visible = false;
    this.scene.add(mesh);
    this.allTimingRings.push(mesh);
    return mesh;
  }

  acquireTimingRingMesh() {
    let mesh = this.freeTimingRings.pop();
    if (!mesh) {
      mesh = this._allocateTimingRingMesh();
    }
    mesh.visible = true;
    mesh.scale.setScalar(2.4);
    mesh.material.color.setHex(0xffffff);
    mesh.material.opacity = 0.92;
    return mesh;
  }

  releaseTimingRingMesh(mesh) {
    if (!mesh) return;
    mesh.visible = false;
    mesh.position.set(0, POOL_PARK_Y, 0);
    mesh.quaternion.identity();
    mesh.scale.setScalar(1);
    this.freeTimingRings.push(mesh);
  }

  _allocateSuperBeamMesh() {
    const group = new THREE.Group();
    const coreMat = new THREE.MeshBasicMaterial({
      color: 0xf0ffff,
      transparent: true,
      opacity: 1.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const midMat = new THREE.MeshBasicMaterial({
      color: 0x00f5ff,
      transparent: true,
      opacity: 0.88,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const haloMat = new THREE.MeshBasicMaterial({
      color: 0x00b8ff,
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const core = new THREE.Mesh(this.superBeamCoreGeo, coreMat);
    const mid = new THREE.Mesh(this.superBeamMidGeo, midMat);
    const halo = new THREE.Mesh(this.superBeamHaloGeo, haloMat);
    group.add(halo);
    group.add(mid);
    group.add(core);
    group.userData.materials = [coreMat, midMat, haloMat];
    group.renderOrder = 18;
    group.position.set(0, POOL_PARK_Y, 0);
    group.visible = false;
    this.scene.add(group);
    this.allSuperBeams.push(group);
    return group;
  }

  acquireSuperBeamMesh() {
    let group = this.freeSuperBeams.pop();
    if (!group) {
      group = this._allocateSuperBeamMesh();
    }
    group.visible = true;
    group.scale.set(1, 1, 1);
    const mats = group.userData.materials;
    if (mats) {
      mats[0].opacity = 1.0;
      mats[1].opacity = 0.88;
      mats[2].opacity = 0.42;
    }
    return group;
  }

  releaseSuperBeamMesh(group) {
    if (!group) return;
    group.visible = false;
    group.position.set(0, POOL_PARK_Y, 0);
    group.quaternion.identity();
    group.scale.set(1, 1, 1);
    this.freeSuperBeams.push(group);
  }

  _allocateParticleMesh() {
    const mat = new THREE.MeshBasicMaterial({ color: 0x00f0ff });
    const mesh = new THREE.Mesh(this.particleGeo, mat);
    mesh.position.set(0, POOL_PARK_Y, 0);
    mesh.visible = false;
    this.scene.add(mesh);
    this.allParticles.push(mesh);
    return mesh;
  }

  acquireParticleMesh(colorHex) {
    let mesh = this.freeParticles.pop();
    if (!mesh) {
      mesh = this._allocateParticleMesh();
    }
    mesh.material.color.setHex(colorHex);
    mesh.scale.setScalar(1);
    mesh.rotation.set(0, 0, 0);
    mesh.visible = true;
    return mesh;
  }

  releaseParticleMesh(mesh) {
    if (!mesh) return;
    mesh.visible = false;
    mesh.position.set(0, POOL_PARK_Y, 0);
    mesh.scale.setScalar(1);
    this.freeParticles.push(mesh);
  }

  _allocateHexParticleMesh() {
    const mat = new THREE.MeshBasicMaterial({
      color: 0x00f5ff,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(this.hexParticleGeo, mat);
    mesh.position.set(0, POOL_PARK_Y, 0);
    mesh.visible = false;
    this.scene.add(mesh);
    this.allHexParticles.push(mesh);
    return mesh;
  }

  acquireHexParticleMesh(colorHex = 0x00f5ff) {
    let mesh = this.freeHexParticles.pop();
    if (!mesh) {
      mesh = this._allocateHexParticleMesh();
    }
    mesh.material.color.setHex(colorHex);
    mesh.material.opacity = 0.95;
    mesh.scale.setScalar(1);
    mesh.rotation.set(0, 0, 0);
    mesh.visible = true;
    return mesh;
  }

  releaseHexParticleMesh(mesh) {
    if (!mesh) return;
    mesh.visible = false;
    mesh.position.set(0, POOL_PARK_Y, 0);
    mesh.scale.setScalar(1);
    mesh.rotation.set(0, 0, 0);
    this.freeHexParticles.push(mesh);
  }

  _allocateEmpWaveMesh() {
    const group = new THREE.Group();

    const domeMat = this.createEmpDomeMaterial
      ? this.createEmpDomeMaterial()
      : new THREE.MeshBasicMaterial({
          color: 0x00f0ff,
          transparent: true,
          opacity: 0.72,
          blending: THREE.AdditiveBlending,
          side: THREE.DoubleSide,
          depthWrite: false,
        });
    const domeMesh = new THREE.Mesh(this.empDomeGeo, domeMat);
    domeMesh.renderOrder = 24;
    group.add(domeMesh);

    const rimMat = new THREE.MeshBasicMaterial({
      color: 0xb8ffff,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const rimTorus = new THREE.Mesh(this.empRimTorusGeo, rimMat);
    rimTorus.position.z = 0.22;
    rimTorus.renderOrder = 25;
    group.add(rimTorus);

    const trailMat = new THREE.MeshBasicMaterial({
      color: 0x00f0ff,
      transparent: true,
      opacity: 0.7,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const trailTorus = new THREE.Mesh(this.empTrailTorusGeo, trailMat);
    trailTorus.position.z = 0.62;
    trailTorus.renderOrder = 24;
    group.add(trailTorus);

    const waveLight = new THREE.PointLight(0x00f5ff, 0, 56, 1.25);
    waveLight.position.set(0, 0, -0.3);
    group.add(waveLight);

    group.userData = {
      domeMesh,
      domeMat,
      rimTorus,
      rimMat,
      trailTorus,
      trailMat,
      waveLight,
    };

    group.position.set(0, POOL_PARK_Y, 0);
    group.visible = false;
    this.scene.add(group);
    this.allEmpWaves.push(group);
    return group;
  }

  acquireEmpWaveMesh() {
    let group = this.freeEmpWaves.pop();
    if (!group) {
      group = this._allocateEmpWaveMesh();
    }
    group.visible = true;
    group.scale.set(1, 1, 1);
    const ud = group.userData;
    if (ud) {
      if (ud.domeMat && ud.domeMat.uniforms) {
        ud.domeMat.uniforms.uProgress.value = 0;
        ud.domeMat.uniforms.uOpacity.value = 1;
      }
      if (ud.rimMat) ud.rimMat.opacity = 0.95;
      if (ud.trailMat) ud.trailMat.opacity = 0.7;
      if (ud.waveLight) ud.waveLight.intensity = 95;
    }
    return group;
  }

  releaseEmpWaveMesh(group) {
    if (!group) return;
    group.visible = false;
    group.position.set(0, POOL_PARK_Y, 0);
    group.quaternion.identity();
    group.scale.set(1, 1, 1);
    if (group.userData && group.userData.waveLight) {
      group.userData.waveLight.intensity = 0;
    }
    this.freeEmpWaves.push(group);
  }

  /**
   * Returns all currently active enemies back to the pool at y = -10000.
   */
  releaseAllEnemies() {
    while (this.activeEnemies.length > 0) {
      this.releaseEnemy(this.activeEnemies[this.activeEnemies.length - 1]);
    }
  }

  getLevelPool(level) {
    const clamped = Math.max(1, Math.min(3, Math.floor(level || 1)));
    return this.levelPools[clamped];
  }

  getLevelEnemyKinds(level) {
    const lp = this.getLevelPool(level);
    return {
      regular: [...lp.regular],
      boss: lp.boss,
    };
  }

  getEnemyBasePoints(kind) {
    const def = ENEMY_REGISTRY[kind];
    return def ? def.config.basePoints : 120;
  }

  getStats() {
    /** @type {Record<string, { active: number; pooled: number; total: number }>} */
    const byKind = {};
    for (const kind of Object.keys(this.freeEnemies)) {
      const pooled = this.freeEnemies[kind].length;
      const total = this.allEnemies.filter((e) => e.kind === kind).length;
      byKind[kind] = {
        active: total - pooled,
        pooled,
        total,
      };
    }

    /** @type {Record<string, { regular: string[]; boss: string; active: number; pooled: number; total: number }>} */
    const byLevel = {};
    for (const lvlKey of Object.keys(this.levelPools)) {
      const lp = this.levelPools[lvlKey];
      const kinds = [...lp.regular, lp.boss];
      let active = 0;
      let pooled = 0;
      let total = 0;
      for (const k of kinds) {
        if (byKind[k]) {
          active += byKind[k].active;
          pooled += byKind[k].pooled;
          total += byKind[k].total;
        }
      }
      byLevel[lvlKey] = {
        regular: [...lp.regular],
        boss: lp.boss,
        active,
        pooled,
        total,
      };
    }

    return {
      preloaded: this.preloaded,
      parkY: POOL_PARK_Y,
      enemies: {
        active: this.activeEnemies.length,
        pooled: this.allEnemies.length - this.activeEnemies.length,
        total: this.allEnemies.length,
        byKind,
        byLevel,
      },
      particles: {
        active: this.allParticles.length - this.freeParticles.length,
        pooled: this.freeParticles.length,
        total: this.allParticles.length,
      },
      hexParticles: {
        active: this.allHexParticles.length - this.freeHexParticles.length,
        pooled: this.freeHexParticles.length,
        total: this.allHexParticles.length,
      },
    };
  }
}

export const Pool0 = ObjectPoolManager;
export default ObjectPoolManager;
