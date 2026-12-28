import * as THREE from 'three';
import {
  POOL_PARK_Y,
  getSharedGeometries,
  setEnemyOpacity,
  updateStunLightning,
} from '../js/enemy/enemy_shared.js';
import {
  SENTINEL_DRONE_CONFIG,
  createSentinelDroneRig,
  resetSentinelDroneState,
  updateSentinelDrone,
} from '../js/enemy/sentinel_drone.js';
import {
  ENERGY_TORPEDO_CONFIG,
  createEnergyTorpedoRig,
  resetEnergyTorpedoState,
  updateEnergyTorpedo,
} from '../js/enemy/energy_torpedo.js';
import {
  STEALTH_FIGHTER_CONFIG,
  createStealthFighterRig,
  resetStealthFighterState,
  updateStealthFighter,
} from '../js/enemy/stealth_fighter.js';
import {
  INTERCEPTOR_CONFIG,
  createInterceptorRig,
  resetInterceptorState,
  updateInterceptor,
} from '../js/enemy/interceptor.js';
import {
  RAIL_STRIDERS_CONFIG,
  createRailStridersRig,
  resetRailStridersState,
  updateRailStriders,
} from '../js/enemy/rail_striders.js';
import {
  AEGIS_WEAVERS_CONFIG,
  createAegisWeaversRig,
  resetAegisWeaversState,
  updateAegisWeavers,
} from '../js/enemy/aegis_weavers.js';
import {
  SPLITTER_SWARMS_CONFIG,
  createSplitterSwarmsRig,
  resetSplitterSwarmsState,
  updateSplitterSwarms,
} from '../js/enemy/splitter_swarms.js';
import {
  NULL_SIPHONS_CONFIG,
  createNullSiphonsRig,
  resetNullSiphonsState,
  updateNullSiphons,
} from '../js/enemy/null_siphons.js';
import {
  SECTOR_BOSS_CONFIG,
  createSectorBossRig,
  resetSectorBossState,
  updateSectorBoss,
} from '../js/enemy/sector_boss.js';

export { POOL_PARK_Y, setEnemyOpacity };

export const ENEMY_REGISTRY = {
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

function setObjectPoolState(obj, active) {
  if (!obj) return;
  if (!obj.userData) obj.userData = {};
  obj.userData.poolState = {
    active,
    inPool: !active,
    physicsEnabled: active,
    movementEnabled: active,
    parkY: POOL_PARK_Y,
  };
}

/**
 * Dedicated Character Pool for a specific level + device type.
 * Parks inactive/destroyed/out-of-FOV characters at y = -10000 with physics & movement suspended.
 */
export class CharacterPool {
  constructor(scene, assets, poolConfig) {
    this.scene = scene;
    this.assets = assets;
    this.poolConfig = poolConfig;
    this.freeByKind = {};
    this.all = [];
    this.active = [];
    this.preloaded = false;

    for (const kind of Object.keys(ENEMY_REGISTRY)) {
      this.freeByKind[kind] = [];
    }
  }

  preload() {
    if (this.preloaded) return;
    getSharedGeometries();
    const counts = this.poolConfig.characterCounts || {};
    for (const [kind, count] of Object.entries(counts)) {
      if (!ENEMY_REGISTRY[kind] || count <= 0) continue;
      for (let i = 0; i < count; i++) {
        const entry = this._allocate(kind);
        this.freeByKind[kind].push(entry);
      }
    }
    this.preloaded = true;
  }

  _allocate(kind) {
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
      active: false,
      inPool: true,
      physicsEnabled: false,
      movementEnabled: false,
    };

    this._park(enemy);
    this.scene.add(mesh);
    this.all.push(enemy);
    return enemy;
  }

  _park(enemy) {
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
    setObjectPoolState(enemy.mesh, false);
  }

  acquire(kind, id, wave, spawnX, spawnY, spawnDist, speedScale = 1.0) {
    const def = ENEMY_REGISTRY[kind];
    if (!def) {
      throw new Error(`Unknown enemy kind: ${kind}`);
    }
    if (!this.freeByKind[kind]) {
      this.freeByKind[kind] = [];
    }

    let enemy = this.freeByKind[kind].pop();
    if (!enemy) {
      enemy = this._allocate(kind);
    }

    def.resetState(enemy, id, wave, spawnX, spawnY, spawnDist);
    enemy.speed *= speedScale;
    enemy.active = true;
    enemy.inPool = false;
    enemy.physicsEnabled = true;
    enemy.movementEnabled = true;
    enemy.mesh.visible = true;
    setObjectPoolState(enemy.mesh, true);
    this.active.push(enemy);
    return enemy;
  }

  release(enemy) {
    if (!enemy || enemy.inPool) return;
    const idx = this.active.indexOf(enemy);
    if (idx !== -1) {
      this.active.splice(idx, 1);
    }
    this._park(enemy);
    this.freeByKind[enemy.kind].push(enemy);
  }

  detachForDeflection(enemy) {
    if (!enemy || enemy.inPool) return;
    const idx = this.active.indexOf(enemy);
    if (idx !== -1) {
      this.active.splice(idx, 1);
    }
    enemy.active = false;
    enemy.physicsEnabled = false;
    enemy.movementEnabled = false;
    enemy.stunRing.visible = false;
  }

  releaseAll() {
    while (this.active.length > 0) {
      this.release(this.active[this.active.length - 1]);
    }
  }

  isOutOfView(enemy, ctx) {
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

  update(enemy, dt, ctx) {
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
      return this.isOutOfView(enemy, ctx) ? 'out_of_fov' : 'alive';
    }

    const def = ENEMY_REGISTRY[enemy.kind];
    const result = def.update(enemy, dt, ctx);
    if (result !== 'alive') {
      return result;
    }

    if (this.isOutOfView(enemy, ctx)) {
      return 'out_of_fov';
    }
    return 'alive';
  }

  getStats() {
    const byKind = {};
    for (const kind of Object.keys(this.freeByKind)) {
      const pooled = this.freeByKind[kind].length;
      const total = this.all.filter((e) => e.kind === kind).length;
      if (total > 0) {
        byKind[kind] = {
          active: total - pooled,
          pooled,
          total,
        };
      }
    }
    return {
      active: this.active.length,
      pooled: this.all.length - this.active.length,
      total: this.all.length,
      parkY: POOL_PARK_Y,
      byKind,
    };
  }
}

