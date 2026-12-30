import * as THREE from 'three';
import { POOL_PARK_Y } from '../pools/poolCore';
import type { ArcadeAudio } from './audio';
import {
  buildModularEnemyKitbash,
  buildPrismMicroShard,
  type ModularEnemyArchetype,
  type ModularEnemyRig,
} from './modularEnemies';

export interface ModularCombatCallbacks {
  spawnBurst: (x: number, y: number, z: number, color: number, count: number, speed: number) => void;
  spawnExplosion: (x: number, y: number, z: number, color: number, radius: number) => void;
  spawnHexDisintegration: (x: number, y: number, z: number, color: number) => void;
  addScore: (base: number) => void;
  onKill: () => void;
  damagePlayer: (pos: THREE.Vector3, source: 'projectile' | 'obstacle') => void;
  addSpreadHeat: (amount: number) => void;
  fireEnemyBolt: (origin: THREE.Vector3, speed: number, turnRate: number) => void;
}

interface PooledModularUnit {
  active: boolean;
  id: number;
  archetype: ModularEnemyArchetype;
  rig: ModularEnemyRig;
  hp: number;
  maxHp: number;
  radius: number;
  age: number;
  phase: number;
  laneX: number;
  targetZ: number;
  fireTimer: number;
  // Vanguard Rusher state
  rusherStage: 'rush' | 'hover' | 'retreat' | 'vulnerable';
  rusherTimer: number;
  invulnerable: boolean;
  // Aegis Bastion rotating shield angle
  shieldAngle: number;
  // Siphon Wraith phase-blink & tether state
  blinkCooldown: number;
  blinkGhostTimer: number;
  blinkTargetX: number;
  tetherActive: boolean;
  tetherSeveredCooldown: number;
  // Artillery Mortar Cruiser strike state
  mortarCooldown: number;
  mortarState: 'idle' | 'telegraph' | 'drop';
  mortarTimer: number;
  mortarLaneX: number;
  warnMesh?: THREE.Mesh;
  columnMesh?: THREE.Mesh;
}

interface PooledMicroShard {
  active: boolean;
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  hp: number;
}

const LANE_XS = [-6.0, 0.0, 6.0];

export class ModularEnemyManager {
  private readonly scene: THREE.Scene;
  private readonly audio: ArcadeAudio;
  private readonly cb: ModularCombatCallbacks;
  private readonly units: PooledModularUnit[] = [];
  private readonly shards: PooledMicroShard[] = [];
  private nextId = 5000;
  private readonly tmpVec = new THREE.Vector3();
  private readonly tmpVec2 = new THREE.Vector3();

