import * as THREE from 'three';
import {
  buildAegis04GroundTank,
  buildHelios09ArtilleryPiece,
  buildRailStriderSkimmer,
  type AegisTankRig,
  type HeliosArtilleryRig,
  type RailStriderRig,
} from '../src/proceduralCharacters';
import { mergeStaticMeshesByMaterial } from '../src/meshMerge';
import { POOL_PARK_Y } from './poolCore';

interface SparkSlot {
  active: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  scaleStart: number;
  scaleEnd: number;
}

interface ShockSlot {
  active: boolean;
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  scaleStart: number;
  scaleEnd: number;
}

interface HexRingSlot {
  active: boolean;
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  life: number;
  maxLife: number;
  scaleStart: number;
  scaleEnd: number;
}

interface DodgeGhostSlot {
  active: boolean;
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  life: number;
  maxLife: number;
}

interface RailBeamSlot {
  active: boolean;
  group: THREE.Group;
  sideCores: THREE.Mesh[];
  sideHalos: THREE.Mesh[];
  life: number;
  maxLife: number;
}

interface VentConeSlot {
  active: boolean;
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  life: number;
  maxLife: number;
  scaleStart: number;
  scaleEnd: number;
  moveZ: number;
}

const SPARK_POOL_CAPACITY = 144;
const SHOCK_POOL_CAPACITY = 12;
const HEX_RING_POOL_CAPACITY = 24;
const DODGE_GHOST_CAPACITY = 10;
const RAIL_BEAM_CAPACITY = 4;
const VENT_CONE_CAPACITY = 3;

/**
 * Zero-allocation, zero-VRAM-leak VFX Pool parked at y = -10000 when inactive.
 * - Renders up to 144 active spark particles in ONE SINGLE InstancedMesh draw call.
 * - Pre-allocates shockwaves, hex disintegration rings, dodge ghosts, rail beams, and thermal vent cones.
 */
export class VfxPool {
  private readonly sparkMesh: THREE.InstancedMesh;
  private readonly sparkSlots: SparkSlot[] = [];
  private sparkCursor = 0;
  private sparkActiveCount = 0;

  private readonly shockSlots: ShockSlot[] = [];
  private readonly hexRingSlots: HexRingSlot[] = [];
  private readonly dodgeGhostSlots: DodgeGhostSlot[] = [];
  private readonly railBeamSlots: RailBeamSlot[] = [];
  private readonly ventConeSlots: VentConeSlot[] = [];

  private readonly sharedSparkGeo: THREE.OctahedronGeometry;
  private readonly sharedSparkMat: THREE.MeshBasicMaterial;
  private readonly sharedShockGeo: THREE.SphereGeometry;
  private readonly sharedHexRingGeo: THREE.RingGeometry;
  private readonly sharedDodgeGeo: THREE.OctahedronGeometry;
  private readonly sharedRailCoreGeo: THREE.CylinderGeometry;
  private readonly sharedRailHaloGeo: THREE.CylinderGeometry;
  private readonly sharedRailCoreMat: THREE.MeshBasicMaterial;
  private readonly sharedRailHaloMat: THREE.MeshBasicMaterial;
  private readonly sharedVentConeGeo: THREE.ConeGeometry;

  // Scratch math objects (zero per-frame GC allocations)
  private readonly dummyObj = new THREE.Object3D();
  private readonly tmpColor = new THREE.Color();
  private readonly tmpUp = new THREE.Vector3(0, 1, 0);
  private readonly tmpMid = new THREE.Vector3();

