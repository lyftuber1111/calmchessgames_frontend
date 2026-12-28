import * as THREE from 'three';
import { NeonTrailSystem } from './trails';
import { TRENCH_HALF_H } from './trench';

interface ShatterShard {
  mesh: THREE.Mesh;
  active: boolean;
  vel: THREE.Vector3;
  rotVel: THREE.Vector3;
  prevPos: THREE.Vector3;
  life: number;
  maxLife: number;
  bounced: boolean;
  sparkAmber: boolean;
}

const POOL_PARK_Y = -10000;

/**
 * Pooled 3D Enemy Shattering System:
 * Breaks destroyed enemies into 4-8 spinning 3D dark-metal fragments trailing
 * glowing amber & magenta sparks that bounce off the neon circuit floor and rush past the camera.
 */
export class ShatterDebrisSystem {
  private readonly shards: ShatterShard[] = [];
  private readonly amberCol = new THREE.Color(0xffb703);
  private readonly magentaCol = new THREE.Color(0xff1e8a);
  private readonly hotCoreCol = new THREE.Color(0xffe599);

  constructor(scene: THREE.Scene, poolSize = 48) {
    // 3 distinct faceted irregular dark-metal shard geometries
    const geos = [
      new THREE.TetrahedronGeometry(0.46, 0),
      new THREE.OctahedronGeometry(0.38, 0),
      new THREE.BoxGeometry(0.62, 0.22, 0.44),
    ];
    const darkMetalMat = new THREE.MeshStandardMaterial({
      color: 0x1a2234,
      metalness: 0.88,
      roughness: 0.26,
      emissive: 0x2b0e1f,
      emissiveIntensity: 0.55,
    });
    const hotEdgeMat = new THREE.MeshStandardMaterial({
      color: 0x242e44,
      metalness: 0.85,
      roughness: 0.22,
      emissive: 0xff6b1a,
      emissiveIntensity: 0.95,
    });

    for (let i = 0; i < poolSize; i++) {
      const geo = geos[i % geos.length];
      const mesh = new THREE.Mesh(geo, i % 3 === 0 ? hotEdgeMat : darkMetalMat);
      mesh.visible = false;
      mesh.position.set(0, POOL_PARK_Y, 0);
      mesh.frustumCulled = false;
      scene.add(mesh);
      this.shards.push({
        mesh,
        active: false,
        vel: new THREE.Vector3(),
        rotVel: new THREE.Vector3(),
        prevPos: new THREE.Vector3(),
        life: 0,
        maxLife: 1.5,
        bounced: false,
        sparkAmber: i % 2 === 0,
      });
    }
  }

  clear(): void {
    for (const s of this.shards) {
      s.active = false;
      s.mesh.visible = false;
      s.mesh.position.set(0, POOL_PARK_Y, 0);
    }
  }

  burst(origin: THREE.Vector3, count = 6): void {
    const n = Math.max(4, Math.min(8, Math.round(count)));
    let spawned = 0;
    for (const s of this.shards) {
      if (s.active) continue;
      s.active = true;
      s.bounced = false;
      s.sparkAmber = spawned % 2 === 0;
      s.maxLife = 1.15 + Math.random() * 0.65;
      s.life = s.maxLife;

      s.mesh.visible = true;
      s.mesh.position.copy(origin);
      s.mesh.position.x += (Math.random() - 0.5) * 0.7;
      s.mesh.position.y += (Math.random() - 0.5) * 0.7;
      s.mesh.scale.set(
        0.7 + Math.random() * 0.75,
        0.6 + Math.random() * 0.65,
        0.7 + Math.random() * 0.75
      );
      s.mesh.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
      s.prevPos.copy(s.mesh.position);

      // Explode outward + rush toward and past the player's camera (+Z)!
      const ang = (spawned / n) * Math.PI * 2 + (Math.random() - 0.5) * 0.5;
      const spreadSpeed = 5.5 + Math.random() * 7.5;
      s.vel.set(
        Math.cos(ang) * spreadSpeed,
        2.5 + Math.random() * 6.5,
        16 + Math.random() * 18
      );
      s.rotVel.set(
        (Math.random() - 0.5) * 16,
        (Math.random() - 0.5) * 16,
        (Math.random() - 0.5) * 16
      );

      spawned++;
      if (spawned >= n) break;
    }
  }

  update(dt: number, trails: NeonTrailSystem, hasSolidFloor = true): void {
    const floorY = -TRENCH_HALF_H + 0.25;
    for (const s of this.shards) {
      if (!s.active) continue;
      s.life -= dt;
      if (s.life <= 0 || s.mesh.position.z > 5.0) {
        s.active = false;
        s.mesh.visible = false;
        s.mesh.position.set(0, POOL_PARK_Y, 0);
        continue;
      }

      s.prevPos.copy(s.mesh.position);
      s.vel.y -= 26.0 * dt; // Gravity arcs shards down onto the neon circuit floor
      s.mesh.position.addScaledVector(s.vel, dt);

      // Bounce sharply off the neon circuit floor with sparks!
      if (hasSolidFloor && s.mesh.position.y <= floorY) {
        s.mesh.position.y = floorY;
        s.vel.y = Math.abs(s.vel.y) * 0.58 + 2.2;
        s.vel.x *= 0.88;
        s.vel.z *= 0.94;
        s.bounced = true;
      }

      s.mesh.rotation.x += s.rotVel.x * dt;
      s.mesh.rotation.y += s.rotVel.y * dt;
      s.mesh.rotation.z += s.rotVel.z * dt;

      const t = s.life / s.maxLife;
      if (t < 0.25) {
        s.mesh.scale.multiplyScalar(Math.max(0.85, 1 - dt * 2.5));
      }

      // Emit glowing amber & magenta spark trails behind every flying 3D fragment
      trails.emitSegment({
        from: s.prevPos,
        to: s.mesh.position,
        spacing: 0.48,
        coreColor: s.sparkAmber ? this.hotCoreCol : this.magentaCol,
        tailColor: s.sparkAmber ? this.amberCol : this.magentaCol,
        life: 0.34,
        size: s.bounced ? 0.85 : 0.65,
        spread: 0.14,
        drift: 1.5,
        exhaustSpeed: 2.2,
        sparksPerSample: 1,
        intensity: 2.0,
      });
    }
  }
}
