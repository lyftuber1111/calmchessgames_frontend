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

// Module-level scratch objects for zero-GC frustum / FOV checks
const SCRATCH_SPHERE = new THREE.Sphere();
const SCRATCH_VEC = new THREE.Vector3();

function setObjectPoolState(obj, active, poolCategory, sfxOwnerId = null) {
  if (!obj) return;
  if (!obj.userData) obj.userData = {};
  let state = obj.userData.poolState;
  if (!state) {
    state = {
      poolCategory,
      active: false,
      inPool: true,
      physicsEnabled: false,
      movementEnabled: false,
      vfxEnabled: false,
      sfxEnabled: false,
      sfxOwnerId,
      parkY: POOL_PARK_Y,
    };
    obj.userData.poolState = state;
  }
  state.poolCategory = poolCategory;
  state.active = active;
  state.inPool = !active;
  state.physicsEnabled = active;
  state.movementEnabled = active;
  state.vfxEnabled = active;
  state.sfxEnabled = active;
  if (sfxOwnerId !== null) {
    state.sfxOwnerId = sfxOwnerId;
  }
  state.parkY = POOL_PARK_Y;
}

/**
 * Merges two simple indexed BufferGeometries into one static BufferGeometry
 * so rapid-fire player bolts render in a single draw call instead of 3 PBR draw calls.
 */
function mergeSimpleGeometries(geometries) {
  let totalVerts = 0;
  let totalIndices = 0;
  for (const g of geometries) {
    totalVerts += g.attributes.position.count;
    totalIndices += g.index ? g.index.count : g.attributes.position.count;
  }

  const positions = new Float32Array(totalVerts * 3);
  const indices = new Uint16Array(totalIndices);
  let vertOffset = 0;
  let idxOffset = 0;

  for (const g of geometries) {
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const dst = (vertOffset + i) * 3;
      positions[dst] = pos.getX(i);
      positions[dst + 1] = pos.getY(i);
      positions[dst + 2] = pos.getZ(i);
    }
    if (g.index) {
      const srcIdx = g.index;
      for (let i = 0; i < srcIdx.count; i++) {
        indices[idxOffset++] = srcIdx.getX(i) + vertOffset;
      }
    } else {
      for (let i = 0; i < pos.count; i++) {
        indices[idxOffset++] = vertOffset + i;
      }
    }
    vertOffset += pos.count;
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  merged.setIndex(new THREE.BufferAttribute(indices, 1));
  merged.computeBoundingSphere();
  return merged;
}

/**
 * Dedicated Character / Enemy Pool for a specific level + device type.
 * Strictly isolated from EnvironmentPool and ProjectilePool.
 * Parks inactive/destroyed/out-of-FOV enemies at y = -10000 with physics, movement, VFX, and SFX shut OFF,
 * and cycles them back ON when acquired into the player's Field of View.
 */
export class CharacterPool {
  constructor(sceneRoot, assets, poolConfig, options = {}) {
    this.sceneRoot = sceneRoot;
    this.scene = sceneRoot;
    this.assets = assets;
    this.poolConfig = poolConfig;
    this.sfxController = options.sfxController || null;
    this.disableShadows =
      poolConfig.deviceType === 'mobile' || poolConfig.deviceType === 'ar';
    this.freeByKind = {};
    this.totalByKind = {};
    this.all = [];
    this.active = [];
    this.preloaded = false;
    this._allocCounter = 0;

    for (const kind of Object.keys(ENEMY_REGISTRY)) {
      this.freeByKind[kind] = [];
      this.totalByKind[kind] = 0;
    }
  }

