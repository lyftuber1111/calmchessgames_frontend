/**
 * Wormhole XR — Week 5 Prompt b:
 * Escalating 6-Stage Difficulty Rebalance (1.00x -> 1.70x Speed & Gravity Pull),
 * Unique 3D Environmental Hazards for Stages 1–6,
 * and Zero-Dead-Zone Engagement up to < 5,000 KM with Immediate 3.5s Warp-Tunnel Jump.
 *
 * Strictly obeys:
 * - Only fly toward / pull into the wormhole after required enemies have been destroyed.
 *
 * Calm Chess Games / Wormhole XR (C) 2026
 */

import * as THREE from 'three';

export const ZERO_DEAD_ZONE_WARP_KM = 5000;
export const WARP_TUNNEL_DURATION_SEC = 3.5;

export const STAGE_PACING_PROFILES = {
  1: {
    stage: 1,
    name: 'Warp Origin',
    speedScale: 1.00,
    gravityPullScale: 1.00,
    armorMultiplier: 1.0,
    shieldHitsBonus: 0,
    enemyMix: ['Warp Recon Scout', 'Aegis Orbital Interceptor'],
    hazardId: 'drifting_navigation_beacons',
    hazardLabel: 'DRIFTING NAVIGATION BEACONS',
    hazardColor: 0x00f0ff,
    accentHex: '#00f0ff'
  },
  2: {
    stage: 2,
    name: 'Event Horizon',
    speedScale: 1.14,
    gravityPullScale: 1.14,
    armorMultiplier: 1.25,
    shieldHitsBonus: 1,
    enemyMix: ['Event Horizon Torpedo Bomber', 'Aegis Orbital Interceptor', 'Warp Recon Scout'],
    hazardId: 'sweeping_solar_flare_arcs',
    hazardLabel: 'SWEEPING SOLAR FLARE ARCS',
    hazardColor: 0xff8c1a,
    accentHex: '#ff8c1a'
  },
  3: {
    stage: 3,
    name: 'Singularity Core',
    speedScale: 1.28,
    gravityPullScale: 1.28,
    armorMultiplier: 1.5,
    shieldHitsBonus: 2,
    enemyMix: ['Singularity Shield-Sphere', 'Prism Laser Weaver', 'Event Horizon Torpedo Bomber'],
    hazardId: 'violet_gravity_wells',
    hazardLabel: 'VIOLET GRAVITY WELLS',
    hazardColor: 0xa855f7,
    accentHex: '#c084fc'
  },
  4: {
    stage: 4,
    name: 'Quantum Realm',
    speedScale: 1.42,
    gravityPullScale: 1.42,
    armorMultiplier: 1.75,
    shieldHitsBonus: 2,
    enemyMix: ['Quantum Phase-Blink Striker', 'Grav-Mine Minelayer', 'Prism Laser Weaver'],
    hazardId: 'crimson_fracture_gates',
    hazardLabel: 'CRIMSON FRACTURE GATES',
    hazardColor: 0xef4444,
    accentHex: '#f87171'
  },
  5: {
    stage: 5,
    name: 'Singularity Apex',
    speedScale: 1.56,
    gravityPullScale: 1.56,
    armorMultiplier: 2.0,
    shieldHitsBonus: 3,
    enemyMix: ['Quantum Battle-Cruiser', 'Singularity Shield-Sphere', 'Quantum Phase-Blink Striker'],
    hazardId: 'collapsing_orbital_rings',
    hazardLabel: 'COLLAPSING ORBITAL RINGS',
    hazardColor: 0xdc2626,
    accentHex: '#ff3355'
  },
  6: {
    stage: 6,
    name: 'Nebula Outpost',
    speedScale: 1.70,
    gravityPullScale: 1.70,
    armorMultiplier: 2.35,
    shieldHitsBonus: 4,
    enemyMix: ['Quantum Battle-Cruiser', 'Grav-Mine Minelayer', 'Quantum Phase-Blink Striker', 'Prism Laser Weaver'],
    hazardId: 'emerald_emp_clouds',
    hazardLabel: 'EMERALD EMP CLOUDS',
    hazardColor: 0x10b981,
    accentHex: '#34d399'
  }
};

