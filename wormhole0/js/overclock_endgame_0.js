/**
 * Wormhole XR - Between-Stage 3D Holographic Overclock Cards, Endless Overdrive,
 * Daily Seeded Procedural Runs & Platform-Filtered Leaderboards (Prompt g)
 *
 * 1. In-Flight 3D Holographic Overclock Cards (Between Stages):
 *    - Projects 3 floating 3D holographic cards directly ahead of the ship in space:
 *      * Cryo-Capacitor Graze (near-miss grazes chill heat / charge energy faster)
 *      * Twin-Arc Tachyon Split (splits Tachyon fire into twin arcing beams)
 *      * Aegis Ricochet Buckler (shield parries bounce enemy fire back harder)
 *      * Instant Wingman Protocol (immediately deploys an autonomous wingman drone!)
 *    - Steer directly through your chosen 3D card (or select via 1/2/3) to equip seamlessly
 *      without pausing flight!
 * 2. Post-Stage 6 Endless Singularity Overdrive, Daily Seeded Procedural Runs & Leaderboards:
 *    - Endless Singularity Overdrive: continuous escalating survival waves & boss loops
 *    - Daily Seeded Procedural Runs: deterministic YYYY-MM-DD seed shared globally
 *    - Platform-Filtered Leaderboards separated cleanly by Desktop, Mobile, VR, and ARCore
 *
 * Calm Chess Games / Wormhole XR (C) 2026
 */

import * as THREE from 'three';

export const OVERCLOCK_CATALOG = [
  {
    id: 'cryo_capacitor_graze',
    title: 'CRYO-CAPACITOR GRAZE',
    subtitle: 'Near-miss grazes cool weapon heat 45% & supercharge energy',
    colorHex: '#00f0ff',
    colorInt: 0x00f0ff
  },
  {
    id: 'twin_arc_tachyon_split',
    title: 'TWIN-ARC TACHYON SPLIT',
    subtitle: 'Splits Tachyon fire into twin arcing plasma-lance beams',
    colorHex: '#c77dff',
    colorInt: 0xc77dff
  },
  {
    id: 'aegis_ricochet_buckler',
    title: 'AEGIS RICOCHET BUCKLER',
    subtitle: 'Shield parries bounce enemy bolts back for 2.5x damage',
    colorHex: '#ffd166',
    colorInt: 0xffd166
  },
  {
    id: 'instant_wingman_protocol',
    title: 'INSTANT WINGMAN PROTOCOL',
    subtitle: 'Deploys an autonomous orbiting wingman combat drone',
    colorHex: '#06d6a0',
    colorInt: 0x06d6a0
  }
];

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function getDailySeedInfo() {
  const now = new Date();
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, '0');
  const d = String(now.getUTCDate()).padStart(2, '0');
  const dateKey = `${y}-${m}-${d}`;
  let hash = 2166136261;
  for (let i = 0; i < dateKey.length; i++) {
    hash ^= dateKey.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return { dateKey, seed: hash >>> 0, rng: mulberry32(hash >>> 0) };
}

function makeOverclockCardTexture(card, slotNumber) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 640;
  const ctx = c.getContext('2d');

  // Deep translucent sci-fi holographic card body
  const grad = ctx.createLinearGradient(0, 0, 0, 640);
  grad.addColorStop(0, 'rgba(4, 24, 44, 0.94)');
  grad.addColorStop(1, 'rgba(2, 10, 22, 0.96)');
  ctx.fillStyle = grad;
  ctx.fillRect(14, 14, 484, 612);

  // Outer glowing border
  ctx.strokeStyle = card.colorHex;
  ctx.lineWidth = 10;
  ctx.strokeRect(18, 18, 476, 604);

  // Header pill
  ctx.fillStyle = card.colorHex;
  ctx.fillRect(42, 42, 428, 54);
  ctx.fillStyle = '#02101d';
  ctx.font = 'bold 26px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`OVERCLOCK SLOT ${slotNumber}  •  FLY THROUGH`, 256, 78);

  // Emblem hexagon
  ctx.strokeStyle = card.colorHex;
  ctx.lineWidth = 6;
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3 - Math.PI / 6;
    const px = 256 + Math.cos(a) * 84;
    const py = 230 + Math.sin(a) * 84;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.stroke();

  ctx.fillStyle = card.colorHex;
  ctx.font = 'bold 54px "Segoe UI", Arial, sans-serif';
  ctx.fillText(slotNumber === 1 ? '⚡' : slotNumber === 2 ? '✦' : '⬡', 256, 250);

  // Title (wrapped cleanly)
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 34px "Segoe UI", Arial, sans-serif';
  const titleWords = card.title.split(' ');
  const t1 = titleWords.slice(0, 2).join(' ');
  const t2 = titleWords.slice(2).join(' ');
  ctx.fillText(t1, 256, 374);
  if (t2) ctx.fillText(t2, 256, 418);

  // Description lines
  ctx.fillStyle = '#bfefff';
  ctx.font = '600 24px "Segoe UI", Arial, sans-serif';
  const words = card.subtitle.split(' ');
  let line = '';
  let y = 478;
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > 410 && line) {
      ctx.fillText(line, 256, y);
      y += 34;
      line = w;
    } else {
      line = test;
    }
  }
  if (line) ctx.fillText(line, 256, y);

  const tex = new THREE.CanvasTexture(c);
  if ('colorSpace' in tex) tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

