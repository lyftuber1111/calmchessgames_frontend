import * as THREE from 'three';

const _spawnPos = new THREE.Vector3();
const MAX_WAVE = 3;

export class LevelManager {
  constructor(characterPool, graphicsPool, audioPool, onLevelLoaded = null) {
    this.characterPool = characterPool;
    this.graphicsPool = graphicsPool;
    this.audioPool = audioPool;
    this.onLevelLoaded = onLevelLoaded;
    this.deviceMode = 'desktop';
    this.wave = 1;
    this.loopTier = 0;
    this.score = 0;
    this.shield = 100;
    this.anchorOffset = new THREE.Vector3(0, 0, 0);
    this.isLandscape = false;
    this.loading = false;
    this.waveCooldown = 0;
    this.currentConfig = null;
    this._loadToken = 0;
  }

  _getLandscapePull(cfg = this.currentConfig) {
    if (this.deviceMode !== 'mobile' || !this.isLandscape) return 0;
    return (cfg && cfg.layout && typeof cfg.layout.landscapeDistOffset === 'number')
      ? cfg.layout.landscapeDistOffset
      : 2.0;
  }

  _getHostileScale(cfg = this.currentConfig) {
    if (this.deviceMode !== 'mobile' || !this.isLandscape) return 1.0;
    return (cfg && cfg.layout && typeof cfg.layout.landscapeHostileScale === 'number')
      ? cfg.layout.landscapeHostileScale
      : 1.03;
  }

  async loadLevel(deviceMode, wave = 1) {
    const token = ++this._loadToken;
    this.loading = true;
    this.deviceMode = deviceMode;
    this.wave = wave;
    this.waveCooldown = 0;
    this.characterPool.releaseAll();
    this.graphicsPool.releaseAll();

    try {
      const mod = await import(`../levels/${deviceMode}/level${wave}.js`);
      if (token !== this._loadToken) return;
      const cfg = mod.default;
      this.currentConfig = cfg;
      if (this.characterPool.applyWaveTheme) this.characterPool.applyWaveTheme(wave);
      if (this.graphicsPool.applyWaveTheme) this.graphicsPool.applyWaveTheme(wave);
      if (this.onLevelLoaded) this.onLevelLoaded(cfg);

      const speedBoost = 1 + this.loopTier * 0.14;
      const rateScale = Math.max(0.65, 1 - this.loopTier * 0.1);
      const pull = this._getLandscapePull(cfg);
      const hostileScale = this._getHostileScale(cfg);

      for (let i = 0; i < cfg.turrets.length; i++) {
        const t = cfg.turrets[i];
        const rad = THREE.MathUtils.degToRad(t.angleDeg);
        const dist = Math.max(3.2, t.dist - pull);
        _spawnPos.set(
          this.anchorOffset.x + Math.sin(rad) * dist,
          this.anchorOffset.y + t.y,
          this.anchorOffset.z - Math.cos(rad) * dist
        );
        const ent = this.characterPool.spawnTurret(_spawnPos, {
          fireInterval: t.fireInterval * rateScale,
          projectileSpeed: t.projectileSpeed * speedBoost,
          mineChance: Math.min(0.42, t.mineChance + this.loopTier * 0.04),
          initialDelay: 0.7 + i * 0.45,
        });
        ent.scale.setScalar(hostileScale);
        ent.userData.baseAngleRad = rad;
        ent.userData.baseDist = t.dist;
      }

      for (let i = 0; i < cfg.cores.length; i++) {
        const c = cfg.cores[i];
        const rad = THREE.MathUtils.degToRad(c.angleDeg);
        const dist = Math.max(3.4, c.dist - pull);
        _spawnPos.set(
          this.anchorOffset.x + Math.sin(rad) * dist,
          this.anchorOffset.y + c.y,
          this.anchorOffset.z - Math.cos(rad) * dist
        );
        const ent = this.characterPool.spawnTargetCore(_spawnPos, {});
        ent.scale.setScalar(hostileScale);
        ent.userData.baseAngleRad = rad;
        ent.userData.baseDist = c.dist;
      }
    } catch (err) {
      console.error('Level load failed:', deviceMode, wave, err);
    } finally {
      if (token === this._loadToken) this.loading = false;
    }
  }

  setLandscape(isLandscape) {
    const next = !!isLandscape;
    if (this.isLandscape === next) return;
    this.isLandscape = next;
    if (this.deviceMode !== 'mobile') return;
    const pull = this._getLandscapePull();
    const hostileScale = this._getHostileScale();
    const pool = this.characterPool.pool;
    for (let i = 0; i < pool.length; i++) {
      const ent = pool[i];
      if (!ent.userData.active || ent.userData.destroyed) continue;
      if (typeof ent.userData.baseAngleRad !== 'number' || typeof ent.userData.baseDist !== 'number') continue;
      const dist = Math.max(3.2, ent.userData.baseDist - pull);
      ent.position.x = this.anchorOffset.x + Math.sin(ent.userData.baseAngleRad) * dist;
      ent.position.z = this.anchorOffset.z - Math.cos(ent.userData.baseAngleRad) * dist;
      ent.scale.setScalar(hostileScale);
    }
  }

  resetAnchor() {
    this.anchorOffset.set(0, 0, 0);
  }

  setAnchor(pos) {
    this.anchorOffset.copy(pos);
    this.loadLevel(this.deviceMode, this.wave);
  }

  addScore(points) {
    this.score += points;
  }

  damageShield(amount) {
    this.shield = Math.max(0, this.shield - amount);
    if (this.shield <= 0) {
      this.shield = 100;
      this.score = Math.max(0, this.score - 200);
      this.wave = 1;
      this.loopTier = 0;
      this.loadLevel(this.deviceMode, 1);
    }
  }

  update(dt) {
    if (this.loading) return;
    if (this.waveCooldown > 0) {
      this.waveCooldown -= dt;
      if (this.waveCooldown <= 0) {
        const nextWave = this.wave >= MAX_WAVE ? 1 : this.wave + 1;
        if (nextWave === 1) this.loopTier++;
        this.loadLevel(this.deviceMode, nextWave);
      }
      return;
    }

    if (this.characterPool.getActiveCount() === 0) {
      this.score += 300;
      this.shield = Math.min(100, this.shield + 20);
      if (this.audioPool) this.audioPool.playWaveClear();
      this.waveCooldown = 1.4;
    }
  }

  dispose() {
    this._loadToken++;
    this.characterPool.releaseAll();
    this.graphicsPool.releaseAll();
  }
}