  constructor(scene: THREE.Scene) {
    // 1. Instanced Spark Particle Pool (1 draw call for all 144 sparks!)
    this.sharedSparkGeo = new THREE.OctahedronGeometry(0.26, 0);
    this.sharedSparkMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.sparkMesh = new THREE.InstancedMesh(this.sharedSparkGeo, this.sharedSparkMat, SPARK_POOL_CAPACITY);
    this.sparkMesh.frustumCulled = false;
    this.sparkMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

    this.dummyObj.position.set(0, POOL_PARK_Y, 0);
    this.dummyObj.scale.set(0, 0, 0);
    this.dummyObj.updateMatrix();

    for (let i = 0; i < SPARK_POOL_CAPACITY; i++) {
      this.sparkMesh.setMatrixAt(i, this.dummyObj.matrix);
      this.sparkMesh.setColorAt(i, this.tmpColor.setHex(0x00f5ff));
      this.sparkSlots.push({
        active: false,
        pos: new THREE.Vector3(0, POOL_PARK_Y, 0),
        vel: new THREE.Vector3(),
        life: 0,
        maxLife: 0.3,
        scaleStart: 0.75,
        scaleEnd: 0.05,
      });
    }
    this.sparkMesh.instanceMatrix.needsUpdate = true;
    if (this.sparkMesh.instanceColor) this.sparkMesh.instanceColor.needsUpdate = true;
    this.sparkMesh.visible = false;
    scene.add(this.sparkMesh);

    // 2. Explosion Shockwave Pool
    this.sharedShockGeo = new THREE.SphereGeometry(1, 14, 10);
    for (let i = 0; i < SHOCK_POOL_CAPACITY; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xff9e00,
        transparent: true,
        opacity: 0.85,
        wireframe: i % 3 === 0,
      });
      const mesh = new THREE.Mesh(this.sharedShockGeo, mat);
      mesh.position.set(0, POOL_PARK_Y, 0);
      mesh.visible = false;
      scene.add(mesh);
      this.shockSlots.push({
        active: false,
        mesh,
        mat,
        vel: new THREE.Vector3(0, 0.6, 0),
        life: 0,
        maxLife: 0.36,
        scaleStart: 0.35,
        scaleEnd: 2.6,
      });
    }

    // 3. Hex Disintegration Ring Pool
    this.sharedHexRingGeo = new THREE.RingGeometry(0.65, 1.0, 6);
    for (let i = 0; i < HEX_RING_POOL_CAPACITY; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0x00f0ff,
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(this.sharedHexRingGeo, mat);
      mesh.position.set(0, POOL_PARK_Y, 0);
      mesh.visible = false;
      scene.add(mesh);
      this.hexRingSlots.push({
        active: false,
        mesh,
        mat,
        life: 0,
        maxLife: 0.38,
        scaleStart: 0.4,
        scaleEnd: 3.1,
      });
    }

    // 4. Dodge Ghost Pool
    this.sharedDodgeGeo = new THREE.OctahedronGeometry(0.85, 0);
    for (let i = 0; i < DODGE_GHOST_CAPACITY; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0x00f5ff,
        wireframe: true,
        transparent: true,
        opacity: 0.6,
      });
      const mesh = new THREE.Mesh(this.sharedDodgeGeo, mat);
      mesh.position.set(0, POOL_PARK_Y, 0);
      mesh.visible = false;
      scene.add(mesh);
      this.dodgeGhostSlots.push({
        active: false,
        mesh,
        mat,
        life: 0,
        maxLife: 0.24,
      });
    }

    // 5. Rail Beam Pool (shared HDR materials & geometries; supports single & Tri-Beam)
    const beamLen = 95;
    this.sharedRailCoreGeo = new THREE.CylinderGeometry(0.28, 0.28, beamLen, 10);
    this.sharedRailHaloGeo = new THREE.CylinderGeometry(0.76, 0.76, beamLen, 12);
    this.sharedRailCoreMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0xffffff).multiplyScalar(2.1),
      toneMapped: false,
      transparent: true,
      opacity: 0.98,
    });
    this.sharedRailHaloMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0x00f5ff).multiplyScalar(1.6),
      toneMapped: false,
      transparent: true,
      opacity: 0.55,
    });
    for (let i = 0; i < RAIL_BEAM_CAPACITY; i++) {
      const group = new THREE.Group();
      const centerCore = new THREE.Mesh(this.sharedRailCoreGeo, this.sharedRailCoreMat);
      const centerHalo = new THREE.Mesh(this.sharedRailHaloGeo, this.sharedRailHaloMat);
      group.add(centerCore, centerHalo);

      const sideCores: THREE.Mesh[] = [];
      const sideHalos: THREE.Mesh[] = [];
      for (const ox of [-1.15, 1.15]) {
        const sc = new THREE.Mesh(this.sharedRailCoreGeo, this.sharedRailCoreMat);
        const sh = new THREE.Mesh(this.sharedRailHaloGeo, this.sharedRailHaloMat);
        sc.position.x = ox;
        sh.position.x = ox;
        sc.visible = false;
        sh.visible = false;
        group.add(sc, sh);
        sideCores.push(sc);
        sideHalos.push(sh);
      }

      group.position.set(0, POOL_PARK_Y, 0);
      group.visible = false;
      scene.add(group);
      this.railBeamSlots.push({
        active: false,
        group,
        sideCores,
        sideHalos,
        life: 0,
        maxLife: 0.34,
      });
    }

    // 6. Thermal Vent Shock Cone Pool
    this.sharedVentConeGeo = new THREE.ConeGeometry(2.6, 8.5, 16, 1, true);
    this.sharedVentConeGeo.rotateX(-Math.PI / 2);
    for (let i = 0; i < VENT_CONE_CAPACITY; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xffb326,
        transparent: true,
        opacity: 0.65,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(this.sharedVentConeGeo, mat);
      mesh.position.set(0, POOL_PARK_Y, 0);
      mesh.visible = false;
      scene.add(mesh);
      this.ventConeSlots.push({
        active: false,
        mesh,
        mat,
        life: 0,
        maxLife: 0.32,
        scaleStart: 0.45,
        scaleEnd: 1.55,
        moveZ: -16,
      });
    }
  }

  public spawnSpark(x: number, y: number, z: number, colorHex: number, life: number, speed: number): void {
    // Round-robin slot acquisition (zero allocations, gracefully recycles oldest when saturated)
    let chosenIdx = -1;
    for (let n = 0; n < SPARK_POOL_CAPACITY; n++) {
      const idx = (this.sparkCursor + n) % SPARK_POOL_CAPACITY;
      if (!this.sparkSlots[idx].active) {
        chosenIdx = idx;
        this.sparkCursor = (idx + 1) % SPARK_POOL_CAPACITY;
        break;
      }
    }
    if (chosenIdx < 0) return;

    const s = this.sparkSlots[chosenIdx];
    s.active = true;
    s.pos.set(x, y, z);
    const vx = (Math.random() - 0.5) * 2;
    const vy = Math.random() * 1.4;
    const vz = (Math.random() - 0.5) * 2;
    const len = Math.hypot(vx, vy, vz) || 1;
    const mag = speed * (0.4 + Math.random() * 0.7);
    s.vel.set((vx / len) * mag, (vy / len) * mag, (vz / len) * mag);
    s.life = life;
    s.maxLife = life;
    s.scaleStart = 0.75;
    s.scaleEnd = 0.05;

    this.tmpColor.setHex(colorHex);
    this.sparkMesh.setColorAt(chosenIdx, this.tmpColor);
    if (this.sparkMesh.instanceColor) this.sparkMesh.instanceColor.needsUpdate = true;

    this.dummyObj.position.set(x, y, z);
    this.dummyObj.scale.setScalar(s.scaleStart);
    this.dummyObj.updateMatrix();
    this.sparkMesh.setMatrixAt(chosenIdx, this.dummyObj.matrix);
    this.sparkMesh.instanceMatrix.needsUpdate = true;

    this.sparkActiveCount++;
    this.sparkMesh.visible = true;
  }

  public spawnBurst(x: number, y: number, z: number, colorHex: number, count: number, speed: number): void {
    for (let i = 0; i < count; i++) {
      this.spawnSpark(x, y, z, colorHex, 0.28 + Math.random() * 0.25, speed);
    }
  }

  public spawnExplosion(x: number, y: number, z: number, colorHex: number, radius: number): void {
    for (const s of this.shockSlots) {
      if (!s.active) {
        s.active = true;
        s.life = 0.36;
        s.maxLife = 0.36;
        s.scaleStart = 0.35;
        s.scaleEnd = radius;
        s.mat.color.setHex(colorHex);
        s.mat.opacity = 0.85;
        s.mesh.position.set(x, y, z);
        s.mesh.scale.setScalar(0.35);
        s.mesh.visible = true;
        break;
      }
    }
    this.spawnBurst(x, y, z, colorHex, 10, radius * 4.5);
  }

  public spawnHexDisintegration(x: number, y: number, z: number, colorHex: number): void {
    let spawned = 0;
    for (const r of this.hexRingSlots) {
      if (r.active) continue;
      r.active = true;
      r.life = 0.38;
      r.maxLife = 0.38;
      r.scaleStart = 0.4;
      r.scaleEnd = 3.1 + spawned * 0.8;
      r.mat.color.setHex(spawned === 0 ? colorHex : 0x00f0ff);
      r.mat.opacity = 0.85;
      r.mesh.position.set(x, y, z);
      r.mesh.rotation.set(spawned * 0.7, spawned * 1.1, Math.random() * Math.PI);
      r.mesh.scale.setScalar(0.4);
      r.mesh.visible = true;
      spawned++;
      if (spawned >= 2) break;
    }
  }

  public spawnDodgeGhost(x: number, y: number, z: number): void {
    for (const g of this.dodgeGhostSlots) {
      if (!g.active) {
        g.active = true;
        g.life = 0.24;
        g.maxLife = 0.24;
        g.mat.opacity = 0.6;
        g.mesh.position.set(x, y, z);
        g.mesh.scale.setScalar(0.8);
        g.mesh.visible = true;
        return;
      }
    }
  }

  public spawnRailBeam(origin: THREE.Vector3, end: THREE.Vector3, dir: THREE.Vector3, hasTriBeam: boolean): void {
    let slot = this.railBeamSlots.find((s) => !s.active);
    if (!slot) slot = this.railBeamSlots[0];
    slot.active = true;
    slot.life = 0.34;
    slot.maxLife = 0.34;
    for (let i = 0; i < slot.sideCores.length; i++) {
      slot.sideCores[i].visible = hasTriBeam;
      slot.sideHalos[i].visible = hasTriBeam;
    }
    this.tmpMid.addVectors(origin, end).multiplyScalar(0.5);
    slot.group.position.copy(this.tmpMid);
    slot.group.quaternion.setFromUnitVectors(this.tmpUp, dir);
    slot.group.scale.set(1, 1, 1);
    slot.group.visible = true;
  }

  public spawnVentCone(x: number, y: number, z: number): void {
    for (const v of this.ventConeSlots) {
      if (!v.active) {
        v.active = true;
        v.life = 0.32;
        v.maxLife = 0.32;
        v.mat.opacity = 0.65;
        v.mesh.position.set(x, y, z);
        v.mesh.scale.setScalar(v.scaleStart);
        v.mesh.visible = true;
        return;
      }
    }
  }

  public update(dt: number): void {
    // 1. Update Instanced Sparks
    if (this.sparkActiveCount > 0) {
      let remaining = 0;
      for (let i = 0; i < SPARK_POOL_CAPACITY; i++) {
        const s = this.sparkSlots[i];
        if (!s.active) continue;
        s.life -= dt;
        if (s.life <= 0) {
          s.active = false;
          s.pos.set(0, POOL_PARK_Y, 0);
          this.dummyObj.position.set(0, POOL_PARK_Y, 0);
          this.dummyObj.scale.set(0, 0, 0);
          this.dummyObj.updateMatrix();
          this.sparkMesh.setMatrixAt(i, this.dummyObj.matrix);
          continue;
        }
        remaining++;
        const t = 1 - s.life / s.maxLife;
        s.pos.addScaledVector(s.vel, dt);
        this.dummyObj.position.copy(s.pos);
        this.dummyObj.scale.setScalar(s.scaleStart + (s.scaleEnd - s.scaleStart) * t);
        this.dummyObj.updateMatrix();
        this.sparkMesh.setMatrixAt(i, this.dummyObj.matrix);
      }
      this.sparkActiveCount = remaining;
      this.sparkMesh.instanceMatrix.needsUpdate = true;
      if (remaining === 0) {
        this.sparkMesh.visible = false;
      }
    }

    // 2. Shockwaves
    for (const s of this.shockSlots) {
      if (!s.active) continue;
      s.life -= dt;
      if (s.life <= 0) {
        s.active = false;
        s.mesh.visible = false;
        s.mesh.position.set(0, POOL_PARK_Y, 0);
        continue;
      }
      const t = 1 - s.life / s.maxLife;
      s.mesh.position.addScaledVector(s.vel, dt);
      s.mesh.scale.setScalar(s.scaleStart + (s.scaleEnd - s.scaleStart) * t);
      s.mat.opacity = (1 - t) * 0.9;
    }

    // 3. Hex Disintegration Rings
    for (const r of this.hexRingSlots) {
      if (!r.active) continue;
      r.life -= dt;
      if (r.life <= 0) {
        r.active = false;
        r.mesh.visible = false;
        r.mesh.position.set(0, POOL_PARK_Y, 0);
        continue;
      }
      const t = 1 - r.life / r.maxLife;
      r.mesh.scale.setScalar(r.scaleStart + (r.scaleEnd - r.scaleStart) * t);
      r.mat.opacity = (1 - t) * 0.72;
    }

    // 4. Dodge Ghosts
    for (const g of this.dodgeGhostSlots) {
      if (!g.active) continue;
      g.life -= dt;
      if (g.life <= 0) {
        g.active = false;
        g.mesh.visible = false;
        g.mesh.position.set(0, POOL_PARK_Y, 0);
        continue;
      }
      const ratio = g.life / g.maxLife;
      g.mat.opacity = ratio * 0.6;
      g.mesh.scale.setScalar(0.8 + (1 - ratio) * 0.4);
    }

    // 5. Rail Beams
    for (const rb of this.railBeamSlots) {
      if (!rb.active) continue;
      rb.life -= dt;
      if (rb.life <= 0) {
        rb.active = false;
        rb.group.visible = false;
        rb.group.position.set(0, POOL_PARK_Y, 0);
        continue;
      }
      const ratio = rb.life / rb.maxLife;
      rb.group.scale.set(ratio, 1, ratio);
    }

    // 6. Thermal Vent Cones
    for (const v of this.ventConeSlots) {
      if (!v.active) continue;
      v.life -= dt;
      if (v.life <= 0) {
        v.active = false;
        v.mesh.visible = false;
        v.mesh.position.set(0, POOL_PARK_Y, 0);
        continue;
      }
      const t = 1 - v.life / v.maxLife;
      v.mesh.scale.setScalar(v.scaleStart + (v.scaleEnd - v.scaleStart) * t);
      v.mesh.position.z += v.moveZ * dt;
      v.mat.opacity = (1 - t) * 0.72;
    }
  }

  public clearAll(): void {
    if (this.sparkActiveCount > 0) {
      this.dummyObj.position.set(0, POOL_PARK_Y, 0);
      this.dummyObj.scale.set(0, 0, 0);
      this.dummyObj.updateMatrix();
      for (let i = 0; i < SPARK_POOL_CAPACITY; i++) {
        this.sparkSlots[i].active = false;
        this.sparkSlots[i].pos.set(0, POOL_PARK_Y, 0);
        this.sparkMesh.setMatrixAt(i, this.dummyObj.matrix);
      }
      this.sparkMesh.instanceMatrix.needsUpdate = true;
      this.sparkActiveCount = 0;
      this.sparkMesh.visible = false;
    }
    for (const s of this.shockSlots) {
      s.active = false;
      s.mesh.visible = false;
      s.mesh.position.set(0, POOL_PARK_Y, 0);
    }
    for (const r of this.hexRingSlots) {
      r.active = false;
      r.mesh.visible = false;
      r.mesh.position.set(0, POOL_PARK_Y, 0);
    }
    for (const g of this.dodgeGhostSlots) {
      g.active = false;
      g.mesh.visible = false;
      g.mesh.position.set(0, POOL_PARK_Y, 0);
    }
    for (const rb of this.railBeamSlots) {
      rb.active = false;
      rb.group.visible = false;
      rb.group.position.set(0, POOL_PARK_Y, 0);
    }
    for (const v of this.ventConeSlots) {
      v.active = false;
      v.mesh.visible = false;
      v.mesh.position.set(0, POOL_PARK_Y, 0);
    }
  }
}