  constructor(scene: THREE.Scene, audio: ArcadeAudio, cb: ModularCombatCallbacks) {
    this.scene = scene;
    this.audio = audio;
    this.cb = cb;

    // Pre-build separate zero-GC pooled modular enemy archetypes parked at y = -10000
    const counts: Array<[ModularEnemyArchetype, number]> = [
      ['vanguard_rusher', 3],
      ['aegis_bastion', 3],
      ['prism_splitter', 4],
      ['siphon_wraith', 3],
      ['artillery_mortar_cruiser', 2],
    ];

    const warnGeo = new THREE.PlaneGeometry(3.4, 54);
    warnGeo.rotateX(-Math.PI / 2);
    const colGeo = new THREE.CylinderGeometry(1.65, 1.85, 16, 12, 1, true);

    for (const [arch, count] of counts) {
      for (let i = 0; i < count; i++) {
        const rig = buildModularEnemyKitbash(arch);
        rig.group.position.set(0, POOL_PARK_Y, 0);
        rig.group.visible = false;
        scene.add(rig.group);
        if (rig.phaseGhost) {
          rig.phaseGhost.position.set(0, POOL_PARK_Y, 0);
          rig.phaseGhost.visible = false;
          scene.add(rig.phaseGhost);
        }

        let warnMesh: THREE.Mesh | undefined;
        let columnMesh: THREE.Mesh | undefined;
        if (arch === 'artillery_mortar_cruiser') {
          warnMesh = new THREE.Mesh(
            warnGeo,
            new THREE.MeshBasicMaterial({
              color: 0xffd60a,
              transparent: true,
              opacity: 0.45,
              side: THREE.DoubleSide,
              blending: THREE.AdditiveBlending,
              depthWrite: false,
            }),
          );
          warnMesh.position.set(0, POOL_PARK_Y, 0);
          warnMesh.visible = false;
          scene.add(warnMesh);

          columnMesh = new THREE.Mesh(
            colGeo,
            new THREE.MeshBasicMaterial({
              color: new THREE.Color(0xffc81f).multiplyScalar(1.8),
              toneMapped: false,
              transparent: true,
              opacity: 0.72,
              side: THREE.DoubleSide,
              blending: THREE.AdditiveBlending,
              depthWrite: false,
            }),
          );
          columnMesh.position.set(0, POOL_PARK_Y, 0);
          columnMesh.visible = false;
          scene.add(columnMesh);
        }

        this.units.push({
          active: false,
          id: 0,
          archetype: arch,
          rig,
          hp: 6,
          maxHp: 6,
          radius: arch === 'aegis_bastion' ? 2.4 : arch === 'artillery_mortar_cruiser' ? 2.2 : 1.55,
          age: 0,
          phase: Math.random() * Math.PI * 2,
          laneX: 0,
          targetZ: -20,
          fireTimer: 1.8,
          rusherStage: 'rush',
          rusherTimer: 0,
          invulnerable: false,
          shieldAngle: 0,
          blinkCooldown: 2.2,
          blinkGhostTimer: 0,
          blinkTargetX: 0,
          tetherActive: false,
          tetherSeveredCooldown: 0,
          mortarCooldown: 1.4,
          mortarState: 'idle',
          mortarTimer: 0,
          mortarLaneX: 0,
          warnMesh,
          columnMesh,
        });
      }
    }

    // Pre-build 12 pooled Prism Splitter micro-shards parked at y = -10000
    for (let i = 0; i < 12; i++) {
      const mesh = buildPrismMicroShard();
      mesh.position.set(0, POOL_PARK_Y, 0);
      mesh.visible = false;
      scene.add(mesh);
      this.shards.push({
        active: false,
        mesh,
        vel: new THREE.Vector3(),
        life: 0,
        hp: 1.5,
      });
    }
  }

  public spawn(archetype: ModularEnemyArchetype, laneIndex?: number, zStart = -48, sector = 1): boolean {
    const slot = this.units.find((u) => !u.active && u.archetype === archetype);
    if (!slot) return false;

    const lane = laneIndex !== undefined ? LANE_XS[Math.max(0, Math.min(2, laneIndex))] : LANE_XS[Math.floor(Math.random() * 3)];
    slot.active = true;
    slot.id = this.nextId++;
    slot.age = 0;
    slot.laneX = lane;
    slot.invulnerable = archetype === 'vanguard_rusher';
    slot.rusherStage = 'rush';
    slot.rusherTimer = 0;
    slot.shieldAngle = 0;
    slot.blinkCooldown = 2.0;
    slot.blinkGhostTimer = 0;
    slot.tetherActive = false;
    slot.tetherSeveredCooldown = 0;
    slot.mortarCooldown = 0.85;
    slot.mortarState = 'idle';
    slot.mortarTimer = 0;
    slot.fireTimer = 1.6;

    const hpScale = 1 + (sector - 1) * 0.22;
    if (archetype === 'vanguard_rusher') {
      slot.hp = Math.round(5 * hpScale);
      slot.targetZ = -6.5;
      slot.rig.group.position.set(lane, 2.35, zStart);
      slot.rig.group.scale.setScalar(0.75);
    } else if (archetype === 'aegis_bastion') {
      slot.hp = Math.round(10 * hpScale);
      slot.targetZ = -21.5;
      slot.rig.group.position.set(lane, 3.45, zStart);
      slot.rig.group.scale.setScalar(1.0);
    } else if (archetype === 'prism_splitter') {
      slot.hp = Math.round(4 * hpScale);
      slot.targetZ = -18.5;
      slot.rig.group.position.set(lane, 3.1, zStart);
      slot.rig.group.scale.setScalar(1.0);
    } else if (archetype === 'siphon_wraith') {
      slot.hp = Math.round(6 * hpScale);
      slot.targetZ = -20.0;
      slot.rig.group.position.set(lane, 3.0, zStart);
      slot.rig.group.scale.setScalar(1.0);
    } else {
      // artillery_mortar_cruiser flies high above the highway (zero floor clipping!)
      slot.hp = Math.round(9 * hpScale);
      slot.targetZ = -25.0;
      slot.rig.group.position.set(lane, 5.6, zStart);
      slot.rig.group.scale.setScalar(1.0);
    }
    slot.maxHp = slot.hp;
    slot.rig.group.rotation.set(0, 0, 0);
    slot.rig.group.visible = true;
    return true;
  }

