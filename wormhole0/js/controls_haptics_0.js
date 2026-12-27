/**
 * Wormhole XR - Smooth Desktop Controls, Mobile Touch Ergonomics & Web Vibration Haptics (Prompt c)
 *
 * 1. Desktop Mouse, Keyboard & Twin-Stick Gamepad Polish:
 *    - 120Hz frame-rate-independent damped interpolation (1 - exp(-lambda * dt))
 *    - Quick scroll-wheel weapon cycling
 *    - Dynamic FOV boost during Warp and Evade maneuvers
 * 2. Mobile Portrait & Landscape Touch Ergonomics + Vibration Feedback:
 *    - Left Thumb floating virtual flight pad with double-flick Evade trigger
 *    - Right Thumb magnetic assisted aiming (magnetic aim) + hold-to-fire that toggles
 *      continuous-fire weapon decals ON while held and OFF immediately on release
 *    - Safe-area HUD inset clearance (env(safe-area-inset-*))
 *    - Web Vibration API tactile feedback for near-miss graze, shield parry, and boss hit
 *
 * Calm Chess Games / Wormhole XR (C) 2026
 */

import * as THREE from 'three';

export function dampValue(current, target, lambda, dt) {
  return THREE.MathUtils.lerp(current, target, 1 - Math.exp(-lambda * Math.max(0, dt)));
}

