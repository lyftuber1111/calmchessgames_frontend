import * as THREE from 'three';
import type { ProceduralPbrTextures } from '../src/textures';
import { ObjectPool, POOL_PARK_Y, type PoolableRecord, type PoolCategoryStats } from './poolCore';

export interface PooledRoadSection extends PoolableRecord {
  group: THREE.Object3D;
  length: number;
  instanceIdx: number;
}

export interface PooledOverheadArch extends PoolableRecord {
  group: THREE.Object3D;
  instanceIdx: number;
}

export interface PooledHazardEmitter extends PoolableRecord {
  group: THREE.Object3D;
  side: -1 | 1;
  instanceIdx: number;
}

interface InstancedSpireSlot {
  active: boolean;
  x: number;
  y: number;
  z: number;
  sx: number;
  sy: number;
  sz: number;
}

interface InstancedDividerSlot {
  active: boolean;
  x: number;
  y: number;
  z: number;
}

/**
 * Prompt c: Separate EnvironmentPools pre-built at game startup for:
 *  - Curved highway road sections (InstancedMesh batched)
 *  - Overhead arches (InstancedMesh batched)
 *  - Layered background spires (InstancedMesh batched -> 1 draw call!)
 *  - Lane dividers (InstancedMesh batched -> 1 draw call!)
 *  - Hazard emitters (InstancedMesh batched)
 * Total draw calls for ALL environment props combined: 8 draw calls!
 * All inactive items park at y = -10000 with visible = false, movementEnabled = false,
 * sfxEnabled = false, and recycle immediately when exiting FOV or passing > 4m behind camera.
 */
export class EnvironmentPools {
  public readonly roadSectionPool: ObjectPool<PooledRoadSection>;
  public readonly overheadArchPool: ObjectPool<PooledOverheadArch>;
  public readonly hazardEmitterPool: ObjectPool<PooledHazardEmitter>;

  public readonly skylineSpireInstancedMesh: THREE.InstancedMesh;
  public readonly laneDividerInstancedMesh: THREE.InstancedMesh;
  private readonly roadCurbInstancedMesh: THREE.InstancedMesh;
  private readonly roadRibInstancedMesh: THREE.InstancedMesh;
  private readonly archOuterInstancedMesh: THREE.InstancedMesh;
  private readonly archInnerInstancedMesh: THREE.InstancedMesh;
  private readonly emitterBodyInstancedMesh: THREE.InstancedMesh;
  private readonly emitterLensInstancedMesh: THREE.InstancedMesh;

  private readonly activeRoadSections: PooledRoadSection[] = [];
  private readonly activeArches: PooledOverheadArch[] = [];
  private readonly activeEmitters: PooledHazardEmitter[] = [];
  private readonly spireSlots: InstancedSpireSlot[] = [];
  private readonly dividerSlots: InstancedDividerSlot[] = [];

  private readonly dummy = new THREE.Object3D();
  private readonly testSphere = new THREE.Sphere(new THREE.Vector3(), 16.0);
  private splineCurveX = 0.00055; // Subtle futuristic curved highway horizon bend
  private splineTiltZ = 0.0;

  public setSplineCurve(curveX: number, tiltZ = 0): void {
    this.splineCurveX = curveX;
    this.splineTiltZ = tiltZ;
  }

  private sampleCurveOffset(z: number): number {
    const dist = Math.max(0, 12.0 - z);
    return this.splineCurveX * dist * dist;
  }

