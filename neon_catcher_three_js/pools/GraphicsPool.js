import * as THREE from 'three';
import { BasePool } from './BasePool.js';

const VARIANTS = ['plasmaBall', 'magneticMine', 'dataCube'];
const SPARK_COUNT = 120;
const WAVE_PROJ_THEMES = {
  1: { plasma: 0x00f0ff, plasmaEm: 0x00d4ff, ring: 0x80ffff, cube: 0xffb703, cubeEm: 0xff7b00, mine: 0xff1e56, mineEm: 0xff0044 },
  2: { plasma: 0x00ffaa, plasmaEm: 0x00d488, ring: 0x99ffe0, cube: 0xb56dff, cubeEm: 0x8a2be2, mine: 0xff2e4c, mineEm: 0xff0033 },
  3: { plasma: 0xffd447, plasmaEm: 0xffa000, ring: 0xfff099, cube: 0x00f0ff, cubeEm: 0x00bfff, mine: 0xff1444, mineEm: 0xe60039 },
};
const _m4 = new THREE.Matrix4();
const _pos = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();
const _col = new THREE.Color();

export class GraphicsPool extends BasePool {
  constructor(scene) {
    const geoms = {
      plasmaBall: new THREE.IcosahedronGeometry(0.18, 1),
      plasmaRing: new THREE.TorusGeometry(0.24, 0.025, 8, 20),
      magneticMine: new THREE.OctahedronGeometry(0.2, 0),
      mineSpike: new THREE.ConeGeometry(0.05, 0.22, 4),
      dataCube: new THREE.BoxGeometry(0.26, 0.26, 0.26),
      spark: new THREE.OctahedronGeometry(0.045, 0),
    };
    const mats = {
      plasmaBall: new THREE.MeshStandardMaterial({ color: 0x00f0ff, emissive: 0x00d4ff, emissiveIntensity: 1.8, roughness: 0.2, metalness: 0.3 }),
      plasmaRing: new THREE.MeshBasicMaterial({ color: 0x80ffff }),
      magneticMine: new THREE.MeshStandardMaterial({ color: 0xff1e56, emissive: 0xff0044, emissiveIntensity: 2.0, roughness: 0.3, metalness: 0.6 }),
      dataCube: new THREE.MeshStandardMaterial({ color: 0xffb703, emissive: 0xff7b00, emissiveIntensity: 1.7, roughness: 0.2, metalness: 0.5 }),
      spark: new THREE.MeshBasicMaterial({ color: 0xffffff }),
    };

    const createItem = (index, forcedVariant) => {
      const variant = forcedVariant || VARIANTS[index % VARIANTS.length];
      const group = new THREE.Group();
      if (variant === 'plasmaBall') {
        group.add(new THREE.Mesh(geoms.plasmaBall, mats.plasmaBall));
        const ring = new THREE.Mesh(geoms.plasmaRing, mats.plasmaRing);
        ring.rotation.x = Math.PI * 0.35;
        group.add(ring);
      } else if (variant === 'magneticMine') {
        group.add(new THREE.Mesh(geoms.magneticMine, mats.magneticMine));
        const dirs = [[0, 1, 0], [0, -1, 0], [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1]];
        for (let d = 0; d < dirs.length; d++) {
          const [dx, dy, dz] = dirs[d];
          const s = new THREE.Mesh(geoms.mineSpike, mats.magneticMine);
          s.position.set(dx * 0.22, dy * 0.22, dz * 0.22);
          s.lookAt(dx * 2, dy * 2, dz * 2);
          s.rotateX(Math.PI / 2);
          group.add(s);
        }
      } else {
        group.add(new THREE.Mesh(geoms.dataCube, mats.dataCube));
      }

      group.userData.variant = variant;
      group.userData.velocity = new THREE.Vector3();
      group.userData.state = 'incoming';
      group.userData.radius = variant === 'magneticMine' ? 0.26 : 0.24;
      group.userData.age = 0;
      group.onSpawn = (cfg) => {
        group.userData.state = cfg.state || 'incoming';
        group.userData.age = 0;
        group.userData.cullOnFovExit = cfg.cullOnFovExit ?? true;
        group.userData.velocity.copy(cfg.velocity || _pos.set(0, 0, 0));
      };
      group.updateMovement = (dt) => {
        group.rotation.x += dt * (variant === 'magneticMine' ? 3.2 : 1.9);
        group.rotation.y += dt * 2.4;
      };
      group.updatePhysics = (dt) => {
        group.userData.age += dt;
        if (group.userData.state !== 'held') group.position.addScaledVector(group.userData.velocity, dt);
        if (group.userData.age > 9.0) group.userData.destroyed = true;
      };
      return group;
    };

    super(scene, createItem, 36, 42);
    this._geoms = geoms;
    this._mats = mats;
    this._initSparks(scene, geoms.spark, mats.spark);
  }

