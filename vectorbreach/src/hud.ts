import { GameState } from './types';

export interface GridMetrics {
  width: number;
  height: number;
  centerX: number;
  centerY: number;
  cellSize: number;
  maxCol: number;
  maxRow: number;
}

const CSS_5CM_PX = (5 * 96) / 2.54;

export function measureSnapGridZonePx(): number {
  if (typeof document === 'undefined') return CSS_5CM_PX;
  const el = document.getElementById('aim-grid-canvas');
  if (!el) return CSS_5CM_PX;
  const rect = el.getBoundingClientRect();
  if (rect.width > 1 && rect.height > 1) {
    return Math.min(rect.width, rect.height);
  }
  return CSS_5CM_PX;
}

export function computeGridMetrics(w: number, h: number, zonePx = measureSnapGridZonePx()): GridMetrics {
  const width = Math.max(1, w);
  const height = Math.max(1, h);
  const centerX = width * 0.5;
  const centerY = height * 0.5;
  // Centered 5 x 5 cm snap zone (clamped only if viewport itself is smaller than 5 cm)
  const gridSpan = Math.max(32, Math.min(zonePx > 0 ? zonePx : CSS_5CM_PX, width, height));
  // Small grid cells (~15-17px) with an odd cell count so cell (0,0) aligns dead-center
  const targetCellPx = 15;
  const maxCol = Math.max(1, Math.min(6, Math.floor((gridSpan / targetCellPx - 1) * 0.5)));
  const maxRow = maxCol;
  const cellSize = gridSpan / (maxCol * 2 + 1);
  return { width, height, centerX, centerY, cellSize, maxCol, maxRow };
}

export interface TouchZoneVisualState {
  visible: boolean;
  aimActive: boolean;
  aimX: number;
  aimY: number;
  moveActive: boolean;
  moveX: number;
  moveY: number;
  aimFiring?: boolean;
}

export interface UpgradeCardDef {
  id: 'prism_split' | 'parry_nova' | 'seeker_micro' | 'aegis_repair' | 'emp_chain';
  name: string;
  desc: string;
  tag: string;
}

export class HudController {
  private rootEl = document.getElementById('game-root')!;
  private visorFx = document.getElementById('visor-fx')!;
  private gridCanvas = document.getElementById('aim-grid-canvas') as HTMLCanvasElement;
  private gridCtx = this.gridCanvas.getContext('2d')!;
  private touchZonesEl = document.getElementById('touch-zones')!;
  private touchAimPad = document.getElementById('touch-aim-pad')!;
  private touchMovePad = document.getElementById('touch-move-pad')!;
  private touchAimPuck = document.getElementById('touch-aim-puck')!;
  private touchMovePuck = document.getElementById('touch-move-puck')!;
  private touchParryBtn = document.getElementById('touch-parry-btn');
  private touchParryLabel = document.getElementById('touch-parry-label');
  private touchEmpBtn = document.getElementById('touch-emp-btn');
  private touchEmpLabel = document.getElementById('touch-emp-label');
  private touchEmpRing = document.getElementById('touch-emp-ring') as SVGCircleElement | null;
  private hudLayer = document.getElementById('hud-layer')!;
  private reticleEl = document.getElementById('reticle')!;
  private popupLayer = document.getElementById('popup-layer')!;

  private titleScreen = document.getElementById('screen-title')!;
  private pauseScreen = document.getElementById('screen-pause')!;
  private gameOverScreen = document.getElementById('screen-gameover')!;
  private draftScreen = document.getElementById('screen-upgrade-draft');
  private draftCardsContainer = document.getElementById('draft-cards-container');
  private draftTimerBar = document.getElementById('draft-timer-bar');

  private hullVal = document.getElementById('hud-hull-val')!;
  private hullBar = document.getElementById('hud-hull-bar')!;
  private shieldVal = document.getElementById('hud-shield-val')!;
  private shieldBar = document.getElementById('hud-shield-bar')!;
  private waveLabel = document.getElementById('hud-wave-label')!;
  private threatLabel = document.getElementById('hud-threat-label')!;
  private bannerEl = document.getElementById('hud-banner')!;

  private scoreEl = document.getElementById('hud-score')!;
  private multEl = document.getElementById('hud-mult')!;
  private streakBar = document.getElementById('hud-streak-bar')!;