  public spawnShowcase(sector = 3): void {
    this.spawn('vanguard_rusher', 1, -34, sector);
    if (sector >= 3) this.spawn('vanguard_rusher', 0, -44, sector); // Staggered pair in Sector 3+
    this.spawn('aegis_bastion', 0, -40, sector);
    this.spawn('prism_splitter', 2, -36, sector);
    this.spawn('siphon_wraith', 2, -46, sector);
    this.spawn('artillery_mortar_cruiser', 1, -48, sector);
  }

  public onPlayerPlasmaDrift(): void {
    // Plasma Drift severs any active Siphon Wraith violet heat tether!
    for (const u of this.units) {
      if (u.active && u.archetype === 'siphon_wraith' && u.tetherActive) {
        u.tetherActive = false;
        u.tetherSeveredCooldown = 3.2;
        if (u.rig.tetherBeam) u.rig.tetherBeam.visible = false;
        this.audio.playWraithTetherSnap();
        this.cb.spawnBurst(u.rig.group.position.x, u.rig.group.position.y, u.rig.group.position.z, 0x00f5ff, 12, 13);
      }
    }
  }

  private parkUnit(u: PooledModularUnit): void {
    u.active = false;
    u.tetherActive = false;
    u.rig.group.visible = false;
    u.rig.group.position.set(0, POOL_PARK_Y, 0);
    if (u.rig.phaseGhost) {
      u.rig.phaseGhost.visible = false;
      u.rig.phaseGhost.position.set(0, POOL_PARK_Y, 0);
    }
    if (u.rig.tetherBeam) u.rig.tetherBeam.visible = false;
    if (u.warnMesh) {
      u.warnMesh.visible = false;
      u.warnMesh.position.set(0, POOL_PARK_Y, 0);
    }
    if (u.columnMesh) {
      u.columnMesh.visible = false;
      u.columnMesh.position.set(0, POOL_PARK_Y, 0);
    }
  }

  private spawnMicroShards(x: number, y: number, z: number): void {
    let spawned = 0;
    for (let i = 0; i < this.shards.length && spawned < 3; i++) {
      const sh = this.shards[i];
      if (sh.active) continue;
      const angle = (spawned / 3) * Math.PI * 2 + Math.random() * 0.4;
      sh.active = true;
      sh.life = 3.6;
      sh.hp = 1.5;
      sh.mesh.position.set(x, y, z);
      sh.mesh.visible = true;
      sh.vel.set(Math.cos(angle) * 7.5, Math.sin(angle) * 2.6, 13.5);
      spawned++;
    }
    this.audio.playPrismSplit();
  }