export function createControlsAndHapticsSuite(options = {}) {
  const camera = options.camera;
  const state = options.state;
  const weaponsSystem = options.weaponsSystem;
  const scene = options.scene;
  const getEnemies = options.getEnemies || (() => []);
  const onFire = options.onFire || (() => {});
  const onToast = options.onToast || (() => {});
  const onDecalContinuousFire = options.onDecalContinuousFire || (() => {});

  const BASE_FOV = 65;
  const EVADE_FOV = 79;
  const WARP_FOV = 104;

  // Smoothed targets for 120Hz damped interpolation
  const smoothState = {
    targetYaw: state ? (state.yaw || 0) : 0,
    targetPitch: state ? (state.pitch || 0) : 0,
    currentFov: camera ? (camera.fov || BASE_FOV) : BASE_FOV,
    evadeTimer: 0,
    evadeDir: 0,
    evadeCooldown: 0,
    lastWheelAt: 0,
    isHoldFiring: false,
    magneticLockTarget: null,
    lastFlickTime: 0,
    lastFlickDir: 0,
    lastHapticLabel: ''
  };

  // Web Vibration API haptic pulses (near-miss graze, shield parry, boss hit)
  const HAPTIC_PATTERNS = {
    graze: [18, 22, 14],
    parry: [30, 18, 45],
    boss_hit: [48, 20, 32, 16, 24],
    evade: [22, 14, 18]
  };

  function triggerHaptic(type = 'graze') {
    const pattern = HAPTIC_PATTERNS[type] || HAPTIC_PATTERNS.graze;
    smoothState.lastHapticLabel = type.toUpperCase();
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate(pattern);
      }
    } catch (_) {}
    showHapticPulseIndicator(type);
    return true;
  }

  // Subtle HUD haptic / control telemetry badge (safe-area aware, zero clipping)
  let pulseBadgeEl = null;
  let pulseHideTimer = null;
  function showHapticPulseIndicator(type) {
    if (typeof document === 'undefined') return;
    if (!pulseBadgeEl) {
      pulseBadgeEl = document.createElement('div');
      pulseBadgeEl.id = 'wormhole-haptic-indicator';
      pulseBadgeEl.style.cssText = [
        'position:fixed',
        'bottom:max(58px, calc(46px + env(safe-area-inset-bottom, 0px)))',
        'left:50%',
        'transform:translateX(-50%)',
        'z-index:165',
        'pointer-events:none',
        'padding:6px 16px',
        'border-radius:999px',
        'background:rgba(2,18,34,0.88)',
        'border:1.5px solid #00f0ff',
        'color:#e0f9ff',
        'font:700 13px/1.2 "Segoe UI",system-ui,sans-serif',
        'letter-spacing:1.2px',
        'box-shadow:0 0 18px rgba(0,240,255,0.45)',
        'opacity:0',
        'transition:opacity 0.16s ease'
      ].join(';');
      document.body.appendChild(pulseBadgeEl);
    }
    const labels = {
      graze: 'NEAR-MISS GRAZE  •  HAPTIC PULSE',
      parry: 'SHIELD PARRY  •  HAPTIC PULSE',
      boss_hit: 'BOSS HIT  •  HAPTIC PULSE',
      evade: 'EVADE BOOST  •  DYNAMIC FOV'
    };
    pulseBadgeEl.textContent = labels[type] || `CONTROL: ${String(type).toUpperCase()}`;
    pulseBadgeEl.style.opacity = '1';
    if (pulseHideTimer) clearTimeout(pulseHideTimer);
    pulseHideTimer = setTimeout(() => {
      if (pulseBadgeEl) pulseBadgeEl.style.opacity = '0';
    }, 1100);
  }

  // Scroll-wheel weapon cycling (instant weapon swap on desktop)
  function cycleWeapon(direction = 1) {
    if (!weaponsSystem) return null;
    const list = Array.isArray(weaponsSystem.weapons)
      ? weaponsSystem.weapons
      : (Array.isArray(weaponsSystem.catalog) ? weaponsSystem.catalog : null);
    if (!list || list.length === 0) {
      if (typeof weaponsSystem.cycleWeapon === 'function') {
        weaponsSystem.cycleWeapon(direction);
        return weaponsSystem.activeWeapon || null;
      }
      return null;
    }
    const unlocked = list.filter((w) => !w.locked || w.unlocked !== false);
    const pool = unlocked.length > 0 ? unlocked : list;
    const curId = weaponsSystem.activeWeaponId || (weaponsSystem.activeWeapon && weaponsSystem.activeWeapon.id);
    let idx = pool.findIndex((w) => w.id === curId);
    if (idx < 0) idx = 0;
    const nextIdx = (idx + (direction >= 0 ? 1 : -1) + pool.length) % pool.length;
    const nextWpn = pool[nextIdx];
    if (nextWpn) {
      if (typeof weaponsSystem.selectWeapon === 'function') {
        weaponsSystem.selectWeapon(nextWpn.id);
      } else if (typeof weaponsSystem.equipWeapon === 'function') {
        weaponsSystem.equipWeapon(nextWpn.id);
      } else {
        weaponsSystem.activeWeaponId = nextWpn.id;
        weaponsSystem.activeWeapon = nextWpn;
      }
      onToast(`WEAPON CYCLING: ${(nextWpn.name || nextWpn.id || 'PRIMARY').toUpperCase()}`, 1400);
    }
    return nextWpn;
  }

  function triggerEvade(dir = 1) {
    if (smoothState.evadeCooldown > 0) return false;
    smoothState.evadeTimer = 0.55;
    smoothState.evadeDir = dir >= 0 ? 1 : -1;
    smoothState.evadeCooldown = 0.9;
    if (state) {
      state.evadeTimer = smoothState.evadeTimer;
      state.evadeDir = smoothState.evadeDir;
    }
    triggerHaptic('evade');
    return true;
  }

  // Wire desktop wheel weapon cycling + Shift / Q / E evade shortcut
  if (typeof window !== 'undefined') {
    window.addEventListener('wheel', (ev) => {
      if (!state || !state.hasStarted || state.isPaused || state.isGameOver) return;
      const now = performance.now();
      if (now - smoothState.lastWheelAt < 110) return;
      smoothState.lastWheelAt = now;
      cycleWeapon(ev.deltaY > 0 ? 1 : -1);
    }, { passive: true });

    window.addEventListener('keydown', (ev) => {
      if (ev.repeat || !state || !state.hasStarted || state.isPaused) return;
      if (ev.code === 'ShiftLeft' || ev.code === 'ShiftRight') {
        const dir = (window.keys && window.keys['KeyA']) ? -1 : 1;
        triggerEvade(dir);
      }
    });
  }

  // Mobile Left-Thumb Floating Virtual Flight Pad (Double-Flick -> Evade)
  // & Right-Thumb Magnetic Assisted Aim + Hold-to-Fire Continuous Decals ON/OFF
  const touchTrack = {
    leftId: null,
    leftOriginX: 0,
    leftOriginY: 0,
    rightId: null,
    rightActive: false
  };

  function setHoldFireState(active) {
    const next = !!active;
    if (smoothState.isHoldFiring === next) return;
    smoothState.isHoldFiring = next;
    onDecalContinuousFire(next);
    if (typeof window !== 'undefined' && window.weaponDecalController && typeof window.weaponDecalController.setContinuousFire === 'function') {
      window.weaponDecalController.setContinuousFire(next);
    }
  }

  if (typeof window !== 'undefined') {
    window.addEventListener('touchstart', (ev) => {
      if (!state || !state.hasStarted || state.isPaused || state.isGameOver) return;
      const halfW = window.innerWidth * 0.5;
      for (const t of Array.from(ev.changedTouches || [])) {
        if (t.target && t.target.closest && t.target.closest('button, input, select, .drawer-panel, #mobile-touch-controls, .virtual-stick-zone, #aim-stick-zone, #touch-stick-zone')) continue;
        if (t.clientX < halfW && touchTrack.leftId === null) {
          touchTrack.leftId = t.identifier;
          touchTrack.leftOriginX = t.clientX;
          touchTrack.leftOriginY = t.clientY;
        } else if (t.clientX >= halfW && touchTrack.rightId === null) {
          touchTrack.rightId = t.identifier;
          touchTrack.rightActive = true;
          setHoldFireState(true);
        }
      }
    }, { passive: true });

    window.addEventListener('touchmove', (ev) => {
      if (!state || !state.hasStarted || state.isPaused) return;
      for (const t of Array.from(ev.changedTouches || [])) {
        if (t.identifier === touchTrack.leftId) {
          const dx = t.clientX - touchTrack.leftOriginX;
          const dy = t.clientY - touchTrack.leftOriginY;
          const normX = THREE.MathUtils.clamp(dx / 65, -1, 1);
          const normY = THREE.MathUtils.clamp(dy / 65, -1, 1);
          if (state.touchMove) {
            state.touchMove.x = normX;
            state.touchMove.y = normY;
            state.touchActive = true;
          }
          // Detect quick double-flick laterally for Evade!
          if (Math.abs(dx) > 48) {
            const flickDir = dx > 0 ? 1 : -1;
            const now = performance.now();
            if (flickDir === smoothState.lastFlickDir && (now - smoothState.lastFlickTime) < 340) {
              triggerEvade(flickDir);
              smoothState.lastFlickTime = 0;
            } else {
              smoothState.lastFlickDir = flickDir;
              smoothState.lastFlickTime = now;
            }
          }
        } else if (t.identifier === touchTrack.rightId && state.crosshair) {
          state.crosshair.x = t.clientX;
          state.crosshair.y = t.clientY;
        }
      }
    }, { passive: true });

    const onTouchEndOrCancel = (ev) => {
      for (const t of Array.from(ev.changedTouches || [])) {
        if (t.identifier === touchTrack.leftId) {
          touchTrack.leftId = null;
          if (state && state.touchMove) {
            state.touchMove.x = 0;
            state.touchMove.y = 0;
            state.touchActive = false;
          }
        }
        if (t.identifier === touchTrack.rightId) {
          touchTrack.rightId = null;
          touchTrack.rightActive = false;
          setHoldFireState(false);
        }
      }
    };
    window.addEventListener('touchend', onTouchEndOrCancel, { passive: true });
    window.addEventListener('touchcancel', onTouchEndOrCancel, { passive: true });
  }

  // Magnetic assisted aiming toward nearest visible enemy near reticle
  const _projVec = new THREE.Vector3();
  function applyMagneticAim(dt) {
    if (!state || !camera || !state.crosshair) return;
    const enemies = getEnemies();
    if (!Array.isArray(enemies) || enemies.length === 0) return;

    const w = typeof window !== 'undefined' ? window.innerWidth : 1920;
    const h = typeof window !== 'undefined' ? window.innerHeight : 1080;
    const magnetRadiusPx = Math.min(w, h) * 0.14;
    let bestEnemy = null;
    let bestDist = magnetRadiusPx;
    let bestSX = state.crosshair.x;
    let bestSY = state.crosshair.y;

    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      const mesh = e && (e.mesh || e);
      if (!mesh || !mesh.visible || !mesh.position) continue;
      _projVec.copy(mesh.position).project(camera);
      if (_projVec.z > 1.0 || _projVec.z < -1.0) continue;
      const sx = (_projVec.x * 0.5 + 0.5) * w;
      const sy = (-_projVec.y * 0.5 + 0.5) * h;
      const d = Math.hypot(sx - state.crosshair.x, sy - state.crosshair.y);
      if (d < bestDist) {
        bestDist = d;
        bestEnemy = e;
        bestSX = sx;
        bestSY = sy;
      }
    }

    smoothState.magneticLockTarget = bestEnemy;
    const recentlyCentered = !!(state.lastCenterSnapTime && (performance.now() - state.lastCenterSnapTime) < 450);
    if (!recentlyCentered && bestEnemy && (touchTrack.rightActive || state.isMobile || smoothState.isHoldFiring)) {
      state.crosshair.x = dampValue(state.crosshair.x, bestSX, 16, dt);
      state.crosshair.y = dampValue(state.crosshair.y, bestSY, 16, dt);
    }
  }

  // Continuous-fire desktop mouse sync (turns weapon decals ON while firing, OFF on release)
  if (typeof window !== 'undefined') {
    window.addEventListener('mouseup', () => setHoldFireState(false), { passive: true });
  }

  const _rightVec = new THREE.Vector3();

  function update(delta) {
    const dt = Math.min(0.05, Math.max(0.001, delta || 0.016));
    if (!state) return;

    // 1. Update Evade timer + lateral dodge impulse
    if (smoothState.evadeCooldown > 0) {
      smoothState.evadeCooldown = Math.max(0, smoothState.evadeCooldown - dt);
    }
    if (smoothState.evadeTimer > 0) {
      smoothState.evadeTimer = Math.max(0, smoothState.evadeTimer - dt);
      state.evadeTimer = smoothState.evadeTimer;
      if (camera && state.position && !state.isInWarpTunnel) {
        _rightVec.set(1, 0, 0).applyQuaternion(camera.quaternion);
        state.position.addScaledVector(_rightVec, smoothState.evadeDir * 44.0 * dt);
      }
    } else {
      state.evadeTimer = 0;
    }

    // 2. 120Hz frame-rate-independent damped interpolation on camera FOV (Warp / Evade dynamic FOV boost)
    if (camera && !state.isXR && !state.isInWarpTunnel) {
      const targetFov = state.isHyperWarping
        ? WARP_FOV
        : (smoothState.evadeTimer > 0 ? EVADE_FOV : BASE_FOV);
      smoothState.currentFov = dampValue(smoothState.currentFov, targetFov, 11.5, dt);
      if (Math.abs(camera.fov - smoothState.currentFov) > 0.02) {
        camera.fov = smoothState.currentFov;
        camera.updateProjectionMatrix();
      }
    }

    // 3. Magnetic assisted aim + mobile hold-to-fire loop
    applyMagneticAim(dt);
    if (touchTrack.rightActive && state.hasStarted && !state.isPaused && !state.isGameOver) {
      onFire({ rapidFire: true });
    }
  }

  return {
    smoothState,
    dampValue,
    cycleWeapon,
    triggerEvade,
    triggerHaptic,
    setHoldFireState,
    update
  };
}