export interface PooledRailStrider extends RailStriderRig {
  active: boolean;
}
export interface PooledAegisTank extends AegisTankRig {
  active: boolean;
}
export interface PooledHeliosArtillery extends HeliosArtilleryRig {
  active: boolean;
}

/**
 * Pre-allocated pool for procedural showcase enemies (Rail-Strider-Skimmers,
 * AEGIS-04 Ground Tanks, HELIOS-09 Artillery) parked at y = -10000 when inactive.
 * Eliminates runtime geometry construction, scene.add/remove stalls, and VRAM leaks.
 */
export class ProceduralUnitPool {
  private readonly railStriders: PooledRailStrider[] = [];
  private readonly aegisTanks: PooledAegisTank[] = [];
  private readonly heliosArtilleries: PooledHeliosArtillery[] = [];

  constructor(scene: THREE.Scene) {
    // 2 Rail-Strider-Skimmers (one left, one right)
    for (const side of [-1, 1] as const) {
      const rig = buildRailStriderSkimmer(side);
      mergeStaticMeshesByMaterial(rig.group, {
        keepObjects: new Set<THREE.Object3D>([rig.beamMesh, ...rig.legs]),
      });
      rig.group.position.set(0, POOL_PARK_Y, 0);
      rig.group.visible = false;
      scene.add(rig.group);
      this.railStriders.push({ ...rig, active: false });
    }

    // 2 AEGIS-04 Vanguard Heavy Tanks
    for (let i = 0; i < 2; i++) {
      const rig = buildAegis04GroundTank();
      mergeStaticMeshesByMaterial(rig.group, {
        keepObjects: new Set<THREE.Object3D>([rig.turretPivot]),
      });
      mergeStaticMeshesByMaterial(rig.turretPivot, {
        keepObjects: new Set<THREE.Object3D>([rig.shieldArcMesh, ...rig.floatingHexPlates]),
      });
      rig.group.position.set(0, POOL_PARK_Y, 0);
      rig.group.visible = false;
      scene.add(rig.group);
      this.aegisTanks.push({ ...rig, active: false });
    }

    // 2 HELIOS-09 Stationary Artillery Pieces
    for (let i = 0; i < 2; i++) {
      const rig = buildHelios09ArtilleryPiece();
      mergeStaticMeshesByMaterial(rig.group, {
        keepObjects: new Set<THREE.Object3D>([rig.turretPivot]),
      });
      mergeStaticMeshesByMaterial(rig.turretPivot, {
        keepObjects: new Set<THREE.Object3D>([rig.twinBarrels]),
      });
      rig.group.position.set(0, POOL_PARK_Y, 0);
      rig.group.visible = false;
      scene.add(rig.group);
      this.heliosArtilleries.push({ ...rig, active: false });
    }
  }