const LEADERBOARD_KEY = 'wormhole_xr_platform_leaderboards_v1';

function loadLeaderboards() {
  const defaults = {
    Desktop: [
      { pilot: 'CMDR_VALKYRIE', mode: 'Endless Overdrive', score: 148200, wave: 18 },
      { pilot: 'NOVA_PRIME',    mode: 'Daily Seeded',      score: 112450, wave: 14 }
    ],
    Mobile: [
      { pilot: 'AERO_TOUCH',    mode: 'Endless Overdrive', score: 96400,  wave: 12 },
      { pilot: 'PULSE_DRIFT',   mode: 'Daily Seeded',      score: 84100,  wave: 11 }
    ],
    VR: [
      { pilot: 'QUEST_ACE_90',  mode: 'Endless Overdrive', score: 164900, wave: 21 },
      { pilot: 'SIXDOF_GHOST',  mode: 'Daily Seeded',      score: 131750, wave: 16 }
    ],
    ARCore: [
      { pilot: 'TABLETOP_TITAN', mode: 'Endless Overdrive', score: 88900, wave: 10 },
      { pilot: 'SPATIAL_SCOUT',  mode: 'Daily Seeded',      score: 76300, wave: 9 }
    ]
  };
  try {
    const raw = localStorage.getItem(LEADERBOARD_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw);
    return { ...defaults, ...parsed };
  } catch (_) {
    return defaults;
  }
}

