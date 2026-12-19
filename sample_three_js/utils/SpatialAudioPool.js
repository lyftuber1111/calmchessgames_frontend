import * as THREE from 'three';

export class SpatialAudioPool {
  constructor(camera, scene, poolSize = 12) {
    this.camera = camera;
    this.scene = scene;
    this.listener = new THREE.AudioListener();
    this.camera.add(this.listener);

    this.loader = new THREE.AudioLoader();
    this.bufferCache = new Map();
    this.pool = [];

    for (let i = 0; i < poolSize; i++) {
      const sound = new THREE.PositionalAudio(this.listener);
      sound.setRefDistance(2.0);
      sound.setMaxDistance(40.0);
      sound.position.set(0, -10000, 0);
      this.scene.add(sound);
      this.pool.push(sound);
    }

    this._unlockAudio = () => {
      if (this.listener.context.state === 'suspended') {
        this.listener.context.resume();
      }
    };
    window.addEventListener('pointerdown', this._unlockAudio, { once: true });
    window.addEventListener('keydown', this._unlockAudio, { once: true });
  }

  async play(url, position, volume = 1.0, playbackRate = 1.0) {
    if (this.listener.context.state === 'suspended') {
      await this.listener.context.resume();
    }

    if (!this.bufferCache.has(url)) {
      const buffer = await this.loader.loadAsync(url);
      this.bufferCache.set(url, buffer);
    }

    const sound = this.pool.find((s) => !s.isPlaying);
    if (!sound) return null;

    sound.position.copy(position);
    sound.setBuffer(this.bufferCache.get(url));
    sound.setVolume(volume);
    sound.setPlaybackRate(playbackRate);
    sound.onEnded = () => {
      sound.isPlaying = false;
      sound.position.set(0, -10000, 0);
    };
    sound.play();
    return sound;
  }

  dispose() {
    window.removeEventListener('pointerdown', this._unlockAudio);
    window.removeEventListener('keydown', this._unlockAudio);
    for (const s of this.pool) {
      if (s.isPlaying) s.stop();
      this.scene.remove(s);
    }
    this.pool.length = 0;
    this.bufferCache.clear();
  }
}