/**
 * Dedicated Projectile & Combat VFX Pool for a specific level + device type.
 * Parks destroyed or out-of-FOV projectiles at y = -10000 with physics & movement suspended.
 */
export class ProjectilePool {
  constructor(scene, poolConfig, options = {}) {
    this.scene = scene;
    this.poolConfig = poolConfig;
    this.createEmpDomeMaterial = options.createEmpDomeMaterial || null;
    this.preloaded = false;

    const palette = poolConfig.projectilePalette || {};
    // Sleek 3D Player Plasma Lance geometries (tapered spearhead + glowing core + tapered wake)
    this.playerLanceTipGeo = new THREE.ConeGeometry(0.085, 0.75, 6);
    this.playerLanceTipGeo.rotateX(-Math.PI / 2);
    this.playerLanceCoreGeo = new THREE.CylinderGeometry(0.055, 0.022, 1.95, 6);
    this.playerLanceCoreGeo.rotateX(Math.PI / 2);
    this.playerLanceWakeGeo = new THREE.ConeGeometry(0.11, 2.4, 6, 1, true);
    this.playerLanceWakeGeo.rotateX(Math.PI / 2);

    this.playerBoltMat = new THREE.MeshStandardMaterial({
      color: 0xd8ffff,
      emissive: palette.playerBolt ?? 0x00f0ff,
      emissiveIntensity: 2.3,
      roughness: 0.15,
      metalness: 0.1,
    });
    this.playerWakeMat = new THREE.MeshBasicMaterial({
      color: palette.playerBolt ?? 0x00d4ff,
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.parryBoltMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: palette.parryBolt ?? 0x00f8ff,
      emissiveIntensity: 2.8,
      roughness: 0.1,
      metalness: 0.1,
    });

    // True 3D Enemy Unstable Energy Core + Orthogonal Spinning Magenta Wireframe Rings
    this.enemyCoreGeo = new THREE.IcosahedronGeometry(0.26, 0);
    this.enemyCoreMat = new THREE.MeshStandardMaterial({
      color: 0xffd0f5,
      emissive: palette.enemyBolt ?? 0xff1e8a,
      emissiveIntensity: 2.4,
      roughness: 0.2,
      metalness: 0.25,
    });
    this.enemyWireRingGeo = new THREE.TorusGeometry(0.42, 0.028, 6, 14);
    this.enemyWireRingMat = new THREE.MeshBasicMaterial({
      color: 0xff2eb0,
      wireframe: true,
      transparent: true,
      opacity: 0.95,
    });
    this.enemyWireOuterGeo = new THREE.TorusGeometry(0.54, 0.022, 5, 12);
    this.enemyWireOuterMat = new THREE.MeshBasicMaterial({
      color: 0xff70d9,
      wireframe: true,
      transparent: true,
      opacity: 0.82,
    });

    this.enemyRingOuterGeo = new THREE.TorusGeometry(0.62, 0.11, 10, 28);
    this.enemyRingInnerGeo = new THREE.TorusGeometry(0.62, 0.045, 8, 24);
    this.enemyRingOuterMat = new THREE.MeshStandardMaterial({
      color: 0x3b0b2e,
      emissive: palette.enemyRingOuter ?? 0xff1e8a,
      emissiveIntensity: 1.9,
      roughness: 0.22,
      metalness: 0.65,
    });
    this.enemyRingInnerMat = new THREE.MeshBasicMaterial({
      color: palette.enemyRingInner ?? 0xffb8f2,
      wireframe: true,
    });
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
    this.empDomeGeo = new THREE.SphereGeometry(1.0, 32, 18, 0, Math.PI * 2, 0, Math.PI * 0.58);
    this.empDomeGeo.rotateX(-Math.PI / 2);
    this.empRimTorusGeo = new THREE.TorusGeometry(0.98, 0.046, 10, 48);
    this.empTrailTorusGeo = new THREE.TorusGeometry(0.92, 0.026, 8, 40);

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

  preload() {
    if (this.preloaded) return;
    const c = this.poolConfig.projectileCounts || {};
    const counts = {
      playerBolt: c.playerBolt ?? 24,
      parryBolt: c.parryBolt ?? 10,
      enemyBolt: c.enemyBolt ?? 30,
      enemyRing: c.enemyRing ?? 14,
      parryTimingRing: c.parryTimingRing ?? 20,
      superCyanBeam: c.superCyanBeam ?? 6,
      particle: c.particle ?? 120,
      hexParticle: c.hexParticle ?? 56,
      empWave: c.empWave ?? 3,
    };

    for (let i = 0; i < counts.playerBolt; i++) this.freeBolts.playerBolt.push(this._allocateBolt('playerBolt'));
    for (let i = 0; i < counts.parryBolt; i++) this.freeBolts.parryBolt.push(this._allocateBolt('parryBolt'));
    for (let i = 0; i < counts.enemyBolt; i++) this.freeBolts.enemyBolt.push(this._allocateBolt('enemyBolt'));
    for (let i = 0; i < counts.enemyRing; i++) this.freeBolts.enemyRing.push(this._allocateBolt('enemyRing'));
    for (let i = 0; i < counts.parryTimingRing; i++) this.freeTimingRings.push(this._allocateTimingRing());
    for (let i = 0; i < counts.superCyanBeam; i++) this.freeSuperBeams.push(this._allocateSuperBeam());
    for (let i = 0; i < counts.particle; i++) this.freeParticles.push(this._allocateParticle());
    for (let i = 0; i < counts.hexParticle; i++) this.freeHexParticles.push(this._allocateHexParticle());
    for (let i = 0; i < counts.empWave; i++) this.freeEmpWaves.push(this._allocateEmpWave());

    this.preloaded = true;
  }

  _parkObj(obj) {
    obj.visible = false;
    obj.position.set(0, POOL_PARK_Y, 0);
    obj.quaternion.identity();
    obj.scale.set(1, 1, 1);
    setObjectPoolState(obj, false);
  }

  _allocateBolt(kind) {
    let obj;
    if (kind === 'enemyRing') {
      const group = new THREE.Group();
      const outer = new THREE.Mesh(this.enemyRingOuterGeo, this.enemyRingOuterMat);
      const inner = new THREE.Mesh(this.enemyRingInnerGeo, this.enemyRingInnerMat);
      const wire = new THREE.Mesh(this.enemyWireOuterGeo, this.enemyWireOuterMat);
      wire.scale.setScalar(1.35);
      group.add(outer, inner, wire);
      group.userData.wireRings = [inner, wire];
      obj = group;
    } else if (kind === 'enemyBolt') {
      // Pulsing 3D unstable energy core wrapped in orthogonal spinning magenta wireframe rings
      const group = new THREE.Group();
      const core = new THREE.Mesh(this.enemyCoreGeo, this.enemyCoreMat);
      const ringA = new THREE.Mesh(this.enemyWireRingGeo, this.enemyWireRingMat);
      const ringB = new THREE.Mesh(this.enemyWireOuterGeo, this.enemyWireOuterMat);
      ringB.rotation.x = Math.PI * 0.5;
      ringB.rotation.y = Math.PI * 0.25;
      group.add(core, ringA, ringB);
      group.userData.coreMesh = core;
      group.userData.wireRings = [ringA, ringB];
      obj = group;
    } else {
      // Sleek 3D Plasma Lance with tapered spearhead & tapered wake trail
      const group = new THREE.Group();
      const mat = kind === 'parryBolt' ? this.parryBoltMat : this.playerBoltMat;
      const tip = new THREE.Mesh(this.playerLanceTipGeo, mat);
      tip.position.z = 0.85;
      const core = new THREE.Mesh(this.playerLanceCoreGeo, mat);
      core.position.z = -0.15;
      const wake = new THREE.Mesh(this.playerLanceWakeGeo, this.playerWakeMat);
      wake.position.z = -0.95;
      group.add(tip, core, wake);
      obj = group;
    }
    this._parkObj(obj);
    this.scene.add(obj);
    this.allBolts[kind].push(obj);
    return obj;
  }

  acquireBoltMesh(kind) {
    let mesh = this.freeBolts[kind].pop();
    if (!mesh) mesh = this._allocateBolt(kind);
    mesh.visible = true;
    mesh.scale.setScalar(1);
    mesh.rotation.set(0, 0, 0);
    setObjectPoolState(mesh, true);
    return mesh;
  }

  releaseBoltMesh(kind, mesh) {
    if (!mesh) return;
    this._parkObj(mesh);
    if (this.freeBolts[kind]) {
      this.freeBolts[kind].push(mesh);
    }
  }

  _allocateTimingRing() {
    const mat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.96,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(this.timingRingGeo, mat);
    mesh.renderOrder = 22;
    this._parkObj(mesh);
    this.scene.add(mesh);
    this.allTimingRings.push(mesh);
    return mesh;
  }

  acquireTimingRingMesh() {
    let mesh = this.freeTimingRings.pop();
    if (!mesh) mesh = this._allocateTimingRing();
    mesh.visible = true;
    mesh.scale.setScalar(2.4);
    mesh.material.color.setHex(0xffffff);
    mesh.material.opacity = 0.92;
    setObjectPoolState(mesh, true);
    return mesh;
  }

  releaseTimingRingMesh(mesh) {
    if (!mesh) return;
    this._parkObj(mesh);
    this.freeTimingRings.push(mesh);
  }

  _allocateSuperBeam() {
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
    group.add(new THREE.Mesh(this.superBeamHaloGeo, haloMat));
    group.add(new THREE.Mesh(this.superBeamMidGeo, midMat));
    group.add(new THREE.Mesh(this.superBeamCoreGeo, coreMat));
    group.userData.materials = [coreMat, midMat, haloMat];
    group.renderOrder = 18;
    this._parkObj(group);
    this.scene.add(group);
    this.allSuperBeams.push(group);
    return group;
  }

  acquireSuperBeamMesh() {
    let group = this.freeSuperBeams.pop();
    if (!group) group = this._allocateSuperBeam();
    group.visible = true;
    group.scale.set(1, 1, 1);
    const mats = group.userData.materials;
    if (mats) {
      mats[0].opacity = 1.0;
      mats[1].opacity = 0.88;
      mats[2].opacity = 0.42;
    }
    setObjectPoolState(group, true);
    return group;
  }

  releaseSuperBeamMesh(group) {
    if (!group) return;
    this._parkObj(group);
    this.freeSuperBeams.push(group);
  }

  _allocateParticle() {
    const mat = new THREE.MeshBasicMaterial({ color: 0x00f0ff });
    const mesh = new THREE.Mesh(this.particleGeo, mat);
    this._parkObj(mesh);
    this.scene.add(mesh);
    this.allParticles.push(mesh);
    return mesh;
  }

  acquireParticleMesh(colorHex) {
    let mesh = this.freeParticles.pop();
    if (!mesh) mesh = this._allocateParticle();
    mesh.material.color.setHex(colorHex);
    mesh.scale.setScalar(1);
    mesh.rotation.set(0, 0, 0);
    mesh.visible = true;
    setObjectPoolState(mesh, true);
    return mesh;
  }

  releaseParticleMesh(mesh) {
    if (!mesh) return;
    this._parkObj(mesh);
    this.freeParticles.push(mesh);
  }

  _allocateHexParticle() {
    const mat = new THREE.MeshBasicMaterial({
      color: 0x00f5ff,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(this.hexParticleGeo, mat);
    this._parkObj(mesh);
    this.scene.add(mesh);
    this.allHexParticles.push(mesh);
    return mesh;
  }

  acquireHexParticleMesh(colorHex = 0x00f5ff) {
    let mesh = this.freeHexParticles.pop();
    if (!mesh) mesh = this._allocateHexParticle();
    mesh.material.color.setHex(colorHex);
    mesh.material.opacity = 0.95;
    mesh.scale.setScalar(1);
    mesh.rotation.set(0, 0, 0);
    mesh.visible = true;
    setObjectPoolState(mesh, true);
    return mesh;
  }

  releaseHexParticleMesh(mesh) {
    if (!mesh) return;
    this._parkObj(mesh);
    this.freeHexParticles.push(mesh);
  }

  _allocateEmpWave() {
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
    this._parkObj(group);
    this.scene.add(group);
    this.allEmpWaves.push(group);
    return group;
  }

  acquireEmpWaveMesh() {
    let group = this.freeEmpWaves.pop();
    if (!group) group = this._allocateEmpWave();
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
    setObjectPoolState(group, true);
    return group;
  }

  releaseEmpWaveMesh(group) {
    if (!group) return;
    if (group.userData && group.userData.waveLight) {
      group.userData.waveLight.intensity = 0;
    }
    this._parkObj(group);
    this.freeEmpWaves.push(group);
  }

  isOutOfView(pos, bounds) {
    const wormholeDist = bounds?.wormholeDist ?? 152;
    const halfW = bounds?.trenchHalfW ?? 8.2;
    const halfH = bounds?.trenchHalfH ?? 5.4;
    if (pos.z > 2.5 || pos.z < -(wormholeDist + 14)) return true;
    if (Math.abs(pos.x) > halfW + 8 || Math.abs(pos.y) > halfH + 8) return true;
    return false;
  }

  getStats() {
    const bolts = {};
    let boltActive = 0;
    let boltPooled = 0;
    let boltTotal = 0;
    for (const kind of Object.keys(this.allBolts)) {
      const total = this.allBolts[kind].length;
      const pooled = this.freeBolts[kind].length;
      const active = total - pooled;
      bolts[kind] = { active, pooled, total };
      boltActive += active;
      boltPooled += pooled;
      boltTotal += total;
    }

    const timingRings = {
      active: this.allTimingRings.length - this.freeTimingRings.length,
      pooled: this.freeTimingRings.length,
      total: this.allTimingRings.length,
    };
    const superBeams = {
      active: this.allSuperBeams.length - this.freeSuperBeams.length,
      pooled: this.freeSuperBeams.length,
      total: this.allSuperBeams.length,
    };
    const particles = {
      active: this.allParticles.length - this.freeParticles.length,
      pooled: this.freeParticles.length,
      total: this.allParticles.length,
    };
    const hexParticles = {
      active: this.allHexParticles.length - this.freeHexParticles.length,
      pooled: this.freeHexParticles.length,
      total: this.allHexParticles.length,
    };
    const empWaves = {
      active: this.allEmpWaves.length - this.freeEmpWaves.length,
      pooled: this.freeEmpWaves.length,
      total: this.allEmpWaves.length,
    };

    const total =
      boltTotal +
      timingRings.total +
      superBeams.total +
      particles.total +
      hexParticles.total +
      empWaves.total;
    const active =
      boltActive +
      timingRings.active +
      superBeams.active +
      particles.active +
      hexParticles.active +
      empWaves.active;

    return {
      active,
      pooled: total - active,
      total,
      parkY: POOL_PARK_Y,
      bolts,
      timingRings,
      superBeams,
      particles,
      hexParticles,
      empWaves,
    };
  }
}

/**
 * Dedicated Environment Pool for a specific level + device type.
 * Manages modular trench segments and laser array gates, parking inactive/out-of-FOV
 * environment objects at y = -10000 with physics & movement suspended.
 */
export class EnvironmentPool {
  constructor(poolConfig) {
    this.poolConfig = poolConfig;
    this.freeTrenchSegments = new Map();
    this.allTrenchSegments = [];
    this.activeTrenchSegments = new Set();

    this.freeLaserArrays = new Map();
    this.allLaserArrays = [];
    this.activeLaserArrays = new Set();
  }

  _parkEnvironmentItem(item) {
    item.active = false;
    item.inPool = true;
    item.physicsEnabled = false;
    item.movementEnabled = false;
    if (item.group) {
      item.group.visible = false;
      item.group.position.set(0, POOL_PARK_Y, 0);
      item.group.quaternion.identity();
      setObjectPoolState(item.group, false);
    }
  }

  _activateEnvironmentItem(item) {
    item.active = true;
    item.inPool = false;
    item.physicsEnabled = true;
    item.movementEnabled = true;
    if (item.group) {
      item.group.visible = true;
      setObjectPoolState(item.group, true);
    }
  }

  registerTrenchSegment(type, seg) {
    if (!this.freeTrenchSegments.has(type)) {
      this.freeTrenchSegments.set(type, []);
    }
    this._parkEnvironmentItem(seg);
    this.allTrenchSegments.push(seg);
    this.freeTrenchSegments.get(type).push(seg);
  }

  hasFreeTrenchSegment(type) {
    const list = this.freeTrenchSegments.get(type);
    return Boolean(list && list.length > 0);
  }

  acquireTrenchSegment(type) {
    const list = this.freeTrenchSegments.get(type);
    if (!list || list.length === 0) return null;
    const seg = list.pop();
    this._activateEnvironmentItem(seg);
    this.activeTrenchSegments.add(seg);
    return seg;
  }

  releaseTrenchSegment(seg) {
    if (!seg || seg.inPool) return;
    this.activeTrenchSegments.delete(seg);
    this._parkEnvironmentItem(seg);
    if (!this.freeTrenchSegments.has(seg.type)) {
      this.freeTrenchSegments.set(seg.type, []);
    }
    this.freeTrenchSegments.get(seg.type).push(seg);
  }

  registerLaserArray(pattern, arr) {
    if (!this.freeLaserArrays.has(pattern)) {
      this.freeLaserArrays.set(pattern, []);
    }
    this._parkEnvironmentItem(arr);
    this.allLaserArrays.push(arr);
    this.freeLaserArrays.get(pattern).push(arr);
  }

  acquireLaserArray(pattern) {
    const list = this.freeLaserArrays.get(pattern);
    if (!list || list.length === 0) return null;
    const arr = list.pop();
    this._activateEnvironmentItem(arr);
    this.activeLaserArrays.add(arr);
    return arr;
  }

  releaseLaserArray(arr) {
    if (!arr || arr.inPool) return;
    this.activeLaserArrays.delete(arr);
    this._parkEnvironmentItem(arr);
    if (!this.freeLaserArrays.has(arr.pattern)) {
      this.freeLaserArrays.set(arr.pattern, []);
    }
    this.freeLaserArrays.get(arr.pattern).push(arr);
  }

  releaseAll() {
    for (const seg of [...this.activeTrenchSegments]) {
      this.releaseTrenchSegment(seg);
    }
    for (const arr of [...this.activeLaserArrays]) {
      this.releaseLaserArray(arr);
    }
  }

  getStats() {
    const segTotal = this.allTrenchSegments.length;
    const segActive = this.activeTrenchSegments.size;
    const arrTotal = this.allLaserArrays.length;
    const arrActive = this.activeLaserArrays.size;
    const total = segTotal + arrTotal;
    const active = segActive + arrActive;
    return {
      active,
      pooled: total - active,
      total,
      parkY: POOL_PARK_Y,
      trenchSegments: {
        active: segActive,
        pooled: segTotal - segActive,
        total: segTotal,
      },
      laserArrays: {
        active: arrActive,
        pooled: arrTotal - arrActive,
        total: arrTotal,
      },
    };
  }
}

/**
 * Per-level, per-device Pool Manager uniting separate pools for:
 * - characters (enemies)
 * - projectiles (bolts, rings, beams, particles, EMP waves)
 * - environment (modular trench segments, laser arrays)
 */
export class LevelPoolManager {
  constructor(scene, assets, poolConfig, options = {}) {
    this.scene = scene;
    this.assets = assets;
    this.poolConfig = poolConfig;
    this.levelNumber = poolConfig.levelNumber;
    this.levelName = poolConfig.levelName;
    this.deviceType = poolConfig.deviceType;
    this.poolFile = poolConfig.poolFile;
    this.imagesDir = poolConfig.imagesDir;
    this.enemySpeedScale = poolConfig.enemySpeedScale ?? 1.0;
    this.preloaded = false;

    this.characters = new CharacterPool(scene, assets, poolConfig);
    this.projectiles = new ProjectilePool(scene, poolConfig, options);
    this.environment = new EnvironmentPool(poolConfig);
  }

  get activeEnemies() {
    return this.characters.active;
  }

  preload() {
    if (this.preloaded) return;
    this.characters.preload();
    this.projectiles.preload();
    this.preloaded = true;
  }

  // Character pool delegation
  acquireEnemy(kind, id, wave, spawnX, spawnY, spawnDist) {
    return this.characters.acquire(
      kind,
      id,
      wave,
      spawnX,
      spawnY,
      spawnDist,
      this.enemySpeedScale
    );
  }

  releaseEnemy(enemy) {
    this.characters.release(enemy);
  }

  detachEnemyForDeflection(enemy) {
    this.characters.detachForDeflection(enemy);
  }

  updateEnemy(enemy, dt, ctx) {
    return this.characters.update(enemy, dt, ctx);
  }

  releaseAllEnemies() {
    this.characters.releaseAll();
  }

  getEnemyBasePoints(kind) {
    const def = ENEMY_REGISTRY[kind];
    return def ? def.config.basePoints : 120;
  }

  // Projectile pool delegation
  acquireBoltMesh(kind) {
    return this.projectiles.acquireBoltMesh(kind);
  }

  releaseBoltMesh(kind, mesh) {
    this.projectiles.releaseBoltMesh(kind, mesh);
  }

  acquireTimingRingMesh() {
    return this.projectiles.acquireTimingRingMesh();
  }

  releaseTimingRingMesh(mesh) {
    this.projectiles.releaseTimingRingMesh(mesh);
  }

  acquireSuperBeamMesh() {
    return this.projectiles.acquireSuperBeamMesh();
  }

  releaseSuperBeamMesh(group) {
    this.projectiles.releaseSuperBeamMesh(group);
  }

  acquireParticleMesh(colorHex) {
    return this.projectiles.acquireParticleMesh(colorHex);
  }

  releaseParticleMesh(mesh) {
    this.projectiles.releaseParticleMesh(mesh);
  }

  acquireHexParticleMesh(colorHex) {
    return this.projectiles.acquireHexParticleMesh(colorHex);
  }

  releaseHexParticleMesh(mesh) {
    this.projectiles.releaseHexParticleMesh(mesh);
  }

  acquireEmpWaveMesh() {
    return this.projectiles.acquireEmpWaveMesh();
  }

  releaseEmpWaveMesh(group) {
    this.projectiles.releaseEmpWaveMesh(group);
  }

  isProjectileOutOfView(pos, bounds) {
    return this.projectiles.isOutOfView(pos, bounds);
  }

  // Release everything in this level's pools (characters + environment)
  releaseAll() {
    this.characters.releaseAll();
    this.environment.releaseAll();
  }

  getStats() {
    const characters = this.characters.getStats();
    const projectiles = this.projectiles.getStats();
    const environment = this.environment.getStats();

    return {
      preloaded: this.preloaded,
      parkY: POOL_PARK_Y,
      levelNumber: this.levelNumber,
      levelName: this.levelName,
      deviceType: this.deviceType,
      poolFile: this.poolFile,
      imagesDir: this.imagesDir,
      characters,
      projectiles,
      environment,
      // Backward-compatible aliases
      enemies: {
        active: characters.active,
        pooled: characters.pooled,
        total: characters.total,
        byKind: characters.byKind,
      },
      particles: projectiles.particles,
      hexParticles: projectiles.hexParticles,
    };
  }
}

export default LevelPoolManager;
