/**
 * Wormhole XR — Week 5 Prompt a:
 * Frequency-Matched Weapon Synergy, 0.42s ±34° Thruster Evade,
 * Gravity Graze (1x–16x Combo, +20% Weapon Charge, +8% Shield),
 * and Timed [Q] Aegis Shield Pulse (Glowing Cyan Counter-Lance Reflection).
 *
 * Strictly enforces:
 * - Only destroy enemies <= 10,000 km (canPlayerDestroyEnemy)
 * - Programmatic on/off spinning fire decal for Quantum Phaser & Disruptor
 *
 * Calm Chess Games / Wormhole XR (C) 2026
 */

import * as THREE from 'three';

const EVADE_DURATION_SEC = 0.42;
const EVADE_IFRAME_SEC = 0.36;
const EVADE_COOLDOWN_SEC = 0.85;
const EVADE_MAX_ROLL_RAD = THREE.MathUtils.degToRad(34);
const TACHYON_RECOIL_TILT_RAD = THREE.MathUtils.degToRad(-18);
const AEGIS_PULSE_DURATION_SEC = 0.50;
const AEGIS_PULSE_COOLDOWN_SEC = 1.50;
const AEGIS_PARRY_RADIUS = 12.0;
const GRAZE_INNER_RADIUS = 4.2;
const GRAZE_OUTER_RADIUS = 10.5;
const COMBO_MAX = 16;
const COMBO_DECAY_SEC = 10.0;

export const WEAPON_TACTICAL_ROLES = {
  red_laser: {
    role: 'BALANCED PULSE',
    badgeColor: '#ff3355',
    detail: 'Precision plasma bolts'
  },
  blue_laser: {
    role: 'RAPID INTERCEPTOR',
    badgeColor: '#00d4ff',
    detail: 'Rapid-fire drone killer & midair torpedo intercept'
  },
  tachyon_lance: {
    role: 'SHIELD BREAKER (-18° STUN)',
    badgeColor: '#ffd166',
    detail: 'Shatters shields & knocks targets into -18° recoil stun'
  },
  plasma_torpedo: {
    role: 'HOMING SPLASH ROCKET',
    badgeColor: '#f59e0b',
    detail: 'Homing AoE splash & 2x boss turret blast'
  },
  quantum_phaser: {
    role: 'CHAIN BEAM + FIRE DECAL',
    badgeColor: '#10b981',
    detail: 'Continuous chaining arc with spinning fire decal'
  },
  quantum_disruptor: {
    role: 'CHAIN DISRUPTOR + DECAL',
    badgeColor: '#ff00aa',
    detail: 'High-voltage chain beam with spinning fire decal'
  },
  nebula_rail_arc: {
    role: 'STAGE 6 PIERCING RAIL-ARC',
    badgeColor: '#00ffcc',
    detail: 'Overdrive beam that pierces straight through targets'
  }
};