export function createOverclockAndEndgameSuite(options = {}) {
  const scene = options.scene;
  const camera = options.camera;
  const state = options.state;
  const onToast = options.onToast || (() => {});
  const onFireWingman = options.onFireWingman || (() => {});

  const cardsGroup = new THREE.Group();
  cardsGroup.name = 'Holographic_3D_Overclock_Cards';
  cardsGroup.visible = false;
  if (scene) scene.add(cardsGroup);

  const cardGeo = new THREE.PlaneGeometry(5.6, 7.0);
  const cardMeshes = [];
  const activeOverclocks = new Set();

  // Autonomous Wingman Drone (Instant Wingman Protocol)
  const wingmanGroup = new THREE.Group();
  wingmanGroup.name = 'Overclock_Autonomous_Wingman_Drone';
  wingmanGroup.visible = false;
  const wmBody = new THREE.Mesh(
    new THREE.ConeGeometry(0.65, 2.2, 6),
    new THREE.MeshStandardMaterial({ color: 0x1e2c3d, metalness: 0.85, roughness: 0.3, emissive: 0x06d6a0, emissiveIntensity: 0.45 })
  );
  wmBody.rotation.x = -Math.PI * 0.5;
  const wmWings = new THREE.Mesh(
    new THREE.BoxGeometry(3.2, 0.14, 0.85),
    new THREE.MeshStandardMaterial({ color: 0x2b3d52, metalness: 0.85, roughness: 0.35 })
  );
  const wmCore = new THREE.Mesh(
    new THREE.SphereGeometry(0.32, 10, 10),
    new THREE.MeshBasicMaterial({ color: 0x06d6a0 })
  );
  wmCore.position.z = 0.8;
  wingmanGroup.add(wmBody, wmWings, wmCore);
  if (scene) scene.add(wingmanGroup);

  const endgameState = {
    cardsActive: false,
    offeredCards: [],
    wingmanActive: false,
    wingmanFireTimer: 0,
    endlessUnlocked: true,
    endlessActive: false,
    endlessWave: 1,
    dailySeedActive: false,
    dailySeedInfo: getDailySeedInfo(),
    activePlatformTab: 'Desktop',
    leaderboards: loadLeaderboards()
  };

  function clearCardMeshes() {
    while (cardMeshes.length > 0) {
      const m = cardMeshes.pop();
      if (m.parent) m.parent.remove(m);
      if (m.material) {
        if (m.material.map) m.material.map.dispose();
        m.material.dispose();
      }
    }
  }

  function spawnOverclockCards(opts = {}) {
    clearCardMeshes();
    const rng = endgameState.dailySeedActive ? endgameState.dailySeedInfo.rng : Math.random;
    const shuffled = [...OVERCLOCK_CATALOG].sort(() => (rng() - 0.5));
    const picks = shuffled.slice(0, 3);
    // Ensure Instant Wingman Protocol is always easy to find if not yet active
    if (!activeOverclocks.has('instant_wingman_protocol') && !picks.some((p) => p.id === 'instant_wingman_protocol')) {
      picks[2] = OVERCLOCK_CATALOG[3];
    }
    endgameState.offeredCards = picks;
    endgameState.cardsActive = true;
    cardsGroup.visible = true;

    const camPos = new THREE.Vector3();
    const camForward = new THREE.Vector3();
    const camRight = new THREE.Vector3();
    if (camera) {
      camera.getWorldPosition(camPos);
      camera.getWorldDirection(camForward);
      camRight.set(1, 0, 0).applyQuaternion(camera.quaternion);
    } else {
      camPos.set(0, 0, 200);
      camForward.set(0, 0, -1);
      camRight.set(1, 0, 0);
    }

    const baseCenter = camPos.clone().addScaledVector(camForward, 26);
    const offsets = [-8.2, 0, 8.2];
    picks.forEach((card, idx) => {
      const tex = makeOverclockCardTexture(card, idx + 1);
      const mat = new THREE.MeshBasicMaterial({
        map: tex,
        transparent: true,
        opacity: 0.94,
        side: THREE.DoubleSide
      });
      const mesh = new THREE.Mesh(cardGeo, mat);
      mesh.name = `OverclockCard_${idx + 1}_${card.id}`;
      mesh.position.copy(baseCenter).addScaledVector(camRight, offsets[idx]);
      if (camera) mesh.quaternion.copy(camera.quaternion);
      mesh.userData = { cardIndex: idx, card, baseY: mesh.position.y };
      cardsGroup.add(mesh);
      cardMeshes.push(mesh);
    });

    onToast('OVERCLOCK CARDS DEPLOYED — STEER THROUGH A 3D CARD TO EQUIP!', 2800);
    return picks;
  }

  function deployWingmanDrone() {
    endgameState.wingmanActive = true;
    wingmanGroup.visible = true;
    activeOverclocks.add('instant_wingman_protocol');
    onToast('INSTANT WINGMAN PROTOCOL ACTIVE — AUTONOMOUS DRONE DEPLOYED!', 2200);
  }

  function selectOverclockCard(index = 0) {
    const card = endgameState.offeredCards[index] || OVERCLOCK_CATALOG[index % OVERCLOCK_CATALOG.length];
    if (!card) return null;
    activeOverclocks.add(card.id);
    if (state) {
      state.activeOverclocks = Array.from(activeOverclocks);
      if (card.id === 'cryo_capacitor_graze') state.overclockCryoGraze = true;
      if (card.id === 'twin_arc_tachyon_split') state.overclockTwinTachyon = true;
      if (card.id === 'aegis_ricochet_buckler') state.overclockAegisRicochet = true;
      if (card.id === 'instant_wingman_protocol') deployWingmanDrone();
    }
    endgameState.cardsActive = false;
    cardsGroup.visible = false;
    clearCardMeshes();
    onToast(`OVERCLOCK EQUIPPED: ${card.title}!`, 2400);
    return card;
  }

  // Endgame Panel UI (Endless Singularity Overdrive + Daily Seeded Runs + Platform Leaderboards)
  let panelEl = null;
  function renderLeaderboardRows(platform) {
    const rows = endgameState.leaderboards[platform] || [];
    return rows
      .sort((a, b) => b.score - a.score)
      .slice(0, 6)
      .map((r, i) => `
        <div style="display:flex;justify-content:space-between;padding:6px 10px;border-radius:6px;background:rgba(0,240,255,0.08);font-size:13px;">
          <span>#${i + 1} <strong>${r.pilot}</strong> <span style="opacity:0.7;">(${r.mode})</span></span>
          <span style="color:#ffd166;font-weight:700;">${Math.round(r.score).toLocaleString()} PTS</span>
        </div>`)
      .join('');
  }

  function ensureEndgamePanel() {
    if (typeof document === 'undefined' || panelEl) return panelEl;
    panelEl = document.createElement('div');
    panelEl.id = 'wormhole-endgame-modal';
    panelEl.style.cssText = [
      'position:fixed',
      'inset:0',
      'z-index:190',
      'display:none',
      'align-items:center',
      'justify-content:center',
      'background:rgba(1,8,18,0.82)',
      'backdrop-filter:blur(10px)'
    ].join(';');

    panelEl.innerHTML = `
      <div style="width:min(760px,92vw);padding:24px;border-radius:16px;background:rgba(4,18,34,0.96);border:2px solid #00f0ff;color:#e0f9ff;font-family:'Segoe UI',system-ui,sans-serif;box-shadow:0 0 36px rgba(0,240,255,0.35);">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
          <h2 style="margin:0;font-size:22px;letter-spacing:1.5px;color:#00f0ff;">ENDGAME MODES &amp; PLATFORM LEADERBOARDS</h2>
          <button id="btn-close-endgame" type="button" style="background:rgba(239,71,111,0.22);border:1px solid #ef476f;color:#fff;padding:6px 14px;border-radius:8px;cursor:pointer;font-weight:700;">CLOSE</button>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:16px;">
          <button id="btn-start-endless" type="button" style="padding:14px;border-radius:10px;background:rgba(0,240,255,0.16);border:1.5px solid #00f0ff;color:#fff;text-align:left;cursor:pointer;">
            <div style="font-weight:800;font-size:15px;color:#00f0ff;">ENDLESS SINGULARITY OVERDRIVE</div>
            <div style="font-size:12px;opacity:0.85;margin-top:4px;">Continuous escalating survival waves &amp; boss loops</div>
          </button>
          <button id="btn-start-daily" type="button" style="padding:14px;border-radius:10px;background:rgba(6,214,160,0.16);border:1.5px solid #06d6a0;color:#fff;text-align:left;cursor:pointer;">
            <div style="font-weight:800;font-size:15px;color:#06d6a0;">DAILY SEEDED PROCEDURAL RUN (${endgameState.dailySeedInfo.dateKey})</div>
            <div style="font-size:12px;opacity:0.85;margin-top:4px;">Shared global seed #${endgameState.dailySeedInfo.seed} for fair competition</div>
          </button>
        </div>
        <div style="display:flex;gap:8px;margin-bottom:10px;" id="lb-platform-tabs">
          ${['Desktop', 'Mobile', 'VR', 'ARCore'].map((p) => `<button data-plat="${p}" type="button" style="flex:1;padding:8px;border-radius:8px;border:1px solid rgba(0,240,255,0.5);background:rgba(0,40,70,0.6);color:#e0f9ff;font-weight:700;cursor:pointer;">${p}</button>`).join('')}
        </div>
        <div id="lb-rows-container" style="display:flex;flex-direction:column;gap:6px;"></div>
      </div>
    `;
    document.body.appendChild(panelEl);

    const refreshRows = (plat) => {
      endgameState.activePlatformTab = plat;
      const box = panelEl.querySelector('#lb-rows-container');
      if (box) box.innerHTML = renderLeaderboardRows(plat);
      panelEl.querySelectorAll('#lb-platform-tabs button').forEach((btn) => {
        const active = btn.dataset.plat === plat;
        btn.style.background = active ? '#00f0ff' : 'rgba(0,40,70,0.6)';
        btn.style.color = active ? '#02101d' : '#e0f9ff';
      });
    };

    panelEl.querySelector('#btn-close-endgame').addEventListener('click', closeEndgamePanel);
    panelEl.querySelector('#btn-start-endless').addEventListener('click', () => {
      closeEndgamePanel();
      startEndlessOverdrive();
    });
    panelEl.querySelector('#btn-start-daily').addEventListener('click', () => {
      closeEndgamePanel();
      startDailySeededRun();
    });
    panelEl.querySelectorAll('#lb-platform-tabs button').forEach((btn) => {
      btn.addEventListener('click', () => refreshRows(btn.dataset.plat));
    });
    refreshRows('Desktop');
    return panelEl;
  }

  function openEndgamePanel() {
    const el = ensureEndgamePanel();
    if (el) el.style.display = 'flex';
  }
  function closeEndgamePanel() {
    if (panelEl) panelEl.style.display = 'none';
  }

  function recordLeaderboardScore(platform = 'Desktop', pilot = 'COMMANDER', score = 0, mode = 'Endless Overdrive', wave = 1) {
    const key = ['Desktop', 'Mobile', 'VR', 'ARCore'].includes(platform) ? platform : 'Desktop';
    endgameState.leaderboards[key] = endgameState.leaderboards[key] || [];
    endgameState.leaderboards[key].push({ pilot, mode, score: Math.round(score), wave });
    endgameState.leaderboards[key].sort((a, b) => b.score - a.score);
    endgameState.leaderboards[key] = endgameState.leaderboards[key].slice(0, 10);
    try {
      localStorage.setItem(LEADERBOARD_KEY, JSON.stringify(endgameState.leaderboards));
    } catch (_) {}
  }

  function startEndlessOverdrive() {
    endgameState.endlessActive = true;
    endgameState.dailySeedActive = false;
    endgameState.endlessWave = 1;
    if (state) {
      state.endlessOverdrive = true;
      state.dailySeedRun = false;
    }
    onToast('ENDLESS SINGULARITY OVERDRIVE ENGAGED — WAVE 1!', 2600);
  }

  function startDailySeededRun() {
    endgameState.dailySeedActive = true;
    endgameState.endlessActive = false;
    endgameState.dailySeedInfo = getDailySeedInfo();
    if (state) {
      state.dailySeedRun = true;
      state.dailySeedKey = endgameState.dailySeedInfo.dateKey;
    }
    onToast(`DAILY SEEDED RUN (${endgameState.dailySeedInfo.dateKey}) — SEED #${endgameState.dailySeedInfo.seed}`, 2600);
  }

  // Keyboard shortcuts 1/2/3 to pick overclock card quickly if desired
  if (typeof window !== 'undefined') {
    window.addEventListener('keydown', (ev) => {
      if (!endgameState.cardsActive) return;
      if (ev.code === 'Digit1') selectOverclockCard(0);
      if (ev.code === 'Digit2') selectOverclockCard(1);
      if (ev.code === 'Digit3') selectOverclockCard(2);
    });
  }

  const _shipPos = new THREE.Vector3();
  const _camRight = new THREE.Vector3();
  const _camForward = new THREE.Vector3();

  function update(delta, time) {
    const dt = Math.min(0.05, Math.max(0.001, delta || 0.016));

    // Animate floating 3D Holographic Overclock Cards & detect fly-through selection!
    if (endgameState.cardsActive && cardMeshes.length > 0 && state && state.position) {
      _shipPos.copy(state.position);
      for (let i = 0; i < cardMeshes.length; i++) {
        const cm = cardMeshes[i];
        cm.position.y = cm.userData.baseY + Math.sin(time * 2.2 + i * 1.1) * 0.45;
        if (cm.position.distanceTo(_shipPos) < 5.5) {
          selectOverclockCard(i);
          break;
        }
      }
    }

    // Autonomous Wingman Drone orbiting player & firing periodic cover shots
    if (endgameState.wingmanActive && wingmanGroup.visible && camera) {
      camera.getWorldPosition(_shipPos);
      camera.getWorldDirection(_camForward);
      _camRight.set(1, 0, 0).applyQuaternion(camera.quaternion);
      wingmanGroup.position
        .copy(_shipPos)
        .addScaledVector(_camForward, 11.5)
        .addScaledVector(_camRight, 5.2 + Math.sin(time * 1.6) * 1.4);
      wingmanGroup.position.y += -1.4 + Math.cos(time * 2.1) * 0.7;
      wingmanGroup.quaternion.copy(camera.quaternion);

      endgameState.wingmanFireTimer += dt;
      if (endgameState.wingmanFireTimer >= 1.4) {
        endgameState.wingmanFireTimer = 0;
        onFireWingman(wingmanGroup.position, _camForward);
      }
    }
  }

  return {
    endgameState,
    activeOverclocks,
    cardsGroup,
    wingmanGroup,
    spawnOverclockCards,
    selectOverclockCard,
    deployWingmanDrone,
    openEndgamePanel,
    closeEndgamePanel,
    startEndlessOverdrive,
    startDailySeededRun,
    recordLeaderboardScore,
    update
  };
}
