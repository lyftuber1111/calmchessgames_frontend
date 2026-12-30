export type SfxName =
  | 'laser_fire'
  | 'enemy_fire'
  | 'hit_confirm'
  | 'shield_deploy'
  | 'shield_parry'
  | 'emp_shockwave'
  | 'explosion'
  | 'player_damage'
  | 'glitch_tier'
  | 'wave_spawn'
  | 'laser_grid_hum'
  | 'thruster_dash'
  | 'ui_click';

const SFX_FILES: Record<SfxName, string> = {
  laser_fire: 'assets/audio/laser_fire.wav',
  enemy_fire: 'assets/audio/enemy_fire.wav',
  hit_confirm: 'assets/audio/hit_confirm.wav',
  shield_deploy: 'assets/audio/shield_deploy.wav',
  shield_parry: 'assets/audio/shield_parry.wav',
  emp_shockwave: 'assets/audio/emp_shockwave.wav',
  explosion: 'assets/audio/explosion.wav',
  player_damage: 'assets/audio/player_damage.wav',
  glitch_tier: 'assets/audio/glitch_tier.wav',
  wave_spawn: 'assets/audio/wave_spawn.wav',
  laser_grid_hum: 'assets/audio/laser_grid_hum.wav',
  thruster_dash: 'assets/audio/thruster_dash.wav',
  ui_click: 'assets/audio/ui_click.wav',
};

// D-minor synthwave frequencies for adaptive bassline, arpeggio, and soaring cyber lead
const BASS_NOTES = [73.42, 73.42, 58.27, 65.41]; // D2, D2, Bb1, C2
const ARP_PATTERN = [293.66, 349.23, 440.0, 523.25, 587.33, 523.25, 440.0, 349.23]; // Dm7 arp
const LEAD_NOTES = [587.33, 659.25, 698.46, 880.0, 783.99, 698.46, 659.25, 523.25];
const CHIME_SEMITONES = [0, 2, 3, 5, 7, 10, 12, 14, 15, 17, 19];

export interface SfxPlayOptions {
  volume?: number;
  pitchJitter?: number;
  minIntervalMs?: number;
  panX?: number;
  pitchBias?: number;
  ownerId?: string;
  loop?: boolean;
}

