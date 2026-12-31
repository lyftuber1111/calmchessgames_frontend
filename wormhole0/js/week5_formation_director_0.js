/**
 * Wormhole XR — Week 5 Prompt c:
 * Platform-Aware Enemy Caps (Desktop 10–12, Mobile 6–8, VR 7–9 w/ >=4.0m stereo separation, ARCore 5–7)
 * and Choreographed 3D Squad Formation Director (5 organized 3D flight formations).
 *
 * Calm Chess Games / Wormhole XR (C) 2026
 */

import * as THREE from 'three';

export const PLATFORM_ENEMY_CAPS = {
  desktop: { min: 10, max: 12, minSeparation: 3.4, label: 'DESKTOP (10–12)' },
  mobile:  { min: 6,  max: 8,  minSeparation: 3.4, label: 'MOBILE (6–8)' },
  vr:      { min: 7,  max: 9,  minSeparation: 4.0, label: 'VR (7–9 | >=4.0m STEREO)' },
  arcore:  { min: 5,  max: 7,  minSeparation: 3.2, label: 'ARCORE (5–7)' }
};

export const SQUAD_FORMATIONS = [
  { id: 'delta_v_wedge',         label: 'DELTA V-WEDGE' },
  { id: 'orbital_wormhole_halo', label: 'ORBITAL WORMHOLE HALO' },
  { id: 'pincer_dive_pairs',     label: 'PINCER DIVE PAIRS' },
  { id: 'shielded_phalanx',      label: 'SHIELDED PHALANX' },
  { id: 'vertical_escort_column', label: 'VERTICAL ESCORT COLUMN' }
];

