export class LevelManager {
  constructor(graphicsPool, characterPool, totalLevels = 2) {
    this.graphicsPool = graphicsPool;
    this.characterPool = characterPool;
    this.totalLevels = totalLevels;

    const isTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
    this.deviceMode = isTouch ? 'mobile' : 'desktop';
    this.currentLevelIndex = 1;
    this.activeLevelData = null;

    this.streamRadiusSq = 25 * 25;
    this.unstreamRadiusSq = 32 * 32;
    this.hudEl = document.getElementById('hud-status');
    this.debugHUD = true;
    this.customHUDText = '';
  }

  setDebugHUD(enabled) {
    this.debugHUD = enabled;
    this._refreshHUD();
  }

  setHUDText(text) {
    this.customHUDText = text;
    this._refreshHUD();
  }

  _refreshHUD() {
    if (!this.hudEl) return;
    if (this.debugHUD) {
      const base = this.customHUDText || (this.activeLevelData ? this.activeLevelData.name : 'Loading...');
      this.hudEl.textContent = `${base} | Mode: ${this.deviceMode.toUpperCase()}`;
    } else {
      this.hudEl.textContent = this.customHUDText;
      this.hudEl.style.display = this.customHUDText ? 'block' : 'none';
    }
  }

  async setDeviceMode(mode) {
    if (this.deviceMode === mode && this.activeLevelData) return;
    this.deviceMode = mode;
    await this.loadLevel(this.currentLevelIndex);
  }

  async loadLevel(levelNumber) {
    this.graphicsPool.releaseAll();
    this.characterPool.releaseAll();

    this.currentLevelIndex = ((levelNumber - 1) % this.totalLevels) + 1;
    const modulePath = `../levels/${this.deviceMode}/level${this.currentLevelIndex}.js`;

    const mod = await import(modulePath);
    const data = mod.levelData;

    this.streamRadiusSq = (data.streamRadius ?? 25) ** 2;
    this.unstreamRadiusSq = (data.unstreamRadius ?? 32) ** 2;

    for (const entry of [...data.props, ...data.characters]) {
      entry.activeItem = null;
      entry.permanentlyDestroyed = false;
      entry.spawnPos = entry.pos.clone();
    }

    this.activeLevelData = data;
    this._refreshHUD();
  }

  _streamList(entries, pool, playerPos) {
    for (let i = 0; i < entries.length; i++) {
      const entry = entries[i];
      if (entry.permanentlyDestroyed) continue;

      if (entry.activeItem && (!entry.activeItem.userData.active || entry.activeItem.userData.destroyed)) {
        entry.permanentlyDestroyed = true;
        entry.activeItem = null;
        continue;
      }

      const checkPos = entry.activeItem ? entry.activeItem.position : entry.spawnPos;
      const distSq = checkPos.distanceToSquared(playerPos);

      if (!entry.activeItem && distSq <= this.streamRadiusSq) {
        entry.activeItem = pool.acquire(entry.spawnPos, null, entry.config);
      } else if (entry.activeItem && distSq > this.unstreamRadiusSq) {
        entry.spawnPos.copy(entry.activeItem.position);
        pool.release(entry.activeItem);
        entry.activeItem = null;
      }
    }
  }

  update(playerPos) {
    if (!this.activeLevelData) return;
    this._streamList(this.activeLevelData.props, this.graphicsPool, playerPos);
    this._streamList(this.activeLevelData.characters, this.characterPool, playerPos);
  }

  async nextLevel() {
    await this.loadLevel(this.currentLevelIndex + 1);
  }

  dispose() {
    this.graphicsPool.releaseAll();
    this.characterPool.releaseAll();
  }
}
