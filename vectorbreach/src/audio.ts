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

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private bgmGain: GainNode | null = null;
  private bgmFilter: BiquadFilterNode | null = null;
  private bgmSource: AudioBufferSourceNode | null = null;
  private bgmBuffer: AudioBuffer | null = null;
  private buffers = new Map<SfxName, AudioBuffer>();
  private loadingPromise: Promise<void> | null = null;
  private unlocked = false;
  private _muted = false;
  private bgmStarted = false;
  private lastPlayedAt = new Map<SfxName, number>();

  get muted(): boolean {
    return this._muted;
  }

  setMuted(muted: boolean): void {
    this._muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.85, this.ctx.currentTime, 0.03);
    }
  }

  toggleMute(): boolean {
    this.setMuted(!this._muted);
    return this._muted;
  }

  unlock(): void {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this._muted ? 0 : 0.85;
      this.masterGain.connect(this.ctx.destination);

      this.bgmFilter = this.ctx.createBiquadFilter();
      this.bgmFilter.type = 'lowpass';
      this.bgmFilter.frequency.value = 1400;
      this.bgmFilter.Q.value = 1.4;

      this.bgmGain = this.ctx.createGain();
      this.bgmGain.gain.value = 0.34;
      this.bgmFilter.connect(this.bgmGain);
      this.bgmGain.connect(this.masterGain);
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

  setCombatIntensity(intensity: number, activePlay: boolean): void {
    if (!this.ctx || !this.bgmFilter || !this.bgmGain) return;
    const now = this.ctx.currentTime;
    const clamped = Math.max(0, Math.min(1, intensity));
    const cutoff = activePlay ? 1800 + clamped * 14000 : 1100;
    const vol = activePlay ? 0.34 + clamped * 0.14 : 0.22;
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

  play(name: SfxName, volume = 0.7, pitchJitter = 0.04, minIntervalMs = 25): void {
    if (this._muted || !this.unlocked || !this.ctx || !this.masterGain) return;
    const buf = this.buffers.get(name);
    if (!buf) return;

    const nowMs = performance.now();
    const last = this.lastPlayedAt.get(name) ?? 0;
    if (nowMs - last < minIntervalMs) return;
    this.lastPlayedAt.set(name, nowMs);

    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const rate = 1.0 + (Math.random() * 2 - 1) * pitchJitter;
    src.playbackRate.value = rate;

    const gain = this.ctx.createGain();
    gain.gain.value = volume;
    src.connect(gain);
    gain.connect(this.masterGain);
    src.start(0);
  }
}