  public acquireRailStrider(side: -1 | 1): PooledRailStrider | null {
    const slot = this.railStriders.find((r) => !r.active && r.side === side)
      ?? this.railStriders.find((r) => !r.active);
    if (!slot) return null;
    slot.active = true;
    slot.hp = slot.maxHp;
    slot.fireTimer = 1.35;
    slot.beamActiveTimer = 0;
    slot.beamMesh.visible = false;
    slot.group.visible = true;
    return slot;
  }

  public releaseRailStrider(slot: PooledRailStrider): void {
    slot.active = false;
    slot.beamActiveTimer = 0;
    slot.beamMesh.visible = false;
    slot.group.visible = false;
    slot.group.position.set(0, POOL_PARK_Y, 0);
  }

  public acquireAegisTank(): PooledAegisTank | null {
    const slot = this.aegisTanks.find((t) => !t.active);
    if (!slot) return null;
    slot.active = true;
    slot.hp = slot.maxHp;
    slot.shieldCharges = 3;
    slot.shieldArcMesh.visible = true;
    slot.lateralDir = Math.random() < 0.5 ? -1 : 1;
    slot.fireTimer = 1.7;
    slot.age = 0;
    slot.turretPivot.rotation.set(0, 0, 0);
    slot.group.visible = true;
    return slot;
  }

  public releaseAegisTank(slot: PooledAegisTank): void {
    slot.active = false;
    slot.group.visible = false;
    slot.group.position.set(0, POOL_PARK_Y, 0);
  }

  public acquireHeliosArtillery(): PooledHeliosArtillery | null {
    const slot = this.heliosArtilleries.find((h) => !h.active);
    if (!slot) return null;
    slot.active = true;
    slot.hp = slot.maxHp;
    slot.chargeTimer = 1.5;
    slot.recoil = 0;
    slot.age = 0;
    slot.turretPivot.rotation.set(0, 0, 0);
    slot.twinBarrels.position.z = 0.75;
    slot.group.visible = true;
    return slot;
  }

  public releaseHeliosArtillery(slot: PooledHeliosArtillery): void {
    slot.active = false;
    slot.group.visible = false;
    slot.group.position.set(0, POOL_PARK_Y, 0);
  }

  public releaseAll(): void {
    for (const r of this.railStriders) this.releaseRailStrider(r);
    for (const t of this.aegisTanks) this.releaseAegisTank(t);
    for (const h of this.heliosArtilleries) this.releaseHeliosArtillery(h);
  }
}
