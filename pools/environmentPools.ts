import * as THREE from 'three';
import type { ProceduralPbrTextures } from '../src/textures';
import { ObjectPool, POOL_PARK_Y, type PoolableRecord, type PoolCategoryStats } from './poolCore';

export interface PooledRoadSection extends PoolableRecord {
  group: THREE.Group;
  length: number;
}

export interface PooledOverheadArch extends PoolableRecord {
  group: THREE.Group;
}

export interface PooledHazardEmitter extends PoolableRecord {
  group: THREE.Group;
  side: -1 | 1;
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
 *  - Curved highway road sections
 *  - Overhead arches
 *  - Layered background spires (batched via THREE.InstancedMesh -> 1 draw call!)
 *  - Lane dividers (batched via THREE.InstancedMesh -> 1 draw call!)
 *  - Hazard emitters
 * All inactive items park at y = -10000 with visible = false and physicsSuspended = true,
 * and recycle immediately when passing > 4 meters behind the camera.
 */
export class EnvironmentPools {
  public readonly roadSectionPool: ObjectPool<PooledRoadSection>;
  public readonly overheadArchPool: ObjectPool<PooledOverheadArch>;
  public readonly hazardEmitterPool: ObjectPool<PooledHazardEmitter>;

  // Batched THREE.InstancedMesh for repeating skyline towers & lane dividers (strictly < 80 draw calls!)
  public readonly skylineSpireInstancedMesh: THREE.InstancedMesh;
  public readonly laneDividerInstancedMesh: THREE.InstancedMesh;

  private readonly activeRoadSections: PooledRoadSection[] = [];
  private readonly activeArches: PooledOverheadArch[] = [];
  private readonly activeEmitters: PooledHazardEmitter[] = [];
  private readonly spireSlots: InstancedSpireSlot[] = [];
  private readonly dividerSlots: InstancedDividerSlot[] = [];

  // Scratch math (zero per-frame GC allocations)
  private readonly dummy = new THREE.Object3D();
  private readonly testSphere = new THREE.Sphere(new THREE.Vector3(), 16.0);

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

    // 1. Curved Highway Road Section Pool (subtle banking rim segments)
    const curbGeo = new THREE.BoxGeometry(0.42, 0.34, 18.0);
    const ribGeo = new THREE.BoxGeometry(27.2, 0.08, 0.45);
    this.roadSectionPool = new ObjectPool<PooledRoadSection>(
      10,
      () => {
        const group = new THREE.Group();
        for (const side of [-1, 1]) {
          const curb = new THREE.Mesh(curbGeo, roadMat);
          curb.position.set(side * 13.3, 0.18, 0);
          curb.rotation.z = side * -0.18; // subtle highway bank curvature
          group.add(curb);
        }
        const rib = new THREE.Mesh(ribGeo, archGlowMat);
        rib.position.set(0, 0.04, 0);
        group.add(rib);
        scene.add(group);
        return {
          active: false,
          physicsSuspended: true,
          object3d: group,
          group,
          length: 18.0,
        };
      },
    );

    // 2. Overhead Tunnel Arch Pool
    const archOuterGeo = new THREE.TorusGeometry(15.6, 0.34, 6, 22, Math.PI);
    const archInnerGeo = new THREE.TorusGeometry(15.05, 0.12, 6, 24, Math.PI);
    this.overheadArchPool = new ObjectPool<PooledOverheadArch>(
      8,
      () => {
        const group = new THREE.Group();
        const outer = new THREE.Mesh(archOuterGeo, archFrameMat);
        outer.position.set(0, 0.4, 0);
        const inner = new THREE.Mesh(archInnerGeo, archGlowMat);
        inner.position.set(0, 0.4, 0.25);
        group.add(outer, inner);
        scene.add(group);
        return {
          active: false,
          physicsSuspended: true,
          object3d: group,
          group,
        };
      },
    );