function createSpinningFireDecalTexture(colorHex = '#10b981', coreHex = '#a7f3d0') {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 256, 256);

  const cx = 128, cy = 128;
  const grad = ctx.createRadialGradient(cx, cy, 8, cx, cy, 120);
  grad.addColorStop(0.0, 'rgba(255,255,255,0.95)');
  grad.addColorStop(0.25, coreHex);
  grad.addColorStop(0.6, colorHex);
  grad.addColorStop(1.0, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, 118, 0, Math.PI * 2);
  ctx.fill();

  // Spinning energy vanes & reticle ring
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(cx, cy, 84, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = colorHex;
  ctx.lineWidth = 7;
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * 28, cy + Math.sin(a) * 28);
    ctx.lineTo(cx + Math.cos(a + 0.35) * 112, cy + Math.sin(a + 0.35) * 112);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  if ('colorSpace' in tex) tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createWeek5CombatSynergy(options = {}) {
  const {
    scene,
    camera,
    state,
    weaponsSystem,
    getActiveEnemies = () => [],
    getEnemyBolts = () => [],
    getLaserBolts = () => [],
    getPlayerPosition = () => state.position,
    canDestroyEnemy = () => true,
    destroyEnemy = () => false,
    triggerHitSpark = () => {},
    triggerShieldDecalHit = () => {},
    triggerShieldDecimation = () => {},
    syncShieldDecals = () => {},
    onToast = () => {},
    audioMgr = null
  } = options;

  // 1. Register / Tactically Differentiate all 6+ Weapons in WeaponsSystem
  if (weaponsSystem && weaponsSystem.weapons) {
    // Blue Laser: Rapid-fire light-drone & midair torpedo interceptor
    if (weaponsSystem.weapons.blue_laser) {
      Object.assign(weaponsSystem.weapons.blue_laser, {
        name: 'Cobalt Blue Laser',
        shortName: 'BLUE LASER',
        energyCost: 4.5,
        cooldownDurationSec: 2.5,
        damagePerHit: 1,
        bulletSpeed: 980,
        boltLength: 8.5,
        boltRadius: 0.14,
        rechargeRate: 48,
        rapidFireIntervalMs: 65,
        interceptsTorpedoes: true,
        tacticalRole: WEAPON_TACTICAL_ROLES.blue_laser.role,
        description: 'Rapid-fire interceptor built to shred fast light drones and shoot down enemy torpedoes midair.'
      });
    }

    // Tachyon Lance: Heavy shield-breaking beam + -18deg recoil stun tilt & knockback
    if (weaponsSystem.weapons.tachyon_lance) {
      Object.assign(weaponsSystem.weapons.tachyon_lance, {
        name: 'Tachyon Lance',
        shortName: 'TACHYON LANCE',
        energyCost: 9,
        cooldownDurationSec: 3.0,
        damagePerHit: 3,
        bulletSpeed: 920,
        boltLength: 14.5,
        boltRadius: 0.24,
        shieldBreakBonus: 2,
        recoilTiltDeg: -18,
        knockbackUnits: 4.8,
        tacticalRole: WEAPON_TACTICAL_ROLES.tachyon_lance.role,
        description: 'Heavy shield-breaking energy beam that shatters shields and knocks targets into a -18° recoil stun tilt.'
      });
    }

    // Plasma Torpedo: Homing explosive rocket with AoE splash + boss turret bonus
    if (weaponsSystem.weapons.plasma_torpedo) {
      Object.assign(weaponsSystem.weapons.plasma_torpedo, {
        name: 'Quantum Plasma Torpedo',
        shortName: 'PLASMA TORPEDO',
        energyCost: 8,
        canOverheat: false,
        damagePerHit: 5,
        bulletSpeed: 420,
        boltLength: 11.0,
        boltRadius: 0.34,
        homingTurnRate: 4.6,
        splashRadiusUnits: 12.5,
        bossTurretMultiplier: 2.0,
        tacticalRole: WEAPON_TACTICAL_ROLES.plasma_torpedo.role,
        description: 'Homing explosive rocket with area splash damage for clustered squads and boss turrets.'
      });
    }

    // Quantum Phaser & Quantum Disruptor: Continuous chain beam + spinning fire decal
    if (weaponsSystem.weapons.quantum_phaser) {
      Object.assign(weaponsSystem.weapons.quantum_phaser, {
        chainCount: 3,
        chainRangeUnits: 16.0,
        usesSpinningFireDecal: true,
        tacticalRole: WEAPON_TACTICAL_ROLES.quantum_phaser.role,
        description: 'Continuous energy beam that jumps and chains across nearby enemies with an active spinning fire decal.'
      });
    }
    if (weaponsSystem.weapons.quantum_disruptor) {
      Object.assign(weaponsSystem.weapons.quantum_disruptor, {
        chainCount: 4,
        chainRangeUnits: 18.0,
        usesSpinningFireDecal: true,
        tacticalRole: WEAPON_TACTICAL_ROLES.quantum_disruptor.role,
        description: 'High-voltage continuous disruptor that arcs across enemies with an active spinning fire decal.'
      });
    }

    // Stage 6 Nebula Rail-Arc: Piercing overdrive beam
    if (!weaponsSystem.weapons.nebula_rail_arc && typeof weaponsSystem.registerWeapon === 'function') {
      weaponsSystem.registerWeapon({
        id: 'nebula_rail_arc',
        name: 'Stage 6 Nebula Rail-Arc',
        shortName: 'NEBULA RAIL-ARC',
        icon: '💠',
        colorHex: 0x00ffcc,
        cssColor: '#00ffcc',
        glowColor: 'rgba(0, 255, 204, 0.75)',
        energyCost: 12,
        canOverheat: true,
        cooldownDurationSec: 3.2,
        damagePerHit: 6,
        bulletSpeed: 1350,
        boltLength: 22.0,
        boltRadius: 0.26,
        bulletLifetime: 2.0,
        bulletLightIntensity: 6.5,
        stageUnlocked: 6,
        isInitialWeapon: true,
        isAcquirable: true,
        acquireEvent: 'default_start',
        acquired: false,
        isAvailable: false,
        rechargeRate: 42,
        description: 'Stage 6 overdrive rail-arc beam that pierces straight through every target in its line.'
      });
    }
    if (weaponsSystem.weapons.nebula_rail_arc) {
      weaponsSystem.weapons.nebula_rail_arc.piercing = true;
      weaponsSystem.weapons.nebula_rail_arc.tacticalRole = WEAPON_TACTICAL_ROLES.nebula_rail_arc.role;
    }
  }

  // 2. Runtime Combat State (Combo, Evade, Graze, Aegis Parry, Spinning Fire Decal)
  const synergyState = {
    // Thruster Evade (0.42s, ±34°)
    evadeActive: false,
    evadeDir: 1,
    evadeElapsed: 0,
    evadeCooldown: 0,
    currentRollRad: 0,
    evadeCount: 0,

    // Gravity Graze & 1x–16x Combo
    comboMultiplier: 1,
    comboDecayTimer: 0,
    grazeCount: 0,
    torpedoesIntercepted: 0,

    // Timed Aegis Shield Pulse [Q]
    aegisActive: false,
    aegisElapsed: 0,
    aegisCooldown: 0,
    parryCount: 0,

    // Spinning Weapon-Fire Surface Decal (Quantum Phaser / Disruptor)
    fireDecalActive: false,
    fireDecalHoldTimer: 0,
    fireDecalColorHex: 0x10b981,

    // Active temporary VFX meshes (chain arcs, shockwave rings, counter-lances, pierce beams)
    chainBeams: [],
    splashRings: [],
    counterLances: [],
    pierceTrails: []
  };

  if (state) {
    state.comboMultiplier = 1;
    state.grazeCount = 0;
    state.evadeRollRad = 0;
    state.evadeInvulnerable = false;
    state.aegisShieldPulseActive = false;
    state.fireDecalActive = false;
  }

  // 3. 3D Visual Meshes Attached to Camera / Scene
  // A) Spinning Weapon-Fire Surface Overlay Decal (Programmatically toggled ON/OFF)
  const phaserDecalTex = createSpinningFireDecalTexture('#10b981', '#a7f3d0');
  const disruptorDecalTex = createSpinningFireDecalTexture('#ff00aa', '#fbcfe8');
  const fireDecalMat = new THREE.MeshBasicMaterial({
    map: phaserDecalTex,
    transparent: true,
    opacity: 0.88,
    blending: THREE.AdditiveBlending,
    depthTest: false,
    depthWrite: false,
    side: THREE.DoubleSide
  });
  const fireDecalMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.45, 1.45), fireDecalMat);
  fireDecalMesh.name = 'Decal_QuantumSpinningFire_0';
  fireDecalMesh.position.set(0, -0.35, -2.4);
  fireDecalMesh.visible = false;
  fireDecalMesh.renderOrder = 999;
  fireDecalMesh.userData.isDecal = true;
  fireDecalMesh.userData.decalType = 'quantum_weapon_fire_spin';
  if (camera) camera.add(fireDecalMesh);

  // B) Aegis Shield Pulse Hexagonal Parry Dome [Q]
  const aegisDomeGeo = new THREE.IcosahedronGeometry(3.1, 1);
  const aegisDomeMat = new THREE.MeshBasicMaterial({
    color: 0x00ffff,
    wireframe: true,
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const aegisDomeMesh = new THREE.Mesh(aegisDomeGeo, aegisDomeMat);
  aegisDomeMesh.name = 'Aegis_Shield_Pulse_Dome';
  aegisDomeMesh.position.set(0, 0, -2.2);
  aegisDomeMesh.visible = false;
  const aegisRingGeo = new THREE.RingGeometry(1.45, 1.85, 6);
  const aegisRingMat = new THREE.MeshBasicMaterial({
    color: 0x00ffff,
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthTest: false,
    depthWrite: false
  });
  const aegisRingMesh = new THREE.Mesh(aegisRingGeo, aegisRingMat);
  aegisRingMesh.position.set(0, 0, -2.35);
  aegisRingMesh.visible = false;
  if (camera) {
    camera.add(aegisDomeMesh);
    camera.add(aegisRingMesh);
  }

  // 4. Compact Sci-Fi Combat Synergy HUD Strip (Zero Clipping, Crisp 1920x1080 Readability)
  let hudEl = null;
  let calloutEl = null;
  let calloutTimer = null;

  function ensureHud() {
    if (typeof document === 'undefined') return;
    if (!document.getElementById('w5-synergy-hud')) {
      hudEl = document.createElement('div');
      hudEl.id = 'w5-synergy-hud';
      hudEl.style.cssText = [
        'position:fixed',
        'bottom:16px',
        'left:50%',
        'transform:translateX(-50%)',
        'z-index:88',
        'pointer-events:none',
        'display:flex',
        'align-items:center',
        'gap:10px',
        'padding:7px 14px',
        'border-radius:10px',
        'background:rgba(2,14,28,0.84)',
        'border:1px solid rgba(0,240,255,0.42)',
        'box-shadow:0 0 18px rgba(0,240,255,0.18)',
        'font-family:"Segoe UI",Arial,sans-serif',
        'font-size:13px',
        'font-weight:700',
        'letter-spacing:0.6px',
        'color:#e0f9ff',
        'white-space:nowrap'
      ].join(';');
      hudEl.innerHTML = `
        <span id="w5-hud-weapon" style="color:#00f0ff;">WEAPON</span>
        <span style="opacity:0.35;">|</span>
        <span id="w5-hud-combo" style="color:#ffd166;">COMBO 1x</span>
        <span style="opacity:0.35;">|</span>
        <span id="w5-hud-evade" style="color:#38bdf8;">EVADE [SHIFT/V]: READY</span>
        <span style="opacity:0.35;">|</span>
        <span id="w5-hud-aegis" style="color:#00ffff;">AEGIS PARRY [Q]: READY</span>
        <span style="opacity:0.35;">|</span>
        <span id="w5-hud-decal" style="color:#94a3b8;">FIRE DECAL: OFF</span>
      `;
      document.body.appendChild(hudEl);
    } else {
      hudEl = document.getElementById('w5-synergy-hud');
    }

    if (!document.getElementById('w5-synergy-callout')) {
      calloutEl = document.createElement('div');
      calloutEl.id = 'w5-synergy-callout';
      calloutEl.style.cssText = [
        'position:fixed',
        'top:13%',
        'left:50%',
        'transform:translateX(-50%)',
        'z-index:130',
        'pointer-events:none',
        'padding:8px 18px',
        'border-radius:8px',
        'background:rgba(0,20,38,0.88)',
        'border:1.5px solid #00ffff',
        'color:#ffffff',
        'font-family:"Segoe UI",Arial,sans-serif',
        'font-size:17px',
        'font-weight:800',
        'letter-spacing:1.1px',
        'text-shadow:0 0 10px rgba(0,255,255,0.85)',
        'opacity:0',
        'transition:opacity 0.16s ease'
      ].join(';');
      document.body.appendChild(calloutEl);
    } else {
      calloutEl = document.getElementById('w5-synergy-callout');
    }
  }

  function showCallout(text, accentColor = '#00ffff', durationMs = 1500) {
    ensureHud();
    if (!calloutEl) return;
    calloutEl.textContent = text;
    calloutEl.style.borderColor = accentColor;
    calloutEl.style.color = accentColor;
    calloutEl.style.boxShadow = `0 0 20px ${accentColor}66`;
    calloutEl.style.opacity = '1';
    clearTimeout(calloutTimer);
    calloutTimer = setTimeout(() => {
      if (calloutEl) calloutEl.style.opacity = '0';
    }, durationMs);
  }

  function updateHud() {
    ensureHud();
    if (!hudEl) return;
    const w = weaponsSystem ? weaponsSystem.getActiveWeapon() : null;
    const roleInfo = (w && WEAPON_TACTICAL_ROLES[w.id]) || WEAPON_TACTICAL_ROLES.red_laser;
    const wEl = document.getElementById('w5-hud-weapon');
    const cEl = document.getElementById('w5-hud-combo');
    const eEl = document.getElementById('w5-hud-evade');
    const aEl = document.getElementById('w5-hud-aegis');
    const dEl = document.getElementById('w5-hud-decal');

    if (wEl && w) {
      wEl.textContent = `${w.shortName}: ${roleInfo.role}`;
      wEl.style.color = roleInfo.badgeColor;
    }
    if (cEl) {
      cEl.textContent = `COMBO ${synergyState.comboMultiplier}x (GRAZE ${synergyState.grazeCount})`;
      cEl.style.color = synergyState.comboMultiplier >= 6 ? '#00ffcc' : '#ffd166';
    }
    if (eEl) {
      if (synergyState.evadeActive) {
        eEl.textContent = `EVADE ROLL ${synergyState.evadeDir > 0 ? '+34°' : '-34°'} [I-FRAMES]`;
        eEl.style.color = '#4ade80';
      } else if (synergyState.evadeCooldown > 0) {
        eEl.textContent = `EVADE ${synergyState.evadeCooldown.toFixed(1)}s`;
        eEl.style.color = '#94a3b8';
      } else {
        eEl.textContent = 'EVADE [SHIFT/V]: READY';
        eEl.style.color = '#38bdf8';
      }
    }
    if (aEl) {
      if (synergyState.aegisActive) {
        aEl.textContent = 'AEGIS PULSE ACTIVE [PARRY!]';
        aEl.style.color = '#00ffff';
      } else if (synergyState.aegisCooldown > 0) {
        aEl.textContent = `AEGIS [Q]: ${synergyState.aegisCooldown.toFixed(1)}s`;
        aEl.style.color = '#94a3b8';
      } else {
        aEl.textContent = `AEGIS PARRY [Q]: READY (${synergyState.parryCount})`;
        aEl.style.color = '#00ffff';
      }
    }
    if (dEl) {
      dEl.textContent = synergyState.fireDecalActive ? 'FIRE DECAL: ON' : 'FIRE DECAL: OFF';
      dEl.style.color = synergyState.fireDecalActive ? '#10b981' : '#94a3b8';
    }
  }

  // 5. Programmatic Spinning Fire Decal Toggle (Quantum Phaser / Disruptor)
  function setFireDecalVisible(visible, weaponId = 'quantum_phaser') {
    const on = Boolean(visible);
    synergyState.fireDecalActive = on;
    if (state) state.fireDecalActive = on;
    if (on) {
      const isDisruptor = weaponId === 'quantum_disruptor';
      fireDecalMat.map = isDisruptor ? disruptorDecalTex : phaserDecalTex;
      fireDecalMat.needsUpdate = true;
      synergyState.fireDecalColorHex = isDisruptor ? 0xff00aa : 0x10b981;
      synergyState.fireDecalHoldTimer = 0.24;
    }
    fireDecalMesh.visible = on;
    if (typeof window !== 'undefined' && window.weaponDecalController) {
      window.weaponDecalController.setContinuousFire(on);
    }
    return on;
  }

  // 6. Thruster Evade (0.42s, ±34° roll + i-frames)
  function triggerThrusterEvade(direction = 1) {
    if (!state || !state.hasStarted || state.isPaused || state.isGameOver) return false;
    if (synergyState.evadeActive || synergyState.evadeCooldown > 0) return false;
    const dir = direction >= 0 ? 1 : -1;
    synergyState.evadeActive = true;
    synergyState.evadeDir = dir;
    synergyState.evadeElapsed = 0;
    synergyState.evadeCooldown = EVADE_COOLDOWN_SEC;
    synergyState.evadeCount++;
    state.isInvulnerable = true;
    state.evadeInvulnerable = true;

    // Lateral dodge velocity burst
    if (camera) {
      const right = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion);
      state.velocity.addScaledVector(right, dir * 56.0);
    }
    if (audioMgr && typeof audioMgr.playObjectiveTone === 'function') {
      audioMgr.playObjectiveTone('action_start');
    }
    showCallout(`THRUSTER EVADE ${dir > 0 ? '+34°' : '-34°'} — I-FRAMES ACTIVE!`, '#38bdf8', 900);
    return true;
  }

  // 7. Timed Aegis Shield Pulse [Q] -> Reflects Incoming Shots as Glowing Cyan Counter-Lance
  function triggerAegisShieldPulse() {
    if (!state || !state.hasStarted || state.isPaused || state.isGameOver) return false;
    if (synergyState.aegisActive || synergyState.aegisCooldown > 0) return false;
    synergyState.aegisActive = true;
    synergyState.aegisElapsed = 0;
    synergyState.aegisCooldown = AEGIS_PULSE_COOLDOWN_SEC;
    state.aegisShieldPulseActive = true;
    aegisDomeMesh.visible = true;
    aegisRingMesh.visible = true;
    if (audioMgr && typeof audioMgr.playObjectiveTone === 'function') {
      audioMgr.playObjectiveTone('action_complete');
    }
    showCallout('AEGIS SHIELD PULSE [Q] — PARRY WINDOW OPEN!', '#00ffff', 900);
    return true;
  }

  // 8. Gravity Graze Reward (+20% Weapon Charge, +8% Shield, Combo 1x -> 16x)
  function awardGravityGraze(reason = 'GRAVITY GRAZE') {
    synergyState.grazeCount++;
    synergyState.comboMultiplier = Math.min(COMBO_MAX, synergyState.comboMultiplier + 1);
    synergyState.comboDecayTimer = COMBO_DECAY_SEC;

    if (state) {
      state.grazeCount = synergyState.grazeCount;
      state.comboMultiplier = synergyState.comboMultiplier;
      const maxS = state.maxShield || 100;
      state.playerShield = Math.min(maxS, (state.playerShield || 0) + maxS * 0.08);
      state.score += 150 * synergyState.comboMultiplier;
    }
    if (weaponsSystem) {
      const w = weaponsSystem.getActiveWeapon();
      if (w) {
        w.isOverheated = false;
        w.overheatRemainingMs = 0;
        w.energy = Math.min(100, (w.energy || 0) + 20);
        if (typeof weaponsSystem.notify === 'function') weaponsSystem.notify();
      }
    }
    if (audioMgr && typeof audioMgr.playObjectiveTone === 'function') {
      audioMgr.playObjectiveTone('click');
    }
    showCallout(
      `${reason}! +20% CHARGE  +8% SHIELD  [${synergyState.comboMultiplier}x COMBO]`,
      '#ffd166',
      1400
    );
    return synergyState.comboMultiplier;
  }

  // 9. Spawn 3D VFX Helpers (Glowing Cyan Counter-Lance, Chain Arc, Splash Ring, Rail-Arc Pierce)
  function spawnCounterLance(origin, targetEnemy, fallbackDir) {
    if (!scene) return;
    const dir = (targetEnemy && targetEnemy.mesh)
      ? new THREE.Vector3().subVectors(targetEnemy.mesh.position, origin).normalize()
      : fallbackDir.clone().normalize();
    const group = new THREE.Group();
    const outerGeo = new THREE.CylinderGeometry(0.14, 0.42, 16.0, 8);
    outerGeo.rotateX(Math.PI / 2);
    const outerMat = new THREE.MeshBasicMaterial({
      color: 0x00ffff,
      transparent: true,
      opacity: 0.96,
      blending: THREE.AdditiveBlending
    });
    const coreGeo = new THREE.CylinderGeometry(0.06, 0.16, 15.5, 6);
    coreGeo.rotateX(Math.PI / 2);
    const coreMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const ringGeo = new THREE.TorusGeometry(0.85, 0.08, 6, 18);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x00ffff,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending
    });
    group.add(new THREE.Mesh(outerGeo, outerMat), new THREE.Mesh(coreGeo, coreMat), new THREE.Mesh(ringGeo, ringMat));
    group.position.copy(origin);
    group.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, -1), dir);
    scene.add(group);
    synergyState.counterLances.push({
      mesh: group,
      dir,
      targetEnemy,
      speed: 220,
      life: 2.0
    });
  }

  function spawnChainBeam(posA, posB, colorHex = 0x10b981) {
    if (!scene) return;
    const pts = [];
    const segs = 6;
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const p = new THREE.Vector3().lerpVectors(posA, posB, t);
      if (i > 0 && i < segs) {
        p.x += (Math.random() - 0.5) * 1.4;
        p.y += (Math.random() - 0.5) * 1.4;
        p.z += (Math.random() - 0.5) * 1.4;
      }
      pts.push(p);
    }
    const geo = new THREE.BufferGeometry().setFromPoints(pts);
    const mat = new THREE.LineBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending
    });
    const line = new THREE.Line(geo, mat);
    scene.add(line);
    synergyState.chainBeams.push({ mesh: line, geo, mat, life: 0.28, maxLife: 0.28 });
  }

  function spawnSplashRing(center, colorHex = 0xf59e0b, maxScale = 12.5) {
    if (!scene) return;
    const geo = new THREE.TorusGeometry(1.0, 0.16, 8, 28);
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.copy(center);
    if (camera) mesh.quaternion.copy(camera.quaternion);
    scene.add(mesh);
    synergyState.splashRings.push({ mesh, geo, mat, life: 0.42, maxLife: 0.42, maxScale });
  }

  function spawnRailArcBeam(origin, dir, lengthUnits = 24.0) {
    if (!scene) return;
    const geo = new THREE.CylinderGeometry(0.22, 0.34, lengthUnits, 8);
    geo.rotateX(Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({
      color: 0x00ffcc,
      transparent: true,
      opacity: 0.94,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.copy(origin).addScaledVector(dir, lengthUnits * 0.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, -1), dir);
    scene.add(mesh);
    synergyState.pierceTrails.push({ mesh, geo, mat, life: 0.32, maxLife: 0.32 });
  }

  // 10. Weapon Synergy Hooks Called When Player Fires or Hits an Enemy
  function onWeaponFired(activeWpn, spawnOrigin, direction) {
    if (!activeWpn) return;
    const wid = activeWpn.id;
    if (wid === 'quantum_phaser' || wid === 'quantum_disruptor') {
      setFireDecalVisible(true, wid);
    } else if (synergyState.fireDecalActive) {
      setFireDecalVisible(false);
    }

    if (wid === 'nebula_rail_arc') {
      // Piercing overdrive rail-arc beam through all aligned enemies <= 10,000 km
      const maxRange = (typeof window !== 'undefined' && window.WEAPON_MAX_RANGE_UNITS) || (10000 / 420);
      spawnRailArcBeam(spawnOrigin, direction, maxRange);
      const enemies = getActiveEnemies();
      const playerPos = getPlayerPosition();
      let pierced = 0;
      for (let i = enemies.length - 1; i >= 0; i--) {
        const e = enemies[i];
        if (!e || !e.mesh || e.isActive === false || e.mesh.userData?.inPool) continue;
        if (!canDestroyEnemy(e, playerPos)) continue;
        const toE = new THREE.Vector3().subVectors(e.mesh.position, spawnOrigin);
        const proj = toE.dot(direction);
        if (proj < 0 || proj > maxRange) continue;
        const perp = toE.clone().addScaledVector(direction, -proj).length();
        if (perp <= 4.6) {
          pierced++;
          applySynergyDamage(e, i, 4, 'nebula_rail_arc', true);
        }
      }
      if (pierced > 0) {
        showCallout(`NEBULA RAIL-ARC PIERCE x${pierced}!`, '#00ffcc', 1100);
      }
    }
  }

  function applySynergyDamage(enemy, idx, dmg, sourceWeaponId, breakShield = false) {
    if (!enemy || !enemy.mesh || enemy.isActive === false) return false;
    const playerPos = getPlayerPosition();
    // STRICT USER CONSTRAINT: Only destroy enemies <= 10,000 km!
    if (!canDestroyEnemy(enemy, playerPos)) return false;

    const curShield = Math.max(0, Number(enemy.currentShieldHits) || 0);
    if (curShield > 0) {
      if (breakShield || sourceWeaponId === 'tachyon_lance' || sourceWeaponId === 'counter_lance' || sourceWeaponId === 'nebula_rail_arc') {
        enemy.currentShieldHits = Math.max(0, curShield - Math.max(1, dmg));
        if (enemy.mesh.userData) enemy.mesh.userData.currentShieldHits = enemy.currentShieldHits;
        syncShieldDecals(enemy.mesh, enemy.currentShieldHits, enemy.maxShieldHits || curShield);
        if (enemy.currentShieldHits <= 0) {
          triggerShieldDecimation(enemy, null, { loop: false });
        } else {
          triggerShieldDecalHit(enemy.mesh, null);
        }
        return true;
      }
      return false;
    }

    const remaining = Math.max(1, Number(enemy.currentHits) || 1) - Math.max(1, dmg);
    enemy.currentHits = remaining;
    if (enemy.mesh.userData) enemy.mesh.userData.currentHits = remaining;
    if (remaining <= 0) {
      if (state && synergyState.comboMultiplier > 1) {
        state.score += 50 * (synergyState.comboMultiplier - 1);
      }
      destroyEnemy(enemy, idx, false);
    } else {
      triggerHitSpark(enemy.mesh.position, false);
    }
    return true;
  }

  function applyTachyonRecoilStun(enemy, impactDir) {
    if (!enemy || !enemy.mesh) return;
    enemy.recoilStunUntil = performance.now() + 900;
    enemy.recoilTiltRad = TACHYON_RECOIL_TILT_RAD; // exact -18 degrees
    if (impactDir && impactDir.lengthSq() > 1e-4) {
      const push = impactDir.clone().normalize().multiplyScalar(4.2);
      enemy.mesh.position.add(push);
    }
    enemy.mesh.rotation.x = TACHYON_RECOIL_TILT_RAD;
    showCallout('TACHYON LANCE — SHIELD SHATTER & -18° RECOIL STUN!', '#ffd166', 1100);
  }

  function onWeaponHitEnemy(bolt, hitEnemy, hitIndex) {
    if (!bolt || !hitEnemy || !hitEnemy.mesh) return;
    const wid = bolt.weaponId || 'red_laser';
    const playerPos = getPlayerPosition();
    const enemies = getActiveEnemies();

    if (wid === 'tachyon_lance') {
      applyTachyonRecoilStun(hitEnemy, bolt.direction);
      return;
    }

    if (wid === 'plasma_torpedo') {
      const center = hitEnemy.mesh.position.clone();
      spawnSplashRing(center, 0xf59e0b, 13.0);
      let splashed = 0;
      for (let i = enemies.length - 1; i >= 0; i--) {
        const other = enemies[i];
        if (!other || other === hitEnemy || !other.mesh || other.isActive === false) continue;
        if (!canDestroyEnemy(other, playerPos)) continue;
        if (other.mesh.position.distanceTo(center) <= 13.0) {
          const isBossOrTurret = Boolean(other.config && (other.config.isBoss || other.config.isTurret));
          applySynergyDamage(other, i, isBossOrTurret ? 4 : 2, 'plasma_torpedo', false);
          splashed++;
        }
      }
      showCallout(
        splashed > 0 ? `PLASMA TORPEDO SPLASH (+${splashed} TARGETS)!` : 'PLASMA TORPEDO DETONATION!',
        '#f59e0b',
        1100
      );
      return;
    }

    if (wid === 'quantum_phaser' || wid === 'quantum_disruptor') {
      const colorHex = wid === 'quantum_disruptor' ? 0xff00aa : 0x10b981;
      const maxChains = wid === 'quantum_disruptor' ? 4 : 3;
      const visited = new Set([hitEnemy]);
      let currPos = hitEnemy.mesh.position.clone();
      let chains = 0;

      for (let hop = 0; hop < maxChains; hop++) {
        let best = null;
        let bestIdx = -1;
        let bestDist = 18.0;
        for (let i = 0; i < enemies.length; i++) {
          const cand = enemies[i];
          if (!cand || visited.has(cand) || !cand.mesh || cand.isActive === false) continue;
          if (!canDestroyEnemy(cand, playerPos)) continue;
          const d = cand.mesh.position.distanceTo(currPos);
          if (d < bestDist) {
            bestDist = d;
            best = cand;
            bestIdx = i;
          }
        }
        if (!best) break;
        visited.add(best);
        spawnChainBeam(currPos, best.mesh.position, colorHex);
        currPos = best.mesh.position.clone();
        applySynergyDamage(best, bestIdx, 2, wid, false);
        chains++;
      }
      if (chains > 0) {
        showCallout(
          `${wid === 'quantum_disruptor' ? 'DISRUPTOR' : 'QUANTUM PHASER'} CHAIN ARC x${chains + 1}!`,
          wid === 'quantum_disruptor' ? '#ff00aa' : '#10b981',
          1000
        );
      }
    }
  }

  // 11. Per-Frame Update (Evade Roll, Homing Torpedoes, Midair Intercept, Gravity Graze, Aegis Parry, Counter-Lances)
  function update(delta) {
    if (!state || state.isPaused || state.isGameOver || !state.hasStarted) return;
    const dt = Math.min(0.05, Math.max(0.001, delta || 0.016));
    const now = performance.now();
    const playerPos = getPlayerPosition();
    const enemies = getActiveEnemies();
    const eBolts = getEnemyBolts();
    const pBolts = getLaserBolts();

    // A) Combo decay timer
    if (synergyState.comboMultiplier > 1) {
      synergyState.comboDecayTimer -= dt;
      if (synergyState.comboDecayTimer <= 0) {
        synergyState.comboMultiplier = Math.max(1, synergyState.comboMultiplier - 1);
        synergyState.comboDecayTimer = synergyState.comboMultiplier > 1 ? 4.0 : 0;
        state.comboMultiplier = synergyState.comboMultiplier;
      }
    }

    // B) Thruster Evade 0.42s ±34° Roll & Invulnerability Frames
    if (synergyState.evadeCooldown > 0) {
      synergyState.evadeCooldown = Math.max(0, synergyState.evadeCooldown - dt);
    }
    if (synergyState.evadeActive) {
      synergyState.evadeElapsed += dt;
      const t = Math.min(1.0, synergyState.evadeElapsed / EVADE_DURATION_SEC);
      // Smooth ±34° roll curve peaking at midpoint
      synergyState.currentRollRad = Math.sin(t * Math.PI) * EVADE_MAX_ROLL_RAD * synergyState.evadeDir;
      state.evadeInvulnerable = synergyState.evadeElapsed <= EVADE_IFRAME_SEC;
      state.isInvulnerable = state.evadeInvulnerable;

      if (synergyState.evadeElapsed >= EVADE_DURATION_SEC) {
        synergyState.evadeActive = false;
        synergyState.currentRollRad = 0;
        state.evadeInvulnerable = false;
        state.isInvulnerable = false;
      }
    } else {
      synergyState.currentRollRad *= Math.max(0, 1 - dt * 14);
    }
    state.evadeRollRad = synergyState.currentRollRad;
    if (camera && !state.isXR) {
      camera.rotation.z = synergyState.currentRollRad;
    }

    // C) Spinning Weapon-Fire Decal Update (turns OFF automatically when firing stops)
    if (synergyState.fireDecalActive) {
      fireDecalMesh.rotation.z += dt * 7.8;
      const pulse = 0.94 + Math.sin(now * 0.025) * 0.12;
      fireDecalMesh.scale.set(pulse, pulse, 1);
      synergyState.fireDecalHoldTimer -= dt;
      if (synergyState.fireDecalHoldTimer <= 0 && !state.isLeftMouseDown && !state.isRightMouseDown) {
        setFireDecalVisible(false);
      }
    }

    // D) Timed Aegis Shield Pulse [Q] Dome Animation
    if (synergyState.aegisCooldown > 0) {
      synergyState.aegisCooldown = Math.max(0, synergyState.aegisCooldown - dt);
    }
    if (synergyState.aegisActive) {
      synergyState.aegisElapsed += dt;
      const t = Math.min(1.0, synergyState.aegisElapsed / AEGIS_PULSE_DURATION_SEC);
      const env = Math.sin(t * Math.PI);
      aegisDomeMesh.visible = true;
      aegisDomeMesh.rotation.y += dt * 3.5;
      aegisDomeMesh.rotation.x += dt * 2.1;
      aegisDomeMesh.scale.setScalar(0.85 + t * 0.45);
      aegisDomeMat.opacity = env * 0.78;
      aegisRingMesh.visible = true;
      aegisRingMesh.rotation.z -= dt * 4.2;
      aegisRingMesh.scale.setScalar(0.9 + t * 0.55);
      aegisRingMat.opacity = env * 0.92;
      if (synergyState.aegisElapsed >= AEGIS_PULSE_DURATION_SEC) {
        synergyState.aegisActive = false;
        state.aegisShieldPulseActive = false;
        aegisDomeMesh.visible = false;
        aegisRingMesh.visible = false;
      }
    }

    // E) Maintain -18° Recoil Stun Tilt on Tachyon-hit enemies
    for (const e of enemies) {
      if (!e || !e.mesh || e.isActive === false) continue;
      if (e.recoilStunUntil && now < e.recoilStunUntil) {
        e.mesh.rotation.x = THREE.MathUtils.lerp(e.mesh.rotation.x, TACHYON_RECOIL_TILT_RAD, Math.min(1, dt * 16));
      } else if (e.recoilStunUntil) {
        e.recoilStunUntil = 0;
      }
    }

    // F) Plasma Torpedo Homing Steering + Blue Laser Midair Torpedo Interception
    for (let bi = pBolts.length - 1; bi >= 0; bi--) {
      const bolt = pBolts[bi];
      if (!bolt || !bolt.mesh) continue;

      if (bolt.weaponId === 'plasma_torpedo') {
        let bestE = null;
        let bestD = 32.0;
        for (const e of enemies) {
          if (!e || !e.mesh || e.isActive === false) continue;
          if (!canDestroyEnemy(e, playerPos)) continue;
          const d = bolt.mesh.position.distanceTo(e.mesh.position);
          if (d < bestD) { bestD = d; bestE = e; }
        }
        if (bestE) {
          const desired = new THREE.Vector3().subVectors(bestE.mesh.position, bolt.mesh.position).normalize();
          bolt.direction.lerp(desired, Math.min(1, dt * 5.5)).normalize();
          bolt.mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, -1), bolt.direction);
        }
      }

      // Blue Laser midair enemy torpedo/bolt interception
      if (bolt.weaponId === 'blue_laser' && eBolts.length > 0) {
        for (let ei = eBolts.length - 1; ei >= 0; ei--) {
          const eb = eBolts[ei];
          if (!eb || !eb.mesh) continue;
          if (bolt.mesh.position.distanceTo(eb.mesh.position) <= 4.4) {
            spawnSplashRing(eb.mesh.position.clone(), 0x00d4ff, 4.2);
            if (scene) scene.remove(eb.mesh);
            eBolts.splice(ei, 1);
            synergyState.torpedoesIntercepted++;
            state.score += 120 * synergyState.comboMultiplier;
            showCallout(`BLUE LASER MIDAIR INTERCEPT! (${synergyState.torpedoesIntercepted})`, '#00d4ff', 1000);
            break;
          }
        }
      }
    }

    // G) Scan Incoming Enemy Bolts for [Q] Aegis Shield Parry & Gravity Graze
    for (let i = eBolts.length - 1; i >= 0; i--) {
      const eb = eBolts[i];
      if (!eb || !eb.mesh) continue;
      const dist = eb.mesh.position.distanceTo(playerPos);

      // Timed Aegis Shield Pulse Parry -> Glowing Cyan Counter-Lance Reflection!
      if (synergyState.aegisActive && dist <= AEGIS_PARRY_RADIUS) {
        const origin = eb.mesh.position.clone();
        const reflectDir = eb.direction ? eb.direction.clone().negate() : new THREE.Vector3(0, 0, -1);
        let attacker = eb.sourceEnemy || null;
        if (!attacker || attacker.isActive === false || !attacker.mesh) {
          // Pick nearest valid enemy <= 10,000 km
          let bestD = Infinity;
          for (const e of enemies) {
            if (!e || !e.mesh || e.isActive === false) continue;
            if (!canDestroyEnemy(e, playerPos)) continue;
            const d = e.mesh.position.distanceTo(playerPos);
            if (d < bestD) { bestD = d; attacker = e; }
          }
        }
        spawnCounterLance(origin, attacker, reflectDir);
        spawnSplashRing(origin, 0x00ffff, 5.5);
        if (scene) scene.remove(eb.mesh);
        eBolts.splice(i, 1);
        synergyState.parryCount++;
        awardGravityGraze('AEGIS PARRY COUNTER-LANCE');
        continue;
      }

      // Gravity Graze Near-Miss (or harmless pass-through during Thruster Evade i-frames)
      if (!eb._w5Grazed && dist <= GRAZE_OUTER_RADIUS) {
        if (state.evadeInvulnerable && dist <= GRAZE_INNER_RADIUS + 2.5) {
          eb._w5Grazed = true;
          awardGravityGraze('EVADE GRAZE');
        } else if (dist > GRAZE_INNER_RADIUS + 0.3 && dist <= GRAZE_OUTER_RADIUS) {
          // Check bolt is near closest approach to player
          const rel = new THREE.Vector3().subVectors(eb.mesh.position, playerPos);
          const dot = eb.direction ? rel.dot(eb.direction) : 1;
          if (dot > -2.5) {
            eb._w5Grazed = true;
            awardGravityGraze('GRAVITY GRAZE');
          }
        }
      }
    }

    // H) Update Glowing Cyan Counter-Lances
    for (let i = synergyState.counterLances.length - 1; i >= 0; i--) {
      const cl = synergyState.counterLances[i];
      cl.life -= dt;
      if (cl.targetEnemy && cl.targetEnemy.mesh && cl.targetEnemy.isActive !== false) {
        cl.dir.subVectors(cl.targetEnemy.mesh.position, cl.mesh.position).normalize();
        cl.mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, -1), cl.dir);
      }
      cl.mesh.position.addScaledVector(cl.dir, cl.speed * dt);

      let hit = false;
      for (let ei = enemies.length - 1; ei >= 0; ei--) {
        const e = enemies[ei];
        if (!e || !e.mesh || e.isActive === false) continue;
        if (cl.mesh.position.distanceTo(e.mesh.position) <= 5.0) {
          spawnSplashRing(e.mesh.position.clone(), 0x00ffff, 7.5);
          applyTachyonRecoilStun(e, cl.dir);
          applySynergyDamage(e, ei, 5, 'counter_lance', true);
          hit = true;
          break;
        }
      }
      if (hit || cl.life <= 0) {
        if (scene) scene.remove(cl.mesh);
        synergyState.counterLances.splice(i, 1);
      }
    }

    // I) Update Chain Beams, Splash Rings & Rail-Arc Trails
    for (let i = synergyState.chainBeams.length - 1; i >= 0; i--) {
      const cb = synergyState.chainBeams[i];
      cb.life -= dt;
      cb.mat.opacity = Math.max(0, cb.life / cb.maxLife);
      if (cb.life <= 0) {
        if (scene) scene.remove(cb.mesh);
        cb.geo.dispose();
        cb.mat.dispose();
        synergyState.chainBeams.splice(i, 1);
      }
    }
    for (let i = synergyState.splashRings.length - 1; i >= 0; i--) {
      const sr = synergyState.splashRings[i];
      sr.life -= dt;
      const p = 1.0 - Math.max(0, sr.life / sr.maxLife);
      sr.mesh.scale.setScalar(0.6 + p * sr.maxScale);
      sr.mat.opacity = Math.max(0, (1.0 - p) * 0.9);
      if (sr.life <= 0) {
        if (scene) scene.remove(sr.mesh);
        sr.geo.dispose();
        sr.mat.dispose();
        synergyState.splashRings.splice(i, 1);
      }
    }
    for (let i = synergyState.pierceTrails.length - 1; i >= 0; i--) {
      const pt = synergyState.pierceTrails[i];
      pt.life -= dt;
      pt.mat.opacity = Math.max(0, pt.life / pt.maxLife);
      if (pt.life <= 0) {
        if (scene) scene.remove(pt.mesh);
        pt.geo.dispose();
        pt.mat.dispose();
        synergyState.pierceTrails.splice(i, 1);
      }
    }

    updateHud();
  }

  // 12. Keyboard Bindings: [Q] Aegis Shield Pulse, [Shift]/[V] or Double-Tap A/D Thruster Evade
  let lastTapKey = '';
  let lastTapAt = 0;
  if (typeof window !== 'undefined') {
    window.addEventListener('keydown', (ev) => {
      if (ev.repeat || !state || !state.hasStarted || state.isPaused || state.isGameOver) return;
      if (ev.code === 'KeyQ') {
        triggerAegisShieldPulse();
      } else if (ev.code === 'KeyV') {
        const dir = (window.keys && window.keys['KeyA']) ? -1 : 1;
        triggerThrusterEvade(dir);
      } else if (ev.code === 'ShiftLeft' || ev.code === 'ShiftRight') {
        if (window.keys && (window.keys['KeyA'] || window.keys['ArrowLeft'])) {
          triggerThrusterEvade(-1);
        } else if (window.keys && (window.keys['KeyD'] || window.keys['ArrowRight'])) {
          triggerThrusterEvade(1);
        }
      } else if (ev.code === 'KeyA' || ev.code === 'KeyD') {
        const now = performance.now();
        if (lastTapKey === ev.code && (now - lastTapAt) < 260) {
          triggerThrusterEvade(ev.code === 'KeyD' ? 1 : -1);
          lastTapKey = '';
        } else {
          lastTapKey = ev.code;
          lastTapAt = now;
        }
      }
    });
  }

  function projectToScreen(worldPos) {
    if (!camera || !worldPos) return { visible: false, x: 960, y: 540 };
    const v = worldPos.clone().project(camera);
    if (v.z > 1 || v.z < -1) return { visible: false, x: 960, y: 540 };
    return {
      visible: true,
      x: (v.x * 0.5 + 0.5) * (window.innerWidth || 1920),
      y: (-v.y * 0.5 + 0.5) * (window.innerHeight || 1080)
    };
  }

  return {
    state: synergyState,
    update,
    onWeaponFired,
    onWeaponHitEnemy,
    triggerThrusterEvade,
    triggerAegisShieldPulse,
    awardGravityGraze,
    setFireDecalVisible,
    projectToScreen,
    showCallout,
    WEAPON_TACTICAL_ROLES
  };
}
