interface AcidStep {
  midi: number; // 0 = rest
  accent?: boolean;
  slide?: boolean;
}

interface LeadStep {
  midi: number; // 0 = rest
  len?: number; // length in 16th-note steps (default 1)
  accent?: boolean;
}

const midiToHz = (midi: number): number => 440 * Math.pow(2, (midi - 69) / 12);

const MASTER_GAIN = 0.94;
const SFX_GAIN = 1.05;
const BGM_GAIN_WAVE = 0.82;
const BGM_GAIN_BOSS = 0.92;
const BGM_BPM_WAVE = 126; // Prompt g: Driving dark cyberpunk/synthwave-orchestral (122-134 BPM, D minor)
const BGM_BPM_BOSS = 134;

// Heavy, driving E-Minor / E-Phrygian rolling cyberpunk synth bassline (16th-note grid, E2 = MIDI 40)
const ACID_PATTERNS: AcidStep[][] = [
  // Pattern 0: Relentless rolling octave pump (Section A)
  [
    { midi: 40, accent: true },
    { midi: 40 },
    { midi: 52, accent: true },
    { midi: 40 },
    { midi: 40 },
    { midi: 40 },
    { midi: 43, accent: true },
    { midi: 40 },
    { midi: 40, accent: true },
    { midi: 40 },
    { midi: 52, accent: true },
    { midi: 47 },
    { midi: 40 },
    { midi: 41, slide: true },
    { midi: 50, accent: true, slide: true },
    { midi: 47 },
  ],
  // Pattern 1: Aggressive cyberpunk octave bounce & Phrygian bite (Section B)
  [
    { midi: 40, accent: true },
    { midi: 52, accent: true },
    { midi: 40 },
    { midi: 43 },
    { midi: 40, accent: true },
    { midi: 40 },
    { midi: 52, accent: true, slide: true },
    { midi: 55 },
    { midi: 40, accent: true },
    { midi: 40 },
    { midi: 47, accent: true },
    { midi: 40 },
    { midi: 41, accent: true },
    { midi: 43, slide: true },
    { midi: 52, accent: true },
    { midi: 47 },
  ],
  // Pattern 2: Peak-time arcade overdrive rolling bass (Section C)
  [
    { midi: 40, accent: true },
    { midi: 40 },
    { midi: 52, accent: true },
    { midi: 55, slide: true },
    { midi: 40, accent: true },
    { midi: 47 },
    { midi: 52, accent: true },
    { midi: 40 },
    { midi: 43, accent: true },
    { midi: 40 },
    { midi: 50, accent: true, slide: true },
    { midi: 52 },
    { midi: 40 },
    { midi: 41, accent: true },
    { midi: 53, accent: true, slide: true },
    { midi: 52 },
  ],
  // Pattern 3: Boss hyper-drive rolling bass (Section D & Boss)
  [
    { midi: 40, accent: true },
    { midi: 52, slide: true },
    { midi: 55, accent: true },
    { midi: 40 },
    { midi: 40, accent: true },
    { midi: 52, accent: true },
    { midi: 53, slide: true },
    { midi: 52 },
    { midi: 40, accent: true },
    { midi: 47 },
    { midi: 59, accent: true, slide: true },
    { midi: 55 },
    { midi: 40, accent: true },
    { midi: 50, accent: true },
    { midi: 52, accent: true, slide: true },
    { midi: 47 },
  ],
];

// High-tech cyber-arcade 16th-note synth arp patterns (0 = rest)
const MINIMAL_ARP_PATTERNS: number[][] = [
  // Energetic cyber pulse (active from bar 0)
  [64, 0, 71, 67, 64, 0, 72, 71, 64, 67, 71, 0, 74, 71, 67, 71],
  // Rolling 16th modular neon sequence
  [64, 67, 71, 64, 72, 71, 67, 64, 71, 76, 71, 67, 64, 72, 71, 67],
  // Peak-time rave lead arp
  [76, 71, 72, 76, 79, 76, 72, 71, 76, 71, 74, 71, 67, 71, 76, 79],
  // Boss urgent high-energy siren arp
  [76, 79, 76, 72, 76, 83, 79, 76, 77, 76, 72, 71, 76, 79, 83, 79],
];

// Cutting high-tech arcade cyberpunk lead hooks (16-step phrases)
const ARCADE_LEAD_PATTERNS: LeadStep[][] = [
  // Pattern 0: Tight rhythmic neon hook (Section A)
  [
    { midi: 76, len: 2, accent: true },
    { midi: 0 },
    { midi: 79, len: 1 },
    { midi: 76, len: 1 },
    { midi: 0 },
    { midi: 0 },
    { midi: 71, len: 2, accent: true },
    { midi: 0 },
    { midi: 72, len: 2 },
    { midi: 0 },
    { midi: 71, len: 1 },
    { midi: 67, len: 1 },
    { midi: 71, len: 2, accent: true },
    { midi: 0 },
    { midi: 74, len: 2 },
    { midi: 0 },
  ],
  // Pattern 1: Driving cyberpunk arcade anthem (Section B)
  [
    { midi: 76, len: 2, accent: true },
    { midi: 0 },
    { midi: 79, len: 2, accent: true },
    { midi: 0 },
    { midi: 83, len: 2, accent: true },
    { midi: 0 },
    { midi: 81, len: 1 },
    { midi: 79, len: 1 },
    { midi: 76, len: 2, accent: true },
    { midi: 0 },
    { midi: 74, len: 1 },
    { midi: 76, len: 1 },
    { midi: 79, len: 2, accent: true },
    { midi: 0 },
    { midi: 74, len: 2 },
    { midi: 0 },
  ],
  // Pattern 2: Peak-time neon vector rush (Section C)
  [
    { midi: 88, len: 1, accent: true },
    { midi: 0 },
    { midi: 83, len: 1 },
    { midi: 86, len: 1, accent: true },
    { midi: 83, len: 2 },
    { midi: 0 },
    { midi: 79, len: 2, accent: true },
    { midi: 0 },
    { midi: 81, len: 1 },
    { midi: 83, len: 1, accent: true },
    { midi: 86, len: 2, accent: true },
    { midi: 0 },
    { midi: 83, len: 1 },
    { midi: 79, len: 1 },
    { midi: 76, len: 2, accent: true },
    { midi: 0 },
  ],
  // Pattern 3: Boss overdrive Phrygian assault (Section D & Boss)
  [
    { midi: 88, len: 1, accent: true },
    { midi: 88, len: 1 },
    { midi: 89, len: 1, accent: true },
    { midi: 88, len: 1 },
    { midi: 83, len: 2, accent: true },
    { midi: 0 },
    { midi: 86, len: 1, accent: true },
    { midi: 83, len: 1 },
    { midi: 84, len: 1, accent: true },
    { midi: 83, len: 1 },
    { midi: 79, len: 1, accent: true },
    { midi: 83, len: 1 },
    { midi: 88, len: 2, accent: true },
    { midi: 0 },
    { midi: 91, len: 2, accent: true },
    { midi: 0 },
  ],
];

// Techno minor/Phrygian chord voicings for syncopated power stabs (MIDI notes)
const STAB_CHORDS: [number, number, number][] = [
  [52, 55, 59], // Em
  [52, 55, 62], // Em7
  [53, 57, 60], // F (Phrygian bII tension)
  [50, 55, 59], // Em7/D
];

// Syncopated 16th-note stab triggers per bar
const STAB_STEPS_GROOVE = [0, 6, 10, 14];
const STAB_STEPS_PEAK = [0, 3, 6, 10, 14];

