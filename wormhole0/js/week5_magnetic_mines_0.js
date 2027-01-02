/**
 * Wormhole XR — Week 5 Magnetic Proximity Mines & Roam-to-Clear Mission System
 *
 * 1. Magnetic Proximity Mines (tested & tuned for 2.15m starfighter + 1.15m spiky gravity mines):
 *    - Magnetic Pull Radius:  8.5 meters (clearly visible magnetic tether + lunge; escapable via W / FWD)
 *    - Detonation Radius:     2.0 meters (hull contact; instant catastrophic explosion -> GAME OVER)
 *    - Outrun & Drift:        Accelerating beyond 8.5m breaks the magnetic lock, smoothly damping mine
 *                             velocity so the mine remains drifting in place right where the pull stopped.
 *
 * 2. Roam-to-Clear Mission Incentive:
 *    - Prevents players from completing stage kill objectives by sitting stationary in one spot.
 *    - After clearing initial close hostiles, additional required hostile squads patrol distinct 3D
 *      sectors (11,000–15,000 km away, just beyond 10,000 km weapon range) guarded by drifting mines,
 *      requiring the player to actively fly around space to intercept and destroy enough hostiles.
 *
 * Calm Chess Games / Wormhole XR (C) 2026
 */

import * as THREE from 'three';
import { normalizeToSceneScale, getDeviceScaleMultiplier } from './scene_scale_helper_0.js';

export const MINE_MAGNETIC_PULL_RADIUS_M = 9.0; // Tuned from 3m for clear 3D sightline & fair escape window
export const MINE_DETONATION_RADIUS_M = 2.0;    // Tuned from 1m so detonation matches visible 2.15m hull contact
const MINE_MAX_PULL_SPEED = 9.5;                // Slower than player W/FWD speed (~28-45 m/s) so player can outrun it
const MINE_PULL_ACCEL = 11.5;
const THEATRICAL_EXPLOSION_SEC = 2.2;
const WEAPON_RANGE_UNITS = 23.81;               // 10,000 km weapon limit

function buildMagneticProximityMineMesh() {
  const g = new THREE.Group();
  g.name = 'MagneticProximityMine_0';

  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x353c48, metalness: 0.90, roughness: 0.30
  });
  const coreMat = new THREE.MeshStandardMaterial({
    color: 0xff3b1f, emissive: 0xff3b1f, emissiveIntensity: 1.9, metalness: 0.25, roughness: 0.2
  });
  const haloMat = new THREE.MeshBasicMaterial({
    color: 0xff5522, transparent: true, opacity: 0.42, blending: THREE.AdditiveBlending, side: THREE.DoubleSide
  });

  // Faceted armored mine core
  const body = new THREE.Mesh(new THREE.IcosahedronGeometry(0.54, 1), ironMat);
  const glowBand = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.06, 8, 20), coreMat);
  const glowBand2 = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.06, 8, 20), coreMat);
  glowBand2.rotation.x = Math.PI * 0.5;
  const warningRing = new THREE.Mesh(new THREE.TorusGeometry(0.92, 0.035, 6, 24), haloMat);
  g.add(body, glowBand, glowBand2, warningRing);

  // 12 conical detonator spikes with glowing orange-red sensor tips
  const spikeGeo = new THREE.ConeGeometry(0.095, 0.46, 6);
  const tipGeo = new THREE.SphereGeometry(0.065, 8, 6);
  const dirs = [
    [1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1],
    [0.7, 0.7, 0], [-0.7, 0.7, 0], [0.7, -0.7, 0], [-0.7, -0.7, 0], [0, 0.7, 0.7], [0, -0.7, -0.7]
  ];
  const up = new THREE.Vector3(0, 1, 0);
  for (const d of dirs) {
    const v = new THREE.Vector3(d[0], d[1], d[2]).normalize();
    const sp = new THREE.Mesh(spikeGeo, ironMat);
    sp.position.copy(v).multiplyScalar(0.68);
    sp.quaternion.setFromUnitVectors(up, v);
    const tip = new THREE.Mesh(tipGeo, coreMat);
    tip.position.copy(v).multiplyScalar(0.90);
    g.add(sp, tip);
  }

  normalizeToSceneScale(g, 1.35, { fineTune: 1.0, groundToZero: false, applyDeviceScale: true });
  return { group: g, coreMat, haloMat, warningRing };
}