export function createWeek5StagePacing(options = {}) {
  const {
    scene,
    state,
    CONFIG,
    getCurrentStage = () => 1,
    getActiveEnemies = () => [],
    getWormholeDistanceKm = () => 92400,
    spawnReinforcementWave = () => {},
    triggerWarpTunnel = () => {},
    onToast = () => {}
  } = options;

  const baseFlightSpeed = (CONFIG && CONFIG.flightSpeed) ? CONFIG.flightSpeed : 45.0;
  const hazardRoot = new THREE.Group();
  hazardRoot.name = 'Week5_Stage_Environmental_Hazards';
  if (scene) scene.add(hazardRoot);

  let builtStage = 0;
  let hazardNodes = [];
  let lastEngagementCheckAt = 0;
  let warpTriggeredForStage = -1;
  let badgeEl = null;

  function ensureBadge() {
    if (typeof document === 'undefined') return null;
    if (!badgeEl) {
      badgeEl = document.getElementById('w5-stage-pacing-badge');
      if (!badgeEl) {
        badgeEl = document.createElement('div');
        badgeEl.id = 'w5-stage-pacing-badge';
        badgeEl.style.cssText = [
          'position:fixed',
          'top:68px',
          'right:18px',
          'z-index:86',
          'pointer-events:none',
          'padding:6px 12px',
          'border-radius:8px',
          'background:rgba(2,14,28,0.82)',
          'border:1px solid rgba(0,240,255,0.4)',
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

  function clearHazards() {
    for (const node of hazardNodes) {
      if (node.mesh && node.mesh.parent) node.mesh.parent.remove(node.mesh);
    }
    hazardNodes = [];
  }

  function buildHazardsForStage(stageNum) {
    clearHazards();
    builtStage = stageNum;
    const prof = STAGE_PACING_PROFILES[stageNum] || STAGE_PACING_PROFILES[1];
    const pPos = (state && state.position) ? state.position.clone() : new THREE.Vector3(0, 0, 220);

    // Distribute 7 distinct 3D environmental hazards along the combat corridor between player and wormhole
    const count = 7;
    for (let i = 0; i < count; i++) {
      const grp = new THREE.Group();
      const angle = (i / count) * Math.PI * 2 + stageNum * 0.45;
      const radialOffset = 14 + (i % 3) * 9;
      const zFrac = 0.25 + (i / count) * 0.65;
      const baseZ = pPos.z * zFrac;
      grp.position.set(
        Math.cos(angle) * radialOffset,
        Math.sin(angle * 1.3) * (8 + (i % 2) * 5),
        baseZ
      );

      if (stageNum === 1) {
        // Drifting Navigation Beacons
        const pylon = new THREE.Mesh(
          new THREE.CylinderGeometry(0.28, 0.45, 5.2, 6),
          new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.85, roughness: 0.3 })
        );
        const topRing = new THREE.Mesh(
          new THREE.TorusGeometry(1.15, 0.1, 8, 18),
          new THREE.MeshBasicMaterial({ color: 0x00f0ff })
        );
        topRing.position.y = 2.0;
        const orb = new THREE.Mesh(
          new THREE.SphereGeometry(0.55, 12, 12),
          new THREE.MeshBasicMaterial({ color: 0xffd166 })
        );
        orb.position.y = 2.7;
        grp.add(pylon, topRing, orb);
        grp.userData.blinkOrb = orb;
      } else if (stageNum === 2) {
        // Sweeping Solar Flare Arcs
        const arc = new THREE.Mesh(
          new THREE.TorusGeometry(7.5, 0.42, 10, 32, Math.PI * 1.15),
          new THREE.MeshBasicMaterial({ color: 0xff8c1a, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending })
        );
        const coreArc = new THREE.Mesh(
          new THREE.TorusGeometry(7.5, 0.16, 8, 28, Math.PI * 1.15),
          new THREE.MeshBasicMaterial({ color: 0xfff3b0 })
        );
        grp.add(arc, coreArc);
      } else if (stageNum === 3) {
        // Violet Gravity Wells
        const wellCore = new THREE.Mesh(
          new THREE.SphereGeometry(1.8, 16, 16),
          new THREE.MeshBasicMaterial({ color: 0x2e1065 })
        );
        const ring1 = new THREE.Mesh(
          new THREE.TorusGeometry(4.2, 0.22, 10, 32),
          new THREE.MeshBasicMaterial({ color: 0xa855f7, transparent: true, opacity: 0.88, blending: THREE.AdditiveBlending })
        );
        const ring2 = new THREE.Mesh(
          new THREE.TorusGeometry(6.4, 0.14, 8, 32),
          new THREE.MeshBasicMaterial({ color: 0xe879f9, transparent: true, opacity: 0.65, blending: THREE.AdditiveBlending })
        );
        ring2.rotation.x = Math.PI * 0.35;
        grp.add(wellCore, ring1, ring2);
      } else if (stageNum === 4) {
        // Crimson Fracture Gates
        const gateFrame = new THREE.Mesh(
          new THREE.TorusGeometry(6.2, 0.38, 6, 6),
          new THREE.MeshStandardMaterial({ color: 0x3b0a14, emissive: 0xef4444, emissiveIntensity: 0.85, metalness: 0.8, roughness: 0.25 })
        );
        const innerRift = new THREE.Mesh(
          new THREE.CircleGeometry(5.6, 6),
          new THREE.MeshBasicMaterial({ color: 0xdc2626, transparent: true, opacity: 0.28, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })
        );
        grp.add(gateFrame, innerRift);
      } else if (stageNum === 5) {
        // Collapsing Orbital Rings
        const outerRing = new THREE.Mesh(
          new THREE.TorusGeometry(9.5, 0.55, 8, 24),
          new THREE.MeshStandardMaterial({ color: 0x27272a, emissive: 0xb91c1c, emissiveIntensity: 0.7, metalness: 0.9, roughness: 0.25 })
        );
        const innerRing = new THREE.Mesh(
          new THREE.TorusGeometry(6.2, 0.3, 6, 18),
          new THREE.MeshBasicMaterial({ color: 0xff2244, wireframe: true })
        );
        grp.add(outerRing, innerRing);
      } else {
        // Stage 6: Emerald EMP Clouds
        for (let c = 0; c < 4; c++) {
          const puff = new THREE.Mesh(
            new THREE.DodecahedronGeometry(2.6 + c * 0.55, 1),
            new THREE.MeshBasicMaterial({
              color: c % 2 === 0 ? 0x10b981 : 0x34d399,
              transparent: true,
              opacity: 0.24,
              blending: THREE.AdditiveBlending,
              depthWrite: false
            })
          );
          puff.position.set((c - 1.5) * 1.9, Math.sin(c * 2.1) * 1.4, Math.cos(c * 1.7) * 1.4);
          grp.add(puff);
        }
        const arcRing = new THREE.Mesh(
          new THREE.TorusGeometry(4.4, 0.09, 6, 20),
          new THREE.MeshBasicMaterial({ color: 0x6ee7b7, wireframe: true, transparent: true, opacity: 0.75 })
        );
        grp.add(arcRing);
      }

      hazardRoot.add(grp);
      hazardNodes.push({
        mesh: grp,
        basePos: grp.position.clone(),
        phase: i * 1.13,
        rotSpeed: 0.45 + (i % 3) * 0.3,
        stageNum
      });
    }

    if (CONFIG) {
      CONFIG.flightSpeed = baseFlightSpeed * prof.speedScale;
    }
    if (state) {
      state.stageSpeedScale = prof.speedScale;
      state.stageGravityPullScale = prof.gravityPullScale;
      state.stageHazardLabel = prof.hazardLabel;
      state.stageTargetDistance = ZERO_DEAD_ZONE_WARP_KM;
    }
    return prof;
  }

  function applyProfileToEnemy(enemy, stageNum) {
    if (!enemy || enemy._w5StageScaled) return;
    const prof = STAGE_PACING_PROFILES[stageNum] || STAGE_PACING_PROFILES[1];
    enemy._w5StageScaled = true;
    const baseHits = Math.max(1, Number(enemy.currentHits) || 1);
    enemy.currentHits = Math.max(1, Math.round(baseHits * prof.armorMultiplier));
    if (prof.shieldHitsBonus > 0 && !(enemy.currentShieldHits > 0) && Math.random() < 0.35 + stageNum * 0.08) {
      enemy.currentShieldHits = prof.shieldHitsBonus;
      enemy.maxShieldHits = prof.shieldHitsBonus;
    }
    if (enemy.mesh && enemy.mesh.userData) {
      enemy.mesh.userData.currentHits = enemy.currentHits;
      enemy.mesh.userData.currentShieldHits = enemy.currentShieldHits || 0;
    }
  }

  function update(delta, elapsedSec) {
    if (!state || !state.hasStarted || state.isPaused || state.isGameOver) return;
    const dt = Math.min(0.05, Math.max(0.001, delta || 0.016));
    const stageNum = Math.max(1, Math.min(6, Number(getCurrentStage()) || 1));

    if (stageNum !== builtStage) {
      buildHazardsForStage(stageNum);
      warpTriggeredForStage = -1;
    }

    const prof = STAGE_PACING_PROFILES[stageNum] || STAGE_PACING_PROFILES[1];
    const distKm = getWormholeDistanceKm();
    const enemies = getActiveEnemies();

    // Scale newly spawned enemies for this stage's escalating armor & shield profile
    for (const e of enemies) {
      if (e && e.isActive !== false && !e._w5StageScaled) {
        applyProfileToEnemy(e, stageNum);
      }
    }

    // Animate Stage Environmental Hazards
    for (const h of hazardNodes) {
      const m = h.mesh;
      const ph = elapsedSec * h.rotSpeed + h.phase;
      if (stageNum === 1) {
        m.rotation.y += dt * 0.7;
        m.position.y = h.basePos.y + Math.sin(ph) * 1.4;
        if (m.userData.blinkOrb) {
          const s = 0.75 + Math.abs(Math.sin(elapsedSec * 4.5 + h.phase)) * 0.55;
          m.userData.blinkOrb.scale.setScalar(s);
        }
      } else if (stageNum === 2) {
        m.rotation.z += dt * 1.25;
        m.rotation.y = Math.sin(ph) * 0.5;
      } else if (stageNum === 3) {
        m.rotation.y += dt * 1.8;
        m.rotation.x += dt * 0.9;
        const pulse = 0.92 + Math.sin(elapsedSec * 3.2 + h.phase) * 0.14;
        m.scale.setScalar(pulse);
      } else if (stageNum === 4) {
        m.rotation.z -= dt * 0.95;
        m.position.x = h.basePos.x + Math.sin(ph * 0.7) * 2.0;
      } else if (stageNum === 5) {
        const collapse = 0.65 + 0.4 * Math.abs(Math.cos(elapsedSec * 1.4 + h.phase));
        m.scale.setScalar(collapse);
        m.rotation.x += dt * 0.85;
        m.rotation.y += dt * 1.1;
      } else {
        m.rotation.y += dt * 0.65;
        m.rotation.z += dt * 0.4;
        m.position.x = h.basePos.x + Math.cos(ph * 0.6) * 2.4;
      }
    }

    // Wormhole gravity pull scaling 1.00x -> 1.70x
    // STRICT USER CONSTRAINT: Only pull / fly toward wormhole AFTER required enemies are destroyed!
    const reqKills = Math.max(0, Number(state.stageRequiredKills) || 0);
    const killsMet = reqKills <= 0 || (state.stageKills || 0) >= reqKills;
    if (killsMet && !state.isHyperWarping && !state.isInWarpTunnel && state.position.length() > 10) {
      const toCenter = state.position.clone().negate().normalize();
      const pullAccel = 4.5 * prof.gravityPullScale;
      state.velocity.addScaledVector(toCenter, pullAccel * dt);
    }

    // Zero-Dead-Zone Engagement: keep active waves engaging right up to < 5,000 KM!
    const now = performance.now();
    if (!state.isHyperWarping && !state.isInWarpTunnel && distKm >= ZERO_DEAD_ZONE_WARP_KM) {
      const liveCount = enemies.filter(e => e && e.isActive !== false && !e.mesh?.userData?.inPool).length;
      if (liveCount === 0 && (now - lastEngagementCheckAt) > 1600) {
        lastEngagementCheckAt = now;
        spawnReinforcementWave(3, {
          wave_number: Math.max(1, state.currentWave || 1),
          enemy_count: 3,
          isReinforcement: true,
          description: `Zero-Dead-Zone Intercept Wave (${prof.name})`
        });
      }
    }

    // Immediate 3.5-Second Warp-Tunnel Jump the moment player crosses < 5,000 KM (with required kills met!)
    if (killsMet && distKm < ZERO_DEAD_ZONE_WARP_KM && !state.isInWarpTunnel && !state.isHyperWarping && warpTriggeredForStage !== stageNum) {
      warpTriggeredForStage = stageNum;
      onToast(`⚡ < 5,000 KM REACHED — IMMEDIATE 3.5s WARP-TUNNEL JUMP!`, 2600);
      triggerWarpTunnel({ durationSec: WARP_TUNNEL_DURATION_SEC });
    }

    // Update Stage Pacing & Hazard HUD Badge
    const el = ensureBadge();
    if (el) {
      el.style.borderColor = prof.accentHex;
      el.innerHTML =
        `<div style="color:${prof.accentHex};">STAGE ${stageNum}: ${prof.name.toUpperCase()} (${prof.speedScale.toFixed(2)}x PULL/SPD)</div>` +
        `<div style="color:#cbd5e1;font-size:11px;">HAZARD: ${prof.hazardLabel} | WARP GATE: &lt; 5,000 KM (3.5s)</div>`;
    }
  }

  return {
    STAGE_PACING_PROFILES,
    ZERO_DEAD_ZONE_WARP_KM,
    WARP_TUNNEL_DURATION_SEC,
    buildHazardsForStage,
    update,
    getProfile: (s) => STAGE_PACING_PROFILES[s] || STAGE_PACING_PROFILES[1]
  };
}