export function createWeek5FormationDirector(options = {}) {
  const {
    state,
    getDeviceType = () => 'desktop',
    getActiveEnemies = () => [],
    getPlayerPosition = () => (state ? state.position : new THREE.Vector3(0, 0, 220)),
    syncShieldDecals = () => {},
    onToast = () => {}
  } = options;

  let formationCursor = 0;
  let activeFormation = SQUAD_FORMATIONS[0];
  let badgeEl = null;

  function getDeviceCap(overrideDevice = null) {
    const raw = String(overrideDevice || getDeviceType() || 'desktop').toLowerCase();
    if (raw.includes('ar')) return PLATFORM_ENEMY_CAPS.arcore;
    if (raw.includes('vr')) return PLATFORM_ENEMY_CAPS.vr;
    if (raw.includes('mob')) return PLATFORM_ENEMY_CAPS.mobile;
    return PLATFORM_ENEMY_CAPS.desktop;
  }

  function getRemainingSpawnBudget(requestedCount = 4) {
    const cap = getDeviceCap();
    const live = getActiveEnemies().filter(e => e && e.isActive !== false && !e.mesh?.userData?.inPool).length;
    const room = Math.max(0, cap.max - live);
    return Math.min(Math.max(0, requestedCount), room);
  }

  function ensureBadge() {
    if (typeof document === 'undefined') return null;
    if (!badgeEl) {
      badgeEl = document.getElementById('w5-formation-badge');
      if (!badgeEl) {
        badgeEl = document.createElement('div');
        badgeEl.id = 'w5-formation-badge';
        badgeEl.style.cssText = [
          'position:fixed',
          'top:116px',
          'right:18px',
          'z-index:86',
          'pointer-events:none',
          'padding:6px 12px',
          'border-radius:8px',
          'background:rgba(2,14,28,0.82)',
          'border:1px solid rgba(56,189,248,0.42)',
          'font-family:"Segoe UI",Arial,sans-serif',
          'font-size:12px',
          'font-weight:700',
          'letter-spacing:0.6px',
          'color:#e0f9ff',
          'text-align:right'
        ].join(';');
        document.body.appendChild(badgeEl);
      }
    }
    return badgeEl;
  }

  /**
   * Computes choreographed 3D formation anchor positions around a center point
   * between the player and the wormhole, honoring minimum separation distances.
   */
  function assignFormationToSquad(squadEnemies, forcedFormationId = null) {
    if (!Array.isArray(squadEnemies) || squadEnemies.length === 0) return null;
    const cap = getDeviceCap();
    const sep = Math.max(3.6, cap.minSeparation);

    let form = forcedFormationId
      ? SQUAD_FORMATIONS.find(f => f.id === forcedFormationId)
      : null;
    if (!form) {
      form = SQUAD_FORMATIONS[formationCursor % SQUAD_FORMATIONS.length];
      formationCursor++;
    }
    activeFormation = form;

    const pPos = getPlayerPosition().clone();
    const toWormhole = pPos.lengthSq() > 1 ? pPos.clone().negate().normalize() : new THREE.Vector3(0, 0, -1);
    const right = new THREE.Vector3().crossVectors(toWormhole, new THREE.Vector3(0, 1, 0)).normalize();
    if (right.lengthSq() < 0.01) right.set(1, 0, 0);
    const up = new THREE.Vector3().crossVectors(right, toWormhole).normalize();

    // Place formation center right in front of the player at ~19.5 units (~8,190 km, crisp visibility <= 10,000 km!)
    const center = pPos.clone().addScaledVector(toWormhole, 19.5);
    const now = performance.now();
    const n = squadEnemies.length;

    squadEnemies.forEach((e, idx) => {
      if (!e || !e.mesh) return;
      const offset = new THREE.Vector3();

      if (form.id === 'delta_v_wedge') {
        // Classic V-shaped attack squadron
        const rank = Math.ceil(idx / 2);
        const side = idx === 0 ? 0 : (idx % 2 === 1 ? -1 : 1);
        offset.addScaledVector(right, side * rank * (sep * 1.15));
        offset.addScaledVector(toWormhole, rank * (sep * 0.95));
        offset.addScaledVector(up, (rank % 2 === 0 ? 1 : -1) * 0.8);
      } else if (form.id === 'orbital_wormhole_halo') {
        // Ring formation circling the wormhole line of sight, staggered one-by-one firing
        const ang = (idx / Math.max(1, n)) * Math.PI * 2;
        const radius = Math.max(7.5, (n * sep) / (Math.PI * 1.6));
        offset.addScaledVector(right, Math.cos(ang) * radius);
        offset.addScaledVector(up, Math.sin(ang) * (radius * 0.68));
        e.nextShotTime = now + 700 + idx * 520; // Staggered one-by-one firing rhythm!
        if (Array.isArray(e.weapons)) {
          e.weapons.forEach(w => { w.nextShotTime = now + 700 + idx * 520; });
        }
        e.formationOrbitAngle = ang;
        e.formationOrbitRadius = radius;
      } else if (form.id === 'pincer_dive_pairs') {
        // Twin ships swooping inward from opposite flanks
        const pairIdx = Math.floor(idx / 2);
        const side = (idx % 2 === 0) ? -1 : 1;
        offset.addScaledVector(right, side * (8.5 + pairIdx * sep * 0.8));
        offset.addScaledVector(up, (pairIdx - (n / 4)) * sep * 0.95);
        offset.addScaledVector(toWormhole, pairIdx * 2.4);
        e.pincerSide = side;
      } else if (form.id === 'shielded_phalanx') {
        // Heavy shielded frontline units protecting rear attackers behind them
        const isFrontline = idx < Math.ceil(n / 2);
        const rowCount = isFrontline ? Math.ceil(n / 2) : Math.max(1, n - Math.ceil(n / 2));
        const rowSlot = isFrontline ? idx : (idx - Math.ceil(n / 2));
        const lateral = (rowSlot - (rowCount - 1) * 0.5) * (sep * 1.3);
        offset.addScaledVector(right, lateral);
        offset.addScaledVector(toWormhole, isFrontline ? -2.2 : 3.2);
        offset.addScaledVector(up, isFrontline ? -0.6 : 1.8);
        if (isFrontline) {
          e.currentShieldHits = Math.max(2, Number(e.currentShieldHits) || 0);
          e.maxShieldHits = Math.max(2, Number(e.maxShieldHits) || 0);
          if (e.mesh.userData) e.mesh.userData.currentShieldHits = e.currentShieldHits;
          syncShieldDecals(e.mesh, e.currentShieldHits, e.maxShieldHits);
        }
      } else {
        // Vertical Escort Columns: Stacked upper & lower flight lines for 3D vertical aiming
        const col = idx % 2 === 0 ? -1 : 1;
        const row = Math.floor(idx / 2);
        const totalRows = Math.ceil(n / 2);
        const yOff = (row - (totalRows - 1) * 0.5) * (sep * 1.15);
        offset.addScaledVector(right, col * (sep * 1.25));
        offset.addScaledVector(up, yOff);
        offset.addScaledVector(toWormhole, (row % 2) * 1.6);
      }

      e.mesh.position.copy(center).add(offset);
      e.formationId = form.id;
      e.formationSlot = idx;
      e.formationOffset = offset.clone();
    });

    if (state) {
      state.activeFormationId = form.id;
      state.activeFormationLabel = form.label;
    }
    onToast(`SQUAD FORMATION: ${form.label} [${cap.label}]`, 1800);
    return form;
  }

  /**
   * Per-frame enforcement of platform enemy caps, VR >= 4.0m stereo separation,
   * and choreographed 3D formation motion (orbital halos, pincer swoops).
   */
  function update(delta, elapsedSec) {
    if (!state || !state.hasStarted || state.isPaused || state.isGameOver) return;
    const dt = Math.min(0.05, Math.max(0.001, delta || 0.016));
    const cap = getDeviceCap();
    const enemies = getActiveEnemies();
    const live = enemies.filter(e => e && e.isActive !== false && e.mesh && !e.mesh.userData?.inPool);

    // 1. Enforce strict pairwise minimum separation (>= 4.0m in VR, >= 3.4m desktop/mobile)
    const minSep = cap.minSeparation;
    const minSepSq = minSep * minSep;
    const diff = new THREE.Vector3();
    for (let i = 0; i < live.length; i++) {
      const a = live[i];
      // Subtle formation choreography motion
      if (a.formationId === 'orbital_wormhole_halo') {
        a.formationOrbitAngle = (a.formationOrbitAngle || 0) + dt * 0.55;
        const r = a.formationOrbitRadius || 8.0;
        const targetX = Math.cos(a.formationOrbitAngle) * r;
        const targetY = Math.sin(a.formationOrbitAngle) * (r * 0.68);
        a.mesh.position.x = THREE.MathUtils.lerp(a.mesh.position.x, targetX, Math.min(1, dt * 3.5));
        a.mesh.position.y = THREE.MathUtils.lerp(a.mesh.position.y, targetY, Math.min(1, dt * 3.5));
      } else if (a.formationId === 'pincer_dive_pairs' && a.pincerSide) {
        const swoop = Math.sin(elapsedSec * 1.9) * 3.5 * a.pincerSide;
        a.mesh.position.x += swoop * dt;
      }

      for (let j = i + 1; j < live.length; j++) {
        const b = live[j];
        diff.subVectors(a.mesh.position, b.mesh.position);
        const dSq = diff.lengthSq();
        if (dSq > 1e-5 && dSq < minSepSq) {
          const d = Math.sqrt(dSq);
          const push = (minSep - d) * 0.52;
          diff.divideScalar(d);
          a.mesh.position.addScaledVector(diff, push);
          b.mesh.position.addScaledVector(diff, -push);
        }
      }
    }

    const el = ensureBadge();
    if (el) {
      el.innerHTML =
        `<div style="color:#38bdf8;">SQUAD CAP: ${live.length} / ${cap.max} [${cap.label}]</div>` +
        `<div style="color:#cbd5e1;font-size:11px;">FORMATION: ${activeFormation ? activeFormation.label : 'STANDBY'}</div>`;
    }
  }

  return {
    PLATFORM_ENEMY_CAPS,
    SQUAD_FORMATIONS,
    getDeviceCap,
    getRemainingSpawnBudget,
    assignFormationToSquad,
    update,
    getActiveFormation: () => activeFormation
  };
}