  _initSparks(scene, geom, mat) {
    this.sparksMesh = new THREE.InstancedMesh(geom, mat, SPARK_COUNT);
    this.sparksMesh.frustumCulled = false;
    this.sparks = [];
    for (let i = 0; i < SPARK_COUNT; i++) {
      this.sparks.push({ pos: new THREE.Vector3(0, -10000, 0), vel: new THREE.Vector3(), life: 0, maxLife: 0.45 });
      _m4.makeTranslation(0, -10000, 0);
      this.sparksMesh.setMatrixAt(i, _m4);
      this.sparksMesh.setColorAt(i, _col.setHex(0x00f0ff));
    }
    this.sparksMesh.instanceMatrix.needsUpdate = true;
    scene.add(this.sparksMesh);
    this._sparkCursor = 0;
  }

  applyWaveTheme(wave) {
    const t = WAVE_PROJ_THEMES[wave] || WAVE_PROJ_THEMES[1];
    this._mats.plasmaBall.color.setHex(t.plasma);
    this._mats.plasmaBall.emissive.setHex(t.plasmaEm);
    this._mats.plasmaRing.color.setHex(t.ring);
    this._mats.dataCube.color.setHex(t.cube);
    this._mats.dataCube.emissive.setHex(t.cubeEm);
    this._mats.magneticMine.color.setHex(t.mine);
    this._mats.magneticMine.emissive.setHex(t.mineEm);
  }

  spawnProjectile(variant, origin, velocity) {
    return this.acquire(origin, null, { variant, velocity, state: 'incoming', cullOnFovExit: true, spawnGrace: 0.65 });
  }

  triggerBurst(position, colorHex = 0x00f0ff, count = 16) {
    _col.setHex(colorHex);
    for (let i = 0; i < count; i++) {
      const sp = this.sparks[this._sparkCursor];
      this._sparkCursor = (this._sparkCursor + 1) % SPARK_COUNT;
      sp.pos.copy(position);
      const a = Math.random() * Math.PI * 2;
      const e = (Math.random() - 0.5) * Math.PI;
      const spd = 2.0 + Math.random() * 4.5;
      sp.vel.set(Math.cos(a) * Math.cos(e) * spd, Math.sin(e) * spd + 1.2, Math.sin(a) * Math.cos(e) * spd);
      sp.life = sp.maxLife;
      this.sparksMesh.setColorAt(this._sparkCursor, _col);
    }
    if (this.sparksMesh.instanceColor) this.sparksMesh.instanceColor.needsUpdate = true;
  }

  update(dt, elapsed, frustum, cameraPos) {
    super.update(dt, elapsed, frustum, cameraPos);
    let dirty = false;
    for (let i = 0; i < SPARK_COUNT; i++) {
      const sp = this.sparks[i];
      if (sp.life <= 0) continue;
      dirty = true;
      sp.life -= dt;
      if (sp.life <= 0) {
        sp.pos.set(0, -10000, 0);
        _m4.makeTranslation(0, -10000, 0);
      } else {
        sp.pos.addScaledVector(sp.vel, dt);
        sp.vel.y -= 4.5 * dt;
        const s = Math.max(0.01, sp.life / sp.maxLife);
        _scale.setScalar(s);
        _m4.compose(sp.pos, _quat, _scale);
      }
      this.sparksMesh.setMatrixAt(i, _m4);
    }
    if (dirty) this.sparksMesh.instanceMatrix.needsUpdate = true;
  }

  dispose() {
    super.dispose();
    this.scene.remove(this.sparksMesh);
    Object.values(this._geoms).forEach((g) => g.dispose());
    Object.values(this._mats).forEach((m) => m.dispose());
  }
}