  private empPill = document.getElementById('hud-emp-pill')!;
  private empText = document.getElementById('hud-emp-text')!;
  private empBar = document.getElementById('hud-emp-bar')!;
  private dashPill = document.getElementById('hud-dash-pill')!;
  private dashText = document.getElementById('hud-dash-text')!;
  private dashBar = document.getElementById('hud-dash-bar')!;
  private parryPill = document.getElementById('hud-parry-pill')!;
  private parryText = document.getElementById('hud-parry-text')!;

  private titleBest = document.getElementById('title-best-score')!;
  private muteBtn = document.getElementById('btn-mute')!;
  private musicToggleBtn = document.getElementById('btn-music-toggle');
  private aimAssistBtn = document.getElementById('btn-aim-assist');
  private sensInput = document.getElementById('input-sens') as HTMLInputElement | null;
  private sensLabel = document.getElementById('lbl-sens');
  private fullscreenMenuBtn = document.getElementById('btn-fullscreen-menu');
  private hostilesBar = document.getElementById('hud-hostiles-bar');
  private tiltBtn = document.getElementById('btn-tilt')!;
  private titleMuteBtn = document.getElementById('btn-title-mute')!;

  private goScore = document.getElementById('go-score')!;
  private goBest = document.getElementById('go-best')!;
  private goWave = document.getElementById('go-wave')!;
  private goMult = document.getElementById('go-mult')!;
  private goParries = document.getElementById('go-parries')!;
  private goKills = document.getElementById('go-kills')!;

  private bannerTimer = 0;
  private hitFlashTimer = 0;
  private damageFlashTimer = 0;
  private parryFlashTimer = 0;
  private dashFlashTimer = 0;
  private empFlashTimer = 0;
  private glitchTimer = 0;
  private movePadParryPulseTimer = 0;

  private gridCleared = false;