  public hitWithBolt(
    boltPos: THREE.Vector3,
    damage: number,
    playerX: number,
    isRailPierce: boolean,
  ): boolean {
    // Check micro-shards first
    for (const sh of this.shards) {
      if (!sh.active) continue;
      if (boltPos.distanceTo(sh.mesh.position) <= 1.15) {
        sh.hp -= damage;
        if (sh.hp <= 0) {
          this.cb.spawnBurst(sh.mesh.position.x, sh.mesh.position.y, sh.mesh.position.z, 0xffaa00, 8, 11);
          sh.active = false;
          sh.mesh.visible = false;
          sh.mesh.position.set(0, POOL_PARK_Y, 0);
          this.cb.addScore(220);
          this.audio.playEnemyDestroy(false);
        }
        return true;
      }
    }

    for (const u of this.units) {
      if (!u.active) continue;
      const pos = u.rig.group.position;
      const dist = boltPos.distanceTo(pos);
      if (dist > u.radius + (isRailPierce ? 1.8 : 0.7)) continue;

      if (u.archetype === 'vanguard_rusher') {
        if (u.invulnerable && !isRailPierce) {
          // Dark forward carapace deflects shots with metallic blue sparks!
          this.cb.spawnBurst(pos.x, pos.y + 0.2, pos.z + 1.1, 0x4cc9ff, 10, 12);
          this.audio.playArmorDeflect();
          return true;
        }
        u.hp -= isRailPierce ? damage : damage * 1.8;
        this.cb.spawnBurst(pos.x, pos.y - 0.2, pos.z, 0xffc824, 10, 12);
        if (u.hp <= 0) {
          this.destroyUnit(u, 1250, 0xffc824, true);
          this.audio.playWeakPointCritical();
        } else {
          this.audio.playWeakPointCritical();
        }
        return true;
      }

      if (u.archetype === 'aegis_bastion') {
        // Rotating magenta shield wings block direct shots unless aimed through gap, drifted sideways, or Rail Gun pierced!
        const shieldBlocking = !isRailPierce && Math.abs(Math.sin(u.shieldAngle)) > 0.45 && Math.abs(playerX - pos.x) < 3.4;
        if (shieldBlocking) {
          this.cb.spawnBurst(boltPos.x, boltPos.y, boltPos.z, 0xff2ad4, 10, 11);
          this.audio.playBastionShieldBlock();
          return true;
        }
        u.hp -= damage;
        this.cb.spawnBurst(pos.x, pos.y, pos.z, 0x00f5ff, 9, 11);
        if (u.hp <= 0) {
          this.destroyUnit(u, 1100, 0xff2ad4, true);
        } else {
          this.audio.playEnemyHit(false);
        }
        return true;
      }

      if (u.archetype === 'prism_splitter') {
        const coreDist = Math.hypot(boltPos.x - pos.x, boltPos.y - pos.y);
        if (coreDist <= 0.85 || isRailPierce) {
          // Clean amber core hit vaporizes it!
          this.audio.playPrismVaporize();
          this.destroyUnit(u, 950, 0xffaa00, true);
        } else {
          // Grazing outer shell splits it into 3 fast scattering micro-shards!
          const sx = pos.x;
          const sy = pos.y;
          const sz = pos.z;
          this.parkUnit(u);
          this.cb.spawnHexDisintegration(sx, sy, sz, 0xffaa00);
          this.spawnMicroShards(sx, sy, sz);
        }
        return true;
      }

      // Siphon Wraith or Artillery Mortar Cruiser
      u.hp -= damage;
      this.cb.spawnBurst(pos.x, pos.y, pos.z, u.archetype === 'siphon_wraith' ? 0xc048ff : 0xffc81f, 8, 11);
      if (u.hp <= 0) {
        this.destroyUnit(
          u,
          u.archetype === 'siphon_wraith' ? 1050 : 1150,
          u.archetype === 'siphon_wraith' ? 0xc048ff : 0xffc81f,
          true,
        );
      } else {
        this.audio.playEnemyHit(false);
      }
      return true;
    }

    return false;
  }

  public hitWithRailSegment(origin: THREE.Vector3, end: THREE.Vector3, beamRadius: number, damage: number): number {
    let hits = 0;
    const ab = this.tmpVec.subVectors(end, origin);
    const lenSq = ab.lengthSq();
    if (lenSq < 1e-6) return 0;

    for (const u of this.units) {
      if (!u.active) continue;
      const p = u.rig.group.position;
      const t = THREE.MathUtils.clamp(this.tmpVec2.subVectors(p, origin).dot(ab) / lenSq, 0, 1);
      const closest = this.tmpVec2.copy(origin).addScaledVector(ab, t);
      if (closest.distanceTo(p) <= u.radius + beamRadius) {
        hits++;
        if (u.archetype === 'vanguard_rusher' && u.invulnerable) {
          this.cb.spawnBurst(p.x, p.y, p.z + 0.9, 0x4cc9ff, 12, 14);
          this.audio.playArmorDeflect();
          continue;
        }
        u.hp -= damage;
        if (u.hp <= 0) {
          this.destroyUnit(u, 1100, 0x00f5ff, true);
        }
      }
    }
    return hits;
  }

  private destroyUnit(u: PooledModularUnit, score: number, color: number, playSfx: boolean): void {
    const { x, y, z } = u.rig.group.position;
    this.parkUnit(u);
    this.cb.spawnExplosion(x, y, z, color, 2.8);
    this.cb.spawnHexDisintegration(x, y, z, color);
    if (playSfx) this.audio.playEnemyDestroy(true);
    this.cb.onKill();
    this.cb.addScore(score);
  }