export function createWeek5MagneticMines(options = {}) {
  const {
    scene,
    camera,
    state,
    getActiveEnemies = () => [],
    getPlayerPosition = () => (state ? state.position : new THREE.Vector3(0, 0, 220)),
    triggerGameOver = () => {},
    spawnWaveFn = null
  } = options;

  const mines = [];
  const tmpShipPos = new THREE.Vector3();
  const tmpDir = new THREE.Vector3();
  const tmpUp = new THREE.Vector3(0, 1, 0);
  const lastSampledPlayerPos = new THREE.Vector3();
  let hasSampledPos = false;
  let totalPlayerTravel = 0;
  let killsAtCurrentAnchor = 0;
  let lastKillsSeen = 0;
  let roamAnchorPos = new THREE.Vector3();
  let roamSectorsSeeded = false;
  let lastStageKey = '';
  let lastMineFieldCheck = 0;
  let deathSeq = null; // Active 2.2s theatrical player-ship destruction sequence before Game Over
  let flashOverlayEl = null;

  function ensureFlashOverlay() {
    if (flashOverlayEl || typeof document === 'undefined') return flashOverlayEl;
    flashOverlayEl = document.createElement('div');
    flashOverlayEl.id = 'w5-mine-death-flash';
    flashOverlayEl.style.cssText =
      'position:fixed;inset:0;pointer-events:none;z-index:145;opacity:0;' +
      'background:radial-gradient(circle at 50% 62%, rgba(255,220,120,0.88) 0%, rgba(255,75,20,0.68) 42%, rgba(160,12,0,0.35) 100%);' +
      'transition:opacity 0.08s linear;';
    document.body.appendChild(flashOverlayEl);
    return flashOverlayEl;
  }

  function clearDeathSequence() {
    if (deathSeq) {
      for (const s of deathSeq.shards) {
        if (s.mesh && s.mesh.parent) s.mesh.parent.remove(s.mesh);
      }
      if (deathSeq.fireLight && deathSeq.fireLight.parent) deathSeq.fireLight.parent.remove(deathSeq.fireLight);
      deathSeq = null;
    }
    if (flashOverlayEl) flashOverlayEl.style.opacity = '0';
    if (state) {
      state._mineDying = false;
      state._mineInstantKill = false;
    }
    if (typeof window !== 'undefined' && window.week5HeroStarfighters && typeof window.week5HeroStarfighters.setShipVisible === 'function') {
      window.week5HeroStarfighters.setShipVisible(true);
    }
  }

  // Compute the player's actual 3D ship center (hero starfighter rig if active, else camera/state.position)
  function getPlayerShipWorldPos(out = tmpShipPos) {
    if (typeof window !== 'undefined' && window.week5HeroStarfighters && typeof window.week5HeroStarfighters.getShipWorldPosition === 'function') {
      const sp = window.week5HeroStarfighters.getShipWorldPosition(out);
      if (sp) return sp;
    }
    const base = getPlayerPosition();
    out.copy(base);
    if (camera && (!state || !state.isXR)) {
      camera.updateMatrixWorld(true);
      const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
      const down = new THREE.Vector3(0, -1, 0).applyQuaternion(camera.quaternion);
      out.addScaledVector(fwd, 4.85).addScaledVector(down, 1.45);
    }
    return out;
  }

  function createTetherLine() {
    const mat = new THREE.MeshBasicMaterial({
      color: 0xff3b1f, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending
    });
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 1.0, 6), mat);
    mesh.visible = false;
    if (scene) scene.add(mesh);
    return { mesh, mat };
  }

  function spawnMine(worldPos, opts = {}) {
    if (!scene || !worldPos) return null;
    if (mines.length >= 24) {
      const oldest = mines.shift();
      removeMineRecord(oldest);
    }
    const built = buildMagneticProximityMineMesh();
    built.group.position.copy(worldPos);
    scene.add(built.group);
    const tether = createTetherLine();
    const rec = {
      mesh: built.group,
      coreMat: built.coreMat,
      haloMat: built.haloMat,
      warningRing: built.warningRing,
      tetherMesh: tether.mesh,
      tetherMat: tether.mat,
      vel: new THREE.Vector3(),
      driftSeed: Math.random() * Math.PI * 2,
      state: 'IDLE', // 'IDLE' | 'MAGNETIZED' | 'DRIFTING'
      wasMagnetized: false,
      age: 0,
      maxLife: Number(opts.maxLife) || 60.0,
      detonated: false
    };
    mines.push(rec);
    return rec;
  }

  function removeMineRecord(rec) {
    if (!rec) return;
    if (rec.mesh && rec.mesh.parent) rec.mesh.parent.remove(rec.mesh);
    if (rec.tetherMesh && rec.tetherMesh.parent) rec.tetherMesh.parent.remove(rec.tetherMesh);
  }

  function clearAllMines() {
    while (mines.length) removeMineRecord(mines.pop());
    clearDeathSequence();
  }

  function detonateMineOnPlayer(rec, shipPos) {
    if (deathSeq) return;
    rec.detonated = true;
    const blastPos = rec.mesh.position.clone();
    removeMineRecord(rec);
    const idx = mines.indexOf(rec);
    if (idx >= 0) mines.splice(idx, 1);

    // Hide intact player starfighter & lock flight controls during the 2.2s theatrical destruction spectacle
    if (typeof window !== 'undefined' && window.week5HeroStarfighters && typeof window.week5HeroStarfighters.setShipVisible === 'function') {
      window.week5HeroStarfighters.setShipVisible(false);
    }
    if (state) {
      state._mineInstantKill = true;
      state._mineDying = true;
      state.playerShield = 0;
      state.playerHealth = 1; // Keep > 0 during the 2.2s theatrical ship explosion before triggering Game Over!
      state.velocity.set(0, 0, 0);
      if (typeof window !== 'undefined' && typeof window.updatePlayerDefenseHUD === 'function') {
        try { window.updatePlayerDefenseHUD(); } catch (_) {}
      }
    }

    // Immediate primary shockwave + fiery screen flash
    if (typeof window !== 'undefined' && window.week5Explosions && typeof window.week5Explosions.burst === 'function') {
      window.week5Explosions.burst(blastPos, { scale: 2.35, colorHex: 0xff3b1f });
      window.week5Explosions.burst(shipPos.clone(), { scale: 2.5, colorHex: 0xffa31a });
    }
    const fl = ensureFlashOverlay();
    if (fl) fl.style.opacity = '0.88';

    // Spawn 18 illuminated beveled starfighter hull fragments & detached thruster chunks tumbling outward!
    const shards = [];
    const plateMat = new THREE.MeshStandardMaterial({ color: 0x222834, metalness: 0.9, roughness: 0.28, emissive: 0x441000, emissiveIntensity: 0.8 });
    const hotEdgeMat = new THREE.MeshStandardMaterial({ color: 0xff6b1a, emissive: 0xff4500, emissiveIntensity: 2.6, metalness: 0.25, roughness: 0.2 });
    const shardGeo = new THREE.CylinderGeometry(0.36, 0.28, 0.10, 6);
    const thrusterGeo = new THREE.CylinderGeometry(0.24, 0.30, 0.72, 12);

    for (let i = 0; i < 18; i++) {
      const grp = new THREE.Group();
      const isThruster = i < 2;
      const piece = new THREE.Mesh(isThruster ? thrusterGeo : shardGeo, plateMat);
      const glow = new THREE.Mesh(
        isThruster ? new THREE.CircleGeometry(0.22, 12) : new THREE.BoxGeometry(0.55, 0.12, 0.14),
        hotEdgeMat
      );
      if (isThruster) glow.position.y = 0.37;
      grp.add(piece, glow);
      grp.position.copy(shipPos).add(new THREE.Vector3(
        (Math.random() - 0.5) * 1.4,
        (Math.random() - 0.5) * 0.7,
        (Math.random() - 0.5) * 1.2
      ));
      const sc = isThruster ? 1.1 : (0.7 + Math.random() * 1.0);
      grp.scale.setScalar(sc);
      if (scene) scene.add(grp);

      const outDir = new THREE.Vector3(
        (Math.random() - 0.5) * 2.2,
        (Math.random() - 0.35) * 1.8,
        (Math.random() - 0.5) * 1.8 - 0.6
      ).normalize();
      shards.push({
        mesh: grp,
        vel: outDir.multiplyScalar(4.2 + Math.random() * 6.8),
        rotVel: new THREE.Vector3((Math.random() - 0.5) * 10, (Math.random() - 0.5) * 10, (Math.random() - 0.5) * 10)
      });
    }

    const fireLight = new THREE.PointLight(0xff6b1a, 8.0, 26, 1.5);
    fireLight.position.copy(shipPos);
    if (scene) scene.add(fireLight);

    deathSeq = {
      age: 0,
      origin: shipPos.clone(),
      baseCamPos: state ? state.position.clone() : new THREE.Vector3(),
      shards,
      fireLight,
      nextChainBurstAt: 0.24,
      burstsFired: 0
    };
  }

  function updateTheatricalDeathSequence(dt) {
    if (!deathSeq) return false;
    deathSeq.age += dt;
    const p = Math.min(1.0, deathSeq.age / THEATRICAL_EXPLOSION_SEC);

    // Fade initial orange shock flash smoothly
    if (flashOverlayEl) {
      flashOverlayEl.style.opacity = String(Math.max(0, 0.88 * (1 - deathSeq.age * 1.45)));
    }
    if (deathSeq.fireLight) {
      deathSeq.fireLight.intensity = Math.max(0, 8.0 * (1 - p) * (0.75 + 0.25 * Math.sin(deathSeq.age * 28)));
    }

    // Camera impact shake decaying over the theatrical breakup
    if (camera && state && !state.isXR) {
      const shakeAmp = Math.max(0, (1 - p) * 0.28);
      camera.position.set(
        deathSeq.baseCamPos.x + (Math.random() - 0.5) * shakeAmp * 2,
        deathSeq.baseCamPos.y + (Math.random() - 0.5) * shakeAmp * 2,
        deathSeq.baseCamPos.z + (Math.random() - 0.5) * shakeAmp
      );
    }

    // Animate tumbling shattered starfighter hull fragments
    for (const s of deathSeq.shards) {
      s.mesh.position.addScaledVector(s.vel, dt);
      s.vel.multiplyScalar(Math.pow(0.90, dt * 10));
      s.mesh.rotation.x += s.rotVel.x * dt;
      s.mesh.rotation.y += s.rotVel.y * dt;
      s.mesh.rotation.z += s.rotVel.z * dt;
    }

    // Cascading secondary plasma blasts ripping through the tumbling ship debris
    if (deathSeq.age >= deathSeq.nextChainBurstAt && deathSeq.burstsFired < 6) {
      deathSeq.burstsFired++;
      deathSeq.nextChainBurstAt = deathSeq.age + 0.28;
      if (typeof window !== 'undefined' && window.week5Explosions && typeof window.week5Explosions.burst === 'function') {
        const bp = deathSeq.origin.clone().add(new THREE.Vector3(
          (Math.random() - 0.5) * 3.8,
          (Math.random() - 0.5) * 2.4,
          (Math.random() - 0.5) * 2.4
        ));
        const col = deathSeq.burstsFired % 2 === 0 ? 0xffa31a : 0xff2b44;
        window.week5Explosions.burst(bp, { scale: 1.55 + Math.random() * 0.75, colorHex: col });
      }
    }

    if (deathSeq.age >= THEATRICAL_EXPLOSION_SEC) {
      // Restore camera base pos & clean up debris right as Game Over screen triggers
      if (camera && state && !state.isXR) camera.position.copy(deathSeq.baseCamPos);
      for (const s of deathSeq.shards) {
        if (s.mesh && s.mesh.parent) s.mesh.parent.remove(s.mesh);
      }
      if (deathSeq.fireLight && deathSeq.fireLight.parent) deathSeq.fireLight.parent.remove(deathSeq.fireLight);
      if (flashOverlayEl) flashOverlayEl.style.opacity = '0';
      deathSeq = null;
      if (state) {
        state._mineDying = false;
        state.playerHealth = 0;
        state.playerShield = 0;
      }
      if (typeof triggerGameOver === 'function') triggerGameOver();
    }
    return true;
  }

  function seedAmbientMinefieldAroundSector() {
    if (!scene || !state) return;
    const shipPos = getPlayerShipWorldPos(new THREE.Vector3());
    // Seed 5 well-spaced floating proximity mines along the forward/flanking space corridor
    // (starting safely outside the 8.5m pull zone so the player must fly into them to trigger pull!)
    const offsets = [
      [-5.5,  1.2, -16.0],
      [ 6.5, -0.8, -22.0],
      [-2.0,  2.5, -28.0],
      [ 9.0,  1.8, -14.0],
      [-9.5, -1.5, -24.0]
    ];
    for (const [ox, oy, oz] of offsets) {
      const p = shipPos.clone().add(new THREE.Vector3(ox, oy, oz));
      if (p.distanceTo(shipPos) > MINE_MAGNETIC_PULL_RADIUS_M + 3.5) {
        spawnMine(p, { maxLife: 90 });
      }
    }
  }

  /**
   * Roam-to-Clear Mission Incentive:
   * Stations roaming hostile patrol pockets across distinct 3D sectors (just outside 10,000 km weapon range)
   * whenever the player stays stationary too long, requiring active 3D flight to intercept & destroy
   * enough hostile vehicles to unlock Warp.
   */
  function updateRoamToClearIncentive(dt, elapsedSec) {
    if (!state || !state.hasStarted || state.isPaused || state.isGameOver || window.__W5_ROAM_LOCK_OFF__) return;
    const pPos = getPlayerPosition();
    if (!hasSampledPos) {
      lastSampledPlayerPos.copy(pPos);
      roamAnchorPos.copy(pPos);
      lastKillsSeen = Number(state.stageKills) || 0;
      hasSampledPos = true;
      return;
    }

    const stepDist = pPos.distanceTo(lastSampledPlayerPos);
    totalPlayerTravel += stepDist;
    lastSampledPlayerPos.copy(pPos);

    const curKills = Number(state.stageKills) || 0;
    if (curKills > lastKillsSeen) {
      killsAtCurrentAnchor += (curKills - lastKillsSeen);
      lastKillsSeen = curKills;
    }

    // If player has flown >= 14m to a new patrol sector, reset stationary kill counter
    if (pPos.distanceTo(roamAnchorPos) >= 14.0) {
      roamAnchorPos.copy(pPos);
      killsAtCurrentAnchor = 0;
    }

    // If player sits in one spot after scoring >= 3 kills there, push distant patrol enemies
    // into flanking 3D sectors (~28-34m = 11,760-14,280 km, just outside 10,000 km range)
    // so the player MUST fly around space to intercept them and finish the mission!
    const enemies = getActiveEnemies();
    if (killsAtCurrentAnchor >= 3 && enemies.length > 0) {
      for (let i = 0; i < enemies.length; i++) {
        const e = enemies[i];
        if (!e || !e.mesh || e.isActive === false || e._w5Boss || e._w5Titan) continue;
        if (!e._roamSectorPos) {
          const angle = ((i * 2.1) + 0.65) % (Math.PI * 2);
          const sectorDist = WEAPON_RANGE_UNITS + 5.5 + (i % 3) * 3.2; // 12,300 - 15,000 km
          e._roamSectorPos = roamAnchorPos.clone().add(new THREE.Vector3(
            Math.cos(angle) * sectorDist * 0.72,
            Math.sin(angle * 1.5) * 6.5,
            -Math.abs(Math.sin(angle)) * sectorDist * 0.68 - 14.0
          ));
        }
        // Only hold the distant patrol pocket if player is still camped near roamAnchorPos!
        if (pPos.distanceTo(e._roamSectorPos) > WEAPON_RANGE_UNITS - 1.5 && pPos.distanceTo(roamAnchorPos) < 12.0) {
          e.mesh.position.lerp(e._roamSectorPos, 1 - Math.exp(-2.6 * dt));
        } else {
          // Player flew into range! Release sector hold so enemy engages normally
          e._roamSectorPos = null;
        }
      }
    }
  }

  function update(delta, elapsedSec) {
    if (!state || !state.hasStarted || state.isPaused) return;
    const dt = Math.min(0.05, Math.max(0.001, delta || 0.016));
    if (deathSeq) {
      updateTheatricalDeathSequence(dt);
      return;
    }
    if (state.isGameOver) return;
    const shipPos = getPlayerShipWorldPos(tmpShipPos);
    const devMult = getDeviceScaleMultiplier();
    const activePullRadius = MINE_MAGNETIC_PULL_RADIUS_M * devMult;
    const activeDetonateRadius = MINE_DETONATION_RADIUS_M * devMult;

    // Global stage/level transition sync across all 6 stages and all 4 devices (desktop, mobile, vr, arcore)
    const stageKey = `${state.currentStage || (typeof window !== 'undefined' && window.currentActiveStage) || 1}_${state.sessionStageToken || ''}`;
    if (stageKey !== lastStageKey) {
      lastStageKey = stageKey;
      roamSectorsSeeded = false;
      hasSampledPos = false;
      killsAtCurrentAnchor = 0;
      lastKillsSeen = Number(state.stageKills) || 0;
      clearAllMines();
    }

    // Seed ambient proximity minefield once gameplay begins on each stage (unless scenario spawns custom mines)
    if (!roamSectorsSeeded && !window.__W5_AUTO_MINES_OFF__) {
      roamSectorsSeeded = true;
      seedAmbientMinefieldAroundSector();
    }
    if (!window.__W5_AUTO_MINES_OFF__ && elapsedSec - lastMineFieldCheck > 9.0) {
      lastMineFieldCheck = elapsedSec;
      if (mines.length < 3) seedAmbientMinefieldAroundSector();
    }

    updateRoamToClearIncentive(dt, elapsedSec);

    // Update every active magnetic proximity mine
    for (let i = mines.length - 1; i >= 0; i--) {
      const m = mines[i];
      if (!m || m.detonated) continue;
      m.age += dt;
      if (m.age >= m.maxLife) {
        removeMineRecord(m);
        mines.splice(i, 1);
        continue;
      }

      const dist = m.mesh.position.distanceTo(shipPos);

      // 1. LETHAL DETONATION CHECK (within device-scaled 2.0m of player ship)
      if (dist <= activeDetonateRadius) {
        detonateMineOnPlayer(m, shipPos);
        return; // Triggers 2.2s theatrical ship explosion -> Game Over!
      }

      // 2. MAGNETIC ATTRACTION ZONE (within device-scaled 9.0m of player ship)
      if (dist <= activePullRadius) {
        m.state = 'MAGNETIZED';
        m.wasMagnetized = true;

        // Accelerate magnetically toward the player's ship (capped below player W/FWD speed so player can outrun!)
        tmpDir.copy(shipPos).sub(m.mesh.position).normalize();
        const proximityBoost = 1.0 + (1.0 - dist / activePullRadius) * 0.65;
        m.vel.addScaledVector(tmpDir, MINE_PULL_ACCEL * proximityBoost * dt);
        if (m.vel.length() > MINE_MAX_PULL_SPEED) {
          m.vel.setLength(MINE_MAX_PULL_SPEED);
        }
        m.mesh.position.addScaledVector(m.vel, dt);

        // Urgent visual lock-on cue: bright pulsing crimson-orange core + spinning warning halo + magnetic tether beam
        const pulse = 0.5 + 0.5 * Math.sin(elapsedSec * 18.0);
        m.coreMat.emissiveIntensity = 2.6 + pulse * 2.4;
        m.haloMat.opacity = 0.65 + pulse * 0.35;
        m.warningRing.scale.setScalar(1.08 + pulse * 0.22);
        m.mesh.rotation.y += dt * 4.5;
        m.mesh.rotation.x += dt * 2.8;

        // Position magnetic attraction beam from mine to ship
        m.tetherMesh.visible = true;
        m.tetherMesh.position.copy(m.mesh.position).add(shipPos).multiplyScalar(0.5);
        m.tetherMesh.scale.set(1.0 + pulse * 0.4, dist, 1.0 + pulse * 0.4);
        m.tetherMesh.quaternion.setFromUnitVectors(tmpUp, tmpDir);
        m.tetherMat.opacity = 0.55 + pulse * 0.35;
      } else {
        // 3. OUTSIDE PULL ZONE: If player outran the magnetic attraction, break pull & leave drifting in place!
        if (m.state === 'MAGNETIZED') {
          m.state = 'DRIFTING';
        }
        m.tetherMesh.visible = false;
        // Rapidly brake residual magnetic pull velocity so it stays drifting right where pull stopped!
        m.vel.multiplyScalar(Math.pow(0.14, dt));
        if (m.vel.lengthSq() > 1e-4) {
          m.mesh.position.addScaledVector(m.vel, dt);
        }
        // Subtle zero-G ambient bobbing & slow tumble in place
        m.mesh.position.y += Math.sin(elapsedSec * 1.4 + m.driftSeed) * 0.003;
        m.mesh.rotation.y += dt * 0.9;
        m.mesh.rotation.x += dt * 0.45;
        m.coreMat.emissiveIntensity = 1.6 + Math.sin(elapsedSec * 4.0 + m.driftSeed) * 0.35;
        m.haloMat.opacity = 0.32;
        m.warningRing.scale.setScalar(1.0);
      }
    }
  }

  return {
    MINE_MAGNETIC_PULL_RADIUS_M,
    MINE_DETONATION_RADIUS_M,
    spawnMine,
    clearAllMines,
    getMines: () => mines,
    getPlayerShipWorldPos,
    isTheatricalDeathActive: () => Boolean(deathSeq),
    clearDeathSequence,
    getRoamStats: () => ({
      totalPlayerTravel: Number(totalPlayerTravel.toFixed(2)),
      killsAtCurrentAnchor,
      mineCount: mines.length
    }),
    update
  };
}