interface TrackedSfxVoice {
  src: AudioBufferSourceNode;
  gain: GainNode;
  ownerId: string | null;
}

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicBusGain: GainNode | null = null;
  private bgmGain: GainNode | null = null;
  private bgmFilter: BiquadFilterNode | null = null;
  private bgmSource: AudioBufferSourceNode | null = null;
  private bgmBuffer: AudioBuffer | null = null;
  private analyser: AnalyserNode | null = null;
  private freqBins: Uint8Array<ArrayBuffer> | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private buffers = new Map<SfxName, AudioBuffer>();
  private loadingPromise: Promise<void> | null = null;
  private unlocked = false;
  private _muted = false;
  private _musicMuted = false;
  private bgmStarted = false;
  private lastPlayedAt = new Map<SfxName, number>();

  // Pool-aware SFX owner tracking: parked pool items have their owners disabled & active voices stopped immediately
  private activeVoices = new Set<TrackedSfxVoice>();
  private voicesByOwner = new Map<string, Set<TrackedSfxVoice>>();
  private disabledOwners = new Set<string>();
  private maxConcurrentVoices = 20;

  // Adaptive synthwave layer sequencer state
  private seqTimer: number | null = null;
  private seqStep = 0;
  private combatActive = false;
  private currentIntensity = 0.25;
  private bossMode = false;
  private lowHullTension = false;
  private smoothBeat = 0;
  private lastFlybyAt = 0;

  setDeviceProfile(deviceType: string): void {
    // Keep Web Audio voice concurrency tight on mobile/AR to eliminate audio-thread jank during rapid fire
    this.maxConcurrentVoices = deviceType === 'mobile' || deviceType === 'ar' ? 12 : 24;
  }

  /**
   * Enables or disables SFX for a pooled entity/environment/projectile owner.
   * When disabled (parked in pool / exited FOV), any playing or looping SFX owned by it is immediately shut off.
   */
  setOwnerSfxEnabled(ownerId: string | null | undefined, enabled: boolean): void {
    if (!ownerId) return;
    if (enabled) {
      this.disabledOwners.delete(ownerId);
    } else {
      this.disabledOwners.add(ownerId);
      this.stopOwnerSfx(ownerId);
    }
  }

  isOwnerSfxEnabled(ownerId: string | null | undefined): boolean {
    if (!ownerId) return true;
    return !this.disabledOwners.has(ownerId);
  }

  stopOwnerSfx(ownerId: string | null | undefined): void {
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
        // already stopped
      }
      this.cleanupVoice(voice);
    }
    this.voicesByOwner.delete(ownerId);
  }

  stopAllPooledSfx(): void {
    for (const ownerId of [...this.voicesByOwner.keys()]) {
      this.stopOwnerSfx(ownerId);
    }
  }

  getActiveVoiceCount(): number {
    return this.activeVoices.size;
  }

  private cleanupVoice(voice: TrackedSfxVoice): void {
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

  get muted(): boolean {
    return this._muted;
  }

  get musicMuted(): boolean {
    return this._musicMuted;
  }

  setMuted(muted: boolean): void {
    this._muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.85, this.ctx.currentTime, 0.03);
    }
  }

  setMusicMuted(muted: boolean): void {
    this._musicMuted = muted;
    if (this.musicBusGain && this.ctx) {
      this.musicBusGain.gain.setTargetAtTime(muted ? 0 : 1.0, this.ctx.currentTime, 0.05);
    }
  }

  toggleMute(): boolean {
    this.setMuted(!this._muted);
    return this._muted;
  }

  unlock(): void {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this._muted ? 0 : 0.85;
      this.masterGain.connect(this.ctx.destination);

      // Dedicated music bus with real-time FFT AnalyserNode driving 3D shader pulses
      this.musicBusGain = this.ctx.createGain();
      this.musicBusGain.gain.value = this._musicMuted ? 0 : 1.0;

      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 256;
      this.analyser.smoothingTimeConstant = 0.72;
      this.freqBins = new Uint8Array(new ArrayBuffer(this.analyser.frequencyBinCount));

      this.musicBusGain.connect(this.analyser);
      this.analyser.connect(this.masterGain);

      this.bgmFilter = this.ctx.createBiquadFilter();
      this.bgmFilter.type = 'lowpass';
      this.bgmFilter.frequency.value = 1400;
      this.bgmFilter.Q.value = 1.4;

      this.bgmGain = this.ctx.createGain();
      this.bgmGain.gain.value = 0.28;
      this.bgmFilter.connect(this.bgmGain);
      this.bgmGain.connect(this.musicBusGain);

      // Pre-build reusable white noise buffer for adaptive drums, tension risers, & stereo flybys
      const sr = this.ctx.sampleRate;
      this.noiseBuffer = this.ctx.createBuffer(1, sr * 1.5, sr);
      const ch = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < ch.length; i++) {
        ch[i] = Math.random() * 2 - 1;
      }

      this.startAdaptiveSequencer();
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    this.unlocked = true;

    if (!this.loadingPromise) {
      this.loadingPromise = this.preloadAll();
    }
    this.tryStartBgm();
  }

  private async preloadAll(): Promise<void> {
    if (!this.ctx) return;
    const ctx = this.ctx;

    const loadBuffer = async (url: string): Promise<AudioBuffer | null> => {
      try {
        const res = await fetch(url);
        if (!res.ok) return null;
        const arr = await res.arrayBuffer();
        return await ctx.decodeAudioData(arr);
      } catch {
        return null;
      }
    };

    const bgmPromise = loadBuffer('assets/audio/synthwave_bgm.mp3').then((buf) => {
      if (buf) {
        this.bgmBuffer = buf;
        this.tryStartBgm();
      }
    });

    const sfxPromises = (Object.entries(SFX_FILES) as [SfxName, string][]).map(
      async ([name, url]) => {
        const buf = await loadBuffer(url);
        if (buf) this.buffers.set(name, buf);
      }
    );

    await Promise.all([bgmPromise, ...sfxPromises]);
  }

  private tryStartBgm(): void {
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
      // ignore
    }
  }

  /**
   * Layered adaptive synthwave engine (132 BPM 16th-note pulse):
   * - Always: dark-synth bassline + repeating melodic arpeggio
   * - Combat intensity climb: driving punchy kick & hats
   * - Boss or high intensity: soaring cyber lead
   * - Boss or Hull < 25%: filtered rising tension sweep
   */
  private startAdaptiveSequencer(): void {
    if (this.seqTimer !== null) return;
    const stepMs = Math.round((60 / 132 / 4) * 1000); // ~113ms per 16th note
    this.seqTimer = window.setInterval(() => {
      if (!this.ctx || !this.musicBusGain || this._muted || this._musicMuted || !this.combatActive) {
        return;
      }
      if (this.ctx.state !== 'running') return;
      this.triggerAdaptiveStep(this.seqStep++);
    }, stepMs);
  }

  private triggerAdaptiveStep(step: number): void {
    if (!this.ctx || !this.musicBusGain) return;
    const now = this.ctx.currentTime;
    const barIdx = Math.floor(step / 16) % BASS_NOTES.length;
    const sub = step % 16;

    // 1. Deep dark-synth bassline (8th-note pulsing sawtooth through resonant LPF)
    if (sub % 2 === 0) {
      const osc = this.ctx.createOscillator();
      const filt = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(BASS_NOTES[barIdx], now);
      filt.type = 'lowpass';
      filt.frequency.setValueAtTime(360 + this.currentIntensity * 520, now);
      filt.frequency.exponentialRampToValueAtTime(140, now + 0.14);
      gain.gain.setValueAtTime(0.11, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
      osc.connect(filt).connect(gain).connect(this.musicBusGain);
      osc.start(now);
      osc.stop(now + 0.18);
    }

    // 2. Repeating melodic synth arpeggio
    const arpFreq = ARP_PATTERN[step % ARP_PATTERN.length];
    const arpOsc = this.ctx.createOscillator();
    const arpFilt = this.ctx.createBiquadFilter();
    const arpGain = this.ctx.createGain();
    arpOsc.type = 'triangle';
    arpOsc.frequency.setValueAtTime(arpFreq, now);
    arpFilt.type = 'bandpass';
    arpFilt.frequency.setValueAtTime(900 + this.currentIntensity * 1400, now);
    arpGain.gain.setValueAtTime(0.045 + this.currentIntensity * 0.03, now);
    arpGain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    arpOsc.connect(arpFilt).connect(arpGain).connect(this.musicBusGain);
    arpOsc.start(now);
    arpOsc.stop(now + 0.12);

    // 3. Driving drums layer (kicks on 0,4,8,12 + crisp offbeat hats as intensity climbs)
    if (this.currentIntensity >= 0.32 || this.bossMode) {
      if (sub % 4 === 0) {
        const kOsc = this.ctx.createOscillator();
        const kGain = this.ctx.createGain();
        kOsc.type = 'sine';
        kOsc.frequency.setValueAtTime(135, now);
        kOsc.frequency.exponentialRampToValueAtTime(38, now + 0.12);
        kGain.gain.setValueAtTime(0.22, now);
        kGain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
        kOsc.connect(kGain).connect(this.musicBusGain);
        kOsc.start(now);
        kOsc.stop(now + 0.15);
      }
      if (sub % 4 === 2 && this.noiseBuffer) {
        const hat = this.ctx.createBufferSource();
        hat.buffer = this.noiseBuffer;
        const hp = this.ctx.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.setValueAtTime(7500, now);
        const hGain = this.ctx.createGain();
        hGain.gain.setValueAtTime(0.045, now);
        hGain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
        hat.connect(hp).connect(hGain).connect(this.musicBusGain);
        hat.start(now);
        hat.stop(now + 0.06);
      }
    }

    // 4. Soaring cyber lead synth on high combat intensity or Sector Boss
    if ((this.bossMode || this.currentIntensity >= 0.62) && sub % 4 === 0) {
      const leadFreq = LEAD_NOTES[(step / 4) % LEAD_NOTES.length];
      const lOsc = this.ctx.createOscillator();
      const lGain = this.ctx.createGain();
      lOsc.type = 'sawtooth';
      lOsc.frequency.setValueAtTime(leadFreq, now);
      const lFilt = this.ctx.createBiquadFilter();
      lFilt.type = 'lowpass';
      lFilt.frequency.setValueAtTime(2600, now);
      lGain.gain.setValueAtTime(0.05, now);
      lGain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
      lOsc.connect(lFilt).connect(lGain).connect(this.musicBusGain);
      lOsc.start(now);
      lOsc.stop(now + 0.38);
    }

    // 5. Filtered rising tension sweep whenever Boss spawns or Hull Integrity < 25%
    if ((this.bossMode || this.lowHullTension) && sub === 0 && this.noiseBuffer) {
      const riser = this.ctx.createBufferSource();
      riser.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.Q.value = 3.2;
      bp.frequency.setValueAtTime(320, now);
      bp.frequency.exponentialRampToValueAtTime(2800, now + 1.2);
      const rGain = this.ctx.createGain();
      rGain.gain.setValueAtTime(0.005, now);
      rGain.gain.linearRampToValueAtTime(0.07, now + 1.0);
      rGain.gain.exponentialRampToValueAtTime(0.001, now + 1.25);
      riser.connect(bp).connect(rGain).connect(this.musicBusGain);
      riser.start(now);
      riser.stop(now + 1.3);
    }
  }

  /**
   * Real-time Web Audio FFT beat energy analyzer (0..1) driving shader glow pulses.
   * Calm & atmospheric in Wave 1; scales harder as enemy density and combo multipliers climb.
   */
  sampleBeatEnergy(wave: number, enemyCount: number, multiplier: number, elapsed: number): number {
    let rawEnergy = 0;
    if (this.analyser && this.freqBins && this.ctx && this.ctx.state === 'running' && !this._muted && !this._musicMuted) {
      this.analyser.getByteFrequencyData(this.freqBins);
      // Sub-bass + kick bins (0..10)
      let sum = 0;
      const count = Math.min(10, this.freqBins.length);
      for (let i = 0; i < count; i++) {
        sum += this.freqBins[i];
      }
      rawEnergy = sum / (count * 255);
    } else {
      // Smooth fallback pulse synced to 132 BPM when audio context is muted/locked
      rawEnergy = 0.35 + 0.35 * Math.pow(0.5 + 0.5 * Math.sin(elapsed * Math.PI * 2 * (132 / 60)), 2.5);
    }

    // Calm atmospheric scale in Wave 1, ramping up with enemy density & Overclock multiplier
    const waveScale = wave <= 1 && multiplier <= 1 ? 0.42 : 0.65 + Math.min(0.65, (multiplier - 1) * 0.09 + enemyCount * 0.04);
    const target = Math.min(1.25, rawEnergy * waveScale * 1.45);
    this.smoothBeat += (target - this.smoothBeat) * 0.24;
    return this.smoothBeat;
  }

  setCombatIntensity(
    intensity: number,
    activePlay: boolean,
    bossActive = false,
    lowHull = false
  ): void {
    this.combatActive = activePlay;
    this.currentIntensity = Math.max(0, Math.min(1, intensity));
    this.bossMode = bossActive;
    this.lowHullTension = lowHull;

    if (!this.ctx || !this.bgmFilter || !this.bgmGain) return;
    const now = this.ctx.currentTime;
    const clamped = this.currentIntensity;
    const cutoff = activePlay ? 1800 + clamped * 14000 : 1100;
    const vol = activePlay ? 0.28 + clamped * 0.14 : 0.18;
    this.bgmFilter.frequency.setTargetAtTime(cutoff, now, 0.18);
    this.bgmGain.gain.setTargetAtTime(vol, now, 0.18);
    if (this.bgmSource) {
      const rate = activePlay ? 1.0 + clamped * 0.05 : 0.96;
      this.bgmSource.playbackRate.setTargetAtTime(rate, now, 0.25);
    }
  }

  pulseWaveSync(): void {
    if (!this.ctx || !this.bgmFilter || !this.bgmGain) return;
    const now = this.ctx.currentTime;
    this.bgmFilter.frequency.cancelScheduledValues(now);
    this.bgmFilter.frequency.setValueAtTime(16000, now);
    this.bgmFilter.frequency.exponentialRampToValueAtTime(4200, now + 0.55);
  }

  play(
    name: SfxName,
    volume = 0.7,
    pitchJitter = 0.04,
    minIntervalMs = 25,
    panX = 0,
    pitchBias = 1.0,
    ownerId?: string,
    loop = false
  ): void {
    if (this._muted || !this.unlocked || !this.ctx || !this.masterGain) return;
    if (ownerId && this.disabledOwners.has(ownerId)) return;
    const buf = this.buffers.get(name);
    if (!buf) return;

    const nowMs = performance.now();
    const last = this.lastPlayedAt.get(name) ?? 0;
    if (!loop && nowMs - last < minIntervalMs) return;
    this.lastPlayedAt.set(name, nowMs);

    // Enforce voice budget by evicting oldest active voice if saturated (prevents mobile audio jank on rapid fire)
    if (this.activeVoices.size >= this.maxConcurrentVoices) {
      const oldest = this.activeVoices.values().next().value as TrackedSfxVoice | undefined;
      if (oldest) {
        try {
          oldest.src.stop();
        } catch {
          // ignore
        }
        this.cleanupVoice(oldest);
      }
    }

    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.loop = loop;
    const rate = Math.max(0.5, pitchBias * (1.0 + (Math.random() * 2 - 1) * pitchJitter));
    src.playbackRate.value = rate;

    const gain = this.ctx.createGain();
    gain.gain.value = volume;

    if (typeof this.ctx.createStereoPanner === 'function' && Math.abs(panX) > 0.02) {
      const panner = this.ctx.createStereoPanner();
      panner.pan.value = Math.max(-1, Math.min(1, panX));
      src.connect(gain).connect(panner).connect(this.masterGain);
    } else {
      src.connect(gain).connect(this.masterGain);
    }

    const voice: TrackedSfxVoice = { src, gain, ownerId: ownerId ?? null };
    this.activeVoices.add(voice);
    if (ownerId) {
      let ownerSet = this.voicesByOwner.get(ownerId);
      if (!ownerSet) {
        ownerSet = new Set<TrackedSfxVoice>();
        this.voicesByOwner.set(ownerId, ownerSet);
      }
      ownerSet.add(voice);
    }
    src.onended = () => {
      this.cleanupVoice(voice);
    };
    src.start(0);
  }

  playForOwner(ownerId: string, name: SfxName, opts: SfxPlayOptions = {}): void {
    if (this.disabledOwners.has(ownerId)) return;
    this.play(
      name,
      opts.volume ?? 0.7,
      opts.pitchJitter ?? 0.04,
      opts.minIntervalMs ?? 25,
      opts.panX ?? 0,
      opts.pitchBias ?? 1.0,
      ownerId,
      opts.loop ?? false
    );
  }

  /**
   * Musical hit chime that steps upward in pitch along a minor pentatonic scale during kill streaks.
   */
  playStreakChime(streak: number, panX = 0): void {
    if (this._muted || !this.unlocked || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const idx = Math.max(0, Math.min(CHIME_SEMITONES.length - 1, streak % CHIME_SEMITONES.length));
    const freq = 587.33 * Math.pow(2, CHIME_SEMITONES[idx] / 12);

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.015, now + 0.14);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);

    if (typeof this.ctx.createStereoPanner === 'function') {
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
  playParryGong(): void {
    if (this._muted || !this.unlocked || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const freqs = [220, 349.23, 554.37, 880];
    for (let i = 0; i < freqs.length; i++) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = i === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freqs[i], now);
      osc.frequency.exponentialRampToValueAtTime(freqs[i] * 0.96, now + 0.45);
      g.gain.setValueAtTime(0.12 / (i + 1), now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
      osc.connect(g).connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.5);
    }
  }

  /**
   * Left-to-right 3D stereo enemy flyby whoosh as hostiles rush past the cockpit.
   */
  playFlybyWhoosh(panX: number, ownerId?: string): void {
    if (this._muted || !this.unlocked || !this.ctx || !this.masterGain || !this.noiseBuffer) return;
    if (ownerId && this.disabledOwners.has(ownerId)) return;
    const nowMs = performance.now();
    if (nowMs - this.lastFlybyAt < 420) return;
    this.lastFlybyAt = nowMs;

    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 2.4;
    bp.frequency.setValueAtTime(420, now);
    bp.frequency.exponentialRampToValueAtTime(1650, now + 0.14);
    bp.frequency.exponentialRampToValueAtTime(240, now + 0.36);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.005, now);
    g.gain.linearRampToValueAtTime(0.16, now + 0.12);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.38);

    if (typeof this.ctx.createStereoPanner === 'function') {
      const panner = this.ctx.createStereoPanner();
      const clampedPan = Math.max(-0.95, Math.min(0.95, panX));
      panner.pan.setValueAtTime(clampedPan * 0.65, now);
      panner.pan.linearRampToValueAtTime(clampedPan, now + 0.34);
      src.connect(bp).connect(g).connect(panner).connect(this.masterGain);
    } else {
      src.connect(bp).connect(g).connect(this.masterGain);
    }

    const voice: TrackedSfxVoice = { src, gain: g, ownerId: ownerId ?? null };
    this.activeVoices.add(voice);
    if (ownerId) {
      let ownerSet = this.voicesByOwner.get(ownerId);
      if (!ownerSet) {
        ownerSet = new Set<TrackedSfxVoice>();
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
}