  public update(
    dt: number,
    elapsed: number,
    playerPos: THREE.Vector3,
    cameraZ: number,
    playerDodging: boolean,
  ): void {
    const cullZ = cameraZ + 4.0;

    // Update Prism Splitter micro-shards
    for (const sh of this.shards) {
      if (!sh.active) continue;
      sh.life -= dt;
      sh.mesh.position.addScaledVector(sh.vel, dt);
      sh.mesh.rotation.x += dt * 7;
      sh.mesh.rotation.y += dt * 9;
      if (sh.mesh.position.distanceTo(playerPos) < 1.35 && !playerDodging) {
        this.cb.damagePlayer(sh.mesh.position.clone(), 'projectile');
        sh.life = 0;
      }
      if (sh.life <= 0 || sh.mesh.position.z > cullZ) {
        sh.active = false;
        sh.mesh.visible = false;
        sh.mesh.position.set(0, POOL_PARK_Y, 0);
      }
    }

    for (const u of this.units) {
      if (!u.active) continue;
      u.age += dt;
      const g = u.rig.group;

      // Animate thruster flames
      for (let i = 0; i < u.rig.thrusterFlames.length; i++) {
        u.rig.thrusterFlames[i].scale.z = 0.85 + 0.35 * Math.sin(elapsed * 30 + i * 1.9);
      }

      if (u.archetype === 'vanguard_rusher') {
        // Safe close-quarters clearance: stops cleanly 6.8m ahead (never overlaps player craft or clips floor!)
        const rushStopZ = playerPos.z - 6.8;
        const retreatStopZ = playerPos.z - 10.5;

        if (u.rusherStage === 'rush') {
          u.invulnerable = true;
          g.position.z = Math.min(rushStopZ, g.position.z + 30.0 * dt);
          g.position.x = THREE.MathUtils.lerp(g.position.x, u.laneX, Math.min(1, dt * 6));
          g.position.y = THREE.MathUtils.lerp(g.position.y, 2.25, Math.min(1, dt * 6));
          const progress = THREE.MathUtils.clamp((g.position.z + 44) / (rushStopZ + 44), 0, 1);
          g.scale.setScalar(THREE.MathUtils.lerp(0.75, 1.05, progress));
          g.rotation.x = THREE.MathUtils.lerp(g.rotation.x, THREE.MathUtils.degToRad(10), Math.min(1, dt * 10));
          if (g.position.z >= rushStopZ - 0.12) {
            u.rusherStage = 'hover';
            u.rusherTimer = 1.0; // Exact 1.0-second invulnerable hover
          }
        } else if (u.rusherStage === 'hover') {
          u.invulnerable = true;
          g.position.z = rushStopZ;
          g.position.y = 2.25;
          g.rotation.x = THREE.MathUtils.degToRad(10);
          u.rusherTimer -= dt;
          if (u.rusherTimer <= 0) {
            u.rusherStage = 'retreat';
            u.invulnerable = false;
          }
        } else if (u.rusherStage === 'retreat') {
          u.invulnerable = false;
          g.position.z = Math.max(retreatStopZ, g.position.z - 8.0 * dt);
          g.position.y = THREE.MathUtils.lerp(g.position.y, 2.85, Math.min(1, dt * 8));
          g.rotation.x = THREE.MathUtils.lerp(g.rotation.x, THREE.MathUtils.degToRad(-18), Math.min(1, dt * 10));
          if (g.position.z <= retreatStopZ + 0.08) {
            u.rusherStage = 'vulnerable';
            u.rusherTimer = 3.2;
          }
        } else {
          // Exposed bright amber-gold underside core (-18° backward tilt, high above floor)
          u.invulnerable = false;
          g.position.z = retreatStopZ;
          g.position.y = 2.85;
          g.rotation.x = THREE.MathUtils.degToRad(-18);
          u.rig.coreMesh.scale.setScalar(1.15 + 0.25 * Math.sin(elapsed * 22));
          u.rusherTimer -= dt;
          if (u.rusherTimer <= 0) {
            // Peel away smoothly upward and recycle (never flies through player face)
            g.position.y += 14 * dt;
            g.position.z -= 18 * dt;
            if (g.position.y > 14) {
              this.parkUnit(u);
              continue;
            }
          }
        }
      } else if (u.archetype === 'aegis_bastion') {
        if (g.position.z < u.targetZ) g.position.z = Math.min(u.targetZ, g.position.z + 16 * dt);
        g.position.z = Math.min(g.position.z, playerPos.z - 15.0);
        g.position.x = THREE.MathUtils.clamp(u.laneX + Math.sin(u.age * 1.1 + u.phase) * 3.2, -7.8, 7.8);
        // 2.05m rotating shield wings need y >= 3.45m so bottom wing tip stays >1.2m clear of floor!
        g.position.y = 3.55 + Math.sin(u.age * 2.2 + u.phase) * 0.28;
        u.shieldAngle += dt * 1.75;
        if (u.rig.shieldPivot) {
          u.rig.shieldPivot.rotation.z = u.shieldAngle;
        }
        u.fireTimer -= dt;
        if (u.fireTimer <= 0 && g.position.z >= u.targetZ - 2) {
          u.fireTimer = 2.3;
          this.cb.fireEnemyBolt(g.position.clone().add(new THREE.Vector3(0, 0, 1.8)), 22, 0.72);
        }
      } else if (u.archetype === 'prism_splitter') {
        if (g.position.z < u.targetZ) g.position.z = Math.min(u.targetZ, g.position.z + 18 * dt);
        g.position.z = Math.min(g.position.z, playerPos.z - 13.5);
        g.position.x = THREE.MathUtils.clamp(u.laneX + Math.cos(u.age * 1.6 + u.phase) * 3.8, -8.0, 8.0);
        g.position.y = 3.1 + Math.sin(u.age * 2.8 + u.phase) * 0.4;
        g.rotation.y += dt * 1.4;
        g.rotation.x = Math.sin(u.age * 1.8) * 0.25;
        u.rig.coreMesh.scale.setScalar(0.95 + 0.22 * Math.sin(elapsed * 14));
        u.fireTimer -= dt;
        if (u.fireTimer <= 0 && g.position.z >= u.targetZ - 2) {
          u.fireTimer = 2.5;
          this.cb.fireEnemyBolt(g.position.clone().add(new THREE.Vector3(0, 0, 1.2)), 21, 0.65);
        }
      } else if (u.archetype === 'siphon_wraith') {
        if (g.position.z < u.targetZ) g.position.z = Math.min(u.targetZ, g.position.z + 20 * dt);
        g.position.z = Math.min(g.position.z, playerPos.z - 14.5);
        g.position.y = 3.0 + Math.sin(u.age * 3.2 + u.phase) * 0.3;

        // Phase-blink between lanes with 0.35s wireframe cyan ghost at destination before turning solid
        if (u.blinkGhostTimer > 0) {
          u.blinkGhostTimer -= dt;
          if (u.rig.phaseGhost) {
            u.rig.phaseGhost.visible = true;
            u.rig.phaseGhost.position.set(u.blinkTargetX, g.position.y, g.position.z);
          }
          if (u.blinkGhostTimer <= 0) {
            u.laneX = u.blinkTargetX;
            g.position.x = u.laneX;
            if (u.rig.phaseGhost) {
              u.rig.phaseGhost.visible = false;
              u.rig.phaseGhost.position.set(0, POOL_PARK_Y, 0);
            }
            this.cb.spawnBurst(g.position.x, g.position.y, g.position.z, 0x00f5ff, 10, 11);
          }
        } else {
          u.blinkCooldown -= dt;
          if (u.blinkCooldown <= 0 && g.position.z >= u.targetZ - 2) {
            u.blinkCooldown = 3.4;
            const otherLanes = LANE_XS.filter((lx) => Math.abs(lx - u.laneX) > 1.0);
            u.blinkTargetX = otherLanes[Math.floor(Math.random() * otherLanes.length)];
            u.blinkGhostTimer = 0.35; // Exact 0.35-second wireframe cyan destination ghost!
            this.audio.playWraithPhaseBlink(u.blinkTargetX - playerPos.x);
          }
        }

        // Tethered violet beam rapidly increases Spread weapon heat unless severed by Plasma Drift!
        if (u.tetherSeveredCooldown > 0) {
          u.tetherSeveredCooldown -= dt;
          u.tetherActive = false;
        } else if (g.position.z >= u.targetZ - 2 && !playerDodging) {
          u.tetherActive = true;
          this.cb.addSpreadHeat(0.24 * dt);
        } else if (playerDodging && u.tetherActive) {
          this.onPlayerPlasmaDrift();
        }

        if (u.rig.tetherBeam) {
          u.rig.tetherBeam.visible = u.tetherActive;
          if (u.tetherActive) {
            const target = this.tmpVec.set(playerPos.x, playerPos.y + 1.05, playerPos.z);
            const dist = g.position.distanceTo(target);
            u.rig.tetherBeam.position.set(0, 0.08, 1.4);
            u.rig.tetherBeam.scale.set(1, 1, Math.max(1, dist - 1.4));
            u.rig.tetherBeam.lookAt(target);
          }
        }
      } else {
        // artillery_mortar_cruiser: hovers 5.0m above highway, paints yellow warning line 1.2s before dropping vertical orbital plasma column!
        if (g.position.z < u.targetZ) g.position.z = Math.min(u.targetZ, g.position.z + 15 * dt);
        g.position.y = 5.0 + Math.sin(u.age * 2.0 + u.phase) * 0.22;
        g.position.x = THREE.MathUtils.lerp(g.position.x, u.laneX, Math.min(1, dt * 2.5));

        if (u.mortarState === 'idle') {
          u.mortarCooldown -= dt;
          if (u.mortarCooldown <= 0 && g.position.z >= u.targetZ - 3) {
            u.mortarState = 'telegraph';
            u.mortarTimer = 1.2; // Exact 1.2-second glowing yellow warning line!
            // Target nearest lane to player so player reads track & switches lanes
            u.mortarLaneX = LANE_XS.reduce((best, lx) => (Math.abs(lx - playerPos.x) < Math.abs(best - playerPos.x) ? lx : best), 0);
            u.laneX = u.mortarLaneX;
            if (u.warnMesh) {
              u.warnMesh.position.set(u.mortarLaneX, 0.09, -8);
              u.warnMesh.visible = true;
            }
            this.audio.playArtilleryHum(u.mortarLaneX - playerPos.x);
          }
        } else if (u.mortarState === 'telegraph') {
          u.mortarTimer -= dt;
          if (u.warnMesh) {
            (u.warnMesh.material as THREE.MeshBasicMaterial).opacity = 0.35 + 0.45 * Math.abs(Math.sin(elapsed * 22));
          }
          if (u.mortarTimer <= 0) {
            u.mortarState = 'drop';
            u.mortarTimer = 0.85;
            if (u.warnMesh) u.warnMesh.visible = false;
            if (u.columnMesh) {
              u.columnMesh.position.set(u.mortarLaneX, 8.0, playerPos.z - 2.0);
              u.columnMesh.visible = true;
            }
            this.audio.playOrbitalMortarDrop(u.mortarLaneX - playerPos.x);
            this.cb.spawnBurst(u.mortarLaneX, 0.6, playerPos.z - 2.0, 0xffd60a, 16, 15);
          }
        } else {
          u.mortarTimer -= dt;
          if (u.columnMesh) {
            const s = 0.65 + (u.mortarTimer / 0.85) * 0.65;
            u.columnMesh.scale.set(s, 1, s);
          }
          if (Math.abs(playerPos.x - u.mortarLaneX) < 1.85 && !playerDodging) {
            this.cb.damagePlayer(new THREE.Vector3(u.mortarLaneX, 1.0, playerPos.z), 'obstacle');
          }
          if (u.mortarTimer <= 0) {
            u.mortarState = 'idle';
            u.mortarCooldown = 2.6;
            if (u.columnMesh) {
              u.columnMesh.visible = false;
              u.columnMesh.position.set(0, POOL_PARK_Y, 0);
            }
          }
        }
      }

      if (g.position.z > cullZ || u.age > 34) {
        this.parkUnit(u);
      }
    }
  }

  public getActiveTargets(): Array<{ id: number; kind: string; x: number; y: number; z: number; radius: number }> {
    const out: Array<{ id: number; kind: string; x: number; y: number; z: number; radius: number }> = [];
    for (const u of this.units) {
      if (!u.active) continue;
      out.push({
        id: u.id,
        kind: u.archetype,
        x: u.rig.group.position.x,
        y: u.rig.group.position.y,
        z: u.rig.group.position.z,
        radius: u.radius,
      });
    }
    return out;
  }

  public clearAll(): void {
    for (const u of this.units) this.parkUnit(u);
    for (const sh of this.shards) {
      sh.active = false;
      sh.mesh.visible = false;
      sh.mesh.position.set(0, POOL_PARK_Y, 0);
    }
  }
}
