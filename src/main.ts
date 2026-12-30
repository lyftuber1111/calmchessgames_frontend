import { detectDeviceType, loadDeviceLevelPack } from '../levels/deviceLoader';
import { ArcadeAudio } from './audio';
import { TitanDriftGame } from './game';
import { MobileFullscreenController } from './mobileFullscreen';
import { loadGameAssets } from './models';
import type { GameStateSnapshot } from './types';

function $(id: string): HTMLElement {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Missing DOM element #${id}`);
  return el;
}

async function boot(): Promise<void> {
  const canvas = $('game-canvas') as HTMLCanvasElement;
  const titleOverlay = $('title-overlay');
  const upgradeOverlay = $('upgrade-overlay');
  const upgradeGrid = $('upgrade-grid');
  const pauseOverlay = $('pause-overlay');
  const gameoverOverlay = $('gameover-overlay');
  const hudRoot = $('hud-root');

  const btnStart = $('btn-start') as HTMLButtonElement;
  const btnTitleMute = document.getElementById('btn-title-mute') as HTMLButtonElement | null;
  const fsToastEl = document.getElementById('fs-toast');
  const btnResume = $('btn-resume') as HTMLButtonElement;
  const btnRestart = $('btn-restart') as HTMLButtonElement;
  const btnPause = $('btn-pause') as HTMLButtonElement;
  const btnMute = $('btn-mute') as HTMLButtonElement;
  const btnAutoFire = $('btn-autofire') as HTMLButtonElement;

  const elScore = $('hud-score');
  const elBest = $('hud-best');
  const elWave = $('hud-wave');
  const elCombo = $('hud-combo');
  const elHullPips = $('hud-hull-pips');

  const elShieldCard = $('meter-shield-card');
  const elShieldFill = $('meter-shield-fill');
  const elShieldLabel = $('meter-shield-label');
  const elSpreadCard = $('meter-spread-card');
  const elSpreadLabel = $('meter-spread-label');
  const elSpreadValue = $('meter-spread-value');
  const elSpreadFill = $('meter-spread-fill');
  const elRailFill = $('meter-rail-fill');
  const elRailLabel = $('meter-rail-label');
  const elDodgeBadge = $('meter-dodge-badge');

  const elBossPanel = $('boss-panel');
  const elBossName = $('boss-name');
  const elBossTimer = $('boss-timer');
  const elBossTimerFill = $('boss-timer-fill');
  const elBossPorts = $('boss-ports');

  const elGoScore = $('go-score');
  const elGoBest = $('go-best');
  const elGoWave = $('go-wave');
  const elGoReason = $('go-reason');
  const elTitleBest = $('title-best');

  const touchControls = $('touch-controls');
  const hudBottomRow = $('hud-bottom-row');
  const touchJoypadZone = $('touch-joypad-zone');
  const touchJoypad = $('touch-joypad');
  const touchJoypadKnob = $('touch-joypad-knob');
  const joypadUp = $('joypad-up');
  const joypadDown = $('joypad-down');
  const joypadLeft = $('joypad-left');
  const joypadRight = $('joypad-right');
  const touchAimpadZone = $('touch-aimpad-zone');
  const touchAimpad = $('touch-aimpad');
  const touchAimpadKnob = $('touch-aimpad-knob');
  const aimpadUp = $('aimpad-up');
  const aimpadDown = $('aimpad-down');
  const aimpadLeft = $('aimpad-left');
  const aimpadRight = $('aimpad-right');
  const aimpadHeatArc = document.getElementById('aimpad-heat-arc') as SVGCircleElement | null;
  const aimpadCooldownText = $('aimpad-cooldown-text');
  const aimpadLabel = $('aimpad-label');
  const btnTouchPulse = $('btn-touch-pulse') as HTMLButtonElement;
  const btnTouchDodge = $('btn-touch-dodge') as HTMLButtonElement;
  const btnTouchRail = $('btn-touch-rail') as HTMLButtonElement;

  const AIM_RING_CIRCUMFERENCE = 2 * Math.PI * 51;
  const computeHeatPalette = (heat: number): { hex: string; glow: string; tint: string } => {
    const t = Math.max(0, Math.min(1, heat));
    let r: number;
    let g: number;
    let b: number;
    if (t < 0.5) {
      // Cyan (#00f0ff) -> Amber/Orange (#ff9a1f)
      const u = t / 0.5;
      r = Math.round(0 + (255 - 0) * u);
      g = Math.round(240 + (154 - 240) * u);
      b = Math.round(255 + (31 - 255) * u);
    } else {
      // Amber/Orange (#ff9a1f) -> Hot Red (#ff2248)
      const u = (t - 0.5) / 0.5;
      r = 255;
      g = Math.round(154 + (34 - 154) * u);
      b = Math.round(31 + (72 - 31) * u);
    }
    return {
      hex: `rgb(${r}, ${g}, ${b})`,
      glow: `rgba(${r}, ${g}, ${b}, 0.58)`,
      tint: `rgba(${r}, ${g}, ${b}, 0.18)`,
    };
  };

  const isTouchCapable = (): boolean =>
    (window.matchMedia?.('(pointer: coarse)').matches ?? false) ||
    navigator.maxTouchPoints > 0 ||
    'ontouchstart' in window;
  let touchDetected = isTouchCapable();

  // Wait briefly for fonts & load 3D models + textures
  btnStart.disabled = true;
  btnStart.textContent = 'LOADING...';

  const audio = new ArcadeAudio(false);
  const deviceType = await detectDeviceType();
  const [assets, deviceLevelPack] = await Promise.all([
    loadGameAssets(),
    loadDeviceLevelPack(deviceType),
  ]);
  if (document.fonts?.ready) {
    await Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 800))]);
  }

  let latestState: GameStateSnapshot | null = null;
  let resetJoypadVisuals = (): void => {};
  let invalidatePadMetrics = (): void => {};
  let wasTouchShown = false;
  let lastUpgradeKey = '';
  let lastStyledSector = -1;
  let gameRef: TitanDriftGame | null = null;

  // Dirty-check HUD cache so 30Hz HUD ticks avoid DOM thrashing / forced reflows that degrade thumb pad responsiveness
  let prevScreen = '';
  let prevScore = -1;
  let prevHighScore = -1;
  let prevWaveText = '';
  let prevCombo = -1;
  let prevLives = -1;
  let prevMaxLives = -1;
  let prevMuted: boolean | null = null;
  let prevAutoFire: boolean | null = null;
  let prevShieldPct = -1;
  let prevShieldStateKey = '';
  let prevSpreadStateKey = '';
  let prevAimPadKey = '';
  let prevRailPct = -1;
  let prevRailFull: boolean | null = null;
  let prevDodgeKey = '';
  let prevBossVisible: boolean | null = null;
  let prevBossName = '';
  let prevBossTimerText = '';
  let prevBossPortsText = '';
  let prevGoKey = '';

  const applyFlightSuitCardStyle = (sectorNumber: number): void => {
    if (sectorNumber === lastStyledSector) return;
    lastStyledSector = sectorNumber;
    const levelDef = deviceLevelPack.getLevel(Math.max(1, sectorNumber));
    upgradeOverlay.dataset.deviceType = levelDef.deviceType;
    upgradeOverlay.dataset.sector = String(sectorNumber);
    // Keep 3-across 63px sans-serif Flight Suit Overclock cards crisp across all sectors & devices
    upgradeOverlay.style.setProperty('--suit-card-font', 'sans-serif');
  };
  applyFlightSuitCardStyle(1);

  const renderHud = (s: GameStateSnapshot): void => {
    latestState = s;
    applyFlightSuitCardStyle(s.sector);

    // Screens (only toggle classes when screen transitions)
    if (s.screen !== prevScreen) {
      prevScreen = s.screen;
      titleOverlay.classList.toggle('hidden', s.screen !== 'title');
      upgradeOverlay.classList.toggle('hidden', s.screen !== 'upgrade');
      pauseOverlay.classList.toggle('hidden', s.screen !== 'paused');
      gameoverOverlay.classList.toggle('hidden', s.screen !== 'gameover');
      hudRoot.classList.toggle('hidden', s.screen === 'title');
    }

    // Render Overclock Upgrade cards only when choices change
    if (s.screen === 'upgrade' && s.pendingUpgrades.length > 0) {
      const key = s.pendingUpgrades.map((u) => u.id).join('|');
      if (key !== lastUpgradeKey) {
        lastUpgradeKey = key;
        upgradeGrid.innerHTML = '';
        s.pendingUpgrades.forEach((u, idx) => {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'upgrade-card';
          btn.innerHTML = `
            <span class="upgrade-tag">[${idx + 1}] ${u.tag}</span>
            <span class="upgrade-name">${u.name}</span>
            <span class="upgrade-desc">${u.description}</span>
          `;
          btn.addEventListener('click', () => {
            gameRef?.selectUpgrade(u.id);
          });
          upgradeGrid.appendChild(btn);
        });
      }
    } else if (s.screen !== 'upgrade') {
      lastUpgradeKey = '';
    }

    const showTouch = s.screen === 'playing' && touchDetected;
    if (showTouch !== wasTouchShown) {
      touchControls.classList.toggle('hidden', !showTouch);
      hudBottomRow.classList.toggle('touch-active', showTouch);
      if (showTouch) {
        invalidatePadMetrics();
      } else {
        resetJoypadVisuals();
      }
      wasTouchShown = showTouch;
    }

    // Update upper-right aim pad heat ring & 10s overheat cooldown indicator ONLY when visibly changed
    const overheated = s.player.spreadOverheated;
    const heat = s.player.spreadHeat;
    const ventReady = s.player.spreadVentReady;
    const heatStep = Math.round(heat * 100);
    const coolSec = overheated ? Math.ceil(s.player.spreadCooldownLeft) : 0;
    const coolPct = overheated
      ? Math.round(Math.max(0, Math.min(1, s.player.spreadCooldownLeft / Math.max(s.player.spreadCooldownMax, 0.1))) * 100)
      : 0;
    const aimPadKey = `${overheated ? 1 : 0}|${heatStep}|${coolSec}|${coolPct}|${ventReady ? 1 : 0}|${s.player.spreadActive ? 1 : 0}`;
    if (aimPadKey !== prevAimPadKey) {
      prevAimPadKey = aimPadKey;
      touchAimpad.classList.toggle('overheated', overheated);
      if (overheated) {
        const coolRatio = coolPct / 100;
        if (aimpadHeatArc) {
          aimpadHeatArc.style.strokeDashoffset = `${(AIM_RING_CIRCUMFERENCE * (1 - coolRatio)).toFixed(2)}`;
        }
        aimpadCooldownText.textContent = `${coolSec}s`;
        aimpadCooldownText.classList.remove('hidden');
        aimpadLabel.textContent = 'COOLING';
        touchAimpad.style.removeProperty('--aim-color');
        touchAimpad.style.removeProperty('--aim-glow');
        touchAimpad.style.removeProperty('--aim-tint');
      } else {
        const palette = computeHeatPalette(heat);
        touchAimpad.style.setProperty('--aim-color', palette.hex);
        touchAimpad.style.setProperty('--aim-glow', palette.glow);
        touchAimpad.style.setProperty('--aim-tint', palette.tint);
        if (aimpadHeatArc) {
          aimpadHeatArc.style.strokeDashoffset = `${(AIM_RING_CIRCUMFERENCE * (1 - heat)).toFixed(2)}`;
        }
        aimpadCooldownText.classList.add('hidden');
        aimpadLabel.textContent = ventReady ? 'VENT!' : s.player.spreadActive ? 'SPREAD' : 'AIM';
      }
    }

    if (s.highScore !== prevHighScore) {
      prevHighScore = s.highScore;
      const bestFmt = s.highScore.toLocaleString();
      elTitleBest.textContent = s.highScore > 0 ? `BEST SCORE ${bestFmt}` : 'DREADNOUGHT ASSAULT';
      elBest.textContent = bestFmt;
    }

    // Top-left stats (dirty-checked)
    if (s.score !== prevScore) {
      prevScore = s.score;
      elScore.textContent = s.score.toLocaleString();
    }
    const waveText = s.endlessOverdrive
      ? `OD W${String(s.wave).padStart(2, '0')}`
      : `S${s.sector} W${s.waveInSector}`;
    if (waveText !== prevWaveText) {
      prevWaveText = waveText;
      elWave.textContent = waveText;
    }
    if (s.combo !== prevCombo) {
      prevCombo = s.combo;
      if (s.combo > 1) {
        elCombo.textContent = `x${s.combo}`;
        elCombo.classList.remove('hidden');
      } else {
        elCombo.classList.add('hidden');
      }
    }

    // Hull integrity pips — ONLY rebuild DOM when lives or maxLives actually changes (prevents 30Hz forced reflow!)
    if (s.lives !== prevLives || s.maxLives !== prevMaxLives) {
      prevLives = s.lives;
      prevMaxLives = s.maxLives;
      let pipsHtml = '';
      for (let i = 0; i < s.maxLives; i++) {
        pipsHtml += `<span class="hull-pip ${i < s.lives ? 'active' : ''}"></span>`;
      }
      elHullPips.innerHTML = pipsHtml;
    }

    // Buttons state
    if (s.muted !== prevMuted) {
      prevMuted = s.muted;
      btnMute.textContent = s.muted ? 'AUDIO OFF' : 'AUDIO ON';
      btnMute.classList.toggle('dim', s.muted);
    }
    if (s.autoFire !== prevAutoFire) {
      prevAutoFire = s.autoFire;
      btnAutoFire.textContent = s.autoFire ? 'AUTO ON' : 'AUTO OFF';
      btnAutoFire.classList.toggle('dim', !s.autoFire);
    }

    // Shield meter & active pulse feedback
    const shieldPct = Math.round(s.player.shieldCooldownPct * 100);
    const shieldStateKey = `${shieldPct}|${s.player.shieldReady ? 1 : 0}|${s.player.shieldCharges}|${s.player.shieldMaxCharges}|${s.player.shieldPulseActive ? 1 : 0}`;
    if (shieldStateKey !== prevShieldStateKey) {
      prevShieldStateKey = shieldStateKey;
      if (shieldPct !== prevShieldPct) {
        prevShieldPct = shieldPct;
        elShieldFill.style.width = `${shieldPct}%`;
      }
      const shieldFull = s.player.shieldReady && s.player.shieldCharges >= s.player.shieldMaxCharges;
      const shieldPartial =
        s.player.shieldReady && s.player.shieldCharges > 0 && s.player.shieldCharges < s.player.shieldMaxCharges;
      elShieldFill.classList.toggle('ready', shieldFull);
      elShieldFill.classList.toggle('partial', shieldPartial);
      elShieldCard.classList.toggle('shield-pulsing', s.player.shieldPulseActive);
      elShieldLabel.textContent = s.player.shieldPulseActive
        ? 'DEFLECT PULSE!'
        : s.player.shieldReady
          ? `SHIELD ${s.player.shieldCharges}/${s.player.shieldMaxCharges} [C]`
          : `RECHARGE ${shieldPct}%`;
    }

    // Desktop Wide-Spread Heat, Active Vent-Ready & Overheat Cooldown meter
    const coolDec = overheated ? s.player.spreadCooldownLeft.toFixed(1) : '';
    const spreadStateKey = `${overheated ? 1 : 0}|${ventReady ? 1 : 0}|${heatStep}|${coolDec}|${s.player.spreadActive ? 1 : 0}`;
    if (spreadStateKey !== prevSpreadStateKey) {
      prevSpreadStateKey = spreadStateKey;
      elSpreadCard.classList.toggle('overheated', overheated);
      elSpreadCard.classList.toggle('vent-ready', ventReady && !overheated);
      elSpreadFill.classList.toggle('overheated', overheated);
      if (overheated) {
        const coolRatio = Math.max(0, Math.min(1, s.player.spreadCooldownLeft / Math.max(s.player.spreadCooldownMax, 0.1)));
        elSpreadFill.style.width = `${Math.round(coolRatio * 100)}%`;
        elSpreadFill.style.removeProperty('background');
        elSpreadFill.style.removeProperty('box-shadow');
        elSpreadCard.style.removeProperty('border-color');
        elSpreadCard.style.removeProperty('box-shadow');
        elSpreadValue.style.removeProperty('color');
        elSpreadLabel.textContent = 'OVERHEAT';
        elSpreadValue.textContent = `${coolDec}s`;
      } else {
        const palette = computeHeatPalette(heat);
        elSpreadFill.style.width = `${heatStep}%`;
        elSpreadFill.style.background = palette.hex;
        elSpreadFill.style.boxShadow = heatStep > 2 ? `0 0 12px ${palette.glow}` : 'none';
        if (ventReady) {
          elSpreadLabel.textContent = 'TAP DODGE/V: VENT!';
          elSpreadValue.textContent = `${heatStep}%`;
          elSpreadValue.style.color = '#ffd426';
        } else {
          if (s.player.spreadActive || heatStep > 2) {
            elSpreadCard.style.borderColor = palette.hex;
            elSpreadCard.style.boxShadow = `0 0 14px ${palette.glow}`;
            elSpreadValue.style.color = palette.hex;
          } else {
            elSpreadCard.style.removeProperty('border-color');
            elSpreadCard.style.removeProperty('box-shadow');
            elSpreadValue.style.removeProperty('color');
          }
          elSpreadLabel.textContent = s.player.spreadActive ? 'SPREAD ACTIVE' : 'SPREAD LMB';
          elSpreadValue.textContent = heatStep > 0 ? `${heatStep}%` : 'READY';
        }
      }
    }

    // Rail gun charge meter
    const railPct = Math.round(s.player.railCharge * 100);
    const railFull = s.player.railCharge >= 0.85;
    if (railPct !== prevRailPct || railFull !== prevRailFull) {
      prevRailPct = railPct;
      prevRailFull = railFull;
      elRailFill.style.width = `${railPct}%`;
      elRailFill.classList.toggle('charged', railFull);
      elRailLabel.textContent = railFull ? 'RAIL ARMED!' : railPct > 0 ? `CHARGING ${railPct}%` : 'RAIL GUN';
    }

    // Dodge ready badge
    const dodgeKey = `${ventReady ? 1 : 0}|${s.player.dodging ? 1 : 0}|${s.player.dodgeReady ? 1 : 0}`;
    if (dodgeKey !== prevDodgeKey) {
      prevDodgeKey = dodgeKey;
      elDodgeBadge.textContent = ventReady
        ? 'VENT READY!'
        : s.player.dodging
          ? 'THRUSTING'
          : s.player.dodgeReady
            ? 'DODGE READY'
            : 'COOLING';
      elDodgeBadge.classList.toggle('ready', (s.player.dodgeReady && !s.player.dodging) || ventReady);
      elDodgeBadge.classList.toggle('active', s.player.dodging);
    }

    // Boss panel
    const bossVisible = s.bossActive && !s.bossDying;
    if (bossVisible !== prevBossVisible) {
      prevBossVisible = bossVisible;
      elBossPanel.classList.toggle('hidden', !bossVisible);
    }
    if (bossVisible) {
      if (s.bossName !== prevBossName) {
        prevBossName = s.bossName;
        elBossName.textContent = s.bossName;
      }
      const timerText = `${s.bossTimeLeft.toFixed(1)}s`;
      if (timerText !== prevBossTimerText) {
        prevBossTimerText = timerText;
        elBossTimer.textContent = timerText;
        elBossTimer.classList.toggle('urgent', s.bossTimeLeft < 10);
        const timerPct = Math.max(0, Math.min(100, (s.bossTimeLeft / Math.max(s.bossMaxTime, 1)) * 100));
        elBossTimerFill.style.width = `${timerPct}%`;
      }
      const portsText = `THERMAL PORTS ${s.bossPortsRemaining}/${s.bossPortsTotal}`;
      if (portsText !== prevBossPortsText) {
        prevBossPortsText = portsText;
        elBossPorts.textContent = portsText;
      }
    }

    // Game Over stats
    if (s.screen === 'gameover') {
      const goKey = `${s.score}|${s.highScore}|${s.sector}|${s.wave}|${s.gameOverReason}`;
      if (goKey !== prevGoKey) {
        prevGoKey = goKey;
        elGoScore.textContent = s.score.toLocaleString();
        elGoBest.textContent = s.highScore.toLocaleString();
        elGoWave.textContent = `S${s.sector} // WAVE ${String(s.wave).padStart(2, '0')}`;
        elGoReason.textContent = s.gameOverReason || 'FLIGHT SUIT CRITICAL';
      }
    }
  };

  const game = new TitanDriftGame(canvas, assets, audio, renderHud, deviceLevelPack);
  gameRef = game;

  // Expose deterministic window.game handle for playtesting & debugging
  window.game = {
    get state() {
      return latestState ?? game.getSnapshot();
    },
    sim(seconds: number) {
      game.sim(seconds);
    },
    startGame() {
      game.startGame();
    },
    pause() {
      game.pause();
    },
    resume() {
      game.resume();
    },
    skipToBoss(sector?: number) {
      game.skipToBoss(sector);
    },
    triggerShieldHit(source?: 'projectile' | 'obstacle') {
      game.triggerShieldHit(source);
    },
    triggerShieldPulse() {
      game.triggerShieldPulse();
    },
    triggerThermalVent() {
      return game.triggerThermalVent();
    },
    spawnHazard(kind) {
      game.spawnHazard(kind);
    },
    spawnRusher() {
      game.spawnRusher();
    },
    spawnArchetypeShowcase() {
      game.spawnArchetypeShowcase();
    },
    chargeRailFull() {
      game.chargeRailFull();
    },
    triggerFloatingOverclockDemo() {
      game.triggerFloatingOverclockDemo();
    },
    selectUpgrade(id) {
      game.selectUpgrade(id);
    },
    setTouchAimOffset(nx: number, ny: number, active: boolean) {
      game.setTouchAimOffset(nx, ny, active);
    },
    getTelemetry() {
      return game.getTelemetry();
    },
    getPoolStats() {
      return game.getPoolStats();
    },
    getDrawCalls() {
      return game.getDrawCalls();
    },
    getVisibleRenderablesCount() {
      return game.getVisibleRenderablesCount();
    },
    getHologramPoolStats() {
      return game.getHologramPoolStats();
    },
    getDeviceType() {
      return game.getDeviceType();
    },
  };

  // Mobile Fullscreen: auto-enter fullscreen when starting from splash + swipe-left toggles fullscreen on/off
  let fsToastTimer: number | null = null;
  const showFsToast = (msg: string): void => {
    if (!fsToastEl) return;
    fsToastEl.textContent = msg;
    fsToastEl.classList.add('visible');
    if (fsToastTimer !== null) window.clearTimeout(fsToastTimer);
    fsToastTimer = window.setTimeout(() => {
      fsToastEl.classList.remove('visible');
      fsToastTimer = null;
    }, 1800);
  };

  const mobileFullscreen = new MobileFullscreenController({
    deviceType,
    onResize: () => {
      game.handleResize();
      invalidatePadMetrics();
    },
    onToast: showFsToast,
  });

  // Ready to play!
  btnStart.disabled = false;
  btnStart.textContent = 'LAUNCH SORTIE';

  // --- UI Button Listeners ---
  btnStart.addEventListener('click', () => {
    audio.unlock();
    void mobileFullscreen.enter(false);
    game.startGame();
  });
  btnTitleMute?.addEventListener('click', () => {
    audio.unlock();
    const muted = game.toggleMute();
    btnTitleMute.textContent = muted ? 'AUDIO: OFF' : 'AUDIO: ON';
  });
  btnResume.addEventListener('click', () => game.resume());
  btnRestart.addEventListener('click', () => {
    audio.unlock();
    void mobileFullscreen.enter(false);
    game.startGame();
  });
  btnPause.addEventListener('click', () => {
    const st = game.getSnapshot().screen;
    if (st === 'playing') game.pause();
    else if (st === 'paused') game.resume();
  });
  btnMute.addEventListener('click', () => {
    audio.unlock();
    game.toggleMute();
  });
  btnAutoFire.addEventListener('click', () => {
    audio.unlock();
    game.toggleAutoFire();
  });
  btnTouchPulse.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    audio.unlock();
    game.triggerShieldPulse();
  });

  // Activate touch UI dynamically if a touch pointer interacts on hybrid devices
  window.addEventListener(
    'pointerdown',
    (e) => {
      if (e.pointerType === 'touch' && !touchDetected) {
        touchDetected = true;
        renderHud(game.getSnapshot());
      }
    },
    { passive: true },
  );

  // Allow Enter/Space on title or gameover to start immediately; 1/2/3 on upgrade overlay
  window.addEventListener('keydown', (e) => {
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'PageUp', 'PageDown'].includes(e.code)) {
      e.preventDefault();
    }
    const snap = game.getSnapshot();
    const st = snap.screen;
    if ((st === 'title' || st === 'gameover') && (e.code === 'Enter' || e.code === 'Space')) {
      game.startGame();
      return;
    }
    if (st === 'upgrade') {
      const idx = e.code === 'Digit1' ? 0 : e.code === 'Digit2' ? 1 : e.code === 'Digit3' ? 2 : -1;
      if (idx >= 0 && snap.pendingUpgrades[idx]) {
        game.selectUpgrade(snap.pendingUpgrades[idx].id);
      }
      return;
    }
    game.setKey(e.code, true);
  });

  window.addEventListener('keyup', (e) => {
    game.setKey(e.code, false);
  });

  // Mouse aiming & firing
  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'mouse') {
      game.setPointerAim(e.clientX, e.clientY);
    }
  });
  canvas.addEventListener('pointerdown', (e) => {
    audio.unlock();
    if (e.pointerType === 'mouse') {
      game.setPointerAim(e.clientX, e.clientY);
      game.setMouseButton(e.button, true);
    }
  });
  window.addEventListener('pointerup', (e) => {
    if (e.pointerType === 'mouse') {
      game.setMouseButton(e.button, false);
    }
  });
  window.addEventListener('blur', () => {
    game.setMouseButton(0, false);
    game.setMouseButton(2, false);
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  // --- Touch-First 4-Way Virtual Joypad (Left / Right / Up / Down) ---
  // Cached pad geometry avoids synchronous getBoundingClientRect() forced reflows on every pointermove!
  let activeJoypadPointerId: number | null = null;
  let activeAimPadPointerId: number | null = null;
  let activeRailPointerId: number | null = null;

  interface PadMetrics {
    centerX: number;
    centerY: number;
    maxRadius: number;
  }
  let joypadMetrics: PadMetrics | null = null;
  let aimpadMetrics: PadMetrics | null = null;

  const measureJoypad = (): PadMetrics => {
    const rect = touchJoypad.getBoundingClientRect();
    joypadMetrics = {
      centerX: rect.left + rect.width * 0.5,
      centerY: rect.top + rect.height * 0.5,
      maxRadius: Math.max(rect.width * 0.34, 30),
    };
    return joypadMetrics;
  };

  const measureAimpad = (): PadMetrics => {
    const rect = touchAimpad.getBoundingClientRect();
    aimpadMetrics = {
      centerX: rect.left + rect.width * 0.5,
      centerY: rect.top + rect.height * 0.5,
      maxRadius: Math.max(rect.width * 0.35, 24),
    };
    return aimpadMetrics;
  };

  invalidatePadMetrics = (): void => {
    joypadMetrics = null;
    aimpadMetrics = null;
  };
  window.addEventListener('resize', invalidatePadMetrics, { passive: true });
  window.addEventListener('orientationchange', invalidatePadMetrics, { passive: true });

  const setJoypadDirectionVisuals = (kx: number, ky: number, outX: number, outY: number, active: boolean): void => {
    touchJoypad.classList.toggle('active', active);
    touchJoypadKnob.style.transform = `translate3d(${kx.toFixed(1)}px, ${ky.toFixed(1)}px, 0)`;
    joypadUp.classList.toggle('lit', outY > 0.25);
    joypadDown.classList.toggle('lit', outY < -0.25);
    joypadLeft.classList.toggle('lit', outX < -0.25);
    joypadRight.classList.toggle('lit', outX > 0.25);
  };

  const setAimPadVisuals = (kx: number, ky: number, outX: number, outY: number, active: boolean): void => {
    touchAimpad.classList.toggle('active', active);
    touchAimpadKnob.style.transform = `translate3d(${kx.toFixed(1)}px, ${ky.toFixed(1)}px, 0)`;
    aimpadUp.classList.toggle('lit', outY > 0.2);
    aimpadDown.classList.toggle('lit', outY < -0.2);
    aimpadLeft.classList.toggle('lit', outX < -0.2);
    aimpadRight.classList.toggle('lit', outX > 0.2);
  };

  const resetMoveJoypad = (): void => {
    activeJoypadPointerId = null;
    setJoypadDirectionVisuals(0, 0, 0, 0, false);
    game.setTouchMove(0, 0);
  };

  const resetAimPad = (): void => {
    activeAimPadPointerId = null;
    setAimPadVisuals(0, 0, 0, 0, false);
    game.setTouchAimOffset(0, 0, false);
  };

  resetJoypadVisuals = (): void => {
    resetMoveJoypad();
    resetAimPad();
    if (activeRailPointerId !== null) {
      activeRailPointerId = null;
      game.setTouchRail(false);
      btnTouchRail.classList.remove('charging');
    }
  };

  const latestPointerCoords = (e: PointerEvent): [number, number] => {
    const coalesced = typeof e.getCoalescedEvents === 'function' ? e.getCoalescedEvents() : null;
    if (coalesced && coalesced.length > 0) {
      const last = coalesced[coalesced.length - 1];
      return [last.clientX, last.clientY];
    }
    return [e.clientX, e.clientY];
  };

  const updateJoypadFromPoint = (clientX: number, clientY: number): void => {
    const m = joypadMetrics ?? measureJoypad();
    const dx = clientX - m.centerX;
    const dy = clientY - m.centerY;
    const dist = Math.hypot(dx, dy);
    const clampedDist = Math.min(dist, m.maxRadius);
    const invDist = dist > 0.001 ? 1 / dist : 0;
    const dirX = dx * invDist;
    const dirY = dy * invDist;

    const kx = dirX * clampedDist;
    const ky = dirY * clampedDist;

    // Screen Y is downward, flight altitude Y is upward -> invert dirY
    // Snappy 6% deadzone (matches aimpad) for immediate thumb response
    const rawMag = clampedDist / m.maxRadius;
    const deadzone = 0.06;
    let outX = 0;
    let outY = 0;
    if (rawMag > deadzone) {
      const scaledMag = (rawMag - deadzone) / (1 - deadzone);
      outX = dirX * scaledMag;
      outY = -dirY * scaledMag;
    }

    setJoypadDirectionVisuals(kx, ky, outX, outY, true);
    game.setTouchMove(outX, outY);
  };

  touchJoypadZone.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    audio.unlock();
    if (activeJoypadPointerId !== null && activeJoypadPointerId !== e.pointerId) return;
    activeJoypadPointerId = e.pointerId;
    measureJoypad();
    try {
      touchJoypadZone.setPointerCapture(e.pointerId);
    } catch {
      // Ignore if synthetic event has no active pointer capture
    }
    updateJoypadFromPoint(e.clientX, e.clientY);
  });

  touchJoypadZone.addEventListener('pointermove', (e) => {
    if (e.pointerId !== activeJoypadPointerId) return;
    e.preventDefault();
    const [cx, cy] = latestPointerCoords(e);
    updateJoypadFromPoint(cx, cy);
  });

  const endJoypad = (e: PointerEvent): void => {
    if (e.pointerId !== activeJoypadPointerId) return;
    resetMoveJoypad();
  };
  touchJoypadZone.addEventListener('pointerup', endJoypad);
  touchJoypadZone.addEventListener('pointercancel', endJoypad);
  touchJoypadZone.addEventListener('lostpointercapture', endJoypad);

  // --- Upper-Right Thumb Pad: Hold = Spreader Shot + Rail Gun Charge -> Release = Fire Rail Gun; Quick Tap Left/Right = Dodge Left/Right! ---
  let aimPadDownTime = 0;
  let aimPadDownX = 0;
  let aimPadDownY = 0;
  let aimPadMaxDrag = 0;

  const updateAimPadFromPoint = (clientX: number, clientY: number): void => {
    const m = aimpadMetrics ?? measureAimpad();
    const dx = clientX - m.centerX;
    const dy = clientY - m.centerY;
    const dist = Math.hypot(dx, dy);
    const clampedDist = Math.min(dist, m.maxRadius);
    const invDist = dist > 0.001 ? 1 / dist : 0;
    const dirX = dx * invDist;
    const dirY = dy * invDist;

    const kx = dirX * clampedDist;
    const ky = dirY * clampedDist;

    // Low deadzone for responsive fine-tuning; invert screen Y -> world Y
    const rawMag = clampedDist / m.maxRadius;
    const deadzone = 0.05;
    let outX = 0;
    let outY = 0;
    if (rawMag > deadzone) {
      const scaledMag = (rawMag - deadzone) / (1 - deadzone);
      outX = dirX * scaledMag;
      outY = -dirY * scaledMag;
    }

    setAimPadVisuals(kx, ky, outX, outY, true);
    game.setTouchAimOffset(outX, outY, true);
  };

  touchAimpadZone.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    audio.unlock();
    if (activeAimPadPointerId !== null && activeAimPadPointerId !== e.pointerId) return;
    activeAimPadPointerId = e.pointerId;
    measureAimpad();
    aimPadDownTime = performance.now();
    aimPadDownX = e.clientX;
    aimPadDownY = e.clientY;
    aimPadMaxDrag = 0;
    try {
      touchAimpadZone.setPointerCapture(e.pointerId);
    } catch {
      // Ignore if synthetic event has no active pointer capture
    }
    // Pressing upper-right thumb pad activates Spreader Shot AND starts charging the Rail Gun!
    updateAimPadFromPoint(e.clientX, e.clientY);
    game.setTouchRail(true);
    btnTouchRail.classList.add('charging');
  });

  touchAimpadZone.addEventListener('pointermove', (e) => {
    if (e.pointerId !== activeAimPadPointerId) return;
    e.preventDefault();
    const [cx, cy] = latestPointerCoords(e);
    const dragDist = Math.hypot(cx - aimPadDownX, cy - aimPadDownY);
    if (dragDist > aimPadMaxDrag) aimPadMaxDrag = dragDist;
    updateAimPadFromPoint(cx, cy);
  });

  const endAimPad = (e: PointerEvent): void => {
    if (e.pointerId !== activeAimPadPointerId) return;
    const elapsedMs = performance.now() - aimPadDownTime;
    const m = aimpadMetrics ?? measureAimpad();
    const tapOffsetX = e.clientX - m.centerX;
    const isQuickTap = elapsedMs <= 240 && aimPadMaxDrag < 28 && Math.abs(tapOffsetX) >= 8;

    resetAimPad();
    btnTouchRail.classList.remove('charging');

    if (isQuickTap) {
      // Quick tap left or right side of upper-right pad -> instant Plasma Drift Dodge left or right!
      game.cancelTouchRailCharge();
      game.triggerDodge(tapOffsetX < 0 ? -1 : 1);
    } else {
      // Releasing upper-right thumb pad fires the charged Rail Gun!
      game.setTouchRail(false);
    }
  };
  touchAimpadZone.addEventListener('pointerup', endAimPad);
  touchAimpadZone.addEventListener('pointercancel', endAimPad);
  touchAimpadZone.addEventListener('lostpointercapture', endAimPad);

  // Safety fallback so pointer releases outside capture zones never lock out thumb pads
  const releaseStuckPointers = (e: PointerEvent): void => {
    if (e.pointerId === activeJoypadPointerId) resetMoveJoypad();
    if (e.pointerId === activeAimPadPointerId) resetAimPad();
    if (e.pointerId === activeRailPointerId) {
      activeRailPointerId = null;
      game.setTouchRail(false);
      btnTouchRail.classList.remove('charging');
    }
  };
  window.addEventListener('pointerup', releaseStuckPointers);
  window.addEventListener('pointercancel', releaseStuckPointers);

  btnTouchDodge.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    audio.unlock();
    game.triggerDodge();
  });

  btnTouchRail.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    audio.unlock();
    activeRailPointerId = e.pointerId;
    try {
      btnTouchRail.setPointerCapture(e.pointerId);
    } catch {
      // Ignore if synthetic event has no active pointer capture
    }
    game.setTouchRail(true);
    btnTouchRail.classList.add('charging');
  });
  const endRail = (e: PointerEvent) => {
    if (activeRailPointerId !== null && e.pointerId !== activeRailPointerId) return;
    e.preventDefault();
    activeRailPointerId = null;
    game.setTouchRail(false);
    btnTouchRail.classList.remove('charging');
  };
  btnTouchRail.addEventListener('pointerup', endRail);
  btnTouchRail.addEventListener('pointercancel', endRail);
  btnTouchRail.addEventListener('lostpointercapture', endRail);
}

boot().catch((err) => {
  console.error('Titan Drift boot error:', err);
});