  setSfxController(sfxController) {
    this.sfxController = sfxController || null;
    if (this.sfxController) {
      for (let i = 0; i < this.all.length; i++) {
        const enemy = this.all[i];
        this.sfxController.setOwnerSfxEnabled(enemy.sfxOwnerId, Boolean(enemy.active && enemy.sfxEnabled));
      }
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
    if (this.disableShadows) {
      mesh.traverse((child) => {
        if (child.isMesh) {
          child.castShadow = false;
          child.receiveShadow = false;
        }
      });
    }

    const slot = this._allocCounter++;
    const sfxOwnerId = `enemy_L${this.poolConfig.levelNumber}_${this.poolConfig.deviceType}_${kind}_${slot}`;

    const enemy = {
      id: 0,
      kind,
      sfxOwnerId,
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
      spawnGraceTimer: 0,
      active: false,
      inPool: true,
      physicsEnabled: false,
      movementEnabled: false,
      sfxEnabled: false,
      vfxEnabled: false,
    };

    this._park(enemy);
    this.sceneRoot.add(mesh);
    this.all.push(enemy);
    this.totalByKind[kind] = (this.totalByKind[kind] || 0) + 1;
    return enemy;
  }

  _park(enemy) {
    enemy.active = false;
    enemy.inPool = true;
    enemy.physicsEnabled = false;
    enemy.movementEnabled = false;
    enemy.sfxEnabled = false;
    enemy.vfxEnabled = false;
    enemy.spawnGraceTimer = 0;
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
    setObjectPoolState(enemy.mesh, false, 'character', enemy.sfxOwnerId);

    // Shut off any enemy SFX immediately when parked in the pool
    if (this.sfxController) {
      this.sfxController.setOwnerSfxEnabled(enemy.sfxOwnerId, false);
    }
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
    enemy.sfxEnabled = true;
    enemy.vfxEnabled = true;
    enemy.spawnGraceTimer = 0.65;
    enemy.mesh.visible = true;
    setObjectPoolState(enemy.mesh, true, 'character', enemy.sfxOwnerId);

    // Re-enable enemy SFX channel when cycled out of the pool into active play
    if (this.sfxController) {
      this.sfxController.setOwnerSfxEnabled(enemy.sfxOwnerId, true);
    }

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
    enemy.sfxEnabled = false;
    enemy.stunRing.visible = false;
    if (this.sfxController) {
      this.sfxController.setOwnerSfxEnabled(enemy.sfxOwnerId, false);
    }
  }

  releaseAll() {
    while (this.active.length > 0) {
      this.release(this.active[this.active.length - 1]);
    }
  }

  isOutOfView(enemy, ctx, frustum = null) {
    if (enemy.dist < -2.0) return true;
    if (enemy.dist > ctx.wormholeDist + 10) return true;
    if (
      Math.abs(enemy.localX) > ctx.trenchHalfW + 6 ||
      Math.abs(enemy.localY) > ctx.trenchHalfH + 6
    ) {
      return true;
    }
    // Frustum check for close-range enemies that have passed outside the player's camera FOV
    if (frustum && enemy.spawnGraceTimer <= 0 && enemy.dist < 10.0) {
      SCRATCH_SPHERE.center.copy(enemy.mesh.position);
      SCRATCH_SPHERE.radius = Math.max(2.6, enemy.radius * 2.2);
      if (!frustum.intersectsSphere(SCRATCH_SPHERE)) {
        return true;
      }
    }
    return false;
  }

  update(enemy, dt, ctx, frustum = null) {
    if (!enemy.active || enemy.inPool || !enemy.movementEnabled) {
      return 'pooled';
    }
    if (enemy.spawnGraceTimer > 0) {
      enemy.spawnGraceTimer = Math.max(0, enemy.spawnGraceTimer - dt);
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
      return this.isOutOfView(enemy, ctx, frustum) ? 'out_of_fov' : 'alive';
    }

    const def = ENEMY_REGISTRY[enemy.kind];
    const result = def.update(enemy, dt, ctx);
    if (result !== 'alive') {
      return result;
    }

    if (this.isOutOfView(enemy, ctx, frustum)) {
      return 'out_of_fov';
    }
    return 'alive';
  }

  getStats() {
    const byKind = {};
    for (const kind of Object.keys(this.freeByKind)) {
      const total = this.totalByKind[kind] || 0;
      if (total > 0) {
        const pooled = this.freeByKind[kind].length;
        byKind[kind] = {
          active: total - pooled,
          pooled,
          total,
        };
      }
    }
    const active = this.active.length;
    const total = this.all.length;
    return {
      active,
      pooled: total - active,
      total,
      sfxActive: active,
      sfxMuted: total - active,
      parkY: POOL_PARK_Y,
      byKind,
    };
  }
}

/**
 * Large Dedicated Projectile & Combat Special Effects Pool for a specific level + device type.
 * Strictly isolated from CharacterPool and EnvironmentPool.
 * Pre-allocates large capacities for zero-lag rapid fire and explicitly cycles
 * movement, physics, special effects (VFX), and SFX ON when used and OFF when parked at y = -10000.
 */
export class ProjectilePool {
  constructor(sceneRoot, poolConfig, options = {}) {
    this.sceneRoot = sceneRoot;
    this.scene = sceneRoot;
    this.poolConfig = poolConfig;
    this.createEmpDomeMaterial = options.createEmpDomeMaterial || null;
    this.sfxController = options.sfxController || null;
    this.isMobileProfile =
      poolConfig.deviceType === 'mobile' || poolConfig.deviceType === 'ar';
    this.preloaded = false;
    this._allocCounter = 0;

    const palette = poolConfig.projectilePalette || {};

    // Single-draw-call merged 3D Player Plasma Lance (spearhead + tapered core) using fast unlit emissive MeshBasicMaterial
    // Cuts draw calls & PBR shader cost dramatically during rapid fire across Mobile, Desktop, VR, and AR!
    const tipGeo = new THREE.ConeGeometry(0.09, 0.78, 6);
    tipGeo.rotateX(-Math.PI / 2);
    tipGeo.translate(0, 0, 0.85);
    const coreGeo = new THREE.CylinderGeometry(0.058, 0.022, 2.0, 6);
    coreGeo.rotateX(Math.PI / 2);
    coreGeo.translate(0, 0, -0.16);
    this.playerLanceMergedGeo = mergeSimpleGeometries([tipGeo, coreGeo]);
    tipGeo.dispose();
    coreGeo.dispose();

    this.playerLanceWakeGeo = new THREE.ConeGeometry(0.115, 2.35, 6, 1, true);
    this.playerLanceWakeGeo.rotateX(Math.PI / 2);
    this.playerLanceWakeGeo.translate(0, 0, -0.95);

    this.playerBoltMat = new THREE.MeshBasicMaterial({
      color: palette.playerBolt ?? 0x00f0ff,
      fog: false,
    });
    this.playerWakeMat = new THREE.MeshBasicMaterial({
      color: palette.playerBolt ?? 0x00d4ff,
      transparent: true,
      opacity: 0.44,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      fog: false,
    });
    this.parryBoltMat = new THREE.MeshBasicMaterial({
      color: palette.parryBolt ?? 0x70ffff,
      fog: false,
    });

    // True 3D Enemy Unstable Energy Core + Orthogonal Spinning Magenta Wireframe Rings
    this.enemyCoreGeo = new THREE.IcosahedronGeometry(0.26, 0);
    this.enemyCoreMat = this.isMobileProfile
      ? new THREE.MeshBasicMaterial({
          color: palette.enemyBolt ?? 0xff48b0,
          fog: false,
        })
      : new THREE.MeshStandardMaterial({
          color: 0xffd0f5,
          emissive: palette.enemyBolt ?? 0xff1e8a,
          emissiveIntensity: 2.4,
          roughness: 0.2,
          metalness: 0.25,
        });
    this.enemyWireRingGeo = new THREE.TorusGeometry(0.42, 0.028, 5, 12);
    this.enemyWireRingMat = new THREE.MeshBasicMaterial({
      color: 0xff2eb0,
      wireframe: true,
      transparent: true,
      opacity: 0.95,
    });
    this.enemyWireOuterGeo = new THREE.TorusGeometry(0.54, 0.022, 5, 10);
    this.enemyWireOuterMat = new THREE.MeshBasicMaterial({
      color: 0xff70d9,
      wireframe: true,
      transparent: true,
      opacity: 0.82,
    });

    this.enemyRingOuterGeo = new THREE.TorusGeometry(
      0.62,
      0.11,
      this.isMobileProfile ? 7 : 10,
      this.isMobileProfile ? 20 : 28
    );
    this.enemyRingInnerGeo = new THREE.TorusGeometry(
      0.62,
      0.045,
      6,
      this.isMobileProfile ? 16 : 24
    );
    this.enemyRingOuterMat = this.isMobileProfile
      ? new THREE.MeshBasicMaterial({
          color: palette.enemyRingOuter ?? 0xff1e8a,
          fog: false,
        })
      : new THREE.MeshStandardMaterial({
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
    this.timingRingGeo = new THREE.RingGeometry(0.935, 1.0, this.isMobileProfile ? 32 : 48);
    this.superBeamCoreGeo = new THREE.CylinderGeometry(0.055, 0.055, 1.0, 8);
    this.superBeamCoreGeo.rotateX(Math.PI / 2);
    this.superBeamMidGeo = new THREE.CylinderGeometry(0.16, 0.16, 1.0, 10);
    this.superBeamMidGeo.rotateX(Math.PI / 2);
    this.superBeamHaloGeo = new THREE.CylinderGeometry(0.32, 0.32, 1.0, 10);
    this.superBeamHaloGeo.rotateX(Math.PI / 2);
    this.particleGeo = new THREE.BoxGeometry(0.1, 0.1, 0.1);
    this.hexParticleGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.045, 6);
    this.hexParticleGeo.rotateX(Math.PI / 2);
    this.empDomeGeo = new THREE.SphereGeometry(
      1.0,
      this.isMobileProfile ? 20 : 32,
      this.isMobileProfile ? 12 : 18,
      0,
      Math.PI * 2,
      0,
      Math.PI * 0.58
    );
    this.empDomeGeo.rotateX(-Math.PI / 2);
    this.empRimTorusGeo = new THREE.TorusGeometry(0.98, 0.046, 8, this.isMobileProfile ? 32 : 48);
    this.empTrailTorusGeo = new THREE.TorusGeometry(0.92, 0.026, 6, this.isMobileProfile ? 24 : 40);

    // Shared material cache for spark particles (eliminates 200+ duplicate WebGL materials)
    this.particleMatCache = new Map();
    const defaultParticleColors = [
      0x00f0ff,
      0x00f5ff,
      0x88ffff,
      0xffffff,
      0x26e8ff,
      0xff1e8a,
      0xff5400,
      0xffd166,
      0xffb703,
    ];
    for (const hex of defaultParticleColors) {
      this._getSharedParticleMaterial(hex);
    }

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

  setSfxController(sfxController) {
    this.sfxController = sfxController || null;
  }

  _getSharedParticleMaterial(colorHex) {
    let mat = this.particleMatCache.get(colorHex);
    if (!mat) {
      mat = new THREE.MeshBasicMaterial({ color: colorHex, fog: false });
      this.particleMatCache.set(colorHex, mat);
    }
    return mat;
  }

  preload() {
    if (this.preloaded) return;
    const c = this.poolConfig.projectileCounts || {};
    const counts = {
      playerBolt: c.playerBolt ?? (this.isMobileProfile ? 96 : 128),
      parryBolt: c.parryBolt ?? (this.isMobileProfile ? 32 : 40),
      enemyBolt: c.enemyBolt ?? (this.isMobileProfile ? 64 : 80),
      enemyRing: c.enemyRing ?? (this.isMobileProfile ? 28 : 36),
      parryTimingRing: c.parryTimingRing ?? (this.isMobileProfile ? 36 : 48),
      superCyanBeam: c.superCyanBeam ?? (this.isMobileProfile ? 12 : 16),
      particle: c.particle ?? (this.isMobileProfile ? 220 : 280),
      hexParticle: c.hexParticle ?? (this.isMobileProfile ? 72 : 96),
      empWave: c.empWave ?? 6,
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

  _nextSfxOwnerId(kind) {
    return `proj_L${this.poolConfig.levelNumber}_${this.poolConfig.deviceType}_${kind}_${this._allocCounter++}`;
  }

  _parkObj(obj) {
    obj.visible = false;
    obj.position.set(0, POOL_PARK_Y, 0);
    obj.quaternion.identity();
    obj.scale.set(1, 1, 1);

    // Explicitly shut off special effects & sub-mesh VFX states when parked
    const ud = obj.userData;
    if (ud) {
      if (ud.wakeMesh) ud.wakeMesh.visible = false;
      if (ud.coreMesh) {
        ud.coreMesh.scale.setScalar(1);
        ud.coreMesh.rotation.set(0, 0, 0);
      }
      if (ud.wireRings) {
        for (let i = 0; i < ud.wireRings.length; i++) {
          ud.wireRings[i].visible = false;
          ud.wireRings[i].rotation.set(0, 0, 0);
        }
      }
      if (ud.waveLight) {
        ud.waveLight.intensity = 0;
        ud.waveLight.visible = false;
      }
      if (ud.domeMat && ud.domeMat.uniforms) {
        ud.domeMat.uniforms.uOpacity.value = 0;
      }
      if (ud.materials) {
        for (let i = 0; i < ud.materials.length; i++) {
          ud.materials[i].opacity = 0;
        }
      }
    }

    const ownerId = ud?.poolState?.sfxOwnerId || null;
    setObjectPoolState(obj, false, 'projectile', ownerId);
    if (ownerId && this.sfxController) {
      this.sfxController.setOwnerSfxEnabled(ownerId, false);
    }
  }

  _activateObj(obj) {
    obj.visible = true;
    const ud = obj.userData;
    if (ud) {
      if (ud.wakeMesh) ud.wakeMesh.visible = true;
      if (ud.wireRings) {
        for (let i = 0; i < ud.wireRings.length; i++) {
          ud.wireRings[i].visible = true;
        }
        if (ud.wireRings.length >= 2) {
          ud.wireRings[1].rotation.set(Math.PI * 0.5, Math.PI * 0.25, 0);
        }
      }
      if (ud.waveLight) {
        ud.waveLight.visible = !this.isMobileProfile;
      }
    }
    const ownerId = ud?.poolState?.sfxOwnerId || null;
    setObjectPoolState(obj, true, 'projectile', ownerId);
    if (ownerId && this.sfxController) {
      this.sfxController.setOwnerSfxEnabled(ownerId, true);
    }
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
    } else if (this.isMobileProfile) {
      // Single ultra-fast draw call per rapid-fire plasma lance on mobile & AR
      const mat = kind === 'parryBolt' ? this.parryBoltMat : this.playerBoltMat;
      obj = new THREE.Mesh(this.playerLanceMergedGeo, mat);
    } else {
      // Desktop & VR: merged plasma lance + additive wake shell (2 cheap unlit draw calls)
      const group = new THREE.Group();
      const mat = kind === 'parryBolt' ? this.parryBoltMat : this.playerBoltMat;
      const lance = new THREE.Mesh(this.playerLanceMergedGeo, mat);
      const wake = new THREE.Mesh(this.playerLanceWakeGeo, this.playerWakeMat);
      group.add(lance, wake);
      group.userData.wakeMesh = wake;
      obj = group;
    }

    const ownerId = this._nextSfxOwnerId(kind);
    setObjectPoolState(obj, false, 'projectile', ownerId);
    this._parkObj(obj);
    this.sceneRoot.add(obj);
    this.allBolts[kind].push(obj);
    return obj;
  }

  acquireBoltMesh(kind) {
    let mesh = this.freeBolts[kind].pop();
    if (!mesh) mesh = this._allocateBolt(kind);
    mesh.scale.setScalar(1);
    mesh.rotation.set(0, 0, 0);
    this._activateObj(mesh);
    return mesh;
  }

  releaseBoltMesh(kind, mesh) {
    if (!mesh) return;
    if (mesh.userData?.poolState?.inPool) return;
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
    const ownerId = this._nextSfxOwnerId('timingRing');
    setObjectPoolState(mesh, false, 'projectile', ownerId);
    this._parkObj(mesh);
    this.sceneRoot.add(mesh);
    this.allTimingRings.push(mesh);
    return mesh;
  }

  acquireTimingRingMesh() {
    let mesh = this.freeTimingRings.pop();
    if (!mesh) mesh = this._allocateTimingRing();
    mesh.scale.setScalar(2.4);
    mesh.material.color.setHex(0xffffff);
    mesh.material.opacity = 0.92;
    this._activateObj(mesh);
    return mesh;
  }

  releaseTimingRingMesh(mesh) {
    if (!mesh) return;
    if (mesh.userData?.poolState?.inPool) return;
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
    const ownerId = this._nextSfxOwnerId('superBeam');
    setObjectPoolState(group, false, 'projectile', ownerId);
    this._parkObj(group);
    this.sceneRoot.add(group);
    this.allSuperBeams.push(group);
    return group;
  }

  acquireSuperBeamMesh() {
    let group = this.freeSuperBeams.pop();
    if (!group) group = this._allocateSuperBeam();
    group.scale.set(1, 1, 1);
    const mats = group.userData.materials;
    if (mats) {
      mats[0].opacity = 1.0;
      mats[1].opacity = 0.88;
      mats[2].opacity = 0.42;
    }
    this._activateObj(group);
    return group;
  }

  releaseSuperBeamMesh(group) {
    if (!group) return;
    if (group.userData?.poolState?.inPool) return;
    this._parkObj(group);
    this.freeSuperBeams.push(group);
  }

  _allocateParticle() {
    const mesh = new THREE.Mesh(this.particleGeo, this._getSharedParticleMaterial(0x00f0ff));
    const ownerId = this._nextSfxOwnerId('particle');
    setObjectPoolState(mesh, false, 'projectile', ownerId);
    this._parkObj(mesh);
    this.sceneRoot.add(mesh);
    this.allParticles.push(mesh);
    return mesh;
  }

  acquireParticleMesh(colorHex) {
    let mesh = this.freeParticles.pop();
    if (!mesh) mesh = this._allocateParticle();
    mesh.material = this._getSharedParticleMaterial(colorHex);
    mesh.scale.setScalar(1);
    mesh.rotation.set(0, 0, 0);
    this._activateObj(mesh);
    return mesh;
  }

  releaseParticleMesh(mesh) {
    if (!mesh) return;
    if (mesh.userData?.poolState?.inPool) return;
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
    const ownerId = this._nextSfxOwnerId('hexParticle');
    setObjectPoolState(mesh, false, 'projectile', ownerId);
    this._parkObj(mesh);
    this.sceneRoot.add(mesh);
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
    this._activateObj(mesh);
    return mesh;
  }

  releaseHexParticleMesh(mesh) {
    if (!mesh) return;
    if (mesh.userData?.poolState?.inPool) return;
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

    const waveLight = this.isMobileProfile
      ? null
      : new THREE.PointLight(0x00f5ff, 0, 56, 1.25);
    if (waveLight) {
      waveLight.position.set(0, 0, -0.3);
      group.add(waveLight);
    }

    const ownerId = this._nextSfxOwnerId('empWave');
    group.userData = {
      domeMesh,
      domeMat,
      rimTorus,
      rimMat,
      trailTorus,
      trailMat,
      waveLight,
    };
    setObjectPoolState(group, false, 'projectile', ownerId);
    this._parkObj(group);
    this.sceneRoot.add(group);
    this.allEmpWaves.push(group);
    return group;
  }

  acquireEmpWaveMesh() {
    let group = this.freeEmpWaves.pop();
    if (!group) group = this._allocateEmpWave();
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
    this._activateObj(group);
    return group;
  }

  releaseEmpWaveMesh(group) {
    if (!group) return;
    if (group.userData?.poolState?.inPool) return;
    this._parkObj(group);
    this.freeEmpWaves.push(group);
  }

  isOutOfView(pos, bounds, frustum = null, radius = 2.0) {
    const wormholeDist = bounds?.wormholeDist ?? 152;
    const halfW = bounds?.trenchHalfW ?? 8.2;
    const halfH = bounds?.trenchHalfH ?? 5.4;
    if (pos.z > 2.5 || pos.z < -(wormholeDist + 14)) return true;
    if (Math.abs(pos.x) > halfW + 8 || Math.abs(pos.y) > halfH + 8) return true;
    // Frustum check for mid/far projectiles that stray completely outside camera FOV
    if (frustum && pos.z < -6.0) {
      SCRATCH_SPHERE.center.copy(pos);
      SCRATCH_SPHERE.radius = Math.max(2.5, radius);
      if (!frustum.intersectsSphere(SCRATCH_SPHERE)) {
        return true;
      }
    }
    return false;
  }

  getStats() {
    const bolts = {};
    let boltActive = 0;
    let boltTotal = 0;
    for (const kind of Object.keys(this.allBolts)) {
      const total = this.allBolts[kind].length;
      const pooled = this.freeBolts[kind].length;
      const active = total - pooled;
      bolts[kind] = { active, pooled, total };
      boltActive += active;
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
      vfxActive: active,
      vfxDisabled: total - active,
      sfxActive: active,
      sfxMuted: total - active,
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
 * Dedicated Scene / Environment Graphics Pool for a specific level + device type.
 * Strictly separate from CharacterPool (enemies) and ProjectilePool (projectiles).
 * Manages modular trench segments, laser array gates, and scene/environment props (megastructures,
 * portal/wormhole props, warp streaks), loading/unloading as they enter/exit the player's Field of View
 * and shutting OFF their SFX, movement, and VFX when parked at y = -10000 and turning them back ON when cycled out.
 */
export class EnvironmentPool {
  constructor(poolConfig, options = {}) {
    this.poolConfig = poolConfig;
    this.sfxController = options.sfxController || null;
    this._allocCounter = 0;

    this.freeTrenchSegments = new Map();
    this.allTrenchSegments = [];
    this.activeTrenchSegments = new Set();

    this.freeLaserArrays = new Map();
    this.allLaserArrays = [];
    this.activeLaserArrays = new Set();

    // General scene/environment graphics & ambient props (megastructures, warp streaks, portal props, etc.)
    this.freeEnvironmentProps = new Map();
    this.allEnvironmentProps = [];
    this.activeEnvironmentProps = new Set();
  }

  setSfxController(sfxController) {
    this.sfxController = sfxController || null;
    if (!this.sfxController) return;
    const syncList = (items) => {
      for (let i = 0; i < items.length; i++) {
        const it = items[i];
        if (it.sfxOwnerId) {
          this.sfxController.setOwnerSfxEnabled(it.sfxOwnerId, Boolean(it.active && it.sfxEnabled));
        }
      }
    };
    syncList(this.allTrenchSegments);
    syncList(this.allLaserArrays);
    syncList(this.allEnvironmentProps);
  }

  _ensureOwnerId(item, prefix) {
    if (!item.sfxOwnerId) {
      item.sfxOwnerId = `env_L${this.poolConfig.levelNumber}_${this.poolConfig.deviceType}_${prefix}_${this._allocCounter++}`;
    }
    return item.sfxOwnerId;
  }

  _parkEnvironmentItem(item, prefix = 'env') {
    const ownerId = this._ensureOwnerId(item, prefix);
    item.active = false;
    item.inPool = true;
    item.physicsEnabled = false;
    item.movementEnabled = false;
    item.vfxEnabled = false;
    item.sfxEnabled = false;
    const obj = item.group || item.object3d || null;
    if (obj) {
      obj.visible = false;
      obj.position.set(0, POOL_PARK_Y, 0);
      obj.quaternion.identity();
      setObjectPoolState(obj, false, 'environment', ownerId);
    }
    if (typeof item.onPark === 'function') {
      item.onPark(item);
    }
    // Shut off environment asset SFX immediately when parked in the pool
    if (this.sfxController) {
      this.sfxController.setOwnerSfxEnabled(ownerId, false);
    }
  }

  _activateEnvironmentItem(item, prefix = 'env') {
    const ownerId = this._ensureOwnerId(item, prefix);
    item.active = true;
    item.inPool = false;
    item.physicsEnabled = true;
    item.movementEnabled = true;
    item.vfxEnabled = true;
    item.sfxEnabled = true;
    const obj = item.group || item.object3d || null;
    if (obj) {
      obj.visible = true;
      setObjectPoolState(obj, true, 'environment', ownerId);
    }
    // Turn environment asset SFX back ON when cycled out of the pool into player FOV
    if (this.sfxController) {
      this.sfxController.setOwnerSfxEnabled(ownerId, true);
    }
    if (typeof item.onActivate === 'function') {
      item.onActivate(item);
    }
  }

  isPositionInFov(worldPos, radius, frustum = null, maxDist = 240) {
    if (!worldPos) return false;
    if (worldPos.z > radius + 12 || worldPos.z < -(maxDist + radius)) return false;
    if (frustum) {
      SCRATCH_SPHERE.center.copy(worldPos);
      SCRATCH_SPHERE.radius = Math.max(2.0, radius);
      return frustum.intersectsSphere(SCRATCH_SPHERE);
    }
    return true;
  }

  registerTrenchSegment(type, seg) {
    if (!this.freeTrenchSegments.has(type)) {
      this.freeTrenchSegments.set(type, []);
    }
    this._parkEnvironmentItem(seg, `seg_${type}`);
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
    this._activateEnvironmentItem(seg, `seg_${type}`);
    this.activeTrenchSegments.add(seg);
    return seg;
  }

  releaseTrenchSegment(seg) {
    if (!seg || seg.inPool) return;
    this.activeTrenchSegments.delete(seg);
    this._parkEnvironmentItem(seg, `seg_${seg.type || 'trench'}`);
    if (!this.freeTrenchSegments.has(seg.type)) {
      this.freeTrenchSegments.set(seg.type, []);
    }
    this.freeTrenchSegments.get(seg.type).push(seg);
  }

  registerLaserArray(pattern, arr) {
    if (!this.freeLaserArrays.has(pattern)) {
      this.freeLaserArrays.set(pattern, []);
    }
    this._parkEnvironmentItem(arr, `laser_${pattern}`);
    this.allLaserArrays.push(arr);
    this.freeLaserArrays.get(pattern).push(arr);
  }

  acquireLaserArray(pattern) {
    const list = this.freeLaserArrays.get(pattern);
    if (!list || list.length === 0) return null;
    const arr = list.pop();
    this._activateEnvironmentItem(arr, `laser_${pattern}`);
    this.activeLaserArrays.add(arr);
    return arr;
  }

  releaseLaserArray(arr) {
    if (!arr || arr.inPool) return;
    this.activeLaserArrays.delete(arr);
    this._parkEnvironmentItem(arr, `laser_${arr.pattern || 'gate'}`);
    if (!this.freeLaserArrays.has(arr.pattern)) {
      this.freeLaserArrays.set(arr.pattern, []);
    }
    this.freeLaserArrays.get(arr.pattern).push(arr);
  }

  registerEnvironmentProp(kind, prop) {
    if (!this.freeEnvironmentProps.has(kind)) {
      this.freeEnvironmentProps.set(kind, []);
    }
    prop.propKind = kind;
    this._parkEnvironmentItem(prop, `prop_${kind}`);
    this.allEnvironmentProps.push(prop);
    this.freeEnvironmentProps.get(kind).push(prop);
  }

  acquireEnvironmentProp(kind) {
    const list = this.freeEnvironmentProps.get(kind);
    if (!list || list.length === 0) return null;
    const prop = list.pop();
    this._activateEnvironmentItem(prop, `prop_${kind}`);
    this.activeEnvironmentProps.add(prop);
    return prop;
  }

  releaseEnvironmentProp(prop) {
    if (!prop || prop.inPool) return;
    const kind = prop.propKind || 'generic';
    this.activeEnvironmentProps.delete(prop);
    this._parkEnvironmentItem(prop, `prop_${kind}`);
    if (!this.freeEnvironmentProps.has(kind)) {
      this.freeEnvironmentProps.set(kind, []);
    }
    this.freeEnvironmentProps.get(kind).push(prop);
  }

  /**
   * Cycles registered scene/environment props into or out of the pool based on
   * whether their world anchor enters or exits the player's camera Field of View.
   */
  syncPropVisibilityWithFov(prop, worldPos, radius, frustum, maxDist = 250) {
    if (!prop) return false;
    const inFov = this.isPositionInFov(worldPos, radius, frustum, maxDist);
    if (inFov && prop.inPool) {
      const list = this.freeEnvironmentProps.get(prop.propKind || 'generic');
      if (list) {
        const idx = list.indexOf(prop);
        if (idx !== -1) list.splice(idx, 1);
      }
      this._activateEnvironmentItem(prop, `prop_${prop.propKind || 'generic'}`);
      this.activeEnvironmentProps.add(prop);
      return true;
    } else if (!inFov && !prop.inPool) {
      this.releaseEnvironmentProp(prop);
      return false;
    }
    return inFov;
  }

  /**
   * Synchronizes an instanced environment asset (e.g., megastructure tower) with the player's FOV,
   * toggling its active/inPool/sfxEnabled/movementEnabled flags cleanly.
   */
  syncInstancedEnvState(entry, x, y, z, radius, frustum, maxDist = 255) {
    SCRATCH_VEC.set(x, y, z);
    const inFov = this.isPositionInFov(SCRATCH_VEC, radius, frustum, maxDist);
    if (inFov && entry.inPool) {
      entry.active = true;
      entry.inPool = false;
      entry.movementEnabled = true;
      entry.sfxEnabled = true;
      if (entry.sfxOwnerId && this.sfxController) {
        this.sfxController.setOwnerSfxEnabled(entry.sfxOwnerId, true);
      }
    } else if (!inFov && !entry.inPool) {
      entry.active = false;
      entry.inPool = true;
      entry.movementEnabled = false;
      entry.sfxEnabled = false;
      if (entry.sfxOwnerId && this.sfxController) {
        this.sfxController.setOwnerSfxEnabled(entry.sfxOwnerId, false);
      }
    }
    return inFov;
  }

  releaseAll() {
    for (const seg of [...this.activeTrenchSegments]) {
      this.releaseTrenchSegment(seg);
    }
    for (const arr of [...this.activeLaserArrays]) {
      this.releaseLaserArray(arr);
    }
    for (const prop of [...this.activeEnvironmentProps]) {
      this.releaseEnvironmentProp(prop);
    }
  }

  getStats() {
    const segTotal = this.allTrenchSegments.length;
    const segActive = this.activeTrenchSegments.size;
    const arrTotal = this.allLaserArrays.length;
    const arrActive = this.activeLaserArrays.size;
    const propTotal = this.allEnvironmentProps.length;
    const propActive = this.activeEnvironmentProps.size;
    const total = segTotal + arrTotal + propTotal;
    const active = segActive + arrActive + propActive;
    return {
      active,
      pooled: total - active,
      total,
      sfxActive: active,
      sfxMuted: total - active,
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
      environmentProps: {
        active: propActive,
        pooled: propTotal - propActive,
        total: propTotal,
      },
    };
  }
}

/**
 * Per-level, per-device Pool Manager uniting 3 strictly separate pools:
 * - characters (enemies) -> dedicated characterRoot, movement & SFX toggled on/off on pool cycle
 * - projectiles (large pool of bolts, rings, beams, particles, EMP waves) -> dedicated projectileRoot, VFX/SFX/movement toggled on/off
 * - environment (modular trench segments, laser arrays, scene props) -> dedicated environmentRoot, FOV load/unload + SFX toggled on/off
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
    this.sfxController = options.sfxController || null;

    // Isolated scene-graph roots so inactive levels are skipped in O(1) by Three.js traversal
    this.levelRoot = new THREE.Group();
    this.levelRoot.name = `PoolRoot_L${this.levelNumber}_${this.deviceType}`;
    this.characterRoot = new THREE.Group();
    this.characterRoot.name = `CharacterPoolRoot_L${this.levelNumber}_${this.deviceType}`;
    this.projectileRoot = new THREE.Group();
    this.projectileRoot.name = `ProjectilePoolRoot_L${this.levelNumber}_${this.deviceType}`;
    this.environmentRoot = new THREE.Group();
    this.environmentRoot.name = `EnvironmentPoolRoot_L${this.levelNumber}_${this.deviceType}`;

    this.levelRoot.add(this.characterRoot, this.projectileRoot, this.environmentRoot);
    this.scene.add(this.levelRoot);

    this.characters = new CharacterPool(this.characterRoot, assets, poolConfig, {
      sfxController: this.sfxController,
    });
    this.projectiles = new ProjectilePool(this.projectileRoot, poolConfig, {
      ...options,
      sfxController: this.sfxController,
    });
    this.environment = new EnvironmentPool(poolConfig, {
      sfxController: this.sfxController,
    });
  }

  get activeEnemies() {
    return this.characters.active;
  }

  setSfxController(sfxController) {
    this.sfxController = sfxController || null;
    this.characters.setSfxController(this.sfxController);
    this.projectiles.setSfxController(this.sfxController);
    this.environment.setSfxController(this.sfxController);
  }

  setLevelActive(isActive) {
    this.levelRoot.visible = Boolean(isActive);
    if (!isActive) {
      this.releaseAll();
    }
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

  updateEnemy(enemy, dt, ctx, frustum = null) {
    return this.characters.update(enemy, dt, ctx, frustum);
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

  isProjectileOutOfView(pos, bounds, frustum = null, radius = 2.0) {
    return this.projectiles.isOutOfView(pos, bounds, frustum, radius);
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
      separatePools: true,
      characters,
      projectiles,
      environment,
      // Backward-compatible aliases
      enemies: {
        active: characters.active,
        pooled: characters.pooled,
        total: characters.total,
        sfxActive: characters.sfxActive,
        sfxMuted: characters.sfxMuted,
        byKind: characters.byKind,
      },
      particles: projectiles.particles,
      hexParticles: projectiles.hexParticles,
    };
  }
}

export default LevelPoolManager;
