var __defProp = Object.defineProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};

// src/game.ts
import * as THREE22 from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";

// src/assets.ts
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
function configureTexture(tex, repeatX, repeatY, isColor, anisotropy = 4) {
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}
function normalizeModel(root, targetMaxDim, enableShadows2 = true) {
  const box = new THREE.Box3().setFromObject(root);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);
  const maxDim = Math.max(size.x, size.y, size.z, 1e-3);
  const scale = targetMaxDim / maxDim;
  const wrapper = new THREE.Group();
  root.position.sub(center);
  root.scale.setScalar(scale);
  root.traverse((obj) => {
    if (obj.isMesh) {
      const m = obj;
      m.castShadow = enableShadows2;
      m.receiveShadow = enableShadows2;
    }
  });
  wrapper.add(root);
  return wrapper;
}
async function loadGameAssets(levelConfig) {
  const gltfLoader = new GLTFLoader();
  const texLoader = new THREE.TextureLoader();
  const models = levelConfig?.assets?.models;
  const textures = levelConfig?.assets?.textures;
  const isMobileLike = levelConfig?.deviceType === "mobile" || levelConfig?.deviceType === "ar";
  const aniso = isMobileLike ? 1 : 4;
  const shadows = !isMobileLike;
  const [
    blasterGltf,
    shieldGltf,
    hullMap,
    hullNormal,
    hullRough,
    wallMap,
    wallNormal,
    wallRough,
    floorMap,
    floorNormal,
    floorRough
  ] = await Promise.all([
    gltfLoader.loadAsync(models?.playerBlaster ?? "images_level1_desktop/models/player_blaster.glb"),
    gltfLoader.loadAsync(models?.shieldProjector ?? "images_level1_desktop/models/shield_projector.glb"),
    texLoader.loadAsync(textures?.hullMetalMap ?? "images_level1_desktop/textures/hull_metal.webp"),
    texLoader.loadAsync(textures?.hullMetalNormal ?? "images_level1_desktop/textures/hull_metal_normal.webp"),
    texLoader.loadAsync(textures?.hullMetalRoughness ?? "images_level1_desktop/textures/hull_metal_roughness.webp"),
    texLoader.loadAsync(textures?.trenchWallMap ?? "images_level1_desktop/textures/trench_wall.webp"),
    texLoader.loadAsync(textures?.trenchWallNormal ?? "images_level1_desktop/textures/trench_wall_normal.webp"),
    texLoader.loadAsync(textures?.trenchWallRoughness ?? "images_level1_desktop/textures/trench_wall_roughness.webp"),
    texLoader.loadAsync(textures?.trenchFloorMap ?? "images_level1_desktop/textures/trench_floor.webp"),
    texLoader.loadAsync(textures?.trenchFloorNormal ?? "images_level1_desktop/textures/trench_floor_normal.webp"),
    texLoader.loadAsync(textures?.trenchFloorRoughness ?? "images_level1_desktop/textures/trench_floor_roughness.webp")
  ]);
  return {
    playerBlaster: normalizeModel(blasterGltf.scene, 0.85, shadows),
    shieldProjector: normalizeModel(shieldGltf.scene, 0.56, shadows),
    hullMetalMap: configureTexture(hullMap, 2, 2, true, aniso),
    hullMetalNormal: configureTexture(hullNormal, 2, 2, false, aniso),
    hullMetalRoughness: configureTexture(hullRough, 2, 2, false, aniso),
    trenchWallMap: configureTexture(wallMap, 1, 1, true, aniso),
    trenchWallNormal: configureTexture(wallNormal, 1, 1, false, aniso),
    trenchWallRoughness: configureTexture(wallRough, 1, 1, false, aniso),
    trenchFloorMap: configureTexture(floorMap, 1, 1, true, aniso),
    trenchFloorNormal: configureTexture(floorNormal, 1, 1, false, aniso),
    trenchFloorRoughness: configureTexture(floorRough, 1, 1, false, aniso)
  };
}

// src/audio.ts
var SFX_FILES = {
  laser_fire: "assets/audio/laser_fire.wav",
  enemy_fire: "assets/audio/enemy_fire.wav",
  hit_confirm: "assets/audio/hit_confirm.wav",
  shield_deploy: "assets/audio/shield_deploy.wav",
  shield_parry: "assets/audio/shield_parry.wav",
  emp_shockwave: "assets/audio/emp_shockwave.wav",
  explosion: "assets/audio/explosion.wav",
  player_damage: "assets/audio/player_damage.wav",
  glitch_tier: "assets/audio/glitch_tier.wav",
  wave_spawn: "assets/audio/wave_spawn.wav",
  laser_grid_hum: "assets/audio/laser_grid_hum.wav",
  thruster_dash: "assets/audio/thruster_dash.wav",
  ui_click: "assets/audio/ui_click.wav"
};
var BASS_NOTES = [73.42, 73.42, 58.27, 65.41];
var ARP_PATTERN = [293.66, 349.23, 440, 523.25, 587.33, 523.25, 440, 349.23];
var LEAD_NOTES = [587.33, 659.25, 698.46, 880, 783.99, 698.46, 659.25, 523.25];
var CHIME_SEMITONES = [0, 2, 3, 5, 7, 10, 12, 14, 15, 17, 19];
var AudioEngine = class {
  ctx = null;
  masterGain = null;
  musicBusGain = null;
  bgmGain = null;
  bgmFilter = null;
  bgmSource = null;
  bgmBuffer = null;
  analyser = null;
  freqBins = null;
  noiseBuffer = null;
  buffers = /* @__PURE__ */ new Map();
  loadingPromise = null;
  unlocked = false;
  _muted = false;
  _musicMuted = false;
  bgmStarted = false;
  lastPlayedAt = /* @__PURE__ */ new Map();
  // Pool-aware SFX owner tracking: parked pool items have their owners disabled & active voices stopped immediately
  activeVoices = /* @__PURE__ */ new Set();
  voicesByOwner = /* @__PURE__ */ new Map();
  disabledOwners = /* @__PURE__ */ new Set();
  maxConcurrentVoices = 20;
  // Adaptive synthwave layer sequencer state
  seqTimer = null;
  seqStep = 0;
  combatActive = false;
  currentIntensity = 0.25;
  bossMode = false;
  lowHullTension = false;
  smoothBeat = 0;
  lastFlybyAt = 0;
  setDeviceProfile(deviceType) {
    this.maxConcurrentVoices = deviceType === "mobile" || deviceType === "ar" ? 12 : 24;
  }
  /**
   * Enables or disables SFX for a pooled entity/environment/projectile owner.
   * When disabled (parked in pool / exited FOV), any playing or looping SFX owned by it is immediately shut off.
   */
  setOwnerSfxEnabled(ownerId, enabled) {
    if (!ownerId) return;
    if (enabled) {
      this.disabledOwners.delete(ownerId);
    } else {
      this.disabledOwners.add(ownerId);
      this.stopOwnerSfx(ownerId);
    }
  }
  isOwnerSfxEnabled(ownerId) {
    if (!ownerId) return true;
    return !this.disabledOwners.has(ownerId);
  }
  stopOwnerSfx(ownerId) {
    if (!ownerId) return;
    const set = this.voicesByOwner.get(ownerId);
    if (!set || set.size === 0) return;
    const now = this.ctx ? this.ctx.currentTime : 0;
    for (const voice of [...set]) {
      try {
        voice.gain.gain.cancelScheduledValues(now);
        voice.gain.gain.setValueAtTime(0, now);
        voice.src.stop(now);
      } catch {
      }
      this.cleanupVoice(voice);
    }
    this.voicesByOwner.delete(ownerId);
  }
  stopAllPooledSfx() {
    for (const ownerId of [...this.voicesByOwner.keys()]) {
      this.stopOwnerSfx(ownerId);
    }
  }
  getActiveVoiceCount() {
    return this.activeVoices.size;
  }
  cleanupVoice(voice) {
    this.activeVoices.delete(voice);
    if (voice.ownerId) {
      const set = this.voicesByOwner.get(voice.ownerId);
      if (set) {
        set.delete(voice);
        if (set.size === 0) {
          this.voicesByOwner.delete(voice.ownerId);
        }
      }
    }
  }
  get muted() {
    return this._muted;
  }
  get musicMuted() {
    return this._musicMuted;
  }
  setMuted(muted) {
    this._muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.85, this.ctx.currentTime, 0.03);
    }
  }
  setMusicMuted(muted) {
    this._musicMuted = muted;
    if (this.musicBusGain && this.ctx) {
      this.musicBusGain.gain.setTargetAtTime(muted ? 0 : 1, this.ctx.currentTime, 0.05);
    }
  }
  toggleMute() {
    this.setMuted(!this._muted);
    return this._muted;
  }
  unlock() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this._muted ? 0 : 0.85;
      this.masterGain.connect(this.ctx.destination);
      this.musicBusGain = this.ctx.createGain();
      this.musicBusGain.gain.value = this._musicMuted ? 0 : 1;
      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 256;
      this.analyser.smoothingTimeConstant = 0.72;
      this.freqBins = new Uint8Array(new ArrayBuffer(this.analyser.frequencyBinCount));
      this.musicBusGain.connect(this.analyser);
      this.analyser.connect(this.masterGain);
      this.bgmFilter = this.ctx.createBiquadFilter();
      this.bgmFilter.type = "lowpass";
      this.bgmFilter.frequency.value = 1400;
      this.bgmFilter.Q.value = 1.4;
      this.bgmGain = this.ctx.createGain();
      this.bgmGain.gain.value = 0.28;
      this.bgmFilter.connect(this.bgmGain);
      this.bgmGain.connect(this.musicBusGain);
      const sr = this.ctx.sampleRate;
      this.noiseBuffer = this.ctx.createBuffer(1, sr * 1.5, sr);
      const ch = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < ch.length; i++) {
        ch[i] = Math.random() * 2 - 1;
      }
      this.startAdaptiveSequencer();
    }
    if (this.ctx.state === "suspended") {
      void this.ctx.resume();
    }
    this.unlocked = true;
    if (!this.loadingPromise) {
      this.loadingPromise = this.preloadAll();
    }
    this.tryStartBgm();
  }
  async preloadAll() {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const loadBuffer = async (url) => {
      try {
        const res = await fetch(url);
        if (!res.ok) return null;
        const arr = await res.arrayBuffer();
        return await ctx.decodeAudioData(arr);
      } catch {
        return null;
      }
    };
    const bgmPromise = loadBuffer("assets/audio/synthwave_bgm.mp3").then((buf) => {
      if (buf) {
        this.bgmBuffer = buf;
        this.tryStartBgm();
      }
    });
    const sfxPromises = Object.entries(SFX_FILES).map(
      async ([name, url]) => {
        const buf = await loadBuffer(url);
        if (buf) this.buffers.set(name, buf);
      }
    );
    await Promise.all([bgmPromise, ...sfxPromises]);
  }
  tryStartBgm() {
    if (!this.unlocked || this.bgmStarted || !this.ctx || !this.bgmBuffer || !this.bgmFilter) {
      return;
    }
    try {
      const src = this.ctx.createBufferSource();
      src.buffer = this.bgmBuffer;
      src.loop = true;
      src.connect(this.bgmFilter);
      src.start(0);
      this.bgmSource = src;
      this.bgmStarted = true;
    } catch {
    }
  }
  /**
   * Layered adaptive synthwave engine (132 BPM 16th-note pulse):
   * - Always: dark-synth bassline + repeating melodic arpeggio
   * - Combat intensity climb: driving punchy kick & hats
   * - Boss or high intensity: soaring cyber lead
   * - Boss or Hull < 25%: filtered rising tension sweep
   */
  startAdaptiveSequencer() {
    if (this.seqTimer !== null) return;
    const stepMs = Math.round(60 / 132 / 4 * 1e3);
    this.seqTimer = window.setInterval(() => {
      if (!this.ctx || !this.musicBusGain || this._muted || this._musicMuted || !this.combatActive) {
        return;
      }
      if (this.ctx.state !== "running") return;
      this.triggerAdaptiveStep(this.seqStep++);
    }, stepMs);
  }
  triggerAdaptiveStep(step) {
    if (!this.ctx || !this.musicBusGain) return;
    const now = this.ctx.currentTime;
    const barIdx = Math.floor(step / 16) % BASS_NOTES.length;
    const sub = step % 16;
    if (sub % 2 === 0) {
      const osc = this.ctx.createOscillator();
      const filt = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(BASS_NOTES[barIdx], now);
      filt.type = "lowpass";
      filt.frequency.setValueAtTime(360 + this.currentIntensity * 520, now);
      filt.frequency.exponentialRampToValueAtTime(140, now + 0.14);
      gain.gain.setValueAtTime(0.11, now);
      gain.gain.exponentialRampToValueAtTime(1e-3, now + 0.17);
      osc.connect(filt).connect(gain).connect(this.musicBusGain);
      osc.start(now);
      osc.stop(now + 0.18);
    }
    const arpFreq = ARP_PATTERN[step % ARP_PATTERN.length];
    const arpOsc = this.ctx.createOscillator();
    const arpFilt = this.ctx.createBiquadFilter();
    const arpGain = this.ctx.createGain();
    arpOsc.type = "triangle";
    arpOsc.frequency.setValueAtTime(arpFreq, now);
    arpFilt.type = "bandpass";
    arpFilt.frequency.setValueAtTime(900 + this.currentIntensity * 1400, now);
    arpGain.gain.setValueAtTime(0.045 + this.currentIntensity * 0.03, now);
    arpGain.gain.exponentialRampToValueAtTime(1e-3, now + 0.11);
    arpOsc.connect(arpFilt).connect(arpGain).connect(this.musicBusGain);
    arpOsc.start(now);
    arpOsc.stop(now + 0.12);
    if (this.currentIntensity >= 0.32 || this.bossMode) {
      if (sub % 4 === 0) {
        const kOsc = this.ctx.createOscillator();
        const kGain = this.ctx.createGain();
        kOsc.type = "sine";
        kOsc.frequency.setValueAtTime(135, now);
        kOsc.frequency.exponentialRampToValueAtTime(38, now + 0.12);
        kGain.gain.setValueAtTime(0.22, now);
        kGain.gain.exponentialRampToValueAtTime(1e-3, now + 0.14);
        kOsc.connect(kGain).connect(this.musicBusGain);
        kOsc.start(now);
        kOsc.stop(now + 0.15);
      }
      if (sub % 4 === 2 && this.noiseBuffer) {
        const hat = this.ctx.createBufferSource();
        hat.buffer = this.noiseBuffer;
        const hp = this.ctx.createBiquadFilter();
        hp.type = "highpass";
        hp.frequency.setValueAtTime(7500, now);
        const hGain = this.ctx.createGain();
        hGain.gain.setValueAtTime(0.045, now);
        hGain.gain.exponentialRampToValueAtTime(1e-3, now + 0.05);
        hat.connect(hp).connect(hGain).connect(this.musicBusGain);
        hat.start(now);
        hat.stop(now + 0.06);
      }
    }
    if ((this.bossMode || this.currentIntensity >= 0.62) && sub % 4 === 0) {
      const leadFreq = LEAD_NOTES[step / 4 % LEAD_NOTES.length];
      const lOsc = this.ctx.createOscillator();
      const lGain = this.ctx.createGain();
      lOsc.type = "sawtooth";
      lOsc.frequency.setValueAtTime(leadFreq, now);
      const lFilt = this.ctx.createBiquadFilter();
      lFilt.type = "lowpass";
      lFilt.frequency.setValueAtTime(2600, now);
      lGain.gain.setValueAtTime(0.05, now);
      lGain.gain.exponentialRampToValueAtTime(1e-3, now + 0.36);
      lOsc.connect(lFilt).connect(lGain).connect(this.musicBusGain);
      lOsc.start(now);
      lOsc.stop(now + 0.38);
    }
    if ((this.bossMode || this.lowHullTension) && sub === 0 && this.noiseBuffer) {
      const riser = this.ctx.createBufferSource();
      riser.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.Q.value = 3.2;
      bp.frequency.setValueAtTime(320, now);
      bp.frequency.exponentialRampToValueAtTime(2800, now + 1.2);
      const rGain = this.ctx.createGain();
      rGain.gain.setValueAtTime(5e-3, now);
      rGain.gain.linearRampToValueAtTime(0.07, now + 1);
      rGain.gain.exponentialRampToValueAtTime(1e-3, now + 1.25);
      riser.connect(bp).connect(rGain).connect(this.musicBusGain);
      riser.start(now);
      riser.stop(now + 1.3);
    }
  }
  /**
   * Real-time Web Audio FFT beat energy analyzer (0..1) driving shader glow pulses.
   * Calm & atmospheric in Wave 1; scales harder as enemy density and combo multipliers climb.
   */
  sampleBeatEnergy(wave, enemyCount, multiplier, elapsed) {
    let rawEnergy = 0;
    if (this.analyser && this.freqBins && this.ctx && this.ctx.state === "running" && !this._muted && !this._musicMuted) {
      this.analyser.getByteFrequencyData(this.freqBins);
      let sum = 0;
      const count = Math.min(10, this.freqBins.length);
      for (let i = 0; i < count; i++) {
        sum += this.freqBins[i];
      }
      rawEnergy = sum / (count * 255);
    } else {
      rawEnergy = 0.35 + 0.35 * Math.pow(0.5 + 0.5 * Math.sin(elapsed * Math.PI * 2 * (132 / 60)), 2.5);
    }
    const waveScale = wave <= 1 && multiplier <= 1 ? 0.42 : 0.65 + Math.min(0.65, (multiplier - 1) * 0.09 + enemyCount * 0.04);
    const target = Math.min(1.25, rawEnergy * waveScale * 1.45);
    this.smoothBeat += (target - this.smoothBeat) * 0.24;
    return this.smoothBeat;
  }
  setCombatIntensity(intensity, activePlay, bossActive = false, lowHull = false) {
    this.combatActive = activePlay;
    this.currentIntensity = Math.max(0, Math.min(1, intensity));
    this.bossMode = bossActive;
    this.lowHullTension = lowHull;
    if (!this.ctx || !this.bgmFilter || !this.bgmGain) return;
    const now = this.ctx.currentTime;
    const clamped = this.currentIntensity;
    const cutoff = activePlay ? 1800 + clamped * 14e3 : 1100;
    const vol = activePlay ? 0.28 + clamped * 0.14 : 0.18;
    this.bgmFilter.frequency.setTargetAtTime(cutoff, now, 0.18);
    this.bgmGain.gain.setTargetAtTime(vol, now, 0.18);
    if (this.bgmSource) {
      const rate = activePlay ? 1 + clamped * 0.05 : 0.96;
      this.bgmSource.playbackRate.setTargetAtTime(rate, now, 0.25);
    }
  }
  pulseWaveSync() {
    if (!this.ctx || !this.bgmFilter || !this.bgmGain) return;
    const now = this.ctx.currentTime;
    this.bgmFilter.frequency.cancelScheduledValues(now);
    this.bgmFilter.frequency.setValueAtTime(16e3, now);
    this.bgmFilter.frequency.exponentialRampToValueAtTime(4200, now + 0.55);
  }
  play(name, volume = 0.7, pitchJitter = 0.04, minIntervalMs = 25, panX = 0, pitchBias = 1, ownerId, loop = false) {
    if (this._muted || !this.unlocked || !this.ctx || !this.masterGain) return;
    if (ownerId && this.disabledOwners.has(ownerId)) return;
    const buf = this.buffers.get(name);
    if (!buf) return;
    const nowMs = performance.now();
    const last = this.lastPlayedAt.get(name) ?? 0;
    if (!loop && nowMs - last < minIntervalMs) return;
    this.lastPlayedAt.set(name, nowMs);
    if (this.activeVoices.size >= this.maxConcurrentVoices) {
      const oldest = this.activeVoices.values().next().value;
      if (oldest) {
        try {
          oldest.src.stop();
        } catch {
        }
        this.cleanupVoice(oldest);
      }
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.loop = loop;
    const rate = Math.max(0.5, pitchBias * (1 + (Math.random() * 2 - 1) * pitchJitter));
    src.playbackRate.value = rate;
    const gain = this.ctx.createGain();
    gain.gain.value = volume;
    if (typeof this.ctx.createStereoPanner === "function" && Math.abs(panX) > 0.02) {
      const panner = this.ctx.createStereoPanner();
      panner.pan.value = Math.max(-1, Math.min(1, panX));
      src.connect(gain).connect(panner).connect(this.masterGain);
    } else {
      src.connect(gain).connect(this.masterGain);
    }
    const voice = { src, gain, ownerId: ownerId ?? null };
    this.activeVoices.add(voice);
    if (ownerId) {
      let ownerSet = this.voicesByOwner.get(ownerId);
      if (!ownerSet) {
        ownerSet = /* @__PURE__ */ new Set();
        this.voicesByOwner.set(ownerId, ownerSet);
      }
      ownerSet.add(voice);
    }
    src.onended = () => {
      this.cleanupVoice(voice);
    };
    src.start(0);
  }
  playForOwner(ownerId, name, opts = {}) {
    if (this.disabledOwners.has(ownerId)) return;
    this.play(
      name,
      opts.volume ?? 0.7,
      opts.pitchJitter ?? 0.04,
      opts.minIntervalMs ?? 25,
      opts.panX ?? 0,
      opts.pitchBias ?? 1,
      ownerId,
      opts.loop ?? false
    );
  }
  /**
   * Musical hit chime that steps upward in pitch along a minor pentatonic scale during kill streaks.
   */
  playStreakChime(streak, panX = 0) {
    if (this._muted || !this.unlocked || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const idx = Math.max(0, Math.min(CHIME_SEMITONES.length - 1, streak % CHIME_SEMITONES.length));
    const freq = 587.33 * Math.pow(2, CHIME_SEMITONES[idx] / 12);
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.015, now + 0.14);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(1e-3, now + 0.18);
    if (typeof this.ctx.createStereoPanner === "function") {
      const pan = this.ctx.createStereoPanner();
      pan.pan.value = Math.max(-1, Math.min(1, panX));
      osc.connect(gain).connect(pan).connect(this.masterGain);
    } else {
      osc.connect(gain).connect(this.masterGain);
    }
    osc.start(now);
    osc.stop(now + 0.19);
  }
  /**
   * Resonant metallic gong-snap layered onto Shield Parries.
   */
  playParryGong() {
    if (this._muted || !this.unlocked || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const freqs = [220, 349.23, 554.37, 880];
    for (let i = 0; i < freqs.length; i++) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = i === 0 ? "triangle" : "sine";
      osc.frequency.setValueAtTime(freqs[i], now);
      osc.frequency.exponentialRampToValueAtTime(freqs[i] * 0.96, now + 0.45);
      g.gain.setValueAtTime(0.12 / (i + 1), now);
      g.gain.exponentialRampToValueAtTime(1e-3, now + 0.48);
      osc.connect(g).connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.5);
    }
  }
  /**
   * Left-to-right 3D stereo enemy flyby whoosh as hostiles rush past the cockpit.
   */
  playFlybyWhoosh(panX, ownerId) {
    if (this._muted || !this.unlocked || !this.ctx || !this.masterGain || !this.noiseBuffer) return;
    if (ownerId && this.disabledOwners.has(ownerId)) return;
    const nowMs = performance.now();
    if (nowMs - this.lastFlybyAt < 420) return;
    this.lastFlybyAt = nowMs;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.Q.value = 2.4;
    bp.frequency.setValueAtTime(420, now);
    bp.frequency.exponentialRampToValueAtTime(1650, now + 0.14);
    bp.frequency.exponentialRampToValueAtTime(240, now + 0.36);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(5e-3, now);
    g.gain.linearRampToValueAtTime(0.16, now + 0.12);
    g.gain.exponentialRampToValueAtTime(1e-3, now + 0.38);
    if (typeof this.ctx.createStereoPanner === "function") {
      const panner = this.ctx.createStereoPanner();
      const clampedPan = Math.max(-0.95, Math.min(0.95, panX));
      panner.pan.setValueAtTime(clampedPan * 0.65, now);
      panner.pan.linearRampToValueAtTime(clampedPan, now + 0.34);
      src.connect(bp).connect(g).connect(panner).connect(this.masterGain);
    } else {
      src.connect(bp).connect(g).connect(this.masterGain);
    }
    const voice = { src, gain: g, ownerId: ownerId ?? null };
    this.activeVoices.add(voice);
    if (ownerId) {
      let ownerSet = this.voicesByOwner.get(ownerId);
      if (!ownerSet) {
        ownerSet = /* @__PURE__ */ new Set();
        this.voicesByOwner.set(ownerId, ownerSet);
      }
      ownerSet.add(voice);
    }
    src.onended = () => {
      this.cleanupVoice(voice);
    };
    src.start(now);
    src.stop(now + 0.4);
  }
};

// pools/pool_base.js
import * as THREE10 from "three";

// js/enemy/enemy_shared.js
import * as THREE2 from "three";
var POOL_PARK_Y = -1e4;
var PITCH_FORWARD_RAD = THREE2.MathUtils.degToRad(10);
var PITCH_BACKWARD_RAD = THREE2.MathUtils.degToRad(-20);
var ENEMY_SPEED_MULTIPLIER = 1.02;
var cachedGeos = null;
var cachedStunGeos = /* @__PURE__ */ new Map();
function createScytheWingGeo() {
  const shape = new THREE2.Shape();
  shape.moveTo(0, 1.08);
  shape.lineTo(0.24, 0.42);
  shape.lineTo(0.32, -0.05);
  shape.lineTo(0.18, -0.62);
  shape.lineTo(-0.08, -1.12);
  shape.lineTo(-0.22, -0.48);
  shape.lineTo(-0.14, 0.14);
  shape.lineTo(-0.24, 0.58);
  shape.closePath();
  const geo = new THREE2.ExtrudeGeometry(shape, {
    depth: 0.08,
    bevelEnabled: true,
    bevelThickness: 0.03,
    bevelSize: 0.028,
    bevelSegments: 2
  });
  geo.center();
  geo.rotateY(Math.PI / 2);
  return geo;
}
function createOuterWingGeo() {
  const shape = new THREE2.Shape();
  shape.moveTo(0, 0.22);
  shape.lineTo(0.95, -0.22);
  shape.lineTo(1.12, -0.58);
  shape.lineTo(0.38, -0.34);
  shape.lineTo(0, -0.18);
  shape.closePath();
  const geo = new THREE2.ExtrudeGeometry(shape, {
    depth: 0.06,
    bevelEnabled: true,
    bevelThickness: 0.02,
    bevelSize: 0.02,
    bevelSegments: 1
  });
  geo.translate(0, 0, -0.03);
  return geo;
}
function createStealthWingGeo() {
  const shape = new THREE2.Shape();
  shape.moveTo(0, 0.48);
  shape.lineTo(1.38, 0.14);
  shape.lineTo(1.56, -0.46);
  shape.lineTo(0.84, -0.22);
  shape.lineTo(0.46, -0.96);
  shape.lineTo(0, -0.42);
  shape.closePath();
  const geo = new THREE2.ExtrudeGeometry(shape, {
    depth: 0.07,
    bevelEnabled: true,
    bevelThickness: 0.024,
    bevelSize: 0.022,
    bevelSegments: 1
  });
  geo.translate(0, 0, -0.035);
  return geo;
}
function createTorpedoFinGeo() {
  const shape = new THREE2.Shape();
  shape.moveTo(0, 0.08);
  shape.lineTo(0.55, -0.38);
  shape.lineTo(0.42, -0.68);
  shape.lineTo(0, -0.44);
  shape.closePath();
  const geo = new THREE2.ExtrudeGeometry(shape, {
    depth: 0.05,
    bevelEnabled: true,
    bevelThickness: 0.015,
    bevelSize: 0.015,
    bevelSegments: 1
  });
  geo.translate(0, 0, -0.025);
  return geo;
}
function getSharedGeometries() {
  if (cachedGeos) return cachedGeos;
  const thrusterPod = new THREE2.CylinderGeometry(0.14, 0.17, 0.48, 12);
  thrusterPod.rotateX(Math.PI / 2);
  const thrusterCore = new THREE2.ConeGeometry(0.12, 0.42, 10);
  thrusterCore.rotateX(-Math.PI / 2);
  const sensorHousing = new THREE2.CylinderGeometry(0.075, 0.085, 0.14, 10);
  sensorHousing.rotateX(Math.PI / 2);
  const sensorGlow = new THREE2.CylinderGeometry(0.052, 0.052, 0.04, 10);
  sensorGlow.rotateX(Math.PI / 2);
  const shoulderHub = new THREE2.CylinderGeometry(0.18, 0.18, 0.34, 12);
  shoulderHub.rotateZ(Math.PI / 2);
  const shoulderCollar = new THREE2.TorusGeometry(0.2, 0.042, 8, 16);
  shoulderCollar.rotateY(Math.PI / 2);
  const torpedoBody = new THREE2.CylinderGeometry(0.32, 0.24, 1.35, 8);
  torpedoBody.rotateX(Math.PI / 2);
  const torpedoNose = new THREE2.ConeGeometry(0.32, 0.65, 8);
  torpedoNose.rotateX(Math.PI / 2);
  const torpedoTail = new THREE2.ConeGeometry(0.22, 0.52, 8);
  torpedoTail.rotateX(-Math.PI / 2);
  cachedGeos = {
    chassisSphere: new THREE2.SphereGeometry(0.62, 18, 14),
    carapaceSphere: new THREE2.SphereGeometry(0.68, 18, 14),
    rearHullSphere: new THREE2.SphereGeometry(0.54, 14, 12),
    browHood: new THREE2.BoxGeometry(0.72, 0.16, 0.5),
    foreheadCrest: new THREE2.BoxGeometry(0.34, 0.24, 0.94),
    cheekPlate: new THREE2.BoxGeometry(0.24, 0.52, 0.68),
    shoulderHub,
    shoulderCollar,
    eyeOuterBezel: new THREE2.TorusGeometry(0.42, 0.075, 10, 24),
    eyeInnerBezel: new THREE2.TorusGeometry(0.34, 0.04, 8, 20),
    eyeDome: new THREE2.SphereGeometry(0.34, 18, 12),
    eyePupil: new THREE2.SphereGeometry(0.13, 12, 10),
    eyeIrisRib: new THREE2.BoxGeometry(0.026, 0.24, 0.04),
    sensorHousing,
    sensorGlow,
    dorsalSpike: new THREE2.ConeGeometry(0.085, 0.86, 4),
    thrusterPod,
    thrusterRim: new THREE2.TorusGeometry(0.15, 0.032, 8, 14),
    thrusterCore,
    retroVent: new THREE2.BoxGeometry(0.18, 0.08, 0.06),
    scytheWing: createScytheWingGeo(),
    outerWing: createOuterWingGeo(),
    stealthWing: createStealthWingGeo(),
    clawUpper: new THREE2.CylinderGeometry(0.07, 0.055, 0.52, 6),
    clawLower: new THREE2.ConeGeometry(0.058, 0.68, 5),
    clawJoint: new THREE2.SphereGeometry(0.082, 8, 8),
    torpedoBody,
    torpedoNose,
    torpedoRing: new THREE2.TorusGeometry(0.38, 0.055, 8, 18),
    torpedoFin: createTorpedoFinGeo(),
    torpedoTail
  };
  return cachedGeos;
}
function makeArmorMaterial(assets, colorHex, metalness, roughness, emissiveHex = 1451069, emissiveIntensity = 0.45) {
  return new THREE2.MeshStandardMaterial({
    color: colorHex,
    map: assets.hullMetalMap,
    normalMap: assets.hullMetalNormal,
    roughnessMap: assets.hullMetalRoughness,
    metalness,
    roughness,
    emissive: emissiveHex,
    emissiveIntensity
  });
}
function makeEmissiveMat(colorHex, emissiveIntensity, roughness = 0.16) {
  return new THREE2.MeshStandardMaterial({
    color: colorHex,
    emissive: colorHex,
    emissiveIntensity,
    metalness: 0.1,
    roughness
  });
}
function enableShadows(group) {
  group.traverse((obj) => {
    if (obj.isMesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
    }
  });
}
var sharedStunMat = null;
var sharedStunCoreMat = null;
var sharedLightningCyanMat = null;
var sharedLightningWhiteMat = null;
function regenerateLightningBolt(line, radius) {
  const posAttr = line.geometry.getAttribute("position");
  const arr = posAttr.array;
  const segs = posAttr.count - 1;
  const theta1 = Math.random() * Math.PI * 2;
  const phi1 = Math.acos(2 * Math.random() - 1);
  const theta2 = theta1 + (Math.random() * 1.4 + 0.9) * (Math.random() < 0.5 ? 1 : -1);
  const phi2 = Math.acos(THREE2.MathUtils.clamp(2 * Math.random() - 1, -0.92, 0.92));
  const r1 = radius * (0.72 + Math.random() * 0.35);
  const r2 = radius * (0.78 + Math.random() * 0.42);
  const ax = r1 * Math.sin(phi1) * Math.cos(theta1);
  const ay = r1 * Math.cos(phi1);
  const az = r1 * Math.sin(phi1) * Math.sin(theta1);
  const bx = r2 * Math.sin(phi2) * Math.cos(theta2);
  const by = r2 * Math.cos(phi2);
  const bz = r2 * Math.sin(phi2) * Math.sin(theta2);
  const jitterAmp = radius * 0.36;
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    let px = ax + (bx - ax) * t;
    let py = ay + (by - ay) * t;
    let pz = az + (bz - az) * t;
    if (i > 0 && i < segs) {
      const arch = Math.sin(t * Math.PI);
      const len = Math.hypot(px, py, pz) || 1;
      const outPush = radius * 0.32 * arch;
      px += px / len * outPush + (Math.random() - 0.5) * jitterAmp * arch;
      py += py / len * outPush + (Math.random() - 0.5) * jitterAmp * arch;
      pz += pz / len * outPush + (Math.random() - 0.5) * jitterAmp * arch;
    }
    arr[i * 3] = px;
    arr[i * 3 + 1] = py;
    arr[i * 3 + 2] = pz;
  }
  posAttr.needsUpdate = true;
}
function createStunRing(radius) {
  const key = radius.toFixed(2);
  let geo = cachedStunGeos.get(key);
  if (!geo) {
    geo = new THREE2.TorusGeometry(radius * 0.96, 0.055, 8, 28);
    cachedStunGeos.set(key, geo);
  }
  if (!sharedStunMat) {
    sharedStunMat = new THREE2.MeshBasicMaterial({
      color: 61695,
      transparent: true,
      opacity: 0.88,
      blending: THREE2.AdditiveBlending,
      depthWrite: false
    });
  }
  if (!sharedStunCoreMat) {
    sharedStunCoreMat = new THREE2.MeshBasicMaterial({
      color: 12124159,
      transparent: true,
      opacity: 0.92,
      blending: THREE2.AdditiveBlending,
      depthWrite: false
    });
  }
  if (!sharedLightningCyanMat) {
    sharedLightningCyanMat = new THREE2.LineBasicMaterial({
      color: 62975,
      transparent: true,
      opacity: 0.96,
      blending: THREE2.AdditiveBlending,
      depthWrite: false
    });
  }
  if (!sharedLightningWhiteMat) {
    sharedLightningWhiteMat = new THREE2.LineBasicMaterial({
      color: 14221311,
      transparent: true,
      opacity: 0.98,
      blending: THREE2.AdditiveBlending,
      depthWrite: false
    });
  }
  const group = new THREE2.Group();
  const outerRing = new THREE2.Mesh(geo, sharedStunMat);
  const innerRing = new THREE2.Mesh(geo, sharedStunCoreMat);
  innerRing.scale.setScalar(0.84);
  innerRing.rotation.set(Math.PI * 0.35, Math.PI * 0.25, 0);
  group.add(outerRing);
  group.add(innerRing);
  const lightningLines = [];
  const boltCount = 5;
  const vertCount = 7;
  for (let i = 0; i < boltCount; i++) {
    const lineGeo = new THREE2.BufferGeometry();
    const positions = new Float32Array(vertCount * 3);
    lineGeo.setAttribute("position", new THREE2.BufferAttribute(positions, 3));
    const line = new THREE2.Line(
      lineGeo,
      i % 2 === 0 ? sharedLightningWhiteMat : sharedLightningCyanMat
    );
    line.frustumCulled = false;
    regenerateLightningBolt(line, radius);
    group.add(line);
    lightningLines.push(line);
  }
  group.userData.outerRing = outerRing;
  group.userData.innerRing = innerRing;
  group.userData.lightningLines = lightningLines;
  group.userData.arcTimer = 0;
  group.visible = false;
  return group;
}
function updateStunLightning(stunGroup, radius, dt, elapsed) {
  if (!stunGroup || !stunGroup.userData) return;
  const outerRing = stunGroup.userData.outerRing;
  const innerRing = stunGroup.userData.innerRing;
  if (outerRing) {
    outerRing.rotation.z += dt * 7.5;
    outerRing.rotation.x += dt * 4.8;
  }
  if (innerRing) {
    innerRing.rotation.z -= dt * 9.2;
    innerRing.rotation.y += dt * 6.4;
  }
  const lines = stunGroup.userData.lightningLines;
  if (lines && lines.length > 0) {
    stunGroup.userData.arcTimer = (stunGroup.userData.arcTimer || 0) - dt;
    if (stunGroup.userData.arcTimer <= 0) {
      stunGroup.userData.arcTimer = 0.045;
      for (let i = 0; i < lines.length; i++) {
        regenerateLightningBolt(lines[i], radius);
      }
    }
    const pulse = 0.92 + 0.16 * Math.sin(elapsed * 42);
    stunGroup.scale.setScalar(pulse);
  }
}
function setEnemyOpacity(enemy, opacity) {
  const isTransparent = opacity < 0.99;
  for (const mat of enemy.rig.allMaterials) {
    mat.transparent = isTransparent;
    mat.opacity = opacity;
  }
}
function createSpikedSentinelRig(assets, isStealth, radius) {
  const g = getSharedGeometries();
  const root = new THREE2.Group();
  const bodyPivot = new THREE2.Group();
  const clawPivot = new THREE2.Group();
  root.add(bodyPivot);
  bodyPivot.add(clawPivot);
  const armorMat = makeArmorMaterial(
    assets,
    isStealth ? 7297958 : 10137807,
    0.42,
    0.34,
    isStealth ? 2364482 : 1714244,
    0.55
  );
  const darkMat = makeArmorMaterial(
    assets,
    isStealth ? 3878752 : 5662338,
    0.4,
    0.44,
    isStealth ? 1313833 : 1054763,
    0.42
  );
  const bladeMat = makeArmorMaterial(
    assets,
    isStealth ? 10257110 : 13031666,
    0.48,
    0.26,
    isStealth ? 3349596 : 2242137,
    0.6
  );
  const eyeGlowMat = makeEmissiveMat(isStealth ? 14239471 : 16718891, 2.4);
  const eyeCoreMat = makeEmissiveMat(isStealth ? 16740607 : 16734774, 3.6);
  const portGlowMat = makeEmissiveMat(isStealth ? 12592851 : 16720962, 2);
  const thrusterMat = makeEmissiveMat(isStealth ? 10182117 : 3729663, 2.8);
  const retroMat = makeEmissiveMat(isStealth ? 62932 : 16754219, 0.45);
  const thrusterMats = [thrusterMat];
  const reverseThrusterMats = [retroMat];
  const allMaterials = [
    armorMat,
    darkMat,
    bladeMat,
    eyeGlowMat,
    eyeCoreMat,
    portGlowMat,
    thrusterMat,
    retroMat
  ];
  const innerChassis = new THREE2.Mesh(g.chassisSphere, darkMat);
  innerChassis.scale.set(1.02, 0.96, 1.18);
  innerChassis.position.set(0, 0.02, -0.06);
  bodyPivot.add(innerChassis);
  const upperCarapace = new THREE2.Mesh(g.carapaceSphere, armorMat);
  upperCarapace.scale.set(0.98, 0.84, 1.12);
  upperCarapace.position.set(0, 0.16, -0.04);
  bodyPivot.add(upperCarapace);
  const foreheadCrest = new THREE2.Mesh(g.foreheadCrest, armorMat);
  foreheadCrest.position.set(0, 0.58, -0.02);
  foreheadCrest.rotation.x = 0.22;
  bodyPivot.add(foreheadCrest);
  const browHood = new THREE2.Mesh(g.browHood, bladeMat);
  browHood.position.set(0, 0.42, 0.36);
  browHood.rotation.x = 0.44;
  bodyPivot.add(browHood);
  for (const s of [-1, 1]) {
    const cheek = new THREE2.Mesh(g.cheekPlate, armorMat);
    cheek.position.set(s * 0.52, 0.06, 0.12);
    cheek.rotation.set(-0.08, s * 0.28, s * 0.18);
    bodyPivot.add(cheek);
    const hub = new THREE2.Mesh(g.shoulderHub, darkMat);
    hub.position.set(s * 0.66, 0.12, -0.02);
    bodyPivot.add(hub);
    const collar = new THREE2.Mesh(g.shoulderCollar, bladeMat);
    collar.position.set(s * 0.62, 0.12, -0.02);
    bodyPivot.add(collar);
    const retro = new THREE2.Mesh(g.retroVent, retroMat);
    retro.position.set(s * 0.44, -0.22, 0.46);
    retro.rotation.y = s * 0.22;
    bodyPivot.add(retro);
  }
  const rearHull = new THREE2.Mesh(g.rearHullSphere, darkMat);
  rearHull.scale.set(1.06, 0.88, 0.92);
  rearHull.position.set(0, 0.08, -0.46);
  bodyPivot.add(rearHull);
  const thrusterOffsets = [
    [-0.46, 0.34, -0.62],
    [0.46, 0.34, -0.62],
    [-0.44, -0.04, -0.68],
    [0.44, -0.04, -0.68]
  ];
  for (const [tx, ty, tz] of thrusterOffsets) {
    const pod = new THREE2.Mesh(g.thrusterPod, armorMat);
    pod.position.set(tx, ty, tz);
    bodyPivot.add(pod);
    const rim = new THREE2.Mesh(g.thrusterRim, darkMat);
    rim.position.set(tx, ty, tz - 0.22);
    bodyPivot.add(rim);
    const flame = new THREE2.Mesh(g.thrusterCore, thrusterMat);
    flame.position.set(tx, ty, tz - 0.38);
    bodyPivot.add(flame);
  }
  const eyeZ = 0.56;
  const eyeY = 0.04;
  const outerBezel = new THREE2.Mesh(g.eyeOuterBezel, armorMat);
  outerBezel.position.set(0, eyeY, eyeZ - 0.03);
  bodyPivot.add(outerBezel);
  const innerBezel = new THREE2.Mesh(g.eyeInnerBezel, darkMat);
  innerBezel.position.set(0, eyeY, eyeZ + 0.02);
  bodyPivot.add(innerBezel);
  const eyeDome = new THREE2.Mesh(g.eyeDome, eyeGlowMat);
  eyeDome.position.set(0, eyeY, eyeZ - 0.02);
  eyeDome.scale.set(1, 1, 0.46);
  bodyPivot.add(eyeDome);
  const eyePupil = new THREE2.Mesh(g.eyePupil, eyeCoreMat);
  eyePupil.position.set(0, eyeY, eyeZ + 0.12);
  eyePupil.scale.set(1, isStealth ? 0.45 : 1, 0.55);
  bodyPivot.add(eyePupil);
  const ribCount = 12;
  for (let i = 0; i < ribCount; i++) {
    const ang = i / ribCount * Math.PI * 2;
    const rib = new THREE2.Mesh(g.eyeIrisRib, darkMat);
    const r = 0.23;
    rib.position.set(Math.cos(ang) * r, eyeY + Math.sin(ang) * r, eyeZ + 0.075);
    rib.rotation.z = ang - Math.PI / 2;
    bodyPivot.add(rib);
  }
  const portDegs = [-68, -34, 0, 34, 68];
  for (const deg of portDegs) {
    const rad = THREE2.MathUtils.degToRad(deg);
    const pr = 0.48;
    const px = Math.sin(rad) * pr;
    const py = eyeY - Math.cos(rad) * pr - 0.02;
    const pz = eyeZ - 0.02 - Math.abs(Math.sin(rad)) * 0.06;
    const port = new THREE2.Mesh(g.sensorHousing, armorMat);
    port.position.set(px, py, pz);
    bodyPivot.add(port);
    const glow = new THREE2.Mesh(g.sensorGlow, portGlowMat);
    glow.position.set(px, py, pz + 0.07);
    bodyPivot.add(glow);
  }
  const spikeScale = isStealth ? 1.18 : 1.05;
  const dorsalConfigs = [
    [0, 0.96, -0.08, -0.22, 1.05 * spikeScale],
    [0, 1.04, -0.34, -0.34, 1.18 * spikeScale],
    [-0.22, 0.88, -0.18, -0.26, 0.82 * spikeScale],
    [0.22, 0.88, -0.18, -0.26, 0.82 * spikeScale],
    [-0.34, 0.72, -0.38, -0.38, 0.68 * spikeScale],
    [0.34, 0.72, -0.38, -0.38, 0.68 * spikeScale]
  ];
  for (const [sx, sy, sz, rx, sc] of dorsalConfigs) {
    const spike = new THREE2.Mesh(g.dorsalSpike, bladeMat);
    spike.position.set(sx, sy, sz);
    spike.rotation.x = rx;
    spike.rotation.z = -sx * 0.45;
    spike.scale.set(0.85, sc, 1.25);
    bodyPivot.add(spike);
  }
  const wingSpan = isStealth ? 1.12 : 1;
  for (const s of [-1, 1]) {
    const scythe = new THREE2.Mesh(g.scytheWing, bladeMat);
    scythe.position.set(s * 0.94 * wingSpan, 0.06, -0.02);
    scythe.rotation.z = s * -0.08;
    scythe.rotation.y = s * -0.14;
    scythe.scale.set(1, isStealth ? 1.12 : 1.04, 1);
    bodyPivot.add(scythe);
    const outer = new THREE2.Mesh(isStealth ? g.stealthWing : g.outerWing, armorMat);
    outer.position.set(s * 0.74 * wingSpan, 0.04, -0.18);
    outer.scale.set(s, 1, 1);
    outer.rotation.y = s * 0.28;
    bodyPivot.add(outer);
    if (isStealth) {
      const strip = new THREE2.Mesh(g.retroVent, eyeGlowMat);
      strip.position.set(s * 1.42, 0.14, -0.24);
      strip.scale.set(2.4, 0.45, 0.6);
      strip.rotation.z = s * -0.24;
      bodyPivot.add(strip);
    }
  }
  clawPivot.position.set(0, -0.44, 0.04);
  for (const s of [-1, 1]) {
    const hipF = new THREE2.Mesh(g.clawJoint, darkMat);
    hipF.position.set(s * 0.44, 0, 0.2);
    clawPivot.add(hipF);
    const upperF = new THREE2.Mesh(g.clawUpper, armorMat);
    upperF.position.set(s * 0.5, -0.26, 0.24);
    upperF.rotation.z = s * 0.18;
    upperF.rotation.x = 0.12;
    clawPivot.add(upperF);
    const kneeF = new THREE2.Mesh(g.clawJoint, darkMat);
    kneeF.position.set(s * 0.52, -0.52, 0.28);
    kneeF.scale.setScalar(0.85);
    clawPivot.add(kneeF);
    const lowerF = new THREE2.Mesh(g.clawLower, bladeMat);
    lowerF.position.set(s * 0.38, -0.82, 0.24);
    lowerF.rotation.z = s * -0.34;
    lowerF.rotation.x = Math.PI + 0.14;
    clawPivot.add(lowerF);
    const hipR = new THREE2.Mesh(g.clawJoint, darkMat);
    hipR.position.set(s * 0.3, -0.04, -0.14);
    clawPivot.add(hipR);
    const upperR = new THREE2.Mesh(g.clawUpper, darkMat);
    upperR.position.set(s * 0.34, -0.3, -0.12);
    upperR.rotation.z = s * 0.1;
    clawPivot.add(upperR);
    const lowerR = new THREE2.Mesh(g.clawLower, bladeMat);
    lowerR.position.set(s * 0.26, -0.82, -0.06);
    lowerR.rotation.z = s * -0.16;
    lowerR.rotation.x = Math.PI - 0.12;
    lowerR.scale.set(0.88, 1.18, 0.88);
    clawPivot.add(lowerR);
  }
  bodyPivot.scale.setScalar(isStealth ? 1.08 : 0.98);
  const stunRing = createStunRing(radius);
  bodyPivot.add(stunRing);
  enableShadows(root);
  return {
    root,
    bodyPivot,
    clawPivot,
    stunRing,
    thrusterMats,
    reverseThrusterMats,
    eyeCoreMat,
    allMaterials
  };
}
function updateDroneManeuver(enemy, dt, ctx) {
  const inRange = enemy.dist <= ctx.engagementDist;
  if (inRange) {
    enemy.hasEnteredEngagement = true;
  }
  const prevLocalX = enemy.localX;
  let targetPitchRad = 0;
  let mainThrustGlow = 1.6;
  let retroThrustGlow = 0.25;
  enemy.maneuverTimer += dt;
  const u = Math.min(1, enemy.maneuverTimer / Math.max(0.05, enemy.maneuverDuration));
  const maxPocketDist = ctx.engagementDist - 1.5;
  const minPocketDist = 8.5;
  if (enemy.maneuverPhase === "vertical_pre_surge") {
    targetPitchRad = 0;
    mainThrustGlow = 1.4;
    if (enemy.maneuverTimer >= enemy.maneuverDuration) {
      enemy.maneuverPhase = "tilt_forward_surge";
      enemy.maneuverTimer = 0;
      enemy.maneuverDuration = inRange ? 0.92 + Math.random() * 0.36 : 1.15 + Math.random() * 0.35;
    }
  } else if (enemy.maneuverPhase === "tilt_forward_surge") {
    targetPitchRad = PITCH_FORWARD_RAD;
    mainThrustGlow = 3.5;
    const surgeEase = Math.sin(Math.min(1, u * 1.15) * (Math.PI / 2));
    if (!inRange) {
      const approachSpeed = enemy.speed * 2.55 * (0.45 + 0.55 * surgeEase);
      enemy.dist = Math.max(minPocketDist, enemy.dist - approachSpeed * dt);
    } else {
      const pocketSurgeSpeed = (enemy.kind === "stealth" ? 13.5 : 11.5) * ENEMY_SPEED_MULTIPLIER * (0.4 + 0.6 * surgeEase);
      enemy.dist = Math.max(minPocketDist, enemy.dist - pocketSurgeSpeed * dt);
    }
    if (enemy.maneuverTimer >= enemy.maneuverDuration || inRange && enemy.dist <= minPocketDist + 0.15) {
      enemy.maneuverPhase = "return_vertical_fwd";
      enemy.maneuverTimer = 0;
      enemy.maneuverDuration = 0.34 + Math.random() * 0.08;
    }
  } else if (enemy.maneuverPhase === "return_vertical_fwd") {
    targetPitchRad = 0;
    mainThrustGlow = 1.2;
    const coastSpeed = (inRange ? 3 * ENEMY_SPEED_MULTIPLIER : enemy.speed * 0.7) * (1 - u);
    enemy.dist = Math.max(minPocketDist, enemy.dist - coastSpeed * dt);
    if (enemy.maneuverTimer >= enemy.maneuverDuration) {
      enemy.maneuverPhase = "tilt_back_pullback";
      enemy.maneuverTimer = 0;
      enemy.maneuverDuration = 0.8 + Math.random() * 0.24;
      enemy.pullbackDist = 3.6 + Math.random() * 2.2;
      enemy.evadeShiftX = (Math.random() < 0.5 ? -1 : 1) * (1.2 + Math.random() * 1.4);
      enemy.evadeShiftY = (Math.random() - 0.5) * 1.5;
    }
  } else if (enemy.maneuverPhase === "tilt_back_pullback") {
    targetPitchRad = PITCH_BACKWARD_RAD;
    mainThrustGlow = 0.55;
    retroThrustGlow = 3.4;
    const bell = 1 - Math.cos(u * Math.PI * 2);
    const backSpeed = enemy.pullbackDist / enemy.maneuverDuration * bell * ENEMY_SPEED_MULTIPLIER;
    const distCeil = enemy.hasEnteredEngagement ? maxPocketDist : ctx.wormholeDist - 4;
    enemy.dist = Math.min(distCeil, enemy.dist + backSpeed * dt);
    enemy.baseX = Math.max(
      -ctx.trenchHalfW + 2.4,
      Math.min(
        ctx.trenchHalfW - 2.4,
        enemy.baseX + enemy.evadeShiftX * 0.65 * ENEMY_SPEED_MULTIPLIER * bell * dt
      )
    );
    enemy.baseY = Math.max(
      -ctx.trenchHalfH + 1.8,
      Math.min(
        ctx.trenchHalfH - 1.8,
        enemy.baseY + enemy.evadeShiftY * 0.65 * ENEMY_SPEED_MULTIPLIER * bell * dt
      )
    );
    if (enemy.maneuverTimer >= enemy.maneuverDuration) {
      enemy.maneuverPhase = "return_vertical_back";
      enemy.maneuverTimer = 0;
      enemy.maneuverDuration = 0.34 + Math.random() * 0.08;
    }
  } else {
    targetPitchRad = 0;
    mainThrustGlow = 1.5;
    retroThrustGlow = 0.4 * (1 - u);
    if (enemy.maneuverTimer >= enemy.maneuverDuration) {
      enemy.maneuverPhase = "tilt_forward_surge";
      enemy.maneuverTimer = 0;
      enemy.maneuverDuration = inRange ? 0.92 + Math.random() * 0.36 : 1.15 + Math.random() * 0.35;
    }
  }
  const weaveSpeed = (enemy.kind === "stealth" ? 2.3 : 1.45) * ENEMY_SPEED_MULTIPLIER;
  const targetX = Math.max(
    -ctx.trenchHalfW + 1.8,
    Math.min(
      ctx.trenchHalfW - 1.8,
      enemy.baseX + Math.sin(ctx.elapsed * weaveSpeed + enemy.phase) * enemy.ampX
    )
  );
  const targetY = Math.max(
    -ctx.trenchHalfH + 1.4,
    Math.min(
      ctx.trenchHalfH - 1.4,
      enemy.baseY + Math.cos(ctx.elapsed * (weaveSpeed * 0.85) + enemy.phase) * enemy.ampY
    )
  );
  const strafeTrackRate = 3.6 * ENEMY_SPEED_MULTIPLIER;
  enemy.localX += (targetX - enemy.localX) * Math.min(1, dt * strafeTrackRate);
  enemy.localY += (targetY - enemy.localY) * Math.min(1, dt * strafeTrackRate);
  return { prevLocalX, targetPitchRad, mainThrustGlow, retroThrustGlow };
}
function applyOrientationAndFeedback(enemy, dt, ctx, prevLocalX, targetPitchRad, mainThrustGlow, retroThrustGlow) {
  const pitchLerp = 1 - Math.exp(-11 * dt);
  const orientLerp = 1 - Math.exp(-8 * dt);
  enemy.pitchRad += (targetPitchRad - enemy.pitchRad) * pitchLerp;
  const dxToPlayer = ctx.playerX - enemy.localX;
  const dzToPlayer = Math.max(6, 4 + enemy.dist);
  const targetYaw = THREE2.MathUtils.clamp(Math.atan2(dxToPlayer, dzToPlayer), -0.35, 0.35);
  enemy.yawRad += (targetYaw - enemy.yawRad) * orientLerp;
  const vx = dt > 1e-5 ? (enemy.localX - prevLocalX) / dt : 0;
  const targetRoll = THREE2.MathUtils.clamp(-vx * 0.032, -0.24, 0.24);
  enemy.rollRad += (targetRoll - enemy.rollRad) * orientLerp;
  ctx.syncCurveTransform(enemy);
  enemy.rig.bodyPivot.rotation.x = enemy.pitchRad;
  enemy.rig.clawPivot.rotation.x = -enemy.pitchRad * 0.55 + Math.sin(ctx.elapsed * 3.8 + enemy.phase) * 0.04;
  for (const tm of enemy.rig.thrusterMats) {
    tm.emissiveIntensity += (mainThrustGlow - tm.emissiveIntensity) * pitchLerp;
  }
  for (const rm of enemy.rig.reverseThrusterMats) {
    rm.emissiveIntensity += (retroThrustGlow - rm.emissiveIntensity) * pitchLerp;
  }
  enemy.rig.eyeCoreMat.emissiveIntensity = 3.2 + enemy.chargeGlow * 3;
}

// js/enemy/sentinel_drone.js
var SENTINEL_DRONE_CONFIG = {
  kind: "sentinel",
  poolSize: 18,
  radius: 1.55,
  basePoints: 120
};
function createSentinelDroneRig(assets) {
  return createSpikedSentinelRig(assets, false, SENTINEL_DRONE_CONFIG.radius);
}
function resetSentinelDroneState(enemy, id, wave, spawnX, spawnY, spawnDist) {
  const hp = wave === 1 ? 1 : 2;
  const speed = (16 + wave * 1.1) * ENEMY_SPEED_MULTIPLIER;
  enemy.id = id;
  enemy.kind = SENTINEL_DRONE_CONFIG.kind;
  enemy.hp = hp;
  enemy.maxHp = hp;
  enemy.radius = SENTINEL_DRONE_CONFIG.radius;
  enemy.speed = speed;
  enemy.localX = spawnX;
  enemy.localY = spawnY;
  enemy.dist = spawnDist;
  enemy.baseX = spawnX;
  enemy.baseY = spawnY;
  enemy.phase = Math.random() * Math.PI * 2;
  enemy.ampX = 2.1 + Math.random() * 2;
  enemy.ampY = 1.2 + Math.random() * 1.3;
  enemy.fireTimer = 0.75 + Math.random() * 0.85;
  enemy.chargeGlow = 0;
  enemy.stunTimer = 0;
  enemy.cloakTimer = 0;
  enemy.cloaked = false;
  enemy.hoverZ = -11.5 - Math.random() * 6.5;
  enemy.maneuverPhase = "vertical_pre_surge";
  enemy.maneuverTimer = 0;
  enemy.maneuverDuration = 0.25 + Math.random() * 0.18;
  enemy.pitchRad = 0;
  enemy.rollRad = 0;
  enemy.yawRad = 0;
  enemy.pullbackDist = 3.6 + Math.random() * 2.2;
  enemy.evadeShiftX = 0;
  enemy.evadeShiftY = 0;
  enemy.hasEnteredEngagement = false;
  enemy.torpedoPulledBack = false;
  enemy.stunRing.visible = false;
  enemy.rig.bodyPivot.rotation.set(0, 0, 0);
  enemy.rig.clawPivot.rotation.set(0, 0, 0);
  setEnemyOpacity(enemy, 1);
}
function updateSentinelDrone(enemy, dt, ctx) {
  const { prevLocalX, targetPitchRad, mainThrustGlow, retroThrustGlow } = updateDroneManeuver(
    enemy,
    dt,
    ctx
  );
  if (enemy.dist <= ctx.engagementDist && !enemy.cloaked) {
    enemy.fireTimer -= dt;
    enemy.chargeGlow = enemy.fireTimer < 0.4 ? 1 - enemy.fireTimer / 0.4 : 0;
    if (enemy.fireTimer <= 0) {
      ctx.syncCurveTransform(enemy);
      ctx.fireEnemyLaser(enemy);
      enemy.chargeGlow = 0;
      enemy.fireTimer = Math.max(1.3, 2.5 - ctx.wave * 0.1);
    }
  } else {
    enemy.chargeGlow = 0;
  }
  applyOrientationAndFeedback(
    enemy,
    dt,
    ctx,
    prevLocalX,
    targetPitchRad,
    mainThrustGlow,
    retroThrustGlow
  );
  return "alive";
}

// js/enemy/energy_torpedo.js
import * as THREE3 from "three";
var ENERGY_TORPEDO_CONFIG = {
  kind: "torpedo",
  poolSize: 12,
  radius: 1.25,
  basePoints: 150
};
function createEnergyTorpedoRig(assets) {
  const g = getSharedGeometries();
  const root = new THREE3.Group();
  const bodyPivot = new THREE3.Group();
  const clawPivot = new THREE3.Group();
  root.add(bodyPivot);
  bodyPivot.add(clawPivot);
  const armorMat = makeArmorMaterial(assets, 10136004, 0.44, 0.34, 2497070, 0.5);
  const darkMat = makeArmorMaterial(assets, 5661306, 0.42, 0.42, 1449264, 0.4);
  const coreMat = makeEmissiveMat(16739098, 2.8);
  const tipMat = makeEmissiveMat(16762967, 3.4);
  const thrusterMat = makeEmissiveMat(58879, 2.8);
  const retroMat = makeEmissiveMat(16752412, 0.6);
  const thrusterMats = [thrusterMat];
  const reverseThrusterMats = [retroMat];
  const allMaterials = [armorMat, darkMat, coreMat, tipMat, thrusterMat, retroMat];
  const body = new THREE3.Mesh(g.torpedoBody, armorMat);
  bodyPivot.add(body);
  const nose = new THREE3.Mesh(g.torpedoNose, darkMat);
  nose.position.set(0, 0, 0.98);
  bodyPivot.add(nose);
  const noseTip = new THREE3.Mesh(g.eyePupil, tipMat);
  noseTip.position.set(0, 0, 1.24);
  noseTip.scale.set(0.85, 0.85, 1.35);
  bodyPivot.add(noseTip);
  for (const zOff of [-0.24, 0.34]) {
    const ring = new THREE3.Mesh(g.torpedoRing, coreMat);
    ring.position.set(0, 0, zOff);
    bodyPivot.add(ring);
  }
  const finAngles = [0, Math.PI / 2, Math.PI, 3 * Math.PI / 2];
  for (let i = 0; i < finAngles.length; i++) {
    const fin = new THREE3.Mesh(g.torpedoFin, i % 2 === 1 ? armorMat : darkMat);
    const isVertical = i === 1 || i === 3;
    fin.rotation.z = finAngles[i];
    fin.rotation.y = Math.PI / 2;
    fin.position.set(0, 0, -0.25);
    fin.scale.set(1, isVertical ? 1.35 : 1.05, 1);
    bodyPivot.add(fin);
  }
  const tail = new THREE3.Mesh(g.torpedoTail, thrusterMat);
  tail.position.set(0, 0, -0.92);
  bodyPivot.add(tail);
  for (const sx of [-1, 1]) {
    const rv = new THREE3.Mesh(g.retroVent, retroMat);
    rv.position.set(sx * 0.24, -0.18, 0.56);
    bodyPivot.add(rv);
  }
  bodyPivot.scale.setScalar(1);
  const stunRing = createStunRing(ENERGY_TORPEDO_CONFIG.radius);
  bodyPivot.add(stunRing);
  enableShadows(root);
  return {
    root,
    bodyPivot,
    clawPivot,
    stunRing,
    thrusterMats,
    reverseThrusterMats,
    eyeCoreMat: tipMat,
    allMaterials
  };
}
function resetEnergyTorpedoState(enemy, id, wave, spawnX, spawnY, spawnDist) {
  const hp = 1;
  const speed = (32 + wave * 1.8) * ENEMY_SPEED_MULTIPLIER;
  enemy.id = id;
  enemy.kind = ENERGY_TORPEDO_CONFIG.kind;
  enemy.hp = hp;
  enemy.maxHp = hp;
  enemy.radius = ENERGY_TORPEDO_CONFIG.radius;
  enemy.speed = speed;
  enemy.localX = spawnX;
  enemy.localY = spawnY;
  enemy.dist = spawnDist;
  enemy.baseX = spawnX;
  enemy.baseY = spawnY;
  enemy.phase = Math.random() * Math.PI * 2;
  enemy.ampX = 0.65;
  enemy.ampY = 0.45;
  enemy.fireTimer = 0.75 + Math.random() * 0.85;
  enemy.chargeGlow = 0;
  enemy.stunTimer = 0;
  enemy.cloakTimer = 0;
  enemy.cloaked = false;
  enemy.hoverZ = -9.5 - Math.random() * 6;
  enemy.maneuverPhase = "vertical_pre_surge";
  enemy.maneuverTimer = 0;
  enemy.maneuverDuration = 0.25 + Math.random() * 0.18;
  enemy.pitchRad = 0;
  enemy.rollRad = 0;
  enemy.yawRad = 0;
  enemy.pullbackDist = 3.6 + Math.random() * 2.2;
  enemy.evadeShiftX = 0;
  enemy.evadeShiftY = 0;
  enemy.hasEnteredEngagement = false;
  enemy.torpedoPulledBack = false;
  enemy.stunRing.visible = false;
  enemy.rig.bodyPivot.rotation.set(0, 0, 0);
  enemy.rig.clawPivot.rotation.set(0, 0, 0);
  setEnemyOpacity(enemy, 1);
}
function updateEnergyTorpedo(enemy, dt, ctx) {
  const inRange = enemy.dist <= ctx.engagementDist;
  if (inRange) {
    enemy.hasEnteredEngagement = true;
  }
  const prevLocalX = enemy.localX;
  let targetPitchRad = 0;
  let mainThrustGlow = 1.6;
  let retroThrustGlow = 0.25;
  enemy.maneuverTimer += dt;
  const u = Math.min(1, enemy.maneuverTimer / Math.max(0.05, enemy.maneuverDuration));
  const dx = ctx.playerX - enemy.localX;
  const dy = ctx.playerY - enemy.localY;
  const dd = -enemy.dist;
  const dist = Math.hypot(dx, dy, dd);
  const invDist = dist > 1e-4 ? 1 / dist : 0;
  const dirX = dx * invDist;
  const dirY = dy * invDist;
  const dirD = dd * invDist;
  const torpedoSpeed = inRange ? enemy.speed * 0.68 : enemy.speed * 1.45;
  if (enemy.maneuverPhase === "vertical_pre_surge") {
    targetPitchRad = 0;
    enemy.localX += dirX * torpedoSpeed * 0.25 * dt;
    enemy.localY += dirY * torpedoSpeed * 0.25 * dt;
    enemy.dist = Math.max(0, enemy.dist + dirD * torpedoSpeed * 0.25 * dt);
    if (enemy.maneuverTimer >= enemy.maneuverDuration) {
      enemy.maneuverPhase = "tilt_forward_surge";
      enemy.maneuverTimer = 0;
      enemy.maneuverDuration = 1.1;
    }
  } else if (enemy.maneuverPhase === "tilt_forward_surge") {
    targetPitchRad = PITCH_FORWARD_RAD;
    mainThrustGlow = 3.4;
    enemy.localX += dirX * torpedoSpeed * dt;
    enemy.localY += dirY * torpedoSpeed * dt;
    enemy.dist = Math.max(0, enemy.dist + dirD * torpedoSpeed * dt);
    if (!enemy.torpedoPulledBack && enemy.dist <= 20 && dist > 11) {
      enemy.torpedoPulledBack = true;
      enemy.maneuverPhase = "return_vertical_fwd";
      enemy.maneuverTimer = 0;
      enemy.maneuverDuration = 0.24;
    }
  } else if (enemy.maneuverPhase === "return_vertical_fwd") {
    targetPitchRad = 0;
    mainThrustGlow = 1.1;
    const coast = torpedoSpeed * (1 - u) * 0.4 * dt;
    enemy.localX += dirX * coast;
    enemy.localY += dirY * coast;
    enemy.dist = Math.max(0, enemy.dist + dirD * coast);
    if (enemy.maneuverTimer >= enemy.maneuverDuration) {
      enemy.maneuverPhase = "tilt_back_pullback";
      enemy.maneuverTimer = 0;
      enemy.maneuverDuration = 0.65;
      enemy.pullbackDist = 3.4 + Math.random() * 1.2;
      enemy.evadeShiftX = (Math.random() < 0.5 ? -1 : 1) * (1.4 + Math.random() * 0.8);
      enemy.evadeShiftY = (Math.random() - 0.5) * 1.2;
    }
  } else if (enemy.maneuverPhase === "tilt_back_pullback") {
    targetPitchRad = PITCH_BACKWARD_RAD;
    mainThrustGlow = 0.55;
    retroThrustGlow = 3.2;
    const bell = 1 - Math.cos(u * Math.PI * 2);
    const backSpeed = enemy.pullbackDist / enemy.maneuverDuration * bell * ENEMY_SPEED_MULTIPLIER;
    const maxDist = enemy.hasEnteredEngagement ? ctx.engagementDist - 1.5 : ctx.wormholeDist - 4;
    enemy.dist = Math.min(maxDist, enemy.dist + backSpeed * dt);
    enemy.localX = Math.max(
      -ctx.trenchHalfW + 1.6,
      Math.min(
        ctx.trenchHalfW - 1.6,
        enemy.localX + enemy.evadeShiftX * ENEMY_SPEED_MULTIPLIER * bell * dt
      )
    );
    enemy.localY = Math.max(
      -ctx.trenchHalfH + 1.3,
      Math.min(
        ctx.trenchHalfH - 1.3,
        enemy.localY + enemy.evadeShiftY * ENEMY_SPEED_MULTIPLIER * bell * dt
      )
    );
    if (enemy.maneuverTimer >= enemy.maneuverDuration) {
      enemy.maneuverPhase = "return_vertical_back";
      enemy.maneuverTimer = 0;
      enemy.maneuverDuration = 0.24;
    }
  } else {
    targetPitchRad = 0;
    mainThrustGlow = 1.4;
    if (enemy.maneuverTimer >= enemy.maneuverDuration) {
      enemy.maneuverPhase = "tilt_forward_surge";
      enemy.maneuverTimer = 0;
      enemy.maneuverDuration = 4;
    }
  }
  enemy.localX = Math.max(-ctx.trenchHalfW + 1.4, Math.min(ctx.trenchHalfW - 1.4, enemy.localX));
  enemy.localY = Math.max(-ctx.trenchHalfH + 1.2, Math.min(ctx.trenchHalfH - 1.2, enemy.localY));
  ctx.syncCurveTransform(enemy);
  const worldDistToPlayer = Math.hypot(
    enemy.localX - ctx.playerX,
    enemy.localY - ctx.playerY,
    enemy.dist
  );
  if (inRange && worldDistToPlayer < 2.5) {
    return ctx.shieldActive ? "impact_shield" : "impact_player";
  }
  applyOrientationAndFeedback(
    enemy,
    dt,
    ctx,
    prevLocalX,
    targetPitchRad,
    mainThrustGlow,
    retroThrustGlow
  );
  if (ctx.emitTorpedoTrail) {
    ctx.emitTorpedoTrail(enemy);
  }
  return "alive";
}

// js/enemy/stealth_fighter.js
var STEALTH_FIGHTER_CONFIG = {
  kind: "stealth",
  poolSize: 10,
  radius: 1.7,
  basePoints: 250
};
function createStealthFighterRig(assets) {
  return createSpikedSentinelRig(assets, true, STEALTH_FIGHTER_CONFIG.radius);
}
function resetStealthFighterState(enemy, id, wave, spawnX, spawnY, spawnDist) {
  const hp = 3;
  const speed = (24 + wave * 1.3) * ENEMY_SPEED_MULTIPLIER;
  enemy.id = id;
  enemy.kind = STEALTH_FIGHTER_CONFIG.kind;
  enemy.hp = hp;
  enemy.maxHp = hp;
  enemy.radius = STEALTH_FIGHTER_CONFIG.radius;
  enemy.speed = speed;
  enemy.localX = spawnX;
  enemy.localY = spawnY;
  enemy.dist = spawnDist;
  enemy.baseX = spawnX;
  enemy.baseY = spawnY;
  enemy.phase = Math.random() * Math.PI * 2;
  enemy.ampX = 2.1 + Math.random() * 2;
  enemy.ampY = 1.2 + Math.random() * 1.3;
  enemy.fireTimer = 0.75 + Math.random() * 0.85;
  enemy.chargeGlow = 0;
  enemy.stunTimer = 0;
  enemy.cloakTimer = 1.5 + Math.random() * 1.5;
  enemy.cloaked = false;
  enemy.hoverZ = -9.5 - Math.random() * 6;
  enemy.maneuverPhase = "vertical_pre_surge";
  enemy.maneuverTimer = 0;
  enemy.maneuverDuration = 0.25 + Math.random() * 0.18;
  enemy.pitchRad = 0;
  enemy.rollRad = 0;
  enemy.yawRad = 0;
  enemy.pullbackDist = 3.6 + Math.random() * 2.2;
  enemy.evadeShiftX = 0;
  enemy.evadeShiftY = 0;
  enemy.hasEnteredEngagement = false;
  enemy.torpedoPulledBack = false;
  enemy.stunRing.visible = false;
  enemy.rig.bodyPivot.rotation.set(0, 0, 0);
  enemy.rig.clawPivot.rotation.set(0, 0, 0);
  setEnemyOpacity(enemy, 1);
}
function updateStealthFighter(enemy, dt, ctx) {
  const { prevLocalX, targetPitchRad, mainThrustGlow, retroThrustGlow } = updateDroneManeuver(
    enemy,
    dt,
    ctx
  );
  enemy.cloakTimer -= dt;
  if (enemy.cloakTimer <= 0) {
    enemy.cloaked = !enemy.cloaked;
    enemy.cloakTimer = enemy.cloaked ? 1.35 : 2.1;
  }
  const targetOp = enemy.cloaked ? 0.16 + Math.sin(ctx.elapsed * 22) * 0.08 : 1;
  setEnemyOpacity(enemy, targetOp);
  if (enemy.dist <= ctx.engagementDist && !enemy.cloaked) {
    enemy.fireTimer -= dt;
    enemy.chargeGlow = enemy.fireTimer < 0.4 ? 1 - enemy.fireTimer / 0.4 : 0;
    if (enemy.fireTimer <= 0) {
      ctx.syncCurveTransform(enemy);
      ctx.fireEnemyLaser(enemy);
      enemy.chargeGlow = 0;
      enemy.fireTimer = Math.max(1.1, 2 - ctx.wave * 0.08);
    }
  } else {
    enemy.chargeGlow = 0;
  }
  applyOrientationAndFeedback(
    enemy,
    dt,
    ctx,
    prevLocalX,
    targetPitchRad,
    mainThrustGlow,
    retroThrustGlow
  );
  return "alive";
}

// js/enemy/interceptor.js
import * as THREE4 from "three";
var INTERCEPTOR_CONFIG = {
  kind: "interceptor",
  poolSize: 6,
  radius: 1.65,
  basePoints: 280
};
var cachedInterceptorGeos = null;
var _muzzleWorldL = new THREE4.Vector3();
var _muzzleWorldR = new THREE4.Vector3();
var _targetWorld = new THREE4.Vector3();
var _localStart = new THREE4.Vector3();
var _localEnd = new THREE4.Vector3();
var _dirVec = new THREE4.Vector3();
var _upAxis = new THREE4.Vector3(0, 1, 0);
var _zAxis = new THREE4.Vector3(0, 0, 1);
function createMainWingGeo() {
  const shape = new THREE4.Shape();
  shape.moveTo(0, 0.36);
  shape.lineTo(0.68, 0.24);
  shape.lineTo(1.62, -0.58);
  shape.lineTo(1.48, -0.78);
  shape.lineTo(0.86, -0.22);
  shape.lineTo(0.42, -0.44);
  shape.lineTo(0, -0.56);
  shape.closePath();
  const geo = new THREE4.ExtrudeGeometry(shape, {
    depth: 0.08,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.022,
    bevelSegments: 1
  });
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, -0.04, 0);
  return geo;
}
function createForwardBladeGeo() {
  const shape = new THREE4.Shape();
  shape.moveTo(0, -0.18);
  shape.lineTo(0.24, -0.08);
  shape.lineTo(0.36, 0.62);
  shape.lineTo(0.14, 1.38);
  shape.lineTo(0.02, 1.48);
  shape.lineTo(0.06, 0.74);
  shape.lineTo(-0.08, 0.14);
  shape.closePath();
  const geo = new THREE4.ExtrudeGeometry(shape, {
    depth: 0.07,
    bevelEnabled: true,
    bevelThickness: 0.022,
    bevelSize: 0.018,
    bevelSegments: 1
  });
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, -0.035, 0);
  return geo;
}
function createTailFinGeo() {
  const shape = new THREE4.Shape();
  shape.moveTo(0, 0);
  shape.lineTo(0.56, 0);
  shape.lineTo(0.18, 0.78);
  shape.lineTo(-0.16, 0.72);
  shape.lineTo(-0.22, 0);
  shape.closePath();
  const geo = new THREE4.ExtrudeGeometry(shape, {
    depth: 0.045,
    bevelEnabled: true,
    bevelThickness: 0.014,
    bevelSize: 0.014,
    bevelSegments: 1
  });
  geo.rotateY(Math.PI / 2);
  geo.translate(-0.0225, 0, 0);
  return geo;
}
function createRearWingletGeo() {
  const shape = new THREE4.Shape();
  shape.moveTo(0, 0.14);
  shape.lineTo(0.56, -0.16);
  shape.lineTo(0.42, -0.32);
  shape.lineTo(0, -0.2);
  shape.closePath();
  const geo = new THREE4.ExtrudeGeometry(shape, {
    depth: 0.045,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.012,
    bevelSegments: 1
  });
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, -0.0225, 0);
  return geo;
}
function createNoseFuselageGeo() {
  const shape = new THREE4.Shape();
  shape.moveTo(-0.92, -0.14);
  shape.lineTo(0.72, -0.16);
  shape.lineTo(1.18, -0.04);
  shape.lineTo(1.12, 0.08);
  shape.lineTo(0.58, 0.28);
  shape.lineTo(-0.54, 0.3);
  shape.lineTo(-0.96, 0.14);
  shape.closePath();
  const geo = new THREE4.ExtrudeGeometry(shape, {
    depth: 0.46,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.05,
    bevelSegments: 1
  });
  geo.rotateY(-Math.PI / 2);
  geo.translate(0.23, 0, 0);
  return geo;
}
function getInterceptorGeometries() {
  if (cachedInterceptorGeos) return cachedInterceptorGeos;
  const nacelleCyl = new THREE4.CylinderGeometry(0.16, 0.19, 0.92, 10);
  nacelleCyl.rotateX(Math.PI / 2);
  const nozzleRing = new THREE4.TorusGeometry(0.165, 0.036, 8, 16);
  const thrusterGlowCore = new THREE4.ConeGeometry(0.135, 0.44, 10);
  thrusterGlowCore.rotateX(-Math.PI / 2);
  const telegraphCore = new THREE4.CylinderGeometry(0.011, 0.011, 1, 6, 1, true);
  telegraphCore.rotateX(Math.PI / 2);
  telegraphCore.translate(0, 0, 0.5);
  const telegraphGlow = new THREE4.CylinderGeometry(0.032, 0.032, 1, 8, 1, true);
  telegraphGlow.rotateX(Math.PI / 2);
  telegraphGlow.translate(0, 0, 0.5);
  cachedInterceptorGeos = {
    fuselage: createNoseFuselageGeo(),
    mainWing: createMainWingGeo(),
    forwardBlade: createForwardBladeGeo(),
    tailFin: createTailFinGeo(),
    rearWinglet: createRearWingletGeo(),
    shoulderDeck: new THREE4.BoxGeometry(0.46, 0.22, 0.88),
    intakeCowl: new THREE4.BoxGeometry(0.26, 0.2, 0.34),
    intakeVent: new THREE4.BoxGeometry(0.19, 0.13, 0.05),
    reactorFrame: new THREE4.BoxGeometry(0.36, 0.1, 0.52),
    reactorCore: new THREE4.BoxGeometry(0.24, 0.08, 0.36),
    reactorHotCore: new THREE4.BoxGeometry(0.14, 0.09, 0.22),
    reactorRib: new THREE4.BoxGeometry(0.3, 0.03, 0.045),
    nacelleCyl,
    nozzleRing,
    thrusterGlowCore,
    conduitRib: new THREE4.BoxGeometry(0.22, 0.06, 0.06),
    cannonBody: new THREE4.BoxGeometry(0.2, 0.2, 0.92),
    cannonPylon: new THREE4.BoxGeometry(0.1, 0.18, 0.44),
    cannonCoil: new THREE4.BoxGeometry(0.032, 0.075, 0.38),
    cannonMuzzle: new THREE4.BoxGeometry(0.12, 0.11, 0.08),
    cyanStripLong: new THREE4.BoxGeometry(0.042, 0.036, 1.08),
    cyanStripWing: new THREE4.BoxGeometry(1.16, 0.034, 0.042),
    cyanStripShort: new THREE4.BoxGeometry(0.038, 0.032, 0.24),
    chinTip: new THREE4.BoxGeometry(0.045, 0.045, 0.2),
    wingtipNav: new THREE4.BoxGeometry(0.06, 0.04, 0.14),
    telegraphCore,
    telegraphGlow,
    muzzleFlare: new THREE4.SphereGeometry(0.12, 10, 8)
  };
  return cachedInterceptorGeos;
}
function createInterceptorRig(assets) {
  const g = getInterceptorGeometries();
  const root = new THREE4.Group();
  const bodyPivot = new THREE4.Group();
  const clawPivot = new THREE4.Group();
  root.add(bodyPivot);
  bodyPivot.add(clawPivot);
  const hullMat = makeArmorMaterial(assets, 6452889, 0.48, 0.32, 1846346, 0.65);
  const darkPlateMat = makeArmorMaterial(assets, 3490396, 0.44, 0.42, 1186867, 0.5);
  const trimArmorMat = makeArmorMaterial(assets, 8822468, 0.54, 0.24, 2506086, 0.7);
  const cyanTrimMat = makeEmissiveMat(3732223, 2.5, 0.14);
  const reactorOuterMat = makeEmissiveMat(16747546, 3.2, 0.15);
  const reactorHotMat = makeEmissiveMat(16766566, 4.4, 0.12);
  const thrusterMat = makeEmissiveMat(16749601, 3, 0.14);
  const retroMat = makeEmissiveMat(3732223, 0.55, 0.18);
  const cannonCoilMat = makeEmissiveMat(16721620, 2.8, 0.14);
  const cannonMuzzleMat = makeEmissiveMat(16744703, 3.4, 0.12);
  const thrusterMats = [thrusterMat];
  const reverseThrusterMats = [retroMat];
  const allMaterials = [
    hullMat,
    darkPlateMat,
    trimArmorMat,
    cyanTrimMat,
    reactorOuterMat,
    reactorHotMat,
    thrusterMat,
    retroMat,
    cannonCoilMat,
    cannonMuzzleMat
  ];
  const fuselage = new THREE4.Mesh(g.fuselage, hullMat);
  bodyPivot.add(fuselage);
  for (const s of [-1, 1]) {
    const chinProng = new THREE4.Mesh(g.chinTip, darkPlateMat);
    chinProng.position.set(s * 0.11, -0.14, 1.16);
    bodyPivot.add(chinProng);
    const cockpitLight = new THREE4.Mesh(g.cyanStripShort, cyanTrimMat);
    cockpitLight.position.set(s * 0.27, 0.08, 0.68);
    cockpitLight.rotation.y = s * -0.18;
    bodyPivot.add(cockpitLight);
  }
  const reactorFrame = new THREE4.Mesh(g.reactorFrame, darkPlateMat);
  reactorFrame.position.set(0, 0.28, -0.06);
  bodyPivot.add(reactorFrame);
  const reactorCore = new THREE4.Mesh(g.reactorCore, reactorOuterMat);
  reactorCore.position.set(0, 0.305, -0.06);
  bodyPivot.add(reactorCore);
  const reactorHot = new THREE4.Mesh(g.reactorHotCore, reactorHotMat);
  reactorHot.position.set(0, 0.32, -0.06);
  bodyPivot.add(reactorHot);
  for (const rz of [-0.18, -0.06, 0.06]) {
    const rib = new THREE4.Mesh(g.reactorRib, darkPlateMat);
    rib.position.set(0, 0.355, rz);
    bodyPivot.add(rib);
  }
  for (const s of [-1, 1]) {
    const deck = new THREE4.Mesh(g.shoulderDeck, hullMat);
    deck.position.set(s * 0.45, 0.06, -0.06);
    deck.rotation.z = s * -0.12;
    bodyPivot.add(deck);
    const intake = new THREE4.Mesh(g.intakeCowl, trimArmorMat);
    intake.position.set(s * 0.46, 0.18, 0.26);
    intake.rotation.z = s * -0.14;
    bodyPivot.add(intake);
    const intakeVent = new THREE4.Mesh(g.intakeVent, darkPlateMat);
    intakeVent.position.set(s * 0.46, 0.17, 0.43);
    bodyPivot.add(intakeVent);
    const nacelle = new THREE4.Mesh(g.nacelleCyl, hullMat);
    nacelle.position.set(s * 0.47, 0.11, -0.68);
    bodyPivot.add(nacelle);
    for (const cz of [-0.36, -0.5, -0.64]) {
      const conduit = new THREE4.Mesh(g.conduitRib, darkPlateMat);
      conduit.position.set(s * 0.47, 0.26, cz);
      bodyPivot.add(conduit);
    }
    const nozzle = new THREE4.Mesh(g.nozzleRing, darkPlateMat);
    nozzle.position.set(s * 0.47, 0.11, -1.14);
    bodyPivot.add(nozzle);
    const thrusterGlow = new THREE4.Mesh(g.thrusterGlowCore, thrusterMat);
    thrusterGlow.position.set(s * 0.47, 0.11, -1.3);
    bodyPivot.add(thrusterGlow);
    const tailFin = new THREE4.Mesh(g.tailFin, trimArmorMat);
    tailFin.position.set(s * 0.56, 0.16, -0.78);
    tailFin.rotation.z = s * -0.36;
    tailFin.rotation.y = s * -0.08;
    bodyPivot.add(tailFin);
    const winglet = new THREE4.Mesh(g.rearWinglet, darkPlateMat);
    winglet.position.set(s * 0.58, 0.04, -0.84);
    winglet.scale.set(s, 1, 1);
    winglet.rotation.z = s * -0.08;
    bodyPivot.add(winglet);
    const blade = new THREE4.Mesh(g.forwardBlade, trimArmorMat);
    blade.position.set(s * 0.48, -0.08, 0.24);
    blade.scale.set(s, 1, 1);
    blade.rotation.y = s * 0.11;
    blade.rotation.z = s * -0.14;
    blade.rotation.x = 0.05;
    bodyPivot.add(blade);
    const bladeCyan = new THREE4.Mesh(g.cyanStripLong, cyanTrimMat);
    bladeCyan.position.set(s * 0.67, -0.05, 0.94);
    bladeCyan.rotation.y = s * -0.08;
    bladeCyan.rotation.z = s * -0.14;
    bladeCyan.rotation.x = 0.05;
    bodyPivot.add(bladeCyan);
    const wing = new THREE4.Mesh(g.mainWing, hullMat);
    wing.position.set(s * 0.58, 0.03, 0.04);
    wing.scale.set(s, 1, 1);
    wing.rotation.z = s * -0.09;
    bodyPivot.add(wing);
    const wingCyanLead = new THREE4.Mesh(g.cyanStripWing, cyanTrimMat);
    wingCyanLead.position.set(s * 1.48, 0.01, -0.14);
    wingCyanLead.rotation.y = s * 0.66;
    wingCyanLead.rotation.z = s * -0.09;
    bodyPivot.add(wingCyanLead);
    const wingtipNav = new THREE4.Mesh(g.wingtipNav, cannonCoilMat);
    wingtipNav.position.set(s * 2.12, -0.09, -0.58);
    wingtipNav.rotation.y = s * 0.55;
    bodyPivot.add(wingtipNav);
    const pylon = new THREE4.Mesh(g.cannonPylon, darkPlateMat);
    pylon.position.set(s * 1.02, -0.1, 0.18);
    bodyPivot.add(pylon);
    const cannon = new THREE4.Mesh(g.cannonBody, darkPlateMat);
    cannon.position.set(s * 1.02, -0.24, 0.34);
    bodyPivot.add(cannon);
    const coilOuter = new THREE4.Mesh(g.cannonCoil, cannonCoilMat);
    coilOuter.position.set(s * 1.125, -0.24, 0.42);
    bodyPivot.add(coilOuter);
    const coilInner = new THREE4.Mesh(g.cannonCoil, cannonCoilMat);
    coilInner.position.set(s * 0.915, -0.24, 0.42);
    bodyPivot.add(coilInner);
    const muzzle = new THREE4.Mesh(g.cannonMuzzle, cannonMuzzleMat);
    muzzle.position.set(s * 1.02, -0.24, 0.8);
    bodyPivot.add(muzzle);
    const retro = new THREE4.Mesh(g.cyanStripShort, retroMat);
    retro.position.set(s * 0.42, -0.14, 0.55);
    bodyPivot.add(retro);
  }
  bodyPivot.scale.setScalar(1.22);
  const telegraphGroup = new THREE4.Group();
  telegraphGroup.visible = false;
  const telegraphCoreMat = new THREE4.MeshBasicMaterial({
    color: 16771327,
    transparent: true,
    opacity: 0.85,
    blending: THREE4.AdditiveBlending,
    depthWrite: false
  });
  const telegraphGlowMat = new THREE4.MeshBasicMaterial({
    color: 16719615,
    transparent: true,
    opacity: 0.36,
    blending: THREE4.AdditiveBlending,
    depthWrite: false
  });
  const telegraphFlareMat = new THREE4.MeshBasicMaterial({
    color: 16746751,
    transparent: true,
    opacity: 0.85,
    blending: THREE4.AdditiveBlending,
    depthWrite: false
  });
  const telegraphBeams = [];
  for (let i = 0; i < 2; i++) {
    const beamPivot = new THREE4.Group();
    const core = new THREE4.Mesh(g.telegraphCore, telegraphCoreMat);
    const glow = new THREE4.Mesh(g.telegraphGlow, telegraphGlowMat);
    const flare = new THREE4.Mesh(g.muzzleFlare, telegraphFlareMat);
    core.renderOrder = 21;
    glow.renderOrder = 20;
    flare.renderOrder = 22;
    beamPivot.add(glow);
    beamPivot.add(core);
    beamPivot.add(flare);
    beamPivot.userData = { core, glow, flare };
    telegraphGroup.add(beamPivot);
    telegraphBeams.push(beamPivot);
  }
  root.add(telegraphGroup);
  const stunRing = createStunRing(INTERCEPTOR_CONFIG.radius);
  bodyPivot.add(stunRing);
  enableShadows(bodyPivot);
  return {
    root,
    bodyPivot,
    clawPivot,
    stunRing,
    thrusterMats,
    reverseThrusterMats,
    eyeCoreMat: reactorHotMat,
    cannonMuzzleMat,
    cannonCoilMat,
    telegraphGroup,
    telegraphBeams,
    telegraphCoreMat,
    telegraphGlowMat,
    telegraphFlareMat,
    leftMuzzleLocal: new THREE4.Vector3(-1.02, -0.24, 0.84),
    rightMuzzleLocal: new THREE4.Vector3(1.02, -0.24, 0.84),
    allMaterials
  };
}
function resetInterceptorState(enemy, id, wave, spawnX, spawnY, spawnDist) {
  const hp = wave >= 3 ? 3 : 2;
  const speed = (30 + wave * 1.6) * ENEMY_SPEED_MULTIPLIER;
  const flankSide = spawnX >= 0 ? 1 : -1;
  enemy.id = id;
  enemy.kind = INTERCEPTOR_CONFIG.kind;
  enemy.hp = hp;
  enemy.maxHp = hp;
  enemy.radius = INTERCEPTOR_CONFIG.radius;
  enemy.speed = speed;
  enemy.localX = flankSide * Math.min(6.2, Math.max(4.4, Math.abs(spawnX) + 2.2));
  enemy.localY = THREE4.MathUtils.clamp(spawnY, -2.6, 3);
  enemy.dist = spawnDist;
  enemy.baseX = enemy.localX;
  enemy.baseY = enemy.localY;
  enemy.phase = Math.random() * Math.PI * 2;
  enemy.ampX = 1.1;
  enemy.ampY = 1.6 + Math.random() * 0.7;
  enemy.fireTimer = 0.75 + Math.random() * 0.55;
  enemy.chargeGlow = 0;
  enemy.stunTimer = 0;
  enemy.cloakTimer = 0;
  enemy.cloaked = false;
  enemy.hoverZ = -13.5 - Math.random() * 6.5;
  enemy.maneuverPhase = "flank_approach";
  enemy.maneuverTimer = 0;
  enemy.maneuverDuration = 1.6;
  enemy.pitchRad = 0;
  enemy.rollRad = 0;
  enemy.yawRad = 0;
  enemy.pullbackDist = 0;
  enemy.evadeShiftX = 0;
  enemy.evadeShiftY = 0;
  enemy.hasEnteredEngagement = false;
  enemy.torpedoPulledBack = false;
  enemy.flankSide = flankSide;
  enemy.flankTargetDist = 14 + Math.random() * 6.5;
  enemy.flankTargetY = THREE4.MathUtils.clamp(spawnY, -2.2, 2.8);
  enemy.telegraphActive = false;
  enemy.telegraphTimer = 0;
  enemy.telegraphDuration = 0.8;
  enemy.lockTargetX = 0;
  enemy.lockTargetY = 0;
  enemy.burstRemaining = 0;
  enemy.burstCooldown = 0;
  enemy.burstShotIndex = 0;
  enemy.stunRing.visible = false;
  enemy.rig.bodyPivot.rotation.set(0, 0, 0);
  enemy.rig.clawPivot.rotation.set(0, 0, 0);
  if (enemy.rig.telegraphGroup) {
    enemy.rig.telegraphGroup.visible = false;
  }
  setEnemyOpacity(enemy, 1);
}
function updateTelegraphBeams(enemy, progress, pulse) {
  const rig = enemy.rig;
  if (!rig.telegraphGroup || !rig.telegraphBeams) return;
  enemy.mesh.updateMatrixWorld(true);
  _muzzleWorldL.copy(rig.leftMuzzleLocal);
  rig.bodyPivot.localToWorld(_muzzleWorldL);
  _muzzleWorldR.copy(rig.rightMuzzleLocal);
  rig.bodyPivot.localToWorld(_muzzleWorldR);
  _targetWorld.set(enemy.lockTargetX, enemy.lockTargetY, -2.2);
  const muzzles = [_muzzleWorldL, _muzzleWorldR];
  const widthScale = THREE4.MathUtils.lerp(1.25, 0.7, progress);
  const coreScale = THREE4.MathUtils.lerp(0.85, 1.15, progress) * pulse;
  for (let i = 0; i < 2; i++) {
    const beamPivot = rig.telegraphBeams[i];
    _localStart.copy(muzzles[i]);
    enemy.mesh.worldToLocal(_localStart);
    _localEnd.copy(_targetWorld);
    enemy.mesh.worldToLocal(_localEnd);
    _dirVec.subVectors(_localEnd, _localStart);
    const len = Math.max(1, _dirVec.length());
    _dirVec.divideScalar(len);
    beamPivot.position.copy(_localStart);
    beamPivot.quaternion.setFromUnitVectors(_zAxis, _dirVec);
    const { core, glow, flare } = beamPivot.userData;
    core.scale.set(coreScale, coreScale, len);
    glow.scale.set(widthScale * pulse, widthScale * pulse, len);
    const flareScale = (0.7 + progress * 0.75) * pulse;
    flare.scale.setScalar(flareScale);
  }
  rig.telegraphCoreMat.opacity = THREE4.MathUtils.clamp(0.42 + progress * 0.45, 0.42, 0.88);
  rig.telegraphGlowMat.opacity = THREE4.MathUtils.clamp(0.18 + progress * 0.24, 0.18, 0.44);
  rig.telegraphFlareMat.opacity = THREE4.MathUtils.clamp(0.55 + progress * 0.35, 0.55, 0.92);
  rig.telegraphGroup.visible = true;
}
function updateInterceptor(enemy, dt, ctx) {
  const inRange = enemy.dist <= ctx.engagementDist;
  if (inRange) {
    enemy.hasEnteredEngagement = true;
  }
  const prevLocalX = enemy.localX;
  const prevLocalY = enemy.localY;
  const wallX = ctx.trenchHalfW - 2.15;
  const maxY = ctx.trenchHalfH - 1.5;
  const curvature = ctx.getCurvatureAtDist ? ctx.getCurvatureAtDist(enemy.dist) : 0;
  let targetX = enemy.flankSide * wallX;
  let targetY = enemy.flankTargetY + Math.sin(ctx.elapsed * 2.6 + enemy.phase) * 1.15;
  let targetPitchRad = 0;
  let mainThrustGlow = 2.6;
  let retroThrustGlow = 0.4;
  let lateralTrackRate = 4.8 * ENEMY_SPEED_MULTIPLIER;
  enemy.maneuverTimer += dt;
  if (enemy.maneuverPhase === "flank_approach") {
    mainThrustGlow = 4.2;
    targetPitchRad = THREE4.MathUtils.degToRad(11);
    const approachSpeed = enemy.speed * 1.55;
    enemy.dist = Math.max(enemy.flankTargetDist, enemy.dist - approachSpeed * dt);
    targetX = enemy.flankSide * (wallX - 0.65 - Math.sin(ctx.elapsed * 3.1 + enemy.phase) * 0.65);
    targetY = THREE4.MathUtils.clamp(
      enemy.flankTargetY + Math.sin(ctx.elapsed * 2.4 + enemy.phase) * 1.45,
      -maxY,
      maxY
    );
    if (enemy.dist <= ctx.engagementDist - 2) {
      enemy.maneuverPhase = "flank_sweep";
      enemy.maneuverTimer = 0;
      enemy.maneuverDuration = 1.05 + Math.random() * 0.55;
      enemy.fireTimer = 0.55 + Math.random() * 0.45;
    }
  } else if (enemy.maneuverPhase === "flank_sweep") {
    mainThrustGlow = 3.6;
    targetPitchRad = THREE4.MathUtils.degToRad(6);
    lateralTrackRate = 5.4 * ENEMY_SPEED_MULTIPLIER;
    const desiredDist = THREE4.MathUtils.clamp(
      enemy.flankTargetDist + Math.sin(ctx.elapsed * 2.2 + enemy.phase) * 3.2,
      11.5,
      ctx.engagementDist - 2.5
    );
    enemy.dist += (desiredDist - enemy.dist) * Math.min(1, dt * 3.2);
    targetX = enemy.flankSide * (wallX - 0.55 - Math.cos(ctx.elapsed * 2.9 + enemy.phase) * 0.9);
    targetY = THREE4.MathUtils.clamp(
      enemy.flankTargetY + Math.sin(ctx.elapsed * 3 + enemy.phase) * 1.65,
      -maxY,
      maxY
    );
    if (inRange) {
      enemy.fireTimer -= dt;
      if (enemy.fireTimer <= 0) {
        enemy.maneuverPhase = "telegraph_lock";
        enemy.maneuverTimer = 0;
        enemy.telegraphDuration = 0.78;
        enemy.telegraphTimer = enemy.telegraphDuration;
        enemy.telegraphActive = true;
        enemy.lockTargetX = THREE4.MathUtils.clamp(
          ctx.playerX + (Math.random() - 0.5) * 0.5,
          -ctx.trenchHalfW + 1.8,
          ctx.trenchHalfW - 1.8
        );
        enemy.lockTargetY = THREE4.MathUtils.clamp(
          ctx.playerY + (Math.random() - 0.5) * 0.4,
          -ctx.trenchHalfH + 1.4,
          ctx.trenchHalfH - 1.4
        );
        enemy.burstRemaining = 3;
        enemy.burstCooldown = 0;
        enemy.burstShotIndex = 0;
      }
    }
  } else if (enemy.maneuverPhase === "telegraph_lock") {
    mainThrustGlow = 2.2;
    retroThrustGlow = 1.4;
    lateralTrackRate = 2.2;
    targetPitchRad = THREE4.MathUtils.degToRad(-4);
    targetX = enemy.localX;
    targetY = enemy.localY + Math.sin(ctx.elapsed * 4.5 + enemy.phase) * 0.18;
    enemy.telegraphTimer -= dt;
    const progress = THREE4.MathUtils.clamp(
      1 - enemy.telegraphTimer / Math.max(0.05, enemy.telegraphDuration),
      0,
      1
    );
    enemy.chargeGlow = progress;
    const strobe = enemy.telegraphTimer < 0.22 ? 0.85 + 0.35 * Math.abs(Math.sin(ctx.elapsed * 48)) : 0.95 + 0.08 * Math.sin(ctx.elapsed * 18);
    if (enemy.telegraphTimer <= 0) {
      enemy.maneuverPhase = "burst_fire";
      enemy.maneuverTimer = 0;
      enemy.burstCooldown = 0;
      enemy.telegraphActive = false;
      if (enemy.rig.telegraphGroup) {
        enemy.rig.telegraphGroup.visible = false;
      }
    }
    enemy._telegraphProgress = progress;
    enemy._telegraphPulse = strobe;
  } else if (enemy.maneuverPhase === "burst_fire") {
    mainThrustGlow = 2.8;
    retroThrustGlow = 2;
    lateralTrackRate = 1.8;
    targetPitchRad = THREE4.MathUtils.degToRad(-8);
    targetX = enemy.localX;
    targetY = enemy.localY;
    enemy.chargeGlow = 1;
    enemy.burstCooldown -= dt;
    if (enemy.burstCooldown <= 0 && enemy.burstRemaining > 0) {
      ctx.syncCurveTransform(enemy);
      enemy.mesh.updateMatrixWorld(true);
      const useRight = enemy.burstShotIndex % 2 === 1;
      const localMuzzle = useRight ? enemy.rig.rightMuzzleLocal : enemy.rig.leftMuzzleLocal;
      _muzzleWorldL.copy(localMuzzle);
      enemy.rig.bodyPivot.localToWorld(_muzzleWorldL);
      _targetWorld.set(enemy.lockTargetX, enemy.lockTargetY, 0);
      const isParryable = enemy.burstShotIndex !== 1;
      if (ctx.fireInterceptorBurstRound) {
        ctx.fireInterceptorBurstRound(enemy, _muzzleWorldL, _targetWorld, isParryable);
      } else {
        ctx.fireEnemyLaser(enemy);
      }
      enemy.burstRemaining--;
      enemy.burstShotIndex++;
      enemy.burstCooldown = 0.115;
    }
    enemy._telegraphProgress = 1;
    enemy._telegraphPulse = 1.15;
    if (enemy.burstRemaining <= 0 && enemy.burstCooldown <= 0) {
      enemy.telegraphActive = false;
      if (enemy.rig.telegraphGroup) {
        enemy.rig.telegraphGroup.visible = false;
      }
      enemy.chargeGlow = 0;
      enemy.flankSide = -enemy.flankSide;
      enemy.flankTargetY = (Math.random() - 0.5) * 4.4;
      enemy.flankTargetDist = 12.5 + Math.random() * 8.5;
      enemy.maneuverPhase = "flank_sweep";
      enemy.maneuverTimer = 0;
      enemy.fireTimer = Math.max(1.35, 2.25 - ctx.wave * 0.08);
    }
  }
  enemy.localX += (targetX - enemy.localX) * Math.min(1, dt * lateralTrackRate);
  enemy.localY += (targetY - enemy.localY) * Math.min(1, dt * lateralTrackRate);
  enemy.localX = THREE4.MathUtils.clamp(enemy.localX, -ctx.trenchHalfW + 1.65, ctx.trenchHalfW - 1.65);
  enemy.localY = THREE4.MathUtils.clamp(enemy.localY, -ctx.trenchHalfH + 1.35, ctx.trenchHalfH - 1.35);
  const vx = dt > 1e-5 ? (enemy.localX - prevLocalX) / dt : 0;
  const vy = dt > 1e-5 ? (enemy.localY - prevLocalY) / dt : 0;
  const pitchLerp = 1 - Math.exp(-10 * dt);
  const bankLerp = 1 - Math.exp(-7.5 * dt);
  const climbPitch = THREE4.MathUtils.clamp(-vy * 0.032, -0.22, 0.22);
  enemy.pitchRad += (targetPitchRad + climbPitch - enemy.pitchRad) * pitchLerp;
  const dxToPlayer = enemy.maneuverPhase === "telegraph_lock" || enemy.maneuverPhase === "burst_fire" ? enemy.lockTargetX - enemy.localX : ctx.playerX - enemy.localX;
  const dzToPlayer = Math.max(6, 4 + enemy.dist);
  const targetYaw = THREE4.MathUtils.clamp(Math.atan2(dxToPlayer, dzToPlayer), -0.45, 0.45);
  enemy.yawRad += (targetYaw - enemy.yawRad) * bankLerp;
  const wallBank = -enemy.flankSide * 0.22;
  const curveBank = THREE4.MathUtils.clamp(-curvature * 32, -0.34, 0.34);
  const velBank = THREE4.MathUtils.clamp(-vx * 0.055, -0.42, 0.42);
  const lockDamp = enemy.maneuverPhase === "telegraph_lock" || enemy.maneuverPhase === "burst_fire" ? 0.55 : 1;
  const targetRoll = THREE4.MathUtils.clamp((wallBank + curveBank + velBank) * lockDamp, -0.72, 0.72);
  enemy.rollRad += (targetRoll - enemy.rollRad) * bankLerp;
  ctx.syncCurveTransform(enemy);
  enemy.rig.bodyPivot.rotation.x = enemy.pitchRad;
  enemy.rig.clawPivot.rotation.set(0, 0, 0);
  for (const tm of enemy.rig.thrusterMats) {
    tm.emissiveIntensity += (mainThrustGlow - tm.emissiveIntensity) * pitchLerp;
  }
  for (const rm of enemy.rig.reverseThrusterMats) {
    rm.emissiveIntensity += (retroThrustGlow - rm.emissiveIntensity) * pitchLerp;
  }
  enemy.rig.eyeCoreMat.emissiveIntensity = 3.8 + Math.sin(ctx.elapsed * 9 + enemy.phase) * 0.55 + enemy.chargeGlow * 1.8;
  if (enemy.rig.cannonMuzzleMat) {
    enemy.rig.cannonMuzzleMat.emissiveIntensity = 2.8 + enemy.chargeGlow * 4.5;
  }
  if (enemy.rig.cannonCoilMat) {
    enemy.rig.cannonCoilMat.emissiveIntensity = 2.4 + enemy.chargeGlow * 2.8;
  }
  if (enemy.telegraphActive && inRange) {
    updateTelegraphBeams(
      enemy,
      enemy._telegraphProgress ?? 0,
      enemy._telegraphPulse ?? 1
    );
  } else if (enemy.rig.telegraphGroup && enemy.rig.telegraphGroup.visible) {
    enemy.rig.telegraphGroup.visible = false;
  }
  if (ctx.emitInterceptorTrail) {
    ctx.emitInterceptorTrail(enemy);
  }
  return "alive";
}

// js/enemy/rail_striders.js
import * as THREE5 from "three";
var RAIL_STRIDERS_CONFIG = {
  kind: "rail_striders",
  level: 2,
  poolSize: 12,
  radius: 1.85,
  basePoints: 260
};
var cachedRailStriderGeos = null;
function createHullProfileGeo() {
  const shape = new THREE5.Shape();
  shape.moveTo(-1.12, -0.18);
  shape.lineTo(0.86, -0.2);
  shape.lineTo(1.22, -0.04);
  shape.lineTo(1.06, 0.16);
  shape.lineTo(0.42, 0.44);
  shape.lineTo(-0.78, 0.46);
  shape.lineTo(-1.18, 0.22);
  shape.closePath();
  const geo = new THREE5.ExtrudeGeometry(shape, {
    depth: 0.78,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.06,
    bevelSegments: 1
  });
  geo.rotateY(-Math.PI / 2);
  geo.translate(0.39, 0, 0);
  return geo;
}
function getRailStriderGeometries() {
  if (cachedRailStriderGeos) return cachedRailStriderGeos;
  const railBarrel = new THREE5.CylinderGeometry(0.065, 0.075, 1.38, 8);
  railBarrel.rotateX(Math.PI / 2);
  const railPlasmaCore = new THREE5.CylinderGeometry(0.042, 0.042, 0.96, 8);
  railPlasmaCore.rotateX(Math.PI / 2);
  const chinBarrel = new THREE5.CylinderGeometry(0.032, 0.036, 0.46, 6);
  chinBarrel.rotateX(Math.PI / 2);
  const rearThruster = new THREE5.CylinderGeometry(0.15, 0.19, 0.42, 10);
  rearThruster.rotateX(Math.PI / 2);
  const thrusterCore = new THREE5.ConeGeometry(0.13, 0.34, 10);
  thrusterCore.rotateX(-Math.PI / 2);
  cachedRailStriderGeos = {
    hull: createHullProfileGeo(),
    noseCowl: new THREE5.BoxGeometry(0.56, 0.26, 0.68),
    visorSlit: new THREE5.BoxGeometry(0.46, 0.065, 0.08),
    cheekLight: new THREE5.BoxGeometry(0.045, 0.045, 0.22),
    sidePod: new THREE5.BoxGeometry(0.32, 0.34, 1.24),
    reactorFrame: new THREE5.BoxGeometry(0.48, 0.12, 0.62),
    reactorCore: new THREE5.BoxGeometry(0.34, 0.1, 0.46),
    reactorHot: new THREE5.BoxGeometry(0.2, 0.11, 0.3),
    reactorLouver: new THREE5.BoxGeometry(0.4, 0.03, 0.05),
    rearThruster,
    thrusterCore,
    turretBase: new THREE5.CylinderGeometry(0.26, 0.32, 0.26, 10),
    turretYoke: new THREE5.BoxGeometry(0.68, 0.26, 0.56),
    cannonHousing: new THREE5.BoxGeometry(0.24, 0.24, 0.72),
    railBarrel,
    railPlasmaCore,
    railShroud: new THREE5.BoxGeometry(0.06, 0.18, 1.05),
    muzzleGlow: new THREE5.SphereGeometry(0.095, 10, 8),
    chinBarrel,
    jointSphere: new THREE5.SphereGeometry(0.12, 8, 8),
    femur: new THREE5.BoxGeometry(0.16, 0.16, 0.68),
    tibia: new THREE5.BoxGeometry(0.14, 0.78, 0.18),
    footSki: new THREE5.BoxGeometry(0.22, 0.1, 0.62),
    footGlow: new THREE5.BoxGeometry(0.06, 0.04, 0.34)
  };
  return cachedRailStriderGeos;
}
function createRailStridersRig(assets) {
  const g = getRailStriderGeometries();
  const root = new THREE5.Group();
  const bodyPivot = new THREE5.Group();
  const clawPivot = new THREE5.Group();
  const turretPivot = new THREE5.Group();
  root.add(bodyPivot);
  bodyPivot.add(clawPivot);
  const hullMat = makeArmorMaterial(assets, 6386574, 0.48, 0.34, 1713726, 0.58);
  const darkMat = makeArmorMaterial(assets, 3292498, 0.44, 0.44, 1054760, 0.45);
  const trimMat = makeArmorMaterial(assets, 8821432, 0.54, 0.26, 2373208, 0.65);
  const cyanVisorMat = makeEmissiveMat(2946559, 3, 0.14);
  const reactorOuterMat = makeEmissiveMat(16743194, 3.2, 0.15);
  const reactorHotMat = makeEmissiveMat(16765530, 4.4, 0.12);
  const thrusterMat = makeEmissiveMat(16747556, 2.8, 0.16);
  const retroMat = makeEmissiveMat(2946559, 0.5, 0.18);
  const plasmaRailMat = makeEmissiveMat(12602879, 3.4, 0.14);
  const plasmaMuzzleMat = makeEmissiveMat(15245055, 4.2, 0.12);
  const thrusterMats = [thrusterMat];
  const reverseThrusterMats = [retroMat];
  const allMaterials = [
    hullMat,
    darkMat,
    trimMat,
    cyanVisorMat,
    reactorOuterMat,
    reactorHotMat,
    thrusterMat,
    retroMat,
    plasmaRailMat,
    plasmaMuzzleMat
  ];
  const hull = new THREE5.Mesh(g.hull, hullMat);
  bodyPivot.add(hull);
  const noseCowl = new THREE5.Mesh(g.noseCowl, trimMat);
  noseCowl.position.set(0, 0.04, 0.94);
  noseCowl.rotation.x = 0.24;
  bodyPivot.add(noseCowl);
  const visor = new THREE5.Mesh(g.visorSlit, cyanVisorMat);
  visor.position.set(0, -0.02, 1.24);
  visor.rotation.x = 0.12;
  bodyPivot.add(visor);
  for (const s of [-1, 1]) {
    const sidePod = new THREE5.Mesh(g.sidePod, darkMat);
    sidePod.position.set(s * 0.54, 0.04, -0.08);
    bodyPivot.add(sidePod);
    const cheekLight = new THREE5.Mesh(g.cheekLight, cyanVisorMat);
    cheekLight.position.set(s * 0.34, 0.12, 0.98);
    bodyPivot.add(cheekLight);
    const chinGun = new THREE5.Mesh(g.chinBarrel, darkMat);
    chinGun.position.set(s * 0.19, -0.22, 1.18);
    bodyPivot.add(chinGun);
    const thruster = new THREE5.Mesh(g.rearThruster, darkMat);
    thruster.position.set(s * 0.36, 0.16, -1.16);
    bodyPivot.add(thruster);
    const flame = new THREE5.Mesh(g.thrusterCore, thrusterMat);
    flame.position.set(s * 0.36, 0.16, -1.42);
    bodyPivot.add(flame);
  }
  const reactorFrame = new THREE5.Mesh(g.reactorFrame, darkMat);
  reactorFrame.position.set(0, 0.45, -0.28);
  bodyPivot.add(reactorFrame);
  const reactorCore = new THREE5.Mesh(g.reactorCore, reactorOuterMat);
  reactorCore.position.set(0, 0.48, -0.28);
  bodyPivot.add(reactorCore);
  const reactorHot = new THREE5.Mesh(g.reactorHot, reactorHotMat);
  reactorHot.position.set(0, 0.5, -0.28);
  bodyPivot.add(reactorHot);
  for (const lz of [-0.44, -0.28, -0.12]) {
    const louver = new THREE5.Mesh(g.reactorLouver, darkMat);
    louver.position.set(0, 0.54, lz);
    bodyPivot.add(louver);
  }
  turretPivot.position.set(0, 0.56, 0.08);
  bodyPivot.add(turretPivot);
  const turretBase = new THREE5.Mesh(g.turretBase, darkMat);
  turretBase.position.set(0, 0.08, 0);
  turretPivot.add(turretBase);
  const turretYoke = new THREE5.Mesh(g.turretYoke, hullMat);
  turretYoke.position.set(0, 0.32, -0.06);
  turretPivot.add(turretYoke);
  for (const s of [-1, 1]) {
    const housing = new THREE5.Mesh(g.cannonHousing, trimMat);
    housing.position.set(s * 0.36, 0.36, 0.06);
    turretPivot.add(housing);
    const barrel = new THREE5.Mesh(g.railBarrel, darkMat);
    barrel.position.set(s * 0.36, 0.36, 0.86);
    turretPivot.add(barrel);
    const plasmaCore = new THREE5.Mesh(g.railPlasmaCore, plasmaRailMat);
    plasmaCore.position.set(s * 0.36, 0.36, 0.96);
    turretPivot.add(plasmaCore);
    for (const rs of [-1, 1]) {
      const shroud = new THREE5.Mesh(g.railShroud, hullMat);
      shroud.position.set(s * 0.36 + rs * 0.085, 0.36, 0.94);
      turretPivot.add(shroud);
    }
    const muzzle = new THREE5.Mesh(g.muzzleGlow, plasmaMuzzleMat);
    muzzle.position.set(s * 0.36, 0.36, 1.56);
    turretPivot.add(muzzle);
  }
  const legGroups = [];
  const legSpecs = [
    { z: 0.62, yaw: 0.52 },
    { z: -0.02, yaw: 0.04 },
    { z: -0.68, yaw: -0.48 }
  ];
  for (const s of [-1, 1]) {
    for (let i = 0; i < legSpecs.length; i++) {
      const spec = legSpecs[i];
      const legRoot = new THREE5.Group();
      legRoot.position.set(s * 0.66, -0.12, spec.z);
      legRoot.rotation.y = s * spec.yaw;
      clawPivot.add(legRoot);
      const hip = new THREE5.Mesh(g.jointSphere, darkMat);
      legRoot.add(hip);
      const femur = new THREE5.Mesh(g.femur, hullMat);
      femur.position.set(s * 0.34, 0.14, 0);
      femur.rotation.y = Math.PI / 2;
      femur.rotation.z = s * 0.36;
      legRoot.add(femur);
      const knee = new THREE5.Mesh(g.jointSphere, darkMat);
      knee.position.set(s * 0.68, 0.24, 0);
      legRoot.add(knee);
      const tibia = new THREE5.Mesh(g.tibia, trimMat);
      tibia.position.set(s * 0.84, -0.18, 0);
      tibia.rotation.z = s * -0.26;
      legRoot.add(tibia);
      const ankle = new THREE5.Mesh(g.jointSphere, darkMat);
      ankle.scale.setScalar(0.8);
      ankle.position.set(s * 0.96, -0.56, 0);
      legRoot.add(ankle);
      const foot = new THREE5.Mesh(g.footSki, darkMat);
      foot.position.set(s * 1, -0.66, 0.04);
      legRoot.add(foot);
      const footGlow = new THREE5.Mesh(g.footGlow, cyanVisorMat);
      footGlow.position.set(s * 1, -0.71, 0.06);
      legRoot.add(footGlow);
      legGroups.push({ legRoot, side: s, idx: i });
    }
  }
  bodyPivot.scale.setScalar(0.95);
  const stunRing = createStunRing(RAIL_STRIDERS_CONFIG.radius);
  bodyPivot.add(stunRing);
  enableShadows(root);
  return {
    root,
    bodyPivot,
    clawPivot,
    turretPivot,
    legGroups,
    stunRing,
    thrusterMats,
    reverseThrusterMats,
    eyeCoreMat: reactorHotMat,
    plasmaRailMat,
    allMaterials
  };
}
function resetRailStridersState(enemy, id, wave, spawnX, spawnY, spawnDist) {
  const hp = 3 + Math.floor(Math.max(0, wave - 4) * 0.5);
  const speed = (15 + wave * 0.8) * ENEMY_SPEED_MULTIPLIER;
  enemy.id = id;
  enemy.kind = RAIL_STRIDERS_CONFIG.kind;
  enemy.hp = hp;
  enemy.maxHp = hp;
  enemy.radius = RAIL_STRIDERS_CONFIG.radius;
  enemy.speed = speed;
  enemy.localX = spawnX;
  enemy.localY = spawnY;
  enemy.dist = spawnDist;
  enemy.baseX = spawnX;
  enemy.baseY = spawnY;
  enemy.phase = Math.random() * Math.PI * 2;
  enemy.ampX = 1.6 + Math.random() * 1.2;
  enemy.ampY = 0.8 + Math.random() * 0.6;
  enemy.fireTimer = 1.5 + Math.random() * 1;
  enemy.chargeGlow = 0;
  enemy.stunTimer = 0;
  enemy.cloakTimer = 0;
  enemy.cloaked = false;
  enemy.hoverZ = -14 - Math.random() * 6;
  enemy.maneuverPhase = "vertical_pre_surge";
  enemy.maneuverTimer = 0;
  enemy.maneuverDuration = 0.5;
  enemy.pitchRad = 0;
  enemy.rollRad = 0;
  enemy.yawRad = 0;
  enemy.pullbackDist = 0;
  enemy.evadeShiftX = 0;
  enemy.evadeShiftY = 0;
  enemy.hasEnteredEngagement = false;
  enemy.torpedoPulledBack = false;
  enemy.stunRing.visible = false;
  enemy.rig.bodyPivot.rotation.set(0, 0, 0);
  enemy.rig.clawPivot.rotation.set(0, 0, 0);
  if (enemy.rig.turretPivot) enemy.rig.turretPivot.rotation.set(0, 0, 0);
  setEnemyOpacity(enemy, 1);
}
function updateRailStriders(enemy, dt, ctx) {
  const targetDist = Math.min(ctx.engagementDist - 3.5, Math.abs(enemy.hoverZ));
  if (enemy.dist > targetDist) {
    enemy.dist = Math.max(targetDist, enemy.dist - enemy.speed * 1.5 * dt);
  }
  if (enemy.dist <= ctx.engagementDist) {
    enemy.hasEnteredEngagement = true;
  }
  enemy.localX = THREE5.MathUtils.clamp(
    enemy.baseX + Math.sin(ctx.elapsed * 1.1 + enemy.phase) * enemy.ampX,
    -ctx.trenchHalfW + 2.2,
    ctx.trenchHalfW - 2.2
  );
  enemy.localY = THREE5.MathUtils.clamp(
    enemy.baseY + Math.cos(ctx.elapsed * 0.9 + enemy.phase) * enemy.ampY,
    -ctx.trenchHalfH + 1.8,
    ctx.trenchHalfH - 1.8
  );
  if (enemy.rig.legGroups) {
    for (const item of enemy.rig.legGroups) {
      item.legRoot.rotation.z = Math.sin(ctx.elapsed * 3.2 + enemy.phase + item.idx * 1.1) * 0.08 * item.side;
    }
  }
  if (enemy.rig.turretPivot) {
    const dx = ctx.playerX - enemy.localX;
    const dz = Math.max(6, enemy.dist);
    enemy.rig.turretPivot.rotation.y = THREE5.MathUtils.clamp(Math.atan2(dx, dz), -0.45, 0.45);
  }
  if (enemy.rig.plasmaRailMat) {
    enemy.rig.plasmaRailMat.emissiveIntensity = 3 + Math.sin(ctx.elapsed * 7.5 + enemy.phase) * 0.7;
  }
  enemy.rig.eyeCoreMat.emissiveIntensity = 4 + Math.sin(ctx.elapsed * 6 + enemy.phase) * 0.6;
  ctx.syncCurveTransform(enemy);
  return "alive";
}

// js/enemy/aegis_weavers.js
import * as THREE6 from "three";
var AEGIS_WEAVERS_CONFIG = {
  kind: "aegis_weavers",
  level: 2,
  poolSize: 10,
  radius: 2.05,
  basePoints: 300
};
var cachedAegisGeos = null;
var cachedHexShieldTex = null;
function getHexShieldTexture() {
  if (cachedHexShieldTex) return cachedHexShieldTex;
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, 128);
    grad.addColorStop(0, "rgba(255, 110, 235, 0.58)");
    grad.addColorStop(0.5, "rgba(215, 48, 225, 0.36)");
    grad.addColorStop(1, "rgba(255, 110, 235, 0.58)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 128);
    ctx.strokeStyle = "rgba(255, 200, 255, 0.82)";
    ctx.lineWidth = 2;
    const r = 14;
    const dx = r * 1.5;
    const dy = r * Math.sqrt(3);
    for (let col = -1; col < 14; col++) {
      for (let row = -1; row < 8; row++) {
        const cx = col * dx;
        const cy = row * dy + (col % 2 !== 0 ? dy * 0.5 : 0);
        ctx.beginPath();
        for (let k = 0; k < 6; k++) {
          const a = k * Math.PI / 3;
          const px = cx + Math.cos(a) * r;
          const py = cy + Math.sin(a) * r;
          if (k === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.stroke();
      }
    }
    ctx.strokeStyle = "rgba(255, 225, 255, 0.95)";
    ctx.lineWidth = 5;
    ctx.strokeRect(3, 3, 250, 122);
  }
  const tex = new THREE6.CanvasTexture(canvas);
  tex.colorSpace = THREE6.SRGBColorSpace;
  tex.needsUpdate = true;
  cachedHexShieldTex = tex;
  return tex;
}
function getAegisGeometries() {
  if (cachedAegisGeos) return cachedAegisGeos;
  const shieldArc = new THREE6.CylinderGeometry(1.72, 1.72, 0.86, 10, 1, true, -0.52, 1.04);
  const shieldRing = new THREE6.TorusGeometry(1.68, 0.036, 8, 44);
  shieldRing.rotateX(Math.PI / 2);
  const thrusterNozzle = new THREE6.CylinderGeometry(0.18, 0.24, 0.42, 10);
  const thrusterPlume = new THREE6.ConeGeometry(0.19, 0.58, 10);
  thrusterPlume.rotateX(Math.PI);
  cachedAegisGeos = {
    torso: new THREE6.BoxGeometry(1.06, 1.08, 0.88),
    chestPlate: new THREE6.BoxGeometry(0.84, 0.82, 0.3),
    headCowl: new THREE6.BoxGeometry(0.46, 0.36, 0.48),
    visorSlit: new THREE6.BoxGeometry(0.36, 0.075, 0.06),
    pauldron: new THREE6.BoxGeometry(0.56, 0.56, 0.72),
    coreRing: new THREE6.TorusGeometry(0.32, 0.07, 10, 18),
    coreSphere: new THREE6.IcosahedronGeometry(0.28, 1),
    hipBlock: new THREE6.BoxGeometry(0.86, 0.4, 0.74),
    legPod: new THREE6.BoxGeometry(0.38, 0.68, 0.48),
    thrusterNozzle,
    thrusterPlume,
    armStrut: new THREE6.BoxGeometry(0.14, 0.14, 0.76),
    projectorHead: new THREE6.BoxGeometry(0.18, 0.42, 0.2),
    projectorTip: new THREE6.SphereGeometry(0.065, 8, 8),
    shieldArc,
    shieldRing
  };
  return cachedAegisGeos;
}
function createAegisWeaversRig(assets) {
  const g = getAegisGeometries();
  const root = new THREE6.Group();
  const bodyPivot = new THREE6.Group();
  const clawPivot = new THREE6.Group();
  const shieldOrbitPivot = new THREE6.Group();
  root.add(bodyPivot);
  bodyPivot.add(clawPivot);
  bodyPivot.add(shieldOrbitPivot);
  const hullMat = makeArmorMaterial(assets, 6453142, 0.48, 0.34, 1714498, 0.58);
  const darkMat = makeArmorMaterial(assets, 3358551, 0.44, 0.44, 1054762, 0.45);
  const trimMat = makeArmorMaterial(assets, 9151172, 0.54, 0.25, 2505566, 0.65);
  const cyanVisorMat = makeEmissiveMat(3208703, 3, 0.14);
  const coreOuterMat = makeEmissiveMat(16743706, 3.3, 0.15);
  const coreHotMat = makeEmissiveMat(16767334, 4.5, 0.12);
  const thrusterMat = makeEmissiveMat(3725567, 3.2, 0.14);
  const retroMat = makeEmissiveMat(14239471, 0.55, 0.18);
  const shieldRingMat = makeEmissiveMat(16735476, 3.2, 0.14);
  const hexTex = getHexShieldTexture();
  const shieldPanelMat = new THREE6.MeshBasicMaterial({
    color: 16740087,
    map: hexTex || void 0,
    transparent: true,
    opacity: 0.62,
    side: THREE6.DoubleSide,
    blending: THREE6.AdditiveBlending,
    depthWrite: false
  });
  const thrusterMats = [thrusterMat];
  const reverseThrusterMats = [retroMat];
  const allMaterials = [
    hullMat,
    darkMat,
    trimMat,
    cyanVisorMat,
    coreOuterMat,
    coreHotMat,
    thrusterMat,
    retroMat,
    shieldRingMat,
    shieldPanelMat
  ];
  const torso = new THREE6.Mesh(g.torso, hullMat);
  torso.position.set(0, 0.14, 0);
  bodyPivot.add(torso);
  const chestPlate = new THREE6.Mesh(g.chestPlate, trimMat);
  chestPlate.position.set(0, 0.14, 0.36);
  bodyPivot.add(chestPlate);
  const head = new THREE6.Mesh(g.headCowl, trimMat);
  head.position.set(0, 0.72, 0.16);
  bodyPivot.add(head);
  const visor = new THREE6.Mesh(g.visorSlit, cyanVisorMat);
  visor.position.set(0, 0.7, 0.41);
  bodyPivot.add(visor);
  const coreRing = new THREE6.Mesh(g.coreRing, darkMat);
  coreRing.position.set(0, 0.12, 0.5);
  bodyPivot.add(coreRing);
  const coreOuter = new THREE6.Mesh(g.coreSphere, coreOuterMat);
  coreOuter.position.set(0, 0.12, 0.46);
  bodyPivot.add(coreOuter);
  const coreHot = new THREE6.Mesh(g.coreSphere, coreHotMat);
  coreHot.scale.setScalar(0.62);
  coreHot.position.set(0, 0.12, 0.54);
  bodyPivot.add(coreHot);
  const hipBlock = new THREE6.Mesh(g.hipBlock, darkMat);
  hipBlock.position.set(0, -0.52, 0);
  bodyPivot.add(hipBlock);
  for (const s of [-1, 1]) {
    const pauldron = new THREE6.Mesh(g.pauldron, hullMat);
    pauldron.position.set(s * 0.78, 0.38, 0);
    pauldron.rotation.z = s * -0.22;
    bodyPivot.add(pauldron);
    const legPod = new THREE6.Mesh(g.legPod, trimMat);
    legPod.position.set(s * 0.44, -0.82, 0.08);
    legPod.rotation.z = s * -0.1;
    bodyPivot.add(legPod);
    const nozzle = new THREE6.Mesh(g.thrusterNozzle, darkMat);
    nozzle.position.set(s * 0.46, -1.16, 0.08);
    bodyPivot.add(nozzle);
    const plume = new THREE6.Mesh(g.thrusterPlume, thrusterMat);
    plume.position.set(s * 0.46, -1.48, 0.08);
    bodyPivot.add(plume);
  }
  const shieldRingMesh = new THREE6.Mesh(g.shieldRing, shieldRingMat);
  shieldRingMesh.position.set(0, 0.14, 0);
  shieldOrbitPivot.add(shieldRingMesh);
  for (let i = 0; i < 4; i++) {
    const angle = i / 4 * Math.PI * 2 + Math.PI / 4;
    const panelHolder = new THREE6.Group();
    panelHolder.rotation.y = angle;
    shieldOrbitPivot.add(panelHolder);
    const panel = new THREE6.Mesh(g.shieldArc, shieldPanelMat);
    panel.position.set(0, 0.14, 0);
    panel.renderOrder = 14;
    panelHolder.add(panel);
    const strut = new THREE6.Mesh(g.armStrut, darkMat);
    strut.position.set(0, 0.62, 1.06);
    strut.rotation.x = -0.35;
    panelHolder.add(strut);
    const projHead = new THREE6.Mesh(g.projectorHead, trimMat);
    projHead.position.set(0, 0.72, 1.44);
    panelHolder.add(projHead);
    const projTip = new THREE6.Mesh(g.projectorTip, shieldRingMat);
    projTip.position.set(0, 0.56, 1.56);
    panelHolder.add(projTip);
  }
  bodyPivot.scale.setScalar(0.95);
  const stunRing = createStunRing(AEGIS_WEAVERS_CONFIG.radius);
  bodyPivot.add(stunRing);
  enableShadows(root);
  return {
    root,
    bodyPivot,
    clawPivot,
    shieldOrbitPivot,
    shieldPanelMat,
    stunRing,
    thrusterMats,
    reverseThrusterMats,
    eyeCoreMat: coreHotMat,
    allMaterials
  };
}
function resetAegisWeaversState(enemy, id, wave, spawnX, spawnY, spawnDist) {
  const hp = 4 + Math.floor(Math.max(0, wave - 4) * 0.5);
  const speed = (13.5 + wave * 0.75) * ENEMY_SPEED_MULTIPLIER;
  enemy.id = id;
  enemy.kind = AEGIS_WEAVERS_CONFIG.kind;
  enemy.hp = hp;
  enemy.maxHp = hp;
  enemy.radius = AEGIS_WEAVERS_CONFIG.radius;
  enemy.speed = speed;
  enemy.localX = spawnX;
  enemy.localY = spawnY;
  enemy.dist = spawnDist;
  enemy.baseX = spawnX;
  enemy.baseY = spawnY;
  enemy.phase = Math.random() * Math.PI * 2;
  enemy.ampX = 1.4 + Math.random() * 1.1;
  enemy.ampY = 1 + Math.random() * 0.6;
  enemy.fireTimer = 1.8 + Math.random() * 1;
  enemy.chargeGlow = 0;
  enemy.stunTimer = 0;
  enemy.cloakTimer = 0;
  enemy.cloaked = false;
  enemy.hoverZ = -15 - Math.random() * 5;
  enemy.maneuverPhase = "vertical_pre_surge";
  enemy.maneuverTimer = 0;
  enemy.maneuverDuration = 0.5;
  enemy.pitchRad = 0;
  enemy.rollRad = 0;
  enemy.yawRad = 0;
  enemy.pullbackDist = 0;
  enemy.evadeShiftX = 0;
  enemy.evadeShiftY = 0;
  enemy.hasEnteredEngagement = false;
  enemy.torpedoPulledBack = false;
  enemy.stunRing.visible = false;
  enemy.rig.bodyPivot.rotation.set(0, 0, 0);
  enemy.rig.clawPivot.rotation.set(0, 0, 0);
  if (enemy.rig.shieldOrbitPivot) enemy.rig.shieldOrbitPivot.rotation.set(0, 0, 0);
  setEnemyOpacity(enemy, 1);
  if (enemy.rig.shieldPanelMat) {
    enemy.rig.shieldPanelMat.transparent = true;
    enemy.rig.shieldPanelMat.opacity = 0.62;
  }
}
function updateAegisWeavers(enemy, dt, ctx) {
  const targetDist = Math.min(ctx.engagementDist - 4, Math.abs(enemy.hoverZ));
  if (enemy.dist > targetDist) {
    enemy.dist = Math.max(targetDist, enemy.dist - enemy.speed * 1.45 * dt);
  }
  if (enemy.dist <= ctx.engagementDist) {
    enemy.hasEnteredEngagement = true;
  }
  enemy.localX = THREE6.MathUtils.clamp(
    enemy.baseX + Math.sin(ctx.elapsed * 0.95 + enemy.phase) * enemy.ampX,
    -ctx.trenchHalfW + 2.4,
    ctx.trenchHalfW - 2.4
  );
  enemy.localY = THREE6.MathUtils.clamp(
    enemy.baseY + Math.cos(ctx.elapsed * 1.2 + enemy.phase) * enemy.ampY,
    -ctx.trenchHalfH + 2,
    ctx.trenchHalfH - 2
  );
  if (enemy.rig.shieldOrbitPivot) {
    enemy.rig.shieldOrbitPivot.rotation.y += dt * 1.25;
  }
  if (enemy.rig.shieldPanelMat) {
    enemy.rig.shieldPanelMat.opacity = 0.56 + Math.sin(ctx.elapsed * 5 + enemy.phase) * 0.1;
  }
  enemy.rig.eyeCoreMat.emissiveIntensity = 4.2 + Math.sin(ctx.elapsed * 6.5 + enemy.phase) * 0.6;
  ctx.syncCurveTransform(enemy);
  return "alive";
}

// js/enemy/splitter_swarms.js
import * as THREE7 from "three";
var SPLITTER_SWARMS_CONFIG = {
  kind: "splitter_swarms",
  level: 3,
  poolSize: 12,
  radius: 1.9,
  basePoints: 290
};
var cachedSplitterGeos = null;
function getSplitterGeometries() {
  if (cachedSplitterGeos) return cachedSplitterGeos;
  const capPyramid = new THREE7.ConeGeometry(0.68, 0.88, 4);
  capPyramid.rotateY(Math.PI / 4);
  cachedSplitterGeos = {
    capPyramid,
    innerOcta: new THREE7.OctahedronGeometry(0.56, 0),
    coreGem: new THREE7.IcosahedronGeometry(0.24, 0),
    equatorBand: new THREE7.CylinderGeometry(0.66, 0.66, 0.1, 4),
    cyanAccent: new THREE7.BoxGeometry(0.05, 0.22, 0.05)
  };
  return cachedSplitterGeos;
}
function buildOctaDrone(g, hullMat, darkMat, coreOuterMat, coreHotMat, cyanMat, scale) {
  const drone = new THREE7.Group();
  const inner = new THREE7.Mesh(g.innerOcta, coreOuterMat);
  drone.add(inner);
  const upperCap = new THREE7.Mesh(g.capPyramid, hullMat);
  upperCap.position.y = 0.5;
  drone.add(upperCap);
  const lowerCap = new THREE7.Mesh(g.capPyramid, hullMat);
  lowerCap.rotation.x = Math.PI;
  lowerCap.position.y = -0.5;
  drone.add(lowerCap);
  const collar = new THREE7.Mesh(g.equatorBand, darkMat);
  collar.rotation.y = Math.PI / 4;
  drone.add(collar);
  for (const sz of [-1, 1]) {
    const gem = new THREE7.Mesh(g.coreGem, coreHotMat);
    gem.position.set(0, 0, sz * 0.44);
    drone.add(gem);
  }
  for (let i = 0; i < 4; i++) {
    const a = i / 4 * Math.PI * 2;
    const acc = new THREE7.Mesh(g.cyanAccent, cyanMat);
    acc.position.set(Math.sin(a) * 0.36, 0.26, Math.cos(a) * 0.36);
    acc.rotation.y = a;
    acc.rotation.x = -0.55;
    drone.add(acc);
  }
  drone.scale.setScalar(scale);
  return drone;
}
function updateEnergyArcLine(line, a, b, jitter) {
  const posAttr = line.geometry.getAttribute("position");
  const arr = posAttr.array;
  const segs = posAttr.count - 1;
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    let x = a.x + (b.x - a.x) * t;
    let y = a.y + (b.y - a.y) * t;
    let z = a.z + (b.z - a.z) * t;
    if (i > 0 && i < segs) {
      const env = Math.sin(t * Math.PI);
      x += (Math.random() - 0.5) * jitter * env;
      y += (Math.random() - 0.5) * jitter * env;
      z += (Math.random() - 0.5) * jitter * env;
    }
    arr[i * 3] = x;
    arr[i * 3 + 1] = y;
    arr[i * 3 + 2] = z;
  }
  posAttr.needsUpdate = true;
}
function createSplitterSwarmsRig(assets) {
  const g = getSplitterGeometries();
  const root = new THREE7.Group();
  const bodyPivot = new THREE7.Group();
  const clawPivot = new THREE7.Group();
  root.add(bodyPivot);
  bodyPivot.add(clawPivot);
  const hullMat = makeArmorMaterial(assets, 6057610, 0.48, 0.32, 1713724, 0.58);
  const darkMat = makeArmorMaterial(assets, 3029326, 0.44, 0.42, 1054760, 0.45);
  const cyanMat = makeEmissiveMat(3076863, 2.6, 0.14);
  const coreOuterMat = makeEmissiveMat(16743706, 3.2, 0.16);
  const coreHotMat = makeEmissiveMat(16765530, 4.5, 0.12);
  const arcMat = new THREE7.LineBasicMaterial({
    color: 16757575,
    transparent: true,
    opacity: 0.82,
    blending: THREE7.AdditiveBlending,
    depthWrite: false
  });
  const thrusterMats = [coreOuterMat];
  const reverseThrusterMats = [cyanMat];
  const allMaterials = [hullMat, darkMat, cyanMat, coreOuterMat, coreHotMat, arcMat];
  const centerDrone = buildOctaDrone(g, hullMat, darkMat, coreOuterMat, coreHotMat, cyanMat, 1);
  const leftDrone = buildOctaDrone(g, hullMat, darkMat, coreOuterMat, coreHotMat, cyanMat, 0.66);
  const rightDrone = buildOctaDrone(g, hullMat, darkMat, coreOuterMat, coreHotMat, cyanMat, 0.66);
  centerDrone.position.set(0, 0, 0.18);
  leftDrone.position.set(-1.12, 0.44, -0.22);
  rightDrone.position.set(1.12, -0.36, -0.18);
  bodyPivot.add(centerDrone);
  bodyPivot.add(leftDrone);
  bodyPivot.add(rightDrone);
  const arcLines = [];
  for (let i = 0; i < 2; i++) {
    const lineGeo = new THREE7.BufferGeometry();
    lineGeo.setAttribute("position", new THREE7.BufferAttribute(new Float32Array(7 * 3), 3));
    const line = new THREE7.Line(lineGeo, arcMat);
    line.frustumCulled = false;
    bodyPivot.add(line);
    arcLines.push(line);
  }
  updateEnergyArcLine(arcLines[0], centerDrone.position, leftDrone.position, 0.22);
  updateEnergyArcLine(arcLines[1], centerDrone.position, rightDrone.position, 0.22);
  const stunRing = createStunRing(SPLITTER_SWARMS_CONFIG.radius);
  bodyPivot.add(stunRing);
  enableShadows(root);
  return {
    root,
    bodyPivot,
    clawPivot,
    swarmDrones: [centerDrone, leftDrone, rightDrone],
    arcLines,
    arcTimer: 0,
    stunRing,
    thrusterMats,
    reverseThrusterMats,
    eyeCoreMat: coreHotMat,
    allMaterials
  };
}
function resetSplitterSwarmsState(enemy, id, wave, spawnX, spawnY, spawnDist) {
  const hp = 3 + Math.floor(Math.max(0, wave - 7) * 0.5);
  const speed = (17.5 + wave * 0.85) * ENEMY_SPEED_MULTIPLIER;
  enemy.id = id;
  enemy.kind = SPLITTER_SWARMS_CONFIG.kind;
  enemy.hp = hp;
  enemy.maxHp = hp;
  enemy.radius = SPLITTER_SWARMS_CONFIG.radius;
  enemy.speed = speed;
  enemy.localX = spawnX;
  enemy.localY = spawnY;
  enemy.dist = spawnDist;
  enemy.baseX = spawnX;
  enemy.baseY = spawnY;
  enemy.phase = Math.random() * Math.PI * 2;
  enemy.ampX = 2 + Math.random() * 1.2;
  enemy.ampY = 1.2 + Math.random() * 0.8;
  enemy.fireTimer = 1.4 + Math.random() * 0.9;
  enemy.chargeGlow = 0;
  enemy.stunTimer = 0;
  enemy.cloakTimer = 0;
  enemy.cloaked = false;
  enemy.hoverZ = -13.5 - Math.random() * 5.5;
  enemy.maneuverPhase = "vertical_pre_surge";
  enemy.maneuverTimer = 0;
  enemy.maneuverDuration = 0.5;
  enemy.pitchRad = 0;
  enemy.rollRad = 0;
  enemy.yawRad = 0;
  enemy.pullbackDist = 0;
  enemy.evadeShiftX = 0;
  enemy.evadeShiftY = 0;
  enemy.hasEnteredEngagement = false;
  enemy.torpedoPulledBack = false;
  enemy.stunRing.visible = false;
  enemy.rig.bodyPivot.rotation.set(0, 0, 0);
  enemy.rig.clawPivot.rotation.set(0, 0, 0);
  setEnemyOpacity(enemy, 1);
}
function updateSplitterSwarms(enemy, dt, ctx) {
  const targetDist = Math.min(ctx.engagementDist - 3, Math.abs(enemy.hoverZ));
  if (enemy.dist > targetDist) {
    enemy.dist = Math.max(targetDist, enemy.dist - enemy.speed * 1.55 * dt);
  }
  if (enemy.dist <= ctx.engagementDist) {
    enemy.hasEnteredEngagement = true;
  }
  enemy.localX = THREE7.MathUtils.clamp(
    enemy.baseX + Math.sin(ctx.elapsed * 1.45 + enemy.phase) * enemy.ampX,
    -ctx.trenchHalfW + 2.2,
    ctx.trenchHalfW - 2.2
  );
  enemy.localY = THREE7.MathUtils.clamp(
    enemy.baseY + Math.cos(ctx.elapsed * 1.25 + enemy.phase) * enemy.ampY,
    -ctx.trenchHalfH + 1.8,
    ctx.trenchHalfH - 1.8
  );
  const drones = enemy.rig.swarmDrones;
  if (drones && drones.length === 3) {
    const t = ctx.elapsed + enemy.phase;
    drones[0].rotation.y = Math.sin(t * 1.2) * 0.25;
    drones[1].position.set(-1.12 + Math.sin(t * 2.1) * 0.14, 0.44 + Math.cos(t * 2.4) * 0.16, -0.22);
    drones[1].rotation.y = t * 0.85;
    drones[2].position.set(1.12 + Math.cos(t * 2) * 0.14, -0.36 + Math.sin(t * 2.3) * 0.16, -0.18);
    drones[2].rotation.y = -t * 0.9;
    enemy.rig.arcTimer = (enemy.rig.arcTimer || 0) - dt;
    if (enemy.rig.arcTimer <= 0 && enemy.rig.arcLines) {
      enemy.rig.arcTimer = 0.06;
      updateEnergyArcLine(enemy.rig.arcLines[0], drones[0].position, drones[1].position, 0.24);
      updateEnergyArcLine(enemy.rig.arcLines[1], drones[0].position, drones[2].position, 0.24);
    }
  }
  enemy.rig.eyeCoreMat.emissiveIntensity = 4.2 + Math.sin(ctx.elapsed * 8 + enemy.phase) * 0.7;
  ctx.syncCurveTransform(enemy);
  return "alive";
}

// js/enemy/null_siphons.js
import * as THREE8 from "three";
var NULL_SIPHONS_CONFIG = {
  kind: "null_siphons",
  level: 3,
  poolSize: 10,
  radius: 1.85,
  basePoints: 320
};
var cachedNullSiphonGeos = null;
function createSiphonProngGeo() {
  const shape = new THREE8.Shape();
  shape.moveTo(-0.55, 0);
  shape.lineTo(0.88, 0.12);
  shape.lineTo(1.26, -0.14);
  shape.lineTo(0.76, -0.22);
  shape.lineTo(-0.48, -0.26);
  shape.closePath();
  const geo = new THREE8.ExtrudeGeometry(shape, {
    depth: 0.12,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.02,
    bevelSegments: 1
  });
  geo.rotateY(-Math.PI / 2);
  geo.translate(0.06, 0, 0);
  return geo;
}
function getNullSiphonGeometries() {
  if (cachedNullSiphonGeos) return cachedNullSiphonGeos;
  const coreHull = new THREE8.CylinderGeometry(0.46, 0.34, 1.48, 6);
  coreHull.rotateX(Math.PI / 2);
  const rearCone = new THREE8.ConeGeometry(0.36, 0.72, 6);
  rearCone.rotateX(-Math.PI / 2);
  cachedNullSiphonGeos = {
    coreHull,
    rearCone,
    prong: createSiphonProngGeo(),
    outerRing: new THREE8.TorusGeometry(0.92, 0.055, 10, 32),
    innerRing: new THREE8.TorusGeometry(0.62, 0.04, 8, 28),
    voidCore: new THREE8.IcosahedronGeometry(0.32, 1),
    voidHalo: new THREE8.SphereGeometry(0.44, 14, 12),
    conduitStrip: new THREE8.BoxGeometry(0.05, 0.05, 1.1)
  };
  return cachedNullSiphonGeos;
}
function createNullSiphonsRig(assets) {
  const g = getNullSiphonGeometries();
  const root = new THREE8.Group();
  const bodyPivot = new THREE8.Group();
  const clawPivot = new THREE8.Group();
  const outerRingPivot = new THREE8.Group();
  const innerRingPivot = new THREE8.Group();
  root.add(bodyPivot);
  bodyPivot.add(clawPivot);
  const hullMat = makeArmorMaterial(assets, 4543344, 0.5, 0.32, 1449014, 0.55);
  const darkMat = makeArmorMaterial(assets, 2502212, 0.45, 0.42, 922150, 0.48);
  const trimMat = makeArmorMaterial(assets, 7637165, 0.56, 0.24, 2174034, 0.65);
  const cyanRingMat = makeEmissiveMat(62975, 3.2, 0.14);
  const magentaRingMat = makeEmissiveMat(16722644, 3.2, 0.14);
  const coreHotMat = makeEmissiveMat(10181887, 4.4, 0.12);
  const haloMat = new THREE8.MeshBasicMaterial({
    color: 61695,
    transparent: true,
    opacity: 0.34,
    blending: THREE8.AdditiveBlending,
    depthWrite: false
  });
  const thrusterMats = [cyanRingMat];
  const reverseThrusterMats = [magentaRingMat];
  const allMaterials = [
    hullMat,
    darkMat,
    trimMat,
    cyanRingMat,
    magentaRingMat,
    coreHotMat,
    haloMat
  ];
  const hull = new THREE8.Mesh(g.coreHull, hullMat);
  hull.position.set(0, 0, -0.34);
  bodyPivot.add(hull);
  const rearCone = new THREE8.Mesh(g.rearCone, darkMat);
  rearCone.position.set(0, 0, -1.36);
  bodyPivot.add(rearCone);
  for (let i = 0; i < 4; i++) {
    const angle = i / 4 * Math.PI * 2 + Math.PI / 4;
    const arm = new THREE8.Group();
    arm.rotation.z = angle;
    bodyPivot.add(arm);
    const prong = new THREE8.Mesh(g.prong, i % 2 === 0 ? trimMat : hullMat);
    prong.position.set(0, 0.58, 0.16);
    arm.add(prong);
    const strip = new THREE8.Mesh(g.conduitStrip, i % 2 === 0 ? cyanRingMat : magentaRingMat);
    strip.position.set(0, 0.52, 0.2);
    arm.add(strip);
  }
  const voidCore = new THREE8.Mesh(g.voidCore, coreHotMat);
  voidCore.position.set(0, 0, 0.68);
  bodyPivot.add(voidCore);
  const voidHalo = new THREE8.Mesh(g.voidHalo, haloMat);
  voidHalo.position.set(0, 0, 0.68);
  bodyPivot.add(voidHalo);
  outerRingPivot.position.set(0, 0, 0.62);
  const outerRing = new THREE8.Mesh(g.outerRing, cyanRingMat);
  outerRingPivot.add(outerRing);
  bodyPivot.add(outerRingPivot);
  innerRingPivot.position.set(0, 0, 0.68);
  const innerRing = new THREE8.Mesh(g.innerRing, magentaRingMat);
  innerRing.rotation.x = Math.PI * 0.35;
  innerRingPivot.add(innerRing);
  bodyPivot.add(innerRingPivot);
  bodyPivot.scale.setScalar(1);
  const stunRing = createStunRing(NULL_SIPHONS_CONFIG.radius);
  bodyPivot.add(stunRing);
  enableShadows(root);
  return {
    root,
    bodyPivot,
    clawPivot,
    outerRingPivot,
    innerRingPivot,
    voidCore,
    haloMat,
    stunRing,
    thrusterMats,
    reverseThrusterMats,
    eyeCoreMat: coreHotMat,
    allMaterials
  };
}
function resetNullSiphonsState(enemy, id, wave, spawnX, spawnY, spawnDist) {
  const hp = 4 + Math.floor(Math.max(0, wave - 7) * 0.5);
  const speed = (14.5 + wave * 0.8) * ENEMY_SPEED_MULTIPLIER;
  enemy.id = id;
  enemy.kind = NULL_SIPHONS_CONFIG.kind;
  enemy.hp = hp;
  enemy.maxHp = hp;
  enemy.radius = NULL_SIPHONS_CONFIG.radius;
  enemy.speed = speed;
  enemy.localX = spawnX;
  enemy.localY = spawnY;
  enemy.dist = spawnDist;
  enemy.baseX = spawnX;
  enemy.baseY = spawnY;
  enemy.phase = Math.random() * Math.PI * 2;
  enemy.ampX = 1.8 + Math.random() * 1.1;
  enemy.ampY = 1.1 + Math.random() * 0.7;
  enemy.fireTimer = 1.6 + Math.random() * 0.9;
  enemy.chargeGlow = 0;
  enemy.stunTimer = 0;
  enemy.cloakTimer = 0;
  enemy.cloaked = false;
  enemy.hoverZ = -15.5 - Math.random() * 5;
  enemy.maneuverPhase = "vertical_pre_surge";
  enemy.maneuverTimer = 0;
  enemy.maneuverDuration = 0.5;
  enemy.pitchRad = 0;
  enemy.rollRad = 0;
  enemy.yawRad = 0;
  enemy.pullbackDist = 0;
  enemy.evadeShiftX = 0;
  enemy.evadeShiftY = 0;
  enemy.hasEnteredEngagement = false;
  enemy.torpedoPulledBack = false;
  enemy.stunRing.visible = false;
  enemy.rig.bodyPivot.rotation.set(0, 0, 0);
  enemy.rig.clawPivot.rotation.set(0, 0, 0);
  setEnemyOpacity(enemy, 1);
  if (enemy.rig.haloMat) {
    enemy.rig.haloMat.transparent = true;
    enemy.rig.haloMat.opacity = 0.34;
  }
}
function updateNullSiphons(enemy, dt, ctx) {
  const targetDist = Math.min(ctx.engagementDist - 4, Math.abs(enemy.hoverZ));
  if (enemy.dist > targetDist) {
    enemy.dist = Math.max(targetDist, enemy.dist - enemy.speed * 1.45 * dt);
  }
  if (enemy.dist <= ctx.engagementDist) {
    enemy.hasEnteredEngagement = true;
  }
  enemy.localX = THREE8.MathUtils.clamp(
    enemy.baseX + Math.sin(ctx.elapsed * 1.05 + enemy.phase) * enemy.ampX,
    -ctx.trenchHalfW + 2.2,
    ctx.trenchHalfW - 2.2
  );
  enemy.localY = THREE8.MathUtils.clamp(
    enemy.baseY + Math.cos(ctx.elapsed * 1.15 + enemy.phase) * enemy.ampY,
    -ctx.trenchHalfH + 1.9,
    ctx.trenchHalfH - 1.9
  );
  if (enemy.rig.outerRingPivot) {
    enemy.rig.outerRingPivot.rotation.z += dt * 1.8;
    enemy.rig.outerRingPivot.rotation.y = Math.sin(ctx.elapsed * 1.6 + enemy.phase) * 0.35;
  }
  if (enemy.rig.innerRingPivot) {
    enemy.rig.innerRingPivot.rotation.z -= dt * 2.6;
    enemy.rig.innerRingPivot.rotation.x += dt * 1.4;
  }
  if (enemy.rig.voidCore) {
    const s = 0.92 + Math.sin(ctx.elapsed * 6.5 + enemy.phase) * 0.12;
    enemy.rig.voidCore.scale.setScalar(s);
  }
  enemy.rig.eyeCoreMat.emissiveIntensity = 4 + Math.sin(ctx.elapsed * 7 + enemy.phase) * 0.8;
  ctx.syncCurveTransform(enemy);
  return "alive";
}

// js/enemy/sector_boss.js
import * as THREE9 from "three";
var SECTOR_BOSS_CONFIG = {
  kind: "sector_boss",
  level: 0,
  // Shared across all 3 levels as the end-of-level boss
  poolSize: 2,
  radius: 3.65,
  basePoints: 1500
};
var cachedSectorBossGeos = null;
function getSectorBossGeometries() {
  if (cachedSectorBossGeos) return cachedSectorBossGeos;
  const turretBarrel = new THREE9.CylinderGeometry(0.055, 0.065, 0.72, 6);
  turretBarrel.rotateX(Math.PI / 2);
  const clawArm = new THREE9.CylinderGeometry(0.24, 0.28, 0.92, 10);
  clawArm.rotateZ(Math.PI / 2);
  cachedSectorBossGeos = {
    centralHull: new THREE9.BoxGeometry(2.55, 1.38, 2.5),
    upperBridge: new THREE9.BoxGeometry(1.52, 0.56, 1.72),
    wingDeck: new THREE9.BoxGeometry(1.75, 0.72, 1.88),
    forwardSponson: new THREE9.BoxGeometry(0.98, 0.82, 1.76),
    rearSpine: new THREE9.BoxGeometry(0.68, 0.64, 1.2),
    coreBezel: new THREE9.TorusGeometry(0.62, 0.14, 10, 24),
    coreOuter: new THREE9.SphereGeometry(0.52, 16, 12),
    coreInner: new THREE9.SphereGeometry(0.32, 14, 10),
    turretBase: new THREE9.CylinderGeometry(0.24, 0.3, 0.18, 8),
    turretHead: new THREE9.BoxGeometry(0.38, 0.24, 0.44),
    turretBarrel,
    clawArm,
    clawMandible: new THREE9.BoxGeometry(0.14, 0.18, 0.78),
    plasmaOrb: new THREE9.IcosahedronGeometry(0.32, 1),
    ventStrip: new THREE9.BoxGeometry(0.08, 0.26, 0.12),
    bridgeLight: new THREE9.BoxGeometry(0.34, 0.08, 0.08)
  };
  return cachedSectorBossGeos;
}
function buildDualTurret(g, hullMat, darkMat, scale = 1) {
  const turret = new THREE9.Group();
  const base = new THREE9.Mesh(g.turretBase, darkMat);
  turret.add(base);
  const head = new THREE9.Mesh(g.turretHead, hullMat);
  head.position.set(0, 0.18, 0);
  turret.add(head);
  for (const s of [-1, 1]) {
    const barrel = new THREE9.Mesh(g.turretBarrel, darkMat);
    barrel.position.set(s * 0.1, 0.2, 0.46);
    turret.add(barrel);
  }
  turret.scale.setScalar(scale);
  return turret;
}
function createSectorBossRig(assets) {
  const g = getSectorBossGeometries();
  const root = new THREE9.Group();
  const bodyPivot = new THREE9.Group();
  const clawPivot = new THREE9.Group();
  root.add(bodyPivot);
  bodyPivot.add(clawPivot);
  const hullMat = makeArmorMaterial(assets, 6057610, 0.5, 0.34, 1581882, 0.55);
  const darkMat = makeArmorMaterial(assets, 3095119, 0.46, 0.44, 988710, 0.46);
  const trimMat = makeArmorMaterial(assets, 8558776, 0.55, 0.26, 2241622, 0.65);
  const reactorOuterMat = makeEmissiveMat(16743194, 3.4, 0.14);
  const reactorHotMat = makeEmissiveMat(16768107, 4.8, 0.12);
  const plasmaClawMat = makeEmissiveMat(12865023, 3.6, 0.14);
  const plasmaGlowMat = makeEmissiveMat(15771903, 4.4, 0.12);
  const cyanAccentMat = makeEmissiveMat(2946559, 2.8, 0.14);
  const thrusterMats = [plasmaClawMat];
  const reverseThrusterMats = [cyanAccentMat];
  const allMaterials = [
    hullMat,
    darkMat,
    trimMat,
    reactorOuterMat,
    reactorHotMat,
    plasmaClawMat,
    plasmaGlowMat,
    cyanAccentMat
  ];
  const centralHull = new THREE9.Mesh(g.centralHull, hullMat);
  bodyPivot.add(centralHull);
  const upperBridge = new THREE9.Mesh(g.upperBridge, trimMat);
  upperBridge.position.set(0, 0.88, -0.18);
  bodyPivot.add(upperBridge);
  const bridgeVisor = new THREE9.Mesh(g.bridgeLight, plasmaClawMat);
  bridgeVisor.position.set(0, 0.96, 0.68);
  bodyPivot.add(bridgeVisor);
  const coreBezel = new THREE9.Mesh(g.coreBezel, darkMat);
  coreBezel.position.set(0, -0.02, 1.24);
  bodyPivot.add(coreBezel);
  const coreOuter = new THREE9.Mesh(g.coreOuter, reactorOuterMat);
  coreOuter.scale.set(1, 1, 0.52);
  coreOuter.position.set(0, -0.02, 1.18);
  bodyPivot.add(coreOuter);
  const coreInner = new THREE9.Mesh(g.coreInner, reactorHotMat);
  coreInner.scale.set(1, 1, 0.6);
  coreInner.position.set(0, -0.02, 1.32);
  bodyPivot.add(coreInner);
  const plasmaOrbs = [];
  const deckTurrets = [];
  for (const s of [-1, 1]) {
    const wingDeck = new THREE9.Mesh(g.wingDeck, hullMat);
    wingDeck.position.set(s * 2.02, 0.04, -0.22);
    bodyPivot.add(wingDeck);
    const sponson = new THREE9.Mesh(g.forwardSponson, trimMat);
    sponson.position.set(s * 1.18, -0.18, 1.56);
    bodyPivot.add(sponson);
    for (const vx of [-0.18, 0.18]) {
      const vent = new THREE9.Mesh(g.ventStrip, plasmaClawMat);
      vent.position.set(s * 1.18 + vx, -0.24, 2.45);
      bodyPivot.add(vent);
    }
    const spine = new THREE9.Mesh(g.rearSpine, darkMat);
    spine.position.set(s * 0.62, 0.42, -1.58);
    bodyPivot.add(spine);
    const wingLight = new THREE9.Mesh(g.bridgeLight, cyanAccentMat);
    wingLight.position.set(s * 1.68, 0.42, 0.68);
    bodyPivot.add(wingLight);
    const clawArm = new THREE9.Mesh(g.clawArm, darkMat);
    clawArm.position.set(s * 2.92, -0.08, 0.24);
    bodyPivot.add(clawArm);
    const clawHub = new THREE9.Group();
    clawHub.position.set(s * 3.36, -0.08, 0.34);
    bodyPivot.add(clawHub);
    for (let k = 0; k < 3; k++) {
      const a = k / 3 * Math.PI * 2;
      const mandible = new THREE9.Mesh(g.clawMandible, trimMat);
      mandible.position.set(Math.cos(a) * 0.34, Math.sin(a) * 0.34, 0.36);
      mandible.rotation.y = Math.cos(a) * -0.25;
      mandible.rotation.x = Math.sin(a) * 0.25;
      clawHub.add(mandible);
    }
    const orb = new THREE9.Mesh(g.plasmaOrb, plasmaGlowMat);
    orb.position.set(0, 0, 0.56);
    clawHub.add(orb);
    plasmaOrbs.push(orb);
    const turretMain = buildDualTurret(g, trimMat, darkMat, 1.15);
    turretMain.position.set(s * 2.1, 0.44, 0.08);
    bodyPivot.add(turretMain);
    deckTurrets.push(turretMain);
    const turretRear = buildDualTurret(g, hullMat, darkMat, 1);
    turretRear.position.set(s * 1.85, 0.44, -0.82);
    bodyPivot.add(turretRear);
    deckTurrets.push(turretRear);
    const turretNose = buildDualTurret(g, hullMat, darkMat, 0.82);
    turretNose.position.set(s * 1.18, 0.26, 1.72);
    bodyPivot.add(turretNose);
    deckTurrets.push(turretNose);
  }
  bodyPivot.scale.setScalar(1.02);
  const stunRing = createStunRing(SECTOR_BOSS_CONFIG.radius);
  bodyPivot.add(stunRing);
  enableShadows(root);
  return {
    root,
    bodyPivot,
    clawPivot,
    plasmaOrbs,
    deckTurrets,
    stunRing,
    thrusterMats,
    reverseThrusterMats,
    eyeCoreMat: reactorHotMat,
    plasmaClawMat,
    allMaterials
  };
}
function resetSectorBossState(enemy, id, wave, spawnX, spawnY, spawnDist) {
  const levelNum = Math.min(3, Math.max(1, Math.ceil(wave / 3)));
  const hp = 16 + (levelNum - 1) * 8;
  const speed = 11.5 * ENEMY_SPEED_MULTIPLIER;
  enemy.id = id;
  enemy.kind = SECTOR_BOSS_CONFIG.kind;
  enemy.hp = hp;
  enemy.maxHp = hp;
  enemy.radius = SECTOR_BOSS_CONFIG.radius;
  enemy.speed = speed;
  enemy.localX = 0;
  enemy.localY = 0.25;
  enemy.dist = spawnDist;
  enemy.baseX = 0;
  enemy.baseY = 0.25;
  enemy.phase = 0;
  enemy.ampX = 2.4;
  enemy.ampY = 0.85;
  enemy.fireTimer = 1.6;
  enemy.chargeGlow = 0;
  enemy.stunTimer = 0;
  enemy.cloakTimer = 0;
  enemy.cloaked = false;
  enemy.hoverZ = -19.5;
  enemy.maneuverPhase = "vertical_pre_surge";
  enemy.maneuverTimer = 0;
  enemy.maneuverDuration = 0.6;
  enemy.pitchRad = 0;
  enemy.rollRad = 0;
  enemy.yawRad = 0;
  enemy.pullbackDist = 0;
  enemy.evadeShiftX = 0;
  enemy.evadeShiftY = 0;
  enemy.hasEnteredEngagement = false;
  enemy.torpedoPulledBack = false;
  enemy.stunRing.visible = false;
  enemy.rig.bodyPivot.rotation.set(0, 0, 0);
  enemy.rig.clawPivot.rotation.set(0, 0, 0);
  setEnemyOpacity(enemy, 1);
}
function updateSectorBoss(enemy, dt, ctx) {
  const targetDist = Math.min(ctx.engagementDist - 4.5, Math.abs(enemy.hoverZ));
  if (enemy.dist > targetDist) {
    enemy.dist = Math.max(targetDist, enemy.dist - enemy.speed * 1.4 * dt);
  }
  if (enemy.dist <= ctx.engagementDist) {
    enemy.hasEnteredEngagement = true;
  }
  enemy.localX = THREE9.MathUtils.clamp(
    Math.sin(ctx.elapsed * 0.55) * enemy.ampX,
    -ctx.trenchHalfW + 3.8,
    ctx.trenchHalfW - 3.8
  );
  enemy.localY = THREE9.MathUtils.clamp(
    0.25 + Math.cos(ctx.elapsed * 0.72) * enemy.ampY,
    -ctx.trenchHalfH + 2.2,
    ctx.trenchHalfH - 2.2
  );
  if (enemy.rig.plasmaOrbs) {
    const s = 0.9 + Math.sin(ctx.elapsed * 8) * 0.16;
    for (const orb of enemy.rig.plasmaOrbs) {
      orb.rotation.y += dt * 3.2;
      orb.rotation.x += dt * 2.1;
      orb.scale.setScalar(s);
    }
  }
  if (enemy.rig.deckTurrets) {
    const dx = ctx.playerX - enemy.localX;
    const dz = Math.max(8, enemy.dist);
    const yaw = THREE9.MathUtils.clamp(Math.atan2(dx, dz), -0.5, 0.5);
    for (const t of enemy.rig.deckTurrets) {
      t.rotation.y = yaw;
    }
  }
  enemy.rig.eyeCoreMat.emissiveIntensity = 4.4 + Math.sin(ctx.elapsed * 5.5) * 0.8;
  ctx.syncCurveTransform(enemy);
  return "alive";
}

// pools/pool_base.js
var ENEMY_REGISTRY = {
  sentinel: {
    config: SENTINEL_DRONE_CONFIG,
    createRig: createSentinelDroneRig,
    resetState: resetSentinelDroneState,
    update: updateSentinelDrone
  },
  torpedo: {
    config: ENERGY_TORPEDO_CONFIG,
    createRig: createEnergyTorpedoRig,
    resetState: resetEnergyTorpedoState,
    update: updateEnergyTorpedo
  },
  stealth: {
    config: STEALTH_FIGHTER_CONFIG,
    createRig: createStealthFighterRig,
    resetState: resetStealthFighterState,
    update: updateStealthFighter
  },
  interceptor: {
    config: INTERCEPTOR_CONFIG,
    createRig: createInterceptorRig,
    resetState: resetInterceptorState,
    update: updateInterceptor
  },
  rail_striders: {
    config: RAIL_STRIDERS_CONFIG,
    createRig: createRailStridersRig,
    resetState: resetRailStridersState,
    update: updateRailStriders
  },
  aegis_weavers: {
    config: AEGIS_WEAVERS_CONFIG,
    createRig: createAegisWeaversRig,
    resetState: resetAegisWeaversState,
    update: updateAegisWeavers
  },
  splitter_swarms: {
    config: SPLITTER_SWARMS_CONFIG,
    createRig: createSplitterSwarmsRig,
    resetState: resetSplitterSwarmsState,
    update: updateSplitterSwarms
  },
  null_siphons: {
    config: NULL_SIPHONS_CONFIG,
    createRig: createNullSiphonsRig,
    resetState: resetNullSiphonsState,
    update: updateNullSiphons
  },
  sector_boss: {
    config: SECTOR_BOSS_CONFIG,
    createRig: createSectorBossRig,
    resetState: resetSectorBossState,
    update: updateSectorBoss
  }
};
var SCRATCH_SPHERE = new THREE10.Sphere();
var SCRATCH_VEC = new THREE10.Vector3();
function setObjectPoolState(obj, active, poolCategory, sfxOwnerId = null) {
  if (!obj) return;
  if (!obj.userData) obj.userData = {};
  let state = obj.userData.poolState;
  if (!state) {
    state = {
      poolCategory,
      active: false,
      inPool: true,
      physicsEnabled: false,
      movementEnabled: false,
      vfxEnabled: false,
      sfxEnabled: false,
      sfxOwnerId,
      parkY: POOL_PARK_Y
    };
    obj.userData.poolState = state;
  }
  state.poolCategory = poolCategory;
  state.active = active;
  state.inPool = !active;
  state.physicsEnabled = active;
  state.movementEnabled = active;
  state.vfxEnabled = active;
  state.sfxEnabled = active;
  if (sfxOwnerId !== null) {
    state.sfxOwnerId = sfxOwnerId;
  }
  state.parkY = POOL_PARK_Y;
}
function mergeSimpleGeometries(geometries) {
  let totalVerts = 0;
  let totalIndices = 0;
  for (const g of geometries) {
    totalVerts += g.attributes.position.count;
    totalIndices += g.index ? g.index.count : g.attributes.position.count;
  }
  const positions = new Float32Array(totalVerts * 3);
  const indices = new Uint16Array(totalIndices);
  let vertOffset = 0;
  let idxOffset = 0;
  for (const g of geometries) {
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const dst = (vertOffset + i) * 3;
      positions[dst] = pos.getX(i);
      positions[dst + 1] = pos.getY(i);
      positions[dst + 2] = pos.getZ(i);
    }
    if (g.index) {
      const srcIdx = g.index;
      for (let i = 0; i < srcIdx.count; i++) {
        indices[idxOffset++] = srcIdx.getX(i) + vertOffset;
      }
    } else {
      for (let i = 0; i < pos.count; i++) {
        indices[idxOffset++] = vertOffset + i;
      }
    }
    vertOffset += pos.count;
  }
  const merged = new THREE10.BufferGeometry();
  merged.setAttribute("position", new THREE10.BufferAttribute(positions, 3));
  merged.setIndex(new THREE10.BufferAttribute(indices, 1));
  merged.computeBoundingSphere();
  return merged;
}
var CharacterPool = class {
  constructor(sceneRoot, assets, poolConfig, options = {}) {
    this.sceneRoot = sceneRoot;
    this.scene = sceneRoot;
    this.assets = assets;
    this.poolConfig = poolConfig;
    this.sfxController = options.sfxController || null;
    this.disableShadows = poolConfig.deviceType === "mobile" || poolConfig.deviceType === "ar";
    this.freeByKind = {};
    this.totalByKind = {};
    this.all = [];
    this.active = [];
    this.preloaded = false;
    this._allocCounter = 0;
    for (const kind of Object.keys(ENEMY_REGISTRY)) {
      this.freeByKind[kind] = [];
      this.totalByKind[kind] = 0;
    }
  }
  setSfxController(sfxController) {
    this.sfxController = sfxController || null;
    if (this.sfxController) {
      for (let i = 0; i < this.all.length; i++) {
        const enemy = this.all[i];
        this.sfxController.setOwnerSfxEnabled(enemy.sfxOwnerId, Boolean(enemy.active && enemy.sfxEnabled));
      }
    }
  }
  preload() {
    if (this.preloaded) return;
    getSharedGeometries();
    const counts = this.poolConfig.characterCounts || {};
    for (const [kind, count] of Object.entries(counts)) {
      if (!ENEMY_REGISTRY[kind] || count <= 0) continue;
      for (let i = 0; i < count; i++) {
        const entry = this._allocate(kind);
        this.freeByKind[kind].push(entry);
      }
    }
    this.preloaded = true;
  }
  _allocate(kind) {
    const def = ENEMY_REGISTRY[kind];
    const rig = def.createRig(this.assets);
    const mesh = rig.root;
    if (this.disableShadows) {
      mesh.traverse((child) => {
        if (child.isMesh) {
          child.castShadow = false;
          child.receiveShadow = false;
        }
      });
    }
    const slot = this._allocCounter++;
    const sfxOwnerId = `enemy_L${this.poolConfig.levelNumber}_${this.poolConfig.deviceType}_${kind}_${slot}`;
    const enemy = {
      id: 0,
      kind,
      sfxOwnerId,
      mesh,
      rig,
      stunRing: rig.stunRing,
      hp: 0,
      maxHp: 1,
      radius: def.config.radius,
      speed: 0,
      localX: 0,
      localY: POOL_PARK_Y,
      dist: 0,
      baseX: 0,
      baseY: 0,
      phase: 0,
      ampX: 0,
      ampY: 0,
      fireTimer: 0,
      chargeGlow: 0,
      stunTimer: 0,
      cloakTimer: 0,
      cloaked: false,
      hoverZ: -12,
      maneuverPhase: "vertical_pre_surge",
      maneuverTimer: 0,
      maneuverDuration: 0.3,
      pitchRad: 0,
      rollRad: 0,
      yawRad: 0,
      pullbackDist: 4,
      evadeShiftX: 0,
      evadeShiftY: 0,
      hasEnteredEngagement: false,
      torpedoPulledBack: false,
      prevTrailPos: new THREE10.Vector3(0, POOL_PARK_Y, 0),
      flankSide: 1,
      flankTargetDist: 16,
      flankTargetY: 0,
      telegraphActive: false,
      telegraphTimer: 0,
      telegraphDuration: 0.8,
      lockTargetX: 0,
      lockTargetY: 0,
      burstRemaining: 0,
      burstCooldown: 0,
      burstShotIndex: 0,
      spawnGraceTimer: 0,
      active: false,
      inPool: true,
      physicsEnabled: false,
      movementEnabled: false,
      sfxEnabled: false,
      vfxEnabled: false
    };
    this._park(enemy);
    this.sceneRoot.add(mesh);
    this.all.push(enemy);
    this.totalByKind[kind] = (this.totalByKind[kind] || 0) + 1;
    return enemy;
  }
  _park(enemy) {
    enemy.active = false;
    enemy.inPool = true;
    enemy.physicsEnabled = false;
    enemy.movementEnabled = false;
    enemy.sfxEnabled = false;
    enemy.vfxEnabled = false;
    enemy.spawnGraceTimer = 0;
    enemy.hp = 0;
    enemy.stunTimer = 0;
    enemy.cloaked = false;
    enemy.chargeGlow = 0;
    enemy.telegraphActive = false;
    enemy.telegraphTimer = 0;
    enemy.burstRemaining = 0;
    enemy.localX = 0;
    enemy.localY = POOL_PARK_Y;
    enemy.dist = 0;
    enemy.mesh.visible = false;
    enemy.mesh.position.set(0, POOL_PARK_Y, 0);
    enemy.mesh.quaternion.identity();
    enemy.mesh.scale.setScalar(1);
    enemy.rig.bodyPivot.rotation.set(0, 0, 0);
    enemy.rig.clawPivot.rotation.set(0, 0, 0);
    if (enemy.rig.telegraphGroup) {
      enemy.rig.telegraphGroup.visible = false;
    }
    enemy.stunRing.visible = false;
    enemy.prevTrailPos.set(0, POOL_PARK_Y, 0);
    setEnemyOpacity(enemy, 1);
    setObjectPoolState(enemy.mesh, false, "character", enemy.sfxOwnerId);
    if (this.sfxController) {
      this.sfxController.setOwnerSfxEnabled(enemy.sfxOwnerId, false);
    }
  }
  acquire(kind, id, wave, spawnX, spawnY, spawnDist, speedScale = 1) {
    const def = ENEMY_REGISTRY[kind];
    if (!def) {
      throw new Error(`Unknown enemy kind: ${kind}`);
    }
    if (!this.freeByKind[kind]) {
      this.freeByKind[kind] = [];
    }
    let enemy = this.freeByKind[kind].pop();
    if (!enemy) {
      enemy = this._allocate(kind);
    }
    def.resetState(enemy, id, wave, spawnX, spawnY, spawnDist);
    enemy.speed *= speedScale;
    enemy.active = true;
    enemy.inPool = false;
    enemy.physicsEnabled = true;
    enemy.movementEnabled = true;
    enemy.sfxEnabled = true;
    enemy.vfxEnabled = true;
    enemy.spawnGraceTimer = 0.65;
    enemy.mesh.visible = true;
    setObjectPoolState(enemy.mesh, true, "character", enemy.sfxOwnerId);
    if (this.sfxController) {
      this.sfxController.setOwnerSfxEnabled(enemy.sfxOwnerId, true);
    }
    this.active.push(enemy);
    return enemy;
  }
  release(enemy) {
    if (!enemy || enemy.inPool) return;
    const idx = this.active.indexOf(enemy);
    if (idx !== -1) {
      this.active.splice(idx, 1);
    }
    this._park(enemy);
    this.freeByKind[enemy.kind].push(enemy);
  }
  detachForDeflection(enemy) {
    if (!enemy || enemy.inPool) return;
    const idx = this.active.indexOf(enemy);
    if (idx !== -1) {
      this.active.splice(idx, 1);
    }
    enemy.active = false;
    enemy.physicsEnabled = false;
    enemy.movementEnabled = false;
    enemy.sfxEnabled = false;
    enemy.stunRing.visible = false;
    if (this.sfxController) {
      this.sfxController.setOwnerSfxEnabled(enemy.sfxOwnerId, false);
    }
  }
  releaseAll() {
    while (this.active.length > 0) {
      this.release(this.active[this.active.length - 1]);
    }
  }
  isOutOfView(enemy, ctx, frustum = null) {
    if (enemy.dist < -2) return true;
    if (enemy.dist > ctx.wormholeDist + 10) return true;
    if (Math.abs(enemy.localX) > ctx.trenchHalfW + 6 || Math.abs(enemy.localY) > ctx.trenchHalfH + 6) {
      return true;
    }
    if (frustum && enemy.spawnGraceTimer <= 0 && enemy.dist < 10) {
      SCRATCH_SPHERE.center.copy(enemy.mesh.position);
      SCRATCH_SPHERE.radius = Math.max(2.6, enemy.radius * 2.2);
      if (!frustum.intersectsSphere(SCRATCH_SPHERE)) {
        return true;
      }
    }
    return false;
  }
  update(enemy, dt, ctx, frustum = null) {
    if (!enemy.active || enemy.inPool || !enemy.movementEnabled) {
      return "pooled";
    }
    if (enemy.spawnGraceTimer > 0) {
      enemy.spawnGraceTimer = Math.max(0, enemy.spawnGraceTimer - dt);
    }
    if (enemy.stunTimer > 0) {
      enemy.stunTimer -= dt;
      enemy.stunRing.visible = true;
      if (enemy.telegraphActive || enemy.rig.telegraphGroup && enemy.rig.telegraphGroup.visible) {
        enemy.telegraphActive = false;
        enemy.burstRemaining = 0;
        enemy.chargeGlow = 0;
        if (enemy.rig.telegraphGroup) {
          enemy.rig.telegraphGroup.visible = false;
        }
        if (enemy.kind === "interceptor") {
          enemy.maneuverPhase = "flank_sweep";
          enemy.fireTimer = 1.25;
        }
      }
      updateStunLightning(enemy.stunRing, enemy.radius, dt, ctx.elapsed);
      enemy.rig.bodyPivot.rotation.x = enemy.pitchRad + Math.sin(ctx.elapsed * 32 + enemy.phase) * 0.11;
      enemy.rig.bodyPivot.rotation.z = Math.cos(ctx.elapsed * 27 + enemy.phase * 1.7) * 0.09;
      const flicker = Math.sin(ctx.elapsed * 55 + enemy.phase) > 0.2 ? 0.9 : 0.18;
      for (const tm of enemy.rig.thrusterMats) tm.emissiveIntensity = flicker * 0.45;
      for (const rm of enemy.rig.reverseThrusterMats) rm.emissiveIntensity = flicker * 0.25;
      if (enemy.stunTimer <= 0) {
        enemy.stunRing.visible = false;
        enemy.rig.bodyPivot.rotation.z = 0;
      }
      ctx.syncCurveTransform(enemy);
      return this.isOutOfView(enemy, ctx, frustum) ? "out_of_fov" : "alive";
    }
    const def = ENEMY_REGISTRY[enemy.kind];
    const result = def.update(enemy, dt, ctx);
    if (result !== "alive") {
      return result;
    }
    if (this.isOutOfView(enemy, ctx, frustum)) {
      return "out_of_fov";
    }
    return "alive";
  }
  getStats() {
    const byKind = {};
    for (const kind of Object.keys(this.freeByKind)) {
      const total2 = this.totalByKind[kind] || 0;
      if (total2 > 0) {
        const pooled = this.freeByKind[kind].length;
        byKind[kind] = {
          active: total2 - pooled,
          pooled,
          total: total2
        };
      }
    }
    const active = this.active.length;
    const total = this.all.length;
    return {
      active,
      pooled: total - active,
      total,
      sfxActive: active,
      sfxMuted: total - active,
      parkY: POOL_PARK_Y,
      byKind
    };
  }
};
var ProjectilePool = class {
  constructor(sceneRoot, poolConfig, options = {}) {
    this.sceneRoot = sceneRoot;
    this.scene = sceneRoot;
    this.poolConfig = poolConfig;
    this.createEmpDomeMaterial = options.createEmpDomeMaterial || null;
    this.sfxController = options.sfxController || null;
    this.isMobileProfile = poolConfig.deviceType === "mobile" || poolConfig.deviceType === "ar";
    this.preloaded = false;
    this._allocCounter = 0;
    const palette = poolConfig.projectilePalette || {};
    const tipGeo = new THREE10.ConeGeometry(0.09, 0.78, 6);
    tipGeo.rotateX(-Math.PI / 2);
    tipGeo.translate(0, 0, 0.85);
    const coreGeo = new THREE10.CylinderGeometry(0.058, 0.022, 2, 6);
    coreGeo.rotateX(Math.PI / 2);
    coreGeo.translate(0, 0, -0.16);
    this.playerLanceMergedGeo = mergeSimpleGeometries([tipGeo, coreGeo]);
    tipGeo.dispose();
    coreGeo.dispose();
    this.playerLanceWakeGeo = new THREE10.ConeGeometry(0.115, 2.35, 6, 1, true);
    this.playerLanceWakeGeo.rotateX(Math.PI / 2);
    this.playerLanceWakeGeo.translate(0, 0, -0.95);
    this.playerBoltMat = new THREE10.MeshBasicMaterial({
      color: palette.playerBolt ?? 61695,
      fog: false
    });
    this.playerWakeMat = new THREE10.MeshBasicMaterial({
      color: palette.playerBolt ?? 54527,
      transparent: true,
      opacity: 0.44,
      blending: THREE10.AdditiveBlending,
      depthWrite: false,
      side: THREE10.DoubleSide,
      fog: false
    });
    this.parryBoltMat = new THREE10.MeshBasicMaterial({
      color: palette.parryBolt ?? 7405567,
      fog: false
    });
    this.enemyCoreGeo = new THREE10.IcosahedronGeometry(0.26, 0);
    this.enemyCoreMat = this.isMobileProfile ? new THREE10.MeshBasicMaterial({
      color: palette.enemyBolt ?? 16730288,
      fog: false
    }) : new THREE10.MeshStandardMaterial({
      color: 16765173,
      emissive: palette.enemyBolt ?? 16719498,
      emissiveIntensity: 2.4,
      roughness: 0.2,
      metalness: 0.25
    });
    this.enemyWireRingGeo = new THREE10.TorusGeometry(0.42, 0.028, 5, 12);
    this.enemyWireRingMat = new THREE10.MeshBasicMaterial({
      color: 16723632,
      wireframe: true,
      transparent: true,
      opacity: 0.95
    });
    this.enemyWireOuterGeo = new THREE10.TorusGeometry(0.54, 0.022, 5, 10);
    this.enemyWireOuterMat = new THREE10.MeshBasicMaterial({
      color: 16740569,
      wireframe: true,
      transparent: true,
      opacity: 0.82
    });
    this.enemyRingOuterGeo = new THREE10.TorusGeometry(
      0.62,
      0.11,
      this.isMobileProfile ? 7 : 10,
      this.isMobileProfile ? 20 : 28
    );
    this.enemyRingInnerGeo = new THREE10.TorusGeometry(
      0.62,
      0.045,
      6,
      this.isMobileProfile ? 16 : 24
    );
    this.enemyRingOuterMat = this.isMobileProfile ? new THREE10.MeshBasicMaterial({
      color: palette.enemyRingOuter ?? 16719498,
      fog: false
    }) : new THREE10.MeshStandardMaterial({
      color: 3869486,
      emissive: palette.enemyRingOuter ?? 16719498,
      emissiveIntensity: 1.9,
      roughness: 0.22,
      metalness: 0.65
    });
    this.enemyRingInnerMat = new THREE10.MeshBasicMaterial({
      color: palette.enemyRingInner ?? 16759026,
      wireframe: true
    });
    this.timingRingGeo = new THREE10.RingGeometry(0.935, 1, this.isMobileProfile ? 32 : 48);
    this.superBeamCoreGeo = new THREE10.CylinderGeometry(0.055, 0.055, 1, 8);
    this.superBeamCoreGeo.rotateX(Math.PI / 2);
    this.superBeamMidGeo = new THREE10.CylinderGeometry(0.16, 0.16, 1, 10);
    this.superBeamMidGeo.rotateX(Math.PI / 2);
    this.superBeamHaloGeo = new THREE10.CylinderGeometry(0.32, 0.32, 1, 10);
    this.superBeamHaloGeo.rotateX(Math.PI / 2);
    this.particleGeo = new THREE10.BoxGeometry(0.1, 0.1, 0.1);
    this.hexParticleGeo = new THREE10.CylinderGeometry(0.18, 0.18, 0.045, 6);
    this.hexParticleGeo.rotateX(Math.PI / 2);
    this.empDomeGeo = new THREE10.SphereGeometry(
      1,
      this.isMobileProfile ? 20 : 32,
      this.isMobileProfile ? 12 : 18,
      0,
      Math.PI * 2,
      0,
      Math.PI * 0.58
    );
    this.empDomeGeo.rotateX(-Math.PI / 2);
    this.empRimTorusGeo = new THREE10.TorusGeometry(0.98, 0.046, 8, this.isMobileProfile ? 32 : 48);
    this.empTrailTorusGeo = new THREE10.TorusGeometry(0.92, 0.026, 6, this.isMobileProfile ? 24 : 40);
    this.particleMatCache = /* @__PURE__ */ new Map();
    const defaultParticleColors = [
      61695,
      62975,
      8978431,
      16777215,
      2550015,
      16719498,
      16733184,
      16765286,
      16758531
    ];
    for (const hex of defaultParticleColors) {
      this._getSharedParticleMaterial(hex);
    }
    this.freeBolts = {
      playerBolt: [],
      parryBolt: [],
      enemyBolt: [],
      enemyRing: []
    };
    this.allBolts = {
      playerBolt: [],
      parryBolt: [],
      enemyBolt: [],
      enemyRing: []
    };
    this.freeTimingRings = [];
    this.allTimingRings = [];
    this.freeSuperBeams = [];
    this.allSuperBeams = [];
    this.freeParticles = [];
    this.allParticles = [];
    this.freeHexParticles = [];
    this.allHexParticles = [];
    this.freeEmpWaves = [];
    this.allEmpWaves = [];
  }
  setSfxController(sfxController) {
    this.sfxController = sfxController || null;
  }
  _getSharedParticleMaterial(colorHex) {
    let mat = this.particleMatCache.get(colorHex);
    if (!mat) {
      mat = new THREE10.MeshBasicMaterial({ color: colorHex, fog: false });
      this.particleMatCache.set(colorHex, mat);
    }
    return mat;
  }
  preload() {
    if (this.preloaded) return;
    const c = this.poolConfig.projectileCounts || {};
    const counts = {
      playerBolt: c.playerBolt ?? (this.isMobileProfile ? 96 : 128),
      parryBolt: c.parryBolt ?? (this.isMobileProfile ? 32 : 40),
      enemyBolt: c.enemyBolt ?? (this.isMobileProfile ? 64 : 80),
      enemyRing: c.enemyRing ?? (this.isMobileProfile ? 28 : 36),
      parryTimingRing: c.parryTimingRing ?? (this.isMobileProfile ? 36 : 48),
      superCyanBeam: c.superCyanBeam ?? (this.isMobileProfile ? 12 : 16),
      particle: c.particle ?? (this.isMobileProfile ? 220 : 280),
      hexParticle: c.hexParticle ?? (this.isMobileProfile ? 72 : 96),
      empWave: c.empWave ?? 6
    };
    for (let i = 0; i < counts.playerBolt; i++) this.freeBolts.playerBolt.push(this._allocateBolt("playerBolt"));
    for (let i = 0; i < counts.parryBolt; i++) this.freeBolts.parryBolt.push(this._allocateBolt("parryBolt"));
    for (let i = 0; i < counts.enemyBolt; i++) this.freeBolts.enemyBolt.push(this._allocateBolt("enemyBolt"));
    for (let i = 0; i < counts.enemyRing; i++) this.freeBolts.enemyRing.push(this._allocateBolt("enemyRing"));
    for (let i = 0; i < counts.parryTimingRing; i++) this.freeTimingRings.push(this._allocateTimingRing());
    for (let i = 0; i < counts.superCyanBeam; i++) this.freeSuperBeams.push(this._allocateSuperBeam());
    for (let i = 0; i < counts.particle; i++) this.freeParticles.push(this._allocateParticle());
    for (let i = 0; i < counts.hexParticle; i++) this.freeHexParticles.push(this._allocateHexParticle());
    for (let i = 0; i < counts.empWave; i++) this.freeEmpWaves.push(this._allocateEmpWave());
    this.preloaded = true;
  }
  _nextSfxOwnerId(kind) {
    return `proj_L${this.poolConfig.levelNumber}_${this.poolConfig.deviceType}_${kind}_${this._allocCounter++}`;
  }
  _parkObj(obj) {
    obj.visible = false;
    obj.position.set(0, POOL_PARK_Y, 0);
    obj.quaternion.identity();
    obj.scale.set(1, 1, 1);
    const ud = obj.userData;
    if (ud) {
      if (ud.wakeMesh) ud.wakeMesh.visible = false;
      if (ud.coreMesh) {
        ud.coreMesh.scale.setScalar(1);
        ud.coreMesh.rotation.set(0, 0, 0);
      }
      if (ud.wireRings) {
        for (let i = 0; i < ud.wireRings.length; i++) {
          ud.wireRings[i].visible = false;
          ud.wireRings[i].rotation.set(0, 0, 0);
        }
      }
      if (ud.waveLight) {
        ud.waveLight.intensity = 0;
        ud.waveLight.visible = false;
      }
      if (ud.domeMat && ud.domeMat.uniforms) {
        ud.domeMat.uniforms.uOpacity.value = 0;
      }
      if (ud.materials) {
        for (let i = 0; i < ud.materials.length; i++) {
          ud.materials[i].opacity = 0;
        }
      }
    }
    const ownerId = ud?.poolState?.sfxOwnerId || null;
    setObjectPoolState(obj, false, "projectile", ownerId);
    if (ownerId && this.sfxController) {
      this.sfxController.setOwnerSfxEnabled(ownerId, false);
    }
  }
  _activateObj(obj) {
    obj.visible = true;
    const ud = obj.userData;
    if (ud) {
      if (ud.wakeMesh) ud.wakeMesh.visible = true;
      if (ud.wireRings) {
        for (let i = 0; i < ud.wireRings.length; i++) {
          ud.wireRings[i].visible = true;
        }
        if (ud.wireRings.length >= 2) {
          ud.wireRings[1].rotation.set(Math.PI * 0.5, Math.PI * 0.25, 0);
        }
      }
      if (ud.waveLight) {
        ud.waveLight.visible = !this.isMobileProfile;
      }
    }
    const ownerId = ud?.poolState?.sfxOwnerId || null;
    setObjectPoolState(obj, true, "projectile", ownerId);
    if (ownerId && this.sfxController) {
      this.sfxController.setOwnerSfxEnabled(ownerId, true);
    }
  }
  _allocateBolt(kind) {
    let obj;
    if (kind === "enemyRing") {
      const group = new THREE10.Group();
      const outer = new THREE10.Mesh(this.enemyRingOuterGeo, this.enemyRingOuterMat);
      const inner = new THREE10.Mesh(this.enemyRingInnerGeo, this.enemyRingInnerMat);
      const wire = new THREE10.Mesh(this.enemyWireOuterGeo, this.enemyWireOuterMat);
      wire.scale.setScalar(1.35);
      group.add(outer, inner, wire);
      group.userData.wireRings = [inner, wire];
      obj = group;
    } else if (kind === "enemyBolt") {
      const group = new THREE10.Group();
      const core = new THREE10.Mesh(this.enemyCoreGeo, this.enemyCoreMat);
      const ringA = new THREE10.Mesh(this.enemyWireRingGeo, this.enemyWireRingMat);
      const ringB = new THREE10.Mesh(this.enemyWireOuterGeo, this.enemyWireOuterMat);
      ringB.rotation.x = Math.PI * 0.5;
      ringB.rotation.y = Math.PI * 0.25;
      group.add(core, ringA, ringB);
      group.userData.coreMesh = core;
      group.userData.wireRings = [ringA, ringB];
      obj = group;
    } else if (this.isMobileProfile) {
      const mat = kind === "parryBolt" ? this.parryBoltMat : this.playerBoltMat;
      obj = new THREE10.Mesh(this.playerLanceMergedGeo, mat);
    } else {
      const group = new THREE10.Group();
      const mat = kind === "parryBolt" ? this.parryBoltMat : this.playerBoltMat;
      const lance = new THREE10.Mesh(this.playerLanceMergedGeo, mat);
      const wake = new THREE10.Mesh(this.playerLanceWakeGeo, this.playerWakeMat);
      group.add(lance, wake);
      group.userData.wakeMesh = wake;
      obj = group;
    }
    const ownerId = this._nextSfxOwnerId(kind);
    setObjectPoolState(obj, false, "projectile", ownerId);
    this._parkObj(obj);
    this.sceneRoot.add(obj);
    this.allBolts[kind].push(obj);
    return obj;
  }
  acquireBoltMesh(kind) {
    let mesh = this.freeBolts[kind].pop();
    if (!mesh) mesh = this._allocateBolt(kind);
    mesh.scale.setScalar(1);
    mesh.rotation.set(0, 0, 0);
    this._activateObj(mesh);
    return mesh;
  }
  releaseBoltMesh(kind, mesh) {
    if (!mesh) return;
    if (mesh.userData?.poolState?.inPool) return;
    this._parkObj(mesh);
    if (this.freeBolts[kind]) {
      this.freeBolts[kind].push(mesh);
    }
  }
  _allocateTimingRing() {
    const mat = new THREE10.MeshBasicMaterial({
      color: 16777215,
      side: THREE10.DoubleSide,
      transparent: true,
      opacity: 0.96,
      depthWrite: false
    });
    const mesh = new THREE10.Mesh(this.timingRingGeo, mat);
    mesh.renderOrder = 22;
    const ownerId = this._nextSfxOwnerId("timingRing");
    setObjectPoolState(mesh, false, "projectile", ownerId);
    this._parkObj(mesh);
    this.sceneRoot.add(mesh);
    this.allTimingRings.push(mesh);
    return mesh;
  }
  acquireTimingRingMesh() {
    let mesh = this.freeTimingRings.pop();
    if (!mesh) mesh = this._allocateTimingRing();
    mesh.scale.setScalar(2.4);
    mesh.material.color.setHex(16777215);
    mesh.material.opacity = 0.92;
    this._activateObj(mesh);
    return mesh;
  }
  releaseTimingRingMesh(mesh) {
    if (!mesh) return;
    if (mesh.userData?.poolState?.inPool) return;
    this._parkObj(mesh);
    this.freeTimingRings.push(mesh);
  }
  _allocateSuperBeam() {
    const group = new THREE10.Group();
    const coreMat = new THREE10.MeshBasicMaterial({
      color: 15794175,
      transparent: true,
      opacity: 1,
      blending: THREE10.AdditiveBlending,
      depthWrite: false
    });
    const midMat = new THREE10.MeshBasicMaterial({
      color: 62975,
      transparent: true,
      opacity: 0.88,
      blending: THREE10.AdditiveBlending,
      depthWrite: false
    });
    const haloMat = new THREE10.MeshBasicMaterial({
      color: 47359,
      transparent: true,
      opacity: 0.42,
      blending: THREE10.AdditiveBlending,
      depthWrite: false
    });
    group.add(new THREE10.Mesh(this.superBeamHaloGeo, haloMat));
    group.add(new THREE10.Mesh(this.superBeamMidGeo, midMat));
    group.add(new THREE10.Mesh(this.superBeamCoreGeo, coreMat));
    group.userData.materials = [coreMat, midMat, haloMat];
    group.renderOrder = 18;
    const ownerId = this._nextSfxOwnerId("superBeam");
    setObjectPoolState(group, false, "projectile", ownerId);
    this._parkObj(group);
    this.sceneRoot.add(group);
    this.allSuperBeams.push(group);
    return group;
  }
  acquireSuperBeamMesh() {
    let group = this.freeSuperBeams.pop();
    if (!group) group = this._allocateSuperBeam();
    group.scale.set(1, 1, 1);
    const mats = group.userData.materials;
    if (mats) {
      mats[0].opacity = 1;
      mats[1].opacity = 0.88;
      mats[2].opacity = 0.42;
    }
    this._activateObj(group);
    return group;
  }
  releaseSuperBeamMesh(group) {
    if (!group) return;
    if (group.userData?.poolState?.inPool) return;
    this._parkObj(group);
    this.freeSuperBeams.push(group);
  }
  _allocateParticle() {
    const mesh = new THREE10.Mesh(this.particleGeo, this._getSharedParticleMaterial(61695));
    const ownerId = this._nextSfxOwnerId("particle");
    setObjectPoolState(mesh, false, "projectile", ownerId);
    this._parkObj(mesh);
    this.sceneRoot.add(mesh);
    this.allParticles.push(mesh);
    return mesh;
  }
  acquireParticleMesh(colorHex) {
    let mesh = this.freeParticles.pop();
    if (!mesh) mesh = this._allocateParticle();
    mesh.material = this._getSharedParticleMaterial(colorHex);
    mesh.scale.setScalar(1);
    mesh.rotation.set(0, 0, 0);
    this._activateObj(mesh);
    return mesh;
  }
  releaseParticleMesh(mesh) {
    if (!mesh) return;
    if (mesh.userData?.poolState?.inPool) return;
    this._parkObj(mesh);
    this.freeParticles.push(mesh);
  }
  _allocateHexParticle() {
    const mat = new THREE10.MeshBasicMaterial({
      color: 62975,
      transparent: true,
      opacity: 0.95,
      blending: THREE10.AdditiveBlending,
      depthWrite: false
    });
    const mesh = new THREE10.Mesh(this.hexParticleGeo, mat);
    const ownerId = this._nextSfxOwnerId("hexParticle");
    setObjectPoolState(mesh, false, "projectile", ownerId);
    this._parkObj(mesh);
    this.sceneRoot.add(mesh);
    this.allHexParticles.push(mesh);
    return mesh;
  }
  acquireHexParticleMesh(colorHex = 62975) {
    let mesh = this.freeHexParticles.pop();
    if (!mesh) mesh = this._allocateHexParticle();
    mesh.material.color.setHex(colorHex);
    mesh.material.opacity = 0.95;
    mesh.scale.setScalar(1);
    mesh.rotation.set(0, 0, 0);
    this._activateObj(mesh);
    return mesh;
  }
  releaseHexParticleMesh(mesh) {
    if (!mesh) return;
    if (mesh.userData?.poolState?.inPool) return;
    this._parkObj(mesh);
    this.freeHexParticles.push(mesh);
  }
  _allocateEmpWave() {
    const group = new THREE10.Group();
    const domeMat = this.createEmpDomeMaterial ? this.createEmpDomeMaterial() : new THREE10.MeshBasicMaterial({
      color: 61695,
      transparent: true,
      opacity: 0.72,
      blending: THREE10.AdditiveBlending,
      side: THREE10.DoubleSide,
      depthWrite: false
    });
    const domeMesh = new THREE10.Mesh(this.empDomeGeo, domeMat);
    domeMesh.renderOrder = 24;
    group.add(domeMesh);
    const rimMat = new THREE10.MeshBasicMaterial({
      color: 12124159,
      transparent: true,
      opacity: 0.95,
      blending: THREE10.AdditiveBlending,
      depthWrite: false
    });
    const rimTorus = new THREE10.Mesh(this.empRimTorusGeo, rimMat);
    rimTorus.position.z = 0.22;
    rimTorus.renderOrder = 25;
    group.add(rimTorus);
    const trailMat = new THREE10.MeshBasicMaterial({
      color: 61695,
      transparent: true,
      opacity: 0.7,
      blending: THREE10.AdditiveBlending,
      depthWrite: false
    });
    const trailTorus = new THREE10.Mesh(this.empTrailTorusGeo, trailMat);
    trailTorus.position.z = 0.62;
    trailTorus.renderOrder = 24;
    group.add(trailTorus);
    const waveLight = this.isMobileProfile ? null : new THREE10.PointLight(62975, 0, 56, 1.25);
    if (waveLight) {
      waveLight.position.set(0, 0, -0.3);
      group.add(waveLight);
    }
    const ownerId = this._nextSfxOwnerId("empWave");
    group.userData = {
      domeMesh,
      domeMat,
      rimTorus,
      rimMat,
      trailTorus,
      trailMat,
      waveLight
    };
    setObjectPoolState(group, false, "projectile", ownerId);
    this._parkObj(group);
    this.sceneRoot.add(group);
    this.allEmpWaves.push(group);
    return group;
  }
  acquireEmpWaveMesh() {
    let group = this.freeEmpWaves.pop();
    if (!group) group = this._allocateEmpWave();
    group.scale.set(1, 1, 1);
    const ud = group.userData;
    if (ud) {
      if (ud.domeMat && ud.domeMat.uniforms) {
        ud.domeMat.uniforms.uProgress.value = 0;
        ud.domeMat.uniforms.uOpacity.value = 1;
      }
      if (ud.rimMat) ud.rimMat.opacity = 0.95;
      if (ud.trailMat) ud.trailMat.opacity = 0.7;
      if (ud.waveLight) ud.waveLight.intensity = 95;
    }
    this._activateObj(group);
    return group;
  }
  releaseEmpWaveMesh(group) {
    if (!group) return;
    if (group.userData?.poolState?.inPool) return;
    this._parkObj(group);
    this.freeEmpWaves.push(group);
  }
  isOutOfView(pos, bounds, frustum = null, radius = 2) {
    const wormholeDist = bounds?.wormholeDist ?? 152;
    const halfW = bounds?.trenchHalfW ?? 8.2;
    const halfH = bounds?.trenchHalfH ?? 5.4;
    if (pos.z > 2.5 || pos.z < -(wormholeDist + 14)) return true;
    if (Math.abs(pos.x) > halfW + 8 || Math.abs(pos.y) > halfH + 8) return true;
    if (frustum && pos.z < -6) {
      SCRATCH_SPHERE.center.copy(pos);
      SCRATCH_SPHERE.radius = Math.max(2.5, radius);
      if (!frustum.intersectsSphere(SCRATCH_SPHERE)) {
        return true;
      }
    }
    return false;
  }
  getStats() {
    const bolts = {};
    let boltActive = 0;
    let boltTotal = 0;
    for (const kind of Object.keys(this.allBolts)) {
      const total2 = this.allBolts[kind].length;
      const pooled = this.freeBolts[kind].length;
      const active2 = total2 - pooled;
      bolts[kind] = { active: active2, pooled, total: total2 };
      boltActive += active2;
      boltTotal += total2;
    }
    const timingRings = {
      active: this.allTimingRings.length - this.freeTimingRings.length,
      pooled: this.freeTimingRings.length,
      total: this.allTimingRings.length
    };
    const superBeams = {
      active: this.allSuperBeams.length - this.freeSuperBeams.length,
      pooled: this.freeSuperBeams.length,
      total: this.allSuperBeams.length
    };
    const particles = {
      active: this.allParticles.length - this.freeParticles.length,
      pooled: this.freeParticles.length,
      total: this.allParticles.length
    };
    const hexParticles = {
      active: this.allHexParticles.length - this.freeHexParticles.length,
      pooled: this.freeHexParticles.length,
      total: this.allHexParticles.length
    };
    const empWaves = {
      active: this.allEmpWaves.length - this.freeEmpWaves.length,
      pooled: this.freeEmpWaves.length,
      total: this.allEmpWaves.length
    };
    const total = boltTotal + timingRings.total + superBeams.total + particles.total + hexParticles.total + empWaves.total;
    const active = boltActive + timingRings.active + superBeams.active + particles.active + hexParticles.active + empWaves.active;
    return {
      active,
      pooled: total - active,
      total,
      vfxActive: active,
      vfxDisabled: total - active,
      sfxActive: active,
      sfxMuted: total - active,
      parkY: POOL_PARK_Y,
      bolts,
      timingRings,
      superBeams,
      particles,
      hexParticles,
      empWaves
    };
  }
};
var EnvironmentPool = class {
  constructor(poolConfig, options = {}) {
    this.poolConfig = poolConfig;
    this.sfxController = options.sfxController || null;
    this._allocCounter = 0;
    this.freeTrenchSegments = /* @__PURE__ */ new Map();
    this.allTrenchSegments = [];
    this.activeTrenchSegments = /* @__PURE__ */ new Set();
    this.freeLaserArrays = /* @__PURE__ */ new Map();
    this.allLaserArrays = [];
    this.activeLaserArrays = /* @__PURE__ */ new Set();
    this.freeEnvironmentProps = /* @__PURE__ */ new Map();
    this.allEnvironmentProps = [];
    this.activeEnvironmentProps = /* @__PURE__ */ new Set();
  }
  setSfxController(sfxController) {
    this.sfxController = sfxController || null;
    if (!this.sfxController) return;
    const syncList = (items) => {
      for (let i = 0; i < items.length; i++) {
        const it = items[i];
        if (it.sfxOwnerId) {
          this.sfxController.setOwnerSfxEnabled(it.sfxOwnerId, Boolean(it.active && it.sfxEnabled));
        }
      }
    };
    syncList(this.allTrenchSegments);
    syncList(this.allLaserArrays);
    syncList(this.allEnvironmentProps);
  }
  _ensureOwnerId(item, prefix) {
    if (!item.sfxOwnerId) {
      item.sfxOwnerId = `env_L${this.poolConfig.levelNumber}_${this.poolConfig.deviceType}_${prefix}_${this._allocCounter++}`;
    }
    return item.sfxOwnerId;
  }
  _parkEnvironmentItem(item, prefix = "env") {
    const ownerId = this._ensureOwnerId(item, prefix);
    item.active = false;
    item.inPool = true;
    item.physicsEnabled = false;
    item.movementEnabled = false;
    item.vfxEnabled = false;
    item.sfxEnabled = false;
    const obj = item.group || item.object3d || null;
    if (obj) {
      obj.visible = false;
      obj.position.set(0, POOL_PARK_Y, 0);
      obj.quaternion.identity();
      setObjectPoolState(obj, false, "environment", ownerId);
    }
    if (typeof item.onPark === "function") {
      item.onPark(item);
    }
    if (this.sfxController) {
      this.sfxController.setOwnerSfxEnabled(ownerId, false);
    }
  }
  _activateEnvironmentItem(item, prefix = "env") {
    const ownerId = this._ensureOwnerId(item, prefix);
    item.active = true;
    item.inPool = false;
    item.physicsEnabled = true;
    item.movementEnabled = true;
    item.vfxEnabled = true;
    item.sfxEnabled = true;
    const obj = item.group || item.object3d || null;
    if (obj) {
      obj.visible = true;
      setObjectPoolState(obj, true, "environment", ownerId);
    }
    if (this.sfxController) {
      this.sfxController.setOwnerSfxEnabled(ownerId, true);
    }
    if (typeof item.onActivate === "function") {
      item.onActivate(item);
    }
  }
  isPositionInFov(worldPos, radius, frustum = null, maxDist = 240) {
    if (!worldPos) return false;
    if (worldPos.z > radius + 12 || worldPos.z < -(maxDist + radius)) return false;
    if (frustum) {
      SCRATCH_SPHERE.center.copy(worldPos);
      SCRATCH_SPHERE.radius = Math.max(2, radius);
      return frustum.intersectsSphere(SCRATCH_SPHERE);
    }
    return true;
  }
  registerTrenchSegment(type, seg) {
    if (!this.freeTrenchSegments.has(type)) {
      this.freeTrenchSegments.set(type, []);
    }
    this._parkEnvironmentItem(seg, `seg_${type}`);
    this.allTrenchSegments.push(seg);
    this.freeTrenchSegments.get(type).push(seg);
  }
  hasFreeTrenchSegment(type) {
    const list = this.freeTrenchSegments.get(type);
    return Boolean(list && list.length > 0);
  }
  acquireTrenchSegment(type) {
    const list = this.freeTrenchSegments.get(type);
    if (!list || list.length === 0) return null;
    const seg = list.pop();
    this._activateEnvironmentItem(seg, `seg_${type}`);
    this.activeTrenchSegments.add(seg);
    return seg;
  }
  releaseTrenchSegment(seg) {
    if (!seg || seg.inPool) return;
    this.activeTrenchSegments.delete(seg);
    this._parkEnvironmentItem(seg, `seg_${seg.type || "trench"}`);
    if (!this.freeTrenchSegments.has(seg.type)) {
      this.freeTrenchSegments.set(seg.type, []);
    }
    this.freeTrenchSegments.get(seg.type).push(seg);
  }
  registerLaserArray(pattern, arr) {
    if (!this.freeLaserArrays.has(pattern)) {
      this.freeLaserArrays.set(pattern, []);
    }
    this._parkEnvironmentItem(arr, `laser_${pattern}`);
    this.allLaserArrays.push(arr);
    this.freeLaserArrays.get(pattern).push(arr);
  }
  acquireLaserArray(pattern) {
    const list = this.freeLaserArrays.get(pattern);
    if (!list || list.length === 0) return null;
    const arr = list.pop();
    this._activateEnvironmentItem(arr, `laser_${pattern}`);
    this.activeLaserArrays.add(arr);
    return arr;
  }
  releaseLaserArray(arr) {
    if (!arr || arr.inPool) return;
    this.activeLaserArrays.delete(arr);
    this._parkEnvironmentItem(arr, `laser_${arr.pattern || "gate"}`);
    if (!this.freeLaserArrays.has(arr.pattern)) {
      this.freeLaserArrays.set(arr.pattern, []);
    }
    this.freeLaserArrays.get(arr.pattern).push(arr);
  }
  registerEnvironmentProp(kind, prop) {
    if (!this.freeEnvironmentProps.has(kind)) {
      this.freeEnvironmentProps.set(kind, []);
    }
    prop.propKind = kind;
    this._parkEnvironmentItem(prop, `prop_${kind}`);
    this.allEnvironmentProps.push(prop);
    this.freeEnvironmentProps.get(kind).push(prop);
  }
  acquireEnvironmentProp(kind) {
    const list = this.freeEnvironmentProps.get(kind);
    if (!list || list.length === 0) return null;
    const prop = list.pop();
    this._activateEnvironmentItem(prop, `prop_${kind}`);
    this.activeEnvironmentProps.add(prop);
    return prop;
  }
  releaseEnvironmentProp(prop) {
    if (!prop || prop.inPool) return;
    const kind = prop.propKind || "generic";
    this.activeEnvironmentProps.delete(prop);
    this._parkEnvironmentItem(prop, `prop_${kind}`);
    if (!this.freeEnvironmentProps.has(kind)) {
      this.freeEnvironmentProps.set(kind, []);
    }
    this.freeEnvironmentProps.get(kind).push(prop);
  }
  /**
   * Cycles registered scene/environment props into or out of the pool based on
   * whether their world anchor enters or exits the player's camera Field of View.
   */
  syncPropVisibilityWithFov(prop, worldPos, radius, frustum, maxDist = 250) {
    if (!prop) return false;
    const inFov = this.isPositionInFov(worldPos, radius, frustum, maxDist);
    if (inFov && prop.inPool) {
      const list = this.freeEnvironmentProps.get(prop.propKind || "generic");
      if (list) {
        const idx = list.indexOf(prop);
        if (idx !== -1) list.splice(idx, 1);
      }
      this._activateEnvironmentItem(prop, `prop_${prop.propKind || "generic"}`);
      this.activeEnvironmentProps.add(prop);
      return true;
    } else if (!inFov && !prop.inPool) {
      this.releaseEnvironmentProp(prop);
      return false;
    }
    return inFov;
  }
  /**
   * Synchronizes an instanced environment asset (e.g., megastructure tower) with the player's FOV,
   * toggling its active/inPool/sfxEnabled/movementEnabled flags cleanly.
   */
  syncInstancedEnvState(entry, x, y, z, radius, frustum, maxDist = 255) {
    SCRATCH_VEC.set(x, y, z);
    const inFov = this.isPositionInFov(SCRATCH_VEC, radius, frustum, maxDist);
    if (inFov && entry.inPool) {
      entry.active = true;
      entry.inPool = false;
      entry.movementEnabled = true;
      entry.sfxEnabled = true;
      if (entry.sfxOwnerId && this.sfxController) {
        this.sfxController.setOwnerSfxEnabled(entry.sfxOwnerId, true);
      }
    } else if (!inFov && !entry.inPool) {
      entry.active = false;
      entry.inPool = true;
      entry.movementEnabled = false;
      entry.sfxEnabled = false;
      if (entry.sfxOwnerId && this.sfxController) {
        this.sfxController.setOwnerSfxEnabled(entry.sfxOwnerId, false);
      }
    }
    return inFov;
  }
  releaseAll() {
    for (const seg of [...this.activeTrenchSegments]) {
      this.releaseTrenchSegment(seg);
    }
    for (const arr of [...this.activeLaserArrays]) {
      this.releaseLaserArray(arr);
    }
    for (const prop of [...this.activeEnvironmentProps]) {
      this.releaseEnvironmentProp(prop);
    }
  }
  getStats() {
    const segTotal = this.allTrenchSegments.length;
    const segActive = this.activeTrenchSegments.size;
    const arrTotal = this.allLaserArrays.length;
    const arrActive = this.activeLaserArrays.size;
    const propTotal = this.allEnvironmentProps.length;
    const propActive = this.activeEnvironmentProps.size;
    const total = segTotal + arrTotal + propTotal;
    const active = segActive + arrActive + propActive;
    return {
      active,
      pooled: total - active,
      total,
      sfxActive: active,
      sfxMuted: total - active,
      parkY: POOL_PARK_Y,
      trenchSegments: {
        active: segActive,
        pooled: segTotal - segActive,
        total: segTotal
      },
      laserArrays: {
        active: arrActive,
        pooled: arrTotal - arrActive,
        total: arrTotal
      },
      environmentProps: {
        active: propActive,
        pooled: propTotal - propActive,
        total: propTotal
      }
    };
  }
};
var LevelPoolManager = class {
  constructor(scene, assets, poolConfig, options = {}) {
    this.scene = scene;
    this.assets = assets;
    this.poolConfig = poolConfig;
    this.levelNumber = poolConfig.levelNumber;
    this.levelName = poolConfig.levelName;
    this.deviceType = poolConfig.deviceType;
    this.poolFile = poolConfig.poolFile;
    this.imagesDir = poolConfig.imagesDir;
    this.enemySpeedScale = poolConfig.enemySpeedScale ?? 1;
    this.preloaded = false;
    this.sfxController = options.sfxController || null;
    this.levelRoot = new THREE10.Group();
    this.levelRoot.name = `PoolRoot_L${this.levelNumber}_${this.deviceType}`;
    this.characterRoot = new THREE10.Group();
    this.characterRoot.name = `CharacterPoolRoot_L${this.levelNumber}_${this.deviceType}`;
    this.projectileRoot = new THREE10.Group();
    this.projectileRoot.name = `ProjectilePoolRoot_L${this.levelNumber}_${this.deviceType}`;
    this.environmentRoot = new THREE10.Group();
    this.environmentRoot.name = `EnvironmentPoolRoot_L${this.levelNumber}_${this.deviceType}`;
    this.levelRoot.add(this.characterRoot, this.projectileRoot, this.environmentRoot);
    this.scene.add(this.levelRoot);
    this.characters = new CharacterPool(this.characterRoot, assets, poolConfig, {
      sfxController: this.sfxController
    });
    this.projectiles = new ProjectilePool(this.projectileRoot, poolConfig, {
      ...options,
      sfxController: this.sfxController
    });
    this.environment = new EnvironmentPool(poolConfig, {
      sfxController: this.sfxController
    });
  }
  get activeEnemies() {
    return this.characters.active;
  }
  setSfxController(sfxController) {
    this.sfxController = sfxController || null;
    this.characters.setSfxController(this.sfxController);
    this.projectiles.setSfxController(this.sfxController);
    this.environment.setSfxController(this.sfxController);
  }
  setLevelActive(isActive) {
    this.levelRoot.visible = Boolean(isActive);
    if (!isActive) {
      this.releaseAll();
    }
  }
  preload() {
    if (this.preloaded) return;
    this.characters.preload();
    this.projectiles.preload();
    this.preloaded = true;
  }
  // Character pool delegation
  acquireEnemy(kind, id, wave, spawnX, spawnY, spawnDist) {
    return this.characters.acquire(
      kind,
      id,
      wave,
      spawnX,
      spawnY,
      spawnDist,
      this.enemySpeedScale
    );
  }
  releaseEnemy(enemy) {
    this.characters.release(enemy);
  }
  detachEnemyForDeflection(enemy) {
    this.characters.detachForDeflection(enemy);
  }
  updateEnemy(enemy, dt, ctx, frustum = null) {
    return this.characters.update(enemy, dt, ctx, frustum);
  }
  releaseAllEnemies() {
    this.characters.releaseAll();
  }
  getEnemyBasePoints(kind) {
    const def = ENEMY_REGISTRY[kind];
    return def ? def.config.basePoints : 120;
  }
  // Projectile pool delegation
  acquireBoltMesh(kind) {
    return this.projectiles.acquireBoltMesh(kind);
  }
  releaseBoltMesh(kind, mesh) {
    this.projectiles.releaseBoltMesh(kind, mesh);
  }
  acquireTimingRingMesh() {
    return this.projectiles.acquireTimingRingMesh();
  }
  releaseTimingRingMesh(mesh) {
    this.projectiles.releaseTimingRingMesh(mesh);
  }
  acquireSuperBeamMesh() {
    return this.projectiles.acquireSuperBeamMesh();
  }
  releaseSuperBeamMesh(group) {
    this.projectiles.releaseSuperBeamMesh(group);
  }
  acquireParticleMesh(colorHex) {
    return this.projectiles.acquireParticleMesh(colorHex);
  }
  releaseParticleMesh(mesh) {
    this.projectiles.releaseParticleMesh(mesh);
  }
  acquireHexParticleMesh(colorHex) {
    return this.projectiles.acquireHexParticleMesh(colorHex);
  }
  releaseHexParticleMesh(mesh) {
    this.projectiles.releaseHexParticleMesh(mesh);
  }
  acquireEmpWaveMesh() {
    return this.projectiles.acquireEmpWaveMesh();
  }
  releaseEmpWaveMesh(group) {
    this.projectiles.releaseEmpWaveMesh(group);
  }
  isProjectileOutOfView(pos, bounds, frustum = null, radius = 2) {
    return this.projectiles.isOutOfView(pos, bounds, frustum, radius);
  }
  // Release everything in this level's pools (characters + environment)
  releaseAll() {
    this.characters.releaseAll();
    this.environment.releaseAll();
  }
  getStats() {
    const characters = this.characters.getStats();
    const projectiles = this.projectiles.getStats();
    const environment = this.environment.getStats();
    return {
      preloaded: this.preloaded,
      parkY: POOL_PARK_Y,
      levelNumber: this.levelNumber,
      levelName: this.levelName,
      deviceType: this.deviceType,
      poolFile: this.poolFile,
      imagesDir: this.imagesDir,
      separatePools: true,
      characters,
      projectiles,
      environment,
      // Backward-compatible aliases
      enemies: {
        active: characters.active,
        pooled: characters.pooled,
        total: characters.total,
        sfxActive: characters.sfxActive,
        sfxMuted: characters.sfxMuted,
        byKind: characters.byKind
      },
      particles: projectiles.particles,
      hexParticles: projectiles.hexParticles
    };
  }
};

// pools/pool_level1_desktop.js
var pool_level1_desktop_exports = {};
__export(pool_level1_desktop_exports, {
  POOL_CONFIG: () => POOL_CONFIG,
  POOL_PARK_Y: () => POOL_PARK_Y,
  createLevelPool: () => createLevelPool,
  default: () => pool_level1_desktop_default,
  setEnemyOpacity: () => setEnemyOpacity
});
var POOL_CONFIG = {
  "levelNumber": 1,
  "levelName": "level1",
  "deviceType": "desktop",
  "poolFile": "pools/pool_level1_desktop.js",
  "imagesDir": "images_level1_desktop",
  "separatePools": true,
  "fovCullingEnabled": true,
  "sfxCycleOnPool": true,
  "vfxCycleOnPool": true,
  "enemySpeedScale": 1,
  "characterCounts": {
    "sentinel": 12,
    "torpedo": 10,
    "stealth": 8,
    "interceptor": 6,
    "sector_boss": 2
  },
  "projectileCounts": {
    "playerBolt": 128,
    "parryBolt": 40,
    "enemyBolt": 80,
    "enemyRing": 36,
    "parryTimingRing": 48,
    "superCyanBeam": 16,
    "particle": 280,
    "hexParticle": 96,
    "empWave": 6
  },
  "environmentCounts": {
    "activeSegmentCount": 9,
    "segmentPoolPerType": 3,
    "laserArrayPoolPerPattern": 2,
    "environmentProps": 6
  },
  "projectilePalette": {
    "playerBolt": 61695,
    "parryBolt": 62975,
    "enemyBolt": 16719615,
    "enemyRingOuter": 16719615,
    "enemyRingInner": 16765183
  }
};
function createLevelPool(scene, assets, options = {}) {
  return new LevelPoolManager(scene, assets, POOL_CONFIG, options);
}
var pool_level1_desktop_default = createLevelPool;

// src/laserArrays.ts
import * as THREE16 from "three";

// src/shaders.ts
import * as THREE11 from "three";
function createWormholeMaterial() {
  return new THREE11.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE11.DoubleSide,
    blending: THREE11.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uSurge: { value: 0 }
    },
    vertexShader: (
      /* glsl */
      `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `
    ),
    fragmentShader: (
      /* glsl */
      `
      uniform float uTime;
      uniform float uSurge;
      varying vec2 vUv;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      void main() {
        vec2 p = (vUv - 0.5) * 2.0;
        float r = length(p);
        float angle = atan(p.y, p.x);

        float twist = angle + 4.2 / (r + 0.28) - uTime * (2.6 + uSurge * 2.4);
        float n1 = noise(vec2(cos(twist) * 3.0 + r * 5.0 - uTime * 1.4, sin(twist) * 3.0 + r * 4.0));
        float n2 = noise(vec2(r * 9.0 - uTime * 3.2, twist * 2.0));

        float ring = exp(-pow((r - 0.48) * 4.2, 2.0));
        float coreMask = smoothstep(0.14, 0.36, r);
        float outerMask = 1.0 - smoothstep(0.62, 0.98, r);

        float spiral = pow(0.5 + 0.5 * sin(twist * 3.0 + n1 * 3.5), 2.2);
        vec3 colCyan = vec3(0.0, 0.95, 1.0);
        vec3 colPink = vec3(1.0, 0.1, 0.58);
        vec3 colViolet = vec3(0.55, 0.16, 1.0);

        vec3 color = mix(colViolet, colPink, spiral);
        color = mix(color, colCyan, ring * 0.75 + n2 * 0.3);
        color *= (0.95 + uSurge * 1.15);

        float alpha = outerMask * coreMask * (0.4 + 0.52 * spiral + ring * 0.55);
        // Event-horizon rim
        float rim = exp(-pow((r - 0.22) * 18.0, 2.0));
        color += colCyan * rim * (1.1 + uSurge * 1.2);
        alpha = clamp(alpha + rim * 0.72, 0.0, 0.96);

        gl_FragColor = vec4(color, alpha);
      }
    `
    )
  });
}
function createEnergyShieldMaterial() {
  return new THREE11.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE11.DoubleSide,
    blending: THREE11.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0 },
      uParryFlash: { value: 0 }
    },
    vertexShader: (
      /* glsl */
      `
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vPosView;
      void main() {
        vUv = uv;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vPosView = mv.xyz;
        vNormalView = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * mv;
      }
    `
    ),
    fragmentShader: (
      /* glsl */
      `
      uniform float uTime;
      uniform float uOpacity;
      uniform float uParryFlash;
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vPosView;

      float hexDist(vec2 p) {
        p = abs(p);
        float c = dot(p, normalize(vec2(1.0, 1.7320508)));
        return max(c, p.x);
      }

      float hexGrid(vec2 uv) {
        vec2 r = vec2(1.0, 1.7320508);
        vec2 h = r * 0.5;
        vec2 a = mod(uv, r) - h;
        vec2 b = mod(uv - h, r) - h;
        vec2 gv = dot(a, a) < dot(b, b) ? a : b;
        float d = 0.5 - hexDist(gv);
        return smoothstep(0.042, 0.012, d);
      }

      void main() {
        vec2 p = (vUv - 0.5) * 2.0;
        float rad = length(p);
        if (rad > 1.0) discard;

        float hex = hexGrid(vUv * 13.0 + vec2(0.0, uTime * 0.35));
        float rim = smoothstep(0.68, 0.97, rad);
        float centerClear = smoothstep(0.08, 0.72, rad);

        vec3 baseCol = mix(vec3(0.0, 0.75, 0.95), vec3(0.35, 0.96, 1.0), rim);
        vec3 flashCol = vec3(0.7, 1.0, 1.0);
        vec3 col = mix(baseCol, flashCol, clamp(uParryFlash, 0.0, 1.0));

        float alpha = (0.04 + hex * 0.26 * (0.35 + 0.65 * centerClear) + rim * 0.52 + uParryFlash * 0.36) * uOpacity;
        alpha *= (1.0 - smoothstep(0.93, 1.0, rad));

        gl_FragColor = vec4(col * (0.85 + uParryFlash * 0.95), clamp(alpha, 0.0, 0.82));
      }
    `
    )
  });
}
function createParryBucklerMaterial() {
  return new THREE11.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: false,
    side: THREE11.DoubleSide,
    blending: THREE11.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uProgress: { value: 0 },
      uIntensity: { value: 0 }
    },
    vertexShader: (
      /* glsl */
      `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `
    ),
    fragmentShader: (
      /* glsl */
      `
      uniform float uTime;
      uniform float uProgress;
      uniform float uIntensity;
      varying vec2 vUv;

      float hexDist(vec2 p) {
        p = abs(p);
        float c = dot(p, normalize(vec2(1.0, 1.7320508)));
        return max(c, p.x);
      }

      float hexGrid(vec2 uv) {
        vec2 r = vec2(1.0, 1.7320508);
        vec2 h = r * 0.5;
        vec2 a = mod(uv, r) - h;
        vec2 b = mod(uv - h, r) - h;
        vec2 gv = dot(a, a) < dot(b, b) ? a : b;
        float d = 0.5 - hexDist(gv);
        return smoothstep(0.055, 0.012, d);
      }

      void main() {
        vec2 p = (vUv - 0.5) * 2.0;
        // Flat-top hexagonal buckler silhouette
        float hd = hexDist(p);
        if (hd > 0.96) discard;

        // Crisp double hexagonal outer frame
        float outerRim = smoothstep(0.87, 0.93, hd) * (1.0 - smoothstep(0.94, 0.96, hd));
        float innerRim = exp(-pow((hd - 0.74) * 32.0, 2.0));

        // Keep center translucent so the supercharged cyan beam and target stay clearly readable
        float centerClear = smoothstep(0.12, 0.78, hd);

        // Honeycomb cyan energy lattice inside the buckler
        float lattice = hexGrid(p * 6.5 + vec2(0.0, uTime * 0.6));

        // Expanding hexagonal shockwave ring from center to rim
        float waveR = mix(0.14, 0.93, uProgress);
        float shockRing = exp(-pow((hd - waveR) * 22.0, 2.0));

        vec3 cyanDeep = vec3(0.0, 0.62, 0.92);
        vec3 cyanBright = vec3(0.05, 0.94, 1.0);
        vec3 hotCyan = vec3(0.68, 0.98, 1.0);

        vec3 col = cyanDeep * (0.22 + lattice * 0.72 * (0.35 + 0.65 * centerClear));
        col = mix(col, cyanBright, clamp(outerRim + innerRim * 0.65 + shockRing * 0.75, 0.0, 1.0));
        col += hotCyan * (outerRim * 0.45 + shockRing * 0.45);

        float edgeFade = 1.0 - smoothstep(0.92, 0.96, hd);
        float alpha = (0.04 + lattice * 0.24 * (0.3 + 0.7 * centerClear) + outerRim * 0.85 + innerRim * 0.42 + shockRing * 0.68)
          * edgeFade * uIntensity;

        gl_FragColor = vec4(col * 0.88, clamp(alpha, 0.0, 0.72));
      }
    `
    )
  });
}
var VisorGlitchShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uIntensity: { value: 0 }
  },
  vertexShader: (
    /* glsl */
    `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `
  ),
  fragmentShader: (
    /* glsl */
    `
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform float uIntensity;
    varying vec2 vUv;

    float rand(float n) {
      return fract(sin(n) * 43758.5453123);
    }

    void main() {
      vec2 uv = vUv;
      if (uIntensity <= 0.001) {
        gl_FragColor = texture2D(tDiffuse, uv);
        return;
      }

      float slice = floor(uv.y * 28.0);
      float sliceRnd = rand(slice + floor(uTime * 32.0));
      float jitter = (sliceRnd - 0.5) * 0.06 * uIntensity * step(0.62, sliceRnd);
      uv.x = clamp(uv.x + jitter, 0.0, 1.0);

      float split = 0.014 * uIntensity;
      float r = texture2D(tDiffuse, clamp(uv + vec2(split, 0.0), 0.0, 1.0)).r;
      float g = texture2D(tDiffuse, uv).g;
      float b = texture2D(tDiffuse, clamp(uv - vec2(split, 0.0), 0.0, 1.0)).b;

      float scan = 1.0 - 0.16 * uIntensity * (0.5 + 0.5 * sin(uv.y * 240.0 + uTime * 40.0));
      vec3 col = vec3(r, g, b) * scan;
      col += vec3(0.08, 0.0, 0.14) * uIntensity * step(0.82, sliceRnd);

      gl_FragColor = vec4(col, 1.0);
    }
  `
  )
};
function createCrackedCoreMaterial() {
  return new THREE11.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE11.DoubleSide,
    blending: THREE11.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uDamage: { value: 0 },
      uHitFlash: { value: 0 }
    },
    vertexShader: (
      /* glsl */
      `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `
    ),
    fragmentShader: (
      /* glsl */
      `
      uniform float uTime;
      uniform float uDamage;
      uniform float uHitFlash;
      varying vec2 vUv;

      vec2 hash2(vec2 p) {
        p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)));
        return fract(sin(p) * 43758.5453);
      }

      // Voronoi edge distance for sharp crystalline fracture cracks
      float voronoiEdge(vec2 x) {
        vec2 n = floor(x);
        vec2 f = fract(x);
        vec2 mg, mr;
        float md = 8.0;
        for (int j = -1; j <= 1; j++) {
          for (int i = -1; i <= 1; i++) {
            vec2 g = vec2(float(i), float(j));
            vec2 o = hash2(n + g);
            vec2 r = g + o - f;
            float d = dot(r, r);
            if (d < md) {
              md = d;
              mr = r;
              mg = g;
            }
          }
        }
        md = 8.0;
        for (int j = -1; j <= 1; j++) {
          for (int i = -1; i <= 1; i++) {
            vec2 g = mg + vec2(float(i), float(j));
            vec2 o = hash2(n + g);
            vec2 r = g + o - f;
            if (dot(mr - r, mr - r) > 0.00001) {
              md = min(md, dot(0.5 * (mr + r), normalize(r - mr)));
            }
          }
        }
        return md;
      }

      void main() {
        vec2 p = (vUv - 0.5) * 2.0;
        float distCenter = length(p * vec2(1.0, 0.72));

        // Frame border glow
        float edgeX = smoothstep(0.84, 0.99, abs(p.x));
        float edgeY = smoothstep(0.88, 0.99, abs(p.y));
        float border = max(edgeX, edgeY);

        // Layered Voronoi cracks radiating strongest near the cyan core
        float v1 = voronoiEdge(vUv * vec2(4.2, 6.2) + vec2(0.15, -0.1));
        float v2 = voronoiEdge(vUv * vec2(8.5, 12.0) + vec2(1.7, 2.3));

        float crackWidth = 0.048 + uDamage * 0.055;
        float mainCrack = 1.0 - smoothstep(0.0, crackWidth, v1);
        float fineCrack = (1.0 - smoothstep(0.0, crackWidth * 0.65, v2)) * (0.45 + 0.55 * uDamage);
        float crackMask = clamp(mainCrack + fineCrack * (1.0 - smoothstep(0.15, 0.95, distCenter)), 0.0, 1.0);

        // Pulsing core energy
        float pulse = 0.5 + 0.5 * sin(uTime * 6.5 - distCenter * 5.0);
        float coreGlow = exp(-distCenter * distCenter * 4.5) * (0.85 + 0.35 * pulse);

        // Subtle cyan crystalline plate fill
        vec3 deepCyan = vec3(0.0, 0.42, 0.62);
        vec3 brightCyan = vec3(0.05, 0.96, 1.0);
        vec3 hotWhite = vec3(0.82, 0.99, 1.0);

        vec3 col = deepCyan * (0.34 + 0.16 * pulse);
        col = mix(col, brightCyan, clamp(border * 0.85 + coreGlow * 0.75 + crackMask * 0.85, 0.0, 1.0));
        col += hotWhite * (crackMask * (0.55 + uDamage * 0.7) + coreGlow * 0.45 + uHitFlash * 0.95);

        float alpha = clamp(0.24 + border * 0.55 + crackMask * 0.72 + coreGlow * 0.45 + uHitFlash * 0.45, 0.0, 0.96);
        gl_FragColor = vec4(col, alpha);
      }
    `
    )
  });
}
function createHexBreachMaterial() {
  return new THREE11.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE11.DoubleSide,
    blending: THREE11.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uProgress: { value: 0 }
    },
    vertexShader: (
      /* glsl */
      `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `
    ),
    fragmentShader: (
      /* glsl */
      `
      uniform float uTime;
      uniform float uProgress;
      varying vec2 vUv;

      float hexDist(vec2 p) {
        p = abs(p);
        float c = dot(p, normalize(vec2(1.0, 1.7320508)));
        return max(c, p.x);
      }

      vec2 hexCellInfo(vec2 uv) {
        vec2 r = vec2(1.0, 1.7320508);
        vec2 h = r * 0.5;
        vec2 a = mod(uv, r) - h;
        vec2 b = mod(uv - h, r) - h;
        vec2 gv = dot(a, a) < dot(b, b) ? a : b;
        float edgeDist = 0.5 - hexDist(gv);
        float id = fract(sin(dot(uv - gv, vec2(127.1, 311.7))) * 43758.5453);
        return vec2(edgeDist, id);
      }

      void main() {
        vec2 p = (vUv - 0.5) * 2.0;
        float rad = length(p);

        // Implosion pinch: pulls the hexagon grid radially inward as uProgress goes 0 -> 1
        float pinch = 1.0 + uProgress * uProgress * 2.6;
        vec2 warpedUv = (vUv - 0.5) * pinch + 0.5;

        vec2 cell = hexCellInfo(warpedUv * vec2(7.0, 10.5));
        float hexEdge = smoothstep(0.085, 0.018, cell.x);
        float hexFill = smoothstep(0.04, 0.22, cell.x);

        // Imploding shock ring converging toward center
        float ringRadius = mix(1.05, 0.06, uProgress);
        float shockRing = exp(-pow((rad - ringRadius) * 7.5, 2.0));

        // Soft outer fade so the imploding hex grid dissolves cleanly at edges
        float outerMask = 1.0 - smoothstep(0.72, 1.08, rad);
        float cellFlicker = 0.65 + 0.35 * sin(uTime * 28.0 + cell.y * 19.0);

        vec3 cyan = vec3(0.0, 0.96, 1.0);
        vec3 white = vec3(0.88, 1.0, 1.0);

        vec3 col = mix(cyan, white, clamp(hexEdge * 0.6 + shockRing * 0.8 + uProgress * 0.55, 0.0, 1.0));
        col *= (1.15 + uProgress * 1.4) * cellFlicker;

        float alpha = (hexEdge * 0.92 + hexFill * 0.24 + shockRing * 0.85) * outerMask;
        alpha = clamp(alpha * (0.95 + uProgress * 0.35), 0.0, 0.98);

        gl_FragColor = vec4(col, alpha);
      }
    `
    )
  });
}
function createEmpDomeMaterial() {
  return new THREE11.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE11.DoubleSide,
    blending: THREE11.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uProgress: { value: 0 },
      uOpacity: { value: 1 }
    },
    vertexShader: (
      /* glsl */
      `
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vPosView;
      varying vec3 vLocalPos;
      void main() {
        vUv = uv;
        vLocalPos = normalize(position);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vPosView = mv.xyz;
        vNormalView = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * mv;
      }
    `
    ),
    fragmentShader: (
      /* glsl */
      `
      uniform float uTime;
      uniform float uProgress;
      uniform float uOpacity;
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vPosView;
      varying vec3 vLocalPos;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      float hexDist(vec2 p) {
        p = abs(p);
        float c = dot(p, normalize(vec2(1.0, 1.7320508)));
        return max(c, p.x);
      }

      float hexGrid(vec2 uv) {
        vec2 r = vec2(1.0, 1.7320508);
        vec2 h = r * 0.5;
        vec2 a = mod(uv, r) - h;
        vec2 b = mod(uv - h, r) - h;
        vec2 gv = dot(a, a) < dot(b, b) ? a : b;
        float d = 0.5 - hexDist(gv);
        return smoothstep(0.055, 0.012, d);
      }

      void main() {
        vec3 viewDir = normalize(-vPosView);
        vec3 n = normalize(vNormalView);
        float fresnel = pow(1.0 - abs(dot(n, viewDir)), 2.1);

        // Equatorial leading rim where dome meets tunnel walls/floor (vLocalPos.z near 0..+0.25)
        float rimBand = smoothstep(-0.35, 0.22, vLocalPos.z);
        float rimCore = exp(-pow((vLocalPos.z - 0.16) * 8.5, 2.0));

        // Scrolling hexagonal electromagnetic lattice
        float hex = hexGrid(vUv * vec2(20.0, 9.0) + vec2(uTime * 0.6, -uTime * 2.2));

        // Pulsing plasma interference rings & electric crackle
        float ripple = 0.5 + 0.5 * sin(vLocalPos.z * 22.0 - uTime * 24.0);
        float crackle = noise(vUv * vec2(24.0, 14.0) + vec2(uTime * 7.0, -uTime * 11.0));
        float arcMask = smoothstep(0.66, 0.92, crackle) * (0.45 + 0.55 * rimBand);

        vec3 deepCyan = vec3(0.0, 0.45, 0.85);
        vec3 neonCyan = vec3(0.0, 0.92, 1.0);
        vec3 hotWhite = vec3(0.55, 0.98, 1.0);

        vec3 col = mix(deepCyan, neonCyan, clamp(fresnel * 0.85 + hex * 0.65 + rimBand * 0.55, 0.0, 1.0));
        col += hotWhite * (rimCore * 0.65 + arcMask * 0.55 + fresnel * ripple * 0.25);

        float alpha = (
          0.04 +
          fresnel * 0.52 +
          hex * 0.28 * (0.35 + 0.65 * rimBand) +
          rimCore * 0.68 +
          arcMask * 0.35
        ) * uOpacity;

        // Soft fade right at the rear open edge
        float rearFade = 1.0 - smoothstep(0.2, 0.34, vLocalPos.z);
        alpha *= rearFade;

        gl_FragColor = vec4(col * 0.88, clamp(alpha, 0.0, 0.66));
      }
    `
    )
  });
}
function createVolumetricShaftMaterial() {
  return new THREE11.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE11.DoubleSide,
    blending: THREE11.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uSurge: { value: 0 },
      uBeat: { value: 0 },
      uColorA: { value: new THREE11.Color(59647) },
      uColorB: { value: new THREE11.Color(10309341) }
    },
    vertexShader: (
      /* glsl */
      `
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vPosView;
      void main() {
        vUv = uv;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vPosView = mv.xyz;
        vNormalView = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * mv;
      }
    `
    ),
    fragmentShader: (
      /* glsl */
      `
      uniform float uTime;
      uniform float uSurge;
      uniform float uBeat;
      uniform vec3 uColorA;
      uniform vec3 uColorB;
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vPosView;

      void main() {
        vec3 viewDir = normalize(-vPosView);
        float edgeSoft = pow(abs(dot(normalize(vNormalView), viewDir)), 1.35);
        // vUv.y = 1 near portal mouth, 0 streaming forward toward player
        float lenFade = smoothstep(0.0, 0.55, vUv.y) * (1.0 - smoothstep(0.86, 1.0, vUv.y));
        float streaks = 0.55 + 0.45 * sin(vUv.x * 25.1327 + uTime * 0.9) * cos(vUv.x * 12.566 - uTime * 0.6);
        vec3 col = mix(uColorB, uColorA, 0.35 + 0.65 * streaks);
        float alpha = edgeSoft * lenFade * (0.11 + streaks * 0.1 + uSurge * 0.14 + uBeat * 0.06);
        gl_FragColor = vec4(col * (1.1 + uSurge * 0.8 + uBeat * 0.35), clamp(alpha, 0.0, 0.38));
      }
    `
    )
  });
}
function createPortalHazeMaterial() {
  return new THREE11.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE11.DoubleSide,
    blending: THREE11.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: 1 },
      uColor: { value: new THREE11.Color(4925096) }
    },
    vertexShader: (
      /* glsl */
      `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `
    ),
    fragmentShader: (
      /* glsl */
      `
      uniform float uTime;
      uniform float uIntensity;
      uniform vec3 uColor;
      varying vec2 vUv;

      void main() {
        vec2 p = (vUv - 0.5) * 2.0;
        float r = length(p);
        float glow = exp(-r * r * 2.2);
        float drift = 0.85 + 0.15 * sin(p.x * 3.0 + uTime * 0.7) * cos(p.y * 2.5 - uTime * 0.5);
        vec3 cyanTint = vec3(0.0, 0.75, 1.0);
        vec3 col = mix(uColor, cyanTint, smoothstep(0.55, 0.0, r) * 0.45);
        float alpha = glow * drift * 0.22 * uIntensity;
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.34));
      }
    `
    )
  });
}

// src/trench.ts
import * as THREE15 from "three";
import { Reflector } from "three/addons/objects/Reflector.js";

// src/megastructures.ts
import * as THREE13 from "three";

// src/trenchCurve.ts
import * as THREE12 from "three";
function createCurveFrame() {
  return {
    pos: new THREE12.Vector3(),
    right: new THREE12.Vector3(1, 0, 0),
    up: new THREE12.Vector3(0, 1, 0),
    forward: new THREE12.Vector3(0, 0, -1)
  };
}
var TrenchCurve = class {
  worldUp = new THREE12.Vector3(0, 1, 0);
  // Scratch vectors for zero-allocation queries
  p0 = new THREE12.Vector3();
  r0 = new THREE12.Vector3();
  u0 = new THREE12.Vector3();
  f0 = new THREE12.Vector3();
  p1 = new THREE12.Vector3();
  r1 = new THREE12.Vector3();
  u1 = new THREE12.Vector3();
  f1 = new THREE12.Vector3();
  delta = new THREE12.Vector3();
  basisMat = new THREE12.Matrix4();
  // Horizontal S-curve X(s) and derivatives
  evalX(s) {
    return 15.5 * Math.sin(0.019 * s) + 7 * Math.sin(0.037 * s + 1.15);
  }
  evalDX(s) {
    return 15.5 * 0.019 * Math.cos(0.019 * s) + 7 * 0.037 * Math.cos(0.037 * s + 1.15);
  }
  evalDDX(s) {
    return -15.5 * 0.019 * 0.019 * Math.sin(0.019 * s) - 7 * 0.037 * 0.037 * Math.sin(0.037 * s + 1.15);
  }
  // Subtle vertical undulation Y(s) and derivative
  evalY(s) {
    return 6 * Math.sin(0.016 * s + 0.35) + 2.6 * Math.cos(0.032 * s + 0.85);
  }
  evalDY(s) {
    return 6 * 0.016 * Math.cos(0.016 * s + 0.35) - 2.6 * 0.032 * Math.sin(0.032 * s + 0.85);
  }
  /**
   * Evaluates the global 3D position and roll-free orthonormal frame (right, up, forward) at arc parameter `s`.
   * Note: `forward` points down the trench toward increasing `s` (roughly -Z).
   */
  evalGlobalFrame(s, outPos, outRight, outUp, outForward) {
    outPos.set(this.evalX(s), this.evalY(s), -s);
    outForward.set(this.evalDX(s), this.evalDY(s), -1).normalize();
    outRight.crossVectors(outForward, this.worldUp).normalize();
    outUp.crossVectors(outRight, outForward).normalize();
  }
  /**
   * Converts a frame's basis (right, up, forward) into a quaternion whose local +X=right, +Y=up, -Z=forward.
   */
  frameToQuaternion(right, up, forward, outQuat) {
    this.basisMat.makeBasis(
      right,
      up,
      this.delta.copy(forward).negate()
    );
    return outQuat.setFromRotationMatrix(this.basisMat);
  }
  /**
   * Computes the transform that maps global trench coordinates into player-relative view space
   * anchored at `s0 = travelS` (where the player is at origin looking along -Z).
   */
  getWorldToViewTransform(travelS, outPos, outQuat) {
    this.evalGlobalFrame(travelS, this.p0, this.r0, this.u0, this.f0);
    this.frameToQuaternion(this.r0, this.u0, this.f0, outQuat).invert();
    outPos.copy(this.p0).negate().applyQuaternion(outQuat);
  }
  /**
   * Returns only the inverse heading quaternion at `travelS` (used to rotate the distant starfield dome).
   */
  getViewHeadingInverseQuat(travelS, outQuat) {
    this.evalGlobalFrame(travelS, this.p0, this.r0, this.u0, this.f0);
    return this.frameToQuaternion(this.r0, this.u0, this.f0, outQuat).invert();
  }
  /**
   * Evaluates the curve frame at `distAhead` meters ahead of `travelS`, expressed in player-relative view space.
   * At `distAhead = 0`: pos=(0,0,0), right=(1,0,0), up=(0,1,0), forward=(0,0,-1).
   */
  evalViewFrame(travelS, distAhead, out) {
    this.evalGlobalFrame(travelS, this.p0, this.r0, this.u0, this.f0);
    this.evalGlobalFrame(travelS + distAhead, this.p1, this.r1, this.u1, this.f1);
    this.delta.subVectors(this.p1, this.p0);
    out.pos.set(
      this.delta.dot(this.r0),
      this.delta.dot(this.u0),
      -this.delta.dot(this.f0)
    );
    out.right.set(
      this.r1.dot(this.r0),
      this.r1.dot(this.u0),
      -this.r1.dot(this.f0)
    ).normalize();
    out.up.set(
      this.u1.dot(this.r0),
      this.u1.dot(this.u0),
      -this.u1.dot(this.f0)
    ).normalize();
    out.forward.set(
      this.f1.dot(this.r0),
      this.f1.dot(this.u0),
      -this.f1.dot(this.f0)
    ).normalize();
    return out;
  }
  /**
   * Maps a curve-local coordinate `(distAhead, lx, ly)` directly into player-relative 3D view space.
   */
  curveToViewPos(travelS, distAhead, lx, ly, out) {
    this.evalGlobalFrame(travelS, this.p0, this.r0, this.u0, this.f0);
    this.evalGlobalFrame(travelS + distAhead, this.p1, this.r1, this.u1, this.f1);
    this.delta.copy(this.p1).addScaledVector(this.r1, lx).addScaledVector(this.u1, ly).sub(this.p0);
    return out.set(
      this.delta.dot(this.r0),
      this.delta.dot(this.u0),
      -this.delta.dot(this.f0)
    );
  }
};

// src/megastructures.ts
var Z_NEAR = 28;
var Z_FAR = -242;
var Z_SPAN = Z_NEAR - Z_FAR;
var CURVE_KNOTS = 17;
var CURVE_MAX_DIST = 240;
function createSeededRandom(seed) {
  let a = seed >>> 0;
  return () => {
    a = a + 1831565813 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
function buildMergedTowerGeometry(parts) {
  const positions = [];
  const normals = [];
  const uvs = [];
  const indices = [];
  let vertexOffset = 0;
  for (const part of parts) {
    const box = new THREE13.BoxGeometry(part.w, part.h, part.d);
    const posAttr = box.getAttribute("position");
    const normAttr = box.getAttribute("normal");
    const uvAttr = box.getAttribute("uv");
    const idxAttr = box.getIndex();
    for (let i = 0; i < posAttr.count; i++) {
      positions.push(
        posAttr.getX(i) + part.x,
        posAttr.getY(i) + part.y,
        posAttr.getZ(i) + part.z
      );
      normals.push(normAttr.getX(i), normAttr.getY(i), normAttr.getZ(i));
      uvs.push(uvAttr.getX(i), uvAttr.getY(i));
    }
    if (idxAttr) {
      for (let i = 0; i < idxAttr.count; i++) {
        indices.push(idxAttr.getX(i) + vertexOffset);
      }
    }
    vertexOffset += posAttr.count;
    box.dispose();
  }
  const geo = new THREE13.BufferGeometry();
  geo.setAttribute("position", new THREE13.Float32BufferAttribute(positions, 3));
  geo.setAttribute("normal", new THREE13.Float32BufferAttribute(normals, 3));
  geo.setAttribute("uv", new THREE13.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}
function createSteppedSpireGeometry() {
  return buildMergedTowerGeometry([
    // Broad lower monolith base (y: 0 .. 0.44)
    { w: 1, h: 0.44, d: 0.96, x: 0, y: 0.22, z: 0 },
    // Recessed mid-section server core (y: 0.44 .. 0.78)
    { w: 0.74, h: 0.34, d: 0.76, x: 0, y: 0.61, z: 0 },
    // Narrow upper crown (y: 0.78 .. 0.94)
    { w: 0.46, h: 0.16, d: 0.48, x: 0, y: 0.86, z: 0 },
    // Twin side buttress ribs on lower/mid shaft
    { w: 0.14, h: 0.62, d: 0.32, x: -0.46, y: 0.31, z: 0 },
    { w: 0.14, h: 0.62, d: 0.32, x: 0.46, y: 0.31, z: 0 },
    // Tall slender antenna mast (y: 0.94 .. 1.06)
    { w: 0.08, h: 0.12, d: 0.08, x: 0, y: 1, z: 0 }
  ]);
}
function createTwinFinArcologyGeometry() {
  return buildMergedTowerGeometry([
    // Heavy podium base (y: 0 .. 0.36)
    { w: 1, h: 0.36, d: 0.9, x: 0, y: 0.18, z: 0 },
    // Tall central obsidian slab (y: 0.36 .. 0.86)
    { w: 0.64, h: 0.5, d: 0.68, x: 0, y: 0.61, z: 0 },
    // Flanking vertical blade fins rising above shoulder (y: 0.30 .. 0.94)
    { w: 0.14, h: 0.64, d: 0.36, x: -0.4, y: 0.62, z: 0 },
    { w: 0.14, h: 0.64, d: 0.36, x: 0.4, y: 0.62, z: 0 },
    // Offset spire pinnacle (y: 0.86 .. 1.04)
    { w: 0.22, h: 0.18, d: 0.22, x: 0.12, y: 0.95, z: 0 },
    // Secondary comms needle
    { w: 0.06, h: 0.14, d: 0.06, x: -0.14, y: 0.93, z: 0.1 }
  ]);
}
function createObsidianSpireMaterial() {
  return new THREE13.ShaderMaterial({
    uniforms: {
      uSkyColor: { value: new THREE13.Color(329751) },
      uFogColor: { value: new THREE13.Color(527392) },
      uFogDensity: { value: 38e-4 }
    },
    vertexShader: (
      /* glsl */
      `
      varying vec3 vViewPos;
      varying vec3 vWorldNormal;
      varying vec3 vLocalPos;
      varying float vDepthZ;

      void main() {
        vLocalPos = position;
        vec4 worldPos = vec4(position, 1.0);
        #ifdef USE_INSTANCING
          worldPos = instanceMatrix * worldPos;
        #endif
        vec4 mvPos = modelViewMatrix * worldPos;
        vViewPos = -mvPos.xyz;
        vDepthZ = mvPos.z;

        mat3 nMat = mat3(modelViewMatrix);
        #ifdef USE_INSTANCING
          nMat = nMat * mat3(instanceMatrix);
        #endif
        vWorldNormal = normalize(nMat * normal);

        gl_Position = projectionMatrix * mvPos;
      }
    `
    ),
    fragmentShader: (
      /* glsl */
      `
      uniform vec3 uSkyColor;
      uniform vec3 uFogColor;
      uniform float uFogDensity;

      varying vec3 vViewPos;
      varying vec3 vWorldNormal;
      varying vec3 vLocalPos;
      varying float vDepthZ;

      void main() {
        vec3 N = normalize(vWorldNormal);
        vec3 V = normalize(vViewPos);

        // Deep dark obsidian base with subtle cool indigo zenith gradient
        float heightGrad = clamp(vLocalPos.y, 0.0, 1.0);
        vec3 obsidianBase = mix(vec3(0.008, 0.011, 0.026), vec3(0.016, 0.024, 0.054), heightGrad);

        // Crisp subtle facet & Fresnel rim so obsidian silhouettes read cleanly against the starfield
        vec3 keyDir = normalize(vec3(0.25, 0.72, 0.64));
        float ndl = max(dot(N, keyDir), 0.0);
        float rim = pow(1.0 - clamp(abs(dot(N, V)), 0.0, 1.0), 2.8);

        // Faint procedural architectural micro-ribs & horizontal tier seams
        float vRibs = smoothstep(0.80, 0.96, abs(sin(vLocalPos.x * 26.0 + vLocalPos.z * 26.0)));
        float hSeams = smoothstep(0.92, 0.98, abs(sin(vLocalPos.y * 52.0)));
        float panelDetail = (vRibs * 0.45 + hSeams * 0.55) * (1.0 - smoothstep(0.92, 1.0, heightGrad));

        vec3 col = obsidianBase;
        col += vec3(0.015, 0.028, 0.062) * ndl;
        col += vec3(0.024, 0.068, 0.135) * rim * (0.4 + 0.6 * heightGrad);
        col += vec3(0.010, 0.024, 0.048) * panelDetail;

        // Subtle atmospheric haze blending toward deep midnight indigo
        float dist = length(vViewPos);
        float fogFactor = 1.0 - exp(-pow(dist * uFogDensity, 2.0));
        col = mix(col, uFogColor, clamp(fogFactor * 0.56, 0.0, 0.62));

        // Seamless far-horizon fade into sky color so recycling at Z_FAR never pops
        float horizonFade = smoothstep(-242.0, -195.0, vDepthZ);
        col = mix(uSkyColor, col, horizonFade);

        gl_FragColor = vec4(col, 1.0);
      }
    `
    ),
    depthWrite: true,
    depthTest: true,
    fog: false
  });
}
function createBeaconStripMaterial() {
  return new THREE13.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uSurge: { value: 0 }
    },
    vertexShader: (
      /* glsl */
      `
      attribute vec4 aBeaconData;
      // aBeaconData: x = hueMix (0=cyan, 1=magenta), y = phase, z = pulseSpeed, w = brightness

      varying vec2 vUv;
      varying vec4 vBeaconData;
      varying float vDepthZ;
      varying float vDist;

      void main() {
        vUv = uv;
        vBeaconData = aBeaconData;
        vec4 worldPos = vec4(position, 1.0);
        #ifdef USE_INSTANCING
          worldPos = instanceMatrix * worldPos;
        #endif
        vec4 mvPos = modelViewMatrix * worldPos;
        vDepthZ = mvPos.z;
        vDist = length(mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `
    ),
    fragmentShader: (
      /* glsl */
      `
      uniform float uTime;
      uniform float uSurge;

      varying vec2 vUv;
      varying vec4 vBeaconData;
      varying float vDepthZ;
      varying float vDist;

      void main() {
        float hueMix = vBeaconData.x;
        float phase = vBeaconData.y;
        float pulseSpeed = vBeaconData.z;
        float baseBright = vBeaconData.w;

        vec3 cyanCol = vec3(0.05, 0.90, 1.0);
        vec3 magentaCol = vec3(1.0, 0.16, 0.64);
        vec3 col = mix(cyanCol, magentaCol, hueMix);

        // Crisp core + gentle edge feathering so thin strips stay readable at 100-220m
        float edgeX = smoothstep(0.0, 0.18, vUv.x) * (1.0 - smoothstep(0.82, 1.0, vUv.x));
        float edgeY = smoothstep(0.0, 0.03, vUv.y) * (1.0 - smoothstep(0.97, 1.0, vUv.y));

        // Segmented vertical data-pulse stream with travelling light packets
        float segMask = 0.62 + 0.38 * smoothstep(0.14, 0.36, fract(vUv.y * 12.0));
        float wave1 = 0.5 + 0.5 * sin(vUv.y * 8.5 - uTime * pulseSpeed + phase);
        float packet = pow(0.5 + 0.5 * sin(vUv.y * 4.0 - uTime * (pulseSpeed * 1.45) + phase * 1.7), 5.0);
        float breath = 0.86 + 0.14 * sin(uTime * 1.6 + phase);

        // Faint but legible radiance (kept below foreground neon bloom so combat stays crisp)
        float intensity = baseBright * breath * (0.48 * segMask + 0.28 * wave1 + 0.44 * packet + uSurge * 0.24);

        // Smooth far horizon fade and near camera fade
        float farFade = smoothstep(-242.0, -184.0, vDepthZ);
        float nearFade = 1.0 - smoothstep(-18.0, -4.0, vDepthZ);
        float distAtten = 1.0 / (1.0 + vDist * 0.0022);

        float alpha = clamp(edgeX * edgeY * farFade * nearFade * distAtten * intensity, 0.0, 0.82);
        if (alpha < 0.01) discard;

        // Cap linear RGB gently under UnrealBloomPass threshold (0.85) so strips stay crisp
        vec3 finalRgb = min(col * intensity * distAtten, vec3(0.82));
        gl_FragColor = vec4(finalRgb, alpha);
      }
    `
    ),
    transparent: true,
    depthWrite: false,
    depthTest: true,
    blending: THREE13.AdditiveBlending,
    side: THREE13.DoubleSide,
    fog: false
  });
}
var MegastructureSkyline = class {
  group = new THREE13.Group();
  towers = [];
  beacons = [];
  spireMeshA;
  spireMeshB;
  beaconMesh;
  spireMat;
  beaconMat;
  // Pre-allocated curve centerline samples (zero per-frame GC)
  knotX = new Float32Array(CURVE_KNOTS);
  knotY = new Float32Array(CURVE_KNOTS);
  scratchFrame = createCurveFrame();
  dummy = new THREE13.Object3D();
  constructor(deviceType = "desktop") {
    const rand = createSeededRandom(1447185735);
    const isMobileLike = deviceType === "mobile" || deviceType === "ar";
    const countA = [];
    const countB = [];
    const addTowerBand = (perSide, layer, parallax, minLat, maxLat, minW, maxW, minH, maxH, minBaseY, maxBaseY) => {
      for (const side of [-1, 1]) {
        for (let i = 0; i < perSide; i++) {
          const archetype = (i + (side > 0 ? 1 : 0)) % 2 === 0 ? 0 : 1;
          const instanceIndex = archetype === 0 ? countA.length : countB.length;
          if (archetype === 0) countA.push(this.towers.length);
          else countB.push(this.towers.length);
          const frac = (i + (side > 0 ? 0.5 : 0) + (rand() - 0.5) * 0.55) / perSide;
          const z = Z_FAR + (frac % 1 + 1) % 1 * Z_SPAN;
          const lateralOffset = minLat + rand() * (maxLat - minLat);
          const width = minW + rand() * (maxW - minW);
          const depth = width * (0.78 + rand() * 0.42);
          const height = minH + rand() * (maxH - minH);
          const baseY = minBaseY + rand() * (maxBaseY - minBaseY);
          const rotY = (rand() - 0.5) * 0.22;
          const towerIdx = this.towers.length;
          this.towers.push({
            archetype,
            instanceIndex,
            side,
            layer,
            parallax,
            z,
            lateralOffset,
            baseY,
            width,
            height,
            depth,
            rotY,
            active: true,
            inPool: false,
            movementEnabled: true,
            sfxEnabled: true,
            sfxOwnerId: `env_megastructure_${deviceType}_${towerIdx}`
          });
          const primaryMagenta = rand() < 0.44 ? 1 : 0;
          const secondaryMagenta = primaryMagenta > 0.5 ? 0 : 1;
          const layerBright = layer === 0 ? 1.05 : 0.78;
          const stripW = layer === 0 ? 0.78 + rand() * 0.34 : 1.35 + rand() * 0.65;
          const vHeight1 = height * (0.52 + rand() * 0.32);
          this.beacons.push({
            towerIndex: towerIdx,
            localX: -side * 0.52,
            localY: 0.46 + (rand() - 0.5) * 0.08,
            localZ: (rand() - 0.5) * 0.24,
            scaleX: stripW,
            scaleY: vHeight1,
            scaleZ: 1,
            rotY: Math.PI / 2,
            hueMix: primaryMagenta,
            phase: rand() * Math.PI * 2,
            pulseSpeed: 1.4 + rand() * 1.8,
            brightness: layerBright * (0.85 + rand() * 0.25),
            kind: 0
          });
          if (rand() < 0.88) {
            const vHeight2 = height * (0.42 + rand() * 0.36);
            this.beacons.push({
              towerIndex: towerIdx,
              localX: -side * (0.12 + rand() * 0.22),
              localY: 0.52 + (rand() - 0.5) * 0.1,
              localZ: 0.52,
              scaleX: stripW * 0.95,
              scaleY: vHeight2,
              scaleZ: 1,
              rotY: 0,
              hueMix: rand() < 0.6 ? primaryMagenta : secondaryMagenta,
              phase: rand() * Math.PI * 2,
              pulseSpeed: 1.2 + rand() * 1.9,
              brightness: layerBright * (0.82 + rand() * 0.25),
              kind: 0
            });
          }
          if (rand() < 0.72) {
            const tierY = archetype === 0 ? 0.78 : 0.37;
            this.beacons.push({
              towerIndex: towerIdx,
              localX: 0,
              localY: tierY,
              localZ: archetype === 0 ? 0.4 : 0.48,
              scaleX: width * (archetype === 0 ? 0.74 : 0.96),
              scaleY: layer === 0 ? 0.62 : 1.05,
              scaleZ: 1,
              rotY: 0,
              hueMix: secondaryMagenta,
              phase: rand() * Math.PI * 2,
              pulseSpeed: 0.9 + rand() * 1.2,
              brightness: layerBright * 0.85,
              kind: 1
            });
          }
          if (rand() < 0.82) {
            this.beacons.push({
              towerIndex: towerIdx,
              localX: archetype === 1 ? 0.12 : 0,
              localY: 1.02,
              localZ: 0,
              scaleX: layer === 0 ? 0.85 : 1.45,
              scaleY: layer === 0 ? 5.2 : 8.5,
              scaleZ: 1,
              rotY: 0,
              hueMix: primaryMagenta,
              phase: rand() * Math.PI * 2,
              pulseSpeed: 2.2 + rand() * 1.8,
              brightness: layerBright * 0.95,
              kind: 2
            });
          }
        }
      }
    };
    addTowerBand(isMobileLike ? 10 : 20, 0, 0.4, 27, 56, 7.5, 15.5, 58, 112, -46, -28);
    addTowerBand(isMobileLike ? 8 : 16, 1, 0.18, 62, 126, 16, 32, 108, 182, -74, -48);
    const geoA = createSteppedSpireGeometry();
    const geoB = createTwinFinArcologyGeometry();
    this.spireMat = createObsidianSpireMaterial();
    this.spireMeshA = new THREE13.InstancedMesh(geoA, this.spireMat, countA.length);
    this.spireMeshA.frustumCulled = false;
    this.spireMeshB = new THREE13.InstancedMesh(geoB, this.spireMat, countB.length);
    this.spireMeshB.frustumCulled = false;
    this.group.add(this.spireMeshA, this.spireMeshB);
    const beaconGeo = new THREE13.PlaneGeometry(1, 1);
    const beaconData = new Float32Array(this.beacons.length * 4);
    for (let i = 0; i < this.beacons.length; i++) {
      const b = this.beacons[i];
      beaconData[i * 4] = b.hueMix;
      beaconData[i * 4 + 1] = b.phase;
      beaconData[i * 4 + 2] = b.pulseSpeed;
      beaconData[i * 4 + 3] = b.brightness;
    }
    beaconGeo.setAttribute("aBeaconData", new THREE13.InstancedBufferAttribute(beaconData, 4));
    this.beaconMat = createBeaconStripMaterial();
    this.beaconMesh = new THREE13.InstancedMesh(beaconGeo, this.beaconMat, this.beacons.length);
    this.beaconMesh.frustumCulled = false;
    this.group.add(this.beaconMesh);
  }
  sampleCurveCenterline(travelS, curve) {
    const step = CURVE_MAX_DIST / (CURVE_KNOTS - 1);
    for (let i = 0; i < CURVE_KNOTS; i++) {
      curve.evalViewFrame(travelS, i * step, this.scratchFrame);
      this.knotX[i] = this.scratchFrame.pos.x;
      this.knotY[i] = this.scratchFrame.pos.y;
    }
  }
  evalCenterX(distAhead) {
    const clamped = THREE13.MathUtils.clamp(distAhead, 0, CURVE_MAX_DIST);
    const f = clamped / CURVE_MAX_DIST * (CURVE_KNOTS - 1);
    const idx = Math.min(Math.floor(f), CURVE_KNOTS - 2);
    const t = f - idx;
    return this.knotX[idx] + (this.knotX[idx + 1] - this.knotX[idx]) * t;
  }
  evalCenterY(distAhead) {
    const clamped = THREE13.MathUtils.clamp(distAhead, 0, CURVE_MAX_DIST);
    const f = clamped / CURVE_MAX_DIST * (CURVE_KNOTS - 1);
    const idx = Math.min(Math.floor(f), CURVE_KNOTS - 2);
    const t = f - idx;
    return this.knotY[idx] + (this.knotY[idx + 1] - this.knotY[idx]) * t;
  }
  /**
   * Advances parallax depth recycling, culls out-of-FOV towers/beacons into the parked state (y = -10000),
   * toggles their EnvironmentPool active/SFX state, and updates all instanced matrices.
   */
  update(dt, elapsed, travelS, trenchSpeed, surgeIntensity, curve, frustum, envPool) {
    this.beaconMat.uniforms.uTime.value = elapsed;
    this.beaconMat.uniforms.uSurge.value = surgeIntensity;
    this.sampleCurveCenterline(travelS, curve);
    for (let i = 0; i < this.towers.length; i++) {
      const t = this.towers[i];
      if (dt > 0) {
        t.z += dt * trenchSpeed * t.parallax;
        if (t.z > Z_NEAR) {
          t.z -= Z_SPAN;
        }
      }
      const distAhead = Math.max(0, -t.z);
      const cx = this.evalCenterX(distAhead);
      const cy = this.evalCenterY(distAhead);
      const worldX = cx + t.side * t.lateralOffset;
      const worldY = cy + t.baseY + t.height * 0.5;
      const boundRadius = Math.max(t.width, t.height * 0.65, t.depth);
      const inFov = envPool?.syncInstancedEnvState ? envPool.syncInstancedEnvState(t, worldX, worldY, t.z, boundRadius, frustum, 260) : t.z < 18 && t.z > -255;
      if (!inFov) {
        this.dummy.position.set(0, -1e4, 0);
        this.dummy.rotation.set(0, 0, 0);
        this.dummy.scale.set(0, 0, 0);
      } else {
        this.dummy.position.set(worldX, cy + t.baseY, t.z);
        this.dummy.rotation.set(0, t.rotY, 0);
        this.dummy.scale.set(t.width, t.height, t.depth);
      }
      this.dummy.updateMatrix();
      if (t.archetype === 0) {
        this.spireMeshA.setMatrixAt(t.instanceIndex, this.dummy.matrix);
      } else {
        this.spireMeshB.setMatrixAt(t.instanceIndex, this.dummy.matrix);
      }
    }
    for (let i = 0; i < this.beacons.length; i++) {
      const b = this.beacons[i];
      const t = this.towers[b.towerIndex];
      if (!t.active || t.inPool) {
        this.dummy.position.set(0, -1e4, 0);
        this.dummy.rotation.set(0, 0, 0);
        this.dummy.scale.set(0, 0, 0);
        this.dummy.updateMatrix();
        this.beaconMesh.setMatrixAt(i, this.dummy.matrix);
        continue;
      }
      const distAhead = Math.max(0, -t.z);
      const cx = this.evalCenterX(distAhead);
      const cy = this.evalCenterY(distAhead);
      const cosR = Math.cos(t.rotY);
      const sinR = Math.sin(t.rotY);
      const ox = b.localX * t.width;
      const oz = b.localZ * t.depth;
      const rx = ox * cosR + oz * sinR;
      const rz = -ox * sinR + oz * cosR;
      this.dummy.position.set(
        cx + t.side * t.lateralOffset + rx,
        cy + t.baseY + b.localY * t.height,
        t.z + rz
      );
      this.dummy.rotation.set(0, t.rotY + b.rotY, 0);
      this.dummy.scale.set(b.scaleX, b.scaleY, b.scaleZ);
      this.dummy.updateMatrix();
      this.beaconMesh.setMatrixAt(i, this.dummy.matrix);
    }
    this.spireMeshA.instanceMatrix.needsUpdate = true;
    this.spireMeshB.instanceMatrix.needsUpdate = true;
    this.beaconMesh.instanceMatrix.needsUpdate = true;
  }
};

// src/trenchSegments.ts
import * as THREE14 from "three";
var TRENCH_HALF_W = 8.2;
var TRENCH_HALF_H = 5.4;
var SEG_LEN = 24;
var SEG_SLICES = 10;
var ALL_SEGMENT_TYPES = [
  "hex_vault",
  "open_canyon",
  "split_bridge",
  "cyber_ribs",
  "monolith_pillars",
  "data_trench",
  "neon_spire_canyon",
  "core_reactor_conduit",
  "shattered_void_bridge"
];
var SECTOR_META = {
  1: { name: "DATA TRENCH", primaryType: "data_trench", secondaryType: "open_canyon" },
  2: { name: "NEON SPIRE CANYON", primaryType: "neon_spire_canyon", secondaryType: "monolith_pillars" },
  3: { name: "CORE REACTOR CONDUIT", primaryType: "core_reactor_conduit", secondaryType: "hex_vault" },
  4: { name: "SHATTERED VOID BRIDGE", primaryType: "shattered_void_bridge", secondaryType: "split_bridge" }
};
function injectEmpTunnelShader(mat, empUniforms, mode, cacheKey) {
  mat.customProgramCacheKey = () => cacheKey;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uEmpWaveDist = empUniforms.uEmpWaveDist;
    shader.uniforms.uEmpWaveStrength = empUniforms.uEmpWaveStrength;
    shader.uniforms.uEmpWaveWidth = empUniforms.uEmpWaveWidth;
    shader.uniforms.uEmpTime = empUniforms.uEmpTime;
    shader.uniforms.uBeatPulse = empUniforms.uBeatPulse;
    shader.vertexShader = shader.vertexShader.replace(
      "#include <common>",
      `#include <common>
varying vec3 vEmpWorldPos;
varying vec2 vEmpUv;`
    ).replace(
      "#include <project_vertex>",
      `#include <project_vertex>
vEmpUv = uv;
vEmpWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`
    );
    if (mode === "floor") {
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <roughnessmap_fragment>",
        `#include <roughnessmap_fragment>
  vec2 fGrid1 = abs(fract(vEmpUv * 2.0) - 0.5);
  float fChannelMain = 1.0 - smoothstep(0.022, 0.068, min(fGrid1.x, fGrid1.y));
  vec2 fGrid2 = abs(fract(vEmpUv * 6.0 + 0.25) - 0.5);
  float fChannelFine = (1.0 - smoothstep(0.015, 0.048, min(fGrid2.x, fGrid2.y))) * 0.65;
  float fGlossMask = clamp(fChannelMain + fChannelFine, 0.0, 1.0);
  // Matte dark carbon tiles (0.76 roughness) vs glossy wet glass/chrome channels (0.07 roughness)
  roughnessFactor = mix(0.76, 0.07, fGlossMask);`
      ).replace(
        "#include <metalnessmap_fragment>",
        `#include <metalnessmap_fragment>
  vec2 mGrid = abs(fract(vEmpUv * 2.0) - 0.5);
  float mChannel = 1.0 - smoothstep(0.022, 0.068, min(mGrid.x, mGrid.y));
  metalnessFactor = mix(0.28, 0.94, mChannel);`
      );
    }
    const floorSpecularGlow = mode === "floor" ? `
  // Subtle wet-channel neon shimmer + audio-reactive floor circuit grid pulse
  vec2 fc1 = abs(fract(vEmpUv * 2.0) - 0.5);
  float fTrace = 1.0 - smoothstep(0.014, 0.046, min(fc1.x, fc1.y));
  float ribRefl = pow(0.5 + 0.5 * sin(vEmpWorldPos.z * 0.65 - uEmpTime * 2.2), 4.0);
  vec3 reflTint = mix(vec3(0.0, 0.72, 1.0), vec3(1.0, 0.14, 0.58), ribRefl * 0.55);
  totalEmissiveRadiance += reflTint * fTrace * (0.14 + uBeatPulse * 0.52 + ribRefl * 0.18);` : mode === "neon" ? `
  totalEmissiveRadiance *= (1.0 + uBeatPulse * 0.55);` : "";
    const fragLogic = mode === "surface" || mode === "floor" ? `${floorSpecularGlow}
  if (uEmpWaveStrength > 0.001) {
    float empD = mix(max(0.0, -vEmpWorldPos.z), length(vEmpWorldPos), 0.22);
    float empDelta = empD - uEmpWaveDist;
    float frontBand = exp(-pow(empDelta / max(1.0, uEmpWaveWidth), 2.0));
    float trailBand = smoothstep(2.5, -5.0, empDelta) * smoothstep(-32.0, -4.0, empDelta) * 0.52;
    float empPulse = (frontBand + trailBand) * uEmpWaveStrength;

    vec2 cg1 = abs(fract(vEmpUv * 2.0) - 0.5);
    float circuitMain = 1.0 - smoothstep(0.012, 0.045, min(cg1.x, cg1.y));
    vec2 cg2 = abs(fract(vEmpUv * 6.0 + 0.25) - 0.5);
    float circuitFine = (1.0 - smoothstep(0.008, 0.032, min(cg2.x, cg2.y))) * 0.52;
    float ribScan = pow(0.5 + 0.5 * sin(empD * 2.4 - uEmpTime * 16.0), 6.0);
    float traceMask = clamp(circuitMain * 1.25 + circuitFine + ribScan * 0.42 + 0.08, 0.0, 1.55);

    vec3 empCol = mix(vec3(0.0, 0.82, 1.0), vec3(0.38, 0.98, 1.0), frontBand * 0.55);
    totalEmissiveRadiance += empCol * empPulse * traceMask * 1.35;
  }` : `${floorSpecularGlow}
  if (uEmpWaveStrength > 0.001) {
    float empD = mix(max(0.0, -vEmpWorldPos.z), length(vEmpWorldPos), 0.22);
    float empDelta = empD - uEmpWaveDist;
    float frontBand = exp(-pow(empDelta / max(1.0, uEmpWaveWidth * 1.15), 2.0));
    float trailBand = smoothstep(3.0, -6.0, empDelta) * smoothstep(-34.0, -4.0, empDelta) * 0.42;
    vec3 neonSurge = mix(vec3(0.0, 0.92, 1.0), vec3(0.55, 1.0, 1.0), frontBand * 0.6);
    totalEmissiveRadiance += neonSurge * (frontBand * 2.1 + trailBand * 0.85) * uEmpWaveStrength;
  }`;
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <common>",
      `#include <common>
uniform float uEmpWaveDist;
uniform float uEmpWaveStrength;
uniform float uEmpWaveWidth;
uniform float uEmpTime;
uniform float uBeatPulse;
varying vec3 vEmpWorldPos;
varying vec2 vEmpUv;`
    ).replace(
      "#include <emissivemap_fragment>",
      `#include <emissivemap_fragment>
${fragLogic}`
    );
  };
}
function createSharedTrenchMaterials(assets, mobileFastMode = false) {
  const empUniforms = {
    uEmpWaveDist: { value: -100 },
    uEmpWaveStrength: { value: 0 },
    uEmpWaveWidth: { value: 9.5 },
    uEmpTime: { value: 0 },
    uBeatPulse: { value: 0 }
  };
  const floorMat = mobileFastMode ? new THREE14.MeshStandardMaterial({
    map: assets.trenchFloorMap,
    metalness: 0.52,
    roughness: 0.34,
    color: new THREE14.Color(7179960),
    emissive: new THREE14.Color(793917),
    emissiveIntensity: 0.42
  }) : new THREE14.MeshPhysicalMaterial({
    map: assets.trenchFloorMap,
    normalMap: assets.trenchFloorNormal,
    roughnessMap: assets.trenchFloorRoughness,
    metalness: 0.62,
    roughness: 0.36,
    clearcoat: 0.92,
    clearcoatRoughness: 0.08,
    reflectivity: 0.95,
    color: new THREE14.Color(7179960),
    emissive: new THREE14.Color(661554),
    emissiveIntensity: 0.34
  });
  const wallMat = new THREE14.MeshStandardMaterial({
    map: assets.trenchWallMap,
    normalMap: mobileFastMode ? null : assets.trenchWallNormal,
    roughnessMap: mobileFastMode ? null : assets.trenchWallRoughness,
    metalness: 0.48,
    roughness: 0.42,
    color: new THREE14.Color(11060456),
    emissive: new THREE14.Color(1451594),
    emissiveIntensity: 0.45
  });
  const wallDoubleMat = new THREE14.MeshStandardMaterial({
    map: assets.trenchWallMap,
    normalMap: mobileFastMode ? null : assets.trenchWallNormal,
    roughnessMap: mobileFastMode ? null : assets.trenchWallRoughness,
    metalness: 0.48,
    roughness: 0.42,
    color: new THREE14.Color(10336734),
    emissive: new THREE14.Color(1583181),
    emissiveIntensity: 0.42,
    side: THREE14.DoubleSide
  });
  const darkArmorMat = new THREE14.MeshStandardMaterial({
    map: assets.hullMetalMap,
    normalMap: mobileFastMode ? null : assets.hullMetalNormal,
    roughnessMap: mobileFastMode ? null : assets.hullMetalRoughness,
    color: new THREE14.Color(5400724),
    metalness: 0.45,
    roughness: 0.36,
    emissive: new THREE14.Color(1846354),
    emissiveIntensity: 0.55
  });
  const monolithMat = new THREE14.MeshStandardMaterial({
    map: assets.hullMetalMap,
    normalMap: mobileFastMode ? null : assets.hullMetalNormal,
    roughnessMap: mobileFastMode ? null : assets.hullMetalRoughness,
    color: new THREE14.Color(4149884),
    metalness: 0.48,
    roughness: 0.34,
    emissive: new THREE14.Color(1910612),
    emissiveIntensity: 0.65
  });
  const cyanNeonMat = new THREE14.MeshStandardMaterial({
    color: 59647,
    emissive: 59647,
    emissiveIntensity: 1.35,
    roughness: 0.18,
    metalness: 0.1,
    side: THREE14.DoubleSide
  });
  const magentaNeonMat = new THREE14.MeshStandardMaterial({
    color: 16720530,
    emissive: 16720530,
    emissiveIntensity: 1.4,
    roughness: 0.18,
    metalness: 0.1,
    side: THREE14.DoubleSide
  });
  const amberNeonMat = new THREE14.MeshStandardMaterial({
    color: 16758531,
    emissive: 16752412,
    emissiveIntensity: 1.35,
    roughness: 0.2,
    metalness: 0.1,
    side: THREE14.DoubleSide
  });
  injectEmpTunnelShader(floorMat, empUniforms, "floor", "trench-emp-surface-floor");
  injectEmpTunnelShader(wallMat, empUniforms, "surface", "trench-emp-surface-wall");
  injectEmpTunnelShader(wallDoubleMat, empUniforms, "surface", "trench-emp-surface-wall2");
  injectEmpTunnelShader(darkArmorMat, empUniforms, "surface", "trench-emp-surface-armor");
  injectEmpTunnelShader(monolithMat, empUniforms, "surface", "trench-emp-surface-monolith");
  injectEmpTunnelShader(cyanNeonMat, empUniforms, "neon", "trench-emp-neon-cyan");
  injectEmpTunnelShader(magentaNeonMat, empUniforms, "neon", "trench-emp-neon-magenta");
  injectEmpTunnelShader(amberNeonMat, empUniforms, "neon", "trench-emp-neon-amber");
  return {
    floorMat,
    wallMat,
    wallDoubleMat,
    darkArmorMat,
    monolithMat,
    cyanNeonMat,
    magentaNeonMat,
    amberNeonMat,
    empUniforms,
    mobileFastMode
  };
}
var IDENTITY_QUAT = new THREE14.Quaternion();
var ModularTrenchSegment = class {
  type;
  group = new THREE14.Group();
  sStart = 0;
  sEnd = SEG_LEN;
  lofted = [];
  props = [];
  floatingProps = [];
  // Reusable scratch buffers for zero-GC curve placement
  sliceSamples = [];
  originPos = new THREE14.Vector3();
  tmpPos = new THREE14.Vector3();
  tmpRight = new THREE14.Vector3();
  tmpUp = new THREE14.Vector3();
  tmpFwd = new THREE14.Vector3();
  tmpQuat = new THREE14.Quaternion();
  mobileFastMode;
  constructor(type, mats) {
    this.type = type;
    this.mobileFastMode = Boolean(mats.mobileFastMode);
    for (let i = 0; i <= SEG_SLICES; i++) {
      this.sliceSamples.push({
        relPos: new THREE14.Vector3(),
        right: new THREE14.Vector3(1, 0, 0),
        up: new THREE14.Vector3(0, 1, 0),
        forward: new THREE14.Vector3(0, 0, -1)
      });
    }
    this.addUniversalTransitionCollar(mats);
    switch (type) {
      case "hex_vault":
        this.buildHexVault(mats);
        break;
      case "open_canyon":
        this.buildOpenCanyon(mats);
        break;
      case "split_bridge":
        this.buildSplitBridge(mats);
        break;
      case "cyber_ribs":
        this.buildCyberRibs(mats);
        break;
      case "monolith_pillars":
        this.buildMonolithPillars(mats);
        break;
      case "data_trench":
        this.buildDataTrench(mats);
        break;
      case "neon_spire_canyon":
        this.buildNeonSpireCanyon(mats);
        break;
      case "core_reactor_conduit":
        this.buildCoreReactorConduit(mats);
        break;
      case "shattered_void_bridge":
        this.buildShatteredVoidBridge(mats);
        break;
    }
  }
  /**
   * Adds a lofted curved surface along the segment length from a 2D cross-section polyline.
   * Winding `(a, d, b), (d, c, b)` faces inward for CCW cross-section profiles
   * (floor L->R, right wall B->T, ceiling R->L, left wall T->B).
   */
  addLoft(profilePts, material, uTileMeters = 6, vTileMeters = 6, receiveShadow = true) {
    const slices = SEG_SLICES;
    const nPts = profilePts.length;
    const vertCount = (slices + 1) * nPts;
    const positions = new Float32Array(vertCount * 3);
    const uvs = new Float32Array(vertCount * 2);
    const cumProfile = [0];
    for (let j = 1; j < nPts; j++) {
      const dx = profilePts[j][0] - profilePts[j - 1][0];
      const dy = profilePts[j][1] - profilePts[j - 1][1];
      cumProfile.push(cumProfile[j - 1] + Math.hypot(dx, dy));
    }
    for (let i = 0; i <= slices; i++) {
      const uFrac = i / slices;
      const longitudinalMeters = uFrac * SEG_LEN;
      for (let j = 0; j < nPts; j++) {
        const idx = i * nPts + j;
        uvs[idx * 2] = cumProfile[j] / uTileMeters;
        uvs[idx * 2 + 1] = longitudinalMeters / vTileMeters;
      }
    }
    const indices = [];
    for (let i = 0; i < slices; i++) {
      for (let j = 0; j < nPts - 1; j++) {
        const a = i * nPts + j;
        const b = (i + 1) * nPts + j;
        const c = (i + 1) * nPts + (j + 1);
        const d = i * nPts + (j + 1);
        indices.push(a, d, b, d, c, b);
      }
    }
    const geo = new THREE14.BufferGeometry();
    geo.setAttribute("position", new THREE14.BufferAttribute(positions, 3));
    geo.setAttribute("uv", new THREE14.BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    const mesh = new THREE14.Mesh(geo, material);
    mesh.receiveShadow = receiveShadow && !this.mobileFastMode;
    mesh.frustumCulled = false;
    this.group.add(mesh);
    this.lofted.push({ mesh, geo, profilePts, slices });
  }
  /**
   * Adds a continuous neon ribbon strip along the curve at (lx, ly) with half-width hw and half-height hh.
   */
  addNeonRail(lx, ly, hw, hh, material) {
    const profile = hw >= hh ? [
      [lx - hw, ly],
      [lx + hw, ly]
    ] : [
      [lx, ly - hh],
      [lx, ly + hh]
    ];
    this.addLoft(profile, material, 2, 2, false);
  }
  addAnchoredProp(obj, u, lx, ly, baseQuat = IDENTITY_QUAT, floatAmp = 0, floatSpeed = 0, floatPhase = 0, rotZSpeed = 0, waterfall = false) {
    obj.traverse((child) => {
      if (child.isMesh) {
        child.frustumCulled = false;
      }
    });
    this.group.add(obj);
    const entry = {
      obj,
      u,
      lx,
      ly,
      baseQuat: baseQuat.clone(),
      floatAmp,
      floatSpeed,
      floatPhase,
      rotZSpeed,
      waterfall,
      placedBasePos: new THREE14.Vector3(),
      placedUp: new THREE14.Vector3(0, 1, 0)
    };
    this.props.push(entry);
    if (floatAmp > 0 || rotZSpeed !== 0 || waterfall) {
      this.floatingProps.push(entry);
    }
  }
  /**
   * Universal structural docking collar at u=0 so any two adjacent segment types
   * stitch together cleanly with matching floor width, armored corner stanchions, and neon trim.
   */
  addUniversalTransitionCollar(mats) {
    const collar = new THREE14.Group();
    const W = TRENCH_HALF_W;
    const H = TRENCH_HALF_H;
    const floorBeam = new THREE14.Mesh(
      new THREE14.BoxGeometry(W * 2 + 0.9, 0.36, 0.72),
      mats.darkArmorMat
    );
    floorBeam.position.set(0, -H - 0.14, 0);
    collar.add(floorBeam);
    const floorGlow = new THREE14.Mesh(
      new THREE14.BoxGeometry(W * 1.92, 0.08, 0.16),
      mats.cyanNeonMat
    );
    floorGlow.position.set(0, -H + 0.05, 0);
    collar.add(floorGlow);
    const postGeo = new THREE14.BoxGeometry(0.68, 3.2, 0.85);
    const chevronGeo = new THREE14.BoxGeometry(0.14, 2.4, 0.2);
    for (const s of [-1, 1]) {
      const post = new THREE14.Mesh(postGeo, mats.darkArmorMat);
      post.position.set(s * (W + 0.25), -H + 1.5, 0);
      collar.add(post);
      const strip = new THREE14.Mesh(chevronGeo, mats.magentaNeonMat);
      strip.position.set(s * (W - 0.06), -H + 1.5, 0.36);
      collar.add(strip);
    }
    this.addAnchoredProp(collar, 0, 0, 0);
  }
  /**
   * Shared continuous floor deck & lower guide rails that keep the trench floor unbroken across all segments.
   */
  addStandardFloorDeck(mats) {
    const W = TRENCH_HALF_W;
    const H = TRENCH_HALF_H;
    this.addLoft(
      [
        [-W, -H],
        [W, -H]
      ],
      mats.floorMat,
      6.4,
      6.4,
      true
    );
    for (const s of [-1, 1]) {
      this.addNeonRail(s * (W - 0.22), -H + 0.14, 0.14, 0.04, mats.cyanNeonMat);
    }
  }
  // =========================================================================
  // 1. HEXAGONAL VAULTS
  // Enclosed 6-sided metallic/neon-trimmed tunnel with angled bulkheads
  // =========================================================================
  buildHexVault(mats) {
    const W = TRENCH_HALF_W;
    const H = TRENCH_HALF_H;
    const midW = W + 1.85;
    const topW = 5.6;
    const topY = H + 1.35;
    this.addStandardFloorDeck(mats);
    this.addLoft(
      [
        [W, -H],
        [midW, 0],
        [topW, topY],
        [1.1, topY]
      ],
      mats.wallMat,
      6,
      6,
      true
    );
    this.addLoft(
      [
        [-1.1, topY],
        [-topW, topY],
        [-midW, 0],
        [-W, -H]
      ],
      mats.wallMat,
      6,
      6,
      true
    );
    this.addLoft(
      [
        [1.1, topY],
        [1.1, topY + 0.9],
        [-1.1, topY + 0.9],
        [-1.1, topY]
      ],
      mats.darkArmorMat,
      4,
      6,
      false
    );
    this.addNeonRail(0, topY + 0.78, 0.45, 0.04, mats.cyanNeonMat);
    for (const s of [-1, 1]) {
      this.addNeonRail(s * (midW - 0.18), 0, 0.04, 0.16, mats.magentaNeonMat);
      this.addNeonRail(s * (topW - 0.12), topY - 0.12, 0.14, 0.04, mats.cyanNeonMat);
    }
    const bulkheadU = [0.2, 0.5, 0.8];
    bulkheadU.forEach((u, idx) => {
      const frame = new THREE14.Group();
      const neonMat = idx % 2 === 0 ? mats.cyanNeonMat : mats.magentaNeonMat;
      const makeStrut = (x1, y1, x2, y2, thickness = 0.52, depth = 0.78, addNeon = true) => {
        const dx = x2 - x1;
        const dy = y2 - y1;
        const len = Math.hypot(dx, dy);
        const angle = Math.atan2(dy, dx);
        const cx = (x1 + x2) * 0.5;
        const cy = (y1 + y2) * 0.5;
        const bar = new THREE14.Mesh(
          new THREE14.BoxGeometry(len + 0.25, thickness, depth),
          mats.darkArmorMat
        );
        bar.position.set(cx, cy, 0);
        bar.rotation.z = angle;
        frame.add(bar);
        if (addNeon) {
          const nx = -dy / len;
          const ny = dx / len;
          const strip = new THREE14.Mesh(
            new THREE14.BoxGeometry(len - 0.3, 0.09, 0.18),
            neonMat
          );
          strip.position.set(cx + nx * (thickness * 0.52), cy + ny * (thickness * 0.52), 0.26);
          strip.rotation.z = angle;
          frame.add(strip);
        }
      };
      makeStrut(W - 0.15, -H + 0.1, midW - 0.25, 0);
      makeStrut(midW - 0.25, 0, topW - 0.1, topY - 0.15);
      makeStrut(topW - 0.1, topY - 0.15, -topW + 0.1, topY - 0.15);
      makeStrut(-topW + 0.1, topY - 0.15, -midW + 0.25, 0);
      makeStrut(-midW + 0.25, 0, -W + 0.15, -H + 0.1);
      this.addAnchoredProp(frame, u, 0, 0);
    });
  }
  // =========================================================================
  // 2. OPEN-SKY CANYONS
  // Tall, dramatic trench walls open to the starfield above, with rim lighting
  // and recessed paneling
  // =========================================================================
  buildOpenCanyon(mats) {
    const W = TRENCH_HALF_W;
    const H = TRENCH_HALF_H;
    const recessW = W + 1.15;
    const topY = 12.6;
    this.addStandardFloorDeck(mats);
    this.addLoft(
      [
        [W, -H],
        [W, -1.6],
        [recessW, -1.1],
        [recessW, 4.4],
        [W + 0.25, 4.9],
        [W + 0.25, topY],
        [W + 1.6, topY + 0.5]
      ],
      mats.wallMat,
      6.2,
      6.2,
      true
    );
    this.addLoft(
      [
        [-W - 1.6, topY + 0.5],
        [-W - 0.25, topY],
        [-W - 0.25, 4.9],
        [-recessW, 4.4],
        [-recessW, -1.1],
        [-W, -1.6],
        [-W, -H]
      ],
      mats.wallMat,
      6.2,
      6.2,
      true
    );
    for (const s of [-1, 1]) {
      this.addNeonRail(s * (W + 0.12), topY - 0.15, 0.06, 0.22, mats.cyanNeonMat);
      this.addNeonRail(s * (recessW - 0.14), 1.65, 0.05, 0.16, mats.magentaNeonMat);
      this.addNeonRail(s * (W - 0.08), 4.9, 0.05, 0.12, mats.cyanNeonMat);
    }
    const pilasterU = [0.18, 0.5, 0.82];
    const pilasterGeo = new THREE14.BoxGeometry(0.95, topY + H - 0.6, 1.35);
    const slitGeo = new THREE14.BoxGeometry(0.12, 8.8, 0.22);
    const capGeo = new THREE14.BoxGeometry(1.5, 0.45, 1.75);
    pilasterU.forEach((u, idx) => {
      const pair = new THREE14.Group();
      const slitMat = idx % 2 === 0 ? mats.magentaNeonMat : mats.cyanNeonMat;
      for (const s of [-1, 1]) {
        const pil = new THREE14.Mesh(pilasterGeo, mats.darkArmorMat);
        pil.position.set(s * (W + 0.42), (topY - H) * 0.5, 0);
        pair.add(pil);
        const slit = new THREE14.Mesh(slitGeo, slitMat);
        slit.position.set(s * (W - 0.06), 2.4, 0.48);
        pair.add(slit);
        const cap = new THREE14.Mesh(capGeo, mats.darkArmorMat);
        cap.position.set(s * (W + 0.55), topY + 0.15, 0);
        pair.add(cap);
      }
      this.addAnchoredProp(pair, u, 0, 0);
    });
  }
  // =========================================================================
  // 3. SPLIT-LEVEL BRIDGES
  // Multi-tiered walkways/decking with upper/lower side ledges & glowing
  // under-deck conduits
  // =========================================================================
  buildSplitBridge(mats) {
    const W = TRENCH_HALF_W;
    const H = TRENCH_HALF_H;
    this.addLoft(
      [
        [-W, -H],
        [-3.1, -H],
        [-2.7, -H - 0.72],
        [2.7, -H - 0.72],
        [3.1, -H],
        [W, -H]
      ],
      mats.floorMat,
      6,
      6,
      true
    );
    this.addNeonRail(-1.45, -H - 0.56, 0.22, 0.05, mats.cyanNeonMat);
    this.addNeonRail(1.45, -H - 0.56, 0.22, 0.05, mats.cyanNeonMat);
    this.addNeonRail(0, -H - 0.62, 0.14, 0.05, mats.magentaNeonMat);
    this.addLoft(
      [
        [W, -H],
        [W + 1.2, -H + 0.4],
        [W + 1.2, 7.6]
      ],
      mats.wallMat,
      6,
      6,
      true
    );
    this.addLoft(
      [
        [-W - 1.2, 7.6],
        [-W - 1.2, -H + 0.4],
        [-W, -H]
      ],
      mats.wallMat,
      6,
      6,
      true
    );
    for (const s of [-1, 1]) {
      const innerX = s * (W - 0.85);
      const outerX = s * (W + 1.15);
      const lowerProfile = s > 0 ? [
        [outerX, -2.65],
        [innerX, -2.65],
        [innerX, -2.2],
        [outerX, -2.2]
      ] : [
        [outerX, -2.2],
        [innerX, -2.2],
        [innerX, -2.65],
        [outerX, -2.65]
      ];
      this.addLoft(lowerProfile, mats.wallDoubleMat, 4, 5, true);
      this.addNeonRail(innerX - s * 0.04, -2.22, 0.05, 0.12, mats.cyanNeonMat);
      this.addNeonRail(s * (W + 0.15), -2.74, 0.16, 0.05, mats.magentaNeonMat);
      const upperProfile = s > 0 ? [
        [outerX, 2.35],
        [innerX, 2.35],
        [innerX, 2.82],
        [outerX, 2.82]
      ] : [
        [outerX, 2.82],
        [innerX, 2.82],
        [innerX, 2.35],
        [outerX, 2.35]
      ];
      this.addLoft(upperProfile, mats.wallDoubleMat, 4, 5, true);
      this.addNeonRail(innerX - s * 0.04, 2.82, 0.05, 0.14, mats.amberNeonMat);
      this.addNeonRail(s * (W + 0.15), 2.26, 0.18, 0.05, mats.cyanNeonMat);
    }
    const strutGeo = new THREE14.BoxGeometry(1.9, 0.26, 0.42);
    for (const u of [0.22, 0.5, 0.78]) {
      const struts = new THREE14.Group();
      for (const s of [-1, 1]) {
        for (const deckY of [-2.65, 2.35]) {
          const st = new THREE14.Mesh(strutGeo, mats.darkArmorMat);
          st.position.set(s * (W + 0.2), deckY - 0.75, 0);
          st.rotation.z = s * 0.65;
          struts.add(st);
        }
      }
      this.addAnchoredProp(struts, u, 0, 0);
    }
    const skyBridge = new THREE14.Group();
    const deck = new THREE14.Mesh(
      new THREE14.BoxGeometry(W * 2 + 2.6, 0.75, 3.8),
      mats.darkArmorMat
    );
    deck.position.set(0, 7.05, 0);
    skyBridge.add(deck);
    for (const zOff of [-1.2, 0, 1.2]) {
      const pipe = new THREE14.Mesh(
        new THREE14.BoxGeometry(W * 2 + 1.4, 0.14, 0.18),
        zOff === 0 ? mats.magentaNeonMat : mats.cyanNeonMat
      );
      pipe.position.set(0, 6.62, zOff);
      skyBridge.add(pipe);
    }
    for (const zOff of [-1.85, 1.85]) {
      const rail = new THREE14.Mesh(
        new THREE14.BoxGeometry(W * 2 + 2.2, 0.55, 0.14),
        mats.darkArmorMat
      );
      rail.position.set(0, 7.65, zOff);
      skyBridge.add(rail);
    }
    this.addAnchoredProp(skyBridge, 0.5, 0, 0);
  }
  // =========================================================================
  // 4. CANTILEVERED CYBER RIBS
  // Repeating structural neon-edged ribs and overhanging brackets jutting
  // inward from the canyon walls
  // =========================================================================
  buildCyberRibs(mats) {
    const W = TRENCH_HALF_W;
    const H = TRENCH_HALF_H;
    const wallTopY = 5.6;
    this.addStandardFloorDeck(mats);
    this.addLoft(
      [
        [W, -H],
        [W + 0.35, wallTopY]
      ],
      mats.wallMat,
      6,
      6,
      true
    );
    this.addLoft(
      [
        [-W - 0.35, wallTopY],
        [-W, -H]
      ],
      mats.wallMat,
      6,
      6,
      true
    );
    for (const s of [-1, 1]) {
      this.addNeonRail(s * (W + 0.05), 0.1, 0.05, 0.14, mats.magentaNeonMat);
    }
    const ribU = [0.1, 0.3, 0.5, 0.7, 0.9];
    const spineGeo = new THREE14.BoxGeometry(0.75, H * 2 + 1.8, 0.88);
    const cantileverGeo = new THREE14.BoxGeometry(5.1, 0.62, 0.78);
    const kneeGeo = new THREE14.BoxGeometry(2.6, 0.42, 0.64);
    const edgeBladeGeo = new THREE14.BoxGeometry(4.9, 0.11, 0.2);
    const tipCapGeo = new THREE14.BoxGeometry(0.32, 0.9, 0.82);
    ribU.forEach((u, idx) => {
      const ribPair = new THREE14.Group();
      const neonMat = idx % 2 === 0 ? mats.cyanNeonMat : mats.magentaNeonMat;
      for (const s of [-1, 1]) {
        const spine = new THREE14.Mesh(spineGeo, mats.darkArmorMat);
        spine.position.set(s * (W + 0.15), 0.6, 0);
        ribPair.add(spine);
        const knee = new THREE14.Mesh(kneeGeo, mats.darkArmorMat);
        knee.position.set(s * (W - 0.72), 4.75, 0);
        knee.rotation.z = s * 0.68;
        ribPair.add(knee);
        const arm = new THREE14.Mesh(cantileverGeo, mats.darkArmorMat);
        arm.position.set(s * (W - 2.15), 6.25, 0);
        arm.rotation.z = s * 0.14;
        ribPair.add(arm);
        const blade = new THREE14.Mesh(edgeBladeGeo, neonMat);
        blade.position.set(s * (W - 2.18), 5.88, 0.24);
        blade.rotation.z = s * 0.14;
        ribPair.add(blade);
        const tip = new THREE14.Mesh(tipCapGeo, neonMat);
        tip.position.set(s * (W - 4.55), 5.95, 0);
        ribPair.add(tip);
        const spineGlow = new THREE14.Mesh(
          new THREE14.BoxGeometry(0.11, 5.2, 0.18),
          neonMat
        );
        spineGlow.position.set(s * (W - 0.24), -1.8, 0.34);
        ribPair.add(spineGlow);
      }
      this.addAnchoredProp(ribPair, u, 0, 0);
    });
  }
  // =========================================================================
  // 5. FLOATING MONOLITH PILLARS
  // Sleek open-flank causeway flanked by detached vertical neon-etched
  // obelisks/pillars hovering beside the trench path
  // =========================================================================
  buildMonolithPillars(mats) {
    const W = TRENCH_HALF_W;
    const H = TRENCH_HALF_H;
    this.addStandardFloorDeck(mats);
    this.addLoft(
      [
        [W, -H],
        [W + 0.55, -H + 1.55],
        [W + 1.35, -H + 1.55],
        [W + 1.65, -H - 1.2]
      ],
      mats.wallDoubleMat,
      5,
      5,
      true
    );
    this.addLoft(
      [
        [-W - 1.65, -H - 1.2],
        [-W - 1.35, -H + 1.55],
        [-W - 0.55, -H + 1.55],
        [-W, -H]
      ],
      mats.wallDoubleMat,
      5,
      5,
      true
    );
    for (const s of [-1, 1]) {
      this.addNeonRail(s * (W + 0.52), -H + 1.62, 0.16, 0.05, mats.magentaNeonMat);
      this.addNeonRail(s * (W + 1.25), -H + 1.62, 0.1, 0.05, mats.cyanNeonMat);
    }
    const configs = [
      { u: 0.16, side: -1, xDist: 11.4, yCenter: 2.2, height: 17.5, width: 2.3, cyan: true, phase: 0 },
      { u: 0.24, side: 1, xDist: 12.6, yCenter: 3.4, height: 20.5, width: 2.6, cyan: false, phase: 1.4 },
      { u: 0.5, side: -1, xDist: 13, yCenter: 4, height: 22, width: 2.8, cyan: false, phase: 2.6 },
      { u: 0.56, side: 1, xDist: 11.2, yCenter: 1.6, height: 16.5, width: 2.2, cyan: true, phase: 3.9 },
      { u: 0.82, side: -1, xDist: 11.8, yCenter: 2.8, height: 19, width: 2.5, cyan: true, phase: 5.1 },
      { u: 0.88, side: 1, xDist: 12.4, yCenter: 3.2, height: 18.5, width: 2.4, cyan: false, phase: 0.8 }
    ];
    for (const cfg of configs) {
      const pillar = new THREE14.Group();
      const primaryNeon = cfg.cyan ? mats.cyanNeonMat : mats.magentaNeonMat;
      const secondaryNeon = cfg.cyan ? mats.magentaNeonMat : mats.cyanNeonMat;
      const shaft = new THREE14.Mesh(
        new THREE14.CylinderGeometry(cfg.width * 0.42, cfg.width * 0.56, cfg.height, 4),
        mats.monolithMat
      );
      shaft.rotation.y = Math.PI / 4;
      pillar.add(shaft);
      const topCap = new THREE14.Mesh(
        new THREE14.ConeGeometry(cfg.width * 0.42, 2.2, 4),
        mats.darkArmorMat
      );
      topCap.rotation.y = Math.PI / 4;
      topCap.position.y = cfg.height * 0.5 + 1.1;
      pillar.add(topCap);
      const botCap = new THREE14.Mesh(
        new THREE14.ConeGeometry(cfg.width * 0.56, 2, 4),
        mats.darkArmorMat
      );
      botCap.rotation.y = Math.PI / 4;
      botCap.rotation.z = Math.PI;
      botCap.position.y = -cfg.height * 0.5 - 1;
      pillar.add(botCap);
      const innerFaceX = -cfg.side * (cfg.width * 0.38);
      const etchMain = new THREE14.Mesh(
        new THREE14.BoxGeometry(0.14, cfg.height * 0.82, 0.22),
        primaryNeon
      );
      etchMain.position.set(innerFaceX, 0, 0);
      pillar.add(etchMain);
      for (const bandY of [-cfg.height * 0.28, 0, cfg.height * 0.28]) {
        const band = new THREE14.Mesh(
          new THREE14.BoxGeometry(cfg.width * 0.82, 0.16, cfg.width * 0.82),
          bandY === 0 ? secondaryNeon : primaryNeon
        );
        band.position.y = bandY;
        pillar.add(band);
      }
      const halo = new THREE14.Mesh(
        new THREE14.TorusGeometry(cfg.width * 0.72, 0.08, 8, 24),
        primaryNeon
      );
      halo.rotation.x = Math.PI / 2;
      halo.position.y = cfg.height * 0.38;
      pillar.add(halo);
      this.addAnchoredProp(
        pillar,
        cfg.u,
        cfg.side * cfg.xDist,
        cfg.yCenter,
        IDENTITY_QUAT,
        0.72,
        1.25 + cfg.phase % 0.5,
        cfg.phase
      );
    }
  }
  // =========================================================================
  // SECTOR 1: DATA TRENCH
  // Classic open-sky starfield corridor with glowing circuit floor & rim rails
  // =========================================================================
  buildDataTrench(mats) {
    this.buildOpenCanyon(mats);
    const H = TRENCH_HALF_H;
    this.addNeonRail(-2.6, -H + 0.06, 0.1, 0.03, mats.cyanNeonMat);
    this.addNeonRail(2.6, -H + 0.06, 0.1, 0.03, mats.cyanNeonMat);
    this.addNeonRail(0, -H + 0.06, 0.08, 0.03, mats.magentaNeonMat);
  }
  // =========================================================================
  // SECTOR 2: NEON SPIRE CANYON
  // Tall dark monolith walls framing a narrow strip of sky, lined with pulsing
  // magenta server stacks and vertical cyan data waterfalls
  // =========================================================================
  buildNeonSpireCanyon(mats) {
    const W = TRENCH_HALF_W;
    const H = TRENCH_HALF_H;
    const topY = 16.5;
    this.addStandardFloorDeck(mats);
    this.addLoft(
      [
        [W, -H],
        [W + 0.3, 3],
        [W - 1.4, topY],
        [W + 1.2, topY + 0.6]
      ],
      mats.monolithMat,
      5.5,
      5.5,
      true
    );
    this.addLoft(
      [
        [-W - 1.2, topY + 0.6],
        [-W + 1.4, topY],
        [-W - 0.3, 3],
        [-W, -H]
      ],
      mats.monolithMat,
      5.5,
      5.5,
      true
    );
    for (const s of [-1, 1]) {
      this.addNeonRail(s * (W - 1.35), topY - 0.15, 0.1, 0.24, mats.cyanNeonMat);
      this.addNeonRail(s * (W - 0.1), -H + 0.9, 0.08, 0.14, mats.magentaNeonMat);
    }
    const stackU = [0.16, 0.48, 0.8];
    const rackGeo = new THREE14.BoxGeometry(1.1, 13, 2.2);
    const bladeGeo = new THREE14.BoxGeometry(0.16, 0.24, 1.85);
    const fallGeo = new THREE14.BoxGeometry(0.14, 14.2, 0.42);
    stackU.forEach((u, idx) => {
      const bay = new THREE14.Group();
      for (const s of [-1, 1]) {
        const rack = new THREE14.Mesh(rackGeo, mats.darkArmorMat);
        rack.position.set(s * (W + 0.2), 1.8, 0);
        bay.add(rack);
        for (let b = 0; b < 7; b++) {
          const led = new THREE14.Mesh(bladeGeo, mats.magentaNeonMat);
          led.position.set(s * (W - 0.32), -3.2 + b * 1.75, 0);
          bay.add(led);
        }
      }
      this.addAnchoredProp(bay, u, 0, 0);
      const fallGroup = new THREE14.Group();
      for (const s of [-1, 1]) {
        const streamA = new THREE14.Mesh(fallGeo, mats.cyanNeonMat);
        streamA.position.set(s * (W - 0.18), 2.2, 1.6);
        fallGroup.add(streamA);
        const streamB = new THREE14.Mesh(fallGeo, mats.cyanNeonMat);
        streamB.position.set(s * (W - 0.18), 2.2, -1.6);
        fallGroup.add(streamB);
      }
      this.addAnchoredProp(fallGroup, u, 0, 0, IDENTITY_QUAT, 0.9, 4.2, idx * 1.7, 0, true);
    });
  }
  // =========================================================================
  // SECTOR 3: CORE REACTOR CONDUIT
  // Enclosed 8-sided (octagonal) rotating tunnel rings with suspended central
  // energy pillars that the player weaves around
  // =========================================================================
  buildCoreReactorConduit(mats) {
    const W = TRENCH_HALF_W;
    const H = TRENCH_HALF_H;
    const R = 9.4;
    this.addStandardFloorDeck(mats);
    const octoRight = [
      [W, -H],
      [R, -1.8],
      [R, 2.2],
      [4.8, H + 1.8],
      [0, H + 2.4]
    ];
    const octoLeft = [
      [0, H + 2.4],
      [-4.8, H + 1.8],
      [-R, 2.2],
      [-R, -1.8],
      [-W, -H]
    ];
    this.addLoft(octoRight, mats.wallMat, 5.5, 5.5, true);
    this.addLoft(octoLeft, mats.wallMat, 5.5, 5.5, true);
    this.addNeonRail(0, H + 2.25, 0.35, 0.06, mats.amberNeonMat);
    for (const s of [-1, 1]) {
      this.addNeonRail(s * (R - 0.14), 0.2, 0.06, 0.2, mats.cyanNeonMat);
    }
    const ringU = [0.22, 0.54, 0.84];
    ringU.forEach((u, idx) => {
      const octRing = new THREE14.Group();
      const sides = 8;
      const rad = 8.4;
      const segLen = 2 * rad * Math.sin(Math.PI / sides) + 0.35;
      const strutGeo = new THREE14.BoxGeometry(segLen, 0.48, 0.65);
      const trimGeo = new THREE14.BoxGeometry(segLen - 0.3, 0.1, 0.2);
      const neonMat = idx % 2 === 0 ? mats.cyanNeonMat : mats.magentaNeonMat;
      for (let k = 0; k < sides; k++) {
        const ang = k / sides * Math.PI * 2 + Math.PI / 8;
        const cx = Math.cos(ang) * rad;
        const cy = Math.sin(ang) * (rad * 0.72) + 0.8;
        const bar = new THREE14.Mesh(strutGeo, mats.darkArmorMat);
        bar.position.set(cx, cy, 0);
        bar.rotation.z = ang + Math.PI / 2;
        octRing.add(bar);
        const trim = new THREE14.Mesh(trimGeo, neonMat);
        trim.position.set(cx * 0.94, cy * 0.94, 0.28);
        trim.rotation.z = ang + Math.PI / 2;
        octRing.add(trim);
      }
      const rotSpeed = (idx % 2 === 0 ? 1 : -1) * (0.42 + idx * 0.12);
      this.addAnchoredProp(octRing, u, 0, 0, IDENTITY_QUAT, 0, 0, idx * 1.1, rotSpeed);
    });
    const pillarConfigs = [
      { u: 0.35, x: -2.4, y: 1.6, neon: mats.amberNeonMat },
      { u: 0.72, x: 2.6, y: -1.1, neon: mats.cyanNeonMat }
    ];
    for (const pc of pillarConfigs) {
      const pylon = new THREE14.Group();
      const core = new THREE14.Mesh(new THREE14.CylinderGeometry(0.42, 0.42, 6.2, 8), mats.darkArmorMat);
      pylon.add(core);
      const energy = new THREE14.Mesh(new THREE14.CylinderGeometry(0.18, 0.18, 6.6, 8), pc.neon);
      pylon.add(energy);
      for (const ry of [-2.2, 0, 2.2]) {
        const collar = new THREE14.Mesh(new THREE14.TorusGeometry(0.68, 0.08, 8, 16), mats.magentaNeonMat);
        collar.rotation.x = Math.PI * 0.5;
        collar.position.y = ry;
        pylon.add(collar);
      }
      this.addAnchoredProp(pylon, pc.u, pc.x, pc.y, IDENTITY_QUAT, 0.45, 2.2, pc.u * 6);
    }
  }
  // =========================================================================
  // SECTOR 4: SHATTERED VOID BRIDGE
  // Broken floating floor slab segments suspended over an endless starry abyss
  // where enemies can swoop upward from underneath the track
  // =========================================================================
  buildShatteredVoidBridge(mats) {
    const W = TRENCH_HALF_W;
    const H = TRENCH_HALF_H;
    for (const s of [-1, 1]) {
      this.addNeonRail(s * (W - 0.15), -H + 0.12, 0.12, 0.05, mats.magentaNeonMat);
      this.addNeonRail(s * (W + 1.1), -H - 0.8, 0.08, 0.04, mats.cyanNeonMat);
    }
    const slabs = [
      { u: 0.16, lx: -2.4, ly: -H - 0.05, w: 6.8, len: 5.2, tiltZ: 0.05, tiltX: -0.04, ph: 0 },
      { u: 0.42, lx: 2.8, ly: -H - 0.15, w: 7.4, len: 5.6, tiltZ: -0.06, tiltX: 0.03, ph: 1.8 },
      { u: 0.72, lx: -0.4, ly: -H + 0.05, w: 8.6, len: 4.8, tiltZ: 0.03, tiltX: -0.02, ph: 3.4 }
    ];
    for (const sl of slabs) {
      const slabGroup = new THREE14.Group();
      const deck = new THREE14.Mesh(
        new THREE14.BoxGeometry(sl.w, 0.42, sl.len),
        mats.floorMat
      );
      slabGroup.add(deck);
      const frontEdge = new THREE14.Mesh(
        new THREE14.BoxGeometry(sl.w + 0.12, 0.12, 0.16),
        mats.cyanNeonMat
      );
      frontEdge.position.set(0, 0.18, sl.len * 0.5);
      slabGroup.add(frontEdge);
      const backEdge = new THREE14.Mesh(
        new THREE14.BoxGeometry(sl.w + 0.12, 0.12, 0.16),
        mats.magentaNeonMat
      );
      backEdge.position.set(0, 0.18, -sl.len * 0.5);
      slabGroup.add(backEdge);
      const coreUnder = new THREE14.Mesh(
        new THREE14.BoxGeometry(sl.w * 0.5, 0.16, sl.len * 0.5),
        mats.amberNeonMat
      );
      coreUnder.position.y = -0.28;
      slabGroup.add(coreUnder);
      const q = new THREE14.Quaternion().setFromEuler(new THREE14.Euler(sl.tiltX, 0, sl.tiltZ));
      this.addAnchoredProp(slabGroup, sl.u, sl.lx, sl.ly, q, 0.34, 1.8, sl.ph);
    }
    for (const [u, s, yOff] of [
      [0.25, -1, 1.5],
      [0.6, 1, -2.2],
      [0.85, -1, -1.4]
    ]) {
      const shard = new THREE14.Group();
      const col = new THREE14.Mesh(new THREE14.BoxGeometry(1.6, 8.5, 1.6), mats.monolithMat);
      shard.add(col);
      const glow = new THREE14.Mesh(new THREE14.BoxGeometry(0.18, 7.6, 0.24), mats.cyanNeonMat);
      glow.position.x = -s * 0.82;
      shard.add(glow);
      this.addAnchoredProp(shard, u, s * (W + 3.2), yOff, IDENTITY_QUAT, 0.65, 1.35, u * 5);
    }
  }
  /**
   * Deforms all lofted meshes and places all anchored props along `curve` from `sStart` to `sStart + SEG_LEN`.
   * Executes in-place on pre-allocated typed arrays (zero runtime allocations).
   */
  placeOnCurve(sStart, curve) {
    this.sStart = sStart;
    this.sEnd = sStart + SEG_LEN;
    curve.evalGlobalFrame(
      sStart,
      this.originPos,
      this.tmpRight,
      this.tmpUp,
      this.tmpFwd
    );
    this.group.position.copy(this.originPos);
    this.group.quaternion.identity();
    for (let i = 0; i <= SEG_SLICES; i++) {
      const s = sStart + i / SEG_SLICES * SEG_LEN;
      const sample = this.sliceSamples[i];
      curve.evalGlobalFrame(s, sample.relPos, sample.right, sample.up, sample.forward);
      sample.relPos.sub(this.originPos);
    }
    for (const entry of this.lofted) {
      const posAttr = entry.geo.getAttribute("position");
      const arr = posAttr.array;
      const pts = entry.profilePts;
      const nPts = pts.length;
      for (let i = 0; i <= entry.slices; i++) {
        const sample = this.sliceSamples[i];
        const rx = sample.right.x;
        const ry = sample.right.y;
        const rz = sample.right.z;
        const ux = sample.up.x;
        const uy = sample.up.y;
        const uz = sample.up.z;
        const px = sample.relPos.x;
        const py = sample.relPos.y;
        const pz = sample.relPos.z;
        for (let j = 0; j < nPts; j++) {
          const lx = pts[j][0];
          const ly = pts[j][1];
          const vIdx = (i * nPts + j) * 3;
          arr[vIdx] = px + lx * rx + ly * ux;
          arr[vIdx + 1] = py + lx * ry + ly * uy;
          arr[vIdx + 2] = pz + lx * rz + ly * uz;
        }
      }
      posAttr.needsUpdate = true;
      entry.geo.computeVertexNormals();
    }
    for (const prop of this.props) {
      const s = sStart + prop.u * SEG_LEN;
      curve.evalGlobalFrame(s, this.tmpPos, this.tmpRight, this.tmpUp, this.tmpFwd);
      this.tmpPos.sub(this.originPos);
      prop.placedBasePos.copy(this.tmpPos).addScaledVector(this.tmpRight, prop.lx).addScaledVector(this.tmpUp, prop.ly);
      prop.placedUp.copy(this.tmpUp);
      prop.obj.position.copy(prop.placedBasePos);
      curve.frameToQuaternion(this.tmpRight, this.tmpUp, this.tmpFwd, this.tmpQuat);
      prop.obj.quaternion.copy(this.tmpQuat).multiply(prop.baseQuat);
    }
  }
  /**
   * Animates floating monoliths, rotating octagonal Core Reactor rings, and cyan data waterfalls.
   */
  updateAnimatedProps(elapsed) {
    for (const prop of this.floatingProps) {
      if (prop.floatAmp > 0) {
        const offset = prop.waterfall ? ((-elapsed * prop.floatSpeed + prop.floatPhase) % 2 - 1) * prop.floatAmp : Math.sin(elapsed * prop.floatSpeed + prop.floatPhase) * prop.floatAmp;
        prop.obj.position.copy(prop.placedBasePos).addScaledVector(prop.placedUp, offset);
      }
      if (prop.rotZSpeed && prop.rotZSpeed !== 0) {
        prop.obj.rotation.z = elapsed * prop.rotZSpeed;
      }
    }
  }
};

// src/trench.ts
var WORMHOLE_DIST = 152;
var WORMHOLE_Z = -WORMHOLE_DIST;
var POOL_PARK_Y2 = -1e4;
var TrenchEnvironment = class {
  group = new THREE15.Group();
  curve = new TrenchCurve();
  wormholeMat;
  worldGroup = new THREE15.Group();
  wormholeGroup = new THREE15.Group();
  megastructures;
  starField;
  wormholeRings = [];
  wormholeLight;
  volumetricShafts = [];
  volumetricMat;
  hazePlanes = [];
  hazeMat;
  planarReflector = null;
  warpStreaksMesh;
  warpStreaksMat;
  warpStreakPositions;
  warpStreakCount;
  warpStreakDummy = new THREE15.Object3D();
  isDesktopQuality;
  isMobileFastMode;
  deviceType;
  mats;
  // Pooled scene/environment asset wrappers registered in EnvironmentPool (separate from enemies & projectiles)
  wormholeProp;
  warpStreaksProp;
  megastructuresProp;
  starFieldProp;
  envPool = null;
  registeredPools = /* @__PURE__ */ new WeakSet();
  activeSegments = [];
  activeSegmentCount;
  poolPerType;
  speedScale;
  travelS = 0;
  nextSpawnS = -SEG_LEN;
  seqIndex = 0;
  lastPickedType = "data_trench";
  sameTypeRun = 0;
  surgeIntensity = 0;
  currentSector = 1;
  warpIntensity = 0;
  // Curated opening showcase so players immediately see all 5 modular segment types
  openingSequence = [
    "open_canyon",
    "cyber_ribs",
    "hex_vault",
    "split_bridge",
    "monolith_pillars",
    "open_canyon",
    "hex_vault",
    "cyber_ribs",
    "monolith_pillars",
    "split_bridge"
  ];
  // Scratch objects for zero-allocation per-frame updates
  tmpPos = new THREE15.Vector3();
  tmpQuat = new THREE15.Quaternion();
  wormholeFrame = createCurveFrame();
  wormholeQuat = new THREE15.Quaternion();
  constructor(assets, options) {
    this.deviceType = options?.deviceType ?? "desktop";
    this.isDesktopQuality = this.deviceType === "desktop";
    this.isMobileFastMode = this.deviceType === "mobile" || this.deviceType === "ar";
    this.mats = createSharedTrenchMaterials(assets, this.isMobileFastMode);
    this.group.add(this.worldGroup);
    this.activeSegmentCount = options?.activeSegmentCount ?? (this.isMobileFastMode ? 6 : 9);
    this.poolPerType = options?.poolPerType ?? 3;
    this.speedScale = options?.speedScale ?? 1;
    const starCount = this.isMobileFastMode ? 550 : 1200;
    const starPos = new Float32Array(starCount * 3);
    const starCols = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(THREE15.MathUtils.clamp(Math.random() * 2 - 1, -1, 1));
      const r = 255 + Math.random() * 70;
      starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      starPos[i * 3 + 1] = r * Math.cos(phi);
      starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
      const c = Math.random();
      if (c < 0.45) {
        starCols[i * 3] = 0.4;
        starCols[i * 3 + 1] = 0.95;
        starCols[i * 3 + 2] = 1;
      } else if (c < 0.8) {
        starCols[i * 3] = 1;
        starCols[i * 3 + 1] = 0.42;
        starCols[i * 3 + 2] = 0.88;
      } else {
        starCols[i * 3] = 0.95;
        starCols[i * 3 + 1] = 0.97;
        starCols[i * 3 + 2] = 1;
      }
    }
    const starGeo = new THREE15.BufferGeometry();
    starGeo.setAttribute("position", new THREE15.BufferAttribute(starPos, 3));
    starGeo.setAttribute("color", new THREE15.BufferAttribute(starCols, 3));
    const starMat = new THREE15.PointsMaterial({
      size: 1.15,
      vertexColors: true,
      transparent: true,
      opacity: 0.92,
      fog: false
    });
    this.starField = new THREE15.Points(starGeo, starMat);
    this.starField.frustumCulled = false;
    this.group.add(this.starField);
    this.megastructures = new MegastructureSkyline(this.deviceType);
    this.group.add(this.megastructures.group);
    this.wormholeMat = createWormholeMaterial();
    const portalGeo = new THREE15.PlaneGeometry(26, 26);
    const portal = new THREE15.Mesh(portalGeo, this.wormholeMat);
    portal.position.set(0, 0.3, 0);
    this.wormholeGroup.add(portal);
    for (let i = 0; i < 3; i++) {
      const ringGeo = new THREE15.TorusGeometry(6.8 + i * 2.2, 0.14, 12, 48);
      const ringMat = new THREE15.MeshBasicMaterial({
        color: i === 1 ? 16719498 : 61695,
        transparent: true,
        opacity: 0.74 - i * 0.15
      });
      const ring = new THREE15.Mesh(ringGeo, ringMat);
      ring.position.set(0, 0.3, 1.5 - i * 1.4);
      this.wormholeRings.push(ring);
      this.wormholeGroup.add(ring);
    }
    this.wormholeLight = new THREE15.PointLight(10309341, 28, 120, 1.5);
    this.wormholeLight.position.set(0, 1, 12);
    this.wormholeGroup.add(this.wormholeLight);
    this.volumetricMat = createVolumetricShaftMaterial();
    const shaftSpecs = this.isMobileFastMode ? [{ rTop: 5.5, rBot: 17.5, len: 68, z: 34, rotZ: 0 }] : [
      { rTop: 5.5, rBot: 17.5, len: 68, z: 34, rotZ: 0 },
      { rTop: 3.4, rBot: 12, len: 54, z: 27, rotZ: 0.9 }
    ];
    for (const spec of shaftSpecs) {
      const coneGeo = new THREE15.CylinderGeometry(spec.rTop, spec.rBot, spec.len, 24, 1, true);
      coneGeo.rotateX(Math.PI * 0.5);
      const shaft = new THREE15.Mesh(coneGeo, this.volumetricMat);
      shaft.position.set(0, 0.3, spec.z);
      shaft.rotation.z = spec.rotZ;
      shaft.frustumCulled = false;
      this.volumetricShafts.push(shaft);
      this.wormholeGroup.add(shaft);
    }
    this.hazeMat = createPortalHazeMaterial();
    const hazeDepths = this.isDesktopQuality ? [12, 30, 52] : [18];
    for (const hz of hazeDepths) {
      const plane = new THREE15.Mesh(new THREE15.PlaneGeometry(34, 24), this.hazeMat);
      plane.position.set(0, 0.2, hz);
      plane.frustumCulled = false;
      this.hazePlanes.push(plane);
      this.wormholeGroup.add(plane);
    }
    if (this.isDesktopQuality) {
      const reflGeo = new THREE15.PlaneGeometry(TRENCH_HALF_W * 1.92, 54);
      const customReflectorShader = {
        name: "VectorBreachWetFloorReflector",
        uniforms: {
          color: { value: null },
          tDiffuse: { value: null },
          textureMatrix: { value: null }
        },
        vertexShader: (
          /* glsl */
          `
          uniform mat4 textureMatrix;
          varying vec4 vUv;
          varying vec2 vPlaneUv;
          void main() {
            vPlaneUv = uv;
            vUv = textureMatrix * vec4( position, 1.0 );
            gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
          }
        `
        ),
        fragmentShader: (
          /* glsl */
          `
          uniform vec3 color;
          uniform sampler2D tDiffuse;
          varying vec4 vUv;
          varying vec2 vPlaneUv;
          void main() {
            vec4 base = texture2DProj( tDiffuse, vUv );
            // Smooth edge feathering so the wet reflection melts invisibly into curved trench deck
            float edgeX = smoothstep(0.0, 0.14, vPlaneUv.x) * (1.0 - smoothstep(0.86, 1.0, vPlaneUv.x));
            float edgeZ = smoothstep(0.0, 0.18, vPlaneUv.y) * (1.0 - smoothstep(0.65, 1.0, vPlaneUv.y));
            // Emphasize bright overhead neon ribs, magenta gates, plasma lances, and explosions
            float luma = dot(base.rgb, vec3(0.299, 0.587, 0.114));
            float mask = edgeX * edgeZ * (0.16 + smoothstep(0.22, 0.88, luma) * 0.28);
            gl_FragColor = vec4( base.rgb * color * 0.92, clamp(mask, 0.0, 0.36) );
          }
        `
        )
      };
      this.planarReflector = new Reflector(reflGeo, {
        clipBias: 3e-3,
        textureWidth: 512,
        textureHeight: 512,
        color: 8104156,
        shader: customReflectorShader
      });
      const rMat = this.planarReflector.material;
      rMat.transparent = true;
      rMat.depthWrite = false;
      rMat.blending = THREE15.AdditiveBlending;
      this.planarReflector.rotation.x = -Math.PI * 0.5;
      this.planarReflector.position.set(0, -TRENCH_HALF_H + 0.04, -30);
      this.planarReflector.renderOrder = 2;
      this.planarReflector.frustumCulled = false;
      this.group.add(this.planarReflector);
    }
    this.warpStreakCount = this.isMobileFastMode ? 44 : 84;
    this.warpStreaksMat = new THREE15.MeshBasicMaterial({
      color: 16777215,
      transparent: true,
      opacity: 0,
      blending: THREE15.AdditiveBlending,
      depthWrite: false,
      fog: false
    });
    const streakGeo = new THREE15.BoxGeometry(0.08, 0.08, 16);
    this.warpStreaksMesh = new THREE15.InstancedMesh(
      streakGeo,
      this.warpStreaksMat,
      this.warpStreakCount
    );
    this.warpStreaksMesh.frustumCulled = false;
    this.warpStreakPositions = new Float32Array(this.warpStreakCount * 3);
    const cyanCol = new THREE15.Color(8452351);
    const pinkCol = new THREE15.Color(16723632);
    for (let i = 0; i < this.warpStreakCount; i++) {
      const ang = i / this.warpStreakCount * Math.PI * 2 + i % 5 * 0.14;
      const rad = 3.2 + i % 7 * 1.35;
      const sx = Math.cos(ang) * rad;
      const sy = Math.sin(ang) * (rad * 0.72);
      const sz = -10 - i * 1.8 % 115;
      this.warpStreakPositions[i * 3] = sx;
      this.warpStreakPositions[i * 3 + 1] = sy;
      this.warpStreakPositions[i * 3 + 2] = sz;
      this.warpStreakDummy.position.set(sx, sy, sz);
      this.warpStreakDummy.rotation.set(0, 0, 0);
      this.warpStreakDummy.scale.set(1, 1, 1);
      this.warpStreakDummy.updateMatrix();
      this.warpStreaksMesh.setMatrixAt(i, this.warpStreakDummy.matrix);
      this.warpStreaksMesh.setColorAt(i, i % 3 === 0 ? pinkCol : cyanCol);
    }
    this.warpStreaksMesh.instanceMatrix.needsUpdate = true;
    if (this.warpStreaksMesh.instanceColor) {
      this.warpStreaksMesh.instanceColor.needsUpdate = true;
    }
    this.warpStreaksMesh.visible = false;
    this.group.add(this.warpStreaksMesh);
    this.group.add(this.wormholeGroup);
    this.wormholeProp = {
      propKind: "wormhole_portal",
      group: this.wormholeGroup,
      active: false,
      inPool: true,
      physicsEnabled: false,
      movementEnabled: false,
      vfxEnabled: false,
      sfxEnabled: false
    };
    this.warpStreaksProp = {
      propKind: "warp_streaks",
      group: this.warpStreaksMesh,
      active: false,
      inPool: true,
      physicsEnabled: false,
      movementEnabled: false,
      vfxEnabled: false,
      sfxEnabled: false
    };
    this.megastructuresProp = {
      propKind: "megastructures_skyline",
      group: this.megastructures.group,
      active: false,
      inPool: true,
      physicsEnabled: false,
      movementEnabled: false,
      vfxEnabled: false,
      sfxEnabled: false
    };
    this.starFieldProp = {
      propKind: "starfield_dome",
      group: this.starField,
      active: false,
      inPool: true,
      physicsEnabled: false,
      movementEnabled: false,
      vfxEnabled: false,
      sfxEnabled: false
    };
    if (options?.environmentPool) {
      this.setEnvironmentPool(options.environmentPool);
    }
    this.syncWorldTransforms(0);
    this.megastructures.update(0, 0, this.travelS, 0, 0, this.curve, null, this.envPool);
  }
  /**
   * Binds a level-specific EnvironmentPool to this trench, pre-allocating its modular
   * segments (parked at y = -10000 with physics & movement suspended) and seamlessly
   * re-seeding the visible curved corridor from the active level's pool.
   */
  setEnvironmentPool(envPool, options) {
    if (options?.activeSegmentCount) this.activeSegmentCount = options.activeSegmentCount;
    if (options?.poolPerType) this.poolPerType = options.poolPerType;
    if (options?.speedScale) this.speedScale = options.speedScale;
    if (this.envPool === envPool && this.activeSegments.length > 0) {
      return;
    }
    if (this.envPool) {
      while (this.activeSegments.length > 0) {
        const old = this.activeSegments.pop();
        this.envPool.releaseTrenchSegment(old);
      }
      this.envPool.releaseEnvironmentProp?.(this.wormholeProp);
      this.envPool.releaseEnvironmentProp?.(this.warpStreaksProp);
      this.envPool.releaseEnvironmentProp?.(this.megastructuresProp);
      this.envPool.releaseEnvironmentProp?.(this.starFieldProp);
    }
    this.envPool = envPool;
    if (!this.registeredPools.has(envPool)) {
      for (const type of ALL_SEGMENT_TYPES) {
        for (let i = 0; i < this.poolPerType; i++) {
          const seg = new ModularTrenchSegment(type, this.mats);
          seg.group.position.set(0, POOL_PARK_Y2, 0);
          seg.group.visible = false;
          this.worldGroup.add(seg.group);
          envPool.registerTrenchSegment(type, seg);
        }
      }
      envPool.registerEnvironmentProp?.("wormhole_portal", this.wormholeProp);
      envPool.registerEnvironmentProp?.("warp_streaks", this.warpStreaksProp);
      envPool.registerEnvironmentProp?.("megastructures_skyline", this.megastructuresProp);
      envPool.registerEnvironmentProp?.("starfield_dome", this.starFieldProp);
      this.registeredPools.add(envPool);
    }
    envPool.acquireEnvironmentProp?.("wormhole_portal");
    envPool.acquireEnvironmentProp?.("megastructures_skyline");
    envPool.acquireEnvironmentProp?.("starfield_dome");
    this.megastructures.group.position.set(0, 0, 0);
    this.starField.position.set(0, 0, 0);
    this.warpStreaksMesh.position.set(0, POOL_PARK_Y2, 0);
    this.warpStreaksMesh.visible = false;
    const startS = Math.floor(this.travelS / SEG_LEN) * SEG_LEN - SEG_LEN;
    this.nextSpawnS = startS;
    for (let i = 0; i < this.activeSegmentCount; i++) {
      this.spawnNextSegment();
    }
  }
  pickNextSegmentType() {
    if (!this.envPool) return "data_trench";
    const meta = SECTOR_META[this.currentSector];
    const primary = meta.primaryType;
    const secondary = meta.secondaryType;
    if (this.envPool.hasFreeTrenchSegment(primary) && (this.sameTypeRun < 3 || Math.random() < 0.75)) {
      this.lastPickedType = primary;
      this.sameTypeRun++;
      return primary;
    }
    if (this.envPool.hasFreeTrenchSegment(secondary)) {
      this.lastPickedType = secondary;
      this.sameTypeRun = 0;
      return secondary;
    }
    const candidates = ALL_SEGMENT_TYPES.filter(
      (t) => t !== this.lastPickedType && this.envPool.hasFreeTrenchSegment(t)
    );
    const chosen = candidates.length > 0 ? candidates[Math.floor(Math.random() * candidates.length)] : ALL_SEGMENT_TYPES.find((t) => this.envPool.hasFreeTrenchSegment(t)) ?? "data_trench";
    this.lastPickedType = chosen;
    this.sameTypeRun = 1;
    return chosen;
  }
  getSector() {
    return this.currentSector;
  }
  getSectorName() {
    return SECTOR_META[this.currentSector].name;
  }
  /**
   * Switches active visual sector (1..4) and immediately re-materializes the upcoming
   * corridor segments ahead while triggering the portal hyper-warp surge.
   */
  setSector(sector, triggerWarp = true) {
    this.currentSector = sector;
    this.sameTypeRun = 0;
    if (this.planarReflector) {
      this.planarReflector.visible = sector !== 4;
    }
    if (this.envPool && this.activeSegments.length > 2) {
      while (this.activeSegments.length > 2) {
        const tail = this.activeSegments.pop();
        this.envPool.releaseTrenchSegment(tail);
      }
      const lastKept = this.activeSegments[this.activeSegments.length - 1];
      this.nextSpawnS = lastKept ? lastKept.sEnd : Math.floor(this.travelS / SEG_LEN) * SEG_LEN;
      while (this.activeSegments.length < this.activeSegmentCount) {
        this.spawnNextSegment();
      }
    }
    if (triggerWarp) {
      this.warpIntensity = 1;
      this.triggerWormholeSurge();
    }
  }
  spawnNextSegment() {
    if (!this.envPool) return;
    const type = this.pickNextSegmentType();
    const seg = this.envPool.acquireTrenchSegment(type);
    if (!seg) return;
    seg.group.position.set(0, 0, 0);
    seg.placeOnCurve(this.nextSpawnS, this.curve);
    seg.group.visible = true;
    this.activeSegments.push(seg);
    this.nextSpawnS += SEG_LEN;
  }
  triggerWormholeSurge() {
    this.surgeIntensity = 1;
  }
  setEmpWaveVisual(dist, strength, elapsed) {
    this.mats.empUniforms.uEmpWaveDist.value = dist;
    this.mats.empUniforms.uEmpWaveStrength.value = strength;
    this.mats.empUniforms.uEmpTime.value = elapsed;
  }
  getTravelDistance() {
    return this.travelS;
  }
  /**
   * Returns instantaneous horizontal curvature X''(travelS) for subtle camera banking feel.
   */
  getCurrentCurvature() {
    return this.curve.evalDDX(this.travelS);
  }
  /**
   * Returns the segment type currently surrounding the player at dist = 0.
   */
  getCurrentSegmentType() {
    for (const seg of this.activeSegments) {
      if (this.travelS >= seg.sStart && this.travelS < seg.sEnd) {
        return seg.type;
      }
    }
    return this.activeSegments[0]?.type ?? "open_canyon";
  }
  /**
   * Returns the ordered list of active modular segment types currently stitched ahead.
   */
  getActiveSegmentTypes() {
    return this.activeSegments.map((s) => s.type);
  }
  /**
   * Evaluates the trench's local 3D curve frame at `distAhead` meters ahead of the player,
   * expressed in player-relative view space (dist=0 is origin looking along -Z).
   */
  getViewFrameAtDist(distAhead, out) {
    return this.curve.evalViewFrame(this.travelS, distAhead, out);
  }
  /**
   * Maps curve-local coordinates `(distAhead, lx, ly)` to player-relative 3D view space.
   */
  curveToViewPos(distAhead, lx, ly, out) {
    return this.curve.curveToViewPos(this.travelS, distAhead, lx, ly, out);
  }
  syncWorldTransforms(elapsed) {
    this.curve.getWorldToViewTransform(this.travelS, this.tmpPos, this.tmpQuat);
    this.worldGroup.position.copy(this.tmpPos);
    this.worldGroup.quaternion.copy(this.tmpQuat);
    this.curve.getViewHeadingInverseQuat(this.travelS, this.starField.quaternion);
    this.curve.evalViewFrame(this.travelS, WORMHOLE_DIST, this.wormholeFrame);
    this.wormholeGroup.position.copy(this.wormholeFrame.pos);
    this.curve.frameToQuaternion(
      this.wormholeFrame.right,
      this.wormholeFrame.up,
      this.wormholeFrame.forward,
      this.wormholeQuat
    );
    this.wormholeGroup.quaternion.copy(this.wormholeQuat);
    for (const seg of this.activeSegments) {
      seg.updateAnimatedProps(elapsed);
    }
  }
  getWormholeSfxOwnerId() {
    return this.wormholeProp.sfxOwnerId;
  }
  getWarpSfxOwnerId() {
    return this.warpStreaksProp.sfxOwnerId;
  }
  update(dt, elapsed, waveIntensity, beatPulse = 0, frustum) {
    this.surgeIntensity = Math.max(0, this.surgeIntensity - dt * 1.4);
    this.curve.evalViewFrame(this.travelS, WORMHOLE_DIST, this.wormholeFrame);
    const wormholeInFov = this.envPool?.syncPropVisibilityWithFov ? this.envPool.syncPropVisibilityWithFov(
      this.wormholeProp,
      this.wormholeFrame.pos,
      36,
      frustum ?? null,
      WORMHOLE_DIST + 80
    ) : true;
    if (wormholeInFov) {
      this.wormholeMat.uniforms.uTime.value = elapsed;
      this.wormholeMat.uniforms.uSurge.value = this.surgeIntensity + beatPulse * 0.45;
      this.wormholeLight.intensity = 26 + this.surgeIntensity * 48 + beatPulse * 24 + Math.sin(elapsed * 4.5) * 6;
      this.volumetricMat.uniforms.uTime.value = elapsed;
      this.volumetricMat.uniforms.uSurge.value = this.surgeIntensity;
      this.volumetricMat.uniforms.uBeat.value = beatPulse;
      this.volumetricShafts.forEach((s, idx) => {
        s.rotation.z += dt * (idx === 0 ? 0.14 : -0.22);
      });
      this.hazeMat.uniforms.uTime.value = elapsed;
      this.hazeMat.uniforms.uIntensity.value = 0.85 + this.surgeIntensity * 0.6 + beatPulse * 0.35;
      this.wormholeRings.forEach((ring, idx) => {
        const dir = idx % 2 === 0 ? 1 : -1;
        ring.rotation.z += dt * (0.45 + idx * 0.25) * dir;
        ring.rotation.x = Math.sin(elapsed * 0.9 + idx) * 0.18;
        const s = 1 + this.surgeIntensity * 0.12;
        ring.scale.setScalar(s);
      });
    } else {
      this.wormholeLight.intensity = 0;
    }
    this.mats.empUniforms.uBeatPulse.value = beatPulse;
    this.warpIntensity = Math.max(0, this.warpIntensity - dt * 0.72);
    const warpMult = 1 + this.warpIntensity * 2.8;
    const speed = (19 + waveIntensity * 8.5) * this.speedScale * warpMult;
    this.travelS += dt * speed;
    if (this.warpIntensity > 0.02) {
      if (this.warpStreaksProp.inPool) {
        this.envPool?.acquireEnvironmentProp?.("warp_streaks");
        this.warpStreaksMesh.position.set(0, 0, 0);
      }
      this.warpStreaksMesh.visible = true;
      const op = Math.min(0.88, this.warpIntensity * 1.15);
      this.warpStreaksMat.opacity = op;
      const dz = dt * (110 + this.warpIntensity * 140);
      for (let i = 0; i < this.warpStreakCount; i++) {
        const i3 = i * 3;
        let sz = this.warpStreakPositions[i3 + 2] + dz;
        if (sz > 8) sz -= 122;
        this.warpStreakPositions[i3 + 2] = sz;
        this.warpStreakDummy.position.set(
          this.warpStreakPositions[i3],
          this.warpStreakPositions[i3 + 1],
          sz
        );
        this.warpStreakDummy.scale.set(1, 1, 1);
        this.warpStreakDummy.updateMatrix();
        this.warpStreaksMesh.setMatrixAt(i, this.warpStreakDummy.matrix);
      }
      this.warpStreaksMesh.instanceMatrix.needsUpdate = true;
    } else if (!this.warpStreaksProp.inPool || this.warpStreaksMesh.visible) {
      this.warpStreaksMat.opacity = 0;
      this.envPool?.releaseEnvironmentProp?.(this.warpStreaksProp);
      this.warpStreaksMesh.visible = false;
    }
    while (this.activeSegments.length > 0 && this.activeSegments[0].sEnd < this.travelS - SEG_LEN * 0.85) {
      const old = this.activeSegments.shift();
      this.envPool?.releaseTrenchSegment(old);
      this.spawnNextSegment();
    }
    this.syncWorldTransforms(elapsed);
    this.megastructures.update(
      dt,
      elapsed,
      this.travelS,
      speed,
      this.surgeIntensity,
      this.curve,
      frustum ?? null,
      this.envPool
    );
    const beat = 0.5 + 0.5 * Math.sin(elapsed * Math.PI * 2 * 2.3);
    this.mats.cyanNeonMat.emissiveIntensity = 1.15 + beat * 0.45 + this.surgeIntensity * 0.7;
    this.mats.magentaNeonMat.emissiveIntensity = 1.2 + (1 - beat) * 0.45 + this.surgeIntensity * 0.75;
    this.mats.amberNeonMat.emissiveIntensity = 1.15 + beat * 0.4 + this.surgeIntensity * 0.6;
  }
  /**
   * Applies distinct synthwave lighting & neon accent graphics for Levels 1, 2, and 3.
   */
  setLevelTheme(level, atmosphere) {
    if (atmosphere) {
      this.mats.cyanNeonMat.color.setHex(atmosphere.cyanNeon);
      this.mats.cyanNeonMat.emissive.setHex(atmosphere.cyanNeon);
      this.mats.magentaNeonMat.color.setHex(atmosphere.magentaNeon);
      this.mats.magentaNeonMat.emissive.setHex(atmosphere.magentaNeon);
      this.mats.amberNeonMat.color.setHex(atmosphere.amberNeon);
      this.mats.amberNeonMat.emissive.setHex(atmosphere.amberNeon);
      this.wormholeLight.color.setHex(atmosphere.wormholeLight);
      this.wormholeRings.forEach((ring, i) => {
        ring.material.color.setHex(
          i === 1 ? atmosphere.wormholeRingSecondary : atmosphere.wormholeRingPrimary
        );
      });
      return;
    }
    const lvl = Math.max(1, Math.min(3, Math.floor(level)));
    if (lvl === 1) {
      this.mats.cyanNeonMat.color.setHex(61695);
      this.mats.cyanNeonMat.emissive.setHex(61695);
      this.mats.magentaNeonMat.color.setHex(16719498);
      this.mats.magentaNeonMat.emissive.setHex(16719498);
      this.mats.amberNeonMat.color.setHex(16758531);
      this.mats.amberNeonMat.emissive.setHex(16758531);
      this.wormholeLight.color.setHex(10309341);
      this.wormholeRings.forEach((ring, i) => {
        ring.material.color.setHex(i === 1 ? 16719498 : 61695);
      });
    } else if (lvl === 2) {
      this.mats.cyanNeonMat.color.setHex(2946559);
      this.mats.cyanNeonMat.emissive.setHex(2946559);
      this.mats.magentaNeonMat.color.setHex(12865023);
      this.mats.magentaNeonMat.emissive.setHex(12865023);
      this.mats.amberNeonMat.color.setHex(16747546);
      this.mats.amberNeonMat.emissive.setHex(16747546);
      this.wormholeLight.color.setHex(12865023);
      this.wormholeRings.forEach((ring, i) => {
        ring.material.color.setHex(i === 1 ? 16747546 : 12865023);
      });
    } else {
      this.mats.cyanNeonMat.color.setHex(65493);
      this.mats.cyanNeonMat.emissive.setHex(65493);
      this.mats.magentaNeonMat.color.setHex(16722541);
      this.mats.magentaNeonMat.emissive.setHex(16722541);
      this.mats.amberNeonMat.color.setHex(16752155);
      this.mats.amberNeonMat.emissive.setHex(16752155);
      this.wormholeLight.color.setHex(16722541);
      this.wormholeRings.forEach((ring, i) => {
        ring.material.color.setHex(i === 1 ? 65493 : 16722541);
      });
    }
  }
};

// src/laserArrays.ts
var POOL_PARK_Y3 = -1e4;
function createHazardStripeTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#181d2c";
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = "#ffb703";
  const stripeW = 24;
  for (let i = -128; i < 256; i += stripeW * 2) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + stripeW, 0);
    ctx.lineTo(i + stripeW - 128, 128);
    ctx.lineTo(i - 128, 128);
    ctx.closePath();
    ctx.fill();
  }
  const tex = new THREE16.CanvasTexture(canvas);
  tex.wrapS = THREE16.RepeatWrapping;
  tex.wrapT = THREE16.RepeatWrapping;
  tex.colorSpace = THREE16.SRGBColorSpace;
  tex.repeat.set(2, 1);
  return tex;
}
function getGateTypeForPattern(pattern) {
  if (pattern === "core_center" || pattern === "core_left" || pattern === "core_right") {
    return "cracked_core";
  }
  if (pattern === "scanner_horizontal" || pattern === "scanner_vertical") {
    return "scanner_sweep";
  }
  return "solid";
}
var LaserArraySystem = class {
  scene;
  // Shared materials
  armorMat;
  trimMat;
  hazardStripeMat;
  lensMat;
  cyanLensMat;
  scannerLensMat;
  beaconMat;
  cyanBeaconMat;
  railMat;
  beamCoreMat;
  beamMidMat;
  beamOuterMat;
  scannerCoreMat;
  scannerMidMat;
  scannerOuterMat;
  scannerSheetMat;
  flareMat;
  scannerFlareMat;
  latticeMat;
  safeGuideMat;
  coreCrystalMat;
  coreRingMat;
  // Shared emitter geometries (emitter oriented shooting along +Y in local space)
  basePlateGeo = new THREE16.BoxGeometry(1.18, 0.32, 1.34);
  hazardCollarGeo = new THREE16.BoxGeometry(0.94, 0.24, 1.06);
  finGeo = new THREE16.BoxGeometry(0.16, 0.68, 0.88);
  barrelGeo = new THREE16.CylinderGeometry(0.24, 0.34, 0.56, 8);
  focusRingGeo = new THREE16.TorusGeometry(0.26, 0.055, 8, 16);
  lensGeo = new THREE16.SphereGeometry(0.19, 10, 8);
  beaconGeo = new THREE16.BoxGeometry(0.76, 0.12, 0.14);
  flareGeo = new THREE16.CircleGeometry(0.48, 16);
  // Shared beam unit cylinders (height = 1, scaled along Y)
  beamCoreGeo = new THREE16.CylinderGeometry(0.068, 0.068, 1, 8, 1, true);
  beamMidGeo = new THREE16.CylinderGeometry(0.19, 0.19, 1, 10, 1, true);
  beamOuterGeo = new THREE16.CylinderGeometry(0.42, 0.42, 1, 10, 1, true);
  // Shared scanner blade geometries (unit height along Y)
  scannerCoreGeo = new THREE16.CylinderGeometry(0.095, 0.095, 1, 8, 1, true);
  scannerMidGeo = new THREE16.CylinderGeometry(0.26, 0.26, 1, 10, 1, true);
  scannerOuterGeo = new THREE16.CylinderGeometry(0.58, 0.58, 1, 10, 1, true);
  // Shared rail unit boxes
  railUnitGeo = new THREE16.BoxGeometry(1, 0.26, 0.56);
  railTrimUnitGeo = new THREE16.BoxGeometry(1, 0.09, 0.62);
  // Shared cracked-core centerpiece geometries
  coreCrystalGeo = new THREE16.OctahedronGeometry(0.68, 0);
  coreRingOuterGeo = new THREE16.TorusGeometry(1.18, 0.055, 8, 6);
  coreRingInnerGeo = new THREE16.TorusGeometry(0.86, 0.04, 8, 6);
  corePylonGeo = new THREE16.BoxGeometry(0.32, 1, 0.48);
  // Per-level EnvironmentPool binding so runtime spawns allocate zero geometries/materials
  envPool = null;
  registeredPools = /* @__PURE__ */ new WeakSet();
  poolPerPattern;
  constructor(scene, assets, options) {
    this.scene = scene;
    this.poolPerPattern = options?.poolPerPattern ?? 2;
    this.armorMat = new THREE16.MeshStandardMaterial({
      map: assets.hullMetalMap,
      normalMap: assets.hullMetalNormal,
      roughnessMap: assets.hullMetalRoughness,
      color: new THREE16.Color(5005964),
      metalness: 0.72,
      roughness: 0.34,
      emissive: new THREE16.Color(1055800),
      emissiveIntensity: 0.45
    });
    this.trimMat = new THREE16.MeshStandardMaterial({
      color: 1778748,
      metalness: 0.85,
      roughness: 0.26,
      emissive: 659492,
      emissiveIntensity: 0.3
    });
    this.hazardStripeMat = new THREE16.MeshStandardMaterial({
      map: createHazardStripeTexture(),
      metalness: 0.35,
      roughness: 0.42,
      emissive: new THREE16.Color(5583616),
      emissiveIntensity: 0.42
    });
    this.lensMat = new THREE16.MeshStandardMaterial({
      color: 16737962,
      emissive: 16716912,
      emissiveIntensity: 2.6,
      roughness: 0.12,
      metalness: 0.1
    });
    this.cyanLensMat = new THREE16.MeshStandardMaterial({
      color: 8255999,
      emissive: 58879,
      emissiveIntensity: 2.8,
      roughness: 0.12,
      metalness: 0.1
    });
    this.scannerLensMat = new THREE16.MeshStandardMaterial({
      color: 16770180,
      emissive: 16758531,
      emissiveIntensity: 2.8,
      roughness: 0.12,
      metalness: 0.1
    });
    this.beaconMat = new THREE16.MeshStandardMaterial({
      color: 16752412,
      emissive: 16731392,
      emissiveIntensity: 2.2,
      roughness: 0.2,
      metalness: 0.1
    });
    this.cyanBeaconMat = new THREE16.MeshStandardMaterial({
      color: 8255999,
      emissive: 61695,
      emissiveIntensity: 2.4,
      roughness: 0.18,
      metalness: 0.1
    });
    this.railMat = new THREE16.MeshStandardMaterial({
      map: assets.hullMetalMap,
      normalMap: assets.hullMetalNormal,
      color: new THREE16.Color(3557227),
      metalness: 0.75,
      roughness: 0.36,
      emissive: new THREE16.Color(857386),
      emissiveIntensity: 0.35
    });
    this.beamCoreMat = new THREE16.MeshBasicMaterial({
      color: 16773880,
      transparent: true,
      opacity: 0.98
    });
    this.beamMidMat = new THREE16.MeshBasicMaterial({
      color: 16719490,
      transparent: true,
      opacity: 0.62,
      blending: THREE16.AdditiveBlending,
      depthWrite: false
    });
    this.beamOuterMat = new THREE16.MeshBasicMaterial({
      color: 16715112,
      transparent: true,
      opacity: 0.24,
      blending: THREE16.AdditiveBlending,
      depthWrite: false
    });
    this.scannerCoreMat = new THREE16.MeshBasicMaterial({
      color: 16776166,
      transparent: true,
      opacity: 0.98
    });
    this.scannerMidMat = new THREE16.MeshBasicMaterial({
      color: 16758531,
      transparent: true,
      opacity: 0.72,
      blending: THREE16.AdditiveBlending,
      depthWrite: false
    });
    this.scannerOuterMat = new THREE16.MeshBasicMaterial({
      color: 16747520,
      transparent: true,
      opacity: 0.28,
      blending: THREE16.AdditiveBlending,
      depthWrite: false
    });
    this.scannerSheetMat = new THREE16.MeshBasicMaterial({
      color: 16761600,
      transparent: true,
      opacity: 0.16,
      side: THREE16.DoubleSide,
      blending: THREE16.AdditiveBlending,
      depthWrite: false
    });
    this.flareMat = new THREE16.MeshBasicMaterial({
      color: 16731558,
      transparent: true,
      opacity: 0.72,
      side: THREE16.DoubleSide,
      blending: THREE16.AdditiveBlending,
      depthWrite: false
    });
    this.scannerFlareMat = new THREE16.MeshBasicMaterial({
      color: 16765286,
      transparent: true,
      opacity: 0.8,
      side: THREE16.DoubleSide,
      blending: THREE16.AdditiveBlending,
      depthWrite: false
    });
    this.latticeMat = new THREE16.MeshBasicMaterial({
      color: 16719498,
      transparent: true,
      opacity: 0.085,
      side: THREE16.DoubleSide,
      blending: THREE16.AdditiveBlending,
      depthWrite: false
    });
    this.safeGuideMat = new THREE16.MeshBasicMaterial({
      color: 62975,
      transparent: true,
      opacity: 0.78,
      blending: THREE16.AdditiveBlending,
      depthWrite: false
    });
    this.coreCrystalMat = new THREE16.MeshStandardMaterial({
      color: 8452863,
      emissive: 61695,
      emissiveIntensity: 3.1,
      roughness: 0.08,
      metalness: 0.2
    });
    this.coreRingMat = new THREE16.MeshBasicMaterial({
      color: 5109759,
      transparent: true,
      opacity: 0.85,
      blending: THREE16.AdditiveBlending,
      depthWrite: false
    });
    if (options?.environmentPool) {
      this.setEnvironmentPool(options.environmentPool);
    }
  }
  /**
   * Binds a level-specific EnvironmentPool and pre-allocates all laser array patterns,
   * parking them at y = -10000 with physics & movement suspended.
   */
  setEnvironmentPool(envPool, poolPerPattern) {
    if (poolPerPattern) this.poolPerPattern = poolPerPattern;
    this.envPool = envPool;
    if (this.registeredPools.has(envPool)) return;
    const patterns = [
      "left_open",
      "right_open",
      "center_open",
      "high_gap",
      "low_gap",
      "sweep",
      "core_center",
      "core_left",
      "core_right",
      "scanner_horizontal",
      "scanner_vertical"
    ];
    for (const pattern of patterns) {
      for (let i = 0; i < this.poolPerPattern; i++) {
        const arr = this.buildLaserArray(pattern);
        arr.group.position.set(0, POOL_PARK_Y3, 0);
        arr.group.visible = false;
        this.scene.add(arr.group);
        envPool.registerLaserArray(pattern, arr);
      }
    }
    this.registeredPools.add(envPool);
  }
  /**
   * Builds a detailed mechanical wall/ceiling/floor emitter housing shooting along local +Y.
   */
  createMechanicalEmitter(variant = "solid") {
    const g = new THREE16.Group();
    const base = new THREE16.Mesh(this.basePlateGeo, this.armorMat);
    base.position.set(0, 0.16, 0);
    g.add(base);
    const collar = new THREE16.Mesh(this.hazardCollarGeo, this.hazardStripeMat);
    collar.position.set(0, 0.42, 0);
    g.add(collar);
    const finL = new THREE16.Mesh(this.finGeo, this.trimMat);
    finL.position.set(-0.46, 0.48, 0);
    finL.rotation.z = -0.14;
    g.add(finL);
    const finR = new THREE16.Mesh(this.finGeo, this.trimMat);
    finR.position.set(0.46, 0.48, 0);
    finR.rotation.z = 0.14;
    g.add(finR);
    const barrel = new THREE16.Mesh(this.barrelGeo, this.armorMat);
    barrel.position.set(0, 0.76, 0);
    g.add(barrel);
    const chosenLens = variant === "cyan" ? this.cyanLensMat : variant === "scanner" ? this.scannerLensMat : this.lensMat;
    const chosenBeacon = variant === "cyan" ? this.cyanBeaconMat : this.beaconMat;
    const chosenFlare = variant === "scanner" ? this.scannerFlareMat : this.flareMat;
    const focusRing = new THREE16.Mesh(this.focusRingGeo, chosenLens);
    focusRing.rotation.x = Math.PI / 2;
    focusRing.position.set(0, 1.02, 0);
    g.add(focusRing);
    const lens = new THREE16.Mesh(this.lensGeo, chosenLens);
    lens.position.set(0, 1, 0);
    g.add(lens);
    const beacon = new THREE16.Mesh(this.beaconGeo, chosenBeacon);
    beacon.position.set(0, 0.56, 0.56);
    g.add(beacon);
    const flare = new THREE16.Mesh(this.flareGeo, chosenFlare);
    flare.position.set(0, 1.08, 0.08);
    g.add(flare);
    return g;
  }
  /**
   * Builds a 3-layer volumetric 3D laser beam (hot white core + magenta plasma + outer glow)
   * spanning `length` along local Y.
   */
  createLaserBeam(length, pulseOut) {
    const g = new THREE16.Group();
    const core = new THREE16.Mesh(this.beamCoreGeo, this.beamCoreMat);
    core.scale.set(1, length, 1);
    g.add(core);
    const mid = new THREE16.Mesh(this.beamMidGeo, this.beamMidMat);
    mid.scale.set(1, length, 1);
    g.add(mid);
    pulseOut.push(mid);
    const outer = new THREE16.Mesh(this.beamOuterGeo, this.beamOuterMat);
    outer.scale.set(1, length, 1);
    g.add(outer);
    pulseOut.push(outer);
    return g;
  }
  /**
   * Builds a bright amber-gold sweeping scanner beam blade spanning `length` along local Y.
   */
  createScannerBeam(length) {
    const g = new THREE16.Group();
    const core = new THREE16.Mesh(this.scannerCoreGeo, this.scannerCoreMat);
    core.scale.set(1, length, 1);
    g.add(core);
    const mid = new THREE16.Mesh(this.scannerMidGeo, this.scannerMidMat);
    mid.scale.set(1, length, 1);
    g.add(mid);
    const outer = new THREE16.Mesh(this.scannerOuterGeo, this.scannerOuterMat);
    outer.scale.set(1, length, 1);
    g.add(outer);
    const sheet = new THREE16.Mesh(new THREE16.PlaneGeometry(1.15, length), this.scannerSheetMat);
    sheet.position.z = -0.15;
    g.add(sheet);
    return g;
  }
  addVerticalBeamUnit(parent, x, pulseOut) {
    const floorEmitter = this.createMechanicalEmitter("solid");
    floorEmitter.position.set(x, -TRENCH_HALF_H, 0);
    parent.add(floorEmitter);
    const ceilEmitter = this.createMechanicalEmitter("solid");
    ceilEmitter.position.set(x, TRENCH_HALF_H, 0);
    ceilEmitter.rotation.z = Math.PI;
    parent.add(ceilEmitter);
    const span = TRENCH_HALF_H * 2 - 2;
    const beam = this.createLaserBeam(span, pulseOut);
    beam.position.set(x, 0, 0);
    parent.add(beam);
  }
  addHorizontalBeamUnit(parent, y, pulseOut) {
    const leftEmitter = this.createMechanicalEmitter("solid");
    leftEmitter.position.set(-TRENCH_HALF_W, y, 0);
    leftEmitter.rotation.z = -Math.PI / 2;
    parent.add(leftEmitter);
    const rightEmitter = this.createMechanicalEmitter("solid");
    rightEmitter.position.set(TRENCH_HALF_W, y, 0);
    rightEmitter.rotation.z = Math.PI / 2;
    parent.add(rightEmitter);
    const span = TRENCH_HALF_W * 2 - 2;
    const beam = this.createLaserBeam(span, pulseOut);
    beam.position.set(0, y, 0);
    beam.rotation.z = Math.PI / 2;
    parent.add(beam);
  }
  addGantryRail(parent, cx, cy, length, vertical) {
    const rail = new THREE16.Mesh(this.railUnitGeo, this.railMat);
    rail.scale.set(length, 1, 1);
    rail.position.set(cx, cy, 0);
    if (vertical) rail.rotation.z = Math.PI / 2;
    parent.add(rail);
    const trim = new THREE16.Mesh(this.railTrimUnitGeo, this.hazardStripeMat);
    trim.scale.set(length, 1, 1);
    trim.position.set(cx, cy, 0.24);
    if (vertical) trim.rotation.z = Math.PI / 2;
    parent.add(trim);
  }
  /**
   * Builds the shootable cracked cyan-core barrier section + hidden hex-breach implosion mesh
   * and safe-lane breach guides at local (centerX, 0).
   */
  buildCrackedCoreSection(parent, centerX, halfW, halfH) {
    const panelW = halfW * 2;
    const panelH = halfH * 2;
    const breachGuideMeshes = [];
    for (const side of [-1, 1]) {
      const px = centerX + side * (halfW + 0.16);
      const pylon = new THREE16.Mesh(this.corePylonGeo, this.armorMat);
      pylon.scale.set(1, panelH + 0.4, 1);
      pylon.position.set(px, 0, 0);
      parent.add(pylon);
      const clampTop = this.createMechanicalEmitter("cyan");
      clampTop.position.set(px, TRENCH_HALF_H, 0);
      clampTop.rotation.z = Math.PI;
      clampTop.scale.setScalar(0.8);
      parent.add(clampTop);
      const clampBot = this.createMechanicalEmitter("cyan");
      clampBot.position.set(px, -TRENCH_HALF_H, 0);
      clampBot.scale.setScalar(0.8);
      parent.add(clampBot);
      const guide = new THREE16.Mesh(
        new THREE16.BoxGeometry(0.16, TRENCH_HALF_H * 1.82, 0.16),
        this.safeGuideMat
      );
      guide.position.set(centerX + side * (halfW - 0.08), 0, 0.28);
      guide.visible = false;
      parent.add(guide);
      breachGuideMeshes.push(guide);
    }
    const coreMaterial = createCrackedCoreMaterial();
    const corePanelMesh = new THREE16.Mesh(new THREE16.PlaneGeometry(panelW, panelH), coreMaterial);
    corePanelMesh.position.set(centerX, 0, 0.06);
    parent.add(corePanelMesh);
    const coreCrystalGroup = new THREE16.Group();
    coreCrystalGroup.position.set(centerX, 0, 0.22);
    const crystal = new THREE16.Mesh(this.coreCrystalGeo, this.coreCrystalMat);
    coreCrystalGroup.add(crystal);
    const ringOuter = new THREE16.Mesh(this.coreRingOuterGeo, this.coreRingMat);
    coreCrystalGroup.add(ringOuter);
    const ringInner = new THREE16.Mesh(this.coreRingInnerGeo, this.coreRingMat);
    ringInner.rotation.z = Math.PI / 6;
    coreCrystalGroup.add(ringInner);
    parent.add(coreCrystalGroup);
    const hexBreachMaterial = createHexBreachMaterial();
    const hexBreachMesh = new THREE16.Mesh(new THREE16.PlaneGeometry(panelW, panelH), hexBreachMaterial);
    hexBreachMesh.position.set(centerX, 0, 0.12);
    hexBreachMesh.visible = false;
    parent.add(hexBreachMesh);
    return {
      corePanelMesh,
      coreCrystalGroup,
      coreMaterial,
      hexBreachMesh,
      hexBreachMaterial,
      breachGuideMeshes
    };
  }
  buildLaserArray(pattern) {
    const group = new THREE16.Group();
    const gateType = getGateTypeForPattern(pattern);
    const beamPulseGroups = [];
    let sweepCarriage = null;
    let safeCenterX = 0;
    let safeCenterY = 0;
    let coreCenterX = 0;
    const coreCenterY = 0;
    let coreHalfW = 0;
    let coreHalfH = 0;
    let corePanelMesh = null;
    let coreCrystalGroup = null;
    let coreMaterial = null;
    let hexBreachMesh = null;
    let hexBreachMaterial = null;
    let breachGuideMeshes = [];
    let scannerAxis = null;
    let scannerBeamGroup = null;
    if (pattern === "left_open" || pattern === "right_open") {
      const sign = pattern === "left_open" ? 1 : -1;
      safeCenterX = -sign * 4.6;
      safeCenterY = 0;
      this.addGantryRail(group, sign * 3.5, -TRENCH_HALF_H + 0.1, TRENCH_HALF_W + 1.5, false);
      this.addGantryRail(group, sign * 3.5, TRENCH_HALF_H - 0.1, TRENCH_HALF_W + 1.5, false);
      const beamXs = [-0.6, 1.8, 4.2, 6.5].map((x) => x * sign);
      for (const bx of beamXs) {
        this.addVerticalBeamUnit(group, bx, beamPulseGroups);
      }
      const hazeW = 7.8;
      const haze = new THREE16.Mesh(
        new THREE16.PlaneGeometry(hazeW, TRENCH_HALF_H * 1.85),
        this.latticeMat
      );
      haze.position.set(sign * 3.1, 0, 0);
      group.add(haze);
      const guide = new THREE16.Mesh(
        new THREE16.BoxGeometry(0.14, TRENCH_HALF_H * 1.82, 0.14),
        this.safeGuideMat
      );
      guide.position.set(-sign * 1.35, 0, 0.28);
      group.add(guide);
    } else if (pattern === "center_open") {
      safeCenterX = 0;
      safeCenterY = 0;
      for (const side of [-1, 1]) {
        this.addGantryRail(group, side * 5.4, -TRENCH_HALF_H + 0.1, 5.4, false);
        this.addGantryRail(group, side * 5.4, TRENCH_HALF_H - 0.1, 5.4, false);
        for (const bx of [3.2, 5, 6.8]) {
          this.addVerticalBeamUnit(group, side * bx, beamPulseGroups);
        }
        const haze = new THREE16.Mesh(
          new THREE16.PlaneGeometry(4.4, TRENCH_HALF_H * 1.85),
          this.latticeMat
        );
        haze.position.set(side * 5.1, 0, 0);
        group.add(haze);
        const guide = new THREE16.Mesh(
          new THREE16.BoxGeometry(0.14, TRENCH_HALF_H * 1.82, 0.14),
          this.safeGuideMat
        );
        guide.position.set(side * 2.55, 0, 0.28);
        group.add(guide);
      }
    } else if (pattern === "high_gap" || pattern === "low_gap") {
      const sign = pattern === "high_gap" ? -1 : 1;
      safeCenterX = 0;
      safeCenterY = -sign * 2.5;
      this.addGantryRail(group, -TRENCH_HALF_W + 0.12, sign * 2.1, TRENCH_HALF_H + 1.2, true);
      this.addGantryRail(group, TRENCH_HALF_W - 0.12, sign * 2.1, TRENCH_HALF_H + 1.2, true);
      const beamYs = [0.1, 1.4, 2.75, 4.1].map((y) => y * sign);
      for (const by of beamYs) {
        this.addHorizontalBeamUnit(group, by, beamPulseGroups);
      }
      const haze = new THREE16.Mesh(
        new THREE16.PlaneGeometry(TRENCH_HALF_W * 1.85, 4.7),
        this.latticeMat
      );
      haze.position.set(0, sign * 2.2, 0);
      group.add(haze);
      const guide = new THREE16.Mesh(
        new THREE16.BoxGeometry(TRENCH_HALF_W * 1.82, 0.14, 0.14),
        this.safeGuideMat
      );
      guide.position.set(0, -sign * 0.55, 0.28);
      group.add(guide);
    } else if (pattern === "sweep") {
      this.addGantryRail(group, 0, -TRENCH_HALF_H + 0.1, TRENCH_HALF_W * 2, false);
      this.addGantryRail(group, 0, TRENCH_HALF_H - 0.1, TRENCH_HALF_W * 2, false);
      sweepCarriage = new THREE16.Group();
      for (const bx of [-1.6, 0, 1.6]) {
        this.addVerticalBeamUnit(sweepCarriage, bx, beamPulseGroups);
      }
      const haze = new THREE16.Mesh(
        new THREE16.PlaneGeometry(3.8, TRENCH_HALF_H * 1.85),
        this.latticeMat
      );
      sweepCarriage.add(haze);
      group.add(sweepCarriage);
    } else if (pattern === "core_center") {
      coreCenterX = 0;
      coreHalfW = 2.75;
      coreHalfH = TRENCH_HALF_H - 0.55;
      safeCenterX = 0;
      safeCenterY = 0;
      this.addGantryRail(group, 0, -TRENCH_HALF_H + 0.1, TRENCH_HALF_W * 2, false);
      this.addGantryRail(group, 0, TRENCH_HALF_H - 0.1, TRENCH_HALF_W * 2, false);
      for (const side of [-1, 1]) {
        for (const bx of [3.5, 5.2, 6.8]) {
          this.addVerticalBeamUnit(group, side * bx, beamPulseGroups);
        }
        const haze = new THREE16.Mesh(
          new THREE16.PlaneGeometry(4.1, TRENCH_HALF_H * 1.85),
          this.latticeMat
        );
        haze.position.set(side * 5.2, 0, 0);
        group.add(haze);
      }
      const built = this.buildCrackedCoreSection(group, coreCenterX, coreHalfW, coreHalfH);
      corePanelMesh = built.corePanelMesh;
      coreCrystalGroup = built.coreCrystalGroup;
      coreMaterial = built.coreMaterial;
      hexBreachMesh = built.hexBreachMesh;
      hexBreachMaterial = built.hexBreachMaterial;
      breachGuideMeshes = built.breachGuideMeshes;
    } else if (pattern === "core_left" || pattern === "core_right") {
      const coreSign = pattern === "core_left" ? -1 : 1;
      coreCenterX = coreSign * 3.9;
      coreHalfW = 2.85;
      coreHalfH = TRENCH_HALF_H - 0.55;
      safeCenterX = coreCenterX;
      safeCenterY = 0;
      this.addGantryRail(group, 0, -TRENCH_HALF_H + 0.1, TRENCH_HALF_W * 2, false);
      this.addGantryRail(group, 0, TRENCH_HALF_H - 0.1, TRENCH_HALF_W * 2, false);
      const solidSign = -coreSign;
      const beamXs = [-0.4, 1.8, 4.1, 6.4].map((x) => x * solidSign);
      for (const bx of beamXs) {
        this.addVerticalBeamUnit(group, bx, beamPulseGroups);
      }
      const haze = new THREE16.Mesh(
        new THREE16.PlaneGeometry(7.8, TRENCH_HALF_H * 1.85),
        this.latticeMat
      );
      haze.position.set(solidSign * 3, 0, 0);
      group.add(haze);
      const built = this.buildCrackedCoreSection(group, coreCenterX, coreHalfW, coreHalfH);
      corePanelMesh = built.corePanelMesh;
      coreCrystalGroup = built.coreCrystalGroup;
      coreMaterial = built.coreMaterial;
      hexBreachMesh = built.hexBreachMesh;
      hexBreachMaterial = built.hexBreachMaterial;
      breachGuideMeshes = built.breachGuideMeshes;
    } else if (pattern === "scanner_horizontal") {
      scannerAxis = "horizontal";
      safeCenterX = 0;
      safeCenterY = 0;
      this.addGantryRail(group, -TRENCH_HALF_W + 0.12, 0, TRENCH_HALF_H * 2, true);
      this.addGantryRail(group, TRENCH_HALF_W - 0.12, 0, TRENCH_HALF_H * 2, true);
      scannerBeamGroup = new THREE16.Group();
      const leftCarriage = this.createMechanicalEmitter("scanner");
      leftCarriage.position.set(-TRENCH_HALF_W, 0, 0);
      leftCarriage.rotation.z = -Math.PI / 2;
      scannerBeamGroup.add(leftCarriage);
      const rightCarriage = this.createMechanicalEmitter("scanner");
      rightCarriage.position.set(TRENCH_HALF_W, 0, 0);
      rightCarriage.rotation.z = Math.PI / 2;
      scannerBeamGroup.add(rightCarriage);
      const span = TRENCH_HALF_W * 2 - 2;
      const beam = this.createScannerBeam(span);
      beam.rotation.z = Math.PI / 2;
      scannerBeamGroup.add(beam);
      group.add(scannerBeamGroup);
    } else {
      scannerAxis = "vertical";
      safeCenterX = 0;
      safeCenterY = 0;
      this.addGantryRail(group, 0, -TRENCH_HALF_H + 0.1, TRENCH_HALF_W * 2, false);
      this.addGantryRail(group, 0, TRENCH_HALF_H - 0.1, TRENCH_HALF_W * 2, false);
      scannerBeamGroup = new THREE16.Group();
      const floorCarriage = this.createMechanicalEmitter("scanner");
      floorCarriage.position.set(0, -TRENCH_HALF_H, 0);
      scannerBeamGroup.add(floorCarriage);
      const ceilCarriage = this.createMechanicalEmitter("scanner");
      ceilCarriage.position.set(0, TRENCH_HALF_H, 0);
      ceilCarriage.rotation.z = Math.PI;
      scannerBeamGroup.add(ceilCarriage);
      const span = TRENCH_HALF_H * 2 - 2;
      const beam = this.createScannerBeam(span);
      scannerBeamGroup.add(beam);
      group.add(scannerBeamGroup);
    }
    return {
      group,
      pattern,
      gateType,
      dist: 138,
      speed: 28,
      phase: 0,
      humPlayed: false,
      warned: false,
      resolved: false,
      active: false,
      inPool: true,
      physicsEnabled: false,
      movementEnabled: false,
      vfxEnabled: false,
      sfxEnabled: false,
      sweepCarriage,
      sweepX: 0,
      beamPulseGroups,
      safeCenterX,
      safeCenterY,
      coreCenterX,
      coreCenterY,
      coreHalfW,
      coreHalfH,
      coreHp: 3,
      coreMaxHp: 3,
      breached: false,
      breachPhase: "intact",
      breachTimer: 0,
      breachImplodeDuration: 0.24,
      coreHitFlash: 0,
      corePanelMesh,
      coreCrystalGroup,
      coreMaterial,
      hexBreachMesh,
      hexBreachMaterial,
      breachGuideMeshes,
      scannerAxis,
      scannerPos: 0,
      scannerHalfBand: 1.75,
      scannerBeamGroup,
      scannerCountered: false
    };
  }
  acquire(pattern, spawnDist, speed) {
    let arr = this.envPool?.acquireLaserArray(pattern) ?? null;
    if (!arr) {
      arr = this.buildLaserArray(pattern);
      this.scene.add(arr.group);
      arr.active = true;
      arr.inPool = false;
      arr.physicsEnabled = true;
      arr.movementEnabled = true;
    }
    if (!arr.group.parent) {
      this.scene.add(arr.group);
    }
    arr.dist = spawnDist;
    arr.speed = speed;
    arr.phase = Math.random() * Math.PI * 2;
    arr.humPlayed = false;
    arr.warned = false;
    arr.resolved = false;
    arr.sweepX = 0;
    if (arr.sweepCarriage) {
      arr.sweepCarriage.position.x = 0;
    }
    arr.coreHp = arr.coreMaxHp;
    arr.breached = false;
    arr.breachPhase = "intact";
    arr.breachTimer = 0;
    arr.coreHitFlash = 0;
    if (arr.corePanelMesh) arr.corePanelMesh.visible = true;
    if (arr.coreCrystalGroup) {
      arr.coreCrystalGroup.visible = true;
      arr.coreCrystalGroup.scale.setScalar(1);
    }
    if (arr.coreMaterial) {
      arr.coreMaterial.uniforms.uDamage.value = 0;
      arr.coreMaterial.uniforms.uHitFlash.value = 0;
    }
    if (arr.hexBreachMesh) {
      arr.hexBreachMesh.visible = false;
      arr.hexBreachMesh.scale.set(1, 1, 1);
    }
    if (arr.hexBreachMaterial) {
      arr.hexBreachMaterial.uniforms.uProgress.value = 0;
    }
    for (const guide of arr.breachGuideMeshes) {
      guide.visible = false;
    }
    arr.scannerPos = 0;
    arr.scannerCountered = false;
    if (arr.scannerBeamGroup) {
      arr.scannerBeamGroup.visible = true;
      arr.scannerBeamGroup.position.set(0, 0, 0);
    }
    arr.group.visible = true;
    return arr;
  }
  release(arr) {
    if (this.envPool) {
      this.envPool.releaseLaserArray(arr);
      return;
    }
    arr.active = false;
    arr.inPool = true;
    arr.physicsEnabled = false;
    arr.movementEnabled = false;
    arr.group.visible = false;
    arr.group.position.set(0, POOL_PARK_Y3, 0);
  }
  /**
   * Applies pulse laser damage to a Cracked Cyan-Core Gate panel.
   * Returns 'damaged' | 'breached' | 'ignored'.
   */
  damageCore(arr, amount) {
    if (arr.gateType !== "cracked_core" || arr.breached) return "ignored";
    arr.coreHp = Math.max(0, arr.coreHp - amount);
    arr.coreHitFlash = 1;
    if (arr.coreMaterial) {
      arr.coreMaterial.uniforms.uDamage.value = 1 - arr.coreHp / arr.coreMaxHp;
      arr.coreMaterial.uniforms.uHitFlash.value = 1;
    }
    if (arr.coreHp <= 0) {
      arr.breached = true;
      arr.breachPhase = "imploding";
      arr.breachTimer = 0;
      if (arr.corePanelMesh) arr.corePanelMesh.visible = false;
      if (arr.coreCrystalGroup) arr.coreCrystalGroup.visible = false;
      if (arr.hexBreachMesh) {
        arr.hexBreachMesh.visible = true;
        arr.hexBreachMesh.scale.set(1, 1, 1);
      }
      if (arr.hexBreachMaterial) {
        arr.hexBreachMaterial.uniforms.uProgress.value = 0;
      }
      for (const guide of arr.breachGuideMeshes) {
        guide.visible = true;
      }
      arr.safeCenterX = arr.coreCenterX;
      arr.safeCenterY = 0;
      return "breached";
    }
    return "damaged";
  }
  /**
   * Neutralizes a sweeping scanner beam visually after a successful timed dash or shield parry.
   */
  markScannerCountered(arr) {
    arr.scannerCountered = true;
    if (arr.scannerBeamGroup) {
      arr.scannerBeamGroup.visible = false;
    }
  }
  isOutOfView(arr, frustum) {
    if (arr.dist < -6) return true;
    if (arr.dist > 165) return true;
    if (frustum && arr.dist < 6 && this.envPool?.isPositionInFov) {
      return !this.envPool.isPositionInFov(arr.group.position, 10.5, frustum, 165);
    }
    return false;
  }
  /**
   * Animates shared emitter beacons, laser shimmer, sweeping carriages,
   * cracked cyan-core pulses, hex-grid implosions, and sweeping scanner beams.
   */
  animate(arrays, elapsed, dt, onHexShatter) {
    const strobe = 0.5 + 0.5 * Math.sin(elapsed * 14);
    this.beaconMat.emissiveIntensity = 1.1 + strobe * 2.4;
    this.cyanBeaconMat.emissiveIntensity = 1.4 + strobe * 2.2;
    this.lensMat.emissiveIntensity = 2.1 + strobe * 0.9;
    this.cyanLensMat.emissiveIntensity = 2.2 + strobe * 1.1;
    this.scannerLensMat.emissiveIntensity = 2.3 + strobe * 1.2;
    this.beamMidMat.opacity = 0.56 + 0.14 * Math.sin(elapsed * 26);
    this.beamOuterMat.opacity = 0.2 + 0.08 * Math.sin(elapsed * 18 + 0.8);
    this.scannerMidMat.opacity = 0.64 + 0.16 * Math.sin(elapsed * 30);
    this.scannerOuterMat.opacity = 0.24 + 0.1 * Math.sin(elapsed * 22);
    this.coreCrystalMat.emissiveIntensity = 2.6 + 0.9 * Math.sin(elapsed * 9);
    for (const arr of arrays) {
      if (!arr.active || arr.inPool || !arr.movementEnabled) continue;
      if (arr.pattern === "sweep" && arr.sweepCarriage) {
        const oscX = Math.sin(elapsed * 1.9 + arr.phase) * 3.8;
        arr.sweepX = oscX;
        arr.sweepCarriage.position.x = oscX;
        arr.safeCenterX = oscX >= 0 ? -4.8 : 4.8;
        arr.safeCenterY = 0;
      } else if (arr.gateType === "cracked_core") {
        if (arr.coreHitFlash > 0) {
          arr.coreHitFlash = Math.max(0, arr.coreHitFlash - dt * 6.5);
        }
        if (arr.coreMaterial) {
          arr.coreMaterial.uniforms.uTime.value = elapsed;
          arr.coreMaterial.uniforms.uHitFlash.value = arr.coreHitFlash;
        }
        if (arr.coreCrystalGroup && arr.coreCrystalGroup.visible) {
          arr.coreCrystalGroup.rotation.z = elapsed * 1.8 + arr.phase;
          const crystal = arr.coreCrystalGroup.children[0];
          if (crystal) {
            crystal.rotation.y = elapsed * 2.6;
            crystal.rotation.x = elapsed * 1.4;
          }
          const pulseScale = 1 + 0.08 * Math.sin(elapsed * 7) + arr.coreHitFlash * 0.22;
          arr.coreCrystalGroup.scale.setScalar(pulseScale);
        }
        if (arr.breachPhase === "imploding" && arr.hexBreachMesh && arr.hexBreachMaterial) {
          arr.breachTimer += dt;
          const p = Math.min(1, arr.breachTimer / arr.breachImplodeDuration);
          arr.hexBreachMaterial.uniforms.uTime.value = elapsed;
          arr.hexBreachMaterial.uniforms.uProgress.value = p;
          const easeIn = p * p;
          const sx = Math.max(0.16, 1 - easeIn * 0.82);
          const sy = Math.max(0.16, 1 - easeIn * 0.82);
          arr.hexBreachMesh.scale.set(sx, sy, 1);
          if (p >= 1) {
            arr.breachPhase = "shattered";
            arr.hexBreachMesh.visible = false;
            onHexShatter?.(arr);
          }
        }
      } else if (arr.gateType === "scanner_sweep" && arr.scannerBeamGroup && !arr.scannerCountered) {
        if (arr.scannerAxis === "horizontal") {
          const oscY = Math.sin(elapsed * 2.15 + arr.phase) * (TRENCH_HALF_H - 1.35);
          arr.scannerPos = oscY;
          arr.scannerBeamGroup.position.y = oscY;
          arr.safeCenterX = 0;
          arr.safeCenterY = oscY >= 0 ? -3 : 3;
        } else {
          const oscX = Math.sin(elapsed * 2.05 + arr.phase) * (TRENCH_HALF_W - 1.8);
          arr.scannerPos = oscX;
          arr.scannerBeamGroup.position.x = oscX;
          arr.safeCenterX = oscX >= 0 ? -4.8 : 4.8;
          arr.safeCenterY = 0;
        }
      }
    }
  }
  /**
   * Returns true if the player at (playerX, playerY) hits a blocked laser/core/scanner zone.
   */
  checkCollision(arr, playerX, playerY) {
    switch (arr.pattern) {
      case "left_open":
        return playerX > -1;
      case "right_open":
        return playerX < 1;
      case "center_open":
        return Math.abs(playerX) > 2.75;
      case "high_gap":
        return playerY < 0.35;
      case "low_gap":
        return playerY > -0.35;
      case "sweep":
        return Math.abs(playerX - arr.sweepX) < 2.05;
      case "core_center":
      case "core_left":
      case "core_right": {
        if (!arr.breached) return true;
        return Math.abs(playerX - arr.coreCenterX) > arr.coreHalfW + 0.25;
      }
      case "scanner_horizontal":
        if (arr.scannerCountered) return false;
        return Math.abs(playerY - arr.scannerPos) < arr.scannerHalfBand;
      case "scanner_vertical":
        if (arr.scannerCountered) return false;
        return Math.abs(playerX - arr.scannerPos) < arr.scannerHalfBand + 0.35;
    }
  }
};

// src/hud.ts
var CSS_5CM_PX = 5 * 96 / 2.54;
function measureSnapGridZonePx() {
  if (typeof document === "undefined") return CSS_5CM_PX;
  const el = document.getElementById("aim-grid-canvas");
  if (!el) return CSS_5CM_PX;
  const rect = el.getBoundingClientRect();
  if (rect.width > 1 && rect.height > 1) {
    return Math.min(rect.width, rect.height);
  }
  return CSS_5CM_PX;
}
function computeGridMetrics(w, h, zonePx = measureSnapGridZonePx()) {
  const width = Math.max(1, w);
  const height = Math.max(1, h);
  const centerX = width * 0.5;
  const centerY = height * 0.5;
  const gridSpan = Math.max(32, Math.min(zonePx > 0 ? zonePx : CSS_5CM_PX, width, height));
  const targetCellPx = 15;
  const maxCol = Math.max(1, Math.min(6, Math.floor((gridSpan / targetCellPx - 1) * 0.5)));
  const maxRow = maxCol;
  const cellSize = gridSpan / (maxCol * 2 + 1);
  return { width, height, centerX, centerY, cellSize, maxCol, maxRow };
}
var HudController = class {
  rootEl = document.getElementById("game-root");
  visorFx = document.getElementById("visor-fx");
  gridCanvas = document.getElementById("aim-grid-canvas");
  gridCtx = this.gridCanvas.getContext("2d");
  touchZonesEl = document.getElementById("touch-zones");
  touchAimPad = document.getElementById("touch-aim-pad");
  touchMovePad = document.getElementById("touch-move-pad");
  touchAimPuck = document.getElementById("touch-aim-puck");
  touchMovePuck = document.getElementById("touch-move-puck");
  touchParryBtn = document.getElementById("touch-parry-btn");
  touchParryLabel = document.getElementById("touch-parry-label");
  touchEmpBtn = document.getElementById("touch-emp-btn");
  touchEmpLabel = document.getElementById("touch-emp-label");
  touchEmpRing = document.getElementById("touch-emp-ring");
  hudLayer = document.getElementById("hud-layer");
  reticleEl = document.getElementById("reticle");
  popupLayer = document.getElementById("popup-layer");
  titleScreen = document.getElementById("screen-title");
  pauseScreen = document.getElementById("screen-pause");
  gameOverScreen = document.getElementById("screen-gameover");
  draftScreen = document.getElementById("screen-upgrade-draft");
  draftCardsContainer = document.getElementById("draft-cards-container");
  draftTimerBar = document.getElementById("draft-timer-bar");
  hullVal = document.getElementById("hud-hull-val");
  hullBar = document.getElementById("hud-hull-bar");
  shieldVal = document.getElementById("hud-shield-val");
  shieldBar = document.getElementById("hud-shield-bar");
  waveLabel = document.getElementById("hud-wave-label");
  threatLabel = document.getElementById("hud-threat-label");
  bannerEl = document.getElementById("hud-banner");
  scoreEl = document.getElementById("hud-score");
  multEl = document.getElementById("hud-mult");
  streakBar = document.getElementById("hud-streak-bar");
  empPill = document.getElementById("hud-emp-pill");
  empText = document.getElementById("hud-emp-text");
  empBar = document.getElementById("hud-emp-bar");
  dashPill = document.getElementById("hud-dash-pill");
  dashText = document.getElementById("hud-dash-text");
  dashBar = document.getElementById("hud-dash-bar");
  parryPill = document.getElementById("hud-parry-pill");
  parryText = document.getElementById("hud-parry-text");
  titleBest = document.getElementById("title-best-score");
  muteBtn = document.getElementById("btn-mute");
  musicToggleBtn = document.getElementById("btn-music-toggle");
  aimAssistBtn = document.getElementById("btn-aim-assist");
  sensInput = document.getElementById("input-sens");
  sensLabel = document.getElementById("lbl-sens");
  fullscreenMenuBtn = document.getElementById("btn-fullscreen-menu");
  hostilesBar = document.getElementById("hud-hostiles-bar");
  tiltBtn = document.getElementById("btn-tilt");
  titleMuteBtn = document.getElementById("btn-title-mute");
  goScore = document.getElementById("go-score");
  goBest = document.getElementById("go-best");
  goWave = document.getElementById("go-wave");
  goMult = document.getElementById("go-mult");
  goParries = document.getElementById("go-parries");
  goKills = document.getElementById("go-kills");
  bannerTimer = 0;
  hitFlashTimer = 0;
  damageFlashTimer = 0;
  parryFlashTimer = 0;
  dashFlashTimer = 0;
  empFlashTimer = 0;
  glitchTimer = 0;
  movePadParryPulseTimer = 0;
  gridCleared = false;
  constructor(callbacks) {
    document.getElementById("btn-start")?.addEventListener("click", (e) => {
      e.stopPropagation();
      callbacks.onStart();
    });
    document.getElementById("btn-restart")?.addEventListener("click", (e) => {
      e.stopPropagation();
      callbacks.onRestart();
    });
    document.getElementById("btn-restart-pause")?.addEventListener("click", (e) => {
      e.stopPropagation();
      callbacks.onRestart();
    });
    document.getElementById("btn-pause")?.addEventListener("click", (e) => {
      e.stopPropagation();
      callbacks.onPause();
    });
    document.getElementById("btn-resume")?.addEventListener("click", (e) => {
      e.stopPropagation();
      callbacks.onResume();
    });
    this.muteBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      callbacks.onToggleMute();
    });
    this.tiltBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      callbacks.onToggleTilt();
    });
    this.titleMuteBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      callbacks.onToggleMute();
    });
    this.musicToggleBtn?.addEventListener("click", (e) => {
      e.stopPropagation();
      callbacks.onToggleMusic?.();
    });
    this.aimAssistBtn?.addEventListener("click", (e) => {
      e.stopPropagation();
      callbacks.onToggleAimAssist?.();
    });
    this.sensInput?.addEventListener("input", (e) => {
      e.stopPropagation();
      const v = parseFloat(this.sensInput.value) || 1;
      if (this.sensLabel) this.sensLabel.textContent = `${v.toFixed(1)}x`;
      callbacks.onChangeSensitivity?.(v);
    });
    this.fullscreenMenuBtn?.addEventListener("click", (e) => {
      e.stopPropagation();
      callbacks.onToggleFullscreen?.();
    });
    if (this.touchParryBtn) {
      let parryPointerId = null;
      this.touchParryBtn.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        e.stopPropagation();
        parryPointerId = e.pointerId;
        try {
          this.touchParryBtn?.setPointerCapture(e.pointerId);
        } catch {
        }
        this.touchParryBtn?.classList.add("pressed");
        callbacks.onTouchParryStart?.();
      });
      const endParry = (e) => {
        if (parryPointerId !== null && e.pointerId !== parryPointerId) return;
        e.stopPropagation();
        parryPointerId = null;
        this.touchParryBtn?.classList.remove("pressed");
        callbacks.onTouchParryEnd?.();
      };
      this.touchParryBtn.addEventListener("pointerup", endParry);
      this.touchParryBtn.addEventListener("pointercancel", endParry);
      this.touchParryBtn.addEventListener("lostpointercapture", endParry);
    }
    if (this.touchEmpBtn) {
      this.touchEmpBtn.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        e.stopPropagation();
        this.touchEmpBtn?.classList.add("pressed");
        callbacks.onTouchEmp?.();
      });
      const endEmp = (e) => {
        e.stopPropagation();
        this.touchEmpBtn?.classList.remove("pressed");
      };
      this.touchEmpBtn.addEventListener("pointerup", endEmp);
      this.touchEmpBtn.addEventListener("pointercancel", endEmp);
      this.touchEmpBtn.addEventListener("pointerleave", endEmp);
    }
  }
  showBanner(text, tone = "pink", duration = 2) {
    this.bannerEl.textContent = text;
    this.bannerEl.classList.remove("cyan", "amber", "visible");
    if (tone === "cyan") this.bannerEl.classList.add("cyan");
    if (tone === "amber") this.bannerEl.classList.add("amber");
    void this.bannerEl.offsetWidth;
    this.bannerEl.classList.add("visible");
    this.bannerTimer = duration;
  }
  triggerHitMarker() {
    this.hitFlashTimer = 0.12;
    this.reticleEl.classList.add("hit-flash");
  }
  triggerDamageFlash() {
    this.damageFlashTimer = 0.24;
    this.visorFx.classList.add("damage-flash");
  }
  triggerParryFlash() {
    this.parryFlashTimer = 0.22;
    this.visorFx.classList.add("parry-flash");
  }
  triggerDashFlash() {
    this.dashFlashTimer = 0.22;
    this.visorFx.classList.add("dash-flash");
  }
  triggerEmpFlash() {
    this.empFlashTimer = 0.34;
    this.visorFx.classList.add("emp-flash");
  }
  triggerMovePadParryPulse() {
    this.movePadParryPulseTimer = 0.28;
    this.touchMovePad.classList.add("parry-pulse");
  }
  triggerGlitchFx() {
    this.glitchTimer = 0.45;
    this.visorFx.classList.remove("glitch-active");
    void this.visorFx.offsetWidth;
    this.visorFx.classList.add("glitch-active");
    this.reticleEl.classList.add("glitching");
  }
  spawnPopup(screenX, screenY, text, isParry = false) {
    const el = document.createElement("div");
    el.className = isParry ? "score-popup parry" : "score-popup";
    el.textContent = text;
    const stackOffset = this.popupLayer.childElementCount % 4 * 24;
    el.style.left = `${screenX}px`;
    el.style.top = `${screenY - stackOffset}px`;
    this.popupLayer.appendChild(el);
    setTimeout(() => el.remove(), 650);
  }
  updateReticleAndGrid(metrics, _col, _row, snappedPxX, snappedPxY, firing, shieldUp) {
    const minDim = Math.min(metrics.width, metrics.height);
    const baseCellSize = Math.round(Math.max(30, Math.min(38, minDim / 11)));
    const reticleSize = Math.round(baseCellSize * 1.28);
    this.reticleEl.style.width = `${reticleSize}px`;
    this.reticleEl.style.height = `${reticleSize}px`;
    this.reticleEl.style.transform = `translate3d(${snappedPxX}px, ${snappedPxY}px, 0) translate(-50%, -50%)`;
    this.reticleEl.classList.toggle("firing", firing);
    this.reticleEl.classList.toggle("shield-up", shieldUp);
    if (!this.gridCleared) {
      this.gridCtx.clearRect(0, 0, this.gridCanvas.width, this.gridCanvas.height);
      this.gridCleared = true;
    }
  }
  updateTouchZones(state) {
    this.touchZonesEl.classList.toggle("active", state.visible);
    if (!state.visible) return;
    this.touchAimPad.classList.toggle("engaged", state.aimActive);
    this.touchAimPad.classList.toggle("fire-pulse", Boolean(state.aimFiring));
    this.touchMovePad.classList.toggle("engaged", state.moveActive);
    this.touchAimPuck.classList.toggle("visible", state.aimActive);
    if (state.aimActive) {
      this.touchAimPuck.style.left = `${state.aimX}px`;
      this.touchAimPuck.style.top = `${state.aimY}px`;
    }
    this.touchMovePuck.classList.toggle("visible", state.moveActive);
    if (state.moveActive) {
      this.touchMovePuck.style.left = `${state.moveX}px`;
      this.touchMovePuck.style.top = `${state.moveY}px`;
    }
  }
  tickTimers(dt) {
    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) {
        this.bannerEl.classList.remove("visible");
      }
    }
    if (this.hitFlashTimer > 0) {
      this.hitFlashTimer -= dt;
      if (this.hitFlashTimer <= 0) {
        this.reticleEl.classList.remove("hit-flash");
      }
    }
    if (this.damageFlashTimer > 0) {
      this.damageFlashTimer -= dt;
      if (this.damageFlashTimer <= 0) {
        this.visorFx.classList.remove("damage-flash");
      }
    }
    if (this.parryFlashTimer > 0) {
      this.parryFlashTimer -= dt;
      if (this.parryFlashTimer <= 0) {
        this.visorFx.classList.remove("parry-flash");
      }
    }
    if (this.dashFlashTimer > 0) {
      this.dashFlashTimer -= dt;
      if (this.dashFlashTimer <= 0) {
        this.visorFx.classList.remove("dash-flash");
      }
    }
    if (this.empFlashTimer > 0) {
      this.empFlashTimer -= dt;
      if (this.empFlashTimer <= 0) {
        this.visorFx.classList.remove("emp-flash");
      }
    }
    if (this.glitchTimer > 0) {
      this.glitchTimer -= dt;
      if (this.glitchTimer <= 0) {
        this.reticleEl.classList.remove("glitching");
      }
    }
    if (this.movePadParryPulseTimer > 0) {
      this.movePadParryPulseTimer -= dt;
      if (this.movePadParryPulseTimer <= 0) {
        this.touchMovePad.classList.remove("parry-pulse");
      }
    }
  }
  showUpgradeDraft(cards, onSelect) {
    if (!this.draftScreen || !this.draftCardsContainer) return;
    this.draftCardsContainer.innerHTML = "";
    cards.forEach((card, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "upgrade-card";
      btn.innerHTML = `
        <span class="upgrade-key-badge">[${idx + 1}]</span>
        <div class="upgrade-card-name">${card.name}</div>
        <div class="upgrade-card-desc">${card.desc}</div>
        <div class="upgrade-card-tag">${card.tag}</div>
      `;
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        onSelect(idx);
      });
      this.draftCardsContainer.appendChild(btn);
    });
    this.draftScreen.classList.remove("hidden");
  }
  updateUpgradeDraftTimer(fraction) {
    if (!this.draftTimerBar) return;
    const pct = Math.max(0, Math.min(100, fraction * 100));
    this.draftTimerBar.style.width = `${pct}%`;
  }
  hideUpgradeDraft() {
    this.draftScreen?.classList.add("hidden");
  }
  setTouchMode(isTouch) {
    this.rootEl.classList.toggle("touch-mode", isTouch);
  }
  sync(state) {
    const isTitle = state.screen === "title";
    const isPlaying = state.screen === "playing";
    const isPaused = state.screen === "paused";
    const isGameOver = state.screen === "gameover";
    this.titleScreen.classList.toggle("hidden", !isTitle);
    this.pauseScreen.classList.toggle("hidden", !isPaused);
    this.gameOverScreen.classList.toggle("hidden", !isGameOver);
    this.hudLayer.classList.toggle("hidden", isTitle);
    this.gridCanvas.classList.toggle("hidden", !isPlaying);
    this.reticleEl.classList.toggle("hidden", !isPlaying);
    this.rootEl.classList.toggle("playing-cursor", isPlaying);
    this.titleBest.textContent = `HIGH SCORE: ${state.highScore.toLocaleString("en-US").padStart(6, "0")}`;
    this.muteBtn.textContent = state.muted ? "SFX OFF" : "SFX ON";
    this.titleMuteBtn.textContent = state.muted ? "AUDIO: OFF" : "AUDIO: ON";
    this.tiltBtn.textContent = state.tiltEnabled ? "TILT ON" : "TILT OFF";
    this.tiltBtn.classList.toggle("active", state.tiltEnabled);
    const hullPct = Math.max(0, Math.min(100, Math.round(state.hull / state.maxHull * 100)));
    this.hullVal.textContent = `${hullPct}%`;
    this.hullBar.style.width = `${hullPct}%`;
    const shieldPct = Math.max(
      0,
      Math.min(100, Math.round(state.shieldEnergy / state.maxShieldEnergy * 100))
    );
    this.shieldVal.textContent = `${shieldPct}%`;
    this.shieldBar.style.width = `${shieldPct}%`;
    this.waveLabel.textContent = `LVL ${state.level} \xB7 W${String(state.wave).padStart(2, "0")}`;
    this.threatLabel.textContent = state.bossActive ? "SECTOR BOSS" : `HOSTILES: ${state.enemiesRemaining}`;
    if (this.hostilesBar) {
      const pct = state.bossActive ? 100 : Math.min(100, state.enemiesRemaining * 10);
      this.hostilesBar.style.width = `${Math.max(4, pct)}%`;
    }
    this.scoreEl.textContent = state.score.toLocaleString("en-US").padStart(6, "0");
    this.multEl.textContent = state.multiplier >= 8 ? "8x MAX" : `${state.multiplier}x`;
    this.multEl.classList.toggle("max-tier", state.multiplier >= 6);
    const streakProgress = state.hitStreak % 4 / 4 * 100;
    this.streakBar.style.width = state.multiplier >= 8 ? "100%" : `${streakProgress}%`;
    const dashReady = state.dashCooldown <= 0.01;
    this.dashPill.classList.toggle("ready", dashReady || state.player.isDashing);
    this.dashText.textContent = state.player.isDashing ? "DASHING!" : dashReady ? "DASH READY" : `DASH ${state.dashCooldown.toFixed(1)}S`;
    const dashPct = dashReady ? 100 : Math.max(0, Math.min(100, (1 - state.dashCooldown / state.dashMaxCooldown) * 100));
    this.dashBar.style.width = `${dashPct}%`;
    const empReady = state.empCooldown <= 0.01;
    this.empPill.classList.toggle("ready", empReady);
    this.empText.textContent = empReady ? "EMP READY" : `EMP ${state.empCooldown.toFixed(1)}S`;
    const empPct = empReady ? 100 : Math.max(0, Math.min(100, (1 - state.empCooldown / state.empMaxCooldown) * 100));
    this.empBar.style.width = `${empPct}%`;
    const parryAlert = Boolean(state.parryableInWindow);
    this.parryPill.classList.toggle("ready", state.player.shieldActive || parryAlert);
    this.parryPill.classList.toggle("parry-alert", parryAlert);
    this.parryText.textContent = parryAlert ? "PARRY NOW!" : state.player.parryWindow ? "PARRY WINDOW!" : state.player.shieldActive ? "SHIELD ACTIVE" : "SHIELD PARRY";
    if (this.touchEmpBtn) {
      this.touchEmpBtn.classList.toggle("ready", empReady);
      this.touchEmpBtn.classList.toggle("cooling", !empReady);
      if (this.touchEmpLabel) {
        this.touchEmpLabel.textContent = empReady ? "EMP" : `${Math.ceil(state.empCooldown)}S`;
      }
      if (this.touchEmpRing) {
        const circumference = 176;
        this.touchEmpRing.style.strokeDashoffset = `${circumference * (1 - empPct / 100)}`;
      }
    }
    if (this.touchParryBtn) {
      this.touchParryBtn.classList.toggle("active", state.player.shieldActive);
      this.touchParryBtn.classList.toggle("parry-alert", parryAlert);
      if (this.touchParryLabel) {
        this.touchParryLabel.textContent = parryAlert ? "PARRY!" : state.player.shieldActive ? "SHIELD" : "PARRY";
      }
    }
    if (isGameOver) {
      this.goScore.textContent = state.score.toLocaleString("en-US");
      this.goBest.textContent = state.highScore.toLocaleString("en-US");
      this.goWave.textContent = String(state.wave);
      this.goMult.textContent = `${state.maxMultiplierReached}x`;
      this.goParries.textContent = String(state.parries);
      this.goKills.textContent = String(state.kills);
    }
  }
};

// src/levelHologram.ts
import * as THREE17 from "three";
var LevelHologram = class {
  group = new THREE17.Group();
  spinGroup = new THREE17.Group();
  textGroup = new THREE17.Group();
  topRing;
  bottomRing;
  plateCanvas;
  plateTexture;
  textCanvas;
  textCtx;
  textTexture;
  plateMat;
  primaryMat;
  echoMat;
  frameMat;
  frameWireMat;
  ringMat;
  holoLight;
  _active = false;
  _level = 1;
  _text = "Level 1";
  _remaining = 0;
  _duration = 5;
  constructor() {
    this.group.visible = false;
    this.group.position.set(0, 0.32, -6.2);
    this.group.add(this.spinGroup);
    this.group.add(this.textGroup);
    this.plateCanvas = document.createElement("canvas");
    this.plateCanvas.width = 1024;
    this.plateCanvas.height = 288;
    this.renderBackingPlate();
    this.plateTexture = new THREE17.CanvasTexture(this.plateCanvas);
    this.plateTexture.colorSpace = THREE17.SRGBColorSpace;
    this.plateTexture.minFilter = THREE17.LinearFilter;
    this.plateTexture.magFilter = THREE17.LinearFilter;
    this.textCanvas = document.createElement("canvas");
    this.textCanvas.width = 1024;
    this.textCanvas.height = 288;
    this.textCtx = this.textCanvas.getContext("2d");
    this.textTexture = new THREE17.CanvasTexture(this.textCanvas);
    this.textTexture.colorSpace = THREE17.SRGBColorSpace;
    this.textTexture.minFilter = THREE17.LinearFilter;
    this.textTexture.magFilter = THREE17.LinearFilter;
    this.plateMat = new THREE17.MeshBasicMaterial({
      map: this.plateTexture,
      color: 16777215,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
      side: THREE17.DoubleSide
    });
    this.primaryMat = new THREE17.MeshBasicMaterial({
      map: this.textTexture,
      color: 16777215,
      transparent: true,
      opacity: 0.96,
      depthWrite: false,
      side: THREE17.FrontSide
    });
    this.echoMat = new THREE17.MeshBasicMaterial({
      map: this.textTexture,
      color: 59647,
      transparent: true,
      opacity: 0.28,
      blending: THREE17.AdditiveBlending,
      depthWrite: false,
      side: THREE17.FrontSide
    });
    this.frameMat = new THREE17.MeshBasicMaterial({
      color: 62975,
      transparent: true,
      opacity: 0.72,
      blending: THREE17.AdditiveBlending,
      depthWrite: false
    });
    this.frameWireMat = new THREE17.LineBasicMaterial({
      color: 62975,
      transparent: true,
      opacity: 0.78,
      blending: THREE17.AdditiveBlending,
      depthWrite: false
    });
    this.ringMat = new THREE17.MeshBasicMaterial({
      color: 2946559,
      transparent: true,
      opacity: 0.58,
      blending: THREE17.AdditiveBlending,
      depthWrite: false
    });
    const planeW = 3.7;
    const planeH = 1.04;
    const planeGeo = new THREE17.PlaneGeometry(planeW, planeH);
    const plateMesh = new THREE17.Mesh(planeGeo, this.plateMat);
    plateMesh.renderOrder = 30;
    this.spinGroup.add(plateMesh);
    const echoMesh = new THREE17.Mesh(planeGeo, this.echoMat);
    echoMesh.position.z = 0.025;
    echoMesh.scale.set(1.015, 1.02, 1);
    echoMesh.renderOrder = 31;
    this.textGroup.add(echoMesh);
    const primaryMesh = new THREE17.Mesh(planeGeo, this.primaryMat);
    primaryMesh.position.z = 0.055;
    primaryMesh.renderOrder = 32;
    this.textGroup.add(primaryMesh);
    const frameBoxGeo = new THREE17.BoxGeometry(planeW + 0.24, planeH + 0.16, 0.22);
    const frameEdges = new THREE17.EdgesGeometry(frameBoxGeo);
    const frameWire = new THREE17.LineSegments(frameEdges, this.frameWireMat);
    frameWire.renderOrder = 30;
    this.spinGroup.add(frameWire);
    frameBoxGeo.dispose();
    const ringGeo = new THREE17.TorusGeometry(1.45, 0.02, 8, 48);
    ringGeo.rotateX(Math.PI / 2);
    this.topRing = new THREE17.Mesh(ringGeo, this.ringMat);
    this.topRing.position.y = 0.72;
    this.topRing.scale.set(1.15, 1, 0.42);
    this.topRing.renderOrder = 29;
    this.spinGroup.add(this.topRing);
    this.bottomRing = new THREE17.Mesh(ringGeo, this.ringMat);
    this.bottomRing.position.y = -0.72;
    this.bottomRing.scale.set(1.15, 1, 0.42);
    this.bottomRing.renderOrder = 29;
    this.spinGroup.add(this.bottomRing);
    const barGeo = new THREE17.BoxGeometry(0.055, planeH + 0.24, 0.055);
    for (const sx of [-1, 1]) {
      const bar = new THREE17.Mesh(barGeo, this.frameMat);
      bar.position.set(sx * (planeW * 0.5 + 0.16), 0, 0);
      bar.renderOrder = 30;
      this.spinGroup.add(bar);
    }
    this.holoLight = new THREE17.PointLight(62975, 0, 9, 1.5);
    this.holoLight.position.set(0, 0, 0.5);
    this.group.add(this.holoLight);
    this.renderLabel(1);
  }
  get active() {
    return this._active;
  }
  get level() {
    return this._level;
  }
  get text() {
    return this._text;
  }
  get remaining() {
    return this._remaining;
  }
  renderBackingPlate() {
    const ctx = this.plateCanvas.getContext("2d");
    if (!ctx) return;
    const w = this.plateCanvas.width;
    const h = this.plateCanvas.height;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = "rgba(2, 22, 36, 0.64)";
    ctx.fillRect(16, 16, w - 32, h - 32);
    const bgGrad = ctx.createRadialGradient(w * 0.5, h * 0.5, 24, w * 0.5, h * 0.5, w * 0.48);
    bgGrad.addColorStop(0, "rgba(0, 235, 255, 0.22)");
    bgGrad.addColorStop(0.7, "rgba(0, 145, 195, 0.10)");
    bgGrad.addColorStop(1, "rgba(0, 60, 100, 0.04)");
    ctx.fillStyle = bgGrad;
    ctx.fillRect(16, 16, w - 32, h - 32);
    ctx.fillStyle = "rgba(0, 245, 255, 0.14)";
    for (let y = 24; y < h - 24; y += 8) {
      ctx.fillRect(28, y, w - 56, 2);
    }
    ctx.strokeStyle = "rgba(0, 250, 255, 0.96)";
    ctx.lineWidth = 6;
    const pad = 26;
    const brk = 40;
    ctx.beginPath();
    ctx.moveTo(pad, pad + brk);
    ctx.lineTo(pad, pad);
    ctx.lineTo(pad + brk, pad);
    ctx.moveTo(w - pad - brk, pad);
    ctx.lineTo(w - pad, pad);
    ctx.lineTo(w - pad, pad + brk);
    ctx.moveTo(pad, h - pad - brk);
    ctx.lineTo(pad, h - pad);
    ctx.lineTo(pad + brk, h - pad);
    ctx.moveTo(w - pad - brk, h - pad);
    ctx.lineTo(w - pad, h - pad);
    ctx.lineTo(w - pad, h - pad - brk);
    ctx.stroke();
  }
  renderLabel(level) {
    const ctx = this.textCtx;
    if (!ctx) return;
    const w = this.textCanvas.width;
    const h = this.textCanvas.height;
    ctx.clearRect(0, 0, w, h);
    const label = `Level ${level}`;
    this._text = label;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = '700 136px "Audiowide", "ChakraPetch", sans-serif';
    ctx.lineWidth = 10;
    ctx.strokeStyle = "rgba(0, 48, 72, 0.92)";
    ctx.strokeText(label, w * 0.5, h * 0.5 + 4);
    ctx.shadowColor = "rgba(0, 245, 255, 0.95)";
    ctx.shadowBlur = 24;
    ctx.fillStyle = "#00f5ff";
    ctx.fillText(label, w * 0.5, h * 0.5 + 4);
    ctx.shadowBlur = 8;
    ctx.fillStyle = "#d8ffff";
    ctx.fillText(label, w * 0.5, h * 0.5 + 4);
    ctx.shadowBlur = 0;
    this.textTexture.needsUpdate = true;
  }
  syncTextFacing() {
    this.textGroup.rotation.set(0, 0, 0);
  }
  show(level, duration = 5) {
    this._level = level;
    this._duration = Math.max(0.5, duration);
    this._remaining = this._duration;
    this._active = true;
    this.renderLabel(level);
    this.spinGroup.rotation.set(0, 0, 0);
    this.syncTextFacing();
    this.group.visible = true;
    this.group.scale.set(1, 0.08, 1);
    this.holoLight.intensity = 2.4;
  }
  hide() {
    this._active = false;
    this._remaining = 0;
    this.group.visible = false;
    this.holoLight.intensity = 0;
  }
  update(dt, elapsed) {
    if (!this._active) return;
    this._remaining -= dt;
    if (this._remaining <= 0) {
      this.hide();
      return;
    }
    const age = this._duration - this._remaining;
    const fadeIn = Math.min(1, age / 0.32);
    const fadeOut = Math.min(1, this._remaining / 0.45);
    const envelope = fadeIn * fadeOut;
    const flicker = 0.93 + Math.sin(elapsed * 38) * 0.04 + Math.sin(elapsed * 13) * 0.03;
    const scaleY = 0.08 + 0.92 * (1 - Math.pow(1 - fadeIn, 3));
    this.group.scale.set(1, scaleY, 1);
    this.group.position.y = 0.32 + Math.sin(elapsed * 2.4) * 0.06;
    this.spinGroup.rotation.y += dt * 0.72;
    this.syncTextFacing();
    this.topRing.rotation.y += dt * 1.1;
    this.bottomRing.rotation.y -= dt * 1.1;
    this.plateMat.opacity = 0.92 * envelope * flicker;
    this.primaryMat.opacity = 0.96 * envelope * flicker;
    this.echoMat.opacity = 0.28 * envelope * flicker;
    this.frameMat.opacity = 0.72 * envelope * flicker;
    this.frameWireMat.opacity = 0.78 * envelope * flicker;
    this.ringMat.opacity = 0.58 * envelope * flicker;
    this.holoLight.intensity = 2.4 * envelope * flicker;
  }
};

// src/mobileFullscreen.ts
var CALMCHESS_HOME_URL = "https://calmchessgames.com";
var DEFAULT_MOBILE_CONFIG = {
  enabled: true,
  autoFullscreenOnSplash: true,
  autoFullscreenOnLaunch: true,
  exitOnXButton: true,
  xButtonReturnUrl: CALMCHESS_HOME_URL,
  swipeLeftTogglesFullscreen: true
};
var DISABLED_CONFIG = {
  enabled: false,
  autoFullscreenOnSplash: false,
  autoFullscreenOnLaunch: false,
  exitOnXButton: false,
  xButtonReturnUrl: CALMCHESS_HOME_URL,
  swipeLeftTogglesFullscreen: false
};
var SWIPE_IGNORE_SELECTOR = [
  "#btn-exit-home",
  "#touch-parry-btn",
  "#touch-emp-btn",
  ".touch-action-btn",
  ".hud-btns",
  "button",
  "a",
  "input",
  "select",
  "textarea",
  "label"
].join(", ");
var MobileFullscreenController = class {
  deviceType;
  config;
  getScreen;
  onResize;
  onNotify;
  onStateChange;
  immersiveFallbackActive = false;
  lastKnownActive = false;
  userExited = false;
  splashGestureBound = false;
  exitingToHome = false;
  touchSwipeTrack = null;
  pointerSwipeTrack = null;
  lastTouchStartAt = 0;
  lastSwipeToggleAt = 0;
  exitBtnEl = null;
  bound = false;
  constructor(options) {
    this.deviceType = options.deviceType;
    this.getScreen = options.getScreen;
    this.onResize = options.onResize;
    this.onNotify = options.onNotify;
    this.onStateChange = options.onStateChange;
    this.config = this.resolveConfig(options.initialConfig);
    this.applyDeviceClasses();
    this.bind();
    this.syncUI(false);
  }
  resolveConfig(cfg) {
    if (this.deviceType !== "mobile") {
      return { ...DISABLED_CONFIG };
    }
    if (!cfg) {
      return { ...DEFAULT_MOBILE_CONFIG };
    }
    return {
      enabled: cfg.enabled !== false,
      autoFullscreenOnSplash: cfg.autoFullscreenOnSplash !== false,
      autoFullscreenOnLaunch: cfg.autoFullscreenOnLaunch !== false,
      exitOnXButton: cfg.exitOnXButton !== false,
      xButtonReturnUrl: cfg.xButtonReturnUrl || CALMCHESS_HOME_URL,
      swipeLeftTogglesFullscreen: cfg.swipeLeftTogglesFullscreen !== false
    };
  }
  applyDeviceClasses() {
    if (typeof document === "undefined") return;
    const isMobile = this.deviceType === "mobile";
    document.documentElement.dataset.deviceType = this.deviceType;
    document.body?.classList.toggle("device-mobile", isMobile);
  }
  applyLevelConfig(cfg) {
    this.config = this.resolveConfig(cfg);
    if (!this.isEnabled()) {
      this.immersiveFallbackActive = false;
      this.unbindSplashGesture();
    }
    this.syncUI(false);
  }
  isMobileDevice() {
    return this.deviceType === "mobile";
  }
  isEnabled() {
    return this.deviceType === "mobile" && this.config.enabled;
  }
  isAutoSplashEnabled() {
    return this.isEnabled() && this.config.autoFullscreenOnSplash;
  }
  isAutoLaunchEnabled() {
    return this.isEnabled() && this.config.autoFullscreenOnLaunch;
  }
  isSwipeLeftToggleEnabled() {
    return this.isEnabled() && this.config.swipeLeftTogglesFullscreen;
  }
  getNativeFullscreenElement() {
    if (typeof document === "undefined") return null;
    const doc = document;
    return doc.fullscreenElement || doc.webkitFullscreenElement || doc.mozFullScreenElement || doc.msFullscreenElement || null;
  }
  isActive() {
    if (!this.isMobileDevice()) return false;
    return Boolean(this.getNativeFullscreenElement() || this.immersiveFallbackActive);
  }
  getSnapshot() {
    const nativeActive = Boolean(this.getNativeFullscreenElement());
    return {
      enabled: this.isEnabled(),
      active: this.isActive(),
      nativeActive,
      fallbackActive: this.isMobileDevice() && this.immersiveFallbackActive && !nativeActive,
      autoFullscreenOnSplash: this.config.autoFullscreenOnSplash,
      autoFullscreenOnLaunch: this.config.autoFullscreenOnLaunch,
      exitOnXButton: this.config.exitOnXButton,
      xButtonReturnUrl: this.config.xButtonReturnUrl,
      swipeLeftTogglesFullscreen: this.config.swipeLeftTogglesFullscreen
    };
  }
  syncUI(triggerResize = false) {
    const active = this.isActive();
    const changed = active !== this.lastKnownActive;
    this.lastKnownActive = active;
    if (typeof document !== "undefined" && document.body) {
      document.body.classList.toggle("mobile-fullscreen-active", active);
      document.body.classList.toggle(
        "mobile-immersive-fullscreen",
        this.isMobileDevice() && this.immersiveFallbackActive
      );
    }
    if (this.exitBtnEl) {
      const title = active ? "Exit Fullscreen & Return to CalmChessGames.com" : "Exit Game & Return to CalmChessGames.com";
      const aria = active ? "Exit fullscreen and return to CalmChessGames.com" : "Exit game and return to CalmChessGames.com";
      this.exitBtnEl.title = title;
      this.exitBtnEl.setAttribute("aria-label", aria);
      if (active) {
        this.exitBtnEl.dataset.fullscreenExitMode = "true";
      } else {
        delete this.exitBtnEl.dataset.fullscreenExitMode;
      }
    }
    if (triggerResize || changed) {
      this.onResize();
      if (typeof window !== "undefined") {
        window.setTimeout(() => {
          this.onResize();
        }, 120);
      }
    }
    this.onStateChange?.(this.getSnapshot());
    return active;
  }
  enter(reason = "splash-launch", options = {}) {
    if (!this.isEnabled()) {
      return Promise.resolve({
        entered: false,
        native: false,
        fallback: false,
        reason: "not-mobile-or-disabled"
      });
    }
    if ((reason === "splash-init" || reason === "splash-gesture") && !this.config.autoFullscreenOnSplash) {
      return Promise.resolve({
        entered: false,
        native: false,
        fallback: false,
        reason: "auto-splash-disabled"
      });
    }
    if (reason === "splash-launch" && !this.config.autoFullscreenOnLaunch) {
      return Promise.resolve({
        entered: false,
        native: false,
        fallback: false,
        reason: "auto-launch-disabled"
      });
    }
    if (typeof document === "undefined") {
      return Promise.resolve({
        entered: false,
        native: false,
        fallback: false,
        reason: "no-document"
      });
    }
    this.userExited = false;
    this.immersiveFallbackActive = true;
    this.syncUI(true);
    const notifyEntered = () => {
      if (options.showBanner) {
        const msg = reason === "swipe-left" ? "FULLSCREEN ON // SWIPE LEFT TO EXIT" : "FULLSCREEN ACTIVE";
        this.onNotify?.(msg, "cyan", 1.8);
      }
    };
    try {
      window.scrollTo(0, 1);
    } catch {
    }
    if (this.getNativeFullscreenElement()) {
      this.syncUI(true);
      notifyEntered();
      return Promise.resolve({ entered: true, native: true, fallback: false, reason });
    }
    const docEl = document.documentElement;
    let fsPromise = null;
    try {
      if (docEl && typeof docEl.requestFullscreen === "function") {
        try {
          fsPromise = docEl.requestFullscreen({ navigationUI: "hide" });
        } catch {
          fsPromise = docEl.requestFullscreen();
        }
      } else if (docEl && typeof docEl.webkitRequestFullscreen === "function") {
        fsPromise = docEl.webkitRequestFullscreen();
      } else if (docEl && typeof docEl.mozRequestFullScreen === "function") {
        fsPromise = docEl.mozRequestFullScreen();
      } else if (docEl && typeof docEl.msRequestFullscreen === "function") {
        fsPromise = docEl.msRequestFullscreen();
      }
    } catch {
      fsPromise = null;
    }
    if (fsPromise && typeof fsPromise.then === "function") {
      return fsPromise.then(
        () => {
          this.syncUI(true);
          notifyEntered();
          return { entered: true, native: true, fallback: false, reason };
        },
        (err) => {
          if (docEl && typeof docEl.requestFullscreen === "function" && err && typeof err === "object" && err.name === "TypeError") {
            try {
              const retryP = docEl.requestFullscreen();
              if (retryP && typeof retryP.then === "function") {
                return retryP.then(
                  () => {
                    this.syncUI(true);
                    notifyEntered();
                    return { entered: true, native: true, fallback: false, reason };
                  },
                  () => {
                    this.syncUI(true);
                    notifyEntered();
                    return { entered: true, native: false, fallback: true, reason };
                  }
                );
              }
            } catch {
            }
          }
          this.syncUI(true);
          notifyEntered();
          return { entered: true, native: false, fallback: true, reason };
        }
      );
    }
    const nativeNow = Boolean(this.getNativeFullscreenElement());
    this.syncUI(true);
    notifyEntered();
    return Promise.resolve({
      entered: true,
      native: nativeNow,
      fallback: !nativeNow,
      reason
    });
  }
  exit(reason = "user", options = {}) {
    const wasActive = this.isActive();
    const nativeEl = this.getNativeFullscreenElement();
    this.userExited = true;
    this.immersiveFallbackActive = false;
    const finalize = () => {
      this.syncUI(true);
      if (wasActive && !options.silent) {
        const msg = reason === "swipe-left" ? "FULLSCREEN OFF // SWIPE LEFT TO ENTER" : "EXITED FULLSCREEN";
        this.onNotify?.(msg, "amber", 1.8);
      }
      return { exited: wasActive || Boolean(nativeEl), reason };
    };
    if (!nativeEl || typeof document === "undefined") {
      return Promise.resolve(finalize());
    }
    const doc = document;
    let exitPromise = null;
    try {
      if (typeof doc.exitFullscreen === "function") {
        exitPromise = doc.exitFullscreen();
      } else if (typeof doc.webkitExitFullscreen === "function") {
        exitPromise = doc.webkitExitFullscreen();
      } else if (typeof doc.mozCancelFullScreen === "function") {
        exitPromise = doc.mozCancelFullScreen();
      } else if (typeof doc.msExitFullscreen === "function") {
        exitPromise = doc.msExitFullscreen();
      }
    } catch {
      exitPromise = null;
    }
    if (exitPromise && typeof exitPromise.then === "function") {
      return exitPromise.then(finalize, finalize);
    }
    return Promise.resolve(finalize());
  }
  toggle(reason = "swipe-left") {
    if (!this.isEnabled()) {
      return Promise.resolve({
        toggled: false,
        active: false,
        reason: "not-mobile-or-disabled"
      });
    }
    if (this.isActive()) {
      return this.exit(reason).then(() => ({
        toggled: true,
        active: false,
        action: "exited",
        reason
      }));
    }
    return this.enter(reason, { showBanner: true }).then(() => ({
      toggled: true,
      active: this.isActive(),
      action: "entered",
      reason
    }));
  }
  exitAndReturnHome(reason = "x-button") {
    const targetUrl = this.config.xButtonReturnUrl || CALMCHESS_HOME_URL;
    if (this.exitingToHome) {
      return Promise.resolve({
        exitedFullscreen: false,
        navigated: false,
        url: targetUrl,
        reason
      });
    }
    this.exitingToHome = true;
    const hadFullscreen = Boolean(this.isActive() || this.getNativeFullscreenElement());
    const finishNavigation = () => {
      if (typeof window !== "undefined") {
        window.location.href = targetUrl;
      }
      return {
        exitedFullscreen: hadFullscreen,
        navigated: true,
        url: targetUrl,
        reason
      };
    };
    if (!hadFullscreen) {
      return Promise.resolve(finishNavigation());
    }
    return Promise.race([
      this.exit(reason, { silent: true }),
      new Promise((resolve) => window.setTimeout(resolve, 180))
    ]).then(finishNavigation, finishNavigation);
  }
  isPointInsidePad(clientX, clientY) {
    if (this.getScreen() !== "playing" || typeof document === "undefined") {
      return false;
    }
    const padMargin = 12;
    for (const id of ["touch-aim-pad", "touch-move-pad"]) {
      const el = document.getElementById(id);
      if (!el) continue;
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) continue;
      if (clientX >= rect.left - padMargin && clientX <= rect.right + padMargin && clientY >= rect.top - padMargin && clientY <= rect.bottom + padMargin) {
        return true;
      }
    }
    return false;
  }
  isIgnoredSwipeTarget(target, clientX, clientY) {
    if (target instanceof Element && target.closest(SWIPE_IGNORE_SELECTOR)) {
      return true;
    }
    return this.isPointInsidePad(clientX, clientY);
  }
  evaluateSwipeTrack(track, endX, endY) {
    if (!this.isSwipeLeftToggleEnabled()) return;
    const now = performance.now();
    if (now - this.lastSwipeToggleAt < 250) return;
    const dx = endX - track.startX;
    const dy = endY - track.startY;
    const elapsedMs = now - track.startTime;
    const minSwipePx = Math.max(60, Math.min(100, (window.innerWidth || 844) * 0.11));
    if (dx <= -minSwipePx && Math.abs(dx) >= Math.abs(dy) * 1.45 && Math.abs(dy) <= 115 && elapsedMs <= 750) {
      this.lastSwipeToggleAt = now;
      void this.toggle("swipe-left");
    }
  }
  /**
   * Engages fullscreen immediately at the initial splash screen on mobile:
   * 1. Activates immersive edge-to-edge fullscreen layout and requests native
   *    Fullscreen API (navigationUI: 'hide') right away on startup.
   * 2. If the browser requires a first user gesture to promote native fullscreen,
   *    promotes native fullscreen synchronously on the first touch/pointerdown
   *    anywhere on the splash screen (excluding the X exit button, and respecting
   *    if the user intentionally swiped left to exit).
   */
  activateSplashFullscreen() {
    if (!this.isAutoSplashEnabled()) return false;
    if (this.userExited) return false;
    if (this.getScreen() !== "title") return false;
    void this.enter("splash-init");
    if (!this.splashGestureBound && typeof window !== "undefined") {
      this.splashGestureBound = true;
      window.addEventListener("touchend", this.onSplashFirstGesture, { passive: true });
      window.addEventListener("pointerup", this.onSplashFirstGesture, { passive: true });
      window.addEventListener("click", this.onSplashFirstGesture, { passive: true });
      window.addEventListener("pointerdown", this.onSplashFirstGesture, { passive: true });
    }
    return true;
  }
  unbindSplashGesture() {
    if (!this.splashGestureBound || typeof window === "undefined") return;
    this.splashGestureBound = false;
    window.removeEventListener("touchend", this.onSplashFirstGesture);
    window.removeEventListener("pointerup", this.onSplashFirstGesture);
    window.removeEventListener("click", this.onSplashFirstGesture);
    window.removeEventListener("pointerdown", this.onSplashFirstGesture);
  }
  onSplashFirstGesture = (e) => {
    if (this.getScreen() !== "title") {
      this.unbindSplashGesture();
      return;
    }
    if (!this.isAutoSplashEnabled() || this.userExited) {
      return;
    }
    if (e.type === "pointerdown" && "pointerType" in e && e.pointerType === "touch") {
      return;
    }
    if (performance.now() - this.lastSwipeToggleAt < 300) {
      return;
    }
    if (e.target instanceof Element && e.target.closest("#btn-exit-home")) {
      return;
    }
    if (!this.getNativeFullscreenElement()) {
      void this.enter("splash-gesture");
    }
  };
  onFullscreenChange = () => {
    const inNative = Boolean(this.getNativeFullscreenElement());
    if (!inNative && this.lastKnownActive) {
      this.immersiveFallbackActive = false;
      this.userExited = true;
    }
    this.syncUI(true);
  };
  onExitButtonClick = (e) => {
    e.preventDefault();
    e.stopPropagation();
    void this.exitAndReturnHome("x-button");
  };
  onTouchStart = (e) => {
    this.lastTouchStartAt = performance.now();
    if (!this.isSwipeLeftToggleEnabled()) {
      this.touchSwipeTrack = null;
      return;
    }
    if (!e.touches || e.touches.length !== 1) {
      this.touchSwipeTrack = null;
      return;
    }
    const t = e.changedTouches?.[0] || e.touches[0];
    if (!t) return;
    if (this.isIgnoredSwipeTarget(t.target, t.clientX, t.clientY)) {
      this.touchSwipeTrack = null;
      return;
    }
    this.touchSwipeTrack = {
      id: t.identifier,
      startX: t.clientX,
      startY: t.clientY,
      lastX: t.clientX,
      lastY: t.clientY,
      startTime: performance.now()
    };
  };
  onTouchMove = (e) => {
    if (!this.touchSwipeTrack) return;
    if (e.touches && e.touches.length > 1) {
      this.touchSwipeTrack = null;
      return;
    }
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier === this.touchSwipeTrack.id) {
        this.touchSwipeTrack.lastX = t.clientX;
        this.touchSwipeTrack.lastY = t.clientY;
        break;
      }
    }
  };
  onTouchEnd = (e) => {
    if (!this.touchSwipeTrack) return;
    const tracked = this.touchSwipeTrack;
    let matched = null;
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier === tracked.id) {
        matched = t;
        break;
      }
    }
    if (!matched) return;
    this.touchSwipeTrack = null;
    this.evaluateSwipeTrack(tracked, matched.clientX, matched.clientY);
  };
  onTouchCancel = () => {
    this.touchSwipeTrack = null;
  };
  // Fallback for synthetic touch PointerEvents when TouchEvents are not dispatched
  onPointerDownFallback = (e) => {
    if (e.pointerType !== "touch") return;
    if (performance.now() - this.lastTouchStartAt < 50 || this.touchSwipeTrack) return;
    if (!this.isSwipeLeftToggleEnabled()) {
      this.pointerSwipeTrack = null;
      return;
    }
    if (this.isIgnoredSwipeTarget(e.target, e.clientX, e.clientY)) {
      this.pointerSwipeTrack = null;
      return;
    }
    this.pointerSwipeTrack = {
      id: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      lastX: e.clientX,
      lastY: e.clientY,
      startTime: performance.now()
    };
  };
  onPointerMoveFallback = (e) => {
    if (!this.pointerSwipeTrack || e.pointerId !== this.pointerSwipeTrack.id) return;
    this.pointerSwipeTrack.lastX = e.clientX;
    this.pointerSwipeTrack.lastY = e.clientY;
  };
  onPointerUpFallback = (e) => {
    if (!this.pointerSwipeTrack || e.pointerId !== this.pointerSwipeTrack.id) return;
    const tracked = this.pointerSwipeTrack;
    this.pointerSwipeTrack = null;
    this.evaluateSwipeTrack(tracked, e.clientX, e.clientY);
  };
  onPointerCancelFallback = (e) => {
    if (this.pointerSwipeTrack && e.pointerId === this.pointerSwipeTrack.id) {
      this.pointerSwipeTrack = null;
    }
  };
  bind() {
    if (this.bound || typeof document === "undefined" || typeof window === "undefined") return;
    this.bound = true;
    this.exitBtnEl = document.getElementById("btn-exit-home");
    if (this.exitBtnEl) {
      this.exitBtnEl.addEventListener("click", this.onExitButtonClick);
    }
    document.addEventListener("fullscreenchange", this.onFullscreenChange);
    document.addEventListener("webkitfullscreenchange", this.onFullscreenChange);
    window.addEventListener("touchstart", this.onTouchStart, { passive: true });
    window.addEventListener("touchmove", this.onTouchMove, { passive: true });
    window.addEventListener("touchend", this.onTouchEnd, { passive: true });
    window.addEventListener("touchcancel", this.onTouchCancel, { passive: true });
    window.addEventListener("pointerdown", this.onPointerDownFallback, { passive: true });
    window.addEventListener("pointermove", this.onPointerMoveFallback, { passive: true });
    window.addEventListener("pointerup", this.onPointerUpFallback, { passive: true });
    window.addEventListener("pointercancel", this.onPointerCancelFallback, { passive: true });
  }
  dispose() {
    if (!this.bound || typeof document === "undefined" || typeof window === "undefined") return;
    this.bound = false;
    this.unbindSplashGesture();
    if (this.exitBtnEl) {
      this.exitBtnEl.removeEventListener("click", this.onExitButtonClick);
    }
    document.removeEventListener("fullscreenchange", this.onFullscreenChange);
    document.removeEventListener("webkitfullscreenchange", this.onFullscreenChange);
    window.removeEventListener("touchstart", this.onTouchStart);
    window.removeEventListener("touchmove", this.onTouchMove);
    window.removeEventListener("touchend", this.onTouchEnd);
    window.removeEventListener("touchcancel", this.onTouchCancel);
    window.removeEventListener("pointerdown", this.onPointerDownFallback);
    window.removeEventListener("pointermove", this.onPointerMoveFallback);
    window.removeEventListener("pointerup", this.onPointerUpFallback);
    window.removeEventListener("pointercancel", this.onPointerCancelFallback);
  }
};

// src/platform.ts
var memoryFallback = /* @__PURE__ */ new Map();
function readFallback(key, defaultValue) {
  if (memoryFallback.has(key)) {
    return memoryFallback.get(key);
  }
  try {
    const raw = window.localStorage.getItem(key);
    if (raw !== null) {
      return JSON.parse(raw);
    }
  } catch {
  }
  return defaultValue;
}
function writeFallback(key, value) {
  memoryFallback.set(key, value);
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
  }
}
async function loadHighScore() {
  const storage = window.pillowfort?.storage;
  if (storage) {
    try {
      const val = await Promise.race([
        storage.get("vector_breach_high_score", 0),
        new Promise((resolve) => setTimeout(() => resolve(0), 600))
      ]);
      if (typeof val === "number" && Number.isFinite(val) && val >= 0) {
        return val;
      }
    } catch {
    }
  }
  const fallback = readFallback("vector_breach_high_score", 0);
  return typeof fallback === "number" && Number.isFinite(fallback) ? fallback : 0;
}
async function saveHighScore(score) {
  const clean = Math.max(0, Math.floor(score));
  writeFallback("vector_breach_high_score", clean);
  const storage = window.pillowfort?.storage;
  if (storage) {
    try {
      await storage.set("vector_breach_high_score", clean);
    } catch {
    }
  }
}
function registerAutoSave(getHighScore) {
  const storage = window.pillowfort?.storage;
  if (!storage?.onAutoSave) {
    return () => {
    };
  }
  return storage.onAutoSave(
    () => ({
      vector_breach_high_score: Math.max(0, Math.floor(getHighScore()))
    }),
    { intervalMs: 1e4 }
  );
}
function setTouchGamepadControls(_playing) {
  window.pillowfort?.gamepad?.setControls(null);
}

// src/trails.ts
import * as THREE18 from "three";
var DEFAULT_MAX_TRAIL_PARTICLES = 1400;
var NeonTrailSystem = class {
  points;
  maxParticles;
  geometry;
  material;
  // GPU attribute buffers
  positions;
  colors;
  sizes;
  alphas;
  // CPU simulation ring buffer
  velX;
  velY;
  velZ;
  age;
  maxLife;
  startSize;
  startR;
  startG;
  startB;
  endR;
  endG;
  endB;
  alive;
  writeCursor = 0;
  _activeCount = 0;
  tempDir = new THREE18.Vector3();
  posAttr;
  colAttr;
  sizeAttr;
  alphaAttr;
  constructor(maxParticles = DEFAULT_MAX_TRAIL_PARTICLES) {
    this.maxParticles = Math.max(128, Math.floor(maxParticles));
    const n = this.maxParticles;
    this.positions = new Float32Array(n * 3);
    this.colors = new Float32Array(n * 3);
    this.sizes = new Float32Array(n);
    this.alphas = new Float32Array(n);
    this.velX = new Float32Array(n);
    this.velY = new Float32Array(n);
    this.velZ = new Float32Array(n);
    this.age = new Float32Array(n);
    this.maxLife = new Float32Array(n);
    this.startSize = new Float32Array(n);
    this.startR = new Float32Array(n);
    this.startG = new Float32Array(n);
    this.startB = new Float32Array(n);
    this.endR = new Float32Array(n);
    this.endG = new Float32Array(n);
    this.endB = new Float32Array(n);
    this.alive = new Uint8Array(n);
    this.geometry = new THREE18.BufferGeometry();
    this.posAttr = new THREE18.BufferAttribute(this.positions, 3);
    this.colAttr = new THREE18.BufferAttribute(this.colors, 3);
    this.sizeAttr = new THREE18.BufferAttribute(this.sizes, 1);
    this.alphaAttr = new THREE18.BufferAttribute(this.alphas, 1);
    this.posAttr.setUsage(THREE18.DynamicDrawUsage);
    this.colAttr.setUsage(THREE18.DynamicDrawUsage);
    this.sizeAttr.setUsage(THREE18.DynamicDrawUsage);
    this.alphaAttr.setUsage(THREE18.DynamicDrawUsage);
    this.geometry.setAttribute("position", this.posAttr);
    this.geometry.setAttribute("aColor", this.colAttr);
    this.geometry.setAttribute("aSize", this.sizeAttr);
    this.geometry.setAttribute("aAlpha", this.alphaAttr);
    this.material = new THREE18.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE18.AdditiveBlending,
      uniforms: {
        uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
        uSizeScale: { value: 420 }
      },
      vertexShader: (
        /* glsl */
        `
        attribute vec3 aColor;
        attribute float aSize;
        attribute float aAlpha;

        uniform float uPixelRatio;
        uniform float uSizeScale;

        varying vec3 vColor;
        varying float vAlpha;

        void main() {
          vColor = aColor;
          vAlpha = aAlpha;

          if (aAlpha <= 0.002 || aSize <= 0.001) {
            gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
            gl_PointSize = 0.0;
            return;
          }

          vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mvPosition;
          float dist = max(1.2, -mvPosition.z);
          gl_PointSize = clamp(aSize * uPixelRatio * (uSizeScale / dist), 1.5, 96.0);
        }
      `
      ),
      fragmentShader: (
        /* glsl */
        `
        varying vec3 vColor;
        varying float vAlpha;

        void main() {
          if (vAlpha <= 0.002) discard;

          vec2 uv = gl_PointCoord - vec2(0.5);
          float r2 = dot(uv, uv);
          if (r2 > 0.25) discard;

          float r = sqrt(r2) * 2.0;
          // Hot neon core + smooth radial plasma halo
          float core = exp(-r * r * 7.5);
          float halo = pow(max(0.0, 1.0 - r), 2.1);
          float glow = halo * 0.72 + core * 0.95;

          // Slightly white-hot center fading into saturated neon outer halo
          vec3 col = mix(vColor, vColor * 1.35 + vec3(0.45), core * 0.55);
          float alpha = clamp(glow * vAlpha, 0.0, 1.0);

          gl_FragColor = vec4(col * alpha, alpha);
        }
      `
      )
    });
    this.points = new THREE18.Points(this.geometry, this.material);
    this.points.frustumCulled = false;
    this.points.renderOrder = 10;
  }
  get activeCount() {
    return this._activeCount;
  }
  setPixelRatio(ratio) {
    this.material.uniforms.uPixelRatio.value = Math.min(ratio, 2);
  }
  /**
   * Emits smoothly interpolated glowing neon particles along a motion segment.
   */
  emitSegment(opts) {
    const dx = opts.to.x - opts.from.x;
    const dy = opts.to.y - opts.from.y;
    const dz = opts.to.z - opts.from.z;
    const dist = Math.hypot(dx, dy, dz);
    const spacing = Math.max(0.12, opts.spacing);
    const steps = Math.min(14, Math.max(1, Math.ceil(dist / spacing)));
    if (dist > 1e-4) {
      this.tempDir.set(dx / dist, dy / dist, dz / dist);
    } else {
      this.tempDir.set(0, 0, 1);
    }
    const intensity = opts.intensity ?? 1.55;
    const sparks = opts.sparksPerSample ?? 1;
    const swirlRadius = opts.swirlRadius ?? 0;
    const swirlPhase = opts.swirlPhase ?? 0;
    for (let s = 0; s < steps; s++) {
      const frac = (s + Math.random() * 0.65) / steps;
      const px = opts.from.x + dx * frac;
      const py = opts.from.y + dy * frac;
      const pz = opts.from.z + dz * frac;
      this.spawnOne(
        px + (Math.random() - 0.5) * opts.spread,
        py + (Math.random() - 0.5) * opts.spread,
        pz + (Math.random() - 0.5) * opts.spread,
        -this.tempDir.x * opts.exhaustSpeed + (Math.random() - 0.5) * opts.drift,
        -this.tempDir.y * opts.exhaustSpeed + (Math.random() - 0.5) * opts.drift,
        -this.tempDir.z * opts.exhaustSpeed + (Math.random() - 0.5) * opts.drift,
        opts.life * (0.85 + Math.random() * 0.3),
        opts.size * (0.9 + Math.random() * 0.25),
        opts.coreColor.r * intensity,
        opts.coreColor.g * intensity,
        opts.coreColor.b * intensity,
        opts.tailColor.r * intensity * 0.92,
        opts.tailColor.g * intensity * 0.92,
        opts.tailColor.b * intensity * 0.92
      );
      for (let k = 0; k < sparks; k++) {
        const sparkSpread = opts.spread * 2.1 + 0.08;
        const sparkDrift = opts.drift * 2.2 + 0.9;
        let ox = (Math.random() - 0.5) * sparkSpread;
        let oy = (Math.random() - 0.5) * sparkSpread;
        let ovx = (Math.random() - 0.5) * sparkDrift;
        let ovy = (Math.random() - 0.5) * sparkDrift;
        if (swirlRadius > 1e-3) {
          const ang = swirlPhase + frac * 1.4 + k * Math.PI;
          const cx = Math.cos(ang);
          const cy = Math.sin(ang);
          ox += cx * swirlRadius;
          oy += cy * swirlRadius;
          ovx += cx * (opts.drift * 1.35);
          ovy += cy * (opts.drift * 1.35);
        }
        this.spawnOne(
          px + ox,
          py + oy,
          pz + (Math.random() - 0.5) * sparkSpread,
          -this.tempDir.x * opts.exhaustSpeed * 1.2 + ovx,
          -this.tempDir.y * opts.exhaustSpeed * 1.2 + ovy,
          -this.tempDir.z * opts.exhaustSpeed * 1.2 + (Math.random() - 0.5) * sparkDrift,
          opts.life * (0.65 + Math.random() * 0.42),
          opts.size * (0.52 + Math.random() * 0.32),
          opts.tailColor.r * intensity * 1.2,
          opts.tailColor.g * intensity * 1.2,
          opts.tailColor.b * intensity * 1.2,
          opts.tailColor.r * intensity * 0.65,
          opts.tailColor.g * intensity * 0.65,
          opts.tailColor.b * intensity * 0.65
        );
      }
    }
  }
  spawnOne(x, y, z, vx, vy, vz, life, size, sr, sg, sb, er, eg, eb) {
    const idx = this.writeCursor;
    this.writeCursor = (this.writeCursor + 1) % this.maxParticles;
    if (this.alive[idx] === 0) {
      this._activeCount++;
    }
    this.alive[idx] = 1;
    this.age[idx] = 0;
    this.maxLife[idx] = Math.max(0.05, life);
    this.startSize[idx] = size;
    const i3 = idx * 3;
    this.positions[i3] = x;
    this.positions[i3 + 1] = y;
    this.positions[i3 + 2] = z;
    this.velX[idx] = vx;
    this.velY[idx] = vy;
    this.velZ[idx] = vz;
    this.startR[idx] = sr;
    this.startG[idx] = sg;
    this.startB[idx] = sb;
    this.endR[idx] = er;
    this.endG[idx] = eg;
    this.endB[idx] = eb;
    this.colors[i3] = sr;
    this.colors[i3 + 1] = sg;
    this.colors[i3 + 2] = sb;
    this.sizes[idx] = size;
    this.alphas[idx] = 1;
  }
  update(dt) {
    if (this._activeCount === 0) return;
    const drag = Math.exp(-3.2 * dt);
    let active = 0;
    for (let i = 0; i < this.maxParticles; i++) {
      if (this.alive[i] === 0) continue;
      const nextAge = this.age[i] + dt;
      const life = this.maxLife[i];
      if (nextAge >= life) {
        this.alive[i] = 0;
        this.alphas[i] = 0;
        this.sizes[i] = 0;
        continue;
      }
      this.age[i] = nextAge;
      const t = nextAge / life;
      const invT = 1 - t;
      this.velX[i] *= drag;
      this.velY[i] *= drag;
      this.velZ[i] *= drag;
      const i3 = i * 3;
      this.positions[i3] += this.velX[i] * dt;
      this.positions[i3 + 1] += this.velY[i] * dt;
      this.positions[i3 + 2] += this.velZ[i] * dt;
      this.colors[i3] = this.startR[i] + (this.endR[i] - this.startR[i]) * t;
      this.colors[i3 + 1] = this.startG[i] + (this.endG[i] - this.startG[i]) * t;
      this.colors[i3 + 2] = this.startB[i] + (this.endB[i] - this.startB[i]) * t;
      this.sizes[i] = this.startSize[i] * (0.18 + 0.82 * invT);
      this.alphas[i] = invT * invT * 0.92;
      active++;
    }
    this._activeCount = active;
    this.posAttr.needsUpdate = true;
    this.colAttr.needsUpdate = true;
    this.sizeAttr.needsUpdate = true;
    this.alphaAttr.needsUpdate = true;
  }
  clear() {
    this.alive.fill(0);
    this.alphas.fill(0);
    this.sizes.fill(0);
    this._activeCount = 0;
    this.writeCursor = 0;
    this.alphaAttr.needsUpdate = true;
    this.sizeAttr.needsUpdate = true;
  }
  dispose() {
    this.geometry.dispose();
    this.material.dispose();
  }
};

// src/weapons.ts
import * as THREE19 from "three";
var TwinRailgunRig = class {
  root = new THREE19.Group();
  left;
  right;
  muzzleLight;
  activeBarrel = 0;
  heat = 0;
  // 0..1
  coolColor = new THREE19.Color(59647);
  midColor = new THREE19.Color(10309341);
  hotColor = new THREE19.Color(16719498);
  tmpColor = new THREE19.Color();
  targetQuat = new THREE19.Quaternion();
  lookMatrix = new THREE19.Matrix4();
  upVec = new THREE19.Vector3(0, 1, 0);
  aimTargetCam = new THREE19.Vector3();
  muzzleScratchA = new THREE19.Vector3();
  muzzleScratchB = new THREE19.Vector3();
  muzzleOutSingle = [];
  muzzleOutTwin = [];
  fireResult = {
    muzzles: [],
    firedSide: -1
  };
  constructor() {
    this.muzzleOutSingle = [this.muzzleScratchA];
    this.muzzleOutTwin = [this.muzzleScratchA, this.muzzleScratchB];
    this.left = this.buildRailgun(-1);
    this.right = this.buildRailgun(1);
    this.root.add(this.left.gimbalMount);
    this.root.add(this.right.gimbalMount);
    this.muzzleLight = new THREE19.PointLight(61695, 0, 9, 2);
    this.muzzleLight.position.set(0, -0.25, -1.1);
    this.root.add(this.muzzleLight);
  }
  getHeat() {
    return this.heat;
  }
  buildRailgun(side) {
    const gimbalMount = new THREE19.Group();
    gimbalMount.position.set(side * 0.62, -0.44, -0.78);
    const titaniumMat = new THREE19.MeshStandardMaterial({
      color: 1778483,
      metalness: 0.86,
      roughness: 0.28,
      emissive: 330004,
      emissiveIntensity: 0.2
    });
    const gunmetalMat = new THREE19.MeshStandardMaterial({
      color: 2897484,
      metalness: 0.82,
      roughness: 0.34
    });
    const chromePistonMat = new THREE19.MeshStandardMaterial({
      color: 9348296,
      metalness: 0.94,
      roughness: 0.16
    });
    const cyanStripMat = new THREE19.MeshStandardMaterial({
      color: 61695,
      emissive: 61695,
      emissiveIntensity: 2.1,
      roughness: 0.15,
      metalness: 0.1
    });
    const heatVentMat = new THREE19.MeshStandardMaterial({
      color: 59647,
      emissive: 59647,
      emissiveIntensity: 1.35,
      roughness: 0.2,
      metalness: 0.15
    });
    const yoke = new THREE19.Mesh(new THREE19.TorusGeometry(0.11, 0.018, 8, 18, Math.PI), gunmetalMat);
    yoke.rotation.x = Math.PI * 0.5;
    yoke.position.set(0, -0.05, 0.08);
    gimbalMount.add(yoke);
    const swivelCollar = new THREE19.Mesh(new THREE19.CylinderGeometry(0.065, 0.08, 0.1, 10), titaniumMat);
    swivelCollar.position.set(0, -0.07, 0.08);
    gimbalMount.add(swivelCollar);
    const barrelGroup = new THREE19.Group();
    gimbalMount.add(barrelGroup);
    const receiver = new THREE19.Mesh(new THREE19.BoxGeometry(0.13, 0.11, 0.34), titaniumMat);
    receiver.position.set(0, 0, 0.04);
    barrelGroup.add(receiver);
    const bevelGeo = new THREE19.BoxGeometry(0.025, 0.07, 0.32);
    const bevelL = new THREE19.Mesh(bevelGeo, gunmetalMat);
    bevelL.position.set(-0.072, 0.01, 0.03);
    bevelL.rotation.z = 0.28;
    barrelGroup.add(bevelL);
    const bevelR = new THREE19.Mesh(bevelGeo, gunmetalMat);
    bevelR.position.set(0.072, 0.01, 0.03);
    bevelR.rotation.z = -0.28;
    barrelGroup.add(bevelR);
    const recoilSlide = new THREE19.Group();
    barrelGroup.add(recoilSlide);
    const railGeo = new THREE19.BoxGeometry(0.042, 0.032, 0.62);
    const upperRail = new THREE19.Mesh(railGeo, titaniumMat);
    upperRail.position.set(0, 0.046, -0.34);
    recoilSlide.add(upperRail);
    const lowerRail = new THREE19.Mesh(railGeo, titaniumMat);
    lowerRail.position.set(0, -0.036, -0.32);
    recoilSlide.add(lowerRail);
    const finGeo = new THREE19.BoxGeometry(0.018, 0.068, 0.44);
    const finOut = new THREE19.Mesh(finGeo, gunmetalMat);
    finOut.position.set(side * 0.062, 6e-3, -0.24);
    recoilSlide.add(finOut);
    const stripGeo = new THREE19.BoxGeometry(0.01, 8e-3, 0.58);
    const stripTop = new THREE19.Mesh(stripGeo, cyanStripMat);
    stripTop.position.set(0, 0.026, -0.34);
    recoilSlide.add(stripTop);
    const stripBot = new THREE19.Mesh(stripGeo, cyanStripMat);
    stripBot.position.set(0, -0.016, -0.33);
    recoilSlide.add(stripBot);
    const sideStrip = new THREE19.Mesh(new THREE19.BoxGeometry(7e-3, 8e-3, 0.42), cyanStripMat);
    sideStrip.position.set(-side * 0.048, 0.036, -0.26);
    recoilSlide.add(sideStrip);
    const pistonCylinder = new THREE19.Mesh(
      new THREE19.CylinderGeometry(0.016, 0.016, 0.22, 10),
      gunmetalMat
    );
    pistonCylinder.rotation.x = Math.PI * 0.5;
    pistonCylinder.position.set(-side * 0.056, -0.022, -0.08);
    barrelGroup.add(pistonCylinder);
    const pistonMesh = new THREE19.Mesh(
      new THREE19.CylinderGeometry(0.01, 0.01, 0.28, 10),
      chromePistonMat
    );
    pistonMesh.rotation.x = Math.PI * 0.5;
    pistonMesh.position.set(-side * 0.056, -0.022, -0.24);
    recoilSlide.add(pistonMesh);
    const ventGeo = new THREE19.BoxGeometry(0.095, 0.012, 0.036);
    for (let i = 0; i < 3; i++) {
      const vent = new THREE19.Mesh(ventGeo, heatVentMat);
      vent.position.set(0, 0.064, -0.08 - i * 0.075);
      vent.rotation.x = -0.35;
      recoilSlide.add(vent);
    }
    const arcMat = new THREE19.MeshBasicMaterial({
      color: 63743,
      transparent: true,
      opacity: 0,
      blending: THREE19.AdditiveBlending,
      depthWrite: false
    });
    const overclockArcMesh = new THREE19.Mesh(
      new THREE19.CylinderGeometry(0.012, 0.026, 0.56, 6, 1, true),
      arcMat
    );
    overclockArcMesh.rotation.x = Math.PI * 0.5;
    overclockArcMesh.position.set(0, 5e-3, -0.34);
    recoilSlide.add(overclockArcMesh);
    const muzzlePoint = new THREE19.Object3D();
    muzzlePoint.position.set(0, 5e-3, -0.68);
    recoilSlide.add(muzzlePoint);
    const muzzleFlash = new THREE19.Group();
    const spikeMat = new THREE19.MeshBasicMaterial({
      color: 10944511,
      transparent: true,
      opacity: 0.92,
      blending: THREE19.AdditiveBlending,
      depthWrite: false
    });
    const coreSpike = new THREE19.Mesh(new THREE19.ConeGeometry(0.035, 0.26, 6), spikeMat);
    coreSpike.rotation.x = -Math.PI * 0.5;
    coreSpike.position.z = -0.11;
    muzzleFlash.add(coreSpike);
    const crossA = new THREE19.Mesh(new THREE19.PlaneGeometry(0.18, 0.024), spikeMat);
    const crossB = new THREE19.Mesh(new THREE19.PlaneGeometry(0.024, 0.18), spikeMat);
    muzzleFlash.add(crossA, crossB);
    muzzleFlash.position.copy(muzzlePoint.position);
    muzzleFlash.visible = false;
    recoilSlide.add(muzzleFlash);
    return {
      side,
      gimbalMount,
      barrelGroup,
      recoilSlide,
      pistonMesh,
      muzzlePoint,
      muzzleFlash,
      heatVentMats: [heatVentMat],
      cyanStripMats: [cyanStripMat],
      overclockArcMesh,
      recoilOffset: 0,
      muzzleTimer: 0
    };
  }
  /**
   * Fires next alternating barrel (or twin-linked at high Overclock tiers) and returns muzzle world positions.
   * Zero per-shot heap allocations for lag-free rapid fire.
   */
  triggerFire(twinLinked, camera) {
    camera.updateMatrixWorld();
    const primary = this.activeBarrel === 0 ? this.left : this.right;
    this.activeBarrel = this.activeBarrel === 0 ? 1 : 0;
    primary.recoilOffset = 0.145;
    primary.muzzleTimer = 0.048;
    primary.muzzleFlash.visible = true;
    primary.muzzleFlash.rotation.z = Math.random() * Math.PI;
    primary.muzzlePoint.getWorldPosition(this.muzzleScratchA);
    if (twinLinked) {
      const secondary = primary === this.left ? this.right : this.left;
      secondary.recoilOffset = 0.145;
      secondary.muzzleTimer = 0.048;
      secondary.muzzleFlash.visible = true;
      secondary.muzzleFlash.rotation.z = Math.random() * Math.PI;
      secondary.muzzlePoint.getWorldPosition(this.muzzleScratchB);
      this.fireResult.muzzles = this.muzzleOutTwin;
    } else {
      this.fireResult.muzzles = this.muzzleOutSingle;
    }
    this.heat = Math.min(1, this.heat + (twinLinked ? 0.095 : 0.068));
    this.muzzleLight.intensity = twinLinked ? 5.2 : 3.6;
    this.muzzleLight.position.set(primary.side * 0.55, -0.32, -1.25);
    this.fireResult.firedSide = primary.side;
    return this.fireResult;
  }
  update(dt, elapsed, aimNormX, aimNormY, wantsFire, overclockTier, beatPulse = 0) {
    const coolRate = wantsFire ? 0.14 : 0.42;
    this.heat = Math.max(0, this.heat - dt * coolRate);
    if (this.heat < 0.5) {
      this.tmpColor.copy(this.coolColor).lerp(this.midColor, this.heat * 2);
    } else {
      this.tmpColor.copy(this.midColor).lerp(this.hotColor, (this.heat - 0.5) * 2);
    }
    this.aimTargetCam.set(aimNormX * 8.5, aimNormY * 5.2, -18);
    const swivelLerp = 1 - Math.exp(-18 * dt);
    const guns = [this.left, this.right];
    for (const gun of guns) {
      gun.recoilOffset *= Math.exp(-22 * dt);
      if (gun.recoilOffset < 5e-4) gun.recoilOffset = 0;
      gun.recoilSlide.position.z = gun.recoilOffset;
      gun.pistonMesh.position.z = -0.24 - gun.recoilOffset * 0.55;
      gun.gimbalMount.position.x = gun.side * 0.62 + aimNormX * 0.06;
      gun.gimbalMount.position.y = -0.44 + aimNormY * 0.045 + Math.sin(elapsed * 2.6 + gun.side) * 6e-3;
      this.lookMatrix.lookAt(gun.gimbalMount.position, this.aimTargetCam, this.upVec);
      this.targetQuat.setFromRotationMatrix(this.lookMatrix);
      gun.barrelGroup.quaternion.slerp(this.targetQuat, swivelLerp);
      if (gun.muzzleTimer > 0) {
        gun.muzzleTimer -= dt;
        if (gun.muzzleTimer <= 0) {
          gun.muzzleFlash.visible = false;
        }
      }
      for (const hMat of gun.heatVentMats) {
        hMat.color.copy(this.tmpColor);
        hMat.emissive.copy(this.tmpColor);
        hMat.emissiveIntensity = 1.15 + this.heat * 2.1 + beatPulse * 0.35;
      }
      const ocBoost = Math.min(1.6, (overclockTier - 1) * 0.22);
      for (const cMat of gun.cyanStripMats) {
        cMat.emissiveIntensity = 1.9 + ocBoost + beatPulse * 0.45;
      }
      const arcMat = gun.overclockArcMesh.material;
      if (overclockTier >= 2) {
        const tierFrac = Math.min(1, (overclockTier - 1) / 7);
        arcMat.opacity = (0.28 + tierFrac * 0.52) * (0.75 + 0.25 * Math.sin(elapsed * 28 + gun.side));
        gun.overclockArcMesh.rotation.z = elapsed * (8 + overclockTier * 2);
      } else {
        arcMat.opacity = 0;
      }
    }
    if (this.muzzleLight.intensity > 0.02) {
      this.muzzleLight.intensity *= Math.exp(-26 * dt);
    } else {
      this.muzzleLight.intensity = 0;
    }
  }
};

// src/cockpitHud.ts
import * as THREE20 from "three";
var DiegeticCockpitHud = class {
  group = new THREE20.Group();
  shieldSegments = [];
  shieldSegMats = [];
  cornerBracketMats = [];
  threatArcMats;
  threatArcTimers = { left: 0, right: 0, top: 0, bottom: 0 };
  colCyan = new THREE20.Color(61695);
  colAmber = new THREE20.Color(16758531);
  colMagenta = new THREE20.Color(16719498);
  tmpCol = new THREE20.Color();
  constructor() {
    this.group.position.set(0, 0, -1.85);
    this.group.renderOrder = 920;
    const segCount = 14;
    const arcRadius = 0.78;
    const totalAngle = Math.PI * 0.44;
    const startAngle = -Math.PI * 0.5 - totalAngle * 0.5;
    const segArc = totalAngle / segCount * 0.78;
    for (let i = 0; i < segCount; i++) {
      const a0 = startAngle + i / segCount * totalAngle;
      const geo = new THREE20.RingGeometry(arcRadius - 0.014, arcRadius + 0.014, 6, 1, a0, segArc);
      const mat = new THREE20.MeshBasicMaterial({
        color: 61695,
        transparent: true,
        opacity: 0.72,
        side: THREE20.DoubleSide,
        blending: THREE20.AdditiveBlending,
        depthTest: false,
        depthWrite: false
      });
      const mesh = new THREE20.Mesh(geo, mat);
      mesh.position.set(0, 0.14, 0);
      this.shieldSegments.push(mesh);
      this.shieldSegMats.push(mat);
      this.group.add(mesh);
    }
    const frameRail = new THREE20.Mesh(
      new THREE20.RingGeometry(arcRadius - 0.022, arcRadius - 0.018, 32, 1, startAngle, totalAngle),
      new THREE20.MeshBasicMaterial({
        color: 43212,
        transparent: true,
        opacity: 0.28,
        side: THREE20.DoubleSide,
        depthTest: false,
        depthWrite: false
      })
    );
    frameRail.position.set(0, 0.14, 0);
    this.group.add(frameRail);
    const corners = [
      [-1, 1],
      [1, 1],
      [-1, -1],
      [1, -1]
    ];
    for (const [sx, sy] of corners) {
      const mat = new THREE20.MeshBasicMaterial({
        color: 61695,
        transparent: true,
        opacity: 0.34,
        blending: THREE20.AdditiveBlending,
        depthTest: false,
        depthWrite: false
      });
      this.cornerBracketMats.push(mat);
      const bracket = new THREE20.Group();
      const hBar = new THREE20.Mesh(new THREE20.PlaneGeometry(0.16, 0.011), mat);
      hBar.position.set(-sx * 0.08, 0, 0);
      const vBar = new THREE20.Mesh(new THREE20.PlaneGeometry(0.011, 0.14), mat);
      vBar.position.set(0, -sy * 0.07, 0);
      bracket.add(hBar, vBar);
      bracket.position.set(sx * 1.48, sy * 0.78, 0);
      this.group.add(bracket);
    }
    const makeThreatArc = (centerAngle, radius) => {
      const span = 0.52;
      const geo = new THREE20.RingGeometry(radius - 0.018, radius + 0.018, 16, 1, centerAngle - span * 0.5, span);
      const mat = new THREE20.MeshBasicMaterial({
        color: 16719498,
        transparent: true,
        opacity: 0,
        side: THREE20.DoubleSide,
        blending: THREE20.AdditiveBlending,
        depthTest: false,
        depthWrite: false
      });
      const m = new THREE20.Mesh(geo, mat);
      this.group.add(m);
      return mat;
    };
    this.threatArcMats = {
      right: makeThreatArc(0, 0.62),
      top: makeThreatArc(Math.PI * 0.5, 0.52),
      left: makeThreatArc(Math.PI, 0.62),
      bottom: makeThreatArc(-Math.PI * 0.5, 0.52)
    };
  }
  triggerDirectionalThreat(dir, duration = 0.45) {
    this.threatArcTimers[dir] = Math.max(this.threatArcTimers[dir], duration);
  }
  update(dt, elapsed, visible, aspect, hullFrac, shieldFrac, shieldActive, parryFlash) {
    this.group.visible = visible;
    if (!visible) return;
    const clampedAspect = THREE20.MathUtils.clamp(aspect, 0.58, 2.35);
    const scaleX = THREE20.MathUtils.clamp(clampedAspect / 1.777, 0.45, 1.32);
    this.group.scale.set(scaleX, 1, 1);
    const activeSegs = Math.round(THREE20.MathUtils.clamp(shieldFrac, 0, 1) * this.shieldSegments.length);
    for (let i = 0; i < this.shieldSegments.length; i++) {
      const filled = i < activeSegs;
      const mat = this.shieldSegMats[i];
      if (filled) {
        mat.color.setHex(parryFlash > 0.2 ? 16777215 : shieldActive ? 6750207 : 61695);
        mat.opacity = 0.52 + (shieldActive ? 0.34 : 0) + parryFlash * 0.35;
      } else {
        mat.color.setHex(1981023);
        mat.opacity = 0.16;
      }
    }
    let bracketOp = 0.26;
    if (hullFrac <= 0.32) {
      const pulse = 0.5 + 0.5 * Math.sin(elapsed * 12);
      this.tmpCol.copy(this.colMagenta);
      bracketOp = 0.45 + pulse * 0.5;
    } else if (hullFrac <= 0.6) {
      this.tmpCol.copy(this.colAmber);
      bracketOp = 0.36;
    } else {
      this.tmpCol.copy(this.colCyan);
      bracketOp = 0.26;
    }
    for (const mat of this.cornerBracketMats) {
      mat.color.copy(this.tmpCol);
      mat.opacity = bracketOp;
    }
    for (const key of ["left", "right", "top", "bottom"]) {
      if (this.threatArcTimers[key] > 0) {
        this.threatArcTimers[key] = Math.max(0, this.threatArcTimers[key] - dt);
        this.threatArcMats[key].opacity = Math.min(0.92, this.threatArcTimers[key] * 2.4);
      } else {
        this.threatArcMats[key].opacity = 0;
      }
    }
  }
};

// src/shatter.ts
import * as THREE21 from "three";
var POOL_PARK_Y4 = -1e4;
var ShatterDebrisSystem = class {
  shards = [];
  amberCol = new THREE21.Color(16758531);
  magentaCol = new THREE21.Color(16719498);
  hotCoreCol = new THREE21.Color(16770457);
  constructor(scene, poolSize = 48) {
    const geos = [
      new THREE21.TetrahedronGeometry(0.46, 0),
      new THREE21.OctahedronGeometry(0.38, 0),
      new THREE21.BoxGeometry(0.62, 0.22, 0.44)
    ];
    const darkMetalMat = new THREE21.MeshStandardMaterial({
      color: 1712692,
      metalness: 0.88,
      roughness: 0.26,
      emissive: 2821663,
      emissiveIntensity: 0.55
    });
    const hotEdgeMat = new THREE21.MeshStandardMaterial({
      color: 2371140,
      metalness: 0.85,
      roughness: 0.22,
      emissive: 16739098,
      emissiveIntensity: 0.95
    });
    for (let i = 0; i < poolSize; i++) {
      const geo = geos[i % geos.length];
      const mesh = new THREE21.Mesh(geo, i % 3 === 0 ? hotEdgeMat : darkMetalMat);
      mesh.visible = false;
      mesh.position.set(0, POOL_PARK_Y4, 0);
      mesh.frustumCulled = false;
      scene.add(mesh);
      this.shards.push({
        mesh,
        active: false,
        vel: new THREE21.Vector3(),
        rotVel: new THREE21.Vector3(),
        prevPos: new THREE21.Vector3(),
        life: 0,
        maxLife: 1.5,
        bounced: false,
        sparkAmber: i % 2 === 0
      });
    }
  }
  clear() {
    for (const s of this.shards) {
      s.active = false;
      s.mesh.visible = false;
      s.mesh.position.set(0, POOL_PARK_Y4, 0);
    }
  }
  burst(origin, count = 6) {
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
      const ang = spawned / n * Math.PI * 2 + (Math.random() - 0.5) * 0.5;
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
  update(dt, trails, hasSolidFloor = true) {
    const floorY = -TRENCH_HALF_H + 0.25;
    for (const s of this.shards) {
      if (!s.active) continue;
      s.life -= dt;
      if (s.life <= 0 || s.mesh.position.z > 5) {
        s.active = false;
        s.mesh.visible = false;
        s.mesh.position.set(0, POOL_PARK_Y4, 0);
        continue;
      }
      s.prevPos.copy(s.mesh.position);
      s.vel.y -= 26 * dt;
      s.mesh.position.addScaledVector(s.vel, dt);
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
        intensity: 2
      });
    }
  }
};

// src/game.ts
var VectorBreachGame = class {
  canvas;
  renderer;
  scene;
  camera;
  composer;
  bloomPass;
  glitchPass;
  assets;
  deviceType = "desktop";
  levelConfigs = {};
  poolModules = {};
  levelPools = {};
  pool;
  activeTweaks = {
    fov: 68,
    maxPixelRatio: 2,
    bloomStrength: 0.38,
    bloomRadius: 0.35,
    bloomThreshold: 0.85,
    trenchSpeedScale: 1,
    enemySpeedScale: 1,
    aimAssistScale: 1,
    particleScale: 1,
    activeSegmentCount: 9,
    segmentPoolPerType: 3,
    laserArrayPoolPerPattern: 2,
    fogDensity: 52e-4,
    shadowMapSize: 1024,
    textureSize: 1024,
    textureQuality: 88,
    xrMode: "none",
    passthroughAlpha: false
  };
  activeMobileControls = {
    tapLowerLeftPadTriggersParry: false,
    tapOutsidePadsTriggersEmp: false,
    tiltLeftRightMovesPlayer: false,
    tiltUpDownMovesPlayer: false,
    tiltVerticalMaxSpeed: 16,
    tiltVerticalResponseRate: 12,
    tiltVerticalDeadzoneDeg: 3.5,
    tiltVerticalFullAngleDeg: 15
  };
  trench;
  laserArraySystem;
  audio = new AudioEngine();
  hud;
  mobileFullscreen;
  // Viewmodels & Built-in Diegetic 3D Cockpit HUD
  viewModelRig = new THREE22.Group();
  railguns = new TwinRailgunRig();
  cockpitHud = new DiegeticCockpitHud();
  shieldGroup = new THREE22.Group();
  shieldBarrierMesh;
  shieldBarrierMat;
  parryBucklerMesh;
  parryBucklerMat;
  reticle3DGroup = new THREE22.Group();
  reticle3DRing;
  reticle3DHitGroup = new THREE22.Group();
  reticle3DHitTimer = 0;
  aimAssistEnabled = true;
  aimSensitivity = 1;
  lockedTargetId = null;
  // Game Entities (enemies, bolts, particles, and EMP waves managed by dedicated separate pools)
  nextEntityId = 1;
  bolts = [];
  freeBoltRecords = [];
  superBeams = [];
  laserArrays = [];
  lastLaserPattern = null;
  particles = [];
  freeParticleRecords = [];
  hexParticles = [];
  empWaves = [];
  combatLightPool = [];
  shatter;
  trails;
  useDirectMobileRender = false;
  hudSyncAccum = 0;
  hudDirty = true;
  cameraFrustum = new THREE22.Frustum();
  projScreenMatrix = new THREE22.Matrix4();
  boltBounds = {
    wormholeDist: WORMHOLE_DIST,
    trenchHalfW: TRENCH_HALF_W,
    trenchHalfH: TRENCH_HALF_H
  };
  tempTailWorld = new THREE22.Vector3();
  scratchFrame = createCurveFrame();
  scratchQuat = new THREE22.Quaternion();
  scratchLocalQuat = new THREE22.Quaternion();
  scratchInvQuat = new THREE22.Quaternion();
  scratchEuler = new THREE22.Euler(0, 0, 0, "YXZ");
  scratchPrevPos = new THREE22.Vector3();
  scratchPlayerPos = new THREE22.Vector3();
  scratchAb = new THREE22.Vector3();
  scratchAc = new THREE22.Vector3();
  scratchClosest = new THREE22.Vector3();
  scratchLookTarget = new THREE22.Vector3();
  scratchLocalA = new THREE22.Vector3();
  scratchLocalB = new THREE22.Vector3();
  scratchWorldCenter = new THREE22.Vector3();
  scratchBasisRight = new THREE22.Vector3();
  scratchBasisUp = new THREE22.Vector3();
  scratchBasisFwd = new THREE22.Vector3();
  scratchTowardCam = new THREE22.Vector3();
  scratchMidpoint = new THREE22.Vector3();
  scratchAimNdc = new THREE22.Vector2();
  scratchTargetPoint = new THREE22.Vector3();
  scratchToEnemy = new THREE22.Vector3();
  scratchClosestOnRay = new THREE22.Vector3();
  scratchBaseDir = new THREE22.Vector3();
  scratchFireDir = new THREE22.Vector3();
  scratchUpAxis = new THREE22.Vector3(0, 1, 0);
  scratchStartPos = new THREE22.Vector3();
  scratchPlayerTarget = new THREE22.Vector3();
  scratchProjVec = new THREE22.Vector3();
  scratchDesiredVel = new THREE22.Vector3();
  scratchReticleDir = new THREE22.Vector3();
  scratchOffsetVec = new THREE22.Vector3();
  torpedoCoreColor = new THREE22.Color(16752155);
  torpedoTailColor = new THREE22.Color(16716920);
  enemyBoltCoreColor = new THREE22.Color(16735462);
  enemyBoltTailColor = new THREE22.Color(16716904);
  parryCoreColor = new THREE22.Color(62975);
  parryTailColor = new THREE22.Color(8978431);
  get enemies() {
    return this.pool ? this.pool.activeEnemies : [];
  }
  // Player state
  screen = "title";
  score = 0;
  highScore = 0;
  hull = 100;
  maxHull = 100;
  shieldEnergy = 100;
  maxShieldEnergy = 100;
  multiplier = 1;
  maxMultiplierReached = 1;
  hitStreak = 0;
  kills = 0;
  parries = 0;
  playerX = 0;
  playerY = 0;
  playerVx = 0;
  playerVy = 0;
  rawAimNormX = 0;
  rawAimNormY = 0;
  aimNormX = 0;
  aimNormY = 0;
  snappedPxX = 0;
  snappedPxY = 0;
  gridCol = 0;
  gridRow = 0;
  gridMetrics = computeGridMetrics(
    window.innerWidth || 1280,
    window.innerHeight || 720
  );
  camYaw = 0;
  camPitch = 0;
  fireCooldown = 0;
  recoilOffset = 0;
  muzzleFlashTimer = 0;
  shieldActive = false;
  shieldJustPressed = false;
  parryWindowTimer = 0;
  shieldRaiseLerp = 0;
  parryFlashUniform = 0;
  hitStopTimer = 0;
  bucklerFlashTimer = 0;
  bucklerFlashDuration = 0.42;
  enemyShotCounter = 0;
  empCooldown = 0;
  empMaxCooldown = 8;
  dashCooldown = 0;
  dashMaxCooldown = 1.35;
  dashTimer = 0;
  dashDuration = 0.2;
  dashInvulnTimer = 0;
  dashDirX = 0;
  dashDirY = 0;
  dashFovBoost = 0;
  warpFovBoost = 0;
  currentSector = 1;
  // Replayable Wave Upgrades & Overclock Draft State
  upgradeCatalog = [
    {
      id: "prism_split",
      name: "PRISM SPLIT-SHOT",
      desc: "Refracts railgun plasma into a 3-way twin-arc spread for massive lane coverage.",
      tag: "WEAPON AUGMENT"
    },
    {
      id: "parry_nova",
      name: "PARRY NOVA WAVE",
      desc: "Shield Parries unleash an expanding cyan shockwave that shatters & stuns hostiles.",
      tag: "DEFENSE OVERCLOCK"
    },
    {
      id: "seeker_micro",
      name: "SEEKER MICRO-BOLTS",
      desc: "Every 3rd volley launches homing cyan micro-bolts locked onto nearby drones.",
      tag: "AUTO-TRACKING"
    },
    {
      id: "aegis_repair",
      name: "AEGIS AUTO-REPAIR",
      desc: "Nanites continuously restore Hull Integrity and boost Shield recharge speed.",
      tag: "HULL REGEN"
    },
    {
      id: "emp_chain",
      name: "EMP CHAIN LIGHTNING",
      desc: "EMP arcs chain high-voltage cyan lightning across stunned hostiles for bonus damage.",
      tag: "ARC OVERLOAD"
    }
  ];
  activeUpgrades = /* @__PURE__ */ new Set();
  draftActive = false;
  draftTimer = 0;
  draftMaxDuration = 2.6;
  draftChoices = [];
  pendingNextWave = null;
  prevWingLeft = new THREE22.Vector3();
  prevWingRight = new THREE22.Vector3();
  currWingLeft = new THREE22.Vector3();
  currWingRight = new THREE22.Vector3();
  wingTrailReady = false;
  get baseFov() {
    return this.activeTweaks.fov;
  }
  glitchShaderTimer = 0;
  cameraShake = 0;
  shakeDirX = 0;
  shakeDirY = 0;
  camRecoilBump = 0;
  beatPulse = 0;
  // Wave & Level Director (3 waves per level, 3 levels total, Sector Boss at end of each level)
  levelHologram = new LevelHologram();
  level = 1;
  maxLevels = 3;
  wavesPerLevel = 3;
  bossPendingForLevel = false;
  bossActive = false;
  wave = 1;
  waveQueue = [];
  spawnTimer = 0;
  waveDelayTimer = 0;
  laserGridTimer = 9;
  // Input state
  keys = /* @__PURE__ */ new Set();
  pointerFiring = false;
  pointerShield = false;
  touchShieldHeld = false;
  tapParryHoldTimer = 0;
  isTouchDevice = typeof window !== "undefined" && (Boolean(window.matchMedia?.("(pointer: coarse)").matches) || ("ontouchstart" in window || (navigator.maxTouchPoints ?? 0) > 0) && !Boolean(window.matchMedia?.("(pointer: fine)").matches));
  aimPointerId = null;
  aimTouchOriginX = 0;
  aimTouchOriginY = 0;
  aimTouchLastX = 0;
  aimTouchLastY = 0;
  aimTouchCurrX = 0;
  aimTouchCurrY = 0;
  aimTouchStartTime = 0;
  aimTouchMaxDist = 0;
  touchAimX = 0;
  touchAimY = 0;
  movePointerId = null;
  moveTouchOriginX = 0;
  moveTouchOriginY = 0;
  moveTouchRawX = 0;
  moveTouchRawY = 0;
  moveTouchCurrX = 0;
  moveTouchCurrY = 0;
  moveTouchStartTime = 0;
  moveTouchMaxDist = 0;
  moveTouchSwiped = false;
  touchMoveX = 0;
  touchMoveY = 0;
  shotsFired = 0;
  firePointerId = null;
  fireTouchOriginX = 0;
  fireTouchOriginY = 0;
  fireTouchStartTime = 0;
  fireTouchMaxDist = 0;
  fireTouchSwiped = false;
  // Mobile tilt left/right + up/down movement
  tiltEnabled = false;
  tiltUserDisabled = false;
  tiltListenerBound = false;
  tiltMoveX = 0;
  tiltMoveY = 0;
  tiltBaselinePitch = null;
  tiltLastOrientationKey = "";
  // Close-range combat engagement threshold: enemies cannot be destroyed or hit/fire on the player until z >= ENGAGEMENT_Z
  engagementZ = -26;
  // Loop
  timer = new THREE22.Timer();
  elapsed = 0;
  rafId = 0;
  disposed = false;
  raycaster = new THREE22.Raycaster();
  unsubscribeAutoSave = () => {
  };
  constructor(canvas, bootConfig) {
    this.canvas = canvas;
    if (bootConfig) {
      this.deviceType = bootConfig.deviceType;
      this.levelConfigs = bootConfig.levels;
      this.poolModules = bootConfig.poolModules;
      const lvl1Tweaks = bootConfig.levels[1]?.deviceTweaks;
      if (lvl1Tweaks) {
        this.activeTweaks = { ...lvl1Tweaks };
      }
      if (this.deviceType === "mobile") {
        this.isTouchDevice = true;
      }
    }
    const isMobileLike = this.deviceType === "mobile" || this.deviceType === "ar";
    this.useDirectMobileRender = this.deviceType === "mobile";
    this.audio.setDeviceProfile(this.deviceType);
    this.trails = new NeonTrailSystem(isMobileLike ? 560 : 1400);
    this.renderer = new THREE22.WebGLRenderer({
      canvas,
      antialias: !isMobileLike,
      alpha: this.activeTweaks.passthroughAlpha,
      powerPreference: "high-performance"
    });
    this.renderer.xr.enabled = this.deviceType === "vr" || this.deviceType === "ar";
    this.renderer.setPixelRatio(
      Math.min(window.devicePixelRatio || 1, this.activeTweaks.maxPixelRatio)
    );
    this.renderer.outputColorSpace = THREE22.SRGBColorSpace;
    this.renderer.toneMapping = THREE22.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = this.useDirectMobileRender ? 1.16 : 1.08;
    const enableShadows2 = !isMobileLike && this.activeTweaks.shadowMapSize > 0;
    this.renderer.shadowMap.enabled = enableShadows2;
    if (enableShadows2) {
      this.renderer.shadowMap.type = THREE22.PCFShadowMap;
    }
    this.scene = new THREE22.Scene();
    this.scene.background = this.activeTweaks.passthroughAlpha ? null : new THREE22.Color(329751);
    this.scene.fog = new THREE22.FogExp2(592930, this.activeTweaks.fogDensity);
    const w = window.innerWidth || 1280;
    const h = window.innerHeight || 720;
    this.camera = new THREE22.PerspectiveCamera(this.activeTweaks.fov, w / h, 0.1, 380);
    this.camera.position.set(0, 0, 0);
    this.scene.add(this.camera);
    this.scene.add(this.trails.points);
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    const bloomResScale = this.deviceType === "desktop" ? 1 : 0.5;
    this.bloomPass = new UnrealBloomPass(
      new THREE22.Vector2(Math.max(1, Math.floor(w * bloomResScale)), Math.max(1, Math.floor(h * bloomResScale))),
      Math.min(this.activeTweaks.bloomStrength, 0.34),
      Math.min(this.activeTweaks.bloomRadius, 0.32),
      Math.max(this.activeTweaks.bloomThreshold, 0.9)
    );
    this.bloomPass.enabled = this.activeTweaks.bloomStrength > 0.01;
    this.composer.addPass(this.bloomPass);
    this.glitchPass = new ShaderPass(VisorGlitchShader);
    this.composer.addPass(this.glitchPass);
    this.composer.addPass(new OutputPass());
    const hemi = new THREE22.HemisphereLight(9230591, 3807320, 1.8);
    this.scene.add(hemi);
    const dirLight = new THREE22.DirectionalLight(14677759, 2.1);
    dirLight.position.set(6, 18, 12);
    dirLight.castShadow = enableShadows2;
    if (enableShadows2) {
      dirLight.shadow.mapSize.set(
        this.activeTweaks.shadowMapSize,
        this.activeTweaks.shadowMapSize
      );
      dirLight.shadow.camera.near = 1;
      dirLight.shadow.camera.far = 120;
      dirLight.shadow.camera.left = -16;
      dirLight.shadow.camera.right = 16;
      dirLight.shadow.camera.top = 16;
      dirLight.shadow.camera.bottom = -16;
    }
    this.scene.add(dirLight);
    const rigLight = new THREE22.PointLight(6745855, 1.8, 10, 1.8);
    rigLight.position.set(0, 0.6, 0.4);
    this.camera.add(rigLight);
    this.hud = new HudController({
      onStart: () => {
        this.audio.unlock();
        this.audio.play("ui_click", 0.65);
        this.startNewRun();
      },
      onRestart: () => {
        this.audio.unlock();
        this.audio.play("ui_click", 0.65);
        this.startNewRun();
      },
      onPause: () => {
        this.audio.unlock();
        this.pause();
      },
      onResume: () => {
        this.audio.unlock();
        this.resume();
      },
      onToggleMute: () => {
        this.audio.unlock();
        this.toggleMute();
      },
      onToggleMusic: () => {
        this.audio.unlock();
        const musicBtn = document.getElementById("btn-music-toggle");
        const nextMuted = !musicBtn?.textContent?.includes("OFF");
        this.audio.setMusicMuted?.(nextMuted);
        if (musicBtn) musicBtn.textContent = nextMuted ? "MUSIC: OFF" : "MUSIC: ON";
      },
      onToggleAimAssist: () => {
        this.aimAssistEnabled = !this.aimAssistEnabled;
        const btn = document.getElementById("btn-aim-assist");
        if (btn) btn.textContent = this.aimAssistEnabled ? "AIM ASSIST: ON" : "AIM ASSIST: OFF";
      },
      onChangeSensitivity: (val) => {
        this.aimSensitivity = val;
      },
      onToggleFullscreen: () => {
        if (!document.fullscreenElement) {
          void document.documentElement.requestFullscreen?.();
        } else {
          void document.exitFullscreen?.();
        }
      },
      onToggleTilt: () => {
        this.audio.unlock();
        void this.toggleTiltDodge();
      },
      onTouchParryStart: () => {
        this.audio.unlock();
        if (this.screen !== "playing") return;
        this.isTouchDevice = true;
        this.hud.setTouchMode(true);
        this.touchShieldHeld = true;
        this.shieldJustPressed = true;
      },
      onTouchParryEnd: () => {
        this.touchShieldHeld = false;
      },
      onTouchEmp: () => {
        this.audio.unlock();
        if (this.screen !== "playing") return;
        this.isTouchDevice = true;
        this.hud.setTouchMode(true);
        this.triggerEmp();
      }
    });
    this.hud.setTouchMode(this.isTouchDevice);
    this.mobileFullscreen = new MobileFullscreenController({
      deviceType: this.deviceType,
      initialConfig: this.levelConfigs[1]?.mobileFullscreen,
      getScreen: () => this.screen,
      onResize: () => this.handleResize(),
      onNotify: (text, tone, duration) => this.hud.showBanner(text, tone, duration)
    });
    this.applyMobileControlsConfig(this.levelConfigs[1]?.mobileControls);
    this.bindEvents();
    this.handleResize();
    this.mobileFullscreen.activateSplashFullscreen();
  }
  async init() {
    this.assets = await loadGameAssets(this.levelConfigs[1]);
    this.preallocateRecordPools();
    for (const lvl of [1, 2, 3]) {
      const mod = this.poolModules[lvl];
      if (mod && typeof mod.createLevelPool === "function") {
        const lvlPool = mod.createLevelPool(this.scene, this.assets, {
          createEmpDomeMaterial,
          sfxController: this.audio
        });
        lvlPool.preload();
        lvlPool.setLevelActive?.(lvl === 1);
        this.levelPools[lvl] = lvlPool;
      }
    }
    if (!this.levelPools[1]) {
      const fallbackPool = pool_level1_desktop_default(this.scene, this.assets, {
        createEmpDomeMaterial,
        sfxController: this.audio
      });
      fallbackPool.preload();
      fallbackPool.setLevelActive?.(true);
      this.levelPools[1] = fallbackPool;
      this.levelPools[2] = fallbackPool;
      this.levelPools[3] = fallbackPool;
    }
    this.pool = this.levelPools[1];
    this.pool.setSfxController?.(this.audio);
    if (typeof window !== "undefined") {
      window.Pool0 = this.pool;
    }
    this.trench = new TrenchEnvironment(this.assets, {
      environmentPool: this.pool.environment,
      activeSegmentCount: this.activeTweaks.activeSegmentCount,
      poolPerType: this.activeTweaks.segmentPoolPerType,
      speedScale: this.activeTweaks.trenchSpeedScale,
      deviceType: this.deviceType
    });
    this.scene.add(this.trench.group);
    this.initCombatLightPool();
    this.shatter = new ShatterDebrisSystem(this.scene, this.deviceType === "mobile" ? 24 : 48);
    this.laserArraySystem = new LaserArraySystem(this.scene, this.assets, {
      environmentPool: this.pool.environment,
      poolPerPattern: this.activeTweaks.laserArrayPoolPerPattern
    });
    this.setupViewModels();
    this.highScore = await loadHighScore();
    this.unsubscribeAutoSave = registerAutoSave(() => this.highScore);
    this.exposeWindowHandle();
    this.hud.sync(this.buildStateSnapshot());
    this.timer.update();
    this.renderer.setAnimationLoop((now) => {
      if (this.disposed) return;
      this.timer.update(now);
      const dt = Math.min(this.timer.getDelta(), 0.05);
      this.step(dt);
      this.render();
    });
  }
  preallocateRecordPools() {
    const isMobileLike = this.deviceType === "mobile" || this.deviceType === "ar";
    const boltRecordCap = isMobileLike ? 180 : 240;
    for (let i = 0; i < boltRecordCap; i++) {
      this.freeBoltRecords.push({
        mesh: null,
        poolKind: "playerBolt",
        pooledEnemy: null,
        pos: new THREE22.Vector3(),
        vel: new THREE22.Vector3(),
        fromPlayer: true,
        reflected: false,
        isTorpedo: false,
        parryable: false,
        attackKind: void 0,
        sourceEnemyId: null,
        initialDist: 0,
        inParryWindow: false,
        timingRingMesh: null,
        damage: 1,
        radius: 0.55,
        life: 0,
        targetEnemyId: null,
        nearMissed: false
      });
    }
    const particleRecordCap = isMobileLike ? 240 : 300;
    for (let i = 0; i < particleRecordCap; i++) {
      this.freeParticleRecords.push({
        mesh: null,
        vel: new THREE22.Vector3(),
        life: 0,
        maxLife: 0.3
      });
    }
  }
  acquireBoltRecord(mesh, poolKind) {
    const rec = this.freeBoltRecords.pop();
    if (rec) {
      rec.mesh = mesh;
      rec.poolKind = poolKind;
      rec.pooledEnemy = null;
      rec.fromPlayer = true;
      rec.reflected = false;
      rec.isTorpedo = false;
      rec.parryable = false;
      rec.attackKind = void 0;
      rec.sourceEnemyId = null;
      rec.initialDist = 0;
      rec.inParryWindow = false;
      rec.timingRingMesh = null;
      rec.damage = 1;
      rec.radius = 0.55;
      rec.life = 0;
      rec.targetEnemyId = null;
      rec.nearMissed = false;
      return rec;
    }
    return {
      mesh,
      poolKind,
      pooledEnemy: null,
      pos: new THREE22.Vector3(),
      vel: new THREE22.Vector3(),
      fromPlayer: true,
      reflected: false,
      isTorpedo: false,
      parryable: false,
      attackKind: void 0,
      sourceEnemyId: null,
      initialDist: 0,
      inParryWindow: false,
      timingRingMesh: null,
      damage: 1,
      radius: 0.55,
      life: 0,
      targetEnemyId: null,
      nearMissed: false
    };
  }
  acquireParticleRecord(mesh, maxLife) {
    const rec = this.freeParticleRecords.pop();
    if (rec) {
      rec.mesh = mesh;
      rec.life = maxLife;
      rec.maxLife = maxLife;
      return rec;
    }
    return {
      mesh,
      vel: new THREE22.Vector3(),
      life: maxLife,
      maxLife
    };
  }
  updateCameraFrustum() {
    this.camera.updateMatrixWorld();
    this.projScreenMatrix.multiplyMatrices(
      this.camera.projectionMatrix,
      this.camera.matrixWorldInverse
    );
    this.cameraFrustum.setFromProjectionMatrix(this.projScreenMatrix);
  }
  setupViewModels() {
    this.camera.add(this.viewModelRig);
    this.viewModelRig.add(this.railguns.root);
    this.camera.add(this.cockpitHud.group);
    this.shieldGroup.position.set(-0.64, -0.46, -0.74);
    this.viewModelRig.add(this.shieldGroup);
    this.shieldBarrierMat = createEnergyShieldMaterial();
    const barrierGeo = new THREE22.CircleGeometry(0.68, 6);
    this.shieldBarrierMesh = new THREE22.Mesh(barrierGeo, this.shieldBarrierMat);
    this.shieldBarrierMesh.position.set(-0.04, -0.02, -1.14);
    this.shieldBarrierMesh.scale.setScalar(0.01);
    this.shieldBarrierMesh.visible = false;
    this.viewModelRig.add(this.shieldBarrierMesh);
    this.parryBucklerMat = createParryBucklerMaterial();
    const bucklerGeo = new THREE22.PlaneGeometry(2.15, 2.15);
    this.parryBucklerMesh = new THREE22.Mesh(bucklerGeo, this.parryBucklerMat);
    this.parryBucklerMesh.position.set(0, 0, -0.94);
    this.parryBucklerMesh.renderOrder = 999;
    this.parryBucklerMesh.visible = false;
    this.camera.add(this.parryBucklerMesh);
    this.camera.add(this.levelHologram.group);
    const retOuter = new THREE22.Mesh(
      new THREE22.RingGeometry(0.11, 0.125, 32),
      new THREE22.MeshBasicMaterial({
        color: 61695,
        transparent: true,
        opacity: 0.82,
        side: THREE22.DoubleSide,
        depthTest: false
      })
    );
    this.reticle3DRing = new THREE22.Mesh(
      new THREE22.RingGeometry(0.072, 0.084, 6),
      new THREE22.MeshBasicMaterial({
        color: 16719498,
        transparent: true,
        opacity: 0.9,
        side: THREE22.DoubleSide,
        depthTest: false
      })
    );
    const retDot = new THREE22.Mesh(
      new THREE22.CircleGeometry(0.015, 12),
      new THREE22.MeshBasicMaterial({
        color: 16777215,
        transparent: true,
        opacity: 0.95,
        depthTest: false
      })
    );
    const tickMat = new THREE22.MeshBasicMaterial({
      color: 16758531,
      transparent: true,
      opacity: 0.98,
      depthTest: false
    });
    const tickGeo = new THREE22.PlaneGeometry(0.055, 0.012);
    for (let k = 0; k < 4; k++) {
      const ang = k * Math.PI / 2 + Math.PI / 4;
      const tick = new THREE22.Mesh(tickGeo, tickMat);
      tick.position.set(Math.cos(ang) * 0.155, Math.sin(ang) * 0.155, 0);
      tick.rotation.z = ang;
      this.reticle3DHitGroup.add(tick);
    }
    this.reticle3DHitGroup.visible = false;
    this.reticle3DGroup.add(retOuter, this.reticle3DRing, retDot, this.reticle3DHitGroup);
    this.reticle3DGroup.renderOrder = 950;
    this.reticle3DGroup.position.set(0, 0, -4);
    this.reticle3DGroup.visible = false;
    this.camera.add(this.reticle3DGroup);
  }
  bindEvents() {
    window.addEventListener("resize", this.handleResize);
    this.canvas.addEventListener("webglcontextlost", (e) => {
      e.preventDefault();
    });
    this.canvas.addEventListener("contextmenu", (e) => {
      e.preventDefault();
    });
    window.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("keyup", this.onKeyUp);
    this.canvas.addEventListener("pointermove", this.onPointerMove);
    this.canvas.addEventListener("pointerdown", this.onPointerDown);
    window.addEventListener("pointerup", this.onPointerUp);
    window.addEventListener("pointercancel", this.onPointerCancel);
    window.addEventListener("blur", this.onWindowBlur);
  }
  handleResize = () => {
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
    this.composer.setSize(w, h);
    const bloomResScale = this.deviceType === "desktop" ? 1 : 0.5;
    this.bloomPass.resolution.set(
      Math.max(1, Math.floor(w * bloomResScale)),
      Math.max(1, Math.floor(h * bloomResScale))
    );
    this.trails.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.activeTweaks.maxPixelRatio));
    this.snapAimToGrid();
  };
  snapAimToGrid() {
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);
    const m = computeGridMetrics(w, h);
    this.gridMetrics = m;
    const rawPxX = (this.rawAimNormX + 1) * 0.5 * m.width;
    const rawPxY = (1 - this.rawAimNormY) * 0.5 * m.height;
    if (!this.isTouchDevice) {
      this.gridCol = 0;
      this.gridRow = 0;
      this.snappedPxX = Math.max(0, Math.min(m.width, rawPxX));
      this.snappedPxY = Math.max(0, Math.min(m.height, rawPxY));
      this.aimNormX = Math.max(-1, Math.min(1, this.rawAimNormX));
      this.aimNormY = Math.max(-1, Math.min(1, this.rawAimNormY));
      return;
    }
    const col = Math.max(
      -m.maxCol,
      Math.min(m.maxCol, Math.round((rawPxX - m.centerX) / m.cellSize) || 0)
    );
    const row = Math.max(
      -m.maxRow,
      Math.min(m.maxRow, Math.round((rawPxY - m.centerY) / m.cellSize) || 0)
    );
    this.gridCol = col;
    this.gridRow = row;
    this.snappedPxX = m.centerX + col * m.cellSize;
    this.snappedPxY = m.centerY + row * m.cellSize;
    this.aimNormX = this.snappedPxX / m.width * 2 - 1;
    this.aimNormY = 1 - this.snappedPxY / m.height * 2;
  }
  setRawAimNorm(nx, ny) {
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);
    const m = computeGridMetrics(w, h);
    this.gridMetrics = m;
    if (!this.isTouchDevice) {
      this.rawAimNormX = Math.max(-1, Math.min(1, nx));
      this.rawAimNormY = Math.max(-1, Math.min(1, ny));
      this.snapAimToGrid();
      return;
    }
    const maxDx = (m.maxCol + 0.48) * m.cellSize;
    const maxDy = (m.maxRow + 0.48) * m.cellSize;
    const rawPxX = Math.max(
      m.centerX - maxDx,
      Math.min(m.centerX + maxDx, (nx + 1) * 0.5 * m.width)
    );
    const rawPxY = Math.max(
      m.centerY - maxDy,
      Math.min(m.centerY + maxDy, (1 - ny) * 0.5 * m.height)
    );
    this.rawAimNormX = rawPxX / m.width * 2 - 1;
    this.rawAimNormY = 1 - rawPxY / m.height * 2;
    this.snapAimToGrid();
  }
  setRawAimFromClient(clientX, clientY, touchOffsetPx = 0) {
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);
    const adjY = Math.max(0, Math.min(h, clientY - touchOffsetPx));
    this.setRawAimNorm(clientX / w * 2 - 1, -(adjY / h) * 2 + 1);
  }
  applyMagneticAimAssist() {
    this.lockedTargetId = null;
    if (!this.aimAssistEnabled || this.screen !== "playing") return;
    this.camera.updateMatrixWorld();
    let bestDist = this.isTouchDevice ? 0.19 : 0.11;
    let bestNx = this.aimNormX;
    let bestNy = this.aimNormY;
    const proj = this.scratchProjVec;
    for (const e of this.enemies) {
      if (!this.isEnemyHittable(e)) continue;
      proj.copy(e.mesh.position).project(this.camera);
      if (proj.z < -1 || proj.z > 1) continue;
      const d = Math.hypot(proj.x - this.aimNormX, proj.y - this.aimNormY);
      if (d < bestDist) {
        bestDist = d;
        bestNx = proj.x;
        bestNy = proj.y;
        this.lockedTargetId = e.id;
      }
    }
    if (this.lockedTargetId !== null) {
      const pull = this.isTouchDevice ? 0.48 : 0.28;
      this.aimNormX = THREE22.MathUtils.lerp(this.aimNormX, bestNx, pull);
      this.aimNormY = THREE22.MathUtils.lerp(this.aimNormY, bestNy, pull);
    }
  }
  moveAimByCells(deltaCols, deltaRows) {
    const m = this.gridMetrics;
    const dxNorm = deltaCols * m.cellSize / (m.width * 0.5);
    const dyNorm = -(deltaRows * m.cellSize) / (m.height * 0.5);
    this.setRawAimNorm(this.rawAimNormX + dxNorm, this.rawAimNormY + dyNorm);
  }
  resetInputPointers() {
    this.pointerFiring = false;
    this.pointerShield = false;
    this.touchShieldHeld = false;
    this.tapParryHoldTimer = 0;
    this.aimPointerId = null;
    this.movePointerId = null;
    this.firePointerId = null;
    this.touchAimX = 0;
    this.touchAimY = 0;
    this.touchMoveX = 0;
    this.touchMoveY = 0;
    this.moveTouchMaxDist = 0;
    this.moveTouchSwiped = false;
    this.fireTouchMaxDist = 0;
    this.fireTouchSwiped = false;
  }
  resolveMobileControls(cfg) {
    if (this.deviceType !== "mobile") {
      return {
        tapLowerLeftPadTriggersParry: false,
        tapOutsidePadsTriggersEmp: false,
        tiltLeftRightMovesPlayer: false,
        tiltUpDownMovesPlayer: false,
        tiltVerticalMaxSpeed: 16,
        tiltVerticalResponseRate: 12,
        tiltVerticalDeadzoneDeg: 3.5,
        tiltVerticalFullAngleDeg: 15
      };
    }
    if (!cfg) {
      return {
        tapLowerLeftPadTriggersParry: true,
        tapOutsidePadsTriggersEmp: true,
        tiltLeftRightMovesPlayer: true,
        tiltUpDownMovesPlayer: true,
        tiltVerticalMaxSpeed: 16,
        tiltVerticalResponseRate: 12,
        tiltVerticalDeadzoneDeg: 3.5,
        tiltVerticalFullAngleDeg: 15
      };
    }
    return {
      tapLowerLeftPadTriggersParry: cfg.tapLowerLeftPadTriggersParry !== false,
      tapOutsidePadsTriggersEmp: cfg.tapOutsidePadsTriggersEmp !== false,
      tiltLeftRightMovesPlayer: cfg.tiltLeftRightMovesPlayer !== false,
      tiltUpDownMovesPlayer: cfg.tiltUpDownMovesPlayer !== false,
      tiltVerticalMaxSpeed: cfg.tiltVerticalMaxSpeed ?? 16,
      tiltVerticalResponseRate: cfg.tiltVerticalResponseRate ?? 12,
      tiltVerticalDeadzoneDeg: cfg.tiltVerticalDeadzoneDeg ?? 3.5,
      tiltVerticalFullAngleDeg: cfg.tiltVerticalFullAngleDeg ?? 15
    };
  }
  applyMobileControlsConfig(cfg) {
    this.activeMobileControls = this.resolveMobileControls(cfg);
    const wantsTilt = this.activeMobileControls.tiltLeftRightMovesPlayer || this.activeMobileControls.tiltUpDownMovesPlayer;
    if (wantsTilt && !this.tiltUserDisabled) {
      this.autoEnableMobileTilt(false);
    } else if (!wantsTilt && this.tiltEnabled && this.deviceType === "mobile") {
      this.tiltEnabled = false;
      this.tiltMoveX = 0;
      this.tiltMoveY = 0;
      this.tiltBaselinePitch = null;
      this.unbindTiltListener();
    }
  }
  bindTiltListener() {
    if (this.tiltListenerBound || typeof window === "undefined") return;
    this.tiltListenerBound = true;
    window.addEventListener("deviceorientation", this.onDeviceOrientation);
  }
  unbindTiltListener() {
    if (!this.tiltListenerBound || typeof window === "undefined") return;
    this.tiltListenerBound = false;
    window.removeEventListener("deviceorientation", this.onDeviceOrientation);
  }
  autoEnableMobileTilt(fromUserGesture) {
    const wantsTilt = this.activeMobileControls.tiltLeftRightMovesPlayer || this.activeMobileControls.tiltUpDownMovesPlayer;
    if (this.deviceType !== "mobile" || !wantsTilt) return;
    if (this.tiltUserDisabled || this.tiltEnabled) return;
    if (typeof window === "undefined") return;
    const DevOrient = typeof DeviceOrientationEvent !== "undefined" ? DeviceOrientationEvent : void 0;
    if (typeof DevOrient?.requestPermission === "function") {
      if (!fromUserGesture) return;
      void DevOrient.requestPermission().then((perm) => {
        if (perm === "granted" && !this.tiltUserDisabled) {
          this.tiltEnabled = true;
          this.bindTiltListener();
          this.hud.sync(this.buildStateSnapshot());
        }
      }).catch(() => {
      });
      return;
    }
    this.tiltEnabled = true;
    this.bindTiltListener();
  }
  isPointOnThumbPad(padId, clientX, clientY, margin = 24) {
    if (typeof document !== "undefined") {
      const el = document.getElementById(padId);
      if (el) {
        const rect = el.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
          const cx = rect.left + rect.width * 0.5;
          const cy = rect.top + rect.height * 0.5;
          const radius = Math.max(rect.width, rect.height) * 0.5 + margin;
          return Math.hypot(clientX - cx, clientY - cy) <= radius;
        }
      }
    }
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);
    return padId === "touch-move-pad" ? clientX < w * 0.5 && clientY >= h * 0.5 : clientX >= w * 0.5 && clientY < h * 0.5;
  }
  triggerTapParry() {
    if (this.screen !== "playing") return;
    this.tapParryHoldTimer = 0.32;
    this.parryWindowTimer = 0.28;
    this.shieldJustPressed = false;
    if (this.shieldEnergy >= 5 && !this.shieldActive) {
      this.shieldActive = true;
      this.audio.play("shield_deploy", 0.62);
    }
    this.tryTimedParry();
    this.hud.triggerMovePadParryPulse();
    this.triggerHaptic(14);
  }
  triggerHaptic(pattern) {
    if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
      try {
        navigator.vibrate(pattern);
      } catch {
      }
    }
  }
  updateLowerLeftMoveStick() {
    if (this.movePointerId === null) {
      this.touchMoveX = 0;
      this.touchMoveY = 0;
      return;
    }
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);
    const maxRadius = Math.max(33, Math.min(53, Math.min(w, h) * 0.1122));
    const deadzone = 6;
    const dx = this.moveTouchRawX - this.moveTouchOriginX;
    const dy = this.moveTouchRawY - this.moveTouchOriginY;
    const dist = Math.hypot(dx, dy);
    if (dist > deadzone) {
      const mag = Math.min(1, (dist - deadzone) / (maxRadius - deadzone));
      this.touchMoveX = dx / dist * mag;
      this.touchMoveY = -(dy / dist) * mag;
    } else {
      this.touchMoveX = 0;
      this.touchMoveY = 0;
    }
    const clampedR = Math.min(dist, maxRadius);
    const scale = dist > 1e-3 ? clampedR / dist : 0;
    this.moveTouchCurrX = this.moveTouchOriginX + dx * scale;
    this.moveTouchCurrY = this.moveTouchOriginY + dy * scale;
  }
  onKeyDown = (e) => {
    this.audio.unlock();
    const code = e.code;
    this.keys.add(code);
    if (code === "KeyM") {
      this.toggleMute();
      return;
    }
    if (code === "Escape" || code === "KeyP") {
      if (this.screen === "playing") {
        this.pause();
      } else if (this.screen === "paused") {
        this.resume();
      }
      return;
    }
    if (this.screen === "title" && (code === "Enter" || code === "Space")) {
      this.startNewRun();
      return;
    }
    if (this.screen === "playing") {
      if (this.draftActive && !e.repeat) {
        if (code === "Digit1" || code === "Numpad1") {
          this.selectUpgradeCard(0);
          return;
        }
        if (code === "Digit2" || code === "Numpad2") {
          this.selectUpgradeCard(1);
          return;
        }
        if (code === "Digit3" || code === "Numpad3") {
          this.selectUpgradeCard(2);
          return;
        }
      }
      if ((code === "KeyE" || code === "KeyQ") && !e.repeat) {
        this.triggerEmp();
      }
      if ((code === "ShiftLeft" || code === "ShiftRight") && !e.repeat) {
        this.triggerDash();
      }
      if (code === "Space" && !e.repeat) {
        this.shieldJustPressed = true;
      }
    }
  };
  onKeyUp = (e) => {
    this.keys.delete(e.code);
  };
  onPointerMove = (e) => {
    if (this.screen !== "playing") return;
    if (e.pointerType === "touch") {
      this.isTouchDevice = true;
      this.hud.setTouchMode(true);
      const w = Math.max(1, window.innerWidth);
      const h = Math.max(1, window.innerHeight);
      if (e.pointerId === this.aimPointerId) {
        const maxRadius = Math.max(33, Math.min(53, Math.min(w, h) * 0.1122));
        const deadzone = 3.5;
        const dx = e.clientX - this.aimTouchLastX;
        const dy = e.clientY - this.aimTouchLastY;
        const offX = e.clientX - this.aimTouchOriginX;
        const offY = e.clientY - this.aimTouchOriginY;
        const dist = Math.hypot(offX, offY);
        const prevOffX = this.aimTouchLastX - this.aimTouchOriginX;
        const prevOffY = this.aimTouchLastY - this.aimTouchOriginY;
        const prevDist = Math.hypot(prevOffX, prevOffY);
        this.aimTouchLastX = e.clientX;
        this.aimTouchLastY = e.clientY;
        this.aimTouchMaxDist = Math.max(this.aimTouchMaxDist, dist);
        const clampedR = Math.min(dist, maxRadius);
        const puckScale = dist > 1e-3 ? clampedR / dist : 0;
        this.aimTouchCurrX = this.aimTouchOriginX + offX * puckScale;
        this.aimTouchCurrY = this.aimTouchOriginY + offY * puckScale;
        if (dist > deadzone) {
          const mag = Math.min(1, (dist - deadzone) / (maxRadius - deadzone));
          this.touchAimX = offX / dist * mag;
          this.touchAimY = -(offY / dist) * mag;
          const radialDelta = (dx * offX + dy * offY) / dist;
          if (radialDelta > 0 && prevDist < maxRadius) {
            const m = this.gridMetrics;
            const flickCellsX = Math.max(4.5, m.maxCol * 0.42);
            const flickCellsY = Math.max(4.5, m.maxRow * 0.42);
            const invRange = 1 / (maxRadius - deadzone);
            this.moveAimByCells(dx * invRange * flickCellsX, dy * invRange * flickCellsY);
          }
        } else {
          this.touchAimX = 0;
          this.touchAimY = 0;
        }
        return;
      }
      if (e.pointerId === this.movePointerId) {
        this.moveTouchRawX = e.clientX;
        this.moveTouchRawY = e.clientY;
        const sdx = e.clientX - this.moveTouchOriginX;
        const sdy = e.clientY - this.moveTouchOriginY;
        const sdist = Math.hypot(sdx, sdy);
        this.moveTouchMaxDist = Math.max(this.moveTouchMaxDist, sdist);
        if (!this.moveTouchSwiped) {
          const dtSwipe = this.elapsed - this.moveTouchStartTime;
          if (sdist >= 48 && dtSwipe <= 0.22) {
            this.moveTouchSwiped = true;
            this.triggerDash(sdx / sdist, -sdy / sdist);
          }
        }
        this.updateLowerLeftMoveStick();
        return;
      }
      if (e.pointerId === this.firePointerId) {
        const sdx = e.clientX - this.fireTouchOriginX;
        const sdy = e.clientY - this.fireTouchOriginY;
        const sdist = Math.hypot(sdx, sdy);
        this.fireTouchMaxDist = Math.max(this.fireTouchMaxDist, sdist);
        if (!this.fireTouchSwiped) {
          const dtSwipe = this.elapsed - this.fireTouchStartTime;
          const isMobileSwipeLeftToggle = this.mobileFullscreen.isSwipeLeftToggleEnabled() && sdx < 0 && Math.abs(sdx) >= Math.abs(sdy) * 1.45;
          if (!isMobileSwipeLeftToggle && sdist >= 58 && dtSwipe <= 0.2) {
            this.fireTouchSwiped = true;
            this.triggerDash(sdx / sdist, -sdy / sdist);
          }
        }
        if (!this.activeMobileControls.tapOutsidePadsTriggersEmp) {
          this.setRawAimFromClient(e.clientX, e.clientY, 95);
        }
        return;
      }
      this.setRawAimFromClient(e.clientX, e.clientY, 95);
      return;
    }
    if (e.pointerType === "mouse" && this.isTouchDevice) {
      this.isTouchDevice = false;
      this.hud.setTouchMode(false);
    }
    this.setRawAimFromClient(e.clientX, e.clientY);
  };
  onPointerDown = (e) => {
    this.audio.unlock();
    if (this.screen !== "playing") return;
    if (e.pointerType === "touch") {
      this.isTouchDevice = true;
      this.hud.setTouchMode(true);
      try {
        this.canvas.setPointerCapture(e.pointerId);
      } catch {
      }
      const w = Math.max(1, window.innerWidth);
      const h = Math.max(1, window.innerHeight);
      const useExactPadHitTest = this.activeMobileControls.tapLowerLeftPadTriggersParry || this.activeMobileControls.tapOutsidePadsTriggersEmp;
      const inLowerLeft = useExactPadHitTest ? this.isPointOnThumbPad("touch-move-pad", e.clientX, e.clientY, 24) : e.clientX < w * 0.5 && e.clientY >= h * 0.5;
      const inUpperRight = useExactPadHitTest ? this.isPointOnThumbPad("touch-aim-pad", e.clientX, e.clientY, 24) : e.clientX >= w * 0.5 && e.clientY < h * 0.5;
      if (inUpperRight && this.aimPointerId === null) {
        this.aimPointerId = e.pointerId;
        this.aimTouchOriginX = e.clientX;
        this.aimTouchOriginY = e.clientY;
        this.aimTouchLastX = e.clientX;
        this.aimTouchLastY = e.clientY;
        this.aimTouchCurrX = e.clientX;
        this.aimTouchCurrY = e.clientY;
        this.aimTouchStartTime = this.elapsed;
        this.aimTouchMaxDist = 0;
        this.touchAimX = 0;
        this.touchAimY = 0;
        if (this.fireCooldown <= 0 && this.hitStopTimer <= 0) {
          this.firePlayerLaser();
        }
        return;
      }
      if (inLowerLeft && this.movePointerId === null) {
        this.movePointerId = e.pointerId;
        this.moveTouchOriginX = e.clientX;
        this.moveTouchOriginY = e.clientY;
        this.moveTouchRawX = e.clientX;
        this.moveTouchRawY = e.clientY;
        this.moveTouchCurrX = e.clientX;
        this.moveTouchCurrY = e.clientY;
        this.moveTouchStartTime = this.elapsed;
        this.moveTouchMaxDist = 0;
        this.moveTouchSwiped = false;
        this.touchMoveX = 0;
        this.touchMoveY = 0;
        return;
      }
      if (this.firePointerId === null) {
        this.firePointerId = e.pointerId;
        this.fireTouchOriginX = e.clientX;
        this.fireTouchOriginY = e.clientY;
        this.fireTouchStartTime = this.elapsed;
        this.fireTouchMaxDist = 0;
        this.fireTouchSwiped = false;
        if (!this.activeMobileControls.tapOutsidePadsTriggersEmp) {
          this.setRawAimFromClient(e.clientX, e.clientY, 95);
          this.pointerFiring = true;
        }
      }
      return;
    }
    if (e.pointerType === "mouse" && this.isTouchDevice) {
      this.isTouchDevice = false;
      this.hud.setTouchMode(false);
    }
    this.setRawAimFromClient(e.clientX, e.clientY);
    if (e.button === 2) {
      this.pointerShield = true;
      this.shieldJustPressed = true;
    } else if (e.button === 0) {
      this.pointerFiring = true;
    }
  };
  onPointerUp = (e) => {
    if (e.pointerId === this.aimPointerId) {
      this.aimPointerId = null;
      this.touchAimX = 0;
      this.touchAimY = 0;
      return;
    }
    if (e.pointerId === this.movePointerId) {
      const endDist = Math.hypot(
        e.clientX - this.moveTouchOriginX,
        e.clientY - this.moveTouchOriginY
      );
      const maxDist = Math.max(this.moveTouchMaxDist, endDist);
      const duration = this.elapsed - this.moveTouchStartTime;
      const wasTap = !this.moveTouchSwiped && maxDist <= 18 && duration <= 0.35;
      this.movePointerId = null;
      this.touchMoveX = 0;
      this.touchMoveY = 0;
      this.moveTouchMaxDist = 0;
      this.moveTouchSwiped = false;
      if (wasTap && this.activeMobileControls.tapLowerLeftPadTriggersParry && this.screen === "playing") {
        this.triggerTapParry();
      }
      return;
    }
    if (e.pointerId === this.firePointerId) {
      const endDist = Math.hypot(
        e.clientX - this.fireTouchOriginX,
        e.clientY - this.fireTouchOriginY
      );
      const maxDist = Math.max(this.fireTouchMaxDist, endDist);
      const duration = this.elapsed - this.fireTouchStartTime;
      const wasTap = !this.fireTouchSwiped && maxDist <= 22 && duration <= 0.35;
      this.firePointerId = null;
      this.fireTouchMaxDist = 0;
      this.fireTouchSwiped = false;
      this.pointerFiring = false;
      if (wasTap && this.activeMobileControls.tapOutsidePadsTriggersEmp && this.screen === "playing") {
        this.triggerEmp();
      }
      return;
    }
    if (e.button === 2) {
      this.pointerShield = false;
    } else if (e.button === 0) {
      this.pointerFiring = false;
    }
  };
  onPointerCancel = (e) => {
    if (e.pointerId === this.aimPointerId) {
      this.aimPointerId = null;
      this.touchAimX = 0;
      this.touchAimY = 0;
      return;
    }
    if (e.pointerId === this.movePointerId) {
      this.movePointerId = null;
      this.touchMoveX = 0;
      this.touchMoveY = 0;
      this.moveTouchMaxDist = 0;
      this.moveTouchSwiped = false;
      return;
    }
    if (e.pointerId === this.firePointerId) {
      this.firePointerId = null;
      this.fireTouchMaxDist = 0;
      this.fireTouchSwiped = false;
      this.pointerFiring = false;
      return;
    }
    if (e.button === 2) {
      this.pointerShield = false;
    } else if (e.button === 0) {
      this.pointerFiring = false;
    }
  };
  onWindowBlur = () => {
    this.resetInputPointers();
  };
  onDeviceOrientation = (e) => {
    if (!this.tiltEnabled || this.screen !== "playing") return;
    const rawGamma = e.gamma ?? 0;
    const rawBeta = e.beta ?? 0;
    const screenAngle = typeof window !== "undefined" ? window.screen?.orientation?.angle ?? window.orientation ?? 0 : 0;
    const isLandscape = window.innerWidth > window.innerHeight || screenAngle === 90 || screenAngle === 270 || screenAngle === -90;
    const orientationKey = `${isLandscape ? "L" : "P"}:${screenAngle}`;
    if (orientationKey !== this.tiltLastOrientationKey) {
      this.tiltLastOrientationKey = orientationKey;
      this.tiltBaselinePitch = null;
    }
    let lateral = screenAngle === 180 ? -rawGamma : rawGamma;
    if (isLandscape) {
      lateral = screenAngle === 270 || screenAngle === -90 ? -rawBeta : rawBeta;
    }
    const deadX = 4;
    const normX = this.activeMobileControls.tiltLeftRightMovesPlayer && Math.abs(lateral) > deadX ? THREE22.MathUtils.clamp((lateral - Math.sign(lateral) * deadX) / 20, -1, 1) : 0;
    this.tiltMoveX = normX;
    if (!this.activeMobileControls.tiltUpDownMovesPlayer) {
      this.tiltMoveY = 0;
      return;
    }
    let pitchDeg = screenAngle === 180 ? -rawBeta : rawBeta;
    if (isLandscape) {
      pitchDeg = screenAngle === 270 || screenAngle === -90 ? rawGamma : -rawGamma;
    }
    if (this.tiltBaselinePitch === null) {
      this.tiltBaselinePitch = pitchDeg;
      this.tiltMoveY = 0;
      return;
    }
    let relPitch = pitchDeg - this.tiltBaselinePitch;
    if (relPitch > 180) relPitch -= 360;
    if (relPitch < -180) relPitch += 360;
    const deadY = this.activeMobileControls.tiltVerticalDeadzoneDeg ?? 3.5;
    const fullAngleY = Math.max(4, this.activeMobileControls.tiltVerticalFullAngleDeg ?? 15);
    if (Math.abs(relPitch) > deadY) {
      const linear = THREE22.MathUtils.clamp((Math.abs(relPitch) - deadY) / fullAngleY, 0, 1);
      const curved = Math.pow(linear, 0.85);
      this.tiltMoveY = Math.sign(relPitch) * curved;
    } else {
      this.tiltMoveY = 0;
    }
  };
  async toggleTiltDodge() {
    if (this.tiltEnabled) {
      this.tiltEnabled = false;
      this.tiltUserDisabled = true;
      this.tiltMoveX = 0;
      this.tiltMoveY = 0;
      this.tiltBaselinePitch = null;
      this.unbindTiltListener();
      this.hud.showBanner("TILT MOVE DISABLED", "cyan", 1.2);
      this.hud.sync(this.buildStateSnapshot());
      return;
    }
    const DevOrient = typeof DeviceOrientationEvent !== "undefined" ? DeviceOrientationEvent : void 0;
    if (typeof DevOrient?.requestPermission === "function") {
      try {
        const perm = await DevOrient.requestPermission();
        if (perm !== "granted") {
          this.hud.showBanner("TILT PERMISSION DENIED", "pink", 1.4);
          return;
        }
      } catch {
        this.hud.showBanner("TILT UNAVAILABLE", "pink", 1.4);
        return;
      }
    }
    this.tiltUserDisabled = false;
    this.tiltEnabled = true;
    this.tiltBaselinePitch = null;
    this.bindTiltListener();
    this.hud.showBanner("TILT MOVE ACTIVE", "cyan", 1.2);
    this.hud.sync(this.buildStateSnapshot());
  }
  toggleMute() {
    const muted = this.audio.toggleMute();
    this.hud.sync(this.buildStateSnapshot());
    return muted;
  }
  pause() {
    if (this.screen !== "playing") return;
    this.screen = "paused";
    this.resetInputPointers();
    setTouchGamepadControls(false);
    this.hud.updateTouchZones({
      visible: false,
      aimActive: false,
      aimX: 0,
      aimY: 0,
      moveActive: false,
      moveX: 0,
      moveY: 0
    });
    this.audio.setCombatIntensity(0.2, false);
    this.hud.sync(this.buildStateSnapshot());
  }
  resume() {
    if (this.screen !== "paused") return;
    this.screen = "playing";
    this.tiltBaselinePitch = null;
    this.tiltMoveY = 0;
    this.syncTouchControls();
    this.hud.sync(this.buildStateSnapshot());
  }
  syncTouchControls() {
    setTouchGamepadControls(this.screen === "playing");
  }
  startNewRun() {
    const launchedFromSplash = this.screen === "title";
    if (launchedFromSplash) {
      void this.mobileFullscreen.enter("splash-launch");
      this.autoEnableMobileTilt(true);
    }
    this.clearEntities();
    this.resetInputPointers();
    this.screen = "playing";
    this.score = 0;
    this.hull = this.maxHull;
    this.shieldEnergy = this.maxShieldEnergy;
    this.multiplier = 1;
    this.maxMultiplierReached = 1;
    this.hitStreak = 0;
    this.kills = 0;
    this.parries = 0;
    this.shotsFired = 0;
    this.playerX = 0;
    this.playerY = 0;
    this.playerVx = 0;
    this.playerVy = 0;
    this.tiltBaselinePitch = null;
    this.tiltMoveX = 0;
    this.tiltMoveY = 0;
    this.rawAimNormX = 0;
    this.rawAimNormY = 0;
    this.snapAimToGrid();
    this.camYaw = 0;
    this.camPitch = 0;
    this.fireCooldown = 0;
    this.empCooldown = 0;
    this.dashCooldown = 0;
    this.dashTimer = 0;
    this.dashInvulnTimer = 0;
    this.dashFovBoost = 0;
    this.camera.fov = this.baseFov;
    this.camera.updateProjectionMatrix();
    this.shieldActive = false;
    this.parryWindowTimer = 0;
    this.hitStopTimer = 0;
    this.bucklerFlashTimer = 0;
    this.enemyShotCounter = 0;
    if (this.parryBucklerMesh) {
      this.parryBucklerMesh.visible = false;
    }
    this.laserGridTimer = 6;
    this.lastLaserPattern = null;
    this.level = 1;
    this.bossPendingForLevel = false;
    this.bossActive = false;
    this.wave = 1;
    this.currentSector = 1;
    this.warpFovBoost = 0;
    this.activeUpgrades.clear();
    this.draftActive = false;
    this.draftTimer = 0;
    this.pendingNextWave = null;
    this.wingTrailReady = false;
    this.hud.hideUpgradeDraft();
    this.switchToLevelPool(1);
    this.trench?.setSector(1, false);
    this.beginWave(1, true);
    this.syncTouchControls();
    this.hud.sync(this.buildStateSnapshot());
  }
  startLevel(targetLevel) {
    const clamped = Math.max(1, Math.min(this.maxLevels, Math.floor(targetLevel)));
    if (this.screen !== "playing") {
      this.startNewRun();
    }
    this.clearEntities();
    this.level = clamped;
    this.bossPendingForLevel = false;
    this.bossActive = false;
    this.waveDelayTimer = 0;
    this.playerX = 0;
    this.playerY = 0;
    this.playerVx = 0;
    this.playerVy = 0;
    this.tiltBaselinePitch = null;
    this.tiltMoveX = 0;
    this.tiltMoveY = 0;
    this.switchToLevelPool(clamped);
    const firstWaveOfLevel = (clamped - 1) * this.wavesPerLevel + 1;
    this.beginWave(firstWaveOfLevel, true);
    this.hud.sync(this.buildStateSnapshot());
  }
  /**
   * Switches the active character, projectile, and environment pools to the target level's
   * dedicated pool file (pools/pool_level<N>_<device>.js), parking previous level entities at y = -10000.
   */
  switchToLevelPool(levelNum) {
    const clamped = Math.max(1, Math.min(this.maxLevels, Math.floor(levelNum)));
    const nextPool = this.levelPools[clamped];
    const cfg = this.levelConfigs[clamped];
    if (cfg?.deviceTweaks) {
      this.activeTweaks = { ...cfg.deviceTweaks };
      this.camera.fov = this.activeTweaks.fov + this.dashFovBoost;
      this.camera.updateProjectionMatrix();
      this.bloomPass.strength = Math.min(this.activeTweaks.bloomStrength, 0.34);
      this.bloomPass.radius = Math.min(this.activeTweaks.bloomRadius, 0.32);
      this.bloomPass.threshold = Math.max(this.activeTweaks.bloomThreshold, 0.9);
      this.bloomPass.enabled = this.activeTweaks.bloomStrength > 0.01;
    }
    this.mobileFullscreen?.applyLevelConfig(cfg?.mobileFullscreen);
    this.applyMobileControlsConfig(cfg?.mobileControls);
    if (nextPool && nextPool !== this.pool) {
      this.clearEntities();
      this.pool?.releaseAll();
      this.pool?.setLevelActive?.(false);
      this.pool = nextPool;
      this.pool.setSfxController?.(this.audio);
      this.pool.setLevelActive?.(true);
      if (typeof window !== "undefined") {
        window.Pool0 = this.pool;
      }
      this.trench?.setEnvironmentPool(this.pool.environment, {
        activeSegmentCount: this.activeTweaks.activeSegmentCount,
        poolPerType: this.activeTweaks.segmentPoolPerType,
        speedScale: this.activeTweaks.trenchSpeedScale
      });
      this.laserArraySystem?.setEnvironmentPool(
        this.pool.environment,
        this.activeTweaks.laserArrayPoolPerPattern
      );
    }
    this.applyLevelAtmosphere(clamped);
  }
  releaseBolt(bolt) {
    if (bolt.timingRingMesh) {
      this.pool.releaseTimingRingMesh(bolt.timingRingMesh);
      bolt.timingRingMesh = null;
    }
    if (bolt.pooledEnemy) {
      this.pool.releaseEnemy(bolt.pooledEnemy);
      bolt.pooledEnemy = null;
    } else if (bolt.poolKind !== "deflectedTorpedo") {
      this.pool.releaseBoltMesh(bolt.poolKind, bolt.mesh);
    }
    bolt.mesh = null;
    this.freeBoltRecords.push(bolt);
  }
  releaseParticle(p) {
    this.pool.releaseParticleMesh(p.mesh);
    p.mesh = null;
    this.freeParticleRecords.push(p);
  }
  clearEntities() {
    if (this.pool) {
      for (const b of this.bolts) this.releaseBolt(b);
      this.bolts.length = 0;
      for (const sb of this.superBeams) this.pool.releaseSuperBeamMesh(sb.mesh);
      this.superBeams.length = 0;
      this.pool.releaseAllEnemies();
      for (const p of this.particles) this.releaseParticle(p);
      this.particles.length = 0;
      for (const hp of this.hexParticles) this.pool.releaseHexParticleMesh(hp.mesh);
      this.hexParticles.length = 0;
      for (const w of this.empWaves) this.pool.releaseEmpWaveMesh(w.mesh);
      this.empWaves.length = 0;
    }
    if (this.laserArraySystem) {
      for (const arr of this.laserArrays) this.laserArraySystem.release(arr);
    }
    this.laserArrays.length = 0;
    this.audio.stopAllPooledSfx();
    this.trench?.setEmpWaveVisual(-100, 0, this.elapsed);
    this.trails.clear();
    this.shatter?.clear();
    for (const cl of this.combatLightPool) {
      cl.active = false;
      cl.followBolt = null;
      cl.life = 0;
      cl.light.intensity = 0;
      cl.light.position.set(0, -1e4, 0);
    }
    this.levelHologram.hide();
    this.hudDirty = true;
  }
  initCombatLightPool() {
    const count = this.deviceType === "mobile" || this.deviceType === "ar" ? 0 : 6;
    for (let i = 0; i < count; i++) {
      const light = new THREE22.PointLight(61695, 0, 26, 1.7);
      light.position.set(0, -1e4, 0);
      this.scene.add(light);
      this.combatLightPool.push({
        light,
        active: false,
        life: 0,
        maxLife: 0.35,
        baseIntensity: 0,
        followBolt: null
      });
    }
  }
  spawnCombatLight(pos, colorHex, intensity, distance, duration, followBolt = null) {
    if (this.combatLightPool.length === 0) return;
    let slot = this.combatLightPool.find((c) => !c.active);
    if (!slot) {
      slot = this.combatLightPool.reduce((a, b) => a.life < b.life ? a : b);
    }
    slot.active = true;
    slot.life = duration;
    slot.maxLife = Math.max(0.05, duration);
    slot.baseIntensity = intensity;
    slot.followBolt = followBolt;
    slot.light.color.setHex(colorHex);
    slot.light.distance = distance;
    slot.light.intensity = intensity;
    slot.light.position.copy(pos);
  }
  updateCombatLights(dt) {
    for (const cl of this.combatLightPool) {
      if (!cl.active) continue;
      cl.life -= dt;
      if (cl.followBolt) {
        if (cl.followBolt.life <= 0) {
          cl.followBolt = null;
          cl.life = Math.min(cl.life, 0.08);
        } else {
          cl.light.position.copy(cl.followBolt.pos);
        }
      }
      if (cl.life <= 0) {
        cl.active = false;
        cl.followBolt = null;
        cl.light.intensity = 0;
        cl.light.position.set(0, -1e4, 0);
        continue;
      }
      const frac = cl.life / cl.maxLife;
      cl.light.intensity = cl.baseIntensity * frac * frac;
    }
  }
  applyLevelAtmosphere(levelNum) {
    const cfg = this.levelConfigs[levelNum];
    this.trench?.setLevelTheme(levelNum, cfg?.atmosphere);
    if (this.scene.fog instanceof THREE22.FogExp2) {
      if (cfg?.atmosphere) {
        this.scene.fog.color.setHex(cfg.atmosphere.fogColor);
        this.scene.fog.density = cfg.deviceTweaks.fogDensity;
      } else if (levelNum === 1) {
        this.scene.fog.color.setHex(592930);
      } else if (levelNum === 2) {
        this.scene.fog.color.setHex(1116710);
      } else {
        this.scene.fog.color.setHex(1575196);
      }
    }
  }
  beginWave(waveNum, forceLevelIntro = false) {
    const prevLevel = this.level;
    const computedLevel = Math.min(
      this.maxLevels,
      Math.floor((waveNum - 1) / this.wavesPerLevel) + 1
    );
    const waveInLevel = (waveNum - 1) % this.wavesPerLevel + 1;
    const isNewLevel = forceLevelIntro || computedLevel !== prevLevel;
    if (computedLevel !== prevLevel) {
      this.switchToLevelPool(computedLevel);
    }
    this.level = computedLevel;
    this.wave = waveNum;
    this.waveQueue = [];
    this.bossActive = false;
    this.bossPendingForLevel = waveInLevel === this.wavesPerLevel;
    if (this.level === 1) {
      const droneCount = 3 + waveNum * 2;
      const torpedoCount = waveNum === 1 ? 2 : 2 + waveNum;
      const fighterCount = waveNum >= 3 ? waveNum - 1 : waveNum === 2 ? 1 : 0;
      const baseCount = droneCount + torpedoCount + fighterCount;
      const interceptorCount = waveNum === 1 ? 1 : Math.max(1, Math.round(baseCount * 0.18));
      for (let i = 0; i < droneCount; i++) this.waveQueue.push("sentinel");
      for (let i = 0; i < torpedoCount; i++) this.waveQueue.push("torpedo");
      for (let i = 0; i < fighterCount; i++) this.waveQueue.push("stealth");
      for (let i = 0; i < interceptorCount; i++) this.waveQueue.push("interceptor");
    } else if (this.level === 2) {
      const striderCount = 3 + waveInLevel;
      const weaverCount = 2 + waveInLevel;
      for (let i = 0; i < striderCount; i++) this.waveQueue.push("rail_striders");
      for (let i = 0; i < weaverCount; i++) this.waveQueue.push("aegis_weavers");
    } else {
      const swarmCount = 3 + waveInLevel;
      const siphonCount = 2 + waveInLevel;
      for (let i = 0; i < swarmCount; i++) this.waveQueue.push("splitter_swarms");
      for (let i = 0; i < siphonCount; i++) this.waveQueue.push("null_siphons");
    }
    for (let i = this.waveQueue.length - 1; i > 1; i--) {
      const j = 1 + Math.floor(Math.random() * i);
      const tmp = this.waveQueue[i];
      this.waveQueue[i] = this.waveQueue[j];
      this.waveQueue[j] = tmp;
    }
    if (isNewLevel) {
      this.applyLevelAtmosphere(this.level);
      this.levelHologram.show(this.level, 5);
    }
    const nextSector = (waveNum - 1) % 4 + 1;
    if (nextSector !== this.currentSector) {
      this.triggerSectorWarp(nextSector);
    } else {
      this.trench?.triggerWormholeSurge();
    }
    this.spawnTimer = isNewLevel ? 0.85 : 0.35;
    this.audio.play("wave_spawn", 0.72, 0.04, 25, 0, 1, this.trench?.getWormholeSfxOwnerId());
    this.audio.pulseWaveSync();
    this.hudDirty = true;
    this.hud.showBanner(
      `SECTOR 0${this.currentSector}: ${SECTOR_META[this.currentSector].name} // WAVE ${String(waveNum).padStart(2, "0")}`,
      isNewLevel ? "cyan" : "pink",
      2.2
    );
  }
  triggerSectorWarp(sector) {
    this.currentSector = sector;
    this.warpFovBoost = 22;
    this.cameraShake = Math.max(this.cameraShake, 0.22);
    this.trench?.setSector(sector, true);
    this.audio.play("thruster_dash", 0.85, 0.04, 25, 0, 1, this.trench?.getWarpSfxOwnerId());
    this.audio.pulseWaveSync();
    this.hud.showBanner(`PORTAL WARP -> SECTOR 0${sector}: ${SECTOR_META[sector].name}`, "cyan", 2.2);
  }
  spawnEnemy(kind) {
    const id = this.nextEntityId++;
    const spawnX = kind === "sector_boss" ? 0 : kind === "interceptor" ? (Math.random() < 0.5 ? -1 : 1) * (TRENCH_HALF_W - 2.3) : (Math.random() - 0.5) * 9.5;
    const spawnY = kind === "sector_boss" ? 0.25 : this.currentSector === 4 && Math.random() < 0.55 ? -TRENCH_HALF_H - 3.6 : (Math.random() - 0.5) * 6;
    const spawnDist = WORMHOLE_DIST - 4;
    const enemy = this.pool.acquireEnemy(kind, id, this.wave, spawnX, spawnY, spawnDist);
    this.syncEnemyCurveTransform(enemy);
    enemy.prevTrailPos.copy(enemy.mesh.position);
  }
  spawnEnemyAt(kind, dist = 18) {
    if (this.screen !== "playing" || !this.pool) return;
    if (kind === "interceptor") {
      this.spawnInterceptor(dist);
      return;
    }
    const id = this.nextEntityId++;
    const spawnX = kind === "sector_boss" ? 0 : (Math.random() - 0.5) * 4;
    const spawnY = kind === "sector_boss" ? 0.25 : (Math.random() - 0.5) * 2.4;
    const enemy = this.pool.acquireEnemy(kind, id, this.wave, spawnX, spawnY, dist);
    if (kind === "sector_boss") {
      this.bossActive = true;
    }
    this.syncEnemyCurveTransform(enemy);
    enemy.prevTrailPos.copy(enemy.mesh.position);
  }
  spawnInterceptor(dist = 20) {
    if (this.screen !== "playing" || !this.pool) return;
    const id = this.nextEntityId++;
    const side = Math.random() < 0.5 ? -1 : 1;
    const spawnX = side * (TRENCH_HALF_W - 2.4);
    const spawnY = 0.5;
    const enemy = this.pool.acquireEnemy("interceptor", id, this.wave, spawnX, spawnY, dist);
    enemy.flankSide = side;
    enemy.flankTargetDist = Math.min(20, Math.max(12, dist));
    if (dist <= Math.abs(this.engagementZ)) {
      enemy.maneuverPhase = "flank_sweep";
      enemy.fireTimer = 0.35;
    }
    this.syncEnemyCurveTransform(enemy);
    enemy.prevTrailPos.copy(enemy.mesh.position);
  }
  syncEnemyCurveTransform(enemy) {
    const f = this.trench.getViewFrameAtDist(enemy.dist, this.scratchFrame);
    enemy.mesh.position.copy(f.pos).addScaledVector(f.right, enemy.localX).addScaledVector(f.up, enemy.localY);
    this.trench.curve.frameToQuaternion(f.right, f.up, f.forward, this.scratchQuat);
    this.scratchEuler.set(0, enemy.yawRad, enemy.rollRad, "YXZ");
    this.scratchLocalQuat.setFromEuler(this.scratchEuler);
    enemy.mesh.quaternion.copy(this.scratchQuat).multiply(this.scratchLocalQuat);
  }
  isEnemyInEngagementRange(enemy) {
    return enemy.active && enemy.physicsEnabled && enemy.dist <= Math.abs(this.engagementZ);
  }
  isEnemyStunned(enemy) {
    return enemy.active && enemy.physicsEnabled && enemy.stunTimer > 0;
  }
  isEnemyHittable(enemy) {
    return this.isEnemyInEngagementRange(enemy) || this.isEnemyStunned(enemy);
  }
  spawnLaserGrid(forcedPattern, spawnDist = 138) {
    if (!this.laserArraySystem) return;
    const solidPatterns = [
      "left_open",
      "right_open",
      "center_open",
      "high_gap",
      "low_gap"
    ];
    if (this.wave >= 2) {
      solidPatterns.push("sweep");
    }
    const crackedCorePatterns = ["core_center", "core_left", "core_right"];
    const scannerPatterns = ["scanner_horizontal", "scanner_vertical"];
    let pattern = forcedPattern;
    if (!pattern) {
      const roll = Math.random();
      const pool = roll < 0.38 ? solidPatterns : roll < 0.7 ? crackedCorePatterns : scannerPatterns;
      const candidates = pool.filter((p) => p !== this.lastLaserPattern);
      const list = candidates.length > 0 ? candidates : pool;
      pattern = list[Math.floor(Math.random() * list.length)];
    }
    this.lastLaserPattern = pattern;
    const speed = 28 + this.wave * 2;
    const arr = this.laserArraySystem.acquire(pattern, spawnDist, speed);
    const f = this.trench.getViewFrameAtDist(spawnDist, this.scratchFrame);
    arr.group.position.copy(f.pos);
    this.trench.curve.frameToQuaternion(f.right, f.up, f.forward, arr.group.quaternion);
    this.laserArrays.push(arr);
  }
  triggerDash(explicitDx, explicitDy) {
    if (this.screen !== "playing" || this.dashCooldown > 0.01) return false;
    let dx = explicitDx ?? 0;
    let dy = explicitDy ?? 0;
    if (Math.hypot(dx, dy) < 0.05) {
      if (this.keys.has("KeyA") || this.keys.has("ArrowLeft")) dx -= 1;
      if (this.keys.has("KeyD") || this.keys.has("ArrowRight")) dx += 1;
      if (this.keys.has("KeyW") || this.keys.has("ArrowUp")) dy += 1;
      if (this.keys.has("KeyS") || this.keys.has("ArrowDown")) dy -= 1;
      dx += this.touchMoveX + (this.tiltEnabled ? this.tiltMoveX : 0);
      dy += this.touchMoveY + (this.tiltEnabled ? this.tiltMoveY : 0);
    }
    if (Math.hypot(dx, dy) < 0.1) {
      let nearestArr = null;
      let nearestDist = 72;
      for (const arr of this.laserArrays) {
        if (!arr.resolved && arr.dist > 0 && arr.dist < nearestDist) {
          nearestDist = arr.dist;
          nearestArr = arr;
        }
      }
      if (nearestArr) {
        dx = nearestArr.safeCenterX - this.playerX;
        dy = nearestArr.safeCenterY - this.playerY;
      } else if (Math.hypot(this.playerVx, this.playerVy) > 1.2) {
        dx = this.playerVx;
        dy = this.playerVy;
      } else {
        dx = this.aimNormX >= 0 ? 1 : -1;
        dy = 0;
      }
    }
    const len = Math.hypot(dx, dy) || 1;
    this.dashDirX = dx / len;
    this.dashDirY = dy / len;
    this.dashTimer = this.dashDuration;
    this.dashInvulnTimer = this.dashDuration + 0.08;
    this.dashCooldown = this.dashMaxCooldown;
    this.dashFovBoost = 7.5;
    this.cameraShake = Math.max(this.cameraShake, 0.12);
    this.audio.play("thruster_dash", 0.72, 0.05);
    this.hud.triggerDashFlash();
    this.triggerHaptic(16);
    return true;
  }
  triggerEmp() {
    if (this.screen !== "playing" || this.empCooldown > 0.01) return;
    this.empCooldown = this.empMaxCooldown;
    this.hudDirty = true;
    this.cameraShake = Math.max(this.cameraShake, 0.28);
    this.hud.triggerEmpFlash();
    this.triggerHaptic([35, 25, 20]);
    this.hud.showBanner("EMP SHOCKWAVE DISCHARGED", "cyan", 1.45);
    const mesh = this.pool.acquireEmpWaveMesh();
    const empSfxOwner = mesh.userData?.poolState?.sfxOwnerId;
    this.audio.play("emp_shockwave", 0.9, 0.03, 25, 0, 1, empSfxOwner);
    const f = this.trench.getViewFrameAtDist(1.5, this.scratchFrame);
    mesh.position.copy(f.pos);
    this.trench.curve.frameToQuaternion(f.right, f.up, f.forward, mesh.quaternion);
    mesh.scale.set(2.2, 1.8, 2);
    const maxLife = 1.48;
    const wave = {
      mesh,
      dist: 1.5,
      prevDist: 0,
      life: maxLife,
      maxLife,
      hitEnemyIds: /* @__PURE__ */ new Set()
    };
    this.empWaves.push(wave);
    this.trench?.setEmpWaveVisual(wave.dist, 1, this.elapsed);
    this.applyEmpWavefrontHits(wave, 6.5);
  }
  applyEmpWavefrontHits(wave, reachDist) {
    for (let i = this.bolts.length - 1; i >= 0; i--) {
      const b = this.bolts[i];
      if (b.fromPlayer) continue;
      const bDist = Math.max(0, -b.pos.z);
      if (bDist <= reachDist && b.pos.z < 2) {
        this.spawnEmpShatter(b.pos, 9);
        this.releaseBolt(b);
        this.bolts.splice(i, 1);
      }
    }
    const maxStunRange = 96;
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const enemy = this.enemies[i];
      if (!enemy.active || !enemy.physicsEnabled) continue;
      if (wave.hitEnemyIds.has(enemy.id)) continue;
      if (enemy.dist <= reachDist && enemy.dist >= -1 && enemy.dist <= maxStunRange) {
        wave.hitEnemyIds.add(enemy.id);
        if (enemy.kind === "torpedo") {
          this.spawnEmpShatter(enemy.mesh.position, 14);
          this.registerHit(enemy.mesh.position, 150, false, "EMP SHATTER");
          this.audio.play("explosion", 0.55, 0.1, 40);
          this.pool.releaseEnemy(enemy);
          this.kills++;
        } else {
          enemy.stunTimer = 4.2;
          enemy.cloaked = false;
          setEnemyOpacity(enemy, 1);
          enemy.stunRing.visible = true;
          this.spawnEmpShatter(enemy.mesh.position, 10);
          if (this.activeUpgrades.has("emp_chain")) {
            enemy.hp -= 2;
            const chained = this.enemies.find(
              (o) => o.active && o.id !== enemy.id && o.mesh.position.distanceTo(enemy.mesh.position) < 18
            );
            if (chained) {
              this.trails.emitSegment({
                from: enemy.mesh.position,
                to: chained.mesh.position,
                spacing: 0.55,
                coreColor: this.parryCoreColor,
                tailColor: this.parryTailColor,
                life: 0.35,
                size: 0.9,
                spread: 0.14,
                drift: 0.9,
                exhaustSpeed: 1.5,
                sparksPerSample: 1,
                intensity: 2.2
              });
              chained.hp -= 1.5;
              chained.stunTimer = Math.max(chained.stunTimer, 3);
              chained.stunRing.visible = true;
            }
            if (enemy.hp <= 0) {
              this.registerHit(enemy.mesh.position, this.pool.getEnemyBasePoints(enemy.kind), true, "EMP CHAIN!");
              this.pool.releaseEnemy(enemy);
              this.kills++;
            }
          }
        }
      }
    }
  }
  spawnEmpShatter(pos, count) {
    const colors = [62975, 8978431, 16777215, 2550015];
    const scaledCount = Math.max(3, Math.round(count * this.activeTweaks.particleScale));
    for (let i = 0; i < scaledCount; i++) {
      const mesh = this.pool.acquireParticleMesh(colors[i % colors.length]);
      mesh.position.copy(pos);
      const speed = 10 + Math.random() * 18;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const maxLife = 0.28 + Math.random() * 0.28;
      const rec = this.acquireParticleRecord(mesh, maxLife);
      rec.vel.set(
        Math.sin(phi) * Math.cos(theta) * speed,
        Math.cos(phi) * speed,
        Math.sin(phi) * Math.sin(theta) * speed
      );
      this.particles.push(rec);
    }
  }
  firePlayerLaser() {
    this.shotsFired++;
    const twinLinked = this.multiplier >= 4;
    const speedScale = 1 + Math.min(0.55, (this.multiplier - 1) * 0.075);
    this.fireCooldown = 0.095 / speedScale;
    this.recoilOffset = 0.14;
    this.camRecoilBump = Math.min(0.085, this.camRecoilBump + 0.032);
    this.muzzleFlashTimer = 0.045;
    const { muzzles, firedSide } = this.railguns.triggerFire(twinLinked, this.camera);
    const pitchBoost = 1 + Math.min(0.26, (this.multiplier - 1) * 0.036);
    this.audio.play("laser_fire", 0.48, 0.05, 48, firedSide * 0.25, pitchBoost);
    this.scratchAimNdc.set(this.aimNormX, this.aimNormY);
    this.raycaster.setFromCamera(this.scratchAimNdc, this.camera);
    const ray = this.raycaster.ray;
    let maxStunnedRange = 0;
    for (let i = 0; i < this.enemies.length; i++) {
      const enemy = this.enemies[i];
      if (!this.isEnemyStunned(enemy)) continue;
      const d = Math.max(enemy.dist, enemy.mesh.position.distanceTo(ray.origin));
      if (d > maxStunnedRange) {
        maxStunnedRange = d;
      }
    }
    const defaultRayDist = Math.max(Math.abs(this.engagementZ) + 4, maxStunnedRange);
    this.scratchTargetPoint.copy(ray.origin).addScaledVector(ray.direction, defaultRayDist);
    let bestDist = Infinity;
    let snappedStunnedEnemyId = null;
    for (let i = 0; i < this.enemies.length; i++) {
      const enemy = this.enemies[i];
      if (!this.isEnemyHittable(enemy)) continue;
      const stunned = this.isEnemyStunned(enemy);
      const maxProj = stunned ? WORMHOLE_DIST + 20 : Math.abs(this.engagementZ) + 8;
      this.scratchToEnemy.subVectors(enemy.mesh.position, ray.origin);
      const proj = this.scratchToEnemy.dot(ray.direction);
      if (proj < 2 || proj > maxProj) continue;
      this.scratchClosestOnRay.copy(ray.origin).addScaledVector(ray.direction, proj);
      const perp = this.scratchClosestOnRay.distanceTo(enemy.mesh.position);
      const snapRadius = stunned && proj > Math.abs(this.engagementZ) ? enemy.radius * 1.75 : enemy.radius * 1.35;
      if (perp <= snapRadius && proj < bestDist) {
        bestDist = proj;
        this.scratchTargetPoint.copy(enemy.mesh.position);
        snappedStunnedEnemyId = stunned && proj > Math.abs(this.engagementZ) ? enemy.id : null;
      }
    }
    let hasUnbreachedCore = false;
    for (let i = 0; i < this.laserArrays.length; i++) {
      const arr = this.laserArrays[i];
      if (arr.gateType !== "cracked_core" || arr.breached || arr.dist <= 1 || arr.dist > 82) {
        continue;
      }
      hasUnbreachedCore = true;
      arr.group.updateMatrixWorld();
      this.scratchWorldCenter.set(arr.coreCenterX, arr.coreCenterY, 0.12);
      arr.group.localToWorld(this.scratchWorldCenter);
      this.scratchToEnemy.subVectors(this.scratchWorldCenter, ray.origin);
      const proj = this.scratchToEnemy.dot(ray.direction);
      if (proj < 2 || proj > 84) continue;
      this.scratchClosestOnRay.copy(ray.origin).addScaledVector(ray.direction, proj);
      const perp = this.scratchClosestOnRay.distanceTo(this.scratchWorldCenter);
      if (perp <= arr.coreHalfW * 1.25 && proj < bestDist) {
        bestDist = proj;
        this.scratchTargetPoint.copy(this.scratchWorldCenter);
        snappedStunnedEnemyId = null;
      }
    }
    const boltSpeed = 186;
    const baseLife = hasUnbreachedCore ? 0.52 : 0.35;
    const stunnedLife = maxStunnedRange > 0 ? (maxStunnedRange + 24) / boltSpeed : 0;
    const boltLife = Math.max(baseLife, stunnedLife);
    const hasPrismSplit = this.activeUpgrades.has("prism_split");
    const sparkCount = this.useDirectMobileRender ? 1 : 2;
    for (let mIdx = 0; mIdx < muzzles.length; mIdx++) {
      const muzzleWorld = muzzles[mIdx];
      this.scratchBaseDir.subVectors(this.scratchTargetPoint, muzzleWorld).normalize();
      for (let s = 0; s < sparkCount; s++) {
        const sp = this.pool.acquireParticleMesh(s === 0 ? 16777215 : 61695);
        sp.position.copy(muzzleWorld);
        sp.scale.setScalar(0.55);
        const rec = this.acquireParticleRecord(sp, 0.11 + Math.random() * 0.05);
        const spd = 14 + Math.random() * 12;
        rec.vel.set(
          this.scratchBaseDir.x * spd + (Math.random() - 0.5) * 7,
          this.scratchBaseDir.y * spd + (Math.random() - 0.5) * 7,
          this.scratchBaseDir.z * spd + (Math.random() - 0.5) * 4
        );
        this.particles.push(rec);
      }
      const spreadCount = hasPrismSplit ? 3 : 1;
      for (let k = 0; k < spreadCount; k++) {
        const yawOff = hasPrismSplit ? (k - 1) * 0.075 : 0;
        this.scratchFireDir.copy(this.scratchBaseDir);
        if (yawOff !== 0) {
          this.scratchFireDir.applyAxisAngle(this.scratchUpAxis, yawOff).normalize();
        }
        const boltMesh = this.pool.acquireBoltMesh("playerBolt");
        boltMesh.position.copy(muzzleWorld);
        this.scratchLookTarget.copy(muzzleWorld).add(this.scratchFireDir);
        boltMesh.lookAt(this.scratchLookTarget);
        const boltObj = this.acquireBoltRecord(boltMesh, "playerBolt");
        boltObj.pos.copy(muzzleWorld);
        boltObj.vel.copy(this.scratchFireDir).multiplyScalar(boltSpeed);
        boltObj.fromPlayer = true;
        boltObj.reflected = false;
        boltObj.damage = 1;
        boltObj.radius = 0.55;
        boltObj.life = boltLife;
        boltObj.targetEnemyId = yawOff === 0 ? snappedStunnedEnemyId : null;
        this.bolts.push(boltObj);
        if (yawOff === 0 && this.combatLightPool.length > 0 && (this.shotsFired % 2 === 0 || twinLinked)) {
          this.spawnCombatLight(muzzleWorld, 61695, twinLinked ? 20 : 14, 22, boltLife, boltObj);
        }
      }
      if (this.activeUpgrades.has("seeker_micro") && this.shotsFired % 3 === 0) {
        const seekerTgt = this.findNearestEnemyInView();
        if (seekerTgt) {
          this.scratchFireDir.subVectors(seekerTgt.mesh.position, muzzleWorld).normalize();
          const sMesh = this.pool.acquireBoltMesh("parryBolt");
          sMesh.position.copy(muzzleWorld);
          sMesh.scale.setScalar(0.68);
          const sBolt = this.acquireBoltRecord(sMesh, "parryBolt");
          sBolt.pos.copy(muzzleWorld);
          sBolt.vel.copy(this.scratchFireDir).multiplyScalar(135);
          sBolt.fromPlayer = true;
          sBolt.reflected = true;
          sBolt.damage = 2;
          sBolt.radius = 0.65;
          sBolt.life = 1.4;
          sBolt.targetEnemyId = seekerTgt.id;
          this.bolts.push(sBolt);
        }
      }
    }
  }
  fireEnemyLaser(enemy) {
    if (!enemy.active || enemy.inPool || !enemy.movementEnabled) return;
    this.scratchOffsetVec.set(0, 0, 0.9).applyQuaternion(enemy.mesh.quaternion);
    this.scratchStartPos.copy(enemy.mesh.position).add(this.scratchOffsetVec);
    this.scratchPlayerTarget.set(
      this.playerX + (Math.random() - 0.5) * 0.9,
      this.playerY + (Math.random() - 0.5) * 0.65,
      0
    );
    const initialDist = Math.max(8, this.scratchStartPos.distanceTo(this.scratchPlayerTarget));
    this.scratchFireDir.subVectors(this.scratchPlayerTarget, this.scratchStartPos).normalize();
    this.enemyShotCounter++;
    const mod = this.enemyShotCounter % 3;
    const parryable = mod !== 0;
    const attackKind = parryable ? mod === 1 ? "plasma_orb" : "laser_ring" : void 0;
    const poolKind = attackKind === "laser_ring" ? "enemyRing" : "enemyBolt";
    const mesh = this.pool.acquireBoltMesh(poolKind);
    mesh.position.copy(this.scratchStartPos);
    if (attackKind === "plasma_orb") {
      mesh.scale.setScalar(1.42);
    } else if (attackKind === "laser_ring") {
      this.scratchLookTarget.copy(this.scratchStartPos).add(this.scratchFireDir);
      mesh.lookAt(this.scratchLookTarget);
    }
    const timingRingMesh = parryable ? this.pool.acquireTimingRingMesh() : null;
    if (timingRingMesh) {
      timingRingMesh.position.copy(this.scratchStartPos);
      timingRingMesh.quaternion.copy(this.camera.quaternion);
    }
    const baseSpeed = enemy.kind === "stealth" ? 24 : 20 + Math.min(6, this.wave * 1);
    const speed = parryable ? baseSpeed * 0.88 : baseSpeed;
    const boltObj = this.acquireBoltRecord(mesh, poolKind);
    boltObj.pos.copy(this.scratchStartPos);
    boltObj.vel.copy(this.scratchFireDir).multiplyScalar(speed);
    boltObj.fromPlayer = false;
    boltObj.parryable = parryable;
    boltObj.attackKind = attackKind;
    boltObj.sourceEnemyId = enemy.id;
    boltObj.initialDist = initialDist;
    boltObj.timingRingMesh = timingRingMesh;
    boltObj.damage = parryable ? 18 : 14;
    boltObj.radius = attackKind === "laser_ring" ? 0.92 : 0.78;
    boltObj.life = 4.5;
    this.bolts.push(boltObj);
    if (enemy.sfxEnabled !== false) {
      const panX = THREE22.MathUtils.clamp((enemy.mesh.position.x - this.playerX) / TRENCH_HALF_W, -1, 1);
      this.audio.play("enemy_fire", 0.42, 0.08, 90, panX, 1, enemy.sfxOwnerId);
    }
  }
  fireInterceptorBurstRound(enemy, muzzleWorld, targetWorld, parryable) {
    if (!enemy.active || enemy.inPool || !enemy.movementEnabled) return;
    const initialDist = Math.max(8, muzzleWorld.distanceTo(targetWorld));
    this.scratchFireDir.subVectors(targetWorld, muzzleWorld).normalize();
    const mesh = this.pool.acquireBoltMesh("enemyBolt");
    mesh.position.copy(muzzleWorld);
    mesh.scale.setScalar(parryable ? 1.38 : 1.08);
    const timingRingMesh = parryable ? this.pool.acquireTimingRingMesh() : null;
    if (timingRingMesh) {
      timingRingMesh.position.copy(muzzleWorld);
      timingRingMesh.quaternion.copy(this.camera.quaternion);
    }
    const baseSpeed = 26 + Math.min(6, this.wave * 1.1);
    const speed = parryable ? baseSpeed * 0.9 : baseSpeed;
    const boltObj = this.acquireBoltRecord(mesh, "enemyBolt");
    boltObj.pos.copy(muzzleWorld);
    boltObj.vel.copy(this.scratchFireDir).multiplyScalar(speed);
    boltObj.fromPlayer = false;
    boltObj.parryable = parryable;
    boltObj.attackKind = parryable ? "plasma_orb" : void 0;
    boltObj.sourceEnemyId = enemy.id;
    boltObj.initialDist = initialDist;
    boltObj.timingRingMesh = timingRingMesh;
    boltObj.damage = parryable ? 16 : 12;
    boltObj.radius = parryable ? 0.78 : 0.65;
    boltObj.life = 4.2;
    this.bolts.push(boltObj);
    if (enemy.sfxEnabled !== false) {
      const panX = THREE22.MathUtils.clamp((enemy.mesh.position.x - this.playerX) / TRENCH_HALF_W, -1, 1);
      this.audio.play("enemy_fire", 0.46, 0.12, 45, panX, 1, enemy.sfxOwnerId);
    }
  }
  spawnParryableAttack(kind = "plasma_orb", dist = 16) {
    if (this.screen !== "playing" || !this.pool) return;
    let attacker = this.findNearestEnemyInView();
    if (!attacker) {
      const spawned = this.pool.acquireEnemy(
        "sentinel",
        this.nextEntityId++,
        this.wave,
        this.playerX,
        this.playerY + 0.4,
        Math.min(22, Math.max(14, dist + 4))
      );
      this.syncEnemyCurveTransform(spawned);
      spawned.prevTrailPos.copy(spawned.mesh.position);
      attacker = spawned;
    }
    this.scratchStartPos.set(this.playerX, this.playerY + 0.2, -Math.max(4, dist));
    this.scratchPlayerTarget.set(this.playerX, this.playerY, 0);
    const initialDist = Math.max(8, this.scratchStartPos.distanceTo(this.scratchPlayerTarget));
    this.scratchFireDir.subVectors(this.scratchPlayerTarget, this.scratchStartPos).normalize();
    const poolKind = kind === "laser_ring" ? "enemyRing" : "enemyBolt";
    const mesh = this.pool.acquireBoltMesh(poolKind);
    mesh.position.copy(this.scratchStartPos);
    if (kind === "plasma_orb") {
      mesh.scale.setScalar(1.42);
    } else {
      this.scratchLookTarget.copy(this.scratchStartPos).add(this.scratchFireDir);
      mesh.lookAt(this.scratchLookTarget);
    }
    const timingRingMesh = this.pool.acquireTimingRingMesh();
    timingRingMesh.position.copy(this.scratchStartPos);
    timingRingMesh.quaternion.copy(this.camera.quaternion);
    const boltObj = this.acquireBoltRecord(mesh, poolKind);
    boltObj.pos.copy(this.scratchStartPos);
    boltObj.vel.copy(this.scratchFireDir).multiplyScalar(18);
    boltObj.fromPlayer = false;
    boltObj.parryable = true;
    boltObj.attackKind = kind;
    boltObj.sourceEnemyId = attacker.id;
    boltObj.initialDist = initialDist;
    boltObj.inParryWindow = dist <= 10.5;
    boltObj.timingRingMesh = timingRingMesh;
    boltObj.damage = 18;
    boltObj.radius = kind === "laser_ring" ? 0.92 : 0.78;
    boltObj.life = 4.5;
    this.bolts.push(boltObj);
  }
  pollGamepad(dt) {
    const res = { moveX: 0, moveY: 0, fire: false, shield: false, emp: false, dash: false };
    const pads = navigator.getGamepads?.();
    if (!pads) return res;
    for (const pad of pads) {
      if (!pad) continue;
      if (Math.abs(pad.axes[0] || 0) > 0.14) res.moveX = pad.axes[0];
      if (Math.abs(pad.axes[1] || 0) > 0.14) res.moveY = -pad.axes[1];
      const rx = Math.abs(pad.axes[2] || 0) > 0.14 ? pad.axes[2] : 0;
      const ry = Math.abs(pad.axes[3] || 0) > 0.14 ? pad.axes[3] : 0;
      if (rx !== 0 || ry !== 0) {
        const gpMag = Math.min(1, Math.hypot(rx, ry));
        const gpCurve = (0.45 + 0.55 * gpMag) * this.aimSensitivity;
        this.setRawAimNorm(
          this.rawAimNormX + rx * gpCurve * 1.85 * dt,
          this.rawAimNormY - ry * gpCurve * 1.85 * dt
        );
      }
      if (pad.buttons[7]?.pressed || (pad.buttons[7]?.value ?? 0) > 0.25 || pad.buttons[0]?.pressed) res.fire = true;
      if (pad.buttons[6]?.pressed || (pad.buttons[6]?.value ?? 0) > 0.25 || pad.buttons[1]?.pressed) res.shield = true;
      if (pad.buttons[2]?.pressed || pad.buttons[4]?.pressed || pad.buttons[5]?.pressed) res.emp = true;
      if (pad.buttons[3]?.pressed || pad.buttons[10]?.pressed) res.dash = true;
      if (this.draftActive) {
        if (pad.buttons[14]?.pressed) this.selectUpgradeCard(0);
        else if (pad.buttons[12]?.pressed || pad.buttons[0]?.pressed) this.selectUpgradeCard(1);
        else if (pad.buttons[15]?.pressed) this.selectUpgradeCard(2);
      }
      break;
    }
    return res;
  }
  step(dt) {
    this.elapsed += dt;
    this.hud.tickTimers(dt);
    if (this.screen === "title") {
      const curveBank2 = THREE22.MathUtils.clamp(-(this.trench?.getCurrentCurvature() ?? 0) * 18, -0.09, 0.09);
      this.camera.position.set(
        Math.sin(this.elapsed * 0.5) * 1.1,
        Math.cos(this.elapsed * 0.4) * 0.55,
        0
      );
      this.camera.rotation.set(
        Math.sin(this.elapsed * 0.35) * 0.035,
        Math.cos(this.elapsed * 0.25) * 0.055,
        curveBank2 + Math.sin(this.elapsed * 0.5) * -0.02,
        "YXZ"
      );
      this.updateCameraFrustum();
      this.trench?.update(dt, this.elapsed, 0.45, 0, this.cameraFrustum);
      this.glitchPass.uniforms.uTime.value = this.elapsed;
      this.glitchPass.uniforms.uIntensity.value = 0;
      this.audio.setCombatIntensity(0.25, false);
      return;
    }
    if (this.screen !== "playing") {
      this.glitchPass.uniforms.uTime.value = this.elapsed;
      this.glitchPass.uniforms.uIntensity.value = 0;
      return;
    }
    const rawDt = dt;
    if (this.draftActive) {
      this.draftTimer -= rawDt;
      this.hud.updateUpgradeDraftTimer(this.draftTimer / this.draftMaxDuration);
      if (this.draftTimer <= 0) {
        this.selectUpgradeCard(0);
      }
      dt = rawDt * 0.24;
    }
    if (this.activeUpgrades.has("aegis_repair") && !this.draftActive) {
      this.hull = Math.min(this.maxHull, this.hull + rawDt * 2.8);
      this.shieldEnergy = Math.min(this.maxShieldEnergy, this.shieldEnergy + rawDt * 12);
    }
    const gp = this.pollGamepad(dt);
    if (gp.emp) this.triggerEmp();
    if (gp.dash) this.triggerDash();
    this.updateLowerLeftMoveStick();
    let ix = gp.moveX + this.touchMoveX + (this.tiltEnabled ? this.tiltMoveX : 0);
    let iy = gp.moveY + this.touchMoveY + (this.tiltEnabled ? this.tiltMoveY : 0);
    if (this.keys.has("KeyA") || this.keys.has("ArrowLeft")) ix -= 1;
    if (this.keys.has("KeyD") || this.keys.has("ArrowRight")) ix += 1;
    if (this.keys.has("KeyW") || this.keys.has("ArrowUp")) iy += 1;
    if (this.keys.has("KeyS") || this.keys.has("ArrowDown")) iy -= 1;
    const mobileVerticalTiltActive = this.deviceType === "mobile" && this.tiltEnabled && this.activeMobileControls.tiltUpDownMovesPlayer;
    if (mobileVerticalTiltActive) {
      ix = THREE22.MathUtils.clamp(ix, -1, 1);
      iy = THREE22.MathUtils.clamp(iy, -1, 1);
    } else {
      const mag = Math.hypot(ix, iy);
      if (mag > 1) {
        ix /= mag;
        iy /= mag;
      }
    }
    this.dashCooldown = Math.max(0, this.dashCooldown - dt);
    this.dashInvulnTimer = Math.max(0, this.dashInvulnTimer - dt);
    if (this.dashTimer > 0) {
      this.dashTimer = Math.max(0, this.dashTimer - dt);
      const dashSpeed = 27.5;
      this.playerVx = this.dashDirX * dashSpeed;
      this.playerVy = this.dashDirY * dashSpeed;
    } else {
      const accel = 62;
      const damping = Math.exp(-8.5 * dt);
      this.playerVx = (this.playerVx + ix * accel * dt) * damping;
      if (mobileVerticalTiltActive) {
        const vMaxY = this.activeMobileControls.tiltVerticalMaxSpeed ?? 16;
        const responseRateY = this.activeMobileControls.tiltVerticalResponseRate ?? 12;
        const targetVy = iy * vMaxY;
        this.playerVy += (targetVy - this.playerVy) * (1 - Math.exp(-responseRateY * dt));
      } else {
        this.playerVy = (this.playerVy + iy * accel * dt) * damping;
      }
    }
    if (this.warpFovBoost > 0.05) {
      this.warpFovBoost *= Math.exp(-1.9 * dt);
    } else {
      this.warpFovBoost = 0;
    }
    if (this.dashFovBoost > 0.02) {
      this.dashFovBoost *= Math.exp(-9.5 * dt);
    } else {
      this.dashFovBoost = 0;
    }
    const targetFov = this.baseFov + this.dashFovBoost + this.warpFovBoost;
    if (Math.abs(this.camera.fov - targetFov) > 0.02) {
      this.camera.fov = targetFov;
      this.camera.updateProjectionMatrix();
    }
    this.playerX = Math.max(-TRENCH_HALF_W + 1.8, Math.min(TRENCH_HALF_W - 1.8, this.playerX + this.playerVx * dt));
    this.playerY = Math.max(-TRENCH_HALF_H + 1.4, Math.min(TRENCH_HALF_H - 1.4, this.playerY + this.playerVy * dt));
    if (this.touchAimX !== 0 || this.touchAimY !== 0) {
      const aimMag = Math.min(1, Math.hypot(this.touchAimX, this.touchAimY));
      const aimCurve = 0.45 + 0.55 * aimMag;
      const m = this.gridMetrics;
      const cellsPerSecX = Math.max(28, m.maxCol * 4);
      const cellsPerSecY = Math.max(28, m.maxRow * 4);
      this.moveAimByCells(
        this.touchAimX * aimCurve * cellsPerSecX * dt,
        -this.touchAimY * aimCurve * cellsPerSecY * dt
      );
    }
    this.snapAimToGrid();
    this.applyMagneticAimAssist();
    const retDist = 4;
    const halfH = Math.tan(THREE22.MathUtils.degToRad(this.camera.fov * 0.5)) * retDist;
    const halfW = halfH * this.camera.aspect;
    this.reticle3DGroup.visible = this.screen === "playing";
    this.reticle3DGroup.position.set(this.aimNormX * halfW, this.aimNormY * halfH, -retDist);
    this.reticle3DRing.rotation.z = this.elapsed * (this.lockedTargetId !== null ? 4.2 : 1.4);
    const retScale = this.lockedTargetId !== null ? 0.88 : 1;
    this.reticle3DGroup.scale.setScalar(retScale);
    if (this.reticle3DHitTimer > 0) {
      this.reticle3DHitTimer -= dt;
      this.reticle3DHitGroup.visible = this.reticle3DHitTimer > 0;
    }
    const targetYaw = -this.aimNormX * 0.36;
    const targetPitch = this.aimNormY * 0.26;
    const aimLerp = 1 - Math.exp(-36 * dt);
    this.camYaw += (targetYaw - this.camYaw) * aimLerp;
    this.camPitch += (targetPitch - this.camPitch) * aimLerp;
    this.cameraShake = Math.max(0, this.cameraShake - dt * 1.45);
    this.camRecoilBump *= Math.exp(-24 * dt);
    const shakeX = (Math.random() - 0.5) * this.cameraShake * 0.4 + this.shakeDirX * this.cameraShake * 0.35;
    const shakeY = (Math.random() - 0.5) * this.cameraShake * 0.4 + this.shakeDirY * this.cameraShake * 0.35;
    this.shakeDirX *= Math.exp(-10 * dt);
    this.shakeDirY *= Math.exp(-10 * dt);
    this.camera.position.set(
      this.playerX + shakeX,
      this.playerY + Math.sin(this.elapsed * 2.1) * 0.08 + shakeY,
      this.camRecoilBump * 0.9
    );
    const curveBank = THREE22.MathUtils.clamp(-(this.trench?.getCurrentCurvature() ?? 0) * 14, -0.075, 0.075);
    const dashRoll = this.dashTimer > 0 ? -this.dashDirX * 0.16 : 0;
    const bankRoll = -this.playerVx * 0.022 + curveBank + dashRoll;
    this.camera.rotation.set(this.camPitch + this.camRecoilBump * 0.18, this.camYaw, bankRoll, "YXZ");
    this.updateCameraFrustum();
    if (this.tapParryHoldTimer > 0) {
      this.tapParryHoldTimer = Math.max(0, this.tapParryHoldTimer - dt);
    }
    const wantsShield = this.pointerShield || this.touchShieldHeld || this.tapParryHoldTimer > 0 || this.keys.has("Space") || gp.shield;
    if (this.shieldJustPressed) {
      this.shieldJustPressed = false;
      this.parryWindowTimer = 0.28;
      if (this.shieldEnergy >= 5) {
        if (!this.shieldActive) {
          this.shieldActive = true;
          this.audio.play("shield_deploy", 0.62);
        }
      }
      this.tryTimedParry();
    }
    if (wantsShield && (this.shieldActive ? this.shieldEnergy > 1 : this.shieldEnergy >= 10)) {
      if (!this.shieldActive) {
        this.shieldActive = true;
        this.parryWindowTimer = 0.28;
        this.audio.play("shield_deploy", 0.62);
        this.tryTimedParry();
      }
      this.shieldEnergy = Math.max(0, this.shieldEnergy - dt * 20);
      if (this.shieldEnergy <= 0.5) {
        this.shieldActive = false;
      }
    } else if (!wantsShield) {
      this.shieldActive = false;
      this.shieldEnergy = Math.min(this.maxShieldEnergy, this.shieldEnergy + dt * 28);
    }
    this.parryWindowTimer = Math.max(0, this.parryWindowTimer - dt);
    this.fireCooldown = Math.max(0, this.fireCooldown - dt);
    const aimPadFiring = this.aimPointerId !== null;
    const smartAutoFire = this.isTouchDevice && this.lockedTargetId !== null;
    const wantsFire = this.pointerFiring || aimPadFiring || smartAutoFire || this.keys.has("KeyF") || gp.fire;
    if (this.hitStopTimer > 0) {
      this.hitStopTimer = Math.max(0, this.hitStopTimer - dt);
      this.updateViewModels(dt, wantsFire);
      this.updateSuperBeams(dt * 0.22);
      this.glitchShaderTimer = Math.max(0, this.glitchShaderTimer - dt);
      this.glitchPass.uniforms.uTime.value = this.elapsed;
      this.glitchPass.uniforms.uIntensity.value = this.glitchShaderTimer > 0 ? this.glitchShaderTimer / 0.45 * 0.95 : 0;
      this.hud.updateReticleAndGrid(
        this.gridMetrics,
        this.gridCol,
        this.gridRow,
        this.snappedPxX,
        this.snappedPxY,
        wantsFire,
        this.shieldActive || this.bucklerFlashTimer > 0
      );
      this.hud.sync(this.buildStateSnapshot());
      return;
    }
    if (wantsFire && this.fireCooldown <= 0) {
      this.firePlayerLaser();
    }
    this.empCooldown = Math.max(0, this.empCooldown - dt);
    this.updateViewModels(dt, wantsFire);
    this.levelHologram.update(dt, this.elapsed);
    const intensity = Math.min(1, 0.22 + this.wave * 0.1 + (this.multiplier - 1) * 0.085);
    const lowHull = this.hull / Math.max(1, this.maxHull) < 0.25;
    this.audio.setCombatIntensity(intensity, true, this.bossActive, lowHull);
    this.beatPulse = this.audio.sampleBeatEnergy(
      this.wave,
      this.enemies.length,
      this.multiplier,
      this.elapsed
    );
    this.trench?.update(dt, this.elapsed, intensity, this.beatPulse, this.cameraFrustum);
    this.updateWaveDirector(dt);
    this.updateEnemies(dt);
    this.updateBolts(dt);
    this.updateSuperBeams(dt);
    this.updateLaserGrids(dt);
    this.updateEmpWaves(dt);
    this.updateParticles(dt);
    this.shatter?.update(dt, this.trails, this.currentSector !== 4);
    this.updateCombatLights(dt);
    this.updateOverclockHullTrails();
    this.trails.update(dt);
    this.glitchShaderTimer = Math.max(0, this.glitchShaderTimer - dt);
    this.glitchPass.uniforms.uTime.value = this.elapsed;
    this.glitchPass.uniforms.uIntensity.value = this.glitchShaderTimer > 0 ? this.glitchShaderTimer / 0.45 * 0.95 : 0;
    this.hud.updateReticleAndGrid(
      this.gridMetrics,
      this.gridCol,
      this.gridRow,
      this.snappedPxX,
      this.snappedPxY,
      wantsFire,
      this.shieldActive || this.bucklerFlashTimer > 0
    );
    this.hud.updateTouchZones({
      visible: this.isTouchDevice || this.aimPointerId !== null || this.movePointerId !== null,
      aimActive: this.aimPointerId !== null,
      aimFiring: aimPadFiring,
      aimX: this.aimTouchCurrX,
      aimY: this.aimTouchCurrY,
      moveActive: this.movePointerId !== null,
      moveX: this.moveTouchCurrX,
      moveY: this.moveTouchCurrY
    });
    this.hudSyncAccum += dt;
    const hudInterval = this.useDirectMobileRender ? 0.065 : 0.04;
    if (this.hudDirty || this.hudSyncAccum >= hudInterval) {
      this.hudSyncAccum = 0;
      this.hudDirty = false;
      this.hud.sync(this.buildStateSnapshot());
    }
  }
  updateViewModels(dt, wantsFire) {
    this.recoilOffset = Math.max(0, this.recoilOffset - dt * 1.4);
    this.railguns.update(
      dt,
      this.elapsed,
      this.aimNormX,
      this.aimNormY,
      wantsFire,
      this.multiplier,
      this.beatPulse
    );
    this.cockpitHud.update(
      dt,
      this.elapsed,
      this.screen === "playing",
      this.camera.aspect,
      this.hull / Math.max(1, this.maxHull),
      this.shieldEnergy / Math.max(1, this.maxShieldEnergy),
      this.shieldActive,
      this.parryFlashUniform
    );
    const targetLerp = this.shieldActive ? 1 : 0;
    this.shieldRaiseLerp += (targetLerp - this.shieldRaiseLerp) * (1 - Math.exp(-16 * dt));
    this.shieldGroup.position.set(
      THREE22.MathUtils.lerp(-0.64, -0.22, this.shieldRaiseLerp),
      THREE22.MathUtils.lerp(-0.46, -0.18, this.shieldRaiseLerp),
      THREE22.MathUtils.lerp(-0.74, -0.82, this.shieldRaiseLerp)
    );
    this.shieldGroup.rotation.set(0, THREE22.MathUtils.lerp(0.12, -0.18, this.shieldRaiseLerp), 0);
    this.parryFlashUniform = Math.max(0, this.parryFlashUniform - dt * 3.5);
    this.shieldBarrierMesh.visible = this.shieldRaiseLerp > 0.03;
    this.shieldBarrierMesh.scale.setScalar(0.05 + this.shieldRaiseLerp * 0.95);
    this.shieldBarrierMesh.rotation.z = this.elapsed * 0.45;
    this.shieldBarrierMat.uniforms.uTime.value = this.elapsed;
    this.shieldBarrierMat.uniforms.uOpacity.value = this.shieldRaiseLerp;
    this.shieldBarrierMat.uniforms.uParryFlash.value = this.parryFlashUniform + (this.parryWindowTimer > 0 ? 0.35 : 0);
    if (this.bucklerFlashTimer > 0) {
      this.bucklerFlashTimer = Math.max(0, this.bucklerFlashTimer - dt);
      const progress = 1 - this.bucklerFlashTimer / this.bucklerFlashDuration;
      const easeOut = 1 - Math.pow(1 - progress, 3);
      const fade = progress < 0.18 ? THREE22.MathUtils.lerp(0.75, 1, progress / 0.18) : Math.max(0, 1 - (progress - 0.18) / 0.82);
      const aspectBoost = Math.max(1, Math.min(1.45, this.camera.aspect * 0.72));
      const scale = (0.72 + easeOut * 0.58) * aspectBoost;
      this.parryBucklerMesh.visible = true;
      this.parryBucklerMesh.scale.set(scale, scale * 0.92, 1);
      this.parryBucklerMesh.rotation.z = progress * 0.14;
      this.parryBucklerMat.uniforms.uTime.value = this.elapsed;
      this.parryBucklerMat.uniforms.uProgress.value = progress;
      this.parryBucklerMat.uniforms.uIntensity.value = fade;
    } else if (this.parryBucklerMesh.visible) {
      this.parryBucklerMesh.visible = false;
      this.parryBucklerMat.uniforms.uIntensity.value = 0;
    }
  }
  updateWaveDirector(dt) {
    if (this.waveQueue.length > 0) {
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        const nextKind = this.waveQueue.shift();
        this.spawnEnemy(nextKind);
        this.spawnTimer = Math.max(0.55, 1.45 - this.wave * 0.09);
      }
    } else if (this.enemies.length === 0) {
      if (this.bossPendingForLevel) {
        this.bossPendingForLevel = false;
        this.bossActive = true;
        this.spawnEnemy("sector_boss");
        this.trench?.triggerWormholeSurge();
        this.audio.play("wave_spawn", 0.9);
        this.hud.showBanner(`LEVEL ${this.level} // SECTOR BOSS INCOMING`, "amber", 2.4);
      } else if (this.waveDelayTimer <= 0) {
        this.waveDelayTimer = 2;
        if (this.bossActive) {
          this.bossActive = false;
          const bossClearedMsg = this.level >= this.maxLevels ? "SECTOR 03 BOSS DESTROYED // OVERDRIVE" : `LEVEL ${this.level} CLEARED // ADVANCING`;
          this.hud.showBanner(bossClearedMsg, "cyan", 1.8);
        } else {
          this.hud.showBanner(`WAVE ${String(this.wave).padStart(2, "0")} CLEARED`, "cyan", 1.6);
        }
      } else {
        this.waveDelayTimer -= dt;
        if (this.waveDelayTimer <= 0) {
          this.openUpgradeDraft(this.wave + 1);
        }
      }
    }
    this.laserGridTimer -= dt;
    if (this.laserGridTimer <= 0) {
      this.spawnLaserGrid();
      this.laserGridTimer = Math.max(4.6, 8.8 - this.wave * 0.45);
    }
  }
  openUpgradeDraft(nextWave = null) {
    if (this.draftActive || this.screen !== "playing") return;
    this.pendingNextWave = nextWave;
    const shuffled = [...this.upgradeCatalog].sort(() => Math.random() - 0.5);
    this.draftChoices = shuffled.slice(0, 3);
    this.draftActive = true;
    this.draftTimer = this.draftMaxDuration;
    this.hud.showUpgradeDraft(this.draftChoices, (idx) => this.selectUpgradeCard(idx));
    this.hud.updateUpgradeDraftTimer(1);
    this.audio.play("glitch_tier", 0.65);
  }
  selectUpgradeCard(index) {
    if (!this.draftActive) return;
    const picked = this.draftChoices[index] ?? this.draftChoices[0];
    this.draftActive = false;
    this.hud.hideUpgradeDraft();
    if (picked) {
      this.activeUpgrades.add(picked.id);
      if (picked.id === "aegis_repair") {
        this.hull = Math.min(this.maxHull, this.hull + 20);
      }
      this.audio.play("shield_parry", 0.85, 0.04);
      this.hud.showBanner(`AUGMENT INSTALLED // ${picked.name}`, "cyan", 2);
    }
    const nextW = this.pendingNextWave;
    this.pendingNextWave = null;
    if (nextW !== null) {
      this.beginWave(nextW);
    }
  }
  updateOverclockHullTrails() {
    if (this.multiplier < 2) {
      this.wingTrailReady = false;
      return;
    }
    this.camera.updateMatrixWorld();
    this.currWingLeft.set(-1.35, -0.58, -1.55).applyMatrix4(this.camera.matrixWorld);
    this.currWingRight.set(1.35, -0.58, -1.55).applyMatrix4(this.camera.matrixWorld);
    if (this.wingTrailReady) {
      const tierFrac = Math.min(1, (this.multiplier - 1) / 7);
      for (const [prev, curr] of [
        [this.prevWingLeft, this.currWingLeft],
        [this.prevWingRight, this.currWingRight]
      ]) {
        this.trails.emitSegment({
          from: prev,
          to: curr,
          spacing: 0.45,
          coreColor: this.parryCoreColor,
          tailColor: this.multiplier >= 4 ? this.enemyBoltCoreColor : this.parryTailColor,
          life: 0.22 + tierFrac * 0.16,
          size: 0.36 + tierFrac * 0.42,
          spread: 0.04,
          drift: 0.4,
          exhaustSpeed: 4.5,
          sparksPerSample: 1,
          intensity: 1.4 + tierFrac * 1.1
        });
      }
    }
    this.prevWingLeft.copy(this.currWingLeft);
    this.prevWingRight.copy(this.currWingRight);
    this.wingTrailReady = true;
  }
  emitTorpedoTrail(enemy) {
    enemy.mesh.updateMatrixWorld();
    this.tempTailWorld.set(0, 0, -0.95);
    enemy.rig.bodyPivot.localToWorld(this.tempTailWorld);
    const isSurging = enemy.maneuverPhase === "tilt_forward_surge";
    this.trails.emitSegment({
      from: enemy.prevTrailPos,
      to: this.tempTailWorld,
      spacing: 0.36,
      coreColor: this.torpedoCoreColor,
      tailColor: this.torpedoTailColor,
      life: isSurging ? 0.68 : 0.5,
      size: isSurging ? 1.18 : 0.92,
      spread: 0.14,
      drift: 1.65,
      exhaustSpeed: isSurging ? 7.5 : 3.8,
      sparksPerSample: 2,
      intensity: isSurging ? 2.15 : 1.75,
      swirlRadius: 0.34,
      swirlPhase: this.elapsed * 16 + enemy.phase
    });
    enemy.prevTrailPos.copy(this.tempTailWorld);
  }
  emitInterceptorTrail(enemy) {
    enemy.mesh.updateMatrixWorld();
    this.tempTailWorld.set(0, 0.1, -1.25);
    enemy.rig.bodyPivot.localToWorld(this.tempTailWorld);
    const isTelegraphing = enemy.maneuverPhase === "telegraph_lock";
    this.trails.emitSegment({
      from: enemy.prevTrailPos,
      to: this.tempTailWorld,
      spacing: 0.42,
      coreColor: this.torpedoCoreColor,
      tailColor: this.parryCoreColor,
      life: isTelegraphing ? 0.34 : 0.48,
      size: isTelegraphing ? 0.65 : 0.86,
      spread: 0.16,
      drift: 1.2,
      exhaustSpeed: isTelegraphing ? 2.5 : 5.6,
      sparksPerSample: 1,
      intensity: isTelegraphing ? 1.35 : 1.85,
      swirlRadius: 0.22,
      swirlPhase: this.elapsed * 14 + enemy.phase
    });
    enemy.prevTrailPos.copy(this.tempTailWorld);
  }
  updateEnemies(dt) {
    const travelS = this.trench?.getTravelDistance() ?? 0;
    const ctx = {
      elapsed: this.elapsed,
      wave: this.wave,
      playerX: this.playerX,
      playerY: this.playerY,
      shieldActive: this.shieldActive,
      engagementDist: Math.abs(this.engagementZ),
      wormholeDist: WORMHOLE_DIST,
      trenchHalfW: TRENCH_HALF_W,
      trenchHalfH: TRENCH_HALF_H,
      syncCurveTransform: (e) => this.syncEnemyCurveTransform(e),
      fireEnemyLaser: (e) => this.fireEnemyLaser(e),
      fireInterceptorBurstRound: (e, muzzleWorld, targetWorld, parryable) => this.fireInterceptorBurstRound(e, muzzleWorld, targetWorld, parryable),
      getCurvatureAtDist: (dist) => this.trench.curve.evalDDX(travelS + dist),
      emitTorpedoTrail: (e) => this.emitTorpedoTrail(e),
      emitInterceptorTrail: (e) => this.emitInterceptorTrail(e)
    };
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const enemy = this.enemies[i];
      if (!enemy.active || enemy.inPool || !enemy.movementEnabled) continue;
      const outcome = this.pool.updateEnemy(enemy, dt, ctx, this.cameraFrustum);
      if (outcome === "out_of_fov") {
        if (enemy.sfxEnabled !== false) {
          const panX = THREE22.MathUtils.clamp((enemy.mesh.position.x - this.playerX) / TRENCH_HALF_W, -1, 1);
          this.audio.playFlybyWhoosh(panX, enemy.sfxOwnerId);
        }
        this.pool.releaseEnemy(enemy);
      } else if (outcome === "impact_shield") {
        this.deflectTorpedo(enemy);
      } else if (outcome === "impact_player") {
        this.applyPlayerDamage(22, enemy.mesh.position);
        this.spawnEnemyShatter(enemy.mesh.position, enemy.kind);
        this.spawnExplosion(enemy.mesh.position, 16733184, 14);
        this.pool.releaseEnemy(enemy);
      }
    }
  }
  deflectTorpedo(enemy) {
    this.parries++;
    this.hudDirty = true;
    this.parryFlashUniform = 1;
    this.audio.play("shield_parry", 0.85);
    this.hud.triggerParryFlash();
    this.cameraShake = Math.max(this.cameraShake, 0.15);
    this.triggerHaptic([18, 26, 28]);
    const targetEnemy = this.findNearestEnemyInView(enemy.id);
    if (targetEnemy) {
      this.scratchFireDir.subVectors(targetEnemy.mesh.position, enemy.mesh.position).normalize();
    } else {
      this.scratchFireDir.copy(this.getReticleDirection());
    }
    this.pool.detachEnemyForDeflection(enemy);
    const boltObj = this.acquireBoltRecord(enemy.mesh, "deflectedTorpedo");
    boltObj.pooledEnemy = enemy;
    boltObj.pos.copy(enemy.mesh.position);
    boltObj.vel.copy(this.scratchFireDir).multiplyScalar(115);
    boltObj.fromPlayer = true;
    boltObj.reflected = true;
    boltObj.isTorpedo = true;
    boltObj.damage = 4;
    boltObj.radius = 1.4;
    boltObj.life = 2.2;
    boltObj.targetEnemyId = targetEnemy ? targetEnemy.id : null;
    this.bolts.push(boltObj);
    this.registerHit(enemy.mesh.position, 300, true, "TORPEDO PARRY!");
  }
  isParryableInTimingWindow(bolt) {
    if (bolt.fromPlayer || !bolt.parryable) return false;
    this.scratchPlayerPos.set(this.playerX, this.playerY, 0);
    const distToPlayer = bolt.pos.distanceTo(this.scratchPlayerPos);
    const lateralDist = Math.hypot(bolt.pos.x - this.playerX, bolt.pos.y - this.playerY);
    return distToPlayer <= 10.5 && bolt.pos.z < 1 && bolt.pos.z > -11 && lateralDist < 6.5;
  }
  tryTimedParry() {
    if (this.screen !== "playing") return false;
    let parriedAny = false;
    for (let i = this.bolts.length - 1; i >= 0; i--) {
      const bolt = this.bolts[i];
      if (this.isParryableInTimingWindow(bolt)) {
        this.bolts.splice(i, 1);
        this.executeTimedParry(bolt);
        parriedAny = true;
      }
    }
    return parriedAny;
  }
  executeTimedParry(bolt) {
    this.hitStopTimer = 0.075;
    this.bucklerFlashTimer = this.bucklerFlashDuration;
    this.parryFlashUniform = 1;
    this.spawnCombatLight(
      new THREE22.Vector3(this.playerX, this.playerY, -2.5),
      63743,
      36,
      34,
      0.42
    );
    this.hud.triggerParryFlash();
    this.cameraShake = Math.max(this.cameraShake, 0.24);
    this.audio.play("shield_parry", 0.95, 0.03, 15);
    this.audio.playParryGong();
    this.triggerHaptic([18, 28, 32]);
    let attacker = null;
    if (bolt.sourceEnemyId !== null) {
      const found = this.enemies.find((e) => e.id === bolt.sourceEnemyId && e.active);
      if (found) attacker = found;
    }
    if (!attacker) {
      attacker = this.findNearestEnemyInView();
    }
    this.camera.updateMatrixWorld();
    const beamOrigin = new THREE22.Vector3(-0.34, -0.24, -1.25).applyMatrix4(this.camera.matrixWorld);
    const beamTarget = attacker ? attacker.mesh.position.clone() : beamOrigin.clone().addScaledVector(this.getReticleDirection(), 38);
    const beamMesh = this.pool.acquireSuperBeamMesh();
    const beamLen = Math.max(1.5, beamOrigin.distanceTo(beamTarget));
    this.scratchMidpoint.copy(beamOrigin).add(beamTarget).multiplyScalar(0.5);
    beamMesh.position.copy(this.scratchMidpoint);
    beamMesh.lookAt(beamTarget);
    beamMesh.scale.set(1.05, 1.05, beamLen);
    this.superBeams.push({
      mesh: beamMesh,
      origin: beamOrigin,
      target: beamTarget,
      life: 0.36,
      maxLife: 0.36
    });
    this.trails.emitSegment({
      from: beamOrigin,
      to: beamTarget,
      spacing: 0.7,
      coreColor: this.parryCoreColor,
      tailColor: this.parryTailColor,
      life: 0.42,
      size: 1.18,
      spread: 0.22,
      drift: 1.8,
      exhaustSpeed: 3.2,
      sparksPerSample: 2,
      intensity: 2.35,
      swirlRadius: 0.28,
      swirlPhase: this.elapsed * 24
    });
    if (attacker) {
      const superBeamDamage = 12;
      attacker.hp -= superBeamDamage;
      this.spawnExplosion(beamTarget, 62975, 22);
      if (attacker.hp <= 0) {
        const killPts = this.pool.getEnemyBasePoints(attacker.kind) + 40;
        this.addScore(killPts * this.multiplier);
        this.spawnEnemyShatter(beamTarget, attacker.kind);
        this.audio.play("explosion", 0.78, 0.06, 25);
        this.pool.releaseEnemy(attacker);
        this.kills++;
      }
    } else {
      this.spawnExplosion(beamTarget, 62975, 12);
    }
    this.parries++;
    this.shieldEnergy = Math.min(this.maxShieldEnergy, this.shieldEnergy + 30);
    this.hitStreak += 4;
    if (this.activeUpgrades.has("parry_nova")) {
      for (let i = this.enemies.length - 1; i >= 0; i--) {
        const e = this.enemies[i];
        if (!e.active || e.dist > 34) continue;
        e.hp -= 3;
        e.stunTimer = Math.max(e.stunTimer, 2.6);
        e.stunRing.visible = true;
        this.spawnEmpShatter(e.mesh.position, 8);
        if (e.hp <= 0) {
          this.addScore(this.pool.getEnemyBasePoints(e.kind) * this.multiplier);
          this.pool.releaseEnemy(e);
          this.kills++;
        }
      }
    }
    this.registerHit(bolt.pos, 350, true, "PERFECT PARRY!");
    this.hud.showBanner(`SUPERCHARGED PARRY // ${this.multiplier}x MULTIPLIER!`, "cyan", 1.45);
    this.releaseBolt(bolt);
  }
  updateSuperBeams(dt) {
    if (this.superBeams.length === 0) return;
    const alive = [];
    for (const sb of this.superBeams) {
      sb.life -= dt;
      if (sb.life <= 0) {
        this.pool.releaseSuperBeamMesh(sb.mesh);
        continue;
      }
      const t = sb.life / sb.maxLife;
      const pulse = 0.85 + 0.3 * Math.sin(this.elapsed * 65);
      const width = Math.max(0.15, (0.3 + t * 1.05) * pulse);
      const len = Math.max(1.5, sb.origin.distanceTo(sb.target));
      sb.mesh.scale.set(width, width, len);
      const mats = sb.mesh.userData.materials;
      if (mats) {
        mats[0].opacity = Math.min(1, t * 1.45);
        mats[1].opacity = Math.min(0.92, t * 1.15);
        mats[2].opacity = Math.min(0.45, t * 0.65);
      }
      alive.push(sb);
    }
    this.superBeams = alive;
  }
  findNearestEnemyInView(excludeId = -1) {
    let best = null;
    let bestDist = Infinity;
    const aimDir = this.getReticleDirection();
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (e.id === excludeId) continue;
      if (!this.isEnemyHittable(e)) continue;
      this.scratchToEnemy.subVectors(e.mesh.position, this.camera.position);
      const len = this.scratchToEnemy.length();
      const align = len > 1e-4 ? this.scratchToEnemy.dot(aimDir) / len : 0;
      const score = len * (1.6 - align);
      if (score < bestDist) {
        bestDist = score;
        best = e;
      }
    }
    return best;
  }
  getReticleDirection() {
    this.scratchAimNdc.set(this.aimNormX, this.aimNormY);
    this.raycaster.setFromCamera(this.scratchAimNdc, this.camera);
    return this.scratchReticleDir.copy(this.raycaster.ray.direction).normalize();
  }
  updateBolts(dt) {
    let writeIdx = 0;
    const count = this.bolts.length;
    this.scratchPlayerPos.set(this.playerX, this.playerY, 0);
    for (let idx = 0; idx < count; idx++) {
      const bolt = this.bolts[idx];
      const poolState = bolt.mesh?.userData?.poolState;
      if (poolState && (!poolState.active || !poolState.movementEnabled)) {
        this.releaseBolt(bolt);
        continue;
      }
      bolt.life -= dt;
      if (bolt.life <= 0 || this.pool.isProjectileOutOfView(bolt.pos, this.boltBounds, this.cameraFrustum, bolt.radius)) {
        if (bolt.fromPlayer && !bolt.reflected) {
          this.resetStreak();
        }
        this.releaseBolt(bolt);
        continue;
      }
      if (bolt.fromPlayer && bolt.targetEnemyId !== null) {
        let tgt;
        for (let eIdx = 0; eIdx < this.enemies.length; eIdx++) {
          if (this.enemies[eIdx].id === bolt.targetEnemyId) {
            tgt = this.enemies[eIdx];
            break;
          }
        }
        if (tgt && (bolt.reflected ? this.isEnemyHittable(tgt) : this.isEnemyStunned(tgt))) {
          const speed = bolt.reflected ? 120 : 175;
          const turnRate = bolt.reflected ? 8 : 16;
          this.scratchDesiredVel.subVectors(tgt.mesh.position, bolt.pos).normalize().multiplyScalar(speed);
          bolt.vel.lerp(this.scratchDesiredVel, Math.min(1, dt * turnRate));
        }
      }
      this.scratchPrevPos.copy(bolt.pos);
      bolt.pos.addScaledVector(bolt.vel, dt);
      bolt.mesh.position.copy(bolt.pos);
      const vfxEnabled = poolState ? poolState.vfxEnabled !== false : true;
      if (bolt.isTorpedo || bolt.fromPlayer && bolt.targetEnemyId !== null) {
        this.scratchLookTarget.copy(bolt.pos).add(bolt.vel);
        bolt.mesh.lookAt(this.scratchLookTarget);
      } else if (bolt.attackKind === "laser_ring") {
        bolt.mesh.quaternion.copy(this.camera.quaternion);
        if (vfxEnabled) {
          bolt.mesh.rotateZ(this.elapsed * 6.5);
        }
      } else if (!bolt.fromPlayer && vfxEnabled) {
        const ud = bolt.mesh.userData;
        if (ud.coreMesh) {
          const pulse = 0.88 + 0.24 * Math.sin(this.elapsed * 22 + bolt.initialDist);
          ud.coreMesh.scale.setScalar(pulse);
          ud.coreMesh.rotation.x += dt * 4.5;
          ud.coreMesh.rotation.y += dt * 6.2;
        }
        if (ud.wireRings) {
          if (ud.wireRings[0]) {
            ud.wireRings[0].rotation.x += dt * 7.5;
            ud.wireRings[0].rotation.y += dt * 5;
          }
          if (ud.wireRings[1]) {
            ud.wireRings[1].rotation.y -= dt * 8.2;
            ud.wireRings[1].rotation.z += dt * 6.4;
          }
        }
      }
      if (vfxEnabled) {
        if (!bolt.fromPlayer) {
          this.trails.emitSegment({
            from: this.scratchPrevPos,
            to: bolt.pos,
            spacing: this.useDirectMobileRender ? 0.68 : 0.36,
            coreColor: this.enemyBoltCoreColor,
            tailColor: this.enemyBoltTailColor,
            life: 0.44,
            size: bolt.parryable ? 0.94 : 0.78,
            spread: 0.1,
            drift: 1.15,
            exhaustSpeed: 2.8,
            sparksPerSample: this.useDirectMobileRender ? 1 : 2,
            intensity: bolt.parryable ? 2.15 : 1.85,
            swirlRadius: bolt.attackKind === "laser_ring" ? 0.42 : 0.18,
            swirlPhase: this.elapsed * 22
          });
        } else if (bolt.reflected) {
          this.trails.emitSegment({
            from: this.scratchPrevPos,
            to: bolt.pos,
            spacing: bolt.isTorpedo ? 0.55 : 0.85,
            coreColor: this.parryCoreColor,
            tailColor: this.parryTailColor,
            life: bolt.isTorpedo ? 0.52 : 0.32,
            size: bolt.isTorpedo ? 1.15 : 0.68,
            spread: bolt.isTorpedo ? 0.16 : 0.06,
            drift: bolt.isTorpedo ? 1.65 : 0.85,
            exhaustSpeed: bolt.isTorpedo ? 5.5 : 2.2,
            sparksPerSample: this.useDirectMobileRender ? 1 : 2,
            intensity: 2.1,
            swirlRadius: bolt.isTorpedo ? 0.3 : 0.1,
            swirlPhase: this.elapsed * 20
          });
        } else {
          this.trails.emitSegment({
            from: this.scratchPrevPos,
            to: bolt.pos,
            spacing: this.useDirectMobileRender ? 2.2 : 1.25,
            coreColor: this.parryCoreColor,
            tailColor: this.parryTailColor,
            life: 0.15,
            size: 0.44,
            spread: 0.03,
            drift: 0.35,
            exhaustSpeed: 1.1,
            sparksPerSample: this.useDirectMobileRender ? 0 : 1,
            intensity: 1.55,
            swirlRadius: 0.04,
            swirlPhase: this.elapsed * 18
          });
        }
      }
      if (bolt.fromPlayer) {
        let hitEnemy = null;
        for (let eIdx = 0; eIdx < this.enemies.length; eIdx++) {
          const enemy = this.enemies[eIdx];
          if (!this.isEnemyHittable(enemy)) continue;
          const hitR = enemy.radius + bolt.radius;
          if (this.segmentSphereDistSq(this.scratchPrevPos, bolt.pos, enemy.mesh.position) <= hitR * hitR) {
            hitEnemy = enemy;
            break;
          }
        }
        if (hitEnemy) {
          hitEnemy.hp -= bolt.damage;
          this.spawnExplosion(
            bolt.pos,
            bolt.reflected ? 62975 : 61695,
            hitEnemy.hp <= 0 ? 16 : 5
          );
          if (hitEnemy.hp <= 0) {
            const basePts = this.pool.getEnemyBasePoints(hitEnemy.kind);
            this.registerHit(hitEnemy.mesh.position, basePts, bolt.reflected);
            this.spawnEnemyShatter(hitEnemy.mesh.position, hitEnemy.kind);
            this.audio.play("explosion", 0.65, 0.08, 45);
            this.pool.releaseEnemy(hitEnemy);
            this.kills++;
          } else {
            this.registerHit(bolt.pos, 35, bolt.reflected);
          }
          this.releaseBolt(bolt);
          continue;
        }
        let hitCoreGate = null;
        let hasUnbreachedCore = false;
        for (let aIdx = 0; aIdx < this.laserArrays.length; aIdx++) {
          const arr = this.laserArrays[aIdx];
          if (arr.gateType !== "cracked_core" || arr.breached || arr.dist <= 0.2) continue;
          hasUnbreachedCore = true;
          this.scratchInvQuat.copy(arr.group.quaternion).invert();
          this.scratchLocalA.copy(this.scratchPrevPos).sub(arr.group.position).applyQuaternion(this.scratchInvQuat);
          this.scratchLocalB.copy(bolt.pos).sub(arr.group.position).applyQuaternion(this.scratchInvQuat);
          const za = this.scratchLocalA.z;
          const zb = this.scratchLocalB.z;
          const crossesPlane = za >= -1.1 && zb <= 1.1 || zb >= -1.1 && za <= 1.1;
          if (!crossesPlane) continue;
          const denom = zb - za;
          const t = Math.abs(denom) > 1e-4 ? THREE22.MathUtils.clamp(-za / denom, 0, 1) : 0.5;
          const hitX = THREE22.MathUtils.lerp(this.scratchLocalA.x, this.scratchLocalB.x, t);
          const hitY = THREE22.MathUtils.lerp(this.scratchLocalA.y, this.scratchLocalB.y, t);
          if (Math.abs(hitX - arr.coreCenterX) <= arr.coreHalfW + bolt.radius && Math.abs(hitY - arr.coreCenterY) <= arr.coreHalfH + bolt.radius) {
            hitCoreGate = arr;
            break;
          }
        }
        if (hitCoreGate) {
          const outcome = this.laserArraySystem.damageCore(hitCoreGate, bolt.damage);
          this.spawnExplosion(bolt.pos, 62975, outcome === "breached" ? 12 : 5);
          if (outcome === "breached") {
            hitCoreGate.group.updateMatrixWorld();
            this.scratchWorldCenter.set(hitCoreGate.coreCenterX, hitCoreGate.coreCenterY, 0.12);
            hitCoreGate.group.localToWorld(this.scratchWorldCenter);
            this.registerHit(this.scratchWorldCenter, 250, true, "CORE BREACHED!");
            this.hud.showBanner("CYAN CORE BREACHED // LANE OPEN", "cyan", 1.35);
            this.audio.play("shield_parry", 0.72, 0.08);
            this.cameraShake = Math.max(this.cameraShake, 0.14);
          } else if (outcome === "damaged") {
            this.registerHit(bolt.pos, 45, bolt.reflected);
          }
          this.releaseBolt(bolt);
          continue;
        }
        let maxStunnedRangeZ = this.engagementZ - 6;
        for (let eIdx = 0; eIdx < this.enemies.length; eIdx++) {
          const enemy = this.enemies[eIdx];
          if (this.isEnemyStunned(enemy)) {
            const enemyMinZ = Math.min(enemy.mesh.position.z, -enemy.dist) - 12;
            if (enemyMinZ < maxStunnedRangeZ) {
              maxStunnedRangeZ = enemyMinZ;
            }
          }
        }
        const coreRangeZ = hasUnbreachedCore ? -84 : this.engagementZ - 6;
        const maxRangeZ = Math.min(coreRangeZ, maxStunnedRangeZ);
        if (bolt.pos.z < maxRangeZ) {
          if (!bolt.reflected) {
            this.resetStreak();
          }
          this.releaseBolt(bolt);
          continue;
        }
      } else {
        const distToPlayer = bolt.pos.distanceTo(this.scratchPlayerPos);
        if (bolt.parryable && bolt.timingRingMesh) {
          const startDist = Math.max(15, bolt.initialDist);
          const contractProgress = THREE22.MathUtils.clamp(
            (startDist - distToPlayer) / Math.max(2, startDist - 2.6),
            0,
            1
          );
          const baseRadius = bolt.attackKind === "laser_ring" ? 0.82 : 0.56;
          const inWindow = this.isParryableInTimingWindow(bolt);
          bolt.inParryWindow = inWindow;
          const ringScale = THREE22.MathUtils.lerp(baseRadius * 3.1, baseRadius * 1.12, contractProgress);
          const windowPulse = inWindow ? 1 + Math.sin(this.elapsed * 34) * 0.05 : 1;
          this.scratchTowardCam.copy(this.camera.position).sub(bolt.pos).normalize();
          bolt.timingRingMesh.position.copy(bolt.pos).addScaledVector(this.scratchTowardCam, 0.35);
          bolt.timingRingMesh.quaternion.copy(this.camera.quaternion);
          bolt.timingRingMesh.scale.setScalar(ringScale * windowPulse);
          const ringMat = bolt.timingRingMesh.material;
          ringMat.color.setHex(16777215);
          ringMat.opacity = inWindow ? 1 : THREE22.MathUtils.lerp(0.62, 0.96, contractProgress);
          if (inWindow && this.parryWindowTimer > 0 && this.shieldActive) {
            this.executeTimedParry(bolt);
            continue;
          }
        }
        if (this.shieldActive && bolt.pos.z > -3.4 && bolt.pos.z < 1 && Math.hypot(bolt.pos.x - this.playerX, bolt.pos.y - this.playerY) < 2.7) {
          if (bolt.parryable && this.parryWindowTimer > 0) {
            this.executeTimedParry(bolt);
            continue;
          }
          this.parries++;
          this.hudDirty = true;
          this.parryFlashUniform = 1;
          this.hud.triggerParryFlash();
          this.audio.play("shield_parry", 0.8, 0.05);
          const isPerfect = this.parryWindowTimer > 0;
          this.triggerHaptic(isPerfect ? [18, 28, 32] : 18);
          this.scratchFireDir.copy(this.getReticleDirection());
          this.scratchStartPos.copy(bolt.pos);
          const newMesh = this.pool.acquireBoltMesh("parryBolt");
          newMesh.position.copy(this.scratchStartPos);
          this.scratchLookTarget.copy(this.scratchStartPos).add(this.scratchFireDir);
          newMesh.lookAt(this.scratchLookTarget);
          this.releaseBolt(bolt);
          const reflectedBolt = this.acquireBoltRecord(newMesh, "parryBolt");
          reflectedBolt.pos.copy(this.scratchStartPos);
          reflectedBolt.vel.copy(this.scratchFireDir).multiplyScalar(160);
          reflectedBolt.fromPlayer = true;
          reflectedBolt.reflected = true;
          reflectedBolt.damage = isPerfect ? 3 : 2;
          reflectedBolt.radius = 0.75;
          reflectedBolt.life = 1.5;
          this.bolts[writeIdx++] = reflectedBolt;
          this.registerHit(
            this.scratchStartPos,
            isPerfect ? 250 : 180,
            true,
            isPerfect ? "PERFECT PARRY!" : "PARRY!"
          );
          continue;
        }
        if (distToPlayer < 15 && bolt.pos.z < -1) {
          this.triggerDirectionalThreatFromPos(bolt.pos, 0.25);
        }
        if (bolt.pos.z >= -0.4) {
          if (distToPlayer < 1.55) {
            if (this.dashInvulnTimer > 0) {
              this.hud.triggerDashFlash();
              this.hitStreak += 2;
              this.registerHit(bolt.pos, 180, true, "PHASE NEAR-MISS!");
            } else {
              this.applyPlayerDamage(bolt.damage, bolt.pos);
              this.scratchStartPos.set(bolt.pos.x, bolt.pos.y, -1.8);
              this.spawnExplosion(this.scratchStartPos, 16719498, 7);
            }
          } else if (distToPlayer < 3.45 && !bolt.nearMissed) {
            bolt.nearMissed = true;
            this.hitStreak += 2;
            this.scratchStartPos.set(bolt.pos.x, bolt.pos.y, -2);
            this.registerHit(this.scratchStartPos, 150, true, "NEAR MISS!");
          }
          this.releaseBolt(bolt);
          continue;
        }
      }
      this.bolts[writeIdx++] = bolt;
    }
    this.bolts.length = writeIdx;
  }
  updateLaserGrids(dt) {
    if (!this.laserArraySystem) return;
    let writeIdx = 0;
    for (let i = 0; i < this.laserArrays.length; i++) {
      const arr = this.laserArrays[i];
      if (!arr.active || arr.inPool || !arr.movementEnabled) {
        this.laserArraySystem.release(arr);
        continue;
      }
      arr.dist -= arr.speed * dt;
      const f = this.trench.getViewFrameAtDist(arr.dist, this.scratchFrame);
      arr.group.position.copy(f.pos);
      this.trench.curve.frameToQuaternion(f.right, f.up, f.forward, arr.group.quaternion);
      if (!arr.humPlayed && arr.dist < 54 && arr.sfxEnabled !== false) {
        arr.humPlayed = true;
        this.audio.play("laser_grid_hum", 0.55, 0.04, 25, 0, 1, arr.sfxOwnerId);
      }
      if (!arr.warned && arr.dist < 62) {
        arr.warned = true;
        if (arr.gateType === "cracked_core" && !arr.breached) {
          this.hud.showBanner("CRACKED CORE GATE // SHOOT TO BREACH", "cyan", 1.25);
        } else if (arr.gateType === "scanner_sweep") {
          this.hud.showBanner("SCANNER BEAM // DASH OR SHIELD PARRY", "amber", 1.25);
        }
      }
      if (arr.gateType === "scanner_sweep" && !arr.resolved && arr.dist <= 2.6 && arr.dist >= -0.6) {
        if (this.dashTimer > 0 || this.dashInvulnTimer > 0) {
          arr.resolved = true;
          this.laserArraySystem.markScannerCountered(arr);
          this.shieldEnergy = Math.min(this.maxShieldEnergy, this.shieldEnergy + 20);
          this.hitStreak += 2;
          const pts = 300 * Math.min(8, 1 + Math.floor((this.hitStreak + 1) / 4));
          this.scratchStartPos.set(this.playerX, this.playerY, -2.5);
          this.registerHit(this.scratchStartPos, 300, true, "SCANNER DASH!");
          this.hud.triggerDashFlash();
          this.audio.play("shield_parry", 0.78, 0.08);
          this.scratchStartPos.set(this.playerX, this.playerY, -2);
          this.spawnExplosion(this.scratchStartPos, 62975, 12);
          this.hud.showBanner(`SCANNER DASH +${pts}`, "cyan", 1.3);
        } else if (this.shieldActive) {
          arr.resolved = true;
          this.laserArraySystem.markScannerCountered(arr);
          this.parries++;
          this.parryFlashUniform = 1;
          this.shieldEnergy = Math.min(this.maxShieldEnergy, this.shieldEnergy + 25);
          const isPerfect = this.parryWindowTimer > 0;
          this.triggerHaptic(isPerfect ? [18, 28, 32] : 18);
          this.hitStreak += isPerfect ? 2 : 1;
          const basePts = isPerfect ? 400 : 280;
          const label = isPerfect ? "PERFECT SCANNER PARRY!" : "SCANNER PARRY!";
          const nextMult = Math.min(8, 1 + Math.floor((this.hitStreak + 1) / 4));
          this.scratchStartPos.set(this.playerX, this.playerY, -2.5);
          this.registerHit(this.scratchStartPos, basePts, true, label);
          this.hud.triggerParryFlash();
          this.audio.play("shield_parry", 0.88, 0.05);
          this.scratchStartPos.set(this.playerX, this.playerY, -2);
          this.spawnExplosion(this.scratchStartPos, 16765286, 14);
          this.hud.showBanner(`${label} +${basePts * nextMult}`, "amber", 1.35);
        }
      }
      if (!arr.resolved && arr.dist <= 0.6) {
        arr.resolved = true;
        const hit = this.laserArraySystem.checkCollision(arr, this.playerX, this.playerY);
        if (hit && this.dashInvulnTimer > 0) {
          const pts = 160 * this.multiplier;
          this.addScore(pts);
          this.hud.showBanner(`PHASE DODGE +${pts}`, "cyan", 1.2);
        } else if (hit) {
          this.applyPlayerDamage(18);
        } else if (arr.gateType === "cracked_core" && arr.breached) {
          const pts = 180 * this.multiplier;
          this.addScore(pts);
          this.hud.showBanner(`BREACH CLEARED +${pts}`, "cyan", 1.15);
        } else if (arr.gateType === "scanner_sweep") {
          const pts = 100 * this.multiplier;
          this.addScore(pts);
          this.hud.showBanner(`SCANNER EVADED +${pts}`, "cyan", 1.1);
        } else {
          const pts = 120 * this.multiplier;
          this.addScore(pts);
          this.hud.showBanner(`LASER ARRAY EVADED +${pts}`, "cyan", 1.1);
        }
      }
      if (this.laserArraySystem.isOutOfView(arr, this.cameraFrustum)) {
        this.laserArraySystem.release(arr);
        continue;
      }
      this.laserArrays[writeIdx++] = arr;
    }
    this.laserArrays.length = writeIdx;
    if (writeIdx > 0) {
      this.laserArraySystem.animate(this.laserArrays, this.elapsed, dt, (breachedArr) => {
        this.spawnHexBreachShatter(breachedArr);
      });
    }
  }
  /**
   * Decimates an imploded Cracked Cyan-Core hexagon grid into pooled 3D hexagon particles
   * pulling radially inward for ~1 radial meter toward the breach center cleanly.
   */
  spawnHexBreachShatter(arr) {
    arr.group.updateMatrixWorld();
    this.scratchWorldCenter.set(arr.coreCenterX, arr.coreCenterY, 0.14);
    arr.group.localToWorld(this.scratchWorldCenter);
    this.scratchBasisRight.set(1, 0, 0).applyQuaternion(arr.group.quaternion).normalize();
    this.scratchBasisUp.set(0, 1, 0).applyQuaternion(arr.group.quaternion).normalize();
    this.scratchBasisFwd.set(0, 0, 1).applyQuaternion(arr.group.quaternion).normalize();
    const colors = [62975, 6750207, 2550015, 14221311];
    const count = 32;
    for (let i = 0; i < count; i++) {
      const angle = i / count * Math.PI * 2 + (Math.random() - 0.5) * 0.22;
      const cosA = Math.cos(angle);
      const sinA = Math.sin(angle);
      const zJitter = (Math.random() - 0.5) * 0.28;
      const dir = new THREE22.Vector3().addScaledVector(this.scratchBasisRight, cosA).addScaledVector(this.scratchBasisUp, sinA).addScaledVector(this.scratchBasisFwd, zJitter).normalize();
      const startRadius = 0.85 + Math.random() * 0.3;
      const mesh = this.pool.acquireHexParticleMesh(colors[i % colors.length]);
      mesh.position.copy(this.scratchWorldCenter).addScaledVector(dir, startRadius);
      mesh.quaternion.copy(arr.group.quaternion);
      const maxLife = 0.42 + Math.random() * 0.16;
      this.hexParticles.push({
        mesh,
        origin: this.scratchWorldCenter.clone(),
        dir,
        startRadius,
        life: maxLife,
        maxLife,
        spinX: (Math.random() - 0.5) * 10,
        spinY: (Math.random() - 0.5) * 10,
        spinZ: (Math.random() - 0.5) * 14
      });
    }
    this.audio.play("explosion", 0.58, 0.1, 35);
    this.cameraShake = Math.max(this.cameraShake, 0.16);
  }
  updateEmpWaves(dt) {
    const alive = [];
    let leadDist = -100;
    let leadStrength = 0;
    for (const w of this.empWaves) {
      w.life -= dt;
      if (w.life <= 0) {
        this.pool.releaseEmpWaveMesh(w.mesh);
        continue;
      }
      const progress = 1 - w.life / w.maxLife;
      const expand = 1 - Math.pow(1 - Math.min(1, progress * 3.8), 3);
      const fade = progress < 0.72 ? 1 : Math.max(0, 1 - (progress - 0.72) / 0.28);
      w.prevDist = w.dist;
      w.dist += dt * 92;
      const f = this.trench.getViewFrameAtDist(w.dist, this.scratchFrame);
      w.mesh.position.copy(f.pos);
      this.trench.curve.frameToQuaternion(f.right, f.up, f.forward, w.mesh.quaternion);
      const scaleX = THREE22.MathUtils.lerp(2.4, TRENCH_HALF_W * 1.18, expand);
      const scaleY = THREE22.MathUtils.lerp(1.9, TRENCH_HALF_H * 1.28, expand);
      const scaleZ = THREE22.MathUtils.lerp(2.2, 9.2, expand);
      w.mesh.scale.set(scaleX, scaleY, scaleZ);
      const ud = w.mesh.userData;
      if (ud.domeMat && ud.domeMat.uniforms) {
        ud.domeMat.uniforms.uTime.value = this.elapsed;
        ud.domeMat.uniforms.uProgress.value = progress;
        ud.domeMat.uniforms.uOpacity.value = fade;
      }
      if (ud.rimMat) ud.rimMat.opacity = fade * 0.82;
      if (ud.trailMat) ud.trailMat.opacity = fade * 0.52;
      if (ud.rimTorus) ud.rimTorus.rotation.z = this.elapsed * 3.2;
      if (ud.trailTorus) ud.trailTorus.rotation.z = -this.elapsed * 2.4;
      if (ud.waveLight) ud.waveLight.intensity = fade * 36;
      this.applyEmpWavefrontHits(w, w.dist + 5.5);
      if (fade > leadStrength) {
        leadStrength = fade;
        leadDist = w.dist;
      }
      alive.push(w);
    }
    this.empWaves = alive;
    this.trench?.setEmpWaveVisual(leadDist, leadStrength, this.elapsed);
  }
  updateParticles(dt) {
    let writeP = 0;
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.releaseParticle(p);
        continue;
      }
      p.mesh.position.addScaledVector(p.vel, dt);
      p.mesh.rotation.x += dt * 7;
      p.mesh.rotation.y += dt * 5;
      const t = p.life / p.maxLife;
      p.mesh.scale.setScalar(Math.max(0.05, t));
      this.particles[writeP++] = p;
    }
    this.particles.length = writeP;
    let writeHex = 0;
    for (let i = 0; i < this.hexParticles.length; i++) {
      const hp = this.hexParticles[i];
      hp.life -= dt;
      if (hp.life <= 0) {
        this.pool.releaseHexParticleMesh(hp.mesh);
        continue;
      }
      const progress = 1 - hp.life / hp.maxLife;
      const easeIn = Math.pow(progress, 2.2);
      const dist = hp.startRadius * (1 - easeIn);
      hp.mesh.position.copy(hp.origin).addScaledVector(hp.dir, dist);
      hp.mesh.rotation.x += hp.spinX * dt;
      hp.mesh.rotation.y += hp.spinY * dt;
      hp.mesh.rotation.z += hp.spinZ * dt;
      const fade = Math.max(0.05, 1 - progress);
      hp.mesh.scale.setScalar(0.15 + fade * 1.05);
      hp.mesh.material.opacity = fade * 0.95;
      this.hexParticles[writeHex++] = hp;
    }
    this.hexParticles.length = writeHex;
  }
  spawnExplosion(pos, colorHex, count) {
    if (this.combatLightPool.length > 0) {
      const lightCol = count >= 14 ? 16743196 : colorHex;
      this.spawnCombatLight(
        pos,
        lightCol,
        count >= 14 ? 38 : 20,
        count >= 14 ? 32 : 20,
        count >= 14 ? 0.45 : 0.24
      );
    }
    const scaledCount = Math.max(2, Math.round(count * this.activeTweaks.particleScale));
    for (let i = 0; i < scaledCount; i++) {
      const mesh = this.pool.acquireParticleMesh(colorHex);
      mesh.position.copy(pos);
      const maxLife = 0.28 + Math.random() * 0.32;
      const rec = this.acquireParticleRecord(mesh, maxLife);
      rec.vel.set(
        (Math.random() - 0.5) * 24,
        (Math.random() - 0.5) * 24,
        (Math.random() - 0.5) * 24
      );
      this.particles.push(rec);
    }
  }
  computeOverclockTier(streak) {
    if (streak >= 16) return 8;
    if (streak >= 9) return 4;
    if (streak >= 4) return 2;
    return 1;
  }
  registerHit(worldPos, basePoints, isParry, customLabel) {
    const prevMult = this.multiplier;
    this.hitStreak++;
    this.multiplier = this.computeOverclockTier(this.hitStreak);
    this.maxMultiplierReached = Math.max(this.maxMultiplierReached, this.multiplier);
    this.hudDirty = true;
    const pts = basePoints * this.multiplier;
    this.addScore(pts);
    const panX = THREE22.MathUtils.clamp((worldPos.x - this.playerX) / TRENCH_HALF_W, -1, 1);
    this.audio.play("hit_confirm", 0.45, 0.05, 30, panX);
    this.audio.playStreakChime(this.hitStreak, panX);
    this.hud.triggerHitMarker();
    this.reticle3DHitTimer = 0.14;
    this.reticle3DHitGroup.visible = true;
    const screenPt = this.projectToScreen(worldPos);
    const label = customLabel ? `${customLabel} +${pts}` : `+${pts}`;
    this.hud.spawnPopup(screenPt.x, screenPt.y, label, isParry);
    if (this.multiplier > prevMult && (this.multiplier === 2 || this.multiplier === 4 || this.multiplier === 8)) {
      this.triggerVisorGlitchTierUp();
    }
  }
  triggerVisorGlitchTierUp() {
    this.glitchShaderTimer = 0.45;
    this.hud.triggerGlitchFx();
    this.audio.play("glitch_tier", 0.72);
    const label = this.multiplier >= 8 ? "MAX OVERDRIVE // 8x MULTIPLIER!" : `COMBO SURGE // ${this.multiplier}x TIER`;
    this.hud.showBanner(label, "amber", 1.8);
  }
  resetStreak() {
    if (this.multiplier >= 2) {
      this.hud.showBanner("STREAK RESET // 1x", "pink", 1);
    }
    this.hitStreak = 0;
    this.multiplier = 1;
  }
  addScore(points) {
    this.score += Math.round(points);
    if (this.score > this.highScore) {
      this.highScore = this.score;
    }
  }
  spawnEnemyShatter(pos, kind) {
    const isHeavy = kind === "sector_boss" || kind === "interceptor" || kind === "stealth" || kind === "rail_striders" || kind === "aegis_weavers" || kind === "null_siphons";
    const fragCount = kind === "sector_boss" ? 8 : isHeavy ? 6 : 5;
    this.shatter?.burst(pos, fragCount);
    if (isHeavy) {
      this.hitStopTimer = Math.max(this.hitStopTimer, kind === "sector_boss" ? 0.055 : 0.034);
      this.cameraShake = Math.max(this.cameraShake, kind === "sector_boss" ? 0.42 : 0.22);
    } else {
      this.cameraShake = Math.max(this.cameraShake, 0.1);
    }
  }
  triggerDirectionalThreatFromPos(worldPos, duration = 0.45) {
    const dx = worldPos.x - this.playerX;
    const dy = worldPos.y - this.playerY;
    if (Math.abs(dx) >= Math.abs(dy)) {
      this.cockpitHud.triggerDirectionalThreat(dx < 0 ? "left" : "right", duration);
    } else {
      this.cockpitHud.triggerDirectionalThreat(dy > 0 ? "top" : "bottom", duration);
    }
  }
  applyPlayerDamage(dmg, sourcePos) {
    this.hull = Math.max(0, this.hull - dmg);
    this.hudDirty = true;
    this.resetStreak();
    const shakeScale = THREE22.MathUtils.clamp(dmg / 22, 0.65, 1.5);
    this.cameraShake = Math.max(this.cameraShake, 0.36 * shakeScale);
    if (sourcePos) {
      const dx = sourcePos.x - this.playerX;
      const dy = sourcePos.y - this.playerY;
      const len = Math.hypot(dx, dy) || 1;
      this.shakeDirX = -dx / len * shakeScale;
      this.shakeDirY = -dy / len * shakeScale;
      this.triggerDirectionalThreatFromPos(sourcePos, 0.55);
    }
    this.glitchShaderTimer = Math.max(this.glitchShaderTimer, 0.32);
    this.hud.triggerDamageFlash();
    this.audio.play("player_damage", 0.8);
    this.triggerHaptic([30, 20, 40]);
    if (this.hull <= 0) {
      this.triggerGameOver();
    }
  }
  triggerGameOver() {
    this.screen = "gameover";
    this.levelHologram.hide();
    this.resetInputPointers();
    setTouchGamepadControls(false);
    this.hud.updateTouchZones({
      visible: false,
      aimActive: false,
      aimX: 0,
      aimY: 0,
      moveActive: false,
      moveX: 0,
      moveY: 0
    });
    this.audio.setCombatIntensity(0.15, false);
    void saveHighScore(this.highScore);
    this.hud.sync(this.buildStateSnapshot());
  }
  projectToScreen(pos) {
    const v = pos.clone().project(this.camera);
    return {
      x: (v.x + 1) * 0.5 * window.innerWidth,
      y: (1 - v.y) * 0.5 * window.innerHeight
    };
  }
  segmentSphereDistSq(a, b, c) {
    this.scratchAb.subVectors(b, a);
    const lenSq = this.scratchAb.lengthSq();
    if (lenSq < 1e-6) return a.distanceToSquared(c);
    this.scratchAc.subVectors(c, a);
    const t = Math.max(0, Math.min(1, this.scratchAc.dot(this.scratchAb) / lenSq));
    this.scratchClosest.copy(a).addScaledVector(this.scratchAb, t);
    return this.scratchClosest.distanceToSquared(c);
  }
  buildStateSnapshot() {
    let parryableAttackCount = 0;
    let parryableInWindow = false;
    for (const b of this.bolts) {
      if (!b.fromPlayer && b.parryable) {
        parryableAttackCount++;
        if (b.inParryWindow || this.isParryableInTimingWindow(b)) {
          parryableInWindow = true;
        }
      }
    }
    const activeCfg = this.levelConfigs[this.level];
    return {
      screen: this.screen,
      deviceType: this.deviceType,
      activeLevelConfig: activeCfg ? {
        levelName: activeCfg.levelName,
        poolFile: activeCfg.poolFile,
        imagesDir: activeCfg.imagesDir,
        fov: this.activeTweaks.fov,
        maxPixelRatio: this.activeTweaks.maxPixelRatio,
        trenchSpeedScale: this.activeTweaks.trenchSpeedScale,
        enemySpeedScale: this.activeTweaks.enemySpeedScale
      } : void 0,
      score: this.score,
      highScore: this.highScore,
      lives: Math.ceil(this.hull / 25),
      hull: Math.round(this.hull),
      maxHull: this.maxHull,
      shieldEnergy: Math.round(this.shieldEnergy),
      maxShieldEnergy: this.maxShieldEnergy,
      multiplier: this.multiplier,
      maxMultiplierReached: this.maxMultiplierReached,
      hitStreak: this.hitStreak,
      empCooldown: Number(this.empCooldown.toFixed(2)),
      empMaxCooldown: this.empMaxCooldown,
      dashCooldown: Number(this.dashCooldown.toFixed(2)),
      dashMaxCooldown: this.dashMaxCooldown,
      tiltEnabled: this.tiltEnabled,
      level: this.level,
      maxLevels: this.maxLevels,
      wave: this.wave,
      waveInLevel: (this.wave - 1) % this.wavesPerLevel + 1,
      wavesPerLevel: this.wavesPerLevel,
      bossActive: this.bossActive,
      hologramActive: this.levelHologram.active,
      hologramText: this.levelHologram.text,
      hologramRemaining: Number(this.levelHologram.remaining.toFixed(2)),
      enemiesRemaining: this.enemies.length + this.waveQueue.length,
      kills: this.kills,
      parries: this.parries,
      muted: this.audio.muted,
      trenchSegment: this.trench?.getCurrentSegmentType(),
      travelDistance: Number((this.trench?.getTravelDistance() ?? 0).toFixed(1)),
      parryableInWindow,
      parryableAttackCount,
      hitStopActive: this.hitStopTimer > 0,
      bucklerFlashActive: this.bucklerFlashTimer > 0,
      activeSuperBeams: this.superBeams.length,
      activeEmpWaves: this.empWaves.length,
      stunnedEnemies: this.enemies.filter((e) => e.active && e.stunTimer > 0).length,
      player: {
        x: Number(this.playerX.toFixed(3)),
        y: Number(this.playerY.toFixed(3)),
        z: 0,
        vx: Number(this.playerVx.toFixed(3)),
        vy: Number(this.playerVy.toFixed(3)),
        yaw: Number(this.camYaw.toFixed(3)),
        pitch: Number(this.camPitch.toFixed(3)),
        shieldActive: this.shieldActive,
        parryWindow: this.parryWindowTimer > 0,
        isDashing: this.dashTimer > 0,
        invulnerable: this.dashInvulnTimer > 0,
        aimNormX: Number(this.aimNormX.toFixed(4)),
        aimNormY: Number(this.aimNormY.toFixed(4)),
        gridCol: this.gridCol,
        gridRow: this.gridRow,
        gridCellSize: this.gridMetrics.cellSize,
        isFiring: this.pointerFiring || this.aimPointerId !== null || this.keys.has("KeyF"),
        shotsFired: this.shotsFired
      },
      activeEnemies: this.enemies.map((e) => ({
        id: e.id,
        kind: e.kind,
        x: Number(e.mesh.position.x.toFixed(2)),
        y: Number(e.mesh.position.y.toFixed(2)),
        z: Number(e.mesh.position.z.toFixed(2)),
        pitchDeg: Number(THREE22.MathUtils.radToDeg(e.pitchRad).toFixed(1)),
        rollDeg: Number(THREE22.MathUtils.radToDeg(e.rollRad).toFixed(1)),
        phase: e.maneuverPhase,
        inRange: this.isEnemyInEngagementRange(e),
        stunned: this.isEnemyStunned(e),
        hittable: this.isEnemyHittable(e),
        ...e.kind === "interceptor" ? { telegraphing: Boolean(e.telegraphActive) } : {}
      })),
      activeLaserArrays: this.laserArrays.map((a) => ({
        pattern: a.pattern,
        gateType: a.gateType,
        dist: Number(a.dist.toFixed(1)),
        safeCenterX: Number(a.safeCenterX.toFixed(2)),
        safeCenterY: Number(a.safeCenterY.toFixed(2)),
        resolved: a.resolved,
        ...a.gateType === "cracked_core" ? {
          breached: a.breached,
          breachPhase: a.breachPhase,
          coreHp: a.coreHp,
          coreMaxHp: a.coreMaxHp
        } : {}
      })),
      pool: this.pool?.getStats(),
      mobileFullscreen: this.mobileFullscreen?.getSnapshot(),
      mobileControls: { ...this.activeMobileControls }
    };
  }
  exposeWindowHandle() {
    const self = this;
    const handle = {
      get state() {
        return self.buildStateSnapshot();
      },
      sim(seconds) {
        const fixedDt = 1 / 60;
        let rem = Math.max(0, seconds);
        while (rem > 1e-6) {
          const stepDt = Math.min(fixedDt, rem);
          self.step(stepDt);
          rem -= stepDt;
        }
      },
      start() {
        self.startNewRun();
      },
      restart() {
        self.startNewRun();
      },
      pause() {
        self.pause();
      },
      resume() {
        self.resume();
      },
      toggleMute() {
        return self.toggleMute();
      },
      triggerEmp() {
        self.triggerEmp();
      },
      triggerDash(dx, dy) {
        return self.triggerDash(dx, dy);
      },
      spawnLaserArray(pattern, dist) {
        self.spawnLaserGrid(pattern, dist ?? 45);
      },
      spawnParryableAttack(kind, dist) {
        self.spawnParryableAttack(kind ?? "plasma_orb", dist ?? 14);
      },
      spawnInterceptor(dist) {
        self.spawnInterceptor(dist ?? 20);
      },
      spawnEnemy(kind, dist) {
        self.spawnEnemyAt(kind, dist ?? 18);
      },
      startLevel(level) {
        self.startLevel(level);
      },
      triggerSectorWarp(sector) {
        self.triggerSectorWarp(sector);
      },
      triggerUpgradeDraft() {
        self.openUpgradeDraft(null);
      },
      triggerParry() {
        self.shieldJustPressed = true;
        return self.tryTimedParry();
      },
      setAim(nx, ny) {
        self.setRawAimNorm(nx, ny);
      },
      activateSplashFullscreen() {
        return self.mobileFullscreen.activateSplashFullscreen();
      },
      enterMobileFullscreen(reason) {
        return self.mobileFullscreen.enter(reason);
      },
      exitMobileFullscreen(reason) {
        return self.mobileFullscreen.exit(reason);
      },
      toggleMobileFullscreen(reason) {
        return self.mobileFullscreen.toggle(reason);
      },
      exitFullscreenAndReturnHome(reason) {
        return self.mobileFullscreen.exitAndReturnHome(reason);
      }
    };
    window.game = handle;
  }
  render() {
    const glitchActive = this.glitchPass.uniforms.uIntensity.value > 1e-3;
    if (this.renderer.xr.isPresenting || !this.bloomPass.enabled && !glitchActive) {
      this.renderer.render(this.scene, this.camera);
    } else {
      this.composer.render();
    }
  }
  dispose() {
    this.disposed = true;
    this.renderer.setAnimationLoop(null);
    cancelAnimationFrame(this.rafId);
    this.unsubscribeAutoSave();
    this.mobileFullscreen?.dispose();
    this.trails.dispose();
    window.removeEventListener("resize", this.handleResize);
    window.removeEventListener("keydown", this.onKeyDown);
    window.removeEventListener("keyup", this.onKeyUp);
    window.removeEventListener("pointerup", this.onPointerUp);
    window.removeEventListener("pointercancel", this.onPointerCancel);
    window.removeEventListener("blur", this.onWindowBlur);
    this.unbindTiltListener();
  }
};

// levels/desktop/level1.js
var LEVEL_CONFIG = {
  "levelNumber": 1,
  "levelName": "level1",
  "title": "LEVEL 1 // ORBITAL BREACH",
  "deviceType": "desktop",
  "poolFile": "pools/pool_level1_desktop.js",
  "imagesDir": "images_level1_desktop",
  "assets": {
    "models": {
      "playerBlaster": "images_level1_desktop/models/player_blaster.glb",
      "shieldProjector": "images_level1_desktop/models/shield_projector.glb"
    },
    "textures": {
      "hullMetalMap": "images_level1_desktop/textures/hull_metal.webp",
      "hullMetalNormal": "images_level1_desktop/textures/hull_metal_normal.webp",
      "hullMetalRoughness": "images_level1_desktop/textures/hull_metal_roughness.webp",
      "trenchWallMap": "images_level1_desktop/textures/trench_wall.webp",
      "trenchWallNormal": "images_level1_desktop/textures/trench_wall_normal.webp",
      "trenchWallRoughness": "images_level1_desktop/textures/trench_wall_roughness.webp",
      "trenchFloorMap": "images_level1_desktop/textures/trench_floor.webp",
      "trenchFloorNormal": "images_level1_desktop/textures/trench_floor_normal.webp",
      "trenchFloorRoughness": "images_level1_desktop/textures/trench_floor_roughness.webp"
    }
  },
  "deviceTweaks": {
    "fov": 68,
    "maxPixelRatio": 2,
    "bloomStrength": 0.34,
    "bloomRadius": 0.32,
    "bloomThreshold": 0.9,
    "trenchSpeedScale": 1,
    "enemySpeedScale": 1,
    "aimAssistScale": 1,
    "particleScale": 1,
    "activeSegmentCount": 9,
    "segmentPoolPerType": 3,
    "laserArrayPoolPerPattern": 2,
    "fogDensity": 52e-4,
    "shadowMapSize": 1024,
    "textureSize": 1024,
    "textureQuality": 88,
    "xrMode": "none",
    "passthroughAlpha": false
  },
  "atmosphere": {
    "fogColor": 592930,
    "cyanNeon": 61695,
    "magentaNeon": 16719498,
    "amberNeon": 16758531,
    "wormholeLight": 10309341,
    "wormholeRingPrimary": 61695,
    "wormholeRingSecondary": 16719498
  },
  "enemies": {
    "regular": [
      "sentinel",
      "torpedo",
      "stealth",
      "interceptor"
    ],
    "boss": "sector_boss"
  }
};
var level1_default = LEVEL_CONFIG;

// levels/desktop/level2.js
var LEVEL_CONFIG2 = {
  "levelNumber": 2,
  "levelName": "level2",
  "title": "LEVEL 2 // PLASMA CONDUIT",
  "deviceType": "desktop",
  "poolFile": "pools/pool_level2_desktop.js",
  "imagesDir": "images_level2_desktop",
  "assets": {
    "models": {
      "playerBlaster": "images_level2_desktop/models/player_blaster.glb",
      "shieldProjector": "images_level2_desktop/models/shield_projector.glb"
    },
    "textures": {
      "hullMetalMap": "images_level2_desktop/textures/hull_metal.webp",
      "hullMetalNormal": "images_level2_desktop/textures/hull_metal_normal.webp",
      "hullMetalRoughness": "images_level2_desktop/textures/hull_metal_roughness.webp",
      "trenchWallMap": "images_level2_desktop/textures/trench_wall.webp",
      "trenchWallNormal": "images_level2_desktop/textures/trench_wall_normal.webp",
      "trenchWallRoughness": "images_level2_desktop/textures/trench_wall_roughness.webp",
      "trenchFloorMap": "images_level2_desktop/textures/trench_floor.webp",
      "trenchFloorNormal": "images_level2_desktop/textures/trench_floor_normal.webp",
      "trenchFloorRoughness": "images_level2_desktop/textures/trench_floor_roughness.webp"
    }
  },
  "deviceTweaks": {
    "fov": 68,
    "maxPixelRatio": 2,
    "bloomStrength": 0.34,
    "bloomRadius": 0.32,
    "bloomThreshold": 0.9,
    "trenchSpeedScale": 1,
    "enemySpeedScale": 1,
    "aimAssistScale": 1,
    "particleScale": 1,
    "activeSegmentCount": 9,
    "segmentPoolPerType": 3,
    "laserArrayPoolPerPattern": 2,
    "fogDensity": 52e-4,
    "shadowMapSize": 1024,
    "textureSize": 1024,
    "textureQuality": 88,
    "xrMode": "none",
    "passthroughAlpha": false
  },
  "atmosphere": {
    "fogColor": 1116710,
    "cyanNeon": 2946559,
    "magentaNeon": 12865023,
    "amberNeon": 16747546,
    "wormholeLight": 12865023,
    "wormholeRingPrimary": 12865023,
    "wormholeRingSecondary": 16747546
  },
  "enemies": {
    "regular": [
      "rail_striders",
      "aegis_weavers"
    ],
    "boss": "sector_boss"
  }
};
var level2_default = LEVEL_CONFIG2;

// levels/desktop/level3.js
var LEVEL_CONFIG3 = {
  "levelNumber": 3,
  "levelName": "level3",
  "title": "LEVEL 3 // SINGULARITY CORE",
  "deviceType": "desktop",
  "poolFile": "pools/pool_level3_desktop.js",
  "imagesDir": "images_level3_desktop",
  "assets": {
    "models": {
      "playerBlaster": "images_level3_desktop/models/player_blaster.glb",
      "shieldProjector": "images_level3_desktop/models/shield_projector.glb"
    },
    "textures": {
      "hullMetalMap": "images_level3_desktop/textures/hull_metal.webp",
      "hullMetalNormal": "images_level3_desktop/textures/hull_metal_normal.webp",
      "hullMetalRoughness": "images_level3_desktop/textures/hull_metal_roughness.webp",
      "trenchWallMap": "images_level3_desktop/textures/trench_wall.webp",
      "trenchWallNormal": "images_level3_desktop/textures/trench_wall_normal.webp",
      "trenchWallRoughness": "images_level3_desktop/textures/trench_wall_roughness.webp",
      "trenchFloorMap": "images_level3_desktop/textures/trench_floor.webp",
      "trenchFloorNormal": "images_level3_desktop/textures/trench_floor_normal.webp",
      "trenchFloorRoughness": "images_level3_desktop/textures/trench_floor_roughness.webp"
    }
  },
  "deviceTweaks": {
    "fov": 68,
    "maxPixelRatio": 2,
    "bloomStrength": 0.34,
    "bloomRadius": 0.32,
    "bloomThreshold": 0.9,
    "trenchSpeedScale": 1,
    "enemySpeedScale": 1,
    "aimAssistScale": 1,
    "particleScale": 1,
    "activeSegmentCount": 9,
    "segmentPoolPerType": 3,
    "laserArrayPoolPerPattern": 2,
    "fogDensity": 52e-4,
    "shadowMapSize": 1024,
    "textureSize": 1024,
    "textureQuality": 88,
    "xrMode": "none",
    "passthroughAlpha": false
  },
  "atmosphere": {
    "fogColor": 1575196,
    "cyanNeon": 65493,
    "magentaNeon": 16722541,
    "amberNeon": 16752155,
    "wormholeLight": 16722541,
    "wormholeRingPrimary": 16722541,
    "wormholeRingSecondary": 65493
  },
  "enemies": {
    "regular": [
      "splitter_swarms",
      "null_siphons"
    ],
    "boss": "sector_boss"
  }
};
var level3_default = LEVEL_CONFIG3;

// levels/mobile/level1.js
var LEVEL_CONFIG4 = {
  "levelNumber": 1,
  "levelName": "level1",
  "title": "LEVEL 1 // ORBITAL BREACH",
  "deviceType": "mobile",
  "poolFile": "pools/pool_level1_mobile.js",
  "imagesDir": "images_level1_mobile",
  "assets": {
    "models": {
      "playerBlaster": "images_level1_mobile/models/player_blaster.glb",
      "shieldProjector": "images_level1_mobile/models/shield_projector.glb"
    },
    "textures": {
      "hullMetalMap": "images_level1_mobile/textures/hull_metal.webp",
      "hullMetalNormal": "images_level1_mobile/textures/hull_metal_normal.webp",
      "hullMetalRoughness": "images_level1_mobile/textures/hull_metal_roughness.webp",
      "trenchWallMap": "images_level1_mobile/textures/trench_wall.webp",
      "trenchWallNormal": "images_level1_mobile/textures/trench_wall_normal.webp",
      "trenchWallRoughness": "images_level1_mobile/textures/trench_wall_roughness.webp",
      "trenchFloorMap": "images_level1_mobile/textures/trench_floor.webp",
      "trenchFloorNormal": "images_level1_mobile/textures/trench_floor_normal.webp",
      "trenchFloorRoughness": "images_level1_mobile/textures/trench_floor_roughness.webp"
    }
  },
  "deviceTweaks": {
    "fov": 72,
    "maxPixelRatio": 1,
    "bloomStrength": 0,
    "bloomRadius": 0,
    "bloomThreshold": 1,
    "trenchSpeedScale": 0.94,
    "enemySpeedScale": 0.92,
    "aimAssistScale": 1.25,
    "particleScale": 0.65,
    "activeSegmentCount": 6,
    "segmentPoolPerType": 3,
    "laserArrayPoolPerPattern": 2,
    "fogDensity": 64e-4,
    "shadowMapSize": 0,
    "textureSize": 512,
    "textureQuality": 84,
    "xrMode": "none",
    "passthroughAlpha": false
  },
  "atmosphere": {
    "fogColor": 592930,
    "cyanNeon": 61695,
    "magentaNeon": 16719498,
    "amberNeon": 16758531,
    "wormholeLight": 10309341,
    "wormholeRingPrimary": 61695,
    "wormholeRingSecondary": 16719498
  },
  "enemies": {
    "regular": [
      "sentinel",
      "torpedo",
      "stealth",
      "interceptor"
    ],
    "boss": "sector_boss"
  },
  "mobileFullscreen": {
    "enabled": true,
    "autoFullscreenOnSplash": true,
    "autoFullscreenOnLaunch": true,
    "exitOnXButton": true,
    "xButtonReturnUrl": "https://calmchessgames.com",
    "swipeLeftTogglesFullscreen": true
  },
  "mobileControls": {
    "tapLowerLeftPadTriggersParry": true,
    "tapOutsidePadsTriggersEmp": true,
    "tiltLeftRightMovesPlayer": true,
    "tiltUpDownMovesPlayer": true,
    "tiltVerticalMaxSpeed": 16,
    "tiltVerticalResponseRate": 12,
    "tiltVerticalDeadzoneDeg": 3.5,
    "tiltVerticalFullAngleDeg": 15
  }
};
var level1_default2 = LEVEL_CONFIG4;

// levels/mobile/level2.js
var LEVEL_CONFIG5 = {
  "levelNumber": 2,
  "levelName": "level2",
  "title": "LEVEL 2 // PLASMA CONDUIT",
  "deviceType": "mobile",
  "poolFile": "pools/pool_level2_mobile.js",
  "imagesDir": "images_level2_mobile",
  "assets": {
    "models": {
      "playerBlaster": "images_level2_mobile/models/player_blaster.glb",
      "shieldProjector": "images_level2_mobile/models/shield_projector.glb"
    },
    "textures": {
      "hullMetalMap": "images_level2_mobile/textures/hull_metal.webp",
      "hullMetalNormal": "images_level2_mobile/textures/hull_metal_normal.webp",
      "hullMetalRoughness": "images_level2_mobile/textures/hull_metal_roughness.webp",
      "trenchWallMap": "images_level2_mobile/textures/trench_wall.webp",
      "trenchWallNormal": "images_level2_mobile/textures/trench_wall_normal.webp",
      "trenchWallRoughness": "images_level2_mobile/textures/trench_wall_roughness.webp",
      "trenchFloorMap": "images_level2_mobile/textures/trench_floor.webp",
      "trenchFloorNormal": "images_level2_mobile/textures/trench_floor_normal.webp",
      "trenchFloorRoughness": "images_level2_mobile/textures/trench_floor_roughness.webp"
    }
  },
  "deviceTweaks": {
    "fov": 72,
    "maxPixelRatio": 1,
    "bloomStrength": 0,
    "bloomRadius": 0,
    "bloomThreshold": 1,
    "trenchSpeedScale": 0.94,
    "enemySpeedScale": 0.92,
    "aimAssistScale": 1.25,
    "particleScale": 0.65,
    "activeSegmentCount": 6,
    "segmentPoolPerType": 3,
    "laserArrayPoolPerPattern": 2,
    "fogDensity": 64e-4,
    "shadowMapSize": 0,
    "textureSize": 512,
    "textureQuality": 84,
    "xrMode": "none",
    "passthroughAlpha": false
  },
  "atmosphere": {
    "fogColor": 1116710,
    "cyanNeon": 2946559,
    "magentaNeon": 12865023,
    "amberNeon": 16747546,
    "wormholeLight": 12865023,
    "wormholeRingPrimary": 12865023,
    "wormholeRingSecondary": 16747546
  },
  "enemies": {
    "regular": [
      "rail_striders",
      "aegis_weavers"
    ],
    "boss": "sector_boss"
  },
  "mobileFullscreen": {
    "enabled": true,
    "autoFullscreenOnSplash": true,
    "autoFullscreenOnLaunch": true,
    "exitOnXButton": true,
    "xButtonReturnUrl": "https://calmchessgames.com",
    "swipeLeftTogglesFullscreen": true
  },
  "mobileControls": {
    "tapLowerLeftPadTriggersParry": true,
    "tapOutsidePadsTriggersEmp": true,
    "tiltLeftRightMovesPlayer": true,
    "tiltUpDownMovesPlayer": true,
    "tiltVerticalMaxSpeed": 17.5,
    "tiltVerticalResponseRate": 12.5,
    "tiltVerticalDeadzoneDeg": 3.5,
    "tiltVerticalFullAngleDeg": 15
  }
};
var level2_default2 = LEVEL_CONFIG5;

// levels/mobile/level3.js
var LEVEL_CONFIG6 = {
  "levelNumber": 3,
  "levelName": "level3",
  "title": "LEVEL 3 // SINGULARITY CORE",
  "deviceType": "mobile",
  "poolFile": "pools/pool_level3_mobile.js",
  "imagesDir": "images_level3_mobile",
  "assets": {
    "models": {
      "playerBlaster": "images_level3_mobile/models/player_blaster.glb",
      "shieldProjector": "images_level3_mobile/models/shield_projector.glb"
    },
    "textures": {
      "hullMetalMap": "images_level3_mobile/textures/hull_metal.webp",
      "hullMetalNormal": "images_level3_mobile/textures/hull_metal_normal.webp",
      "hullMetalRoughness": "images_level3_mobile/textures/hull_metal_roughness.webp",
      "trenchWallMap": "images_level3_mobile/textures/trench_wall.webp",
      "trenchWallNormal": "images_level3_mobile/textures/trench_wall_normal.webp",
      "trenchWallRoughness": "images_level3_mobile/textures/trench_wall_roughness.webp",
      "trenchFloorMap": "images_level3_mobile/textures/trench_floor.webp",
      "trenchFloorNormal": "images_level3_mobile/textures/trench_floor_normal.webp",
      "trenchFloorRoughness": "images_level3_mobile/textures/trench_floor_roughness.webp"
    }
  },
  "deviceTweaks": {
    "fov": 72,
    "maxPixelRatio": 1,
    "bloomStrength": 0,
    "bloomRadius": 0,
    "bloomThreshold": 1,
    "trenchSpeedScale": 0.94,
    "enemySpeedScale": 0.92,
    "aimAssistScale": 1.25,
    "particleScale": 0.65,
    "activeSegmentCount": 6,
    "segmentPoolPerType": 3,
    "laserArrayPoolPerPattern": 2,
    "fogDensity": 64e-4,
    "shadowMapSize": 0,
    "textureSize": 512,
    "textureQuality": 84,
    "xrMode": "none",
    "passthroughAlpha": false
  },
  "atmosphere": {
    "fogColor": 1575196,
    "cyanNeon": 65493,
    "magentaNeon": 16722541,
    "amberNeon": 16752155,
    "wormholeLight": 16722541,
    "wormholeRingPrimary": 16722541,
    "wormholeRingSecondary": 65493
  },
  "enemies": {
    "regular": [
      "splitter_swarms",
      "null_siphons"
    ],
    "boss": "sector_boss"
  },
  "mobileFullscreen": {
    "enabled": true,
    "autoFullscreenOnSplash": true,
    "autoFullscreenOnLaunch": true,
    "exitOnXButton": true,
    "xButtonReturnUrl": "https://calmchessgames.com",
    "swipeLeftTogglesFullscreen": true
  },
  "mobileControls": {
    "tapLowerLeftPadTriggersParry": true,
    "tapOutsidePadsTriggersEmp": true,
    "tiltLeftRightMovesPlayer": true,
    "tiltUpDownMovesPlayer": true,
    "tiltVerticalMaxSpeed": 19,
    "tiltVerticalResponseRate": 13,
    "tiltVerticalDeadzoneDeg": 3.5,
    "tiltVerticalFullAngleDeg": 15
  }
};
var level3_default2 = LEVEL_CONFIG6;

// levels/vr/level1.js
var LEVEL_CONFIG7 = {
  "levelNumber": 1,
  "levelName": "level1",
  "title": "LEVEL 1 // ORBITAL BREACH",
  "deviceType": "vr",
  "poolFile": "pools/pool_level1_vr.js",
  "imagesDir": "images_level1_vr",
  "assets": {
    "models": {
      "playerBlaster": "images_level1_vr/models/player_blaster.glb",
      "shieldProjector": "images_level1_vr/models/shield_projector.glb"
    },
    "textures": {
      "hullMetalMap": "images_level1_vr/textures/hull_metal.webp",
      "hullMetalNormal": "images_level1_vr/textures/hull_metal_normal.webp",
      "hullMetalRoughness": "images_level1_vr/textures/hull_metal_roughness.webp",
      "trenchWallMap": "images_level1_vr/textures/trench_wall.webp",
      "trenchWallNormal": "images_level1_vr/textures/trench_wall_normal.webp",
      "trenchWallRoughness": "images_level1_vr/textures/trench_wall_roughness.webp",
      "trenchFloorMap": "images_level1_vr/textures/trench_floor.webp",
      "trenchFloorNormal": "images_level1_vr/textures/trench_floor_normal.webp",
      "trenchFloorRoughness": "images_level1_vr/textures/trench_floor_roughness.webp"
    }
  },
  "deviceTweaks": {
    "fov": 90,
    "maxPixelRatio": 1.5,
    "bloomStrength": 0.24,
    "bloomRadius": 0.3,
    "bloomThreshold": 0.9,
    "trenchSpeedScale": 0.88,
    "enemySpeedScale": 0.9,
    "aimAssistScale": 1.15,
    "particleScale": 0.85,
    "activeSegmentCount": 8,
    "segmentPoolPerType": 3,
    "laserArrayPoolPerPattern": 2,
    "fogDensity": 48e-4,
    "shadowMapSize": 512,
    "textureSize": 1024,
    "textureQuality": 86,
    "xrMode": "immersive-vr",
    "passthroughAlpha": false
  },
  "atmosphere": {
    "fogColor": 592930,
    "cyanNeon": 61695,
    "magentaNeon": 16719498,
    "amberNeon": 16758531,
    "wormholeLight": 10309341,
    "wormholeRingPrimary": 61695,
    "wormholeRingSecondary": 16719498
  },
  "enemies": {
    "regular": [
      "sentinel",
      "torpedo",
      "stealth",
      "interceptor"
    ],
    "boss": "sector_boss"
  }
};
var level1_default3 = LEVEL_CONFIG7;

// levels/vr/level2.js
var LEVEL_CONFIG8 = {
  "levelNumber": 2,
  "levelName": "level2",
  "title": "LEVEL 2 // PLASMA CONDUIT",
  "deviceType": "vr",
  "poolFile": "pools/pool_level2_vr.js",
  "imagesDir": "images_level2_vr",
  "assets": {
    "models": {
      "playerBlaster": "images_level2_vr/models/player_blaster.glb",
      "shieldProjector": "images_level2_vr/models/shield_projector.glb"
    },
    "textures": {
      "hullMetalMap": "images_level2_vr/textures/hull_metal.webp",
      "hullMetalNormal": "images_level2_vr/textures/hull_metal_normal.webp",
      "hullMetalRoughness": "images_level2_vr/textures/hull_metal_roughness.webp",
      "trenchWallMap": "images_level2_vr/textures/trench_wall.webp",
      "trenchWallNormal": "images_level2_vr/textures/trench_wall_normal.webp",
      "trenchWallRoughness": "images_level2_vr/textures/trench_wall_roughness.webp",
      "trenchFloorMap": "images_level2_vr/textures/trench_floor.webp",
      "trenchFloorNormal": "images_level2_vr/textures/trench_floor_normal.webp",
      "trenchFloorRoughness": "images_level2_vr/textures/trench_floor_roughness.webp"
    }
  },
  "deviceTweaks": {
    "fov": 90,
    "maxPixelRatio": 1.5,
    "bloomStrength": 0.24,
    "bloomRadius": 0.3,
    "bloomThreshold": 0.9,
    "trenchSpeedScale": 0.88,
    "enemySpeedScale": 0.9,
    "aimAssistScale": 1.15,
    "particleScale": 0.85,
    "activeSegmentCount": 8,
    "segmentPoolPerType": 3,
    "laserArrayPoolPerPattern": 2,
    "fogDensity": 48e-4,
    "shadowMapSize": 512,
    "textureSize": 1024,
    "textureQuality": 86,
    "xrMode": "immersive-vr",
    "passthroughAlpha": false
  },
  "atmosphere": {
    "fogColor": 1116710,
    "cyanNeon": 2946559,
    "magentaNeon": 12865023,
    "amberNeon": 16747546,
    "wormholeLight": 12865023,
    "wormholeRingPrimary": 12865023,
    "wormholeRingSecondary": 16747546
  },
  "enemies": {
    "regular": [
      "rail_striders",
      "aegis_weavers"
    ],
    "boss": "sector_boss"
  }
};
var level2_default3 = LEVEL_CONFIG8;

// levels/vr/level3.js
var LEVEL_CONFIG9 = {
  "levelNumber": 3,
  "levelName": "level3",
  "title": "LEVEL 3 // SINGULARITY CORE",
  "deviceType": "vr",
  "poolFile": "pools/pool_level3_vr.js",
  "imagesDir": "images_level3_vr",
  "assets": {
    "models": {
      "playerBlaster": "images_level3_vr/models/player_blaster.glb",
      "shieldProjector": "images_level3_vr/models/shield_projector.glb"
    },
    "textures": {
      "hullMetalMap": "images_level3_vr/textures/hull_metal.webp",
      "hullMetalNormal": "images_level3_vr/textures/hull_metal_normal.webp",
      "hullMetalRoughness": "images_level3_vr/textures/hull_metal_roughness.webp",
      "trenchWallMap": "images_level3_vr/textures/trench_wall.webp",
      "trenchWallNormal": "images_level3_vr/textures/trench_wall_normal.webp",
      "trenchWallRoughness": "images_level3_vr/textures/trench_wall_roughness.webp",
      "trenchFloorMap": "images_level3_vr/textures/trench_floor.webp",
      "trenchFloorNormal": "images_level3_vr/textures/trench_floor_normal.webp",
      "trenchFloorRoughness": "images_level3_vr/textures/trench_floor_roughness.webp"
    }
  },
  "deviceTweaks": {
    "fov": 90,
    "maxPixelRatio": 1.5,
    "bloomStrength": 0.24,
    "bloomRadius": 0.3,
    "bloomThreshold": 0.9,
    "trenchSpeedScale": 0.88,
    "enemySpeedScale": 0.9,
    "aimAssistScale": 1.15,
    "particleScale": 0.85,
    "activeSegmentCount": 8,
    "segmentPoolPerType": 3,
    "laserArrayPoolPerPattern": 2,
    "fogDensity": 48e-4,
    "shadowMapSize": 512,
    "textureSize": 1024,
    "textureQuality": 86,
    "xrMode": "immersive-vr",
    "passthroughAlpha": false
  },
  "atmosphere": {
    "fogColor": 1575196,
    "cyanNeon": 65493,
    "magentaNeon": 16722541,
    "amberNeon": 16752155,
    "wormholeLight": 16722541,
    "wormholeRingPrimary": 16722541,
    "wormholeRingSecondary": 65493
  },
  "enemies": {
    "regular": [
      "splitter_swarms",
      "null_siphons"
    ],
    "boss": "sector_boss"
  }
};
var level3_default3 = LEVEL_CONFIG9;

// levels/ar/level1.js
var LEVEL_CONFIG10 = {
  "levelNumber": 1,
  "levelName": "level1",
  "title": "LEVEL 1 // ORBITAL BREACH",
  "deviceType": "ar",
  "poolFile": "pools/pool_level1_ar.js",
  "imagesDir": "images_level1_ar",
  "assets": {
    "models": {
      "playerBlaster": "images_level1_ar/models/player_blaster.glb",
      "shieldProjector": "images_level1_ar/models/shield_projector.glb"
    },
    "textures": {
      "hullMetalMap": "images_level1_ar/textures/hull_metal.webp",
      "hullMetalNormal": "images_level1_ar/textures/hull_metal_normal.webp",
      "hullMetalRoughness": "images_level1_ar/textures/hull_metal_roughness.webp",
      "trenchWallMap": "images_level1_ar/textures/trench_wall.webp",
      "trenchWallNormal": "images_level1_ar/textures/trench_wall_normal.webp",
      "trenchWallRoughness": "images_level1_ar/textures/trench_wall_roughness.webp",
      "trenchFloorMap": "images_level1_ar/textures/trench_floor.webp",
      "trenchFloorNormal": "images_level1_ar/textures/trench_floor_normal.webp",
      "trenchFloorRoughness": "images_level1_ar/textures/trench_floor_roughness.webp"
    }
  },
  "deviceTweaks": {
    "fov": 76,
    "maxPixelRatio": 1.25,
    "bloomStrength": 0.18,
    "bloomRadius": 0.26,
    "bloomThreshold": 0.92,
    "trenchSpeedScale": 0.86,
    "enemySpeedScale": 0.88,
    "aimAssistScale": 1.2,
    "particleScale": 0.72,
    "activeSegmentCount": 6,
    "segmentPoolPerType": 3,
    "laserArrayPoolPerPattern": 2,
    "fogDensity": 46e-4,
    "shadowMapSize": 0,
    "textureSize": 512,
    "textureQuality": 84,
    "xrMode": "immersive-ar",
    "passthroughAlpha": true
  },
  "atmosphere": {
    "fogColor": 592930,
    "cyanNeon": 61695,
    "magentaNeon": 16719498,
    "amberNeon": 16758531,
    "wormholeLight": 10309341,
    "wormholeRingPrimary": 61695,
    "wormholeRingSecondary": 16719498
  },
  "enemies": {
    "regular": [
      "sentinel",
      "torpedo",
      "stealth",
      "interceptor"
    ],
    "boss": "sector_boss"
  }
};
var level1_default4 = LEVEL_CONFIG10;

// levels/ar/level2.js
var LEVEL_CONFIG11 = {
  "levelNumber": 2,
  "levelName": "level2",
  "title": "LEVEL 2 // PLASMA CONDUIT",
  "deviceType": "ar",
  "poolFile": "pools/pool_level2_ar.js",
  "imagesDir": "images_level2_ar",
  "assets": {
    "models": {
      "playerBlaster": "images_level2_ar/models/player_blaster.glb",
      "shieldProjector": "images_level2_ar/models/shield_projector.glb"
    },
    "textures": {
      "hullMetalMap": "images_level2_ar/textures/hull_metal.webp",
      "hullMetalNormal": "images_level2_ar/textures/hull_metal_normal.webp",
      "hullMetalRoughness": "images_level2_ar/textures/hull_metal_roughness.webp",
      "trenchWallMap": "images_level2_ar/textures/trench_wall.webp",
      "trenchWallNormal": "images_level2_ar/textures/trench_wall_normal.webp",
      "trenchWallRoughness": "images_level2_ar/textures/trench_wall_roughness.webp",
      "trenchFloorMap": "images_level2_ar/textures/trench_floor.webp",
      "trenchFloorNormal": "images_level2_ar/textures/trench_floor_normal.webp",
      "trenchFloorRoughness": "images_level2_ar/textures/trench_floor_roughness.webp"
    }
  },
  "deviceTweaks": {
    "fov": 76,
    "maxPixelRatio": 1.25,
    "bloomStrength": 0.18,
    "bloomRadius": 0.26,
    "bloomThreshold": 0.92,
    "trenchSpeedScale": 0.86,
    "enemySpeedScale": 0.88,
    "aimAssistScale": 1.2,
    "particleScale": 0.72,
    "activeSegmentCount": 6,
    "segmentPoolPerType": 3,
    "laserArrayPoolPerPattern": 2,
    "fogDensity": 46e-4,
    "shadowMapSize": 0,
    "textureSize": 512,
    "textureQuality": 84,
    "xrMode": "immersive-ar",
    "passthroughAlpha": true
  },
  "atmosphere": {
    "fogColor": 1116710,
    "cyanNeon": 2946559,
    "magentaNeon": 12865023,
    "amberNeon": 16747546,
    "wormholeLight": 12865023,
    "wormholeRingPrimary": 12865023,
    "wormholeRingSecondary": 16747546
  },
  "enemies": {
    "regular": [
      "rail_striders",
      "aegis_weavers"
    ],
    "boss": "sector_boss"
  }
};
var level2_default4 = LEVEL_CONFIG11;

// levels/ar/level3.js
var LEVEL_CONFIG12 = {
  "levelNumber": 3,
  "levelName": "level3",
  "title": "LEVEL 3 // SINGULARITY CORE",
  "deviceType": "ar",
  "poolFile": "pools/pool_level3_ar.js",
  "imagesDir": "images_level3_ar",
  "assets": {
    "models": {
      "playerBlaster": "images_level3_ar/models/player_blaster.glb",
      "shieldProjector": "images_level3_ar/models/shield_projector.glb"
    },
    "textures": {
      "hullMetalMap": "images_level3_ar/textures/hull_metal.webp",
      "hullMetalNormal": "images_level3_ar/textures/hull_metal_normal.webp",
      "hullMetalRoughness": "images_level3_ar/textures/hull_metal_roughness.webp",
      "trenchWallMap": "images_level3_ar/textures/trench_wall.webp",
      "trenchWallNormal": "images_level3_ar/textures/trench_wall_normal.webp",
      "trenchWallRoughness": "images_level3_ar/textures/trench_wall_roughness.webp",
      "trenchFloorMap": "images_level3_ar/textures/trench_floor.webp",
      "trenchFloorNormal": "images_level3_ar/textures/trench_floor_normal.webp",
      "trenchFloorRoughness": "images_level3_ar/textures/trench_floor_roughness.webp"
    }
  },
  "deviceTweaks": {
    "fov": 76,
    "maxPixelRatio": 1.25,
    "bloomStrength": 0.18,
    "bloomRadius": 0.26,
    "bloomThreshold": 0.92,
    "trenchSpeedScale": 0.86,
    "enemySpeedScale": 0.88,
    "aimAssistScale": 1.2,
    "particleScale": 0.72,
    "activeSegmentCount": 6,
    "segmentPoolPerType": 3,
    "laserArrayPoolPerPattern": 2,
    "fogDensity": 46e-4,
    "shadowMapSize": 0,
    "textureSize": 512,
    "textureQuality": 84,
    "xrMode": "immersive-ar",
    "passthroughAlpha": true
  },
  "atmosphere": {
    "fogColor": 1575196,
    "cyanNeon": 65493,
    "magentaNeon": 16722541,
    "amberNeon": 16752155,
    "wormholeLight": 16722541,
    "wormholeRingPrimary": 16722541,
    "wormholeRingSecondary": 65493
  },
  "enemies": {
    "regular": [
      "splitter_swarms",
      "null_siphons"
    ],
    "boss": "sector_boss"
  }
};
var level3_default4 = LEVEL_CONFIG12;

// pools/pool_level2_desktop.js
var pool_level2_desktop_exports = {};
__export(pool_level2_desktop_exports, {
  POOL_CONFIG: () => POOL_CONFIG2,
  POOL_PARK_Y: () => POOL_PARK_Y,
  createLevelPool: () => createLevelPool2,
  default: () => pool_level2_desktop_default,
  setEnemyOpacity: () => setEnemyOpacity
});
var POOL_CONFIG2 = {
  "levelNumber": 2,
  "levelName": "level2",
  "deviceType": "desktop",
  "poolFile": "pools/pool_level2_desktop.js",
  "imagesDir": "images_level2_desktop",
  "separatePools": true,
  "fovCullingEnabled": true,
  "sfxCycleOnPool": true,
  "vfxCycleOnPool": true,
  "enemySpeedScale": 1,
  "characterCounts": {
    "rail_striders": 10,
    "aegis_weavers": 8,
    "sector_boss": 2
  },
  "projectileCounts": {
    "playerBolt": 128,
    "parryBolt": 40,
    "enemyBolt": 80,
    "enemyRing": 36,
    "parryTimingRing": 48,
    "superCyanBeam": 16,
    "particle": 280,
    "hexParticle": 96,
    "empWave": 6
  },
  "environmentCounts": {
    "activeSegmentCount": 9,
    "segmentPoolPerType": 3,
    "laserArrayPoolPerPattern": 2,
    "environmentProps": 6
  },
  "projectilePalette": {
    "playerBolt": 2946559,
    "parryBolt": 62975,
    "enemyBolt": 14239471,
    "enemyRingOuter": 12865023,
    "enemyRingInner": 16109822
  }
};
function createLevelPool2(scene, assets, options = {}) {
  return new LevelPoolManager(scene, assets, POOL_CONFIG2, options);
}
var pool_level2_desktop_default = createLevelPool2;

// pools/pool_level3_desktop.js
var pool_level3_desktop_exports = {};
__export(pool_level3_desktop_exports, {
  POOL_CONFIG: () => POOL_CONFIG3,
  POOL_PARK_Y: () => POOL_PARK_Y,
  createLevelPool: () => createLevelPool3,
  default: () => pool_level3_desktop_default,
  setEnemyOpacity: () => setEnemyOpacity
});
var POOL_CONFIG3 = {
  "levelNumber": 3,
  "levelName": "level3",
  "deviceType": "desktop",
  "poolFile": "pools/pool_level3_desktop.js",
  "imagesDir": "images_level3_desktop",
  "separatePools": true,
  "fovCullingEnabled": true,
  "sfxCycleOnPool": true,
  "vfxCycleOnPool": true,
  "enemySpeedScale": 1,
  "characterCounts": {
    "splitter_swarms": 12,
    "null_siphons": 8,
    "sector_boss": 2
  },
  "projectileCounts": {
    "playerBolt": 128,
    "parryBolt": 40,
    "enemyBolt": 80,
    "enemyRing": 36,
    "parryTimingRing": 48,
    "superCyanBeam": 16,
    "particle": 280,
    "hexParticle": 96,
    "empWave": 6
  },
  "environmentCounts": {
    "activeSegmentCount": 9,
    "segmentPoolPerType": 3,
    "laserArrayPoolPerPattern": 2,
    "environmentProps": 6
  },
  "projectilePalette": {
    "playerBolt": 65493,
    "parryBolt": 5568255,
    "enemyBolt": 16722541,
    "enemyRingOuter": 16722541,
    "enemyRingInner": 16761556
  }
};
function createLevelPool3(scene, assets, options = {}) {
  return new LevelPoolManager(scene, assets, POOL_CONFIG3, options);
}
var pool_level3_desktop_default = createLevelPool3;

// pools/pool_level1_mobile.js
var pool_level1_mobile_exports = {};
__export(pool_level1_mobile_exports, {
  POOL_CONFIG: () => POOL_CONFIG4,
  POOL_PARK_Y: () => POOL_PARK_Y,
  createLevelPool: () => createLevelPool4,
  default: () => pool_level1_mobile_default,
  setEnemyOpacity: () => setEnemyOpacity
});
var POOL_CONFIG4 = {
  "levelNumber": 1,
  "levelName": "level1",
  "deviceType": "mobile",
  "poolFile": "pools/pool_level1_mobile.js",
  "imagesDir": "images_level1_mobile",
  "separatePools": true,
  "fovCullingEnabled": true,
  "sfxCycleOnPool": true,
  "vfxCycleOnPool": true,
  "enemySpeedScale": 0.92,
  "characterCounts": {
    "sentinel": 12,
    "torpedo": 10,
    "stealth": 8,
    "interceptor": 6,
    "sector_boss": 2
  },
  "projectileCounts": {
    "playerBolt": 96,
    "parryBolt": 32,
    "enemyBolt": 64,
    "enemyRing": 28,
    "parryTimingRing": 36,
    "superCyanBeam": 12,
    "particle": 220,
    "hexParticle": 72,
    "empWave": 6
  },
  "environmentCounts": {
    "activeSegmentCount": 6,
    "segmentPoolPerType": 3,
    "laserArrayPoolPerPattern": 2,
    "environmentProps": 4
  },
  "projectilePalette": {
    "playerBolt": 61695,
    "parryBolt": 62975,
    "enemyBolt": 16719615,
    "enemyRingOuter": 16719615,
    "enemyRingInner": 16765183
  }
};
function createLevelPool4(scene, assets, options = {}) {
  return new LevelPoolManager(scene, assets, POOL_CONFIG4, options);
}
var pool_level1_mobile_default = createLevelPool4;

// pools/pool_level2_mobile.js
var pool_level2_mobile_exports = {};
__export(pool_level2_mobile_exports, {
  POOL_CONFIG: () => POOL_CONFIG5,
  POOL_PARK_Y: () => POOL_PARK_Y,
  createLevelPool: () => createLevelPool5,
  default: () => pool_level2_mobile_default,
  setEnemyOpacity: () => setEnemyOpacity
});
var POOL_CONFIG5 = {
  "levelNumber": 2,
  "levelName": "level2",
  "deviceType": "mobile",
  "poolFile": "pools/pool_level2_mobile.js",
  "imagesDir": "images_level2_mobile",
  "separatePools": true,
  "fovCullingEnabled": true,
  "sfxCycleOnPool": true,
  "vfxCycleOnPool": true,
  "enemySpeedScale": 0.92,
  "characterCounts": {
    "rail_striders": 10,
    "aegis_weavers": 8,
    "sector_boss": 2
  },
  "projectileCounts": {
    "playerBolt": 96,
    "parryBolt": 32,
    "enemyBolt": 64,
    "enemyRing": 28,
    "parryTimingRing": 36,
    "superCyanBeam": 12,
    "particle": 220,
    "hexParticle": 72,
    "empWave": 6
  },
  "environmentCounts": {
    "activeSegmentCount": 6,
    "segmentPoolPerType": 3,
    "laserArrayPoolPerPattern": 2,
    "environmentProps": 4
  },
  "projectilePalette": {
    "playerBolt": 2946559,
    "parryBolt": 62975,
    "enemyBolt": 14239471,
    "enemyRingOuter": 12865023,
    "enemyRingInner": 16109822
  }
};
function createLevelPool5(scene, assets, options = {}) {
  return new LevelPoolManager(scene, assets, POOL_CONFIG5, options);
}
var pool_level2_mobile_default = createLevelPool5;

// pools/pool_level3_mobile.js
var pool_level3_mobile_exports = {};
__export(pool_level3_mobile_exports, {
  POOL_CONFIG: () => POOL_CONFIG6,
  POOL_PARK_Y: () => POOL_PARK_Y,
  createLevelPool: () => createLevelPool6,
  default: () => pool_level3_mobile_default,
  setEnemyOpacity: () => setEnemyOpacity
});
var POOL_CONFIG6 = {
  "levelNumber": 3,
  "levelName": "level3",
  "deviceType": "mobile",
  "poolFile": "pools/pool_level3_mobile.js",
  "imagesDir": "images_level3_mobile",
  "separatePools": true,
  "fovCullingEnabled": true,
  "sfxCycleOnPool": true,
  "vfxCycleOnPool": true,
  "enemySpeedScale": 0.92,
  "characterCounts": {
    "splitter_swarms": 12,
    "null_siphons": 8,
    "sector_boss": 2
  },
  "projectileCounts": {
    "playerBolt": 96,
    "parryBolt": 32,
    "enemyBolt": 64,
    "enemyRing": 28,
    "parryTimingRing": 36,
    "superCyanBeam": 12,
    "particle": 220,
    "hexParticle": 72,
    "empWave": 6
  },
  "environmentCounts": {
    "activeSegmentCount": 6,
    "segmentPoolPerType": 3,
    "laserArrayPoolPerPattern": 2,
    "environmentProps": 4
  },
  "projectilePalette": {
    "playerBolt": 65493,
    "parryBolt": 5568255,
    "enemyBolt": 16722541,
    "enemyRingOuter": 16722541,
    "enemyRingInner": 16761556
  }
};
function createLevelPool6(scene, assets, options = {}) {
  return new LevelPoolManager(scene, assets, POOL_CONFIG6, options);
}
var pool_level3_mobile_default = createLevelPool6;

// pools/pool_level1_vr.js
var pool_level1_vr_exports = {};
__export(pool_level1_vr_exports, {
  POOL_CONFIG: () => POOL_CONFIG7,
  POOL_PARK_Y: () => POOL_PARK_Y,
  createLevelPool: () => createLevelPool7,
  default: () => pool_level1_vr_default,
  setEnemyOpacity: () => setEnemyOpacity
});
var POOL_CONFIG7 = {
  "levelNumber": 1,
  "levelName": "level1",
  "deviceType": "vr",
  "poolFile": "pools/pool_level1_vr.js",
  "imagesDir": "images_level1_vr",
  "separatePools": true,
  "fovCullingEnabled": true,
  "sfxCycleOnPool": true,
  "vfxCycleOnPool": true,
  "enemySpeedScale": 0.9,
  "characterCounts": {
    "sentinel": 12,
    "torpedo": 10,
    "stealth": 8,
    "interceptor": 6,
    "sector_boss": 2
  },
  "projectileCounts": {
    "playerBolt": 128,
    "parryBolt": 40,
    "enemyBolt": 80,
    "enemyRing": 36,
    "parryTimingRing": 48,
    "superCyanBeam": 16,
    "particle": 280,
    "hexParticle": 96,
    "empWave": 6
  },
  "environmentCounts": {
    "activeSegmentCount": 8,
    "segmentPoolPerType": 3,
    "laserArrayPoolPerPattern": 2,
    "environmentProps": 6
  },
  "projectilePalette": {
    "playerBolt": 61695,
    "parryBolt": 62975,
    "enemyBolt": 16719615,
    "enemyRingOuter": 16719615,
    "enemyRingInner": 16765183
  }
};
function createLevelPool7(scene, assets, options = {}) {
  return new LevelPoolManager(scene, assets, POOL_CONFIG7, options);
}
var pool_level1_vr_default = createLevelPool7;

// pools/pool_level2_vr.js
var pool_level2_vr_exports = {};
__export(pool_level2_vr_exports, {
  POOL_CONFIG: () => POOL_CONFIG8,
  POOL_PARK_Y: () => POOL_PARK_Y,
  createLevelPool: () => createLevelPool8,
  default: () => pool_level2_vr_default,
  setEnemyOpacity: () => setEnemyOpacity
});
var POOL_CONFIG8 = {
  "levelNumber": 2,
  "levelName": "level2",
  "deviceType": "vr",
  "poolFile": "pools/pool_level2_vr.js",
  "imagesDir": "images_level2_vr",
  "separatePools": true,
  "fovCullingEnabled": true,
  "sfxCycleOnPool": true,
  "vfxCycleOnPool": true,
  "enemySpeedScale": 0.9,
  "characterCounts": {
    "rail_striders": 10,
    "aegis_weavers": 8,
    "sector_boss": 2
  },
  "projectileCounts": {
    "playerBolt": 128,
    "parryBolt": 40,
    "enemyBolt": 80,
    "enemyRing": 36,
    "parryTimingRing": 48,
    "superCyanBeam": 16,
    "particle": 280,
    "hexParticle": 96,
    "empWave": 6
  },
  "environmentCounts": {
    "activeSegmentCount": 8,
    "segmentPoolPerType": 3,
    "laserArrayPoolPerPattern": 2,
    "environmentProps": 6
  },
  "projectilePalette": {
    "playerBolt": 2946559,
    "parryBolt": 62975,
    "enemyBolt": 14239471,
    "enemyRingOuter": 12865023,
    "enemyRingInner": 16109822
  }
};
function createLevelPool8(scene, assets, options = {}) {
  return new LevelPoolManager(scene, assets, POOL_CONFIG8, options);
}
var pool_level2_vr_default = createLevelPool8;

// pools/pool_level3_vr.js
var pool_level3_vr_exports = {};
__export(pool_level3_vr_exports, {
  POOL_CONFIG: () => POOL_CONFIG9,
  POOL_PARK_Y: () => POOL_PARK_Y,
  createLevelPool: () => createLevelPool9,
  default: () => pool_level3_vr_default,
  setEnemyOpacity: () => setEnemyOpacity
});
var POOL_CONFIG9 = {
  "levelNumber": 3,
  "levelName": "level3",
  "deviceType": "vr",
  "poolFile": "pools/pool_level3_vr.js",
  "imagesDir": "images_level3_vr",
  "separatePools": true,
  "fovCullingEnabled": true,
  "sfxCycleOnPool": true,
  "vfxCycleOnPool": true,
  "enemySpeedScale": 0.9,
  "characterCounts": {
    "splitter_swarms": 12,
    "null_siphons": 8,
    "sector_boss": 2
  },
  "projectileCounts": {
    "playerBolt": 128,
    "parryBolt": 40,
    "enemyBolt": 80,
    "enemyRing": 36,
    "parryTimingRing": 48,
    "superCyanBeam": 16,
    "particle": 280,
    "hexParticle": 96,
    "empWave": 6
  },
  "environmentCounts": {
    "activeSegmentCount": 8,
    "segmentPoolPerType": 3,
    "laserArrayPoolPerPattern": 2,
    "environmentProps": 6
  },
  "projectilePalette": {
    "playerBolt": 65493,
    "parryBolt": 5568255,
    "enemyBolt": 16722541,
    "enemyRingOuter": 16722541,
    "enemyRingInner": 16761556
  }
};
function createLevelPool9(scene, assets, options = {}) {
  return new LevelPoolManager(scene, assets, POOL_CONFIG9, options);
}
var pool_level3_vr_default = createLevelPool9;

// pools/pool_level1_ar.js
var pool_level1_ar_exports = {};
__export(pool_level1_ar_exports, {
  POOL_CONFIG: () => POOL_CONFIG10,
  POOL_PARK_Y: () => POOL_PARK_Y,
  createLevelPool: () => createLevelPool10,
  default: () => pool_level1_ar_default,
  setEnemyOpacity: () => setEnemyOpacity
});
var POOL_CONFIG10 = {
  "levelNumber": 1,
  "levelName": "level1",
  "deviceType": "ar",
  "poolFile": "pools/pool_level1_ar.js",
  "imagesDir": "images_level1_ar",
  "separatePools": true,
  "fovCullingEnabled": true,
  "sfxCycleOnPool": true,
  "vfxCycleOnPool": true,
  "enemySpeedScale": 0.88,
  "characterCounts": {
    "sentinel": 12,
    "torpedo": 10,
    "stealth": 8,
    "interceptor": 6,
    "sector_boss": 2
  },
  "projectileCounts": {
    "playerBolt": 96,
    "parryBolt": 32,
    "enemyBolt": 64,
    "enemyRing": 28,
    "parryTimingRing": 36,
    "superCyanBeam": 12,
    "particle": 220,
    "hexParticle": 72,
    "empWave": 6
  },
  "environmentCounts": {
    "activeSegmentCount": 6,
    "segmentPoolPerType": 3,
    "laserArrayPoolPerPattern": 2,
    "environmentProps": 4
  },
  "projectilePalette": {
    "playerBolt": 61695,
    "parryBolt": 62975,
    "enemyBolt": 16719615,
    "enemyRingOuter": 16719615,
    "enemyRingInner": 16765183
  }
};
function createLevelPool10(scene, assets, options = {}) {
  return new LevelPoolManager(scene, assets, POOL_CONFIG10, options);
}
var pool_level1_ar_default = createLevelPool10;

// pools/pool_level2_ar.js
var pool_level2_ar_exports = {};
__export(pool_level2_ar_exports, {
  POOL_CONFIG: () => POOL_CONFIG11,
  POOL_PARK_Y: () => POOL_PARK_Y,
  createLevelPool: () => createLevelPool11,
  default: () => pool_level2_ar_default,
  setEnemyOpacity: () => setEnemyOpacity
});
var POOL_CONFIG11 = {
  "levelNumber": 2,
  "levelName": "level2",
  "deviceType": "ar",
  "poolFile": "pools/pool_level2_ar.js",
  "imagesDir": "images_level2_ar",
  "separatePools": true,
  "fovCullingEnabled": true,
  "sfxCycleOnPool": true,
  "vfxCycleOnPool": true,
  "enemySpeedScale": 0.88,
  "characterCounts": {
    "rail_striders": 10,
    "aegis_weavers": 8,
    "sector_boss": 2
  },
  "projectileCounts": {
    "playerBolt": 96,
    "parryBolt": 32,
    "enemyBolt": 64,
    "enemyRing": 28,
    "parryTimingRing": 36,
    "superCyanBeam": 12,
    "particle": 220,
    "hexParticle": 72,
    "empWave": 6
  },
  "environmentCounts": {
    "activeSegmentCount": 6,
    "segmentPoolPerType": 3,
    "laserArrayPoolPerPattern": 2,
    "environmentProps": 4
  },
  "projectilePalette": {
    "playerBolt": 2946559,
    "parryBolt": 62975,
    "enemyBolt": 14239471,
    "enemyRingOuter": 12865023,
    "enemyRingInner": 16109822
  }
};
function createLevelPool11(scene, assets, options = {}) {
  return new LevelPoolManager(scene, assets, POOL_CONFIG11, options);
}
var pool_level2_ar_default = createLevelPool11;

// pools/pool_level3_ar.js
var pool_level3_ar_exports = {};
__export(pool_level3_ar_exports, {
  POOL_CONFIG: () => POOL_CONFIG12,
  POOL_PARK_Y: () => POOL_PARK_Y,
  createLevelPool: () => createLevelPool12,
  default: () => pool_level3_ar_default,
  setEnemyOpacity: () => setEnemyOpacity
});
var POOL_CONFIG12 = {
  "levelNumber": 3,
  "levelName": "level3",
  "deviceType": "ar",
  "poolFile": "pools/pool_level3_ar.js",
  "imagesDir": "images_level3_ar",
  "separatePools": true,
  "fovCullingEnabled": true,
  "sfxCycleOnPool": true,
  "vfxCycleOnPool": true,
  "enemySpeedScale": 0.88,
  "characterCounts": {
    "splitter_swarms": 12,
    "null_siphons": 8,
    "sector_boss": 2
  },
  "projectileCounts": {
    "playerBolt": 96,
    "parryBolt": 32,
    "enemyBolt": 64,
    "enemyRing": 28,
    "parryTimingRing": 36,
    "superCyanBeam": 12,
    "particle": 220,
    "hexParticle": 72,
    "empWave": 6
  },
  "environmentCounts": {
    "activeSegmentCount": 6,
    "segmentPoolPerType": 3,
    "laserArrayPoolPerPattern": 2,
    "environmentProps": 4
  },
  "projectilePalette": {
    "playerBolt": 65493,
    "parryBolt": 5568255,
    "enemyBolt": 16722541,
    "enemyRingOuter": 16722541,
    "enemyRingInner": 16761556
  }
};
function createLevelPool12(scene, assets, options = {}) {
  return new LevelPoolManager(scene, assets, POOL_CONFIG12, options);
}
var pool_level3_ar_default = createLevelPool12;

// src/deviceRegistry.ts
var VALID_DEVICES = /* @__PURE__ */ new Set(["desktop", "mobile", "vr", "ar"]);
var LEVELS_BY_DEVICE = {
  desktop: {
    1: level1_default,
    2: level2_default,
    3: level3_default
  },
  mobile: {
    1: level1_default2,
    2: level2_default2,
    3: level3_default2
  },
  vr: {
    1: level1_default3,
    2: level2_default3,
    3: level3_default3
  },
  ar: {
    1: level1_default4,
    2: level2_default4,
    3: level3_default4
  }
};
var POOLS_BY_DEVICE = {
  desktop: {
    1: pool_level1_desktop_exports,
    2: pool_level2_desktop_exports,
    3: pool_level3_desktop_exports
  },
  mobile: {
    1: pool_level1_mobile_exports,
    2: pool_level2_mobile_exports,
    3: pool_level3_mobile_exports
  },
  vr: {
    1: pool_level1_vr_exports,
    2: pool_level2_vr_exports,
    3: pool_level3_vr_exports
  },
  ar: {
    1: pool_level1_ar_exports,
    2: pool_level2_ar_exports,
    3: pool_level3_ar_exports
  }
};
async function checkXrSupport(mode, timeoutMs = 150) {
  if (typeof navigator === "undefined") return false;
  const xr = navigator.xr;
  if (!xr || typeof xr.isSessionSupported !== "function") {
    return false;
  }
  try {
    const result = await Promise.race([
      xr.isSessionSupported(mode),
      new Promise((resolve) => setTimeout(() => resolve(false), timeoutMs))
    ]);
    return Boolean(result);
  } catch {
    return false;
  }
}
async function detectDeviceType() {
  if (typeof window !== "undefined") {
    const params = new URLSearchParams(window.location.search);
    const override = params.get("device")?.toLowerCase();
    if (override && VALID_DEVICES.has(override)) {
      return override;
    }
  }
  const ua = typeof navigator !== "undefined" ? navigator.userAgent || "" : "";
  const arSupported = await checkXrSupport("immersive-ar");
  if (arSupported || /HoloLens|MagicLeap|VisionOS|XREAL/i.test(ua)) {
    return "ar";
  }
  const vrSupported = await checkXrSupport("immersive-vr");
  if (vrSupported || /OculusBrowser|Quest|Pico|Vive|VR\b/i.test(ua)) {
    return "vr";
  }
  const coarsePointer = typeof window !== "undefined" && Boolean(window.matchMedia?.("(pointer: coarse)").matches);
  const finePointer = typeof window !== "undefined" && Boolean(window.matchMedia?.("(pointer: fine)").matches);
  const hasTouch = typeof window !== "undefined" && ("ontouchstart" in window || typeof navigator !== "undefined" && (navigator.maxTouchPoints ?? 0) > 0);
  const mobileUa = /Android|iPhone|iPad|iPod|Mobile|IEMobile|Opera Mini/i.test(ua);
  if (mobileUa || coarsePointer || hasTouch && !finePointer) {
    return "mobile";
  }
  return "desktop";
}

// src/main.ts
var booted = false;
async function bootstrapVectorBreach(bootConfig) {
  if (booted) return;
  booted = true;
  const canvas = document.getElementById("game-canvas");
  if (!canvas) {
    throw new Error("Missing #game-canvas element");
  }
  if (document.fonts?.ready) {
    await document.fonts.ready;
  }
  const game = new VectorBreachGame(canvas, bootConfig);
  await game.init();
}
async function boot() {
  const deviceType = await detectDeviceType();
  if (typeof document !== "undefined") {
    document.documentElement.dataset.deviceType = deviceType;
    document.body?.classList.toggle("device-mobile", deviceType === "mobile");
  }
  const levels = LEVELS_BY_DEVICE[deviceType];
  const poolModules = POOLS_BY_DEVICE[deviceType];
  if (typeof window !== "undefined") {
    window.__VECTOR_BREACH_BOOT__ = {
      deviceType,
      levelPaths: {
        1: `./levels/${deviceType}/level1.js`,
        2: `./levels/${deviceType}/level2.js`,
        3: `./levels/${deviceType}/level3.js`
      },
      poolPaths: {
        1: `./pools/pool_level1_${deviceType}.js`,
        2: `./pools/pool_level2_${deviceType}.js`,
        3: `./pools/pool_level3_${deviceType}.js`
      },
      imageDirs: {
        1: levels[1].imagesDir,
        2: levels[2].imagesDir,
        3: levels[3].imagesDir
      }
    };
  }
  await bootstrapVectorBreach({
    deviceType,
    levels,
    poolModules
  });
}
if (typeof window !== "undefined") {
  window.__VECTOR_BREACH_BOOTSTRAP__ = bootstrapVectorBreach;
}
void boot();
export {
  bootstrapVectorBreach
};
