import * as THREE from 'three';
import { BasePool } from './BasePool.js';

const _dir = new THREE.Vector3();
const _muzzle = new THREE.Vector3();
const _targetPos = new THREE.Vector3();

const WAVE_CHAR_THEMES = {
  1: { hull: 0x162238, turret: 0xff2a9d, turretEm: 0xff007f, core: 0x00f5d4, coreEm: 0x00c8ff, halo: 0xff00cc },
  2: { hull: 0x1d1b3a, turret: 0xffaa00, turretEm: 0xff7b00, core: 0x00ff9d, coreEm: 0x00d97e, halo: 0x00e5ff },
  3: { hull: 0x141e2e, turret: 0x39ff88, turretEm: 0x00e676, core: 0xffd000, coreEm: 0xff9500, halo: 0x00f5ff },
};

export class CharacterPool extends BasePool {
  constructor(scene, graphicsPool, audioPool) {
    const geoms = {
      turretBase: new THREE.CylinderGeometry(0.28, 0.36, 0.32, 8),
      turretRing: new THREE.TorusGeometry(0.38, 0.04, 8, 16),
      turretBarrel: new THREE.CylinderGeometry(0.07, 0.09, 0.48, 8),
      coreCrystal: new THREE.OctahedronGeometry(0.42, 0),
      coreHalo: new THREE.TorusGeometry(0.58, 0.035, 8, 24),
    };
    const mats = {
      hull: new THREE.MeshStandardMaterial({ color: 0x162238, metalness: 0.7, roughness: 0.25 }),
      turretGlow: new THREE.MeshStandardMaterial({ color: 0xff2a9d, emissive: 0xff007f, emissiveIntensity: 1.6 }),
      coreGlow: new THREE.MeshStandardMaterial({ color: 0x00f5d4, emissive: 0x00c8ff, emissiveIntensity: 1.9, roughness: 0.15 }),
      haloGlow: new THREE.MeshBasicMaterial({ color: 0xff00cc }),
    };

    const createEntity = (index, forcedVariant) => {
      const variant = forcedVariant || (index % 2 === 0 ? 'cyberTurret' : 'targetCore');
      const group = new THREE.Group();

      if (variant === 'cyberTurret') {
        group.add(new THREE.Mesh(geoms.turretBase, mats.hull));
        const ring = new THREE.Mesh(geoms.turretRing, mats.turretGlow);
        ring.rotation.x = Math.PI / 2;
        group.add(ring);
        const barrel = new THREE.Mesh(geoms.turretBarrel, mats.turretGlow);
        barrel.rotation.x = Math.PI / 2;
        barrel.position.z = 0.32;
        group.add(barrel);
      } else {
        const crystal = new THREE.Mesh(geoms.coreCrystal, mats.coreGlow);
        const halo = new THREE.Mesh(geoms.coreHalo, mats.haloGlow);
        halo.rotation.x = Math.PI * 0.4;
        group.add(crystal, halo);
      }

      group.userData.variant = variant;
      group.userData.baseY = 0;
      group.userData.phase = index * 0.9;
      group.userData.fireTimer = 1.5;
      group.userData.fireInterval = 2.4;
      group.userData.projectileSpeed = 5.0;
      group.userData.mineChance = 0.22;
      group.userData.hitRadius = variant === 'targetCore' ? 0.62 : 0.48;
      group.userData.points = variant === 'targetCore' ? 150 : 120;

      group.onSpawn = (cfg) => {
        group.userData.baseY = group.position.y;
        group.userData.cullOnFovExit = false;
        group.userData.fireInterval = cfg.fireInterval ?? 2.4;
        group.userData.fireTimer = cfg.initialDelay ?? (0.8 + Math.random() * 1.4);
        group.userData.projectileSpeed = cfg.projectileSpeed ?? 5.0;
        group.userData.mineChance = cfg.mineChance ?? 0.22;
      };

      group.updateMovement = (dt, elapsed) => {
        group.position.y = group.userData.baseY + Math.sin(elapsed * 2.1 + group.userData.phase) * 0.14;
        if (variant === 'targetCore') {
          group.rotation.y += dt * 1.6;
          group.rotation.x = Math.sin(elapsed * 1.3 + group.userData.phase) * 0.25;
        }
      };

      return group;
    };

    super(scene, createEntity, 16, 65);
    this.graphicsPool = graphicsPool;
    this.audioPool = audioPool;
    this._geoms = geoms;
    this._mats = mats;
  }

  applyWaveTheme(wave) {
    const t = WAVE_CHAR_THEMES[wave] || WAVE_CHAR_THEMES[1];
    this._mats.hull.color.setHex(t.hull);
    this._mats.turretGlow.color.setHex(t.turret);
    this._mats.turretGlow.emissive.setHex(t.turretEm);
    this._mats.coreGlow.color.setHex(t.core);
    this._mats.coreGlow.emissive.setHex(t.coreEm);
    this._mats.haloGlow.color.setHex(t.halo);
  }

  spawnTurret(position, cfg) {
    return this.acquire(position, null, { ...cfg, variant: 'cyberTurret', cullOnFovExit: false });
  }

  spawnTargetCore(position, cfg) {
    return this.acquire(position, null, { ...cfg, variant: 'targetCore', cullOnFovExit: false });
  }

  getActiveCount() {
    let count = 0;
    for (let i = 0; i < this.pool.length; i++) {
      if (this.pool[i].userData.active && !this.pool[i].userData.destroyed) count++;
    }
    return count;
  }

  update(dt, elapsed, frustum, cameraPos) {
    super.update(dt, elapsed, frustum, cameraPos);
    for (let i = 0; i < this.pool.length; i++) {
      const ent = this.pool[i];
      if (!ent.userData.active || ent.userData.destroyed) continue;
      if (ent.userData.variant !== 'cyberTurret') continue;

      ent.lookAt(cameraPos.x, cameraPos.y - 0.15, cameraPos.z);
      ent.userData.fireTimer -= dt;
      if (ent.userData.fireTimer <= 0) {
        ent.userData.fireTimer = ent.userData.fireInterval * (0.85 + Math.random() * 0.3);
        _targetPos.set(
          cameraPos.x + (Math.random() - 0.5) * 0.45,
          cameraPos.y - 0.1 + (Math.random() - 0.5) * 0.3,
          cameraPos.z
        );
        _dir.subVectors(_targetPos, ent.position).normalize();
        _muzzle.copy(ent.position).addScaledVector(_dir, 0.55);
        const r = Math.random();
        const variant = r < ent.userData.mineChance ? 'magneticMine' : (r < 0.72 ? 'plasmaBall' : 'dataCube');
        _dir.multiplyScalar(ent.userData.projectileSpeed);
        this.graphicsPool.spawnProjectile(variant, _muzzle, _dir);
        if (this.audioPool) this.audioPool.playTurretFire();
      }
    }
  }

  dispose() {
    super.dispose();
    Object.values(this._geoms).forEach((g) => g.dispose());
    Object.values(this._mats).forEach((m) => m.dispose());
  }
}