    // 3. Trackside Hazard Emitter Pool
    const emitterBodyGeo = new THREE.BoxGeometry(0.95, 2.4, 1.1);
    const emitterLensGeo = new THREE.BoxGeometry(0.24, 1.6, 0.35);
    let emIdx = 0;
    this.hazardEmitterPool = new ObjectPool<PooledHazardEmitter>(
      12,
      () => {
        const side: -1 | 1 = emIdx++ % 2 === 0 ? -1 : 1;
        const group = new THREE.Group();
        const body = new THREE.Mesh(emitterBodyGeo, archFrameMat);
        body.position.set(0, 1.2, 0);
        const lens = new THREE.Mesh(emitterLensGeo, emitterAccentMat);
        lens.position.set(-side * 0.42, 1.25, 0);
        group.add(body, lens);
        scene.add(group);
        return {
          active: false,
          physicsSuspended: true,
          object3d: group,
          group,
          side,
        };
      },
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
      const layer = tier % 2; // 0 = near midground spire, 1 = tall far horizon spire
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

    // Pre-activate initial track layout from pools
    this.activateInitialLayout();
  }

  public activateInitialLayout(): void {
    this.releaseAllActive();
    for (let i = 0; i < 8; i++) {
      const sec = this.roadSectionPool.acquire();
      sec.group.position.set(0, 0, 12 - i * 18);
      this.activeRoadSections.push(sec);
    }
    for (let i = 0; i < 6; i++) {
      const arch = this.overheadArchPool.acquire();
      arch.group.position.set(0, 0, 6 - i * 24);
      this.activeArches.push(arch);
    }
    for (let i = 0; i < 10; i++) {
      const em = this.hazardEmitterPool.acquire();
      const row = Math.floor(i / 2);
      em.group.position.set(em.side * 13.9, 0, 4 - row * 28);
      this.activeEmitters.push(em);
    }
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
        this.dummy.position.set(d.x, d.y, d.z);
        this.dummy.scale.set(1, 1, 1);
      }
      this.dummy.rotation.set(0, 0, 0);
      this.dummy.updateMatrix();
      this.laneDividerInstancedMesh.setMatrixAt(i, this.dummy.matrix);
    }
    this.laneDividerInstancedMesh.instanceMatrix.needsUpdate = true;
  }

  /**
   * Advances pooled environment sections & instanced skyline/dividers, recycling
   * immediately as soon as any object passes more than 4 meters behind the camera,
   * and toggles visibility/SFX cleanly based on the player's camera FOV frustum.
   */
  public update(dt: number, scrollSpeed: number, cameraZ: number, frustum?: THREE.Frustum): void {
    const cullZ = cameraZ + 4.0; // Strictly > 4 meters behind camera frustum culling!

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
      } else if (frustum) {
        this.testSphere.center.set(0, 0.5, sec.group.position.z);
        this.testSphere.radius = 20.0;
        const inFov = frustum.intersectsSphere(this.testSphere);
        sec.group.visible = inFov;
        sec.sfxEnabled = inFov;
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
      } else if (frustum) {
        this.testSphere.center.set(0, 6.0, arch.group.position.z);
        this.testSphere.radius = 18.0;
        const inFov = frustum.intersectsSphere(this.testSphere);
        arch.group.visible = inFov;
        arch.sfxEnabled = inFov;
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
      } else if (frustum) {
        this.testSphere.center.set(em.group.position.x, 1.5, em.group.position.z);
        this.testSphere.radius = 6.0;
        const inFov = frustum.intersectsSphere(this.testSphere);
        em.group.visible = inFov;
        em.sfxEnabled = inFov;
      }
    }

    // Batched InstancedMesh skyline spires (parallax 0.45x)
    const spireSpan = (this.spireSlots.length / 2) * 10.5;
    for (let i = 0; i < this.spireSlots.length; i++) {
      const s = this.spireSlots[i];
      s.z += scrollSpeed * 0.45 * dt;
      if (s.z > cullZ + 6.0) {
        s.z -= spireSpan;
      }
    }
    this.syncSpireMatrices();

    // Batched InstancedMesh lane dividers (1.0x highway speed)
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
