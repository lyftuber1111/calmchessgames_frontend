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
    this.loading = false;
    this.waveCooldown = 0;
    this.currentConfig = null;
    this._loadToken = 0;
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
      if (this.onLevelLoaded) this.onLevelLoaded(cfg);

      const speedBoost = 1 + this.loopTier * 0.14;
      const rateScale = Math.max(0.65, 1 - this.loopTier * 0.1);

      for (let i = 0; i < cfg.turrets.length; i++) {
        const t = cfg.turrets[i];
        const rad = THREE.MathUtils.degToRad(t.angleDeg);
        _spawnPos.set(
          this.anchorOffset.x + Math.sin(rad) * t.dist,
          this.anchorOffset.y + t.y,
          this.anchorOffset.z - Math.cos(rad) * t.dist
        );
        this.characterPool.spawnTurret(_spawnPos, {
          fireInterval: t.fireInterval * rateScale,
          projectileSpeed: t.projectileSpeed * speedBoost,
          mineChance: Math.min(0.42, t.mineChance + this.loopTier * 0.04),
          initialDelay: 0.7 + i * 0.45,
        });
      }

      for (let i = 0; i < cfg.cores.length; i++) {
        const c = cfg.cores[i];
        const rad = THREE.MathUtils.degToRad(c.angleDeg);
        _spawnPos.set(
          this.anchorOffset.x + Math.sin(rad) * c.dist,
          this.anchorOffset.y + c.y,
          this.anchorOffset.z - Math.cos(rad) * c.dist
        );
        this.characterPool.spawnTargetCore(_spawnPos, {});
      }
    } catch (err) {
      console.error('Level load failed:', deviceMode, wave, err);
    } finally {
      if (token === this._loadToken) this.loading = false;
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