  constructor(callbacks: {
    onStart: () => void;
    onRestart: () => void;
    onPause: () => void;
    onResume: () => void;
    onToggleMute: () => void;
    onToggleMusic?: () => void;
    onToggleAimAssist?: () => void;
    onChangeSensitivity?: (val: number) => void;
    onToggleFullscreen?: () => void;
    onToggleTilt: () => void;
    onTouchParryStart?: () => void;
    onTouchParryEnd?: () => void;
    onTouchEmp?: () => void;
  }) {
    document.getElementById('btn-start')?.addEventListener('click', (e) => {
      e.stopPropagation();
      callbacks.onStart();
    });
    document.getElementById('btn-restart')?.addEventListener('click', (e) => {
      e.stopPropagation();
      callbacks.onRestart();
    });
    document.getElementById('btn-restart-pause')?.addEventListener('click', (e) => {
      e.stopPropagation();
      callbacks.onRestart();
    });
    document.getElementById('btn-pause')?.addEventListener('click', (e) => {
      e.stopPropagation();
      callbacks.onPause();
    });
    document.getElementById('btn-resume')?.addEventListener('click', (e) => {
      e.stopPropagation();
      callbacks.onResume();
    });
    this.muteBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      callbacks.onToggleMute();
    });
    this.tiltBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      callbacks.onToggleTilt();
    });
    this.titleMuteBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      callbacks.onToggleMute();
    });
    this.musicToggleBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      callbacks.onToggleMusic?.();
    });
    this.aimAssistBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      callbacks.onToggleAimAssist?.();
    });
    this.sensInput?.addEventListener('input', (e) => {
      e.stopPropagation();
      const v = parseFloat(this.sensInput!.value) || 1.0;
      if (this.sensLabel) this.sensLabel.textContent = `${v.toFixed(1)}x`;
      callbacks.onChangeSensitivity?.(v);
    });
    this.fullscreenMenuBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      callbacks.onToggleFullscreen?.();
    });

    if (this.touchParryBtn) {
      let parryPointerId: number | null = null;
      this.touchParryBtn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        parryPointerId = e.pointerId;
        try {
          this.touchParryBtn?.setPointerCapture(e.pointerId);
        } catch {
          // ignore synthetic event capture failure
        }
        this.touchParryBtn?.classList.add('pressed');
        callbacks.onTouchParryStart?.();
      });
      const endParry = (e: PointerEvent) => {
        if (parryPointerId !== null && e.pointerId !== parryPointerId) return;
        e.stopPropagation();
        parryPointerId = null;
        this.touchParryBtn?.classList.remove('pressed');
        callbacks.onTouchParryEnd?.();
      };
      this.touchParryBtn.addEventListener('pointerup', endParry);
      this.touchParryBtn.addEventListener('pointercancel', endParry);
      this.touchParryBtn.addEventListener('lostpointercapture', endParry);
    }

    if (this.touchEmpBtn) {
      this.touchEmpBtn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        this.touchEmpBtn?.classList.add('pressed');
        callbacks.onTouchEmp?.();
      });
      const endEmp = (e: PointerEvent) => {
        e.stopPropagation();
        this.touchEmpBtn?.classList.remove('pressed');
      };
      this.touchEmpBtn.addEventListener('pointerup', endEmp);
      this.touchEmpBtn.addEventListener('pointercancel', endEmp);
      this.touchEmpBtn.addEventListener('pointerleave', endEmp);
    }
  }

  showBanner(text: string, tone: 'pink' | 'cyan' | 'amber' = 'pink', duration = 2.0): void {
    this.bannerEl.textContent = text;
    this.bannerEl.classList.remove('cyan', 'amber', 'visible');
    if (tone === 'cyan') this.bannerEl.classList.add('cyan');
    if (tone === 'amber') this.bannerEl.classList.add('amber');
    void this.bannerEl.offsetWidth;
    this.bannerEl.classList.add('visible');
    this.bannerTimer = duration;
  }

  triggerHitMarker(): void {
    this.hitFlashTimer = 0.12;
    this.reticleEl.classList.add('hit-flash');
  }

  triggerDamageFlash(): void {
    this.damageFlashTimer = 0.24;
    this.visorFx.classList.add('damage-flash');
  }

  triggerParryFlash(): void {
    this.parryFlashTimer = 0.22;
    this.visorFx.classList.add('parry-flash');
  }

  triggerDashFlash(): void {
    this.dashFlashTimer = 0.22;
    this.visorFx.classList.add('dash-flash');
  }

  triggerEmpFlash(): void {
    this.empFlashTimer = 0.34;
    this.visorFx.classList.add('emp-flash');
  }

  triggerMovePadParryPulse(): void {
    this.movePadParryPulseTimer = 0.28;
    this.touchMovePad.classList.add('parry-pulse');
  }

  triggerGlitchFx(): void {
    this.glitchTimer = 0.45;
    this.visorFx.classList.remove('glitch-active');
    void this.visorFx.offsetWidth;
    this.visorFx.classList.add('glitch-active');
    this.reticleEl.classList.add('glitching');
  }

  spawnPopup(screenX: number, screenY: number, text: string, isParry = false): void {
    const el = document.createElement('div');
    el.className = isParry ? 'score-popup parry' : 'score-popup';
    el.textContent = text;
    const stackOffset = (this.popupLayer.childElementCount % 4) * 24;
    el.style.left = `${screenX}px`;
    el.style.top = `${screenY - stackOffset}px`;
    this.popupLayer.appendChild(el);
    setTimeout(() => el.remove(), 650);
  }

  updateReticleAndGrid(
    metrics: GridMetrics,
    _col: number,
    _row: number,
    snappedPxX: number,
    snappedPxY: number,
    firing: boolean,
    shieldUp: boolean
  ): void {
    // Preserve exact original reticle sizing across desktop and mobile viewports
    const minDim = Math.min(metrics.width, metrics.height);
    const baseCellSize = Math.round(Math.max(30, Math.min(38, minDim / 11)));
    const reticleSize = Math.round(baseCellSize * 1.28);
    this.reticleEl.style.width = `${reticleSize}px`;
    this.reticleEl.style.height = `${reticleSize}px`;
    this.reticleEl.style.transform = `translate3d(${snappedPxX}px, ${snappedPxY}px, 0) translate(-50%, -50%)`;
    this.reticleEl.classList.toggle('firing', firing);
    this.reticleEl.classList.toggle('shield-up', shieldUp);

    // Snap grid is completely invisible; keep canvas cleared
    if (!this.gridCleared) {
      this.gridCtx.clearRect(0, 0, this.gridCanvas.width, this.gridCanvas.height);
      this.gridCleared = true;
    }
  }

  updateTouchZones(state: TouchZoneVisualState): void {
    this.touchZonesEl.classList.toggle('active', state.visible);
    if (!state.visible) return;

    this.touchAimPad.classList.toggle('engaged', state.aimActive);
    this.touchAimPad.classList.toggle('fire-pulse', Boolean(state.aimFiring));
    this.touchMovePad.classList.toggle('engaged', state.moveActive);

    this.touchAimPuck.classList.toggle('visible', state.aimActive);
    if (state.aimActive) {
      this.touchAimPuck.style.left = `${state.aimX}px`;
      this.touchAimPuck.style.top = `${state.aimY}px`;
    }

    this.touchMovePuck.classList.toggle('visible', state.moveActive);
    if (state.moveActive) {
      this.touchMovePuck.style.left = `${state.moveX}px`;
      this.touchMovePuck.style.top = `${state.moveY}px`;
    }
  }

  tickTimers(dt: number): void {
    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) {
        this.bannerEl.classList.remove('visible');
      }
    }
    if (this.hitFlashTimer > 0) {
      this.hitFlashTimer -= dt;
      if (this.hitFlashTimer <= 0) {
        this.reticleEl.classList.remove('hit-flash');
      }
    }
    if (this.damageFlashTimer > 0) {
      this.damageFlashTimer -= dt;
      if (this.damageFlashTimer <= 0) {
        this.visorFx.classList.remove('damage-flash');
      }
    }
    if (this.parryFlashTimer > 0) {
      this.parryFlashTimer -= dt;
      if (this.parryFlashTimer <= 0) {
        this.visorFx.classList.remove('parry-flash');
      }
    }
    if (this.dashFlashTimer > 0) {
      this.dashFlashTimer -= dt;
      if (this.dashFlashTimer <= 0) {
        this.visorFx.classList.remove('dash-flash');
      }
    }
    if (this.empFlashTimer > 0) {
      this.empFlashTimer -= dt;
      if (this.empFlashTimer <= 0) {
        this.visorFx.classList.remove('emp-flash');
      }
    }
    if (this.glitchTimer > 0) {
      this.glitchTimer -= dt;
      if (this.glitchTimer <= 0) {
        this.reticleEl.classList.remove('glitching');
      }
    }
    if (this.movePadParryPulseTimer > 0) {
      this.movePadParryPulseTimer -= dt;
      if (this.movePadParryPulseTimer <= 0) {
        this.touchMovePad.classList.remove('parry-pulse');
      }
    }
  }

  showUpgradeDraft(cards: UpgradeCardDef[], onSelect: (idx: number) => void): void {
    if (!this.draftScreen || !this.draftCardsContainer) return;
    this.draftCardsContainer.innerHTML = '';
    cards.forEach((card, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'upgrade-card';
      btn.innerHTML = `
        <span class="upgrade-key-badge">[${idx + 1}]</span>
        <div class="upgrade-card-name">${card.name}</div>
        <div class="upgrade-card-desc">${card.desc}</div>
        <div class="upgrade-card-tag">${card.tag}</div>
      `;
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        onSelect(idx);
      });
      this.draftCardsContainer!.appendChild(btn);
    });
    this.draftScreen.classList.remove('hidden');
  }

  updateUpgradeDraftTimer(fraction: number): void {
    if (!this.draftTimerBar) return;
    const pct = Math.max(0, Math.min(100, fraction * 100));
    this.draftTimerBar.style.width = `${pct}%`;
  }

  hideUpgradeDraft(): void {
    this.draftScreen?.classList.add('hidden');
  }

  setTouchMode(isTouch: boolean): void {
    this.rootEl.classList.toggle('touch-mode', isTouch);
  }

  sync(state: GameState): void {
    const isTitle = state.screen === 'title';
    const isPlaying = state.screen === 'playing';
    const isPaused = state.screen === 'paused';
    const isGameOver = state.screen === 'gameover';

    this.titleScreen.classList.toggle('hidden', !isTitle);
    this.pauseScreen.classList.toggle('hidden', !isPaused);
    this.gameOverScreen.classList.toggle('hidden', !isGameOver);
    this.hudLayer.classList.toggle('hidden', isTitle);
    this.gridCanvas.classList.toggle('hidden', !isPlaying);
    this.reticleEl.classList.toggle('hidden', !isPlaying);
    this.rootEl.classList.toggle('playing-cursor', isPlaying);

    this.titleBest.textContent = `HIGH SCORE: ${state.highScore.toLocaleString('en-US').padStart(6, '0')}`;
    this.muteBtn.textContent = state.muted ? 'SFX OFF' : 'SFX ON';
    this.titleMuteBtn.textContent = state.muted ? 'AUDIO: OFF' : 'AUDIO: ON';
    this.tiltBtn.textContent = state.tiltEnabled ? 'TILT ON' : 'TILT OFF';
    this.tiltBtn.classList.toggle('active', state.tiltEnabled);

    const hullPct = Math.max(0, Math.min(100, Math.round((state.hull / state.maxHull) * 100)));
    this.hullVal.textContent = `${hullPct}%`;
    this.hullBar.style.width = `${hullPct}%`;

    const shieldPct = Math.max(
      0,
      Math.min(100, Math.round((state.shieldEnergy / state.maxShieldEnergy) * 100))
    );
    this.shieldVal.textContent = `${shieldPct}%`;
    this.shieldBar.style.width = `${shieldPct}%`;

    this.waveLabel.textContent = `LVL ${state.level} · W${String(state.wave).padStart(2, '0')}`;
    this.threatLabel.textContent = state.bossActive
      ? 'SECTOR BOSS'
      : `HOSTILES: ${state.enemiesRemaining}`;
    if (this.hostilesBar) {
      const pct = state.bossActive ? 100 : Math.min(100, state.enemiesRemaining * 10);
      this.hostilesBar.style.width = `${Math.max(4, pct)}%`;
    }

    this.scoreEl.textContent = state.score.toLocaleString('en-US').padStart(6, '0');
    this.multEl.textContent = state.multiplier >= 8 ? '8x MAX' : `${state.multiplier}x`;
    this.multEl.classList.toggle('max-tier', state.multiplier >= 6);

    const streakProgress = ((state.hitStreak % 4) / 4) * 100;
    this.streakBar.style.width = state.multiplier >= 8 ? '100%' : `${streakProgress}%`;

    const dashReady = state.dashCooldown <= 0.01;
    this.dashPill.classList.toggle('ready', dashReady || state.player.isDashing);
    this.dashText.textContent = state.player.isDashing
      ? 'DASHING!'
      : dashReady
      ? 'DASH READY'
      : `DASH ${state.dashCooldown.toFixed(1)}S`;
    const dashPct = dashReady
      ? 100
      : Math.max(0, Math.min(100, (1 - state.dashCooldown / state.dashMaxCooldown) * 100));
    this.dashBar.style.width = `${dashPct}%`;

    const empReady = state.empCooldown <= 0.01;
    this.empPill.classList.toggle('ready', empReady);
    this.empText.textContent = empReady ? 'EMP READY' : `EMP ${state.empCooldown.toFixed(1)}S`;
    const empPct = empReady
      ? 100
      : Math.max(0, Math.min(100, (1 - state.empCooldown / state.empMaxCooldown) * 100));
    this.empBar.style.width = `${empPct}%`;

    const parryAlert = Boolean(state.parryableInWindow);
    this.parryPill.classList.toggle('ready', state.player.shieldActive || parryAlert);
    this.parryPill.classList.toggle('parry-alert', parryAlert);
    this.parryText.textContent = parryAlert
      ? 'PARRY NOW!'
      : state.player.parryWindow
      ? 'PARRY WINDOW!'
      : state.player.shieldActive
      ? 'SHIELD ACTIVE'
      : 'SHIELD PARRY';

    // Sync glowing mobile PARRY and EMP buttons
    if (this.touchEmpBtn) {
      this.touchEmpBtn.classList.toggle('ready', empReady);
      this.touchEmpBtn.classList.toggle('cooling', !empReady);
      if (this.touchEmpLabel) {
        this.touchEmpLabel.textContent = empReady ? 'EMP' : `${Math.ceil(state.empCooldown)}S`;
      }
      if (this.touchEmpRing) {
        const circumference = 176;
        this.touchEmpRing.style.strokeDashoffset = `${circumference * (1 - empPct / 100)}`;
      }
    }
    if (this.touchParryBtn) {
      this.touchParryBtn.classList.toggle('active', state.player.shieldActive);
      this.touchParryBtn.classList.toggle('parry-alert', parryAlert);
      if (this.touchParryLabel) {
        this.touchParryLabel.textContent = parryAlert
          ? 'PARRY!'
          : state.player.shieldActive
          ? 'SHIELD'
          : 'PARRY';
      }
    }

    if (isGameOver) {
      this.goScore.textContent = state.score.toLocaleString('en-US');
      this.goBest.textContent = state.highScore.toLocaleString('en-US');
      this.goWave.textContent = String(state.wave);
      this.goMult.textContent = `${state.maxMultiplierReached}x`;
      this.goParries.textContent = String(state.parries);
      this.goKills.textContent = String(state.kills);
    }
  }
}