  constructor(
    scene: THREE.Scene,
    pbr: ProceduralPbrTextures,
    sectorAccentMats: THREE.MeshBasicMaterial[],
  ) {
    const roadMat = new THREE.MeshStandardMaterial({
      color: 0x162238,
      map: pbr.titaniumAlbedo,
      normalMap: pbr.titaniumNormal,
      roughnessMap: pbr.titaniumRoughness,
      metalness: 0.72,
      roughness: 0.36,
    });
    const archFrameMat = new THREE.MeshStandardMaterial({
      color: 0x1b263d,
      metalness: 0.8,
      roughness: 0.3,
    });
    const archGlowMat = new THREE.MeshBasicMaterial({
      color: 0x00f0ff,
      transparent: true,
      opacity: 0.72,
    });
    const emitterAccentMat = new THREE.MeshBasicMaterial({
      color: 0xff1e8e,
    });
    sectorAccentMats.push(archGlowMat);

    // 1. Batched InstancedMesh for Curved Highway Road Sections (10 slots)
    const roadCap = 10;
    this.roadCurbInstancedMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.42, 0.34, 18.0), roadMat, roadCap * 2);
    this.roadCurbInstancedMesh.frustumCulled = false;
    this.roadCurbInstancedMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.roadRibInstancedMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(27.2, 0.08, 0.45), archGlowMat, roadCap);
    this.roadRibInstancedMesh.frustumCulled = false;
    this.roadRibInstancedMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    scene.add(this.roadCurbInstancedMesh, this.roadRibInstancedMesh);

    let roadIdx = 0;
    this.roadSectionPool = new ObjectPool<PooledRoadSection>(
      roadCap,
      () => {
        const idx = roadIdx++;
        const group = new THREE.Object3D();
        return {
          active: false,
          physicsSuspended: true,
          movementEnabled: false,
          sfxEnabled: false,
          vfxEnabled: false,
          object3d: group,
          group,
          length: 18.0,
          instanceIdx: idx,
        };
      },
      (item) => this.parkRoadInstance(item.instanceIdx),
    );

    // 2. Batched InstancedMesh for Overhead Tunnel Arches (8 slots)
    const archCap = 8;
    this.archOuterInstancedMesh = new THREE.InstancedMesh(
      new THREE.TorusGeometry(15.6, 0.34, 6, 22, Math.PI),
      archFrameMat,
      archCap,
    );
    this.archOuterInstancedMesh.frustumCulled = false;
    this.archOuterInstancedMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.archInnerInstancedMesh = new THREE.InstancedMesh(
      new THREE.TorusGeometry(15.05, 0.12, 6, 24, Math.PI),
      archGlowMat,
      archCap,
    );
    this.archInnerInstancedMesh.frustumCulled = false;
    this.archInnerInstancedMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    scene.add(this.archOuterInstancedMesh, this.archInnerInstancedMesh);

    let archIdx = 0;
    this.overheadArchPool = new ObjectPool<PooledOverheadArch>(
      archCap,
      () => {
        const idx = archIdx++;
        const group = new THREE.Object3D();
        return {
          active: false,
          physicsSuspended: true,
          movementEnabled: false,
          sfxEnabled: false,
          vfxEnabled: false,
          object3d: group,
          group,
          instanceIdx: idx,
        };
      },
      (item) => this.parkArchInstance(item.instanceIdx),
    );

    // 3. Batched InstancedMesh for Trackside Hazard Emitters (12 slots)
    const emCap = 12;
    this.emitterBodyInstancedMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.95, 2.4, 1.1), archFrameMat, emCap);
    this.emitterBodyInstancedMesh.frustumCulled = false;
    this.emitterBodyInstancedMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.emitterLensInstancedMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.24, 1.6, 0.35), emitterAccentMat, emCap);
    this.emitterLensInstancedMesh.frustumCulled = false;
    this.emitterLensInstancedMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    scene.add(this.emitterBodyInstancedMesh, this.emitterLensInstancedMesh);

    let emIdx = 0;
    this.hazardEmitterPool = new ObjectPool<PooledHazardEmitter>(
      emCap,
      () => {
        const idx = emIdx++;
        const side: -1 | 1 = idx % 2 === 0 ? -1 : 1;
        const group = new THREE.Object3D();
        return {
          active: false,
          physicsSuspended: true,
          movementEnabled: false,
          sfxEnabled: false,
          vfxEnabled: false,
          object3d: group,
          group,
          side,
          instanceIdx: idx,
        };
      },
      (item) => this.parkEmitterInstance(item.instanceIdx),
    );

    // 4. Layered Background Skyline Spires via THREE.InstancedMesh (1 draw call for all 36 spires!)
    const spireCount = 36;
    const spireGeo = new THREE.BoxGeometry(1, 1, 1);
    const spireMat = new THREE.MeshStandardMaterial({
      color: 0x10182b,
      map: pbr.arcologyWindows,
      emissive: new THREE.Color(0x55d8ff),
      emissiveMap: pbr.arcologyWindows,
      emissiveIntensity: 0.72,
      metalness: 0.68,
      roughness: 0.42,
    });
    this.skylineSpireInstancedMesh = new THREE.InstancedMesh(spireGeo, spireMat, spireCount);
    this.skylineSpireInstancedMesh.frustumCulled = false;
    this.skylineSpireInstancedMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < spireCount; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const tier = Math.floor(i / 2);
      const layer = tier % 2;
      const sx = 6.5 + ((tier * 3 + (side > 0 ? 1 : 0)) % 4) * 2.2;
      const sy = (layer === 0 ? 26 : 44) + ((tier * 7 + (side > 0 ? 3 : 0)) % 5) * 8.5;
      const sz = 7.5 + (tier % 3) * 2.4;
      const x = side * ((layer === 0 ? 28 : 48) + ((tier * 5 + (side > 0 ? 2 : 0)) % 4) * 5.2);
      const z = 8 - tier * 10.5;
      this.spireSlots.push({ active: true, x, y: sy * 0.5 - 8, z, sx, sy, sz });
    }
    this.syncSpireMatrices();
    scene.add(this.skylineSpireInstancedMesh);

    // 5. Scrolling Highway Lane Dividers via THREE.InstancedMesh (1 draw call for all 48 glowing dashes!)
    const dividerCount = 48;
    const dividerGeo = new THREE.BoxGeometry(0.16, 0.05, 4.2);
    const dividerMat = new THREE.MeshBasicMaterial({
      color: 0x00f0ff,
      transparent: true,
      opacity: 0.72,
    });
    sectorAccentMats.push(dividerMat);
    this.laneDividerInstancedMesh = new THREE.InstancedMesh(dividerGeo, dividerMat, dividerCount);
    this.laneDividerInstancedMesh.frustumCulled = false;
    this.laneDividerInstancedMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < dividerCount; i++) {
      const laneIdx = i % 2;
      const row = Math.floor(i / 2);
      const x = laneIdx === 0 ? -4.5 : 4.5;
      const z = 12 - row * 7.5;
      this.dividerSlots.push({ active: true, x, y: 0.035, z });
    }
    this.syncDividerMatrices();
    scene.add(this.laneDividerInstancedMesh);

    this.activateInitialLayout();
  }

  private parkRoadInstance(idx: number): void {
    this.dummy.position.set(0, POOL_PARK_Y, 0);
    this.dummy.rotation.set(0, 0, 0);
    this.dummy.scale.set(0, 0, 0);
    this.dummy.updateMatrix();
    this.roadCurbInstancedMesh.setMatrixAt(idx * 2, this.dummy.matrix);
    this.roadCurbInstancedMesh.setMatrixAt(idx * 2 + 1, this.dummy.matrix);
    this.roadRibInstancedMesh.setMatrixAt(idx, this.dummy.matrix);
  }

  private syncRoadInstance(item: PooledRoadSection, visible: boolean): void {
    if (!visible) {
      this.parkRoadInstance(item.instanceIdx);
      return;
    }
    const z = item.group.position.z;
    const cx = this.sampleCurveOffset(z);
    this.dummy.scale.set(1, 1, 1);
    this.dummy.position.set(cx - 13.3, 0.18, z);
    this.dummy.rotation.set(0, 0, 0.18 + this.splineTiltZ);
    this.dummy.updateMatrix();
    this.roadCurbInstancedMesh.setMatrixAt(item.instanceIdx * 2, this.dummy.matrix);

    this.dummy.position.set(cx + 13.3, 0.18, z);
    this.dummy.rotation.set(0, 0, -0.18 + this.splineTiltZ);
    this.dummy.updateMatrix();
    this.roadCurbInstancedMesh.setMatrixAt(item.instanceIdx * 2 + 1, this.dummy.matrix);

    this.dummy.position.set(cx, 0.04, z);
    this.dummy.rotation.set(0, 0, this.splineTiltZ);
    this.dummy.updateMatrix();
    this.roadRibInstancedMesh.setMatrixAt(item.instanceIdx, this.dummy.matrix);
  }

  private parkArchInstance(idx: number): void {
    this.dummy.position.set(0, POOL_PARK_Y, 0);
    this.dummy.rotation.set(0, 0, 0);
    this.dummy.scale.set(0, 0, 0);
    this.dummy.updateMatrix();
    this.archOuterInstancedMesh.setMatrixAt(idx, this.dummy.matrix);
    this.archInnerInstancedMesh.setMatrixAt(idx, this.dummy.matrix);
  }

  private syncArchInstance(item: PooledOverheadArch, visible: boolean): void {
    if (!visible) {
      this.parkArchInstance(item.instanceIdx);
      return;
    }
    const z = item.group.position.z;
    const cx = this.sampleCurveOffset(z);
    this.dummy.rotation.set(0, 0, this.splineTiltZ);
    this.dummy.scale.set(1, 1, 1);
    this.dummy.position.set(cx, 0.4, z);
    this.dummy.updateMatrix();
    this.archOuterInstancedMesh.setMatrixAt(item.instanceIdx, this.dummy.matrix);

    this.dummy.position.set(cx, 0.4, z + 0.25);
    this.dummy.updateMatrix();
    this.archInnerInstancedMesh.setMatrixAt(item.instanceIdx, this.dummy.matrix);
  }

  private parkEmitterInstance(idx: number): void {
    this.dummy.position.set(0, POOL_PARK_Y, 0);
    this.dummy.rotation.set(0, 0, 0);
    this.dummy.scale.set(0, 0, 0);
    this.dummy.updateMatrix();
    this.emitterBodyInstancedMesh.setMatrixAt(idx, this.dummy.matrix);
    this.emitterLensInstancedMesh.setMatrixAt(idx, this.dummy.matrix);
  }

  private syncEmitterInstance(item: PooledHazardEmitter, visible: boolean): void {
    if (!visible) {
      this.parkEmitterInstance(item.instanceIdx);
      return;
    }
    const x = item.group.position.x + this.sampleCurveOffset(item.group.position.z);
    const z = item.group.position.z;
    this.dummy.rotation.set(0, 0, this.splineTiltZ);
    this.dummy.scale.set(1, 1, 1);
    this.dummy.position.set(x, 1.2, z);
    this.dummy.updateMatrix();
    this.emitterBodyInstancedMesh.setMatrixAt(item.instanceIdx, this.dummy.matrix);

    this.dummy.position.set(x - item.side * 0.42, 1.25, z);
    this.dummy.updateMatrix();
    this.emitterLensInstancedMesh.setMatrixAt(item.instanceIdx, this.dummy.matrix);
  }

  public activateInitialLayout(): void {
    this.releaseAllActive();
    for (let i = 0; i < 8; i++) {
      const sec = this.roadSectionPool.acquire();
      sec.group.position.set(0, 0, 12 - i * 18);
      this.activeRoadSections.push(sec);
      this.syncRoadInstance(sec, true);
    }
    for (let i = 0; i < 6; i++) {
      const arch = this.overheadArchPool.acquire();
      arch.group.position.set(0, 0, 6 - i * 24);
      this.activeArches.push(arch);
      this.syncArchInstance(arch, true);
    }
    for (let i = 0; i < 10; i++) {
      const em = this.hazardEmitterPool.acquire();
      const row = Math.floor(i / 2);
      em.group.position.set(em.side * 13.9, 0, 4 - row * 28);
      this.activeEmitters.push(em);
      this.syncEmitterInstance(em, true);
    }
    this.markAllDirty();
  }

  private markAllDirty(): void {
    this.roadCurbInstancedMesh.instanceMatrix.needsUpdate = true;
    this.roadRibInstancedMesh.instanceMatrix.needsUpdate = true;
    this.archOuterInstancedMesh.instanceMatrix.needsUpdate = true;
    this.archInnerInstancedMesh.instanceMatrix.needsUpdate = true;
    this.emitterBodyInstancedMesh.instanceMatrix.needsUpdate = true;
    this.emitterLensInstancedMesh.instanceMatrix.needsUpdate = true;
  }

  private releaseAllActive(): void {
    for (const s of this.activeRoadSections) this.roadSectionPool.release(s);
    this.activeRoadSections.length = 0;
    for (const a of this.activeArches) this.overheadArchPool.release(a);
    this.activeArches.length = 0;
    for (const e of this.activeEmitters) this.hazardEmitterPool.release(e);
    this.activeEmitters.length = 0;
  }

  private syncSpireMatrices(): void {
    for (let i = 0; i < this.spireSlots.length; i++) {
      const s = this.spireSlots[i];
      if (!s.active) {
        this.dummy.position.set(0, POOL_PARK_Y, 0);
        this.dummy.scale.set(0, 0, 0);
      } else {
        this.dummy.position.set(s.x, s.y, s.z);
        this.dummy.scale.set(s.sx, s.sy, s.sz);
      }
      this.dummy.rotation.set(0, 0, 0);
      this.dummy.updateMatrix();
      this.skylineSpireInstancedMesh.setMatrixAt(i, this.dummy.matrix);
    }
    this.skylineSpireInstancedMesh.instanceMatrix.needsUpdate = true;
  }

  private syncDividerMatrices(): void {
    for (let i = 0; i < this.dividerSlots.length; i++) {
      const d = this.dividerSlots[i];
      if (!d.active) {
        this.dummy.position.set(0, POOL_PARK_Y, 0);
        this.dummy.scale.set(0, 0, 0);
      } else {
        this.dummy.position.set(d.x + this.sampleCurveOffset(d.z), d.y, d.z);
        this.dummy.scale.set(1, 1, 1);
      }
      this.dummy.rotation.set(0, 0, this.splineTiltZ);
      this.dummy.updateMatrix();
      this.laneDividerInstancedMesh.setMatrixAt(i, this.dummy.matrix);
    }
    this.laneDividerInstancedMesh.instanceMatrix.needsUpdate = true;
  }

  public update(dt: number, scrollSpeed: number, cameraZ: number, frustum?: THREE.Frustum): void {
    const cullZ = cameraZ + 4.0;

    const roadSpan = this.activeRoadSections.length * 18.0;
    for (let i = 0; i < this.activeRoadSections.length; i++) {
      const sec = this.activeRoadSections[i];
      if (!sec.active || sec.physicsSuspended) continue;
      sec.group.position.z += scrollSpeed * dt;
      if (sec.group.position.z > cullZ) {
        const nextZ = sec.group.position.z - roadSpan;
        this.roadSectionPool.release(sec);
        const fresh = this.roadSectionPool.acquire();
        fresh.group.position.set(0, 0, nextZ);
        this.activeRoadSections[i] = fresh;
        this.syncRoadInstance(fresh, true);
      } else {
        let inFov = true;
        if (frustum) {
          this.testSphere.center.set(0, 0.5, sec.group.position.z);
          this.testSphere.radius = 20.0;
          inFov = frustum.intersectsSphere(this.testSphere);
        }
        sec.sfxEnabled = inFov;
        this.syncRoadInstance(sec, inFov);
      }
    }

    const archSpan = this.activeArches.length * 24.0;
    for (let i = 0; i < this.activeArches.length; i++) {
      const arch = this.activeArches[i];
      if (!arch.active || arch.physicsSuspended) continue;
      arch.group.position.z += scrollSpeed * dt;
      if (arch.group.position.z > cullZ) {
        const nextZ = arch.group.position.z - archSpan;
        this.overheadArchPool.release(arch);
        const fresh = this.overheadArchPool.acquire();
        fresh.group.position.set(0, 0, nextZ);
        this.activeArches[i] = fresh;
        this.syncArchInstance(fresh, true);
      } else {
        let inFov = true;
        if (frustum) {
          this.testSphere.center.set(0, 6.0, arch.group.position.z);
          this.testSphere.radius = 18.0;
          inFov = frustum.intersectsSphere(this.testSphere);
        }
        arch.sfxEnabled = inFov;
        this.syncArchInstance(arch, inFov);
      }
    }

    const emitterSpan = Math.max(1, Math.floor(this.activeEmitters.length / 2)) * 28.0;
    for (let i = 0; i < this.activeEmitters.length; i++) {
      const em = this.activeEmitters[i];
      if (!em.active || em.physicsSuspended) continue;
      em.group.position.z += scrollSpeed * dt;
      if (em.group.position.z > cullZ) {
        const nextZ = em.group.position.z - emitterSpan;
        this.hazardEmitterPool.release(em);
        const fresh = this.hazardEmitterPool.acquire();
        fresh.group.position.set(fresh.side * 13.9, 0, nextZ);
        this.activeEmitters[i] = fresh;
        this.syncEmitterInstance(fresh, true);
      } else {
        let inFov = true;
        if (frustum) {
          this.testSphere.center.set(em.group.position.x, 1.5, em.group.position.z);
          this.testSphere.radius = 6.0;
          inFov = frustum.intersectsSphere(this.testSphere);
        }
        em.sfxEnabled = inFov;
        this.syncEmitterInstance(em, inFov);
      }
    }
    this.markAllDirty();

    const spireSpan = (this.spireSlots.length / 2) * 10.5;
    for (let i = 0; i < this.spireSlots.length; i++) {
      const s = this.spireSlots[i];
      s.z += scrollSpeed * 0.45 * dt;
      if (s.z > cullZ + 6.0) {
        s.z -= spireSpan;
      }
    }
    this.syncSpireMatrices();

    const dividerSpan = (this.dividerSlots.length / 2) * 7.5;
    for (let i = 0; i < this.dividerSlots.length; i++) {
      const d = this.dividerSlots[i];
      d.z += scrollSpeed * dt;
      if (d.z > cullZ) {
        d.z -= dividerSpan;
      }
    }
    this.syncDividerMatrices();
  }

  public getStats(): PoolCategoryStats {
    const a = this.roadSectionPool.getStats();
    const b = this.overheadArchPool.getStats();
    const c = this.hazardEmitterPool.getStats();
    return {
      total: a.total + b.total + c.total,
      active: a.active + b.active + c.active,
      parked: a.parked + b.parked + c.parked,
      parkedAtYMinus10000: a.parkedAtYMinus10000 + b.parkedAtYMinus10000 + c.parkedAtYMinus10000,
    };
  }
}