export class ArcadeAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private bgmBus: GainNode | null = null;
  private bgmGain: GainNode | null = null;
  private bgmFilter: BiquadFilterNode | null = null;
  private bgmDelayIn: GainNode | null = null;
  private bgmDelayNode: DelayNode | null = null;
  private acidDriveCurve: Float32Array<ArrayBuffer> | null = null;
  private kickDriveCurve: Float32Array<ArrayBuffer> | null = null;
  private sharedKickShaper: WaveShaperNode | null = null;
  private sharedAcidShaper: WaveShaperNode | null = null;
  private sharedBlasterLeftPan: StereoPannerNode | null = null;
  private sharedBlasterRightPan: StereoPannerNode | null = null;
  private sharedNoiseBuffer: AudioBuffer | null = null;

  // Rapid-fire & mobile audio-thread throttling (prevents WebAudio node floods / audio lag)
  private lastBlasterSfxTime = -1;
  private lastSpreadSfxTime = -1;
  private lastEnemyHitSfxTime = -1;
  private lastEnemyDestroySfxTime = -1;
  private lastArmorDeflectSfxTime = -1;

  private unlocked = false;
  private muted = false;

  // Procedural fast-paced cyberpunk techno BGM sequencer state
  private bgmWanted = false;
  private bgmPaused = false;
  private bgmBossMode = false;
  private bgmCombatMix = 0; // Layer 2 (Active Combat / x4+ Combo) 0..1
  private bgmCriticalTension = false; // Layer 4 (1-Hull / Overheat Tension)
  private bgmBossDropUntil = 0; // 0.5s silence drop-out + Dreadnought Warp Horn BWAAMM
  private bgmTimerId: number | null = null;
  private bgmNextNoteTime = 0;
  private bgmStep = 0; // 0..255 (16 bars x 16 steps)
  private lastAcidFreq = midiToHz(40);

  // Rail charge continuous oscillator nodes
  private chargeOsc: OscillatorNode | null = null;
  private chargeSub: OscillatorNode | null = null;
  private chargeGain: GainNode | null = null;

  // Prompt b: Continuous Flight Suit harmonic hover-turbine hum nodes
  private hoverOsc1: OscillatorNode | null = null;
  private hoverOsc2: OscillatorNode | null = null;
  private hoverFilter: BiquadFilterNode | null = null;
  private hoverGain: GainNode | null = null;
  private blasterSideSign = 1;

  private createSpatialPanner(x: number, y: number, z: number, cleanupAfterSec = 1.2): PannerNode | null {
    if (!this.ctx || !this.sfxGain) return null;
    const p = this.ctx.createPanner();
    // Use lightweight 'equalpower' panning instead of heavy per-shot HRTF convolution so mobile audio never lags
    p.panningModel = 'equalpower';
    p.distanceModel = 'inverse';
    p.refDistance = 3.0;
    p.maxDistance = 60.0;
    p.rolloffFactor = 0.75;
    p.positionX.setValueAtTime(x, this.ctx.currentTime);
    p.positionY.setValueAtTime(y, this.ctx.currentTime);
    p.positionZ.setValueAtTime(z, this.ctx.currentTime);
    p.connect(this.sfxGain);
    window.setTimeout(() => {
      try {
        p.disconnect();
      } catch {
        /* ignore */
      }
    }, Math.ceil(cleanupAfterSec * 1000) + 120);
    return p;
  }

  constructor(initialMuted = false) {
    this.muted = initialMuted;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public isBgmPlaying(): boolean {
    return this.bgmWanted && !this.bgmPaused && this.bgmTimerId !== null;
  }

  private createSoftClipCurve(amount = 2.8): Float32Array<ArrayBuffer> {
    const samples = 512;
    const curve = new Float32Array(new ArrayBuffer(samples * 4));
    const norm = Math.tanh(amount);
    for (let i = 0; i < samples; i++) {
      const x = (i * 2) / samples - 1;
      curve[i] = Math.tanh(x * amount) / norm;
    }
    return curve;
  }

  public unlock(): void {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();

        // Tight master bus limiter so loud techno BGM + stacked SFX hit hard without clipping
        const masterLimiter = this.ctx.createDynamicsCompressor();
        masterLimiter.threshold.value = -1.5;
        masterLimiter.knee.value = 4;
        masterLimiter.ratio.value = 16;
        masterLimiter.attack.value = 0.001;
        masterLimiter.release.value = 0.06;
        masterLimiter.connect(this.ctx.destination);

        // Master output bus
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = this.muted ? 0 : MASTER_GAIN;
        this.masterGain.connect(masterLimiter);

        // Dedicated SFX bus so weapons/impacts stay crisp above the loud soundtrack
        this.sfxGain = this.ctx.createGain();
        this.sfxGain.gain.value = SFX_GAIN;
        this.sfxGain.connect(this.masterGain);

        // Dedicated BGM bus: instruments -> punch glue compressor -> filter -> bgmGain -> masterGain
        this.bgmBus = this.ctx.createGain();
        this.bgmBus.gain.value = 1.15;

        const comp = this.ctx.createDynamicsCompressor();
        comp.threshold.value = -11;
        comp.knee.value = 8;
        comp.ratio.value = 4.2;
        comp.attack.value = 0.004;
        comp.release.value = 0.08;

        this.bgmFilter = this.ctx.createBiquadFilter();
        this.bgmFilter.type = 'lowpass';
        this.bgmFilter.frequency.value = 19500;
        this.bgmFilter.Q.value = 0.7;

        this.bgmGain = this.ctx.createGain();
        this.bgmGain.gain.value = 0.0;

        this.bgmBus.connect(comp);
        comp.connect(this.bgmFilter);
        this.bgmFilter.connect(this.bgmGain);
        this.bgmGain.connect(this.masterGain);

        // Tempo-synced dotted-8th cyber delay send for lead, stabs & arps
        this.bgmDelayIn = this.ctx.createGain();
        this.bgmDelayIn.gain.value = 0.26;
        this.bgmDelayNode = this.ctx.createDelay(0.6);
        this.bgmDelayNode.delayTime.value = (60 / BGM_BPM_WAVE / 4) * 3;
        const delayFilter = this.ctx.createBiquadFilter();
        delayFilter.type = 'bandpass';
        delayFilter.frequency.value = 2100;
        delayFilter.Q.value = 1.0;
        const delayFb = this.ctx.createGain();
        delayFb.gain.value = 0.34;

        this.bgmDelayIn.connect(this.bgmDelayNode);
        this.bgmDelayNode.connect(delayFilter);
        delayFilter.connect(delayFb);
        delayFb.connect(this.bgmDelayNode);
        delayFilter.connect(this.bgmBus);

        // Pre-compute soft-clipping saturation curves & REUSE single WaveShaperNodes (zero per-note allocations!)
        this.acidDriveCurve = this.createSoftClipCurve(3.2);
        this.kickDriveCurve = this.createSoftClipCurve(1.85);
        this.sharedKickShaper = this.ctx.createWaveShaper();
        this.sharedKickShaper.curve = this.kickDriveCurve;
        this.sharedKickShaper.connect(this.bgmBus);

        this.sharedAcidShaper = this.ctx.createWaveShaper();
        this.sharedAcidShaper.curve = this.acidDriveCurve;
        this.sharedAcidShaper.connect(this.bgmBus);

        // Pre-allocate reusable left/right StereoPannerNodes for zero-lag rapid-fire twin blasters
        if (typeof this.ctx.createStereoPanner === 'function') {
          this.sharedBlasterLeftPan = this.ctx.createStereoPanner();
          this.sharedBlasterLeftPan.pan.value = -0.35;
          this.sharedBlasterLeftPan.connect(this.sfxGain);

          this.sharedBlasterRightPan = this.ctx.createStereoPanner();
          this.sharedBlasterRightPan.pan.value = 0.35;
          this.sharedBlasterRightPan.connect(this.sfxGain);
        }

        // Pre-allocate 1s white noise buffer for zero-GC percussion & SFX
        this.sharedNoiseBuffer = this.createNoiseBuffer(1.0);
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    this.unlocked = true;

    // If gameplay already requested BGM before gesture unlock, start it now
    if (this.bgmWanted && !this.bgmPaused) {
      this.ensureSequencerRunning();
    }
  }

  public startBgm(): void {
    this.bgmWanted = true;
    this.bgmPaused = false;
    this.bgmStep = 0;
    this.lastAcidFreq = midiToHz(40);
    if (!this.unlocked || !this.ctx) return;
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    this.ensureSequencerRunning();
  }

  public pauseBgm(): void {
    if (!this.bgmWanted) return;
    this.bgmPaused = true;
    this.clearSequencerTimer();
    if (this.ctx && this.bgmGain && this.bgmFilter) {
      const now = this.ctx.currentTime;
      this.bgmGain.gain.cancelScheduledValues(now);
      this.bgmGain.gain.setTargetAtTime(0.0, now, 0.05);
      this.bgmFilter.frequency.setTargetAtTime(600, now, 0.06);
    }
  }

  public resumeBgm(): void {
    if (!this.bgmWanted) return;
    this.bgmPaused = false;
    if (!this.unlocked || !this.ctx) return;
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    this.ensureSequencerRunning();
  }

  public stopBgm(): void {
    this.bgmWanted = false;
    this.bgmPaused = false;
    this.bgmBossMode = false;
    this.bgmStep = 0;
    this.clearSequencerTimer();
    if (this.ctx && this.bgmGain) {
      const now = this.ctx.currentTime;
      this.bgmGain.gain.cancelScheduledValues(now);
      this.bgmGain.gain.setTargetAtTime(0.0, now, 0.12);
    }
  }

  public setBossIntensity(active: boolean): void {
    const justArrived = active && !this.bgmBossMode;
    this.bgmBossMode = active;
    if (this.ctx) {
      const now = this.ctx.currentTime;
      if (this.bgmDelayNode) {
        const bpm = active ? BGM_BPM_BOSS : BGM_BPM_WAVE;
        const dottedEighth = (60 / bpm / 4) * 3;
        this.bgmDelayNode.delayTime.setTargetAtTime(dottedEighth, now, 0.12);
      }
      if (justArrived && this.bgmGain && !this.muted) {
        // Prompt g Layer 3: Instant 0.5s silence drop-out followed by massive low-brass Dreadnought Warp Horn (BWAAMM)!
        this.bgmBossDropUntil = now + 0.52;
        this.bgmGain.gain.cancelScheduledValues(now);
        this.bgmGain.gain.setValueAtTime(0.001, now);
        this.bgmGain.gain.setValueAtTime(0.001, now + 0.48);
        this.bgmGain.gain.linearRampToValueAtTime(BGM_GAIN_BOSS, now + 0.62);
        this.playDreadnoughtWarpHorn(now + 0.5);
      } else if (this.bgmGain && this.bgmWanted && !this.bgmPaused) {
        const targetGain = active ? BGM_GAIN_BOSS : BGM_GAIN_WAVE;
        this.bgmGain.gain.setTargetAtTime(targetGain, now, 0.14);
      }
    }
  }

  /**
   * Prompt g: Real-time 4-layer adaptive dark sci-fi soundtrack controller.
   */
  public updateMusicState(combo: number, bossActive: boolean, criticalTension: boolean): void {
    const targetCombat = combo >= 4 || bossActive ? 1.0 : combo >= 2 ? 0.55 : 0.2;
    this.bgmCombatMix += (targetCombat - this.bgmCombatMix) * 0.08;
    this.bgmCriticalTension = criticalTension;
    if (this.ctx && this.bgmFilter && this.bgmWanted && !this.bgmPaused) {
      const now = this.ctx.currentTime;
      if (criticalTension) {
        // Layer 4: Subtle low-pass tension frequency sweep when at 1-Hull or Overheated
        const sweep = 1400 + 900 * Math.sin(now * 3.8);
        this.bgmFilter.frequency.setTargetAtTime(sweep, now, 0.08);
      } else {
        this.bgmFilter.frequency.setTargetAtTime(19500, now, 0.15);
      }
    }
  }

  private playDreadnoughtWarpHorn(startTime: number): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    // Massive low-brass D1 (36.7Hz) + D2 (73.4Hz) + A2 (110Hz) Dreadnought Warp Horn ("BWAAMM")
    const freqs = [36.71, 73.42, 74.1, 110.0, 146.83];
    const dur = 1.65;
    for (let i = 0; i < freqs.length; i++) {
      const osc = this.ctx.createOscillator();
      const lp = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();
      osc.type = i < 3 ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(freqs[i] * 1.04, startTime);
      osc.frequency.exponentialRampToValueAtTime(freqs[i] * 0.96, startTime + dur);
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(980, startTime);
      lp.frequency.exponentialRampToValueAtTime(220, startTime + dur);
      g.gain.setValueAtTime(0.001, startTime);
      g.gain.linearRampToValueAtTime(i < 2 ? 0.24 : 0.11, startTime + 0.12);
      g.gain.exponentialRampToValueAtTime(0.001, startTime + dur);
      osc.connect(lp).connect(g).connect(this.sfxGain);
      osc.start(startTime);
      osc.stop(startTime + dur + 0.05);
    }
  }

  private scheduleDarkSciFiLayers(globalStep: number, time: number, stepDur: number): void {
    if (!this.ctx || !this.bgmBus || time < this.bgmBossDropUntil) return;
    const stepInBar = globalStep % 16;
    const bar = Math.floor(globalStep / 16) % 4;
    // D minor dark sci-fi progression: Dm -> Bb -> C -> A7 (MIDI: 38, 34, 36, 33)
    const rootMidi = [38, 34, 36, 33][bar];

    // Layer 1 (Cruising / Base): Deep pulsing analog Reese sub-bass + moody dark synth pad on bar downbeat
    if (stepInBar === 0) {
      const baseHz = midiToHz(rootMidi);
      for (const detune of [-7, 7]) {
        const osc = this.ctx.createOscillator();
        const lp = this.ctx.createBiquadFilter();
        const g = this.ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(baseHz, time);
        osc.detune.setValueAtTime(detune, time);
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(260, time);
        lp.frequency.linearRampToValueAtTime(420, time + stepDur * 8);
        lp.frequency.linearRampToValueAtTime(210, time + stepDur * 15.5);
        g.gain.setValueAtTime(0.14, time);
        g.gain.exponentialRampToValueAtTime(0.001, time + stepDur * 15.8);
        osc.connect(lp).connect(g).connect(this.bgmBus);
        osc.start(time);
        osc.stop(time + stepDur * 16);
      }
      // Shimmering dark D-minor pad chord (root + minor3 + fifth)
      for (const semi of [12, 15, 19]) {
        const pad = this.ctx.createOscillator();
        const pg = this.ctx.createGain();
        pad.type = 'triangle';
        pad.frequency.setValueAtTime(midiToHz(rootMidi + semi), time);
        pg.gain.setValueAtTime(0.001, time);
        pg.gain.linearRampToValueAtTime(0.042, time + stepDur * 4);
        pg.gain.exponentialRampToValueAtTime(0.001, time + stepDur * 15.8);
        pad.connect(pg).connect(this.bgmBus);
        pad.start(time);
        pad.stop(time + stepDur * 16);
      }
    }

    // Layer 2 (Active Combat / x4+ Combo): Gated dark synth arpeggios + industrial punch
    if (this.bgmCombatMix > 0.35 && stepInBar % 2 === 0) {
      const arpOffsets = [24, 27, 31, 36, 31, 27, 29, 24];
      const note = rootMidi + arpOffsets[(stepInBar / 2) % arpOffsets.length];
      const arp = this.ctx.createOscillator();
      const ag = this.ctx.createGain();
      arp.type = 'sawtooth';
      arp.frequency.setValueAtTime(midiToHz(note), time);
      ag.gain.setValueAtTime(0.055 * this.bgmCombatMix, time);
      ag.gain.exponentialRampToValueAtTime(0.001, time + stepDur * 1.4);
      arp.connect(ag).connect(this.bgmBus);
      arp.start(time);
      arp.stop(time + stepDur * 1.5);
    }

    // Layer 3 (Boss Arrival): Soaring dark synth-brass chords & double-time ostinato grit
    if (this.bgmBossMode && (stepInBar === 0 || stepInBar === 6 || stepInBar === 12)) {
      for (const semi of [12, 19, 24]) {
        const br = this.ctx.createOscillator();
        const bg = this.ctx.createGain();
        br.type = 'sawtooth';
        br.frequency.setValueAtTime(midiToHz(rootMidi + semi), time);
        bg.gain.setValueAtTime(0.07, time);
        bg.gain.exponentialRampToValueAtTime(0.001, time + stepDur * 4.5);
        br.connect(bg).connect(this.bgmBus);
        br.start(time);
        br.stop(time + stepDur * 4.7);
      }
    }

    // Layer 4 (Critical 1-Hull / Overheat Tension): Rhythmic sonar heartbeat cue
    if (this.bgmCriticalTension && (stepInBar === 0 || stepInBar === 3 || stepInBar === 8 || stepInBar === 11)) {
      const hb = this.ctx.createOscillator();
      const hg = this.ctx.createGain();
      hb.type = 'sine';
      hb.frequency.setValueAtTime(stepInBar % 8 === 0 ? 78 : 62, time);
      hb.frequency.exponentialRampToValueAtTime(34, time + 0.16);
      hg.gain.setValueAtTime(0.22, time);
      hg.gain.exponentialRampToValueAtTime(0.001, time + 0.18);
      hb.connect(hg).connect(this.bgmBus);
      hb.start(time);
      hb.stop(time + 0.2);
    }
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : MASTER_GAIN, this.ctx.currentTime, 0.03);
    }
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  private clearSequencerTimer(): void {
    if (this.bgmTimerId !== null) {
      window.clearInterval(this.bgmTimerId);
      this.bgmTimerId = null;
    }
  }

  private ensureSequencerRunning(): void {
    if (!this.ctx || !this.bgmGain || !this.bgmFilter) return;
    const now = this.ctx.currentTime;
    const targetGain = this.bgmBossMode ? BGM_GAIN_BOSS : BGM_GAIN_WAVE;
    this.bgmGain.gain.cancelScheduledValues(now);
    this.bgmGain.gain.setTargetAtTime(targetGain, now, 0.05);
    this.bgmFilter.frequency.cancelScheduledValues(now);
    this.bgmFilter.frequency.setTargetAtTime(19500, now, 0.08);
    if (this.bgmDelayNode) {
      const bpm = this.bgmBossMode ? BGM_BPM_BOSS : BGM_BPM_WAVE;
      this.bgmDelayNode.delayTime.setTargetAtTime((60 / bpm / 4) * 3, now, 0.05);
    }

    if (this.bgmTimerId !== null) return;
    this.bgmNextNoteTime = now + 0.04;
    this.bgmTimerId = window.setInterval(() => this.scheduleBgmWindow(), 25);
  }

  private scheduleBgmWindow(): void {
    if (!this.ctx || !this.bgmWanted || this.bgmPaused) return;
    if (this.ctx.state !== 'running') return;

    const now = this.ctx.currentTime;
    // Prevent catch-up burst if tab was backgrounded
    if (this.bgmNextNoteTime < now - 0.15) {
      this.bgmNextNoteTime = now + 0.03;
    }

    // High-energy cyberpunk arcade techno: 152 BPM waves, 164 BPM boss overdrive
    const bpm = this.bgmBossMode ? BGM_BPM_BOSS : BGM_BPM_WAVE;
    const stepDur = 60 / bpm / 4; // 16th note
    const lookahead = 0.12;

    while (this.bgmNextNoteTime < now + lookahead) {
      this.scheduleDarkSciFiLayers(this.bgmStep, this.bgmNextNoteTime, stepDur);
      if (this.bgmNextNoteTime >= this.bgmBossDropUntil && (this.bgmCombatMix > 0.35 || this.bgmBossMode)) {
        this.scheduleStep(this.bgmStep, this.bgmNextNoteTime, stepDur);
      }
      this.bgmNextNoteTime += stepDur;
      this.bgmStep = (this.bgmStep + 1) % 256; // 16 bars x 16 steps
    }
  }

  private scheduleStep(globalStep: number, time: number, stepDur: number): void {
    const bar = Math.floor(globalStep / 16);
    const step = globalStep % 16;
    const section = Math.floor(bar / 4); // 0..3
    const isPeak = section >= 2 || this.bgmBossMode;
    const isFillBar = bar % 4 === 3;
    const isDropCut = (bar === 7 || bar === 15) && step >= 12;

    // 1. Heavy Four-on-the-Floor Cyberpunk Techno Kick
    const isFourOnFloor = step === 0 || step === 4 || step === 8 || step === 12;
    const isGhostKick =
      (bar % 2 === 1 && step === 14 && !isDropCut) ||
      (this.bgmBossMode && bar % 2 === 1 && step === 10);
    if ((isFourOnFloor && !isDropCut) || isGhostKick) {
      this.playBgmKick(time, isFourOnFloor ? 1.0 : 0.72);
    }

    // 2. Punchy Snare + 909 Handclap on beats 2 & 4 + energetic turnaround rolls
    if (isDropCut) {
      // Driving 16th-note rave snare build into the drop
      const rollAccent = 0.65 + (step - 12) * 0.13;
      this.playBgmClapSnare(time, rollAccent);
    } else if (step === 4 || step === 12) {
      this.playBgmClapSnare(time, 1.0);
    } else if (isFillBar && step >= 13) {
      const fillAccent = 0.62 + (step - 12) * 0.14;
      this.playBgmClapSnare(time, fillAccent);
    } else if (isPeak && bar % 2 === 1 && step === 15) {
      this.playBgmClapSnare(time, 0.65);
    }

    // 3. Crisp Off-Beat Open Hi-Hats (steps 2, 6, 10, 14) + Driving 16th Closed Hats
    const isOpenHat = step % 4 === 2;
    if (isOpenHat && !isDropCut) {
      this.playBgmHat(time, true, isPeak ? 1.0 : 0.88);
    } else if (step % 2 === 1 || (isPeak && step % 4 === 0 && !isDropCut)) {
      const closedAccent = step % 4 === 3 ? 0.74 : step % 4 === 1 ? 0.56 : 0.4;
      this.playBgmHat(time, false, closedAccent);
    }

    // 4. Peak-Time & Boss Metallic Ride Cymbal on off-beats / 8ths
    if (isPeak && !isDropCut && (step % 4 === 2 || (this.bgmBossMode && step % 2 === 0))) {
      const rideAccent = step % 4 === 2 ? 0.95 : 0.52;
      this.playBgmRide(time, rideAccent);
    }

    // 5. Thick Driving/Rolling Cyberpunk Sub + Resonant Saw Bassline
    const acidPatternIdx = this.bgmBossMode ? (bar % 2 === 0 ? 2 : 3) : section;
    const acidStep = ACID_PATTERNS[acidPatternIdx][step];
    if (acidStep.midi > 0) {
      const freq = midiToHz(acidStep.midi);
      // Macro filter sweep across the 16-bar cycle so the bass evolves continuously
      const cycleProgress = globalStep / 256;
      const macroOpen = 0.85 + Math.sin(cycleProgress * Math.PI) * 0.52 + (this.bgmBossMode ? 0.32 : 0);
      const isKickStep = step % 4 === 0 && !isDropCut;
      // Tight sidechain pump: ducks on the kick, surges hard on off-beats
      const sidechainDuck = isKickStep ? 0.56 : 1.05;
      const accentBoost = acidStep.accent ? 1.2 : 0.92;
      this.playBgmAcidBass(
        time,
        freq,
        acidStep.slide ? this.lastAcidFreq : freq,
        stepDur * (acidStep.slide ? 1.06 : 0.9),
        sidechainDuck * accentBoost,
        macroOpen,
        Boolean(acidStep.accent),
      );
      this.lastAcidFreq = freq;
    }

    // 6. Energetic High-Tech 16th-Note Cyber Arp (active from bar 0)
    const arpPatternIdx = this.bgmBossMode ? 3 : Math.min(2, section);
    const arpMidi = MINIMAL_ARP_PATTERNS[arpPatternIdx][step];
    if (arpMidi > 0 && !isDropCut) {
      const arpVelocity = step % 4 === 0 ? 0.76 : step % 4 === 2 ? 0.95 : 0.68;
      const arpCutoff = this.bgmBossMode ? 5200 : isPeak ? 4400 : 3200;
      this.playBgmMinimalArp(time, midiToHz(arpMidi), stepDur * 0.78, arpVelocity, arpCutoff);
    }

    // 7. Cutting High-Tech Arcade Synth Lead Melody (enters bar 1+, full overdrive in peak & boss)
    if (bar >= 1 || this.bgmBossMode) {
      const leadPatternIdx = this.bgmBossMode ? 3 : section;
      const leadStep = ARCADE_LEAD_PATTERNS[leadPatternIdx][step];
      if (leadStep.midi > 0 && !isDropCut) {
        const noteSteps = leadStep.len ?? 1;
        const leadAccent = leadStep.accent ? 1.0 : 0.82;
        this.playBgmArcadeLead(
          time,
          midiToHz(leadStep.midi),
          stepDur * (noteSteps * 0.92),
          leadAccent,
          isPeak || this.bgmBossMode,
        );
      }
    }

    // 8. Syncopated Power Techno Chord Stabs (fed into dotted-8th delay)
    const stabSteps = isPeak ? STAB_STEPS_PEAK : STAB_STEPS_GROOVE;
    if (stabSteps.includes(step) && !isDropCut) {
      const chordIdx =
        bar % 4 === 3
          ? 2 // Phrygian bII tension on turnaround bar
          : bar % 2 === 1
            ? 1
            : step === 10 || step === 14
              ? 3
              : 0;
      const stabAccent = step === 0 ? 0.88 : step === 6 || step === 14 ? 1.0 : 0.76;
      this.playBgmTechnoStab(time, STAB_CHORDS[chordIdx], stepDur * 0.95, stabAccent, isPeak);
    }
  }

  private playBgmKick(time: number, accent: number): void {
    if (!this.ctx || !this.bgmBus) return;
    // Heavy saturated 909/cyberpunk sub body
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(195, time);
    osc.frequency.exponentialRampToValueAtTime(50, time + 0.042);
    osc.frequency.exponentialRampToValueAtTime(38, time + 0.175);

    g.gain.setValueAtTime(0.86 * accent, time);
    g.gain.exponentialRampToValueAtTime(0.001, time + 0.185);

    if (this.sharedKickShaper) {
      osc.connect(g).connect(this.sharedKickShaper);
    } else {
      osc.connect(g).connect(this.bgmBus);
    }
    osc.start(time);
    osc.stop(time + 0.195);

    // Aggressive beater transient click so every kick punches through the mix
    const click = this.ctx.createOscillator();
    const cg = this.ctx.createGain();
    click.type = 'triangle';
    click.frequency.setValueAtTime(2200, time);
    click.frequency.exponentialRampToValueAtTime(150, time + 0.014);
    cg.gain.setValueAtTime(0.38 * accent, time);
    cg.gain.exponentialRampToValueAtTime(0.001, time + 0.018);
    click.connect(cg).connect(this.bgmBus);
    click.start(time);
    click.stop(time + 0.022);

    // Micro noise snap on kick attack
    if (this.sharedNoiseBuffer) {
      const nSrc = this.ctx.createBufferSource();
      nSrc.buffer = this.sharedNoiseBuffer;
      const nHp = this.ctx.createBiquadFilter();
      nHp.type = 'bandpass';
      nHp.frequency.setValueAtTime(3600, time);
      nHp.Q.value = 1.2;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.16 * accent, time);
      ng.gain.exponentialRampToValueAtTime(0.001, time + 0.011);
      nSrc.connect(nHp).connect(ng).connect(this.bgmBus);
      nSrc.start(time, Math.random() * 0.5, 0.015);
    }
  }

  private playBgmClapSnare(time: number, accent: number): void {
    if (!this.ctx || !this.bgmBus) return;

    // Punchy snare chest body
    const body = this.ctx.createOscillator();
    const bg = this.ctx.createGain();
    body.type = 'triangle';
    body.frequency.setValueAtTime(225, time);
    body.frequency.exponentialRampToValueAtTime(112, time + 0.068);
    bg.gain.setValueAtTime(0.32 * accent, time);
    bg.gain.exponentialRampToValueAtTime(0.001, time + 0.08);
    body.connect(bg).connect(this.bgmBus);
    body.start(time);
    body.stop(time + 0.09);

    // Classic 909 multi-burst handclap + crisp high snare snap
    if (this.sharedNoiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.sharedNoiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1750, time);
      filter.Q.value = 1.0;

      const highShelf = this.ctx.createBiquadFilter();
      highShelf.type = 'highshelf';
      highShelf.frequency.setValueAtTime(4200, time);
      highShelf.gain.value = 5.0;

      const ng = this.ctx.createGain();
      const peak = 0.5 * accent;
      // Three micro-staggered clap bursts followed by tight decay tail
      ng.gain.setValueAtTime(peak * 0.88, time);
      ng.gain.exponentialRampToValueAtTime(peak * 0.22, time + 0.008);
      ng.gain.setValueAtTime(peak, time + 0.009);
      ng.gain.exponentialRampToValueAtTime(peak * 0.28, time + 0.017);
      ng.gain.setValueAtTime(peak * 0.96, time + 0.018);
      ng.gain.exponentialRampToValueAtTime(0.001, time + 0.135);

      src.connect(filter).connect(highShelf).connect(ng).connect(this.bgmBus);
      src.start(time, Math.random() * 0.5, 0.145);
    }
  }

  private playBgmHat(time: number, open: boolean, accent: number): void {
    if (!this.ctx || !this.bgmBus || !this.sharedNoiseBuffer) return;
    const dur = open ? 0.105 : 0.026;
    const src = this.ctx.createBufferSource();
    src.buffer = this.sharedNoiseBuffer;

    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(open ? 6800 : 8600, time);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime((open ? 0.23 : 0.14) * accent, time);
    g.gain.exponentialRampToValueAtTime(0.001, time + dur);

    src.connect(hp).connect(g).connect(this.bgmBus);
    src.start(time, Math.random() * 0.7, dur + 0.012);
  }

  private playBgmRide(time: number, accent: number): void {
    if (!this.ctx || !this.bgmBus || !this.sharedNoiseBuffer) return;
    const dur = 0.105;
    const src = this.ctx.createBufferSource();
    src.buffer = this.sharedNoiseBuffer;

    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(10000, time);
    bp.Q.value = 1.6;

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.11 * accent, time);
    g.gain.exponentialRampToValueAtTime(0.001, time + dur);

    src.connect(bp).connect(g).connect(this.bgmBus);
    src.start(time, Math.random() * 0.6, dur + 0.012);
  }

  private playBgmAcidBass(
    time: number,
    freq: number,
    fromFreq: number,
    dur: number,
    gainScale: number,
    macroOpen: number,
    accent: boolean,
  ): void {
    if (!this.ctx || !this.bgmBus) return;

    // Layer 1: Dual slightly detuned saw/square rolling cyberpunk bass
    const oscA = this.ctx.createOscillator();
    const oscB = this.ctx.createOscillator();
    oscA.type = 'sawtooth';
    oscB.type = this.bgmBossMode && accent ? 'square' : 'sawtooth';
    oscA.detune.setValueAtTime(-6, time);
    oscB.detune.setValueAtTime(7, time);

    if (fromFreq !== freq) {
      const glideEnd = time + Math.min(dur * 0.6, 0.055);
      oscA.frequency.setValueAtTime(fromFreq, time);
      oscA.frequency.exponentialRampToValueAtTime(freq, glideEnd);
      oscB.frequency.setValueAtTime(fromFreq, time);
      oscB.frequency.exponentialRampToValueAtTime(freq, glideEnd);
    } else {
      oscA.frequency.setValueAtTime(freq, time);
      oscB.frequency.setValueAtTime(freq, time);
    }

    // Resonant cyberpunk lowpass filter sweep
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.value = accent ? 8.5 : 5.2;
    const peakCutoff = Math.min(5800, (accent ? 3000 : 1750) * macroOpen);
    const floorCutoff = accent ? 360 : 240;
    filter.frequency.setValueAtTime(peakCutoff, time);
    filter.frequency.exponentialRampToValueAtTime(floorCutoff, time + dur);

    const g = this.ctx.createGain();
    const peakGain = Math.min(0.34, 0.25 * gainScale);
    g.gain.setValueAtTime(0.001, time);
    g.gain.linearRampToValueAtTime(peakGain, time + 0.004);
    g.gain.exponentialRampToValueAtTime(0.001, time + dur);

    oscA.connect(filter);
    oscB.connect(filter);

    if (this.sharedAcidShaper) {
      filter.connect(g).connect(this.sharedAcidShaper);
    } else {
      filter.connect(g).connect(this.bgmBus);
    }

    oscA.start(time);
    oscB.start(time);
    oscA.stop(time + dur + 0.012);
    oscB.stop(time + dur + 0.012);

    // Layer 2: Solid chest-thumping sub-bass reinforcement locked to 65–130 Hz range
    const subFreq = freq > 140 ? freq * 0.5 : freq;
    const sub = this.ctx.createOscillator();
    const sg = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(subFreq, time);
    const subPeak = Math.min(0.32, 0.24 * gainScale);
    sg.gain.setValueAtTime(0.001, time);
    sg.gain.linearRampToValueAtTime(subPeak, time + 0.005);
    sg.gain.exponentialRampToValueAtTime(0.001, time + dur);
    sub.connect(sg).connect(this.bgmBus);
    sub.start(time);
    sub.stop(time + dur + 0.012);
  }

  private playBgmMinimalArp(
    time: number,
    freq: number,
    dur: number,
    accent: number,
    cutoff: number,
  ): void {
    if (!this.ctx || !this.bgmBus) return;
    const oscA = this.ctx.createOscillator();
    const oscB = this.ctx.createOscillator();
    oscA.type = 'sawtooth';
    oscB.type = 'square';
    oscA.frequency.setValueAtTime(freq, time);
    oscB.frequency.setValueAtTime(freq, time);
    oscA.detune.setValueAtTime(-7, time);
    oscB.detune.setValueAtTime(7, time);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.value = 3.2;
    filter.frequency.setValueAtTime(cutoff, time);
    filter.frequency.exponentialRampToValueAtTime(680, time + dur);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, time);
    g.gain.linearRampToValueAtTime(0.145 * accent, time + 0.004);
    g.gain.exponentialRampToValueAtTime(0.001, time + dur);

    oscA.connect(filter);
    oscB.connect(filter);
    filter.connect(g);
    g.connect(this.bgmBus);
    if (this.bgmDelayIn) {
      g.connect(this.bgmDelayIn);
    }

    oscA.start(time);
    oscB.start(time);
    oscA.stop(time + dur + 0.01);
    oscB.stop(time + dur + 0.01);
  }

  private playBgmArcadeLead(
    time: number,
    freq: number,
    dur: number,
    accent: number,
    overdrive: boolean,
  ): void {
    if (!this.ctx || !this.bgmBus) return;

    // Bright dual-detuned supersaw + crisp harmonic shimmer that cuts through the mix
    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    osc1.type = 'sawtooth';
    osc2.type = overdrive ? 'square' : 'sawtooth';
    osc1.frequency.setValueAtTime(freq, time);
    osc2.frequency.setValueAtTime(freq, time);
    osc1.detune.setValueAtTime(-10, time);
    osc2.detune.setValueAtTime(10, time);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.value = overdrive ? 3.8 : 2.6;
    filter.frequency.setValueAtTime(overdrive ? 6800 : 5200, time);
    filter.frequency.exponentialRampToValueAtTime(1400, time + dur);

    const g = this.ctx.createGain();
    const peakGain = (overdrive ? 0.19 : 0.155) * accent;
    g.gain.setValueAtTime(0.001, time);
    g.gain.linearRampToValueAtTime(peakGain, time + 0.005);
    g.gain.setValueAtTime(peakGain * 0.85, time + dur * 0.55);
    g.gain.exponentialRampToValueAtTime(0.001, time + dur);

    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(g);
    g.connect(this.bgmBus);
    if (this.bgmDelayIn) {
      g.connect(this.bgmDelayIn);
    }

    osc1.start(time);
    osc2.start(time);
    osc1.stop(time + dur + 0.015);
    osc2.stop(time + dur + 0.015);
  }

  private playBgmTechnoStab(
    time: number,
    chordMidis: [number, number, number],
    dur: number,
    accent: number,
    isPeak: boolean,
  ): void {
    if (!this.ctx || !this.bgmBus) return;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.value = isPeak ? 4.0 : 2.8;
    filter.frequency.setValueAtTime(isPeak ? 3800 : 2600, time);
    filter.frequency.exponentialRampToValueAtTime(480, time + dur);

    const g = this.ctx.createGain();
    const peakGain = (isPeak ? 0.16 : 0.135) * accent;
    g.gain.setValueAtTime(0.001, time);
    g.gain.linearRampToValueAtTime(peakGain, time + 0.005);
    g.gain.exponentialRampToValueAtTime(0.001, time + dur);

    filter.connect(g);
    g.connect(this.bgmBus);
    if (this.bgmDelayIn) {
      g.connect(this.bgmDelayIn);
    }

    for (let i = 0; i < chordMidis.length; i++) {
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(midiToHz(chordMidis[i]), time);
      osc.detune.setValueAtTime((i - 1) * 8, time);
      osc.connect(filter);
      osc.start(time);
      osc.stop(time + dur + 0.015);
    }
  }

  private createNoiseBuffer(duration = 0.35): AudioBuffer | null {
    if (!this.ctx) return null;
    const len = Math.floor(this.ctx.sampleRate * duration);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buf;
  }

  private getNoiseBuffer(duration = 0.35): AudioBuffer | null {
    if (!this.ctx) return null;
    if (this.sharedNoiseBuffer && duration <= 1.0) {
      return this.sharedNoiseBuffer;
    }
    return this.createNoiseBuffer(duration);
  }

  public playUiClick(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(720, now);
    osc.frequency.exponentialRampToValueAtTime(1180, now + 0.06);
    g.gain.setValueAtTime(0.22, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
    osc.connect(g).connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  public playBlaster(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    // Rapid-fire voice throttle: prevents WebAudio audio-thread lag during sustained rapid fire
    if (now - this.lastBlasterSfxTime < 0.055) return;
    this.lastBlasterSfxTime = now;

    // Alternating left/right stereo-panned shots using pre-allocated StereoPannerNodes (zero node leak!)
    this.blasterSideSign = -this.blasterSideSign;
    const dest =
      this.blasterSideSign < 0
        ? (this.sharedBlasterLeftPan ?? this.sfxGain)
        : (this.sharedBlasterRightPan ?? this.sfxGain);
    const pitchJitter = 0.94 + Math.random() * 0.14;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(700 * pitchJitter, now);
    osc.frequency.exponentialRampToValueAtTime(185 * pitchJitter, now + 0.085);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1450 * pitchJitter, now);
    filter.Q.value = 1.6;

    g.gain.setValueAtTime(0.17, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.09);

    osc.connect(filter).connect(g).connect(dest);
    osc.onended = () => {
      try {
        osc.disconnect();
        filter.disconnect();
        g.disconnect();
      } catch {
        /* ignore */
      }
    };
    osc.start(now);
    osc.stop(now + 0.095);
  }

  public playSpreadBlaster(heatRatio = 0): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    if (now - this.lastSpreadSfxTime < 0.08) return;
    this.lastSpreadSfxTime = now;
    const clampedHeat = Math.max(0, Math.min(1, heatRatio));

    // Layered wide-scatter synth pulse whose pitch climbs with heat
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    const base = 540 + clampedHeat * 280 + (Math.random() - 0.5) * 60;
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(160 + clampedHeat * 90, now + 0.1);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1550 + clampedHeat * 900, now);
    filter.Q.value = 1.2;

    g.gain.setValueAtTime(0.18, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.11);

    osc.connect(filter).connect(g).connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.115);

    // Crisp scatter snap noise
    const buf = this.getNoiseBuffer(0.07);
    if (buf) {
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const nFilter = this.ctx.createBiquadFilter();
      nFilter.type = 'bandpass';
      nFilter.frequency.setValueAtTime(2100 + clampedHeat * 800, now);
      nFilter.Q.value = 1.4;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.11, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.068);
      src.connect(nFilter).connect(ng).connect(this.sfxGain);
      src.start(now, 0, 0.075);
    }
  }

  public playSpreadOverheat(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;

    // Descending power-down alarm tone
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(620, now);
    osc.frequency.exponentialRampToValueAtTime(110, now + 0.42);
    g.gain.setValueAtTime(0.24, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.44);
    osc.connect(g).connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.46);

    // Thermal steam vent hiss
    const buf = this.getNoiseBuffer(0.5);
    if (buf) {
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(3400, now);
      filter.frequency.exponentialRampToValueAtTime(900, now + 0.48);
      filter.Q.value = 1.8;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.26, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
      src.connect(filter).connect(ng).connect(this.sfxGain);
      src.start(now, 0, 0.5);
    }
  }

  public playSpreadReady(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    [660, 990].forEach((f, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now + idx * 0.065);
      g.gain.setValueAtTime(0.14, now + idx * 0.065);
      g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.065 + 0.14);
      osc.connect(g).connect(this.sfxGain);
      osc.start(now + idx * 0.065);
      osc.stop(now + idx * 0.065 + 0.16);
    });
  }

  public playDodge(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;

    // Thruster whoosh noise
    const buf = this.getNoiseBuffer(0.26);
    if (buf) {
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(600, now);
      filter.frequency.exponentialRampToValueAtTime(2600, now + 0.08);
      filter.frequency.exponentialRampToValueAtTime(380, now + 0.25);
      filter.Q.value = 2.0;

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.32, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
      src.connect(filter).connect(g).connect(this.sfxGain);
      src.start(now, 0, 0.26);
    }

    // Crisp neon snap tone
    const osc = this.ctx.createOscillator();
    const og = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(980, now + 0.09);
    og.gain.setValueAtTime(0.18, now);
    og.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(og).connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  public updateRailCharge(pct: number): void {
    if (!this.ctx || !this.sfxGain || this.muted || pct <= 0.01) {
      this.stopRailCharge();
      return;
    }
    const now = this.ctx.currentTime;
    if (!this.chargeOsc || !this.chargeGain || !this.chargeSub) {
      this.chargeOsc = this.ctx.createOscillator();
      this.chargeSub = this.ctx.createOscillator();
      this.chargeGain = this.ctx.createGain();
      this.chargeOsc.type = 'sawtooth';
      this.chargeSub.type = 'sine';
      this.chargeGain.gain.setValueAtTime(0.001, now);

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 1800;

      this.chargeOsc.connect(filter);
      this.chargeSub.connect(filter);
      filter.connect(this.chargeGain).connect(this.sfxGain);
      this.chargeOsc.start(now);
      this.chargeSub.start(now);
    }
    const freq = 180 + pct * 820;
    this.chargeOsc.frequency.setTargetAtTime(freq, now, 0.03);
    this.chargeSub.frequency.setTargetAtTime(freq * 0.5, now, 0.03);
    const vol = 0.04 + pct * 0.16;
    this.chargeGain.gain.setTargetAtTime(vol, now, 0.03);
  }

  public stopRailCharge(): void {
    if (this.chargeOsc) {
      try {
        this.chargeOsc.stop();
      } catch {
        /* ignore */
      }
      this.chargeOsc.disconnect();
      this.chargeOsc = null;
    }
    if (this.chargeSub) {
      try {
        this.chargeSub.stop();
      } catch {
        /* ignore */
      }
      this.chargeSub.disconnect();
      this.chargeSub = null;
    }
    if (this.chargeGain) {
      this.chargeGain.disconnect();
      this.chargeGain = null;
    }
  }

  public playRailFire(): void {
    this.stopRailCharge();
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;

    // Massive sub-bass impact drop
    const sub = this.ctx.createOscillator();
    const subG = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(190, now);
    sub.frequency.exponentialRampToValueAtTime(34, now + 0.45);
    subG.gain.setValueAtTime(0.55, now);
    subG.gain.exponentialRampToValueAtTime(0.001, now + 0.5);
    sub.connect(subG).connect(this.sfxGain);
    sub.start(now);
    sub.stop(now + 0.52);

    // High-energy beam harmonic crack
    const beam = this.ctx.createOscillator();
    const beamG = this.ctx.createGain();
    beam.type = 'sawtooth';
    beam.frequency.setValueAtTime(1420, now);
    beam.frequency.exponentialRampToValueAtTime(220, now + 0.36);
    beamG.gain.setValueAtTime(0.28, now);
    beamG.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    beam.connect(beamG).connect(this.sfxGain);
    beam.start(now);
    beam.stop(now + 0.4);

    // Filtered plasma blast noise
    const buf = this.getNoiseBuffer(0.38);
    if (buf) {
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(2200, now);
      filter.frequency.exponentialRampToValueAtTime(320, now + 0.36);
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.35, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
      src.connect(filter).connect(ng).connect(this.sfxGain);
      src.start(now, 0, 0.38);
    }

    // Prompt h: Resonant metallic tail echo following the heavy sub-bass Rail Gun crack
    [0.14, 0.28, 0.42].forEach((delaySec, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const tail = this.ctx.createOscillator();
      const tg = this.ctx.createGain();
      const panner = this.createSpatialPanner((idx % 2 === 0 ? -1 : 1) * 2.2, 0.3, -4, 0.7) ?? this.sfxGain;
      tail.type = 'triangle';
      tail.frequency.setValueAtTime(980 - idx * 180, now + delaySec);
      tail.frequency.exponentialRampToValueAtTime(340, now + delaySec + 0.24);
      tg.gain.setValueAtTime(0.11 / (idx + 1), now + delaySec);
      tg.gain.exponentialRampToValueAtTime(0.001, now + delaySec + 0.26);
      tail.connect(tg).connect(panner);
      tail.start(now + delaySec);
      tail.stop(now + delaySec + 0.28);
    });
  }

  /**
   * Prompt b: Heavy Rail Gun Overdrive multi-pierce & boss armor shatter SFX.
   */
  public playRailOverdrivePierce(hitCount = 1): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const layers = Math.min(4, Math.max(1, hitCount));
    for (let i = 0; i < layers; i++) {
      const t0 = now + i * 0.035;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(520 + i * 190, t0);
      osc.frequency.exponentialRampToValueAtTime(110, t0 + 0.2);
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.Q.setValueAtTime(2.6, t0);
      bp.frequency.setValueAtTime(1400 + i * 320, t0);
      g.gain.setValueAtTime(0.24, t0);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.22);
      osc.connect(bp).connect(g).connect(this.sfxGain);
      osc.start(t0);
      osc.stop(t0 + 0.24);
    }
    // Tungsten sub-punch impact thud
    const sub = this.ctx.createOscillator();
    const sg = this.ctx.createGain();
    sub.type = 'triangle';
    sub.frequency.setValueAtTime(118, now);
    sub.frequency.exponentialRampToValueAtTime(28, now + 0.34);
    sg.gain.setValueAtTime(0.42, now);
    sg.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
    sub.connect(sg).connect(this.sfxGain);
    sub.start(now);
    sub.stop(now + 0.38);
  }

  /**
   * Prompt b: Crystalline plasma shatter + ionized ring hum when Rail Gun punches a hexagonal breach hole through a hazard gate.
   */
  public playHexBreachShatter(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    [1640, 2380, 3120, 4180].forEach((freq, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const t0 = now + idx * 0.016;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = idx % 2 === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, t0);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.62, t0 + 0.26);
      g.gain.setValueAtTime(0.18 - idx * 0.025, t0);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.28);
      osc.connect(g).connect(this.sfxGain);
      osc.start(t0);
      osc.stop(t0 + 0.3);
    });
    const buf = this.getNoiseBuffer(0.28);
    if (buf) {
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(3400, now);
      bp.frequency.exponentialRampToValueAtTime(680, now + 0.26);
      bp.Q.setValueAtTime(1.8, now);
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.26, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
      src.connect(bp).connect(ng).connect(this.sfxGain);
      src.start(now, 0, 0.28);
    }
  }

  public playShieldHit(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const freqs = [960, 640, 420];
    freqs.forEach((f, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now + idx * 0.025);
      osc.frequency.exponentialRampToValueAtTime(f * 0.45, now + 0.24);
      g.gain.setValueAtTime(0.22, now + idx * 0.025);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
      osc.connect(g).connect(this.sfxGain);
      osc.start(now + idx * 0.025);
      osc.stop(now + 0.28);
    });
  }

  public playShieldRecharge(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    [523.25, 659.25, 1046.5].forEach((f, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now + idx * 0.06);
      g.gain.setValueAtTime(0.14, now + idx * 0.06);
      g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.06 + 0.16);
      osc.connect(g).connect(this.sfxGain);
      osc.start(now + idx * 0.06);
      osc.stop(now + idx * 0.06 + 0.18);
    });
  }

  public playHullDamage(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.28);
    g.gain.setValueAtTime(0.42, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
    osc.connect(g).connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.32);
  }

  public playEnemyHit(shieldBlocked = false): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    if (now - this.lastEnemyHitSfxTime < 0.048) return;
    this.lastEnemyHitSfxTime = now;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = shieldBlocked ? 'sine' : 'square';
    osc.frequency.setValueAtTime(shieldBlocked ? 1320 : 320, now);
    osc.frequency.exponentialRampToValueAtTime(shieldBlocked ? 880 : 120, now + 0.065);
    g.gain.setValueAtTime(shieldBlocked ? 0.12 : 0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    osc.connect(g).connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.075);
  }

  public playProjectileIntercept(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;

    // Crisp neon spark pop
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    const pitchJitter = 1 + (Math.random() - 0.5) * 0.14;
    osc.frequency.setValueAtTime(1040 * pitchJitter, now);
    osc.frequency.exponentialRampToValueAtTime(1920 * pitchJitter, now + 0.045);
    osc.frequency.exponentialRampToValueAtTime(640 * pitchJitter, now + 0.095);
    g.gain.setValueAtTime(0.18, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    osc.connect(g).connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.105);

    // Tight high-frequency spark snap
    const buf = this.getNoiseBuffer(0.065);
    if (buf) {
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'highpass';
      filter.frequency.setValueAtTime(2400, now);
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.14, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
      src.connect(filter).connect(ng).connect(this.sfxGain);
      src.start(now, 0, 0.068);
    }
  }

  public playEnemyDestroy(heavy = false): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    if (now - this.lastEnemyDestroySfxTime < 0.05) return;
    this.lastEnemyDestroySfxTime = now;
    const dur = heavy ? 0.42 : 0.24;

    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(heavy ? 180 : 260, now);
    osc.frequency.exponentialRampToValueAtTime(32, now + dur);
    g.gain.setValueAtTime(heavy ? 0.36 : 0.22, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(g).connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + dur + 0.02);

    const buf = this.getNoiseBuffer(dur);
    if (buf) {
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(heavy ? 1200 : 1800, now);
      filter.frequency.exponentialRampToValueAtTime(140, now + dur);
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(heavy ? 0.34 : 0.2, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + dur);
      src.connect(filter).connect(ng).connect(this.sfxGain);
      src.start(now, 0, dur + 0.02);
    }
  }

  public playMissileWarn(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    [0, 0.09].forEach((offset) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(1180, now + offset);
      g.gain.setValueAtTime(0.09, now + offset);
      g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.055);
      osc.connect(g).connect(this.sfxGain);
      osc.start(now + offset);
      osc.stop(now + offset + 0.06);
    });
  }

  public playBossChainExplosion(step: number): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const pitch = Math.max(40, 160 - step * 8);
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(pitch, now);
    osc.frequency.exponentialRampToValueAtTime(24, now + 0.45);
    g.gain.setValueAtTime(0.35, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.46);
    osc.connect(g).connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.48);

    const buf = this.getNoiseBuffer(0.45);
    if (buf) {
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1400, now);
      filter.frequency.exponentialRampToValueAtTime(120, now + 0.42);
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.32, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
      src.connect(filter).connect(ng).connect(this.sfxGain);
      src.start(now, 0, 0.45);
    }
  }

  public playWaveClear(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    [440, 554.37, 659.25, 880].forEach((f, i) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now + i * 0.075);
      g.gain.setValueAtTime(0.16, now + i * 0.075);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.075 + 0.24);
      osc.connect(g).connect(this.sfxGain);
      osc.start(now + i * 0.075);
      osc.stop(now + i * 0.075 + 0.26);
    });
  }

  public playThermalVent(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    // Pressurized steam/plasma shock burst
    const buf = this.getNoiseBuffer(0.38);
    if (buf) {
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(3200, now);
      filter.frequency.exponentialRampToValueAtTime(420, now + 0.36);
      filter.Q.value = 1.6;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.42, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
      src.connect(filter).connect(ng).connect(this.sfxGain);
      src.start(now, 0, 0.38);
    }
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(95, now + 0.28);
    g.gain.setValueAtTime(0.24, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
    osc.connect(g).connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.32);
  }

  public playShieldDeflect(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    // Crisp supercharged cyan lance parry chime
    [880, 1318.5, 1760].forEach((freq, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = idx === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.02);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.25, now + idx * 0.02 + 0.14);
      g.gain.setValueAtTime(0.2 - idx * 0.04, now + idx * 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.02 + 0.22);
      osc.connect(g).connect(this.sfxGain);
      osc.start(now + idx * 0.02);
      osc.stop(now + idx * 0.02 + 0.24);
    });
  }

  public playArmorDeflect(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    if (now - this.lastArmorDeflectSfxTime < 0.065) return;
    this.lastArmorDeflectSfxTime = now;
    // Prompt e: Sharp, distinct metallic clang when hitting forward-tilted invulnerable armor!
    const partials = [
      { f0: 1420, f1: 1180, type: 'triangle' as OscillatorType, gain: 0.22, dur: 0.17 },
      { f0: 2340, f1: 1960, type: 'square' as OscillatorType, gain: 0.11, dur: 0.13 },
      { f0: 3680, f1: 2920, type: 'sine' as OscillatorType, gain: 0.09, dur: 0.19 },
    ];
    for (const p of partials) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = p.type;
      osc.frequency.setValueAtTime(p.f0, now);
      osc.frequency.exponentialRampToValueAtTime(p.f1, now + p.dur);
      g.gain.setValueAtTime(p.gain, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + p.dur);
      osc.connect(g).connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + p.dur + 0.02);
    }
  }

  /**
   * Prompt e: Rich, punchy crystalline shatter-boom whenever a shot strikes a backward-tilted glowing amber weak point!
   */
  public playWeakPointCritical(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    // Deep punchy sub-bass boom
    const sub = this.ctx.createOscillator();
    const sg = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(148, now);
    sub.frequency.exponentialRampToValueAtTime(36, now + 0.34);
    sg.gain.setValueAtTime(0.36, now);
    sg.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
    sub.connect(sg).connect(this.sfxGain);
    sub.start(now);
    sub.stop(now + 0.38);

    // Shimmering crystalline shatter chime harmonics
    [2240, 2980, 3860, 4920].forEach((freq, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
      const t0 = now + idx * 0.015;
      osc.frequency.setValueAtTime(freq, t0);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.18, t0 + 0.24);
      g.gain.setValueAtTime(0.14 - idx * 0.02, t0);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.28);
      osc.connect(g).connect(this.sfxGain);
      osc.start(t0);
      osc.stop(t0 + 0.3);
    });
  }

  public playUpgradeSelect(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + idx * 0.055);
      g.gain.setValueAtTime(0.18, now + idx * 0.055);
      g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.055 + 0.22);
      osc.connect(g).connect(this.sfxGain);
      osc.start(now + idx * 0.055);
      osc.stop(now + idx * 0.055 + 0.24);
    });
  }

  /**
   * Prompt b: Continuous harmonic Flight Suit hover-turbine hum that smoothly shifts pitch with speed
   * and swells into an aerodynamic plasma-whoosh during Kinetic Drift.
   */
  public updateHoverTurbine(speedNorm: number, drifting: boolean): void {
    if (!this.ctx || !this.sfxGain || this.muted) {
      this.stopHoverTurbine();
      return;
    }
    const now = this.ctx.currentTime;
    if (!this.hoverOsc1) {
      const o1 = this.ctx.createOscillator();
      const o2 = this.ctx.createOscillator();
      const flt = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();
      o1.type = 'triangle';
      o2.type = 'sine';
      flt.type = 'bandpass';
      flt.Q.setValueAtTime(2.4, now);
      flt.frequency.setValueAtTime(220, now);
      g.gain.setValueAtTime(0.001, now);
      o1.connect(flt);
      o2.connect(flt);
      flt.connect(g).connect(this.sfxGain);
      o1.start(now);
      o2.start(now);
      this.hoverOsc1 = o1;
      this.hoverOsc2 = o2;
      this.hoverFilter = flt;
      this.hoverGain = g;
    }
    const s = Math.max(0, Math.min(1.5, speedNorm));
    const baseHz = 92 + s * 68 + (drifting ? 65 : 0);
    this.hoverOsc1.frequency.setTargetAtTime(baseHz, now, 0.06);
    this.hoverOsc2?.frequency.setTargetAtTime(baseHz * 2.01, now, 0.06);
    this.hoverFilter?.frequency.setTargetAtTime(drifting ? 920 : 240 + s * 320, now, 0.06);
    this.hoverGain?.gain.setTargetAtTime(drifting ? 0.14 : 0.045 + s * 0.035, now, 0.06);
  }

  public stopHoverTurbine(): void {
    if (this.hoverGain && this.ctx) {
      try {
        this.hoverGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.05);
      } catch {
        // ignore
      }
    }
  }

  public playKineticDriftWhoosh(dirSign = 0): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const dur = 0.45;
    const panner = this.ctx.createStereoPanner();
    const startPan = Math.max(-0.75, Math.min(0.75, -dirSign * 0.65));
    const endPan = Math.max(-0.75, Math.min(0.75, dirSign * 0.65));
    panner.pan.setValueAtTime(startPan, now);
    panner.pan.linearRampToValueAtTime(endPan, now + dur);
    panner.connect(this.sfxGain);

    // 1. Punchy lateral plasma thruster ignition sub-kick
    const sub = this.ctx.createOscillator();
    const sg = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(165, now);
    sub.frequency.exponentialRampToValueAtTime(48, now + 0.16);
    sg.gain.setValueAtTime(0.32, now);
    sg.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    sub.connect(sg).connect(panner);
    sub.start(now);
    sub.stop(now + 0.2);

    // 2. Twin harmonic cyan ion-ribbon plasma glide tone
    [320, 642].forEach((baseHz, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = idx === 0 ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(baseHz, now);
      osc.frequency.exponentialRampToValueAtTime(baseHz * 2.15, now + 0.14);
      osc.frequency.exponentialRampToValueAtTime(baseHz * 0.78, now + dur);
      const flt = this.ctx.createBiquadFilter();
      flt.type = 'bandpass';
      flt.Q.setValueAtTime(3.2, now);
      flt.frequency.setValueAtTime(baseHz * 2.4, now);
      flt.frequency.exponentialRampToValueAtTime(baseHz * 4.5, now + 0.18);
      flt.frequency.exponentialRampToValueAtTime(baseHz * 1.4, now + dur);
      g.gain.setValueAtTime(0.01, now);
      g.gain.linearRampToValueAtTime(idx === 0 ? 0.15 : 0.11, now + 0.06);
      g.gain.exponentialRampToValueAtTime(0.001, now + dur);
      osc.connect(flt).connect(g).connect(panner);
      osc.start(now);
      osc.stop(now + dur + 0.03);
    });

    // 3. Aerodynamic ion-ribbon whoosh + ionized electric crackle tail
    const buf = this.getNoiseBuffer(dur);
    if (buf) {
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.Q.setValueAtTime(2.4, now);
      bp.frequency.setValueAtTime(480, now);
      bp.frequency.exponentialRampToValueAtTime(2400, now + 0.15);
      bp.frequency.exponentialRampToValueAtTime(420, now + dur);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.01, now);
      g.gain.linearRampToValueAtTime(0.3, now + 0.1);
      g.gain.exponentialRampToValueAtTime(0.001, now + dur);
      src.connect(bp).connect(g).connect(panner);
      src.start(now, 0, dur + 0.02);
    }

    window.setTimeout(() => {
      try {
        panner.disconnect();
      } catch {
        /* ignore */
      }
    }, 620);
  }

  /**
   * Prompt a: Awesome high-reward Near-Miss Graze SFX —
   * crisp cyan electric spark snap + multiplier-scaled rising crystal chime (2x..24x)
   * + cryo-vent weapon cool hiss (-45% heat) + Rail Gun capacitor charge ping (+25%).
   */
  public playNearMissGraze(combo = 2): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const multRatio = Math.max(0, Math.min(1, (combo - 2) / 22));
    const pitchScale = Math.pow(2, multRatio * 0.75); // climbs smoothly up to +9 semitones at 24x!

    // 1. Crisp cyan spark flash transient + harmonic crystalline arpeggio
    [987.77, 1479.98, 1975.53].forEach((freq, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const t0 = now + idx * 0.022;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = idx === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq * pitchScale, t0);
      osc.frequency.exponentialRampToValueAtTime(freq * pitchScale * 1.16, t0 + 0.14);
      g.gain.setValueAtTime(0.24 - idx * 0.04, t0);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.22);
      osc.connect(g).connect(this.sfxGain);
      osc.start(t0);
      osc.stop(t0 + 0.24);
    });

    // 2. Pressurized cryo-cool hiss (-45% Spread heat)
    const buf = this.getNoiseBuffer(0.24);
    if (buf) {
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const hp = this.ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(2800, now);
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.18, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      src.connect(hp).connect(ng).connect(this.sfxGain);
      src.start(now, 0, 0.24);
    }

    // 3. Rail Gun capacitor +25% charge upward synth chirp
    const cap = this.ctx.createOscillator();
    const cg = this.ctx.createGain();
    cap.type = 'sawtooth';
    cap.frequency.setValueAtTime(340 * pitchScale, now + 0.03);
    cap.frequency.exponentialRampToValueAtTime(860 * pitchScale, now + 0.19);
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(2200, now + 0.03);
    cg.gain.setValueAtTime(0.12, now + 0.03);
    cg.gain.exponentialRampToValueAtTime(0.001, now + 0.21);
    cap.connect(lp).connect(cg).connect(this.sfxGain);
    cap.start(now + 0.03);
    cap.stop(now + 0.23);
  }

  /**
   * Prompt h: 3D spatial positional Doppler "zzzhwoom" whoosh as laser hurdles & pinch gates whip past each ear.
   */
  public playDopplerFlyBy(xRel = 0): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const dur = 0.45;
    const panner = this.createSpatialPanner(xRel, 0.2, -9.0, dur) ?? this.sfxGain;
    if (panner instanceof PannerNode) {
      panner.positionZ.linearRampToValueAtTime(6.0, now + dur);
    }

    const buf = this.getNoiseBuffer(dur);
    if (buf) {
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.Q.setValueAtTime(3.0, now);
      bp.frequency.setValueAtTime(1600, now);
      bp.frequency.exponentialRampToValueAtTime(220, now + dur);
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.01, now);
      ng.gain.linearRampToValueAtTime(0.32, now + 0.14);
      ng.gain.exponentialRampToValueAtTime(0.001, now + dur);
      src.connect(bp).connect(ng).connect(panner);
      src.start(now, 0, dur);
    }
    const osc = this.ctx.createOscillator();
    const og = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(660, now);
    osc.frequency.exponentialRampToValueAtTime(110, now + dur);
    og.gain.setValueAtTime(0.01, now);
    og.gain.linearRampToValueAtTime(0.14, now + 0.12);
    og.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(og).connect(panner);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  /**
   * Prompt h: Escalating HRTF-spatialized electric hum for incoming yellow Artillery / lane-strikes.
   */
  public playArtilleryHum(xRel = 0): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const dur = 1.05;
    const panner = this.createSpatialPanner(xRel, 0.5, -5.0, dur) ?? this.sfxGain;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(125, now);
    osc.frequency.exponentialRampToValueAtTime(540, now + dur);
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(480, now);
    lp.frequency.exponentialRampToValueAtTime(2400, now + dur);
    g.gain.setValueAtTime(0.02, now);
    g.gain.linearRampToValueAtTime(0.22, now + dur * 0.85);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(lp).connect(g).connect(panner);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  /**
   * Prompt h: Deep, heavy metallic structural groans whenever Dreadnought armor plates buckle and shear off.
   */
  public playBossHullGroan(xRel = 0): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const dur = 0.85;
    const panner = this.createSpatialPanner(xRel, 1.2, -10.0, dur) ?? this.sfxGain;
    [58, 88, 176].forEach((f, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const bp = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();
      osc.type = idx === 0 ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(f * 1.15, now);
      osc.frequency.exponentialRampToValueAtTime(f * 0.56, now + dur);
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(f * 2.3, now);
      bp.Q.setValueAtTime(4.2, now);
      g.gain.setValueAtTime(idx === 0 ? 0.28 : 0.14, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + dur);
      osc.connect(bp).connect(g).connect(panner);
      osc.start(now);
      osc.stop(now + dur + 0.03);
    });
  }

  /**
   * Prompt d: Awesome sci-fi SFX suite for all 5 modular enemy archetypes!
   */
  public playBastionShieldBlock(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    // Resonant magenta hex-energy deflection pulse
    [540, 810, 1215].forEach((freq, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = idx === 0 ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.52, now + 0.19);
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.Q.setValueAtTime(4.5, now);
      bp.frequency.setValueAtTime(freq * 1.4, now);
      g.gain.setValueAtTime(0.16 - idx * 0.03, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
      osc.connect(bp).connect(g).connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.22);
    });
  }

  public playPrismVaporize(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    // Shimmering crystalline core implosion chime
    [1320, 1980, 2640, 3960].forEach((f, i) => {
      if (!this.ctx || !this.sfxGain) return;
      const t0 = now + i * 0.025;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, t0);
      osc.frequency.exponentialRampToValueAtTime(f * 1.35, t0 + 0.22);
      g.gain.setValueAtTime(0.17 - i * 0.025, t0);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.26);
      osc.connect(g).connect(this.sfxGain);
      osc.start(t0);
      osc.stop(t0 + 0.28);
    });
  }

  public playPrismSplit(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    // 3 rapid crystalline scatter pings for 3 micro-shards
    [1680, 2120, 2580].forEach((f, i) => {
      if (!this.ctx || !this.sfxGain) return;
      const t0 = now + i * 0.04;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t0);
      osc.frequency.exponentialRampToValueAtTime(f * 0.72, t0 + 0.14);
      g.gain.setValueAtTime(0.18, t0);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.16);
      osc.connect(g).connect(this.sfxGain);
      osc.start(t0);
      osc.stop(t0 + 0.18);
    });
  }

  public playWraithPhaseBlink(xRel = 0): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const panner = this.createSpatialPanner(xRel, 0.4, -6, 0.4) ?? this.sfxGain;
    // Quantum teleport sweep + cyan digital glitch pop
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(280, now);
    osc.frequency.exponentialRampToValueAtTime(2400, now + 0.12);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.28);
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.setValueAtTime(3.8, now);
    bp.frequency.setValueAtTime(1400, now);
    g.gain.setValueAtTime(0.22, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
    osc.connect(bp).connect(g).connect(panner);
    osc.start(now);
    osc.stop(now + 0.32);
  }

  public playWraithTetherSnap(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    // High-voltage violet beam severed by Plasma Drift!
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(1920, now);
    osc.frequency.exponentialRampToValueAtTime(160, now + 0.2);
    g.gain.setValueAtTime(0.24, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.connect(g).connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.24);
  }

  public playOrbitalMortarDrop(xRel = 0): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const panner = this.createSpatialPanner(xRel, 0.2, -6, 0.65) ?? this.sfxGain;
    // Heavy orbital plasma column thunder drop
    const sub = this.ctx.createOscillator();
    const sg = this.ctx.createGain();
    sub.type = 'sawtooth';
    sub.frequency.setValueAtTime(220, now);
    sub.frequency.exponentialRampToValueAtTime(30, now + 0.52);
    sg.gain.setValueAtTime(0.42, now);
    sg.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
    sub.connect(sg).connect(panner);
    sub.start(now);
    sub.stop(now + 0.58);

    const buf = this.getNoiseBuffer(0.48);
    if (buf) {
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(2600, now);
      lp.frequency.exponentialRampToValueAtTime(180, now + 0.46);
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.32, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.46);
      src.connect(lp).connect(ng).connect(panner);
      src.start(now, 0, 0.48);
    }
  }

  /**
   * Prompts e-h: Sci-fi boss morphing, subsystem shatter, tether hum, and 3D Overclock card pickup SFX!
   */
  public playBossSubsystemBreak(xRel = 0): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const panner = this.createSpatialPanner(xRel, 1.5, -12, 0.7) ?? this.sfxGain;
    this.playBossHullGroan(xRel);
    [760, 1140, 1710].forEach((f, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, now + idx * 0.03);
      osc.frequency.exponentialRampToValueAtTime(f * 0.35, now + idx * 0.03 + 0.32);
      g.gain.setValueAtTime(0.2 - idx * 0.04, now + idx * 0.03);
      g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.03 + 0.34);
      osc.connect(g).connect(panner);
      osc.start(now + idx * 0.03);
      osc.stop(now + idx * 0.03 + 0.36);
    });
  }

  public playBossFormMorph(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    // Deep Dyson polyhedron harmonic shift + crystalline resonance
    [110, 165, 330, 660].forEach((f, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = idx < 2 ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.exponentialRampToValueAtTime(f * (idx % 2 === 0 ? 1.5 : 0.75), now + 0.65);
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(600, now);
      lp.frequency.exponentialRampToValueAtTime(3200, now + 0.35);
      lp.frequency.exponentialRampToValueAtTime(800, now + 0.65);
      g.gain.setValueAtTime(0.02, now);
      g.gain.linearRampToValueAtTime(idx === 0 ? 0.24 : 0.14, now + 0.18);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.68);
      osc.connect(lp).connect(g).connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.7);
    });
  }

  public playOverclockCardDeploy(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    [392, 523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      if (!this.ctx || !this.sfxGain) return;
      const t0 = now + i * 0.055;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t0);
      g.gain.setValueAtTime(0.18, t0);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.35);
      osc.connect(g).connect(this.sfxGain);
      osc.start(t0);
      osc.stop(t0 + 0.38);
    });
  }
}
